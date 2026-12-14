import { meltTile } from './lettermelt.js';
import { crackTile } from './crack.js';
import { gsap } from 'gsap';
import { Flip } from 'gsap/Flip';
import { Icicle, RULES } from '../game/engine.js';
import { SIZE_NAMES } from '../game/daily.js';
import * as store from '../game/store.js';
import { sfx } from './audio.js';
import { setHeat } from './scene.js';
import { artImg } from '../modules/art.js';

gsap.registerPlugin(Flip);

const $ = (s, root = document) => root.querySelector(s);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const rareClass = (v) => (v >= 8 ? 'is-epic' : v >= 5 ? 'is-rare' : v >= 3 ? 'is-uncommon' : '');
const hash = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
let tileSeq = 0;

const COACH = [
  'Tap a letter, then tap it again to melt it. What’s left must still be a word.',
  'Nice drip! Drops pool in the puddle — rarer letters melted while the icicle is long score more.',
];

export class Board {
  constructor({ lex, calendar, puzzles, events }) {
    this.lex = lex;
    this.cal = calendar;
    this.puzzles = puzzles;
    this.events = events; // { onIcicleDone(i), onDayDone(), openTree(icicle, i), openSummary() }
    this.el = {
      tabs: $('[data-tabs]'),
      icicle: $('[data-icicle]'),
      preview: $('[data-preview]'),
      drops: $('[data-drops]'),
      score: $('[data-score]'),
      heat: $('[data-heat]'),
      thermo: $('[data-thermo]'),
      gauge: $('[data-gauge]'),
      result: $('[data-result]'),
      controls: $('[data-controls]'),
      main: $('[data-action="commit"]'),
      mainLabel: $('[data-main-label]'),
      crack: $('[data-action="crack"]'),
      freeze: $('[data-action="freeze"]'),
      freezeLeft: $('[data-freeze-left]'),
      toast: $('[data-toast]'),
      stage: $('.stage'),
      ledge: $('.ledge'),
      puddle: $('[data-puddle]'),
      banner: $('[data-archive-banner]'),
    };
    this.day = null;
    this.icicles = [];
    this.active = 0;
    this.sel = null;
    this.mode = 'melt';
    this.freezeDrop = null;
    this.freezeSlot = null;
    this.hints = null;
    this.busy = false;
    this.ids = [];
    this._bind();
  }

  get ice() { return this.icicles[this.active]; }
  get live() { return this.day === this.cal.today(); }

  // ------------------------------------------------------------------ day / tabs
  openDay(n) {
    this.day = n;
    const puzzles = this.puzzles.days[this.cal.index(n)];
    const saved = store.getDay(n);
    this.icicles = puzzles.map((p, i) => new Icicle(this.lex, p, saved.ice[i]));
    const firstOpen = this.icicles.findIndex((ice) => !ice.done);
    this.renderBanner();
    const short = document.querySelector('[data-day-short]');
    if (short) short.textContent = `#${n} · ${this.cal.label(n, { weekday: 'short', month: 'short', day: 'numeric' })}`;
    const fc = document.querySelector('[data-forecast-short]');
    if (fc) fc.textContent = this.cal.forecast(n).name;
    this.select(firstOpen === -1 ? 0 : firstOpen, { animate: false });
  }

  renderBanner() {
    const b = this.el.banner;
    if (this.live) { b.hidden = true; return; }
    b.hidden = false;
    b.innerHTML = `<span>Archive · <b>#${this.day}</b> · ${this.cal.label(this.day)} — not counted in your streak</span><button class="link" data-action="today">Back to today</button>`;
  }

  renderTabs() {
    this.el.tabs.innerHTML = this.icicles.map((ice, i) => {
      const state = ice.won ? 'won' : ice.status === 'melted' ? 'melted' : ice.done ? 'done' : ice.melts ? 'playing' : 'new';
      const badge = { won: '✓', melted: '🔥', done: '•', playing: '…', new: '' }[state];
      return `<button class="tab tab--${i}" role="tab" data-tab="${i}" aria-selected="${i === this.active}" data-state="${state}"
        aria-label="${SIZE_NAMES[i]} icicle, ${ice.start.length} letters${state === 'won' ? ', full melt' : ice.done ? ', finished' : ''}">
        ${artImg(`props/icicle-${['small', 'medium', 'large'][i]}.webp`, 'tab__ice tab__ice--art') || '<svg class="tab__ice" viewBox="0 0 40 46" aria-hidden="true"><path d="M2 4h36l-5 8-3 14-4-9-3 24-4-20-3 9-3-16-3 7-4-9z"/></svg>'}
        <span class="tab__name">${SIZE_NAMES[i]}</span>
        <span class="tab__meta">${ice.start.length} letters${ice.done || ice.melts ? ` · ${ice.score} pts` : ''}</span>
        ${badge ? `<span class="tab__badge">${badge}</span>` : ''}
      </button>`;
    }).join('');
  }

