// Boreallis setup wizard, demo 1_2.
// Everything the owner chooses lives in `look`. Change it, call show(), and every screen follows.

const $ = id => document.getElementById(id);
const steps = [...document.querySelectorAll('.step')], LAST = steps.length - 1;

const COLORS = ['#6457fb', '#1769c2', '#0b8a8f', '#2f8f5b', '#e0a100', '#e8622c', '#d13c4b', '#c2478a', '#7b4a2e', '#4b5563', '#111827', '#8a3fe0'];

// Each kind of business comes with a starting look and an example to fill in
const TYPES = {
  salon: { label: 'Salon or spa', color: '#c2478a', character: 'drawn', title: 'Look good, feel good.', name: 'Luna Hair Studio', hours: 'Tuesday to Saturday, 9 to 4', services: 'Haircuts from $45, color from $90', ask: 'Do you take walk-ins?' },
  repair: { label: 'Home services', color: '#1769c2', character: 'robot', title: 'Fixed right, on time.', name: 'Bright Pipe Plumbing', hours: 'Monday to Friday, 8 to 6', services: 'Leaks, water heaters and drains. Visits are $89', ask: 'Can you come tonight?' },
  pets: { label: 'Pet care', color: '#2f8f5b', character: 'animal', title: 'Kind care for pets.', name: 'Happy Paws Clinic', hours: 'Every day, 8 to 7', services: 'Checkups $60, vaccines from $25', ask: 'Do you see parrots?' },
  food: { label: 'Food and drink', color: '#e8622c', character: 'boreallis', title: 'Fresh, every morning.', name: 'Corner Oven Bakery', hours: 'Wednesday to Sunday, 7 to 2', services: 'Bread, pastries and coffee. Cakes from $35', ask: 'Do you have gluten-free bread?' },
  other: { label: 'Something else', color: '#6457fb', character: 'boreallis', title: 'Glad you’re here.', name: 'My Business', hours: 'Monday to Friday, 9 to 5', services: 'Ask us for a free quote', ask: 'Do you have parking?' },
};
const HELLO = 'Hi! How can I help you today?';
const START = { step: 0, biz: '', type: '', color: '#6457fb', mode: 'dark', character: 'boreallis', box: 'glass', name: 'Boreallis', hello: HELLO, hours: '', services: '', taught: '' };
let look = { ...START };
try { look = { ...START, ...JSON.parse(localStorage.getItem('boreallis-wizard') || '{}') }; } catch {}
if (!CHARACTERS[look.character] || !(look.step >= 0 && look.step <= LAST)) look = { ...START };
const type = () => TYPES[look.type] || TYPES.other;
const bizName = () => look.biz.trim() || type().name;
const herName = () => look.name.trim() || 'Boreallis';

