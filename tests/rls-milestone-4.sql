-- Tests the Milestone 4 database rules on a real, empty Postgres. Never run this on Supabase.
-- Run it from the main folder:
--   createdb boreallis_test && psql -v ON_ERROR_STOP=1 -d boreallis_test -f tests/rls-milestone-4.sql
\set QUIET on
\set example `cat tests/business-example.json`
begin;
do $$ begin
  if exists (select 1 from pg_namespace where nspname = 'auth') then raise exception 'This is not an empty database. Stopping.'; end if;
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
end $$;
create schema auth;
grant usage on schema auth, public to anon, authenticated;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated;

\ir ../supabase/migrations/0001_auth_profiles_orgs.sql
\ir ../supabase/migrations/0002_core_domain_tables.sql
-- A fact saved before Milestone 4
insert into auth.users values ('00000000-0000-0000-0000-00000000000d', 'old@example.com');
insert into organizations (id, name) values ('00000000-0000-0000-0000-0000000000d0', 'Old Shop');
insert into facts (organization_id, topic, body, approved_by) values ('00000000-0000-0000-0000-0000000000d0', 'hours', 'Always open', '00000000-0000-0000-0000-00000000000d');
\ir ../supabase/migrations/0003_fact_approval.sql

insert into auth.users values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com'), ('00000000-0000-0000-0000-00000000000b', 'ben@example.com'),
  ('00000000-0000-0000-0000-00000000000c', 'cruz@example.com');

create table public.saved (who text, id uuid); grant all on public.saved to authenticated; grant select on public.saved to anon;
create table public.example (details jsonb); insert into public.example values (:'example'); grant select on public.example to anon, authenticated;

create function public.check_that(what text, command text, expected text) returns void language plpgsql as $$
declare got text;
begin
  begin execute command into got;
  exception when insufficient_privilege then got := 'denied'; when check_violation or not_null_violation then got := 'invalid'; when raise_exception then got := 'stopped';
  end;
  if got is distinct from expected then raise exception 'FAILED: % (expected %, got %)', what, expected, got; end if;
  raise notice 'ok - %', what;
end $$;

select check_that('a fact from before stays approved', $$select approved || '/' || right(approved_by::text, 1) from facts$$, 'true/d');

-- Ana sets up Luna
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into saved select 'luna', create_business(details) from example;
insert into saved select 'fact', id from facts where topic = 'hours';
select check_that('new facts wait for approval', $$select count(*) filter (where approved) || '/' || count(*) || '/' || count(approved_by) from facts$$, '0/2/0');
select check_that('Ana cannot add a fact that is already approved', $$with x as (insert into facts (organization_id, topic, body, approved) select id, 'other', 'x', true from saved where who = 'luna' returning 1) select count(*) from x$$, 'denied');

set local role anon;
set local request.jwt.claim.sub = '';
select check_that('a visitor sees the name and no unapproved facts', $$select agent_knowledge(id)::text from saved where who = 'luna'$$, '{"name": "Luna Hair Studio", "facts": []}');
select check_that('a visitor still cannot read the facts table', 'select count(*) from facts', 'denied');
select check_that('a visitor cannot approve', $$with x as (update facts set approved = true returning 1) select count(*) from x$$, 'denied');
select check_that('an unknown business gives nothing', $$select agent_knowledge('00000000-0000-0000-0000-0000000000ff')::text$$, null);

-- Cruz, another customer, tries to change Luna's facts
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select check_that('Cruz cannot approve Luna''s facts', $$with x as (update facts set approved = true returning 1) select count(*) from x$$, '0');
select check_that('Cruz cannot rewrite Luna''s facts', $$with x as (update facts set body = 'Free' returning 1) select count(*) from x$$, '0');

-- Ana teaches her
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select check_that('Ana approves a fact, and it is signed by her', $$with x as (update facts set approved = true where topic = 'hours' returning right(approved_by::text, 1) as who) select who from x$$, 'a');
select check_that('Ana cannot sign as someone else', $$with x as (update facts set approved_by = '00000000-0000-0000-0000-00000000000c' returning 1) select count(*) from x$$, 'denied');
select check_that('Ana cannot move a fact to another business', $$with x as (update facts set organization_id = '00000000-0000-0000-0000-0000000000d0' returning 1) select count(*) from x$$, 'denied');
select check_that('Ana cannot save an empty fact', $$with x as (update facts set body = ' ' returning 1) select count(*) from x$$, 'invalid');

set local role anon;
select check_that('a visitor now sees only the approved fact', $$select agent_knowledge(id)::text from saved where who = 'luna'$$, '{"name": "Luna Hair Studio", "facts": [{"body": "Tuesday to Saturday, 9 to 4", "topic": "hours"}]}');

set local role authenticated;
select check_that('new words lose the approval, even if approved is sent too', $$with x as (update facts set body = 'Open always', approved = true where topic = 'hours' returning approved, approved_by) select approved || '/' || coalesce(approved_by::text, 'nobody') from x$$, 'false/nobody');
select check_that('Ana approves again', $$with x as (update facts set approved = true where topic = 'hours' returning approved) select approved from x$$, 'true');
select check_that('and takes it back', $$with x as (update facts set approved = false where topic = 'hours' returning approved, approved_by) select approved || '/' || coalesce(approved_by::text, 'nobody') from x$$, 'false/nobody');

-- Ben joins Luna as a plain member
reset role;
insert into organization_members select id, '00000000-0000-0000-0000-00000000000b', 'member' from saved where who = 'luna';
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select check_that('Ben, a member, cannot approve', $$with x as (update facts set approved = true returning 1) select count(*) from x$$, '0');

reset role;
delete from auth.users where email = 'old@example.com';
select check_that('a fact stays approved if its approver leaves', $$select approved::text from facts where body = 'Always open'$$, 'true');
rollback;
\echo All Milestone 4 database rules passed.
