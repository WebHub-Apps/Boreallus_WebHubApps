// M7: no real credentials or paid requests. HTTP doubles and an isolated widget DOM harness.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { CHARACTERS, CHAT_BOXES } from '../app/api/_business.mjs';
import { DEFAULT_LOOK, checkLook } from '../app/api/_look.mjs';
import { GET } from '../app/api/look.mjs';
import { GET as ownerPage, POST as ownerSave } from '../app/api/page-business.mjs';
import { POST as agent, OPTIONS } from '../app/api/agent.mjs';
import { POST as message } from '../app/api/message.mjs';
import { ENV_NAMES } from '../app/api/_env.mjs';
import { EXAMPLE_ID } from '../app/api/_example.mjs';

const id = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';
const site = 'https://boreallis.example';
const address = site + '/app/business/' + id;
const realFetch = globalThis.fetch;
const characters = Object.keys(CHARACTERS);
const styles = Object.keys(CHAT_BOXES);
const code = readFileSync('app/boreallis.js', 'utf8');
let record, calls, role;
beforeEach(() => {
  globalThis.fetch = realFetch;
  [...ENV_NAMES, 'VERCEL'].forEach(key => delete process.env[key]);
  record = { ...DEFAULT_LOOK };
  calls = [];
  role = 'owner';
});
function fakeDatabase() {
  Object.assign(process.env, { SUPABASE_URL: 'https://db.example', SUPABASE_PUBLISHABLE_KEY: 'fake-public', SUPABASE_SECRET_KEY: 'pretend-server-key' });
  globalThis.fetch = async (url, options = {}) => {
    const path = new URL(url), body = options.body && JSON.parse(options.body);
    calls.push({ path: path.pathname, method: options.method, body, token: options.headers?.Authorization, query: path.search });
    if (path.pathname.endsWith('/rpc/reserve_reply')) return Response.json({ status: 'reserved', reservation_id: id });
    if (path.pathname.endsWith('/rpc/finish_reply')) return Response.json(true);
    if (path.pathname === '/auth/v1/user') return Response.json({ id: 'person' });
    if (path.pathname.endsWith('/rpc/widget_look')) return Response.json(body.business === id ? { ...record, private_email: 'not-public@example.test' } : null);
    if (path.pathname.endsWith('/rpc/widget_origin_allowed')) return Response.json(body.business === id && body.site === 'https://registered.example');
    if (path.pathname.endsWith('/rpc/agent_knowledge')) return Response.json({ name: 'Test', facts: [{ topic: 'hours', body: 'Friday 09:00–17:00' }] });
    if (path.pathname.endsWith('/organizations')) {
      return Response.json(path.searchParams.get('id') === 'eq.' + id ? [{
        id, name: 'Test', business_type: 'other', website: 'https://registered.example', facts: [],
        looks: { ...record, character: record.character_id, chat_box: record.box_style, questions: [] },
        organization_members: [{ role }],
      }] : []);
    }
    if (path.pathname.endsWith('/looks')) {
      assert.equal(options.headers.Authorization, 'Bearer person');
      assert.equal(path.searchParams.get('organization_id'), 'eq.' + id);
      if (role !== 'owner' && role !== 'admin') return Response.json([]);
      record = { ...record, character_id: body.character, box_style: body.chat_box, voice_enabled: body.voice_enabled };
      return Response.json([{ organization_id: id }]);
    }
    throw Error('Unexpected test request');
  };
}
const get = (business = id, extra = '') => GET(new Request(site + '/api/look?business_id=' + business + extra));
const save = (details, { target = address, cookie = 'boreallis_access=person', origin = site } = {}) => ownerSave(new Request(target, {
  method: 'POST', headers: { cookie, origin }, body: new URLSearchParams({ action: 'look', ...details }),
}));

