// Offline live-adapter contracts. Fetch is stubbed; no provider calls or secrets.
import test, { beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { askAI, DEFAULT_MODEL } from '../app/api/_ai.mjs';
import { sendEmail } from '../app/api/_email.mjs';
import { GET as health } from '../app/api/health.mjs';
import { POST as agent } from '../app/api/agent.mjs';
import { POST as leaveMessage } from '../app/api/message.mjs';
import { POST as privateReply, GET as inbox } from '../app/api/page-messages.mjs';
import { ENV_NAMES } from '../app/api/_env.mjs';

const ID = '11111111-1111-4111-8111-111111111111';
const MESSAGE_ID = '22222222-2222-4222-8222-222222222222';
const fact = { topic: 'hours', body: 'We open at 9 a.m. on weekdays.' };
const business = { name: 'Fictional Bakery', facts: [fact] };
const question = 'When do you open?';
const SECRET_TEXT = 'private-test-visitor-text';
let calls, logs, realFetch, realError, respond;
const json = (data, status = 200) => Response.json(data, { status });
const selection = (choice, stop_reason = 'end_turn') => json({ stop_reason, content: [{ type: 'text', text: JSON.stringify(choice) }] });
const accept = () => selection({ status: 'answered', fact_ids: [1] });
function liveAI() { process.env.ANTHROPIC_API_KEY = 'fictional-claude-key'; }
function liveEmail() { process.env.RESEND_API_KEY = 'fictional-resend-key'; process.env.RESEND_FROM_EMAIL = 'sender@example.com'; }
function database() {
  Object.assign(process.env, { SUPABASE_URL: 'https://db.example', SUPABASE_PUBLISHABLE_KEY: 'fictional-publishable', SUPABASE_SECRET_KEY: 'fictional-secret' });
}

beforeEach(() => {
  for (const name of [...ENV_NAMES, 'VERCEL']) delete process.env[name];
  calls = []; logs = []; realFetch = globalThis.fetch; realError = console.error;
  console.error = (...parts) => logs.push(parts.join(' '));
  respond = () => { throw new Error('unexpected stub request'); };
  globalThis.fetch = async (url, options = {}) => {
    const call = { url: String(url), ...options, body: options.body ? JSON.parse(options.body) : null };
    calls.push(call);
    if (call.url.endsWith('/rpc/reserve_reply')) return json({ status: 'reserved', reservation_id: ID });
    if (call.url.endsWith('/rpc/finish_reply')) return json(true);
    return respond(call);
  };
});
afterEach(() => {
  globalThis.fetch = realFetch; console.error = realError;
  for (const name of [...ENV_NAMES, 'VERCEL']) delete process.env[name];
});

test('M6 zero-key adapters never request external services', async () => {
  assert.equal((await askAI(business, question)).answer, fact.body);
  assert.equal((await askAI(business, 'Do you sell cars?')).status, 'unknown');
  assert.deepEqual(await sendEmail({ to: 'owner@example.com', subject: 'Test', text: 'Test' }), { sent: true, practice: true });
  assert.equal(calls.length, 0);
});

test('Claude request uses native API, bounded tokens, tenant facts only, and renders original approved words', async () => {
  liveAI(); respond = accept;
  const data = await askAI({ ...business, facts: [fact, { approved: false, body: SECRET_TEXT }, { topic: 'other', body: 'We have parking.' }] }, question);
  assert.deepEqual(data, { status: 'answered', needs_message: false, answer: fact.body });
  assert.equal(calls.length, 1);
  const call = calls[0];
  assert.equal(call.url, 'https://api.anthropic.com/v1/messages');
  assert.equal(call.headers['x-api-key'], 'fictional-claude-key');
  assert.equal(call.headers['anthropic-version'], '2023-06-01');
  assert.equal(call.body.model, DEFAULT_MODEL);
  assert.equal(call.body.max_tokens, 160);
  assert.ok(call.signal instanceof AbortSignal);
  const context = JSON.parse(call.body.messages[0].content);
  assert.deepEqual(context.facts.map(f => f.body), [fact.body, 'We have parking.']);
  assert.ok(!JSON.stringify(call.body).includes(SECRET_TEXT));
  process.env.ANTHROPIC_MODEL = 'custom-model';
  await askAI(business, question);
  assert.equal(calls[1].body.model, 'custom-model');
});

test('the live route requests structured fact IDs and returns the original approved service text', async () => {
  database(); liveAI();
  const service = 'Business websites start at $95.';
  respond = call => {
    if (call.url.endsWith('/rpc/agent_knowledge')) {
      return json({ name: 'Example Studio', facts: [fact, { topic: 'services', body: service }] });
    }
    return selection({ status: 'answered', fact_ids: [2] });
  };
  const result = await (await ask('How much is a business website?')).json();
  assert.deepEqual(result, { status: 'answered', needs_message: false, answer: service });
  assert.deepEqual(calls.map(call => new URL(call.url).pathname), [
    '/rest/v1/rpc/agent_knowledge', '/rest/v1/rpc/reserve_reply', '/v1/messages', '/rest/v1/rpc/finish_reply',
  ]);
  const format = calls[2].body.output_config?.format;
  assert.equal(format?.type, 'json_schema');
  assert.equal(format.schema.type, 'object');
  assert.equal(format.schema.additionalProperties, false);
  assert.deepEqual(format.schema.required, ['status', 'fact_ids']);
  assert.deepEqual(format.schema.properties.status.enum, ['answered', 'unknown']);
  assert.deepEqual(format.schema.properties.fact_ids, { type: 'array', items: { type: 'integer' } });
  assert.ok(!JSON.stringify(format).includes(service));
});

test('real unknowns and provider failures offer a message for different reasons', async () => {
  liveAI();
  respond = () => selection({ status: 'unknown', fact_ids: [] });
  const unknown = await askAI(business, question);
  assert.match(unknown.answer, /don’t have an approved answer/);
  assert.equal(logs.length, 0);
  for (const [reply, category] of [
    [() => json({ error: SECRET_TEXT }, 401), 'HTTP 401'],
    [() => json({ error: SECRET_TEXT }, 429), 'HTTP 429'],
    [() => json({ error: SECRET_TEXT }, 503), 'HTTP 503'],
    [() => new Response(SECRET_TEXT), 'invalid envelope'],
    [() => selection({ status: 'answered', fact_ids: [1] }, 'max_tokens'), 'truncated'],
    [() => selection({ status: 'answered', fact_ids: [1] }, 'refusal'), 'refusal'],
    [() => json({ stop_reason: 'end_turn', content: [] }), 'invalid text block'],
    [() => json({ stop_reason: 'end_turn', content: [{ type: 'text', text: SECRET_TEXT }] }), 'invalid JSON'],
    [() => selection({ status: 'answered', fact_ids: [999] }), 'invalid selection'],
    [() => { throw new Error(SECRET_TEXT); }, 'network'],
  ]) {
    respond = reply;
    const result = await askAI(business, SECRET_TEXT);
    assert.equal(result.status, 'unknown');
    assert.equal(result.needs_message, true);
    assert.match(result.answer, /try again or leave a message/i);
    assert.doesNotMatch(result.answer, /approved answer/);
    assert.equal(logs.at(-1), 'Claude: answer unavailable - ' + category);
    assert.ok(!result.answer.includes(SECRET_TEXT));
  }
  assert.ok(!logs.join(' ').includes(SECRET_TEXT));
  assert.equal(calls.length, 11, 'no automatic retry');
});

test('Claude unknown, hallucinations, extra prose, truncated output and invalid references fail closed', async () => {
  liveAI();
  for (const bad of [
    () => selection({ status: 'unknown', fact_ids: [] }),
    () => selection({ status: 'answered', fact_ids: [99], answer: 'We close at 2.' }),
    () => selection({ status: 'answered', fact_ids: [1, 1] }),
    () => selection({ status: 'answered', fact_ids: ['1'] }),
    () => selection({ status: 'answered', fact_ids: [] }),
    () => selection({ status: 'answered', fact_ids: [1] }, 'max_tokens'),
    () => json({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'not JSON' }] }),
    () => json({ error: SECRET_TEXT }, 429),
    () => json({ error: SECRET_TEXT }, 500),
    () => { throw new Error(SECRET_TEXT); },
  ]) {
    respond = bad;
    const answer = await askAI(business, SECRET_TEXT);
    assert.equal(answer.status, 'unknown');
    assert.equal(answer.needs_message, true);
    assert.ok(!answer.answer.includes(SECRET_TEXT));
  }
  // Even a selected fact with an extra fabricated answer never renders that answer.
  respond = () => selection({ status: 'answered', fact_ids: [1], answer: 'We close at 2.' });
  assert.equal((await askAI(business, question)).answer, fact.body);
  assert.ok(logs.length > 0 && !logs.join(' ').includes(SECRET_TEXT));
});

