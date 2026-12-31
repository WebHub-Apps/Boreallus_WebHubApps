-- Only on an EMPTY disposable Postgres database, never the live project.
-- createdb boreallis_m8_test && psql -X -v ON_ERROR_STOP=1 -d boreallis_m8_test -f tests/rls-milestone-8.sql
\set QUIET on
\set ON_ERROR_STOP on
do $$ begin
  if exists (select 1 from pg_namespace where nspname = 'auth') then raise exception 'Not an empty database. Stopping.'; end if;
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role bypassrls; end if;
end $$;
create schema auth;
grant usage on schema auth, public to anon, authenticated, service_role;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
\ir ../supabase/migrations/0001_auth_profiles_orgs.sql
\ir ../supabase/migrations/0002_core_domain_tables.sql
\ir ../supabase/migrations/0003_fact_approval.sql
\ir ../supabase/migrations/0004_messages.sql
\ir ../supabase/migrations/0005_widget_look_voice.sql
\ir ../supabase/migrations/0006_usage.sql
\ir ../docs/M8-DB-VERIFY.sql

begin;
set local plpgsql.check_asserts = on;
insert into auth.users values
  ('00000000-0000-0000-0000-00000000000a', 'owner@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'member@example.test');
insert into public.organizations (id, name)
  select ('00000000-0000-0000-0000-00000000000' || n)::uuid, 'Shop ' || n from generate_series(1, 6) n;
insert into public.organization_members (organization_id, user_id, role) values
  ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'owner'),
  ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000b', 'member');
insert into public.facts (organization_id, topic, body) values
  ('00000000-0000-0000-0000-000000000001', 'hours', 'Open Monday'),
  ('00000000-0000-0000-0000-000000000001', 'services', 'Not approved');
update public.facts set approved = true where topic = 'hours';
insert into public.messages (organization_id, visitor_contact, question)
  values ('00000000-0000-0000-0000-000000000001','example@example.test','Private question');
insert into public.usage (organization_id, period_month, reply_count, reply_cap, paused)
  values ('00000000-0000-0000-0000-000000000002', '2000-01', 3, 3, true);

set local role service_role;
do $$
declare
  shop uuid := '00000000-0000-0000-0000-000000000001';
  other_shop uuid := '00000000-0000-0000-0000-000000000002';
  room jsonb := public.control_room();
  token uuid;
begin
  assert jsonb_array_length(room) = 6;
  assert room->0 @> '{"name":"Shop 1","approved_facts":1,"message_count":1,"reply_cap":100,"reply_count":0,"beta":false}';
  assert room::text not like '%Private question%' and room::text not like '%Open Monday%';
  assert room->1 @> '{"reply_cap":3,"reply_count":0,"paused":true,"message_only":true}';
  assert room->1->>'period_month' = to_char(statement_timestamp() at time zone 'UTC', 'YYYY-MM');
  assert public.reserve_reply(other_shop) = '{"status":"message_only","cap_reached":false}'::jsonb;
  assert public.update_usage(other_shop, new_paused => false);
  assert public.control_room()->1 @> '{"reply_cap":3,"reply_count":0,"message_only":false}';
  raise notice 'ok - counts only, zero default usage and UTC rollover with persistent settings';

  assert public.update_usage(shop, 1);
  token := (public.reserve_reply(shop)->>'reservation_id')::uuid;
  assert token is not null;
  assert public.reserve_reply(shop) = '{"status":"message_only","cap_reached":true}'::jsonb;
  begin
    perform public.update_usage(shop, 0);
    assert false, 'Cap lowered below in-flight use';
  exception when sqlstate 'P0001' then null;
  end;
  assert public.finish_reply(token, false);
  assert not public.finish_reply(token, true);
  assert public.control_room()->0->>'reply_count' = '0';
  token := (public.reserve_reply(shop)->>'reservation_id')::uuid;
  assert public.finish_reply(token, true);
  assert not public.finish_reply(token, true);
  assert public.reserve_reply(shop) = '{"status":"message_only","cap_reached":true}'::jsonb;
  assert public.control_room()->0 @> '{"reply_count":1,"message_only":true,"paused":false}';
  begin
    perform public.update_usage(shop, 0);
    assert false, 'Cap lowered below confirmed use';
  exception when sqlstate 'P0001' then null;
  end;
  assert public.update_usage(other_shop, 0);
  assert public.reserve_reply(other_shop) = '{"status":"message_only","cap_reached":true}'::jsonb;
  assert public.update_usage(other_shop, 1);
  assert public.reserve_reply(other_shop)->>'status' = 'reserved';
  raise notice 'ok - holds, cancellations, settlement, duplicate tokens, lowering and zero cap';
