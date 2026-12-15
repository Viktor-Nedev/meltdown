import React from 'react';
import { AbsoluteFill, Img, Sequence, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { Footage } from '../footage';
import { Cave, Flash, Grain, Kinetic, Snow, Vignette, ease, iv, pop } from '../kit';
import { fb } from '../timing';
import { Band } from './Gameplay';

const B0 = 48;
const L = (b: number) => fb(b) - fb(B0);
export const CUTS = [L(48), L(50), L(52), L(54), L(56)];

const Punch: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const f = useCurrentFrame();
  return <AbsoluteFill style={{ scale: String(iv(f, [0, 9], [1.16, 1], ease.out)), filter: `blur(${iv(f, [0, 5], [8, 0])}px)` }}>{children}</AbsoluteFill>;
};

const StoryPhone: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = pop(f, 0, fps, 120, 14);
  return (
    <AbsoluteFill>
      <Cave dim={0.45} zoom={[1.1, 1.16]} from={0} to={40} blur={4} />
      <Snow count={70} seed="phone" />
      <div style={{ position: 'absolute', left: 1080, top: 60, width: 540, height: 960, perspective: 1600 }}>
        <div style={{
          width: 540, height: 960, borderRadius: 54, padding: 14, background: 'linear-gradient(160deg, #2a3e66, #0b1630)', boxShadow: '0 50px 120px -30px rgba(0,0,0,.9), 0 0 0 3px rgba(143,220,255,.35)',
          rotate: `y ${(1 - s) * -55 + iv(f, [0, 40], [-14, -6])}deg`, translate: `${(1 - s) * 500}px ${(1 - s) * 80}px`,
        }}>
          <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: 42, overflow: 'hidden' }}>
            <Img src={staticFile('footage/story-card.png')} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(115deg, transparent 30%, rgba(255,255,255,.35) 45%, transparent 60%)', translate: `${iv(f, [6, 36], [-600, 700])}px 0` }} />
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// four quick cuts on the beat: day & night, a full melt, stats, the share card
export const Features: React.FC = () => {
  const d = CUTS[1] - CUTS[0];
  return (
    <AbsoluteFill>
      <Sequence from={CUTS[0]} durationInFrames={d}>
        <Punch><Footage clip="day" start={0.35} rate={1.25} cams={[{ f: 0, s: 1.6, x: 960, y: 330 }, { f: 38, s: 1.3, x: 960, y: 420 }]} /></Punch>
        <Band from={0} to={d} />
        <Kinetic text="DAY & NIGHT." from={2} to={d} size={110} y={930} exit="cut" stagger={0.6} hot={['DAY']} cool={['NIGHT.']} />
      </Sequence>
      <Sequence from={CUTS[1]} durationInFrames={CUTS[2] - CUTS[1]}>
        <Punch><Footage clip="won" start={2.35} rate={1.15} showTaps={false} cams={[{ f: 0, s: 1.35, x: 960, y: 360 }, { f: 20, s: 1.5, x: 960, y: 820 }, { f: 39, s: 1.58, x: 960, y: 830 }]} /></Punch>
        <Band from={0} to={d} top />
        <Kinetic text="FULL MELTS. PERFECT RUNS." from={2} to={d} size={96} y={120} exit="cut" stagger={0.45} cool={['FULL', 'MELTS.']} />
      </Sequence>
      <Sequence from={CUTS[2]} durationInFrames={CUTS[3] - CUTS[2]}>
        <Punch><Footage clip="stats" start={0.02} rate={1} showTaps={false} cams={[{ f: 0, s: 1.8, x: 960, y: 500 }, { f: 38, s: 1.55, x: 960, y: 520 }]} /></Punch>
        <Band from={0} to={d} />
        <Kinetic text="STREAKS & STATS." from={2} to={d} size={110} y={930} exit="cut" stagger={0.6} hot={['STREAKS']} />
      </Sequence>
      <Sequence from={CUTS[3]} durationInFrames={CUTS[4] - CUTS[3]}>
        <StoryPhone />
        <Kinetic text="SHARE" from={3} to={CUTS[4] - CUTS[3]} size={150} x={150} width={900} align="left" y={420} exit="cut" stagger={1} />
        <Kinetic text="YOUR MELT." from={8} to={CUTS[4] - CUTS[3]} size={150} x={150} width={900} align="left" y={590} exit="cut" stagger={1} hot={['MELT.']} />
      </Sequence>
      {CUTS.slice(1, 4).map((c) => <Flash key={c} at={c} dur={5} peak={0.7} />)}
      <Vignette strength={0.5} />
      <Grain opacity={0.05} />
    </AbsoluteFill>
  );
};
