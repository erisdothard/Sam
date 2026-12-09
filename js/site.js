import { createLooper, LAYER_IDS, STEPS, PATTERNS } from './looper.js';
import { SHOWS, SETS, LESSONS, LESSON_NOTES, CREDITS, BOOKING_ENDPOINT } from './content.js';

const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Looper ---------- */
const LABELS = { drums: 'Drum machine', bass: 'Bass', keys: 'Keys', guitar: 'Guitar', synth: 'Synth', sax: 'Alto sax' };
const looper = createLooper();
const tracksEl = $('#tracks');
const stepsEl = $('#steps');
const pads = {};

for (let i = 0; i < STEPS; i++) stepsEl.append(el('span', i % 4 === 0 ? 'beat' : ''));
LAYER_IDS.forEach((id, i) => {
  const b = el('button', 'pad');
  b.type = 'button';
  b.setAttribute('aria-pressed', 'false');
  b.dataset.layer = id;
  b.style.setProperty('--i', i);
  b.innerHTML = `<span class="led" aria-hidden="true"></span><span class="pad-pat" aria-hidden="true"></span><span class="pad-n">0${i + 1}</span><span class="pad-l"></span>`;
  b.querySelector('.pad-l').textContent = LABELS[id];
  const pat = b.querySelector('.pad-pat');
  PATTERNS[id].forEach((v) => {
    const c = el('i', v ? 'hit' : '');
    if (v) c.style.setProperty('--h', `${Math.round(Math.min(1, v) * 100)}%`);
    pat.append(c);
  });
  b.addEventListener('click', () => toggle(id));
  tracksEl.append(b);
  pads[id] = b;
});

function syncPads() {
  const on = looper.active();
  for (const id of LAYER_IDS) pads[id].setAttribute('aria-pressed', String(on.has(id)));
  $('#lcd-layers').textContent = `${on.size} / 6 LAYERS`;
  document.body.classList.toggle('is-playing', on.size > 0);
  if (on.size) startFrames();
}
async function toggle(id) {
  await looper.set(id, pads[id].getAttribute('aria-pressed') !== 'true');
  syncPads();
}
$('#fs-all').addEventListener('click', async () => { await looper.all(); syncPads(); });
$('#fs-stop').addEventListener('click', () => { looper.stop(); syncPads(); });

/* ---------- Ridgeline: Colorado skyline that turns into the waveform ---------- */
const ridge = $('#ridge');
const rctx = ridge.getContext('2d');
let profile = [];
let wave = null;

function buildProfile(n) {
  // Deterministic ridge: layered sines with a few sharp peaks.
  // Ridged noise: sharp summits and saddles, like the Front Range seen from Silver Plume.
  const pts = [];
  const ridgeTerm = (x, f, ph) => (1 - Math.abs(Math.sin(x * f + ph))) ** 2;
  for (let i = 0; i <= n; i++) {
    const x = i / n;
    let y = 0.3
      + 0.42 * ridgeTerm(x, 3.3, 0.4)
      + 0.2 * ridgeTerm(x, 7.9, 1.7)
      + 0.08 * ridgeTerm(x, 19.3, 0.2)
      + 0.025 * Math.sin(x * 83.1 + 1.3);
    y += 0.25 * Math.exp(-((x - 0.72) ** 2) / 0.004); // the big one
    pts.push(Math.min(0.98, Math.max(0.1, y)));
  }
  return pts;
}

function sizeRidge() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const { width, height } = ridge.getBoundingClientRect();
  ridge.width = Math.round(width * dpr);
  ridge.height = Math.round(height * dpr);
  rctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  profile = buildProfile(Math.max(120, Math.round(width / 6)));
  drawRidge();
}

function drawRidge() {
  const { width: w, height: h } = ridge.getBoundingClientRect();
  rctx.clearRect(0, 0, w, h);
  const n = profile.length - 1;
  const an = looper.analyser;
  let amp = null;
  if (an && looper.running && !reduceMotion) {
    if (!wave || wave.length !== an.fftSize) wave = new Uint8Array(an.fftSize);
    an.getByteTimeDomainData(wave);
    amp = wave;
  }
  rctx.beginPath();
  rctx.moveTo(0, h);
  for (let i = 0; i <= n; i++) {
    let y = profile[i];
    if (amp) y += ((amp[Math.floor((i / n) * (amp.length - 1))] - 128) / 128) * 0.35;
    rctx.lineTo((i / n) * w, h - Math.min(1, Math.max(0.05, y)) * h);
  }
  rctx.lineTo(w, h);
  rctx.closePath();
  rctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim() || '#17150f';
  rctx.fill();
}

