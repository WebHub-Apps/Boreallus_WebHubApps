// The five characters.
// Every character gets the same information on each frame, so a new one only needs a drawing:
//   level  how loud she is, 0 to 1      look  where she looks, [x, y] from -1 to 1
//   blink  1 is open, 0 is shut         state idle, listening, thinking or speaking
//   time   seconds                      color the business's main color, as [r, g, b]

/* ---------- 1. Boreallis: the real one, drawn the same way as in boreallis.js ---------- */
function makeBoreallis() {
  const el = document.createElement('canvas'), size = 400, TAU = Math.PI * 2, R = 56;
  el.width = el.height = size;
  const c = el.getContext('2d');
  c.setTransform(size / 200, 0, 0, size / 200, size / 2, size / 2);
  let spin = 0, last = 0;

  const strip = rgb => {
    const s = document.createElement('canvas'); s.width = 4; s.height = 128;
    const x = s.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, `rgba(${rgb},0)`); g.addColorStop(.7, `rgba(${rgb},.5)`); g.addColorStop(.92, `rgba(${rgb},1)`); g.addColorStop(1, `rgba(${rgb},0)`);
    x.fillStyle = g; x.fillRect(0, 0, 4, 128); return s;
  };
  const curtains = [[strip('78,233,255'), 0, .1], [strip('98,125,255'), 2.1, .34], [strip('214,100,255'), 4.4, .56]];
  const orbits = [
    { rx: 1.62, ry: .42, tilt: -.3, v: .5, beads: [[0, .13, '120,90,255'], [2.6, .075, '78,200,255']] },
    { rx: 1.5, ry: .56, tilt: -.12, v: -.36, beads: [[1.2, .16, '60,150,255'], [4.1, .09, '230,110,250']] },
  ];
  const glow = (x, y, r, rgb, a) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(.45, `rgba(${rgb},${a * .35})`); g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  };
  function orbit(o, front, level) {
    c.save(); c.rotate(o.tilt);
    const g = c.createLinearGradient(-o.rx * R, 0, o.rx * R, 0);
    g.addColorStop(0, '#34edff'); g.addColorStop(.5, '#6385ff'); g.addColorStop(1, '#dc70ff');
    c.strokeStyle = g;
    for (const [w, a] of [[5, .1 + level * .22], [1.3, front ? .95 : .4]]) {
      c.lineWidth = w; c.globalAlpha = a; c.beginPath();
      c.ellipse(0, 0, o.rx * R, o.ry * R, 0, front ? 0 : Math.PI, front ? Math.PI : TAU); c.stroke();
    }
    c.globalAlpha = 1;
    for (const [start, bead, rgb] of o.beads) {
      const a = start + spin * o.v, s = Math.sin(a); if ((s >= 0) !== front) continue;
      const x = Math.cos(a) * o.rx * R, y = s * o.ry * R, r = bead * R * (.85 + .2 * s);
      glow(x, y, r * 2.4, rgb, .3 + level * .5);
      const b = c.createRadialGradient(x - r * .35, y - r * .4, r * .05, x, y, r);
      b.addColorStop(0, '#fff'); b.addColorStop(.25, `rgba(${rgb},.95)`); b.addColorStop(.8, '#0b0d2c'); b.addColorStop(1, `rgb(${rgb})`);
      c.fillStyle = b; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    }
    c.restore();
  }

  return { el, draw({ level, look, blink, state, time, color }) {
    spin += Math.min(.05, Math.max(0, time - last)) * (state === 'thinking' ? 3.4 : .7 + level * 1.3); last = time;
    c.clearRect(-100, -100, 200, 200);
    c.save(); c.translate(0, Math.sin(time * 1.3) * 2); c.scale(1 + level * .05, 1 + level * .05);
    // the halo takes the business's color
    glow(0, 0, R * (1.4 + level * .3), color.join(), .35 + level * .55);
    orbits.forEach(o => orbit(o, false, level));
    // glass body with aurora light inside
    c.save(); c.beginPath(); c.arc(0, 0, R, 0, TAU); c.clip();
    const body = c.createRadialGradient(-R * .3, -R * .4, R * .1, 0, 0, R);
    body.addColorStop(0, '#1b2258'); body.addColorStop(.6, '#0b0d2c'); body.addColorStop(1, '#05061a');
    c.fillStyle = body; c.fillRect(-R, -R, R * 2, R * 2);
    c.globalCompositeOperation = 'lighter';
    const cols = 48, w = R * 2 / cols;
    for (const [img, ph, low] of curtains) for (let i = 0; i < cols; i++) {
      const u = i / cols * TAU, wave = Math.sin(u * 1.1 + time * .7 + ph) * .16 + Math.sin(u * 2.3 - time * .5 + ph) * .07;
      const h = R * (.75 + .3 * Math.sin(u * 1.7 + ph + time * .4) + level * .75), y = R * (low + wave) + level * R * .1;
      c.globalAlpha = Math.min(1, (.3 + level * .5) * (.65 + .35 * Math.sin(u * 5 + time * 1.3 + ph)));
      c.drawImage(img, -R + i * w, y - h, w + .6, h);
    }
    c.globalAlpha = 1;
    glow(-R * .55, R * .75, R * .9, '30,150,255', .35 + level * .4); glow(R * .6, R * .7, R * .9, '210,70,255', .35 + level * .4);
    c.restore();
    // face
    const fx = look[0] * R * .16, fy = look[1] * R * .13 - R * .04;
    for (const k of [-1, 1]) {
      glow(fx + k * R * .33, fy, R * .36, '120,215,255', .4 + level * .35);
      c.fillStyle = '#f7fbff'; c.beginPath();
      c.ellipse(fx + k * R * .33, fy, R * .115, R * (state === 'listening' ? .23 : .195) * Math.max(.08, blink), 0, 0, TAU); c.fill();
    }
    // her smile is the WebHub W
    const mw = R * .17, mh = R * (.075 + level * .15), my = fy + R * .3;
    c.beginPath(); c.moveTo(fx - mw, my); c.quadraticCurveTo(fx - mw * .55, my + mh * 2, fx, my + mh * .25); c.quadraticCurveTo(fx + mw * .55, my + mh * 2, fx + mw, my);
    c.lineCap = c.lineJoin = 'round'; c.strokeStyle = '#f7fbff'; c.lineWidth = R * .05; c.stroke();
    // chrome rim and reflection
    const rim = c.createLinearGradient(-R, -R * .6, R, R * .6);
    rim.addColorStop(0, '#4ee9ff'); rim.addColorStop(.28, '#eef2ff'); rim.addColorStop(.5, '#6385ff'); rim.addColorStop(.75, '#c07bff'); rim.addColorStop(1, '#f28bfa');
    c.strokeStyle = rim; c.lineWidth = R * .035; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = R * .05; c.beginPath(); c.arc(0, 0, R * .86, Math.PI * 1.13, Math.PI * 1.36); c.stroke();
    orbits.forEach(o => orbit(o, true, level));
    c.restore();
  } };
}

