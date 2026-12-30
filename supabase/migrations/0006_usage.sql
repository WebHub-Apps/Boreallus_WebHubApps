-- Milestone 8. Run once before merging, then run docs/M8-DB-VERIFY.sql.
-- This adds counters and controls only. No customer content is copied or changed.
begin;

create table public.usage (
  organization_id uuid not null references public.organizations (id) on delete cascade,
  period_month text not null check (period_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  reply_count integer not null default 0 check (reply_count >= 0),
  reply_cap integer not null default 100 check (reply_cap between 0 and 1000000),
  paused boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (organization_id, period_month),
  constraint usage_hard_ceiling check (reply_count <= reply_cap)
);
create trigger usage_updated_at before update on public.usage
  for each row execute function private.set_updated_at();

-- Only the server sees these short-lived tokens. Never store a prompt or answer.
create table private.reply_holds (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  period_month text not null,
  expires_at timestamptz not null default (clock_timestamp() + interval '60 seconds'),
  foreign key (organization_id, period_month)
    references public.usage (organization_id, period_month) on delete cascade
);
create index reply_holds_org_expiry on private.reply_holds (organization_id, expires_at);

-- Free beta enrollment is explicit and independent of reply limits. Even two
-- simultaneous edits cannot create a sixth slot.
create table private.beta_slots (
  organization_id uuid primary key references public.organizations (id) on delete cascade,
  slot smallint not null unique check (slot between 1 and 5)
);

alter table public.usage enable row level security;
alter table private.reply_holds enable row level security;
alter table private.beta_slots enable row level security;
revoke all on public.usage, private.reply_holds, private.beta_slots
  from public, anon, authenticated, service_role;
grant select on public.usage to authenticated;
create policy "Members read their usage" on public.usage
  for select to authenticated
  using (private.has_role(organization_id, array['owner', 'admin', 'member']));

-- Every writer locks the same business first, including on the first request of
-- a month. The lock ends with the RPC transaction, before network calls begin.
create function private.lock_usage(business uuid)
returns public.usage
language plpgsql security invoker
set search_path = ''
as $$
declare
  current_month text;
  meter public.usage;
begin
  perform 1 from public.organizations where id = business for no key update;
  if not found then return null; end if;

  current_month := to_char(clock_timestamp() at time zone 'UTC', 'YYYY-MM');
  delete from private.reply_holds where organization_id = business and expires_at <= clock_timestamp();
  select * into meter from public.usage
    where organization_id = business and period_month <= current_month
    order by period_month desc limit 1;
  if meter.period_month is distinct from current_month then
    insert into public.usage (organization_id, period_month, reply_cap, paused)
      values (business, current_month, coalesce(meter.reply_cap, 100), coalesce(meter.paused, false))
      returning * into meter;
  end if;
  return meter;
end;
$$;

-- Call only while holding the business lock. A pending answer occupies one
-- slot, but the owner's reply_count increases only for a completed answer.
create function private.occupied_replies(meter public.usage)
returns bigint
language sql stable security invoker
set search_path = ''
as $$
  select meter.reply_count + count(*) from private.reply_holds h
    where h.organization_id = meter.organization_id and h.period_month = meter.period_month;
$$;
revoke all on function private.lock_usage(uuid), private.occupied_replies(public.usage)
  from public, anon, authenticated, service_role;

create function public.reserve_reply(business uuid)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  meter public.usage;
  full_month boolean;
  token uuid;
begin
  meter := private.lock_usage(business);
  if meter.organization_id is null then
    raise exception 'Business not found' using errcode = 'P0002';
  end if;
  full_month := private.occupied_replies(meter) >= meter.reply_cap;
  if meter.paused or full_month then
    return jsonb_build_object('status', 'message_only', 'cap_reached', full_month);
  end if;

  -- Version the meter on admission too. A REPEATABLE READ transaction with
  -- an older snapshot must abort rather than miss a concurrently added hold.
  update public.usage set updated_at = now()
    where organization_id = business and period_month = meter.period_month;
  insert into private.reply_holds (organization_id, period_month)
    values (business, meter.period_month) returning id into token;
  return jsonb_build_object('status', 'reserved', 'reservation_id', token);
end;
$$;

-- Consume each token once, in its original UTC month even across midnight.
-- The server withholds the answer if the token expired or was already used.
create function public.finish_reply(reservation_id uuid, answered boolean)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
  business uuid;
  hold private.reply_holds;
begin
  if answered is null then return false; end if;
  select organization_id into business from private.reply_holds where id = reservation_id;
  if not found then return false; end if;
  perform private.lock_usage(business);
  delete from private.reply_holds where id = reservation_id returning * into hold;
  if not found or hold.expires_at <= clock_timestamp() then return false; end if;

  if answered then
    update public.usage set reply_count = reply_count + 1
      where organization_id = business and period_month = hold.period_month and reply_count < reply_cap;
    if not found then return false; end if;
  end if;
  return true;
end;
$$;

create function public.update_usage(
  business uuid, new_cap integer default null, new_paused boolean default null, new_beta boolean default null
)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
  meter public.usage;
  free_slot smallint;
begin
  if new_cap not between 0 and 1000000
     or (new_cap is null and new_paused is null and new_beta is null) then
    raise exception 'Invalid settings' using errcode = '22023';
  end if;
  meter := private.lock_usage(business);
  if meter.organization_id is null then return false; end if;
  if new_cap < private.occupied_replies(meter) then
    raise exception 'Cap below used or reserved replies' using errcode = 'P0001';
  end if;

  if new_beta is not null then
    lock table private.beta_slots in exclusive mode;
    if not new_beta then
      delete from private.beta_slots where organization_id = business;
    elsif not exists (select 1 from private.beta_slots where organization_id = business) then
      select n into free_slot from generate_series(1, 5) as slots(n)
        where not exists (select 1 from private.beta_slots where slot = n)
        order by n limit 1;
      if free_slot is null then
        raise exception 'All five beta slots are in use' using errcode = 'P0001';
      end if;
      insert into private.beta_slots (organization_id, slot) values (business, free_slot);
    end if;
  end if;
  update public.usage
    set reply_cap = coalesce(new_cap, reply_cap), paused = coalesce(new_paused, paused)
    where organization_id = business and period_month = meter.period_month;
  return true;
end;
$$;

-- Both screens show zero usage with inherited settings before the first
-- question of the month. For members, RLS filters both tables independently.
create function private.current_usage()
returns table (
  organization_id uuid, name text, period_month text, reply_count integer,
  reply_cap integer, message_only boolean, paused boolean
)
language sql stable security invoker
set search_path = ''
as $$
  with calendar as (select to_char(statement_timestamp() at time zone 'UTC', 'YYYY-MM') as month),
  meters as (
    select o.id, o.name, c.month,
      case when u.period_month = c.month then u.reply_count else 0 end as used,
      coalesce(u.reply_cap, 100) as cap, coalesce(u.paused, false) as paused
    from public.organizations o cross join calendar c
    left join lateral (
      select * from public.usage x where x.organization_id = o.id and x.period_month <= c.month
        order by x.period_month desc limit 1
    ) u on true
  )
  select m.id, m.name, m.month, m.used, m.cap, m.paused or m.used >= m.cap, m.paused
    from meters m;
$$;

create function public.my_usage()
returns jsonb
language sql stable security invoker
set search_path = ''
as $$
  select coalesce(jsonb_agg(to_jsonb(m) - 'name' - 'paused' order by m.organization_id), '[]'::jsonb)
    from private.current_usage() m;
$$;
revoke all on function private.current_usage(), public.my_usage()
  from public, anon, authenticated, service_role;
grant execute on function private.current_usage(), public.my_usage() to authenticated;

create function public.control_room()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(to_jsonb(b) order by b.beta desc, b.name, b.organization_id), '[]'::jsonb)
  from (
    select m.*, s.slot is not null as beta,
      (select count(*) from public.facts f where f.organization_id = m.organization_id and f.approved) as approved_facts,
      (select count(*) from public.messages v where v.organization_id = m.organization_id) as message_count
    from private.current_usage() m
    left join private.beta_slots s using (organization_id)
  ) b;
$$;

-- No client role may spend replies, set limits or see other businesses.
revoke all on function public.reserve_reply(uuid), public.finish_reply(uuid, boolean),
  public.update_usage(uuid, integer, boolean, boolean), public.control_room()
  from public, anon, authenticated, service_role;
grant execute on function public.reserve_reply(uuid), public.finish_reply(uuid, boolean),
  public.update_usage(uuid, integer, boolean, boolean), public.control_room() to service_role;

commit;
