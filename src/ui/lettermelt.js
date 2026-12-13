/**
 * A realistic melt for one letter tile, drawn on a canvas laid over the tile.
 *
 *   heat   – the block glows warm and shivers, steam lifts off it
 *   slump  – every column of the block sags at its own speed, so the ice runs
 *            down in uneven streams; the colour thins toward clear water
 *   pool   – meltwater gathers under it and widens, rivulets run down the sides
 *   drip   – a bead swells at the lowest point, stretches on a neck and breaks off
 *
 * `onDetach(x, y)` fires when the bead breaks off (page coordinates), so the
 * caller can fly that drop on to the puddle. The real tile stays hidden while
 * the canvas plays.
 */

const PALETTES = {
  base: { stops: ['#ffffff', '#d1f0ff', '#8ed3fa', '#4e9fdf'], ink: '#10305e', water: [143, 214, 255] },
  'is-uncommon': { stops: ['#ffffff', '#d0fbf0', '#82e6cf', '#3cae9c'], ink: '#0c3c38', water: [140, 236, 214] },
  'is-rare': { stops: ['#ffffff', '#ffefc9', '#ffc36b', '#e98a2c'], ink: '#4a2306', water: [255, 206, 140] },
  'is-epic': { stops: ['#ffffff', '#ffd8f0', '#ff8fcf', '#d1418f'], ink: '#4d0a30', water: [255, 170, 214] },
};

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const easeIn = (t) => t * t;
const easeOut = (t) => 1 - (1 - t) ** 2;
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const rand = (a, b) => a + Math.random() * (b - a);

// timings in ms
const HEAT = 160;
const SLUMP_START = 90;
const SLUMP_END = 640;
const DETACH = 700;
const END = 880;

function paletteFor(tile) {
  for (const k of ['is-epic', 'is-rare', 'is-uncommon']) if (tile.classList.contains(k)) return PALETTES[k];
  return PALETTES.base;
}

/** Draw a copy of the tile (block + icicle tip) into its own canvas. */
function drawSprite(tile, w, h, tipH, dpr) {
  const pal = paletteFor(tile);
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * dpr);
  c.height = Math.ceil((h + tipH) * dpr);
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  // icicle tip
  if (tipH > 2) {
    const tg = g.createLinearGradient(0, h, 0, h + tipH);
    tg.addColorStop(0, '#7fc8f4');
    tg.addColorStop(1, 'rgba(229, 248, 255, .95)');
    g.fillStyle = tg;
    g.beginPath();
    g.moveTo(w * 0.19, h - 3);
    g.lineTo(w * 0.81, h - 3);
    g.lineTo(w * 0.56, h + tipH);
    g.lineTo(w * 0.44, h + tipH);
    g.closePath();
    g.fill();
  }
  // the block
  const r = Math.min(13, w * 0.18);
  g.beginPath();
  g.roundRect(0, 0, w, h, [r * 0.7, r * 0.7, r, r]);
  const bg = g.createLinearGradient(w * 0.35, 0, w * 0.65, h);
  pal.stops.forEach((s, k) => bg.addColorStop([0, 0.3, 0.68, 1][k], s));
  g.fillStyle = bg;
  g.fill();
  g.save();
  g.clip();
  const shade = g.createLinearGradient(0, h * 0.7, 0, h);
  shade.addColorStop(0, 'rgba(18, 64, 138, 0)');
  shade.addColorStop(1, 'rgba(18, 64, 138, .35)');
  g.fillStyle = shade;
  g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255, 255, 255, .95)';
  g.fillRect(0, 0, w, 2);
  g.restore();
  // the letter and its value
  const ch = tile.querySelector('.tile__char')?.textContent ?? '';
  const val = tile.querySelector('.tile__val')?.textContent ?? '';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `${w * 0.58}px "Titan One", "Arial Rounded MT Bold", sans-serif`;
  g.fillStyle = 'rgba(255, 255, 255, .7)';
  g.fillText(ch.toUpperCase(), w / 2, h * 0.54 + 2);
  g.fillStyle = pal.ink;
  g.fillText(ch.toUpperCase(), w / 2, h * 0.54);
  g.font = `700 ${clamp(w * 0.2, 8, 13)}px "Space Mono", monospace`;
  g.textAlign = 'right';
  g.textBaseline = 'alphabetic';
  g.globalAlpha = 0.75;
  g.fillText(val, w * 0.91, h * 0.95);
  return { canvas: c, pal };
}

