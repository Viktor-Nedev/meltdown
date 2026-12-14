import { gsap } from 'gsap';
import { SIZE_NAMES, msToMidnight, formatCountdown } from '../game/daily.js';
import { Icicle } from '../game/engine.js';
import * as store from '../game/store.js';
import { shareText, share } from '../game/share.js';
import { renderTree } from './tree.js';
import { sfx } from './audio.js';
import { artImg } from '../modules/art.js';
import { drawStoryCard, shareStoryCard } from './storycard.js';

const $ = (s, r = document) => r.querySelector(s);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function openDialog(id) {
  const d = document.getElementById(id);
  if (!d || d.open) return d;
  d.showModal();
  document.body.classList.add('has-dialog');
  if (!reduced()) gsap.fromTo(d.querySelector('.sheet__inner'), { y: 60, opacity: 0, rotate: -1 }, { y: 0, opacity: 1, rotate: 0, duration: 0.55, ease: 'expo.out' });
  return d;
}

export function closeDialog(d) {
  if (!d?.open) return;
  const done = () => { d.close(); if (!document.querySelector('dialog[open]')) document.body.classList.remove('has-dialog'); };
  if (reduced()) return done();
  gsap.to(d.querySelector('.sheet__inner'), { y: 40, opacity: 0, duration: 0.25, ease: 'power2.in', onComplete: done });
}

export function initDialogs() {
  document.querySelectorAll('dialog.sheet').forEach((d) => {
    d.addEventListener('click', (e) => {
      if (e.target === d || e.target.closest('[data-close]')) closeDialog(d);
    });
    d.addEventListener('cancel', (e) => { e.preventDefault(); closeDialog(d); });
    d.addEventListener('close', () => { if (d.id === 'dlg-howto') stopDemo(); });
  });
}

// ------------------------------------------------------------------ how to play (animated demo)
const DEMO = ['string', 'sting', 'sing', 'sin', 'in', 'i'];
let demoTl = null;

export function openHowTo(values) {
  openDialog('dlg-howto');
  startDemo(values);
}

function startDemo(values) {
  stopDemo();
  const ice = $('[data-demo-icicle]');
  const pud = $('[data-demo-puddle]');
  const draw = (w) => {
    ice.innerHTML = [...w].map((c, i) => `<span class="dtile" data-k="${i}">${c}<i></i></span>`).join('');
  };
  const run = () => {
    let step = 0;
    draw(DEMO[0]);
    pud.innerHTML = '';
    const tl = gsap.timeline({ repeat: -1, repeatDelay: 1.2, onRepeat: () => { step = 0; draw(DEMO[0]); pud.innerHTML = ''; } });
    for (let s = 1; s < DEMO.length; s++) {
      tl.add(() => {
        const prev = DEMO[step];
        const next = DEMO[step + 1];
        let k = 0;
        while (k < next.length && prev[k] === next[k]) k++;
        const t = ice.querySelector(`[data-k="${k}"]`);
        if (!t) return;
        t.classList.add('is-sel');
        gsap.to(t, {
          delay: 0.45, scaleY: 0.1, opacity: 0, y: 20, duration: 0.35, ease: 'power2.in', transformOrigin: '50% 100%',
          onComplete: () => {
            const li = document.createElement('li');
            li.innerHTML = `${prev[k]}<small>${(values[prev[k]] ?? 1) * prev.length}</small>`;
            pud.append(li);
            gsap.from(li, { scale: 0, y: -20, duration: 0.5, ease: 'back.out(2)' });
            step++;
            draw(next);
          },
        });
      }, s === 1 ? 0.6 : '+=1.15');
    }
    demoTl = tl;
  };
  if (reduced()) { draw(DEMO[0]); return; }
  run();
}

function stopDemo() { demoTl?.kill(); demoTl = null; }

// ------------------------------------------------------------------ melt tree
export function openTree(lex, ice, index) {
  const d = openDialog('dlg-tree');
  const info = renderTree($('[data-tree]', d), lex, ice);
  $('[data-tree-eyebrow]', d).textContent = `${SIZE_NAMES[index]} icicle · the melt tree`;
  const bestRoute = [ice.start, ...info.best.route.map((s) => (s.move === 'freeze' ? `❄${s.word}` : s.word))].map((w) => w.toUpperCase());
  $('[data-tree-title]', d).innerHTML = `${ice.start.toUpperCase()}: ${info.total ? `${info.total} way${info.total > 1 ? 's' : ''} down to ${ice.core}` : `the core (${ice.core}) needs a refreeze`}`;
  const extra = document.createElement('div');
  extra.className = 'tree-facts';
  extra.innerHTML = `
    <p><span>Your score</span><em><b>${ice.score}</b> / ${info.best.score}${ice.score >= info.best.score ? ' 🏆' : ''}</em></p>
    <p><span>Best route</span><em>${bestRoute.join(' › ')}</em></p>
    <p><span>Your route</span><em>${ice.route.map((w) => w.toUpperCase()).join(' › ')}</em></p>
    <p><span>Words in the tree</span><em>${info.size}</em></p>`;
  d.querySelector('.tree-facts')?.remove();
  $('[data-tree]', d).before(extra);
}

