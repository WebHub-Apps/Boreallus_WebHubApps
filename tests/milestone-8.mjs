// Run the real HTTP routes, cookie checks and adapters with fictional services.
// For actual PostgreSQL locks and privileges see tests/rls-milestone-8.sql.
import test, { before, after, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers/promises';
import { startServer } from '../scripts/serve.mjs';
import { ENV_NAMES } from '../app/api/_env.mjs';
import { EXAMPLE_ID } from '../app/api/_example.mjs';
import { exampleCounter } from '../app/api/_usage.mjs';
import './m8-widget.mjs';

const org = '11111111-1111-4111-8111-111111111111';
const approved = 'We open at 9 a.m.';
const privateText = 'private-visitor-text-m8';
const key = 'fictional-server';
const realFetch = globalThis.fetch;
const realError = console.error;
const json = (data, status = 200) => Response.json(data, { status });
const room = '/api/control-room';
const page = '/app/control-room';
let server, base, row, holds, calls, logs, failure;
const count = name => calls.filter(call => call.name === name).length;
const view = () => ({ ...row, message_only: row.paused || row.reply_count >= row.reply_cap });

before(async () => {
  server = await startServer(0);
  base = 'http://127.0.0.1:' + server.address().port;
});
after(() => server.close());
function zeroKeys() {
  for (const name of [...ENV_NAMES, 'VERCEL']) delete process.env[name];
}
beforeEach(() => {
  zeroKeys();
  Object.assign(process.env, {
    SUPABASE_URL: 'https://db.example', SUPABASE_PUBLISHABLE_KEY: 'fictional-public',
    SUPABASE_SECRET_KEY: key, ADMIN_EMAIL: ' Nick@example.test ', ANTHROPIC_API_KEY: 'fictional',
  });
  row = {
    organization_id: org, name: '<Beta>', period_month: '2026-12', reply_count: 0,
    reply_cap: 2, paused: false, beta: false, approved_facts: 1, message_count: 0,
  };
  holds = new Set();
  calls = [];
  logs = [];
  failure = '';
  console.error = (...args) => logs.push(args.join(' '));
  globalThis.fetch = services;
});
afterEach(() => {
  globalThis.fetch = realFetch;
  console.error = realError;
  zeroKeys();
  assert.ok(!logs.join('\n').includes(privateText));
  assert.ok(!logs.join('\n').includes(key));
  assert.ok(!calls.some(call => call.name === 'unexpected'));
});

async function services(url, options) {
  const { hostname, pathname } = new URL(url);
  const name = hostname === 'db.example' ? pathname.split('/').at(-1)
    : hostname === 'api.anthropic.com' ? 'claude' : hostname === 'api.resend.com' ? 'resend' : 'unexpected';
  const body = options.body && JSON.parse(options.body);
  const headers = new Headers(options.headers);
  const auth = headers.get('authorization');
  calls.push({ name, body, auth, apiKey: headers.get('apikey') });
  if (failure === name) throw new Error(privateText);
  if (name === 'user') {
    if (auth === 'Bearer forged') return json({}, 401);
    const email = auth === 'Bearer owner' ? 'owner@example.test' : 'nick@example.test';
    return json({ id: 'person', email, email_confirmed_at: auth === 'Bearer unconfirmed' ? null : '2026-12-01' });
  }
  if (name === 'organization_members') return json([{ role: 'owner', organizations: { id: org, name: row.name } }]);
  if (name === 'my_usage') return json([view()]);
  if (name === 'agent_knowledge') return json({ name: 'Studio', facts: [{ topic: 'hours', body: approved }] });
  if (name === 'claude') {
    await setImmediate(); // Let concurrent questions reach the same last slot.
    const choice = failure === 'unknown' ? { status: 'unknown', fact_ids: [] } : { status: 'answered', fact_ids: [1] };
    return json({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(choice) }] });
  }
  if (name === 'resend') return json({ id: 'practice-email' });
  if (headers.get('apikey') !== key) return json({}, 403);
  if (name === 'control_room') return json([view()]);
  if (name === 'update_usage') {
    if (body.business !== org) return json(false);
    if (body.new_cap != null && body.new_cap < row.reply_count + holds.size) return json({ code: 'P0001' }, 400);
    row.reply_cap = body.new_cap ?? row.reply_cap;
    row.paused = body.new_paused ?? row.paused;
    row.beta = body.new_beta ?? row.beta;
    return json(true);
  }
  if (name === 'reserve_reply') {
    if (failure === 'bad-token') return json({ status: 'reserved', reservation_id: 'invalid' });
    const full = row.reply_count + holds.size >= row.reply_cap;
    if (row.paused || full) return json({ status: 'message_only', cap_reached: full });
    const token = randomUUID();
    holds.add(token);
    return json({ status: 'reserved', reservation_id: token });
  }
  if (name === 'finish_reply') {
    if (!holds.delete(body.reservation_id) || failure === 'expired') return json(false);
    if (body.answered) row.reply_count++;
    return json(true);
  }
  if (name === 'organizations') return json([{ name: 'Studio', organization_members: [{ profiles: { email: 'owner@example.test' } }] }]);
  if (name === 'messages') return options.method === 'POST' ? json([{ id: randomUUID() }], 201) : new Response(null, { status: 204 });
  return json({}, 404);
}

