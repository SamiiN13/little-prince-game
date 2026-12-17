/* =========================================================
   THROUGH THE LITTLE PRINCE'S EYES — game.js
   Based on "The Little Prince" by Antoine de Saint-Exupéry.

   PART 1  State + helpers          PART 6  Scene 2: Home on B 612
   PART 2  Sound (made in code)     PART 7  Scene 3: Star map
   PART 3  Sky (background)         PART 8  Scenes 4–10: the planets
   PART 4  Drawings (SVG shapes)    PART 9  Scenes 11–16: Earth
   PART 5  Dialogue, title, sheep   PART 10 Scenes 17–18: endings, credits
   ========================================================= */


/* =========================================================
   PART 1 — STATE + HELPERS
   ========================================================= */

// Everything the game remembers about the player
const S = {};
function resetState() {
  Object.assign(S, {
    rose: 5,          // rose meter, 0–10 (shown as 5 levels)
    stars: {},        // planets where you saw with the heart
    visited: {},      // planets you have been to
    choice: null,     // 'yes' or 'stay' at the end
    pos: 'b612',      // where the prince is on the star map
    foxMistakes: 0,
  });
}
resetState();

const $ = id => document.getElementById(id);
const app = $('app');
const wait = ms => new Promise(r => setTimeout(r, ms));

// Timers and key listeners are cleaned up when a scene ends
let sceneToken = 0, timers = [], listeners = [];
function every(fn, ms) { const t = setInterval(fn, ms); timers.push(t); return t; }
function later(fn, ms) { const t = setTimeout(fn, ms); timers.push(t); return t; }
function listen(target, type, fn) { target.addEventListener(type, fn); listeners.push([target, type, fn]); }
function cleanup() {
  timers.forEach(t => { clearInterval(t); clearTimeout(t); });
  listeners.forEach(([t, type, fn]) => t.removeEventListener(type, fn));
  timers = []; listeners = [];
}

// Soft fade from one scene to the next
async function go(sceneFn) {
  app.classList.add('fading');
  await wait(700);
  cleanup();
  sceneToken++;
  window.scrollTo(0, 0);
  sceneFn();
  await wait(60);
  app.classList.remove('fading');
}

// Re-trigger a CSS animation
function restartAnim(el, cls) {
  if (!el) return;
  el.classList.remove(cls);
  void el.getBoundingClientRect();
  el.classList.add(cls);
}

// Rose meter
function roseLevel() { return Math.max(1, Math.min(5, Math.ceil(S.rose / 2))); }
function starCount() { return Object.keys(S.stars).length; }
function changeRose(n) {
  S.rose = Math.max(0, Math.min(10, S.rose + n));
  updateHUD(n > 0 ? 'bloom' : 'droop');
}

function updateHUD(anim = '') {
  $('hud').innerHTML = `
    <div class="hud-rose ${anim}">
      <svg viewBox="-24 -58 48 62" width="46" height="60">${roseSVG(roseLevel())}</svg>
      ${anim === 'droop' ? '<span class="petal"></span>' : ''}
    </div>
    <div class="hud-text">stars earned: ${starCount()}</div>
    <button class="mute" id="mute">${Sound.isOn() ? '♪ sound on' : '♪ sound off'}</button>`;
  $('mute').onclick = () => { Sound.toggle(); updateHUD(); };
}
function showHUD(on) {
  $('hud').style.display = on ? 'flex' : 'none';
  if (on) updateHUD();
}


/* =========================================================
   PART 2 — SOUND (soft tones made with the Web Audio API,
   so you don't need any music files)
   ========================================================= */
const Sound = (() => {
  let ctx = null, master = null, on = true, droneOn = false;
  const notes = [261.6, 293.7, 329.6, 392.0, 440.0, 523.3, 587.3, 659.3, 784.0, 880.0, 1046.5];

  function init() {
    if (ctx) return;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.6;
      master.connect(ctx.destination);
    } catch (e) { ctx = null; }
  }

  function tone(freq, { type = 'sine', vol = 0.1, attack = 0.01, release = 1.5 } = {}) {
    if (!ctx) return;
    const t0 = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + release);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + attack + release + 0.1);
  }

  // a little bell (used for good moments and laughing stars)
  function bell(freq) {
    const f = freq || notes[5 + Math.floor(Math.random() * 6)];
    tone(f, { vol: 0.07, release: 2.4 });
    tone(f * 2.01, { vol: 0.02, release: 1.2 });
  }
  // a low, sad tone (grown-up choices)
  function low() { tone(146.8, { type: 'triangle', vol: 0.06, attack: 0.05, release: 1.4 }); }
  // the squeaky pulley at the well
  function squeak() {
    if (!ctx) return;
    const t0 = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(650, t0);
    o.frequency.linearRampToValueAtTime(950 + Math.random() * 300, t0 + 0.12);
    g.gain.setValueAtTime(0.015, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.15);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + 0.2);
  }
  // calm background music: slow chords that fade in and out
  function drone() {
    if (!ctx || droneOn) return;
    droneOn = true;
    const chords = [[130.8, 196.0, 329.6], [110.0, 164.8, 261.6], [87.3, 130.8, 220.0], [98.0, 146.8, 246.9]];
    let i = 0;
    const play = () => {
      chords[i % chords.length].forEach(f => tone(f, { vol: 0.03, attack: 3, release: 6 }));
      if (Math.random() < 0.6) tone(notes[4 + Math.floor(Math.random() * 7)], { vol: 0.025, release: 3 });
      i++;
    };
    play();
    setInterval(play, 7000);
  }
  function toggle() {
    on = !on;
    if (master) master.gain.setTargetAtTime(on ? 0.6 : 0, ctx.currentTime, 0.2);
  }
  return { init, bell, low, squeak, drone, toggle, isOn: () => on };
})();


/* =========================================================
   PART 3 — THE SKY (gradient + twinkling stars + laughing stars)
   Change these colours to change the mood of each scene.
   ========================================================= */
const THEMES = {
  dawn:   { g: ['#16183f', '#3b3168', '#8c5c80'], stars: 1 },
  night:  { g: ['#11143a', '#262457', '#4a3a6e'], stars: 1 },
  paper:  { g: ['#f4e9d3', '#f0dfc3', '#e8cba6'], stars: 0 },
  desert: { g: ['#151a42', '#3a3265', '#a8727a'], stars: 1 },
  sunset: { g: ['#3a2f6b', '#c46f86', '#f3b27a'], stars: 0.2 },
  garden: { g: ['#56649c', '#b48cb2', '#f2c9a9'], stars: 0 },
  wheat:  { g: ['#3a3a72', '#9a6f92', '#f0c088'], stars: 0.3 },
};

