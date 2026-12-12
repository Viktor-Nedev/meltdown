// Meltdown rules — pure logic, no DOM. Mirrors tools/generate.py exactly
// (tests/engine.test.mjs replays every generated puzzle against the Python numbers).
//
//   melt      remove one letter; the rest must be a word. The drop lands in the puddle worth
//             letter value × icicle length.
//   refreeze  once per icicle: take one drop back out of the puddle (its points leave with it)
//             and freeze its letter anywhere in the icicle; the result must be a word.
//   miss      a melt/refreeze that does not make a word heats the icicle by 20°.
//   crack     hint: +30°, shows every letter that can melt right now.
//   end       core reached (FULL MELT, bonus 5 × start length) · no move left · 100° (meltdown).

export const RULES = Object.freeze({ missHeat: 20, crackHeat: 30, maxHeat: 100 });

/** Front-coded word list (see encode_words in tools/generate.py) -> Set. */
export function decodeWords(blob) {
  const words = new Set();
  let prev = '';
  let i = 0;
  const n = blob.length;
  while (i < n) {
    const k = blob.charCodeAt(i) - 48;
    let j = i + 1;
    while (j < n) {
      const c = blob.charCodeAt(j);
      if (c >= 48 && c <= 57) break;
      j++;
    }
    prev = prev.slice(0, k) + blob.slice(i + 1, j);
    words.add(prev);
    i = j;
  }
  return words;
}

function countLetters(w) {
  const m = new Map();
  for (const ch of w) m.set(ch, (m.get(ch) ?? 0) + 1);
  return m;
}

export class Lexicon {
  constructor(words, values, bonusPerLetter) {
    this.words = words;
    this.values = values;
    this.bonusPerLetter = bonusPerLetter;
    this._children = new Map();
    this._core = new Map();
    this._paths = new Map();
  }

  has(w) { return this.words.has(w); }

  points(wordBefore, letter) { return (this.values[letter] ?? 1) * wordBefore.length; }

  bonus(start) { return this.bonusPerLetter * start.length; }

  /** Distinct valid melts of w -> [[child, letter], …] in position order. */
  children(w) {
    let ch = this._children.get(w);
    if (!ch) {
      const seen = new Map();
      for (let i = 0; i < w.length; i++) {
        const c = w.slice(0, i) + w.slice(i + 1);
        if (!seen.has(c) && this.words.has(c)) seen.set(c, w[i]);
      }
      ch = [...seen];
      this._children.set(w, ch);
    }
    return ch;
  }

  /** Words made by refreezing one puddle letter (start − w) anywhere -> Map word -> letter. */
  insertions(w, start) {
    const pool = countLetters(start);
    const have = countLetters(w);
    const res = new Map();
    for (const ch of [...pool.keys()].sort()) {
      if (pool.get(ch) > (have.get(ch) ?? 0)) {
        for (let i = 0; i <= w.length; i++) {
          const n = w.slice(0, i) + ch + w.slice(i);
          if (this.words.has(n) && !res.has(n)) res.set(n, ch);
        }
      }
    }
    return res;
  }

  /** The shortest length the icicle can reach (one refreeze allowed). */
  core(start) {
    if (this._core.has(start)) return this._core.get(start);
    const memo = new Map();
    const low = (w, used) => {
      const key = w + (used ? '|1' : '|0');
      if (memo.has(key)) return memo.get(key);
      let m = w.length;
      for (const [c] of this.children(w)) m = Math.min(m, low(c, used));
      if (!used) for (const n of this.insertions(w, start).keys()) m = Math.min(m, low(n, true));
      memo.set(key, m);
      return m;
    };
    const v = low(start, false);
    this._core.set(start, v);
    return v;
  }

  /** Number of melt-only paths from w down to length n. */
  pathsTo(w, n) {
    if (w.length === n) return 1;
    const key = `${w}|${n}`;
    if (this._paths.has(key)) return this._paths.get(key);
    let total = 0;
    for (const [c] of this.children(w)) total += this.pathsTo(c, n);
    this._paths.set(key, total);
    return total;
  }

  /** Every word reachable from start by melting -> Map word -> [children]. */
  tree(start) {
    const out = new Map();
    const stack = [start];
    while (stack.length) {
      const w = stack.pop();
      if (out.has(w)) continue;
      const kids = this.children(w).map(([c]) => c);
      out.set(w, kids);
      stack.push(...kids);
    }
    return out;
  }

