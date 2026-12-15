import React from 'react';
import { AbsoluteFill, staticFile, useCurrentFrame } from 'remotion';
import { Video } from '@remotion/media';
import { Tap, ease, iv } from './kit';
import { FPS, H, W } from './timing';
import TAPS from '../public/footage/taps.json';

/** camera keyframe: at local frame f, zoom s, keep game point (x, y) at the centre of the screen */
export type Cam = { f: number; s: number; x: number; y: number };

const camAt = (f: number, cams: Cam[]) => {
  if (!cams.length) return { s: 1, x: W / 2, y: H / 2 };
  if (f <= cams[0].f) return cams[0];
  for (let i = 0; i < cams.length - 1; i++) {
    const a = cams[i]; const b = cams[i + 1];
    if (f <= b.f) {
      const k = iv(f, [a.f, b.f], [0, 1], ease.inOut);
      return { s: a.s + (b.s - a.s) * k, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
    }
  }
  return cams[cams.length - 1];
};

/**
 * A captured gameplay clip (60 fps, 2560×1440 of a 1920×1080 page) shown full-bleed with a
 * moving camera. `start` is the clip second shown at local frame 0, `rate` the speed.
 * The player's taps from the capture are drawn as finger rings in the same place.
 */
export const Footage: React.FC<{
  clip: string; start?: number; rate?: number; cams?: Cam[]; showTaps?: boolean; shake?: { x: number; y: number; r: number };
  filter?: string; children?: React.ReactNode;
}> = ({ clip, start = 0, rate = 1, cams = [], showTaps = true, shake, filter, children }) => {
  const f = useCurrentFrame();
  const c = camAt(f, cams);
  const s = c.s;
  // keep the frame covered: never pan past the page edges
  const fx = Math.min(W - W / (2 * s), Math.max(W / (2 * s), c.x));
  const fy = Math.min(H - H / (2 * s), Math.max(H / (2 * s), c.y));
  const tx = W / 2 - fx * s + (shake?.x ?? 0);
  const ty = H / 2 - fy * s + (shake?.y ?? 0);
  const taps = ((TAPS as Record<string, { frame: number; x: number; y: number }[]>)[clip] ?? []).map((t) => ({
    ...t, at: Math.round(((t.frame / 60 - start) / rate) * FPS),
  }));
  return (
    <AbsoluteFill style={{ overflow: 'hidden', backgroundColor: '#050b1c' }}>
      <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, transformOrigin: '0 0', transform: `translate(${tx}px, ${ty}px) scale(${s}) rotate(${shake?.r ?? 0}deg)`, filter }}>
        <Video src={staticFile(`footage/${clip}.mp4`)} trimBefore={Math.round(start * FPS)} playbackRate={rate} muted style={{ width: W, height: H }} objectFit="cover" />
        {children}
      </div>
      {showTaps && taps.map((t, i) => <Tap key={i} at={t.at} x={t.x * s + tx} y={t.y * s + ty} scale={Math.min(1.4, 0.7 + s * 0.3)} />)}
    </AbsoluteFill>
  );
};
