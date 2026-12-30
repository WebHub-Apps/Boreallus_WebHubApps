// The /login page. GET shows the form. POST emails a sign-in link.

import { createHash, randomBytes } from 'node:crypto';
import { askSupabase, isFromOurSite, makeCookie, missingSignInKeys, readCookie } from './_session.mjs';
import { redirect, safe, showPage } from './_page.mjs';

// The address bar only carries a short word. The sentence is chosen here.
const MESSAGES = {
  sent: 'Check your email now and use the newest link. It works once, for a short time, and signs you in on the browser where you open it.',
  email: 'That doesn’t look like an email address. Please try again.',
  wait: 'Too many tries. Wait a minute, then ask for a new link.',
  send: 'We couldn’t send the email. Please try again in a few minutes.',
  link: 'That link is too old or was already used. Ask for a new one here, and open the newest email.',
};

export function GET(request) {
  const missing = missingSignInKeys();
  if (missing.length) {
    return showPage('Sign in', `    <p role="status">Sign-in isn’t set up yet. Missing: ${safe(missing.join(', '))}</p>`);
  }
  if (readCookie(request, 'boreallis_access')) return redirect('/app');

  const word = new URL(request.url).searchParams.get('message');
  const message = Object.hasOwn(MESSAGES, word ?? '') ? MESSAGES[word] : '';
  return showPage('Sign in', `    <p role="status">${message}</p>
    <form method="post" action="/login" data-wait="Sending…">
      <label for="email">Your email</label>
      <input id="email" name="email" type="email" autocomplete="email" maxlength="254" required>
      <button>Email me a link</button>
    </form>
    <p>No password needed. We’ll send you a link to sign in.</p>
    <script src="/forms.js"></script>`);
}

export async function POST(request) {
  if (!isFromOurSite(request)) return new Response('Not allowed', { status: 403 });
  if (missingSignInKeys().length) return redirect('/login');

  const form = await request.formData().catch(() => new FormData());
  const email = String(form.get('email') ?? '').trim();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return redirect('/login?message=email');

  // Our email links to /auth/confirm, which works in any browser and doesn't need this secret.
  // The secret is for Supabase's standard link, which lands on /auth/callback. (This method is called PKCE.)
  const secret = randomBytes(32).toString('base64url');
  const fingerprint = createHash('sha256').update(secret).digest('base64url');

  const back = `${new URL(request.url).origin}/auth/callback`;
  const { ok, status, data } = await askSupabase(`/auth/v1/otp?redirect_to=${encodeURIComponent(back)}`, {
    method: 'POST',
    body: { email, create_user: true, code_challenge: fingerprint, code_challenge_method: 's256' },
  });
  if (!ok) {
    console.error('Sign-in email failed:', status, data?.error_code ?? 'no code'); // never the address
    return redirect(status === 429 ? '/login?message=wait' : '/login?message=send');
  }
  return redirect('/login?message=sent', [makeCookie(request, 'boreallis_login', secret, 60 * 60)]);
}
