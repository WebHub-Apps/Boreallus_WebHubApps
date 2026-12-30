// The page and the JSON API go through the same server checks before any privileged call.
import { isId } from './_business.mjs';
import { readJson } from './_json.mjs';
import { safe } from './_page.mjs';
import { getSession, isAdmin, isFromOurSite } from './_session.mjs';
import { controlRoom, updateUsage } from './_usage.mjs';

export const ERRORS = {
  400: 'Check the business and settings. The monthly cap must be a whole number from 0 to 1,000,000.',
  401: 'Please sign in first.',
  403: 'You don’t have access to this action.',
  404: 'We couldn’t find this business.',
  409: 'Check that a beta spot is open and the cap covers replies already used or in progress.',
  503: 'We couldn’t reach the Control Room. Please try again in a moment.',
};

async function checkAdmin(request) {
  const { user, unavailable, cookies } = await getSession(request);
  if (unavailable) return { status: 503, cookies };
  if (!user) return { status: 401, cookies };
  if (!isAdmin(user)) return { status: 403, cookies };
  return { status: 200, cookies };
}

export async function loadControl(request) {
  const access = await checkAdmin(request);
  if (access.status !== 200) return access;
  return { ...await controlRoom(), cookies: access.cookies };
}

// A native form sends text. Convert only the exact values offered by its controls.
async function readSettingsForm(request) {
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/x-www-form-urlencoded') return null;
  const text = await request.text();
  if (text.length > 10_000) return null;
  const fields = new URLSearchParams(text);
  const values = Object.fromEntries(fields);
  if (fields.size !== Object.keys(values).length) return null;
  if (/^[0-9]{1,7}$/.test(values.reply_cap)) values.reply_cap = Number(values.reply_cap);
  for (const key of ['paused', 'beta']) {
    if (['true', 'false'].includes(values[key])) values[key] = values[key] === 'true';
  }
  return values;
}

function validSettings(values) {
  if (typeof values?.organization_id !== 'string' || !isId(values.organization_id)) return false;
  const changes = Object.keys(values).filter(name => name !== 'organization_id');
  return changes.length > 0 && changes.every(name => {
    const value = values[name];
    if (name === 'reply_cap') return Number.isInteger(value) && value >= 0 && value <= 1_000_000;
    return (name === 'paused' || name === 'beta') && typeof value === 'boolean';
  });
}

export async function saveControl(request, { form = false } = {}) {
  const access = await checkAdmin(request);
  if (access.status !== 200) return access;
  const { cookies } = access;
  const site = request.headers.get('sec-fetch-site');
  if (!isFromOurSite(request) || (site && site !== 'same-origin')) return { status: 403, cookies };
  const values = await (form ? readSettingsForm(request) : readJson(request)).catch(() => null);
  if (!validSettings(values)) return { status: 400, cookies };
  const { status } = await updateUsage(values);
  return { status, cookies, organization_id: values.organization_id };
}

// This read-only view appears in both the owner's workspace and the Control Room.
export function replyMeter(row) {
  if (!row) return '<p>Monthly usage is temporarily unavailable.</p>';
  const { period_month, reply_count, reply_cap, message_only } = row;
  const state = reply_count >= reply_cap ? 'Message only · cap reached' : message_only ? 'Message only' : 'AI replies on';
  return `<div class="usage-meter">
        <span>${safe(period_month)} UTC</span>
        <strong>${safe(reply_count)} / ${safe(reply_cap)} replies</strong>
        <progress aria-label="Monthly replies used" value="${safe(reply_count)}" max="${safe(reply_cap || 1)}"></progress>
        <span class="${message_only ? 'usage-paused' : 'usage-active'}">${state}</span>
      </div>`;
}