/* ---------- 2 to 5: drawn as SVG ----------
   These names inside a drawing are moved by the code below:
   .head tilts   .eye blinks   .pupil looks around   .smile shows when quiet
   .open is the talking mouth   .ear perks up when listening   .lamp lights up with her voice
   var(--kMain) is the business's main color. */
let copies = 0;
function makeDrawn(art) {
  const n = ++copies, box = document.createElement('div');
  // each copy gets its own gradient names, so two on one page never mix
  box.innerHTML = `<svg viewBox="-100 -100 200 200" aria-hidden="true">${art.replaceAll('§', 'g' + n)}</svg>`;
  const el = box.firstChild, all = q => [...el.querySelectorAll(q)];
  const head = all('.head'), eyes = all('.eye'), pupils = all('.pupil'), smile = all('.smile'), open = all('.open'), ears = all('.ear'), lamps = all('.lamp');
  return { el, draw({ level, look, blink, state, time }) {
    const tilt = state === 'thinking' ? -5 : state === 'listening' ? 6 : Math.sin(time * .9) * 1.6 + level * 2;
    head.forEach(e => e.setAttribute('transform', `translate(${look[0] * 2} ${Math.sin(time * 1.4) * 1.3 - level * 1.5}) rotate(${tilt} 0 50)`));
    eyes.forEach(e => e.setAttribute('transform', `translate(${e.dataset.x} ${e.dataset.y}) scale(1 ${Math.max(.07, blink * (state === 'listening' ? 1.12 : 1))})`));
    pupils.forEach(e => e.setAttribute('transform', `translate(${look[0] * e.dataset.r} ${look[1] * e.dataset.r})`));
    const talking = level > .1;
    smile.forEach(e => e.setAttribute('opacity', talking ? 0 : 1));
    open.forEach(e => { e.setAttribute('opacity', talking ? 1 : 0); e.setAttribute('transform', `translate(${e.dataset.x} ${e.dataset.y}) scale(1 ${.25 + level * .85})`); });
    ears.forEach(e => e.setAttribute('transform', `rotate(${(state === 'listening' ? -14 : -level * 4) * e.dataset.side} ${e.dataset.x} ${e.dataset.y})`));
    lamps.forEach(e => e.setAttribute('opacity', state === 'thinking' ? .5 + .5 * Math.sin(time * 9) : .45 + level * .55));
  } };
}

