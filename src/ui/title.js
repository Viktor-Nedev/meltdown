import { gsap } from 'gsap';
import { SIZE_NAMES, msToMidnight, formatCountdown } from '../game/daily.js';
import * as store from '../game/store.js';
import { artImg } from '../modules/art.js';
import { meltWipe } from './meltwipe.js';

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
  $('[data-day-no]').textContent = `#${n}`;
  $('[data-day-date]').textContent = cal.label(n);
  const fcEl = $('[data-forecast]');
  fcEl.dataset.level = fc.level;
  fcEl.innerHTML = `${artImg(`icons/forecast-${fc.name.toLowerCase()}.webp`, 'forecast__icon') || '<span class="forecast__icon forecast__icon--plain" aria-hidden="true">❄</span>'}
    <div class="forecast__text">
      <p class="forecast__label">Today's forecast</p>
      <p class="forecast__name">${fc.name}</p>
      <p class="forecast__blurb">${fc.blurb}</p>
    </div>
    <div class="forecast__heat" role="img" aria-label="Difficulty ${fc.level} of 7">
      <span class="forecast__bar">${Array.from({ length: 7 }, (_, k) => `<i class="${k < fc.level ? 'on' : ''}"></i>`).join('')}</span>
      <span class="forecast__level">${fc.level}/7</span>
    </div>`;
  $('[data-day-icicles]').innerHTML = ps.map((p, i) => {
    const s = day.ice[i];
    const status = !s ? 'new' : s.status === 'playing' ? 'playing' : s.status;
    const label = { new: 'Not started', playing: 'In progress', won: 'Full melt', melted: 'Meltdown', stuck: 'Frozen', stopped: 'Stopped' }[status];
    const score = s && s.status !== 'playing' ? (s.puddle.reduce((a, d) => a + d.points, 0) + (s.status === 'won' ? lex.bonus(p.w) : 0)) : null;
    const icicle = artImg(`props/icicle-${['small', 'medium', 'large'][i]}.webp`, 'mini__art')
      || '<svg viewBox="0 0 40 46" aria-hidden="true"><path d="M2 4h36l-5 8-3 14-4-9-3 24-4-20-3 9-3-16-3 7-4-9z"/></svg>';
    return `<li class="mini mini--${i} is-${status}">
      <span class="mini__ice">${icicle}</span>
      <b>${SIZE_NAMES[i]}</b>
      <span class="mini__len">${p.w.length} letters</span>
      <span class="mini__state">${score !== null ? `${label} · <em>${score} pts</em>` : label}</span></li>`;
  }).join('');
  const done = day.ice.filter((s) => s && s.status !== 'playing').length;
  const started = day.ice.some((s) => s && (s.trail?.length ?? 0) > 1);
  $('[data-play-label]').textContent = done === 3 ? 'See today’s melt' : started ? 'Keep melting' : 'Play today’s melt';
  const { current } = store.streaks(n);
  $('[data-streak]').innerHTML = current ? `<b>${current}</b>-day streak` : 'Start your streak today';
  fitTitle();
}

/** Last resort after the CSS height steps: shrink the title column so nothing ever needs scrolling. */
export function fitTitle() {
  const t = $('#title');
  const inner = $('.title__inner');
  if (!t || !inner || t.hidden) return;
  t.style.setProperty('--fit', 1);
  const overflow = t.scrollHeight - t.clientHeight;
  if (overflow <= 0) return;
  const h = inner.offsetHeight;
  t.style.setProperty('--fit', Math.max(0.5, (h - overflow - 4) / h).toFixed(3));
}
let fitQueued = false;
addEventListener('resize', () => {
  if (fitQueued) return;
  fitQueued = true;
  requestAnimationFrame(() => { fitQueued = false; fitTitle(); });
});
document.fonts?.ready.then(() => fitTitle());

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

/** Preloader finished: letters drop in, then the card and Mel arrive. */
export function introTitle() {
  if (reduced()) return;
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
  tl.from('.scene__sky', { scale: 1.08, opacity: 0.4, duration: 2.2, ease: 'power2.out' }, 0)
    .from('.logo__tile', { y: -140, rotate: () => gsap.utils.random(-25, 25), opacity: 0, duration: 1, stagger: 0.06, ease: 'back.out(1.7)' }, 0.35)
    .from('[data-reveal]', { y: 30, opacity: 0, duration: 0.9, stagger: 0.12 }, 0.8)
    .from('.mascot', { x: 120, rotate: 12, opacity: 0, duration: 1.1, ease: 'back.out(1.4)' }, 1.0)
    .from('.title__foot', { opacity: 0, duration: 0.8 }, 1.2);
  return tl;
}

