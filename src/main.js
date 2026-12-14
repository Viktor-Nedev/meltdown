import '@fontsource/titan-one';
import '@fontsource-variable/outfit';
import '@fontsource/space-mono/400.css';
import '@fontsource/space-mono/700.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/scene.css';
import './styles/title.css';
import './styles/board.css';
import './styles/dialogs.css';
import './styles/ambient.css';

import { loadArt, hasArt } from './modules/art.js';
import { runPreloader } from './modules/preloader.js';
import { decodeWords, Lexicon } from './game/engine.js';
import { Calendar } from './game/daily.js';
import * as store from './game/store.js';
import { drawFallbacks, drawMascot, initParticles, setHeat } from './ui/scene.js';
import { buildLogo, fillDayCard, startCountdown, introTitle, toGame, toTitle } from './ui/title.js';
import { Board } from './ui/board.js';
import { dayFinale } from './ui/finale.js';
import { openPractice } from './ui/practice.js';
import { initDialogs, openHowTo, openStats, openArchive, openTree, openSummary } from './ui/dialogs.js';
import { sfx, music } from './ui/audio.js';

import { gsap } from 'gsap';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
// dev-only: ?ticker=timeout keeps animations running in a background/headless tab (automated testing)
if (import.meta.env.DEV && new URLSearchParams(location.search).get('ticker') === 'timeout') {
  setInterval(() => gsap.ticker.tick(), 16);
}
const BASE = import.meta.env.BASE_URL;

store.load();
applyTheme(store.settings.get('theme'));
sfx.setVolume(store.settings.get('sfxVol') ?? 0.8);
music.setVolume(store.settings.get('musicVol') ?? 0.4);
sfx.setEnabled(store.settings.get('sound') !== false);
syncSoundButton();
// music may only start after the first gesture on the page
const startMusic = () => { music.start(); removeEventListener('pointerdown', startMusic, true); removeEventListener('keydown', startMusic, true); };
addEventListener('pointerdown', startMusic, true);
addEventListener('keydown', startMusic, true);
initSoundPanel();

drawFallbacks();
drawMascot();
initParticles();
buildLogo();
initDialogs();

async function loadData() {
  const [puzzles, blob] = await Promise.all([
    fetch(`${BASE}data/puzzles.json`).then((r) => r.json()),
    fetch(`${BASE}data/words.txt`).then((r) => r.text()),
  ]);
  return { puzzles, words: decodeWords(blob) };
}

const dataReady = loadData();
const ready = Promise.all([document.fonts.ready, loadArt(`${BASE}assets/`), dataReady]);

let game = null;

runPreloader(ready, { reduced }).then(async () => {
  if (hasArt('icons/app-icon.webp')) { // painted app icon for tabs and home screens
    const href = `${BASE}assets/icons/app-icon.webp`;
    document.querySelector('link[rel="icon"]')?.setAttribute('href', href);
    document.head.insertAdjacentHTML('beforeend', `<link rel="apple-touch-icon" href="${href}" />`);
  }
  const { puzzles, words } = await dataReady;
  const lex = new Lexicon(words, puzzles.values, puzzles.bonusPerLetter);
  const cal = new Calendar(puzzles.epoch, puzzles.days.length);
  const board = new Board({
    lex,
    calendar: cal,
    puzzles,
    events: {
      openTree: (ice, i) => openTree(lex, ice, i),
      onIcicleDone: () => fillDayCard({ cal, puzzles, lex }),
      onDayDone: () => dayFinale({
        fulls: board.icicles.filter((x) => x.won).length,
        total: board.icicles.reduce((a, x) => a + x.score, 0),
      }).then(() => openSummary({ cal, dayNo: board.day, icicles: board.icicles })),
      openSummary: () => openSummary({ cal, dayNo: board.day, icicles: board.icicles }),
    },
  });
  game = { lex, cal, puzzles, board };
  if (import.meta.env.DEV) window.__meltdown = game;

  fillDayCard(game);
  startCountdown(() => fillDayCard(game));
  introTitle();

  // deep links: ?day=12 opens an archive day, #play jumps straight into today's game
  const params = new URLSearchParams(location.search);
  const deepDay = +params.get('day');
  if (deepDay >= 1 && deepDay <= cal.today()) play(deepDay);
  else if (location.hash === '#play') play();
});

function play(n) {
  const { board, cal } = game;
  const day = n ?? cal.today();
  sfx.unlock();
  sfx.whoosh();
  const go = () => toGame(() => board.openDay(day), { title: `#${day}`, sub: cal.label(day), sfx });
  if (document.body.classList.contains('is-playing')) { board.openDay(day); return; }
  if (!store.settings.get('tutorialSeen')) {
    store.settings.set('tutorialSeen', true);
    go();
    // after the Big Melt has drained away, a one-word practice instead of a wall of rules
    setTimeout(() => openPractice({ lex: game.lex, values: game.puzzles.values }), reduced ? 0 : 2500);
    return;
  }
  go();
}

