import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Footage } from '../footage';
import { Flash, Grain, Kinetic, Vignette, iv, shake } from '../kit';
import { Band } from './Gameplay';

// a wrong letter: the ice cracks and the thermometer climbs (real footage, slowed down)
const RATE = 0.76;
export const CRACKS_AT = [0.79, 2.33].map((t) => Math.round((t / RATE) * 30));

export const Stakes: React.FC = () => {
  const f = useCurrentFrame();
  const sh = shake(f, CRACKS_AT.map((c) => c + 1), 16, 7);
  const red = Math.max(...CRACKS_AT.map((c) => iv(f, [c, c + 2, c + 22], [0, 0.55, 0])));
  return (
    <AbsoluteFill>
      <Footage
        clip="crack"
        start={0}
        rate={RATE}
        shake={sh}
        cams={[
          { f: 0, s: 2.0, x: 960, y: 240 },
          { f: CRACKS_AT[0] - 2, s: 2.25, x: 1000, y: 230 },
          { f: CRACKS_AT[0] + 24, s: 2.3, x: 1000, y: 230 },
          { f: CRACKS_AT[0] + 46, s: 1.45, x: 800, y: 420 },
          { f: CRACKS_AT[1] - 4, s: 1.55, x: 820, y: 400 },
          { f: CRACKS_AT[1] + 40, s: 1.35, x: 800, y: 440 },
        ]}
      />
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 70% 60% at 50% 40%, transparent 30%, rgba(255,60,20,.85) 100%)', opacity: red, mixBlendMode: 'screen' }} />
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 80% 70% at 50% 50%, transparent 50%, rgba(255,80,30,.35) 100%)', opacity: iv(f, [CRACKS_AT[0], CRACKS_AT[1] + 30], [0.2, 0.9]) }} />
      <Band from={0} to={160} />
      <Kinetic text="WRONG LETTER?" from={2} to={CRACKS_AT[0] - 1} size={100} y={930} exit="cut" stagger={1} />
      <Kinetic text="THE ICE CRACKS." from={CRACKS_AT[0] + 1} to={CRACKS_AT[1] - 2} size={100} y={930} hot={['CRACKS.', 'CRACKS']} stagger={0.9} />
      <Kinetic text="+20° HOTTER." from={CRACKS_AT[1] + 1} to={152} size={100} y={930} hot={['+20°', 'HOTTER']} stagger={0.9} />
      {CRACKS_AT.map((c) => <Flash key={c} at={c + 1} dur={5} color="#ffd9b0" peak={0.55} />)}
      <Vignette strength={0.6} />
      <Grain opacity={0.06} />
    </AbsoluteFill>
  );
};
