/**
 * Live GPS for Swamishri's golf car. Pure functions, shared by the server, both maps and the tests.
 *
 * The map is drawn on a 1800 x 1050 canvas and is not to scale, so GPS is matched to it by
 * calibration: someone stands at a few stops and records the GPS there. Those pairs
 * (GPS <-> the stop's point on the path) give a transform for every other position.
 */

export interface GpsFix {
  lat: number;
  lng: number;
  /** Reported accuracy in metres */
  accuracy: number;
  /** When the phone took the fix (ms) */
  takenAt: number;
}

export interface GpsAnchor {
  venueId: string;
  lat: number;
  lng: number;
}

/** What the server sends the public map. */
export type LiveGps =
  | { mode: "off" }
  | { mode: "exact"; lat: number; lng: number; accuracy: number; ageMs: number }
  | { mode: "venue"; venueId: string | null; ageMs: number };

/**
 * What a map is told about the car's live position: a point on the map canvas, just a stop, or, on the way in from
 * Kotecha Circle, a point of the 3D scene.
 */
export type MapGps = { kind: "point"; x: number; y: number } | { kind: "venue"; venueId: string } | { kind: "road"; x: number; z: number };

/** Kalawad Road in the 3D scene, as scripts/build-rajkot.py lays it out: true to scale, so it needs no calibration. */
const ROAD = { x: 6, z: 74, rot: 0.343, circle: -403, lat: 22.29045, lng: 70.778577 };
const ROAD_TURN = (31.5 * Math.PI) / 180 - ROAD.rot;

/** Where a GPS position lies in the 3D scene, and in the road's own frame: metres along it and across it. */
export function gpsToRoad(lat: number, lng: number): { x: number; z: number; along: number; across: number } {
  const e = (lng - ROAD.lng) * 102_990;
  const n = (lat - ROAD.lat) * 110_750;
  const [c, s] = [Math.cos(ROAD.rot), Math.sin(ROAD.rot)];
  const x = ROAD.x + ROAD.circle * c + e * Math.cos(ROAD_TURN) + n * Math.sin(ROAD_TURN);
  const z = ROAD.z - ROAD.circle * s - (n * Math.cos(ROAD_TURN) - e * Math.sin(ROAD_TURN));
  const [dx, dz] = [x - ROAD.x, z - ROAD.z];
  return { x, z, along: dx * c - dz * s, across: dx * s + dz * c };
}

/** On Kalawad Road between a little before Kotecha Circle and Gate No. 3 (the campus begins at about 16 m across). */
export const onArrivalRoad = (p: { along: number; across: number }): boolean => p.along > -640 && p.along < 30 && p.across > -17 && p.across < 32;
/** Inside the campus, or just round it */
export const nearCampus = (p: { along: number; across: number }): boolean => Math.abs(p.along) < 260 && p.across > -300 && p.across < 60;

/** Across the road from the Mandir: the car never goes there, so GPS is not matched to it. */
export const OFF_PATH_VENUE = "chhatralay-premvati";

/** No fix for this long and the map goes back to the timetable. */
export const GPS_STALE_MS = 30_000;
/** Within this many metres of a calibrated stop, the car counts as at that stop. */
export const AT_VENUE_METRES = 35;

const EARTH = 6_371_000;

/** East and north in metres from an origin, accurate over a campus. */
export function toLocalMetres(lat: number, lng: number, originLat: number, originLng: number): { e: number; n: number } {
  const rad = Math.PI / 180;
  return {
    e: (lng - originLng) * rad * EARTH * Math.cos(originLat * rad),
    n: (lat - originLat) * rad * EARTH,
  };
}

export function distanceMetres(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const { e, n } = toLocalMetres(b.lat, b.lng, a.lat, a.lng);
  return Math.hypot(e, n);
}

export function isValidFix(v: unknown): v is GpsFix {
  const f = v as GpsFix;
  return (
    !!f &&
    Number.isFinite(f.lat) &&
    Number.isFinite(f.lng) &&
    Math.abs(f.lat) <= 90 &&
    Math.abs(f.lng) <= 180 &&
    Number.isFinite(f.accuracy) &&
    f.accuracy >= 0 &&
    Number.isFinite(f.takenAt)
  );
}

/** Nearest calibrated stop within AT_VENUE_METRES, or null while driving between stops. */
export function venueAt(fix: { lat: number; lng: number }, anchors: GpsAnchor[]): string | null {
  let best: string | null = null;
  let bestD = AT_VENUE_METRES;
  for (const a of anchors) {
    const d = distanceMetres(a, fix);
    if (d <= bestD) {
      bestD = d;
      best = a.venueId;
    }
  }
  return best;
}

type Pt = { x: number; y: number };

/**
 * Builds GPS -> map-canvas transform from calibration pairs.
 * Two stops give rotation + scale; three or more give a least-squares affine fit.
 * Returns null until there are at least two stops far enough apart.
 */