test('no facts, emergency, and AI disclosure bypass Claude even when configured', async () => {
  liveAI();
  assert.equal((await askAI({ ...business, facts: [] }, question)).status, 'unknown');
  assert.equal((await askAI(business, 'Someone cannot breathe')).status, 'emergency');
  assert.equal((await askAI(business, 'Are you a human?')).status, 'ai_disclosure');
  const urgent = await agent(new Request('https://site.example/api/agent', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ business_id: ID, question: 'Someone cannot breathe' }) }));
  assert.equal((await urgent.json()).status, 'emergency');
  assert.equal(calls.length, 0);
});

test('Claude and Resend abort stalled upstream requests without logging input', async () => {
  liveAI(); liveEmail();
  respond = ({ signal }) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error(SECRET_TEXT)), { once: true }));
  assert.equal((await askAI(business, SECRET_TEXT, { timeoutMs: 5 })).status, 'unknown');
  assert.equal(logs.at(-1), 'Claude: answer unavailable - timeout');
  assert.deepEqual(await sendEmail({ to: 'owner@example.com', subject: 'Test', text: SECRET_TEXT }, { timeoutMs: 5 }), { sent: false, practice: false });
  assert.ok(calls.every(call => call.signal.aborted));
  assert.ok(!logs.join(' ').includes(SECRET_TEXT));
});

