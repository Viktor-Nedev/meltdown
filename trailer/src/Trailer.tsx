import React from 'react';
import { AbsoluteFill, Sequence, interpolate, staticFile } from 'remotion';
import { Audio } from '@remotion/media';
import './fonts';
import { CRACK1, CRACK2, ColdOpen, DRIP1, DRIP2 } from './scenes/ColdOpen';
import { Curtain } from './scenes/Curtain';
import { CUTS, Features } from './scenes/Features';
import { ENDCARD, Finale, MIDNIGHT, STINGER, TICKS } from './scenes/Finale';
import { Gameplay, MELT_COMMITS, PLAY_A } from './scenes/Gameplay';
import { LOGO_LAND, LogoSlam } from './scenes/LogoSlam';
import { CRACKS_AT, Stakes } from './scenes/Stakes';
import { BOIL, DROP_LAND, HUSH, MELT, Tension } from './scenes/Tension';
import { CELEBRATE, MELTS, TheRule } from './scenes/TheRule';
import { fb, sec } from './timing';

type Cue = { at: number; sfx: string; vol?: number; len?: number };

const RULE = fb(8);
const PLAY = fb(24);
const STAKES = fb(40);
const FEAT = fb(48);
const TENS = fb(56);
const FIN = fb(64);
const END = sec(60);

const CUES: Cue[] = [
  // cold open
  { at: 0, sfx: 'drone', vol: 0.55 },
  { at: DRIP1, sfx: 'drip-echo', vol: 0.9 },
  { at: DRIP2, sfx: 'drip-echo', vol: 0.9 },
  { at: 60, sfx: 'riser', vol: 0.75 },
  { at: CRACK1, sfx: 'crack', vol: 0.7 },
  { at: CRACK2, sfx: 'crack', vol: 0.6 },
  { at: fb(0) - 48, sfx: 'reverse', vol: 0.8 },
  // logo
  { at: fb(0), sfx: 'boom', vol: 1 },
  ...LOGO_LAND.map((l, i) => ({ at: fb(0) + l, sfx: i % 2 ? 'hit-low' : 'hit', vol: i === 3 || i === 4 ? 0.62 : 0.5 })),
  { at: fb(0) + LOGO_LAND[3], sfx: 'sizzle', vol: 0.3 },
  { at: fb(4.5), sfx: 'sparkle', vol: 0.35 },
  { at: fb(7.35), sfx: 'whoosh-long', vol: 0.7 },
  // the rule
  ...MELTS.flatMap((m, k) => [
    { at: RULE + m - 4, sfx: 'tick', vol: 0.55 },
    { at: RULE + m, sfx: 'sizzle', vol: 0.4 },
    { at: RULE + m + 14, sfx: 'drip', vol: 0.75 },
    { at: RULE + m + 27, sfx: k % 2 ? 'pop-high' : 'pop', vol: 0.6 },
  ]),
  { at: RULE + CELEBRATE, sfx: 'sparkle', vol: 0.75 },
  { at: PLAY - 5, sfx: 'whoosh', vol: 0.6 },
  // gameplay
  { at: PLAY + 14, sfx: 'tick', vol: 0.55 },
  { at: PLAY + 18, sfx: 'whoosh-long', vol: 0.55 },
  { at: PLAY + 30, sfx: 'drip-high', vol: 0.5 },
  { at: PLAY + PLAY_A - 3, sfx: 'whoosh', vol: 0.6 },
  ...MELT_COMMITS.flatMap((c, k) => [
    { at: PLAY + c - 15, sfx: 'tick', vol: 0.45 },
    { at: PLAY + c, sfx: 'tick', vol: 0.5 },
    { at: PLAY + c + 1, sfx: 'sizzle', vol: 0.38 },
    { at: PLAY + c + 25, sfx: 'drip', vol: 0.65 },
    { at: PLAY + c + 43, sfx: k % 2 ? 'pop-high' : 'pop', vol: 0.55 },
  ]),
  // stakes
  ...CRACKS_AT.flatMap((c) => [
    { at: STAKES + c - 17, sfx: 'tick', vol: 0.45 },
    { at: STAKES + c, sfx: 'crack', vol: 1 },
    { at: STAKES + c, sfx: 'thump', vol: 0.7 },
  ]),
  { at: STAKES + CRACKS_AT[1] + 4, sfx: 'heat-rise', vol: 0.35 },
  // features
  ...CUTS.slice(0, 4).map((c) => ({ at: FEAT + c - 3, sfx: 'whoosh', vol: 0.65 })),
  { at: FEAT + CUTS[1] + 4, sfx: 'sparkle', vol: 0.45 },
  { at: FEAT + CUTS[3] + 4, sfx: 'pop', vol: 0.5 },
  // tension
  // everything from the boil drains away with the picture as it melts into the hush
  { at: TENS, sfx: 'heat-rise', vol: 0.7, len: HUSH + MELT },
  { at: TENS + 22, sfx: 'sizzle', vol: 0.4, len: HUSH + MELT - 22 },
  { at: TENS + BOIL, sfx: 'boom', vol: 0.85, len: HUSH + MELT - BOIL },
  { at: TENS + BOIL, sfx: 'crack', vol: 0.8, len: HUSH + MELT - BOIL },
  { at: TENS + HUSH - 4, sfx: 'drip-echo', vol: 0.9 },
  { at: TENS + HUSH - 4, sfx: 'freeze', vol: 0.45 },
  { at: TENS + HUSH, sfx: 'drone', vol: 0.45, len: DROP_LAND - HUSH },
  { at: fb(61), sfx: 'thump', vol: 0.85 },
  { at: fb(62.5), sfx: 'thump', vol: 0.85 },
  { at: TENS + DROP_LAND - 48, sfx: 'reverse', vol: 0.9 },
  // finale
  { at: FIN, sfx: 'boom', vol: 1 },
  { at: FIN, sfx: 'snow-burst', vol: 0.8 },
  ...TICKS.slice(0, 3).map((t) => ({ at: FIN + t, sfx: 'tick', vol: 0.9 })),
  { at: FIN + MIDNIGHT, sfx: 'hit-low', vol: 0.7 },
  { at: FIN + MIDNIGHT, sfx: 'freeze', vol: 0.8 },
  { at: FIN + ENDCARD, sfx: 'whoosh', vol: 0.5 },
  ...Array.from({ length: 8 }, (_, i) => ({ at: FIN + ENDCARD + 2 + i * 2, sfx: 'tick', vol: 0.35 })),
  { at: FIN + ENDCARD + 12, sfx: 'pop', vol: 0.45 },
  { at: fb(75), sfx: 'pop-high', vol: 0.55 },
  { at: fb(76), sfx: 'sparkle', vol: 0.5 },
  { at: FIN + STINGER, sfx: 'boom', vol: 1 },
  { at: FIN + STINGER, sfx: 'snow-burst', vol: 0.7 },
];