end $$;

reset role;
do $$
declare
  stale uuid;
begin
  update private.reply_holds set expires_at = clock_timestamp() - interval '1 second' returning id into strict stale;
  assert not public.finish_reply(stale, true);
  assert public.control_room()->1->>'reply_count' = '0';
  assert public.reserve_reply('00000000-0000-0000-0000-000000000002')->>'status' = 'reserved';
  raise notice 'ok - expired reservation cannot settle and frees capacity';
end $$;

set local role service_role;
do $$
declare
  sixth uuid := '00000000-0000-0000-0000-000000000006';
  shop uuid;
begin
  for shop in select id from public.organizations where id <> sixth loop
    assert public.update_usage(shop, new_beta => true);
    assert public.update_usage(shop, new_beta => true);
  end loop;
  begin
    perform public.update_usage(sixth, 1, true, true);
    assert false, 'Sixth enrollment accepted';
  exception when sqlstate 'P0001' then null;
  end;
  assert public.control_room()->5 @> '{"beta":false,"reply_cap":100,"paused":false}';
  assert public.update_usage('00000000-0000-0000-0000-000000000001', new_beta => false);
  assert public.update_usage(sixth, new_beta => true);
  assert (select count(*) from jsonb_array_elements(public.control_room()) m where m->>'beta' = 'true') = 5;
  assert not public.update_usage('00000000-0000-0000-0000-000000000007', 1);
  begin
    perform public.update_usage(sixth, 1000001);
    assert false, 'Invalid cap accepted';
  exception when invalid_parameter_value then null;
  end;
  raise notice 'ok - five explicit slots, conflicts roll back, removal and re-enrollment';
end $$;

reset role;
create function public.expect_denied(command text) returns void language plpgsql security invoker as $$
begin
  execute command;
  raise exception 'Unexpected access to %', command;
exception when insufficient_privilege then null;
end $$;

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
do $$ begin
  assert (select count(*) from public.usage) = 1;
  assert jsonb_array_length(public.my_usage()) = 1;
  assert public.my_usage()->0 @> '{"organization_id":"00000000-0000-0000-0000-000000000001","reply_count":1,"reply_cap":1,"message_only":true}';
  perform public.expect_denied('update public.usage set reply_cap = 100');
  perform public.expect_denied('delete from public.usage');
  perform public.expect_denied('insert into public.usage default values');
  perform public.expect_denied('select * from private.reply_holds');
  perform public.expect_denied('select * from private.beta_slots');
  perform public.expect_denied('select private.lock_usage(null)');
  perform public.expect_denied('select public.control_room()');
  perform public.expect_denied('select public.update_usage(null, 1)');
  perform public.expect_denied('select public.reserve_reply(null)');
  perform public.expect_denied('select public.finish_reply(null, true)');
end $$;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
do $$ begin
  assert (select count(*) from public.usage) = 2;
  assert jsonb_array_length(public.my_usage()) = 1;
  assert public.my_usage()->0 @> '{"organization_id":"00000000-0000-0000-0000-000000000002","reply_count":0,"reply_cap":1}';
  raise notice 'ok - owner and member see only their own usage with no edits or server RPCs';
end $$;
set local role anon;
do $$ begin
  perform public.expect_denied('select * from public.usage');
  perform public.expect_denied('select public.my_usage()');
  perform public.expect_denied('select public.control_room()');
  perform public.expect_denied('select public.update_usage(null, 1)');
  perform public.expect_denied('select public.reserve_reply(null)');
  perform public.expect_denied('select public.finish_reply(null, true)');
  raise notice 'ok - anonymous access denied';
end $$;
rollback;
\echo All Milestone 8 database rules passed.
