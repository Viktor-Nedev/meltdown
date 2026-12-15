import React from 'react';
import { AbsoluteFill, Sequence, useCurrentFrame } from 'remotion';
import { Footage } from '../footage';
import { Flash, Grain, Kinetic, Vignette, iv, shake } from '../kit';
import { fb } from '../timing';

const B0 = 24;
const L = (b: number) => fb(b) - fb(B0);

/** dark band under bottom captions so they read over any footage */
export const Band: React.FC<{ from: number; to: number; top?: boolean }> = ({ from, to, top }) => {
  const f = useCurrentFrame();
  const o = iv(f, [from, from + 6, to, to + 8], [0, 1, 1, 0]);
  return <AbsoluteFill style={{ background: top ? 'linear-gradient(180deg, rgba(3,8,22,.85), rgba(3,8,22,0) 34%)' : 'linear-gradient(0deg, rgba(3,8,22,.88), rgba(3,8,22,0) 38%)', opacity: o, pointerEvents: 'none' }} />;
};

// real gameplay: Play → The Big Melt → melting BRAIN with the real effects
export const PLAY_A = L(30); // cut from the title clip to the melt clip
export const MELT_COMMITS = [0.94, 2.54, 4.15].map((t) => PLAY_A + Math.round((t / 0.85) * 30));

export const Gameplay: React.FC = () => {
  const f = useCurrentFrame();
  const sh = shake(f, [PLAY_A], 10, 6);
  return (
    <AbsoluteFill>
      <Sequence durationInFrames={PLAY_A}>
        <Footage clip="title" start={2.15} cams={[{ f: 0, s: 1.55, x: 960, y: 690 }, { f: 16, s: 1.35, x: 960, y: 700 }, { f: 34, s: 1, x: 960, y: 540 }, { f: 100, s: 1.04, x: 960, y: 540 }]} />
        <Band from={30} to={PLAY_A - 4} />
        <Kinetic text="THREE NEW ICICLES" from={32} to={72} size={92} y={930} stagger={0.8} />
        <Kinetic text="EVERY SINGLE DAY." from={74} to={PLAY_A - 2} size={92} y={930} stagger={0.8} hot={['DAY.', 'DAY']} />
      </Sequence>
      <Sequence from={PLAY_A}>
        <Footage
          clip="melt"
          start={0.0}
          rate={0.85}
          shake={sh}
          cams={[
            { f: 0, s: 2.15, x: 960, y: 250 },
            { f: 40, s: 2.05, x: 960, y: 260 },
            { f: 62, s: 1.45, x: 960, y: 760 },
            { f: 84, s: 1.5, x: 1010, y: 820 },
            { f: 96, s: 1.95, x: 960, y: 270 },
            { f: 140, s: 1.85, x: 960, y: 290 },
            { f: 166, s: 1.12, x: 960, y: 540 },
            { f: 200, s: 1.05, x: 960, y: 540 },
          ]}
        />
        <Band from={70} to={L(40) - PLAY_A} top />
        <Kinetic text="RARE LETTERS = BIG POINTS." from={74} to={136} size={86} y={120} hot={['BIG', 'POINTS']} stagger={0.7} />
        <Kinetic text="PLAN EVERY DROP." from={139} to={L(40) - PLAY_A - 2} size={86} y={120} cool={['DROP']} stagger={0.8} />
      </Sequence>
      <Flash at={PLAY_A} dur={6} peak={0.6} />
      <Vignette strength={0.5} />
      <Grain opacity={0.05} />
    </AbsoluteFill>
  );
};