const Sky = (() => {
  const c = $('sky'), ctx = c.getContext('2d');
  let W = 0, H = 0, stars = [], cur = null, target = null, starA = 1, starTarget = 1, t = 0;
  let laughers = [];
  const toRGB = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const lerp = (a, b, k) => a + (b - a) * k;

  function resize() {
    W = c.width = innerWidth;
    H = c.height = innerHeight;
    stars = Array.from({ length: Math.round(W * H / 5500) }, () => ({
      x: Math.random() * W, y: Math.random() * H,
      r: Math.random() * 1.3 + 0.3, p: Math.random() * 6.3, s: 0.4 + Math.random() * 1.4,
    }));
  }

  function theme(name) {
    const th = THEMES[name];
    target = th.g.map(toRGB);
    starTarget = th.stars;
    if (!cur) { cur = target.map(a => a.slice()); starA = starTarget; }
    document.body.dataset.theme = name;
  }

  function star5(x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill();
  }

  function drawLaugher(L, now) {
    const age = (now - L.born) / 1000;
    if (age < 0) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, age / 1.5);
    const y = L.y + (L.earned ? Math.sin(t * 3 + L.p) * 2.5 : 0);
    const r = L.r * (L.earned ? 1 + 0.1 * Math.sin(t * 7 + L.p) : 1);   // laughing = little shakes
    L.drawY = y;
    if (L.earned) { ctx.shadowColor = '#ffe9a8'; ctx.shadowBlur = 22; ctx.fillStyle = '#f7dc8a'; }
    else { ctx.fillStyle = '#7e7d96'; }
    star5(L.x, y, r);
    ctx.shadowBlur = 0;
    // a tiny face
    const ink = L.earned ? '#8a5a1a' : '#55546a';
    ctx.fillStyle = ink; ctx.strokeStyle = ink; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(L.x - r * 0.17, y - r * 0.05, 1.3, 0, 6.3); ctx.fill();
    ctx.beginPath(); ctx.arc(L.x + r * 0.17, y - r * 0.05, 1.3, 0, 6.3); ctx.fill();
    const crying = L.twist && Math.floor(t / 1.8) % 2 === 1;   // the twist star: laughing ↔ tears
    ctx.beginPath();
    if (crying) {
      ctx.arc(L.x, y + r * 0.32, r * 0.16, 1.15 * Math.PI, 1.85 * Math.PI); ctx.stroke();
      ctx.fillStyle = '#9fd3ff';
      ctx.beginPath(); ctx.arc(L.x + r * 0.2, y + r * 0.1 + ((t * 18) % 10), 1.8, 0, 6.3); ctx.fill();
    } else if (L.earned) {
      ctx.arc(L.x, y + r * 0.08, r * 0.2, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    } else {
      ctx.moveTo(L.x - r * 0.13, y + r * 0.22); ctx.lineTo(L.x + r * 0.13, y + r * 0.22); ctx.stroke();
    }
    ctx.restore();
  }

  function frame(now) {
    t = now / 1000;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) cur[i][j] = lerp(cur[i][j], target[i][j], 0.025);
    starA = lerp(starA, starTarget, 0.025);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    cur.forEach((col, i) => g.addColorStop(i / 2, `rgb(${col.map(Math.round).join(',')})`));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    for (const s of stars) {
      const a = starA * (0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * s.s + s.p)));
      ctx.fillStyle = `rgba(255,248,230,${a.toFixed(3)})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.283); ctx.fill();
    }
    laughers.forEach(L => drawLaugher(L, now));
    requestAnimationFrame(frame);
  }

  // list = [{ earned: true/false, twist: true/false }, ...]
  function laugh(list) {
    const now = performance.now();
    laughers = list.map((o, i) => ({
      ...o,
      x: W * (0.12 + 0.76 * ((i + 0.5) / list.length)) + (Math.random() - 0.5) * 40,
      y: H * (0.1 + Math.random() * 0.3),
      r: 15 + Math.random() * 6, p: Math.random() * 6,
      born: now + 900 + i * 1000,
    }));
    return laughers;
  }
  const clearLaugh = () => { laughers = []; };
  const hitLaugher = (x, y) => laughers.find(L => L.earned && Math.hypot(L.x - x, (L.drawY || L.y) - y) < L.r * 1.7);

  addEventListener('resize', resize);
  resize();
  theme('dawn');
  requestAnimationFrame(frame);
  return { theme, laugh, clearLaugh, hitLaugher };
})();


/* =========================================================
   PART 4 — DRAWINGS (simple SVG shapes)
   ========================================================= */
function mix(a, b, k) {
  const A = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16));
  const B = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16));
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join('');
}
const darker = c => mix(c, '#1a1030', 0.25);

// The rose. level 1 = wilted, level 5 = full bloom. (Yes, she has four thorns.)
function roseSVG(level = 3) {
  const cols = ['#8e7a72', '#b5767e', '#d26f82', '#e6667f', '#f45c7c'];
  const col = cols[level - 1], droop = (5 - level) * 18, r = 4.5 + level * 1.3, n = level + 2;
  let petals = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    petals += `<circle cx="${(Math.cos(a) * r * 0.5).toFixed(1)}" cy="${(-r * 0.7 + Math.sin(a) * r * 0.4).toFixed(1)}" r="${(r * 0.6).toFixed(1)}" fill="${col}"/>`;
  }
  return `<g>
    <path d="M0 0 Q3 -14 0 -28" stroke="#6f9f78" stroke-width="2.4" fill="none"/>
    <path d="M1 -10 q9 -3 11 -10 q-9 0 -11 6z" fill="#86b98a"/>
    <path d="M-1 -16 q-8 -2 -10 -8 q8 0 10 4z" fill="#86b98a"/>
    <path d="M1 -5 l3 -1 l-2 2z M-1 -21 l-3 -1 l2 2z M1.5 -24 l3 0 l-2 2z M-1 -8 l-3 0 l2 2z" fill="#557a5c"/>
    <g transform="translate(0 -28) rotate(${droop})">
      ${petals}
      <circle cy="${(-r * 0.7).toFixed(1)}" r="${(r * 0.32).toFixed(1)}" fill="${darker(col)}"/>
    </g>
  </g>`;
}

function globeSVG() {
  return `<path d="M-20 2 Q-23 -50 0 -52 Q23 -50 20 2 Z" fill="rgba(220,240,255,0.18)" stroke="rgba(255,255,255,0.7)" stroke-width="1.5"/>
          <path d="M-12 -38 Q-9 -45 -2 -47" stroke="#fff" opacity="0.7" fill="none" stroke-width="1.5"/>
          <ellipse cy="2" rx="21" ry="3" fill="rgba(255,255,255,0.35)"/>`;
}

// The prince: a small hooded traveller. Replace this with your own drawing if you like.
function princeFig(x, y, s = 1, rot = 0, id = '') {
  return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><g class="prince-body" ${id ? `id="${id}"` : ''}>
    <path d="M-13 0 Q-12 -26 0 -36 Q12 -26 13 0 Z" fill="#8db3d4"/>
    <path d="M0 -36 Q12 -26 13 0 L0 0 Z" fill="#6f95ba"/>
    <circle cy="-43" r="8.5" fill="#f4e4d0"/>
    <path d="M-10.5 -40 Q-11 -57 0 -57 Q11 -57 10.5 -40 Q7 -50 0 -50 Q-7 -50 -10.5 -40 Z" fill="#a9c8e2"/>
    <circle cx="-3" cy="-42" r="1.1" fill="#4c3f45"/><circle cx="3" cy="-42" r="1.1" fill="#4c3f45"/>
  </g></g>`;
}

// A grown-up: same simple shape, different colour and accessories
function adultFig(x, y, color, { s = 1.15, head = '', body = '', id = '' } = {}) {
  return `<g transform="translate(${x} ${y}) scale(${s})"><g class="adult" ${id ? `id="${id}"` : ''}>
    <path d="M-18 0 L-11 -44 L11 -44 L18 0 Z" fill="${color}"/>
    <path d="M0 -44 L11 -44 L18 0 L0 0 Z" fill="${darker(color)}"/>
    ${body}
    <g class="head" ${id ? `id="${id}Head"` : ''}>
      <circle cy="-53" r="10" fill="#efdcc8"/>
      <circle cx="-3.5" cy="-53" r="1.1" fill="#4c3f45"/><circle cx="3.5" cy="-53" r="1.1" fill="#4c3f45"/>
      ${head}
    </g>
  </g></g>`;
}

function craters(c) {
  return [[330, 300, 14], [470, 330, 10], [540, 300, 8], [250, 340, 12], [410, 352, 7]]
    .map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.6}" fill="${darker(c)}" opacity="0.45"/>`).join('');
}

// Planet stage: the big curved planet at the bottom (like the lamplighter screen)
function planetStage(tag, color, inner, overlay = '', behind = '') {
  return `<div class="scene">
    <div class="scene-tag">${tag}</div>
    <div class="stage-wrap">
      <svg class="stage" id="stageSvg" viewBox="0 0 800 380" preserveAspectRatio="xMidYMax meet">
        ${behind}
        <g id="world"><circle cx="400" cy="640" r="380" fill="${color}"/>${craters(color)}</g>
        <path d="M400 260 A380 380 0 0 1 780 640 L400 640 Z" fill="rgba(30,15,60,0.14)" pointer-events="none"/>
        ${inner}
      </svg>
      ${overlay}
    </div>
    <div class="dialog" id="box"></div>
  </div>`;
}

// Plain stage (no planet) for Earth scenes
function plainStage(tag, inner, overlay = '') {
  return `<div class="scene">
    <div class="scene-tag">${tag}</div>
    <div class="stage-wrap">
      <svg class="stage" id="stageSvg" viewBox="0 0 800 380" preserveAspectRatio="xMidYMax meet">${inner}</svg>
      ${overlay}
    </div>
    <div class="dialog plain" id="box"></div>
  </div>`;
}

const DUNES = `
  <path d="M0 290 Q160 235 340 282 T800 262 V380 H0Z" fill="#c99a6e"/>
  <path d="M0 325 Q220 285 450 325 T800 315 V380 H0Z" fill="#b5845c"/>`;


/* =========================================================
   PART 5 — DIALOGUE, TITLE, SCENE 1 (sheep)
   ========================================================= */
function makeButton(label, cls) {
  const b = document.createElement('button');
  b.className = cls; b.textContent = label;
  return b;
}

// Types text slowly. Clicking the box shows it all at once.
function typeText(el, text) {
  return new Promise(resolve => {
    let i = 0, done = false;
    const finish = () => { if (done) return; done = true; clearInterval(timer); el.textContent = text; resolve(); };
    const timer = setInterval(() => { i++; el.textContent = text.slice(0, i); if (i >= text.length) finish(); }, 24);
    el.closest('.dialog').onclick = e => { if (!done && e.target.tagName !== 'BUTTON') finish(); };
  });
}

// say('King', 'Hello') → shows a line, waits for "Next"
function say(who, text, btn = 'Next ›') {
  return new Promise(resolve => {
    const box = $('box');
    box.innerHTML = `<p class="line">${who ? `<b>${who}:</b> ` : ''}<span class="typed ${who ? '' : 'narration'}"></span></p><div class="actions"></div>`;
    typeText(box.querySelector('.typed'), text).then(() => {
      const b = makeButton(btn, 'btn');
      b.onclick = () => resolve();
      box.querySelector('.actions').appendChild(b);
    });
  });
}

// ask('Question?', ['A', 'B']) → waits for a click, gives back 0 or 1
function ask(question, options) {
  return new Promise(resolve => {
    const box = $('box');
    box.innerHTML = `<p class="line question">${question}</p><div class="actions"></div>`;
    options.forEach((o, i) => {
      const b = makeButton(o, 'btn choice');
      b.onclick = () => resolve(i);
      box.querySelector('.actions').appendChild(b);
    });
  });
}

function sparkle() {
  const s = document.createElement('div');
  s.className = 'sparkle'; s.textContent = '✦';
  document.body.appendChild(s);
  setTimeout(() => s.remove(), 1700);
}

// Heart choice → star + rose grows. Grown-up choice → rose droops.
function applyChoice(p, heart) {
  if (heart) {
    S.stars[p.id] = true;
    changeRose(+1);
    Sound.bell(1046.5); later(() => Sound.bell(1318.5), 220);
    sparkle();
  } else {
    changeRose(-1);
    Sound.low();
  }
}
async function choose(p, question, heartLabel, grownLabel) {
  const opts = Math.random() < 0.5 ? [heartLabel, grownLabel] : [grownLabel, heartLabel];  // shuffle
  const i = await ask(question, opts);
  const heart = opts[i] === heartLabel;
  applyChoice(p, heart);
  return heart;
}
async function leavePlanet(p, text) {
  S.visited[p.id] = true;
  updateHUD();
  await say('', text, 'Back to the stars ✦');
  go(starMap);
}

