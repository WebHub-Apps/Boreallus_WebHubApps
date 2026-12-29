// Boreallis look picker, demo 1_1.
// Everything the owner chooses lives in `look`. Change `look`, call show(), and the preview follows.

const $ = id => document.getElementById(id);
const stage = $('stage');

const COLORS = ['#6457fb', '#1769c2', '#0b8a8f', '#2f8f5b', '#e0a100', '#e8622c', '#d13c4b', '#c2478a', '#7b4a2e', '#4b5563', '#111827'];
const BOXES = { glass: 'Glass', clean: 'Clean', bubble: 'Bubble', side: 'Side panel' };

// Made-up businesses to preview on
const BUSINESSES = {
  salon: { name: 'Luna Hair Studio', color: '#b8476b', title: 'Great hair, no rush.', text: 'Cuts, color and styling in a calm little studio.',
    chats: [['What are your hours?', 'We’re open Tuesday to Saturday, 9 to 4.'], ['How much is a haircut?', 'Haircuts start at $45. Color is priced after a quick look at your hair.'], ['Do you take walk-ins?', 'I don’t have that answer yet. I can take a message for the owner so you get the right one.']] },
  plumber: { name: 'Bright Pipe Plumbing', color: '#1769c2', title: 'Leaks fixed right.', text: 'Local plumbers for homes and small shops.',
    chats: [['Do you fix water heaters?', 'Yes, we repair and replace water heaters.'], ['What does a visit cost?', 'A visit is $89, and that goes toward the repair.'], ['Can you come tonight?', 'I can’t see tonight’s schedule. I can take a message so the team calls you back.']] },
  vet: { name: 'Happy Paws Clinic', color: '#2f8f5b', title: 'Kind care for pets.', text: 'Checkups, vaccines and gentle dental care.',
    chats: [['Do you see cats?', 'Yes, we see cats, dogs and rabbits.'], ['Where can I park?', 'There’s free parking behind the clinic.'], ['Do you see parrots?', 'I don’t have that answer yet. I can take a message for the clinic so you get the right one.']] },
};

const START = { step: 0, biz: 'salon', color: '#6457fb', mode: 'dark', character: 'boreallis', box: 'glass', name: 'Boreallis', hello: 'Hi! Ask me anything, day or night.' };
let look = { ...START };
try { look = { ...START, ...JSON.parse(localStorage.getItem('boreallis-look') || '{}') }; } catch {}
if (!CHARACTERS[look.character] || !BOXES[look.box] || !BUSINESSES[look.biz]) look = { ...START };

