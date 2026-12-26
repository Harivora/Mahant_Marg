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