/* ---------- Scene 0: Title ---------- */
function titleScene() {
  Sky.theme('dawn'); Sky.clearLaugh(); showHUD(false);
  app.innerHTML = `
    <div class="title-screen">
      <h1 class="fade-in">Through the Little Prince's Eyes</h1>
      <svg class="title-rose fade-in" style="animation-delay:1s" viewBox="-30 -62 60 66" width="70" height="78">${roseSVG(4)}</svg>
      <p class="fade-in" style="animation-delay:1.8s">a quiet journey between small planets</p>
      <button class="btn gold big fade-in" style="animation-delay:2.6s" id="start">Start</button>
      <p class="hint fade-in" style="animation-delay:2.6s">mouse to click and draw · SPACE for the lamp · about 8–10 minutes</p>
    </div>`;
  $('start').onclick = () => { Sound.init(); Sound.drone(); Sound.bell(784); go(sheepScene); };
}

/* ---------- Scene 1: Draw me a sheep ---------- */
function sheepScene() {
  Sky.theme('paper'); showHUD(true);
  app.innerHTML = `
    <div class="scene-tag">Scene 1 · Draw me a sheep</div>
    <div class="sheep-screen">
      <div class="prince-side">
        <div class="bubble pop" id="bubble">"Please… draw me a sheep!"</div>
        <svg viewBox="-40 -72 80 76" width="120" height="114">${princeFig(0, 0, 1)}</svg>
      </div>
      <div class="paper">
        <p class="attempt" id="attempt">attempt 1 · draw a sheep with your mouse</p>
        <canvas id="pad" width="420" height="260"></canvas>
        <div class="actions" id="sheepActions">
          <button class="btn green" id="showBtn">Show him</button>
          <button class="btn red" id="clearBtn">Clear</button>
        </div>
      </div>
    </div>
    <svg class="dunes" viewBox="0 0 800 120" preserveAspectRatio="none">
      <path d="M0 70 Q200 30 420 70 T800 60 V120 H0Z" fill="#e6c79b"/>
      <path d="M0 95 Q260 60 520 95 T800 90 V120 H0Z" fill="#dcb886"/>
    </svg>`;

  const pad = $('pad'), ctx = pad.getContext('2d');
  ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#3a3330';
  let drawing = false, ink = false, attempts = 0, done = false;

  const pos = e => {
    const r = pad.getBoundingClientRect();
    return [(e.clientX - r.left) * pad.width / r.width, (e.clientY - r.top) * pad.height / r.height];
  };
  pad.addEventListener('pointerdown', e => { drawing = true; pad.setPointerCapture(e.pointerId); const [x, y] = pos(e); ctx.beginPath(); ctx.moveTo(x, y); });
  pad.addEventListener('pointermove', e => { if (!drawing || done) return; const [x, y] = pos(e); ctx.lineTo(x, y); ctx.stroke(); ink = true; });
  pad.addEventListener('pointerup', () => { drawing = false; });
  const clear = () => { ctx.clearRect(0, 0, pad.width, pad.height); ink = false; };
  $('clearBtn').onclick = () => { if (!done) clear(); };

  const bubble = $('bubble');
  const talk = text => { bubble.textContent = text; restartAnim(bubble, 'pop'); };
  const rejections = [
    `"No! This one's already very ill. Make me another."`,
    `"That's not a sheep, it's a ram. It's got horns!"`,
    `"This one's too old. I want a sheep that will live a long time."`,
  ];

  $('showBtn').onclick = async () => {
    if (done) return;
    if (!ink) { talk(`"You haven't drawn anything yet…"`); return; }
    attempts++;
    if (attempts <= 3) {
      talk(rejections[attempts - 1]); Sound.low();
      await wait(400); clear();
      $('attempt').textContent = `attempt ${attempts + 1} · try again`;
      return;
    }
    // 4th attempt: the drawing shrinks into a box
    done = true;
    pad.classList.add('shrink');
    await wait(1100);
    clear(); pad.classList.remove('shrink');
    ctx.lineWidth = 4; ctx.strokeRect(130, 75, 160, 105);
    [[175, 112], [212, 128], [250, 104]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 3.5, 0, 6.3); ctx.fillStyle = '#3a3330'; ctx.fill(); });
    $('attempt').textContent = 'attempt 4 · the sheep is inside the box';
    talk(`"That's exactly it!"`); Sound.bell(880); later(() => Sound.bell(1174.7), 250);
    const actions = $('sheepActions');
    actions.innerHTML = '';
    const b = makeButton('Continue ›', 'btn gold');
    b.onclick = () => go(b612Scene);
    actions.appendChild(b);
  };
}


/* =========================================================
   PART 6 — SCENE 2: HOME ON B 612
   ========================================================= */
// Places something on the surface of the small planet at an angle
function onPlanet(angle, inner, cx = 400, cy = 255, r = 115) {
  return `<g transform="rotate(${angle} ${cx} ${cy})"><g transform="translate(${cx} ${cy - r})">${inner}</g></g>`;
}
const volcanoSVG = `
  <path d="M-18 0 L-8 -24 L8 -24 L18 0Z" fill="#9a7a9e"/><path d="M0 -24 L8 -24 L18 0 L0 0Z" fill="#7c5f82"/>
  <circle class="smoke" cy="-30" r="5" fill="#efe6f3"/><circle class="smoke s2" cy="-30" r="4" fill="#efe6f3"/>`;
const sproutSVG = `
  <g class="sprout"><g class="grow" style="transform: scale(0.6)">
    <path d="M0 0 L0 -14" stroke="#4f8a5b" stroke-width="3"/>
    <ellipse cx="-6" cy="-14" rx="6" ry="3.5" fill="#6fae72"/><ellipse cx="6" cy="-16" rx="6" ry="3.5" fill="#6fae72"/>
  </g><rect x="-16" y="-40" width="32" height="42" fill="#000" fill-opacity="0"/></g>`;
const birdsSVG = [[330, 62], [356, 48], [382, 60], [342, 82], [372, 80]]
  .map(([x, y]) => `<line x1="${x}" y1="${y}" x2="358" y2="112" stroke="rgba(255,255,255,0.4)" stroke-width="0.8"/>
                    <g transform="translate(${x} ${y})"><path class="bird" d="M-7 0 Q-3.5 -5 0 0 Q3.5 -5 7 0" stroke="#fff" fill="none" stroke-width="1.6"/></g>`).join('');

async function b612Scene() {
  Sky.theme('dawn'); showHUD(true);
  app.innerHTML = plainStage('Scene 2 · Home on B 612', `
    <g id="homeWorld">
      <circle cx="400" cy="255" r="115" fill="#e9a37f"/>
      <path d="M400 140 A115 115 0 0 1 400 370 Z" fill="rgba(40,20,60,0.14)"/>
      ${onPlanet(-70, volcanoSVG)}
      ${onPlanet(-50, volcanoSVG)}
      ${[-34, 6, 50].map(a => onPlanet(a, sproutSVG)).join('')}
      ${onPlanet(26, `<g transform="scale(1.4)">${roseSVG(4)}</g><g id="globe" class="globe" transform="scale(1.1)">${globeSVG()}</g><g id="drops"></g>`)}
    </g>
    <g id="princeWrap">
      ${onPlanet(-22, princeFig(0, 2, 1))}
      <g id="birds" class="birds">${birdsSVG}</g>
    </g>`, `<div class="rose-bubble" id="roseSays"></div>`);

  const roseSays = text => { const b = $('roseSays'); b.textContent = text; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); };

  await say('', 'This is your home: asteroid B 612, hardly bigger than a house. Before you go, look after it.', 'Begin');

  const box = $('box');
  box.innerHTML = `
    <p class="line narration">Click the baobab sprouts to pull them up before they grow too big.</p>
    <ul class="tasks">
      <li id="task1">Pull up the baobab sprouts <span id="sproutCount">(0/3)</span></li>
      <li id="task2">Water the rose</li>
      <li id="task3">Put the glass globe over her</li>
    </ul>
    <div class="actions">
      <button class="btn" id="waterBtn">Water the rose</button>
      <button class="btn" id="globeBtn" disabled>Put the globe over her</button>
    </div>`;

  // --- the three little tasks ---
  const sizes = [0.6, 1, 1.5, 2.1];
  const sprouts = [...app.querySelectorAll('.sprout')].map(el => ({ el, stage: 0, hits: 0, gone: false }));
  let pulled = 0, watered = false, globed = false, finishTasks;
  const tasksDone = new Promise(r => { finishTasks = r; });
  const check = () => { if (pulled === 3 && watered && globed) finishTasks(); };

  every(() => sprouts.forEach(s => {      // sprouts you leave alone get bigger
    if (!s.gone && s.stage < 3) { s.stage++; s.el.querySelector('.grow').style.transform = `scale(${sizes[s.stage]})`; }
  }), 3200);

  sprouts.forEach(s => s.el.addEventListener('click', () => {
    if (s.gone) return;
    s.hits++;
    if (s.hits < (s.stage >= 2 ? 3 : 1)) { restartAnim(s.el, 'tug'); Sound.low(); return; }  // big ones need more pulls
    s.gone = true; s.el.classList.add('pulled'); pulled++;
    Sound.bell(523.3 + pulled * 130);
    $('sproutCount').textContent = `(${pulled}/3)`;
    if (pulled === 3) $('task1').classList.add('done');
    check();
  }));

  $('waterBtn').onclick = async () => {
    if (watered) return;
    watered = true; $('waterBtn').disabled = true;
    $('drops').innerHTML = [-8, 0, 8].map((x, i) => `<circle class="drop" cx="${x}" cy="-80" r="2.6" fill="#9fd3ff" style="animation-delay:${i * 0.25}s"/>`).join('');
    Sound.bell(1174.7);
    await wait(1000);
    roseSays(`"I'm not afraid of tigers… but I hate draughts."`);
    $('task2').classList.add('done'); $('globeBtn').disabled = false;
    check();
  };
  $('globeBtn').onclick = async () => {
    if (globed) return;
    globed = true; $('globeBtn').disabled = true;
    $('globe').classList.add('on'); Sound.bell(987.8);
    await wait(900);
    roseSays('"Ahem… ahem…" (a small cough, to make you feel guilty)');
    $('task3').classList.add('done');
    check();
  };

  await tasksDone;
  await wait(1800);

  // --- Stay or Leave ---
  let leaving = false;
  while (!leaving) {
    const i = await ask('Your little planet is tidy. A flock of wild birds is passing by. What will you do?', ['Stay', 'Leave']);
    if (i === 0) await say('', 'You stay a little longer… but your heart is restless, and the stars keep calling.', 'Think again');
    else leaving = true;
  }
  roseSays('"Of course I love you."');
  await say('Rose', 'Of course I love you. You never knew it — that was my fault. Now go, since you have decided to.');
  await say('', `You didn't understand her. You were too young to know how to love her.`, 'Fly away');

  // --- the prince floats away with the birds ---
  $('roseSays').classList.remove('show');
  $('birds').classList.add('show');
  await wait(900);
  $('princeWrap').classList.add('float');
  $('homeWorld').classList.add('leave');
  Sound.bell(784); later(() => Sound.bell(987.8), 900); later(() => Sound.bell(1318.5), 1800);
  await wait(5000);
  go(starMap);
}