export function meltTile(tile, { onDetach, onDone } = {}) {
  const block = tile.querySelector('.tile__block');
  const tip = tile.querySelector('.tile__tip');
  const br = block.getBoundingClientRect();
  const tr = tip?.getBoundingClientRect();
  const w = br.width;
  const h = br.height;
  const tipH = tr && tr.height > 2 ? tr.height : 0;
  const dpr = Math.min(2, devicePixelRatio || 1);
  const { canvas: sprite, pal } = drawSprite(tile, w, h, 0, dpr);
  const spriteH = h + tipH;

  // overlay: room for the glow at the sides, the steam above and the fall below
  const padX = w * 0.9;
  const padTop = 20;
  const below = Math.max(90, h * 1.3);
  const cw = w + padX * 2;
  const ch = spriteH + padTop + below;
  const left = br.left - padX;
  const top = br.top - padTop;
  const cv = document.createElement('canvas');
  cv.className = 'lettermelt';
  cv.width = Math.ceil(cw * dpr);
  cv.height = Math.ceil(ch * dpr);
  Object.assign(cv.style, { left: `${left}px`, top: `${top}px`, width: `${cw}px`, height: `${ch}px` });
  cv.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d');
  ctx.scale(dpr, dpr);
  tile.style.visibility = 'hidden';

  const ox = padX;
  const oy = padTop;
  const [wr, wg, wb] = pal.water;
  const water = (a) => `rgba(${wr}, ${wg}, ${wb}, ${a})`;

  // every column gets its own speed: smooth, low-frequency noise, so the top droops in soft waves
  const ph = [rand(0, 6), rand(0, 6)];
  const fr = [rand(4.5, 6.5) / w, rand(10, 14) / w];
  const noise = (x) => clamp(0.5 + 0.33 * Math.sin(x * fr[0] + ph[0]) + 0.17 * Math.sin(x * fr[1] + ph[1]));
  const sag = new Float32Array(Math.ceil(w) + 2);
  // edges melt first, so the block rounds into a dome before it slumps
for (let x = 0; x <= w + 1; x++) sag[x] = 0.55 + 0.25 * noise(x) + 0.22 * (Math.abs(x - w / 2) / (w / 2)) ** 2;
  // the drip forms where the mass hangs lowest, near the middle
  const beadX = w * rand(0.42, 0.58);
  const beadW = clamp(w * 0.3, 10, 22);
  const rivulets = Array.from({ length: 4 }, () => ({
    x: rand(w * 0.1, w * 0.9), y: rand(h * 0.2, h * 0.5), start: rand(SLUMP_START + 80, SLUMP_END - 160),
    v: rand(70, 130), r: rand(1.6, 2.6), falling: false, vy: 0, gone: false,
  }));
  let detached = false;
  let detachT = 0;
  let finished = false;
  let start = 0;
  let last = 0;
  let raf = 0;

  // the body is drawn on its own layer, then laid down once: no seams between slices
  const layer = document.createElement('canvas');
  layer.width = cv.width;
  layer.height = cv.height;
  const lx = layer.getContext('2d');
  lx.scale(dpr, dpr);

  const STEP = 1;
  const topAt = (x, m) => m * sag[Math.round(clamp(x, 0, w))] * h * 0.9;
  const baseAt = (x, m) => h + m * h * 0.1 * Math.sin(clamp(x / w) * Math.PI);
  const tipLeft = (t) => 1 - easeIn(clamp(t / 340));
  function dripLen(t) {
    // grows, stretches, then snaps back up after the drop breaks off
    if (!detached) return easeIn(clamp((t - SLUMP_START - 150) / (DETACH - SLUMP_START - 150))) * h * 0.55;
    const k = clamp((t - detachT) / 180);
    return h * 0.55 * (1 - k) * Math.cos(k * 6) * 0.35;
  }
  function liquidBottom(x, m, t) {
    const L = Math.max(0, dripLen(t));
    const dx = Math.abs(x - beadX);
    const R = beadW / 2;
    let d = 0;
    if (L > 0) {
      if (dx < R) d = L - R + Math.sqrt(R * R - dx * dx);
      else if (dx < beadW * 1.6) d = (L - R) * (1 - (dx - R) / (beadW * 1.6 - R)) ** 3;
      d = Math.max(0, d);
    }
    return baseAt(x, m) + d + m * 4;
  }

  function draw(t, dt) {
    ctx.clearRect(0, 0, cw, ch);
    lx.clearRect(0, 0, cw, ch);
    const heat = clamp(t / HEAT);
    const m = easeIn(clamp((t - SLUMP_START) / (SLUMP_END - SLUMP_START)));
    const fade = easeInOut(clamp((t - DETACH + 60) / (END - DETACH + 60)));
    const shiver = t < SLUMP_START + 140 ? Math.sin(t * 0.3) * 1.3 * (1 - m) : 0;

    // 1. meltwater: one smooth shape from the sagging top down to the drip
    if (m > 0.06) {
      lx.beginPath();
      // the water gathers under the melting part: narrow under the tip at first, the full width later
      const half = (w / 2) * (0.55 + 0.42 * easeOut(clamp(m * 1.4)));
      const x0 = Math.floor(w / 2 - half);
      const x1 = Math.ceil(w / 2 + half);
      const film = (x) => baseAt(x, m) - m * h * 0.12 - 10;
      lx.moveTo(ox + x0, oy + film(x0));
      for (let x = x0; x <= x1; x += 2) lx.lineTo(ox + x, oy + film(x));
      for (let x = x1; x >= x0; x -= 1) {
        const edge = Math.min(x - x0, x1 - x);
        const round = edge < 8 ? (8 - edge) ** 1.5 * 0.35 : 0;
        lx.lineTo(ox + x, oy + liquidBottom(x, m, t) - round);
      }
      lx.closePath();
      const wg2 = lx.createLinearGradient(0, oy, 0, oy + spriteH + h * 0.6);
      wg2.addColorStop(0, water(0.55));
      wg2.addColorStop(1, water(0.95));
      lx.fillStyle = wg2;
      lx.fill();
    }

    // the icicle point melts first, shrinking up into the block
    const tl = tipLeft(t);
    if (tipH > 2 && tl > 0.02) {
      const th = tipH * tl;
      const bTop = oy + baseAt(w / 2, m) - m * h * 0.12 - 3;
      const tg = lx.createLinearGradient(0, bTop, 0, bTop + th);
      tg.addColorStop(0, '#7fc8f4');
      tg.addColorStop(1, 'rgba(229, 248, 255, .95)');
      lx.fillStyle = tg;
      lx.beginPath();
      const hw = w * 0.31 * (0.6 + 0.4 * tl);
      lx.moveTo(ox + w / 2 - hw + shiver, bTop);
      lx.lineTo(ox + w / 2 + hw + shiver, bTop);
      lx.quadraticCurveTo(ox + w / 2 + hw * 0.2, bTop + th * 0.7, ox + w / 2 + 2, bTop + th);
      lx.arc(ox + w / 2, bTop + th, 2.2, 0, Math.PI);
      lx.quadraticCurveTo(ox + w / 2 - hw * 0.2, bTop + th * 0.7, ox + w / 2 - hw + shiver, bTop);
      lx.fill();
    }

    // 2. the ice itself, column by column, sagging and squashing onto the water
    for (let x = 0; x < w; x += STEP) {
      const topY = topAt(x, m);
      const bot = baseAt(x, m) - m * h * 0.12;
      const dh = Math.max(1, bot - topY);
      lx.drawImage(sprite, x * dpr, 0, STEP * dpr, sprite.height, ox + x + shiver, oy + topY, STEP + 0.6, dh);
    }

    // 3. tint: hot orange at first, then clearing into water
    lx.save();
    lx.globalCompositeOperation = 'source-atop';
    lx.fillStyle = `rgba(255, 176, 96, ${0.16 * heat * (1 - m)})`;
    lx.fillRect(0, 0, cw, ch);
    lx.fillStyle = water(0.6 * m);
    lx.fillRect(0, 0, cw, ch);
    // a wet shine sliding down the face
    const sy = oy + h * (0.15 + m * 0.75);
    const shine = lx.createLinearGradient(0, sy - 8, 0, sy + 8);
    shine.addColorStop(0, 'rgba(255,255,255,0)');
    shine.addColorStop(0.5, `rgba(255,255,255,${0.5 * m})`);
    shine.addColorStop(1, 'rgba(255,255,255,0)');
    lx.fillStyle = shine;
    lx.fillRect(0, sy - 8, cw, 16);
    lx.restore();

    // 4. a glossy rim along the drooping top, the surface of the water
    if (m > 0.04) {
      lx.beginPath();
      for (let x = 2; x <= w - 2; x += 2) {
        const y = oy + topAt(x, m) + 2;
        if (x === 2) lx.moveTo(ox + x, y); else lx.lineTo(ox + x, y);
      }
      lx.strokeStyle = `rgba(255, 255, 255, ${0.75 * clamp(m * 3)})`;
      lx.lineWidth = 2;
      lx.lineCap = 'round';
      lx.stroke();
      // highlight in the hanging drip
      const L = dripLen(t);
      if (L > beadW * 0.6) {
        const by = oy + baseAt(beadX, m) + L - beadW * 0.55;
        lx.beginPath();
        lx.ellipse(ox + beadX - beadW * 0.18, by, beadW * 0.12, beadW * 0.22, -0.3, 0, Math.PI * 2);
        lx.fillStyle = 'rgba(255, 255, 255, .85)';
        lx.fill();
      }
    }

    // warm glow behind everything while it heats
    const glowA = 0.5 * heat * (1 - m * 0.8) * (1 - fade);
    if (glowA > 0.01) {
      const gr = ctx.createRadialGradient(ox + w / 2, oy + h * 0.55, 4, ox + w / 2, oy + h * 0.55, w * 1.15);
      gr.addColorStop(0, `rgba(255, 190, 90, ${glowA})`);
      gr.addColorStop(0.5, `rgba(255, 120, 50, ${glowA * 0.35})`);
      gr.addColorStop(1, 'rgba(255, 90, 40, 0)');
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, cw, ch);
    }
    ctx.save();
    ctx.globalAlpha = 1 - fade;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(layer, 0, 0);
    ctx.restore();

    // rivulets: beads running down the face and falling off the bottom
    for (const r of rivulets) {
      if (r.gone || t < r.start) continue;
      if (!r.falling) {
        r.y = Math.max(r.y, topAt(r.x, m) + 4) + r.v * dt;
        const floor = baseAt(r.x, m);
        if (r.y >= floor) { r.falling = true; r.y = floor; r.vy = 40; }
      } else {
        r.vy += 1500 * dt;
        r.y += r.vy * dt;
        if (oy + r.y > ch + 10) { r.gone = true; continue; }
      }
      ctx.beginPath();
      ctx.ellipse(ox + r.x, oy + r.y, r.r, r.r * (r.falling ? 1.4 : 2.1), 0, 0, Math.PI * 2);
      ctx.fillStyle = water(0.95);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ox + r.x - r.r * 0.3, oy + r.y - r.r * 0.5, r.r * 0.35, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,.9)';
      ctx.fill();
    }

    // the drop breaks off the end of the drip
    if (!detached && t >= DETACH) {
      detached = true;
      detachT = t;
      const y = oy + baseAt(beadX, m) + h * 0.55 - beadW * 0.5;
      onDetach?.(left + ox + beadX, top + y);
    }
    return t >= END;
  }

  function finish() {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(raf);
    if (!detached) { detached = true; onDetach?.(br.left + beadX, br.bottom + h * 0.4); }
    cv.remove();
    onDone?.();
  }
  function frame(now) {
    if (!start) start = last = now;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (draw(now - start, dt)) { finish(); return; }
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  setTimeout(finish, END + 600); // background tabs: never leave a half-melted tile

  return { detachAt: DETACH, total: END, still: (t) => { finished = true; for (let s = 0; s <= t; s += 16) draw(s, 0.016); cancelAnimationFrame(raf); } };
}
