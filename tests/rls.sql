-- Tests the database rules on a real, empty Postgres. Never run this on Supabase.
--   createdb boreallis_test && psql -v ON_ERROR_STOP=1 -d boreallis_test -f tests/rls.sql
-- It builds a tiny copy of Supabase's sign-in tables, runs our migration, then acts as different people.
\set QUIET on
begin;
do $$ begin
  if exists (select 1 from pg_namespace where nspname = 'auth') then raise exception 'This is not an empty database. Stopping.'; end if;
end $$;
create role anon; create role authenticated;
create schema auth;
grant usage on schema auth, public to anon, authenticated;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
insert into auth.users values ('00000000-0000-0000-0000-00000000000e', 'early@example.com');
-- Supabase gives these roles wide permissions by default, so start from the hard case
alter default privileges in schema public grant all on tables to anon, authenticated;

\ir ../supabase/migrations/0001_auth_profiles_orgs.sql

-- Ana owns Salon. Ben is a member of Salon. Cruz owns Plumber. Dee belongs to nothing.
insert into auth.users values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com'), ('00000000-0000-0000-0000-00000000000b', 'ben@example.com'),
  ('00000000-0000-0000-0000-00000000000c', 'cruz@example.com'), ('00000000-0000-0000-0000-00000000000d', 'dee@example.com');
insert into public.organizations (id, name) values
  ('10000000-0000-0000-0000-000000000001', 'Salon'), ('10000000-0000-0000-0000-000000000002', 'Plumber');
insert into public.organization_members (organization_id, user_id, role) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'owner'),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b', 'member'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000c', 'owner');

-- check_that(what, sql, expected): runs sql and compares the first value. 'denied' means Postgres refused.
create function public.check_that(what text, command text, expected text) returns void language plpgsql as $$
declare got text;
begin
  begin execute command into got; exception when insufficient_privilege then got := 'denied'; end;
  if got is distinct from expected then raise exception 'FAILED: % (expected %, got %)', what, expected, got; end if;
  raise notice 'ok - %', what;
end $$;

select check_that('a profile is made on first sign-in, and for earlier people', 'select count(*) from public.profiles', '5');
update auth.users set email = 'ana2@example.com' where email = 'ana@example.com';
select check_that('a profile follows an email change', $$select email from public.profiles where id::text like '%0a'$$, 'ana2@example.com');
select check_that('every public table has row security on',
  $$select bool_and(relrowsecurity) from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'$$, 'true');

set local role anon;
select check_that('a visitor cannot read profiles', 'select count(*) from public.profiles', 'denied');
select check_that('a visitor cannot read businesses', 'select count(*) from public.organizations', 'denied');
select check_that('a visitor cannot read members', 'select count(*) from public.organization_members', 'denied');

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select check_that('Ana sees only her profile', $$select string_agg(email, ',') from public.profiles$$, 'ana2@example.com');
select check_that('Ana sees only Salon', $$select string_agg(name, ',') from public.organizations$$, 'Salon');
select check_that('Ana sees only Salon members', 'select count(*) from public.organization_members', '2');
select check_that('Ana can change her name', $$with x as (update public.profiles set full_name = 'Ana' returning 1) select count(*) from x$$, '1');
select check_that('Ana cannot change her email here', $$with x as (update public.profiles set email = 'cruz@example.com' returning 1) select count(*) from x$$, 'denied');
select check_that('Ana can rename Salon but not Plumber', $$with x as (update public.organizations set name = 'Salon 2' returning 1) select count(*) from x$$, '1');
select check_that('Ana cannot join Plumber', $$with x as (insert into public.organization_members values ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'owner') returning 1) select count(*) from x$$, 'denied');
select check_that('Ana cannot make a business yet', $$with x as (insert into public.organizations (name) values ('New') returning 1) select count(*) from x$$, 'denied');
select check_that('Ana cannot delete a business', $$with x as (delete from public.organizations returning 1) select count(*) from x$$, 'denied');

set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select check_that('Ben sees Salon', $$select string_agg(name, ',') from public.organizations$$, 'Salon 2');
select check_that('Ben, a member, cannot rename Salon', $$with x as (update public.organizations set name = 'Ben' returning 1) select count(*) from x$$, '0');
select check_that('Ben cannot make himself owner', $$with x as (update public.organization_members set role = 'owner' returning 1) select count(*) from x$$, 'denied');

set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select check_that('Cruz sees only Plumber', $$select string_agg(name, ',') from public.organizations$$, 'Plumber');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
select check_that('Dee sees no business', 'select count(*) from public.organizations', '0');
select check_that('Dee sees no members', 'select count(*) from public.organization_members', '0');
set local request.jwt.claim.sub = '';
select check_that('a session with no person sees nothing', 'select count(*) from public.profiles', '0');

reset role;
delete from auth.users where email = 'ben@example.com';
select check_that('deleting a person removes their profile and membership', $$select (select count(*) from public.profiles) || '/' || (select count(*) from public.organization_members)$$, '4/2');
rollback;
\echo All database rules passed.
