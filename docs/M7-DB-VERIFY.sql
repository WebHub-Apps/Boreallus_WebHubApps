-- Run after 0005_widget_look_voice.sql, before merging. No customer data read or changed.
select
  exists (select 1 from information_schema.columns where table_schema='public' and table_name='looks'
    and column_name='voice_enabled' and is_nullable='NO' and column_default='false') as voice_column_ready,
  (select relrowsecurity from pg_class where oid='public.looks'::regclass) as rls_enabled,
  exists (select 1 from pg_policies where schemaname='public' and tablename='looks'
    and policyname='Owners and admins change their look' and cmd='UPDATE') as update_policy_ready,
  has_column_privilege('authenticated','public.looks','voice_enabled','UPDATE') as authenticated_update,
  not has_column_privilege('anon','public.looks','voice_enabled','UPDATE') as anon_update_blocked,
  to_regprocedure('public.widget_look(uuid)') is not null as public_look_ready,
  to_regprocedure('public.widget_origin_allowed(uuid,text)') is not null as origin_check_ready;
