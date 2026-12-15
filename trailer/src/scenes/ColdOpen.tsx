import React from 'react';
import { AbsoluteFill, Img, random, useCurrentFrame } from 'remotion';
import { Cave, Flash, Grain, Kinetic, Vignette, art, ease, iv, shake } from '../kit';
import { H, W } from '../timing';

// 0–5 s, before the music: darkness, a lone icicle, two drips echo in the cave,
// then the ice cracks, everything heats up and rushes into the first beat.
export const DRIP1 = 46; // frame the first drop lands
export const DRIP2 = 86;
export const CRACK1 = 98;
export const CRACK2 = 120;

const crackPaths = (seed: string, n: number) => {
  const out: string[] = [];
  for (let k = 0; k < n; k++) {
    let x = W / 2 + (random(`${seed}${k}x`) - 0.5) * 120;
    let y = 610 + (random(`${seed}${k}y`) - 0.5) * 40;
    let a = (k / n) * Math.PI * 2 + random(`${seed}${k}a`) * 0.6;
    let d = `M${x.toFixed(1)} ${y.toFixed(1)}`;
    const steps = 10 + Math.floor(random(`${seed}${k}s`) * 8);
    for (let i = 0; i < steps; i++) {
      a += (random(`${seed}${k}t${i}`) - 0.5) * 0.9;
      const len = 40 + random(`${seed}${k}l${i}`) * 70;
      x += Math.cos(a) * len;
      y += Math.sin(a) * len * 0.62;
      d += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    out.push(d);
  }
  return out;
};
const CRACKS = crackPaths('cold', 14);

const Drip: React.FC<{ form: number; fall: number; land: number; x: number }> = ({ form, fall, land, x }) => {
  const f = useCurrentFrame();
  if (f < form || f > land + 40) return null;
  const tipY = 392;
  const grow = iv(f, [form, fall], [0.2, 1], ease.out);
  const y = f < fall ? tipY : iv(f, [fall, land], [tipY, 610], ease.in);
  const ring = iv(f, [land, land + 36], [0, 1], ease.out);
  return (
    <>
      {f < land && (
        <div style={{ position: 'absolute', left: x - 9, top: y, width: 18, height: 24 * (f < fall ? grow : 1.25), borderRadius: '50% 50% 50% 50% / 60% 60% 40% 40%', background: 'radial-gradient(circle at 35% 30%, #fff, #bfe9ff 45%, #5fb4ee)', boxShadow: '0 0 18px rgba(170,225,255,.9)', scale: String(grow) }} />
      )}
      {f >= land && [0, 1].map((k) => {
        const r = iv(f, [land + k * 6, land + 36 + k * 6], [0, 1], ease.out);
        return <div key={k} style={{ position: 'absolute', left: x - 260 * r, top: 610 - 36 * r, width: 520 * r, height: 72 * r, borderRadius: '50%', border: '3px solid rgba(190,235,255,.8)', opacity: (1 - r) * 0.9 }} />;
      })}
      {f >= land && f < land + 14 && Array.from({ length: 7 }, (_, i) => {
        const t = (f - land) / 14;
        const vx = (i - 3) * 9;
        return <div key={i} style={{ position: 'absolute', left: x + vx * t * 6, top: 606 - Math.sin(t * Math.PI) * (28 + (i % 3) * 14), width: 7, height: 7, borderRadius: '50%', background: '#cfefff', opacity: 1 - t * ring }} />;
      })}
    </>
  );
};

export const ColdOpen: React.FC = () => {
  const f = useCurrentFrame();
  const sh = shake(f, [CRACK1, CRACK2, 136, 142], 9, 7);
  const rumble = iv(f, [100, 150], [0, 6]);
  const heat = iv(f, [96, 150], [0, 1], ease.in);
  const push = iv(f, [0, 150], [1, 1.12]) + iv(f, [132, 150], [0, 0.35], ease.in);
  const crackDraw = (start: number, i: number) => iv(f, [start + i * 0.8, start + 10 + i * 0.8], [0, 1], ease.out);
  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      <AbsoluteFill style={{ scale: String(push), translate: `${sh.x + Math.sin(f * 1.9) * rumble}px ${sh.y + Math.cos(f * 2.3) * rumble}px`, rotate: `${sh.r}deg` }}>
        <AbsoluteFill style={{ opacity: iv(f, [0, 50], [0, 0.55]) + heat * 0.25 }}>
          <Cave dim={0.85} warm={heat} zoom={[1.2, 1.1]} from={0} to={150} />
        </AbsoluteFill>
        {/* warm glow rising from below */}
        <AbsoluteFill style={{ background: 'radial-gradient(ellipse 60% 50% at 50% 100%, rgba(255,120,40,.75), transparent 70%)', opacity: heat }} />
        {/* the lone icicle */}
        <Img src={art('icicle-large.webp')} style={{ position: 'absolute', left: W / 2 - 66, top: -18, height: 420, opacity: iv(f, [6, 30], [0, 1]), filter: `drop-shadow(0 0 ${20 + heat * 40}px rgba(${heat > 0.3 ? '255,150,70' : '140,210,255'},.6))` }} />
        <div style={{ position: 'absolute', left: W / 2 - 30, top: 60, width: 30, height: 300, background: 'linear-gradient(90deg, transparent, rgba(255,255,255,.9), transparent)', opacity: iv(f, [18, 26, 40], [0, 0.8, 0]), translate: `${iv(f, [18, 40], [-20, 40])}px 0`, rotate: '8deg', mixBlendMode: 'screen' }} />
        <Drip form={20} fall={36} land={DRIP1} x={W / 2} />
        <Drip form={60} fall={76} land={DRIP2} x={W / 2} />
        {/* a dark water surface the drops land on */}
        <div style={{ position: 'absolute', left: W / 2 - 420, top: 596, width: 840, height: 30, borderRadius: '50%', background: 'radial-gradient(ellipse at 50% 50%, rgba(120,200,255,.25), transparent 70%)', opacity: iv(f, [30, 60], [0, 1]) }} />
        {/* cracks */}
        <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
          {CRACKS.map((d, i) => {
            const start = i < 7 ? CRACK1 : CRACK2;
            const p = crackDraw(start, i % 7);
            if (p <= 0) return null;
            return (
              <g key={i}>
                <path d={d} fill="none" stroke={`rgba(255,${180 - heat * 60},${120 - heat * 80},.9)`} strokeWidth={5} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} style={{ filter: 'blur(4px)' }} />
                <path d={d} fill="none" stroke="#fff" strokeWidth={2.2} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} strokeLinejoin="round" />
              </g>
            );
          })}
        </svg>
        <Kinetic text="EVERY WORD" from={30} to={70} size={118} y={800} stagger={1.6} />
        <Kinetic text="HAS A MELTING POINT." from={74} to={140} size={118} y={800} hot={['MELTING']} stagger={1.3} />
      </AbsoluteFill>
      <Vignette strength={0.85} />
      <Grain opacity={0.09} />
      <Flash at={149} dur={3} />
    </AbsoluteFill>
  );
};
