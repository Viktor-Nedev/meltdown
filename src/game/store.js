// Everything the player owns lives in localStorage under one key.
//   days[n] = { ice: [state|null ×3], live: bool, completedLive: bool }
//   live           – the day was opened on its own date (archive plays are not live)
//   completedLive  – all three icicles finished on that date (this is what streaks count)

const KEY = 'meltdown:v1';

const blank = () => ({ v: 1, days: {}, settings: { sound: true, musicVol: 0.4, sfxVol: 0.8, theme: null, tutorialSeen: false, coach: 0 } });

let data = blank();

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      data = { ...blank(), ...parsed, settings: { ...blank().settings, ...parsed.settings } };
    }
  } catch {
    data = blank();
  }
  return data;
}

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* private mode / full: play on */ }
}

// Another tab may have written since we loaded: always re-read before changing anything.
const fresh = () => load();
if (typeof window !== 'undefined') window.addEventListener('storage', (e) => { if (e.key === KEY) load(); });

export const settings = {
  get: (k) => data.settings[k],
  set(k, v) { fresh(); data.settings[k] = v; save(); },
};

export function getDay(n) {
  return data.days[n] ?? { ice: [null, null, null], live: false, completedLive: false };
}

export function saveIcicle(n, i, state, { live }) {
  fresh();
  const day = getDay(n);
  day.ice[i] = state;
  if (live) day.live = true;
  const finished = day.ice.every((s) => s && s.status !== 'playing');
  if (finished && live) day.completedLive = true;
  data.days[n] = day;
  save();
  return day;
}

export function allDays() { return data.days; }

/** Streaks count days whose three icicles were all finished on the day itself. */
export function streaks(today) {
  const done = (n) => data.days[n]?.completedLive;
  let current = 0;
  let n = done(today) ? today : today - 1;
  while (done(n)) { current++; n--; }
  const nums = Object.keys(data.days).map(Number).filter(done).sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  let prev = null;
  for (const k of nums) {
    run = prev !== null && k === prev + 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = k;
  }
  return { current, best: Math.max(best, current) };
}

export function resetAll() {
  data = blank();
  save();
}
