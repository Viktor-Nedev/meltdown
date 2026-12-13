/**
 * "The Big Melt" — the screen transition from the title into a game.
 *
 * A full-screen canvas draws a sheet of liquid ice that pours down from the top
 * in rounded drips (drops break off and fall ahead of it), covers the screen,
 * shows the day's number on the liquid, then drains off the bottom leaving
 * streaks behind, revealing the next screen. `onCovered` runs while the
 * screen is fully covered, so the swap underneath is never visible.
 */

const FILL_MS = 950;   // leading edge travels from above the top to past the bottom
const HOLD_MS = 260;   // fully covered: the day number shows
const DRAIN_MS = 900;  // trailing edge drains off the bottom

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const easeIn = (t) => t * t * t;
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const easeOut = (t) => 1 - (1 - t) ** 3;
const rand = (a, b) => a + Math.random() * (b - a);
// a rounded tongue: 1 at the centre, 0 at |u| = 1, with a round tip
const tongue = (u) => (Math.abs(u) >= 1 ? 0 : (1 - u * u) ** 0.7);
/**
 * A liquid drip of length L hanging at cx: a column with a round head that
 * flares smoothly into the sheet. Returns how far below the base it reaches at x.
 */
function dripShape(x, cx, w, L) {
  const R = w * 0.42;
  const dx = Math.abs(x - cx);
  if (L <= R) return dx < R ? L * Math.sqrt(1 - (dx / R) ** 2) : 0;
  if (dx < R) return L - R + Math.sqrt(R * R - dx * dx);
  const reach = w * 1.25;
  if (dx >= reach) return 0;
  const f = (dx - R) / (reach - R);
  return (L - R) * (1 - f) ** 3.2;
}
// soft maximum, so neighbouring drips merge into one smooth edge instead of a notch
const softMax = (vals, k = 14) => { let s = 0; for (const v of vals) s += Math.exp(v / k); return k * Math.log(s); };

