import { readFileSync } from "node:fs";
import { buildSchedule, locate, poseOf, formatTimeSlot, sessionClockTimes, istToMs, formatInstant, formatCountdown, demoLimitAt, advanceDemo, driveEase, driveSeconds } from "../src/lib/schedule.ts";
import assert from "node:assert/strict";

const mk = (i:number, dateISO:string, venue:string, start:string, end:string):any => ({
  globalIndex:i, dayIndex:0, sessionIndex:i,
  day:{dateISO, id:"d"+dateISO}, venue:{id:venue},
  session:{startTime:start,endTime:end,timeSlotEn:""},
});
const stops = [
  mk(0,"2026-12-31","entry-gate","16:30","17:15"),
  mk(1,"2026-12-31","pramukh","18:15","20:00"),
  mk(2,"2026-12-31","mandir","20:05","20:30"),
  mk(3,"2027-01-01","sant-ashram","06:15","06:30"),
  mk(4,"2027-01-01","pramukh","06:30","08:00"),
  mk(5,"2027-01-01","chhatralay","11:00","12:15"),
];
const sch = buildSchedule(stops, {});
const at = (d:string, hhmm:string) => { const [h,m]=hhmm.split(":").map(Number); return istToMs(d,h*60+m); };

// before event
let s = locate(sch, at("2026-12-16","10:00"));
assert.equal(s.phase,"before"); assert.equal(s.venueId,"entry-gate"); assert.equal(s.nextStopIndex,0);
// He has not come yet: the car waits at Gate No. 3 right up to the welcome
s = locate(sch, at("2026-12-31","16:24")); assert.equal(s.phase,"before");
s = locate(sch, at("2026-12-31","16:27:00".slice(0,5))); assert.equal(s.phase,"before"); assert.equal(s.toVenueId,"entry-gate"); assert.equal(s.fromVenueId,null); assert.equal(s.progress,0);
// if the first session is somewhere else, the car drives there from the gate in the last 5 minutes
{
  const other = buildSchedule([mk(0,"2026-12-31","mandir","16:30","17:15")], {});
  s = locate(other, at("2026-12-31","16:24")); assert.equal(s.phase,"before"); assert.equal(s.venueId,"entry-gate");
  s = locate(other, at("2026-12-31","16:27")); assert.equal(s.phase,"traveling"); assert.equal(s.fromVenueId,"entry-gate"); assert.equal(s.toVenueId,"mandir");
  assert.ok(s.progress>0.3 && s.progress<0.5, String(s.progress));
  // a site without that gate starts from the rest venue, as before
  s = locate(buildSchedule([mk(0,"2026-12-31","mandir","16:30","17:15")], { knownVenueIds: new Set(["mandir","sant-ashram"]) }), at("2026-12-16","10:00"));
  assert.equal(s.phase,"before"); assert.equal(s.venueId,"sant-ashram");
}
// session
s = locate(sch, at("2026-12-31","16:45")); assert.equal(s.phase,"session"); assert.equal(s.stopIndex,0); assert.equal(s.nextStopIndex,1);
// gap 60min: waiting at gate, then traveling 6:10-6:15
s = locate(sch, at("2026-12-31","17:30")); assert.equal(s.phase,"waiting"); assert.equal(s.venueId,"entry-gate"); assert.equal(s.focusStopIndex,1);
s = locate(sch, at("2026-12-31","18:12")); assert.equal(s.phase,"traveling"); assert.equal(s.toVenueId,"pramukh");
// back-to-back 5 min gap: travel whole gap
s = locate(sch, at("2026-12-31","20:02")); assert.equal(s.phase,"traveling"); assert.equal(s.toVenueId,"mandir");
// after last session of the day: travels to ashram, then rests overnight
s = locate(sch, at("2026-12-31","20:32")); assert.equal(s.phase,"traveling"); assert.equal(s.toVenueId,"sant-ashram");
s = locate(sch, at("2026-12-31","23:00")); assert.equal(s.phase,"resting"); assert.equal(s.venueId,"sant-ashram"); assert.equal(s.nextStopIndex,3);
// next morning: ashram session at 6:15 (venue == ashram, no travel)
s = locate(sch, at("2027-01-01","06:00")); assert.equal(s.phase,"resting"); assert.equal(s.venueId,"sant-ashram");
s = locate(sch, at("2027-01-01","06:20")); assert.equal(s.phase,"session"); assert.equal(s.stopIndex,3);
// 6:30 back-to-back different venue: 0 gap -> teleport (no travel)
s = locate(sch, at("2027-01-01","06:31")); assert.equal(s.phase,"session"); assert.equal(s.stopIndex,4);
// midday gap 8:00 -> 11:00 is 3h>90min: go to ashram, rest, then go to chhatralay
s = locate(sch, at("2027-01-01","08:02")); assert.equal(s.phase,"traveling"); assert.equal(s.toVenueId,"sant-ashram");
s = locate(sch, at("2027-01-01","09:30")); assert.equal(s.phase,"resting");
s = locate(sch, at("2027-01-01","10:57")); assert.equal(s.phase,"traveling"); assert.equal(s.toVenueId,"chhatralay");
// finished
s = locate(sch, at("2027-01-02","09:00")); assert.equal(s.phase,"finished");
// contiguous, sorted segments
for (let i=1;i<sch.segments.length;i++) assert.equal(sch.segments[i].startMs, sch.segments[i-1].endMs);
// delay shift
const sch2 = buildSchedule(stops,{delay:{dateISO:"2026-12-31",minutes:10}});
s = locate(sch2, at("2026-12-31","17:20")); assert.equal(s.phase,"session"); assert.equal(s.stopIndex,0);
// labels
assert.deepEqual(formatTimeSlot("18:15","20:00"),{en:"6:15 PM – 8:00 PM",gu:"સાંજે ૬:૧૫ – ૮:૦૦"});
assert.deepEqual(sessionClockTimes({timeSlotEn:"11:00 AM – 12:15 PM"} as any),{start:"11:00",end:"12:15"});
assert.deepEqual(sessionClockTimes({timeSlotEn:"12:30 AM – 1:30 AM"} as any),{start:"00:30",end:"01:30"});
assert.equal(formatInstant(at("2026-12-31","18:15"),"en"),"6:15 PM");
assert.equal(formatCountdown(25*60000,"en"),"25 min");
const p = poseOf(locate(sch, at("2026-12-31","16:27"))); assert.equal(p.toVenueId,"entry-gate");
// demo clock: 60x while parked, but a drive takes its natural time on screen at any speed
const share = () => 0.5;
const limit = (ms: number) => demoLimitAt(sch, ms, share);
assert.equal(advanceDemo(at("2026-12-31","16:40"), 1000, 60, limit), at("2026-12-31","16:41"));
for (const speed of [60, 900]) {
  const end = at("2026-12-31","18:15");
  const secs = driveSeconds(0.5);
  assert.ok(advanceDemo(at("2026-12-31","18:10"), secs * 1000 - 50, speed, limit) < end);
  assert.ok(advanceDemo(at("2026-12-31","18:10"), secs * 1000 + 50, speed, limit) >= end);
}
// many small steps land in the same place as one big step
let stepped = at("2026-12-31","18:05");
for (let i = 0; i < 400; i++) stepped = advanceDemo(stepped, 100, 120, limit);
assert.ok(Math.abs(stepped - advanceDemo(at("2026-12-31","18:05"), 40000, 120, limit)) < 5);
assert.equal(driveEase(0), 0); assert.equal(driveEase(1), 1); assert.ok(Math.abs(driveEase(0.5) - 0.5) < 1e-9);
// The golf car never leaves the Mandir campus: every stop lies inside its walls on the map
{
  const seed = readFileSync(new URL("../src/lib/seed-data.ts", import.meta.url), "utf8");
  const stops = [...seed.matchAll(/stationX: (\d+),\s+stationY: (\d+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
  assert.equal(stops.length, 8);
  const walls = [[220, 865], [220, 75], [1120, 75], [1365, 755], [790, 925], [650, 955]];
  for (const [x, y] of stops) {
    let inside = false;
    walls.forEach(([ax, ay], k) => {
      const [bx, by] = walls[(k + 1) % walls.length];
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    });
    assert.ok(inside, `stop ${x},${y} is outside the campus`);
  }
}

console.log("schedule engine OK,", sch.segments.length, "segments");
