import React from 'react';
import { AbsoluteFill, Easing, Img, interpolate, random, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, H, W } from './timing';
import { DISPLAY, MONO } from './fonts';

export const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
export const ease = {
  out: Easing.bezier(0.16, 1, 0.3, 1),
  in: Easing.bezier(0.55, 0, 1, 0.45),
  inOut: Easing.bezier(0.65, 0, 0.35, 1),
  back: Easing.bezier(0.34, 1.56, 0.64, 1),
};
/** clamped interpolate */
export const iv = (f: number, input: number[], output: number[], easing?: (t: number) => number) =>
  interpolate(f, input, output, { ...clamp, easing });

/** damped spring 0→1 starting at frame `at` */
export const pop = (f: number, at: number, fps: number, stiffness = 170, damping = 12) => {
  const t = (f - at) / fps;
  if (t <= 0) return 0;
  const w0 = Math.sqrt(stiffness);
  const z = damping / (2 * Math.sqrt(stiffness));
  if (z < 1) {
    const wd = w0 * Math.sqrt(1 - z * z);
    return 1 - Math.exp(-z * w0 * t) * (Math.cos(wd * t) + ((z * w0) / wd) * Math.sin(wd * t));
  }
  return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
};

export const art = (name: string) => staticFile(`art/${name}`);

// ------------------------------------------------------------------ backgrounds
export const Cave: React.FC<{ warm?: number; dim?: number; zoom?: [number, number]; from?: number; to?: number; blur?: number }> = ({
  warm = 0, dim = 0.35, zoom = [1.08, 1.16], from = 0, to = 300, blur = 0,
}) => {
  const f = useCurrentFrame();
  const z = iv(f, [from, to], zoom);
  return (
    <AbsoluteFill style={{ backgroundColor: C.night, overflow: 'hidden' }}>
      <Img src={art('sky.webp')} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', scale: String(z), filter: blur ? `blur(${blur}px)` : undefined }} />
      {warm > 0 && (
        <Img src={art('sky-warm.webp')} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', scale: String(z), opacity: warm, filter: blur ? `blur(${blur}px)` : undefined }} />
      )}
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 75% 70% at 50% 45%, rgba(5,11,28,${dim * 0.4}) 0%, rgba(5,11,28,${Math.min(1, dim + 0.35)}) 100%)` }} />
    </AbsoluteFill>
  );
};

export const Vignette: React.FC<{ strength?: number; color?: string }> = ({ strength = 0.7, color = '0,0,0' }) => (
  <AbsoluteFill style={{ pointerEvents: 'none', background: `radial-gradient(ellipse 70% 65% at 50% 50%, transparent 55%, rgba(${color},${strength}) 100%)` }} />
);

export const Grain: React.FC<{ opacity?: number }> = ({ opacity = 0.07 }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', mixBlendMode: 'overlay', opacity }}>
      <svg width={W} height={H}>
        <filter id={`g${f % 6}`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed={f % 6} stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#g${f % 6})`} />
      </svg>
    </AbsoluteFill>
  );
};

/** falling snow, deterministic */
export const Snow: React.FC<{ count?: number; seed?: string; speed?: number; size?: number; opacity?: number; drift?: number; wind?: number }> = ({
  count = 90, seed = 'snow', speed = 1, size = 1, opacity = 0.8, drift = 1, wind = 0,
}) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
      {Array.from({ length: count }, (_, i) => {
        const depth = random(`${seed}d${i}`);
        const r = (1.5 + depth * 4.5) * size;
        const vy = (0.8 + depth * 2.6) * speed;
        const x0 = random(`${seed}x${i}`) * (W + 200) - 100;
        const y0 = random(`${seed}y${i}`) * (H + 100);
        const y = ((y0 + f * vy) % (H + 60)) - 30;
        const x = x0 + Math.sin((f + i * 37) / (40 + depth * 30)) * 18 * drift + f * wind * (0.5 + depth);
        return (
          <div key={i} style={{
            position: 'absolute', left: ((x % (W + 200)) + W + 200) % (W + 200) - 100, top: y, width: r * 2, height: r * 2, borderRadius: '50%',
            background: 'radial-gradient(circle, #fff 0%, rgba(255,255,255,.85) 40%, rgba(255,255,255,0) 72%)',
            opacity: opacity * (0.35 + depth * 0.65), filter: depth < 0.15 ? 'blur(2px)' : undefined,
          }} />
        );
      })}
    </AbsoluteFill>
  );
};

