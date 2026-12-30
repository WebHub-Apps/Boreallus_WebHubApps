import { ERRORS, loadControl, saveControl } from './_control.mjs';
import { sendJson } from './_json.mjs';

export async function GET(request) {
  const { status, cookies, organizations } = await loadControl(request);
  return sendJson(status, status === 200 ? { organizations } : { error: ERRORS[status] }, cookies);
}

export async function POST(request) {
  const { status, cookies } = await saveControl(request);
  return sendJson(status, status === 200 ? { ok: true } : { error: ERRORS[status] }, cookies);
}
