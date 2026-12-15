# Devpost draft: Meltdown

> A draft for the submission form. Edit it into your own voice, add the live link and screenshots.

**Tagline:** The daily word game where the word melts.

## Inspiration

The theme was *meltdown*, so the word itself had to melt. Ice loses one drop at a time and never
rearranges itself. That gave us one rule: take one letter away, and the rest must still be a word.

**Play it:** https://meltdown-ecru.vercel.app

## What it does

Every day three icicles hang from a glacier ledge: a small (5–6 letters), a medium (7) and a large
(8–10) one. You melt them one letter at a time, so STRING → STING → SING → SIN → IN → I.

- **Points with a strategy:** every melted letter becomes a drop in the puddle, worth its rarity × the
  word's length. A Z melted early is worth far more than an E melted late.
- **Refreeze:** once per icicle you can pull a drop back out of the puddle and freeze it in anywhere,
  giving up its points to open a deeper route.
- **Heat:** wrong guesses warm the cave by 20°. A crack hint shows the meltable letters for 30°.
  At 100° the icicle collapses. The whole scene warms with you: the sun climbs, the aurora fades, the
  icicles drip faster.
- **A real daily loop:** Monday is Frosty (easy) and Sunday is Meltdown Sunday (hard). There's a
  streak, stats with a "how deep you melt" histogram, an archive calendar of past days and a
  spoiler-free emoji share card.
- **The reveal:** after each icicle the melt tree shows every possible route, yours in amber and the
  best-scoring one in blue, plus "you found 1 of N paths" and your score against the maximum.

## How we built it

- **Puzzle generator (Python):** a 67k-word dictionary from SCOWL with a profanity blocklist, a graph
  of every one-letter removal, and for each candidate word its core, number of paths and exact best
  score. The best score comes from a two-phase dynamic program that also tries every refreeze. Then
  400 days are picked and ranked by difficulty so each weekday gets the right level.
- **Validation:** every puzzle's best route is replayed move by move. A Node test replays all 1200
  puzzles through the browser's game engine and checks it agrees with Python exactly.
- **Frontend:** vanilla JavaScript + Vite, GSAP for the melt and refreeze animations, a procedural
  SVG glacier scene driven by one `--heat` CSS variable, sound effects synthesized with WebAudio and a
  looping public-domain music track with its own volume slider. Two canvas effects carry the theme:
  every melted letter glows, slumps, runs into meltwater and drips its drop into the puddle, and
  pressing Play pours a sheet of liquid ice over the screen that drains away into the game. Progress lives in localStorage, there is no backend, and the code ships as a
  ~60 KB gzipped bundle.
- **Design:** one world, the glacier cave, where every UI piece is an object in it. The thermometer
  is the mistake counter, the puddle is the score, a depth gauge is the goal, and a crack in the
  ledge is the hint.
- **Trailer:** made in code with Remotion. The real game is driven in headless Chrome on a virtual
  clock, so every frame of the gameplay footage is perfectly smooth; every cut, caption and sound effect
  is placed on the music's beat grid, and the sound effects are synthesized in Python. Trailer music:
  "Call to Adventure" by Kevin MacLeod (incompetech.com), licensed under CC BY 4.0.

## Challenges

- Long words almost never melt all the way to one letter. So each icicle has a *core* (the shortest
  word it can reach), and the full-melt bonus is for reaching it.
- The first scoring version could be farmed: melt a Z, refreeze it, melt it again. Scoring by drops
  in the puddle, where a refreeze takes the drop and its points back, fixed that. The optimiser had to
  learn the same rule.
- Making difficulty predictable enough that Monday really is easy and Sunday really is hard.

## What's next

A global "% of players found this path" view, a hard mode with no cracks, and more languages.

## Built with

javascript · vite · gsap · python · svg · css · canvas · webaudio · vercel · remotion