// ------------------------------------------------------------------ actions (event delegation)
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-action]');
  if (!a || !game) return;
  const { board, cal, puzzles, lex } = game;
  switch (a.dataset.action) {
    case 'play': play(); break;
    case 'title':
      sfx.whoosh();
      setHeat(0);
      toTitle(() => fillDayCard(game));
      break;
    case 'howto': sfx.unlock(); openHowTo(puzzles.values); break;
    case 'stats': openStats({ lex, puzzles, cal }); break;
    case 'archive': openArchive({ cal, onPick: (n) => play(n) }); break;
    case 'today': board.openDay(cal.today()); break;
    case 'sound': toggleSoundPanel(a); break;
    case 'theme': {
      const next = document.documentElement.dataset.theme === 'day' ? 'night' : 'day';
      store.settings.set('theme', next);
      applyTheme(next);
      break;
    }
    default: break;
  }
});

window.addEventListener('keydown', (e) => {
  if (e.key === '?' && !document.querySelector('dialog[open]') && game) openHowTo(game.puzzles.values);
});

function applyTheme(theme) {
  const t = theme ?? 'night';
  document.documentElement.dataset.theme = t;
  document.querySelectorAll('[data-action="theme"]').forEach((btn) => btn.setAttribute('aria-label', t === 'day' ? 'Switch to night theme' : 'Switch to day theme'));
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'day' ? '#cfeeff' : '#0c1a38');
}

function syncSoundButton() {
  const on = store.settings.get('sound') !== false;
  const silent = !on || ((store.settings.get('musicVol') ?? 0.4) < 0.01 && (store.settings.get('sfxVol') ?? 0.8) < 0.01);
  document.querySelectorAll('[data-action="sound"]').forEach((btn) => {
    btn.setAttribute('aria-label', silent ? 'Sound settings (muted)' : 'Sound settings');
    btn.classList.toggle('is-off', silent);
  });
  const mute = document.querySelector('[data-mute]');
  if (mute) {
    mute.textContent = on ? 'Mute all' : 'Unmute';
    mute.setAttribute('aria-pressed', String(!on));
  }
  document.getElementById('soundpanel')?.classList.toggle('is-muted', !on);
}

// ------------------------------------------------------------------ sound panel
function initSoundPanel() {
  const panel = document.getElementById('soundpanel');
  if (!panel) return;
  panel.querySelectorAll('[data-vol]').forEach((input) => {
    const key = input.dataset.vol;
    const out = panel.querySelector(`[data-vol-out="${key}"]`);
    const show = (v) => { out.textContent = `${Math.round(v * 100)}%`; input.style.setProperty('--fill', `${v * 100}%`); };
    const v0 = store.settings.get(key) ?? (key === 'musicVol' ? 0.4 : 0.8);
    input.value = Math.round(v0 * 100);
    show(v0);
    input.addEventListener('input', () => {
      const v = input.value / 100;
      show(v);
      store.settings.set(key, v);
      if (key === 'musicVol') { music.start(); music.setVolume(v); } else sfx.setVolume(v);
      if (v > 0 && store.settings.get('sound') === false) { store.settings.set('sound', true); sfx.setEnabled(true); }
      syncSoundButton();
    });
    if (key === 'sfxVol') input.addEventListener('change', () => { sfx.unlock(); sfx.drip(1); });
  });
  panel.querySelector('[data-mute]').addEventListener('click', () => {
    const on = store.settings.get('sound') === false;
    store.settings.set('sound', on);
    sfx.setEnabled(on);
    if (on) { music.start(); sfx.tick(); }
    syncSoundButton();
  });
  document.addEventListener('pointerdown', (e) => {
    if (panel.hidden || panel.contains(e.target) || e.target.closest('[data-action="sound"]')) return;
    closeSoundPanel();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) { closeSoundPanel(); } });
  addEventListener('resize', () => { if (!panel.hidden) closeSoundPanel(); });
}
let soundAnchor = null;
function toggleSoundPanel(btn) {
  const panel = document.getElementById('soundpanel');
  if (!panel.hidden && soundAnchor === btn) { closeSoundPanel(); return; }
  sfx.unlock();
  music.start();
  soundAnchor = btn;
  panel.hidden = false;
  const r = btn.getBoundingClientRect();
  const pw = panel.offsetWidth;
  panel.style.top = `${Math.round(r.bottom + 10)}px`;
  panel.style.left = `${Math.round(Math.min(innerWidth - pw - 10, Math.max(10, r.right - pw)))}px`;
  panel.style.setProperty('--arrow', `${Math.round(r.left + r.width / 2 - parseFloat(panel.style.left))}px`);
  document.querySelectorAll('[data-action="sound"]').forEach((b) => b.setAttribute('aria-expanded', String(b === btn)));
  if (!reduced) gsap.fromTo(panel, { y: -8, opacity: 0 }, { y: 0, opacity: 1, duration: 0.25, ease: 'power2.out' });
  panel.querySelector('input')?.focus({ preventScroll: true });
}
function closeSoundPanel() {
  const panel = document.getElementById('soundpanel');
  panel.hidden = true;
  document.querySelectorAll('[data-action="sound"]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
  soundAnchor?.focus({ preventScroll: true });
  soundAnchor = null;
}