/** white (or coloured) flash that fades out */
export const Flash: React.FC<{ at: number; dur?: number; color?: string; peak?: number }> = ({ at, dur = 10, color = '#fff', peak = 1 }) => {
  const f = useCurrentFrame();
  const o = iv(f, [at - 1, at, at + dur], [0, peak, 0], ease.out);
  if (o <= 0) return null;
  return <AbsoluteFill style={{ backgroundColor: color, opacity: o, pointerEvents: 'none' }} />;
};

/** camera shake offset from a list of hit frames */
export const shake = (f: number, hits: number[], amp = 14, decay = 9) => {
  let x = 0; let y = 0; let r = 0;
  for (const h of hits) {
    const t = f - h;
    if (t < 0 || t > decay * 3) continue;
    const k = Math.exp(-t / decay) * amp;
    x += Math.sin(t * 2.1 + h) * k;
    y += Math.cos(t * 2.7 + h * 0.3) * k * 0.8;
    r += Math.sin(t * 1.7 + h) * k * 0.04;
  }
  return { x, y, r };
};

// ------------------------------------------------------------------ ice letters (same look as the game)
export const RARITY: Record<string, { stops: string[]; ink: string; glow?: string }> = {
  base: { stops: ['#ffffff', '#d1f0ff', '#8ed3fa', '#4e9fdf'], ink: '#10305e' },
  uncommon: { stops: ['#ffffff', '#d0fbf0', '#82e6cf', '#3cae9c'], ink: '#0c3c38' },
  rare: { stops: ['#ffffff', '#ffefc9', '#ffc36b', '#e98a2c'], ink: '#4a2306', glow: 'rgba(255,195,107,.6)' },
  epic: { stops: ['#ffffff', '#ffd8f0', '#ff8fcf', '#d1418f'], ink: '#4d0a30', glow: 'rgba(255,111,181,.6)' },
  warm: { stops: ['#fff6e0', '#ffd9a0', '#ffad5c', '#f0752e'], ink: '#4a1d06', glow: 'rgba(255,150,70,.55)' },
};
export const rarityOf = (v: number) => (v >= 8 ? 'epic' : v >= 5 ? 'rare' : v >= 3 ? 'uncommon' : 'base');