test('zero-key look: only local example, no live fallback or overrides, no cache', async () => {
  const response = await get(EXAMPLE_ID);
  assert.deepEqual(await response.json(), DEFAULT_LOOK);
  assert.match(response.headers.get('cache-control'), /no-store/);
  assert.equal(response.headers.get('access-control-allow-origin'), '*');
  assert.equal((await get('invalid')).status, 400);
  assert.equal((await get(EXAMPLE_ID, '&voice_enabled=true')).status, 400);
  assert.equal((await get(EXAMPLE_ID, '&business_id=' + id)).status, 400);
  assert.equal((await get()).status, 404);
  process.env.VERCEL = '1';
  assert.equal((await get(EXAMPLE_ID)).status, 503);
});

test('all 20 saved looks return only the published fields and persist across owner reload', async () => {
  fakeDatabase();
  assert.equal(characters.length, 5);
  assert.equal(styles.length, 4);
  for (const character_id of characters) for (const box_style of styles) {
    const voice_enabled = box_style === 'side';
    assert.deepEqual(checkLook({ character_id, box_style, voice_enabled }).errors, {});
    const saved = await save({ character_id, box_style, voice_enabled });
    assert.equal(saved.status, 303);
    const read = await get();
    assert.equal(read.status, 200);
    assert.deepEqual(await read.json(), { ...DEFAULT_LOOK, character_id, box_style, voice_enabled });
    const page = await ownerPage(new Request(address, { headers: { cookie: 'boreallis_access=person' } }));
    const text = await page.text();
    assert.match(text, new RegExp('value="' + character_id + '" selected'));
    assert.match(text, new RegExp('value="' + box_style + '" selected'));
    assert.match(text, new RegExp('value="' + voice_enabled + '" selected'));
    assert.match(text, /data-preview="look-preview"/);
    assert.match(text, /Embed snippet/);
  }
  assert.equal((await get(other)).status, 404);
  record.character_id = '__proto__';
  assert.equal((await get()).status, 503);
});

test('invalid choices and unauthorized look changes are refused without a PATCH', async () => {
  fakeDatabase();
  const valid = { character_id: 'robot', box_style: 'glass', voice_enabled: 'true' };
  for (const wrong of [{ character_id: 'constructor' }, { box_style: 'bad' }, { voice_enabled: 'yes' }]) {
    assert.equal((await save({ ...valid, ...wrong })).status, 400);
  }
  assert.equal((await save(valid, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await save(valid, { target: site + '/app/business/' + other })).status, 403);
  assert.equal((await save(valid, { cookie: '' })).status, 303);
  role = 'member';
  assert.equal((await save(valid)).status, 403);
  assert.ok(!calls.some(call => call.method === 'PATCH'));
  role = 'admin';
  assert.equal((await save(valid)).status, 303);
});

test('registered cross-origin visitor posts use the same pipeline; unregistered sites do not reach AI or email', async () => {
  fakeDatabase();
  const ask = origin => agent(new Request(site + '/api/agent', {
    method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify({ business_id: id, question: 'What are your hours?' }),
  }));
  assert.equal((await ask('https://evil.example')).status, 403);
  assert.ok(!calls.some(call => call.path.endsWith('agent_knowledge')));
  const response = await ask('https://registered.example');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('access-control-allow-origin'), '*');
  assert.ok(calls.some(call => call.path.endsWith('agent_knowledge')));
  const refused = await message(new Request(site + '/api/message', {
    method: 'POST', headers: { origin: 'https://evil.example', 'content-type': 'application/json' },
    body: JSON.stringify({ organization_id: id, question: 'Pool?', visitor_contact: 'test@example.com' }),
  }));
  assert.equal(refused.status, 403);
  assert.equal(OPTIONS().status, 204);
});

