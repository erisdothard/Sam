// Six-layer loop station synthesized with Web Audio. 2 bars, 96 BPM, D dorian.
// Layers join on the next 16th step, the way a looper quantizes a new overdub.

const BPM = 96;
export const STEPS = 32;
const STEP_SEC = 60 / BPM / 4;
const LOOKAHEAD = 0.12;
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

const CHORDS = [
  [53, 57, 60, 64], // Dm9 (F A C E)
  [53, 59, 62, 64], // G9  (F B D E)
];
const chordAt = (s) => CHORDS[s < 16 ? 0 : 1];

const KICK = new Set([0, 7, 10, 16, 19, 26]);
const SNARE = new Set([4, 12, 20, 28]);
const BASS = { 0: 38, 3: 38, 6: 45, 10: 48, 14: 45, 16: 43, 19: 43, 22: 50, 26: 41, 28: 43, 30: 47 };
const STAB = new Set([2, 6, 11, 18, 22, 27]);
const ARP = [[62, 65, 69, 72, 69, 65, 64, 65], [62, 67, 71, 74, 71, 67, 65, 67]];
const SAX = { 0: [69, 3], 3: [72, 1], 4: [74, 4], 10: [72, 2], 12: [71, 2], 14: [69, 2], 16: [67, 3], 19: [69, 1], 20: [71, 2], 22: [74, 6], 30: [72, 2] };

// Per-layer 32-step strength (0 = rest), for drawing each pad's pattern strip.
const strip = (fn) => Array.from({ length: STEPS }, (_, s) => fn(s));
export const PATTERNS = {
  drums: strip((s) => (KICK.has(s) ? 1 : SNARE.has(s) ? 0.75 : s % 2 === 0 ? 0.35 : 0)),
  bass: strip((s) => (BASS[s] !== undefined ? 0.4 + (BASS[s] - 38) / 24 : 0)),
  keys: strip((s) => (STAB.has(s) ? 0.8 : 0)),
  guitar: strip((s) => (s % 2 ? 0 : 0.3 + (ARP[s < 16 ? 0 : 1][(s % 16) / 2] - 62) / 25)),
  synth: strip((s) => (s % 16 === 0 ? 1 : 0.45)),
  sax: strip((s) => (SAX[s] ? 0.3 + (SAX[s][0] - 67) / 12 : 0)),
};

function env(ctx, g, t, peak, attack, decay) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}

function makeNoise(ctx) {
  const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

function makeImpulse(ctx, seconds) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  }
  return buf;
}

