import { LESSONS, LESSON_NOTES, BOOKING_ENDPOINT } from './content.js';

const $ = (s) => document.querySelector(s);
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

// Each key plays a note when tapped (C major scale, one note per key).
const NOTES = [60, 62, 64, 65, 67, 69, 71, 72];
let actx = null;
function playNote(i) {
  try {
    actx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    const t = actx.currentTime;
    const f = 440 * 2 ** ((NOTES[i] - 69) / 12);
    const g = actx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.25, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
    g.connect(actx.destination);
    [[f, 'triangle', 1], [f * 2, 'sine', 0.25]].forEach(([fr, type, lvl]) => {
      const o = actx.createOscillator(); const og = actx.createGain();
      o.type = type; o.frequency.value = fr; og.gain.value = lvl;
      o.connect(og).connect(g); o.start(t); o.stop(t + 1.2);
    });
  } catch { /* audio unavailable: picking still works */ }
}

// Keys and instrument chips are two views of one selection.
const picked = new Set();
const keysEl = $('#pick-keys');
const chipsEl = $('#f-instruments');
const out = $('#pick-out');
const keyBtns = {};
const chipBoxes = {};

LESSONS.forEach((name, idx) => {
  const li = el('li', 'key');
  const b = el('button', 'key-btn');
  b.type = 'button';
  b.setAttribute('aria-pressed', 'false');
  b.append(el('span', 'key-name', name));
  if (LESSON_NOTES[name]) b.append(el('span', 'key-note', LESSON_NOTES[name]));
  b.addEventListener('click', () => { playNote(idx); toggle(name); });
  li.append(b);
  keysEl.append(li);
  keyBtns[name] = b;

  const label = el('label', 'chip');
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.name = 'instruments';
  box.value = name;
  box.addEventListener('change', () => toggle(name, box.checked));
  label.append(box, el('span', '', name));
  chipsEl.append(label);
  chipBoxes[name] = box;
});

function toggle(name, on = !picked.has(name)) {
  if (on) picked.add(name); else picked.delete(name);
  keyBtns[name].setAttribute('aria-pressed', String(on));
  keyBtns[name].parentElement.classList.toggle('sel', on);
  chipBoxes[name].checked = on;
  out.textContent = picked.size ? `Picked: ${[...picked].join(', ')}` : 'Nothing picked yet.';
}

// Arriving from a home-page key: /lessons.html?i=Guitar#lesson-form
const fromHome = new URLSearchParams(location.search).get('i');
if (fromHome && LESSONS.includes(fromHome)) toggle(fromHome, true);

const form = $('#lesson-form');
const status = $('#l-status');
const labelFor = (f) => {
  const fs = f.closest('fieldset');
  if (fs) return fs.querySelector('legend').textContent;
  return form.querySelector(`label[for="${f.id}"]`)?.textContent ?? f.name;
};
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  status.className = 'form-status';
  form.querySelectorAll('.has-error').forEach((n) => n.classList.remove('has-error'));
  form.querySelectorAll('.field-err').forEach((n) => n.remove());
  const fail = (msg, focus) => {
    status.textContent = msg;
    status.classList.add('err');
    const group = focus?.closest('fieldset, .field');
    group?.classList.add('has-error');
    group?.append(el('p', 'field-err', msg));
    (group ?? status).scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    focus?.focus({ preventScroll: true });
  };
  if (!picked.size) return fail('Pick at least one instrument.', chipBoxes[LESSONS[0]]);
  const bad = [...form.elements].find((f) => f.willValidate && !f.checkValidity());
  if (bad) return fail(`Please check “${labelFor(bad)}”.`, bad);

  const fd = new FormData(form);
  const data = { ...Object.fromEntries(fd), instruments: fd.getAll('instruments'), type: 'Lesson request' };
  const done = () => {
    form.reset();
    [...picked].forEach((n) => toggle(n, false));
    status.textContent = 'Sent. Sam will get back to you with lesson times.';
    status.classList.add('ok');
  };
  if (!BOOKING_ENDPOINT) return done(); // placeholder demo mode: nothing is sent
  status.textContent = 'Sending…';
  try {
    const res = await fetch(BOOKING_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    done();
  } catch {
    fail('That didn’t go through. Try again, or reach Sam on Instagram @samuelshoyer.');
  }
});
