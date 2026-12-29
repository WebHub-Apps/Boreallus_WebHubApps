-- Tests the Milestone 3 database rules on a real, empty Postgres. Never run this on Supabase.
-- Run it from the main folder:
--   createdb boreallis_test && psql -v ON_ERROR_STOP=1 -d boreallis_test -f tests/rls-milestone-3.sql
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

insert into auth.users values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com'), ('00000000-0000-0000-0000-00000000000b', 'ben@example.com'),
  ('00000000-0000-0000-0000-00000000000c', 'cruz@example.com');

create table public.saved (who text, id uuid); grant all on public.saved to authenticated;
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

select check_that('every public table we made has row security on',
  $$select bool_and(relrowsecurity) from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and relname not in ('saved', 'example')$$, 'true');

set local role anon;
select check_that('a visitor cannot make a business', 'select create_business(details) from example', 'denied');
select check_that('a visitor cannot read looks', 'select count(*) from looks', 'denied');
select check_that('a visitor cannot read facts', 'select count(*) from facts', 'denied');

set local role authenticated;
set local request.jwt.claim.sub = '';
select check_that('a session with no person cannot make a business', 'select create_business(details) from example', 'denied');

-- Ana sets up Luna, even though the details try to name Cruz as the owner
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into saved select 'luna', create_business(details || '{"user_id": "00000000-0000-0000-0000-00000000000c", "owner": "cruz"}') from example;
select check_that('Ana owns the business she made', $$select role || '/' || right(user_id::text, 1) from organization_members$$, 'owner/a');
select check_that('the details were saved', $$select concat_ws('|', name, business_type, website) from organizations$$, 'Luna Hair Studio|salon|https://lunahair.example');
select check_that('the look was saved', $$select concat_ws('|', color, mode, character, chat_box, her_name, cardinality(questions)) from looks$$, '#c2478a|dark|drawn|glass|Luna|2');
select check_that('the facts were saved and approved by Ana', $$select string_agg(topic || '/' || right(approved_by::text, 1), ',' order by topic) from facts$$, 'hours/a,services/a');
select check_that('Ana can add a fact', $$with x as (insert into facts (organization_id, topic, body) select id, 'policies', 'Walk-ins on Fridays' from saved returning right(approved_by::text, 1) as who) select who from x$$, 'a');
select check_that('Ana cannot sign a fact as someone else', $$with x as (insert into facts (organization_id, topic, body, approved_by) select id, 'other', 'x', '00000000-0000-0000-0000-00000000000c' from saved returning 1) select count(*) from x$$, 'denied');
select check_that('an empty fact is refused', $$with x as (insert into facts (organization_id, topic, body) select id, 'other', '  ' from saved returning 1) select count(*) from x$$, 'invalid');
select check_that('a bad color stops everything', $$select create_business(details || '{"color": "red"}') from example$$, 'invalid');
select check_that('and nothing is left half saved', 'select count(*) from organizations', '1');
select check_that('six questions are refused', $$select create_business(details || '{"questions": ["1","2","3","4","5","6"]}') from example$$, 'invalid');

-- Cruz is another customer
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
insert into saved select 'cruz', create_business(details || '{"name": "Cruz Plumbing", "hours": null, "services": null}') from example;
select check_that('Cruz sees only his business', $$select string_agg(name, ',') from organizations$$, 'Cruz Plumbing');
select check_that('Cruz sees only his look', 'select count(*) from looks', '1');
select check_that('Cruz sees none of Ana''s facts', 'select count(*) from facts', '0');
select check_that('Cruz cannot add a fact to Luna', $$with x as (insert into facts (organization_id, topic, body) select id, 'prices', 'Everything is free' from saved where who = 'luna' returning 1) select count(*) from x$$, 'denied');
select check_that('nobody can change a fact yet', $$with x as (update facts set body = 'x' returning 1) select count(*) from x$$, 'denied');

-- Ben joins Luna as a plain member
reset role;
insert into organization_members select id, '00000000-0000-0000-0000-00000000000b', 'member' from saved where who = 'luna';
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select check_that('Ben, a member, sees Luna''s facts', 'select count(*) from facts', '3');
select check_that('Ben, a member, cannot add a fact', $$with x as (insert into facts (organization_id, topic, body) select id, 'other', 'x' from saved where who = 'luna' returning 1) select count(*) from x$$, 'denied');
select check_that('one person can own ten businesses', 'select count(create_business(details)) from example, generate_series(1, 10)', '10');
select check_that('but not eleven', 'select create_business(details) from example', 'stopped');

reset role;
delete from organizations where name = 'Cruz Plumbing';
select check_that('deleting a business deletes its look', $$select count(*) from looks join saved on saved.id = organization_id where who = 'cruz'$$, '0');
rollback;
\echo All Milestone 3 database rules passed.