/* =========================================================
   PART 7 — SCENE 3: STAR MAP
   ========================================================= */
// Your 7 planets. x / y = position on the map, r = size, c = colour.
const PLANETS = [
  { id: 'king',     name: 'King',         tag: 'Scene 4 · The King',        x: 255, y: 150, r: 30, c: '#a58ad6', run: kingScene },
  { id: 'vain',     name: 'Vain man',     tag: 'Scene 5 · The Vain Man',    x: 330, y: 300, r: 24, c: '#e58fb0', run: vainScene },
  { id: 'drinker',  name: 'Drinker',      tag: 'Scene 6 · The Drinker',     x: 430, y: 135, r: 24, c: '#78b4b8', run: drinkerScene },
  { id: 'business', name: 'Businessman',  tag: 'Scene 7 · The Businessman', x: 525, y: 290, r: 30, c: '#e3bf63', run: businessScene },
  { id: 'lamp',     name: 'Lamplighter',  tag: 'Scene 8 · The Lamplighter', x: 615, y: 115, r: 22, c: '#f0995e', run: lampScene,
    decor: p => `<rect x="${p.x + 10}" y="${p.y - p.r - 22}" width="3" height="26" fill="#eee"/><circle cx="${p.x + 11.5}" cy="${p.y - p.r - 24}" r="5" fill="#ffe38a"/>` },
  { id: 'geo',      name: 'Geographer',   tag: 'Scene 9 · The Geographer',  x: 705, y: 225, r: 30, c: '#a9b4c8', run: geoScene },
  { id: 'scroller', name: 'the Scroller', tag: 'Scene 10 · The Scroller',   x: 470, y: 410, r: 18, c: '#7c86b8', run: scrollerScene,
    decor: p => `<rect x="${p.x - 4}" y="${p.y - 6}" width="8" height="12" rx="1.5" fill="#cfe8ff" class="phone-glow"/>` },
];
const B612  = { id: 'b612',  name: 'B 612', x: 135, y: 345, r: 42, c: '#e39a6b',
  decor: p => `<g transform="translate(${p.x + 22} ${p.y - p.r + 10}) scale(0.7)">${roseSVG(roseLevel())}</g>` };
const EARTH = { id: 'earth', name: 'Earth', x: 690, y: 395, r: 34, c: '#6fa6b8',
  decor: p => `<path d="M${p.x - 18} ${p.y - 8} q10 -14 22 -4 q6 10 -8 14 q-12 2 -14 -10z M${p.x + 6} ${p.y + 10} q12 -6 16 4 q-6 10 -16 -4z" fill="#86b98a"/>` };
const ALL_PLACES = [B612, ...PLANETS, EARTH];

const planet = id => PLANETS.find(p => p.id === id);
const placePos = id => { const p = ALL_PLACES.find(q => q.id === id); return `${p.x}px, ${p.y - p.r + 2}px`; };

function planetIcon(p, { visited = false, locked = false, home = false } = {}) {
  const { x, y, r, c } = p;
  return `<g class="map-planet ${locked ? 'locked' : ''} ${home ? 'home' : ''}" data-id="${p.id}">
    ${visited ? `<circle class="ring" cx="${x}" cy="${y}" r="${r + 8}" fill="none" stroke="#f2d98a" stroke-width="2.5"/>` : ''}
    <circle class="body" cx="${x}" cy="${y}" r="${r}" fill="${c}"/>
    <path d="M${x} ${y - r} A${r} ${r} 0 0 1 ${x} ${y + r} Z" fill="rgba(30,15,60,0.2)"/>
    ${p.decor ? p.decor(p) : ''}
    <text class="map-label" x="${x}" y="${y + r + 22}" text-anchor="middle">${p.name}${visited ? ' ✓' : ''}${locked ? ' · locked' : ''}</text>
  </g>`;
}

function starMap() {
  Sky.theme('night'); showHUD(true);
  const allDone = PLANETS.every(p => S.visited[p.id]);
  app.innerHTML = `
    <div class="scene-tag">Scene 3 · Star map</div>
    <p class="map-hint" id="mapHint">${allDone ? 'The geographer told you about Earth. It is waiting for you.' : 'Choose a little planet to visit.'}</p>
    <svg class="map" viewBox="0 0 800 480">
      ${planetIcon(B612, { home: true })}
      ${PLANETS.map(p => planetIcon(p, { visited: !!S.visited[p.id] })).join('')}
      ${planetIcon(EARTH, { locked: !allDone })}
      <g id="traveller" style="transform: translate(${placePos(S.pos)})">${princeFig(0, 0, 0.55)}</g>
    </svg>`;

  let travelling = false;
  const hint = msg => { $('mapHint').textContent = msg; };
  const travel = async (id, sceneFn) => {
    if (travelling) return;
    travelling = true;
    $('traveller').style.transform = `translate(${placePos(id)})`;   // the prince glides there
    Sound.bell(659.3);
    await wait(1600);
    S.pos = id;
    go(sceneFn);
  };

  app.querySelectorAll('.map-planet').forEach(g => g.addEventListener('click', () => {
    const id = g.dataset.id;
    if (id === 'b612') return hint('Your rose is there, under her globe. You can only go forward now.');
    if (id === 'earth') {
      if (!allDone) return hint('Earth is locked. Visit every little planet first.');
      return travel('earth', snakeScene);
    }
    if (S.visited[id]) return hint('You have already visited that planet.');
    const p = planet(id);
    travel(id, () => p.run(p));
  }));
}


/* =========================================================
   PART 8 — SCENES 4–10: THE PLANETS
   Each one: short dialogue → small interaction → a choice.
   ========================================================= */

/* ---------- Scene 4: The King (power) ---------- */
async function kingScene(p) {
  Sky.theme('night');
  app.innerHTML = planetStage(p.tag, p.c, `
    ${princeFig(320, 270, 1.15, 0, 'me')}
    ${adultFig(490, 270, '#8f6fc4', {
      s: 1.25, id: 'king',
      body: '<path d="M-24 0 L-17 -9 L17 -9 L24 0 Z" fill="#f3efe6"/><path d="M18 0 L46 6 L-20 6 Z" fill="#7458a8"/>',
      head: '<path d="M-9 -61 L-9 -72 L-4.5 -66 L0 -74 L4.5 -66 L9 -72 L9 -61 Z" fill="#f2c94c"/>',
    })}`);

  await say('King', 'Ah! Here is a subject. Come closer, so that I can see you better.');
  for (const cmd of ['I command you to yawn!', 'I command you to stop yawning!', 'I command you to… sit down!']) {
    await say('King', cmd, 'Obey');
    restartAnim($('me'), 'hop'); Sound.bell(587.3);
  }
  const heart = await choose(p, 'The king is already thinking of a new command.', 'Ask: "What do you rule over?"', 'Obey every command');
  if (heart) {
    await say('King', 'Over everything. My planet, the other planets, and all the stars.');
    await say('You', 'And the stars obey you? Then please — order the sun to set.');
    await say('King', 'I shall. But only when the conditions are right. One must only ask of people what they are able to give.');
    await leavePlanet(p, 'A king who only orders what would happen anyway. You smile, bow, and slip away.');
  } else {
    restartAnim($('king'), 'bow');
    await say('King', 'Excellent! I make you my Minister of Justice.');
    await leavePlanet(p, 'You obey, and obey, and obey. There is no one here to judge except an old rat… and yourself.');
  }
}

/* ---------- Scene 5: The Vain Man (vanity) ---------- */
async function vainScene(p) {
  Sky.theme('night');
  app.innerHTML = planetStage(p.tag, p.c, `
    ${princeFig(320, 270, 1.15, 0, 'me')}
    ${adultFig(490, 270, '#e58fb0', {
      id: 'vain',
      head: '<rect x="-10" y="-82" width="20" height="20" fill="#3e3550"/><rect x="-15" y="-64" width="30" height="4" rx="2" fill="#3e3550"/><rect x="-10" y="-69" width="20" height="3" fill="#f2c94c"/>',
    })}`);

  await say('Vain man', 'Ah! Here comes an admirer! Clap your hands, one against the other.', 'Clap?');
  $('box').innerHTML = `<p class="line"><span class="narration" id="vainLine">Click "Clap".</span></p>
    <div class="actions"><button class="btn gold" id="clapBtn">Clap</button></div>`;
  const reactions = ['He raises his hat and bows modestly.', 'He bows again. "Again!"', 'He tips his hat. "Again! Again!"', '"Louder! Admire me more!"'];
  await new Promise(res => {
    let n = 0;
    $('clapBtn').onclick = () => {
      restartAnim($('vain'), 'bow'); Sound.bell(523.3 + n * 90);
      $('vainLine').textContent = reactions[Math.min(n, reactions.length - 1)];
      n++;
      if (n === 4) later(res, 1000);
    };
  });
  const heart = await choose(p, 'He holds out his hat, waiting for more applause.', 'Stop clapping and leave', 'Keep clapping');
  if (heart) {
    await say('You', 'What does "admire" really mean?');
    await say('Vain man', 'It means that you think I am the handsomest, best-dressed, richest and cleverest man on this planet.');
    await say('You', 'But you are the only man on this planet!');
    await leavePlanet(p, `He doesn't even notice you go. Grown-ups are very strange, you think.`);
  } else {
    $('vain').classList.add('bowing');
    await leavePlanet(p, 'You clap until your hands hurt. He hears nothing but praise — and never really sees you.');
  }
}

