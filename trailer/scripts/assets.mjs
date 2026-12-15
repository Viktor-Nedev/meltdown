// Copies what the trailer borrows from the game (art, music) and the fonts into public/.
// Run once after `npm install`: npm run assets
import fs from 'node:fs';
import path from 'node:path';

const game = path.resolve('../public');
const pub = path.resolve('public');
const copy = (from, to) => {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
};

let n = 0;
for (const dir of ['scene', 'props', 'textures', 'icons']) {
  for (const f of fs.readdirSync(path.join(game, 'assets', dir))) {
    if (!f.endsWith('.webp')) continue;
    copy(path.join(game, 'assets', dir, f), path.join(pub, 'art', f));
    n++;
  }
}
copy(path.join(game, 'audio', 'music.mp3'), path.join(pub, 'audio', 'music.mp3'));

const fonts = {
  '@fontsource/titan-one': ['titan-one-latin-400-normal.woff2'],
  '@fontsource-variable/outfit': ['outfit-latin-wght-normal.woff2'],
  '@fontsource/space-mono': ['space-mono-latin-400-normal.woff2', 'space-mono-latin-700-normal.woff2'],
};
for (const [pkg, files] of Object.entries(fonts)) {
  for (const f of files) copy(path.join('node_modules', pkg, 'files', f), path.join(pub, 'fonts', f));
}
console.log(`copied ${n} images, the music and ${Object.values(fonts).flat().length} fonts into public/`);
