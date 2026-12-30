// The /app/business/…/messages page: what visitors asked.
// Two separate actions for each message:
//   reply  is private. It goes to one visitor by email.
//   teach  is public. It saves a fact that she may tell everyone.
// Neither one ever does the other.

import { TOPICS, checkFact, isId, oneLine, readBusiness } from './_business.mjs';
import { sendEmail } from './_email.mjs';
import { getEnvReadiness } from './_env.mjs';
import { input, readForm, select, textarea } from './_form.mjs';
import { listMessages, markReplied, saveReply, teachFromMessage } from './_messages.mjs';
import { idFrom, noAccess, redirect, safe, showPage, tryLater } from './_page.mjs';
import { getSession, isFromOurSite } from './_session.mjs';

const DELIVERY = { sent: '', pending: 'Email dispatch is not confirmed (possibly a practice message).', failed: 'The email about this message failed.' };

function replyPart(message, mayChange, box, address) {
  if (message.replied_at) return `<p>Recorded reply (see dispatch confirmation when sending; earlier replies may be practice):</p>\n        <p class="words">${safe(message.owner_reply)}</p>`;
  if (!mayChange) return '<p>No reply yet.</p>';
  return `<form method="post" action="${address}"><input type="hidden" name="action" value="reply"><input type="hidden" name="message" value="${message.id}">
${textarea('reply', 'Private reply', { ...box('reply', message.owner_reply), more: 'maxlength="2000" required' })}
          <p>Only this visitor gets it. She doesn’t learn from it.</p>
          <button>Send private reply</button>
        </form>`;
}

function teachPart(message, facts, mayChange, box, address) {
  if (message.taught_fact_id) {
    const fact = facts.find(one => one.id === message.taught_fact_id);
    return `<p>You taught her:</p>\n        <p class="words">${safe(fact?.body ?? 'a fact')}</p>${fact?.approved ? '' : '\n        <p>It isn’t approved right now, so she won’t say it.</p>'}`;
  }
  if (!mayChange) return '';
  return `<form method="post" action="${address}"><input type="hidden" name="action" value="teach"><input type="hidden" name="message" value="${message.id}">
${input('question', 'Question she should know', { ...box('question', message.question.slice(0, 300)), more: 'maxlength="300" required' })}
${select('topic', 'About', TOPICS, box('topic', 'other'))}
${textarea('body', 'Her answer', { ...box('body', ''), more: 'maxlength="500" required' })}
          <p>Everyone can see this question and answer. Take out names and anything private.</p>
          <button>Teach her</button>
        </form>`;
}

function show(business, messages, { values = {}, errors = {}, note = '', status = 200, cookies }) {
  const address = `/app/business/${business.id}/messages`;
  const mayChange = ['owner', 'admin'].includes(business.role);
  const cards = messages.map(message => {
    // After a mistake, keep what was typed in the form it came from
    const box = (name, start) => {
      const mine = values.message === message.id && (values.action === 'reply') === (name === 'reply');
      return { value: mine ? values[name] : start, error: mine ? errors[name] : '', id: `${name}-${message.id}` };
    };
    return `
    <section aria-labelledby="m-${message.id}">
      <h2 id="m-${message.id}">${safe(message.visitor_name ?? 'A visitor')}</h2>
      <p>${safe(message.visitor_contact)}<br><time datetime="${safe(message.created_at)}">${safe(message.created_at.slice(0, 10))}</time></p>
      <p class="words">${safe(message.question)}</p>${DELIVERY[message.delivery_status] ? `\n      <p class="error">${DELIVERY[message.delivery_status]}</p>` : ''}
      <div class="part">
        ${replyPart(message, mayChange, box, address)}
      </div>
      <div class="part">
        ${teachPart(message, business.facts, mayChange, box, address)}
      </div>
    </section>`;
  });
  return showPage('Messages', `    <p role="status">${safe(note)}</p>
    <p>For <strong>${safe(business.name)}</strong>. ${getEnvReadiness().ready.email ? 'Live email is configured. Dispatch acceptance is not inbox delivery.' : 'Live email is not fully configured. Without a key, only practice messages are made.'}</p>${cards.join('') || '\n    <p>No messages yet.</p>'}
    ${messages.length === 50 ? '<p>These are the newest 50.</p>' : ''}
    <p><a href="/app/business/${business.id}">Back to ${safe(business.name)}</a></p>
    <script src="/forms.js"></script>`, { status, cookies });
}

