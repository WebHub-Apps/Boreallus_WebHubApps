// Everything about businesses: check what someone typed, save it, and read it back.
// The pages and the JSON addresses both use this file, so the rules are the same everywhere.
// The database checks again with its own rules, so a mistake here can't show one business to another.

import { askSupabase } from './_session.mjs';

export const TYPES = { salon: 'Salon or spa', repair: 'Repair or home service', pets: 'Pets', food: 'Food', other: 'Something else' };
export const MODES = { dark: 'Dark', light: 'Light' };
export const CHARACTERS = { boreallis: 'Boreallis', robot: 'Robot', animal: 'Animal', drawn: 'Drawn person', real: 'Realistic person' };
export const CHAT_BOXES = { glass: 'Glass', clean: 'Clean', bubble: 'Bubble', side: 'Side panel' };
export const TOPICS = { hours: 'Hours', services: 'Services', prices: 'Prices', policies: 'Policies', other: 'Something else' };

export const isId = text => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(text ?? '');

// ---------- Checking ----------

// Text only, with no hidden characters and no spaces at the ends
export const clean = value => (typeof value === 'string' ? value.replace(/\r\n/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim() : '');
export const oneLine = value => clean(value).replace(/\s+/g, ' ');

// Turns "lunahair.com/about" into "https://lunahair.com". Gives back null if it isn't a website.
function websiteAddress(text) {
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`);
    const good = ['http:', 'https:'].includes(url.protocol) && url.hostname.includes('.') && url.origin.length <= 200;
    return good ? url.origin : null;
  } catch {
    return null;
  }
}

// Gives back { details, errors }. No errors means it is safe to save.
// Only the names below are kept. Anything else that was sent, such as an owner, is thrown away.
export function checkBusiness(input) {
  const errors = {};
  const text = (name, max, message) => {
    const value = oneLine(input[name]);
    if (!value || value.length > max) errors[name] = message;
    return value;
  };
  const choice = (name, choices) => {
    const value = oneLine(input[name]);
    if (!Object.hasOwn(choices, value)) errors[name] = 'Please choose one from the list.';
    return value;
  };
  const optional = name => {
    const value = clean(input[name]);
    if (value.length > 500) errors[name] = 'Please use 500 characters or fewer.';
    return value || null;
  };

  const details = {
    name: text('name', 120, 'Please write the business name, up to 120 characters.'),
    type: choice('type', TYPES),
    website: null,
    color: oneLine(input.color).toLowerCase(),
    mode: choice('mode', MODES),
    character: choice('character', CHARACTERS),
    chat_box: choice('chat_box', CHAT_BOXES),
    her_name: text('her_name', 18, 'Please give her a name, up to 18 characters.'),
    greeting: text('greeting', 120, 'Please write her greeting, up to 120 characters.'),
    questions: [],
    hours: optional('hours'),
    services: optional('services'),
  };

  const website = oneLine(input.website);
  if (website) {
    details.website = websiteAddress(website);
    if (!details.website) errors.website = 'That doesn’t look like a website. Try something like lunahair.com.';
  }
  if (!/^#[0-9a-f]{6}$/.test(details.color)) errors.color = 'Please choose a color.';

  // The form sends one question on each line. JSON sends a list.
  const questions = Array.isArray(input.questions) ? input.questions : clean(input.questions).split('\n');
  details.questions = questions.map(oneLine).filter(Boolean);
  if (details.questions.length > 5 || details.questions.some(question => question.length > 80)) {
    errors.questions = 'Please write up to 5 questions, each 80 characters or fewer.';
  }
  return { details, errors };
}

export function checkFact(input) {
  const errors = {};
  const topic = oneLine(input.topic);
  const body = clean(input.body);
  if (!Object.hasOwn(TOPICS, topic)) errors.topic = 'Please choose one from the list.';
  if (!body || body.length > 500) errors.body = 'Please write the fact, up to 500 characters.';
  return { fact: { topic, body }, errors };
}

// ---------- Saving and reading ----------
// "token" is the signed-in person's pass. The database uses it to decide what they may see or save.

// Our own answer codes: 400 wrong details, 401 signed out, 403 not yours, 409 too many, 503 try later
export function statusFor({ status, data }) {
  if (data?.code === 'P0001') return 409;
  if (data?.code === '42501') return 403;
  if (['23514', '23502'].includes(data?.code)) return 400;
  return status === 401 ? 401 : 503;
}

export async function listBusinesses(session) {
  const answer = await askSupabase(
    `/rest/v1/organization_members?select=role,organizations(id,name)&user_id=eq.${encodeURIComponent(session.user.id)}&order=created_at`,
    session,
  );
  if (!answer.ok) return { status: statusFor(answer) };
  return { status: 200, businesses: answer.data.map(row => ({ id: row.organizations?.id, name: row.organizations?.name, role: row.role })) };
}

export async function readBusiness(session, id) {
  const answer = await askSupabase(
    '/rest/v1/organizations?select=id,name,business_type,website'
    + ',looks(color,mode,character,chat_box,her_name,greeting,questions,voice_enabled)'
    + ',facts(id,topic,body,question,approved,created_at,updated_at),organization_members(role)'
    + `&id=eq.${id}&organization_members.user_id=eq.${encodeURIComponent(session.user.id)}&facts.order=created_at`,
    session,
  );
  if (!answer.ok) return { status: statusFor(answer) };
  // The database hides other people's businesses, so "not yours" and "doesn't exist" look the same
  if (!answer.data.length) return { status: 403 };
  const { organization_members: members, looks, ...business } = answer.data[0];
  return { status: 200, business: { ...business, look: looks, role: members[0]?.role } };
}

export async function createBusiness(session, details) {
  const answer = await askSupabase('/rest/v1/rpc/create_business', { token: session.token, method: 'POST', body: { details } });
  return answer.ok ? { status: 201, id: answer.data } : { status: statusFor(answer) };
}

export async function addFact(session, businessId, { topic, body }) {
  const answer = await askSupabase('/rest/v1/facts', { token: session.token, method: 'POST', body: { organization_id: businessId, topic, body } });
  return { status: answer.ok ? 201 : statusFor(answer) };
}

// Changes the words of a fact, or its approval. "seen" is when the version on the person's screen was saved.
// If someone else changed the fact since then, nothing happens, so nobody approves words they haven't read.
// New words always lose their approval. The database does that by itself.
export async function changeFact(session, businessId, factId, seen, changes) {
  if (!isId(factId) || !/^[\d\-T:.+Z]{10,40}$/.test(seen ?? '')) return { status: 409 };
  const answer = await askSupabase(
    `/rest/v1/facts?id=eq.${factId}&organization_id=eq.${businessId}&updated_at=eq.${encodeURIComponent(seen)}&select=id`,
    { token: session.token, method: 'PATCH', body: changes, prefer: 'return=representation' },
  );
  if (!answer.ok) return { status: statusFor(answer) };
  return { status: answer.data?.length ? 200 : 409 };
}