  select(i, { animate = true } = {}) {
    if (this.busy) return;
    this.active = i;
    this.sel = null;
    this.hints = null;
    this.exitFreeze(false);
    this.ids = [...this.ice.word].map(() => `t${tileSeq++}`);
    this.renderTabs();
    this.renderAll();
    setHeat(this.ice.heat / RULES.maxHeat, { animate });
    if (animate && !reduced()) {
      gsap.fromTo('.tile', { y: -60, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, stagger: 0.035, ease: 'back.out(1.6)' });
    }
    if (this.ice.done) this.showResult(false);
  }

  // ------------------------------------------------------------------ rendering
  renderAll() {
    this.renderIcicle();
    this.renderPuddle();
    this.renderThermo();
    this.renderGauge();
    this.renderControls();
    this.renderPreview();
    this.el.result.hidden = true;
    this.el.controls.hidden = false;
    document.body.classList.toggle('is-done', this.ice.done);
    this.el.stage.dataset.status = this.ice.status;
  }

  tileHTML(ch, i, n) {
    const v = this.lex.values[ch] ?? 1;
    const id = this.ids[i];
    const center = 1 - Math.abs(i - (n - 1) / 2) / Math.max(1, n / 2);
    const tip = (0.55 + center * 0.9 + (hash(id) % 40) / 100).toFixed(2);
    const delay = -((hash(id) % 600) / 100).toFixed(2);
    return `<button class="tile ${rareClass(v)}" data-i="${i}" data-id="${id}" style="--tip:${tip};--drip-delay:${delay}s"
      aria-label="${ch.toUpperCase()}, worth ${v}">
      <span class="tile__block"><span class="tile__char">${ch}</span><span class="tile__val">${v}</span><i class="tile__glint"></i></span>
      <span class="tile__tip"></span><i class="tile__drip"></i>
    </button>`;
  }

  renderIcicle() {
    const w = this.ice.word;
    const parts = [];
    for (let i = 0; i < w.length; i++) {
      if (this.mode === 'freeze') parts.push(this.slotHTML(i));
      parts.push(this.tileHTML(w[i], i, w.length));
    }
    if (this.mode === 'freeze') parts.push(this.slotHTML(w.length));
    this.el.icicle.innerHTML = parts.join('');
    this.el.icicle.style.setProperty('--n', w.length);
    this.el.icicle.classList.toggle('is-freeze', this.mode === 'freeze');
    this.applySelection();
  }

  slotHTML(pos) {
    const on = this.freezeSlot === pos ? ' is-on' : '';
    return `<button class="slot${on}" data-slot="${pos}" aria-label="Freeze here, position ${pos + 1}"><span>+</span></button>`;
  }

  applySelection() {
    this.el.icicle.querySelectorAll('.tile').forEach((t) => {
      const i = +t.dataset.i;
      t.classList.toggle('is-sel', this.sel === i);
      t.classList.toggle('is-hint', !!this.hints?.indices?.includes(i));
      t.setAttribute('aria-pressed', String(this.sel === i));
      t.disabled = this.ice.done || this.mode === 'freeze';
    });
  }

  renderPuddle() {
    const ice = this.ice;
    this.el.drops.innerHTML = ice.puddle.map((d) => this.dropHTML(d)).join('');
    this.el.score.textContent = ice.score;
    this.el.puddle.classList.toggle('is-pick', this.mode === 'freeze');
    this.el.puddle.style.setProperty('--fill', Math.min(1, ice.puddle.length / Math.max(1, ice.start.length - ice.core)));
  }

  dropHTML(d) {
    const v = this.lex.values[d.letter] ?? 1;
    const chosen = this.freezeDrop === d.id ? ' is-chosen' : '';
    const hint = this.hints?.freezes?.some((f) => f.dropId === d.id) ? ' is-hint' : '';
    return `<li><button class="drop ${rareClass(v)}${chosen}${hint}" data-drop="${d.id}" ${this.mode === 'freeze' ? '' : 'tabindex="-1"'}
      aria-label="Drop ${d.letter.toUpperCase()}, ${d.points} points"><span class="drop__l">${d.letter}</span><span class="drop__p">${d.points}</span></button></li>`;
  }

  renderThermo() {
    const h = this.ice.heat;
    this.el.heat.textContent = h;
    this.el.thermo.style.setProperty('--h', h / RULES.maxHeat);
    this.el.thermo.setAttribute('aria-valuenow', h);
    this.el.thermo.classList.toggle('is-hot', h >= 60);
  }