test('Resend only reports acceptance on 2xx plus nonblank id; never guesses a missing sender', async () => {
  liveEmail();
  const request = { to: 'owner@example.com', subject: 'Test', text: SECRET_TEXT, idempotencyKey: 'owner-notification/test' };
  respond = () => json({ id: 'email-id-test' });
  assert.deepEqual(await sendEmail(request), { sent: true, practice: false, id: 'email-id-test' });
  assert.equal(calls[0].url, 'https://api.resend.com/emails');
  assert.equal(calls[0].headers.Authorization, 'Bearer fictional-resend-key');
  assert.equal(calls[0].headers['Idempotency-Key'], request.idempotencyKey);
  assert.deepEqual(calls[0].body, { from: 'sender@example.com', to: [request.to], subject: request.subject, text: request.text });
  for (const bad of [
    () => json({}, 200), () => json({ id: ' ' }, 201), () => json({ id: 7 }, 200),
    () => json({ id: 'not-accepted' }, 400), () => json({ id: 'x' }, 500),
    () => new Response('bad json'), () => { throw new Error(SECRET_TEXT); },
  ]) {
    respond = bad;
    assert.deepEqual(await sendEmail(request), { sent: false, practice: false });
  }
  delete process.env.RESEND_FROM_EMAIL;
  const count = calls.length;
  assert.deepEqual(await sendEmail(request), { sent: false, practice: false });
  assert.equal(calls.length, count);
  assert.ok(!logs.join(' ').includes(SECRET_TEXT));
});

