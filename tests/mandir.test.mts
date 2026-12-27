import assert from "node:assert/strict";
import { AARTI_MS, aartiStart, aartiVideo, mandapState, mandirDoors, sabhaState } from "../src/lib/mandir.ts";
import { parseLiveVideo } from "../src/lib/liveVideo.ts";

const at = (t: string) => Date.parse(`2027-01-05T${t}+05:30`);
const clock = (ms: number | null) => (ms === null ? null : new Date(ms + 330 * 60_000).toISOString().slice(0, 16));
for (const t of ["06:00:00", "10:59:59", "11:30:00", "11:59:59", "16:00:00", "21:14:59"]) assert.equal(mandirDoors(at(t)).open, true, t);
const closed = { "00:10:00": "2027-01-05T06:00", "05:59:59": "2027-01-05T06:00", "11:00:00": "2027-01-05T11:30", "12:00:00": "2027-01-05T16:00", "21:15:00": "2027-01-06T06:00" };
for (const [t, opens] of Object.entries(closed)) {
  assert.equal(mandirDoors(at(t)).open, false, t);
  assert.equal(clock(mandirDoors(at(t)).opensAtMs), opens, t);
}
const five = 5 * 60_000;
assert.equal(aartiStart(at("05:59:59"), five), null);
assert.equal(aartiStart(at("06:02:00"), five), at("06:00:00"));
assert.equal(aartiStart(at("18:45:00"), five), at("18:45:00"));
assert.equal(aartiStart(at("18:50:00"), five), null);
assert.equal(aartiStart(at("06:03:48"), AARTI_MS), at("06:00:00"));
assert.equal(aartiStart(at("06:03:50"), AARTI_MS), null);
assert.ok(aartiVideo(61.9).endsWith("&start=61"));
assert.ok(aartiVideo(-3).endsWith("&start=0"));

const id = "abcdefghi_1";
for (const u of [`https://youtu.be/${id}?si=x`, `https://www.youtube.com/watch?v=${id}&t=3`, `https://youtube.com/live/${id}`, `https://m.youtube.com/embed/${id}`]) {
  assert.ok(parseLiveVideo(u)?.src.startsWith(`https://www.youtube.com/embed/${id}?`), u);
}
assert.equal(parseLiveVideo("https://cdn.example.org/live/index.m3u8?k=1")?.kind, "file");
for (const u of [undefined, "", "hello", "javascript:alert(1)", "http://a.org/x.mp4", "https://example.org/page", "https://youtube.com/@BAPS"]) assert.equal(parseLiveVideo(u), null, u);
const when = (t: string) => Date.parse(`${t}:00+05:30`);
// Abhishek Mandap: 4 to 9 pm every day
assert.equal(mandapState(when("2027-01-04T16:00")).open, true);
assert.equal(clock(mandapState(when("2027-01-04T21:00")).opensAtMs), "2027-01-05T16:00");
// Sabhagruh: the programme's sabhas during the stay, Sundays before and after
const stay = { startMs: when("2026-12-31T09:00"), endMs: when("2027-01-18T10:00") };
const sabhas = ["02", "10", "16"].map((d) => ({ startMs: when(`2027-01-${d}T17:00`), endMs: when(`2027-01-${d}T20:00`) }));
const hall = (t: string) => sabhaState(when(t), sabhas, stay);
assert.deepEqual(hall("2026-12-27T17:15"), { open: true, opensAtMs: null, fill: 0.5 });
assert.equal(hall("2026-12-27T17:00").fill, 0);
assert.equal(hall("2026-12-27T17:30").fill, 1);
assert.equal(hall("2026-12-27T20:29").fill, 1);
assert.equal(hall("2026-12-27T20:30").open, false);
assert.equal(clock(hall("2026-12-27T20:30").opensAtMs), "2027-01-02T17:00");
assert.equal(hall("2027-01-02T20:15").open, true);
assert.equal(hall("2027-01-03T18:00").open, false); // a Sunday, but a rest day
assert.equal(clock(hall("2027-01-03T18:00").opensAtMs), "2027-01-10T17:00");
assert.equal(clock(hall("2027-01-17T18:00").opensAtMs), "2027-01-24T17:00");
assert.equal(hall("2027-01-24T18:00").fill, 1);
assert.equal(sabhaState(when("2027-01-05T18:00"), [], null).open, false);
console.log("mandir and hall hours, aarti and live link OK");