  renderGauge() {
    const ice = this.ice;
    const rows = [];
    for (let n = ice.start.length; n >= ice.core; n--) {
      const cls = [n === ice.word.length ? 'is-now' : '', n > ice.word.length ? 'is-past' : '', n === ice.core ? 'is-core' : ''].join(' ');
      rows.push(`<li class="${cls}"><span>${n}</span>${n === ice.core ? '<b>core</b>' : ''}</li>`);
    }
    this.el.gauge.innerHTML = `<p class="gauge__label">depth</p><ol>${rows.join('')}</ol>`;
  }

  renderControls() {
    const ice = this.ice;
    const { main, mainLabel, crack, freeze, freezeLeft } = this.el;
    crack.disabled = !ice.canCrack || this.mode === 'freeze';
    crack.title = ice.canCrack ? 'Show which letters can melt (+30°)' : 'Too hot to crack';
    freeze.disabled = ice.done || (!ice.canFreeze && this.mode !== 'freeze');
    freeze.classList.toggle('is-active', this.mode === 'freeze');
    freezeLeft.textContent = this.mode === 'freeze' ? 'cancel' : ice.frozeUsed ? 'used' : ice.puddle.length ? '1 left' : 'melt first';
    if (this.mode === 'freeze') {
      const drop = ice.puddle.find((d) => d.id === this.freezeDrop);
      main.disabled = !(drop && this.freezeSlot !== null);
      mainLabel.innerHTML = !drop ? 'Pick a drop' : this.freezeSlot === null ? 'Pick a gap' : `Freeze <b>${drop.letter}</b>`;
    } else {
      main.disabled = this.sel === null || ice.done;
      mainLabel.innerHTML = this.sel === null ? 'Pick a letter' : `Melt <b>${ice.word[this.sel]}</b>`;
    }
    main.classList.toggle('is-ready', !main.disabled);
  }

  renderPreview() {
    const ice = this.ice;
    const p = this.el.preview;
    if (ice.done) { p.innerHTML = ''; return; }
    if (this.mode === 'freeze') {
      const drop = ice.puddle.find((d) => d.id === this.freezeDrop);
      if (!drop) p.innerHTML = '<span class="pv-hint">❄ Refreeze: pick a drop from the puddle — you give back its points.</span>';
      else if (this.freezeSlot === null) p.innerHTML = `<span class="pv-hint">Now tap a gap in the icicle to freeze <b>${drop.letter.toUpperCase()}</b> there.</span>`;
      else {
        const w = ice.previewFreeze(drop.letter, this.freezeSlot);
        p.innerHTML = `<span class="pv-word">${[...w].map((c, k) => `<i class="${k === this.freezeSlot ? 'is-new' : ''}">${c}</i>`).join('')}</span><span class="pv-q">?</span>`;
      }
      return;
    }
    if (this.sel === null) {
      const coach = store.settings.get('coach') ?? 0;
      const text = coach < 1 ? COACH[0] : this.hints ? (this.hints.indices.length ? 'The glinting letters can melt.' : 'No letter can melt — but a refreeze could save it.') : `Melt down to <b>${ice.core}</b> letter${ice.core > 1 ? 's' : ''} for a full melt.`;
      p.innerHTML = `<span class="pv-hint">${text}</span>`;
      return;
    }
    const w = ice.word;
    p.innerHTML = `<span class="pv-word">${[...w].map((c, k) => `<i class="${k === this.sel ? 'is-gone' : ''}">${c}</i>`).join('')}</span><span class="pv-arrow">→</span><span class="pv-word pv-word--next">${ice.previewMelt(this.sel)}</span><span class="pv-q">?</span>`;
  }

  // ------------------------------------------------------------------ input
  _bind() {
    this.el.tabs.addEventListener('click', (e) => {
      const t = e.target.closest('[data-tab]');
      if (t && +t.dataset.tab !== this.active) { sfx.whoosh(); this.select(+t.dataset.tab); }
    });
    this.el.icicle.addEventListener('click', (e) => {
      const slot = e.target.closest('[data-slot]');
      if (slot) return this.pickSlot(+slot.dataset.slot);
      const tile = e.target.closest('.tile');
      if (tile) this.tapTile(+tile.dataset.i);
    });
    this.el.drops.addEventListener('click', (e) => {
      const d = e.target.closest('[data-drop]');
      if (!d) return;
      if (this.mode !== 'freeze') {
        if (!this.ice.canFreeze) return this.toast(this.ice.frozeUsed ? 'Your refreeze for this icicle is used up.' : 'Nothing to refreeze yet.');
        this.enterFreeze();
      }
      this.pickDrop(d.dataset.drop);
    });
    this.el.main.addEventListener('click', () => this.commit());
    this.el.crack.addEventListener('click', () => this.crack());
    this.el.freeze.addEventListener('click', () => (this.mode === 'freeze' ? this.exitFreeze() : this.enterFreeze()));
    this.el.result.addEventListener('click', (e) => {
      const a = e.target.closest('[data-res]');
      if (!a) return;
      if (a.dataset.res === 'tree') this.events.openTree(this.ice, this.active);
      if (a.dataset.res === 'next') this.select(+a.dataset.to);
      if (a.dataset.res === 'summary') this.events.openSummary();
    });
    window.addEventListener('keydown', (e) => this.onKey(e));
  }