  /**
   * Highest possible score + one route. Same algorithm as best_score() in tools/generate.py:
   * phase B = best melt-only finish from any word; phase A walks the melt DAG forward from the
   * start, optionally with one melt "excluded" (the drop a refreeze will take back).
   */
  bestScore(start) {
    const core = this.core(start);
    const bonus = this.bonus(start);
    const finish = new Map();
    const B = (w) => {
      let r = finish.get(w);
      if (r) return r;
      if (w.length === core) r = { score: bonus, route: [] };
      else {
        r = { score: 0, route: [] };
        for (const [c, letter] of this.children(w)) {
          const sub = B(c);
          const s = sub.score + this.points(w, letter);
          if (s > r.score) r = { score: s, route: [{ move: 'melt', word: c, letter }, ...sub.route] };
        }
      }
      finish.set(w, r);
      return r;
    };

    let best = B(start);
    const order = [...this.tree(start).keys()].sort((a, b) => b.length - a.length);
    const a0 = new Map([[start, { score: 0, route: [] }]]);
    const a1 = new Map(); // `${word}|${letter}` -> {word, ch, score, route}
    const keep = (table, key, val) => {
      const cur = table.get(key);
      if (!cur || val.score > cur.score) table.set(key, val);
    };

    for (const w of order) {
      if (w.length === core) continue;
      const here = [...a1.values()].filter((v) => v.word === w);
      for (const [c, letter] of this.children(w)) {
        const p = this.points(w, letter);
        const s0 = a0.get(w);
        if (s0) {
          keep(a0, c, { score: s0.score + p, route: [...s0.route, { move: 'melt', word: c, letter }] });
          keep(a1, `${c}|${letter}`, { word: c, ch: letter, score: s0.score, route: [...s0.route, { move: 'melt*', word: c, letter }] });
        }
        for (const v of here) {
          keep(a1, `${c}|${v.ch}`, { word: c, ch: v.ch, score: v.score + p, route: [...v.route, { move: 'melt', word: c, letter }] });
        }
      }
    }
    for (const v of a1.values()) {
      if (v.word.length === core) continue;
      const seen = new Set();
      for (let i = 0; i <= v.word.length; i++) {
        const n = v.word.slice(0, i) + v.ch + v.word.slice(i);
        if (this.words.has(n) && !seen.has(n)) {
          seen.add(n);
          const sub = B(n);
          if (v.score + sub.score > best.score) {
            best = { score: v.score + sub.score, route: [...v.route, { move: 'freeze', word: n, letter: v.ch }, ...sub.route] };
          }
        }
      }
    }
    return best;
  }
}

let dropSeq = 0;
const newId = () => `d${Date.now().toString(36)}${(dropSeq++).toString(36)}`;

/**
 * One icicle being played. Serialisable with toJSON() / new Icicle(lex, puzzle, saved).
 * status: playing | won (core reached) | stuck (no move left) | melted (100°) | stopped (player ended it)
 */
export class Icicle {
  constructor(lex, puzzle, saved = null) {
    this.lex = lex;
    this.start = puzzle.w;
    this.core = puzzle.core ?? lex.core(puzzle.w);
    this.max = puzzle.max;
    this.paths = puzzle.paths;
    const s = saved ?? {};
    this.word = s.word ?? this.start;
    this.puddle = s.puddle ?? []; // [{id, letter, points}]
    this.heat = s.heat ?? 0;
    this.peakHeat = s.peakHeat ?? this.heat;
    this.frozeUsed = s.frozeUsed ?? false;
    this.misses = s.misses ?? 0;
    this.cracks = s.cracks ?? 0;
    this.trail = s.trail ?? [{ move: 'start', word: this.start }];
    this.status = s.status ?? 'playing';
    if (this.status === 'playing') this._checkEnd();
  }

  toJSON() {
    const { word, puddle, heat, peakHeat, frozeUsed, misses, cracks, trail, status } = this;
    return { word, puddle, heat, peakHeat, frozeUsed, misses, cracks, trail, status };
  }

