-- Milestone 5: messages from visitors, and teaching her from a message.
-- RUN THIS BEFORE merging the Milestone 5 pull request. The older code keeps working with it.

-- ---------- A fact can remember which question it answers ----------
-- The owner reads and approves this question too, because visitors' questions can hold private things.

alter table public.facts
  add column question text check (char_length(btrim(question)) between 1 and 300),
  add constraint facts_business_and_id unique (organization_id, id);
grant insert (question) on public.facts to authenticated;

-- Same rules as before. Changing the question now takes the approval away as well.
create or replace function private.guard_fact_approval()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.approved = false;
  elsif (new.topic, new.body, new.question) is distinct from (old.topic, old.body, old.question) then
    new.approved = false;
  end if;

  if not new.approved then
    new.approved_by = null;
  elsif not old.approved then
    new.approved_by = (select auth.uid());
  end if;
  return new;
end;
$$;

-- Same as before, plus the approved question. Facts without one look exactly as they did.
create or replace function public.agent_knowledge(business uuid)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'name', o.name,
    'facts', coalesce(
      (select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('topic', f.topic, 'body', f.body, 'question', f.question)) order by f.created_at, f.id)
       from public.facts f where f.organization_id = o.id and f.approved),
      '[]'::jsonb)
  )
  from public.organizations o where o.id = business;
$$;

-- ---------- Messages ----------

create table public.messages (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  visitor_name    text check (char_length(btrim(visitor_name)) between 1 and 80),
  visitor_contact text not null check (char_length(visitor_contact) between 3 and 254),
  question        text not null check (char_length(btrim(question)) between 1 and 1000),
  -- Did the email to the owner go out? Only our server may change this.
  delivery_status text not null default 'pending' check (delivery_status in ('pending', 'sent', 'failed')),
  owner_reply     text check (char_length(btrim(owner_reply)) between 1 and 2000),
  replied_at      timestamptz check (replied_at is null or owner_reply is not null),
  taught_fact_id  uuid,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  -- The fact must belong to the same business. If the fact is deleted, the message stays.
  foreign key (organization_id, taught_fact_id) references public.facts (organization_id, id) on delete set null (taught_fact_id)
);
create index messages_organization_id_idx on public.messages (organization_id, created_at desc);
create index messages_taught_fact_id_idx on public.messages (organization_id, taught_fact_id);

create trigger messages_updated_at before update on public.messages
  for each row execute function private.set_updated_at();

alter table public.messages enable row level security;

-- Visitors get nothing here. Their messages come in only through our server, which uses the secret key.
revoke all on public.messages from anon, authenticated;
grant select on public.messages to authenticated;
grant update (owner_reply, replied_at, taught_fact_id) on public.messages to authenticated;
grant select, insert, update on public.messages to service_role;
grant select on public.organizations, public.organization_members, public.profiles to service_role;

create policy "Members see their business's messages" on public.messages
  for select to authenticated using (private.has_role(organization_id, array['owner', 'admin', 'member']));
create policy "Owners and admins answer messages" on public.messages
  for update to authenticated using (private.has_role(organization_id, array['owner', 'admin']))
  with check (private.has_role(organization_id, array['owner', 'admin']));

-- ---------- Teach her, from a message ----------
-- Saves the fact, approves it and links it to the message, all together or not at all.
-- It runs with the signed-in person's own rights, so every rule above still applies.
-- It never touches the private reply.

create function public.teach_from_message(message_id uuid, fact_question text, fact_topic text, fact_body text)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  business uuid;
  fact uuid;
begin
  select m.organization_id into business from public.messages m
  where m.id = message_id and m.taught_fact_id is null
  for update;
  if business is null then
    raise exception 'Already taught, or not yours' using errcode = 'P0001';
  end if;

  insert into public.facts (organization_id, topic, body, question)
  values (business, fact_topic, fact_body, fact_question)
  returning id into fact;
  update public.facts set approved = true where id = fact;
  update public.messages set taught_fact_id = fact where id = message_id;
  return fact;
end;
$$;
revoke all on function public.teach_from_message(uuid, text, text, text) from public, anon;
grant execute on function public.teach_from_message(uuid, text, text, text) to authenticated;
