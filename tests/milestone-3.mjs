// npm run test:milestone-3
// Saves and reads businesses against a pretend Supabase, so it needs no keys.
// The real database rules have their own test in tests/rls-milestone-3.sql.
import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { startServer } from '../scripts/serve.mjs';
import { ENV_NAMES } from '../app/api/_env.mjs';
import { checkBusiness } from '../app/api/_business.mjs';

const EXAMPLE = JSON.parse(readFileSync('tests/business-example.json'));
const NOBODYS = '99999999-9999-4999-8999-999999999999';
let server, site, supabase, supabaseUrl;
let saved, calls, down; // what the pretend Supabase remembers

// ---------- A pretend Supabase. The pass is the person's name: ana or cruz ----------
async function pretendSupabase(request, response) {
  const url = new URL(request.url, 'http://localhost');
  let text = '';
  for await (const part of request) text += part;
  const body = text ? JSON.parse(text) : null;
  const person = request.headers.authorization?.replace('Bearer ', '');
  const reply = (status, data) => response.writeHead(status, { 'Content-Type': 'application/json' }).end(data === undefined ? '' : JSON.stringify(data));
  if (request.method === 'POST') calls.push({ path: url.pathname, body });

  if (!['ana', 'cruz'].includes(person)) return reply(401, {});
  if (url.pathname === '/auth/v1/user') return reply(200, { id: person, email: `${person}@example.com`, email_confirmed_at: '2026-12-29' });
  if (down) return reply(500, {});
  const mine = saved.filter(business => business.owner === person);

  if (url.pathname === '/rest/v1/rpc/create_business') {
    if (mine.length >= 10) return reply(400, { code: 'P0001' });
    const { details } = body;
    const id = `00000000-0000-4000-8000-${String(saved.length + 1).padStart(12, '0')}`;
    const facts = ['hours', 'services'].filter(topic => details[topic]).map(topic => ({ id: topic, topic, body: details[topic] }));
    saved.push({ id, owner: person, name: details.name, business_type: details.type, website: details.website, looks: details, facts });
    return reply(200, id);
  }
  if (url.pathname === '/rest/v1/organization_members') return reply(200, mine.map(({ id, name }) => ({ role: 'owner', organizations: { id, name } })));
  if (url.pathname === '/rest/v1/organizations') {
    const found = mine.filter(business => url.searchParams.get('id') === `eq.${business.id}`);
    return reply(200, found.map(({ owner, ...business }) => ({ ...business, organization_members: [{ role: 'owner' }] })));
  }
  if (url.pathname === '/rest/v1/facts') {
    const business = mine.find(one => one.id === body.organization_id);
    if (!business) return reply(403, { code: '42501' });
    business.facts.push({ id: 'new', topic: body.topic, body: body.body });
    return reply(201);
  }
  reply(404, {});
}

// Open an address as someone. No name means signed out.
async function open(person, path, { json, form, headers } = {}) {
  const response = await fetch(site + path, {
    redirect: 'manual',
    method: json !== undefined || form ? 'POST' : 'GET',
    body: json !== undefined ? (typeof json === 'string' ? json : JSON.stringify(json)) : form && new URLSearchParams(form),
    headers: { ...(json !== undefined && { 'Content-Type': 'application/json' }), ...(person && { cookie: `boreallis_access=${person}` }), ...headers },
  });
  const text = await response.text();
  const data = response.headers.get('content-type')?.includes('json') ? JSON.parse(text) : null;
  return { status: response.status, to: response.headers.get('location'), cache: response.headers.get('cache-control'), text, data };
}
const makeLuna = async () => (await open('ana', '/api/businesses', { json: EXAMPLE })).data.id;

before(async () => {
  server = await startServer(0);
  site = `http://127.0.0.1:${server.address().port}`;
  supabase = createServer(pretendSupabase);
  await new Promise(ready => supabase.listen(0, '127.0.0.1', ready));
  supabaseUrl = `http://127.0.0.1:${supabase.address().port}`;
});
after(() => { server.close(); supabase.close(); });
beforeEach(() => {
  ENV_NAMES.forEach(name => delete process.env[name]);
  Object.assign(process.env, { SUPABASE_URL: supabaseUrl, SUPABASE_PUBLISHABLE_KEY: 'pretend-publishable-key' });
  [saved, calls, down] = [[], [], false];
});

