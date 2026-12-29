// /api/facts?business=…   GET lists what she may say for one business. POST adds a fact.

import { addFact, checkFact, isId, readBusiness } from './_business.mjs';
import { needPerson, readJson, sendError, sendJson } from './_json.mjs';

export async function GET(request) {
  const { session, refused } = await needPerson(request);
  if (refused) return refused;

  const id = new URL(request.url).searchParams.get('business');
  if (!isId(id)) return sendError(400, session.cookies);
  const { status, business } = await readBusiness(session, id);
  return status === 200 ? sendJson(200, { facts: business.facts }, session.cookies) : sendError(status, session.cookies);
}

export async function POST(request) {
  const { session, refused } = await needPerson(request);
  if (refused) return refused;

  const id = new URL(request.url).searchParams.get('business');
  const input = await readJson(request);
  if (!isId(id) || !input) return sendError(400, session.cookies);
  const { fact, errors } = checkFact(input);
  if (Object.keys(errors).length) return sendError(400, session.cookies, errors);

  const { status } = await addFact(session, id, fact); // the database refuses a business that isn't yours
  return status === 201 ? sendJson(201, { saved: true }, session.cookies) : sendError(status, session.cookies);
}
