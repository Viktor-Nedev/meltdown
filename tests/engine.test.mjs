// Cross-checks the JS rules (src/game/engine.js) against every puzzle the Python generator wrote,
// then plays each best route through the Icicle class.   node tests/engine.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import assert from 'node:assert/strict';
import { decodeWords, Lexicon, Icicle, RULES } from '../src/game/engine.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const words = decodeWords(readFileSync(join(root, 'public/data/words.txt'), 'utf8'));
const data = JSON.parse(readFileSync(join(root, 'public/data/puzzles.json'), 'utf8'));
const lex = new Lexicon(words, data.values, data.bonusPerLetter);

let checked = 0;
const t0 = performance.now();
for (const [d, day] of data.days.entries()) {
  for (const p of day) {
    const where = `day ${d + 1} ${p.w}`;
    assert.equal(lex.core(p.w), p.core, `${where}: core`);
    assert.equal(lex.pathsTo(p.w, p.core), p.paths, `${where}: paths`);
    const best = lex.bestScore(p.w);
    assert.equal(best.score, p.max, `${where}: max score`);

    // play the best route through the real game object
    const ice = new Icicle(lex, p);
    const takeBack = new Map(); // letter -> drop id of the melt marked melt*
    for (const step of best.route) {
      if (step.move.startsWith('melt')) {
        const i = [...ice.word].findIndex((_, k) => ice.previewMelt(k) === step.word && ice.word[k] === step.letter);
        assert.ok(i >= 0, `${where}: melt to ${step.word}`);
        const r = ice.melt(i);
        assert.ok(r.ok, `${where}: melt ${step.word}`);
        if (step.move === 'melt*') takeBack.set(step.letter, r.drop.id);
      } else {
        const pos = [...Array(ice.word.length + 1).keys()].find((k) => ice.previewFreeze(step.letter, k) === step.word);
        const r = ice.freeze(takeBack.get(step.letter), pos);
        assert.ok(r.ok, `${where}: freeze ${step.word}`);
      }
    }
    assert.equal(ice.score, p.max, `${where}: replayed score`);
    assert.ok(ice.done, `${where}: icicle should be finished after the best route`);
    checked++;
  }
}

// rule spot checks
{
  const p = data.days[0][0];
  const ice = new Icicle(lex, p);
  const bad = [...ice.word].findIndex((_, i) => !lex.has(ice.previewMelt(i)));
  if (bad >= 0) {
    const r = ice.melt(bad);
    assert.equal(r.ok, false);
    assert.equal(ice.heat, RULES.missHeat);
  }
  const c = ice.crack();
  assert.ok(c.ok && c.indices.length > 0);
  assert.equal(ice.heat, (bad >= 0 ? RULES.missHeat : 0) + RULES.crackHeat);
  const restored = new Icicle(lex, p, JSON.parse(JSON.stringify(ice)));
  assert.deepEqual(restored.toJSON(), ice.toJSON());
}
{
  // five misses melt the icicle
  const p = data.days[3][1];
  const ice = new Icicle(lex, p);
  const bad = [...ice.word].findIndex((_, i) => !lex.has(ice.previewMelt(i)));
  for (let k = 0; k < 5 && bad >= 0; k++) ice.melt(bad);
  if (bad >= 0) assert.equal(ice.status, 'melted');
}

console.log(`OK — ${checked} puzzles: core, paths, max score and best route agree with the generator (${Math.round(performance.now() - t0)} ms)`);
