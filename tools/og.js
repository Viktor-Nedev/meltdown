// Dev-only: builds the static scene for tools/og.html (see the comment there).
import '@fontsource/titan-one';
import '@fontsource-variable/outfit';
import '@fontsource/space-mono/700.css';
import '../src/styles/tokens.css';
import '../src/styles/base.css';
import '../src/styles/scene.css';
import '../src/styles/title.css';
import '../src/styles/ambient.css';

import { drawFallbacks, drawMascot, initParticles } from '../src/ui/scene.js';
import { buildLogo } from '../src/ui/title.js';

drawFallbacks();
drawMascot();
initParticles();
buildLogo();
document.fonts.ready.then(() => document.body.setAttribute('data-ready', ''));
