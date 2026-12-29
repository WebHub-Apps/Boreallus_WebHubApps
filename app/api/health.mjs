// Answers GET /api/health: is the app running, and which services have their keys?
// The app is healthy even with no keys, so this always answers 200.

import { getEnvReadiness } from './_env.mjs';

export function GET() {
  const { ready, missing } = getEnvReadiness();
  return Response.json(
    { status: 'ok', service: 'boreallis', milestone: 1, ready, missing },
    { headers: { 'Cache-Control': 'no-store' } }, // always a fresh answer, never a saved copy
  );
}