export const IceTile: React.FC<{
  ch: string; size: number; kind?: string; value?: number; cap?: boolean; tip?: number; heat?: number; style?: React.CSSProperties;
}> = ({ ch, size, kind = 'base', value, cap = false, tip = 0.8, heat = 0, style }) => {
  const p = RARITY[kind] ?? RARITY.base;
  const w = size;
  const h = size / 0.86;
  return (
    <div style={{ position: 'relative', width: w, display: 'flex', flexDirection: 'column', alignItems: 'center', ...style }}>
      <div style={{
        position: 'relative', width: w, height: h, borderRadius: `${w * 0.15}px ${w * 0.15}px ${w * 0.21}px ${w * 0.21}px`,
        background: `linear-gradient(165deg, ${p.stops[0]} 0%, ${p.stops[1]} 30%, ${p.stops[2]} 68%, ${p.stops[3]} 100%)`,
        boxShadow: `inset 0 ${w * 0.03}px 0 rgba(255,255,255,.95), inset 0 ${-w * 0.1}px ${w * 0.2}px rgba(18,64,138,.4), 0 ${w * 0.12}px ${w * 0.22}px ${-w * 0.1}px rgba(0,0,0,.75)${p.glow ? `, 0 0 ${w * 0.25}px ${p.glow}` : ''}`,
        display: 'grid', placeItems: 'center', overflow: 'hidden',
      }}>
        <div style={{ position: 'absolute', inset: 0, background: `url(${art('ice-tile.webp')}) center / cover`, mixBlendMode: 'soft-light', opacity: 0.7 }} />
        {heat > 0 && <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(70% 60% at 50% 65%, rgba(255,214,150,.95), rgba(255,120,50,.75) 55%, rgba(240,80,30,.5))', opacity: heat }} />}
        <span style={{ position: 'relative', fontFamily: DISPLAY, fontSize: w * 0.6, lineHeight: 1, color: p.ink, textShadow: '0 3px 0 rgba(255,255,255,.7)', translate: `0 ${w * 0.03}px` }}>{ch.toUpperCase()}</span>
        {value !== undefined && <span style={{ position: 'absolute', right: '9%', bottom: '5%', fontFamily: MONO, fontWeight: 700, fontSize: w * 0.17, color: '#1f4479', opacity: 0.8 }}>{value}</span>}
      </div>
      {cap && (
        <div style={{
          position: 'absolute', left: -w * 0.05, right: -w * 0.05, top: -w * 0.12, height: w * 0.28, borderRadius: `${w * 0.2}px ${w * 0.2}px ${w * 0.12}px ${w * 0.12}px`,
          background: 'linear-gradient(180deg, #ffffff 0 60%, #e4f5ff)', boxShadow: `0 ${w * 0.04}px ${w * 0.06}px rgba(16,60,130,.35)`,
        }} />
      )}
      {tip > 0 && (
        <div style={{
          width: w * 0.56, height: w * 0.6 * tip, marginTop: -3,
          background: kind === 'warm' ? 'linear-gradient(180deg, #ff9d55, rgba(255,232,200,.95))' : 'linear-gradient(180deg, #7fc8f4, rgba(229,248,255,.95))',
          clipPath: 'polygon(0 0, 100% 0, 54% 100%, 46% 100%)',
        }} />
      )}
    </div>
  );
};

/** a water drop carrying a letter (the puddle's currency) */
export const Drop: React.FC<{ ch: string; size: number; kind?: string; style?: React.CSSProperties }> = ({ ch, size, kind = 'base', style }) => {
  const c = { base: ['#bfe9ff', '#5fb4ee'], uncommon: ['#b9f5e6', '#45bfa8'], rare: ['#ffe2a6', '#f09a3a'], epic: ['#ffd0ec', '#e0509c'], warm: ['#ffe2a6', '#f09a3a'] }[kind] ?? ['#bfe9ff', '#5fb4ee'];
  return (
    <div style={{
      width: size, height: size * 1.16, borderRadius: '50% 50% 50% 50% / 58% 58% 42% 42%',
      background: `radial-gradient(circle at 35% 30%, #ffffff, ${c[0]} 40%, ${c[1]} 85%)`,
      boxShadow: `inset ${-size * 0.06}px ${-size * 0.1}px ${size * 0.15}px rgba(20,70,140,.4), 0 ${size * 0.1}px ${size * 0.2}px ${-size * 0.1}px rgba(0,0,0,.6)`,
      display: 'grid', placeItems: 'center', fontFamily: DISPLAY, fontSize: size * 0.48, color: C.ink, ...style,
    }}>{ch.toUpperCase()}</div>
  );
};

// ------------------------------------------------------------------ kinetic type
/**
 * Big trailer caption: letters fall in one by one with a bounce, then melt away
 * (stretch down, blur, fade). `hot` paints words in warm colours.
 */
export const Kinetic: React.FC<{
  text: string; from: number; to: number; size?: number; y?: number; x?: number; align?: 'center' | 'left' | 'right'; hot?: string[]; cool?: string[];
  stagger?: number; width?: number; color?: string; exit?: 'melt' | 'cut' | 'fade';
}> = ({ text, from, to, size = 120, y = 540, x, align = 'center', hot = [], cool = [], stagger = 1.1, width = 1700, color, exit = 'melt' }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (f < from - 1 || f > to + 6) return null;
  const words = text.split(' ');
  let k = 0;
  const left = x ?? (align === 'center' ? (W - width) / 2 : 120);
  return (
    <div style={{
      position: 'absolute', left, top: y, width, transform: 'translateY(-50%)', textAlign: align, lineHeight: 1.02,
      fontFamily: DISPLAY, fontSize: size, letterSpacing: '0.01em', pointerEvents: 'none',
    }}>
      {words.map((wd, wi) => {
        const norm = (v: string) => v.replace(/[^A-Z0-9°]/gi, '').toUpperCase();
        const isHot = hot.map(norm).includes(norm(wd));
        const isCool = cool.map(norm).includes(norm(wd));
        const fill = isHot
          ? 'linear-gradient(180deg, #fff3d6 0%, #ffc56b 45%, #ff7a2e 100%)'
          : isCool ? 'linear-gradient(180deg, #ffffff 0%, #b8f7e4 45%, #5cf5c0 100%)'
            : color ?? 'linear-gradient(180deg, #ffffff 0%, #e8f7ff 45%, #9fdcff 100%)';
        return (
          <span key={wi} style={{ display: 'inline-block', whiteSpace: 'nowrap', marginRight: '0.28em' }}>
            {[...wd].map((ch, ci) => {
              const i = k++;
              const s = pop(f, from + i * stagger, fps, 220, 13);
              const out = exit === 'melt' ? iv(f, [to - 7 + i * 0.12, to + i * 0.12], [0, 1], ease.in) : exit === 'fade' ? iv(f, [to - 6, to], [0, 1]) : f >= to ? 1 : 0;
              const o = Math.min(1, s * 1.6) * (1 - out);
              return (
                <span key={ci} style={{
                  display: 'inline-block',
                  backgroundImage: fill, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent',
                  filter: `drop-shadow(0 ${size * 0.05}px 0 rgba(5,15,40,.85)) drop-shadow(0 0 ${size * 0.18}px ${isHot ? 'rgba(255,120,40,.55)' : 'rgba(120,210,255,.35)'})${out > 0 ? ` blur(${out * 6}px)` : ''}`,
                  opacity: o,
                  translate: `0 ${(1 - s) * -size * 0.7 + out * size * 0.6}px`,
                  scale: `${1 + (1 - s) * 0.25} ${1 + (1 - s) * 0.25 + out * 0.9}`,
                  transformOrigin: '50% 100%',
                  rotate: `${(1 - s) * (i % 2 ? 8 : -8)}deg`,
                }}>{ch}</span>
              );
            })}
          </span>
        );
      })}
    </div>
  );
};

/** small mono label in a frosted pill */
export const Pill: React.FC<{ children: React.ReactNode; style?: React.CSSProperties; size?: number }> = ({ children, style, size = 34 }) => (
  <div style={{
    display: 'inline-flex', alignItems: 'center', gap: size * 0.4, padding: `${size * 0.35}px ${size * 0.8}px`, borderRadius: 999,
    background: 'rgba(10,26,58,.72)', border: '2px solid rgba(143,220,255,.35)', boxShadow: '0 10px 40px -10px rgba(0,0,0,.7), inset 0 1px 0 rgba(255,255,255,.15)',
    fontFamily: MONO, fontWeight: 700, fontSize: size, color: C.snow, letterSpacing: '0.04em', ...style,
  }}>{children}</div>
);

/** a tap: finger ring that presses and ripples */
export const Tap: React.FC<{ at: number; x: number; y: number; scale?: number }> = ({ at, x, y, scale = 1 }) => {
  const f = useCurrentFrame();
  const t = f - at;
  if (t < -6 || t > 18) return null;
  const press = t < 0 ? iv(t, [-6, 0], [0, 1]) : iv(t, [0, 8], [1, 0]);
  const ring = iv(t, [0, 16], [0, 1], ease.out);
  return (
    <div style={{ position: 'absolute', left: x, top: y, pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', width: 70 * scale, height: 70 * scale, left: -35 * scale, top: -35 * scale, borderRadius: '50%', background: 'rgba(255,255,255,.35)', border: `${4 * scale}px solid rgba(255,255,255,.95)`, opacity: press, scale: String(1 - 0.2 * press), boxShadow: '0 0 30px rgba(143,220,255,.9)' }} />
      {t >= 0 && <div style={{ position: 'absolute', width: 70 * scale, height: 70 * scale, left: -35 * scale, top: -35 * scale, borderRadius: '50%', border: `${3 * scale}px solid rgba(255,255,255,.9)`, opacity: 1 - ring, scale: String(1 + ring * 1.6) }} />}
    </div>
  );
};
