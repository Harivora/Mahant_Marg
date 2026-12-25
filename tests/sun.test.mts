import { SUNRISE_ALTITUDE, isAfterDark, moonAt, skyPhase, sunAt } from "../src/lib/sun.ts";
import assert from "node:assert/strict";

const crossing = (fromIso: string, rising: boolean) => {
  let t = Date.parse(fromIso);
  while (sunAt(t).altitude > SUNRISE_ALTITUDE !== rising) t += 30_000;
  return new Date(t + 5.5 * 3_600_000).toISOString().slice(11, 16);
};
const minutes = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
const near = (got: string, want: string, tol: number) =>
  assert.ok(Math.abs(minutes(got) - minutes(want)) <= tol, `${got} should be near ${want}`);

// At noon by the sun the sun is due south in winter, at 90 - latitude + declination
const noon = sunAt(Date.parse("2026-12-31T12:50:00+05:30"));
assert.ok(Math.abs(noon.azimuth - 180) < 3, `azimuth ${noon.azimuth}`);
assert.ok(Math.abs(noon.altitude - 44.6) < 0.6, `altitude ${noon.altitude}`);
// Equinox: the day is about 12 h 7 min long, everywhere
const rise = crossing("2026-03-20T04:00:00+05:30", true);
const set = crossing("2026-03-20T13:00:00+05:30", false);
near(`${Math.floor((minutes(set) - minutes(rise)) / 60)}:`.padStart(3, "0") + String((minutes(set) - minutes(rise)) % 60).padStart(2, "0"), "12:07", 4);
// Morning sun in the east, evening sun in the west
assert.ok(sunAt(Date.parse("2027-01-10T08:00:00+05:30")).azimuth < 130);
assert.ok(sunAt(Date.parse("2027-01-10T17:30:00+05:30")).azimuth > 230);
assert.equal(isAfterDark(Date.parse("2027-01-10T12:00:00+05:30")), false);
assert.equal(isAfterDark(Date.parse("2027-01-10T20:00:00+05:30")), true);
const phaseAt = (time: string) => skyPhase(Date.parse(`2027-01-10T${time}:00+05:30`));
assert.deepEqual(["03:00", "07:25", "12:00", "18:20", "22:00"].map(phaseAt), ["night", "sunrise", "day", "sunset", "night"]);
const r = crossing("2026-12-31T04:00:00+05:30", true);
const s = crossing("2026-12-31T13:00:00+05:30", false);
near(r, "07:25", 6);
near(s, "18:14", 6);
// Angle between sun and moon: opposite at full moon, together at new moon
const apart = (iso: string) => {
  const [a, b] = [sunAt(Date.parse(iso)), moonAt(Date.parse(iso))];
  const k = Math.PI / 180;
  const cos = Math.sin(a.altitude * k) * Math.sin(b.altitude * k) + Math.cos(a.altitude * k) * Math.cos(b.altitude * k) * Math.cos((a.azimuth - b.azimuth) * k);
  return Math.acos(cos) / k;
};
assert.ok(apart("2026-12-24T01:28:00Z") > 173, `full moon ${apart("2026-12-24T01:28:00Z")}`);
assert.ok(apart("2027-01-07T20:24:00Z") < 7, `new moon ${apart("2027-01-07T20:24:00Z")}`);
console.log(`sun OK, Rajkot 31 Dec: sunrise ${r}, sunset ${s}`);
