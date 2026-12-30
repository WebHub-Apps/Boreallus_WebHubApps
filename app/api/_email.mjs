// The email adapter: the one place that sends email.
// Today it only pretends, so NO REAL EMAIL GOES OUT. Milestone 6 puts Resend here.
// Whoever calls this may say "sent" only when "sent" is true.

// Any address at fail.example fails on purpose, so we can test what happens then
const FAILS = /@fail\.example$/i;

// Gives back { sent, practice }. "practice" means no real email was sent.
export async function sendEmail({ to, subject, text }) {
  const sent = Boolean(to && subject && text) && !FAILS.test(to);
  return { sent, practice: true };
}
