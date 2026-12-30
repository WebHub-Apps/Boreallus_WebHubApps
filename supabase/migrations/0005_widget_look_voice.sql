-- Add only the missing preference. Old create_business continues to use the default.
begin;
alter table public.looks add column voice_enabled boolean not null default false;

grant update (character, chat_box, voice_enabled) on public.looks to authenticated;
create policy "Owners and admins change their look" on public.looks
  for update to authenticated
  using (private.has_role(organization_id, array['owner', 'admin']))
  with check (private.has_role(organization_id, array['owner', 'admin']));

-- The look is published on the business website. Keep all other rows/columns private.
-- This deliberately scoped read is callable without a signed-in visitor, like agent_knowledge.
create function public.widget_look(business uuid)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'character_id', l.character, 'box_style', l.chat_box,
    'voice_enabled', l.voice_enabled, 'color', l.color, 'mode', l.mode,
    'her_name', l.her_name, 'greeting', l.greeting
  )
  from public.looks l where l.organization_id = business;
$$;
revoke all on function public.widget_look(uuid) from public;
grant execute on function public.widget_look(uuid) to anon, authenticated;
-- Only the saved website may use cross-origin visitor POSTs. The same-origin
-- test page still works. This exposes a boolean, not the organizations table.
create function public.widget_origin_allowed(business uuid, site text)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.organizations o
    where o.id = business and o.website = site);
$$;
revoke all on function public.widget_origin_allowed(uuid, text) from public;
grant execute on function public.widget_origin_allowed(uuid, text) to anon, authenticated;
commit;