  onKey(e) {
    if (!document.body.classList.contains('is-playing') || document.querySelector('dialog[open]')) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    if (['1', '2', '3'].includes(k)) { this.select(+k - 1); return; }
    if (this.ice.done || this.busy) return;
    if (k === 'Escape') {
      if (this.mode === 'freeze') this.exitFreeze();
      else { this.sel = null; this.applySelection(); this.renderControls(); this.renderPreview(); }
      return;
    }
    if (k === 'Enter') {
      if (document.activeElement?.closest('.tile, .slot, .drop, button') && !document.activeElement.closest('.tile')) return;
      e.preventDefault();
      this.commit();
      return;
    }
    if (k === 'ArrowLeft' || k === 'ArrowRight') {
      e.preventDefault();
      const d = k === 'ArrowLeft' ? -1 : 1;
      if (this.mode === 'freeze' && this.freezeDrop) {
        const n = this.ice.word.length + 1;
        this.pickSlot(((this.freezeSlot ?? (d > 0 ? -1 : n)) + d + n) % n);
      } else if (this.mode === 'melt') {
        const n = this.ice.word.length;
        this.tapTile(((this.sel ?? (d > 0 ? -1 : n)) + d + n) % n, { toggle: false });
      }
      return;
    }
    if (/^[a-z]$/i.test(k)) {
      const ch = k.toLowerCase();
      if (this.mode === 'freeze') {
        const d = this.ice.puddle.find((x) => x.letter === ch);
        if (d) this.pickDrop(d.id);
        return;
      }
      const w = this.ice.word;
      const start = this.sel === null ? 0 : this.sel + 1;
      for (let s = 0; s < w.length; s++) {
        const i = (start + s) % w.length;
        if (w[i] === ch) { this.tapTile(i, { toggle: false }); return; }
      }
    }
  }

  tapTile(i, { toggle = true } = {}) {
    if (this.busy || this.ice.done || this.mode === 'freeze') return;
    if (this.sel === i && toggle) { this.commit(); return; }
    this.sel = i;
    sfx.select(i);
    this.applySelection();
    this.renderControls();
    this.renderPreview();
    const t = this.el.icicle.querySelector(`.tile[data-i="${i}"]`);
    if (t && !reduced()) gsap.fromTo(t.querySelector('.tile__block'), { rotate: -4 }, { rotate: 0, duration: 0.5, ease: 'elastic.out(1.2, .4)' });
  }

  commit() {
    if (this.busy || this.ice.done) return;
    if (this.mode === 'freeze') return this.commitFreeze();
    if (this.sel === null) return;
    const i = this.sel;
    const before = this.ice.word;
    const res = this.ice.melt(i);
    this.save();
    if (!res.ok) return this.onMiss(i, res);
    this.sel = null;
    this.hints = null;
    this.animateMelt(i, before, res);
  }

