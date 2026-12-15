import React from 'react';
import { AbsoluteFill, Img, Sequence, random, useCurrentFrame, useVideoConfig } from 'remotion';
import { BODY, DISPLAY, MONO } from '../fonts';
import { Footage } from '../footage';
import { Cave, Flash, Grain, Kinetic, Pill, Snow, Vignette, art, ease, iv, pop, shake } from '../kit';
import { C, H, W, fb, sec } from '../timing';
import { Logo } from './LogoSlam';

const B0 = 64;
const L = (b: number) => fb(b) - fb(B0);
export const CLOCK_AT = L(67);
export const TICKS = [L(67), L(68), L(69), L(70)];
export const MIDNIGHT = L(70);
export const ENDCARD = L(72);
export const STINGER = L(80);
export const END = sec(60) - fb(B0);
/** clip second of the snowflake burst in finale.mp4, shown exactly on the drop */
export const FINALE_BURST = 4.45;

/** snowflakes blasting out from the centre */
const Burst: React.FC<{ at: number; n?: number; seed: string; power?: number }> = ({ at, n = 110, seed, power = 1 }) => {
  const f = useCurrentFrame();
  const t = f - at;
  if (t < 0 || t > 70) return null;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {Array.from({ length: n }, (_, i) => {
        const a = random(`${seed}a${i}`) * Math.PI * 2;
        const v = (14 + random(`${seed}v${i}`) * 34) * power;
        const k = 1 - Math.exp(-t / 14);
        const x = W / 2 + Math.cos(a) * v * 14 * k;
        const y = H / 2 + Math.sin(a) * v * 9 * k + t * t * 0.06;
        const size = 10 + random(`${seed}s${i}`) * 26;
        const hue = ['#ffffff', '#bfe9ff', '#8fdcff', '#5cf5c0', '#ffd27a'][i % 5];
        return (
          <div key={i} style={{ position: 'absolute', left: x, top: y, fontSize: size, color: hue, opacity: iv(t, [0, 3, 50, 70], [0, 1, 1, 0]), rotate: `${t * (i % 2 ? 6 : -6)}deg`, textShadow: `0 0 12px ${hue}` }}>
            {i % 3 === 0 ? '❄' : '•'}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

const Clock: React.FC = () => {
  const f = useCurrentFrame() + CLOCK_AT;
  const { fps } = useVideoConfig();
  const times = ['23:59:57', '23:59:58', '23:59:59', '00:00:00'];
  const idx = TICKS.filter((t) => f >= t).length - 1;
  const midnight = f >= MIDNIGHT;
  const tickPop = pop(f, TICKS[Math.max(0, idx)], fps, 400, 14);
  return (
    <AbsoluteFill>
      <Cave dim={midnight ? 0.35 : 0.6} zoom={[1.15, 1.05]} from={CLOCK_AT} to={ENDCARD} />
      <Snow count={80} seed="clock" speed={midnight ? 1.5 : 0.6} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 470, textAlign: 'center', fontFamily: MONO, fontWeight: 700, fontSize: 230, letterSpacing: '0.02em', color: midnight ? '#fff' : '#cfe9ff', scale: String(1 + (1 - tickPop) * 0.08), textShadow: midnight ? '0 0 60px rgba(143,220,255,1), 0 10px 0 rgba(10,30,70,.8)' : '0 10px 0 rgba(10,30,70,.8)' }}>
        {times[Math.max(0, idx)]}
      </div>
      {/* three new icicles drop in at midnight */}
      {midnight && ['icicle-small.webp', 'icicle-medium.webp', 'icicle-large.webp'].map((src, i) => {
        const s = pop(f, MIDNIGHT + 3 + i * 3, fps, 220, 11);
        return <Img key={src} src={art(src)} style={{ position: 'absolute', left: W / 2 - 520 + i * 470, top: -30, height: 300, translate: `0 ${(1 - s) * -360}px`, filter: 'drop-shadow(0 0 30px rgba(143,220,255,.8))' }} />;
      })}
    </AbsoluteFill>
  );
};

const EndCard: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const st = STINGER - ENDCARD;
  const lands = Array.from({ length: 8 }, (_, i) => 2 + i * 2);
  const mel = pop(f, 12, fps, 120, 10);
  const tag = iv(f, [L(74) - ENDCARD, L(74) - ENDCARD + 12], [0, 1], ease.out);
  const url = pop(f, L(75) - ENDCARD, fps, 200, 12);
  const small = iv(f, [L(76.5) - ENDCARD, L(76.5) - ENDCARD + 12], [0, 1]);
  const pulse = 1 + (f >= st ? Math.exp(-(f - st) / 8) * 0.07 : 0);
  const sh = shake(f, [st], 18, 8);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ translate: `${sh.x}px ${sh.y}px` }}>
        <Cave dim={0.3} zoom={[1.04, 1.14]} from={0} to={END - ENDCARD} />
        <Snow count={120} seed="end" speed={1.1} />
        <AbsoluteFill style={{ scale: String(pulse) }}>
          <Img src={art('ledge.webp')} style={{ position: 'absolute', left: W / 2 - 860, top: 120, width: 1720 }} />
          <Logo lands={lands} y={172} size={160} fall={6} />
          <div style={{ position: 'absolute', left: 0, right: 0, top: 590, textAlign: 'center', fontFamily: DISPLAY, fontSize: 84, color: '#fff', opacity: tag, translate: `0 ${(1 - tag) * 30}px`, textShadow: '0 6px 0 rgba(5,15,40,.8), 0 0 40px rgba(143,220,255,.4)' }}>
            PLAY FREE <span style={{ color: C.sun }}>IN YOUR BROWSER</span>
          </div>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 720, textAlign: 'center', scale: String(url) }}>
            <Pill size={50} style={{ background: 'linear-gradient(180deg, #ffd27a, #ffb547 55%, #ff9b3d)', color: '#2a1606', borderColor: '#fff3d6', boxShadow: '0 8px 0 #b8701a, 0 20px 60px -10px rgba(255,170,60,.8)', overflow: 'hidden', position: 'relative' }}>
              meltdown-ecru.vercel.app
              <span style={{ position: 'absolute', inset: 0, background: 'linear-gradient(110deg, transparent 35%, rgba(255,255,255,.75) 50%, transparent 65%)', translate: `${iv(f, [L(76) - ENDCARD, L(77.5) - ENDCARD], [-700, 700])}px 0` }} />
            </Pill>
          </div>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 880, textAlign: 'center', fontFamily: BODY, fontWeight: 600, fontSize: 34, color: '#cfe9ff', opacity: small, letterSpacing: '0.04em' }}>
            No download · No sign-up · A new melt every midnight
          </div>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 950, textAlign: 'center', fontFamily: MONO, fontSize: 24, color: 'rgba(200,225,255,.65)', opacity: small, letterSpacing: '0.2em' }}>
            MADE FOR MELTDOWN HACKS 2026
          </div>
          <div style={{ position: 'absolute', left: 40, bottom: 24, fontFamily: BODY, fontSize: 18, color: 'rgba(200,225,255,.45)', opacity: small }}>
            Music: “Call to Adventure” Kevin MacLeod (incompetech.com) · CC BY 4.0
          </div>
        </AbsoluteFill>
        <Img src={art('mel-happy.webp')} style={{ position: 'absolute', right: 60, bottom: -20, height: 430, translate: `${(1 - mel) * 500}px 0`, rotate: `${Math.sin(f / 9) * 3}deg`, transformOrigin: '50% 100%', filter: 'drop-shadow(0 20px 30px rgba(0,0,0,.6))' }} />
      </AbsoluteFill>
      <Burst at={st} seed="sting" n={90} power={1.2} />
      <Flash at={st} dur={10} peak={0.75} />
      <AbsoluteFill style={{ backgroundColor: '#000', opacity: iv(f, [END - ENDCARD - 22, END - ENDCARD], [0, 1]) }} />
    </AbsoluteFill>
  );
};