/* ---------- Color: readable shades from one main color ---------- */
const toRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const css = rgb => `rgb(${rgb.map(Math.round).join(' ')})`;
const mix = (a, b, share) => a.map((v, i) => v * share + b[i] * (1 - share));
const brightness = rgb => { const [r, g, b] = rgb.map(v => (v /= 255) <= .04 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
const contrast = (a, b) => { const [hi, lo] = [brightness(a), brightness(b)].sort((x, y) => y - x); return (hi + .05) / (lo + .05); };
const WHITE = [255, 255, 255], BLACK = [12, 13, 22];
function readable(color, background, toward) { while (contrast(color, background) < 4.5) color = mix(color, toward, .92); return color; }
function paint() {
  const main = toRgb(look.color), dark = look.mode === 'dark';
  const solid = dark ? mix(main, [9, 10, 22], .16) : mix(main, WHITE, .07), ink = dark ? [247, 248, 255] : [24, 25, 36];
  const colors = {
    '--kMain': look.color, '--kOnMain': css(contrast(WHITE, main) >= contrast(BLACK, main) ? WHITE : BLACK),
    '--kAccent': css(readable(main, solid, dark ? WHITE : BLACK)), '--kDeep': css(readable(main, WHITE, BLACK)),
    '--kSolid': css(solid), '--kGlass': css(solid).replace(')', ' / .93)'), '--kInk': css(ink), '--kSoft': css(mix(ink, solid, .74)),
    '--kLine': css(mix(ink, solid, .24)), '--kBubble': css(mix(main, dark ? mix(WHITE, solid, .12) : WHITE, dark ? .2 : .14)),
  };
  for (const [name, value] of Object.entries(colors)) document.documentElement.style.setProperty(name, value);
}

/* ---------- The quiet sky behind every screen ---------- */
function drawSky() {
  const cv = $('sky'), d = Math.min(devicePixelRatio || 1, 2), c = cv.getContext('2d');
  cv.width = innerWidth * d; cv.height = innerHeight * d; c.scale(d, d); c.fillStyle = '#fff';
  for (let i = 0; i < innerWidth * innerHeight / 1700; i++) {
    c.globalAlpha = .15 + Math.random() * .6; c.beginPath();
    c.arc(Math.random() * innerWidth, Math.random() * innerHeight, .4 + Math.random() ** 4 * 1.5, 0, 7); c.fill();
  }
}

/* ---------- The universe transition, driven by a finger or a button ----------
   p goes from 0 to 1. At 0 nothing covers the screen, near .5 the galaxy covers everything
   and the screens are swapped behind it, and at 1 the new screen is fully there. */
const still = matchMedia('(prefers-reduced-motion: reduce)');
let trip = null;                    // the transition under way: { p, goal, target, x, y, swapped }
const canGo = n => n >= 0 && n <= LAST;
function drawTrip() {
  signature.cv.hidden = trip.p <= .004;
  signature.draw(trip.p, { x: trip.x, y: trip.y, color: mix(toRgb(look.color), WHITE, .75).map(v => v / 255) });
}
function begin(target, x, y) {
  if (trip) finish();
  if (!signature.prepare()) return false;
  signature.cv.hidden = false; signature.size();
  trip = { p: 0, goal: 0, target, x, y, swapped: false, held: true };
  return true;
}
function finish() {                 // end right away, for example when someone taps fast
  if (trip.goal === 1 && !trip.swapped) land(trip.target);
  trip = null; signature.cv.hidden = true;
}
function moveTrip(dt) {
  if (!trip) return;
  signature.tick(dt * (trip.held ? .6 : 1));
  if (!trip.held) {
    trip.p = trip.goal ? Math.min(1, trip.p + dt / 1.9) : Math.max(0, trip.p - dt / .5);
    if (trip.goal && trip.p >= .51 && !trip.swapped) { trip.swapped = true; land(trip.target); }
    if (trip.p === trip.goal) return finish();
  }
  drawTrip();
}
function go(target, x = innerWidth / 2, y = innerHeight / 2) {
  if (trip) finish();
  if (target === look.step || !canGo(target)) return;
  document.activeElement?.blur();
  if (begin(target, x, y)) { trip.held = false; trip.goal = 1; } else land(target);
}
function land(target) {
  look.step = target; show(); steps[target].scrollTop = 0;
  if (target === 7 || target === 4) newChat(); else hush();
  steps[target].querySelector('h1').focus({ preventScroll: true });
}

/* ---------- Swiping ---------- */
let touch = null;
$('steps').addEventListener('pointerdown', e => {
  if (!e.isPrimary || e.button || e.target.closest('input, textarea, #asks')) return;
  touch = { x: e.clientX, y: e.clientY, id: e.pointerId, on: false };
});
addEventListener('pointermove', e => {
  if (!touch || e.pointerId !== touch.id) return;
  const dx = e.clientX - touch.x, dy = e.clientY - touch.y;
  if (!touch.on) {
    if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) return touch = null;       // scrolling, not swiping
    if (Math.abs(dx) < 10) return;
    const target = look.step + (dx < 0 ? 1 : -1);
    if (!canGo(target)) return touch = null;
    document.activeElement?.blur();
    touch.on = true; touch.dir = Math.sign(dx); touch.target = target; touch.live = begin(target, touch.x, touch.y);
  }
  touch.far = Math.max(0, dx * touch.dir) / innerWidth;
  if (touch.live && trip) trip.p = Math.min(.44, touch.far * .72);                   // the finger opens the universe
});
function letGo(e) {
  if (!touch || e.pointerId !== touch.id) return;
  const t = touch; touch = null;
  if (!t.on) return;
  const block = ev => { ev.stopPropagation(); ev.preventDefault(); };                // a swipe that ends on a button isn’t a tap
  addEventListener('click', block, true); setTimeout(() => removeEventListener('click', block, true), 60);
  const yes = e.type === 'pointerup' && t.far > .16;
  if (t.live && trip) { trip.held = false; trip.goal = yes ? 1 : 0; } else if (yes) land(t.target);
}
addEventListener('pointerup', letGo); addEventListener('pointercancel', letGo);

/* ---------- Her: one character that moves from screen to screen ---------- */
const STATUS = { idle: 'Ready to help', listening: 'Listening', thinking: 'Thinking', speaking: 'Speaking' };
let state = 'idle', who = null, whoId = '', level = 0, aim = [0, 0], gaze = [0, 0], blinkAt = 2, before = 0;
const setState = s => { state = s; $('status').textContent = STATUS[s]; };
addEventListener('pointermove', e => {
  const f = who?.el.getBoundingClientRect(); if (!f?.width) return;
  aim = [(e.clientX - f.x - f.width / 2) / innerWidth * 2, (e.clientY - f.y - f.height / 2) / innerHeight * 2].map(v => Math.max(-1, Math.min(1, v)));
});
function frame(ms) {
  requestAnimationFrame(frame);
  const time = ms / 1000, dt = Math.min(.05, time - before); before = time;
  moveTrip(dt);
  if (!who?.el.isConnected || (trip && !trip.held && trip.p > .4 && trip.p < .62)) return;   // she’s covered, so skip drawing her
  const voice = Math.abs(Math.sin(time * 9.3) * Math.sin(time * 3.1 + 1)) * .95;
  level += ({ idle: 0, listening: .06, thinking: .04, speaking: still.matches ? .5 : voice }[state] - level) * .35;
  const goal = state === 'thinking' ? [.7, -.9] : aim;
  gaze = gaze.map((v, i) => v + (goal[i] - v) * .12);
  if (time > blinkAt + .17) blinkAt = time + 2.2 + Math.random() * 2.8;
  const blink = time > blinkAt && !still.matches ? Math.min(1, Math.abs((time - blinkAt) / .085 - 1)) : 1;
  who.draw({ level, look: gaze, blink, state, time: still.matches ? 1 : time, color: toRgb(look.color) });
}

/* ---------- The sample chat ---------- */
let turn = 0;
const wait = ms => new Promise(done => setTimeout(done, ms));
const hush = () => { turn++; setState('idle'); };
function add(side, text) {
  const div = document.createElement('div'); div.className = 'msg ' + side; div.textContent = text;
  $('log').append(div); $('log').scrollTop = 1e6; return div;
}
async function say(text, mine) {
  const div = add('her', ''), words = text.split(' ').map(w => { const s = document.createElement('span'); s.textContent = w + ' '; div.append(s); return s; });
  $('log').scrollTop = 1e6; setState('speaking');
  for (const w of words) { w.className = 'said'; await wait(170); if (mine !== turn) { words.forEach(x => x.className = 'said'); return false; } }
  setState('idle'); return true;
}
async function ask(question, answer) {
  const mine = ++turn;
  $('log').querySelector('form')?.remove();
  add('me', question); setState('thinking');
  await wait(1100); if (mine !== turn) return;
  if (answer) return say(answer, mine);
  if (await say(`I don’t have that answer yet. I can take a message for ${bizName()}.`, mine) && look.step === 7) teach(question);
}
// The heart of the idea: the owner answers once, and she knows it from then on
function teach(question) {
  const form = document.createElement('form'), input = document.createElement('input'), button = document.createElement('button');
  input.placeholder = 'You’re the owner. What’s the answer?'; input.maxLength = 120; input.setAttribute('aria-label', 'The answer to: ' + question); button.textContent = 'Teach her';
  form.append(input, button); $('log').append(form); $('log').scrollTop = 1e6;
  form.onsubmit = async e => {
    e.preventDefault(); if (!input.value.trim()) return input.focus();
    look.taught = input.value.trim(); save(); input.blur(); form.remove(); questions();
    const mine = ++turn; await say('Thank you! I’ll remember that. Ask me again.', mine);
  };
}
function questions() {
  const sentence = s => /[.!?]$/.test(s) ? s : s + '.';
  const list = [['What are your hours?', look.hours.trim() && sentence(`We’re open ${look.hours.trim()[0].toLowerCase() + look.hours.trim().slice(1)}`).replace(/\b(mon|tues|wednes|thurs|fri|satur|sun)day/g, d => d[0].toUpperCase() + d.slice(1))],
    ['What do you offer?', look.services.trim() && sentence(`Here’s what we offer: ${look.services.trim()}`)], [type().ask, look.taught && sentence(look.taught)]];
  $('asks').replaceChildren(...list.map(([q, a]) => { const b = document.createElement('button'); b.textContent = q; b.onclick = () => ask(q, a); return b; }));
}
function newChat() { hush(); $('log').replaceChildren(); add('her', look.hello.trim() || HELLO); questions(); }

/* ---------- Put the choices on the page ---------- */
const press = (group, value) => $(group).querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.value === value));
const save = () => { try { localStorage.setItem('boreallis-wizard', JSON.stringify(look)); } catch {} };
function show() {
  paint();
  const now = steps[look.step];
  steps.forEach(s => s.hidden = s !== now);
  if (whoId !== look.character) { who?.el.remove(); who = CHARACTERS[look.character].make(); whoId = look.character; }
  const screen = now.querySelector('.screen'), slot = now.querySelector('.slot');
  if (screen && $('preview').parentNode !== screen) screen.append($('preview'));
  const home = screen ? $('face') : slot;
  if (home && who.el.parentNode !== home) home.append(who.el);
  $('preview').className = look.box;
  $('siteName').textContent = bizName(); $('siteTitle').textContent = type().title; $('chatName').textContent = herName();
  $('says').textContent = look.hello.trim() || HELLO;
  $('readyTitle').textContent = `${herName()} is ready for ${bizName()}`;
  const id = bizName().toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'my-business';
  $('line').textContent = `<script src="boreallis.js" data-business="${id}"></script>`;
  press('types', look.type); press('swatches', look.color); press('modes', look.mode); press('chars', look.character); press('boxes', look.box);
  $('own').value = look.color;
  $('stars').querySelectorAll('i').forEach((s, i) => { s.classList.toggle('on', i <= look.step); s.classList.toggle('now', i === look.step); });
  $('stars').querySelectorAll('s').forEach((s, i) => s.classList.toggle('on', i < look.step));
  $('stars').setAttribute('aria-valuenow', look.step + 1);
  $('back').hidden = look.step === 0; $('next').hidden = look.step === LAST;
  $('next').textContent = look.step === 0 ? 'Get started' : look.step === LAST - 1 ? 'Finish' : 'Next';
  save();
}
const FIELDS = ['biz', 'name', 'hello', 'hours', 'services'];
const fill = () => FIELDS.forEach(id => $(id).value = look[id]);

