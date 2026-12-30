// Resend accepts mail for dispatch; it does not certify inbox delivery.
// The zero-key adapter simulates only, and its callers visibly label practice.
const FAILS = /@fail\.example$/i;
const TIMEOUT_MS = 8000;

export async function sendEmail({ to, subject, text, idempotencyKey, practiceOnly = false }, { timeoutMs = TIMEOUT_MS } = {}) {
  const key = process.env.RESEND_API_KEY?.trim();
  const valid = Boolean(to && subject && text) && !FAILS.test(to);
  if (!key || practiceOnly) return { sent: valid, practice: true };
  const from = process.env.RESEND_FROM_EMAIL?.trim();
  if (!valid || !from) return { sent: false, practice: false };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST', redirect: 'error', signal: controller.signal,
      headers: {
        Authorization: `Bearer ${key}`, 'Content-Type': 'application/json',
        ...(idempotencyKey && { 'Idempotency-Key': idempotencyKey }),
      },
      body: JSON.stringify({ from, to: [to], subject, text }),
    });
    if (!response.ok) return { sent: false, practice: false };
    const data = await response.json();
    if (typeof data?.id !== 'string' || !data.id.trim()) return { sent: false, practice: false };
    return { sent: true, practice: false, id: data.id };
  } catch {
    return { sent: false, practice: false };
  } finally {
    clearTimeout(timer);
  }
}
