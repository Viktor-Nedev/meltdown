// Downloads the trailer's music and cuts it into the two pieces the edit uses: npm run music
//
// "Call to Adventure" by Kevin MacLeod (incompetech.com), licensed under CC BY 4.0
// (https://creativecommons.org/licenses/by/4.0/). The piece is ~172 bpm; the trailer's grid is
// 93.25 bpm half-time (src/timing.ts), so each piece is time-stretched (pitch kept) until its
// half-time beat matches BEAT exactly:
//   A  the 95 s section, from its first downbeat: logo slam → boil (trailer beats 0–60)
//   B  the last climax, from the hit 11.3 s before the final chord: drop → end card (beats 64–)
// The final chord of the piece lands on the end-card stinger (beat 80).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const URL = 'https://incompetech.com/music/royalty-free/mp3-royaltyfree/Call%20to%20Adventure.mp3';
const BEAT = 0.64343; // keep in step with src/timing.ts
const dir = path.resolve('public/audio');
const src = path.join(dir, 'call-to-adventure.mp3');
fs.mkdirSync(dir, { recursive: true });

if (!fs.existsSync(src)) {
  const res = await fetch(URL);
  if (!res.ok) throw new Error(`download failed: ${res.status}`);
  fs.writeFileSync(src, Buffer.from(await res.arrayBuffer()));
  console.log('downloaded', path.basename(src));
}

// measured on the track: fast-beat period and the first downbeat of each piece
const PIECES = [
  { out: 'music-a.wav', downbeat: 95.106, period: 0.3487, until: 139.0 },
  { out: 'music-b.wav', downbeat: 225.689, period: 0.3529, until: 247.0 },
];
const PREROLL = 0.025; // keep the attack of the first hit

for (const p of PIECES) {
  const tempo = (2 * p.period) / BEAT;
  execFileSync('ffmpeg', [
    '-v', 'error', '-y',
    '-ss', String(p.downbeat - PREROLL), '-to', String(p.until), '-i', src,
    '-af', `rubberband=tempo=${tempo.toFixed(5)}:transients=crisp:detector=percussive,aresample=48000`,
    '-ac', '2', path.join(dir, p.out),
  ]);
  console.log(`${p.out}: tempo ×${tempo.toFixed(4)}`);
}
