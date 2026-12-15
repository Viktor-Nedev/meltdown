// One place for the trailer's clock. Beat 0 (the logo slam) is at 5.0 s and every scene starts on
// a half-time beat of the music, which scripts/music.mjs stretches to exactly this grid (93.25 bpm).
export const FPS = 30;
export const W = 1920;
export const H = 1080;
export const BEAT = 0.64343; // seconds
export const MUSIC_START = 5.0; // trailer second where beat 0 falls
export const TOTAL_SECONDS = 60;

export const sec = (s: number) => Math.round(s * FPS);
export const beatSec = (b: number) => MUSIC_START + b * BEAT;
/** frame of beat b (beat 0 = 5.0 s) */
export const fb = (b: number) => Math.round(beatSec(b) * FPS);

export const SCENES = {
  cold: [0, fb(0)],
  logo: [fb(0), fb(8)],
  rule: [fb(8), fb(24)],
  play: [fb(24), fb(40)],
  stakes: [fb(40), fb(48)],
  features: [fb(48), fb(56)],
  tension: [fb(56), fb(64)],
  finale: [fb(64), sec(TOTAL_SECONDS)],
} as const;

export const C = {
  night: '#050b1c',
  deep: '#0a1a3a',
  ice: '#8fdcff',
  iceDeep: '#4e9fdf',
  aurora: '#5cf5c0',
  sun: '#ffb547',
  ember: '#ff5b3d',
  snow: '#f4fbff',
  ink: '#0f2c5a',
};
