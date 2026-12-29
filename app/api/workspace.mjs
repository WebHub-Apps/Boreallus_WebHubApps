// /app and everything under it: only for people who are signed in.

import { askSupabase, getSession, isAdmin } from './_session.mjs';
import { redirect, safe, showPage } from './_page.mjs';

const ROLES = { owner: 'Owner', admin: 'Admin', member: 'Member' };

const tryLater = cookies => showPage('Please try again', '    <p>We couldn’t load your account. Wait a moment, then reload this page.</p>', { status: 503, cookies });

export async function GET(request) {
  const { user, token, unavailable, cookies } = await getSession(request);
  if (unavailable) return tryLater(cookies);
  if (!user) return redirect('/login', cookies);

  // The database only gives back what this person may see
  const { ok, data } = await askSupabase(
    `/rest/v1/organization_members?select=role,organizations(name)&user_id=eq.${encodeURIComponent(user.id)}&order=created_at`,
    { token },
  );
  if (!ok) return tryLater(cookies);

  const businesses = data.map(row => `<li>${safe(row.organizations?.name)} <strong>${ROLES[row.role] ?? 'Member'}</strong></li>`);
  const admin = isAdmin(user) ? '<li>WebHub Apps <strong>Administrator</strong></li>' : '';
  return showPage('Your workspace', `    <p>Signed in as <strong>${safe(user.email)}</strong></p>
    <section aria-labelledby="roles">
      <h2 id="roles">Your businesses</h2>
      <ul>${admin}${businesses.join('') || '<li>No business yet</li>'}</ul>
      <form method="post" action="/auth/signout"><button>Sign out</button></form>
    </section>`, { cookies });
}