test('health indicates adapter readiness without any values and optional model is not required', async () => {
  liveAI(); process.env.RESEND_API_KEY = 'fictional-resend-key';
  let result = await health().json();
  assert.equal(result.ready.ai, true);
  assert.equal(result.ready.email, false);
  assert.ok(result.missing.includes('RESEND_FROM_EMAIL'));
  assert.ok(!result.missing.includes('ANTHROPIC_MODEL'));
  liveEmail();
  result = await health().json();
  assert.equal(result.ready.email, true);
  assert.ok(!JSON.stringify(result).includes('fictional'));
});

function fixture({ error = false } = {}) {
  const message = { id: MESSAGE_ID, organization_id: ID, visitor_name: 'Visitor', visitor_contact: 'visitor@example.com', question: 'Do you sell cars?', delivery_status: 'pending', owner_reply: null, replied_at: null, taught_fact_id: null, created_at: '2026-12-29T00:00:00Z' };
  const facts = [{ ...fact, approved: true }];
  respond = call => {
    const url = new URL(call.url);
    if (url.hostname === 'api.anthropic.com') {
      const q = JSON.parse(call.body.messages[0].content).question;
      return q === question ? accept() : selection({ status: 'unknown', fact_ids: [] });
    }
    if (url.hostname === 'api.resend.com') return error ? json({ error: SECRET_TEXT }, 500) : json({ id: 'confirmed-email-id' });
    if (url.pathname === '/auth/v1/user') return json({ id: 'owner', email: 'owner@example.com' });
    if (url.pathname.endsWith('/rpc/agent_knowledge')) return json({ name: business.name, facts });
    if (url.pathname.endsWith('/organizations')) {
      if (call.headers.apikey === 'fictional-secret') return json([{ name: business.name, organization_members: [{ profiles: { email: 'owner@example.com' } }] }]);
      return json([{ id: ID, name: business.name, business_type: 'bakery', website: null, looks: null, facts, organization_members: [{ role: 'owner' }] }]);
    }
    if (url.pathname.endsWith('/messages')) {
      if (call.method === 'POST') return json([{ id: MESSAGE_ID }], 201);
      if (call.method === 'PATCH') { Object.assign(message, call.body); return json([{ id: MESSAGE_ID }]); }
      return json([message]);
    }
    if (url.pathname.endsWith('/rpc/teach_from_message')) { facts.push({ body: call.body.fact_body, question: call.body.fact_question, approved: true }); return json('fact-id'); }
    throw new Error('unexpected route');
  };
  return { message, facts };
}
const ask = q => agent(new Request('https://site.example/api/agent', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ business_id: ID, question: q }) }));
const messageRequest = () => leaveMessage(new Request('https://site.example/api/message', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ organization_id: ID, visitor_contact: 'visitor@example.com', question: 'Do you sell cars?' }) }));
const replyRequest = values => privateReply(new Request(`https://site.example/app/business/${ID}/messages`, { method: 'POST', headers: { cookie: 'boreallis_access=owner' }, body: new URLSearchParams({ message: MESSAGE_ID, ...values }) }));

test('stubbed live route loop: question, unknown, owner notification, private reply, separate Teach her', async () => {
  database(); liveAI(); liveEmail();
  const { message, facts } = fixture();
  assert.equal((await (await ask(question)).json()).answer, fact.body);
  assert.equal((await (await ask('Do you sell cars?')).json()).needs_message, true);
  const left = await messageRequest();
  assert.equal(left.status, 201);
  assert.deepEqual(await left.json(), { status: 'sent', practice: false, urgent: null });
  assert.equal(message.delivery_status, 'sent');
  const reply = await replyRequest({ action: 'reply', reply: 'No cars.' });
  assert.equal(reply.status, 200);
  assert.match(await reply.text(), /Inbox delivery is not confirmed/);
  assert.ok(message.replied_at);
  assert.equal(facts.length, 1);
  const emails = calls.filter(c => c.url === 'https://api.resend.com/emails');
  assert.deepEqual(emails.map(c => c.body.to), [['owner@example.com'], ['visitor@example.com']]);
  assert.equal(emails[1].body.text, 'No cars.');
  const taught = await replyRequest({ action: 'teach', question: 'Do you sell cars?', topic: 'services', body: 'No cars.' });
  assert.equal(taught.status, 303);
  assert.equal(facts.length, 2);
  assert.equal(calls.filter(c => c.url === 'https://api.resend.com/emails').length, 2);
  const page = await inbox(new Request(`https://site.example/app/business/${ID}/messages?done=dispatched`, { headers: { cookie: 'boreallis_access=owner' } }));
  assert.doesNotMatch(await page.text(), /Resend accepted the private reply/);
});

