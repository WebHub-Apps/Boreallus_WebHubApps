-- Milestone 4: she may only say a fact after the owner approves it ("Teach her").
-- Run this before the Milestone 4 code goes live. The older code keeps working with it.

alter table public.facts add column approved boolean not null default false;

-- Everything already saved was written by the owner for her to say, so it stays approved
update public.facts set approved = true where approved_by is not null;
alter table public.facts alter column approved_by drop default;

-- The database keeps these rules itself, whatever the app sends:
-- a new fact is never approved, changing the words takes the approval away,
-- and "approved by" is always the signed-in person.
create function private.guard_fact_approval()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.approved = false;
  elsif (new.topic, new.body) is distinct from (old.topic, old.body) then
    new.approved = false;
  end if;

  if not new.approved then
    new.approved_by = null;
  elsif not old.approved then
    new.approved_by = (select auth.uid());
  end if;
  return new;
end;
$$;
revoke all on function private.guard_fact_approval() from public;

create trigger facts_approval before insert or update on public.facts
  for each row execute function private.guard_fact_approval();

-- Owners and admins may change the words and the approval, and nothing else
grant update (topic, body, approved) on public.facts to authenticated;
create policy "Owners and admins change facts" on public.facts
  for update to authenticated using (private.has_role(organization_id, array['owner', 'admin']))
  with check (private.has_role(organization_id, array['owner', 'admin']));

-- What a visitor's question may use: the business name and its approved facts. Nothing else gets out.
-- Visitors are not signed in, so it runs with the owner's rights instead of opening the tables to them.
create function public.agent_knowledge(business uuid)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'name', o.name,
    'facts', coalesce(
      (select jsonb_agg(jsonb_build_object('topic', f.topic, 'body', f.body) order by f.created_at, f.id)
       from public.facts f where f.organization_id = o.id and f.approved),
      '[]'::jsonb)
  )
  from public.organizations o where o.id = business;
$$;
revoke all on function public.agent_knowledge(uuid) from public;
grant execute on function public.agent_knowledge(uuid) to anon, authenticated;
