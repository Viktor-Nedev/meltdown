// Calendar: which puzzle is "today" (local midnight, like every daily game), weekday forecasts.

const DAY = 864e5;
const localIndex = (d = new Date()) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);

// Monday … Sunday. The generator puts the easiest icicles on Monday, the hardest on Sunday.
export const FORECASTS = [
  { name: 'Frosty', level: 1, blurb: 'Gentle melts to start the week.' },
  { name: 'Chilly', level: 2, blurb: 'Still cold. Still friendly.' },
  { name: 'Crisp', level: 3, blurb: 'A few traps in the ice.' },
  { name: 'Mild', level: 4, blurb: 'Dead ends start to bite.' },
  { name: 'Warm', level: 5, blurb: 'Think before you drip.' },
  { name: 'Hot', level: 6, blurb: 'Few roads reach the core.' },
  { name: 'Meltdown', level: 7, blurb: 'Meltdown Sunday: the hardest icicles of the week.' },
];

export const SIZE_NAMES = ['Small', 'Medium', 'Large'];

export class Calendar {
  constructor(epochISO, total) {
    const [y, m, d] = epochISO.split('-').map(Number);
    this.epoch = Date.UTC(y, m - 1, d) / DAY;
    this.total = total;
  }

  /** Puzzle number for today (1 = the epoch day). */
  today() { return Math.max(1, localIndex() - this.epoch + 1); }

  /** Calendar date (as a UTC Date) of puzzle n. */
  dateOf(n) { return new Date((this.epoch + n - 1) * DAY); }

  /** Index into puzzles.json (wraps around if the game outlives the generated year). */
  index(n) { return (((n - 1) % this.total) + this.total) % this.total; }

  weekday(n) { return (this.dateOf(n).getUTCDay() + 6) % 7; } // Monday = 0

  forecast(n) { return FORECASTS[this.weekday(n)]; }

  label(n, opts = { weekday: 'long', month: 'short', day: 'numeric' }) {
    return this.dateOf(n).toLocaleDateString('en-US', { ...opts, timeZone: 'UTC' });
  }
}

export function msToMidnight(now = new Date()) {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return next - now;
}

export function formatCountdown(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const pad = (v) => String(v).padStart(2, '0');
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}