  // ------------------------------------------------------------------ melt
  animateMelt(i, before, res) {
    this.busy = true;
    const tile = this.el.icicle.querySelector(`.tile[data-i="${i}"]`);
    const others = [...this.el.icicle.querySelectorAll('.tile')].filter((t) => t !== tile);
    const done = () => {
      this.busy = false;
      this.afterMove(res);
    };
    sfx.drip(1 + (before.length - 6) * 0.04);
    if (reduced() || !tile) {
      this.ids.splice(i, 1);
      this.renderIcicle();
      this.renderPuddle();
      sfx.splash();
      done();
      return;
    }
    const target = this.dropTarget();
    const fly = document.createElement('i');
    fly.className = `fly-drop ${rareClass(this.lex.values[res.letter])}`;
    fly.textContent = res.letter;

    // heat: the neighbours shiver, steam lifts off the chosen letter
    sfx.sizzle();
    this.steam(tile);
    const near = [others[i - 1], others[i]].filter(Boolean).map((t) => t.querySelector('.tile__block'));
    gsap.fromTo(near, { rotate: 0 }, { keyframes: [{ rotate: -2.5 }, { rotate: 2 }, { rotate: -1 }, { rotate: 0 }], duration: 0.4, ease: 'none' });

    let landed = false;
    const land = () => {
      if (landed) return;
      landed = true;
      fly.remove();
      this.splash(target.x, target.y);
      sfx.splash();
      this.renderPuddle();
      const newDrop = this.el.drops.querySelector(`[data-drop="${res.drop.id}"]`);
      if (newDrop) gsap.fromTo(newDrop, { scale: 0.2, y: -14 }, { scale: 1, y: 0, duration: 0.6, ease: 'elastic.out(1, .45)' });
      this.bumpScore();
    };
    const close = () => {
      const state = Flip.getState(others);
      tile.remove();
      this.ids.splice(i, 1);
      others.forEach((t, k) => { t.dataset.i = k; });
      Flip.from(state, { duration: 0.5, ease: 'power3.inOut' });
    };

    const melt = meltTile(tile, {
      onDetach: (x, y) => {
        sfx.drip(0.9 + Math.random() * 0.2);
        document.body.append(fly);
        gsap.set(fly, { left: x, top: y, xPercent: -50, yPercent: -50, scaleX: 0.9, scaleY: 1.2 });
        gsap.timeline()
          .to(fly, { top: target.y, left: target.x, duration: 0.5, ease: 'power2.in' }, 0)
          .to(fly, { scaleY: 1.3, scaleX: 0.82, duration: 0.5, ease: 'power2.in' }, 0)
          .add(land, 0.5);
        setTimeout(land, 1400);
      },
    });
    setTimeout(close, melt.detachAt - 120);
    setTimeout(() => { this.renderIcicle(); done(); }, melt.detachAt + 560);
  }

  dropTarget() {
    const list = this.el.drops.getBoundingClientRect();
    const last = this.el.drops.lastElementChild?.getBoundingClientRect();
    const x = last ? Math.min(last.right + 26, list.right - 20) : list.left + 26;
    return { x, y: list.top + list.height / 2 };
  }

  splash(x, y) {
    const ring = document.createElement('i');
    ring.className = 'splash';
    document.body.append(ring);
    gsap.set(ring, { left: x, top: y, xPercent: -50, yPercent: -50 });
    gsap.fromTo(ring, { scale: 0.2, opacity: 0.9 }, { scale: 2.6, opacity: 0, duration: 0.8, ease: 'power2.out', onComplete: () => ring.remove() });
    for (let k = 0; k < 7; k++) {
      const p = document.createElement('i');
      p.className = 'splash-bead';
      document.body.append(p);
      const a = -Math.PI / 2 + (k - 3) * 0.34;
      gsap.set(p, { left: x, top: y });
      gsap.to(p, { x: Math.cos(a) * gsap.utils.random(18, 40), y: Math.sin(a) * gsap.utils.random(20, 46), duration: 0.32, ease: 'power2.out' });
      gsap.to(p, { y: '+=30', opacity: 0, duration: 0.35, delay: 0.3, ease: 'power2.in', onComplete: () => p.remove() });
    }
  }

  bumpScore() {
    const el = this.el.score;
    const from = +el.textContent || 0;
    const to = this.ice.score;
    const o = { v: from };
    gsap.to(o, { v: to, duration: 0.6, ease: 'power2.out', onUpdate: () => { el.textContent = Math.round(o.v); } });
    gsap.fromTo(el, { scale: 1.35 }, { scale: 1, duration: 0.6, ease: 'elastic.out(1, .4)' });
  }

  onMiss(i, res) {
    sfx.sizzle();
    this.renderThermo();
    this.renderControls();
    setHeat(this.ice.heat / RULES.maxHeat);
    const attempt = (res.attempt ?? '').toUpperCase();
    const left = Math.ceil((RULES.maxHeat - this.ice.heat) / RULES.missHeat);
    if (this.ice.status === 'melted') {
      this.toast(`${attempt} isn’t a word — and that was the last straw.`, 'hot');
      this.meltdown();
      return;
    }
    const tips = store.settings.get('missTips') ?? 0;
    const warn = tips < 3 || left <= 2;
    this.toast(`<b>${attempt}</b> isn’t a word. <span class="hot">+${RULES.missHeat}°</span>${warn ? ` · ${left} more miss${left === 1 ? '' : 'es'} and it collapses` : ''}`, 'hot');
    if (tips < 3) store.settings.set('missTips', tips + 1);
    const tile = this.el.icicle.querySelector(`.tile[data-i="${i}"]`) ?? this.el.icicle;
    if (!reduced()) {
      if (tile.classList.contains('tile')) { crackTile(tile); sfx.crack(); }
      gsap.fromTo(tile, { x: 0 }, { keyframes: { x: [-9, 8, -6, 5, -2, 0] }, duration: 0.45, ease: 'power1.out' });
      this.steam(tile);
      gsap.fromTo('.stage', { '--flash': 0.55 }, { '--flash': 0, duration: 0.8, ease: 'power2.out' });
      gsap.fromTo(this.el.thermo, { scale: 1.12 }, { scale: 1, duration: 0.6, ease: 'elastic.out(1, .4)' });
    }
  }