/* ---------- Scene 6: The Drinker (addiction) ---------- */
async function drinkerScene(p) {
  Sky.theme('night');
  const bottles = [0, 1, 2, 3].map(i => `<rect x="${528 + i * 9}" y="${232 - (i % 2) * 4}" width="6" height="${18 + (i % 2) * 4}" rx="2" fill="${i % 2 ? '#5f8f8a' : '#9cc8c1'}"/>`).join('');
  const words = ['drink', 'forget', 'shame'];
  const loopWords = words.map((w, i) => {
    const a = i * (Math.PI * 2 / 3) - Math.PI / 2;
    return `<text class="loop-word" id="lw${i}" x="${(Math.cos(a) * 80).toFixed(0)}" y="${(Math.sin(a) * 70 + 6).toFixed(0)}" text-anchor="middle">${w}</text>`;
  }).join('');
  app.innerHTML = planetStage(p.tag, p.c, `
    ${princeFig(310, 270, 1.15, 0, 'me')}
    <rect x="518" y="252" width="60" height="6" fill="#6b5a6e"/><rect x="545" y="258" width="6" height="14" fill="#6b5a6e"/>
    ${bottles}
    ${adultFig(480, 272, '#78b4b8', { s: 1.05, id: 'drinker' })}
    <g id="loop" class="loop" transform="translate(400 120)">
      <ellipse rx="80" ry="70" fill="none" stroke="rgba(255,255,255,0.25)" stroke-dasharray="4 7"/>
      ${loopWords}
    </g>`);
  $('drinkerHead').classList.add('look-down');

  await say('You', 'What are you doing there?');
  await say('Drinker', `I'm drinking.`);
  await say('You', 'Why are you drinking?');
  await say('Drinker', 'To forget.');
  await say('You', 'To forget what?');
  await say('Drinker', `To forget that I'm ashamed.`);
  await say('You', 'Ashamed of what?');
  await say('Drinker', 'Ashamed of drinking!');

  $('loop').classList.add('show');
  let w = 0;
  const loopTimer = every(() => {
    words.forEach((_, i) => $('lw' + i).classList.toggle('now', i === w % 3));
    w++;
  }, 1100);

  await say('', 'He goes round and round the same little circle.');
  const heart = await choose(p, 'He reaches for the bottle again.', 'Say "I\'m sorry" and leave sadly', 'Pour him another drink');
  if (heart) {
    clearInterval(loopTimer);
    await leavePlanet(p, `"I'm sorry," you whisper. He doesn't answer. You leave, puzzled and sad. Grown-ups are very, very strange.`);
  } else {
    clearInterval(loopTimer);
    every(() => { words.forEach((_, i) => $('lw' + i).classList.toggle('now', i === w % 3)); w++; }, 380);
    await leavePlanet(p, 'You pour another glass. The circle turns faster: drink, forget, shame, drink…');
  }
}

/* ---------- Scene 7: The Businessman (greed) ---------- */
async function businessScene(p) {
  Sky.theme('night');
  app.innerHTML = planetStage(p.tag, p.c, `
    ${princeFig(300, 272, 1.15, 0, 'me')}
    <text id="counter" class="counter" x="400" y="95" text-anchor="middle">501,622,731</text>
    ${adultFig(470, 268, '#5d6a8f', { s: 1.1, id: 'biz', head: '<rect x="-7" y="-57" width="14" height="3" fill="#2f3550"/>' })}
    <rect x="490" y="236" width="80" height="34" fill="#8a6e5a"/><rect x="530" y="236" width="40" height="34" fill="#735a49"/>
    <rect x="498" y="228" width="22" height="8" fill="#fbf6ea"/><rect x="526" y="224" width="22" height="12" fill="#fbf6ea"/>`);
  $('bizHead').classList.add('look-down');

  let total = 501622731, speed = 1;
  every(() => { total += speed * (1 + Math.floor(Math.random() * 3)); $('counter').textContent = total.toLocaleString('en-US'); }, 90);

  await say('Businessman', `Three and two make five. Five and seven, twelve… I'm busy! I am a serious man.`);
  await say('You', 'Five hundred million what?');
  await say('Businessman', 'Stars! Those little golden things that make lazy people dream. I own them. I count them, and I count them again.');
  const heart = await choose(p, 'The numbers keep rising.', 'Ask: "What use are the stars to you?"', 'Help him count');
  if (heart) {
    speed = 0;
    await say('Businessman', 'Owning them makes me rich. And being rich lets me buy more stars.');
    await say('You', 'I own a flower, and I water her every day. I own three volcanoes, and I sweep them every week. I am useful to them. You are of no use to your stars.');
    await leavePlanet(p, 'He opens his mouth, but can find nothing to say. The counter stops.');
  } else {
    speed = 40;
    await leavePlanet(p, 'You count with him: faster, and faster. The stars go on shining without noticing either of you.');
  }
}

/* ---------- Scene 8: The Lamplighter (duty) — SPACE rhythm game ---------- */
async function lampScene(p) {
  Sky.theme('night');
  app.innerHTML = planetStage(p.tag, p.c, `
    <g id="lamp" class="lamp">
      <circle class="halo" cx="400" cy="150" r="44"/>
      <rect x="397" y="165" width="6" height="98" fill="#d9d3e6"/>
      <rect x="388" y="162" width="24" height="7" rx="2" fill="#bfb6d1"/>
      <circle class="light" cx="400" cy="150" r="15"/>
    </g>
    ${princeFig(320, 270, 1.15, 0, 'me')}
    ${adultFig(470, 268, '#a5795c', { s: 1.1, id: 'lamplighter', head: '<path d="M-10 -58 Q0 -70 10 -58 Z" fill="#4e5a7a"/>' })}
    <line x1="482" y1="230" x2="402" y2="152" stroke="#8a6e5a" stroke-width="3"/>`);

  await say('Lamplighter', 'Good morning.');
  await say('You', 'Good morning. Why did you just put out your lamp?');
  await say('Lamplighter', 'Those are the orders. Good evening. (He lights it again.)');
  await say('Lamplighter', `My planet turns faster every year, but the orders haven't changed. Now it turns once a minute, and I never get to rest.`, 'Help him');

  const result = await lampGame();
  applyChoice(p, result.finished);
  if (result.finished) {
    await say('', `You kept ${result.hits} of 10 beats with him. He is the only grown-up who looks after something other than himself.`);
    await leavePlanet(p, 'You could have been friends. But his planet is too small for two.');
  } else {
    await leavePlanet(p, 'You walk away. Behind you, the lamp goes on and off, on and off — alone.');
  }
}

