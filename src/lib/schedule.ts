import type { FlattenedStop, UtsavConfig, UtsavDay, VenueSession } from "@/types/utsav";

/**
 * Schedule engine: turns the day/session list into a timeline of where Swamishri's
 * golf car is at any moment. Pure functions only, so it runs on server, client and in tests.
 *
 * Rules:
 *  - During a session the car is parked at that session's venue.
 *  - Before a session starts the car drives there, arriving exactly at the start time.
 *    The drive lasts the whole gap before the start, capped at TRAVEL_CAP_MS.
 *  - Until the very first session the car waits at the gate Swamishri arrives by.
 *  - Long gaps (overnight, midday break) are spent resting at the rest venue (Sant Ashram).
 */

export const TRAVEL_CAP_MS = 5 * 60_000;
export const REST_GAP_MS = 90 * 60_000;
export const DEFAULT_REST_VENUE_ID = "sant-ashram";
/** Where Swamishri comes in: Gate No. 3 */
export const ARRIVAL_VENUE_ID = "entry-gate";
const DEFAULT_SESSION_MIN = 45;
const MIN_MS = 60_000;

/* ---------- time parsing and formatting ---------- */

/** "HH:mm" (24h) to minutes after midnight, or null. */
export function parseClock(value: string | undefined): number | null {
  if (!value) return null;
  const m = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

export function formatClock(totalMin: number): string {
  const wrapped = ((Math.round(totalMin) % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Reads a legacy label such as "6:15 PM – 8:00 PM" into minutes after midnight. */
export function parseTimeSlotLabel(label: string | undefined): { start: number; end: number | null } | null {
  if (!label) return null;
  const hits = [...label.matchAll(/(\d{1,2}):(\d{2})\s*(AM|PM)/gi)];
  if (hits.length === 0) return null;
  const toMin = (h: string, m: string, ap: string) => {
    let hh = Number(h) % 12;
    if (ap.toUpperCase() === "PM") hh += 12;
    return hh * 60 + Number(m);
  };
  const start = toMin(hits[0][1], hits[0][2], hits[0][3]);
  const end = hits[1] ? toMin(hits[1][1], hits[1][2], hits[1][3]) : null;
  return { start, end };
}

/** Start and end of a session as "HH:mm", from its fields or from its legacy label. */
export function sessionClockTimes(session: Pick<VenueSession, "startTime" | "endTime" | "timeSlotEn">): {
  start: string;
  end: string;
} {
  const legacy = parseTimeSlotLabel(session.timeSlotEn);
  const start = parseClock(session.startTime) ?? legacy?.start ?? 9 * 60;
  let end = parseClock(session.endTime) ?? legacy?.end ?? start + DEFAULT_SESSION_MIN;
  if (end <= start) end = start + DEFAULT_SESSION_MIN;
  return { start: formatClock(start), end: formatClock(end) };
}

function to12h(totalMin: number): { h: number; m: number; pm: boolean } {
  const w = ((totalMin % 1440) + 1440) % 1440;
  const h24 = Math.floor(w / 60);
  return { h: h24 % 12 === 0 ? 12 : h24 % 12, m: w % 60, pm: h24 >= 12 };
}

const GU_DIGITS = ["૦", "૧", "૨", "૩", "૪", "૫", "૬", "૭", "૮", "૯"];
const gu = (s: string) => s.replace(/\d/g, (d) => GU_DIGITS[Number(d)]);

function guPeriod(totalMin: number): string {
  const h = Math.floor((((totalMin % 1440) + 1440) % 1440) / 60);
  if (h < 4) return "રાત્રે";
  if (h < 12) return "સવારે";
  if (h < 16) return "બપોરે";
  if (h < 19) return "સાંજે";
  return "રાત્રે";
}

/** "6:15 PM – 8:00 PM" and its Gujarati form, built from two "HH:mm" values. */
export function formatTimeSlot(startHHmm: string, endHHmm: string): { en: string; gu: string } {
  const s = parseClock(startHHmm) ?? 0;
  const e = parseClock(endHHmm) ?? s;
  const a = to12h(s);
  const b = to12h(e);
  const fmt = (t: { h: number; m: number }) => `${t.h}:${String(t.m).padStart(2, "0")}`;
  return {
    en: `${fmt(a)} ${a.pm ? "PM" : "AM"} – ${fmt(b)} ${b.pm ? "PM" : "AM"}`,
    gu: `${guPeriod(s)} ${gu(fmt(a))} – ${gu(fmt(b))}`,
  };
}

/** Shown while only the part of the day is known */
export const MORNING_LABEL = { en: "Morning", gu: "સવારે" };

/** Single clock time for the UI, e.g. "6:15 PM" (en) or "સાંજે ૬:૧૫" (gu). */
export function formatInstant(ms: number, lang: "en" | "gu", withSeconds = false): string {
  const ist = new Date(ms + 330 * MIN_MS);
  const mins = ist.getUTCHours() * 60 + ist.getUTCMinutes();
  const t = to12h(mins);
  const seconds = withSeconds ? `:${String(ist.getUTCSeconds()).padStart(2, "0")}` : "";
  const base = `${t.h}:${String(t.m).padStart(2, "0")}${seconds}`;
  return lang === "gu" ? `${guPeriod(mins)} ${gu(base)}` : `${base} ${t.pm ? "PM" : "AM"}`;
}

const WEEKDAYS = {
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  gu: ["રવિ", "સોમ", "મંગળ", "બુધ", "ગુરુ", "શુક્ર", "શનિ"],
};
const MONTHS = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  gu: ["જાન્યુ", "ફેબ્રુ", "માર્ચ", "એપ્રિલ", "મે", "જૂન", "જુલાઈ", "ઑગસ્ટ", "સપ્ટે", "ઑક્ટો", "નવે", "ડિસે"],
};

/** India date for the clock, e.g. "Fri, 25 Dec". */
export function formatDay(ms: number, lang: "en" | "gu"): string {
  const ist = new Date(ms + 330 * MIN_MS);
  const date = String(ist.getUTCDate());
  return `${WEEKDAYS[lang][ist.getUTCDay()]}, ${lang === "gu" ? gu(date) : date} ${MONTHS[lang][ist.getUTCMonth()]}`;
}

/** Short "in 25 min" / "in 2 h 10 min" text. */
export function formatCountdown(ms: number, lang: "en" | "gu"): string {
  const totalMin = Math.max(0, Math.ceil(ms / MIN_MS));
  const d = Math.floor(totalMin / 1440);
  const h = Math.floor((totalMin % 1440) / 60);
  const m = totalMin % 60;
  if (lang === "gu") {
    if (d > 0) return `${gu(String(d))} દિવસ ${gu(String(h))} કલાક`;
    if (h > 0) return `${gu(String(h))} કલાક ${gu(String(m))} મિનિટ`;
    return `${gu(String(m))} મિનિટ`;
  }
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m} min`;
}

/** India date "YYYY-MM-DD" of an instant. */
export function istDateISO(ms: number): string {
  return new Date(ms + 330 * MIN_MS).toISOString().slice(0, 10);
}

/** Minutes after midnight (India time) of an instant. */
export function istMinutesOfDay(ms: number): number {
  const d = new Date(ms + 330 * MIN_MS);
  return d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60;
}

/** Epoch ms of a India-time date and minute of day. */
export function istToMs(dateISO: string, minutes: number): number {
  return Date.parse(`${dateISO}T00:00:00+05:30`) + minutes * MIN_MS;
}

/* ---------- timeline ---------- */

export interface TimedStop {
  /** Index into the flattened stop list (FlattenedStop.globalIndex) */
  index: number;
  startMs: number;
  endMs: number;
  venueId: string;
}

export type SegmentKind = "session" | "wait" | "travel";

export interface ScheduleSegment {
  kind: SegmentKind;
  startMs: number;
  endMs: number;
  /** Where the car is (session, wait) or where it is heading (travel) */
  venueId: string;
  fromVenueId?: string;
  /** Session in progress (kind "session") */
  stopIndex: number | null;
  prevStopIndex: number | null;
  nextStopIndex: number | null;
  /** True when parked at the rest venue */
  atRest: boolean;
}

export interface Schedule {
  segments: ScheduleSegment[];
  timed: TimedStop[];
  restVenueId: string;
  firstStartMs: number | null;
  lastEndMs: number | null;
}

export function sessionWindow(
  day: UtsavDay,
  session: VenueSession,
  delay?: UtsavConfig["delay"]
): { startMs: number; endMs: number } | null {
  const t = sessionClockTimes(session);
  const s = parseClock(t.start);
  const e = parseClock(t.end);
  if (s === null || e === null || !/^\d{4}-\d{2}-\d{2}$/.test(day.dateISO)) return null;
  const base = Date.parse(`${day.dateISO}T00:00:00+05:30`);
  if (Number.isNaN(base)) return null;
  const shift = delay && delay.dateISO === day.dateISO ? delay.minutes * MIN_MS : 0;
  return { startMs: base + s * MIN_MS + shift, endMs: base + e * MIN_MS + shift };
}

export function buildSchedule(
  stops: FlattenedStop[],
  options: { restVenueId?: string; delay?: UtsavConfig["delay"]; knownVenueIds?: Set<string> } = {}
): Schedule {
  const rest = options.restVenueId || DEFAULT_REST_VENUE_ID;
  const timed: TimedStop[] = [];
  for (const st of stops) {
    const w = sessionWindow(st.day, st.session, options.delay);
    if (!w) continue;
    timed.push({ index: st.globalIndex, startMs: w.startMs, endMs: w.endMs, venueId: st.venue.id });
  }
  timed.sort((a, b) => a.startMs - b.startMs || a.index - b.index);
  // A session cannot run past the start of the next one
  for (let i = 0; i < timed.length - 1; i++) {
    timed[i].endMs = Math.max(timed[i].startMs, Math.min(timed[i].endMs, timed[i + 1].startMs));
  }

  const segments: ScheduleSegment[] = [];
  const restKnown = !options.knownVenueIds || options.knownVenueIds.has(rest);
  const restId = restKnown ? rest : timed[0]?.venueId ?? rest;

  let prevIdx: number | null = null;
  const push = (
    kind: SegmentKind,
    startMs: number,
    endMs: number,
    venueId: string,
    extra: Partial<ScheduleSegment> & { next: number | null }
  ) => {
    if (!(endMs > startMs)) return;
    segments.push({
      kind,
      startMs,
      endMs,
      venueId,
      fromVenueId: extra.fromVenueId,
      stopIndex: extra.stopIndex ?? null,
      prevStopIndex: prevIdx,
      nextStopIndex: extra.next,
      atRest: venueId === restId && kind === "wait",
    });
  };
  const travel = (from: string, to: string, s: number, e: number, next: number | null) => {
    if (from === to) return;
    push("travel", s, e, to, { fromVenueId: from, next });
  };

  const arrivalKnown = !options.knownVenueIds || options.knownVenueIds.has(ARRIVAL_VENUE_ID);
  let curVenue = arrivalKnown && timed.length > 0 ? ARRIVAL_VENUE_ID : restId;
  let curTime = -Infinity;

  for (const t of timed) {
    const gap = t.startMs - curTime;
    if (curVenue === t.venueId) {
      push("wait", curTime, t.startMs, curVenue, { next: t.index });
    } else if (gap > REST_GAP_MS && curVenue !== restId && prevIdx !== null) {
      const leg = Math.min(TRAVEL_CAP_MS, gap / 2);
      travel(curVenue, restId, curTime, curTime + leg, t.index);
      if (t.venueId === restId) {
        push("wait", curTime + leg, t.startMs, restId, { next: t.index });
      } else {
        push("wait", curTime + leg, t.startMs - leg, restId, { next: t.index });
        travel(restId, t.venueId, t.startMs - leg, t.startMs, t.index);
      }
    } else {
      const leg = Math.min(TRAVEL_CAP_MS, gap);
      push("wait", curTime, t.startMs - leg, curVenue, { next: t.index });
      travel(curVenue, t.venueId, t.startMs - leg, t.startMs, t.index);
    }
    push("session", t.startMs, t.endMs, t.venueId, { stopIndex: t.index, next: null });
    prevIdx = t.index;
    curVenue = t.venueId;
    curTime = t.endMs;
  }

  // After the last session: drive to the rest venue and stay, unless that was the farewell at the gate
  if (timed.length > 0) {
    if (curVenue !== restId && curVenue !== ARRIVAL_VENUE_ID) {
      travel(curVenue, restId, curTime, curTime + TRAVEL_CAP_MS, null);
      push("wait", curTime + TRAVEL_CAP_MS, Infinity, restId, { next: null });
    } else {
      push("wait", curTime, Infinity, curVenue, { next: null });
    }
  } else {
    push("wait", -Infinity, Infinity, restId, { next: null });
  }

  // A session segment's "next" is the following session
  for (let i = 0; i < segments.length; i++) {
    if (segments[i].kind !== "session") continue;
    const following = segments.slice(i + 1).find((s) => s.kind === "session");
    segments[i].nextStopIndex = following ? following.stopIndex : null;
  }

  return {
    segments,
    timed,
    restVenueId: restId,
    firstStartMs: timed[0]?.startMs ?? null,
    lastEndMs: timed.length ? Math.max(...timed.map((t) => t.endMs)) : null,
  };
}

/* ---------- live state ---------- */

export type LivePhase = "before" | "session" | "waiting" | "traveling" | "resting" | "finished";

export interface LiveState {
  phase: LivePhase;
  segment: ScheduleSegment;
  /** Session happening right now */
  stopIndex: number | null;
  prevStopIndex: number | null;
  nextStopIndex: number | null;
  /** The stop the UI should show: current session, else the one the car is heading to or waiting for */
  focusStopIndex: number | null;
  /** Venue the car is parked at (null while traveling) */
  venueId: string | null;
  fromVenueId: string | null;
  toVenueId: string;
  /** 0..1 along the drive (0 when parked) */
  progress: number;
  msToNext: number | null;
  nextStartMs: number | null;
}

export interface CartPose {
  fromVenueId: string;
  toVenueId: string;
  progress: number;
}

function findSegment(schedule: Schedule, nowMs: number): ScheduleSegment {
  const segs = schedule.segments;
  let lo = 0;
  let hi = segs.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (segs[mid].startMs <= nowMs) lo = mid;
    else hi = mid - 1;
  }
  return segs[lo];
}

export function locate(schedule: Schedule, nowMs: number): LiveState {
  const seg = findSegment(schedule, nowMs);
  const nextTimed = seg.nextStopIndex !== null ? schedule.timed.find((t) => t.index === seg.nextStopIndex) : undefined;
  const nextStartMs = nextTimed ? nextTimed.startMs : null;

  let phase: LivePhase;
  if (seg.kind === "session") phase = "session";
  else if (seg.kind === "travel") phase = "traveling";
  else if (seg.prevStopIndex === null) phase = "before";
  else if (seg.nextStopIndex === null) phase = "finished";
  else if (seg.atRest) phase = "resting";
  else phase = "waiting";

  const progress =
    seg.kind === "travel" ? Math.min(1, Math.max(0, (nowMs - seg.startMs) / (seg.endMs - seg.startMs))) : 0;

  let focus: number | null;
  if (seg.kind === "session") focus = seg.stopIndex;
  else if (seg.nextStopIndex !== null) focus = seg.nextStopIndex;
  else focus = seg.prevStopIndex;

  return {
    phase,
    segment: seg,
    stopIndex: seg.kind === "session" ? seg.stopIndex : null,
    prevStopIndex: seg.prevStopIndex,
    nextStopIndex: seg.nextStopIndex,
    focusStopIndex: focus,
    venueId: seg.kind === "travel" ? null : seg.venueId,
    fromVenueId: seg.kind === "travel" ? seg.fromVenueId ?? null : null,
    toVenueId: seg.venueId,
    progress,
    msToNext: nextStartMs !== null ? Math.max(0, nextStartMs - nowMs) : null,
    nextStartMs,
  };
}

export function poseOf(state: LiveState): CartPose {
  if (state.phase === "traveling" && state.fromVenueId) {
    return { fromVenueId: state.fromVenueId, toVenueId: state.toVenueId, progress: state.progress };
  }
  return { fromVenueId: state.toVenueId, toVenueId: state.toVenueId, progress: 0 };
}

/** Status of one session against a clock, independent of the stored manual flag. */
export function statusAt(schedule: Schedule, stopIndex: number, nowMs: number): "upcoming" | "live" | "completed" {
  const t = schedule.timed.find((x) => x.index === stopIndex);
  if (!t) return "upcoming";
  if (nowMs < t.startMs) return "upcoming";
  if (nowMs < t.endMs) return "live";
  return "completed";
}

/* ---------- how fast the golf car drives on screen ---------- */

/** Length of the 3D campus loop. */
export const LOOP_METRES = 284;
/** Where each stop lies on that loop (0..1), measured on the 3D path. For Premvati: inside the Sabhagruh Gate. */
const STOP_ON_LOOP: Record<string, number> = {
  "entry-gate": 0,
  "main-mandir": 0.124,
  "chhatralay-premvati": 0.355,
  "pramukh-swami-sabhagruh": 0.441,
  "yogi-sabhagruh": 0.574,
  "sant-ashram": 0.691,
  "akshar-brahm-sankul": 0.811,
  "abhishek-mandapam": 0.936,
};

/** Share of the loop the car covers going forward from one venue to the next. */
export function loopShareBetween(fromVenueId: string, toVenueId: string): number {
  const from = STOP_ON_LOOP[fromVenueId] ?? 0;
  const to = STOP_ON_LOOP[toVenueId] ?? 0.5;
  return (((to - from) % 1) + 1) % 1;
}
/** An unhurried golf car, in metres per second (18 km/h). */
export const CAR_SPEED = 5;

/** Seconds a drive should take on screen, for a share (0..1) of the campus loop. */
export function driveSeconds(loopShare: number): number {
  return Math.max(6, (loopShare * LOOP_METRES) / CAR_SPEED);
}

/** Pulls away gently, holds a steady speed, then brakes gently. Maps 0..1 to 0..1. */
export function driveEase(p: number): number {
  const r = 0.12;
  const v = 1 / (1 - r);
  const x = Math.min(1, Math.max(0, p));
  if (x < r) return (v * x * x) / (2 * r);
  if (x > 1 - r) return 1 - (v * (1 - x) * (1 - x)) / (2 * r);
  return v * (x - r / 2);
}

/** How fast a demo clock may run at a moment, and until when that limit holds. */
export interface ClockLimit {
  maxSpeed: number;
  untilMs: number;
}

/**
 * While the car is driving, a sped-up demo clock slows down so that the drive takes a natural
 * time on screen. `loopShare` gives the part of the loop between two venues.
 */
export function demoLimitAt(
  schedule: Schedule,
  nowMs: number,
  loopShare: (fromVenueId: string, toVenueId: string) => number
): ClockLimit {
  const seg = findSegment(schedule, nowMs);
  // The first segment reaches back to -Infinity, so a lookup always lands inside a segment
  if (seg.kind !== "travel" || !seg.fromVenueId) return { maxSpeed: Infinity, untilMs: seg.endMs };
  const seconds = driveSeconds(loopShare(seg.fromVenueId, seg.venueId));
  return { maxSpeed: Math.max(1, (seg.endMs - seg.startMs) / 1000 / seconds), untilMs: seg.endMs };
}

/** Moves a demo clock forward by `realMs` of real time, obeying the limit in each segment. */
export function advanceDemo(simMs: number, realMs: number, speed: number, limitAt: (ms: number) => ClockLimit): number {
  let sim = simMs;
  let left = realMs;
  for (let guard = 0; left > 0 && guard < 200; guard++) {
    const { maxSpeed, untilMs } = limitAt(sim);
    const rate = Math.min(speed, maxSpeed);
    const toEdge = (untilMs - sim) / rate;
    if (toEdge >= left) return sim + left * rate;
    sim = untilMs;
    left -= toEdge;
  }
  return sim;
}

/** What a map needs to follow the clock: the timeline and a function for the exact current time. */
export interface LiveSource {
  schedule: Schedule;
  getNow: () => number;
}