  steam(anchor) {
    const r = anchor.getBoundingClientRect();
    for (let k = 0; k < 6; k++) {
      const s = document.createElement('i');
      s.className = 'steam';
      document.body.append(s);
      gsap.set(s, { left: r.left + r.width * (0.2 + Math.random() * 0.6), top: r.top + r.height * 0.3, scale: 0.4 });
      gsap.to(s, { y: -70 - Math.random() * 40, x: (Math.random() - 0.5) * 40, scale: 1.6, opacity: 0, duration: 1.1 + Math.random() * 0.4, ease: 'power1.out', delay: k * 0.05, onComplete: () => s.remove() });
    }
  }

  // ------------------------------------------------------------------ refreeze
  enterFreeze() {
    if (this.busy) return;
    if (!this.ice.canFreeze) {
      this.toast(this.ice.frozeUsed ? 'Your refreeze for this icicle is used up.' : 'Melt a letter first — refreezing takes a drop back from the puddle.');
      return;
    }
    this.mode = 'freeze';
    this.sel = null;
    this.freezeDrop = this.ice.puddle.length === 1 ? this.ice.puddle[0].id : null;
    this.freezeSlot = null;
    sfx.freeze();
    this.renderIcicle();
    this.renderPuddle();
    this.renderControls();
    this.renderPreview();
    if (!reduced()) gsap.from('.slot', { scale: 0, duration: 0.4, stagger: 0.03, ease: 'back.out(2)' });
  }

  exitFreeze(render = true) {
    const was = this.mode === 'freeze';
    this.mode = 'melt';
    this.freezeDrop = null;
    this.freezeSlot = null;
    if (render && was) {
      this.renderIcicle();
      this.renderPuddle();
      this.renderControls();
      this.renderPreview();
    }
  }

  pickDrop(id) {
    this.freezeDrop = id;
    sfx.select(3);
    this.renderPuddle();
    this.renderControls();
    this.renderPreview();
    const d = this.el.drops.querySelector(`[data-drop="${id}"]`);
    if (d && !reduced()) gsap.fromTo(d, { y: 0 }, { y: -10, duration: 0.3, yoyo: true, repeat: 1, ease: 'power2.out' });
  }

  pickSlot(pos) {
    if (this.mode !== 'freeze') return;
    if (!this.freezeDrop) { this.toast('Pick a drop from the puddle first.'); return; }
    if (this.freezeSlot === pos) { this.commitFreeze(); return; }
    this.freezeSlot = pos;
    sfx.select(pos);
    this.el.icicle.querySelectorAll('.slot').forEach((s) => s.classList.toggle('is-on', +s.dataset.slot === pos));
    this.renderControls();
    this.renderPreview();
  }

  commitFreeze() {
    const drop = this.ice.puddle.find((d) => d.id === this.freezeDrop);
    if (!drop || this.freezeSlot === null) return;
    const pos = this.freezeSlot;
    const dropEl = this.el.drops.querySelector(`[data-drop="${drop.id}"]`);
    const slotEl = this.el.icicle.querySelector(`[data-slot="${pos}"]`);
    const res = this.ice.freeze(drop.id, pos);
    this.save();
    if (!res.ok) {
      this.onMiss(-1, res);
      if (slotEl && !reduced()) gsap.fromTo(slotEl, { x: 0 }, { keyframes: { x: [-6, 6, -4, 0] }, duration: 0.4 });
      this.freezeSlot = null;
      this.renderControls();
      this.renderPreview();
      this.el.icicle.querySelectorAll('.slot').forEach((s) => s.classList.remove('is-on'));
      return;
    }
    this.busy = true;
    const finish = () => {
      this.mode = 'melt';
      this.freezeDrop = null;
      this.freezeSlot = null;
      this.ids.splice(pos, 0, `t${tileSeq++}`);
      this.renderIcicle();
      this.renderPuddle();
      this.bumpScore();
      const t = this.el.icicle.querySelector(`.tile[data-i="${pos}"]`);
      if (t && !reduced()) {
        t.classList.add('is-new');
        gsap.fromTo(t, { scale: 0.2, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.7, ease: 'back.out(2.2)' });
        this.frost(t);
      }
      this.busy = false;
      this.toast(`❄ Refroze <b>${drop.letter.toUpperCase()}</b> → <b>${res.word.toUpperCase()}</b> <span class="cold">−${drop.points} pts</span>`);
      this.afterMove(res);
    };
    sfx.freeze();
    if (reduced() || !dropEl || !slotEl) { finish(); return; }
    const a = dropEl.getBoundingClientRect();
    const b = slotEl.getBoundingClientRect();
    const fly = document.createElement('i');
    fly.className = 'fly-drop is-freezing';
    fly.textContent = drop.letter;
    document.body.append(fly);
    dropEl.style.visibility = 'hidden';
    gsap.set(fly, { left: a.left + a.width / 2, top: a.top + a.height / 2, xPercent: -50, yPercent: -50 });
    gsap.timeline({ onComplete: () => { fly.remove(); finish(); } })
      .to(fly, { top: b.top + b.height / 2, left: b.left + b.width / 2, duration: 0.6, ease: 'power3.inOut' })
      .to(fly, { scale: 1.5, rotate: 180, duration: 0.6, ease: 'power2.inOut' }, 0)
      .to(fly, { scale: 0.4, opacity: 0, duration: 0.15 });
  }

