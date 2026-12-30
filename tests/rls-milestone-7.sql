-- Only run on an EMPTY disposable Postgres database, never the live project.
-- createdb boreallis_m7_test && psql -v ON_ERROR_STOP=1 -d boreallis_m7_test -f tests/rls-milestone-7.sql
\set QUIET on
\set example `cat tests/business-example.json`
do $$ begin
  if exists (select 1 from pg_namespace where nspname = 'auth') then raise exception 'Not an empty database. Stopping.'; end if;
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
\ir ../supabase/migrations/0003_fact_approval.sql
\ir ../supabase/migrations/0004_messages.sql
\ir ../supabase/migrations/0005_widget_look_voice.sql

begin;
insert into auth.users values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@example.test'),
  ('00000000-0000-0000-0000-00000000000c', 'cruz@example.test');
create table public.saved (id uuid); grant select, insert on public.saved to authenticated; grant select on public.saved to anon;
create table public.example (details jsonb); insert into public.example values (:'example'); grant select on public.example to authenticated;
create function public.check_that(what text, command text, expected text) returns void language plpgsql as $$
declare got text;
begin
  begin execute command into got;
  exception when insufficient_privilege then got := 'denied'; when check_violation or not_null_violation then got := 'invalid';
  end;
  if got is distinct from expected then raise exception 'FAILED: % (expected %, got %)', what, expected, got; end if;
  raise notice 'ok - %', what;
end $$;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into saved select create_business(details) from example;
select check_that('new look defaults to typing', 'select voice_enabled from looks', 'false');
select check_that('owner can save all three settings', $$with changed as (update looks set character='animal', chat_box='side', voice_enabled=true returning organization_id) select count(*) from changed$$, '1');
select check_that('invalid character fails at DB', $$update looks set character='bad' returning character$$, 'invalid');
select check_that('owner cannot edit other columns', $$update looks set greeting='not permitted' returning greeting$$, 'denied');
reset role;
insert into organization_members select id, '00000000-0000-0000-0000-00000000000b', 'member' from saved;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select check_that('member cannot update', $$with changed as (update looks set voice_enabled=false returning organization_id) select count(*) from changed$$, '0');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select check_that('stranger cannot update', $$with changed as (update looks set voice_enabled=false returning organization_id) select count(*) from changed$$, '0');
set local role anon;
select check_that('anon cannot read table', 'select count(*) from looks', 'denied');
select check_that('anon cannot update', $$update looks set voice_enabled=false returning organization_id$$, 'denied');
select check_that('anon sees only public appearance', $$select widget_look(id)->>'character_id' from saved$$, 'animal');
select check_that('voice preference persists', $$select widget_look(id)->>'voice_enabled' from saved$$, 'true');
select check_that('look has no organization or owner identifiers', $$select (widget_look(id) ? 'organization_id') or (widget_look(id) ? 'owner') from saved$$, 'false');
select check_that('registered origin only', $$select widget_origin_allowed(id, 'https://lunahair.example') from saved$$, 'true');
select check_that('unregistered origin denied', $$select widget_origin_allowed(id, 'https://unknown.example') from saved$$, 'false');
rollback;
\echo All Milestone 7 database rules passed.
