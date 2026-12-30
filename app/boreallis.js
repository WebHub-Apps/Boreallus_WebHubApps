// The Boreallis widget: the chat a business puts on its website with one line.
//   <script src="https://…/boreallis.js" data-business="the business's ID" defer></script>
// Everything lives in a "shadow" box, so the website's styles and ours never mix.
// This is the bare skeleton. Characters, chat boxes and colors come later.

(() => {
  const script = document.currentScript;
  const business = script.dataset.business;
  const home = new URL(script.src).origin; // our server, wherever the widget is used

  const box = document.createElement('div');
  const inside = box.attachShadow({ mode: 'open' });
  inside.innerHTML = `
    <style>
      :host { all: initial; }
      * { box-sizing: border-box; }
      [hidden] { display: none !important; }
      .open, .panel { position: fixed; right: 12px; bottom: calc(12px + env(safe-area-inset-bottom)); z-index: 2147483000; font: 16px/1.5 system-ui, sans-serif; }
      .panel { display: flex; flex-direction: column; width: min(calc(100vw - 24px), 380px); max-height: min(640px, calc(100dvh - 24px));
        border: 1px solid #2b2e42; border-radius: 16px; background: #0d0f1c; color: #f7f8ff; overflow: hidden; }
      .top { display: flex; align-items: center; justify-content: space-between; padding: 8px 8px 8px 16px; border-bottom: 1px solid #2b2e42; }
      .talk { flex: 1; overflow-y: auto; padding: 16px; }
      .talk p { margin: 0 0 12px; white-space: pre-line; overflow-wrap: anywhere; }
      .mine { margin-left: 40px !important; padding: 8px 12px; border-radius: 12px; background: #2b2e42; }
      form { padding: 12px 16px 16px; border-top: 1px solid #2b2e42; }
      .talk form { padding: 12px 0 0; }
      label { display: block; margin-bottom: 4px; font-weight: 600; }
      input, textarea { display: block; width: 100%; min-height: 48px; margin-bottom: 12px; padding: 10px 14px; border: 1px solid #5a5e7a;
        border-radius: 12px; background: #03040c; color: #f7f8ff; font: inherit; }
      button { min-height: 48px; min-width: 48px; padding: 0 20px; border: 0; border-radius: 24px; background: #6457fb; color: white; font: 600 16px system-ui, sans-serif; cursor: pointer; }
      button:disabled { opacity: .6; }
      .close { background: transparent; }
      .bad { color: #ff9d9d; }
      :focus-visible { outline: 3px solid #4ee9ff; outline-offset: 2px; }
    </style>
    <button class="open" type="button">Ask a question</button>
    <div class="panel" role="dialog" aria-label="AI assistant" hidden>
      <div class="top"><strong>AI assistant</strong><button class="close" type="button">Close</button></div>
      <div class="talk" aria-live="polite"><p>Hi! What would you like to know?</p><p>Questions may be processed by an AI provider. Please avoid sensitive details.</p></div>
      <form class="ask">
        <label for="q">Your question</label>
        <input id="q" maxlength="300" autocomplete="off" required>
        <button>Ask</button>
      </form>
    </div>`;

  const find = selector => inside.querySelector(selector);
  const [openButton, panel, talk, askForm] = ['.open', '.panel', '.talk', '.ask'].map(find);

  // textContent, never innerHTML, so nobody's words can act as code
  function say(text, kind = '') {
    const line = document.createElement('p');
    line.textContent = text;
    line.className = kind;
    talk.append(line);
    line.scrollIntoView({ block: 'nearest' });
    return line;
  }

  async function send(path, details) {
    const response = await fetch(home + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(details) });
    return { ok: response.ok, data: await response.json() };
  }

  function show(isOpen) {
    panel.hidden = !isOpen;
    openButton.hidden = isOpen;
    (isOpen ? panel.querySelector('input:not([hidden] *), textarea') : openButton).focus();
  }
  openButton.addEventListener('click', () => show(true));
  find('.close').addEventListener('click', () => show(false));
  panel.addEventListener('keydown', event => { if (event.key === 'Escape') show(false); });

  // ---------- Asking ----------

  askForm.addEventListener('submit', async event => {
    event.preventDefault();
    const button = askForm.querySelector('button');
    const question = find('#q').value.trim();
    if (!question || button.disabled) return;
    say(question, 'mine');
    const waiting = say('Thinking…');
    button.disabled = true;
    try {
      const { ok, data } = await send('/api/agent', { business_id: business, question });
      waiting.textContent = ok ? data.answer : data.fields?.question ?? data.error;
      if (ok) find('#q').value = '';
      if (ok && data.needs_message) showMessageForm(question);
    } catch {
      waiting.textContent = 'I can’t connect right now. Please try again.';
    }
    button.disabled = false;
  });

  // ---------- Leaving a message ----------
  // It takes the place of the question box, so a small phone shows one form at a time.

  function showMessageForm(question) {
    const form = document.createElement('form');
    form.className = 'leave';
    form.noValidate = true; // our server explains mistakes in plain words
    form.innerHTML = `
      <p><strong>Leave a message for the owner</strong></p>
      <label for="m-question">Your question</label><textarea id="m-question" name="question" maxlength="1000" rows="3"></textarea>
      <label for="m-name">Your name (optional)</label><input id="m-name" name="visitor_name" maxlength="80" autocomplete="name">
      <label for="m-contact">Your email</label><input id="m-contact" name="visitor_contact" type="email" maxlength="254" autocomplete="email">
      <p>The business will see what you write here and can reply by email.</p>
      <p class="bad" role="alert"></p>
      <button>Send message</button> <button class="close" type="button">No thanks</button>`;
    form.elements.question.value = question;
    askForm.hidden = true;
    talk.append(form);
    form.scrollIntoView({ block: 'start' });

    const finish = () => {
      form.remove();
      askForm.hidden = false;
      find('#q').focus();
    };
    form.querySelector('.close').addEventListener('click', finish);

    form.addEventListener('submit', async event => {
      event.preventDefault();
      const button = form.querySelector('button');
      const problem = form.querySelector('.bad');
      button.disabled = true;
      button.textContent = 'Sending…';
      problem.textContent = '';
      try {
        const { ok, data } = await send('/api/message', { organization_id: business, ...Object.fromEntries(new FormData(form)) });
        if (ok && (data.status === 'sent' || data.status === 'practice')) { // practice is never real dispatch
          finish();
          say(data.practice ? 'Practice message accepted. No real email was sent.' : 'Thank you! Your message was saved and accepted for email dispatch.');
          if (data.urgent) say(data.urgent);
          return;
        }
        problem.textContent = Object.values(data.fields ?? {}).join(' ') || data.error;
      } catch {
        problem.textContent = 'We can’t tell if your message was sent. Check your connection before trying again.';
      }
      button.disabled = false;
      button.textContent = 'Send message';
    });
  }

  document.body.append(box);
})();