  frost(tile) {
    const r = tile.getBoundingClientRect();
    for (let k = 0; k < 10; k++) {
      const s = document.createElement('i');
      s.className = 'frost-shard';
      document.body.append(s);
      const a = (k / 10) * Math.PI * 2;
      gsap.set(s, { left: r.left + r.width / 2, top: r.top + r.height / 3, rotate: (a * 180) / Math.PI });
      gsap.to(s, { x: Math.cos(a) * 60, y: Math.sin(a) * 60, opacity: 0, scale: 0.3, duration: 0.7, ease: 'power3.out', onComplete: () => s.remove() });
    }
  }

  // ------------------------------------------------------------------ crack
  crack() {
    if (this.busy || this.mode === 'freeze') return;
    const ice = this.ice;
    if (!ice.canCrack) { this.toast('Too hot to crack — one more crack would melt it.', 'hot'); return; }
    const res = ice.crack();
    this.save();
    this.hints = res;
    sfx.crack();
    setHeat(ice.heat / RULES.maxHeat);
    this.renderThermo();
    this.applySelection();
    this.renderPuddle();
    this.renderControls();
    this.renderPreview();
    const ledge = this.el.ledge;
    ledge.classList.remove('is-cracked');
    void ledge.offsetWidth;
    ledge.classList.add('is-cracked');
    if (!reduced()) gsap.fromTo('.ice', { x: 0 }, { keyframes: { x: [-4, 4, -3, 2, 0] }, duration: 0.35 });
    if (!res.indices.length) this.toast(res.freezes.length ? 'No letter can melt — but a <b>refreeze</b> can save this icicle.' : 'Nothing can melt.');
    else this.toast(`<b>${res.indices.length}</b> letter${res.indices.length > 1 ? 's' : ''} can melt. <span class="hot">+${RULES.crackHeat}°</span>`);
  }

  // ------------------------------------------------------------------ after every move
  afterMove() {
    const ice = this.ice;
    const coach = store.settings.get('coach') ?? 0;
    if (coach < 1) { store.settings.set('coach', 1); this.toast(COACH[1]); }
    this.renderTabs();
    this.renderGauge();
    this.renderThermo();
    this.renderControls();
    this.renderPreview();
    setHeat(ice.heat / RULES.maxHeat);
    if (ice.done) this.finish();
  }

  finish() {
    const ice = this.ice;
    this.el.stage.dataset.status = ice.status;
    document.body.classList.add('is-done');
    if (ice.won) {
      sfx.win();
      this.celebrate();
    } else if (ice.status === 'stuck') {
      sfx.stuck();
      if (!reduced()) gsap.fromTo('.tile__block', { filter: 'brightness(1)' }, { filter: 'brightness(.75) saturate(.6)', duration: 0.8 });
    }
    this.events.onIcicleDone?.(this.active);
    setTimeout(() => this.showResult(true), ice.won ? 900 : 700);
  }

  meltdown() {
    sfx.meltdown();
    document.body.classList.add('is-done');
    this.el.stage.dataset.status = 'melted';
    const tiles = [...this.el.icicle.querySelectorAll('.tile')];
    if (!reduced()) {
      gsap.to('.stage', { '--flash': 1, duration: 0.3, yoyo: true, repeat: 1 });
      gsap.to(tiles, { y: () => gsap.utils.random(160, 260), rotate: () => gsap.utils.random(-40, 40), opacity: 0, duration: 0.9, stagger: 0.06, ease: 'power2.in' });
    }
    this.renderTabs();
    this.renderControls();
    this.events.onIcicleDone?.(this.active);
    setTimeout(() => this.showResult(true), 1200);
  }