/* ---------- Build the choices once ---------- */
const button = (value, label) => { const b = document.createElement('button'); b.dataset.value = value; b.append(label); return b; };
for (const [id, t] of Object.entries(TYPES)) $('types').append(button(id, t.label));
for (const c of COLORS) { const b = button(c, ''); b.style.setProperty('--c', c); b.setAttribute('aria-label', 'Color ' + c); $('swatches').append(b); }
for (const [id, { label, make }] of Object.entries(CHARACTERS)) {
  const c = make(), t = document.createElement('div'), b = button(id, t); t.className = 'thumb'; t.append(c.el);
  b.append({ drawn: 'Drawn person', real: 'Realistic' }[id] || label); $('chars').append(b);
  c.draw({ level: 0, look: [0, 0], blink: 1, state: 'idle', time: 1, color: [100, 87, 251] });
}
$('stars').innerHTML = steps.map(() => '<i></i>').join('<s></s>'); $('stars').setAttribute('aria-valuemax', steps.length);
steps.forEach(s => s.querySelector('h1').tabIndex = -1);

/* ---------- Taps ---------- */
const pick = (group, change) => $(group).addEventListener('click', e => { const b = e.target.closest('button'); if (b) { change(b.dataset.value); show(); } });
pick('types', v => { look.type = v; look.color = TYPES[v].color; look.character = TYPES[v].character; look.taught = ''; });
pick('swatches', v => look.color = v); pick('modes', v => look.mode = v); pick('boxes', v => look.box = v);
pick('chars', v => { look.character = v; const mine = ++turn; setState('speaking'); wait(1200).then(() => mine === turn && setState('idle')); });
$('own').oninput = e => { look.color = e.target.value; show(); };
FIELDS.forEach(id => { $(id).oninput = e => { look[id] = e.target.value; show(); }; $(id).onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } }; });
$('example').onclick = () => { look.hours = type().hours; look.services = type().services; fill(); show(); };
const from = e => { const b = e.currentTarget.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; };
$('next').onclick = e => go((trip?.goal && !trip.swapped ? trip.target : look.step) + 1, ...from(e));
$('back').onclick = e => go((trip?.goal && !trip.swapped ? trip.target : look.step) - 1, ...from(e));
$('restart').onclick = e => { const spot = from(e); look = { ...START, step: LAST }; fill(); go(0, ...spot); };
addEventListener('keydown', e => { if (e.target.matches('input, textarea')) return; if (e.key === 'ArrowRight') go(look.step + 1); if (e.key === 'ArrowLeft') go(look.step - 1); });
addEventListener('resize', () => { drawSky(); if (trip) signature.size(); });

/* ---------- Begin: the first screen arrives out of the universe ---------- */
document.querySelector('.screen').append($('preview'));     // wait on its own screen, not on top of this one
drawSky(); fill(); show(); newChat(); requestAnimationFrame(frame);
if (begin(look.step, innerWidth / 2, innerHeight / 2)) Object.assign(trip, { p: .52, goal: 1, swapped: true, held: false });
