// The database decides the period and holds a slot before a model can run.
// No text, visitor identity, or client-supplied count goes into these calls.
import { isId } from './_business.mjs';
import { askSupabase, missingServerKeys } from './_session.mjs';

const DEFAULT_CAP = 100;

// Only the built-in, zero-key example uses memory. No hosted fallback.
export function exampleCounter(cap = DEFAULT_CAP) {
  let period;
  return (now = new Date()) => {
    const month = now.toISOString().slice(0, 7);
    if (period?.month !== month) period = { month, used: 0, pending: 0 };
    const current = period;
    if (current.used + current.pending >= cap) return { status: 'message_only', cap_reached: true };
    current.pending++;
    let finished = false;
    return {
      status: 'reserved',
      finish(answered) {
        if (finished) return false;
        finished = true;
        current.pending--;
        if (answered) current.used++;
        return true;
      },
    };
  };
}
const example = exampleCounter();

function serverCall(action, body) {
  if (missingServerKeys().length) return { ok: false };
  return askSupabase('/rest/v1/rpc/' + action, { method: 'POST', asServer: true, body });
}

export async function reserveReply(id, practiceOnly) {
  if (practiceOnly && !process.env.VERCEL) return example();
  const { ok, data } = await serverCall('reserve_reply', { business: id });
  if (!ok) return null;
  if (data?.status === 'message_only' && typeof data.cap_reached === 'boolean') {
    return { status: 'message_only', cap_reached: data.cap_reached };
  }
  if (data?.status !== 'reserved' || typeof data.reservation_id !== 'string' || !isId(data.reservation_id)) return null;
  return {
    status: 'reserved',
    async finish(answered) {
      const result = await serverCall('finish_reply', { reservation_id: data.reservation_id, answered });
      return result.ok && result.data === true;
    },
  };
}

// The Control Room checks the confirmed administrator before using either function.
export async function controlRoom() {
  const { ok, data } = await serverCall('control_room', {});
  if (!ok || !Array.isArray(data)) return { status: 503 };
  return { status: 200, organizations: data };
}

export async function updateUsage({ organization_id, reply_cap, paused, beta }) {
  const { ok, data } = await serverCall('update_usage', {
    business: organization_id, new_cap: reply_cap ?? null, new_paused: paused ?? null, new_beta: beta ?? null,
  });
  if (ok && data === true) return { status: 200 };
  if ((ok && data === false) || data?.code === 'P0002') return { status: 404 };
  if (data?.code === 'P0001') return { status: 409 };
  if (['22023', '23514'].includes(data?.code)) return { status: 400 };
  return { status: 503 };
}

// The owner meter always uses the user's own session, never a server key.
export async function myUsage(session) {
  const { ok, data } = await askSupabase('/rest/v1/rpc/my_usage', { method: 'POST', token: session.token, body: {} });
  return ok && Array.isArray(data) ? data : null;
}
