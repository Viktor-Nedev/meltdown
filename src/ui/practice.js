import { gsap } from 'gsap';
import { openDialog, closeDialog } from './dialogs.js';
import { sfx } from './audio.js';

/**
 * First-time practice: one short word to melt by hand before the real game.
 * It teaches the one rule (what's left must be a word), shows points dropping into
 * the puddle, lets a miss cost heat, and lights up the letters that can melt if
 * the player hesitates or misses.
 */
const START = 'string';
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s);

export function openPractice({ lex, values, onDone }) {
  const d = openDialog('dlg-practice');
  if (!d) return;
  const ice = $('[data-p-ice]', d);
  const pud = $('[data-p-puddle]', d);
  const say = $('[data-p-say]', d);
  const heatEl = $('[data-p-heat]', d);
  const scoreEl = $('[data-p-score]', d);
  const go = $('[data-p-go]', d);
  const skip = $('[data-p-skip]', d);
  const core = lex.core?.(START) ?? 1;
  $('[data-p-title]', d).innerHTML = `Melt <b>${START.toUpperCase()}</b> down to ${core === 1 ? 'one letter' : `${core} letters`}`;

  let word = START;
  let heat = 0;
  let score = 0;
  let melts = 0;
  let busy = false;
  let idle = 0;
  const valid = (w) => [...w].map((_, i) => i).filter((i) => lex.has(w.slice(0, i) + w.slice(i + 1)));

  const draw = () => {
    ice.innerHTML = [...word].map((c, i) => `<button class="dtile ptile" data-k="${i}" aria-label="Melt ${c.toUpperCase()}">${c}<i></i></button>`).join('');
  };
  const message = (html, tone = '') => {
    say.innerHTML = html;
    say.dataset.tone = tone;
    if (!reduced()) gsap.fromTo(say, { y: 6, opacity: 0 }, { y: 0, opacity: 1, duration: 0.3 });
  };
  const hint = () => {
    const ok = valid(word);
    ice.querySelectorAll('.ptile').forEach((t) => t.classList.toggle('is-hint', ok.includes(+t.dataset.k)));
  };
  const armIdle = () => {
    clearTimeout(idle);
    idle = setTimeout(() => { hint(); if (!melts) message('Psst — the <b>glowing</b> letters can melt.'); }, 6000);
  };
  const finish = (won) => {
    clearTimeout(idle);
    go.hidden = false;
    skip.hidden = true;
    if (won) {
      sfx.win();
      message(`<b>Full melt!</b> That's the whole game. Every day brings three new icicles, and the longer the word when you melt a rare letter, the more it's worth.`, 'won');
    } else {
      message('No letter can melt from here. In the real game, <b>Refreeze</b> can take a drop back to get unstuck.');
    }
    if (!reduced()) gsap.fromTo(go, { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5, ease: 'back.out(2)' });
    go.focus({ preventScroll: true });
  };

  const melt = (i) => {
    if (busy) return;
    const next = word.slice(0, i) + word.slice(i + 1);
    const tile = ice.querySelector(`[data-k="${i}"]`);
    if (!lex.has(next)) {
      heat = Math.min(100, heat + 20);
      heatEl.textContent = `${heat}°`;
      heatEl.classList.add('is-hot');
      sfx.sizzle();
      message(`<b>${next.toUpperCase()}</b> isn't a word, so the ice won't give. <span class="hot">+20°</span> · in the real game, 100° and the icicle collapses.`, 'hot');
      if (!reduced()) gsap.fromTo(tile, { x: 0 }, { keyframes: { x: [-8, 7, -5, 4, 0] }, duration: 0.4 });
      hint();
      armIdle();
      return;
    }
    busy = true;
    clearTimeout(idle);
    const letter = word[i];
    const points = (values?.[letter] ?? 1) * word.length;
    const before = word;
    word = next;
    melts += 1;
    score += points;
    sfx.drip(1 + melts * 0.05);
    const after = () => {
      draw();
      pud.insertAdjacentHTML('beforeend', `<li>${letter}<small>${points}</small></li>`);
      if (!reduced()) gsap.fromTo(pud.lastElementChild, { scale: 0.2, y: -16 }, { scale: 1, y: 0, duration: 0.5, ease: 'elastic.out(1, .45)' });
      sfx.splash();
      scoreEl.textContent = `${score} pts`;
      busy = false;
      const left = valid(word);
      if (word.length <= core) { finish(true); return; }
      if (!left.length) { finish(false); return; }
      if (melts === 1) message(`<b>${before.toUpperCase()} → ${word.toUpperCase()}</b>. The letter dripped into the puddle for <b>${points}</b> points: its value × the length of the word. Keep going!`);
      else if (melts === 2) message('The other letters never move. Only melt the ones that leave a word.');
      else message(`Nice — <b>${word.toUpperCase()}</b>. ${word.length - core} more to go.`);
      armIdle();
    };
    if (reduced() || !tile) { after(); return; }
    gsap.timeline({ onComplete: after })
      .to(tile, { backgroundImage: 'linear-gradient(165deg, #fff3e0, #ffd29a 40%, #ff9a50)', duration: 0.12 })
      .to(tile, { scaleY: 0.1, scaleX: 0.6, y: 30, opacity: 0, transformOrigin: '50% 100%', duration: 0.38, ease: 'power2.in' });
  };

  draw();
  pud.innerHTML = '';
  heatEl.textContent = '0°';
  heatEl.classList.remove('is-hot');
  scoreEl.textContent = '0 pts';
  go.hidden = true;
  skip.hidden = false;
  message('Tap a letter to melt it. <b>What\'s left must still be a word.</b>');
  armIdle();

  ice.onclick = (e) => {
    const t = e.target.closest('.ptile');
    if (t) { sfx.unlock(); melt(+t.dataset.k); }
  };
  const close = () => { clearTimeout(idle); closeDialog(d); onDone?.(); };
  go.onclick = close;
  skip.onclick = close;
  d.addEventListener('close', () => clearTimeout(idle), { once: true });
}
