import { gsap } from 'gsap';
import { sfx, music } from './audio.js';

/**
 * The end of the day: the music dips, a fanfare plays, snowflakes burst out of
 * the puddle and drift down over the whole screen, and a banner says how the day
 * went. Resolves when it is time to show the day report.
 */
const rand = (a, b) => a + Math.random() * (b - a);
const COLORS = ['#ffffff', '#dff6ff', '#a9e2ff', '#ffe08a', '#bff5e4'];

function flakeSprite(size, color) {
  // a six-armed snowflake with side branches, drawn once and stamped many times
  const c = document.createElement('canvas');
  const s = Math.ceil(size * 2 + 4);
  c.width = s;
  c.height = s;
  const g = c.getContext('2d');
  g.translate(s / 2, s / 2);
  g.strokeStyle = color;
  g.lineCap = 'round';
  g.lineWidth = Math.max(1.2, size * 0.12);
  g.shadowColor = color;
  g.shadowBlur = size * 0.4;
  for (let k = 0; k < 6; k++) {
    g.save();
    g.rotate((k * Math.PI) / 3);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -size);
    for (const t of [0.45, 0.72]) {
      g.moveTo(0, -size * t);
      g.lineTo(size * 0.26, -size * (t + 0.2));
      g.moveTo(0, -size * t);
      g.lineTo(-size * 0.26, -size * (t + 0.2));
    }
    g.stroke();
    g.restore();
  }
  return c;
}

export function dayFinale({ fulls = 0, total = 0 } = {}) {
  return new Promise((resolve) => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    sfx.fanfare();
    music.duck(4200);
    if (reduced) { setTimeout(resolve, 600); return; }

    const W = innerWidth;
    const H = innerHeight;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const cv = document.createElement('canvas');
    cv.className = 'finale';
    cv.width = W * dpr;
    cv.height = H * dpr;
    cv.setAttribute('aria-hidden', 'true');
    document.body.append(cv);
    const ctx = cv.getContext('2d');
    ctx.scale(dpr, dpr);

    const sprites = [];
    for (const col of COLORS) for (const sz of [7, 11, 16, 22]) sprites.push({ img: flakeSprite(sz, col), sz });
    const origin = document.querySelector('.puddle')?.getBoundingClientRect();
    const ox = origin ? origin.left + origin.width / 2 : W / 2;
    const oy = origin ? origin.top + origin.height / 2 : H * 0.7;
    const flakes = [];
    // a burst out of the puddle...
    for (let k = 0; k < 90; k++) {
      const a = rand(-Math.PI * 0.95, -Math.PI * 0.05);
      const v = rand(500, 1300);
      flakes.push({ sp: sprites[(Math.random() * sprites.length) | 0], x: ox, y: oy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rand(0, 6), vr: rand(-4, 4), sway: rand(0, 6), delay: rand(0, 0.25) });
    }
    // ...and a snowfall from the top of the screen
    for (let k = 0; k < 70; k++) {
      flakes.push({ sp: sprites[(Math.random() * sprites.length) | 0], x: rand(0, W), y: rand(-H * 0.6, -20), vx: rand(-20, 20), vy: rand(60, 160), r: rand(0, 6), vr: rand(-2, 2), sway: rand(0, 6), delay: rand(0.2, 1) });
    }

    const banner = document.createElement('div');
    banner.className = 'finale__banner';
    banner.innerHTML = `<p class="finale__kicker">Day complete</p><p class="finale__title">${fulls === 3 ? 'Three full melts!' : fulls ? `${fulls} of 3 full melts` : 'All three melted'}</p><p class="finale__score"><b>${total}</b> points</p>`;
    document.body.append(banner);
    gsap.timeline()
      .fromTo(banner, { scale: 0.4, opacity: 0, rotate: -6 }, { scale: 1, opacity: 1, rotate: 0, duration: 0.7, ease: 'back.out(2)' }, 0.15)
      .to(banner, { y: -30, opacity: 0, duration: 0.45, ease: 'power2.in' }, 2.3);

    const t0 = performance.now();
    let last = t0;
    let raf = 0;
    let done = false;
    const end = () => {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf);
      gsap.to(cv, { opacity: 0, duration: 0.6, onComplete: () => cv.remove() });
      banner.remove();
    };
    const frame = (now) => {
      const t = (now - t0) / 1000;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, W, H);
      for (const f of flakes) {
        if (t < f.delay) continue;
        // air drag slows the burst, then the flakes float down and sway
        f.vx *= 1 - 2.2 * dt;
        f.vy = f.vy * (1 - 2.2 * dt) + 260 * dt;
        f.vy = Math.min(f.vy, 170);
        f.x += (f.vx + Math.sin(t * 2 + f.sway) * 30) * dt;
        f.y += f.vy * dt;
        f.r += f.vr * dt;
        if (f.y > H + 30) continue;
        const s = f.sp.img;
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.r);
        ctx.globalAlpha = Math.min(1, (t - f.delay) * 4) * (t > 3.2 ? Math.max(0, 1 - (t - 3.2) / 0.8) : 1);
        ctx.drawImage(s, -s.width / 2, -s.height / 2);
        ctx.restore();
      }
      if (t < 4.2) raf = requestAnimationFrame(frame);
      else end();
    };
    raf = requestAnimationFrame(frame);
    setTimeout(resolve, 2700);
    setTimeout(end, 4800);
  });
}
