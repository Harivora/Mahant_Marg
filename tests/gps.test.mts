import { fitGpsToCanvas, snapToPath, toLocalMetres, venueAt, distanceMetres, isValidFix, gpsToRoad, onArrivalRoad, nearCampus } from "../src/lib/gps.ts";
import assert from "node:assert/strict";

// A made-up campus near Rajkot: canvas = 2 px per metre east, 2 px per metre south, offset (500, 400)
const O = { lat: 22.29, lng: 70.77 };
const metresToGps = (e: number, n: number) => ({
  lat: O.lat + n / 6_371_000 * (180 / Math.PI),
  lng: O.lng + e / (6_371_000 * Math.cos((O.lat * Math.PI) / 180)) * (180 / Math.PI),
});
const truth = (e: number, n: number) => ({ x: 500 + 2 * e, y: 400 - 2 * n });
const stops: Record<string, [number, number]> = { a: [0, 0], b: [120, 10], c: [60, -90], d: [-40, -50] };
const canvasOf = (id: string) => (stops[id] ? truth(...stops[id]) : undefined);
const anchor = (id: string) => ({ venueId: id, ...metresToGps(...stops[id]) });

// metres round-trip
const g = metresToGps(30, -20);
const m = toLocalMetres(g.lat, g.lng, O.lat, O.lng);
assert.ok(Math.abs(m.e - 30) < 0.01 && Math.abs(m.n + 20) < 0.01);
assert.ok(Math.abs(distanceMetres(O, g) - Math.hypot(30, 20)) < 0.05);

// not enough calibration yet
assert.equal(fitGpsToCanvas([anchor("a")], canvasOf), null);

// two stops: rotation + scale, exact for this map
for (const anchors of [[anchor("a"), anchor("b")], [anchor("a"), anchor("b"), anchor("c"), anchor("d")]]) {
  const f = fitGpsToCanvas(anchors, canvasOf)!;
  assert.ok(f, "fit");
  const p = metresToGps(75, -33);
  const got = f(p.lat, p.lng);
  const want = truth(75, -33);
  assert.ok(Math.hypot(got.x - want.x, got.y - want.y) < 0.5, JSON.stringify({ got, want, n: anchors.length }));
}

// stops in a line still work (falls back to two-point fit)
{
  const line = { p: [0, 0], q: [50, 0], r: [100, 0] } as Record<string, [number, number]>;
  const f = fitGpsToCanvas(
    Object.keys(line).map((id) => ({ venueId: id, ...metresToGps(...line[id]) })),
    (id) => (line[id] ? truth(...line[id]) : undefined)
  )!;
  const p = metresToGps(70, 0);
  assert.ok(Math.abs(f(p.lat, p.lng).x - truth(70, 0).x) < 0.5);
}

// at a stop or between stops
assert.equal(venueAt(metresToGps(5, 3), [anchor("a"), anchor("b")]), "a");
assert.equal(venueAt(metresToGps(60, 5), [anchor("a"), anchor("b")]), null);

// snapping: two lanes 4 px apart (out and back); keeps the lane the car is on
const lane = Array.from({ length: 100 }, (_, i) => ({ x: i, y: 0 }));
const back = Array.from({ length: 100 }, (_, i) => ({ x: 99 - i, y: 4 }));
const loop = [...lane, ...back];
assert.equal(snapToPath({ x: 40, y: 2.2 }, loop, 38, 6), 40); // nearer the return lane, but the car is outbound
assert.equal(snapToPath({ x: 40, y: 2.2 }, loop, 158, 6), 159); // on the way back it stays on the return lane
assert.equal(snapToPath({ x: 40, y: 3.9 }, loop, null, 6), 159);

assert.ok(isValidFix({ lat: 22.3, lng: 70.8, accuracy: 5, takenAt: 1 }));
assert.ok(!isValidFix({ lat: 222, lng: 70.8, accuracy: 5, takenAt: 1 }));
assert.ok(!isValidFix({ lat: "x" }));
console.log("gps OK");

// The arrival road: Kotecha Circle lies about 400 m west of the Mandir, on the road itself
{
  const circle = gpsToRoad(22.29045, 70.778577);
  assert.ok(Math.abs(circle.along + 403) < 1 && Math.abs(circle.across) < 1, JSON.stringify(circle));
  assert.ok(onArrivalRoad(circle) && !nearCampus(circle));
  assert.ok(!onArrivalRoad(gpsToRoad(22.3, 70.8)));
}