function buildLayers(ctx, bus, wet, noise) {
  const out = (node, send = 0) => {
    node.connect(bus);
    if (send) { const s = ctx.createGain(); s.gain.value = send; node.connect(s).connect(wet); }
  };
  const noiseSrc = (t) => { const n = ctx.createBufferSource(); n.buffer = noise; n.start(t, Math.random() * 0.5); return n; };

  const kick = (t) => {
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
    env(ctx, g, t, 0.9, 0.002, 0.34); o.connect(g); out(g); o.start(t); o.stop(t + 0.4);
  };
  const snare = (t) => {
    const n = noiseSrc(t); const f = ctx.createBiquadFilter(); const g = ctx.createGain();
    f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 0.8;
    env(ctx, g, t, 0.5, 0.002, 0.17); n.connect(f).connect(g); out(g, 0.3); n.stop(t + 0.22);
    const o = ctx.createOscillator(); const og = ctx.createGain();
    o.type = 'triangle'; o.frequency.value = 190; env(ctx, og, t, 0.25, 0.002, 0.08);
    o.connect(og); out(og); o.start(t); o.stop(t + 0.12);
  };
  const hat = (t, open) => {
    const n = noiseSrc(t); const f = ctx.createBiquadFilter(); const g = ctx.createGain();
    f.type = 'highpass'; f.frequency.value = 7200;
    env(ctx, g, t, open ? 0.16 : 0.11, 0.001, open ? 0.2 : 0.035);
    n.connect(f).connect(g); out(g); n.stop(t + 0.3);
  };

  return {
    drums: (s, t) => {
      if (KICK.has(s)) kick(t);
      if (SNARE.has(s)) snare(t);
      if (s % 2 === 0) hat(t, s % 16 === 14);
    },
    bass: (s, t) => {
      const m = BASS[s]; if (m === undefined) return;
      const o = ctx.createOscillator(); const f = ctx.createBiquadFilter(); const g = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.value = hz(m);
      f.type = 'lowpass'; f.Q.value = 4;
      f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(180, t + 0.25);
      env(ctx, g, t, 0.42, 0.006, 0.32); o.connect(f).connect(g); out(g); o.start(t); o.stop(t + 0.4);
    },
    keys: (s, t) => {
      if (!STAB.has(s)) return;
      for (const m of chordAt(s)) {
        const o = ctx.createOscillator(); const o2 = ctx.createOscillator(); const g = ctx.createGain(); const g2 = ctx.createGain();
        o.frequency.value = hz(m); o2.frequency.value = hz(m) * 2; g2.gain.value = 0.18;
        env(ctx, g, t, 0.07, 0.004, 0.55); o.connect(g); o2.connect(g2).connect(g); out(g, 0.35);
        o.start(t); o2.start(t); o.stop(t + 0.65); o2.stop(t + 0.65);
      }
    },
    guitar: (s, t) => {
      if (s % 2) return;
      const m = ARP[s < 16 ? 0 : 1][(s % 16) / 2];
      const o = ctx.createOscillator(); const f = ctx.createBiquadFilter(); const g = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.value = hz(m);
      f.type = 'lowpass'; f.frequency.setValueAtTime(3200, t); f.frequency.exponentialRampToValueAtTime(600, t + 0.18);
      env(ctx, g, t, 0.06, 0.002, 0.22); o.connect(f).connect(g); out(g, 0.4); o.start(t); o.stop(t + 0.3);
    },
    synth: (s, t) => {
      if (s % 16) return;
      const dur = 16 * STEP_SEC;
      for (const m of chordAt(s)) {
        for (const det of [-7, 7]) {
          const o = ctx.createOscillator(); const f = ctx.createBiquadFilter(); const g = ctx.createGain();
          o.type = 'sawtooth'; o.frequency.value = hz(m - 12); o.detune.value = det;
          f.type = 'lowpass'; f.frequency.value = 1100;
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(0.022, t + 0.5);
          g.gain.setValueAtTime(0.022, t + dur - 0.25);
          g.gain.linearRampToValueAtTime(0.0001, t + dur);
          o.connect(f).connect(g); out(g, 0.5); o.start(t); o.stop(t + dur + 0.05);
        }
      }
    },
    sax: (s, t) => {
      const n = SAX[s]; if (!n) return;
      const [m, len] = n; const dur = len * STEP_SEC;
      const o = ctx.createOscillator(); const lfo = ctx.createOscillator(); const lg = ctx.createGain();
      const f = ctx.createBiquadFilter(); const fm = ctx.createBiquadFilter(); const g = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(hz(m) * 0.97, t); o.frequency.exponentialRampToValueAtTime(hz(m), t + 0.05);
      lfo.frequency.value = 5.4; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(hz(m) * 0.006, t + Math.min(0.3, dur));
      lfo.connect(lg).connect(o.frequency);
      f.type = 'lowpass'; f.frequency.value = 2400; fm.type = 'peaking'; fm.frequency.value = 1250; fm.gain.value = 8; fm.Q.value = 1.2;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.04);
      g.gain.setValueAtTime(0.09, t + dur * 0.85); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(f).connect(fm).connect(g); out(g, 0.45);
      o.start(t); lfo.start(t); o.stop(t + dur + 0.02); lfo.stop(t + dur + 0.02);
    },
  };
}

export const LAYER_IDS = ['drums', 'bass', 'keys', 'guitar', 'synth', 'sax'];

export function createLooper() {
  let ctx = null, layers = null, analyser = null, master = null;
  let timer = null, nextTime = 0, step = 0;
  const active = new Set();
  const queue = [];

  function boot() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.85;
    const comp = ctx.createDynamicsCompressor();
    analyser = ctx.createAnalyser(); analyser.fftSize = 1024;
    const verb = ctx.createConvolver(); verb.buffer = makeImpulse(ctx, 2.2);
    const wet = ctx.createGain(); wet.gain.value = 0.6;
    wet.connect(verb).connect(master);
    master.connect(comp).connect(analyser).connect(ctx.destination);
    layers = buildLayers(ctx, master, wet, makeNoise(ctx));
  }

  function tick() {
    while (nextTime < ctx.currentTime + LOOKAHEAD) {
      for (const id of active) layers[id](step, nextTime);
      queue.push({ step, time: nextTime });
      nextTime += STEP_SEC;
      step = (step + 1) % STEPS;
    }
  }

  function run() {
    if (timer) return;
    step = 0; nextTime = ctx.currentTime + 0.06; queue.length = 0;
    timer = setInterval(tick, 25); tick();
  }

  function halt() {
    clearInterval(timer); timer = null; queue.length = 0;
  }

  return {
    get running() { return !!timer; },
    get analyser() { return analyser; },
    active: () => new Set(active),
    async set(id, on) {
      if (!ctx) boot();
      if (ctx.state === 'suspended') await ctx.resume();
      if (on) active.add(id); else active.delete(id);
      if (active.size && !timer) run();
      if (!active.size) halt();
    },
    async all() { for (const id of LAYER_IDS) await this.set(id, true); },
    stop() { active.clear(); halt(); },
    // Current audible step, for the playhead. -1 when stopped.
    playhead() {
      if (!ctx || !timer) return -1;
      while (queue.length > 1 && queue[1].time <= ctx.currentTime) queue.shift();
      return queue.length && queue[0].time <= ctx.currentTime ? queue[0].step : -1;
    },
  };
}