// the music comes in two pieces (scripts/music.mjs): A from the logo slam to the hush, where it
// stops dead; B from the drop, whose last chord lands on the end-card stinger
const MUSIC_VOL = 0.8;
/** every effect goes through this, so the hits sit on the music instead of clipping it */
const SFX_GAIN = 0.6;
const A_FROM = fb(0);
const A_TO = TENS + HUSH + MELT;
const B_FROM = TENS + DROP_LAND;
const clampAll = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const volA = (f: number) => MUSIC_VOL * interpolate(f, [0, 2, A_TO - A_FROM - 2, A_TO - A_FROM], [0.6, 1, 1, 0], clampAll) * interpolate(f, [A_TO - A_FROM - MELT - 4, A_TO - A_FROM], [1, 0], clampAll);
const volB = (f: number) => MUSIC_VOL * interpolate(f, [0, END - B_FROM - 20, END - B_FROM], [1, 1, 0], clampAll);

const Soundtrack: React.FC = () => (
  <>
    <Sequence name="Music A" from={A_FROM} durationInFrames={A_TO - A_FROM}>
      <Audio src={staticFile('audio/music-a.wav')} volume={volA} />
    </Sequence>
    <Sequence name="Music B" from={B_FROM} durationInFrames={END - B_FROM}>
      <Audio src={staticFile('audio/music-b.wav')} volume={volB} />
    </Sequence>
    {CUES.map((c, i) => (
      <Sequence key={i} name={c.sfx} from={c.at} durationInFrames={c.len ?? Math.min(sec(6), END - c.at)}>
        <Audio src={staticFile(`sfx/${c.sfx}.wav`)} volume={(fr) => (c.vol ?? 1) * SFX_GAIN * (c.len ? interpolate(fr, [c.len - 12, c.len], [1, 0], clampAll) : 1)} />
      </Sequence>
    ))}
  </>
);

export const Trailer: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: '#000' }}>
    <Sequence name="Cold open" durationInFrames={fb(0)}><ColdOpen /></Sequence>
    <Sequence name="Logo" from={fb(0)} durationInFrames={RULE - fb(0)}><LogoSlam /></Sequence>
    <Sequence name="The rule" from={RULE} durationInFrames={PLAY - RULE}><TheRule /></Sequence>
    <Sequence name="Gameplay" from={PLAY} durationInFrames={STAKES - PLAY}><Gameplay /></Sequence>
    <Sequence name="Stakes" from={STAKES} durationInFrames={FEAT - STAKES}><Stakes /></Sequence>
    <Sequence name="Features" from={FEAT} durationInFrames={TENS - FEAT}><Features /></Sequence>
    <Sequence name="Tension" from={TENS} durationInFrames={FIN - TENS}><Tension /></Sequence>
    <Sequence name="Finale" from={FIN} durationInFrames={END - FIN}><Finale /></Sequence>
    <Sequence name="Melt curtain" from={fb(7.4)} durationInFrames={fb(8.6) - fb(7.4)}><Curtain len={fb(8.6) - fb(7.4)} /></Sequence>
    <Soundtrack />
  </AbsoluteFill>
);
