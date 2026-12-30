// The Boreallis widget: the chat a business puts on its website with one line.
//   <script src="https://…/boreallis.js" data-business="the business's ID" defer></script>
// Everything lives in a "shadow" box, so the website's styles and ours never mix.
// One original SVG catalog and one renderer for the embed and the owner preview.

(() => {
  const script = document.currentScript;
  const business = script.dataset.business;
  const home = new URL(script.src).origin; // our server, wherever the widget is used

  const preview = script.dataset.preview && document.getElementById(script.dataset.preview);
  const picker = preview && document.querySelector('#look-picker');
  // Original vector characters, no external images or real-person likenesses.
  const characters = {
    boreallis: '<circle cx="32" cy="32" r="30" fill="#172554"/><path d="M8 43Q32 10 56 43L49 53Q32 33 15 53Z" fill="#56dcef"/><circle cx="32" cy="28" r="15" fill="#a99aff"/><path d="M22 30h4m12 0h4m-14 7q4 4 8 0" stroke="#172554" stroke-width="3" fill="none" stroke-linecap="round"/>',
    robot: '<rect x="3" y="3" width="58" height="58" rx="18" fill="#164e63"/><path d="M32 20V9" stroke="#a5f3fc" stroke-width="4"/><circle cx="32" cy="9" r="4" fill="#fcd34d"/><rect x="11" y="19" width="42" height="34" rx="12" fill="#dff8fc"/><rect x="17" y="25" width="30" height="16" rx="7" fill="#164e63"/><circle cx="25" cy="33" r="3" fill="#5eead4"/><circle cx="39" cy="33" r="3" fill="#5eead4"/><path d="M25 46h14" stroke="#164e63" stroke-width="3" stroke-linecap="round"/>',
    animal: '<circle cx="32" cy="32" r="31" fill="#fef3c7"/><path d="M11 30L8 7l21 15m24 8 3-23-21 15" fill="#b45309"/><path d="M11 23q21-11 42 0v14q0 18-21 21Q11 55 11 37Z" fill="#f59e0b"/><path d="M15 39Q32 25 49 39Q46 53 32 55Q18 53 15 39" fill="#fff7ed"/><circle cx="22" cy="31" r="3" fill="#422006"/><circle cx="42" cy="31" r="3" fill="#422006"/><path d="M28 40h8l-4 5Z" fill="#422006"/>',
    drawn: '<rect x="2" y="2" width="60" height="60" rx="15" fill="#fbcfe8"/><path d="M7 60q2-20 25-20t25 20" fill="#6d28d9"/><path d="M14 32V22Q15 7 32 7t18 15v18H14" fill="#45233f"/><ellipse cx="32" cy="29" rx="14" ry="17" fill="#f6c7a5"/><path d="M18 23Q28 23 38 13q3 7 8 10" fill="#45233f"/><path d="M24 31h2m12 0h2m-13 8q5 4 10 0" stroke="#45233f" stroke-width="2.7" fill="none" stroke-linecap="round"/>',
    real: '<rect x="2" y="2" width="60" height="60" rx="16" fill="#cbd5e1"/><path d="M5 62q4-21 27-21t27 21" fill="#273449"/><path d="M26 42h12v9l-6 8-6-8Z" fill="#b98360"/><ellipse cx="32" cy="28" rx="15" ry="20" fill="#d9aa86"/><path d="M16 27Q10 4 34 5q19 0 15 24L42 17q-10 8-24 5Z" fill="#43352d"/><path d="M19 27q6-5 12 0m3 0q6-5 12 0" stroke="#76513b" stroke-width="1.5" fill="none"/><ellipse cx="25" cy="29" rx="2.5" ry="1.8" fill="#273449"/><ellipse cx="39" cy="29" rx="2.5" ry="1.8" fill="#273449"/><path d="M32 30l-2 7h4m-7 4q5 3 10 0" stroke="#89543f" stroke-width="1.7" fill="none" stroke-linecap="round"/>',
  };
  const styles = ['glass', 'clean', 'bubble', 'side'];
  const defaults = { character_id: 'boreallis', box_style: 'glass', voice_enabled: false,
    color: '#6457fb', mode: 'dark', her_name: 'Boreallis', greeting: 'Hi! What would you like to know?' };
  const icon = id => `<svg viewBox="0 0 64 64" width="44" height="44" aria-hidden="true" focusable="false">${characters[id]}</svg>`;
  const box = document.createElement('div');
  const inside = box.attachShadow({ mode: 'open' });
  inside.innerHTML = `
    <style>
      :host { all: initial; display: block; }
      * { box-sizing: border-box; }
      [hidden] { display: none !important; }
      .shell { --bg: #0d0f1c; --ink: #f7f8ff; --line: #55596c; --field: #03040c; --mine: #2b2e42; --accent: #6457fb; }
      .shell[data-mode="light"] { --bg: #f7f8ff; --ink: #172033; --line: #9198a9; --field: #fff; --mine: #dfe6f4; }
      .open, .panel { position: fixed; right: 12px; bottom: 12px; bottom: calc(12px + env(safe-area-inset-bottom, 0px)); z-index: 2147483000; font: 16px/1.5 system-ui, sans-serif; }
      .panel { display: flex; flex-direction: column; width: min(calc(100vw - 24px), 380px); max-height: min(640px, calc(100vh - 24px)); max-height: min(640px, calc(100dvh - 24px - env(safe-area-inset-bottom, 0px)));
        border: 1px solid var(--line); border-radius: 16px; background: var(--bg); color: var(--ink); overflow: hidden; }
      .top { display: flex; align-items: center; justify-content: space-between; padding: 8px 8px 8px 16px; border-bottom: 1px solid var(--line); gap: 8px; }
      .talk { flex: 1; overflow-y: auto; padding: 16px; }
      .talk p { margin: 0 0 12px; white-space: pre-line; overflow-wrap: anywhere; }
      .mine { margin-left: 40px !important; padding: 8px 12px; border-radius: 12px; background: var(--mine); }
      form { padding: 12px 16px 16px; border-top: 1px solid var(--line); }
      .talk form { padding: 12px 0 0; }
      label { display: block; margin-bottom: 4px; font-weight: 600; }
      input, textarea { display: block; width: 100%; min-height: 48px; margin-bottom: 12px; padding: 10px 14px; border: 1px solid var(--line);
        border-radius: 12px; background: var(--field); color: var(--ink); font: inherit; }
      button { min-height: 48px; min-width: 48px; padding: 0 20px; border: 0; border-radius: 24px; background: #5145cd; color: white; font: 600 16px system-ui, sans-serif; cursor: pointer; }
      button:disabled { opacity: .6; }
      .close { background: transparent; color: var(--ink); }
      .identity, .open { display: flex; align-items: center; gap: 8px; }
      .identity { min-width: 0; flex: 1; overflow-wrap: anywhere; }
      .identity strong, .open strong { display: block; font-size: 13px; line-height: 1.3; }
      .panel[data-message-only] .identity strong::after { content: ' · Messages only'; }
      .identity svg, .open svg { display: block; flex: none; }
      .name { font-weight: 700; font-size: 16px; }
      .open { max-width: calc(100vw - 24px); text-align: left; padding: 8px 16px 8px 8px; border: 2px solid var(--accent); }
      .panel { border-top: 4px solid var(--accent); box-shadow: 0 12px 40px #0004; }
      .panel[data-state="listening"] .top, .panel[data-state="thinking"] .top, .panel[data-state="speaking"] .top { border-bottom: 3px solid var(--accent); }
      .talk { min-height: 0; overscroll-behavior: contain; }
      .ask { flex: none; }
      .controls { display: flex; flex-wrap: wrap; gap: 8px; }
      .voice-reply { padding: 4px 16px; flex: none; }
      .voice-reply[hidden] { display: none; }
      .voice-note { font-size: 13px; margin: 8px 0 0; overflow-wrap: anywhere; }
      .shell[data-style="glass"] .panel { background: var(--bg); background: color-mix(in srgb, var(--bg) 94%, transparent); backdrop-filter: blur(16px); }
      .shell[data-style="clean"] .panel { border-radius: 8px; box-shadow: none; }
      .shell[data-style="clean"] button { border-radius: 8px; }
      .shell[data-style="bubble"] .panel { border-radius: 28px; border-width: 2px; }
      .shell[data-style="bubble"] .talk p:not(.mine) { padding: 10px; background: var(--field); border-radius: 16px 16px 16px 4px; }
      .shell[data-style="bubble"] .mine { border-radius: 20px 20px 4px 20px; }
      .shell[data-style="side"] .panel { right: 0; bottom: 0; top: 0; max-height: 100vh; max-height: 100dvh; border-radius: 0; padding-bottom: env(safe-area-inset-bottom, 0px); }
      @media (max-width: 480px) {
        .shell[data-style="side"] .panel { width: 100vw; padding-top: env(safe-area-inset-top, 0px); }
        .top { padding-left: 10px; }
        .close { padding-inline: 12px; }
      }
      .shell[data-preview] .panel { position: relative; inset: auto; max-height: none; width: 100%; z-index: auto; }
      .shell[data-preview] .open, .shell[data-preview] .close { display: none; }
      .shell[data-preview] .panel { min-height: 240px; }
      .shell[data-preview] .talk { min-height: 110px; }
      .shell[data-preview] .panel * { pointer-events: none; }
      .bad { color: #ff9d9d; }
      .shell[data-mode="light"] .bad { color: #8b1726; }
      :focus-visible { outline: 3px solid #4ee9ff; outline-offset: 2px; }
    </style>
    <div class="shell" data-style="glass" data-mode="dark">
    <button class="open" type="button" aria-expanded="false"><span class="launcher-icon"></span><span>Ask a question<strong>AI assistant</strong></span></button>
    <div class="panel" role="dialog" aria-label="AI assistant" hidden>
      <div class="top"><div class="identity"><span class="avatar"></span><span><span class="name">Boreallis</span><strong>AI assistant</strong></span></div><button class="close" type="button">Close</button></div>
      <div class="talk" aria-live="polite"><p class="greeting">Hi! What would you like to know?</p><p>Questions may be processed by an AI provider. Please avoid sensitive details.</p></div>
      <div class="voice-reply" hidden><button class="read" type="button" hidden disabled>Read reply</button><p class="voice-note" role="status" hidden></p></div>
      <form class="ask">
        <label for="q">Your question</label>
        <input id="q" maxlength="300" autocomplete="off" required>
        <div class="controls"><button type="submit">Ask</button>
          <button class="mic" type="button" hidden>Mic</button></div>
      </form>
    </div></div>`;

  const find = selector => inside.querySelector(selector);
  const [openButton, panel, talk, askForm] = ['.open', '.panel', '.talk', '.ask'].map(find);

  const shell = find('.shell');
  const mic = find('.mic');
  const read = find('.read');
  const note = find('.voice-note');
  const voiceReply = find('.voice-reply');
  const input = find('#q');
  let recognition = null;
  let micTimer = null;
  let speech = null;
  let lastAnswer = '';
  let look = defaults;
  let voice = false;

  function voiceAvailable() {
    return typeof (window.SpeechRecognition || window.webkitSpeechRecognition) === 'function' &&
      typeof window.SpeechSynthesisUtterance === 'function' && typeof window.speechSynthesis?.speak === 'function';
  }
  function stopMic() {
    const active = recognition;
    recognition = null;
    clearTimeout(micTimer);
    micTimer = null;
    mic.textContent = 'Mic';
    if (active) { try { active.abort(); } catch {} }
    panel.dataset.state = 'resting';
  }
  function stopSpeech() {
    if (speech) { speech = null; try { window.speechSynthesis.cancel(); } catch {} }
    read.textContent = 'Read reply';
    panel.dataset.state = 'resting';
  }
  function status(text) { note.textContent = text; note.hidden = !text; }
  function applyLook(value) {
    const configured = value && typeof value === 'object' ? value : {};
    look = {
      character_id: Object.hasOwn(characters, configured.character_id) ? configured.character_id : defaults.character_id,
      box_style: styles.includes(configured.box_style) ? configured.box_style : defaults.box_style,
      // Only a confirmed saved opt-in may enable live speech.
      voice_enabled: configured.voice_enabled === true,
      color: /^#[0-9a-f]{6}$/.test(configured.color ?? '') ? configured.color : defaults.color,
      mode: configured.mode === 'light' ? 'light' : 'dark',
      her_name: typeof configured.her_name === 'string' && configured.her_name.length <= 18 ? configured.her_name : defaults.her_name,
      greeting: typeof configured.greeting === 'string' && configured.greeting.length <= 120 ? configured.greeting : defaults.greeting,
    };
    shell.dataset.style = look.box_style;
    shell.dataset.mode = look.mode;
    shell.style.setProperty('--accent', look.color);
    find('.avatar').innerHTML = icon(look.character_id);
    find('.launcher-icon').innerHTML = icon(look.character_id);
    find('.name').textContent = look.her_name;
    find('.greeting').textContent = look.greeting;
    try { voice = !preview && look.voice_enabled && voiceAvailable(); } catch { voice = false; }
    voiceReply.hidden = mic.hidden = read.hidden = preview ? !look.voice_enabled : !voice;
    read.disabled = Boolean(preview) || !lastAnswer;
    if (!voice) { stopMic(); stopSpeech(); }
    status(preview && look.voice_enabled ? 'Voice controls appear only in supported visitor browsers.' : voice ? 'Optional voice: your browser may process speech. Review the text before sending.' : '');
  }

  mic.addEventListener('click', () => {
    if (!voice) return;
    if (recognition) { stopMic(); status('Microphone stopped. You can type.'); return; }
    stopSpeech();
    const startingText = input.value;
    try {
      const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      const active = new Recognition();
      recognition = active;
      active.lang = navigator.language || 'en-US';
      active.continuous = false;
      active.interimResults = false;
      active.onresult = event => {
        if (recognition !== active) return;
        const transcript = event.results?.[event.resultIndex || 0]?.[0]?.transcript;
        if (typeof transcript === 'string' && input.value === startingText) input.value = transcript.trim().slice(0, 300);
        stopMic();
        status('Review your question, then tap Ask. You can always type.');
        input.focus();
      };
      active.onerror = () => {
        if (recognition !== active) return;
        stopMic();
        status('Voice input is unavailable. Please type your question.');
      };
      active.onend = () => {
        if (recognition !== active) return;
        stopMic();
        status('No speech captured. Please type or try the mic again.');
      };
      panel.dataset.state = 'listening';
      mic.textContent = 'Stop mic';
      status('Listening… You can still type.');
      active.start(); // directly from the visitor's tap
      if (recognition === active) micTimer = setTimeout(() => {
        if (recognition !== active) return;
        stopMic();
        status('No speech captured. Please type or try the mic again.');
      }, 15000);
    } catch {
      stopMic();
      status('Voice input is unavailable. Please type your question.');
    }
  });

  read.addEventListener('click', () => {
    if (!voice || !lastAnswer) return;
    if (speech) { stopSpeech(); return; }
    stopMic();
    try {
      const utterance = new window.SpeechSynthesisUtterance(lastAnswer);
      speech = utterance;
      const finish = () => { if (speech === utterance) stopSpeech(); };
      utterance.lang = navigator.language || 'en-US';
      utterance.onend = finish;
      utterance.onerror = () => { if (speech !== utterance) return; finish(); status('Spoken reply unavailable. Read the answer above.'); };
      read.textContent = 'Stop reply';
      panel.dataset.state = 'speaking';
      window.speechSynthesis.speak(utterance); // Safari user gesture, no autoplay
    } catch {
      stopSpeech();
      status('Spoken reply unavailable. Read the answer above.');
    }
  });

  applyLook(defaults);
  if (preview && picker) {
    shell.dataset.preview = '';
    panel.hidden = false;
    panel.removeAttribute('role');
    openButton.hidden = true;
    askForm.addEventListener('submit', event => event.preventDefault(), { capture: true });
    askForm.querySelectorAll('input, button').forEach(control => { control.disabled = true; });
    read.disabled = true;
    const updatePreview = () => applyLook({
      character_id: picker.elements.character_id.value, box_style: picker.elements.box_style.value,
      voice_enabled: picker.elements.voice_enabled.value === 'true', color: preview.dataset.color, mode: preview.dataset.mode,
      her_name: preview.dataset.name, greeting: preview.dataset.greeting,
    });
    const snippet = document.getElementById('embed-snippet');
    if (snippet) snippet.value = `<script src="${window.location.origin}/boreallis.js" data-business="${snippet.dataset.business}" defer></script>`;
    picker.addEventListener('change', updatePreview);
    updatePreview();
    preview.append(box);
    return;
  }

  // No private session cookies or API keys accompany public widget calls.
  fetch(home + '/api/look?business_id=' + encodeURIComponent(business ?? ''), { credentials: 'omit', cache: 'no-store' })
    .then(response => response.ok ? response.json() : null)
    .then(value => { if (value) applyLook(value); })
    .catch(() => {}); // safe default, text remains usable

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
    const response = await fetch(home + path, { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(details) });
    return { ok: response.ok, data: await response.json() };
  }

  function show(isOpen) {
    if (!isOpen) { stopMic(); stopSpeech(); }
    openButton.setAttribute('aria-expanded', String(isOpen));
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
    if (!question || button.disabled || askForm.hidden) return;
    stopMic();
    stopSpeech();
    panel.dataset.state = 'thinking';
    say(question, 'mine');
    const waiting = say('Thinking…');
    button.disabled = mic.disabled = true;
    try {
      const { ok, data } = await send('/api/agent', { business_id: business, question });
      waiting.textContent = ok ? data.answer : data.fields?.question ?? data.error;
      if (ok) {
        if (find('#q').value.trim() === question) find('#q').value = '';
        lastAnswer = typeof data.answer === 'string' ? data.answer : '';
        read.disabled = !lastAnswer;
        // Always ask the server again after a handoff. Emergencies take priority even at the cap.
        const messageOnly = data.status !== 'emergency' && (data.status === 'message_only' || data.cap_reached === true);
        if (messageOnly) panel.dataset.messageOnly = '';
        else delete panel.dataset.messageOnly;
        if (messageOnly || data.needs_message) showMessageForm(question);
      }
    } catch {
      waiting.textContent = 'I can’t connect right now. Please try again.';
    }
    button.disabled = mic.disabled = false;
    panel.dataset.state = 'resting';
  });

  // ---------- Leaving a message ----------
  // It takes the place of the question box, so a small phone shows one form at a time.

  function showMessageForm(question) {
    const form = document.createElement('form');
    form.className = 'leave';
    form.setAttribute('aria-label', 'Leave a message for the owner');
    form.tabIndex = -1;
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
    stopMic();
    askForm.hidden = true;
    talk.append(form);
    if (!panel.hidden) form.focus({ preventScroll: true });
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
