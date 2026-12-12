import { gsap } from 'gsap';

// The glacier cave behind everything. Each layer has a drawn low-poly SVG fallback, generated here
// from a seeded random so it looks the same on every visit; generated art (public/assets) replaces
// a fallback automatically when it is listed in the manifest.

function rng(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const NS = 'http://www.w3.org/2000/svg';
const W = 1600;

function mountains(r, { base, minH, maxH, count, fillL, fillR, snow, snowDepth }) {
  // low-poly peaks: every peak is a lit left face + a shaded right face + a snow cap
  let out = '';
  const step = W / count;
  for (let i = -1; i <= count; i++) {
    const cx = i * step + r() * step * 0.6;
    const h = minH + r() * (maxH - minH);
    const half = step * (0.75 + r() * 0.7);
    const top = base - h;
    const skew = (r() - 0.5) * half * 0.5;
    const px = cx + skew;
    out += `<path d="M${cx - half} ${base + 400}L${px} ${top}L${px} ${base + 400}Z" fill="${fillL}"/>`;
    out += `<path d="M${px} ${top}L${cx + half} ${base + 400}L${px} ${base + 400}Z" fill="${fillR}"/>`;
    const sd = h * snowDepth;
    const lx = px - (px - (cx - half)) * (sd / (h + 400)) * 1.0;
    const rx = px + ((cx + half) - px) * (sd / (h + 400)) * 1.0;
    const jag = (n) => Array.from({ length: n }, (_, k) => {
      const t = (k + 1) / (n + 1);
      return `${lx + (rx - lx) * t} ${top + sd * (0.75 + r() * 0.5)}`;
    }).join('L');
    out += `<path d="M${px} ${top}L${rx} ${top + sd}L${jag(3)}L${lx} ${top + sd}Z" fill="${snow}"/>`;
    out += `<path d="M${px} ${top}L${px} ${top + sd * 0.9}L${lx} ${top + sd}Z" fill="#ffffff" opacity=".35"/>`;
  }
  return out;
}

function seracs(r) {
  // jagged ice cliffs: tilted blocks with a bright face and a deep face
  let out = '';
  let x = -80;
  while (x < W + 80) {
    const w = 60 + r() * 120;
    const h = 120 + r() * 230;
    const base = 760;
    const tilt = (r() - 0.5) * 40;
    const y1 = base - h;
    const y2 = base - h + tilt;
    const mid = x + w * (0.35 + r() * 0.3);
    out += `<path d="M${x} ${base + 300}L${x} ${y1 + 20}L${mid} ${Math.min(y1, y2) - 18 * r()}L${x + w} ${y2 + 10}L${x + w} ${base + 300}Z" fill="url(#g-serac)"/>`;
    out += `<path d="M${x} ${y1 + 20}L${mid} ${Math.min(y1, y2) - 10}L${mid - 6} ${base + 300}L${x} ${base + 300}Z" fill="#cdeeff" opacity=".28"/>`;
    out += `<path d="M${mid} ${Math.min(y1, y2) - 10}L${x + w} ${y2 + 10}L${x + w} ${y2 + 40}L${mid + 4} ${Math.min(y1, y2) + 24}Z" fill="#f2fbff" opacity=".55"/>`;
    x += w * (0.8 + r() * 0.2);
  }
  return out;
}

function drifts(r) {
  // two rolling snowbanks; the low dip in the middle is where the puddle sits
  const bank = (y, amp, fill, seed) => {
    const rr = rng(seed);
    let d = `M-50 900L-50 ${y}`;
    for (let x = -50; x <= W + 50; x += 200) {
      const cy = y - amp * (0.4 + rr()) * (Math.abs(x - W / 2) / (W / 2) + 0.25);
      d += `Q${x + 100} ${cy} ${x + 200} ${y - amp * 0.35 * rr()}`;
    }
    return `<path d="${d}L${W + 50} 900Z" fill="${fill}"/>`;
  };
  return bank(720, 120, 'url(#g-snow-back)', 7) + bank(790, 90, 'url(#g-snow-front)', 11)
    + Array.from({ length: 40 }, () => `<circle cx="${r() * W}" cy="${780 + r() * 110}" r="${1 + r() * 2}" fill="#fff" opacity="${0.3 + r() * 0.5}"/>`).join('');
}

function ceiling(r) {
  // the cave mouth: a dark ice band along the top with hanging icicles
  let out = `<path d="M0 0H${W}V70Q${W * 0.75} 105 ${W / 2} 88T0 80Z" fill="url(#g-ceiling)"/>`;
  let x = -10;
  while (x < W + 20) {
    const w = 10 + r() * 26;
    const center = Math.abs(x - W / 2) / (W / 2);
    const len = (24 + r() * 120) * (0.35 + center * 0.9);
    const y = 70 + (1 - center) * 14;
    out += `<path d="M${x} ${y - 4}L${x + w / 2 + (r() - 0.5) * 4} ${y + len}L${x + w} ${y - 4}Z" fill="url(#g-icicle)"/>`;
    out += `<path d="M${x + w * 0.18} ${y}L${x + w / 2} ${y + len * 0.85}L${x + w * 0.34} ${y}Z" fill="#fff" opacity=".45"/>`;
    x += w * (0.55 + r() * 0.6);
  }
  return out;
}

const DEFS = `
<defs>
  <linearGradient id="g-serac" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5d9bd6"/><stop offset=".55" stop-color="#2b5a95"/><stop offset="1" stop-color="#173563"/></linearGradient>
  <linearGradient id="g-snow-back" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfe7f8"/><stop offset="1" stop-color="#7fa6cf"/></linearGradient>
  <linearGradient id="g-snow-front" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3faff"/><stop offset=".5" stop-color="#bcd9f0"/><stop offset="1" stop-color="#6c93be"/></linearGradient>
  <linearGradient id="g-ceiling" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050b1a"/><stop offset=".7" stop-color="#11284d"/><stop offset="1" stop-color="#3e74ad"/></linearGradient>
  <linearGradient id="g-icicle" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9ed8ff"/><stop offset=".6" stop-color="#5aa3e0" stop-opacity=".85"/><stop offset="1" stop-color="#dff4ff" stop-opacity=".9"/></linearGradient>
</defs>`;

export function drawFallbacks() {
  const r = rng(1217);
  document.querySelectorAll('svg[data-ridge]').forEach((svg) => {
    const kind = svg.dataset.ridge;
    svg.setAttribute('viewBox', kind === 'ceiling' ? `0 0 ${W} 260` : `0 0 ${W} 900`);
    svg.setAttribute('preserveAspectRatio', kind === 'ceiling' ? 'xMidYMin slice' : 'xMidYMax slice');
    let body = '';
    if (kind === 'far') {
      body = mountains(r, { base: 560, minH: 140, maxH: 330, count: 9, fillL: '#7ea8d6', fillR: '#4f78ad', snow: '#e4f3ff', snowDepth: 0.34 });
    } else if (kind === 'mid') body = seracs(r);
    else if (kind === 'near') body = drifts(r);
    else body = ceiling(r);
    svg.innerHTML = DEFS + body;
  });
}

export function drawMascot() {
  // Mel the snowman — the guide. Fallback for props/mascot-mel.webp.
  const svg = document.querySelector('svg[data-mascot]');
  if (!svg) return;
  svg.innerHTML = `
    <defs>
      <radialGradient id="mel-body" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".7" stop-color="#dcefff"/><stop offset="1" stop-color="#9fc6ea"/></radialGradient>
    </defs>
    <ellipse cx="100" cy="286" rx="70" ry="10" fill="#8fdcff" opacity=".35"/>
    <circle cx="100" cy="228" r="58" fill="url(#mel-body)"/>
    <circle cx="100" cy="146" r="44" fill="url(#mel-body)"/>
    <circle cx="100" cy="80" r="34" fill="url(#mel-body)"/>
    <path class="mel-arm" d="M60 140 L22 112 M30 118 L18 120 M30 118 L26 106" stroke="#6b4b34" stroke-width="5" stroke-linecap="round" fill="none"/>
    <path class="mel-arm mel-arm--r" d="M140 140 L176 104 M168 112 L182 112 M168 112 L172 100" stroke="#6b4b34" stroke-width="5" stroke-linecap="round" fill="none"/>
    <path d="M62 108 Q100 128 138 108 L140 120 Q100 140 60 120 Z" fill="#ff5b3d"/>
    <path d="M118 116 L132 160 L116 158 L110 120 Z" fill="#ff5b3d"/>
    <path d="M122 132 L128 150" stroke="#ffb547" stroke-width="3"/>
    <circle cx="88" cy="74" r="4.5" fill="#132443"/><circle cx="112" cy="74" r="4.5" fill="#132443"/>
    <circle cx="89.5" cy="72.5" r="1.4" fill="#fff"/><circle cx="113.5" cy="72.5" r="1.4" fill="#fff"/>
    <path d="M100 82 L126 88 L100 90 Z" fill="#ff8a3d"/>
    <path d="M88 96 Q100 104 112 96" stroke="#132443" stroke-width="3" fill="none" stroke-linecap="round"/>
    <circle cx="100" cy="150" r="4" fill="#132443"/><circle cx="100" cy="172" r="4" fill="#132443"/><circle cx="100" cy="210" r="4.5" fill="#132443"/>
    <path d="M68 52 Q100 30 132 52 L126 56 Q100 44 74 56Z" fill="#1f4479"/>
    <rect x="76" y="20" width="48" height="34" rx="6" fill="#1f4479"/>
    <rect x="76" y="40" width="48" height="8" fill="#ffb547"/>
    <path class="mel-sweat" d="M136 64 q4 8 0 12 q-4 -4 0 -12z" fill="#8fdcff"/>`;
}

export function initParticles() {
  const r = gsap.utils.random;
  document.querySelectorAll('[data-snow]').forEach((box) => {
    box.innerHTML = Array.from({ length: +box.dataset.snow }, () =>
      `<i style="--x:${r(0, 100)}%;--s:${r(2, box.classList.contains('scene__snow--front') ? 6 : 3.4)}px;--dur:${r(7, 16)}s;--delay:-${r(0, 16)}s;--dx:${r(-60, 60)}px;--o:${r(0.4, 0.95)}"></i>`).join('');
  });
  document.querySelectorAll('[data-stars]').forEach((box) => {
    box.innerHTML = Array.from({ length: +box.dataset.stars }, () =>
      `<i style="--x:${r(0, 100)}%;--y:${r(0, 60)}%;--s:${r(1, 3)}px;--dur:${r(2, 6)}s;--delay:-${r(0, 6)}s"></i>`).join('');
  });
}

/** 0 … 1 — drives the sun, the warm overlay, drip speed and the ice gloss through CSS. */
export function setHeat(h, { animate = true } = {}) {
  const root = document.documentElement;
  const v = Math.max(0, Math.min(1, h));
  if (!animate) { root.style.setProperty('--heat', v.toFixed(3)); return; }
  const cur = { v: parseFloat(getComputedStyle(root).getPropertyValue('--heat')) || 0 };
  gsap.to(cur, { v, duration: 1.2, ease: 'power2.out', onUpdate: () => root.style.setProperty('--heat', cur.v.toFixed(3)) });
}

export function initPointerParallax() {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const layers = [...document.querySelectorAll('.scene [data-depth]')].map((el) => ({
    x: gsap.quickTo(el, 'x', { duration: 1.2, ease: 'power3.out' }),
    y: gsap.quickTo(el, 'y', { duration: 1.2, ease: 'power3.out' }),
    d: +el.dataset.depth,
  }));
  const sky = gsap.quickTo('.scene__aurora', 'x', { duration: 2, ease: 'power3.out' });
  window.addEventListener('pointermove', (e) => {
    const nx = e.clientX / innerWidth - 0.5;
    const ny = e.clientY / innerHeight - 0.5;
    const calm = document.body.classList.contains('is-playing') ? 0.35 : 1;
    layers.forEach((l) => { l.x(-nx * l.d * 60 * calm); l.y(-ny * l.d * 22 * calm); });
    sky(nx * 30 * calm);
  });
}
