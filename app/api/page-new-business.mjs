// The /app/new page. GET shows the form. POST saves the business.

import { CHARACTERS, CHAT_BOXES, MODES, TYPES, checkBusiness, createBusiness } from './_business.mjs';
import { input, readForm, select, textarea } from './_form.mjs';
import { redirect, safe, showPage, tryLater } from './_page.mjs';
import { getSession, isFromOurSite } from './_session.mjs';

const START = {
  type: 'salon', color: '#1a73ff', mode: 'dark', character: 'boreallis', chat_box: 'glass',
  her_name: 'Boreallis', greeting: 'Hi! How can I help you today?', questions: 'What are your hours?\nWhat services do you offer?',
};

function form(values, { errors = {}, message = '', status = 200, cookies }) {
  const box = (name, more) => ({ value: values[name], error: errors[name], more });
  return showPage('Add a business', `    <p role="status">${safe(message)}</p>
    <form method="post" action="/app/new">
${input('name', 'Business name', box('name', 'maxlength="120" autocomplete="organization" required'))}
${select('type', 'What kind of business?', TYPES, box('type'))}
${input('website', 'Website (optional)', box('website', 'maxlength="200" inputmode="url" autocapitalize="none" placeholder="lunahair.com"'))}
${textarea('hours', 'Hours (optional)', box('hours', 'maxlength="500"'))}
${textarea('services', 'Services and prices (optional)', box('services', 'maxlength="500"'))}
${input('her_name', 'Her name', box('her_name', 'maxlength="18" required'))}
${input('greeting', 'Her greeting', box('greeting', 'maxlength="120" required'))}
${textarea('questions', 'Questions to suggest, one on each line (up to 5)', box('questions'))}
${select('character', 'Character', CHARACTERS, box('character'))}
${select('chat_box', 'Chat box', CHAT_BOXES, box('chat_box'))}
${input('color', 'Color', box('color', 'type="color"'))}
${select('mode', 'Dark or light', MODES, box('mode'))}
      <button>Save</button>
    </form>
    <p><a href="/app">Back to your workspace</a></p>
    <script src="/forms.js"></script>`, { status, cookies });
}

export async function GET(request) {
  const { user, unavailable, cookies } = await getSession(request);
  if (unavailable) return tryLater(cookies);
  if (!user) return redirect('/login', cookies);
  return form(START, { cookies });
}

export async function POST(request) {
  if (!isFromOurSite(request)) return new Response('Not allowed', { status: 403 });
  const session = await getSession(request);
  const { user, unavailable, cookies } = session;
  if (unavailable) return tryLater(cookies);
  if (!user) return redirect('/login', cookies);

  const values = await readForm(request);
  const { details, errors } = checkBusiness(values);
  if (Object.keys(errors).length) {
    return form(values, { errors, message: 'Not saved yet. Please fix the marked boxes.', status: 400, cookies });
  }
  const { status, id } = await createBusiness(session, details);
  if (status === 201) return redirect(`/app/business/${id}`, cookies);
  const message = status === 409 ? 'You already have the most businesses one person can add.' : 'We couldn’t save it. Please try again.';
  return form(values, { message, status, cookies }); // everything they typed is still there
}
