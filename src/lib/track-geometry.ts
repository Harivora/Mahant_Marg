import type { CampusVenue } from "@/types/utsav";

export interface Point {
  x: number;
  y: number;
}

export interface BezierSegment {
  from: Point;
  cp1: Point;
  cp2: Point;
  to: Point;
  d: string;
}

/**
 * Generates smooth closed Catmull-Rom -> Cubic Bezier segments passing
 * EXACTLY through every station platform point in order.
 */
export function buildClosedTrackSegments(points: Point[], tension = 0.5): BezierSegment[] {
  const n = points.length;
  if (n < 3) return [];

  const segments: BezierSegment[] = [];
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];

    const cp1: Point = {
      x: p1.x + ((p2.x - p0.x) * tension) / 3,
      y: p1.y + ((p2.y - p0.y) * tension) / 3,
    };
    const cp2: Point = {
      x: p2.x - ((p3.x - p1.x) * tension) / 3,
      y: p2.y - ((p3.y - p1.y) * tension) / 3,
    };

    const d = `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} C ${cp1.x.toFixed(2)} ${cp1.y.toFixed(2)}, ${cp2.x.toFixed(2)} ${cp2.y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
    segments.push({ from: p1, cp1, cp2, to: p2, d });
  }
  return segments;
}

export function buildFullClosedPathD(venues: CampusVenue[]): string {
  const pts = venues.map((v) => ({ x: v.stationX, y: v.stationY }));
  const segs = buildClosedTrackSegments(pts);
  if (segs.length === 0) return "";
  const first = segs[0].from;
  const commands = segs.map(
    (s) =>
      `C ${s.cp1.x.toFixed(2)} ${s.cp1.y.toFixed(2)}, ${s.cp2.x.toFixed(2)} ${s.cp2.y.toFixed(2)}, ${s.to.x.toFixed(2)} ${s.to.y.toFixed(2)}`
  );
  return `M ${first.x.toFixed(2)} ${first.y.toFixed(2)} ${commands.join(" ")} Z`;
}
