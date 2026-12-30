// npm run test:milestone-1
// Starts the app on this computer, asks it real questions and checks the answers.
import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { startServer } from '../scripts/serve.mjs';
import { ENV_NAMES } from '../app/api/_env.mjs';

let server, site;
const OPTIONAL = ['OPENAI_API_KEY', 'GEMINI_API_KEY', 'PERPLEXITY_API_KEY', 'ANTHROPIC_MODEL'];
const NEEDED = ENV_NAMES.filter(name => !OPTIONAL.includes(name));

before(async () => {
  server = await startServer(0); // 0 means any free port
  site = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());
beforeEach(() => ENV_NAMES.forEach(name => delete process.env[name])); // every test starts with no keys

async function getHealth() {
  const response = await fetch(`${site}/api/health`);
  const text = await response.text();
  return { response, text, health: JSON.parse(text) };
}

test('with no keys, health answers 200, is never cached and has the right shape', async () => {
  const { response, health } = await getHealth();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.match(response.headers.get('content-type'), /application\/json/);
  assert.deepEqual(Object.keys(health), ['status', 'service', 'milestone', 'ready', 'missing']);
  assert.deepEqual([health.status, health.service, health.milestone], ['ok', 'boreallis', 1]);
  assert.deepEqual(health.ready, { app: false, database: false, ai: false, email: false, payments: false });
  assert.deepEqual(health.missing, NEEDED);
});

test('with every key set, everything is ready and no value leaks', async () => {
  ENV_NAMES.forEach((name, i) => { process.env[name] = `do-not-show-${i}-value`; });
  const { response, text, health } = await getHealth();
  assert.ok(Object.values(health.ready).every(value => value === true));
  assert.deepEqual(health.missing, []);
  const everything = text + JSON.stringify([...response.headers]);
  assert.ok(!everything.includes('do-not-show'), 'a secret value was sent to the browser');
});

test('a service with only some of its keys, or a blank one, is not ready', async () => {
  process.env.SUPABASE_URL = 'do-not-show-url';
  process.env.ANTHROPIC_API_KEY = '   ';
  const { text, health } = await getHealth();
  assert.equal(health.ready.database, false);
  assert.equal(health.ready.ai, false);
  assert.ok(!health.missing.includes('SUPABASE_URL'));
  assert.ok(health.missing.includes('SUPABASE_SECRET_KEY') && health.missing.includes('ANTHROPIC_API_KEY'));
  assert.ok(!text.includes('do-not-show'));
});

test('health only answers GET, and the key checker has no web address', async () => {
  assert.equal((await fetch(`${site}/api/health`, { method: 'POST' })).status, 405);
  for (const path of ['/api/_env', '/api/_env.mjs', '/api/health.mjs', '/..%2f.env.example']) {
    assert.equal((await fetch(site + path)).status, 404, path);
  }
});

test('.env.example lists the same names, with no values', () => {
  const lines = readFileSync('.env.example', 'utf8').split('\n').filter(line => line && !line.startsWith('#'));
  assert.ok(lines.every(line => /^[A-Z_]+=$/.test(line)), 'a value was filled in');
  assert.deepEqual(lines.map(line => line.slice(0, -1)).sort(), [...ENV_NAMES].sort());
});

test('the entry page shows who it is and loads the live status', async () => {
  const response = await fetch(site);
  const page = await response.text();
  assert.equal(response.status, 200);
  assert.match(page, /<h1>Boreallis<\/h1>/);
  assert.match(page, /id="status"/);
  assert.match(await (await fetch(`${site}/app.js`)).text(), /\/api\/health/);
});
