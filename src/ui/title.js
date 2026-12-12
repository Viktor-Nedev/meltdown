import { gsap } from 'gsap';
import { SIZE_NAMES, msToMidnight, formatCountdown } from '../game/daily.js';
import * as store from '../game/store.js';

const $ = (s, r = document) => r.querySelector(s);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function buildLogo() {
  const logo = $('.logo');
  logo.innerHTML = [...'MELTDOWN'].map((c, i) =>
    `<span class="logo__tile" style="--i:${i};--tip:${[1.1, 0.7, 1.4, 0.9, 1.6, 0.8, 1.2, 1][i]};--d:-${(i * 0.83) % 4}s" aria-hidden="true">
      <span class="logo__block">${c}</span><i class="logo__tip"></i><i class="logo__drip"></i></span>`).join('');
}

export function fillDayCard({ cal, puzzles, lex }) {
  const n = cal.today();
  const fc = cal.forecast(n);
  const day = store.getDay(n);
  const ps = puzzles.days[cal.index(n)];
  $('[data-day-label]').textContent = `Meltdown #${n} · ${cal.label(n)}`;
  $('[data-forecast]').innerHTML = `<span class="forecast__name">Forecast: <b>${fc.name}</b></span>
    <span class="forecast__bar" aria-label="Difficulty ${fc.level} of 7">${Array.from({ length: 7 }, (_, k) => `<i class="${k < fc.level ? 'on' : ''}"></i>`).join('')}</span>
    <span class="forecast__blurb">${fc.blurb}</span>`;
  $('[data-day-icicles]').innerHTML = ps.map((p, i) => {
    const s = day.ice[i];
    const status = !s ? 'new' : s.status === 'playing' ? 'playing' : s.status;
    const label = { new: `${p.w.length} letters`, playing: 'in progress', won: 'full melt ✓', melted: 'meltdown 🔥', stuck: 'frozen', stopped: 'stopped' }[status];
    const score = s && s.status !== 'playing' ? (s.puddle.reduce((a, d) => a + d.points, 0) + (s.status === 'won' ? lex.bonus(p.w) : 0)) : null;
    return `<li class="mini mini--${i} is-${status}"><svg viewBox="0 0 40 46" aria-hidden="true"><path d="M2 4h36l-5 8-3 14-4-9-3 24-4-20-3 9-3-16-3 7-4-9z"/></svg>
      <b>${SIZE_NAMES[i]}</b><span>${label}</span>${score !== null ? `<em>${score} pts</em>` : ''}</li>`;
  }).join('');
  const done = day.ice.filter((s) => s && s.status !== 'playing').length;
  const started = day.ice.some((s) => s && (s.trail?.length ?? 0) > 1);
  $('[data-play-label]').textContent = done === 3 ? 'See today’s melt' : started ? 'Keep melting' : 'Play today’s melt';
  const { current } = store.streaks(n);
  $('[data-streak]').innerHTML = current ? `🔥 <b>${current}</b>-day streak` : 'Start a streak today';
}

let timer = null;
export function startCountdown(onNewDay) {
  const t = $('[data-countdown]');
  let last = msToMidnight();
  clearInterval(timer);
  const tick = () => {
    const ms = msToMidnight();
    t.textContent = formatCountdown(ms);
    if (ms > last + 1000) onNewDay?.(); // wrapped past midnight
    last = ms;
  };
  tick();
  timer = setInterval(tick, 1000);
}

/** Preloader finished: letters drop onto the ledge, then the card and Mel arrive. */
export function introTitle() {
  if (reduced()) return;
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
  tl.from('.scene .layer', { yPercent: 12, opacity: 0, duration: 1.4, stagger: 0.08 }, 0)
    .from('.scene__aurora', { opacity: 0, duration: 2 }, 0)
    .from('.logo-ledge', { scaleX: 0, duration: 0.9, ease: 'power3.inOut' }, 0.15)
    .from('.logo__tile', { y: -140, rotate: () => gsap.utils.random(-25, 25), opacity: 0, duration: 1, stagger: 0.06, ease: 'back.out(1.7)' }, 0.35)
    .from('[data-reveal]', { y: 30, opacity: 0, duration: 0.9, stagger: 0.12 }, 0.8)
    .from('.mascot', { x: 120, rotate: 12, opacity: 0, duration: 1.1, ease: 'back.out(1.4)' }, 1.0)
    .from('.title__foot', { opacity: 0, duration: 0.8 }, 1.2);
  return tl;
}

export function initMagnetic() {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  document.querySelectorAll('[data-magnetic]').forEach((el) => {
    const x = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'elastic.out(1, .4)' });
    const y = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'elastic.out(1, .4)' });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      x((e.clientX - r.left - r.width / 2) * 0.3);
      y((e.clientY - r.top - r.height / 2) * 0.3);
    });
    el.addEventListener('pointerleave', () => { x(0); y(0); });
  });
}

/** Title -> game: the logo tiles melt into drops, the camera sinks toward the ledge. */
export function toGame(showGame) {
  const title = $('#title');
  const game = $('#board');
  if (reduced()) {
    title.hidden = true;
    game.hidden = false;
    document.body.classList.add('is-playing');
    showGame();
    return;
  }
  const tl = gsap.timeline();
  tl.to('.logo__tile', { y: 80, scaleY: 0.2, opacity: 0, duration: 0.45, stagger: { each: 0.04, from: 'random' }, ease: 'power2.in' }, 0)
    .to(['.title__tag', '.daycard', '.title__foot'], { y: 40, opacity: 0, duration: 0.4, stagger: 0.05, ease: 'power2.in' }, 0)
    .to('.mascot', { x: 140, opacity: 0, duration: 0.5, ease: 'power2.in' }, 0)
    .to('.scene .layer', { yPercent: -6, duration: 1, ease: 'power3.inOut' }, 0.1)
    .add(() => {
      title.hidden = true;
      game.hidden = false;
      document.body.classList.add('is-playing');
      showGame();
      gsap.fromTo('.bar, .tabs, .controls', { y: -20, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, stagger: 0.08, ease: 'expo.out' });
      gsap.fromTo('.thermo, .gauge, .puddle', { opacity: 0 }, { opacity: 1, duration: 0.8, delay: 0.2 });
    }, 0.6);
}

export function toTitle(after) {
  const title = $('#title');
  const game = $('#board');
  document.body.classList.remove('is-playing', 'is-done');
  game.hidden = true;
  title.hidden = false;
  after?.();
  if (reduced()) return;
  gsap.set(['.logo__tile', '.title__tag', '.daycard', '.title__foot', '.mascot'], { clearProps: 'all' });
  gsap.fromTo('.scene .layer', { yPercent: -6 }, { yPercent: 0, duration: 1, ease: 'power3.out' });
  introTitle();
}