test('stubbed 5xx: owner notification recorded failed, private answer remains unsent draft', async () => {
  database(); liveEmail();
  const { message, facts } = fixture({ error: true });
  const left = await messageRequest();
  assert.equal(left.status, 502);
  assert.equal(message.delivery_status, 'failed');
  const reply = await replyRequest({ action: 'reply', reply: 'No cars.' });
  assert.equal(reply.status, 502);
  assert.match(await reply.text(), /NOT confirmed/);
  assert.equal(message.owner_reply, 'No cars.');
  assert.equal(message.replied_at, null);
  assert.equal(facts.length, 1);
  assert.ok(!logs.join(' ').includes(SECRET_TEXT));
});

test('configured Claude cannot convert a selected Friday opening fact into a closing or Monday answer', async () => {
  liveAI(); respond = accept;
  const friday = { name: business.name, facts: [{ topic: 'hours', question: 'When does the kitchen open on Friday?', body: 'The kitchen opens at 11 a.m. on Friday.' }] };
  assert.equal((await askAI(friday, 'What time does the kitchen open Friday?')).status, 'answered');
  assert.equal((await askAI(friday, 'What time does the kitchen close Friday?')).status, 'unknown');
  assert.equal((await askAI(friday, 'What time does the kitchen open Monday?')).status, 'unknown');
});

test('deployed zero-key email practice saves the draft without falsely recording dispatch', async () => {
  database(); process.env.VERCEL = '1';
  const { message } = fixture();
  const left = await messageRequest();
  assert.equal(left.status, 201);
  assert.deepEqual(await left.json(), { status: 'practice', practice: true, urgent: null });
  assert.equal(message.delivery_status, 'pending');
  const reply = await replyRequest({ action: 'reply', reply: 'Practice only.' });
  assert.equal(reply.status, 303);
  assert.match(reply.headers.get('location'), /done=practice$/);
  assert.equal(message.owner_reply, 'Practice only.');
  assert.equal(message.replied_at, null);
  assert.equal(calls.filter(c => c.url === 'https://api.resend.com/emails').length, 0);
});

test('a complete approved opening-to-closing range answers both questions without inventing times', async () => {
  liveAI(); respond = accept;
  for (const body of ['Open Friday 09:00–17:00', 'Open Friday 9 a.m.–5 p.m.', 'Open Friday 9 AM to 5 PM', 'Open Friday 9:00-17:00']) {
    const friday = { name: business.name, facts: [{ topic: 'hours', body }] };
    for (const question of ['When do you open Friday?', 'When do you close Friday?']) {
      assert.deepEqual(await askAI(friday, question), { status: 'answered', needs_message: false, answer: body }, body + ': ' + question);
    }
    assert.equal((await askAI(friday, 'When do you close Monday?')).status, 'unknown');
  }
});

test('a range only in a taught question or a non-clock range does not imply closing time', async () => {
  liveAI(); respond = accept;
  for (const fact of [
    { topic: 'hours', question: 'Are you open Friday 09:00–17:00?', body: 'We open Friday at 9:00.' },
    { topic: 'hours', body: 'We open Friday at 9 a.m. Prices are $10–$20.' },
    { topic: 'hours', body: 'We open Friday at 9 a.m. The date is 12-25.' },
  ]) {
    assert.equal((await askAI({ name: business.name, facts: [fact] }, 'What time do you close Friday?')).status, 'unknown');
  }
});