  celebrate() {
    if (reduced()) return;
    const box = this.el.stage.getBoundingClientRect();
    for (let k = 0; k < 46; k++) {
      const s = document.createElement('i');
      s.className = `confetti confetti--${k % 4}`;
      document.body.append(s);
      gsap.set(s, { left: box.left + box.width / 2, top: box.top + box.height * 0.35, rotate: Math.random() * 360 });
      gsap.to(s, {
        x: (Math.random() - 0.5) * box.width * 1.1,
        y: -Math.random() * box.height * 0.5,
        rotate: '+=' + (Math.random() * 540 - 270),
        duration: 0.7,
        ease: 'power3.out',
      });
      gsap.to(s, { y: '+=' + box.height * 0.9, opacity: 0, duration: 1.6, delay: 0.6, ease: 'power1.in', onComplete: () => s.remove() });
    }
    gsap.fromTo('.tile__block', { y: 0 }, { y: -18, duration: 0.25, yoyo: true, repeat: 1, stagger: 0.06, ease: 'power2.out' });
  }

  showResult(animate) {
    const ice = this.ice;
    const all = this.icicles.every((x) => x.done);
    const nextIdx = this.icicles.findIndex((x, k) => k !== this.active && !x.done);
    const head = {
      won: ['Full melt!', `You melted ${ice.start.toUpperCase()} all the way to its core.`],
      stuck: ['Frozen solid', `No letter can melt from ${ice.word.toUpperCase()}.`],
      melted: ['Meltdown!', 'The icicle hit 100° and collapsed into the puddle.'],
      stopped: ['Stopped', 'You called it here.'],
    }[ice.status] ?? ['Done', ''];
    const perfect = ice.score >= ice.max;
    const pct = Math.round((ice.score / ice.max) * 100);
    const counted = ice.won && ice.pureRoute;
    const route = ice.route.map((w) => w.toUpperCase());
    const routeHTML = route.length > 7 ? [...route.slice(0, 3), '…', ...route.slice(-3)] : route;
    const r = this.el.result;
    r.innerHTML = `
      <div class="result__card result--${ice.status}">
        ${artImg(`props/${{ won: 'mel-happy', melted: 'mel-melted' }[ice.status] ?? 'mel-worried'}.webp`, 'result__mel')}
        <p class="result__eyebrow">${SIZE_NAMES[this.active]} icicle · ${ice.start.length} → ${ice.word.length}${ice.core < ice.word.length ? ` <span>(core ${ice.core})</span>` : ''}</p>
        <h2 class="result__title">${head[0]}</h2>
        <p class="result__sub">${head[1]}</p>
        <div class="result__score">
          <p><b>${ice.score}</b><span>/ ${ice.max} max</span></p>
          <div class="result__bar" style="--p:${Math.min(1, ice.score / ice.max)}"><i></i></div>
          <p class="result__pct">${perfect ? `${artImg('props/trophy.webp', 'result__trophy') || '🏆'} Perfect score!` : `${pct}% of the best possible`}${ice.won ? ` · <span>+${ice.bonus} full-melt bonus</span>` : ''}</p>
        </div>
        <p class="result__route">${routeHTML.map((w) => `<span>${w}</span>`).join('<i>›</i>')}</p>
        <p class="result__paths">${counted ? `You found <b>1 of ${ice.paths}</b> melt path${ice.paths > 1 ? 's' : ''} to the core.` : ice.won ? 'You reached the core with a refreeze — a secret route!' : ice.paths ? `There ${ice.paths > 1 ? 'were' : 'was'} <b>${ice.paths}</b> path${ice.paths > 1 ? 's' : ''} to the core.` : 'This core could only be reached with a refreeze.'}</p>
        <div class="result__actions">
          <button class="btn btn--ice" data-res="tree">See the melt tree</button>
          ${all ? '<button class="btn btn--sun" data-res="summary">Today’s report</button>' : nextIdx >= 0 ? `<button class="btn btn--sun" data-res="next" data-to="${nextIdx}">Next: ${SIZE_NAMES[nextIdx]} →</button>` : ''}
        </div>
      </div>`;
    r.hidden = false;
    this.el.controls.hidden = true;
    if (animate && !reduced()) {
      gsap.fromTo(r.firstElementChild, { yPercent: 40, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.7, ease: 'expo.out' });
      const bar = r.querySelector('.result__bar i');
      gsap.fromTo(bar, { scaleX: 0 }, { scaleX: Math.min(1, ice.score / ice.max), duration: 1.1, delay: 0.3, ease: 'power3.out' });
    }
    if (all && animate) setTimeout(() => this.events.onDayDone?.(), 1400);
  }

  // ------------------------------------------------------------------ misc
  save() {
    store.saveIcicle(this.day, this.active, this.ice.toJSON(), { live: this.live });
  }

  toast(html, tone = '') {
    const t = this.el.toast;
    t.innerHTML = html;
    t.dataset.tone = tone;
    t.classList.remove('is-on');
    void t.offsetWidth;
    t.classList.add('is-on');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => t.classList.remove('is-on'), 3200);
  }
}