// ------------------------------------------------------------------ stats
function finishedIcicles(lex, puzzles, cal) {
  const out = [];
  for (const [n, day] of Object.entries(store.allDays())) {
    day.ice.forEach((s, i) => {
      if (!s || s.status === 'playing') return;
      const p = puzzles.days[cal.index(+n)][i];
      out.push({ n: +n, i, ice: new Icicle(lex, p, s) });
    });
  }
  return out;
}

export function openStats({ lex, puzzles, cal }) {
  const d = openDialog('dlg-stats');
  const today = cal.today();
  const all = finishedIcicles(lex, puzzles, cal);
  const days = Object.values(store.allDays());
  const played = days.filter((x) => x.ice.every((s) => s && s.status !== 'playing')).length;
  const { current, best } = store.streaks(today);
  const wins = all.filter((x) => x.ice.won).length;
  const perfect = all.filter((x) => x.ice.score >= x.ice.max).length;
  const points = all.reduce((a, x) => a + x.ice.score, 0);
  const buckets = [
    { label: 'Core ✓', test: (x) => x.ice.won },
    { label: '+1', test: (x) => !x.ice.won && x.ice.status !== 'melted' && x.ice.word.length - x.ice.core === 1 },
    { label: '+2', test: (x) => !x.ice.won && x.ice.status !== 'melted' && x.ice.word.length - x.ice.core === 2 },
    { label: '+3', test: (x) => !x.ice.won && x.ice.status !== 'melted' && x.ice.word.length - x.ice.core === 3 },
    { label: '+4 or more', test: (x) => !x.ice.won && x.ice.status !== 'melted' && x.ice.word.length - x.ice.core >= 4 },
    { label: 'Meltdown 🔥', test: (x) => x.ice.status === 'melted' },
  ].map((b) => ({ ...b, count: all.filter(b.test).length, today: all.some((x) => x.n === today && b.test(x)) }));
  const top = Math.max(1, ...buckets.map((b) => b.count));
  const bestBy = [0, 1, 2].map((i) => Math.max(0, ...all.filter((x) => x.i === i).map((x) => x.ice.score)));
  const pctAvg = all.length ? Math.round((all.reduce((a, x) => a + x.ice.score / x.ice.max, 0) / all.length) * 100) : 0;

  $('[data-stats]', d).innerHTML = `
    <div class="stats__main">
    <div class="stat-grid">
      <p><b>${played}</b><span>days played</span></p>
      <p><b>${current}</b><span>current streak</span></p>
      <p><b>${best}</b><span>best streak</span></p>
      <p><b>${all.length ? Math.round((wins / all.length) * 100) : 0}%</b><span>full melts</span></p>
      <p><b>${points}</b><span>total points</span></p>
      <p><b>${perfect}</b><span>perfect ${artImg('props/trophy.webp', 'stat__trophy') || '🏆'}</span></p>
    </div>
    <h3 class="stats__h">Personal bests <small>average ${pctAvg}% of the max score</small></h3>
    <ul class="bests">${SIZE_NAMES.map((s, i) => `<li><span>${'🧊'.repeat(i + 1)}</span><em>${s}</em><b>${bestBy[i]}</b></li>`).join('')}</ul>
    </div>
    <div class="stats__side">
    <h3 class="stats__h">How deep you melt <small>letters left above the core · ${all.length} icicles</small></h3>
    <ul class="histo">${buckets.map((b) => `<li class="${b.today ? 'is-today' : ''}"><span>${b.label}</span><i style="--w:${b.count / top}"><b>${b.count}</b></i></li>`).join('')}</ul>
    </div>
    ${all.length ? '' : '<p class="sheet__note">Melt your first icicle to start the record.</p>'}`;
  if (!reduced()) gsap.from(d.querySelectorAll('.histo i'), { scaleX: 0, transformOrigin: '0 50%', duration: 0.8, stagger: 0.06, ease: 'power3.out', delay: 0.15 });
}

