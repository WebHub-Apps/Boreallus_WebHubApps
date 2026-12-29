// The /app page: your businesses. Only for people who are signed in.
// Any other address under /app that we don't know also lands here.

import { listBusinesses } from './_business.mjs';
import { getSession, isAdmin } from './_session.mjs';
import { redirect, safe, showPage, tryLater } from './_page.mjs';

const ROLES = { owner: 'Owner', admin: 'Admin', member: 'Member' };

export async function GET(request) {
  const session = await getSession(request);
  const { user, unavailable, cookies } = session;
  if (unavailable) return tryLater(cookies);
  if (!user) return redirect('/login', cookies);

  // The database only gives back what this person may see
  const { status, businesses } = await listBusinesses(session);
  if (status !== 200) return tryLater(cookies);

  const list = businesses.map(({ id, name, role }) => `<li><a href="/app/business/${safe(id)}">${safe(name)} <strong>${ROLES[role] ?? 'Member'}</strong></a></li>`);
  const admin = isAdmin(user) ? '<li>WebHub Apps <strong>Administrator</strong></li>' : '';
  return showPage('Your workspace', `    <p>Signed in as <strong>${safe(user.email)}</strong></p>
    <section aria-labelledby="roles">
      <h2 id="roles">Your businesses</h2>
      <ul>${admin}${list.join('') || '<li>No business yet</li>'}</ul>
      <p><a class="button" href="/app/new">Add a business</a></p>
      <form method="post" action="/auth/signout"><button>Sign out</button></form>
    </section>`, { cookies });
}
