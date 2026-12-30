import { ERRORS, loadControl, replyMeter, saveControl } from './_control.mjs';
import { input, select } from './_form.mjs';
import { redirect, safe, showPage } from './_page.mjs';

const ADDRESS = '/app/control-room';

function problem({ status, cookies }) {
  const back = status === 401 ? '<a href="/login">Sign in</a>'
    : status === 403 ? '<a href="/app">Back to My Boreallis</a>'
    : `<a href="${ADDRESS}">Return to the Control Room</a>`;
  return showPage('Unable to continue', `    <p role="alert">${safe(ERRORS[status])}</p>
    <p>${back}</p>`, { status, cookies });
}

function card(row, saved) {
  const id = safe(row.organization_id);
  const cap = input('reply_cap', 'Monthly reply cap', {
    id: `cap-${id}`, value: row.reply_cap, more: 'type="number" inputmode="numeric" min="0" max="1000000" step="1" required',
  });
  const mode = select('paused', 'Reply mode', { false: 'AI up to the cap', true: 'Message only' },
    { id: `mode-${id}`, value: String(row.paused) });
  const beta = select('beta', 'Beta group', { false: 'Outside the beta', true: 'In the beta' },
    { id: `beta-${id}`, value: String(row.beta) });

  return `
    <section class="control-card${row.beta ? ' in-beta' : ''}" id="business-${id}" aria-labelledby="name-${id}">
      <div class="control-heading">
        <h2 id="name-${id}">${safe(row.name)}</h2>
        ${row.beta ? '<strong class="beta-badge">Beta</strong>' : ''}
      </div>
      ${row.organization_id === saved ? '<p role="status">Settings saved.</p>' : ''}
      ${replyMeter(row)}
      <dl>
        <div><dt>Approved facts</dt><dd>${safe(row.approved_facts)}</dd></div>
        <div><dt>Messages</dt><dd>${safe(row.message_count)}</dd></div>
      </dl>
      <details>
        <summary>Edit settings</summary>
        <form method="post" action="${ADDRESS}" aria-labelledby="name-${id}">
          <input type="hidden" name="organization_id" value="${id}">
          ${cap}${mode}${beta}
          <button>Save settings</button>
        </form>
      </details>
    </section>`;
}

export async function GET(request) {
  const result = await loadControl(request);
  if (result.status !== 200) return problem(result);
  const { organizations, cookies } = result;
  const saved = new URL(request.url).searchParams.get('saved');
  const enrolled = organizations.filter(row => row.beta);
  const others = organizations.filter(row => !row.beta);
  const cards = [...enrolled, ...others].map(row => card(row, saved));
  return showPage('Control Room', `    <p><a href="/app">Back to My Boreallis</a></p>
    <div class="control-heading">
      <h2>Free beta</h2>
      <strong>${enrolled.length} of 5 spots filled</strong>
    </div>
    <p class="control-note">Reply counts reset at midnight UTC on the first of each month. Caps and modes stay in place. Beta membership doesn’t affect replies.</p>${cards.join('') || '\n    <p>No businesses yet.</p>'}
    <script src="/forms.js"></script>`, { cookies });
}

export async function POST(request) {
  const result = await saveControl(request, { form: true });
  if (result.status !== 200) return problem(result);
  const id = result.organization_id;
  return redirect(`${ADDRESS}?saved=${id}#business-${id}`, result.cookies);
}
