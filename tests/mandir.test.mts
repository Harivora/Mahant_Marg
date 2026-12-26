import assert from "node:assert/strict";
import { aartiStart, mandirDoors } from "../src/lib/mandir.ts";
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

const id = "abcdefghi_1";
for (const u of [`https://youtu.be/${id}?si=x`, `https://www.youtube.com/watch?v=${id}&t=3`, `https://youtube.com/live/${id}`, `https://m.youtube.com/embed/${id}`]) {
  assert.ok(parseLiveVideo(u)?.src.startsWith(`https://www.youtube.com/embed/${id}?`), u);
}
assert.equal(parseLiveVideo("https://cdn.example.org/live/index.m3u8?k=1")?.kind, "file");
for (const u of [undefined, "", "hello", "javascript:alert(1)", "http://a.org/x.mp4", "https://example.org/page", "https://youtube.com/@BAPS"]) assert.equal(parseLiveVideo(u), null, u);
console.log("mandir hours, aarti and live link OK");
