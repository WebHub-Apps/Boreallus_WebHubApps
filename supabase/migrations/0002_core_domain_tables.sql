-- Milestone 3: what a business tells us in setup. Its details, how she looks, and the facts she may use.
-- Messages and reply counts come in Milestone 4.

-- ---------- More about each business ----------

alter table public.organizations
  add column business_type text not null default 'other'
    check (business_type in ('salon', 'repair', 'pets', 'food', 'other')),
  add column website text check (website ~ '^https?://[^/\s]+$' and char_length(website) <= 200);

-- ---------- Tables ----------

-- How she looks for one business. One row each.
create table public.looks (
  organization_id uuid primary key references public.organizations (id) on delete cascade,
  color           text not null check (color ~ '^#[0-9a-f]{6}$'),
  mode            text not null check (mode in ('dark', 'light')),
  character       text not null check (character in ('boreallis', 'robot', 'animal', 'drawn', 'real')),
  chat_box        text not null check (chat_box in ('glass', 'clean', 'bubble', 'side')),
  her_name        text not null check (char_length(btrim(her_name)) between 1 and 18),
  greeting        text not null check (char_length(btrim(greeting)) between 1 and 120),
  questions       text[] not null default '{}'
    check (cardinality(questions) <= 5 and char_length(array_to_string(questions, '')) <= 400),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- What she is allowed to say. One row for each fact.
create table public.facts (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  topic           text not null check (topic in ('hours', 'services', 'prices', 'policies', 'other')),
  body            text not null check (char_length(btrim(body)) between 1 and 500),
  -- The database fills this in itself, so nobody can approve a fact in someone else's name
  approved_by     uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index facts_organization_id_idx on public.facts (organization_id, created_at);
create index facts_approved_by_idx on public.facts (approved_by);

create trigger looks_updated_at before update on public.looks
  for each row execute function private.set_updated_at();
create trigger facts_updated_at before update on public.facts
  for each row execute function private.set_updated_at();

-- ---------- Row Level Security ----------

alter table public.looks enable row level security;
alter table public.facts enable row level security;

revoke all on public.looks, public.facts from anon, authenticated;
grant select on public.looks, public.facts to authenticated;
grant insert (organization_id, topic, body) on public.facts to authenticated;

create policy "Members see their business's look" on public.looks
  for select to authenticated using (private.has_role(organization_id, array['owner', 'admin', 'member']));

create policy "Members see their business's facts" on public.facts
  for select to authenticated using (private.has_role(organization_id, array['owner', 'admin', 'member']));
create policy "Owners and admins add facts" on public.facts
  for insert to authenticated with check (private.has_role(organization_id, array['owner', 'admin']));

-- ---------- Setting up a business ----------
-- Saves everything together: if one part fails, nothing is saved.
-- It runs with the owner's rights because nobody may add themselves to a business directly.
-- The new owner is always the signed-in person, never someone named in the details.

create function public.create_business(details jsonb)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  person uuid := (select auth.uid());
  business uuid;
begin
  if person is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  if (select count(*) from public.organization_members where user_id = person and role = 'owner') >= 10 then
    raise exception 'Too many businesses' using errcode = 'P0001';
  end if;

  insert into public.organizations (name, business_type, website)
  values (details ->> 'name', details ->> 'type', details ->> 'website')
  returning id into business;

  insert into public.organization_members (organization_id, user_id, role) values (business, person, 'owner');

  insert into public.looks (organization_id, color, mode, character, chat_box, her_name, greeting, questions)
  values (business, details ->> 'color', details ->> 'mode', details ->> 'character', details ->> 'chat_box',
          details ->> 'her_name', details ->> 'greeting',
          array(select jsonb_array_elements_text(details -> 'questions')));

  insert into public.facts (organization_id, topic, body, approved_by)
  select business, topic, details ->> topic, person
  from unnest(array['hours', 'services']) as topic
  where details ->> topic is not null;

  return business;
end;
$$;
revoke all on function public.create_business(jsonb) from public, anon;
grant execute on function public.create_business(jsonb) to authenticated;
