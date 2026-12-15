import React from 'react';
import { AbsoluteFill, Img, random, useCurrentFrame } from 'remotion';
import { DISPLAY, MONO } from '../fonts';
import { Cave, Flash, Grain, IceTile, Kinetic, Snow, Vignette, art, ease, iv, shake } from '../kit';
import { C, W, fb } from '../timing';

const B0 = 56;
const L = (b: number) => fb(b) - fb(B0);
export const BOIL = L(58.5); // 100°: MELTDOWN!
export const HUSH = L(60); // the music drops out
/** frames the hot frame takes to drain away into the hush */
export const MELT = 14;
export const DROP_FALL = L(63.25);
export const DROP_LAND = L(64);
const WORD = 'MELTDOWN';

// heat climbs to 100° and the word collapses; then silence and one slow drip
export const Tension: React.FC = () => {
  const f = useCurrentFrame();
  const heat = iv(f, [0, BOIL], [0, 1], ease.in);
  const quake = iv(f, [0, BOIL], [0, 9], ease.in);
  const sh = shake(f, [BOIL], 30, 9);
  const deg = Math.round(iv(f, [0, BOIL], [40, 100], ease.in));
  const slam = iv(f, [BOIL, BOIL + 6], [0, 1], ease.out);
  const blown = iv(f, [BOIL, BOIL + 7], [0, 1], ease.out);
  // the heat drains away: from just before the hush the hot frame pours off the screen,
  // top first, uncovering the icy cave underneath while MELTDOWN! melts down with it
  const drain = iv(f, [HUSH - 4, HUSH + MELT], [0, 1], ease.in);
  const edge = drain * 130 - 15;

  const hot = f < HUSH + MELT && (
      <AbsoluteFill style={{ WebkitMaskImage: drain > 0 ? `linear-gradient(to bottom, transparent ${edge}%, black ${edge + 15}%)` : undefined }}>
        <AbsoluteFill style={{ translate: `${Math.sin(f * 2.3) * quake + sh.x}px ${Math.cos(f * 1.7) * quake + sh.y}px` }}>
          <Cave warm={heat} dim={0.35} zoom={[1.05, 1.18]} from={0} to={BOIL} />
          <AbsoluteFill style={{ background: 'radial-gradient(ellipse 70% 60% at 50% 100%, rgba(255,90,30,.8), transparent 70%)', opacity: heat }} />
          {/* heat haze */}
          <AbsoluteFill style={{ background: 'repeating-linear-gradient(0deg, rgba(255,200,150,.05) 0 3px, transparent 3px 9px)', translate: `0 ${-f * 3}px`, opacity: heat }} />
          {/* the word, sweating and shaking */}
          <div style={{ position: 'absolute', left: (W - (8 * 150 + 7 * 18)) / 2, top: 330, display: 'flex', gap: 18 }}>
            {[...WORD].map((ch, i) => {
              const j = Math.sin(f * (2.1 + i * 0.3) + i) * quake * 0.5;
              // at 100° the tiles are blown out of the frame, so the word stands alone
              const out = iv(f, [BOIL, BOIL + 9], [0, 1], ease.out);
              const dx = (i - 3.5) * 420 * out;
              const dy = -220 * out + iv(f, [BOIL, BOIL + 9], [0, 900], ease.in);
              return (
                <div key={i} style={{ translate: `${j + dx}px ${dy + Math.cos(f * 1.9 + i) * quake * 0.4}px`, rotate: `${j * 0.6 + out * (i - 3.5) * 28}deg`, opacity: 1 - iv(f, [BOIL + 4, BOIL + 9], [0, 1]), filter: out > 0 ? `blur(${out * 6}px)` : undefined }}>
                  <IceTile ch={ch} size={150} kind={heat > 0.55 ? 'warm' : 'base'} heat={Math.min(1, heat * 1.2)} cap={heat < 0.4} tip={0.9 - heat * 0.5} />
                </div>
              );
            })}
          </div>
          {/* sweat drips */}
          {Array.from({ length: 14 }, (_, k) => {
            const start = Math.floor(random(`sw${k}`) * BOIL);
            const t = f - start;
            if (t < 0 || t > 22) return null;
            const x = (W - (8 * 150 + 7 * 18)) / 2 + Math.floor(random(`swx${k}`) * 8) * 168 + 75;
            return <div key={k} style={{ position: 'absolute', left: x - 6, top: 560 + iv(t, [0, 22], [0, 420], ease.in), width: 12, height: 18, borderRadius: '50% 50% 50% 50% / 60% 60% 40% 40%', background: 'radial-gradient(circle at 35% 30%, #fff, #ffd9a6 45%, #ff9a50)', opacity: 0.9 }} />;
          })}
          {/* thermometer, which bursts at 100° */}
          <div style={{ opacity: 1 - blown, scale: String(1 + blown * 0.35), transformOrigin: '185px 850px' }}>
          <div style={{ position: 'absolute', left: 150, top: 250, width: 70, height: 560, borderRadius: 40, background: 'rgba(255,255,255,.12)', border: '4px solid rgba(255,255,255,.55)', overflow: 'hidden' }}>
            <div style={{ position: 'absolute', left: 8, right: 8, bottom: 8, height: `${(deg / 100) * 520}px`, borderRadius: 30, background: `linear-gradient(0deg, ${C.ember}, ${C.sun} 55%, #ffe3b0)`, boxShadow: `0 0 ${30 + heat * 50}px rgba(255,90,40,.9)` }} />
          </div>
          <div style={{ position: 'absolute', left: 125, top: 790, width: 120, height: 120, borderRadius: '50%', background: 'radial-gradient(circle at 35% 35%, #ffd7bd, #ff5b3d 55%, #b9301a)', boxShadow: `0 0 ${40 + heat * 80}px rgba(255,91,61,.95)`, border: '4px solid rgba(255,255,255,.55)' }} />
          <div style={{ position: 'absolute', left: 260, top: 700, fontFamily: DISPLAY, fontSize: 110, color: deg >= 100 ? '#fff' : C.sun, textShadow: '0 6px 0 rgba(80,20,0,.6), 0 0 40px rgba(255,90,40,.8)' }}>{deg}°</div>
          </div>
          <Snow count={40} speed={-0.6} opacity={0.35 * (1 - heat)} seed="up" />
        </AbsoluteFill>
        <Kinetic text="TOO MANY MISSES" from={1} to={L(57.3)} size={100} y={140} exit="cut" stagger={0.7} />
        <Kinetic text="AND IT'S A…" from={L(57.35)} to={BOIL - 1} size={100} y={140} exit="cut" stagger={0.7} hot={['AND', "IT'S", 'A…']} />
        {f >= BOIL && (
          <div style={{ position: 'absolute', left: 0, right: 0, top: 400, textAlign: 'center', fontFamily: DISPLAY, fontSize: 210, color: '#fff', scale: `${2.4 - slam * 1.4 + iv(f, [BOIL + 6, HUSH], [0, 0.08])} ${2.4 - slam * 1.4 + iv(f, [BOIL + 6, HUSH], [0, 0.08]) + drain * 1.3}`, transformOrigin: '50% 0%', opacity: iv(f, [BOIL, BOIL + 2], [0, 1]), translate: `${sh.x * 0.6}px ${sh.y * 0.6 + drain * 240}px`, filter: drain > 0 ? `blur(${drain * 10}px)` : undefined, textShadow: '0 12px 0 rgba(120,20,0,.75), 0 0 60px rgba(255,120,40,1), 0 0 140px rgba(255,60,20,.9)', letterSpacing: '0.02em', whiteSpace: 'nowrap' }}>MELTDOWN!</div>
        )}
        <Flash at={BOIL} dur={8} color="#ff7040" peak={0.85} />
        <Vignette strength={0.7} color="60,0,0" />
        <Grain />
      </AbsoluteFill>
  );
  if (f < HUSH - 4) return <AbsoluteFill>{hot}</AbsoluteFill>;

  // the hush: one icicle, one drop
  const t = f - HUSH;
  const tipY = 470;
  const swell = iv(f, [HUSH + 6, DROP_FALL], [0.15, 1], ease.inOut);
  const dropY = iv(f, [DROP_FALL, DROP_LAND], [tipY, 1080], ease.in);
  const push = iv(t, [0, DROP_LAND - HUSH], [1, 1.18]);
  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      <AbsoluteFill style={{ scale: String(push) }}>
        <Cave dim={0.8} zoom={[1.2, 1.25]} from={0} to={96} />
        <Img src={art('icicle-large.webp')} style={{ position: 'absolute', left: W / 2 - 80, top: -40, height: 520, filter: 'drop-shadow(0 0 40px rgba(140,210,255,.55))' }} />
        <div style={{ position: 'absolute', left: W / 2 - 13, top: f < DROP_FALL ? tipY : dropY, width: 26, height: 34 * (f < DROP_FALL ? swell : 1.3), borderRadius: '50% 50% 50% 50% / 60% 60% 40% 40%', background: 'radial-gradient(circle at 35% 30%, #fff, #bfe9ff 45%, #5fb4ee)', boxShadow: '0 0 30px rgba(170,225,255,1)', scale: String(f < DROP_FALL ? swell : 1) }} />
      </AbsoluteFill>
      <Kinetic text="HOW DEEP" from={L(60.3)} to={L(61.8)} size={120} y={800} stagger={2} exit="fade" />
      <Kinetic text="CAN YOU MELT?" from={L(61.9)} to={L(63.7)} size={120} y={800} stagger={1.6} exit="fade" cool={['MELT?', 'MELT']} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 960, textAlign: 'center', fontFamily: MONO, fontSize: 26, letterSpacing: '0.4em', color: 'rgba(200,230,255,.5)', opacity: iv(t, [20, 40], [0, 1]) }}>ONE DAILY PUZZLE · THREE ICICLES</div>
      <Vignette strength={0.9} />
      <Grain opacity={0.1} />
      {hot}
    </AbsoluteFill>
  );
};
