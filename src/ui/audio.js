// Sound effects are synthesised with WebAudio: no files to load, tiny, and tuned to the world.
// The background music is one looping track (public domain), streamed by an <audio> element.
let ctx = null;
let sfxVol = 0.8;
const SFX_BASE = 0.42;
let master = null;
let noiseBuf = null;
let enabled = true;

function ac() {
  if (!enabled) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = SFX_BASE * sfxVol;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp).connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone({ freq = 880, to = null, type = 'sine', dur = 0.15, gain = 0.4, at = 0, attack = 0.005 }) {
  const c = ac();
  if (!c) return;
  const t = c.currentTime + at;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noise({ dur = 0.2, gain = 0.3, type = 'bandpass', freq = 1500, q = 1, to = null, at = 0 }) {
  const c = ac();
  if (!c) return;
  const t = c.currentTime + at;
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, t);
  if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
  f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.05);
}

export const sfx = {
  setEnabled(v) {
    enabled = v;
    if (!v && ctx) ctx.suspend();
    music.sync();
  },
  setVolume(v) {
    sfxVol = v;
    if (master) master.gain.setTargetAtTime(SFX_BASE * v, ctx.currentTime, 0.05);
  },
  unlock() { ac(); },
  select(i = 0) { tone({ freq: 660 + i * 55, type: 'triangle', dur: 0.07, gain: 0.12 }); },
  drip(pitch = 1) {
    tone({ freq: 1500 * pitch, to: 520 * pitch, dur: 0.13, gain: 0.32 });
    tone({ freq: 2300 * pitch, to: 900 * pitch, dur: 0.08, gain: 0.08, at: 0.02 });
  },
  splash() {
    noise({ dur: 0.22, gain: 0.22, freq: 1100, q: 0.7, to: 400, at: 0.32 });
    tone({ freq: 420, to: 180, dur: 0.18, gain: 0.12, at: 0.32 });
  },
  sizzle() {
    noise({ dur: 0.5, gain: 0.28, type: 'highpass', freq: 2800, q: 0.4 });
    tone({ freq: 140, to: 70, type: 'sine', dur: 0.25, gain: 0.3 });
  },
  crack() {
    for (let k = 0; k < 6; k++) noise({ dur: 0.05, gain: 0.35, type: 'highpass', freq: 1800 + k * 400, at: k * 0.045 + Math.random() * 0.02 });
    tone({ freq: 90, to: 50, dur: 0.3, gain: 0.25 });
  },
  freeze() {
    [1568, 2093, 2637, 3136, 4186].forEach((f, k) => tone({ freq: f, dur: 0.5, gain: 0.08, at: k * 0.06 }));
    noise({ dur: 0.6, gain: 0.08, type: 'highpass', freq: 6000, at: 0.05 });
  },
  win() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, k) => {
      tone({ freq: f, dur: 0.9, gain: 0.16, at: k * 0.11 });
      tone({ freq: f * 2, dur: 0.5, gain: 0.04, at: k * 0.11 + 0.01 });
    });
  },
  fanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5, 1568];
    notes.forEach((f, k) => {
      tone({ freq: f, type: 'triangle', dur: 0.5, gain: 0.13, at: k * 0.12 });
      tone({ freq: f * 2, dur: 0.35, gain: 0.035, at: k * 0.12 + 0.01 });
    });
    [2093, 2637, 3136, 4186].forEach((f, k) => tone({ freq: f, dur: 1.2, gain: 0.05, at: 1 + k * 0.08 }));
  },
  stuck() { [392, 349.2, 311.1].forEach((f, k) => tone({ freq: f, type: 'triangle', dur: 0.35, gain: 0.13, at: k * 0.16 })); },
  meltdown() {
    tone({ freq: 440, to: 55, type: 'sawtooth', dur: 1.2, gain: 0.12 });
    noise({ dur: 1.4, gain: 0.25, type: 'lowpass', freq: 3000, to: 200 });
  },
  whoosh() { noise({ dur: 0.7, gain: 0.12, freq: 400, q: 0.8, to: 2400 }); },
  tick() { tone({ freq: 1200, type: 'square', dur: 0.025, gain: 0.04 }); },
};

// ------------------------------------------------------------------ music
const MUSIC_MAX = 0.55; // the slider at 100% still sits under the effects
let el = null;
let musicVol = 0.4;
let started = false;
let fade = null;
let ducked = false;
let duckTimer = 0;

function fadeTo(target, ms, then) {
  clearInterval(fade);
  const from = el.volume;
  const t0 = performance.now();
  fade = setInterval(() => {
    const k = Math.min(1, (performance.now() - t0) / ms);
    el.volume = Math.min(1, Math.max(0, from + (target - from) * k));
    if (k >= 1) { clearInterval(fade); then?.(); }
  }, 30);
}
const level = () => (musicVol ** 1.6) * MUSIC_MAX;

export const music = {
  /** Call from a user gesture: browsers only allow audio to start after one. */
  start() {
    started = true;
    music.sync();
  },
  setVolume(v) {
    musicVol = v;
    if (el && !el.paused && musicVol > 0.001) { clearInterval(fade); el.volume = level() * (ducked ? 0.18 : 1); }
    music.sync();
  },
  /** Dip the music for a moment (a fanfare plays over it), then bring it back. */
  duck(ms = 3500) {
    if (!el || el.paused) return;
    ducked = true;
    fadeTo(level() * 0.18, 350);
    clearTimeout(duckTimer);
    duckTimer = setTimeout(() => { ducked = false; if (el && !el.paused) fadeTo(level(), 1600); }, ms);
  },
  sync() {
    const want = started && enabled && musicVol > 0.001 && !document.hidden;
    if (want) {
      if (!el) {
        el = new Audio(`${import.meta.env.BASE_URL}audio/music.mp3`);
        el.loop = true;
        el.preload = 'auto';
        el.volume = 0;
      }
      if (el.paused) {
        el.volume = 0;
        el.play().then(() => fadeTo(level(), 1800)).catch(() => {});
      } else {
        fadeTo(level() * (ducked ? 0.18 : 1), 400); // also cancels a fade-out that was on its way to pausing
      }
    } else if (el && !el.paused) {
      fadeTo(0, 400, () => el.pause());
    }
  },
};
document.addEventListener('visibilitychange', () => music.sync());
