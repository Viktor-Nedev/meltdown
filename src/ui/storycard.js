import { SIZE_NAMES } from '../game/daily.js';

/**
 * The day's result as a 1080×1920 picture, sized for phone stories.
 * Spoiler-free like the share text: lengths, points and badges, never the words.
 */
export const SITE = 'meltdown-ecru.vercel.app';
const BASE = import.meta.env.BASE_URL;
const W = 1080;
const H = 1920;

const loadImg = (src) => new Promise((res) => {
  const i = new Image();
  i.onload = () => res(i);
  i.onerror = () => res(null);
  i.src = src;
});

function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

function iceTile(g, x, y, w, h, ch, warm) {
  // the logo's ice block, with a short icicle under it
  const grad = g.createLinearGradient(x + w * 0.35, y, x + w * 0.65, y + h);
  const stops = warm ? ['#fff7e8', '#ffd59a', '#ffab4c', '#e0702a'] : ['#ffffff', '#d1f0ff', '#8ed3fa', '#4e9fdf'];
  stops.forEach((c, k) => grad.addColorStop([0, 0.3, 0.68, 1][k], c));
  g.fillStyle = warm ? '#ffcf8a' : '#bfe9ff';
  g.beginPath();
  g.moveTo(x + w * 0.22, y + h - 4);
  g.lineTo(x + w * 0.78, y + h - 4);
  g.lineTo(x + w * 0.52, y + h + h * 0.55);
  g.lineTo(x + w * 0.48, y + h + h * 0.55);
  g.closePath();
  g.fill();
  rr(g, x, y, w, h, [16, 16, 22, 22]);
  g.fillStyle = grad;
  g.shadowColor = 'rgba(0, 10, 40, .5)';
  g.shadowOffsetY = 10;
  g.shadowBlur = 20;
  g.fill();
  g.shadowColor = 'transparent';
  g.fillStyle = 'rgba(255,255,255,.95)';
  g.fillRect(x + 10, y + 2, w - 20, 4);
  // snow cap
  g.fillStyle = '#f4fbff';
  rr(g, x - 4, y - 14, w + 8, 22, 11);
  g.fill();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `${h * 0.62}px "Titan One", "Arial Rounded MT Bold", sans-serif`;
  g.fillStyle = 'rgba(255,255,255,.7)';
  g.fillText(ch, x + w / 2, y + h * 0.56 + 4);
  g.fillStyle = warm ? '#4a1f04' : '#10305e';
  g.fillText(ch, x + w / 2, y + h * 0.56);
}

function badge(g, x, y, text, bg, fg) {
  g.font = '700 30px "Space Mono", ui-monospace, monospace';
  const w = g.measureText(text).width + 36;
  rr(g, x - w, y - 24, w, 48, 24);
  g.fillStyle = bg;
  g.fill();
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, x - w / 2, y + 1);
  return w;
}

