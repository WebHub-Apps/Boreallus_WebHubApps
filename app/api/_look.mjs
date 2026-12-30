// Public appearance only. No facts, member identities, credentials or private messages.
import { CHARACTERS, CHAT_BOXES, isId, clean, statusFor } from './_business.mjs';
import { askSupabase, isFromOurSite, missingSignInKeys } from './_session.mjs';

export const DEFAULT_LOOK = Object.freeze({
  character_id: 'boreallis', box_style: 'glass', voice_enabled: false,
  color: '#6457fb', mode: 'dark', her_name: 'Boreallis', greeting: 'Hi! What would you like to know?',
});

export function checkLook(input) {
  const errors = {};
  const { character_id, box_style, voice_enabled } = input ?? {};
  if (typeof character_id !== 'string' || !Object.hasOwn(CHARACTERS, character_id)) errors.character_id = 'Choose a character.';
  if (typeof box_style !== 'string' || !Object.hasOwn(CHAT_BOXES, box_style)) errors.box_style = 'Choose a box style.';
  if (typeof voice_enabled !== 'boolean') errors.voice_enabled = 'Choose whether to enable voice.';
  return { errors, changes: { character: character_id, chat_box: box_style, voice_enabled } };
}

export function publicLook(row) {
  if (!row || Object.keys(checkLook(row).errors).length) return null;
  const name = clean(row.her_name);
  const greeting = clean(row.greeting);
  if (!/^#[0-9a-f]{6}$/.test(row.color ?? '') || !['light', 'dark'].includes(row.mode) ||
      !name || name.length > 18 || !greeting || greeting.length > 120) return null;
  return { character_id: row.character_id, box_style: row.box_style, voice_enabled: row.voice_enabled,
    color: row.color, mode: row.mode, her_name: name, greeting };
}

export async function saveLook(session, id, changes) {
  if (!isId(id)) return { status: 400 };
  const answer = await askSupabase(
    `/rest/v1/looks?organization_id=eq.${id}&select=organization_id`,
    { method: 'PATCH', token: session.token, body: changes, prefer: 'return=representation' },
  );
  return { status: answer.ok ? (answer.data?.length === 1 ? 200 : 403) : statusFor(answer) };
}

// Same-origin testing is unchanged. External embeds must use the registered website.
// Never accept credentials, reflect a user-supplied origin, or change owner-route guards.
export async function widgetOriginAllowed(request, id) {
  if (isFromOurSite(request)) return true;
  if (!isId(id) || missingSignInKeys().length) return false;
  const origin = request.headers.get('origin');
  try {
    const url = new URL(origin);
    if (!['http:', 'https:'].includes(url.protocol) || url.origin !== origin) return false;
  } catch { return false; }
  const result = await askSupabase('/rest/v1/rpc/widget_origin_allowed', { method: 'POST', body: { business: id, site: origin } });
  return result.ok && result.data === true;
}