function lampGame() {
  return new Promise(resolve => {
    $('box').innerHTML = `
      <p class="line"><b>Lamplighter:</b> "Orders are orders. Good morning… Good evening."</p>
      <p class="small">Press SPACE (or the button) when the bar reaches the dashed zone. The planet spins faster every round.</p>
      <div class="lamp-row">
        <button class="btn gold" id="lampBtn">Light the lamp (SPACE)</button>
        <div class="bar"><div class="zone"></div><div class="fill" id="fill"></div></div>
        <span id="rhythm">in rhythm: 0/10</span>
      </div>
      <div class="actions"><button class="btn ghost" id="walkBtn">Walk away</button></div>`;

    const my = sceneToken, lamp = $('lamp'), fill = $('fill'), world = $('world');
    let cycle = 0, hits = 0, locked = false, period = 1700, start = performance.now(), last = start, angle = 0, running = true;

    const press = () => {
      if (!running || locked) return;
      locked = true;
      const t = (performance.now() - start) / period;
      if (t >= 0.78) { hits++; lamp.classList.toggle('on'); fill.classList.add('hit'); Sound.bell(lamp.classList.contains('on') ? 880 : 659.3); }
      else { restartAnim(lamp, 'flicker'); fill.classList.add('miss'); Sound.low(); }
      $('rhythm').textContent = `in rhythm: ${hits}/10`;
    };
    listen(document, 'keydown', e => { if (e.code === 'Space') { e.preventDefault(); press(); } });
    $('lampBtn').onclick = e => { e.currentTarget.blur(); press(); };
    $('walkBtn').onclick = () => { running = false; resolve({ finished: false, hits }); };

    const loop = now => {
      if (!running || my !== sceneToken) return;
      angle += (now - last) / (period * 4) * 360;      // the planet spins with the rhythm
      last = now;
      world.setAttribute('transform', `rotate(${angle.toFixed(2)} 400 640)`);
      let t = (now - start) / period;
      if (t >= 1) {
        if (!locked) restartAnim(lamp, 'flicker');       // missed beat
        cycle++;
        if (cycle >= 10) { running = false; resolve({ finished: true, hits }); return; }
        start = now; t = 0; locked = false;
        period = Math.max(800, period * 0.92);          // faster every round
        fill.classList.remove('hit', 'miss');
      }
      fill.style.width = (t * 100) + '%';
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
}

/* ---------- Scene 9: The Geographer (dry knowledge) — the turning point ---------- */
async function geoScene(p) {
  Sky.theme('night');
  app.innerHTML = planetStage(p.tag, p.c, `
    ${princeFig(310, 270, 1.15, 0, 'me')}
    ${adultFig(460, 268, '#7d8aa8', {
      s: 1.15, id: 'geo',
      head: '<circle cx="-4" cy="-53" r="3.5" fill="none" stroke="#3e3550" stroke-width="1.2"/><circle cx="4" cy="-53" r="3.5" fill="none" stroke="#3e3550" stroke-width="1.2"/><path d="M-8 -46 Q0 -36 8 -46 Z" fill="#e8e4ea"/>',
    })}
    <g id="book">
      <path d="M500 232 L545 226 L545 256 L500 262Z" fill="#fbf6ea"/>
      <path d="M545 226 L590 232 L590 262 L545 256Z" fill="#efe6d2"/>
      <g id="writing"></g>
    </g>`);
  const scribble = (n) => {
    const y = 236 + n * 7;
    $('writing').insertAdjacentHTML('beforeend', `<path class="scribble" d="M553 ${y} q5 -3 10 0 t10 0 t10 0" stroke="#5a5470" stroke-width="1.2" fill="none"/>`);
  };

  await say('Geographer', 'Ah! An explorer!');
  await say('You', 'What is that big book? What do you do?');
  await say('Geographer', 'I am a geographer: a scholar who knows where all the seas, rivers, towns, mountains and deserts are.');
  await say('You', 'Are there oceans on your planet?');
  await say('Geographer', 'I could not tell you. I am not an explorer — I never leave my desk. But you are an explorer! Describe your planet to me.');
  await ask('What do you tell him?', ['"There are three volcanoes."']);
  scribble(0); scribble(1); Sound.bell(659.3);
  await say('Geographer', 'Volcanoes. Good — I shall write them down.');
  await ask('Anything else?', ['"And there is a flower."']);
  await say('Geographer', 'We do not record flowers.');
  await say('You', `Why not? She is the prettiest thing on my planet!`);
  await say('Geographer', 'Because flowers are ephemeral.');
  await say('You', `What does "ephemeral" mean?`);
  await say('Geographer', 'It means "likely to disappear soon."');

  changeRose(-1); Sound.low();     // the rose meter loses a petal (this always happens)
  await say('You (to yourself)', 'She only has four thorns… and I left her alone.');
  await say('Geographer', 'Go and visit the planet Earth. It has a good reputation.');
  await leavePlanet(p, 'You leave, thinking of your flower.');
}

/* ---------- Scene 10: The Scroller (your own modern grown-up) ---------- */
async function scrollerScene(p) {
  Sky.theme('night');
  const defs = `<defs><radialGradient id="screenGlow"><stop offset="0" stop-color="#bfe6ff" stop-opacity="0.75"/><stop offset="1" stop-color="#bfe6ff" stop-opacity="0"/></radialGradient></defs>`;
  app.innerHTML = planetStage(p.tag, p.c, `
    ${defs}
    ${princeFig(300, 272, 1.15, 0, 'me')}
    ${adultFig(470, 270, '#5f6a99', {
      s: 1.15, id: 'scroller',
      head: '<circle class="phone-glow" cx="6" cy="-52" r="16" fill="url(#screenGlow)"/><rect x="9" y="-52" width="8" height="13" rx="1.5" fill="#dff1ff" class="phone-glow"/>',
    })}`,
    `<div class="feed" id="feed"><div class="feed-count" id="followers">9,996 followers</div></div>`,
    `<circle id="sun" cx="640" cy="90" r="28" fill="#ffb36b" opacity="0"/>`);
  $('scrollerHead').classList.add('look-down');

  const msgs = ['♥ someone liked your photo', '+3 new followers', '💬 you were mentioned', '🔥 trending near you', '👁 200 views on your story', '♥ 12 new likes', '↻ your post was shared'];
  let followers = 9996;
  every(() => {
    const d = document.createElement('div');
    d.className = 'notif';
    d.textContent = msgs[Math.floor(Math.random() * msgs.length)];
    const feed = $('feed');
    feed.insertBefore(d, feed.children[1] || null);
    while (feed.children.length > 5) feed.lastChild.remove();
    if (followers < 9999 && Math.random() < 0.4) followers++;     // always almost there…
    $('followers').textContent = `${followers.toLocaleString('en-US')} followers`;
  }, 900);

  await say('The Scroller', `Shh. Don't block the light. I'm almost at ten thousand.`);
  await say('You', 'Ten thousand what?');
  await say('The Scroller', 'Followers. People who look at me. When I have ten thousand, I will finally be someone.');
  await say('', 'His thumb keeps moving. He has never once looked up.');
  const heart = await choose(p, 'Behind him, the sun is starting to go down.', 'Tap "Look up at the sky"', 'Scroll with him');
  if (heart) {
    cleanup();
    $('feed').style.opacity = '0.25';
    $('scrollerHead').classList.remove('look-down');
    $('scrollerHead').classList.add('look-up');
    Sky.theme('sunset');
    $('sun').classList.add('set');
    await wait(1500);
    await say('The Scroller', 'Oh… Was it always this colour?');
    await say('You', 'On my planet, I can watch the sunset as many times as I like. I just move my chair a few steps.');
    await leavePlanet(p, 'For the first time, he puts the phone down and watches the sun go down.');
  } else {
    await leavePlanet(p, 'You scroll together, side by side. Behind you, the sun sets. Neither of you sees it.');
  }
}


/* =========================================================
   PART 9 — SCENES 11–16: EARTH
   ========================================================= */
const MOUNTAINS = `<path d="M470 280 L570 160 L640 235 L700 185 L800 270 V300 H470Z" fill="#7d6a93" opacity="0.75"/>
                   <path d="M570 160 L640 235 L600 235Z" fill="#6a5880" opacity="0.75"/>`;

/* ---------- Scene 11: The snake and the echo ---------- */
async function snakeScene() {
  Sky.theme('desert'); showHUD(true);
  app.innerHTML = plainStage('Scene 11 · Earth: the snake and the desert', `
    ${MOUNTAINS}
    ${DUNES}
    ${princeFig(290, 300, 1.2, 0, 'me')}
    <g transform="translate(450 305)"><g id="snake" class="snake-in">
      <ellipse rx="24" ry="7" fill="none" stroke="#e8c547" stroke-width="5"/>
      <ellipse cy="-7" rx="16" ry="5" fill="none" stroke="#e8c547" stroke-width="5"/>
      <path d="M6 -12 Q14 -24 4 -32" stroke="#e8c547" stroke-width="5" fill="none" stroke-linecap="round"/>
      <circle cx="2" cy="-34" r="5" fill="#e8c547"/><circle cx="0" cy="-35" r="1" fill="#3a3330"/>
    </g></g>
    <g id="echoes"></g>`);

  await say('', 'You land on Earth, in the middle of a desert. There is no one here.');
  await say('Snake', 'Good evening.');
  await say('You', 'Where are the people? It is a little lonely in the desert.');
  await say('Snake', 'It is lonely where people are, too.');
  await say('Snake', 'You are so small, and so far from home. If you ever miss your planet too much… I can help you.');
  $('snake').classList.add('snake-out');
  await say('', 'The snake slides away into the sand. You climb a high mountain and look out at the world.', 'Climb');

  const echo = async (word) => {
    const spots = [[600, 150, 24], [690, 180, 19], [750, 210, 15]];
    spots.forEach(([x, y, size], i) => later(() => {
      const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      t.setAttribute('x', x); t.setAttribute('y', y - (i * 2)); t.setAttribute('font-size', size);
      t.setAttribute('class', 'echo');
      t.textContent = word + '…';
      $('echoes').appendChild(t);
      Sound.bell(784 - i * 120);
    }, i * 900));
    await wait(3300);
  };

  await new Promise(res => {
    $('box').innerHTML = `<p class="line"><span class="narration">Type something and call out to the world:</span></p>
      <div class="actions"><input id="echoIn" value="Hello" maxlength="20" style="font: inherit; padding: 7px 10px; border-radius: 6px; border: 1px solid #c9a36a;">
      <button class="btn gold" id="echoBtn">Call out</button></div>`;
    $('echoBtn').onclick = async () => {
      const word = ($('echoIn').value.trim() || 'Hello');
      $('echoBtn').disabled = true;
      await echo(word);
      res();
    };
  });
  await ask('The mountain only repeats what you say.', ['"I\'m lonely…"']);
  $('echoes').innerHTML = '';
  await echo(`I'm lonely`);
  await say('', 'What a strange planet. Dry, sharp, and full of echoes. The people here have no imagination — they only repeat what you say.');
  go(gardenScene);
}

// a field of roses (all exactly like his)
function roseField(cols = 30, rows = 3, width = 1600) {
  let s = '';
  for (let row = 0; row < rows; row++) {
    for (let i = 0; i < cols; i++) {
      const x = 10 + i * (width / cols) + ((i * 37 + row * 11) % 17);
      const y = 262 + row * 46 + ((i * 13) % 9);
      s += `<g transform="translate(${x} ${y}) scale(${1.1 + row * 0.35})">${roseSVG(4)}</g>`;
    }
  }
  return s;
}

/* ---------- Scene 12: The rose garden ---------- */
async function gardenScene() {
  Sky.theme('garden'); showHUD(true);
  app.innerHTML = plainStage('Scene 12 · The rose garden', `
    <rect x="0" y="240" width="800" height="140" fill="#7fa882"/>
    <g class="pan roses">${roseField()}</g>
    <g id="meWrap">${princeFig(160, 360, 1.3)}</g>
    <g id="tears" opacity="0">
      <circle class="tear" cx="150" cy="330" r="2.5" fill="#9fd3ff"/><circle class="tear t2" cx="146" cy="334" r="2" fill="#9fd3ff"/>
    </g>`);

  await say('', 'You walk for a long time, until you come to a garden full of roses.');
  await say('', 'Thousands of them. Every one exactly like your flower.');
  changeRose(-2); Sound.low();
  await say('You (to yourself)', `I thought I was rich, with a flower that was the only one in the whole universe… My rose isn't special. She's just an ordinary rose.`);
  $('meWrap').classList.add('lie');
  await wait(1400);
  $('tears').setAttribute('opacity', '1');
  await say('', 'And the little prince lay down in the grass and cried.');
  go(foxScene);
}

/* ---------- Scene 13: The fox (the main mini-game) ---------- */
function wheatField() {
  let s = '';
  for (let i = 0; i < 70; i++) {
    const x = i * 11.5 + ((i * 7) % 6), h = 55 + ((i * 29) % 35);
    s += `<g class="stalk" style="animation-delay:-${(i % 8) * 0.5}s"><path d="M${x} 380 L${x} ${380 - h}" stroke="#c8a96a" stroke-width="2"/><ellipse cx="${x}" cy="${374 - h}" rx="3.2" ry="8" fill="#d9b56f"/></g>`;
  }
  return s;
}
const FOX_SVG = `
  <g id="fox" class="fox">
    <g id="tail" class="tail"><path d="M14 -12 Q42 -18 48 -38 Q32 -30 12 -20Z" fill="#e08a4a"/><path d="M42 -30 Q48 -38 48 -38 Q40 -32 38 -30Z" fill="#fff6ea"/></g>
    <rect x="-12" y="-6" width="4" height="10" fill="#c46f38"/><rect x="6" y="-6" width="4" height="10" fill="#c46f38"/>
    <ellipse cx="0" cy="-12" rx="19" ry="10" fill="#e8964f"/>
    <circle cx="-16" cy="-22" r="9" fill="#e8964f"/>
    <path d="M-20 -26 L-36 -18 L-20 -14 Z" fill="#e8964f"/>
    <path d="M-22 -18 L-36 -18 L-22 -13 Z" fill="#fff6ea"/>
    <circle cx="-36" cy="-18" r="1.8" fill="#3a3330"/>
    <path d="M-21 -28 L-20 -42 L-13 -30 Z" fill="#e8964f"/><path d="M-13 -30 L-8 -42 L-6 -27 Z" fill="#d97f3e"/>
    <circle cx="-20" cy="-23" r="1.3" fill="#3a3330"/>
  </g>`;

async function foxScene() {
  Sky.theme('wheat'); showHUD(true);
  let ticks = '';
  for (let h = 1; h <= 12; h++) {
    const a = h * 30 * Math.PI / 180;
    ticks += `<circle cx="${(Math.sin(a) * 22).toFixed(1)}" cy="${(-Math.cos(a) * 22).toFixed(1)}" r="${h === 4 ? 3.2 : 1.4}" fill="${h === 4 ? '#e0a020' : '#7a6a5a'}"/>`;
  }
  app.innerHTML = plainStage('Scene 13 · The fox', `
    <rect x="0" y="300" width="800" height="80" fill="#d8b277"/>
    <rect x="652" y="200" width="16" height="110" fill="#7a5a4a"/>
    <circle cx="660" cy="185" r="55" fill="#6f9f78"/><circle cx="625" cy="205" r="34" fill="#7fb085"/><circle cx="695" cy="208" r="34" fill="#5f8f68"/>
    <circle cx="640" cy="180" r="4" fill="#d9534f"/><circle cx="680" cy="200" r="4" fill="#d9534f"/><circle cx="655" cy="215" r="4" fill="#d9534f"/>
    <g id="wheat" class="wheat">${wheatField()}</g>
    <g id="foxPos" style="transform: translate(610px, 340px)">${FOX_SVG}</g>
    <g id="mePos" style="transform: translate(170px, 345px)">${princeFig(0, 0, 1.2)}</g>
    <g transform="translate(740 55)">
      <circle r="30" fill="#fbf3df" stroke="#c9a36a" stroke-width="2"/>${ticks}
      <g id="hand"><line x1="0" y1="0" x2="0" y2="-19" stroke="#3a3330" stroke-width="3" stroke-linecap="round"/></g>
      <circle r="3" fill="#3a3330"/>
      <text id="clockLabel" class="clock-label" y="46" text-anchor="middle" fill="#fbf3df">1 o'clock</text>
    </g>`);

  await say('Fox', 'Good morning.');
  await say('You', 'Who are you? Come and play with me. I am so sad.');
  await say('Fox', 'I cannot play with you. I am not tamed.');
  await say('You', 'What does "tame" mean?');
  await say('Fox', 'It means to make ties. If you tame me, we will need each other. You will be unique to me in all the world.');
  await say('Fox', 'Be patient. Come back at the same hour every day — four o\'clock. Sit a little closer each time, and say nothing.', 'Start');

  // the clock ticks round; you must sit when it says 4
  let hour = 1;
  every(() => {
    hour = hour % 12 + 1;
    $('hand').setAttribute('transform', `rotate(${hour * 30})`);
    $('clockLabel').textContent = `${hour} o'clock`;
  }, 750);

  await new Promise(resolve => {
    let progress = 0, day = 1;
    const meX = () => 170 + progress * 85;
    const render = msg => {
      $('box').innerHTML = `<p class="line"><b>Day ${day} of 4</b> · <span>${msg}</span></p>
        <div class="actions"><button class="btn gold" id="sitBtn">Sit a little closer</button><button class="btn" id="talkBtn">Talk</button></div>`;
      $('sitBtn').onclick = sit;
      $('talkBtn').onclick = talk;
    };
    const sit = () => {
      if (hour === 4) {
        progress++; day++;
        $('mePos').style.transform = `translate(${meX()}px, 345px)`;
        restartAnim($('tail'), 'wag'); Sound.bell(659.3 + progress * 110);
        if (progress === 4) { resolve(); return; }
        render('You sit a little closer. The fox watches you from the corner of his eye.');
      } else {
        S.foxMistakes++;
        restartAnim($('fox'), 'unsettled'); Sound.low();
        render(`It's ${hour} o'clock, not four. The fox is unsettled — he didn't know when to get his heart ready. Rituals matter.`);
      }
    };
    const talk = () => {
      S.foxMistakes++;
      progress = Math.max(0, progress - 1);
      $('mePos').style.transform = `translate(${meX()}px, 345px)`;
      restartAnim($('fox'), 'unsettled'); Sound.low();
      render('The fox runs back a step. "Language causes misunderstandings."');
    };
    render('Watch the clock in the corner. Click "Sit a little closer" at four o\'clock.');
  });

  cleanup();
  $('wheat').classList.add('gold');            // the wheat turns golden
  Sky.theme('sunset');
  restartAnim($('tail'), 'wag');
  changeRose(S.foxMistakes === 0 ? 3 : 2);     // the rose blooms back up
  await say('', 'The fox is tamed. The wheat fields glow gold — from now on, they will always remind him of you.');
  await say('Fox', 'Here is my secret. It is very simple: what matters is invisible to the eyes.');
  await say('Fox', `It's the time you spent on your rose that makes her so important.`);
  await say('Fox', 'You become responsible, forever, for what you have tamed. You are responsible for your rose.');
  go(backToRosesScene);
}

/* ---------- Scene 14: Back to the roses ---------- */
async function backToRosesScene() {
  Sky.theme('garden'); showHUD(true);
  app.innerHTML = plainStage('Scene 14 · Back to the roses', `
    <rect x="0" y="240" width="800" height="140" fill="#7fa882"/>
    <g id="roses" class="roses">${roseField(16, 3, 800)}</g>
    ${princeFig(400, 372, 1.4)}`);

  await say('', 'You go back to see the roses.');
  await ask('What do you tell them?', [`"You're not like my rose."`]);
  $('roses').classList.add('quiet');
  await say('You', 'You are beautiful, but you are empty. No one has tamed you, and you have tamed no one.');
  await say('You', 'My one rose matters more than all of you, because she is the one I watered. The one I put under the globe. The one I listened to.');
  await say('', 'The roses say nothing at all.');
  go(wellScene);
}

/* ---------- Scene 15: The well ---------- */
async function wellScene() {
  Sky.theme('desert'); showHUD(true);
  app.innerHTML = plainStage('Scene 15 · The well', `
    ${DUNES}
    ${adultFig(250, 300, '#9a7a5e', { s: 1.25, head: '<path d="M-10 -58 Q0 -68 10 -58 L12 -55 L-12 -55Z" fill="#6b5a4a"/>' })}
    ${princeFig(320, 302, 1.15)}
    <rect x="462" y="120" width="8" height="125" fill="#8a7458"/><rect x="570" y="120" width="8" height="125" fill="#8a7458"/>
    <rect x="458" y="118" width="124" height="7" fill="#7a6448"/>
    <ellipse cx="520" cy="240" rx="52" ry="11" fill="#3e3550"/>
    <line id="rope" x1="520" y1="130" x2="520" y2="300" stroke="#e0d2b0" stroke-width="2"/>
    <g id="bucket" transform="translate(520 300)">
      <path d="M-12 0 L-9 18 L9 18 L12 0 Z" fill="#8a6a55"/><ellipse rx="12" ry="3" fill="#5d4a3e"/>
      <g id="water" opacity="0"><ellipse cy="1" rx="10" ry="2.4" fill="#9fd3ff"/>
        <circle class="sparkle-dot" cx="-6" cy="-6" r="2" fill="#fff"/><circle class="sparkle-dot" cx="5" cy="-9" r="1.6" fill="#fff" style="animation-delay:.4s"/><circle class="sparkle-dot" cx="0" cy="-14" r="1.4" fill="#fff" style="animation-delay:.8s"/></g>
    </g>
    <path d="M468 240 L468 330 L572 330 L572 240 A52 11 0 0 1 468 240 Z" fill="#9b8fae"/>
    <path d="M520 251 L520 330 L572 330 L572 240 A52 11 0 0 1 520 251 Z" fill="#857a99"/>
    <path d="M468 265 H572 M468 290 H572 M468 315 H572" stroke="#6f6585" stroke-width="1.5"/>
    <g id="pulley"><circle cx="520" cy="130" r="12" fill="#c9b48f" stroke="#7a6a50" stroke-width="3"/><line x1="520" y1="120" x2="520" y2="140" stroke="#7a6a50" stroke-width="2"/></g>
    <circle id="grip" class="grip" cx="520" cy="272" r="11"/>`);

  await say('Pilot', 'We have walked all night. I am so thirsty.');
  await say('', 'At daybreak, you find a well — a real one, with a rope, a bucket and a pulley.');

  await new Promise(resolve => {
    $('box').innerHTML = `<p class="line"><span class="narration">Drag the golden handle up to pull the rope (or press the button).</span></p>
      <div class="actions"><button class="btn" id="pullBtn">Pull</button></div>`;
    const svg = $('stageSvg'), grip = $('grip');
    let progress = 0, dragging = false, lastY = 0, lastSqueak = 0, finished = false;
    const svgY = e => { const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; return pt.matrixTransform(svg.getScreenCTM().inverse()).y; };
    const setProgress = v => {
      if (finished) return;
      progress = Math.max(0, Math.min(1, v));
      const by = 300 - progress * 150;
      $('bucket').setAttribute('transform', `translate(520 ${by})`);
      $('rope').setAttribute('y2', by);
      grip.setAttribute('cy', by - 28);
      $('pulley').setAttribute('transform', `rotate(${progress * 720} 520 130)`);
      const now = performance.now();
      if (now - lastSqueak > 150) { Sound.squeak(); lastSqueak = now; }
      if (progress >= 1) { finished = true; $('water').setAttribute('opacity', '1'); Sound.bell(1046.5); later(() => Sound.bell(1318.5), 300); resolve(); }
    };
    grip.addEventListener('pointerdown', e => { dragging = true; lastY = svgY(e); grip.setPointerCapture(e.pointerId); });
    grip.addEventListener('pointermove', e => { if (!dragging) return; const y = svgY(e); setProgress(progress + (lastY - y) / 150); lastY = y; });
    grip.addEventListener('pointerup', () => { dragging = false; });
    $('pullBtn').onclick = () => setProgress(progress + 0.2);
  });

  await wait(800);
  await say('You', 'What makes the desert beautiful is that somewhere it hides a well.');
  await say('Pilot', 'Yes. A house, the stars, the desert — what makes them beautiful cannot be seen.');
  go(choiceScene);
}

/* ---------- Scene 16: The choice ---------- */
async function choiceScene() {
  Sky.theme('night'); showHUD(true);
  app.innerHTML = plainStage('Scene 16 · The choice', `
    ${DUNES}
    <g class="my-star"><path d="M400 50 l6 14 l15 1 l-12 9 l4 15 l-13 -8 l-13 8 l4 -15 l-12 -9 l15 -1z" fill="#f7dc8a"/></g>
    ${princeFig(400, 292, 1.3)}`);

  await say('', 'A year has passed since you fell to Earth. Tonight, your own star is right above you.');
  const i = await ask('Go back to your rose?', ['Yes', 'Stay']);
  S.choice = i === 0 ? 'yes' : 'stay';
  if (S.choice === 'yes') await say('You', 'I am responsible for my rose. She is so weak, and she only has four thorns. I have to go home.');
  else await say('', 'You stay. Your star moves slowly across the sky… and away.');

  // decide the ending
  const level = roseLevel();
  if (S.choice === 'stay' || level <= 2) go(endingC);
  else if (level >= 5) go(endingA1);
  else go(endingB1);
}


/* =========================================================
   PART 10 — SCENES 17–18: ENDINGS + CREDITS
   ========================================================= */
const GLOW_DEFS = `<defs><radialGradient id="lightGrad"><stop offset="0" stop-color="#fff6d8"/><stop offset="1" stop-color="#fff6d8" stop-opacity="0"/></radialGradient></defs>`;

// The prince fades into light (used by endings A and B)
async function fadeIntoLight(tag, nextFn, line) {
  Sky.theme('night'); showHUD(false);
  app.innerHTML = plainStage(tag, `
    ${GLOW_DEFS}${DUNES}
    <g id="princeWrap">${princeFig(400, 292, 1.3)}</g>
    <circle id="glow" class="glow-bloom" cx="400" cy="265" r="14" fill="url(#lightGrad)"/>`);
  await say('You', line);
  $('glow').classList.add('big');
  $('princeWrap').classList.add('vanish');
  Sound.bell(784); later(() => Sound.bell(1046.5), 700); later(() => Sound.bell(1318.5), 1400);
  await wait(3800);
  go(nextFn);
}

/* ---------- Ending A: Full bloom ---------- */
function endingA1() {
  fadeIntoLight('Ending · Full bloom', endingA2, 'Goodbye. When you look at the sky at night, I will be on one of the stars, laughing.');
}
async function endingA2() {
  Sky.theme('dawn'); showHUD(false);
  app.innerHTML = plainStage('Ending · Home', `
    <circle cx="400" cy="255" r="115" fill="#e9a37f"/>
    <path d="M400 140 A115 115 0 0 1 400 370 Z" fill="rgba(40,20,60,0.14)"/>
    ${onPlanet(-70, volcanoSVG)}${onPlanet(-52, volcanoSVG)}
    ${onPlanet(24, `<g transform="scale(1.5)">${roseSVG(5)}</g><g transform="scale(1.15)">${globeSVG()}</g>`)}
    ${onPlanet(-22, `<rect x="-17" y="-22" width="34" height="22" fill="#fbf3df" stroke="#3a3330" stroke-width="1.5"/>
       <circle cx="-7" cy="-13" r="1.6" fill="#3a3330"/><circle cx="3" cy="-9" r="1.6" fill="#3a3330"/><circle cx="9" cy="-15" r="1.6" fill="#3a3330"/>
       <path d="M-12 -22 q4 -8 10 0" stroke="#8a6a55" stroke-width="2" fill="none"/>`)}
    ${onPlanet(48, princeFig(0, 2, 1))}`);
  await say('', 'Far away, on asteroid B 612, a rose in full bloom waits under her glass globe.');
  await say('', 'The sheep sleeps in its box, with its muzzle on. And the little prince is home, beside her.', 'Look up');
  go(() => endingSky('A'));
}

/* ---------- Ending B: Half bloom ---------- */
function endingB1() {
  fadeIntoLight('Ending · Half bloom', () => endingSky('B'), 'I am going home now. Look for me in the stars.');
}

// The laughing night sky (A and B)
function endingSky(kind) {
  Sky.theme('night'); showHUD(false);
  const earned = PLANETS.filter(p => p.id !== 'geo').map(p => !!S.stars[p.id]);
  let list = kind === 'A'
    ? earned.filter(Boolean).map((e, i) => ({ earned: true, twist: i === 0 }))   // only your stars, and one flickers
    : earned.map(e => ({ earned: e }));                                          // some laugh, the rest stay grey
  if (!list.length) list = [{ earned: false }];
  Sky.laugh(list).forEach((L, i) => { if (L.earned) later(() => Sound.bell(), 900 + i * 1000); });

  const quote = kind === 'A' ? 'What matters is invisible to the eyes.' : 'Some things are still hidden from you.';
  const delay = 1.5 + list.length;
  app.innerHTML = `
    <div class="ending-card ${kind}">
      <p class="ending-quote fade-in" style="animation-delay:${delay}s">"${quote}"</p>
      <p class="ending-sub fade-in" style="animation-delay:${delay + 1}s">${kind === 'A' ? 'every star you earned is laughing' : `${starCount()} of 6 stars are laughing`} · click a star to hear it</p>
      ${kind === 'A' ? `<p class="twist fade-in" style="animation-delay:${delay + 3}s">Did the sheep eat the rose? Look up… and you will see how everything changes.</p>` : ''}
      <div class="actions center fade-in" style="animation-delay:${delay + 2}s">
        <button class="btn" id="creditsBtn">Credits</button>
        <button class="btn gold" id="againBtn">${kind === 'A' ? 'Play again' : 'Play again?'}</button>
      </div>
    </div>`;
  listen(document, 'click', e => {
    if (e.target.closest('button')) return;
    if (Sky.hitLaugher(e.clientX, e.clientY)) Sound.bell();
  });
  $('creditsBtn').onclick = () => go(creditsScene);
  $('againBtn').onclick = restart;
}

/* ---------- Ending C: Wilted ---------- */
async function endingC() {
  Sky.theme('night'); Sky.clearLaugh(); showHUD(true);
  app.innerHTML = plainStage('Ending · Wilted', `
    ${DUNES}
    <text id="counter" class="counter" x="300" y="150" text-anchor="middle">1</text>
    ${princeFig(300, 300, 1.25)}
    <g transform="translate(680 110)">
      <circle r="34" fill="#b88a7a"/>
      <g transform="translate(0 -32)"><g class="wilt">${roseSVG(2)}</g></g>
    </g>`);
  let n = 1;
  every(() => { n = Math.floor(n * 1.35) + 1; $('counter').textContent = n.toLocaleString('en-US'); }, 220);
  await say('', 'The prince sits and counts the stars, like the businessman. One, two, three… five hundred million.');
  await say('', 'Far away, a rose wilts alone under the sky.');
  $('box').innerHTML = `<p class="line" style="font-size:22px; font-style:italic; text-align:center;">"It's only a hat."</p>
    <div class="actions center"><button class="btn" id="creditsBtn">Credits</button><button class="btn gold" id="againBtn">Look closer?</button></div>`;
  $('creditsBtn').onclick = () => go(creditsScene);
  $('againBtn').onclick = restart;
}

/* ---------- Scene 18: Credits ---------- */
function creditsScene() {
  Sky.theme('night'); Sky.clearLaugh(); showHUD(false);
  app.innerHTML = `
    <div class="credits"><div class="roll">
      <h2>Through the Little Prince's Eyes</h2>
      <p>Based on <i>The Little Prince</i> by Antoine de Saint-Exupéry</p>
      <p>Game design, code and visuals<br><b>Samiha Nowshin</b></p>
      <p>Music and sound effects<br>soft tones generated in code (Web Audio API)<br><span class="small">add any Pixabay / Freesound sources you use here</span></p>
      <p>Made for ENG110: Literature for Life</p>
      <button class="btn gold" id="againBtn">Play again</button>
    </div></div>`;
  $('againBtn').onclick = restart;
}

function restart() {
  resetState();
  Sky.clearLaugh();
  go(titleScene);
}


/* =========================================================
   START THE GAME
   ========================================================= */
titleScene();
