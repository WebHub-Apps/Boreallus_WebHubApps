// The /app page: your businesses. Only for people who are signed in.
// Any other address under /app that we don't know also lands here.

import { listBusinesses } from './_business.mjs';
import { replyMeter } from './_control.mjs';
import { getSession, isAdmin } from './_session.mjs';
import { redirect, safe, showPage, tryLater } from './_page.mjs';
import { myUsage } from './_usage.mjs';

const ROLES = { owner: 'Owner', admin: 'Admin', member: 'Member' };

export async function GET(request) {
  const session = await getSession(request);
  const { user, unavailable, cookies } = session;
  if (unavailable) return tryLater(cookies);
  if (!user) return redirect('/login', cookies);

  // The database only gives back what this person may see
  const { status, businesses } = await listBusinesses(session);
  if (status !== 200) return tryLater(cookies);

  const usage = businesses.length ? await myUsage(session) : [];
  const list = businesses.map(({ id, name, role }) => `<li class="business-usage">
      <a href="/app/business/${safe(id)}">${safe(name)} <strong>${ROLES[role] ?? 'Member'}</strong></a>
      ${replyMeter(usage?.find(row => row.organization_id === id))}
    </li>`);
  const admin = isAdmin(user) ? '<li><a href="/app/control-room">Control Room <strong>Administrator</strong></a></li>' : '';
  return showPage('My Boreallis', `    <p>Signed in as <strong>${safe(user.email)}</strong></p>
    <section aria-labelledby="roles">
      <h2 id="roles">Your businesses</h2>
      <ul>${admin}${list.join('') || '<li>No business yet</li>'}</ul>
      <p><a class="button" href="/app/new">Add a business</a></p>
      <form method="post" action="/auth/signout"><button>Sign out</button></form>
    </section>`, { cookies });
}