// Small DOM double: executes the actual widget script, not a reimplementation of its rules.
// Layout geometry and real browser/OS voice services require separate device tests.
class Element {
  constructor() { this.dataset = {}; this.style = { setProperty() {} }; this.handlers = {}; this.value = ''; this.hidden = false; this.nodes = []; }
  addEventListener(name, fn) { this.handlers[name] = fn; }
  async click() { return this.handlers.click?.({ preventDefault() {} }); }
  async submit() { return this.handlers.submit?.({ preventDefault() {} }); }
  append(node) { this.nodes.push(node); }
  focus() { this.focused = true; }
  scrollIntoView() {}
  setAttribute() {}
  removeAttribute() {}
  remove() {}
}
async function widget(look, { supported = true, fail = false, speechFail = false } = {}) {
  const elements = Object.fromEntries(['.open','.panel','.talk','.ask','.shell','.mic','.read','.voice-note','.voice-reply','#q','.avatar','.launcher-icon','.name','.greeting','.close','button'].map(key => [key, new Element()]));
  const find = name => elements[name] || elements['#q'];
  const shadow = { querySelector: find };
  elements['.ask'].querySelector = find;
  elements['.panel'].querySelector = find;
  elements['.panel'].hidden = true;
  let active, utterance, captured;
  const window = supported ? {
    webkitSpeechRecognition: class { constructor() { active = this; } start() { if (fail) throw Error('denied'); } abort() {} },
    SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
    speechSynthesis: { speak(value) { utterance = value; if (speechFail) throw Error('blocked'); }, cancel() {} },
  } : {};
  const body = new Element();
  const document = { currentScript: { src: site + '/boreallis.js', dataset: { business: id } },
    createElement: () => Object.assign(new Element(), { attachShadow: () => shadow }), body };
  runInNewContext(code, { document, window, navigator: { language: 'en-US' }, URL, encodeURIComponent, setTimeout, clearTimeout,
    fetch: async (url, options) => {
      if (url.includes('/api/look')) return Response.json(look);
      captured = JSON.parse(options.body);
      assert.equal(options.credentials, 'omit');
      return Response.json({ answer: 'Friday 09:00–17:00', status: 'answered', needs_message: false });
    },
  });
  await new Promise(resolve => setImmediate(resolve));
  return { elements, shadow, active: () => active, utterance: () => utterance, captured: () => captured };
}
test('all 20 widget combinations render distinct SVGs, selected style and AI label inside Shadow DOM', async () => {
  const icons = new Set();
  for (const character_id of characters) for (const box_style of styles) {
    const view = await widget({ ...DEFAULT_LOOK, character_id, box_style });
    assert.equal(view.elements['.shell'].dataset.style, box_style);
    assert.match(view.shadow.innerHTML, /<strong>AI assistant<\/strong>/);
    assert.match(view.elements['.avatar'].innerHTML, /<svg viewBox="0 0 64 64"/);
    icons.add(view.elements['.avatar'].innerHTML);
    assert.equal(view.elements['.mic'].hidden, true);
  }
  assert.equal(icons.size, 5);
});
test('no voice support or permission: typing works, no automatic capture; denial and silence recover', async () => {
  for (const settings of [{ supported: false }, { fail: true }, {}]) {
    const view = await widget({ ...DEFAULT_LOOK, voice_enabled: true }, settings);
    const e = view.elements;
    assert.equal(view.active(), undefined);
    if (settings.supported === false) assert.equal(e['.mic'].hidden, true);
    else {
      assert.equal(e['.mic'].hidden, false);
      await e['.mic'].click();
      if (!settings.fail) {
        view.active().onerror({ error: 'not-allowed' });
        await e['.mic'].click();
        view.active().onend();
      }
      assert.match(e['.voice-note'].textContent, /type/i);
    }
    e['#q'].value = 'What are your hours?';
    await e['.ask'].submit();
    assert.equal(view.captured().question, 'What are your hours?');
    assert.equal(e['.ask'].hidden, false);
  }
});
test('voice fills the ordinary input, sends only on Ask, and plays the displayed answer on tap', async () => {
  const view = await widget({ ...DEFAULT_LOOK, voice_enabled: true });
  const e = view.elements;
  await e['.mic'].click();
  view.active().onresult({ resultIndex: 0, results: [[{ transcript: 'What are your hours?' }]] });
  assert.equal(e['#q'].value, 'What are your hours?');
  assert.equal(view.captured(), undefined);
  await e['.ask'].submit();
  assert.equal(view.captured().question, 'What are your hours?');
  assert.equal(view.utterance(), undefined);
  await e['.read'].click();
  assert.equal(view.utterance().text, 'Friday 09:00–17:00');
  view.utterance().onerror();
  assert.match(e['.voice-note'].textContent, /Read the answer/);
});
test('speech synthesis throws safely and closing cancels microphone; typed words are never overwritten', async () => {
  const view = await widget({ ...DEFAULT_LOOK, voice_enabled: true }, { speechFail: true });
  const e = view.elements;
  await e['.mic'].click();
  e['#q'].value = 'Typed question';
  view.active().onresult({ results: [[{ transcript: 'Other words' }]] });
  assert.equal(e['#q'].value, 'Typed question');
  await e['.ask'].submit();
  await e['.read'].click();
  assert.match(e['.voice-note'].textContent, /unavailable/);
  await e['.mic'].click();
  const stale = view.active();
  await e['.close'].click();
  stale.onresult({ results: [[{ transcript: 'Late text' }]] });
  assert.equal(e['#q'].value, '');
});
test('schema is additive, updates only three settings and retains tenant-policy checks', () => {
  const sql = readFileSync('supabase/migrations/0005_widget_look_voice.sql', 'utf8');
  assert.match(sql, /voice_enabled boolean not null default false/);
  assert.match(sql, /grant update \(character, chat_box, voice_enabled\)/);
  assert.match(sql, /using \(private\.has_role[\s\S]*with check \(private\.has_role/);
  assert.match(sql, /revoke all on function public.widget_look\(uuid\) from public/);
  assert.ok(!/disable row level security|grant select on public.looks to anon/i.test(sql));
});

test('owner preview uses the same renderer, switches instantly, and never captures speech or calls providers', () => {
  const elements = Object.fromEntries(['.open','.panel','.talk','.ask','.shell','.mic','.read','.voice-note','.voice-reply','#q','.avatar','.launcher-icon','.name','.greeting','.close','button'].map(key => [key, new Element()]));
  const find = name => elements[name] || elements['#q'];
  const shadow = { querySelector: find };
  elements['.ask'].querySelectorAll = () => [elements['#q'], elements.button, elements['.mic']];
  const preview = Object.assign(new Element(), { dataset: { name: 'Sample', color: '#6457fb', mode: 'light', greeting: 'Hi' } });
  const picker = Object.assign(new Element(), { elements: { character_id: { value: 'robot' }, box_style: { value: 'clean' }, voice_enabled: { value: 'true' } } });
  const snippet = Object.assign(new Element(), { dataset: { business: id } });
  const document = { currentScript: { src: site + '/boreallis.js', dataset: { preview: 'look-preview' } },
    getElementById: name => name === 'look-preview' ? preview : snippet, querySelector: () => picker,
    createElement: () => Object.assign(new Element(), { attachShadow: () => shadow }) };
  runInNewContext(code, { document, window: { location: { origin: site } }, URL, setTimeout, clearTimeout,
    fetch: () => { throw Error('Preview must not make requests'); } });
  assert.equal(elements['.shell'].dataset.style, 'clean');
  const robot = elements['.avatar'].innerHTML;
  picker.elements.character_id.value = 'animal';
  picker.elements.box_style.value = 'side';
  picker.handlers.change();
  assert.notEqual(elements['.avatar'].innerHTML, robot);
  assert.equal(elements['.shell'].dataset.style, 'side');
  assert.equal(elements['.mic'].disabled, true);
  assert.equal(elements['.read'].disabled, true);
  assert.match(snippet.value, /https:\/\/boreallis.example\/boreallis.js/);
  assert.match(snippet.value, new RegExp(id));
});
