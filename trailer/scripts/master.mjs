// Masters the trailer's sound to -14 LUFS (what YouTube and most players aim for) without squashing it:
// measure, then one fixed gain with a fast limiter catching only the biggest hits. The picture is copied.
// node scripts/master.mjs [in.mp4] [out.mp4] [separate-audio.wav]
import { spawnSync } from 'node:child_process';

const [input = 'out/meltdown-trailer-raw.mp4', output = 'out/meltdown-trailer.mp4', audio] = process.argv.slice(2);
const TARGET = -14;
const CEILING = -1.6; // dBFS at 4× oversampling, so it holds as true peak after AAC

const run = (args) => {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...args], { encoding: 'utf8', maxBuffer: 1 << 26 });
  if (r.status !== 0) throw new Error(r.stderr.slice(-2000));
  return r.stderr;
};
const loudness = (file, af = 'anull') => {
  const log = run(['-i', file, '-vn', '-af', `${af},ebur128=peak=true`, '-f', 'null', '-']);
  const tail = log.slice(log.lastIndexOf('Integrated loudness'));
  return { i: +tail.match(/I:\s+(-?[\d.]+)/)[1], tp: +tail.match(/Peak:\s+(-?[\d.]+)/)[1], lra: +tail.match(/LRA:\s+(-?[\d.]+)/)[1] };
};

const src = audio ?? input;
const before = loudness(src);
let gain = TARGET - before.i;
const chain = (g) => `aresample=192000,volume=${g.toFixed(2)}dB,alimiter=limit=${Math.pow(10, CEILING / 20).toFixed(4)}:attack=1:release=80:level=false,aresample=48000`;
// the limiter takes a little loudness off the hits: nudge once so we land on target
const trial = loudness(src, chain(gain));
gain += TARGET - trial.i;
console.log(`in: ${before.i} LUFS, LRA ${before.lra} → gain ${gain.toFixed(2)} dB`);

run([
  '-y', '-i', input, ...(audio ? ['-i', audio] : []),
  '-map', '0:v', '-map', audio ? '1:a' : '0:a',
  '-c:v', 'copy', '-af', chain(gain), '-c:a', 'aac', '-b:a', '256k', '-ar', '48000',
  '-movflags', '+faststart', output,
]);
const after = loudness(output);
console.log(`out: ${after.i} LUFS, true peak ${after.tp} dBFS, LRA ${after.lra} → ${output}`);
