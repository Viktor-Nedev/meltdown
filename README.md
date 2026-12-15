# Meltdown — the daily word that melts

A daily word game made for **Meltdown Hacks 2026**. Three words hang from a glacier ledge as icicles.
Melt them one letter at a time. Whatever is left must still be a real word, and letters never move.

**Play it: <https://meltdown-ecru.vercel.app>**

```
STRING → STING → SING → SIN → IN → I
```

## How to play

| | |
|---|---|
| **Melt** | Tap a letter, then tap it again (or press **Melt**). The rest must still be a word. |
| **Points** | A melted letter falls into the puddle as a drop worth *letter value × word length*. E, A, I… = 1, K = 5, J = 8, Q, X, Z = 10. |
| **Full melt** | Reach the icicle's **core**, the shortest word it can melt to, for a bonus of 5 × the start length. |
| **Refreeze** | Once per icicle, lift a drop out of the puddle and freeze it back in anywhere. You lose that drop's points, but it can open a deeper route. |
| **Heat** | A wrong melt costs **+20°**. A **crack** (+30°) shows which letters can melt. At **100°** the icicle melts and that game is over. You keep your puddle. |
| **Each day** | A small (5–6), a medium (7) and a large (8–10 letter) icicle. Monday is Frosty, the easiest. **Sunday is Meltdown Sunday**, the hardest. |
| **Afterwards** | The melt tree shows every route, your route and the best-scoring one. You also see how many paths you found, your score against the maximum, a share card, your streak and stats, and an archive of every past day. |

Keyboard: letters select tiles · ← → move · **Enter** melts · **1 2 3** switch icicles · **?** shows the rules · **Esc** cancels.

## Run it

Needs Node 20.19+ (or 22.12+).

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # → dist/
npm run preview    # serve the build
npm test           # replays all 1200 puzzles through the JS engine against the generator
```

Useful URLs while testing: `?day=12` opens day #12 from the archive, and `#play` skips the title screen.

## Deploy

The live game runs on Vercel at <https://meltdown-ecru.vercel.app>: import the repository, Vercel
detects Vite (build `npm run build`, output `dist`). The social preview image uses that address by
default; set `SITE_URL=https://your.site` when building for another host. `netlify.toml` is also
included if you would rather deploy on Netlify.

## How the puzzles are made

`tools/generate.py` (Python 3, no packages needed) builds everything in `public/data/`:

1. **Dictionary**: SCOWL word lists (the `wordlist-english` npm package, levels 10–60, US + UK),
   minus `tools/blocklist.txt` and its inflections. Only *a* and *i* count as one-letter words,
   plus a short list of familiar two-letter words. That gives 67,325 words, shipped front-coded
   (`words.txt`, 215 KB).
2. **Melt graph**: every word points to the words you get by removing one letter. Refreezes are
   the reverse edges.
3. **Good start words**: common words that melt at least 3–4 levels deep along steps that are also
   common words. Each one gets its *core* (the shortest word reachable with at most one refreeze),
   the number of melt paths, and the exact maximum score. The maximum comes from a two-phase
   dynamic program that also tries every refreeze.
4. **400 days** from 1 Dec 2026. The words are sorted by how likely a random player is to reach
   the core and how rare the route's words are. The easiest go to Monday and the hardest to Sunday.
   No word repeats.
5. **Validation**: lengths, cores, path counts, no blocked word anywhere in a melt tree, no edgy
   start words, and the best route is replayed move by move. `docs/puzzle-report.md` lists every day.

```bash
npm run puzzles        # regenerate + docs/puzzle-report.md   (needs npm install first)
npm run puzzles:check  # validate the shipped data
```

## Art

The game is complete with the drawn SVG scene. Painted art is an optional upgrade:
`art.json` → `docs/image-prompts.md` lists 28 prompts (the first 7 are installed). Save each generated image as `art-raw/<name>.png`
and run `npm run art:install` (needs `pip install pillow numpy`). It cuts out the background and
installs the image, and the game uses it automatically. `npm run art:status` shows what is missing.

The social image `public/og.png` is rendered from `tools/og.html`. With the dev server running:

```bash
chrome --headless=new --hide-scrollbars --window-size=1200,630 --virtual-time-budget=4000 --screenshot=public/og.png http://localhost:5173/tools/og.html
```

## Project map

```
src/game/engine.js     rules: Lexicon (graph, core, paths, best score) + Icicle (one game's state)
src/game/daily.js      calendar, weekday forecasts, countdown
src/game/store.js      localStorage: progress, streaks, settings
src/game/share.js      emoji share card
src/ui/board.js        the playing board: tiles, puddle, thermometer, refreeze, result card
src/ui/tree.js         melt-tree SVG
src/ui/dialogs.js      how-to demo, stats, archive calendar, melt tree, day report
src/ui/title.js        title screen, logo, day card
src/ui/scene.js        procedural glacier scene, snow, heat
src/ui/audio.js        synthesized sound effects (WebAudio) + the looping music track
src/ui/meltwipe.js     "The Big Melt": the liquid transition from the title into a game
src/ui/lettermelt.js   the canvas melt of one letter: heat, slump, meltwater, the drop
tools/generate.py      puzzle generator + validator
tests/engine.test.mjs  JS ↔ Python agreement on all 1200 puzzles
docs/world-bible.md    the art direction
trailer/               the 60-second launch trailer (Remotion, real captured gameplay) — see trailer/README.md
```

## Credits

Word lists: SCOWL by Kevin Atkinson, via `wordlist-english`. Fonts: Titan One, Outfit and
Space Mono (SIL OFL). Animation: GSAP. Music: "Go to the Picnic" by Loyalty Freak Music
(public domain, CC0, via the Free Music Archive). Trailer music: "Call to Adventure" by Kevin
MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0. Everything else, including the code, the scene
and the sound effects, was made for this project.
