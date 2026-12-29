// /api/businesses        GET lists your businesses. POST makes a new one.
// /api/businesses?id=…   GET reads one of them.

import { checkBusiness, createBusiness, isId, listBusinesses, readBusiness } from './_business.mjs';
import { needPerson, readJson, sendError, sendJson } from './_json.mjs';

export async function GET(request) {
  const { session, refused } = await needPerson(request);
  if (refused) return refused;

  const id = new URL(request.url).searchParams.get('id');
  if (id !== null && !isId(id)) return sendError(400, session.cookies);
  const { status, ...data } = id === null ? await listBusinesses(session) : await readBusiness(session, id);
  return status === 200 ? sendJson(200, data, session.cookies) : sendError(status, session.cookies);
}

export async function POST(request) {
  const { session, refused } = await needPerson(request);
  if (refused) return refused;

  const input = await readJson(request);
  if (!input) return sendError(400, session.cookies);
  const { details, errors } = checkBusiness(input);
  if (Object.keys(errors).length) return sendError(400, session.cookies, errors);

  const { status, id } = await createBusiness(session, details);
  return status === 201 ? sendJson(201, { id }, session.cookies) : sendError(status, session.cookies);
}
