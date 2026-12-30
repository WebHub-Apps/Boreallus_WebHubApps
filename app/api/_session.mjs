// Who is signed in? Everything about sign-in happens here, on the server.
// The browser only holds cookies that its own scripts can't read.

import { getEnvReadiness } from './_env.mjs';

const NEEDED = ['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY'];
const DAY = 60 * 60 * 24;

// Which sign-in settings are missing? Names only.
export const missingSignInKeys = () => getEnvReadiness().missing.filter(name => NEEDED.includes(name));
// And for the few things the server does by itself?
export const missingServerKeys = () => getEnvReadiness().missing.filter(name => ['SUPABASE_URL', 'SUPABASE_SECRET_KEY'].includes(name));

// Ask Supabase something. Always gives back { ok, status, data } and never crashes.
// "asServer" uses the secret key, which skips the privacy rules. Only _messages.mjs and the narrow usage RPCs may use it.
export async function askSupabase(path, { method = 'GET', token, body, prefer, asServer } = {}) {
  const key = (asServer ? process.env.SUPABASE_SECRET_KEY : process.env.SUPABASE_PUBLISHABLE_KEY).trim();
  const headers = { apikey: key, 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  else if (asServer && !key.startsWith('sb_')) headers.Authorization = `Bearer ${key}`; // Supabase's older kind of key
  if (prefer) headers.Prefer = prefer;
  try {
    const url = process.env.SUPABASE_URL.trim().replace(/\/+$/, '') + path;
    const response = await fetch(url, { method, headers, body: body && JSON.stringify(body), signal: AbortSignal.timeout(8000) });
    const data = await response.json().catch(() => null); // some answers have no body
    return { ok: response.ok, status: response.status, data };
  } catch {
    return { ok: false, status: 0, data: null }; // no connection, or it took too long
  }
}

// ---------- Cookies ----------

export function readCookie(request, name) {
  const pairs = (request.headers.get('cookie') ?? '').split('; ').map(pair => pair.split(/=(.*)/s));
  return pairs.find(([key]) => key === name)?.[1] || null;
}

// HttpOnly: scripts can't read it. Lax: other websites can't use it to post forms as you.
export function makeCookie(request, name, value, seconds) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${seconds}${secure}`;
}

export const sessionCookies = (request, session) => [
  makeCookie(request, 'boreallis_access', session.access_token, session.expires_in),
  makeCookie(request, 'boreallis_refresh', session.refresh_token, 30 * DAY),
];

export const clearSession = request => [
  makeCookie(request, 'boreallis_access', '', 0),
  makeCookie(request, 'boreallis_refresh', '', 0),
];

// ---------- The person ----------

// Gives back { user, token, cookies }, or { user: null } when nobody is signed in.
// "unavailable" means Supabase didn't answer, so we can't tell.
export async function getSession(request) {
  if (missingSignInKeys().length) return { user: null, cookies: [] };

  const access = readCookie(request, 'boreallis_access');
  if (access) {
    // Supabase checks the token itself, so a made-up cookie is refused
    const { ok, status, data } = await askSupabase('/auth/v1/user', { token: access });
    if (ok) return { user: data, token: access, cookies: [] };
    if (status !== 401 && status !== 403) return { user: null, unavailable: true, cookies: [] };
  }

  // The short pass ran out. Use the long one to get a new pair.
  const refresh = readCookie(request, 'boreallis_refresh');
  if (refresh) {
    const { ok, status, data } = await askSupabase('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: refresh } });
    if (ok) return { user: data.user, token: data.access_token, cookies: sessionCookies(request, data) };
    if (status === 0 || status === 429 || status >= 500) return { user: null, unavailable: true, cookies: [] };
  }
  return { user: null, cookies: access || refresh ? clearSession(request) : [] };
}

// WebHub Apps' own admin. Decided here from the confirmed email, never from the browser.
export function isAdmin(user) {
  const admin = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  return Boolean(admin && user.email_confirmed_at && user.email?.toLowerCase() === admin);
}

// Forms may only be sent from our own pages
export function isFromOurSite(request) {
  const origin = request.headers.get('origin');
  return !origin || origin === new URL(request.url).origin;
}
