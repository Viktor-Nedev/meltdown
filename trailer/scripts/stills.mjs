// Render chosen frames of the trailer to PNG for a quick look: node scripts/stills.mjs 0 45 120 ...
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import path from 'node:path';
import fs from 'node:fs';

const frames = process.argv.slice(2).map(Number);
const out = path.resolve('out/stills');
fs.mkdirSync(out, { recursive: true });
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });
const composition = await selectComposition({ serveUrl, id: 'Trailer' });
for (const frame of frames) {
  await renderStill({ serveUrl, composition, frame, output: path.join(out, `f${String(frame).padStart(4, '0')}.png`), scale: 0.5, overwrite: true });
  console.log('frame', frame);
}
