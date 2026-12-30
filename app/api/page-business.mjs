// The /app/business/… page: one business, its facts, a box to try her, and its look.
// POST adds a fact, changes its words, approves it ("Teach her") or takes the approval back.
// Approving only changes what she may say in public. It never sends anything to a visitor.

import { CHARACTERS, CHAT_BOXES, MODES, TOPICS, TYPES, addFact, changeFact, checkFact, readBusiness } from './_business.mjs';
import { readForm, select, textarea } from './_form.mjs';
import { idFrom, noAccess, redirect, safe, showPage, tryLater } from './_page.mjs';
import { checkLook, saveLook } from './_look.mjs';
import { lookForm } from './_look-form.mjs';
import { getSession, isFromOurSite } from './_session.mjs';

const row = (label, value) => `<li>${label} <strong>${safe(value)}</strong></li>`;

// Hidden boxes that say what to do, to which fact, and which version was on the screen
const hidden = (action, fact) => `<input type="hidden" name="action" value="${action}">${fact
  ? `<input type="hidden" name="fact" value="${safe(fact.id)}"><input type="hidden" name="seen" value="${safe(fact.updated_at)}">` : ''}`;

function factRow(fact, { address, mayChange, values, errors }) {
  const editing = values.action === 'edit' && values.fact === fact.id; // it had a mistake, so keep it open
  const box = name => ({ value: editing ? values[name] : fact[name], error: editing ? errors[name] : '', id: `${name}-${safe(fact.id)}` });
  const controls = `
        <form method="post" action="${address}">${hidden(fact.approved ? 'withdraw' : 'approve', fact)}
          <button${fact.approved ? ' class="quiet"' : ''}>${fact.approved ? 'Stop saying this' : 'Teach her'}</button>
        </form>
        <details${editing ? ' open' : ''}><summary>Edit</summary>
          <form method="post" action="${address}">${hidden('edit', fact)}
${select('topic', 'About', TOPICS, box('topic'))}
${textarea('body', 'Fact', { ...box('body'), more: 'maxlength="500" required' })}
            <p>After you change the words, she stops saying this until you teach her again.</p>
            <button>Save changes</button>
          </form>
        </details>`;
  return `<li class="fact"><strong>${TOPICS[fact.topic]}</strong> <span>${safe(fact.body)}</span>${fact.question ? `
        <em>Answers: “${safe(fact.question)}”</em>` : ''}
        <em>${fact.approved ? 'Approved. She may say this.' : 'Not approved. She won’t say this.'}</em>${mayChange ? controls : ''}</li>`;
}

const SAMPLES = {
  'Known fact': 'What are your hours?', 'Unknown question': 'Do you have a swimming pool?',
  'Is she an AI?': 'Are you a real person?', Emergency: 'Help, someone can’t breathe!',
};

const tester = business => `    <section aria-labelledby="try">
      <h2 id="try">Try her</h2>
      <p>Ask like a customer would. She only uses approved facts.</p>
      <form id="tester" data-business="${business.id}">
        <label for="question">Question</label>
        <input id="question" maxlength="300" required autocomplete="off">
        <button type="submit">Ask</button>
        <div class="samples">${Object.entries(SAMPLES).map(([name, text]) => `<button type="button" class="quiet" data-sample="${safe(text)}">${name}</button>`).join('')}</div>
      </form>
      <div class="reply" aria-live="polite">
        <strong>AI assistant</strong>
        <p id="answer">Her answer shows up here.</p>
        <p id="answer-details"></p>
      </div>
      <script src="/tester.js"></script>
    </section>`;

