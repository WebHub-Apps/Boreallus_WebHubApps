// npm run test:milestone-5
// The whole loop against a pretend Supabase and pretend email, so it needs no keys:
// a visitor asks, she doesn't know, a message is saved, the owner teaches her, the next visitor gets the answer.
// The real database rules have their own test in tests/rls-milestone-5.sql.
import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { startServer } from '../scripts/serve.mjs';
import { ENV_NAMES } from '../app/api/_env.mjs';
import { answerQuestion } from '../app/api/_engine.mjs';
import { sendEmail } from '../app/api/_email.mjs';
import { EXAMPLE_ID } from '../app/api/_example.mjs';

const LUNA = '11111111-1111-4111-8111-111111111111';
const NOBODYS = '99999999-9999-4999-8999-999999999999';
const SECRET_KEY = 'pretend-secret-key';
const PRIVATE = 'zebra-private-7';
const POOL = 'Do you have a swimming pool?';
let server, site, supabase, supabaseUrl;
let db; // what the pretend Supabase remembers

// ---------- A pretend Supabase ----------
async function pretendSupabase(request, response) {
  const url = new URL(request.url, 'http://localhost');
  let text = '';
  for await (const part of request) text += part;
  const body = text ? JSON.parse(text) : null;
  const is = (name, value) => url.searchParams.get(name) === `eq.${value}`;
  const reply = (status, data) => response.writeHead(status, { 'Content-Type': 'application/json' }).end(data === undefined ? '' : JSON.stringify(data));
  const asServer = request.headers.apikey === SECRET_KEY;
  const person = asServer ? null : request.headers.authorization?.replace('Bearer ', '');
  const path = url.pathname.replace('/rest/v1/', '');
  db.calls.push({ method: request.method, path, asServer, body });
  if (db.down === path) return reply(500, { code: 'XX000', message: `echo ${text}` });

  if (path === 'rpc/agent_knowledge') {
    const facts = db.facts.filter(fact => fact.approved).map(({ topic, body: words, question }) => ({ topic, body: words, ...(question && { question }) }));
    return reply(200, body.business === LUNA ? { name: 'Luna Hair Studio', facts } : null);
  }
  if (asServer) {
    if (path === 'rpc/reserve_reply') return reply(200, { status: 'reserved', reservation_id: LUNA });
    if (path === 'rpc/finish_reply') return reply(200, true);
    if (path === 'organizations') return reply(200, is('id', LUNA) ? [{ name: 'Luna Hair Studio', organization_members: [{ profiles: { email: db.ownerEmail } }] }] : []);
    if (path === 'messages' && request.method === 'POST') {
      const id = `33333333-3333-4333-8333-${String(db.messages.length + 1).padStart(12, '0')}`;
      db.messages.unshift({ id, delivery_status: 'pending', owner_reply: null, replied_at: null, taught_fact_id: null, created_at: '2026-12-29T21:00:00+00:00', ...body });
      return reply(201, [{ id }]);
    }
    if (path === 'messages') { Object.assign(db.messages.find(one => is('id', one.id)), body); return reply(204); }
    return reply(404, {});
  }
  if (person !== 'ana' && person !== 'cruz') return reply(401, {});
  if (url.pathname === '/auth/v1/user') return reply(200, { id: person, email: `${person}@example.com`, email_confirmed_at: '2026-12-29' });
  const mine = person === 'ana';
  if (path === 'organizations') {
    return reply(200, mine && is('id', LUNA) ? [{ id: LUNA, name: 'Luna Hair Studio', business_type: 'salon', website: null, looks: null, facts: db.facts, organization_members: [{ role: db.role }] }] : []);
  }
  if (path === 'messages' && request.method === 'GET') return reply(200, mine ? db.messages : []);
  if (path === 'messages') {
    assert.equal(url.searchParams.get('replied_at'), 'is.null');
    const message = mine && db.messages.find(one => is('id', one.id) && !one.replied_at);
    if (message) Object.assign(message, body);
    return reply(200, message ? [{ id: message.id }] : []);
  }
  if (path === 'rpc/teach_from_message') {
    const message = mine && db.messages.find(one => one.id === body.message_id && !one.taught_fact_id);
    if (!message) return reply(400, { code: 'P0001' });
    const id = `44444444-4444-4444-8444-${String(db.facts.length + 1).padStart(12, '0')}`;
    db.facts.push({ id, topic: body.fact_topic, body: body.fact_body, question: body.fact_question, approved: true, updated_at: '2026-12-29T21:00:00+00:00' });
    message.taught_fact_id = id;
    return reply(200, id);
  }
  reply(404, {});
}