function request(path, token, data, origin = base) {
  const headers = { origin, 'x-admin': 'true', cookie: 'admin=true' + (token ? '; boreallis_access=' + token : '') };
  const body = data instanceof URLSearchParams ? data : JSON.stringify(data);
  if (data && typeof body === 'string') headers['content-type'] = 'application/json';
  return realFetch(base + path, { method: data ? 'POST' : 'GET', headers, body, redirect: 'manual' });
}
const ask = async (question = 'What are your hours?', id = org) =>
  (await request('/api/agent', null, { business_id: id, question })).json();
const change = fields => request(room, 'nick', { organization_id: org, ...fields });

test('Control Room HTML and JSON reads and writes require a verified admin session', async () => {
  for (const path of [page, '/api/page-control-room', room]) {
    for (const token of ['', 'forged', 'owner', 'unconfirmed']) {
      for (const data of [undefined, { organization_id: org, reply_cap: 1, admin: true }]) {
        const response = await request(path, token, data);
        assert.equal(response.status, !token || token === 'forged' ? 401 : 403);
        assert.match(response.headers.get('cache-control'), /no-store/);
        assert.doesNotMatch(await response.text(), /Beta|fictional-server/);
      }
    }
  }
  delete process.env.ADMIN_EMAIL;
  assert.equal((await request(room, 'nick')).status, 403);
  assert.equal((await change({ paused: true })).status, 403);
  assert.ok(calls.every(call => call.name === 'user'));
});

test('confirmed ADMIN_EMAIL can set a cap, pause and enroll, then reload either view', async () => {
  assert.equal((await change({ reply_cap: 1, beta: true, paused: false })).status, 200);
  assert.deepEqual(calls.at(-1).body, { business: org, new_cap: 1, new_beta: true, new_paused: false });
  const response = await request(room, 'nick');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('access-control-allow-origin'), null);
  assert.deepEqual(await response.json(), { organizations: [view()] });
  const html = await (await request(page, 'nick')).text();
  for (const word of ['&#60;Beta&#62;', '1 of 5', '0 / 1 replies', 'Approved facts', 'Messages']) assert.ok(html.includes(word), word);
  assert.doesNotMatch(html, /<Beta>|fictional-server/);
  const form = new URLSearchParams({ organization_id: org, reply_cap: '1', paused: 'true', beta: 'false' });
  const saved = await request(page, 'nick', form);
  assert.equal(saved.status, 303);
  assert.ok((await (await request(room, 'nick')).json()).organizations[0].message_only);
  assert.equal(row.beta, false);
  assert.equal((await ask()).cap_reached, false);
  assert.equal(count('claude'), 0);
  assert.equal((await change({ paused: false })).status, 200);
  assert.equal((await ask()).answer, approved);
  assert.equal((await change({ reply_cap: 0 })).status, 409);
  assert.equal((await change({ organization_id: randomUUID(), beta: true })).status, 404);
});

test('invalid settings, duplicate form fields and cross-site writes never reach the privileged RPC', async () => {
  for (const fields of [{}, { organization_id: 'bad', beta: true }, { reply_count: 0 }, { reply_cap: '1' },
    { reply_cap: -1 }, { reply_cap: 0.1 }, { reply_cap: 1000001 }, { beta: 1 }, { paused: 'false' }, { paused: true, extra: 1 }]) {
    assert.equal((await change(fields)).status, 400);
  }
  const form = new URLSearchParams({ organization_id: org, reply_cap: '1' });
  form.append('reply_cap', '2');
  assert.equal((await request(page, 'nick', form)).status, 400);
  for (const path of [page, room]) assert.equal((await request(path, 'nick', form, 'https://elsewhere.test')).status, 403);
  assert.equal(count('update_usage'), 0);
});

test('My Boreallis uses the owner token, shows usage without controls and survives meter outages', async () => {
  await ask();
  const html = await (await request('/app', 'owner')).text();
  assert.match(html, /1 \/ 2 replies/);
  assert.doesNotMatch(html, /control-room|reply_cap|Save settings/);
  const meter = calls.find(call => call.name === 'my_usage');
  assert.equal(meter.auth, 'Bearer owner');
  assert.equal(meter.apiKey, 'fictional-public');
  failure = 'my_usage';
  assert.match(await (await request('/app', 'owner')).text(), /usage is temporarily unavailable/);
});

