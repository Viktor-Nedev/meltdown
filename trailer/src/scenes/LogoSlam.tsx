import React from 'react';
import { AbsoluteFill, Img, random, useCurrentFrame, useVideoConfig } from 'remotion';
import { BODY } from '../fonts';
import { Cave, Flash, Grain, IceTile, Snow, Vignette, art, ease, iv, pop, shake } from '../kit';
import { BEAT, FPS, W } from '../timing';

const WORD = 'MELTDOWN';
export const TILE_SIZE = 190;
const GAP = 20;
/** local frame each logo letter lands: one per half beat */
export const LOGO_LAND = [...WORD].map((_, i) => Math.round((i + 1) * 0.5 * BEAT * FPS));

/** the MELTDOWN logo made of ice blocks; each letter drops in at `lands[i]` */
export const Logo: React.FC<{ lands: number[]; y?: number; size?: number; fall?: number; float?: boolean }> = ({ lands, y = 400, size = TILE_SIZE, fall = 7, float = true }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const total = WORD.length * size + (WORD.length - 1) * GAP * (size / TILE_SIZE);
  return (
    <div style={{ position: 'absolute', left: (W - total) / 2, top: y, display: 'flex', gap: GAP * (size / TILE_SIZE) }}>
      {[...WORD].map((ch, i) => {
        const land = lands[i];
        const fallP = iv(f, [land - fall, land], [0, 1], ease.in);
        const s = pop(f, land, fps, 260, 11);
        const squash = f >= land ? (1 - s) * 0.35 : 0;
        const warm = i === 3 || i === 4;
        const bob = float ? Math.sin((f + i * 13) / 22) * 5 : 0;
        if (f < land - fall) return <div key={i} style={{ width: size }} />;
        return (
          <div key={i} style={{ position: 'relative', width: size }}>
            <div style={{
              translate: `0 ${(1 - fallP) * -760 + bob}px`, rotate: `${(1 - fallP) * (i % 2 ? 14 : -14)}deg`,
              scale: `${1 + squash * 0.6} ${1 - squash}`, transformOrigin: '50% 100%',
            }}>
              <IceTile ch={ch} size={size} kind={warm ? 'warm' : 'base'} cap tip={0.75 + (i % 3) * 0.15} />
            </div>
            {/* snow puff */}
            {f >= land && f < land + 16 && Array.from({ length: 9 }, (_, k) => {
              const t = (f - land) / 16;
              const a = (k / 9) * Math.PI - Math.PI;
              const r = 30 + random(`p${i}${k}`) * 60;
              return <div key={k} style={{ position: 'absolute', left: size / 2 + Math.cos(a) * r * t * 1.4 - 8, top: -4 + Math.sin(a) * r * t * 0.6, width: 16 - t * 8, height: 16 - t * 8, borderRadius: '50%', background: '#fff', opacity: 1 - t }} />;
            })}
            {warm && f >= land && (
              <div style={{ position: 'absolute', left: -size * 0.3, top: -size * 0.2, width: size * 1.6, height: size * 1.6, borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,160,70,.55), transparent 65%)', opacity: iv(f, [land, land + 6, land + 30], [0, 1, 0.45]), pointerEvents: 'none' }} />
            )}
          </div>
        );
      })}
    </div>
  );
};

export const LogoSlam: React.FC = () => {
  const f = useCurrentFrame();
  const sh = shake(f, LOGO_LAND, 7, 5);
  const big = shake(f, [0], 22, 10);
  const tag = iv(f, [Math.round(4.5 * BEAT * FPS), Math.round(4.5 * BEAT * FPS) + 14], [0, 1], ease.out);
  const push = iv(f, [0, 154], [1.0, 1.08]);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ scale: String(push), translate: `${sh.x + big.x}px ${sh.y + big.y}px` }}>
        <Cave dim={0.3} zoom={[1.18, 1.06]} from={0} to={154} />
        <Snow count={110} speed={1.2} />
        {/* the ledge the letters hang from */}
        <AbsoluteFill style={{ background: 'radial-gradient(ellipse 45% 30% at 50% 45%, rgba(143,220,255,.22), transparent 70%)' }} />
        <Img src={art('ledge.webp')} style={{ position: 'absolute', left: W / 2 - 930, top: 236, width: 1860, opacity: iv(f, [0, 8], [0, 1]), translate: `0 ${iv(f, [0, 10], [-60, 0], ease.out)}px` }} />
        <Logo lands={LOGO_LAND} y={300} />
        <div style={{
          position: 'absolute', left: 0, right: 0, top: 800, textAlign: 'center', fontFamily: BODY, fontWeight: 700, fontSize: 64, color: '#eaf8ff',
          letterSpacing: '0.02em', opacity: tag, translate: `0 ${(1 - tag) * 30}px`, textShadow: '0 4px 24px rgba(0,0,0,.6)',
        }}>
          The daily word game where <span style={{ color: '#ffb547' }}>the word melts</span>.
        </div>
      </AbsoluteFill>
      <Vignette strength={0.6} />
      <Grain />
      <Flash at={0} dur={14} />
    </AbsoluteFill>
  );
};