let framing = false;
function startFrames() {
  if (framing) return;
  framing = true;
  const cells = stepsEl.children;
  let last = -1;
  const frame = () => {
    const p = looper.playhead();
    if (p !== last) {
      if (last >= 0) {
        cells[last].classList.remove('on');
        document.querySelectorAll(`.pad-pat i:nth-child(${last + 1})`).forEach((n) => n.classList.remove('now'));
      }
      if (p >= 0) {
        cells[p].classList.add('on');
        document.querySelectorAll(`.pad-pat i:nth-child(${p + 1})`).forEach((n) => n.classList.add('now'));
        $('#lcd-bar').textContent = `BAR ${Math.floor(p / 16) + 1}.${Math.floor((p % 16) / 4) + 1}`;
      }
      last = p;
    }
    drawRidge();
    if (looper.running) requestAnimationFrame(frame);
    else {
      if (last >= 0) cells[last].classList.remove('on');
      document.querySelectorAll('.pad-pat i.now').forEach((n) => n.classList.remove('now'));
      $('#lcd-bar').textContent = 'BAR 1.1';
      framing = false;
      drawRidge();
    }
  };
  requestAnimationFrame(frame);
}

new ResizeObserver(sizeRidge).observe(ridge);

/* ---------- Shows ---------- */
const today = new Date(); today.setHours(0, 0, 0, 0);
const isPast = (s) => new Date(`${s.end}T23:59:59`) < today;

function renderShows(past) {
  const list = $('#shows');
  list.replaceChildren();
  const rows = SHOWS.filter((s) => isPast(s) === past)
    .sort((a, b) => (past ? b.start.localeCompare(a.start) : a.start.localeCompare(b.start)));
  if (!rows.length) {
    list.append(el('li', 'show-empty', past ? 'No past shows listed yet.' : 'New dates coming soon. Want Sam at your venue? Book below.'));
    return;
  }
  for (const s of rows) {
    const li = el('li', 'show');
    const date = el('div', 'show-date');
    date.append(el('span', 'sd-d', s.day));
    if (s.month) date.append(el('span', 'sd-m', s.month));
    date.append(el('span', 'sd-y', s.year));
    const info = el('div', 'show-info');
    info.append(el('p', 'show-venue', s.venue));
    const meta = [s.city, s.time].filter(Boolean).join(' · ');
    if (meta) info.append(el('p', 'show-meta', meta));
    if (s.note) info.append(el('p', 'show-note', s.note));
    li.append(date, info);
    list.append(li);
  }
}
const tabUp = $('#tab-up');
const tabPast = $('#tab-past');
function pickTab(past) {
  tabUp.setAttribute('aria-selected', String(!past));
  tabPast.setAttribute('aria-selected', String(past));
  renderShows(past);
}
tabUp.addEventListener('click', () => pickTab(false));
tabPast.addEventListener('click', () => pickTab(true));
pickTab(false);

/* ---------- Booking pedals + form ---------- */
const setSelect = $('#f-set');
const pedalsEl = $('#pedals');
SETS.forEach((s, i) => {
  const p = el('article', 'pedal');
  const knobs = el('div', 'knobs');
  knobs.setAttribute('aria-hidden', 'true');
  for (let k = 0; k < 3; k++) knobs.append(el('span', 'knob'));
  const tape = el('h3', 'pedal-name', s.name);
  const num = el('span', 'pedal-num', `0${i + 1}`);
  const body = el('p', 'pedal-body', s.body);
  const gear = el('ul', 'pedal-gear');
  s.gear.forEach((g) => gear.append(el('li', '', g)));
  const btn = el('a', 'pedal-btn');
  btn.href = '#book-form';
  btn.dataset.set = s.name;
  btn.innerHTML = '<span class="stomp" aria-hidden="true"></span>';
  btn.append(el('span', '', `Book the ${s.name}`));
  p.append(num, knobs, tape, body, gear, btn);
  pedalsEl.append(p);
  setSelect.append(new Option(s.name, s.name));
});
setSelect.append(new Option('Session / hired instrumentalist', 'Session'));

