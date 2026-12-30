// Everything about visitors' messages: check them, save them, reply, and teach her from them.

import { clean, isId, oneLine, statusFor } from './_business.mjs';
import { askSupabase } from './_session.mjs';

const isEmail = text => text.length <= 254 && /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(text);

// ---------- From a visitor ----------

export function checkMessage(input) {
  const errors = {};
  const message = {
    organization_id: input?.organization_id,
    visitor_name: oneLine(input?.visitor_name) || null,
    visitor_contact: oneLine(input?.visitor_contact),
    question: clean(input?.question),
  };
  if (!isId(message.organization_id)) errors.organization_id = 'Please send the business’s ID.';
  if (message.visitor_name?.length > 80) errors.visitor_name = 'Please use 80 characters or fewer.';
  if (!isEmail(message.visitor_contact)) errors.visitor_contact = 'Please write your email, so the owner can answer you.';
  if (!message.question || message.question.length > 1000) errors.question = 'Please write your question, up to 1,000 characters.';
  return { message, errors };
}

// Visitors aren't signed in, so these three use the server's secret key.
// Separate usage RPCs in _usage.mjs never receive the message body.

export async function findOwner(id) {
  const answer = await askSupabase(
    `/rest/v1/organizations?select=name,organization_members(profiles(email))&id=eq.${id}&organization_members.role=eq.owner`,
    { asServer: true },
  );
  if (!answer.ok) return { status: 503, code: answer.data?.code };
  if (!answer.data.length) return { status: 404 };
  const [{ name, organization_members: owners }] = answer.data;
  return { status: 200, name, email: owners[0]?.profiles?.email };
}

export async function saveMessage(message) {
  const answer = await askSupabase('/rest/v1/messages?select=id', { asServer: true, method: 'POST', body: message, prefer: 'return=representation' });
  return answer.ok ? { status: 201, id: answer.data[0].id } : { status: 503, code: answer.data?.code };
}

export const markDelivery = (id, delivery) =>
  askSupabase(`/rest/v1/messages?id=eq.${id}`, { asServer: true, method: 'PATCH', body: { delivery_status: delivery } });

// ---------- For the owner ----------
// These use the signed-in person's own pass, so the database decides what they may see and change.

export async function listMessages(session, businessId) {
  const answer = await askSupabase(
    '/rest/v1/messages?select=id,visitor_name,visitor_contact,question,delivery_status,owner_reply,replied_at,created_at,taught_fact_id'
    + `&organization_id=eq.${businessId}&order=created_at.desc&limit=50`,
    session,
  );
  return answer.ok ? { status: 200, messages: answer.data } : { status: statusFor(answer) };
}

// Changes one message that has no sent reply yet. 409 means it is gone or already answered.
async function changeMessage(session, businessId, messageId, changes) {
  const answer = await askSupabase(
    `/rest/v1/messages?id=eq.${messageId}&organization_id=eq.${businessId}&replied_at=is.null&select=id`,
    { token: session.token, method: 'PATCH', body: changes, prefer: 'return=representation' },
  );
  if (!answer.ok) return { status: statusFor(answer) };
  return { status: answer.data?.length ? 200 : 409 };
}
export const saveReply = (session, businessId, messageId, reply) => changeMessage(session, businessId, messageId, { owner_reply: reply });
export const markReplied = (session, businessId, messageId) => changeMessage(session, businessId, messageId, { replied_at: new Date().toISOString() });

export async function teachFromMessage(session, messageId, { question, topic, body }) {
  const answer = await askSupabase('/rest/v1/rpc/teach_from_message', {
    token: session.token, method: 'POST', body: { message_id: messageId, fact_question: question, fact_topic: topic, fact_body: body },
  });
  return { status: answer.ok ? 201 : statusFor(answer) };
}
