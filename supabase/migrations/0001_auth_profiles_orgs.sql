-- Milestone 2: who someone is, which business they belong to, and what they may see.
-- In this app an "organization" is one business that uses Boreallis.
-- Nothing here can be created or joined from the browser yet. Milestone 3 adds that.

-- ---------- Tables ----------

-- One row for each person who signs in
create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  email      text,
  full_name  text check (char_length(full_name) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One row for each business
create table public.organizations (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(btrim(name)) between 1 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Which person belongs to which business, and as what
create table public.organization_members (
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id         uuid not null references public.profiles (id) on delete cascade,
  role            text not null default 'member' check (role in ('owner', 'admin', 'member')),
  created_at      timestamptz not null default now(),
  primary key (organization_id, user_id)
);
create index organization_members_user_id_idx on public.organization_members (user_id);

-- ---------- Helpers ----------
-- They live in a private schema, so they can't be called from the internet.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- Is the signed-in person in this business, with one of these roles?
-- It runs with the owner's rights so the members rule below doesn't have to check itself.
create function private.has_role(org uuid, allowed text[])
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.organization_members
    where organization_id = org
      and user_id = (select auth.uid())
      and role = any (allowed)
  );
$$;
revoke all on function private.has_role(uuid, text[]) from public;
grant execute on function private.has_role(uuid, text[]) to authenticated;

-- Keep updated_at right by itself
create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
revoke all on function private.set_updated_at() from public;

create trigger profiles_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();
create trigger organizations_updated_at before update on public.organizations
  for each row execute function private.set_updated_at();

-- Make a profile on the first sign-in, and follow later email changes
create function private.sync_profile()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email)
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;
revoke all on function private.sync_profile() from public;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.sync_profile();
create trigger on_auth_user_email_changed after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function private.sync_profile();

-- Anyone who signed up before this file ran
insert into public.profiles (id, email) select id, email from auth.users
on conflict (id) do nothing;

-- ---------- Row Level Security ----------
-- With this on, every row is hidden unless a rule below allows it.

alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;

-- First take every permission away, then give back only what is needed
revoke all on public.profiles, public.organizations, public.organization_members from anon, authenticated;
grant select on public.profiles, public.organizations, public.organization_members to authenticated;
grant update (full_name) on public.profiles to authenticated;
grant update (name) on public.organizations to authenticated;

create policy "People see their own profile" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "People change their own profile" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "Members see their business" on public.organizations
  for select to authenticated using (private.has_role(id, array['owner', 'admin', 'member']));
create policy "Owners and admins rename their business" on public.organizations
  for update to authenticated using (private.has_role(id, array['owner', 'admin']))
  with check (private.has_role(id, array['owner', 'admin']));

create policy "Members see who is in their business" on public.organization_members
  for select to authenticated using (private.has_role(organization_id, array['owner', 'admin', 'member']));
