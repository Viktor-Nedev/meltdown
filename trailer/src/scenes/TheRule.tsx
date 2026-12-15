import React from 'react';
import { AbsoluteFill, Img, random, useCurrentFrame, useVideoConfig } from 'remotion';
import { DISPLAY, MONO } from '../fonts';
import { Cave, Drop, Grain, IceTile, Kinetic, Pill, Snow, Tap, Vignette, art, ease, iv, pop } from '../kit';
import { C, W, fb } from '../timing';

// STRING → STING → SING → SIN → IN → I, one melt every two beats.
const B0 = 8;
export const L = (b: number) => fb(b) - fb(B0);
const LETTERS = 'string';
const VALUES: Record<string, number> = { s: 1, t: 1, r: 1, i: 1, n: 1, g: 3 };
const ORDER = [2, 1, 5, 0, 4]; // r, t, g, s, n
export const MELTS = [9, 11, 13, 15, 17].map(L);
export const CELEBRATE = L(19);
const SIZE = 150;
const PITCH = 174;
const TOP = 338;
const PUDDLE_Y = 872;
const FALL_START = 14;
const LAND = 27;

const wordAfter = (k: number) => [0, 1, 2, 3, 4, 5].filter((i) => !ORDER.slice(0, k).includes(i));
const xOf = (ids: number[], id: number) => W / 2 + (ids.indexOf(id) - (ids.length - 1) / 2) * PITCH;
const points = ORDER.map((id, k) => VALUES[LETTERS[id]] * wordAfter(k).length);
const CHAIN = ['STRING', 'STING', 'SING', 'SIN', 'IN', 'I'];