export function meltWipe({ title = '', sub = '', onCovered, onDone, stillAt = null } = {}) {
  const dpr = Math.min(1.5, devicePixelRatio || 1);
  const W = innerWidth;
  const H = innerHeight;
  const cv = document.createElement('canvas');
  cv.className = 'meltwipe';
  cv.width = Math.round(W * dpr);
  cv.height = Math.round(H * dpr);
  cv.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d');
  ctx.scale(dpr, dpr);

  // --- drips on the leading edge, streaks on the trailing edge
  const spacing = clamp(W / 9, 56, 100);
  const drips = [];
  for (let x = -spacing * 0.3; x < W + spacing; x += spacing * rand(0.7, 1.15)) {
    drips.push({
      x: x + rand(-8, 8),
      w: spacing * rand(0.46, 0.66),
      len: H * rand(0.08, 0.34),
      delay: rand(0, 0.35),
      dropAt: Math.random() < 0.55 ? rand(0.25, 0.75) : 2,
      dropped: false,
    });
  }
  const streaks = drips.filter(() => Math.random() < 0.6).map((d) => ({
    x: d.x + rand(-10, 10), w: d.w * rand(0.7, 0.95), len: H * rand(0.05, 0.2), delay: rand(0, 0.4),
  }));
  const drops = [];

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#e9fbff');
  grad.addColorStop(0.28, '#8fdcff');
  grad.addColorStop(0.62, '#3f97e0');
  grad.addColorStop(1, '#14408c');

  const STEP = 4;
  const lead = new Float32Array(Math.ceil(W / STEP) + 2);
  const trail = new Float32Array(lead.length);

  function edges(t) {
    // t in ms since start
    const pf = clamp(t / FILL_MS);
    const pd = clamp((t - FILL_MS - HOLD_MS) / DRAIN_MS);
    const maxLen = H * 0.36;
    // the base of the sheet runs from just above the screen to past the bottom
    const base = -maxLen * 0.8 + (0.55 * pf ** 2.4 + 0.45 * easeInOut(pf)) * (H + maxLen * 0.95);
    const tBase = -40 + easeInOut(pd) * (H + 40 + H * 0.32);
    for (let i = 0; i < lead.length; i++) {
      const x = i * STEP;
      const wave = Math.sin(x * 0.021 + t * 0.004) * 6 + Math.sin(x * 0.007 - t * 0.002) * 9;
      const ext = [0];
      for (const d of drips) {
        if (Math.abs(x - d.x) >= d.w * 1.3) continue;
        const g = easeOut(clamp((pf - d.delay) / 0.55));
        ext.push(dripShape(x, d.x, d.w, d.len * g));
      }
      lead[i] = base + wave + softMax(ext) - 14 * Math.log(ext.length);
      let lag = 0;
      if (pd > 0) {
        for (const s of streaks) {
          const g = easeOut(clamp((pd - s.delay) / 0.5));
          lag = Math.max(lag, dripShape(x, s.x, s.w, s.len * g));
        }
      }
      trail[i] = pd > 0 ? tBase + wave * 0.6 - lag : -1e4;
    }
    return { pf, pd, base };
  }

  function sheetPath() {
    ctx.beginPath();
    ctx.moveTo(-STEP, trail[0]);
    for (let i = 0; i < trail.length; i++) ctx.lineTo(i * STEP, trail[i]);
    for (let i = lead.length - 1; i >= 0; i--) ctx.lineTo(i * STEP, lead[i]);
    ctx.closePath();
  }
  function edgePath(arr, dy = 0) {
    ctx.beginPath();
    ctx.moveTo(0, arr[0] + dy);
    for (let i = 1; i < arr.length; i++) ctx.lineTo(i * STEP, arr[i] + dy);
  }

  let start = 0;
  let last = 0;
  let covered = false;
  let finished = false;
  let raf = 0;

  function cover() {
    if (covered) return;
    covered = true;
    try { onCovered?.(); } catch (e) { console.error(e); }
  }
  function finish() {
    if (finished) return;
    finished = true;
    cover();
    cancelAnimationFrame(raf);
    cv.remove();
    onDone?.();
  }

  function frame(now) {
    if (!start) start = last = now;
    if (draw(now - start, Math.min(0.05, (now - last) / 1000))) { finish(); return; }
    last = now;
    raf = requestAnimationFrame(frame);
  }

  // stillAt: draw one moment of the transition and leave it on screen (for checking frames)
  if (stillAt !== null) {
    for (let t = 0; t <= stillAt; t += 16) draw(t, 0.016, true);
    return { canvas: cv };
  }

  function draw(t, dt, quiet = false) {
    const { pf, pd } = edges(t);
    ctx.clearRect(0, 0, W, H);

    // the liquid sheet
    sheetPath();
    ctx.fillStyle = grad;
    ctx.fill();

    // inner caustics: soft light bands drifting across the sheet
    ctx.save();
    sheetPath();
    ctx.clip();
    ctx.globalAlpha = 0.09;
    ctx.fillStyle = '#ffffff';
    for (let k = 0; k < 5; k++) {
      const y = ((k / 5) * H + t * 0.12) % (H + 120) - 60;
      ctx.beginPath();
      ctx.ellipse((W * (0.2 + 0.23 * k)) % W, y, W * 0.42, 6 + k * 2, -0.08, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // rim light on the leading edge, a darker lip just below it
    ctx.lineJoin = 'round';
    edgePath(lead, 1.5);
    ctx.strokeStyle = 'rgba(10, 40, 100, .35)';
    ctx.lineWidth = 3;
    ctx.stroke();
    edgePath(lead, -5);
    ctx.strokeStyle = 'rgba(255, 255, 255, .55)';
    ctx.lineWidth = 3;
    ctx.stroke();
    if (pd > 0) {
      edgePath(trail, 4);
      ctx.strokeStyle = 'rgba(255, 255, 255, .7)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // glossy highlights in the drip tips
    ctx.fillStyle = 'rgba(255, 255, 255, .55)';
    for (const d of drips) {
      const i = clamp(Math.round(d.x / STEP), 0, lead.length - 1);
      const tip = lead[i];
      if (tip < -20 || tip > H + 40 || d.w < 18) continue;
      ctx.beginPath();
      ctx.ellipse(d.x - d.w * 0.32, tip - d.w * 0.55, d.w * 0.1, d.w * 0.22, -0.3, 0, Math.PI * 2);
      ctx.fill();
      // drops break off the tips and fall ahead of the sheet
      if (!d.dropped && pf >= d.dropAt) {
        d.dropped = true;
        drops.push({ x: d.x, y: tip + 4, r: Math.max(4, d.w * 0.2), vy: 260 + Math.random() * 160 });
      }
    }
    for (const p of drops) {
      p.vy += 2600 * dt;
      p.y += p.vy * dt;
      if (p.y > H + 40) continue;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.r * 0.85, p.r * 1.15, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#7fd0ff';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(p.x - p.r * 0.3, p.y - p.r * 0.35, p.r * 0.28, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, .8)';
      ctx.fill();
    }

    // the day number, floating on the liquid while the screen is covered
    const show = clamp((t - FILL_MS * 0.75) / 220) * (1 - clamp((t - FILL_MS - HOLD_MS - 120) / 260));
    if (show > 0 && title) {
      const cy = H * 0.46 + (1 - show) * 18 + clamp((t - FILL_MS - HOLD_MS) / DRAIN_MS) * H * 0.25;
      ctx.save();
      ctx.globalAlpha = show;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const big = clamp(W * 0.12, 44, 104);
      ctx.font = `${big}px "Titan One", "Arial Rounded MT Bold", sans-serif`;
      ctx.shadowColor = 'rgba(8, 30, 80, .45)';
      ctx.shadowOffsetY = 5;
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(title, W / 2, cy);
      ctx.font = `700 ${clamp(big * 0.2, 12, 18)}px "Space Mono", ui-monospace, monospace`;
      ctx.fillStyle = 'rgba(255, 255, 255, .85)';
      ctx.fillText('M E L T D O W N', W / 2, cy - big * 0.72);
      if (sub) {
        ctx.shadowOffsetY = 2;
        ctx.font = `700 ${clamp(big * 0.22, 13, 20)}px "Space Mono", ui-monospace, monospace`;
        ctx.fillStyle = 'rgba(255, 255, 255, .92)';
        ctx.fillText(sub.toUpperCase().split('').join(' '), W / 2, cy + big * 0.72);
      }
      ctx.restore();
    }

    if (!quiet && t >= FILL_MS + HOLD_MS * 0.4) cover();
    return pd >= 1;
  }
  raf = requestAnimationFrame(frame);

  // background tabs throttle animation frames: never leave the screen covered
  setTimeout(cover, FILL_MS + HOLD_MS + 200);
  setTimeout(finish, FILL_MS + HOLD_MS + DRAIN_MS + 900);
  return { total: FILL_MS + HOLD_MS + DRAIN_MS, coverAt: FILL_MS + HOLD_MS * 0.4 };
}
