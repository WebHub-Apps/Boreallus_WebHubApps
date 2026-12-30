// /api/agent: a visitor asks a question and she answers.
// Send { "business_id": "…", "question": "…" }.
// Back comes { "status", "needs_message", "answer" }. The status is answered, unknown, ai_disclosure or emergency.
// Never log or save the question. It can hold private things.

import { widgetOriginAllowed } from './_look.mjs';
import { askAI } from './_ai.mjs';
import { isId } from './_business.mjs';
import { emergencyAnswer } from './_engine.mjs';
import { EXAMPLE, EXAMPLE_ID } from './_example.mjs';
import { readJson, sendError, sendJson, publicResponse, widgetPreflight } from './_json.mjs';
import { askSupabase, missingSignInKeys } from './_session.mjs';

// The name and the approved facts. The database leaves out everything else.
async function loadBusiness(id) {
  if (missingSignInKeys().length) {
    if (process.env.VERCEL) return { status: 503 };
    return id === EXAMPLE_ID ? { status: 200, business: EXAMPLE } : { status: 404 };
  }
  const { ok, status, data } = await askSupabase('/rest/v1/rpc/agent_knowledge', { method: 'POST', body: { business: id } });
  if (!ok) {
    console.error('Agent could not load facts:', status); // never the question
    return { status: 503 };
  }
  return data ? { status: 200, business: data } : { status: 404 };
}

async function handle(request) {
  const input = await readJson(request, { publicWidget: true });
  const question = typeof input?.question === 'string' ? input.question.trim() : '';
  const fields = {};
  if (!isId(input?.business_id)) fields.business_id = 'Please send the business’s ID.';
  if (!question || question.length > 300) fields.question = 'Please write a question, up to 300 characters.';
  if (Object.keys(fields).length) return sendError(400, [], fields);

  // An emergency never waits for the database
  const urgent = emergencyAnswer(question);
  if (urgent) return sendJson(200, urgent);
  if (!await widgetOriginAllowed(request, input.business_id)) return sendError(403, []);

  const { status, business } = await loadBusiness(input.business_id);
  if (status !== 200) return sendError(status, []);
  try {
    return sendJson(200, await askAI(business, question, { practiceOnly: missingSignInKeys().length > 0 }));
  } catch {
    console.error('Agent: the AI adapter failed'); // never the question
    return sendError(503, []);
  }
}

export const OPTIONS = widgetPreflight;
export async function POST(request) { return publicResponse(await handle(request)); }
