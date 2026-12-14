import { gsap } from 'gsap';

/**
 * A wrong melt cracks the ice: jagged fractures race out from the point where the
 * heat hit, the block flashes hot, splinters of ice spit off and fall, and the
 * crack frosts over again a moment later.
 */
const NS = 'http://www.w3.org/2000/svg';
const rand = (a, b) => a + Math.random() * (b - a);

function fracture(x0, y0, W, H) {
  // a few main branches, each a jittery random walk out to the edge, with side twigs
  const paths = [];
  const n = 4 + Math.floor(Math.random() * 2);
  const base = rand(0, Math.PI * 2);
  for (let b = 0; b < n; b++) {
    let a = base + (b / n) * Math.PI * 2 + rand(-0.35, 0.35);
    let x = x0;
    let y = y0;
    let d = `M${x.toFixed(1)} ${y.toFixed(1)}`;
    for (let s = 0; s < 14; s++) {
      a += rand(-0.55, 0.55);
      const len = rand(6, 12);
      x += Math.cos(a) * len;
      y += Math.sin(a) * len;
      d += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
      if (Math.random() < 0.28) {
        let ta = a + (Math.random() < 0.5 ? 1 : -1) * rand(0.6, 1.1);
        let tx = x;
        let ty = y;
        let td = `M${tx.toFixed(1)} ${ty.toFixed(1)}`;
        for (let k = 0; k < 3; k++) {
          ta += rand(-0.4, 0.4);
          tx += Math.cos(ta) * rand(4, 8);
          ty += Math.sin(ta) * rand(4, 8);
          td += ` L${tx.toFixed(1)} ${ty.toFixed(1)}`;
        }
        paths.push({ d: td, w: 0.6 });
      }
      if (x < -4 || x > W + 4 || y < -4 || y > H + 4) break;
    }
    paths.push({ d, w: 1 });
  }
  return paths;
}

export function crackTile(tile) {
  const block = tile.querySelector('.tile__block');
  if (!block) return;
  block.querySelector('.crack')?.remove();
  const W = 100;
  const H = 119;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'crack');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  const x0 = rand(38, 62);
  const y0 = rand(42, 70);
  const lines = fracture(x0, y0, W, H);
  // dark fissure, then a bright edge beside it where the light catches the break
  for (const [stroke, width, dx] of [['rgba(10, 36, 82, .85)', 3.4, 0], ['rgba(255, 255, 255, .95)', 1.5, -1.1]]) {
    for (const l of lines) {
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('d', l.d);
      p.setAttribute('fill', 'none');
      p.setAttribute('stroke', stroke);
      p.setAttribute('stroke-width', String(width * l.w));
      p.setAttribute('stroke-linejoin', 'round');
      p.setAttribute('stroke-linecap', 'round');
      p.setAttribute('vector-effect', 'non-scaling-stroke');
      p.setAttribute('transform', `translate(${dx} ${dx})`);
      svg.append(p);
    }
  }
  // the impact point: a small starburst of white
  const hit = document.createElementNS(NS, 'circle');
  hit.setAttribute('cx', x0);
  hit.setAttribute('cy', y0);
  hit.setAttribute('r', 7);
  hit.setAttribute('fill', 'url(#crack-glow)');
  const defs = document.createElementNS(NS, 'defs');
  defs.innerHTML = '<radialGradient id="crack-glow"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".5" stop-color="#ffd7a8" stop-opacity=".6"/><stop offset="1" stop-color="#ff8a4a" stop-opacity="0"/></radialGradient>';
  svg.prepend(defs);
  svg.append(hit);
  block.append(svg);

  const paths = [...svg.querySelectorAll('path')];
  paths.forEach((p) => {
    const len = p.getTotalLength?.() ?? 120;
    p.style.strokeDasharray = `${len}`;
    p.style.strokeDashoffset = `${len}`;
  });

  const tl = gsap.timeline({ onComplete: () => svg.remove() });
  tl.to(paths, { strokeDashoffset: 0, duration: 0.16, ease: 'power3.out', stagger: 0.004 }, 0)
    .fromTo(hit, { attr: { r: 2 }, opacity: 1 }, { attr: { r: 16 }, opacity: 0, duration: 0.45, ease: 'power2.out' }, 0)
    .fromTo(block, { '--hot': 1 }, { '--hot': 0, duration: 0.9, ease: 'power2.out' }, 0)
    // the crack frosts over again
    .to(svg, { opacity: 0, duration: 0.7, ease: 'power1.in' }, 1.7);

  // splinters spit off the block and fall
  const r = block.getBoundingClientRect();
  const px = r.left + (x0 / W) * r.width;
  const py = r.top + (y0 / H) * r.height;
  for (let k = 0; k < 9; k++) {
    const s = document.createElement('i');
    s.className = 'shard';
    s.style.setProperty('--s', rand(0.6, 1.3).toFixed(2));
    document.body.append(s);
    const a = rand(-Math.PI, 0);
    const v = rand(30, 80);
    gsap.set(s, { left: px, top: py, rotate: rand(0, 360) });
    gsap.timeline({ onComplete: () => s.remove() })
      .to(s, { x: Math.cos(a) * v, y: Math.sin(a) * v * 0.8, rotate: `+=${rand(-200, 200)}`, duration: 0.3, ease: 'power2.out' })
      .to(s, { y: `+=${rand(90, 160)}`, opacity: 0, rotate: `+=${rand(-160, 160)}`, duration: 0.65, ease: 'power2.in' });
  }
}