function show(business, { values = {}, errors = {}, message = '', status = 200, cookies, origin = '' }) {
  const { look, facts, role } = business;
  const address = `/app/business/${business.id}`;
  const mayChange = ['owner', 'admin'].includes(role);
  const factList = facts.map(fact => factRow(fact, { address, mayChange, values, errors }));
  const adding = values.action !== 'edit';
  const addForm = `
      <form method="post" action="${address}">${hidden('add')}
${select('topic', 'About', TOPICS, { value: adding ? values.topic : '', error: adding ? errors.topic : '' })}
${textarea('body', 'New fact', { value: adding ? values.body : '', error: adding ? errors.body : '', more: 'maxlength="500" required' })}
        <button>Add fact</button>
      </form>
      <script src="/forms.js" defer></script>`;

  return showPage(business.name, `    <p role="status">${safe(message)}</p>
    <p><a class="button" href="${address}/messages">Messages</a></p>
    <p><a href="/widget-test.html?business=${business.id}">Try the chat like a visitor</a></p>
    <section aria-labelledby="facts">
      <h2 id="facts">Facts</h2>
      <p>She only says the facts you approve.</p>
      <ul>${factList.join('') || '<li>No facts yet</li>'}</ul>${mayChange ? addForm : ''}
    </section>
${tester(business)}
    <section aria-labelledby="look">
      <h2 id="look">How she looks</h2>
      <ul>${look ? [
    row('Name', look.her_name), row('Greeting', look.greeting), row('Character', CHARACTERS[look.character]),
    row('Chat box', CHAT_BOXES[look.chat_box]), row('Color', `${look.color}, ${MODES[look.mode]?.toLowerCase() ?? 'dark'}`),
    ...(look.questions ?? []).map(question => row('Question', question)),
  ].join('') : '<li>Not chosen yet</li>'}</ul>
      ${lookForm(business, { address, mayChange, values, errors, origin })}
    </section>
    <section aria-labelledby="about">
      <h2 id="about">About the business</h2>
      <ul>${row('Kind', TYPES[business.business_type])}${row('Website', business.website ?? 'None')}</ul>
    </section>
    <p><a href="/app">Back to My Boreallis</a></p>`, { status, cookies });
}

export async function GET(request) {
  const session = await getSession(request);
  const { user, unavailable, cookies } = session;
  if (unavailable) return tryLater(cookies);
  if (!user) return redirect('/login', cookies);

  const id = idFrom(request);
  const { status, business } = id ? await readBusiness(session, id) : { status: 403 };
  if (status === 403) return noAccess(cookies);
  return status === 200 ? show(business, { cookies, origin: new URL(request.url).origin }) : tryLater(cookies);
}

export async function POST(request) {
  if (!isFromOurSite(request)) return new Response('Not allowed', { status: 403 });
  const session = await getSession(request);
  const { user, unavailable, cookies } = session;
  if (unavailable) return tryLater(cookies);
  if (!user) return redirect('/login', cookies);

  const id = idFrom(request);
  const { status, business } = id ? await readBusiness(session, id) : { status: 403 };
  if (status === 403) return noAccess(cookies);
  if (status !== 200) return tryLater(cookies);

  if (!['owner', 'admin'].includes(business.role)) return noAccess(cookies);

  const values = await readForm(request);
  const action = values.action ?? 'add';
  const origin = new URL(request.url).origin;
  if (action === 'look') {
    const voice = values.voice_enabled === 'true' ? true : values.voice_enabled === 'false' ? false : values.voice_enabled;
    const { changes, errors } = checkLook({ ...values, voice_enabled: voice });
    if (Object.keys(errors).length) return show(business, { values, errors, message: 'Not saved yet. Choose valid look settings.', status: 400, cookies, origin });
    const saved = await saveLook(session, id, changes);
    if (saved.status === 200) return redirect(`/app/business/${id}`, cookies);
    if (saved.status === 403) return noAccess(cookies);
    return show(business, { values, message: 'We couldn’t save the look. Please try again.', status: saved.status, cookies, origin });
  }
  if (!['add', 'edit', 'approve', 'withdraw'].includes(action)) return show(business, { message: 'We didn’t understand that. Please try again.', status: 400, cookies, origin });

  let saved;
  if (action === 'approve' || action === 'withdraw') {
    saved = await changeFact(session, id, values.fact, values.seen, { approved: action === 'approve' });
  } else {
    const { fact, errors } = checkFact(values);
    if (Object.keys(errors).length) return show(business, { values, errors, message: 'Not saved yet. Please fix the marked boxes.', status: 400, cookies, origin });
    saved = action === 'add' ? await addFact(session, id, fact) : await changeFact(session, id, values.fact, values.seen, fact);
  }

  if (saved.status < 300) return redirect(`/app/business/${id}`, cookies);
  if (saved.status === 403) return noAccess(cookies);
  const message = saved.status === 409 ? 'That fact changed after you opened this page. Here is the newest version. Please check it and try again.' : 'We couldn’t save it. Please try again.';
  return show(business, { values, message, status: saved.status, cookies, origin });
}