document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-set]');
  if (a) setSelect.value = a.dataset.set;
});

const form = $('#book-form');
const status = $('#form-status');
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  status.className = 'form-status';
  const bad = [...form.elements].find((f) => f.willValidate && !f.checkValidity());
  if (bad) {
    status.textContent = `Please check “${form.querySelector(`label[for="${bad.id}"]`).textContent}”.`;
    status.classList.add('err');
    bad.focus();
    return;
  }
  if (!BOOKING_ENDPOINT) { // placeholder demo mode: nothing is sent
    form.reset();
    status.textContent = 'Sent. Sam will get back to you about availability.';
    status.classList.add('ok');
    return;
  }
  const data = Object.fromEntries(new FormData(form));
  status.textContent = 'Sending…';
  try {
    const res = await fetch(BOOKING_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    form.reset();
    status.textContent = 'Sent. Sam will get back to you about availability.';
    status.classList.add('ok');
  } catch {
    status.textContent = 'That didn’t go through. Try again, or reach Sam on Instagram @samuelshoyer.';
    status.classList.add('err');
  }
});

/* ---------- Lessons (home teaser: each key opens the lesson form with that instrument picked) ---------- */
const keysEl = $('#keys');
LESSONS.forEach((name) => {
  const li = el('li', 'key');
  const a = el('a', 'key-link');
  a.href = `/lessons.html?i=${encodeURIComponent(name)}#lesson-form`;
  a.append(el('span', 'key-name', name));
  if (LESSON_NOTES[name]) a.append(el('span', 'key-note', LESSON_NOTES[name]));
  li.append(a);
  keysEl.append(li);
});

/* ---------- Credits ---------- */
const creditsEl = $('#credits');
CREDITS.forEach((c) => {
  const li = el('li');
  li.append(el('span', 'tc-y', c.years));
  const b = el('div', 'tc-b');
  b.append(el('p', 'tc-who', c.who), el('p', 'tc-role', [c.role, c.where].join(' · ')));
  if (c.note) b.append(el('p', 'tc-note', c.note));
  li.append(b);
  creditsEl.append(li);
});

/* ---------- Loop builds as it scrolls in ---------- */
if (!reduceMotion && 'IntersectionObserver' in window) {
  tracksEl.classList.add('pre');
  const lo = new IntersectionObserver(([en]) => {
    if (!en.isIntersecting) return;
    tracksEl.classList.remove('pre');
    tracksEl.classList.add('intro');
    lo.disconnect();
    setTimeout(() => tracksEl.classList.remove('intro'), 2000);
  }, { threshold: 0.45 });
  lo.observe(tracksEl);
}

/* ---------- Tilt toward the pointer (desktop only) ---------- */
if (!reduceMotion && matchMedia('(hover: hover) and (pointer: fine)').matches) {
  const MAX = 6;
  document.querySelectorAll('.print, .pedal').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      card.style.setProperty('--ry', `${(x * MAX * 2).toFixed(2)}deg`);
      card.style.setProperty('--rx', `${(-y * MAX * 2).toFixed(2)}deg`);
    });
    card.addEventListener('pointerleave', () => { card.style.setProperty('--rx', '0deg'); card.style.setProperty('--ry', '0deg'); });
  });
}

/* ---------- Videos: thumbnail until tapped, then the YouTube player ---------- */
document.querySelectorAll('.vid-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const id = btn.dataset.id;
    if (!/^[\w-]{11}$/.test(id)) return;
    const f = document.createElement('iframe');
    f.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0`;
    f.title = btn.getAttribute('aria-label').replace('Play video: ', '');
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.allowFullscreen = true;
    btn.replaceWith(f);
  });
});

/* ---------- Reveal on scroll ---------- */
if (!reduceMotion && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); setTimeout(() => en.target.classList.remove('reveal', 'in'), 1100); }
  }, { threshold: 0.15 });
  document.querySelectorAll('.sec-head, .pedal, .key, .rate, .show, .tape li, .media-links li, .vid').forEach((n) => {
    n.classList.add('reveal');
    io.observe(n);
  });
}