export const TheRule: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();

  const tileX = (id: number) => {
    let x = xOf(wordAfter(0), id);
    for (let k = 0; k < ORDER.length; k++) {
      const prev = wordAfter(k);
      const next = wordAfter(k + 1);
      if (!next.includes(id)) break;
      const p = iv(f, [MELTS[k] + 15, MELTS[k] + 29], [0, 1], ease.inOut);
      x += (xOf(next, id) - xOf(prev, id)) * p;
    }
    return x;
  };

  const landed = MELTS.filter((m) => f >= m + LAND).length;
  const scoreFrom = points.slice(0, Math.max(0, landed - 1)).reduce((a, b) => a + b, 0);
  const scoreTo = points.slice(0, landed).reduce((a, b) => a + b, 0);
  const score = landed ? Math.round(scoreFrom + (scoreTo - scoreFrom) * iv(f, [MELTS[landed - 1] + LAND, MELTS[landed - 1] + LAND + 10], [0, 1])) : 0;
  const won = f >= CELEBRATE;
  const chainN = landed;

  return (
    <AbsoluteFill>
      <Cave dim={0.55} zoom={[1.12, 1.04]} from={0} to={310} blur={2} />
      <Snow count={60} speed={0.7} opacity={0.6} seed="rule" />
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 50% 40% at 50% 45%, rgba(92,245,192,.18), transparent 70%)', opacity: iv(f, [CELEBRATE, CELEBRATE + 10], [0, 1]) }} />

      {/* the puddle */}
      <Img src={art('puddle.webp')} style={{ position: 'absolute', left: W / 2 - 560, top: 740, width: 1120, opacity: iv(f, [0, 10], [0, 1]) }} />
      {MELTS.map((m, k) => {
        if (f < m + LAND) return null;
        const id = ORDER[k];
        const s = pop(f, m + LAND, fps, 200, 9);
        const x = W / 2 + (k - 2) * 92;
        return <Drop key={k} ch={LETTERS[id]} size={64} kind={VALUES[LETTERS[id]] >= 3 ? 'uncommon' : 'base'} style={{ position: 'absolute', left: x - 32, top: PUDDLE_Y - 40 + Math.sin((f + k * 20) / 14) * 4, scale: String(s) }} />;
      })}
      {/* splash rings + points */}
      {MELTS.map((m, k) => {
        const t = f - (m + LAND);
        if (t < 0 || t > 40) return null;
        const x = W / 2 + (k - 2) * 92;
        const r = iv(t, [0, 26], [0, 1], ease.out);
        return (
          <React.Fragment key={k}>
            <div style={{ position: 'absolute', left: x - 140 * r, top: PUDDLE_Y - 28 * r, width: 280 * r, height: 56 * r, borderRadius: '50%', border: '3px solid rgba(220,245,255,.9)', opacity: 1 - r }} />
            <div style={{ position: 'absolute', left: x - 100, width: 200, top: PUDDLE_Y - 120 - iv(t, [0, 40], [0, 70], ease.out), textAlign: 'center', fontFamily: DISPLAY, fontSize: 64, color: C.sun, opacity: iv(t, [0, 4, 30, 40], [0, 1, 1, 0]), textShadow: '0 4px 0 rgba(60,25,0,.6), 0 0 30px rgba(255,170,60,.7)', scale: String(0.6 + pop(f, m + LAND, fps, 300, 12) * 0.4) }}>+{points[k]}</div>
          </React.Fragment>
        );
      })}
      {/* score */}
      <div style={{ position: 'absolute', right: 150, top: 830, textAlign: 'right' }}>
        <div style={{ fontFamily: MONO, fontSize: 24, letterSpacing: '0.2em', color: '#9fc4ea' }}>PUDDLE</div>
        <div style={{ fontFamily: DISPLAY, fontSize: 96, lineHeight: 1, color: C.sun, textShadow: '0 5px 0 rgba(60,25,0,.6)' }}>{score}</div>
        <div style={{ fontFamily: MONO, fontSize: 24, color: '#9fc4ea' }}>pts</div>
      </div>

      {/* ledge + tiles */}
      <Img src={art('ledge.webp')} style={{ position: 'absolute', left: W / 2 - 620, top: 268, width: 1240 }} />
      {[0, 1, 2, 3, 4, 5].map((id) => {
        const k = ORDER.indexOf(id);
        const m = k >= 0 ? MELTS[k] : Infinity;
        const t = f - m;
        if (t > 24) return null;
        const x = tileX(id);
        const heat = iv(t, [0, 8], [0, 1]);
        const slump = iv(t, [5, 21], [0, 1], ease.in);
        const jit = t >= 0 && t < 16 ? Math.sin(t * 3.1) * 2.5 * heat : 0;
        const isCore = id === 3;
        const glow = isCore ? iv(f, [CELEBRATE, CELEBRATE + 8], [0, 1]) : 0;
        return (
          <div key={id} style={{ position: 'absolute', left: x - SIZE / 2, top: TOP, width: SIZE, translate: `0 ${slump * 50 + Math.sin((f + id * 17) / 20) * 3}px`, rotate: `${jit}deg`, scale: `${1 + slump * 0.35} ${1 - slump * 0.85}`, transformOrigin: '50% 30%', opacity: 1 - iv(t, [15, 23], [0, 1]) }}>
            {glow > 0 && <div style={{ position: 'absolute', left: -SIZE * 0.6, top: -SIZE * 0.5, width: SIZE * 2.2, height: SIZE * 2.4, borderRadius: '50%', background: 'radial-gradient(circle, rgba(92,245,192,.7), transparent 65%)', opacity: glow * (0.8 + 0.2 * Math.sin(f / 4)) }} />}
            <IceTile ch={LETTERS[id]} size={SIZE} value={VALUES[LETTERS[id]]} kind={glow > 0.5 ? 'uncommon' : VALUES[LETTERS[id]] >= 3 ? 'uncommon' : 'base'} heat={heat * (1 - slump * 0.3)} tip={0.7 + (id % 3) * 0.18} />
          </div>
        );
      })}
      {/* falling drops */}
      {MELTS.map((m, k) => {
        const t = f - m;
        if (t < FALL_START || t >= LAND) return null;
        const id = ORDER[k];
        const x0 = xOf(wordAfter(k), id);
        const x1 = W / 2 + (k - 2) * 92;
        const p = iv(t, [FALL_START, LAND], [0, 1], ease.in);
        return <Drop key={k} ch={LETTERS[id]} size={60} kind={VALUES[LETTERS[id]] >= 3 ? 'uncommon' : 'base'} style={{ position: 'absolute', left: x0 + (x1 - x0) * p - 30, top: 560 + (PUDDLE_Y - 40 - 560) * p, scale: `${0.9 - p * 0.1} ${1.1 + p * 0.25}` }} />;
      })}
      {/* steam */}
      {MELTS.map((m, k) => {
        const t = f - m;
        if (t < 0 || t > 26) return null;
        const x = xOf(wordAfter(k), ORDER[k]);
        return Array.from({ length: 5 }, (_, j) => (
          <div key={`${k}${j}`} style={{ position: 'absolute', left: x - 30 + (random(`st${k}${j}`) - 0.5) * 90, top: TOP - 10 - t * (2 + j * 0.6), width: 60, height: 60, borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,255,255,.55), transparent 70%)', opacity: iv(t, [0, 6, 26], [0, 0.8, 0]), filter: 'blur(6px)' }} />
        ));
      })}
      {MELTS.map((m, k) => <Tap key={k} at={m - 4} x={xOf(wordAfter(k), ORDER[k])} y={TOP + 90} />)}

      {/* full melt badge */}
      {won && (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 640, textAlign: 'center', scale: String(pop(f, CELEBRATE, fps, 240, 10)) }}>
          <Pill size={40} style={{ background: 'linear-gradient(180deg, #8ff5d6, #2fbf94)', color: '#04291c', borderColor: '#d6fff1', boxShadow: '0 0 50px rgba(92,245,192,.7)' }}>★ FULL MELT · {points.reduce((a, b) => a + b, 0)} PTS</Pill>
        </div>
      )}

      {/* the chain so far */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 196, textAlign: 'center', fontFamily: MONO, fontWeight: 700, fontSize: 34, letterSpacing: '0.06em', color: '#cfe9ff' }}>
        {CHAIN.slice(0, chainN + 1).map((w, i) => (
          <span key={w} style={{ opacity: i < chainN ? 0.55 : i === 0 ? 1 : iv(f, [MELTS[i - 1] + LAND, MELTS[i - 1] + LAND + 6], [0, 1]), color: i === chainN ? '#fff' : undefined }}>
            {i > 0 && <span style={{ color: C.sun, margin: '0 .5em' }}>→</span>}{w}
          </span>
        ))}
      </div>

      <Kinetic text="MELT ONE LETTER." from={3} to={L(10.7)} size={96} y={110} />
      <Kinetic text="WHAT'S LEFT MUST BE A WORD." from={L(10.9)} to={L(14.7)} size={96} y={110} cool={['WORD']} stagger={0.8} />
      <Kinetic text="LETTERS NEVER MOVE." from={L(14.9)} to={L(18.7)} size={96} y={110} />
      <Kinetic text="MELT IT TO THE CORE." from={L(19)} to={L(23.5)} size={96} y={110} cool={['CORE']} />
      <Vignette strength={0.55} />
      <Grain />
    </AbsoluteFill>
  );
};