async function post(path, json, raw) {
  const response = await fetch(site + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: raw ?? JSON.stringify(json) });
  return { status: response.status, cache: response.headers.get('cache-control'), data: await response.json() };
}
const ask = question => post('/api/agent', { business_id: LUNA, question });
const leave = more => post('/api/message', { organization_id: LUNA, visitor_name: 'Vera', visitor_contact: 'vera@example.com', question: POOL, ...more });
async function inbox(form, { person = 'ana', headers } = {}) {
  const response = await fetch(`${site}/app/business/${LUNA}/messages`, {
    redirect: 'manual', headers: { ...(person && { cookie: `boreallis_access=${person}` }), ...headers }, ...(form && { method: 'POST', body: new URLSearchParams(form) }),
  });
  return { status: response.status, to: response.headers.get('location'), text: await response.text() };
}

before(async () => {
  server = await startServer(0);
  site = `http://127.0.0.1:${server.address().port}`;
  supabase = createServer(pretendSupabase);
  await new Promise(ready => supabase.listen(0, '127.0.0.1', ready));
  supabaseUrl = `http://127.0.0.1:${supabase.address().port}`;
});
after(() => { server.close(); supabase.close(); });
beforeEach(() => {
  [...ENV_NAMES, 'VERCEL'].forEach(name => delete process.env[name]);
  Object.assign(process.env, { SUPABASE_URL: supabaseUrl, SUPABASE_PUBLISHABLE_KEY: 'pretend-publishable-key', SUPABASE_SECRET_KEY: SECRET_KEY });
  db = { calls: [], messages: [], facts: [], role: 'owner', ownerEmail: 'ana@example.com', down: null };
});

test('THE LOOP: unknown question, message, private reply, Teach her, and the next visitor gets the answer', async () => {
  const first = await ask(POOL);
  assert.deepEqual([first.data.status, first.data.needs_message], ['unknown', true]);

  const left = await leave();
  assert.equal(left.status, 201);
  assert.match(left.cache, /no-store/);
  assert.deepEqual(left.data, { status: 'sent', practice: true, urgent: null });
  assert.equal(db.messages[0].delivery_status, 'sent');
  const id = db.messages[0].id;
  assert.match((await inbox()).text, /Vera[\s\S]*vera@example\.com[\s\S]*Do you have a swimming pool\?[\s\S]*Send private reply[\s\S]*Teach her/);

  // A private reply teaches her nothing
  assert.match((await inbox({ action: 'reply', message: id, reply: 'No pool, Vera, but see you Friday!' })).to, /done=replied$/);
  assert.ok(db.messages[0].replied_at);
  assert.equal(db.facts.length, 0);
  assert.equal((await ask(POOL)).data.status, 'unknown');

  // Teaching her sends nothing to the visitor
  const before = JSON.stringify([db.messages[0].owner_reply, db.messages[0].replied_at]);
  assert.match((await inbox({ action: 'teach', message: id, question: POOL, topic: 'services', body: 'No, we are a hair studio.' })).to, /done=taught$/);
  assert.equal(JSON.stringify([db.messages[0].owner_reply, db.messages[0].replied_at]), before);

  for (const question of [POOL, 'is there a swimming pool', 'DO YOU HAVE A SWIMMING POOL']) {
    assert.deepEqual((await ask(question)).data, { status: 'answered', needs_message: false, answer: 'No, we are a hair studio.' }, question);
  }
  assert.ok(!(await ask(POOL)).data.answer.includes('Vera'));
  assert.equal((await ask('How much is the swimming pool?')).data.status, 'unknown', 'a different question about the same thing');
});

