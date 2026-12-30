// /auth/confirm: where the link in the email lands. It works in any browser.
// Opening it only shows a button. Mail apps often open links to check them,
// and that must not use up a link that works once.

import { askSupabase, isFromOurSite, makeCookie, missingSignInKeys, sessionCookies } from './_session.mjs';
import { readForm } from './_form.mjs';
import { redirect, safe, showPage, tryLater } from './_page.mjs';

const looksRight = token => /^[\w-]{20,200}$/.test(token ?? '');

export function GET(request) {
  const token = new URL(request.url).searchParams.get('token_hash');
  if (missingSignInKeys().length || !looksRight(token)) return redirect('/login?message=link');
  return showPage('Finish signing in', `    <p>You’ll be signed in on this browser. Only continue if you asked for this link.</p>
    <form method="post" action="/auth/confirm" data-wait="Signing in…">
      <input type="hidden" name="token_hash" value="${safe(token)}">
      <button>Sign in</button>
    </form>
    <script src="/forms.js"></script>`);
}

export async function POST(request) {
  if (!isFromOurSite(request)) return new Response('Not allowed', { status: 403 });
  const { token_hash } = await readForm(request);
  if (missingSignInKeys().length || !looksRight(token_hash)) return redirect('/login?message=link');

  const { ok, status, data } = await askSupabase('/auth/v1/verify', { method: 'POST', body: { type: 'email', token_hash } });
  if (status === 0 || status === 429 || status >= 500) return tryLater([]); // the link may still be good
  if (!ok || !data?.access_token) return redirect('/login?message=link');
  return redirect('/app', [...sessionCookies(request, data), makeCookie(request, 'boreallis_login', '', 0)]); // always to /app
}