async function everythingIsClosed(person) {
  for (const [path, options] of [
    ['/api/businesses'], [`/api/businesses?id=${NOBODYS}`], [`/api/facts?business=${NOBODYS}`],
    ['/api/businesses', { json: EXAMPLE }], [`/api/facts?business=${NOBODYS}`, { json: { topic: 'hours', body: 'x' } }],
  ]) {
    const answer = await open(person, path, options);
    assert.equal(answer.status, 401, path);
    assert.deepEqual(Object.keys(answer.data), ['error']);
    assert.match(answer.cache, /no-store/);
  }
  for (const path of ['/app', '/app/new', `/app/business/${NOBODYS}`]) {
    assert.equal((await open(person, path)).to, '/login', path);
    if (path !== '/app') assert.equal((await open(person, path, { form: EXAMPLE })).to, '/login', path);
  }
  assert.equal(calls.filter(call => call.path.startsWith('/rest')).length, 0, 'nothing should have been saved');
}

test('signed out: every address refuses with 401 and every page leads to /login', () => everythingIsClosed(null));
test('a made-up pass is refused the same way', () => everythingIsClosed('made-up'));
test('no keys: still closed, and nothing crashes', async () => {
  ENV_NAMES.forEach(name => delete process.env[name]);
  await everythingIsClosed('ana');
});

test('wrong details are refused with 400, and each mistake is named', async () => {
  const mistakes = {
    name: ['', '   ', 'x'.repeat(121), 7, null], type: ['casino', '', 'constructor'], website: ['javascript:alert(1)', 'not a site', 'ftp://a.com'],
    color: ['red', '#12345'], mode: ['blue'], character: ['sonic'], chat_box: ['__proto__'], her_name: ['', 'x'.repeat(19)],
    greeting: ['', 'x'.repeat(121)], questions: [['1', '2', '3', '4', '5', '6'], ['x'.repeat(81)]], hours: ['x'.repeat(501)], services: ['x'.repeat(501)],
  };
  for (const [name, values] of Object.entries(mistakes)) {
    for (const value of values) {
      const { status, data } = await open('ana', '/api/businesses', { json: { ...EXAMPLE, [name]: value } });
      assert.equal(status, 400, `${name}: ${value}`);
      assert.deepEqual(Object.keys(data.fields), [name]);
    }
  }
  for (const json of ['{broken', '[]', 'null', '"text"', JSON.stringify({ name: 'x'.repeat(20_000) })]) {
    assert.equal((await open('ana', '/api/businesses', { json })).status, 400, json.slice(0, 20));
  }
  assert.equal((await open('ana', '/api/businesses', { json: EXAMPLE, headers: { origin: 'https://evil.example' } })).status, 400);
  assert.equal((await open('ana', '/api/businesses?id=1%20or%201=1')).status, 400);
  assert.equal((await open('ana', '/api/facts?business=no')).status, 400);
  assert.equal(calls.length, 0, 'nothing should have reached the database');
});

test('create, list and read a business. An owner named by the browser is ignored', async () => {
  const made = await open('ana', '/api/businesses', { json: { ...EXAMPLE, website: 'LunaHair.example/about', user_id: 'cruz', organization_id: NOBODYS } });
  assert.equal(made.status, 201);
  assert.deepEqual(Object.keys(calls[0].body.details).sort(), Object.keys(EXAMPLE).sort());
  assert.equal(calls[0].body.details.website, 'https://lunahair.example');

  assert.deepEqual((await open('ana', '/api/businesses')).data, { businesses: [{ id: made.data.id, name: 'Luna Hair Studio', role: 'owner' }] });
  const { business } = (await open('ana', `/api/businesses?id=${made.data.id}`)).data;
  assert.deepEqual([business.name, business.look.her_name, business.facts.length], ['Luna Hair Studio', 'Luna', 2]);

  assert.equal((await open('ana', `/api/facts?business=${made.data.id}`, { json: { topic: 'policies', body: 'Walk-ins on Fridays' } })).status, 201);
  assert.equal((await open('ana', `/api/facts?business=${made.data.id}`)).data.facts.at(-1).body, 'Walk-ins on Fridays');
  for (const json of [{ topic: 'policies', body: ' ' }, { topic: 'secrets', body: 'x' }, { topic: 'other', body: 'x'.repeat(501) }]) {
    assert.equal((await open('ana', `/api/facts?business=${made.data.id}`, { json })).status, 400);
  }
});