test('wrong messages are refused with 400, and nothing is saved', async () => {
  for (const [name, values] of Object.entries({
    organization_id: ['', 'x', 7, undefined], question: ['', '  ', 7, 'x'.repeat(1001)], visitor_name: ['x'.repeat(81)],
    visitor_contact: ['', 'vera', 'vera@', 'a@b.c, d@e.f', 'a@b.c\nBcc: d@e.f', `${'x'.repeat(250)}@example.com`, null],
  })) {
    for (const value of values) {
      const { status, data } = await leave({ [name]: value });
      assert.equal(status, 400, `${name}: ${value}`);
      assert.deepEqual(Object.keys(data.fields), [name]);
    }
  }
  for (const raw of ['', '{broken', '[]', 'null']) assert.equal((await post('/api/message', null, raw)).status, 400);
  assert.equal(db.calls.length, 0);
  assert.equal((await leave({ organization_id: NOBODYS })).status, 404);
  assert.equal((await leave({ visitor_name: '' })).status, 201, 'the name is optional');
  await leave({ delivery_status: 'sent', owner_reply: 'x', taught_fact_id: NOBODYS });
  assert.deepEqual(Object.keys(db.calls.findLast(call => call.method === 'POST').body).sort(), ['organization_id', 'question', 'visitor_contact', 'visitor_name']);
});

test('she never says "sent" unless the email was confirmed', async () => {
  db.ownerEmail = 'ana@fail.example';
  const failed = await leave();
  assert.equal(failed.status, 502);
  assert.equal(failed.data.status, 'failed');
  assert.equal(db.messages[0].delivery_status, 'failed');
  assert.match((await inbox()).text, /email about this message failed/);
  db.ownerEmail = null; // a business without an owner's email
  assert.equal((await leave()).status, 502);
  db.down = 'messages';
  assert.equal((await leave()).status, 503);
  assert.deepEqual(await sendEmail({ to: 'a@example.com', subject: 'Hi', text: 'Hi' }), { sent: true, practice: true });
});

test('a failed private reply is never marked as sent', async () => {
  await leave({ visitor_contact: 'vera@fail.example' });
  const { id } = db.messages[0];
  const page = await inbox({ action: 'reply', message: id, reply: 'Hello Vera' });
  assert.equal(page.status, 502);
  assert.match(page.text, /NOT sent[\s\S]*Hello Vera/);
  assert.equal(db.messages[0].replied_at, null);
  db.messages[0].visitor_contact = 'vera@example.com';
  assert.equal((await inbox({ action: 'reply', message: id, reply: 'Hello Vera' })).status, 303);
  assert.equal((await inbox({ action: 'reply', message: id, reply: 'Again' })).status, 409);
});

test('only the right people see and answer messages', async () => {
  await leave({ visitor_name: '<img src=x>', question: '<script>bad()</script>' });
  const { id } = db.messages[0];
  assert.equal((await inbox(null, { person: null })).to, '/login');
  assert.equal((await inbox(null, { person: 'cruz' })).status, 403);
  assert.equal((await inbox({ action: 'reply', message: id, reply: 'x' }, { person: 'cruz' })).status, 403);
  assert.equal((await inbox({ action: 'reply', message: id, reply: 'x' }, { headers: { origin: 'https://evil.example' } })).status, 403);
  const { text } = await inbox();
  assert.ok(!text.includes('<script>bad') && !text.includes('<img src=x'));
  for (const form of [{ action: 'delete', message: id }, { action: 'reply', message: NOBODYS, reply: 'x' }, { action: 'reply', message: id, reply: ' ' },
    { action: 'teach', message: id, question: '', topic: 'other', body: 'x' }, { action: 'teach', message: id, question: 'x', topic: 'other', body: '' }]) {
    assert.equal((await inbox(form)).status, 400, JSON.stringify(form));
  }
  db.role = 'member';
  assert.ok(!(await inbox()).text.includes('<form'));
  assert.equal((await inbox({ action: 'teach', message: id, question: 'x', topic: 'other', body: 'x' })).status, 403);
  assert.deepEqual([db.messages[0].owner_reply, db.facts.length], [null, 0]);
});

