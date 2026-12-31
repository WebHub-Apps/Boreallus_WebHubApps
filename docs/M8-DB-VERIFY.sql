-- Run after 0006_usage.sql and before merging. Expect one row, all true.
-- Catalogs only. This never reads customer records or calls an app function.
with server_calls as (
  select to_regprocedure(signature) as id from (values
    ('public.reserve_reply(uuid)'),
    ('public.finish_reply(uuid,boolean)'),
    ('public.update_usage(uuid,integer,boolean,boolean)'),
    ('public.control_room()')
  ) as calls(signature)
), private_tables as (
  select to_regclass('private.reply_holds') as id union all
  select to_regclass('private.beta_slots')
)
select
  (select count(*) = 6 from information_schema.columns
    where table_schema = 'public' and table_name = 'usage' and is_nullable = 'NO'
      and column_name in ('organization_id', 'period_month', 'reply_count', 'reply_cap', 'paused', 'updated_at')
  ) as usage_ready,
  (select count(*) = 3 from pg_constraint where conrelid = to_regclass('public.usage')
    and ((contype = 'p' and pg_get_constraintdef(oid) = 'PRIMARY KEY (organization_id, period_month)')
      or (contype = 'f' and confrelid = 'public.organizations'::regclass)
      or (contype = 'c' and conname = 'usage_hard_ceiling' and convalidated))
  ) as keys_and_cap,
  exists (select 1 from pg_class where oid = to_regclass('public.usage') and relrowsecurity)
    and (select count(*) = 1 and bool_and(cmd = 'SELECT' and roles = array['authenticated']::name[]
      and policyname = 'Members read their usage' and qual like '%has_role%')
      from pg_policies where schemaname = 'public' and tablename = 'usage') as member_rls,
  coalesce(has_table_privilege('authenticated', to_regclass('public.usage'), 'SELECT')
    and not has_table_privilege('authenticated', to_regclass('public.usage'), 'INSERT,UPDATE,DELETE,TRUNCATE')
    and not has_table_privilege('anon', to_regclass('public.usage'), 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE'), false)
    as read_only,
  (select count(*) = 2 and bool_and(c.relrowsecurity
      and not has_table_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
      and not has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE'))
    from private_tables t join pg_class c on c.oid = t.id
  ) as private_controls,
  (select count(*) = 4 and bool_and(p.prosecdef and p.proconfig @> array['search_path=""']
      and has_function_privilege('service_role', p.oid, 'EXECUTE')
      and not has_function_privilege('anon', p.oid, 'EXECUTE')
      and not has_function_privilege('authenticated', p.oid, 'EXECUTE'))
    from server_calls s join pg_proc p on p.oid = s.id
  ) as server_only,
  (select count(*) = 2 and bool_and(not p.prosecdef and p.provolatile = 's'
      and has_function_privilege('authenticated', p.oid, 'EXECUTE')
      and not has_function_privilege('anon', p.oid, 'EXECUTE'))
    from pg_proc p where p.oid in (to_regprocedure('public.my_usage()'), to_regprocedure('private.current_usage()'))
  ) as owner_meter;