// Who is asking, for which business, and its messages. Or "stop", the page to send right away.
async function open(request) {
  const session = await getSession(request);
  const { user, unavailable, cookies } = session;
  if (unavailable) return { stop: tryLater(cookies) };
  if (!user) return { stop: redirect('/login', cookies) };

  const id = idFrom(request);
  const { status, business } = id ? await readBusiness(session, id) : { status: 403 };
  if (status === 403) return { stop: noAccess(cookies) };
  if (status !== 200) return { stop: tryLater(cookies) };
  const list = await listMessages(session, id);
  if (list.status !== 200) return { stop: tryLater(cookies) };
  return { session, business, messages: list.messages, cookies };
}

const NOTES = { replied: 'Practice reply recorded. No real email went out.', practice: 'Practice reply saved as a draft. No real email went out.', taught: 'She learned it. The next visitor who asks gets this answer.' };

export async function GET(request) {
  const { stop, business, messages, cookies } = await open(request);
  if (stop) return stop;
  const word = new URL(request.url).searchParams.get('done');
  return show(business, messages, { note: Object.hasOwn(NOTES, word ?? '') ? NOTES[word] : '', cookies });
}

export async function POST(request) {
  if (!isFromOurSite(request)) return new Response('Not allowed', { status: 403 });
  const { stop, session, business, messages, cookies } = await open(request);
  if (stop) return stop;
  if (!['owner', 'admin'].includes(business.role)) return noAccess(cookies);

  const values = await readForm(request);
  const message = messages.find(one => one.id === values.message);
  const again = (status, note, errors) => show(business, messages, { values, errors, note, status, cookies });
  const done = word => redirect(`/app/business/${business.id}/messages?done=${word}`, cookies);
  if (!message || !isId(values.message) || !['reply', 'teach'].includes(values.action)) return again(400, 'We didn’t understand that. Please try again.');

  if (values.action === 'teach') {
    const { fact, errors } = checkFact(values);
    const question = oneLine(values.question);
    if (!question || question.length > 300) errors.question = 'Please write the question, up to 300 characters.';
    if (Object.keys(errors).length) return again(400, 'Not saved yet. Please fix the marked boxes.', errors);
    const { status } = await teachFromMessage(session, message.id, { ...fact, question });
    if (status === 201) return done('taught');
    return again(status, status === 409 ? 'You already taught her from this message.' : 'We couldn’t save it. Please try again.');
  }

  // Save the words first, then send, and only then mark it as sent
  const reply = (values.reply ?? '').replace(/\r\n/g, '\n').trim();
  if (!reply || reply.length > 2000) return again(400, 'Not sent yet. Please fix the marked box.', { reply: 'Please write a reply, up to 2,000 characters.' });
  const saved = await saveReply(session, business.id, message.id, reply);
  if (saved.status !== 200) return again(saved.status, saved.status === 409 ? 'This message already has a reply.' : 'We couldn’t send it. Please try again.');

  const { sent, practice } = await sendEmail({ to: message.visitor_contact, subject: `Reply from ${business.name}`, text: reply, idempotencyKey: `private-reply/${message.id}` }).catch(() => ({ sent: false }));
  if (!sent) {
    console.error('Private reply: email dispatch not confirmed');
    return again(502, practice ? 'Practice email failed, so your reply was NOT sent. Your words are saved here.' : 'Dispatch was NOT confirmed. Your words are saved here. Check the email status before retrying.');
  }
  if (practice && process.env.VERCEL) return done('practice');
  const marked = await markReplied(session, business.id, message.id);
  if (marked.status !== 200) return again(503, 'The adapter accepted the reply, but we couldn’t save that status. Please don’t send it again.');
  if (practice) return done('replied');
  const updated = messages.map(one => one.id === message.id ? { ...one, owner_reply: reply, replied_at: new Date().toISOString() } : one);
  return show(business, updated, { note: 'Resend accepted the private reply for dispatch. Inbox delivery is not confirmed.', cookies });
}