const ROBOT = `<defs><linearGradient id="§a" x2="0" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#c3cbdb"/></linearGradient></defs>
<path d="M-52 100c0-30 22-42 52-42s52 12 52 42z" fill="var(--kMain)"/><path d="M-52 100c0-30 22-42 52-42s52 12 52 42z" fill="#fff" opacity=".18"/><circle cy="82" r="8" fill="#fff"/><circle class="lamp" cy="82" r="5" fill="var(--kMain)"/>
<g class="head"><path d="M0-62v-18" stroke="#aab4c8" stroke-width="5"/><circle cy="-85" r="9" fill="#fff"/><circle class="lamp" cy="-85" r="9" fill="var(--kMain)"/>
<rect x="-78" y="-28" width="16" height="40" rx="8" fill="var(--kMain)"/><rect x="62" y="-28" width="16" height="40" rx="8" fill="var(--kMain)"/>
<rect x="-66" y="-64" width="132" height="110" rx="42" fill="url(#§a)"/><rect x="-52" y="-46" width="104" height="74" rx="30" fill="#141a2e"/><path d="M-40-34q14-9 34-8" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none" opacity=".3"/>
<g class="pupil" data-r="5"><g class="eye" data-x="-22" data-y="-14"><rect x="-8" y="-12" width="16" height="24" rx="8" fill="#8ff2ff"/></g><g class="eye" data-x="22" data-y="-14"><rect x="-8" y="-12" width="16" height="24" rx="8" fill="#8ff2ff"/></g>
<path class="smile" d="M-11 10q11 10 22 0" stroke="#8ff2ff" stroke-width="5" stroke-linecap="round" fill="none"/><g class="open" data-x="0" data-y="13"><rect x="-13" y="-9" width="26" height="18" rx="9" fill="#8ff2ff"/></g></g></g>`;

const DOG = `<defs><radialGradient id="§a" cx=".4" cy=".3" r=".9"><stop stop-color="#f0b979"/><stop offset="1" stop-color="#cf8a45"/></radialGradient><linearGradient id="§b" x2="0" y2="1"><stop stop-color="#9a5f2c"/><stop offset="1" stop-color="#744319"/></linearGradient></defs>
<path d="M-46 100c0-34 18-50 46-50s46 16 46 50z" fill="#d99650"/><path d="M-22 100c0-22 8-34 22-34s22 12 22 34z" fill="#fdebd2"/>
<path d="M-38 56q38 24 76 0l3 13q-41 25-82 0z" fill="var(--kMain)"/><circle cy="78" r="8" fill="#ffd45e"/><circle cy="78" r="3" fill="#b98317"/>
<g class="head"><ellipse cy="-8" rx="60" ry="56" fill="url(#§a)"/>
<g class="ear" data-side="-1" data-x="-44" data-y="-46"><path d="M-40-52c-30-6-46 18-42 48 3 24 20 32 28 14 8-16 6-34 18-50z" fill="url(#§b)"/></g><g class="ear" data-side="1" data-x="44" data-y="-46"><path d="M40-52c30-6 46 18 42 48-3 24-20 32-28 14-8-16-6-34-18-50z" fill="url(#§b)"/></g>
<path d="M0-62c-11 16-13 34-12 52h24c1-18-1-36-12-52z" fill="#fdebd2"/><ellipse cy="20" rx="35" ry="27" fill="#fdebd2"/>
<g class="eye" data-x="-25" data-y="-14"><circle r="11" fill="#2b1a10"/><g class="pupil" data-r="2"><circle cx="-3.500" cy="-4" r="3.800" fill="#fff"/></g></g><g class="eye" data-x="25" data-y="-14"><circle r="11" fill="#2b1a10"/><g class="pupil" data-r="2"><circle cx="-3.500" cy="-4" r="3.800" fill="#fff"/></g></g>
<path d="M-13 3q13-9 26 0 1 11-13 16Q-14 14-13 3z" fill="#2b1a10"/><path d="M-6 3q5-3 10-1" stroke="#fff" stroke-width="2.500" stroke-linecap="round" fill="none" opacity=".6"/>
<path class="smile" d="M-16 27q8 9 16 0 8 9 16 0M0 19v8" stroke="#2b1a10" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round" fill="none"/><g class="open" data-x="0" data-y="32"><ellipse rx="13" ry="12" fill="#5c1f1c"/><ellipse cy="6" rx="8" ry="6" fill="#f08a8a"/></g></g>`;