test('20 overlapping questions at cap 2 produce only two approved replies and two Claude calls', async () => {
  const results = await Promise.all(Array.from({ length: 20 }, () => ask(privateText)));
  assert.equal(results.filter(x => x.status === 'answered' && x.answer === approved).length, 2);
  assert.equal(results.filter(x => x.status === 'message_only' && x.cap_reached && x.needs_message).length, 18);
  assert.equal(holds.size, 0);
  assert.equal(row.reply_count, 2);
  assert.equal(count('claude'), 2);
  assert.equal(count('finish_reply'), 2);
  assert.equal((await ask()).status, 'message_only');
  assert.equal(count('claude'), 2);
  assert.ok(!JSON.stringify(calls.filter(call => call.name !== 'claude')).includes(privateText));
});

test('at the ceiling, emergencies bypass even the database, and visitors can still send an owner message', async () => {
  assert.equal((await change({ reply_cap: 0 })).status, 200);
  const fallback = await ask();
  assert.equal(fallback.status, 'message_only');
  assert.ok(fallback.answer && fallback.needs_message && fallback.cap_reached);
  const before = calls.length;
  const urgent = await ask('There is a fire');
  assert.equal(urgent.status, 'emergency');
  assert.match(urgent.answer, /local emergency number/);
  assert.equal(calls.length, before);
  Object.assign(process.env, { RESEND_FROM_EMAIL: 'sender@example.test', RESEND_API_KEY: 'fictional' });
  const response = await request('/api/message', null, { organization_id: org, visitor_contact: 'guest@example.test', question: privateText });
  assert.equal(response.status, 201);
  assert.equal((await response.json()).status, 'sent');
  assert.equal(count('resend'), 1);
  assert.equal(count('messages'), 2);
  assert.equal(count('claude'), 0);
  assert.equal(row.reply_count, 0);
});

test('unknown, provider failure and AI disclosure all return their slot', async () => {
  row.reply_cap = 1;
  for (failure of ['unknown', 'claude']) assert.equal((await ask(privateText)).status, 'unknown');
  failure = '';
  assert.equal((await ask('Are you an AI?')).status, 'ai_disclosure');
  assert.equal(row.reply_count, 0);
  assert.equal(holds.size, 0);
  assert.equal((await ask()).answer, approved);
  assert.equal(row.reply_count, 1);
  assert.equal(count('claude'), 3);
});

test('missing keys, broken reservations and failed settlement fail closed without logging visitor text', async () => {
  for (failure of ['reserve_reply', 'bad-token', 'expired', 'finish_reply']) {
    const result = await ask(privateText);
    assert.equal(result.status, 'message_only');
    assert.ok(result.needs_message && !result.cap_reached);
    assert.notEqual(result.answer, approved);
  }
  delete process.env.SUPABASE_SECRET_KEY;
  assert.equal((await ask(privateText)).status, 'message_only');
  assert.equal(count('claude'), 2);
  assert.ok(logs.length >= 5);
});

test('the deterministic example holds slots, releases once and rolls over at UTC midnight', () => {
  const reserve = exampleCounter(1);
  const dec = new Date('2026-12-31T23:59:59Z');
  const jan = new Date('2027-01-01T00:00:00Z');
  const first = reserve(dec);
  assert.equal(reserve(dec).cap_reached, true);
  assert.equal(first.finish(false), true);
  assert.equal(first.finish(true), false);
  assert.ok(reserve(dec).finish(true));
  assert.equal(reserve(dec).cap_reached, true);
  assert.ok(reserve(jan).finish(true));
  assert.equal(reserve(jan).cap_reached, true);
});

test('zero-key HTTP example stops at 100, emergencies still work and Vercel never uses the example', async () => {
  zeroKeys();
  for (let i = 0; i < 100; i++) assert.equal((await ask('What are your hours?', EXAMPLE_ID)).status, 'answered');
  assert.equal((await ask('What are your hours?', EXAMPLE_ID)).status, 'message_only');
  assert.equal((await ask('House fire', EXAMPLE_ID)).status, 'emergency');
  assert.equal((await request(room)).status, 401);
  process.env.VERCEL = '1';
  assert.equal((await request('/api/agent', null, { business_id: EXAMPLE_ID, question: 'Hours?' })).status, 503);
  assert.equal(calls.length, 0);
});

test('plain JavaScript only with no dependencies, plus the SQL migration and gate', () => {
  const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], { encoding: 'utf8' }).split('\0');
  assert.deepEqual(files.filter(file => /\.[cm]?tsx?$/i.test(file)), []);
  const pkg = JSON.parse(readFileSync('package.json'));
  for (const group of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies']) {
    assert.deepEqual(Object.keys(pkg[group] ?? {}), []);
  }
  const sql = readFileSync('supabase/migrations/0006_usage.sql', 'utf8');
  assert.match(sql, /alter table public\.usage enable row level security/i);
  assert.match(sql, /for no key update/i);
  assert.match(sql, /reply_count <= reply_cap/);
  assert.doesNotMatch(sql, /(?:update|delete from|insert into) public\.(facts|messages)\b/i);
  assert.match(readFileSync('docs/M8-DB-VERIFY.sql', 'utf8'), /has_function_privilege/i);
});
