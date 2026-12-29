// /auth/signout: ends the session at Supabase and in this browser.

import { askSupabase, clearSession, getSession, isFromOurSite } from './_session.mjs';
import { redirect } from './_page.mjs';

export async function POST(request) {
  if (!isFromOurSite(request)) return new Response('Not allowed', { status: 403 });
  const { token } = await getSession(request);
  if (token) await askSupabase('/auth/v1/logout?scope=local', { method: 'POST', token });
  return redirect('/login', clearSession(request));
}

// Opening the address by itself doesn't sign anyone out, so a link or a preview can't do it by accident
export const GET = () => redirect('/app');