const DRAWN_PERSON = `<circle cy="-18" r="66" fill="#3b2030"/><path d="M-66-18v56q0 18 18 18h96q18 0 18-18v-56z" fill="#3b2030"/>
<path d="M-62 100c0-28 24-42 62-42s62 14 62 42z" fill="var(--kMain)"/><path d="M-17 36h34v26q-17 17-34 0z" fill="#b9714d"/><path d="M-24 60q24 26 48 0l7 4q-31 34-62 0z" fill="#fff"/>
<g class="head"><circle cx="-47" cy="0" r="10" fill="#cc8259"/><circle cx="47" cy="0" r="10" fill="#cc8259"/><path d="M-46-22q0-34 46-34t46 34v22q0 46-46 46T-46 0z" fill="#dc9368"/>
<path d="M-50-8c-4-42 20-62 52-62 34 0 54 24 48 62-10-6-16-18-18-30-14 14-52 14-66 6-2 12-8 20-16 24z" fill="#3b2030"/>
<circle cx="-29" cy="17" r="8" fill="#ef7d6b" opacity=".45"/><circle cx="29" cy="17" r="8" fill="#ef7d6b" opacity=".45"/>
<path d="M-28-17q8-6 16-1M12-18q8-5 16 1" stroke="#3b2030" stroke-width="4" stroke-linecap="round" fill="none"/>
<g class="pupil" data-r="2.500"><g class="eye" data-x="-20" data-y="1"><ellipse rx="5.500" ry="7.500" fill="#23131c"/><circle cx="2" cy="-3" r="2" fill="#fff"/></g><g class="eye" data-x="20" data-y="1"><ellipse rx="5.500" ry="7.500" fill="#23131c"/><circle cx="2" cy="-3" r="2" fill="#fff"/></g></g>
<path d="M-2 9q5 5-2 7" stroke="#b9714d" stroke-width="3.500" stroke-linecap="round" fill="none"/>
<path class="smile" d="M-14 24q14 13 28 0" stroke="#7d2c2f" stroke-width="4.500" stroke-linecap="round" fill="none"/><g class="open" data-x="0" data-y="28"><path d="M-14-7h28q0 17-14 17T-14-7z" fill="#7d2c2f"/><path d="M-11-7h22v4h-22z" fill="#fff"/></g>
<circle cx="-48" cy="14" r="4" fill="#ffd45e"/><circle cx="48" cy="14" r="4" fill="#ffd45e"/></g>`;

