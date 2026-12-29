// npm run test:milestone-2
// Signs in and out against a pretend Supabase, so it needs no keys and sends no email.
// The database rules have their own test in tests/rls.sql.
import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { startServer } from '../scripts/serve.mjs';
import { ENV_NAMES } from '../app/api/_env.mjs';

let server, site, supabase, supabaseUrl;
let fake; // what the pretend Supabase remembers

// ---------- A pretend Supabase that follows the same rules ----------
async function pretendSupabase(request, response) {
  const url = new URL(request.url, 'http://localhost');
  let text = '';
  for await (const part of request) text += part;
  const body = text ? JSON.parse(text) : {};
  const token = request.headers.authorization?.replace('Bearer ', '');
  const reply = (status, data) => response.writeHead(status, { 'Content-Type': 'application/json' }).end(data === undefined ? '' : JSON.stringify(data));
  const newSession = () => {
    fake.count++;
    fake.access = `access-${fake.count}`;
    fake.refresh = `refresh-${fake.count}`;
    return { access_token: fake.access, refresh_token: fake.refresh, expires_in: 3600, user: fake.user };
  };
  fake.calls.push(`${request.method} ${url.pathname}`);
  if (fake.down) return reply(500, {});
  if (request.headers.apikey !== 'pretend-publishable-key') return reply(401, {});

  if (url.pathname === '/auth/v1/otp') {
    if (fake.busy) return reply(429, { error_code: 'over_email_send_rate_limit' });
    fake.sent = { ...body, back: url.searchParams.get('redirect_to') };
    return reply(200, {});
  }
  if (url.pathname === '/auth/v1/token' && url.searchParams.get('grant_type') === 'pkce') {
    const matches = createHash('sha256').update(body.code_verifier).digest('base64url') === fake.sent?.code_challenge;
    if (!matches || body.auth_code !== 'good-code') return reply(400, { error_code: 'bad_code_verifier' });
    return reply(200, newSession());
  }
  if (url.pathname === '/auth/v1/verify') {
    if (fake.limited) return reply(429, {});
    if (body.type !== 'email' || !fake.link || body.token_hash !== fake.link) return reply(403, { error_code: 'otp_expired' });
    fake.link = null; // it works once
    return reply(200, newSession());
  }
  if (url.pathname === '/auth/v1/token') return body.refresh_token === fake.refresh ? reply(200, newSession()) : reply(400, {});
  if (!token || token !== fake.access) return reply(401, {});
  if (url.pathname === '/auth/v1/user') return reply(200, fake.user);
  if (url.pathname === '/auth/v1/logout') { fake.access = fake.refresh = null; return reply(204); }
  if (url.pathname === '/rest/v1/organization_members') {
    assert.equal(url.searchParams.get('user_id'), `eq.${fake.user.id}`);
    return reply(200, fake.members);
  }
  reply(404, {});
}

// ---------- A small browser that keeps cookies ----------
function newBrowser() {
  const cookies = new Map();
  return {
    cookies,
    async open(path, options = {}) {
      const response = await fetch(site + path, {
        redirect: 'manual', ...options,
        headers: { cookie: [...cookies].map(pair => pair.join('=')).join('; '), ...options.headers },
      });
      for (const line of response.headers.getSetCookie()) {
        assert.match(line, /; HttpOnly; SameSite=Lax/);
        const [, name, value] = line.match(/^([^=]+)=([^;]*)/);
        if (/Max-Age=0/.test(line)) cookies.delete(name); else cookies.set(name, value);
      }
      return { status: response.status, to: response.headers.get('location'), cache: response.headers.get('cache-control'), text: await response.text() };
    },
    askForLink(email, headers) { return this.open('/login', { method: 'POST', body: new URLSearchParams({ email }), headers }); },
    async signIn() { await this.askForLink('nick@example.com'); return this.open('/auth/callback?code=good-code'); },
  };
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
  ENV_NAMES.forEach(name => delete process.env[name]);
  fake = { calls: [], count: 0, members: [], user: { id: 'user-1', email: 'nick@example.com', email_confirmed_at: '2026-12-29' } };
});
const addKeys = () => Object.assign(process.env, { SUPABASE_URL: supabaseUrl, SUPABASE_PUBLISHABLE_KEY: 'pretend-publishable-key' });

