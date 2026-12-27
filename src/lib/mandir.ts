/** When the Mandir's doors are open and when Aarti is done, in minutes after midnight in Rajkot. */
const IST = 330 * 60_000;
const DAY = 86_400_000;

export const MANDIR_HOURS: ReadonlyArray<readonly [open: number, close: number]> = [
  [6 * 60, 11 * 60],
  [11 * 60 + 30, 12 * 60],
  [16 * 60, 21 * 60 + 15],
];

/** Mangala Aarti and Sandhya Aarti */
export const AARTI_TIMES: readonly number[] = [6 * 60, 18 * 60 + 45];

const midnight = (ms: number) => Math.floor((ms + IST) / DAY) * DAY - IST;

export interface MandirDoors {
  open: boolean;
  /** When the doors open next, only while they are closed */
  opensAtMs: number | null;
}

export function mandirDoors(ms: number): MandirDoors {
  const day = midnight(ms);
  const min = (ms - day) / 60_000;
  if (MANDIR_HOURS.some(([a, b]) => min >= a && min < b)) return { open: true, opensAtMs: null };
  const next = MANDIR_HOURS.find(([a]) => a > min);
  return { open: false, opensAtMs: next ? day + next[0] * 60_000 : day + DAY + MANDIR_HOURS[0][0] * 60_000 };
}

/** The moment the current Aarti began, or null when none is being sung. `lengthMs` is how long it lasts. */
export function aartiStart(ms: number, lengthMs: number): number | null {
  const day = midnight(ms);
  const start = AARTI_TIMES.map((m) => day + m * 60_000).find((s) => ms >= s && ms < s + lengthMs);
  return start ?? null;
}

/** "Shri Swaminarayan Arti" on the official BAPS YouTube channel, and how long it lasts. */
const AARTI_VIDEO = "D3u-SdW5OO8";
export const AARTI_MS = 229_000;

/** The Aarti video, joined `fromSec` seconds after it began. */
export const aartiVideo = (fromSec: number) =>
  `https://www.youtube.com/embed/${AARTI_VIDEO}?autoplay=1&playsinline=1&rel=0&start=${Math.max(0, Math.floor(fromSec))}`;

/* ---------- the halls ---------- */

const MIN = 60_000;
/** Nilkanth Varni Abhishek Mandap, every day */
export const MANDAP_HOURS: readonly [open: number, close: number] = [16 * 60, 21 * 60];
/** Pramukh Swami Sabhagruh (upstairs) and Yogi Sabhagruh (ground floor) on an ordinary Sunday */
export const RAVI_SABHA: readonly [open: number, close: number] = [17 * 60, 20 * 60 + 30];
/** The hall fills in this time after its doors open, one person after another */
export const FILL_MS = 30 * MIN;
/** The doors stay open this long after a sabha ends, and everybody is out a little later */
const STAY_MS = 30 * MIN;
const EMPTY_MS = 12 * MIN;

export interface HallState {
  open: boolean;
  /** When the doors open next, only while they are closed */
  opensAtMs: number | null;
  /** How full it is, 0 to 1 */
  fill: number;
}

export interface TimeSpan {
  startMs: number;
  endMs: number;
}

export function mandapState(ms: number): HallState {
  const day = midnight(ms);
  const min = (ms - day) / MIN;
  const [a, b] = MANDAP_HOURS;
  if (min >= a && min < b) return { open: true, opensAtMs: null, fill: 1 };
  return { open: false, opensAtMs: day + a * MIN + (min < a ? 0 : DAY), fill: 0 };
}

/**
 * The Sabhagruh at a moment. During Swamishri's stay it opens for the sabhas of the programme only; before and
 * after that, every Sunday. `programme` holds those sabhas; `stay` runs from the first day to the last.
 */
export function sabhaState(ms: number, programme: readonly TimeSpan[], stay: TimeSpan | null): HallState {
  const from = stay ? midnight(stay.startMs) : Infinity;
  const to = stay ? midnight(stay.endMs) + DAY : -Infinity;
  const spans = programme.map((s) => ({ startMs: s.startMs, endMs: s.endMs + STAY_MS }));
  const sundays = (day: number) => {
    for (let i = 0; i < 7; i++, day += DAY) {
      if (new Date(day + IST).getUTCDay() === 0 && (day < from || day >= to)) spans.push({ startMs: day + RAVI_SABHA[0] * MIN, endMs: day + RAVI_SABHA[1] * MIN });
    }
  };
  sundays(midnight(ms));
  if (stay && ms < to) sundays(to);
  spans.sort((a, b) => a.startMs - b.startMs);
  const now = spans.find((s) => ms >= s.startMs && ms < s.endMs);
  if (now) return { open: true, opensAtMs: null, fill: Math.min(1, (ms - now.startMs) / FILL_MS) };
  const over = spans.find((s) => ms >= s.endMs && ms < s.endMs + EMPTY_MS);
  return {
    open: false,
    opensAtMs: spans.find((s) => s.startMs > ms)?.startMs ?? null,
    fill: over ? 1 - (ms - over.endMs) / EMPTY_MS : 0,
  };
}