const eye = (x, k) => `<g class="eye" data-x="${x}" data-y="-8"><path d="M-12 1Q0-10 12 1 0 8-12 1z" fill="#f6efe9"/><g class="pupil" data-r="2.500"><circle r="5" fill="#5b3a22"/><circle r="5" fill="none" stroke="#2c1a0f" stroke-width="1"/><circle r="2.300" fill="#120a06"/><circle cx="1.700" cy="-1.900" r="1.200" fill="#fff"/></g><path d="M-13 1.500Q0-11.500 13 0" stroke="#2a1911" stroke-width="2.200" fill="none" stroke-linecap="round"/><path d="M-11-4.500Q0-13 12-5" stroke="#8d5a40" stroke-width="1" fill="none" opacity=".7"/></g>`;
const REAL_PERSON = `<defs>
<radialGradient id="§s" cx=".4" cy=".34" r=".78"><stop stop-color="#f3cdb1"/><stop offset=".55" stop-color="#e0a985"/><stop offset="1" stop-color="#b0714f"/></radialGradient>
<linearGradient id="§n" x2="0" y2="1"><stop stop-color="#8f5638"/><stop offset=".55" stop-color="#cf946f"/></linearGradient>
<linearGradient id="§h" x1=".1" x2=".9" y2="1"><stop stop-color="#7a4d33"/><stop offset=".45" stop-color="#3f251a"/><stop offset="1" stop-color="#21130d"/></linearGradient>
<linearGradient id="§c" x2="1" y2="1"><stop stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-opacity=".35"/></linearGradient>
<filter id="§f" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3.500"/></filter><filter id="§g" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.200"/></filter></defs>
<path d="M-50-20C-56-78-24-92 4-90c38 2 54 32 50 72-2 24 10 40 6 66-22 18-98 18-116 0-4-24 8-44 6-68z" fill="url(#§h)"/>
<path d="M-76 100c2-26 26-34 52-42h48c26 8 50 16 52 42z" fill="var(--kMain)"/><path d="M-76 100c2-26 26-34 52-42h48c26 8 50 16 52 42z" fill="url(#§c)"/>
<path d="M-18 28h36c0 18 2 28 10 33-16 18-40 18-56 0 8-5 10-15 10-33z" fill="url(#§n)"/><path d="M-30 58L0 92l30-34 9 5L2 100h-6L-39 63z" fill="#f6f4f1"/><path d="M-30 58L0 92l30-34" stroke="#0003" stroke-width="2" fill="none"/>
<g class="head"><path d="M-39-24c0-30 16-42 39-42s39 12 39 42c0 18-2 32-9 44C22 34 12 45 0 45S-22 34-30 20c-7-12-9-26-9-44z" fill="url(#§s)"/>
<g filter="url(#§f)"><ellipse cx="25" cy="10" rx="8" ry="20" fill="#9c5a3b" opacity=".35"/><ellipse cx="-22" cy="12" rx="9" ry="7" fill="#e58a78" opacity=".45"/><ellipse cx="19" cy="13" rx="8" ry="6" fill="#d97767" opacity=".4"/><ellipse cx="-4" cy="-42" rx="17" ry="8" fill="#fff" opacity=".3"/><ellipse cy="38" rx="10" ry="4" fill="#fff" opacity=".14"/></g>
<g filter="url(#§g)"><path d="M-27-17q10-7 19 0M8-17q10-7 19 0" stroke="#8d5a40" stroke-width="4" fill="none" opacity=".35"/><path d="M4-10q4 12 6 18" stroke="#9c5a3b" stroke-width="3" fill="none" opacity=".4"/><path d="M-3-6q0 8-1 13" stroke="#fff" stroke-width="3.500" stroke-linecap="round" fill="none" opacity=".4"/></g>
${eye(-17)}${eye(17)}
<path d="M-30-20q11-8 22-2M8-22q12-5 22 3" stroke="#3f251a" stroke-width="3.600" stroke-linecap="round" fill="none" opacity=".85"/>
<path d="M-7 10q2 4 7 3 5 1 7-3" stroke="#8f5236" stroke-width="1.800" stroke-linecap="round" fill="none"/>
<g class="smile"><path d="M-14 23q7-4 14-1.500 7-2.500 14 1.500-6 9-14 9t-14-9z" fill="#bd5f5a"/><path d="M-14 23q14 5 28 0" stroke="#7d322f" stroke-width="1.500" fill="none"/><path d="M-5 28.500q5 1.500 10 0" stroke="#fff" stroke-width="1.500" stroke-linecap="round" opacity=".35" fill="none"/></g>
<g class="open" data-x="0" data-y="26"><path d="M-14-3q7-5 14-2.500Q7-8 14-3 9 11 0 11T-14-3z" fill="#bd5f5a"/><path d="M-10-2q10-3 20 0-4 9-10 9t-10-9z" fill="#4d1716"/><path d="M-9-2q9-2.500 18 0l-1 2.500q-8-1.500-16 0z" fill="#fbf6f1"/></g>
<path d="M-41 10C-50-40-34-72 2-72c30 0 46 24 40 80-5-10-7-22-8-34-16-2-36-12-44-26-6 16-18 24-26 30-3 8-3 18-5 32z" fill="url(#§h)"/><path d="M-32-38c4-16 14-26 30-29M-8-60c14 14 30 22 42 24M12-66c14 6 22 18 24 32" stroke="#a87350" stroke-width="1.600" fill="none" opacity=".55" stroke-linecap="round"/></g>`;

const CHARACTERS = {
  boreallis: { label: 'Boreallis', make: makeBoreallis },
  robot: { label: 'Robot', make: () => makeDrawn(ROBOT) },
  animal: { label: 'Animal', make: () => makeDrawn(DOG) },
  drawn: { label: 'Illustrated person', make: () => makeDrawn(DRAWN_PERSON) },
  real: { label: 'Realistic person', make: () => makeDrawn(REAL_PERSON) },
};