export function fitGpsToCanvas(
  anchors: GpsAnchor[],
  canvasOf: (venueId: string) => Pt | undefined
): ((lat: number, lng: number) => Pt) | null {
  const pairs = anchors
    .map((a) => ({ a, c: canvasOf(a.venueId) }))
    .filter((p): p is { a: GpsAnchor; c: Pt } => !!p.c);
  if (pairs.length < 2) return null;
  const o = pairs[0].a;
  // East and "south", so GPS has the same handedness as the canvas (y grows downward)
  const local = pairs.map(({ a, c }) => {
    const { e, n } = toLocalMetres(a.lat, a.lng, o.lat, o.lng);
    return { u: e, v: -n, c };
  });
  const spread = Math.max(...local.map((p) => Math.hypot(p.u - local[0].u, p.v - local[0].v)));
  if (spread < 10) return null;

  const affine = local.length >= 3 ? solveAffine(local) : null;
  if (affine) {
    const [a, b, c, d, e, f] = affine;
    return (lat, lng) => {
      const { e: u, n } = toLocalMetres(lat, lng, o.lat, o.lng);
      const v = -n;
      return { x: a * u + b * v + c, y: d * u + e * v + f };
    };
  }
  // Similarity from two points, as complex numbers: z = k * w + t
  const [p, q] = local;
  const dwr = q.u - p.u;
  const dwi = q.v - p.v;
  const dzr = q.c.x - p.c.x;
  const dzi = q.c.y - p.c.y;
  const den = dwr * dwr + dwi * dwi;
  const kr = (dzr * dwr + dzi * dwi) / den;
  const ki = (dzi * dwr - dzr * dwi) / den;
  const tr = p.c.x - (kr * p.u - ki * p.v);
  const ti = p.c.y - (kr * p.v + ki * p.u);
  return (lat, lng) => {
    const { e: u, n } = toLocalMetres(lat, lng, o.lat, o.lng);
    const v = -n;
    return { x: kr * u - ki * v + tr, y: kr * v + ki * u + ti };
  };
}

/** Least squares for x = a u + b v + c and y = d u + e v + f. Null if the points are in a line. */
function solveAffine(pts: Array<{ u: number; v: number; c: Pt }>): number[] | null {
  let suu = 0, suv = 0, su = 0, svv = 0, sv = 0;
  let sxu = 0, sxv = 0, sx = 0, syu = 0, syv = 0, sy = 0;
  for (const { u, v, c } of pts) {
    suu += u * u; suv += u * v; su += u; svv += v * v; sv += v;
    sxu += c.x * u; sxv += c.x * v; sx += c.x;
    syu += c.y * u; syv += c.y * v; sy += c.y;
  }
  const n = pts.length;
  const m = [
    [suu, suv, su],
    [suv, svv, sv],
    [su, sv, n],
  ];
  const det =
    m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) -
    m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
    m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  // Scale-aware test: nearly collinear stops cannot fix a full affine transform
  if (Math.abs(det) < 1e-6 * Math.pow(suu + svv + 1, 2)) return null;
  const solve = (r: number[]) => {
    const rep = (col: number) => m.map((row, i) => row.map((val, j) => (j === col ? r[i] : val)));
    const d3 = (a: number[][]) =>
      a[0][0] * (a[1][1] * a[2][2] - a[1][2] * a[2][1]) -
      a[0][1] * (a[1][0] * a[2][2] - a[1][2] * a[2][0]) +
      a[0][2] * (a[1][0] * a[2][1] - a[1][1] * a[2][0]);
    return [d3(rep(0)) / det, d3(rep(1)) / det, d3(rep(2)) / det];
  };
  return [...solve([sxu, sxv, sx]), ...solve([syu, syv, sy])];
}

/**
 * Index of the path sample the car is on. Among samples about as close as the nearest one
 * (GPS wobbles by a few metres), it keeps the one nearest along the loop to where the car was,
 * so it never jumps to the other lane where two parts of the path run side by side.
 */
export function snapToPath(
  point: Pt,
  samples: Pt[],
  previous: number | null,
  slack: number
): number {
  const d = samples.map((s) => Math.hypot(s.x - point.x, s.y - point.y));
  const best = Math.min(...d);
  if (previous === null) return d.indexOf(best);
  const n = samples.length;
  let pick = -1;
  let pickGap = Infinity;
  for (let i = 0; i < n; i++) {
    // Only the closest point of each stretch of path counts, so the car follows the GPS along
    // its own lane instead of staying put; then the lane nearest the previous spot wins
    if (d[i] > best + slack || d[i] > d[(i + n - 1) % n] || d[i] > d[(i + 1) % n]) continue;
    const raw = Math.abs(i - previous);
    const gap = Math.min(raw, n - raw);
    if (gap < pickGap) {
      pickGap = gap;
      pick = i;
    }
  }
  return pick;
}