// ---------- With no keys ----------
test('no keys: /app is closed, /login explains what is missing, nothing crashes', async () => {
  const browser = newBrowser();
  for (const path of ['/app', '/app/anything', '/app/a/b']) {
    const page = await browser.open(path);
    assert.deepEqual([page.status, page.to], [303, '/login'], path);
  }
  const login = await browser.open('/login');
  assert.equal(login.status, 200);
  assert.match(login.text, /Missing: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY/);
  assert.equal((await browser.askForLink('nick@example.com')).to, '/login');
  assert.equal((await browser.open('/auth/callback?code=x')).to, '/login?message=link');
  assert.equal((await browser.open('/auth/confirm?token_hash=0123456789abcdef0123456789')).to, '/login?message=link');
  assert.equal((await browser.open('/auth/signout', { method: 'POST' })).to, '/login');
});

// ---------- With keys ----------
test('/login shows a form that works on a phone', async () => {
  addKeys();
  const { status, text, cache } = await newBrowser().open('/login');
  assert.equal(status, 200);
  assert.match(cache, /no-store/);
  assert.match(text, /width=device-width/);
  assert.match(text, /<label for="email">[\s\S]*type="email"[\s\S]*<button>/);
});

test('a full visit: ask for a link, sign in, see the right role, sign out', async () => {
  addKeys();
  fake.members = [{ role: 'owner', organizations: { name: 'Luna <b>Hair</b>' } }];
  const browser = newBrowser();
  assert.equal((await browser.askForLink('nick@example.com')).to, '/login?message=sent');
  assert.equal(fake.sent.back, `${site}/auth/callback`);
  assert.equal(fake.sent.code_challenge_method, 's256');

  assert.equal((await browser.open('/auth/callback?code=good-code&next=https://evil.example')).to, '/app');
  const page = await browser.open('/app');
  assert.equal(page.status, 200);
  assert.match(page.cache, /private, no-store/);
  assert.match(page.text, /nick@example\.com/);
  assert.match(page.text, /Luna &#60;b&#62;Hair&#60;\/b&#62; <strong>Owner<\/strong>/);
  assert.ok(!page.text.includes('Administrator'));
  assert.ok(!page.text.includes('access-1') && !page.text.includes('pretend-publishable-key'));

  assert.equal((await browser.open('/auth/signout')).to, '/app');                      // opening the address does nothing
  assert.equal((await browser.open('/auth/signout', { method: 'POST' })).to, '/login'); // the button does
  assert.ok(fake.calls.includes('POST /auth/v1/logout'));
  assert.equal(browser.cookies.has('boreallis_access') || browser.cookies.has('boreallis_refresh'), false);
  assert.equal((await browser.open('/app')).to, '/login');
});

test('the administrator is decided by the server, not the browser', async () => {
  addKeys();
  const browser = newBrowser();
  await browser.signIn();
  browser.cookies.set('role', 'admin');
  assert.match((await browser.open('/app?role=admin')).text, /No business yet/);
  process.env.ADMIN_EMAIL = ' Nick@Example.com ';
  assert.match((await browser.open('/app')).text, /Administrator/);
  fake.user = { ...fake.user, email_confirmed_at: null };
  assert.ok(!(await browser.open('/app')).text.includes('Administrator'), 'an unconfirmed email must not count');
});

test('a made-up session, a stolen link and a wrong code are refused', async () => {
  addKeys();
  const stranger = newBrowser();
  stranger.cookies.set('boreallis_access', 'made-up');
  assert.equal((await stranger.open('/app')).to, '/login');
  assert.equal(stranger.cookies.has('boreallis_access'), false);

  const owner = newBrowser();
  await owner.askForLink('nick@example.com');
  assert.equal((await stranger.open('/auth/callback?code=good-code')).to, '/login?message=link');
  stranger.cookies.set('boreallis_login', 'wrong-secret');
  assert.equal((await stranger.open('/auth/callback?code=good-code')).to, '/login?message=link');
  assert.equal((await owner.open('/auth/callback?code=bad-code')).to, '/login?message=link');
});

const LINK = 'pkce_0123456789abcdef0123456789abcdef';
const press = (browser, token, headers) => browser.open('/auth/confirm', { method: 'POST', body: new URLSearchParams({ token_hash: token }), headers });

test('the link works in a different browser, once, and only when the button is pressed', async () => {
  addKeys();
  const asker = newBrowser(), opener = newBrowser();
  await asker.askForLink('nick@example.com');
  fake.link = LINK;

  const page = await opener.open(`/auth/confirm?token_hash=${LINK}&type=email`);
  assert.equal(page.status, 200);
  assert.match(page.cache, /no-store/);
  assert.match(page.text, /<button>Sign in<\/button>/);
  assert.equal(fake.link, LINK, 'opening the page must not use up the link');
  assert.equal(opener.cookies.size, 0);

  assert.equal((await press(opener, LINK)).to, '/app');
  assert.match((await opener.open('/app')).text, /nick@example\.com/);
  assert.equal((await asker.open('/app')).to, '/login', 'the browser that asked stays signed out');
  assert.equal((await press(newBrowser(), LINK)).to, '/login?message=link', 'a used link is refused');
});

test('bad links, other websites and outages do not sign anyone in', async () => {
  addKeys();
  const browser = newBrowser();
  for (const bad of ['', 'short', '"><script>alert(1)</script>xxxxxxxxxx']) {
    assert.equal((await browser.open(`/auth/confirm?token_hash=${encodeURIComponent(bad)}`)).to, '/login?message=link');
    assert.equal((await press(browser, bad)).to, '/login?message=link');
  }
  assert.equal((await press(browser, LINK, { origin: 'https://evil.example' })).status, 403);
  assert.equal(fake.calls.length, 0, 'Supabase should not have been asked');
  assert.equal((await press(browser, LINK)).to, '/login?message=link');
  fake.link = LINK;
  fake.limited = true;
  assert.equal((await press(browser, LINK)).status, 503);
  fake.limited = false;
  fake.down = true;
  assert.equal((await press(browser, LINK)).status, 503);
  assert.equal(browser.cookies.size, 0);
  fake.down = false;
  assert.equal((await press(browser, LINK)).to, '/app', 'the same link still works afterwards');
});

test('an old session is renewed without asking again', async () => {
  addKeys();
  const browser = newBrowser();
  await browser.signIn();
  fake.access = 'expired-on-the-server';
  assert.equal((await browser.open('/app')).status, 200);
  assert.equal(browser.cookies.get('boreallis_access'), 'access-2');
});

test('bad emails, other websites, limits and outages are handled', async () => {
  addKeys();
  const browser = newBrowser();
  assert.equal((await browser.askForLink('not-an-email')).to, '/login?message=email');
  assert.equal((await browser.askForLink('nick@example.com', { origin: 'https://evil.example' })).status, 403);
  assert.equal(fake.calls.length, 0, 'nothing should have been sent');
  fake.busy = true;
  assert.equal((await browser.askForLink('nick@example.com')).to, '/login?message=wait');
  fake.busy = false;
  await browser.signIn();
  fake.down = true;
  assert.equal((await browser.open('/app')).status, 503);
  assert.ok(browser.cookies.has('boreallis_access'), 'an outage must not sign anyone out');
  assert.ok(!(await browser.open('/login?message=%3Cscript%3E')).text.includes('<script>'));
});

test('the database file protects every table it makes', () => {
  const sql = readFileSync('supabase/migrations/0001_auth_profiles_orgs.sql', 'utf8');
  const tables = [...sql.matchAll(/create table public\.(\w+)/g)].map(match => match[1]);
  assert.deepEqual(tables, ['profiles', 'organizations', 'organization_members']);
  for (const table of tables) {
    assert.ok(sql.includes(`alter table public.${table} enable row level security;`), table);
    assert.match(sql, new RegExp(`create policy "[^"]+" on public\\.${table}\\b`));
  }
});