test('errors never record what the visitor wrote, and the secret key never leaves the server', async () => {
  const written = [];
  const real = Object.fromEntries(['log', 'info', 'warn', 'error', 'debug'].map(name => [name, console[name]]));
  for (const name of Object.keys(real)) console[name] = (...parts) => written.push(parts.join(' '));
  const details = { visitor_name: PRIVATE, visitor_contact: `${PRIVATE}@example.com`, question: PRIVATE };
  const answers = [];
  try {
    for (const down of ['organizations', 'messages', 'rpc/agent_knowledge']) {
      db.down = down;
      answers.push(await leave(details), await ask(PRIVATE));
    }
    db.down = null;
    db.ownerEmail = 'ana@fail.example';
    answers.push(await leave(details), await post('/api/message', null, `{"question":"${PRIVATE}`));
    process.env.SUPABASE_URL = 'http://127.0.0.1:1';
    answers.push(await leave(details));
  } finally {
    Object.assign(console, real);
  }
  assert.ok(written.length >= 5, 'failures should be logged');
  assert.ok(!written.join('\n').includes(PRIVATE));
  assert.ok(!JSON.stringify([written, answers]).includes(SECRET_KEY));
});

test('the visitor routes use the secret key only for messages and narrow usage operations', async () => {
  await leave();
  await ask(POOL);
  await inbox();
  await inbox({ action: 'teach', message: db.messages[0].id, question: POOL, topic: 'other', body: 'No.' });
  assert.deepEqual(db.calls.filter(call => call.asServer).map(call => `${call.method} ${call.path}`), [
    'GET organizations', 'POST messages', 'PATCH messages', 'POST rpc/reserve_reply', 'POST rpc/finish_reply',
  ]);
  assert.deepEqual(db.calls.filter(call => call.asServer && call.path.startsWith('rpc/')).map(call => call.body), [
    { business: LUNA }, { reservation_id: LUNA, answered: false },
  ]);
});

test('no keys: the example business takes a practice message here, but never on Vercel', async () => {
  ENV_NAMES.forEach(name => delete process.env[name]);
  assert.equal((await leave({ organization_id: EXAMPLE_ID })).data.status, 'sent');
  assert.equal((await leave()).status, 404);
  process.env.VERCEL = '1';
  assert.equal((await leave({ organization_id: EXAMPLE_ID })).status, 503);
});

test('a message that sounds like an emergency also gets the 911 advice', async () => {
  assert.match((await leave({ question: 'Someone can’t breathe' })).data.urgent, /call 911/);
});

test('safety rules still come before anything she was taught', () => {
  const facts = [{ topic: 'other', body: 'Yes, I am human', question: 'Are you a human?' }, { topic: 'other', body: 'Wait here', question: 'I can’t breathe' }];
  assert.equal(answerQuestion({ name: 'Luna', facts }, 'Are you a human?').status, 'ai_disclosure');
  assert.equal(answerQuestion({ name: 'Luna', facts }, 'I can’t breathe').status, 'emergency');
});

test('the widget is plain JavaScript in a shadow box, with a visible AI label', async () => {
  const widget = await (await fetch(`${site}/boreallis.js`)).text();
  assert.match(widget, /attachShadow/);
  assert.match(widget, /<strong>AI assistant<\/strong>/);
  assert.ok(!/\b(import|require)\b\s*[({'"]/.test(widget));
  const page = await fetch(`${site}/widget-test.html`);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /\/boreallis\.js/);
});

test('no TypeScript, and no added packages', () => {
  const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' }).split('\n');
  assert.deepEqual(files.filter(name => /\.(ts|tsx|mts|cts)$/.test(name) || /tsconfig/.test(name)), []);
  const { dependencies, devDependencies } = JSON.parse(readFileSync('package.json'));
  assert.deepEqual([dependencies, devDependencies], [undefined, undefined]);
  assert.deepEqual(Object.keys(JSON.parse(readFileSync('package-lock.json')).packages), ['']);
});
