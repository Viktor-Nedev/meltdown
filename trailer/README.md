# Meltdown — launch trailer

A 60-second trailer for [Meltdown](https://meltdown-ecru.vercel.app) ([watch it on YouTube](https://youtu.be/R6EgPZbz3Rg)), built in code with
[Remotion](https://www.remotion.dev). Every shot of the game is real gameplay, recorded frame by frame
from the actual build. Every sound effect is synthesized by `audio/make_sfx.py`.

Music: "Call to Adventure" by Kevin MacLeod ([incompetech.com](https://incompetech.com)),
licensed under [Creative Commons: By Attribution 4.0](https://creativecommons.org/licenses/by/4.0/).
The track is cut into two pieces and time-stretched (pitch kept) onto the trailer's beat grid.

## Make it

```bash
npm install
npm run assets              # copies the game's art and the fonts into public/
npm run music               # downloads the music and cuts it onto the beat grid (needs ffmpeg)
npm run sfx                 # writes public/sfx/*.wav (needs python, numpy, scipy)
# in the game folder: npx vite --port 5180 --strictPort
npm run capture             # records public/footage/*.mp4 from the running game (needs ffmpeg)
npm run dev                 # Remotion Studio: scrub, tweak, preview
npm run render              # out/meltdown-trailer-raw.mp4 + out/thumbnail.png
npm run master              # loudness -14 LUFS → out/meltdown-trailer.mp4
```

`npm run stills 0 300 900` renders single frames into `out/stills/` for a quick look.

## How it is built

- `src/timing.ts` — the beat grid. Every cut, caption and sound lands on the music's beat (`fb(beat)`).
- `src/scenes/*` — cold open, logo slam, the rule (STRING → I), gameplay, stakes, features,
  tension, finale and end card.
- `src/kit.tsx` — the shared pieces: ice tiles, kinetic type, snow, flashes, camera shake, grain.
- `src/footage.tsx` — plays a captured clip with a virtual camera (zoom/pan keyframes) and tap markers.
- `capture/` — drives the game in headless Chrome on a virtual clock (`virtual-time.js`), so every
  frame of the recording is perfectly smooth, then encodes it with ffmpeg.
- `src/Trailer.tsx` — the edit: scenes on the timeline, the music and the sound-effect cue sheet.