// ------------------------------------------------------------------ archive
export function openArchive({ cal, onPick }) {
  const d = openDialog('dlg-archive');
  const box = $('[data-archive]', d);
  const today = cal.today();
  const months = new Map();
  for (let n = 1; n <= today; n++) {
    const date = cal.dateOf(n);
    const key = `${date.getUTCFullYear()}-${date.getUTCMonth()}`;
    (months.get(key) ?? months.set(key, []).get(key)).push(n);
  }
  const html = [...months.entries()].reverse().map(([, nums]) => {
    const first = cal.dateOf(nums[0]);
    const lead = (first.getUTCDay() + 6) % 7;
    const title = first.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    const cells = nums.map((n) => {
      const day = store.getDay(n);
      const dots = day.ice.map((s) => `<i class="dot dot--${!s ? 'none' : s.status === 'won' ? 'won' : s.status === 'melted' ? 'melted' : s.status === 'playing' ? 'playing' : 'done'}"></i>`).join('');
      const label = `Day ${n}, ${cal.label(n)}`;
      return `<button class="cal__day${n === today ? ' is-today' : ''}${day.completedLive ? ' is-live' : ''}" data-day="${n}" aria-label="${label}">
        <span>${cal.dateOf(n).getUTCDate()}</span><small>#${n}</small><em>${dots}</em></button>`;
    }).join('');
    const pad = '<i class="cal__pad"></i>'.repeat(lead);
    return `<section class="cal"><h3>${title}</h3><div class="cal__head">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x) => `<span>${x}</span>`).join('')}</div><div class="cal__grid">${pad}${cells}</div></section>`;
  }).join('');
  box.innerHTML = html + `<p class="cal__legend"><i class="dot dot--won"></i>full melt <i class="dot dot--done"></i>finished <i class="dot dot--melted"></i>meltdown <i class="dot dot--playing"></i>in progress</p>`;
  box.onclick = (e) => {
    const b = e.target.closest('[data-day]');
    if (!b) return;
    closeDialog(d);
    onPick(+b.dataset.day);
  };
}

// ------------------------------------------------------------------ day summary + share
let countdownTimer = null;
export function openSummary({ cal, dayNo, icicles }) {
  const d = openDialog('dlg-day');
  const today = cal.today();
  const live = dayNo === today;
  const total = icicles.reduce((a, x) => a + x.score, 0);
  const max = icicles.reduce((a, x) => a + x.max, 0);
  const fulls = icicles.filter((x) => x.won).length;
  const { current } = store.streaks(today);
  const text = shareText(dayNo, icicles);
  $('[data-summary-eyebrow]', d).textContent = `Meltdown #${dayNo} · ${cal.label(dayNo)}`;
  $('[data-summary-title]', d).textContent = fulls === 3 ? 'Three full melts!' : fulls ? `${fulls} of 3 full melts` : 'All three icicles are done';
  $('[data-summary]', d).innerHTML = `
    <div class="summary__total"><b data-total>0</b><span>/ ${max} points</span></div>
    <ul class="summary__rows">${icicles.map((x, i) => `
      <li class="${x.won ? 'is-won' : ''}"><span>${'🧊'.repeat(i + 1)}</span><span class="summary__word">${x.start.toUpperCase()} → ${x.word.toUpperCase()}</span><span>${x.score}/${x.max}</span></li>`).join('')}</ul>
    <div class="summary__share">
      <button class="summary__story" data-story-preview aria-label="Open your story card"><span>making your card…</span></button>
      <div class="summary__share-actions">
        <button class="btn btn--sun" data-share-img disabled>Share image</button>
        <button class="chipbtn" data-share>Copy text</button>
        <p class="summary__hint">A story-sized card, no spoilers.</p>
      </div>
    </div>
    <p class="summary__meta">${live ? `🔥 Streak: <b>${current}</b> day${current === 1 ? '' : 's'} · ` : 'Archive day · '}next freeze in <time data-next>${formatCountdown(msToMidnight())}</time></p>`;
  const totalEl = $('[data-total]', d);
  const o = { v: 0 };
  gsap.to(o, { v: total, duration: reduced() ? 0 : 1.2, ease: 'power2.out', onUpdate: () => { totalEl.textContent = Math.round(o.v); } });
  $('[data-share]', d).onclick = async (e) => {
    const btn = e.currentTarget;
    const r = await share(text);
    sfx.tick();
    btn.textContent = r === 'copied' ? 'Copied ✓' : r === 'shared' ? 'Shared ✓' : r === 'failed' ? 'Copy failed' : 'Copy text';
  };
  // the story card is drawn in the background; the preview opens the full picture
  const shareImg = $('[data-share-img]', d);
  const preview = $('[data-story-preview]', d);
  drawStoryCard({ dayNo, dateLabel: cal.label(dayNo), forecast: cal.forecast(dayNo)?.name, icicles, streak: live ? current : 0 }).then((card) => {
    const url = card.toDataURL('image/png');
    preview.innerHTML = `<img src="${url}" alt="Your Meltdown #${dayNo} story card" />`;
    preview.onclick = () => window.open()?.document.write(`<title>Meltdown #${dayNo}</title><body style="margin:0;background:#050b1c;display:grid;place-items:center;min-height:100vh"><img src="${url}" style="max-height:100vh;max-width:100%"></body>`);
    shareImg.disabled = false;
    shareImg.onclick = async () => {
      const r = await shareStoryCard(card, { dayNo, text });
      sfx.tick();
      shareImg.textContent = r === 'shared' ? 'Shared ✓' : r === 'saved' ? 'Saved ✓' : r === 'failed' ? 'Try again' : 'Share image';
    };
  }).catch(() => { preview.hidden = true; shareImg.hidden = true; });
  clearInterval(countdownTimer);
  countdownTimer = setInterval(() => {
    const t = $('[data-next]', d);
    if (!d.open || !t) { clearInterval(countdownTimer); return; }
    t.textContent = formatCountdown(msToMidnight());
  }, 1000);
}