/**
 * Title -> game, "The Big Melt": the Play button squashes and loses its snow cap,
 * a heat burst rolls out from it, the MELTDOWN letters stretch and run, then a sheet
 * of liquid ice pours over the screen and drains away to reveal the game.
 */
let melting = false;
export function toGame(showGame, { title: label = '', sub = '', sfx } = {}) {
  const title = $('#title');
  const game = $('#board');
  const reveal = () => {
    title.hidden = true;
    game.hidden = false;
    document.body.classList.add('is-playing');
    showGame();
  };
  if (reduced()) { reveal(); return; }
  if (melting) return;
  melting = true;

  const btn = $('.daycard__play');
  const r = btn?.getBoundingClientRect();
  const heat = document.createElement('div');
  heat.className = 'heatburst';
  if (r) heat.style.setProperty('--x', `${r.left + r.width / 2}px`), heat.style.setProperty('--y', `${r.top + r.height / 2}px`);
  document.body.appendChild(heat);

  const tl = gsap.timeline();
  if (btn) {
    tl.to(btn, { scaleX: 1.06, scaleY: 0.86, duration: 0.09, ease: 'power2.out' }, 0)
      .to(btn, { scaleX: 1, scaleY: 1, duration: 0.5, ease: 'elastic.out(1.1, .4)' }, 0.09);
    const cap = btn.querySelector('.btn__cap');
    if (cap) tl.to(cap, { y: 90, x: 30, rotate: 18, opacity: 0, duration: 0.6, ease: 'power2.in' }, 0.05);
  }
  tl.fromTo(heat, { opacity: 0, scale: 0.2 }, { opacity: 1, scale: 1, duration: 0.35, ease: 'power2.out' }, 0.02)
    .to(heat, { opacity: 0, duration: 0.5, ease: 'power1.in' }, 0.4)
    .to('.logo__tile', {
      scaleY: 1.9, y: () => gsap.utils.random(70, 150), opacity: 0, transformOrigin: '50% 0%',
      duration: 0.7, stagger: { each: 0.035, from: 'center' }, ease: 'power2.in',
    }, 0.08)
    .to('.title__tag', { y: 24, opacity: 0, duration: 0.35, ease: 'power2.in' }, 0.12)
    .to('.mascot', { x: 140, rotate: 14, opacity: 0, duration: 0.5, ease: 'power2.in' }, 0.1)
    .to(['.daycard', '.title__foot'], { y: 50, scale: 0.97, duration: 0.8, ease: 'power2.in' }, 0.18);

  let drips = 0;
  const dripTimer = sfx ? setInterval(() => { sfx.drip(0.8 + Math.random() * 0.6); if (++drips > 6) clearInterval(dripTimer); }, 120) : 0;
  setTimeout(() => {
    meltWipe({
      title: label,
      sub,
      onCovered: () => {
        reveal();
        sfx?.splash();
        heat.remove();
        gsap.set(['.daycard', '.title__foot', '.title__tag', '.mascot', '.logo__tile', '.daycard__play', '.btn__cap'], { clearProps: 'transform,opacity,translate,rotate,scale,transformOrigin' });
        gsap.fromTo('.bar, .tabs', { y: -24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.7, stagger: 0.08, ease: 'expo.out', delay: 0.45 });
        gsap.fromTo('.controls', { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: 0.7, ease: 'expo.out', delay: 0.85 });
        gsap.fromTo('.thermo, .gauge, .puddle', { opacity: 0 }, { opacity: 1, duration: 0.8, delay: 0.7 });
      },
      onDone: () => { melting = false; clearInterval(dripTimer); },
    });
  }, 230);
}

export function toTitle(after) {
  const title = $('#title');
  const game = $('#board');
  document.body.classList.remove('is-playing', 'is-done');
  game.hidden = true;
  title.hidden = false;
  after?.();
  fitTitle();
  if (reduced()) return;
  gsap.set(['.logo__tile', '.title__tag', '.daycard', '.title__foot', '.mascot'], { clearProps: 'transform,opacity,translate,rotate,scale,transformOrigin' });
  introTitle();
}
