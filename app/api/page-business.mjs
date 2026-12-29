// The /app/business/… page: one business, its look and its facts. POST adds a fact.

import { CHARACTERS, CHAT_BOXES, MODES, TOPICS, TYPES, addFact, checkFact, readBusiness } from './_business.mjs';
import { readForm, select, textarea } from './_form.mjs';
import { redirect, safe, showPage, tryLater } from './_page.mjs';
import { getSession, isFromOurSite } from './_session.mjs';

const noAccess = cookies => showPage('You can’t open this', '    <p>This business doesn’t exist, or it belongs to someone else.</p>\n    <p><a href="/app">Back to your workspace</a></p>', { status: 403, cookies });

// The business is the long code in the address
const idFrom = request => request.url.match(/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/i)?.[0];

const row = (label, value) => `<li>${label} <strong>${safe(value)}</strong></li>`;

function show(business, { values = {}, errors = {}, message = '', status = 200, cookies }) {
  const { look, facts, role } = business;
  const factList = facts.map(fact => `<li class="fact"><strong>${TOPICS[fact.topic]}</strong> <span>${safe(fact.body)}</span></li>`);
  const mayAdd = ['owner', 'admin'].includes(role);
  const addForm = `
      <form method="post" action="/app/business/${business.id}">
${select('topic', 'About', TOPICS, { value: values.topic, error: errors.topic })}
${textarea('body', 'New fact', { value: values.body, error: errors.body, more: 'maxlength="500" required' })}
        <button>Add fact</button>
      </form>
      <script src="/forms.js"></script>`;

  return showPage(business.name, `    <p role="status">${safe(message)}</p>
    <section aria-labelledby="facts">
      <h2 id="facts">What she may say</h2>
      <ul>${factList.join('') || '<li>No facts yet</li>'}</ul>${mayAdd ? addForm : ''}
    </section>
    <section aria-labelledby="look">
      <h2 id="look">How she looks</h2>
      <ul>${look ? [
    row('Name', look.her_name), row('Greeting', look.greeting), row('Character', CHARACTERS[look.character]),
    row('Chat box', CHAT_BOXES[look.chat_box]), row('Color', `${look.color}, ${MODES[look.mode].toLowerCase()}`),
    ...look.questions.map(question => row('Question', question)),
  ].join('') : '<li>Not chosen yet</li>'}</ul>
    </section>
    <section aria-labelledby="about">
      <h2 id="about">About the business</h2>
      <ul>${row('Kind', TYPES[business.business_type])}${row('Website', business.website ?? 'None')}</ul>
    </section>
    <p><a href="/app">Back to your workspace</a></p>`, { status, cookies });
}

export async function GET(request) {
  const session = await getSession(request);
  const { user, unavailable, cookies } = session;
  if (unavailable) return tryLater(cookies);
  if (!user) return redirect('/login', cookies);

  const id = idFrom(request);
  const { status, business } = id ? await readBusiness(session, id) : { status: 403 };
  if (status === 403) return noAccess(cookies);
  return status === 200 ? show(business, { cookies }) : tryLater(cookies);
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

  const values = await readForm(request);
  const { fact, errors } = checkFact(values);
  if (Object.keys(errors).length) return show(business, { values, errors, message: 'Not saved yet. Please fix the marked boxes.', status: 400, cookies });

  const saved = await addFact(session, id, fact);
  if (saved.status === 201) return redirect(`/app/business/${id}`, cookies);
  if (saved.status === 403) return noAccess(cookies);
  return show(business, { values, message: 'We couldn’t save it. Please try again.', status: saved.status, cookies });
}