test('another customer gets 403 and sees nothing', async () => {
  const id = await makeLuna();
  assert.deepEqual((await open('cruz', '/api/businesses')).data, { businesses: [] });
  for (const [path, options] of [
    [`/api/businesses?id=${id}`], [`/api/facts?business=${id}`], [`/api/facts?business=${id}`, { json: { topic: 'prices', body: 'Free' } }],
    [`/app/business/${id}`], [`/app/business/${id}`, { form: { topic: 'prices', body: 'Free' } }], [`/api/businesses?id=${NOBODYS}`],
  ]) {
    const answer = await open('cruz', path, options);
    assert.equal(answer.status, 403, path);
    assert.ok(!answer.text.includes('Luna'));
  }
  assert.equal(saved[0].facts.length, 2);
});

test('the pages: empty list, add a business, see it, add a fact', async () => {
  assert.match((await open('ana', '/app')).text, /No business yet[\s\S]*href="\/app\/new"/);
  const blank = await open('ana', '/app/new');
  assert.equal(blank.status, 200);
  for (const name of Object.keys(EXAMPLE)) assert.match(blank.text, new RegExp(`<label for="${name}">[\\s\\S]*name="${name}"`));

  const wrong = await open('ana', '/app/new', { form: { ...EXAMPLE, name: '', greeting: '"><script>bad()</script>' } });
  assert.equal(wrong.status, 400);
  assert.match(wrong.text, /Not saved yet[\s\S]*id="name" name="name" aria-invalid="true" aria-describedby="name-error"/);
  assert.match(wrong.text, /Haircuts from \$45/, 'what was typed must stay');
  assert.ok(!wrong.text.includes('<script>bad'));

  const made = await open('ana', '/app/new', { form: { ...EXAMPLE, name: 'Luna <b>', questions: 'One?\r\n\r\nTwo?' } });
  assert.equal(made.status, 303);
  assert.match(made.to, /^\/app\/business\/[0-9a-f-]{36}$/);
  assert.deepEqual(calls.at(-1).body.details.questions, ['One?', 'Two?']);
  const page = await open('ana', made.to);
  assert.match(page.text, /<h1>Luna &#60;b&#62;<\/h1>[\s\S]*Tuesday to Saturday[\s\S]*Two\?/);
  assert.equal((await open('ana', made.to, { form: { topic: 'hours', body: '' } })).status, 400);
  assert.equal((await open('ana', made.to, { form: { topic: 'policies', body: 'No pets' } })).to, made.to);
  assert.match((await open('ana', made.to)).text, /No pets/);
  assert.ok((await open('ana', '/app')).text.includes(`href="${made.to}"`));
  assert.equal((await open('ana', '/app/new', { form: EXAMPLE, headers: { origin: 'https://evil.example' } })).status, 403);
});

test('too many businesses, and a database that is down', async () => {
  for (let count = 0; count < 10; count++) await makeLuna();
  assert.equal((await open('ana', '/api/businesses', { json: EXAMPLE })).status, 409);
  down = true;
  for (const path of ['/app', `/app/business/${saved[0].id}`, '/api/businesses', `/api/facts?business=${saved[0].id}`]) {
    assert.equal((await open('ana', path)).status, 503, path);
  }
  const page = await open('ana', '/app/new', { form: EXAMPLE });
  assert.equal(page.status, 503);
  assert.match(page.text, /couldn’t save it[\s\S]*Luna Hair Studio/);
});

test('the database file protects both new tables, and the example passes our own check', () => {
  const sql = readFileSync('supabase/migrations/0002_core_domain_tables.sql', 'utf8');
  const tables = [...sql.matchAll(/create table public\.(\w+)/g)].map(match => match[1]);
  assert.deepEqual(tables, ['looks', 'facts']);
  for (const table of tables) {
    assert.ok(sql.includes(`alter table public.${table} enable row level security;`), table);
    assert.match(sql, new RegExp(`create policy "[^"]+" on public\\.${table}\\b`));
  }
  assert.deepEqual(checkBusiness(EXAMPLE), { details: EXAMPLE, errors: {} });
});
