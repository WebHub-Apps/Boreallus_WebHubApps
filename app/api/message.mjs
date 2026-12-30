// /api/message: a visitor leaves a message for the owner.
// Send { "organization_id", "visitor_contact", "question", "visitor_name" }. The name is optional.
// The order matters: save it, email the owner, and only then say "sent".
// Never log what the visitor wrote.

import { sendEmail } from './_email.mjs';
import { emergencyAnswer } from './_engine.mjs';
import { EXAMPLE, EXAMPLE_ID } from './_example.mjs';
import { readJson, sendError, sendJson } from './_json.mjs';
import { checkMessage, findOwner, markDelivery, saveMessage } from './_messages.mjs';
import { missingServerKeys } from './_session.mjs';

// With no keys, on our own computer, the example business takes messages without saving them
function withoutKeys(id) {
  if (process.env.VERCEL) return { status: 503, code: 'missing keys' };
  return id === EXAMPLE_ID ? { status: 200, name: EXAMPLE.name, email: 'owner@example.com' } : { status: 404 };
}

export async function POST(request) {
  const { message, errors } = checkMessage(await readJson(request));
  if (Object.keys(errors).length) return sendError(400, [], errors);

  const practiceOnly = missingServerKeys().length > 0;
  const owner = practiceOnly ? withoutKeys(message.organization_id) : await findOwner(message.organization_id);
  if (owner.status !== 200) {
    if (owner.status === 503) console.error('Message: could not load the business');
    return sendError(owner.status, []);
  }

  const saved = practiceOnly ? { status: 201 } : await saveMessage(message);
  if (saved.status !== 201) {
    console.error('Message: could not save');
    return sendError(503, []);
  }

  const { sent, practice } = await sendEmail({
    to: owner.email,
    practiceOnly,
    idempotencyKey: saved.id && `owner-notification/${saved.id}`,
    subject: `New question for ${owner.name}`,
    text: `${message.visitor_name ?? 'A visitor'} (${message.visitor_contact}) asked:\n\n${message.question}`,
  }).catch(() => ({ sent: false }));

  // Existing local skeleton tests simulate sent. Never persist that as a real
  // dispatch for a deployed business; leave the notification pending.
  if (sent && practice && process.env.VERCEL) {
    return sendJson(201, { status: 'practice', practice: true, urgent: emergencyAnswer(message.question)?.answer ?? null });
  }
  if (!practiceOnly) {
    const { ok, status } = await markDelivery(saved.id, sent ? 'sent' : 'failed');
    if (!ok) {
      console.error('Message: could not save the delivery status:', status);
      return sendJson(503, { status: 'failed', error: 'Your message was saved, but we could not record the email status. Please contact the business another way rather than sending again.' });
    }
  }
  if (!sent) {
    console.error('Message: the email to the owner failed');
    return sendJson(502, { status: 'failed', error: 'Your message was saved, but email dispatch could not be confirmed. Please contact the business another way.' });
  }
  // If the message sounds like an emergency, say what to do as well
  return sendJson(201, { status: 'sent', practice, urgent: emergencyAnswer(message.question)?.answer ?? null });
}