export async function drawStoryCard({ dayNo, dateLabel, forecast, icicles, streak }) {
  await Promise.all([
    document.fonts.load('100px "Titan One"'),
    document.fonts.load('700 30px "Space Mono"'),
    document.fonts.load('600 40px "Outfit Variable"'),
  ]).catch(() => {});
  const fulls = icicles.filter((x) => x.won).length;
  const [sky, mel, ...ice] = await Promise.all([
    loadImg(`${BASE}assets/scene/sky.webp`),
    loadImg(`${BASE}assets/props/${fulls === 3 ? 'mel-happy' : icicles.some((x) => x.status === 'melted') ? 'mel-melted' : 'mel-happy'}.webp`),
    ...['small', 'medium', 'large'].map((s) => loadImg(`${BASE}assets/props/icicle-${s}.webp`)),
  ]);

  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');

  // --- background: the cave sky, darkened, with snow
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0b1d44');
  bg.addColorStop(1, '#050b1c');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  if (sky) {
    const s = Math.max(W / sky.width, H / sky.height);
    g.globalAlpha = 0.85;
    g.drawImage(sky, (W - sky.width * s) / 2, (H - sky.height * s) / 2, sky.width * s, sky.height * s);
    g.globalAlpha = 1;
  }
  const shade = g.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, 'rgba(4, 12, 32, .35)');
  shade.addColorStop(0.45, 'rgba(4, 12, 32, .55)');
  shade.addColorStop(1, 'rgba(4, 12, 32, .85)');
  g.fillStyle = shade;
  g.fillRect(0, 0, W, H);
  for (let k = 0; k < 140; k++) {
    g.beginPath();
    g.arc(Math.random() * W, Math.random() * H, Math.random() * 3 + 0.6, 0, Math.PI * 2);
    g.fillStyle = `rgba(255,255,255,${Math.random() * 0.5 + 0.15})`;
    g.fill();
  }

  // --- the logo
  const word = 'MELTDOWN';
  const tw = 104;
  const gap = 12;
  const lx = (W - (tw * 8 + gap * 7)) / 2;
  [...word].forEach((ch, i) => iceTile(g, lx + i * (tw + gap), 150, tw, 118, ch, i === 3 || i === 4));

  // --- day line
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.font = '700 34px "Space Mono", ui-monospace, monospace';
  g.fillStyle = '#bfe9ff';
  g.fillText(`#${dayNo} · ${dateLabel.toUpperCase()}`.split('').join(' '), W / 2, 440);
  if (forecast) {
    g.font = '600 34px "Outfit Variable", system-ui, sans-serif';
    g.fillStyle = 'rgba(220, 240, 255, .8)';
    g.fillText(`Forecast: ${forecast}`, W / 2, 492);
  }

  // --- the total
  const total = icicles.reduce((a, x) => a + x.score, 0);
  const max = icicles.reduce((a, x) => a + x.max, 0);
  g.font = '230px "Titan One", "Arial Rounded MT Bold", sans-serif';
  g.fillStyle = '#ffffff';
  g.shadowColor = 'rgba(8, 30, 80, .6)';
  g.shadowOffsetY = 12;
  g.fillText(String(total), W / 2, 760);
  g.shadowColor = 'transparent';
  g.font = '600 40px "Outfit Variable", system-ui, sans-serif';
  g.fillStyle = '#ffc35a';
  g.fillText(`points · ${Math.round((total / Math.max(1, max)) * 100)}% of the best possible`, W / 2, 832);

  // --- the three icicles
  let y = 900;
  icicles.forEach((x, i) => {
    rr(g, 90, y, W - 180, 196, 36);
    g.fillStyle = x.won ? 'rgba(92, 245, 192, .12)' : 'rgba(143, 220, 255, .09)';
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = x.won ? 'rgba(92, 245, 192, .55)' : x.status === 'melted' ? 'rgba(255, 120, 70, .55)' : 'rgba(143, 220, 255, .3)';
    g.stroke();
    const img = ice[i];
    if (img) {
      const ih = [96, 124, 150][i];
      const iw = (img.width / img.height) * ih;
      g.drawImage(img, 150 - iw / 2 + 20, y + (196 - ih) / 2, iw, ih);
    }
    g.textAlign = 'left';
    g.font = '58px "Titan One", sans-serif';
    g.fillStyle = '#ffffff';
    g.fillText(SIZE_NAMES[i], 230, y + 88);
    g.font = '700 32px "Space Mono", monospace';
    g.fillStyle = '#bfe9ff';
    g.fillText(`${x.start.length} → ${x.word.length} letters`, 230, y + 140);
    g.textAlign = 'right';
    g.font = '76px "Titan One", sans-serif';
    g.fillStyle = '#ffc35a';
    g.fillText(String(x.score), W - 130, y + 96);
    let bx = W - 130;
    const badges = [];
    if (x.score >= x.max) badges.push(['PERFECT', '#ffc35a', '#3a1d00']);
    if (x.won) badges.push(['FULL MELT', '#5cf5c0', '#06352a']);
    if (x.status === 'melted') badges.push(['MELTDOWN', '#ff7a45', '#3a0d00']);
    if (x.frozeUsed) badges.push(['REFROZE', '#bfe9ff', '#0c2a55']);
    for (const [t, b, f] of badges.slice(0, 2)) bx -= badge(g, bx, y + 150, t, b, f) + 12;
    y += 226;
  });

  // --- streak and the mascot
  g.textAlign = 'left';
  if (streak > 0) {
    g.font = '64px "Titan One", sans-serif';
    g.fillStyle = '#ffffff';
    g.fillText(`🔥 ${streak}-day streak`, 100, 1700 - 30);
  }
  if (mel) {
    // bottom right, under the cards and clear of the text on the left
    let mh = 280;
    let mw = (mel.width / mel.height) * mh;
    if (mw > 400) { mw = 400; mh = (mel.height / mel.width) * mw; }
    g.drawImage(mel, W - mw - 50, H - mh - 40, mw, mh);
  }

  // --- the call to play
  g.textAlign = 'left';
  g.font = '600 44px "Outfit Variable", system-ui, sans-serif';
  g.fillStyle = 'rgba(230, 245, 255, .9)';
  g.fillText('Can you melt it deeper?', 100, 1770);
  g.font = '700 36px "Space Mono", monospace';
  const uw = g.measureText(SITE).width + 56;
  rr(g, 100, 1800, uw, 70, 35);
  g.fillStyle = '#ffb547';
  g.fill();
  g.fillStyle = '#2a1500';
  g.textBaseline = 'middle';
  g.fillText(SITE, 128, 1836);
  return c;
}

/** Share the picture through the phone's share sheet, or download it. */
export async function shareStoryCard(canvas, { dayNo, text }) {
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
  if (!blob) return 'failed';
  const file = new File([blob], `meltdown-${dayNo}.png`, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text });
      return 'shared';
    } catch (e) {
      if (e?.name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: file.name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'saved';
}
