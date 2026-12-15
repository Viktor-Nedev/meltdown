import React from 'react';
import { AbsoluteFill, random, useCurrentFrame } from 'remotion';
import { DISPLAY } from '../fonts';
import { ease, iv } from '../kit';
import { H, W } from '../timing';

// liquid ice pours down over the frame and drains away (like the game's Big Melt)
const drips = (seed: string, x: number, amp: number) => {
  let y = 0;
  for (let k = 0; k < 22; k++) {
    const cx = ((k + random(`${seed}c${k}`)) / 22) * W;
    const w = 16 + random(`${seed}w${k}`) * 30;
    const len = (0.25 + random(`${seed}l${k}`) ** 1.6) * amp;
    y += len * Math.exp(-((x - cx) ** 2) / (2 * w * w));
  }
  return y + Math.sin(x / 90 + seed.length) * amp * 0.08;
};

export const Curtain: React.FC<{ len: number; label?: string }> = ({ len, label }) => {
  const f = useCurrentFrame();
  const p = f / len;
  const lead = iv(p, [0, 0.42], [-420, H + 60], ease.in);
  const trail = iv(p, [0.58, 1], [-120, H + 620], ease.inOut);
  const pts = 240;
  let d = '';
  for (let i = 0; i <= pts; i++) {
    const x = (i / pts) * W;
    d += `${i ? 'L' : 'M'}${x.toFixed(1)} ${(lead + drips('a', x, 260)).toFixed(1)} `;
  }
  for (let i = pts; i >= 0; i--) {
    const x = (i / pts) * W;
    d += `L${x.toFixed(1)} ${(trail - drips('b', x, 240)).toFixed(1)} `;
  }
  d += 'Z';
  const labelO = iv(p, [0.38, 0.48, 0.56, 0.66], [0, 1, 1, 0]);
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
        <defs>
          <linearGradient id="liq" x1="0" y1="0" x2="0.2" y2="1">
            <stop offset="0" stopColor="#e8f8ff" />
            <stop offset="0.35" stopColor="#9fdcff" />
            <stop offset="0.75" stopColor="#4e9fdf" />
            <stop offset="1" stopColor="#1f5fa8" />
          </linearGradient>
        </defs>
        <path d={d} fill="url(#liq)" />
        <path d={d} fill="none" stroke="rgba(255,255,255,.85)" strokeWidth={6} style={{ filter: 'blur(3px)' }} />
      </svg>
      {label && <div style={{ position: 'absolute', left: 0, right: 0, top: H / 2 - 70, textAlign: 'center', fontFamily: DISPLAY, fontSize: 130, color: '#0f2c5a', opacity: labelO, textShadow: '0 4px 0 rgba(255,255,255,.6)' }}>{label}</div>}
    </AbsoluteFill>
  );
};
