// A visitor may read only the published appearance for the requested business.
import { isId } from './_business.mjs';
import { DEFAULT_LOOK, publicLook } from './_look.mjs';
import { EXAMPLE_ID } from './_example.mjs';
import { askSupabase, missingSignInKeys } from './_session.mjs';
import { sendError, sendJson, publicResponse } from './_json.mjs';

export async function GET(request) {
  const params = new URL(request.url).searchParams;
  const id = params.get('business_id');
  // No URL overrides: only the saved look is allowed to enable the microphone.
  if (!isId(id) || params.getAll('business_id').length !== 1 || [...params.keys()].some(key => key !== 'business_id')) {
    return publicResponse(sendError(400, [], { business_id: 'Send one valid business ID, without look overrides.' }));
  }
  if (missingSignInKeys().length) {
    return publicResponse(process.env.VERCEL ? sendError(503, []) :
      id === EXAMPLE_ID ? sendJson(200, DEFAULT_LOOK) : sendError(404, []));
  }
  const result = await askSupabase('/rest/v1/rpc/widget_look', { method: 'POST', body: { business: id } });
  if (!result.ok) return publicResponse(sendError(503, []));
  if (!result.data) return publicResponse(sendError(404, []));
  const look = publicLook(result.data);
  return publicResponse(look ? sendJson(200, look) : sendError(503, []));
}