/* ---------- Color: work out readable shades from one main color ---------- */
const toRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const css = rgb => `rgb(${rgb.map(Math.round).join(' ')})`;
const mix = (a, b, share) => a.map((v, i) => v * share + b[i] * (1 - share));
const brightness = rgb => { const [r, g, b] = rgb.map(v => (v /= 255) <= .04 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
const contrast = (a, b) => { const [hi, lo] = [brightness(a), brightness(b)].sort((x, y) => y - x); return (hi + .05) / (lo + .05); };
const WHITE = [255, 255, 255], BLACK = [12, 13, 22];

function paint() {
  const main = toRgb(look.color), dark = look.mode === 'dark';
  const solid = dark ? mix(main, [9, 10, 22], .16) : mix(main, WHITE, .07);
  const ink = dark ? [247, 248, 255] : [24, 25, 36];
  // move the main color toward white or black until it can be read on the background
  let accent = main;
  while (contrast(accent, solid) < 4.5) accent = mix(accent, dark ? WHITE : BLACK, .92);
  const onMain = contrast(WHITE, main) >= contrast(BLACK, main) ? WHITE : BLACK;
  const colors = {
    '--kMain': look.color, '--kOnMain': css(onMain), '--kAccent': css(accent), '--kSolid': css(solid), '--kBg': css(solid),
    '--kGlass': css(solid).replace(')', ' / .93)'), '--kInk': css(ink), '--kSoft': css(mix(ink, solid, .74)),
    '--kLine': css(mix(ink, solid, .22)), '--kBubble': css(mix(main, dark ? mix(WHITE, solid, .12) : WHITE, dark ? .2 : .14)),
  };
  for (const [name, value] of Object.entries(colors)) document.documentElement.style.setProperty(name, value);
  $('contrast').textContent = accent === main ? 'Your color reads clearly as it is.' : `Your color was made a little ${dark ? 'lighter' : 'darker'} for her name, so it’s easy to read.`;
}

/* ---------- The character and her four states ---------- */
const still = matchMedia('(prefers-reduced-motion: reduce)');
const STATUS = { idle: 'Ready to help', listening: 'Listening', thinking: 'Thinking', speaking: 'Speaking' };
let state = 'idle', hold = 0, who = null, whoId = '';
let level = 0, aim = [0, 0], gaze = [0, 0], blinkAt = 2;

function setState(next) {
  state = next; $('status').textContent = STATUS[next];
  document.querySelectorAll('#states button').forEach(b => b.setAttribute('aria-pressed', b.dataset.state === next));
}
stage.addEventListener('pointermove', e => {
  const f = who.el.getBoundingClientRect(), s = stage.getBoundingClientRect();
  aim = [(e.clientX - f.x - f.width / 2) / s.width * 2, (e.clientY - f.y - f.height / 2) / s.height * 2].map(v => Math.max(-1, Math.min(1, v)));
});
function frame(ms) {
  requestAnimationFrame(frame);
  if (!who || document.hidden) return;
  const time = ms / 1000;
  const voice = Math.abs(Math.sin(time * 9.3) * Math.sin(time * 3.1 + 1)) * .95;   // pretend loudness, since the demo is silent
  const target = { idle: 0, listening: .06, thinking: .04, speaking: still.matches ? .5 : voice }[state];
  level += (target - level) * .35;
  const goal = state === 'thinking' ? [.7, -.9] : state === 'listening' ? [0, .1] : aim;
  gaze = gaze.map((v, i) => v + (goal[i] - v) * .12);
  if (time > blinkAt + .17) blinkAt = time + 2.2 + Math.random() * 2.8;
  const blink = time > blinkAt && !still.matches ? Math.abs((time - blinkAt) / .085 - 1) : 1;
  who.draw({ level, look: gaze, blink: Math.min(1, blink), state, time: still.matches ? 1 : time, color: toRgb(look.color) });
}
requestAnimationFrame(frame);

/* ---------- The sample conversation ---------- */
let turn = 0;
const wait = ms => new Promise(done => setTimeout(done, ms));
function addMessage(side, text) {
  const div = document.createElement('div'); div.className = 'msg ' + side; div.textContent = text;
  $('log').append(div); $('log').scrollTop = 1e6; return div;
}
async function ask(question, answer) {
  const mine = ++turn;                         // a newer question cancels this one
  addMessage('me', question); setState('thinking');
  await wait(1300); if (mine !== turn) return;
  const div = addMessage('her', ''), words = answer.split(' ').map(w => { const s = document.createElement('span'); s.textContent = w + ' '; div.append(s); return s; });
  $('log').scrollTop = 1e6; setState('speaking');
  for (const w of words) { w.className = 'said'; await wait(190); if (mine !== turn) return words.forEach(x => x.className = 'said'); }
  setState('idle');
}
async function demoState(next) {               // hold one state for a few seconds
  const mine = ++turn; setState(next); if (next === 'idle') return;
  await wait(4500); if (mine === turn) setState('idle');
}
function newChat() {
  turn++; setState('idle'); $('log').replaceChildren(); addMessage('her', look.hello || START.hello);
}

/* ---------- Put the choices on the page ---------- */
const press = (group, key, value) => document.querySelectorAll(`#${group} button`).forEach(b => b.setAttribute('aria-pressed', b.dataset[key] === value));

function show() {
  const biz = BUSINESSES[look.biz], closed = stage.classList.contains('closed');
  stage.className = look.box + (closed ? ' closed' : '');
  stage.style.setProperty('--siteColor', biz.color);
  $('siteName').textContent = biz.name; $('siteTitle').textContent = biz.title; $('siteText').textContent = biz.text;
  $('chatName').textContent = look.name.trim() || START.name;
  $('launch').setAttribute('aria-label', `Open the chat with ${$('chatName').textContent}, AI assistant`);
  paint();
  if (whoId !== look.character) { who = CHARACTERS[look.character].make(); whoId = look.character; }
  const home = closed ? $('launch') : $('face');
  if (who.el.parentNode !== home) { $('launch').replaceChildren(); $('face').replaceChildren(); home.append(who.el); }

  // the first swatch is the website's own color
  $('swatches').replaceChildren(...[biz.color, ...COLORS.filter(c => c !== biz.color)].slice(0, 12).map((c, i) => {
    const b = document.createElement('button'); b.style.setProperty('--c', c); b.dataset.color = c;
    b.setAttribute('aria-label', i ? 'Color ' + c : 'Color from the website, ' + c); b.setAttribute('aria-pressed', c === look.color); return b;
  }));
  $('own').value = look.color; $('biz').value = look.biz;
  press('modes', 'mode', look.mode); press('chars', 'character', look.character); press('boxes', 'box', look.box);
  document.querySelectorAll('#steps button').forEach((b, i) => i === look.step ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'));
  document.querySelectorAll('#panel section').forEach((s, i) => s.hidden = i !== look.step);
  $('next').textContent = look.step === 3 ? 'Finish' : 'Next';
  try { localStorage.setItem('boreallis-look', JSON.stringify(look)); } catch {}
}
function loadBusiness() {
  $('asks').replaceChildren(...BUSINESSES[look.biz].chats.map(([q, a]) => { const b = document.createElement('button'); b.textContent = q; b.onclick = () => ask(q, a); return b; }));
  newChat();
}

/* ---------- Build the pickers once ---------- */
for (const [id, { label, make }] of Object.entries(CHARACTERS)) {
  const b = document.createElement('button'), t = document.createElement('div'), c = make();
  t.className = 'thumb'; t.append(c.el); b.append(t, label); b.dataset.character = id; $('chars').append(b);
  c.draw({ level: 0, look: [0, 0], blink: 1, state: 'idle', time: 1, color: [100, 87, 251] });
}
// little drawings of the four boxes
const site = '<rect width="88" height="88" rx="8" fill="#e9eaf3"/><rect x="7" y="7" width="26" height="5" rx="2" fill="#b9bccf"/><rect x="7" y="20" width="34" height="8" rx="3" fill="#c9ccdc"/>';
const line = (x, y, w, f = '#fff', o = .8) => `<rect x="${x}" y="${y}" width="${w}" height="8" rx="4" fill="${f}" opacity="${o}"/>`;
const PICTURES = {
  glass: site + `<rect x="35" y="15" width="46" height="66" rx="11" fill="var(--kMain)" opacity=".82"/><circle cx="58" cy="31" r="9" fill="#fff"/>${line(41, 47, 26)}${line(49, 59, 26, '#fff', .5)}`,
  clean: site + `<rect x="35" y="15" width="46" height="66" rx="2" fill="#fff" stroke="var(--kMain)" stroke-width="2"/><circle cx="44" cy="25" r="5.500" fill="var(--kMain)"/><path d="M35 35h46" stroke="#cfd1e0"/><rect x="41" y="42" width="26" height="8" rx="1" fill="#d5d7e6"/><rect x="49" y="55" width="26" height="8" rx="1" fill="var(--kMain)"/>`,
  bubble: site + `<circle cx="58" cy="25" r="12" fill="var(--kMain)"/><rect x="33" y="43" width="36" height="15" rx="7.500" fill="#fff"/><rect x="47" y="63" width="34" height="15" rx="7.500" fill="var(--kMain)"/>`,
  side: site + `<path d="M46 0h34a8 8 0 0 1 8 8v72a8 8 0 0 1-8 8H46z" fill="var(--kMain)"/><circle cx="67" cy="19" r="9" fill="#fff"/>${line(52, 38, 24)}${line(58, 51, 24, '#fff', .5)}`,
};
for (const [id, label] of Object.entries(BOXES)) {
  const b = document.createElement('button'); b.dataset.box = id;
  b.innerHTML = `<svg viewBox="0 0 88 88" aria-hidden="true">${PICTURES[id]}</svg>${label}`; $('boxes').append(b);
}
for (const [id, { name }] of Object.entries(BUSINESSES)) $('biz').append(new Option(name, id));

/* ---------- Taps ---------- */
const pick = (group, key, field) => $(group).addEventListener('click', e => { const b = e.target.closest('button'); if (b) { look[field] = b.dataset[key]; stage.classList.remove('closed'); show(); } });
pick('swatches', 'color', 'color'); pick('modes', 'mode', 'mode'); pick('chars', 'character', 'character'); pick('boxes', 'box', 'box');
$('own').oninput = e => { look.color = e.target.value; show(); };
$('steps').onclick = e => { if (e.target.dataset.step) { look.step = +e.target.dataset.step; show(); } };
$('states').onclick = e => { if (e.target.dataset.state) { stage.classList.remove('closed'); show(); demoState(e.target.dataset.state); } };
$('name').oninput = e => { look.name = e.target.value; show(); };
$('hello').oninput = e => { look.hello = e.target.value; show(); newChat(); };
$('biz').onchange = e => { look.biz = e.target.value; show(); loadBusiness(); };
$('close').onclick = () => { stage.classList.add('closed'); show(); };
$('launch').onclick = () => { stage.classList.remove('closed'); show(); };
$('mic').onclick = () => demoState('listening');
$('reset').onclick = () => { look = { ...START }; stage.classList.remove('closed'); fill(); };
$('next').onclick = () => {
  if (look.step < 3) { look.step++; return show(); }
  const rows = [['Color', `${look.color}, ${look.mode}`], ['Character', CHARACTERS[look.character].label], ['Chat box', BOXES[look.box]], ['Name', $('chatName').textContent]];
  $('summary').replaceChildren(...rows.map(([k, v]) => { const li = document.createElement('li'), b = document.createElement('b'); b.textContent = v; li.append(k, b); return li; }));
  $('done').showModal();
};
$('again').onclick = () => $('done').close();

function fill() { $('name').value = look.name; $('hello').value = look.hello; show(); loadBusiness(); }
fill();