export const Finale: React.FC = () => {
  const f = useCurrentFrame();
  const sh = shake(f, [0], 26, 10);
  return (
    <AbsoluteFill>
      <Sequence durationInFrames={CLOCK_AT}>
        <Footage clip="finale" start={FINALE_BURST - 0.07} rate={0.9} showTaps={false} shake={sh} cams={[{ f: 0, s: 1.4, x: 960, y: 660 }, { f: CLOCK_AT, s: 1.15, x: 960, y: 600 }]} />
        <Burst at={0} seed="drop" n={140} power={1.4} />
      </Sequence>
      <Sequence from={CLOCK_AT} durationInFrames={ENDCARD - CLOCK_AT}>
        <Clock />
        <Kinetic text="A NEW MELT" from={4} to={MIDNIGHT - CLOCK_AT - 1} size={110} y={230} exit="cut" stagger={1} />
        <Kinetic text="EVERY MIDNIGHT." from={MIDNIGHT - CLOCK_AT} to={ENDCARD - CLOCK_AT} size={110} y={830} exit="cut" stagger={0.8} cool={['MIDNIGHT.']} />
      </Sequence>
      <Sequence from={ENDCARD}>
        <EndCard />
      </Sequence>
      <Flash at={0} dur={12} />
      <Flash at={MIDNIGHT} dur={10} color="#dff4ff" peak={0.85} />
      <Flash at={ENDCARD} dur={6} peak={0.6} />
      <Vignette strength={0.5} />
      <Grain opacity={0.05} />
    </AbsoluteFill>
  );
};