  get done() { return this.status !== 'playing'; }
  get won() { return this.status === 'won'; }
  get puddlePoints() { return this.puddle.reduce((a, d) => a + d.points, 0); }
  get bonus() { return this.won ? this.lex.bonus(this.start) : 0; }
  get score() { return this.puddlePoints + this.bonus; }
  get melts() { return this.trail.filter((t) => t.move === 'melt').length; }
  /** True when the route only melted (no refreeze) — then it is one of the counted tree paths. */
  get pureRoute() { return !this.trail.some((t) => t.move === 'freeze'); }

  previewMelt(i) { return this.word.slice(0, i) + this.word.slice(i + 1); }
  previewFreeze(letter, pos) { return this.word.slice(0, pos) + letter + this.word.slice(pos); }

  validMeltIndices() {
    const out = [];
    for (let i = 0; i < this.word.length; i++) if (this.lex.has(this.previewMelt(i))) out.push(i);
    return out;
  }

  get canFreeze() { return this.status === 'playing' && !this.frozeUsed && this.puddle.length > 0; }

  /** Every valid refreeze right now -> [{dropId, letter, pos, word}]. */
  validFreezes() {
    if (!this.canFreeze) return [];
    const out = [];
    for (const d of this.puddle) {
      for (let pos = 0; pos <= this.word.length; pos++) {
        const w = this.previewFreeze(d.letter, pos);
        if (this.lex.has(w)) out.push({ dropId: d.id, letter: d.letter, pos, word: w });
      }
    }
    return out;
  }

  _heat(amount) {
    this.heat = Math.min(RULES.maxHeat, this.heat + amount);
    this.peakHeat = Math.max(this.peakHeat, this.heat);
    if (this.heat >= RULES.maxHeat) this.status = 'melted';
  }

  melt(i) {
    if (this.done || i < 0 || i >= this.word.length) return { ok: false, reason: 'done' };
    const before = this.word;
    const next = this.previewMelt(i);
    const letter = before[i];
    if (!this.lex.has(next)) {
      this.misses++;
      this._heat(RULES.missHeat);
      this.trail.push({ move: 'miss', word: before, attempt: next });
      return { ok: false, reason: 'word', attempt: next, heat: this.heat, status: this.status };
    }
    const drop = { id: newId(), letter, points: this.lex.points(before, letter) };
    this.puddle.push(drop);
    this.word = next;
    this.trail.push({ move: 'melt', word: next, letter, points: drop.points });
    this._checkEnd();
    return { ok: true, drop, word: next, letter, index: i, status: this.status };
  }

  freeze(dropId, pos) {
    if (!this.canFreeze) return { ok: false, reason: 'used' };
    const drop = this.puddle.find((d) => d.id === dropId);
    if (!drop || pos < 0 || pos > this.word.length) return { ok: false, reason: 'drop' };
    const next = this.previewFreeze(drop.letter, pos);
    if (!this.lex.has(next)) {
      this.misses++;
      this._heat(RULES.missHeat);
      this.trail.push({ move: 'miss', word: this.word, attempt: next });
      return { ok: false, reason: 'word', attempt: next, heat: this.heat, status: this.status };
    }
    this.puddle = this.puddle.filter((d) => d.id !== dropId);
    this.frozeUsed = true;
    this.word = next;
    this.trail.push({ move: 'freeze', word: next, letter: drop.letter, points: -drop.points });
    this._checkEnd();
    return { ok: true, drop, word: next, pos, status: this.status };
  }

  get canCrack() { return this.status === 'playing' && this.heat + RULES.crackHeat < RULES.maxHeat; }

  /** Hint: +30°, returns the melt indices and (if none) the refreezes that work. */
  crack() {
    if (!this.canCrack) return { ok: false };
    this.cracks++;
    this._heat(RULES.crackHeat);
    this.trail.push({ move: 'crack', word: this.word });
    return { ok: true, indices: this.validMeltIndices(), freezes: this.validFreezes() };
  }

  stop() {
    if (this.done) return;
    this.status = 'stopped';
    this.trail.push({ move: 'stop', word: this.word });
  }

  _checkEnd() {
    if (this.status !== 'playing') return;
    if (this.word.length <= this.core) { this.status = 'won'; return; }
    if (this.validMeltIndices().length) return;
    if (this.validFreezes().length) return;
    this.status = 'stuck';
  }

  /** Words visited, in order (for the tree highlight). */
  get route() { return this.trail.filter((t) => t.move === 'start' || t.move === 'melt' || t.move === 'freeze').map((t) => t.word); }
}
