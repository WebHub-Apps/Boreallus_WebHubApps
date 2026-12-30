-- Tests the Milestone 5 database rules on a real, empty Postgres. Never run this on Supabase.
-- Run it from the main folder:
--   createdb boreallis_test && psql -v ON_ERROR_STOP=1 -d boreallis_test -f tests/rls-milestone-5.sql
\set QUIET on
\set example `cat tests/business-example.json`
begin;
do $$ begin
  if exists (select 1 from pg_namespace where nspname = 'auth') then raise exception 'This is not an empty database. Stopping.'; end if;
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
end $$;
do $$ begin if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role bypassrls; end if; end $$;
create schema auth;
grant usage on schema auth, public to anon, authenticated;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated;

\ir ../supabase/migrations/0001_auth_profiles_orgs.sql
\ir ../supabase/migrations/0002_core_domain_tables.sql
-- A fact saved before Milestone 5
insert into auth.users values ('00000000-0000-0000-0000-00000000000d', 'old@example.com');
insert into organizations (id, name) values ('00000000-0000-0000-0000-0000000000d0', 'Old Shop');
insert into facts (organization_id, topic, body, approved_by) values ('00000000-0000-0000-0000-0000000000d0', 'hours', 'Always open', '00000000-0000-0000-0000-00000000000d');
\ir ../supabase/migrations/0003_fact_approval.sql
\ir ../supabase/migrations/0004_messages.sql

insert into auth.users values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com'), ('00000000-0000-0000-0000-00000000000b', 'ben@example.com'),
  ('00000000-0000-0000-0000-00000000000c', 'cruz@example.com');

create table public.saved (who text, id uuid); grant all on public.saved to authenticated; grant select on public.saved to anon, service_role;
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

select check_that('a fact from before stays approved, with no question', $$select approved || '/' || coalesce(question, 'none') from facts$$, 'true/none');
select check_that('messages has row security on', $$select relrowsecurity::text from pg_class where oid = 'public.messages'::regclass$$, 'true');

-- Ana and Cruz each set up a business
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into saved select 'luna', create_business(details) from example;
insert into saved select 'luna fact', id from facts where topic = 'hours';
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
insert into saved select 'cruz', create_business(details) from example;
insert into saved select 'cruz fact', id from facts where topic = 'hours';

-- Visitors have no way in except our server
set local role anon;
set local request.jwt.claim.sub = '';
select check_that('a visitor cannot write a message directly', $$with x as (insert into messages (organization_id, visitor_contact, question) select id, 'v@example.com', 'Hi' from saved where who = 'luna' returning 1) select count(*) from x$$, 'denied');
select check_that('a visitor cannot read messages', 'select count(*) from messages', 'denied');
select check_that('a visitor cannot teach her', $$select teach_from_message('00000000-0000-0000-0000-0000000000ff', 'q', 'other', 'b')::text$$, 'denied');

set local role service_role;
insert into messages (organization_id, visitor_name, visitor_contact, question) select id, 'Vera', 'vera@example.com', 'Do you have a pool? My code is 4411' from saved where who = 'luna';
insert into messages (organization_id, visitor_contact, question) select id, 'otto@example.com', 'Do you fix sinks?' from saved where who = 'cruz';
select check_that('our server can find the owner''s email', $$select p.email from organization_members m join profiles p on p.id = m.user_id where m.organization_id = (select id from saved where who = 'luna')$$, 'ana@example.com');
select check_that('our server can mark a delivery', $$with x as (update messages set delivery_status = 'sent' returning 1) select count(*) from x$$, '2');
select check_that('a made-up delivery status is refused', $$with x as (update messages set delivery_status = 'maybe' returning 1) select count(*) from x$$, 'invalid');
reset role;
insert into saved select 'vera', id from messages where visitor_name = 'Vera';

