// Execute the shipped widget with a small DOM and fake HTTP responses, including the contact form.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const code = readFileSync('app/boreallis.js', 'utf8');
const business = '11111111-1111-4111-8111-111111111111';
const home = 'https://widget.example';

class Element {
  dataset = {};
  style = { setProperty() {} };
  handlers = {};
  controls = {};
  children = [];
  value = '';
  querySelector(key) { return this.controls[key] ??= new Element(); }
  addEventListener(name, fn) { this.handlers[name] = fn; }
  trigger(name) { return this.handlers[name]({ preventDefault() {} }); }
  setAttribute(key, value) { this[key] = value; }
  append(child) { this.children.push(child); }
  focus() { this.focused = true; }
  remove() { this.removed = true; }
  scrollIntoView() {}
}

async function start(replies) {
  const shadow = new Element();
  const calls = [];
  const document = {
    currentScript: { src: home + '/boreallis.js', dataset: { business } },
    body: new Element(),
    createElement(tag) {
      const el = new Element();
      if (tag === 'div') el.attachShadow = () => shadow;
      if (tag === 'form') el.elements = { question: new Element(), visitor_contact: new Element(), visitor_name: new Element() };
      return el;
    },
  };
  runInNewContext(code, {
    document, window: {}, URL, clearTimeout,
    FormData: class extends URLSearchParams {
      constructor(form) { super(Object.entries(form.elements).map(([name, input]) => [name, input.value])); }
    },
    fetch: async (url, options) => {
      if (url.startsWith(home + '/api/look?')) return Response.json({ box_style: 'bubble' });
      calls.push({ url, method: options.method, credentials: options.credentials, body: JSON.parse(options.body) });
      return Response.json(replies.shift());
    },
  });
  await new Promise(resolve => setImmediate(resolve));
  const find = selector => shadow.querySelector(selector);
  await find('.open').trigger('click');
  const ask = question => {
    find('#q').value = question;
    return find('.ask').trigger('submit');
  };
  return { shadow, calls, find, ask, last: () => find('.talk').children.at(-1) };
}

test('widget keeps the AI label and sends cap and manual handoffs only with visitor consent', async () => {
  for (const cap_reached of [true, false]) {
    const { shadow, calls, find, ask, last } = await start([
      { status: 'message_only', cap_reached, needs_message: true, answer: 'You can leave a message.' },
      { status: 'practice', practice: true },
    ]);
    const question = 'When are you open?';
    await ask(question);
    const form = last();
    assert.equal(find('.panel').dataset.messageOnly, '');
    assert.equal(find('.panel').hidden, false);
    assert.equal(shadow.innerHTML.match(/<strong>AI assistant<\/strong>/g).length, 2);
    assert.equal(find('.ask').hidden, true);
    assert.match(form.innerHTML, /Leave a message for the owner/);
    assert.equal(form.focused, true);
    assert.equal(form.elements.question.value, question);
    assert.equal(calls.length, 1);
    form.elements.visitor_contact.value = 'guest@example.com';
    await form.trigger('submit');
    assert.deepEqual(calls, [
      { url: home + '/api/agent', method: 'POST', credentials: 'omit', body: { business_id: business, question } },
      { url: home + '/api/message', method: 'POST', credentials: 'omit',
        body: { organization_id: business, question, visitor_contact: 'guest@example.com', visitor_name: '' } },
    ]);
    assert.equal(form.removed, true);
    assert.equal(find('.ask').hidden, false);
    assert.match(last().textContent, /No real email/);
  }
});

test('declining a cap handoff restores the keyboard and allows a new emergency question', async () => {
  const { calls, find, ask, last } = await start([
    { cap_reached: true, answer: 'Leave a message.' },
    { status: 'emergency', needs_message: false, answer: 'Call local emergency services.' },
    { status: 'unknown', needs_message: true, answer: 'I don’t know.' },
  ]);
  await ask('When are you open?');
  const form = last();
  await form.querySelector('.close').trigger('click');
  assert.equal(form.removed, true);
  assert.equal(find('#q').focused, true);
  assert.equal(find('.ask').hidden, false);
  await ask('There is a fire');
  assert.deepEqual(calls.map(call => call.url), [home + '/api/agent', home + '/api/agent']);
  assert.equal(last().textContent, 'Call local emergency services.');
  assert.equal(find('.ask').hidden, false);
  assert.equal(find('.panel').dataset.messageOnly, undefined);
  await ask('Do you sell bicycles?');
  assert.equal(last().className, 'leave');
  assert.equal(find('.panel').dataset.messageOnly, undefined);
});
