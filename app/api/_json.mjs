// Helpers for the addresses that answer with data instead of a page.

import { getSession, isFromOurSite } from './_session.mjs';

const MESSAGES = {
  400: 'Some details are missing or wrong.',
  401: 'Please sign in first.',
  403: 'You don’t have access to this.',
  404: 'We couldn’t find this business.',
  409: 'You already have the most businesses one person can add.',
  503: 'Please try again in a moment.',
};

export function sendJson(status, data, cookies = []) {
  const headers = new Headers({ 'Cache-Control': 'private, no-store' });
  cookies.forEach(cookie => headers.append('Set-Cookie', cookie));
  return Response.json(data, { status, headers });
}

// "fields" says which details are wrong, for example { name: 'Please write the business name.' }
export const sendError = (status, cookies, fields) => sendJson(status, { error: MESSAGES[status], ...(fields && { fields }) }, cookies);

// Gives back { session }, or { refused } with the answer to send right away
export async function needPerson(request) {
  const session = await getSession(request);
  if (session.user) return { session };
  return { refused: sendError(session.unavailable ? 503 : 401, session.cookies) };
}

// Reads what was sent. Gives back null unless it is a small JSON object from our own site.
export async function readJson(request, { publicWidget = false } = {}) {
  if (!request.headers.get('content-type')?.startsWith('application/json') || (!publicWidget && !isFromOurSite(request))) return null;
  const text = await request.text();
  if (text.length > 10_000) return null;
  try {
    const data = JSON.parse(text);
    return data && typeof data === 'object' && !Array.isArray(data) ? data : null;
  } catch {
    return null;
  }
}

// Only the three public, credential-free widget endpoints use these headers.
// Owner routes retain their same-origin and signed-in checks.
export function publicResponse(response) {
  response.headers.set('Access-Control-Allow-Origin', '*');
  return response;
}
export function widgetPreflight() {
  return new Response(null, { status: 204, headers: {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  } });
}
