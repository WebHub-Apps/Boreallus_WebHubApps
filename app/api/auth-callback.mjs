// /auth/callback: where Supabase's standard link lands. Our own email uses /auth/confirm instead.
// This one only works in the browser that asked for the link.
// It trades the link's code, plus this browser's secret, for a session.

import { askSupabase, makeCookie, missingSignInKeys, readCookie, sessionCookies } from './_session.mjs';
import { redirect } from './_page.mjs';

export async function GET(request) {
  const code = new URL(request.url).searchParams.get('code');
  const secret = readCookie(request, 'boreallis_login');
  if (missingSignInKeys().length || !code || !secret) return redirect('/login?message=link');

  const { ok, data } = await askSupabase('/auth/v1/token?grant_type=pkce', {
    method: 'POST',
    body: { auth_code: code, code_verifier: secret },
  });
  const forgetSecret = makeCookie(request, 'boreallis_login', '', 0);
  if (!ok) return redirect('/login?message=link', [forgetSecret]);
  return redirect('/app', [...sessionCookies(request, data), forgetSecret]); // always to /app, never an address from the link
}
