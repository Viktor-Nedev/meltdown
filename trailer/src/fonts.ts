import { loadFont } from '@remotion/fonts';
import { staticFile } from 'remotion';

export const DISPLAY = '"Titan One", "Arial Rounded MT Bold", sans-serif';
export const BODY = '"Outfit", system-ui, sans-serif';
export const MONO = '"Space Mono", ui-monospace, monospace';

loadFont({ family: 'Titan One', url: staticFile('fonts/titan-one-latin-400-normal.woff2'), weight: '400' });
loadFont({ family: 'Outfit', url: staticFile('fonts/outfit-latin-wght-normal.woff2'), weight: '100 900' });
loadFont({ family: 'Space Mono', url: staticFile('fonts/space-mono-latin-400-normal.woff2'), weight: '400' });
loadFont({ family: 'Space Mono', url: staticFile('fonts/space-mono-latin-700-normal.woff2'), weight: '700' });