-- Ana sees and answers only her own
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select check_that('Ana sees only her business''s message', $$select string_agg(visitor_contact, ',') from messages$$, 'vera@example.com');
select check_that('Ana cannot write a message as a visitor', $$with x as (insert into messages (organization_id, visitor_contact, question) select id, 'v@example.com', 'Hi' from saved where who = 'luna' returning 1) select count(*) from x$$, 'denied');
select check_that('Ana cannot change what the visitor wrote', $$with x as (update messages set question = 'x' returning 1) select count(*) from x$$, 'denied');
select check_that('Ana cannot fake a delivery', $$with x as (update messages set delivery_status = 'sent' returning 1) select count(*) from x$$, 'denied');
select check_that('a reply cannot be marked as sent without words', $$with x as (update messages set replied_at = now() returning 1) select count(*) from x$$, 'invalid');
select check_that('Ana replies', $$with x as (update messages set owner_reply = 'No pool, sorry', replied_at = now() returning 1) select count(*) from x$$, '1');
select check_that('a private reply is never public', $$select (agent_knowledge(id)::text like '%pool%')::text from saved where who = 'luna'$$, 'false');

-- Cruz tries to use Ana's message
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select check_that('Cruz cannot reply to Ana''s visitor', $$with x as (update messages set owner_reply = 'x' where id = (select id from saved where who = 'vera') returning 1) select count(*) from x$$, '0');
select check_that('Cruz cannot teach from Ana''s message', $$select teach_from_message((select id from saved where who = 'vera'), 'q', 'other', 'b')::text$$, 'stopped');

-- Ben, a plain member of Luna
reset role;
insert into organization_members select id, '00000000-0000-0000-0000-00000000000b', 'member' from saved where who = 'luna';
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select check_that('Ben, a member, sees the message', 'select count(*) from messages', '1');
select check_that('Ben cannot reply', $$with x as (update messages set owner_reply = 'x' returning 1) select count(*) from x$$, '0');
select check_that('Ben cannot teach', $$select teach_from_message((select id from saved where who = 'vera'), 'q', 'other', 'b')::text$$, 'stopped');

-- Ana teaches her
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select check_that('an empty answer stops everything', $$select teach_from_message((select id from saved where who = 'vera'), 'Do you have a pool?', 'other', ' ')::text$$, 'invalid');
select check_that('and nothing is left half saved', $$select count(*) from facts where question is not null$$, '0');
select check_that('Ana teaches her', $$select (teach_from_message((select id from saved where who = 'vera'), 'Do you have a pool?', 'other', 'No, we do not') is not null)::text$$, 'true');
select check_that('the fact is approved, signed by Ana and linked', $$select f.approved || '/' || right(f.approved_by::text, 1) from facts f join messages m on m.taught_fact_id = f.id$$, 'true/a');
select check_that('only once', $$select teach_from_message((select id from saved where who = 'vera'), 'q', 'other', 'b')::text$$, 'stopped');

set local role anon;
select check_that('a visitor gets the approved words, not what Vera wrote', $$select agent_knowledge(id)::text from saved where who = 'luna'$$, '{"name": "Luna Hair Studio", "facts": [{"body": "No, we do not", "topic": "other", "question": "Do you have a pool?"}]}');

reset role;
do $$ begin
  begin
    update messages set taught_fact_id = (select id from saved where who = 'cruz fact') where id = (select id from saved where who = 'vera');
    raise exception 'FAILED: a message was linked to another business''s fact';
  exception when foreign_key_violation then raise notice 'ok - a message cannot point to another business''s fact';
  end;
end $$;
delete from facts where question is not null;
select check_that('deleting the fact keeps the message', $$select count(*) || '/' || count(taught_fact_id) from messages where visitor_name = 'Vera'$$, '1/0');
delete from organizations where id = (select id from saved where who = 'luna');
select check_that('deleting a business deletes its messages', $$select count(*) from messages where visitor_name = 'Vera'$$, '0');
rollback;
\echo All Milestone 5 database rules passed.
