// Sculpts the stone figures of the Mandir courtyard and writes public/models/stone-figures.bin:
// the carved elephant, the guardian of the two tall pillars, and Bhagwan's holy feet (Charanarvind).
//   node scripts/build-stone-figures.mjs
// Each figure stands on y = 0 and looks along +z.
import { mkdirSync, writeFileSync } from "node:fs";
import { clamp, cord, curve, ellipsoid, limb, mesh, smax, smin, step } from "./sculpt.mjs";

const { abs, hypot, sin, cos, atan2, min, max, PI, round } = Math;
/** Height of a small round boss, 0..1, `d` from its middle. */
const boss = (d, r) => step(r, r * 0.35, d);

// ---- Elephant ------------------------------------------------------------------------------------------
const trunkLine = curve([[0, 2.3, 1.78], [0, 1.9, 2.12], [0, 1.45, 2.26], [0, 1.0, 2.24], [0, 0.6, 2.16], [0, 0.3, 2.16], [0, 0.13, 2.32], [0, 0.17, 2.52]], false, 6);
const trunkR = (t) => 0.31 - 0.2 * Math.pow(t, 0.75);
function trunk(x, y, z) {
  let best = 1e9;
  const total = trunkLine.run[trunkLine.run.length - 1];
  for (let i = 0; i + 1 < trunkLine.pts.length; i++) {
    const [a, b] = [trunkLine.pts[i], trunkLine.pts[i + 1]];
    const [t0, t1] = [trunkLine.run[i] / total, trunkLine.run[i + 1] / total];
    best = min(best, limb(x, y, z, a, b, trunkR(t0), trunkR(t1)));
  }
  const folds = step(1.95, 1.6, y) * step(0.12, 0.3, y);
  return best + folds * (0.009 * sin(y * 46 + 0.8 * sin(x * 9)) + 0.004 * sin(y * 92 + x * 14)) * step(1.8, 2.1, z + 0.12);
}
const trunkBox = (x, y, z) => hypot(max(0, abs(x) - 0.35), max(0, y - 2.65), max(0, 1.4 - z));

function torso(x, y, z) {
  let d = ellipsoid(x, y, z, 0, 1.82, -0.4, 0.88, 0.86, 1.42);
  d = smin(d, ellipsoid(x, y, z, 0, 1.78, 0.55, 0.76, 0.84, 0.78), 0.35);
  return smin(d, ellipsoid(x, y, z, 0, 1.72, -1.2, 0.78, 0.88, 0.72), 0.35);
}
function legs(x, y, z) {
  const s = abs(x);
  let d = 1e9;
  // One forefoot a little ahead of the other, as if He has just stopped walking
  for (const [fx, fz, up, r0, r1] of [[0.47, x > 0 ? 0.92 : 0.68, 0.62, 0.38, 0.255], [0.46, x > 0 ? -1.42 : -1.16, -1.15, 0.43, 0.26]]) {
    let leg = limb(s, y, z, [fx, 1.45, up], [fx, 0.16, fz], r0, r1);
    leg = smin(leg, ellipsoid(s, y, z, fx, 0.1, fz, 0.31, 0.15, 0.31), 0.12);
    leg += (0.006 * sin(y * 52 + s * 9 + sin(z * 11)) + 0.004 * sin(y * 31 - z * 14)) * step(1.3, 0.95, y) * step(0.16, 0.3, y);
    for (let k = -1; k <= 1; k++) leg = smin(leg, ellipsoid(s, y, z, fx + k * 0.15, 0.075, fz + 0.29 - abs(k) * 0.05, 0.07, 0.075, 0.05), 0.02);
    d = min(d, leg);
  }
  return max(d, -y);
}
function headShape(x, y, z) {
  const s = abs(x);
  let d = ellipsoid(x, y, z, 0, 2.25, 1.38, 0.52, 0.62, 0.6);
  d = smin(d, ellipsoid(s, y, z, 0.2, 2.68, 1.32, 0.3, 0.27, 0.34), 0.16);
  d = smin(d, ellipsoid(s, y, z, 0.31, 1.92, 1.55, 0.23, 0.34, 0.3), 0.18);
  if (trunkBox(x, y, z) < 0.5) d = smin(d, trunk(x, y, z), 0.16);
  d = smin(d, ellipsoid(x, y, z, 0, 1.52, 1.74, 0.15, 0.13, 0.24), 0.12); // lower lip
  // Almond eyes under a soft brow
  d = smax(d, -ellipsoid(s, y, z, 0.5, 2.2, 1.78, 0.12, 0.075, 0.14), 0.07);
  d = smin(d, ellipsoid(s, y, z, 0.42, 2.2, 1.7, 0.07, 0.052, 0.09), 0.02);
  d = smin(d, limb(s, y, z, [0.33, 2.29, 1.86], [0.5, 2.3, 1.6], 0.028, 0.028), 0.05);
  return d;
}
function ears(x, y, z) {
  const s = abs(x);
  // Turned forward from the side of the head; the free edge ripples
  const [px, py, pz] = [s - 0.5, y - 2.25, z - 1.1];
  const [c, n] = [cos(0.62), sin(0.62)];
  const [u, w] = [px * c + pz * n, -px * n + pz * c];
  const bend = 0.09 * sin(u * 5.2) + 0.05 * sin(py * 6 + u * 3) * step(0.1, 0.5, u) - 0.12 * u * u + 0.024 * sin(atan2(py - 0.25, u + 0.2) * 17) * step(0.12, 0.4, u);
  const outline = min(hypot((u - 0.36) / 0.5, (py - 0.05) / 0.62), hypot((u - 0.3) / 0.36, (py + 0.36) / 0.52));
  const sheet = abs(w - bend) - 0.038 - 0.03 * step(0.8, 1, outline) * step(1.12, 1, outline);
  return smax(sheet * 0.8, (outline - 1) * 0.4, 0.05);
}
const naked = (x, y, z) => {
  let d = smin(torso(x, y, z), legs(x, y, z), 0.22);
  if (z > -0.3) d = smin(d, smin(limb(x, y, z, [0, 2.02, 0.6], [0, 2.2, 1.2], 0.62, 0.5), headShape(x, y, z), 0.2), 0.22);
  return d;
};
/** Goes out from a point until the skin is reached. */
const skin = (f, from, dir, lift) => {
  let t = 0;
  for (let i = 0; i < 80; i++) t += max(0.002, abs(f(from[0] + dir[0] * t, from[1] + dir[1] * t, from[2] + dir[2] * t)) * 0.6);
  return [0, 1, 2].map((k) => from[k] + dir[k] * (t + lift));
};
const ringOn = (cy, cz, tilt, lift, n = 26, from = 0, to = PI * 2) =>
  Array.from({ length: n }, (_, i) => {
    const a = from + ((to - from) * i) / (from ? n - 1 : n);
    return skin(naked, [0, cy, cz], [sin(a), cos(a) * cos(tilt), -cos(a) * sin(tilt)], lift);
  });
const collars = [[0.84, 0.36, 0.02], [0.74, 0.5, 0.02]].map(([z, tilt, lift]) => curve(ringOn(1.95, z, tilt, lift), true, 3));
const bells = ringOn(1.95, 0.86, 0.42, 0.05, 15, PI * 0.52, PI * 1.48);
/** Strings of beads down the forehead and across it. */
const browCords = [];
for (const s of [-1, 1]) {
  browCords.push(curve([0.95, 0.72, 0.45, 0.18, -0.12].map((a) => skin(naked, [s * 0.13, 2.2, 1.3], [s * (0.2 + a * 0.1), sin(a * 1.25), cos(a * 1.25)], 0.005)), false, 4));
  browCords.push(curve([[0.05, 0.55], [0.3, 0.62], [0.6, 0.7], [0.95, 0.72]].map(([side, a]) => skin(naked, [0, 2.2, 1.3], [s * sin(side), sin(a) * cos(side), cos(a) * cos(side)], 0.008)), false, 5));
}
/** Straps from the cloth round the hind quarters, and the swag hanging below each. */
const rumpCords = [];
for (const s of [-1, 1]) {
  for (const drop of [0, 0.2]) {
    rumpCords.push(curve([[0.02, 0], [0.35, 0.6], [0.7, 1], [1.05, 0.6], [1.4, 0]].map(([a, sag]) =>
      skin(naked, [0, 1.95, -1.05], [s * cos(a) * 0.95, -0.12 - drop * (0.4 + sag), -sin(a)], 0.008)), false, 4));
  }
}
const tusks = [-1, 1].map((s) => curve([[s * 0.24, 1.78, 1.92], [s * 0.31, 1.56, 2.2], [s * 0.35, 1.5, 2.5], [s * 0.33, 1.58, 2.76]], false, 6));

/** Where the four ruffled bands hang down the cloth, front to back. */
const BANDS = [0.27, -0.28, -0.83, -1.38];
function cloth(x, y, z) {
  const s = abs(x);
  if (z > 1.0 || z < -2.2 || y < 0.6) return 1;
  let under = torso(x, y, z);
  under = smin(under, limb(s, y, z, [0.5, 1.6, 0.42], [0.62, 0.8, 0.4], 0.36, 0.34), 0.4);
  under = smin(under, limb(s, y, z, [0.48, 1.6, -1.12], [0.6, 0.8, -1.15], 0.42, 0.36), 0.4);
  under = smin(under, limb(s, y, z, [0.62, 1.5, -0.4], [0.66, 0.8, -0.4], 0.28, 0.28), 0.4);
  const hem = 0.86 + 0.04 * abs(sin(z * 7.5));
  const frontGap = 0.52 - 0.16 * step(1.4, 2.6, y) - z;
  const back = z < -1.4 ? 0.12 * sin(x * 9) * 0.2 : 0;
  // The woven flowers are far finer than these points: they are drawn on it, see clothRelief in mandirCourt3D
  // Each band is a gathered fold that stands out more the lower it hangs
  const fold = max(...BANDS.map((b) => step(0.13, 0.02, abs(z - b))));
  const folds = 0.04 * fold * step(2.35, 1.2, y) + 0.01 * sin(z * 15) * step(1.7, 0.9, y);
  // Oval seat cloth over the back, with a ring of petals round its edge
  const oval = hypot(x / 0.5, (z + 0.5) / 0.72);
  const petal = 0.5 + 0.5 * cos(atan2(x / 0.5, (z + 0.5) / 0.72) * 26);
  const seat = y > 2.2 ? 0.03 * step(1.04, 0.98, oval) + 0.018 * step(1.2, 1.12, oval) * step(1.02, 1.06, oval) * petal + 0.016 * step(0.05, 0.02, abs(oval - 0.8)) : 0;
  let d = under - 0.05 - folds - back - seat;
  d = smax(d, hem - y, 0.02);
  d = smax(d, -frontGap, 0.02);
  return max(d, -(under + 0.02));
}
function tassels(x, y, z) {
  if (y > 1 || y < 0.55 || z > 0.6 || z < -2) return 1;
  // Hanging from the hem, one at every scallop
  const pitch = PI / 7.5;
  const k = round((z + pitch / 2) / pitch);
  const tz = k * pitch - pitch / 2;
  if (tz > 0.4 || tz < -1.5) return 1;
  let side = 0.95;
  for (let i = 0; i < 6; i++) side -= cloth(side, 0.95, tz) * 0.7;
  const s = abs(x) - side + 0.06;
  return min(limb(s, y, z, [0, 0.9, tz], [0, 0.7, tz], 0.02, 0.045), ellipsoid(s, y, z, 0, 0.83, tz, 0.045, 0.035, 0.045));
}
function crownPlate(x, y, z, d) {
  // Carved plate over the brow and down the top of the trunk
  const wide = 0.34 * step(1.25, 2.1, y) * step(3.05, 2.72, y) + 0.05;
  if (z < 1.35 || y < 1.25 || abs(x) > 0.5) return d;
  const inside = step(0, 0.03, wide - abs(x)) * step(1.25, 1.32, y);
  const [u, v] = [x, y - 2.36];
  const ring = hypot(u, v);
  const rose = max(boss(ring, 0.075), step(0.03, 0.012, abs(ring - 0.13)), step(0.026, 0.012, abs(ring - 0.21)) * 0.8, step(0.2, 0.14, ring) * step(0.09, 0.13, ring) * step(0.2, 0.9, cos(atan2(v, u) * 10)));
  const rows = max(step(0.25, 0.8, cos((y + abs(x) * 0.8) * 27)) * 0.7, step(0.5, 0.95, cos(x * 36) * cos(y * 32)));
  const rim = step(0.05, 0.03, abs(wide - abs(x) - 0.045));
  return d - inside * (0.018 + 0.022 * max(ring < 0.25 ? rose : rows * 0.8, rim));
}
function elephant(x, y, z) {
  let d = smin(torso(x, y, z), legs(x, y, z), 0.22);
  if (z > -0.5) {
    const front = smin(limb(x, y, z, [0, 2.02, 0.6], [0, 2.2, 1.2], 0.62, 0.5), headShape(x, y, z), 0.2);
    d = smin(d, front, 0.22);
    d = crownPlate(x, y, z, d);
    d = smin(d, ears(x, y, z), 0.09);
    collars.forEach((c, i) => (d = smin(d, cord(x, y, z, c, i ? 0.034 : 0.05, i ? 60 : 44), 0.012)));
    for (const [bx, by, bz] of bells) d = smin(d, min(ellipsoid(x, y, z, bx, by - 0.05, bz, 0.055, 0.075, 0.055), ellipsoid(x, y, z, bx, by - 0.13, bz, 0.03, 0.03, 0.03)), 0.012);
    for (const c of browCords) d = smin(d, cord(x, y, z, c, 0.024, 70), 0.01);
    for (const t of tusks) {
      const far = hypot(max(0, abs(x) - 0.5), max(0, 1.3 - y, y - 2), max(0, 1.7 - z));
      if (far < 0.3) {
        const taper = 0.085 - 0.05 * step(1.9, 2.8, z);
        const band = 0.018 * max(step(0.035, 0.015, abs(z - 2.16)), step(0.035, 0.015, abs(z - 2.27)));
        for (let i = 0; i + 1 < t.pts.length; i++) d = smin(d, limb(x, y, z, t.pts[i], t.pts[i + 1], taper + band, taper + band), i ? 0.02 : 0.03);
      }
    }
    // Long tassels hanging in front of the ears
    const s = abs(x);
    d = smin(d, min(limb(s, y, z, [0.53, 2.62, 1.5], [0.6, 2.12, 1.62], 0.022, 0.022), ellipsoid(s, y, z, 0.6, 2.08, 1.62, 0.055, 0.06, 0.055), limb(s, y, z, [0.6, 2.04, 1.62], [0.6, 1.8, 1.62], 0.035, 0.065) + 0.006 * sin(atan2(s - 0.6, z - 1.62) * 8)), 0.015);
  }
  if (z < -1.5) {
    d = smin(d, limb(x, y, z, [0, 2.05, -1.88], [0, 0.75, -2.02], 0.055, 0.035), 0.05);
    d = smin(d, ellipsoid(x, y, z, 0, 0.62, -2.03, 0.06, 0.17, 0.05) + 0.006 * sin(x * 160), 0.03);
  }
  if (z < -1.1) rumpCords.forEach((c, i) => (d = smin(d, cord(x, y, z, c, i % 2 ? 0.026 : 0.034, 62), 0.01)));
  d = min(d, cloth(x, y, z), tassels(x, y, z));
  return max(d, -y);
}

// ---- The guardian of the pillars: 1.86 tall, his weight on one leg, a mace held across ----------------------
const ang = (x, y, cx, cy, a) => [(x - cx) * cos(a) + (y - cy) * sin(a), -(x - cx) * sin(a) + (y - cy) * cos(a)];
const beadRow = (x, y, z, c, r) => cord(x, y, z, c, r, 170);
const dwarNeck = [[0.075, 1.33, 0.1], [0.1, 1.24, 0.125]].map(([w, low, f]) => curve([[-w, 1.42, 0.05], [-w * 0.75, (1.42 + low) / 2, f], [0, low, f + 0.01], [w * 0.75, (1.42 + low) / 2, f], [w, 1.42, 0.05]], false, 5));
const garland = curve([[-0.13, 1.36, 0.06], [-0.15, 1.1, 0.13], [-0.1, 0.8, 0.16], [0.02, 0.66, 0.17], [0.13, 0.8, 0.16], [0.17, 1.1, 0.12], [0.13, 1.36, 0.06]], false, 5);
function guardian(x, y, z) {
  const s = abs(x);
  const sway = 0.03 * sin((y / 1.5) * PI);
  const qx = x - sway;
  const qs = abs(qx);
  let d = ellipsoid(qx, y, z, 0, 1.24, 0, 0.17, 0.17, 0.105);
  d = smin(d, ellipsoid(qx, y, z, 0, 1.03, 0, 0.115, 0.15, 0.085), 0.08);
  d = smin(d, ellipsoid(qx, y, z, 0, 0.9, 0, 0.16, 0.1, 0.11), 0.07);
  d = smin(d, limb(x, y, z, [0, 1.36, 0], [0, 1.52, 0.01], 0.055, 0.05), 0.04);
  // Head with a tall crown and ear rings
  d = smin(d, ellipsoid(x, y, z, 0, 1.58, 0.015, 0.082, 0.105, 0.09), 0.03);
  d = smin(d, limb(x, y, z, [0, 1.6, 0.1], [0, 1.555, 0.115], 0.009, 0.014), 0.015);
  d = smax(d, -ellipsoid(s, y, z, 0.034, 1.6, 0.115, 0.024, 0.012, 0.02), 0.012);
  d = smin(d, ellipsoid(s, y, z, 0.034, 1.598, 0.09, 0.018, 0.01, 0.012), 0.006);
  d = smin(d, limb(s, y, z, [0, 1.525, 0.1], [0.026, 1.53, 0.09], 0.009, 0.005), 0.006);
  const crown = limb(x, y, z, [0, 1.68, 0], [0, 1.86, 0], 0.095, 0.035) - 0.006 * sin(y * 90) - 0.005 * cos(atan2(x, z) * 9);
  d = smin(d, crown, 0.012);
  d = smin(d, hypot(hypot(x, z) - 0.092, y - 1.665) - 0.016, 0.006);
  d = min(d, ellipsoid(s, y, z, 0.1, 1.53, 0.01, 0.022, 0.04, 0.022));
  // Halo behind the head, against the block
  d = min(d, max(hypot(x, y - 1.62) - 0.2 + 0.012 * cos(atan2(x, y - 1.62) * 14), abs(z + 0.07) - 0.02));
  // Arms: the right one raised to the mace, the left resting on the hip
  d = smin(d, ellipsoid(qs, y, z, 0.185, 1.33, 0, 0.06, 0.065, 0.06), 0.05);
  d = smin(d, limb(x, y, z, [-0.18, 1.33, 0], [-0.31, 1.12, 0.05], 0.05, 0.04), 0.03);
  d = smin(d, limb(x, y, z, [-0.31, 1.12, 0.05], [-0.18, 1.2, 0.19], 0.04, 0.032), 0.02);
  d = smin(d, ellipsoid(x, y, z, -0.165, 1.21, 0.2, 0.042, 0.04, 0.04), 0.015);
  d = smin(d, limb(x, y, z, [0.21, 1.33, 0], [0.33, 1.1, 0], 0.05, 0.04), 0.03);
  d = smin(d, limb(x, y, z, [0.33, 1.1, 0], [0.2, 0.94, 0.1], 0.04, 0.032), 0.02);
  d = smin(d, ellipsoid(x, y, z, 0.18, 0.93, 0.11, 0.045, 0.035, 0.035), 0.015);
  for (const [bx, by, bz] of [[-0.24, 1.25, 0.02], [0.265, 1.24, 0], [-0.215, 1.18, 0.15], [0.235, 0.985, 0.07]]) d = smin(d, ellipsoid(x, y, z, bx, by, bz, 0.056, 0.022, 0.056), 0.008);
  // Legs in a pleated dhoti
  let leg = limb(x, y, z, [-0.075, 0.88, 0], [-0.1, 0.46, 0.05], 0.1, 0.066);
  leg = smin(leg, limb(x, y, z, [-0.1, 0.46, 0.05], [-0.12, 0.08, 0.03], 0.062, 0.042), 0.03);
  let other = limb(x, y, z, [0.085, 0.88, 0], [0.15, 0.48, 0.08], 0.1, 0.066);
  other = smin(other, limb(x, y, z, [0.15, 0.48, 0.08], [0.15, 0.08, 0.02], 0.062, 0.042), 0.03);
  const pleats = 0.006 * sin((y - s * 0.7) * 80) * step(0.3, 0.42, y) * step(0.95, 0.85, y);
  d = smin(d, smin(leg, other, 0.03) - pleats, 0.03);
  for (const fx of [-0.125, 0.155]) {
    d = smin(d, limb(x, y, z, [fx, 0.035, 0.02], [fx * 1.18, 0.028, 0.15], 0.036, 0.03), 0.02);
    d = smin(d, hypot(hypot(x - fx, z - 0.028) - 0.05, y - 0.13) - 0.014, 0.006);
  }
  const fall = max(limb(x, y, z, [0.02, 0.9, 0.1], [0.02, 0.36, 0.12], 0.03, 0.055), abs(z - 0.115) - 0.03) - 0.006 * sin(x * 160);
  d = smin(d, fall, 0.012);
  // Sash ends blown to both sides
  const [u, v] = ang(s, y, 0.22, 0.75, -0.35);
  d = min(d, max(abs(u) - 0.035 - 0.012 * sin(v * 24), abs(v) - 0.2, abs(z - 0.0) - 0.025 - 0.008 * sin(u * 120)));
  d = smin(d, hypot(hypot(qx * 0.72, z) - 0.112, y - 0.93) - 0.022 - 0.004 * sin(atan2(qx, z) * 26), 0.008);
  for (const c of dwarNeck) d = smin(d, beadRow(x, y, z, c, 0.012), 0.005);
  d = smin(d, beadRow(x, y, z, garland, 0.02), 0.006);
  // Mace across the body, its ribbed head over his shoulder
  d = min(d, limb(x, y, z, [0.2, 0.42, 0.24], [-0.27, 1.42, 0.17], 0.02, 0.02));
  const mace = ellipsoid(x, y, z, -0.31, 1.5, 0.165, 0.075, 0.09, 0.075) - 0.008 * cos(atan2(x + 0.31, z - 0.165) * 8);
  d = min(d, mace, ellipsoid(x, y, z, -0.345, 1.6, 0.16, 0.025, 0.035, 0.025));
  // Moulded stand under his feet
  d = min(d, max(abs(x) - 0.27, abs(z - 0.03) - 0.17, abs(y - 0.0) - 0.025));
  return max(d, -y);
}

// ---- Charanarvind: the two holy soles, toes towards the devotee -----------------------------------------------
function feet(x, y, z) {
  const s = abs(x);
  // Heel at z = -0.62, ball at 0.28, toes to 0.66
  const bow = 0.05 * sin(clamp((z + 0.6) / 1.2, 0, 1) * PI);
  let d = ellipsoid(s, y, z, 0.215 - 0.02, 0.0, -0.47, 0.14, 0.15, 0.2);
  d = smin(d, limb(s, y, z, [0.2, 0.0, -0.4], [0.255 + bow, 0.0, 0.1], 0.125, 0.135), 0.09);
  d = smin(d, ellipsoid(s, y, z, 0.265, 0.0, 0.24, 0.215, 0.145, 0.19), 0.12);
  d = smin(d, ellipsoid(s, y, z, 0.15, 0.0, 0.28, 0.1, 0.16, 0.12), 0.06);
  [[0.13, 0.535, 0.082], [0.262, 0.545, 0.062], [0.362, 0.5, 0.055], [0.435, 0.44, 0.052], [0.49, 0.365, 0.048]].forEach(([tx, tz, r]) => {
    const neck = limb(s, y, z, [tx * 0.8 + 0.045, 0.03, tz - 0.22], [tx, 0.045, tz - 0.05], r * 0.85, r * 0.7);
    d = smin(d, smin(neck, ellipsoid(s, y, z, tx, 0.05, tz, r, r * 1.0, r * 1.12), 0.02), 0.022);
  });
  d = smin(d, ellipsoid(s, y, z, 0.27, 0.0, 0.4, 0.2, 0.075, 0.13), 0.05);
  return max(d, -y);
}

// ---- Meshes, exact normals and how open each point is to the light --------------------------------------------
const figures = [
  { f: elephant, box: [-1.35, -0.04, -2.15, 1.35, 3.12, 2.95], h: 0.0335, e: 0.005, dark: [[0.015, 0.6], [0.04, 0.42], [0.1, 0.28], [0.25, 0.16]] },
  { f: guardian, box: [-0.46, -0.04, -0.16, 0.46, 1.95, 0.32], h: 0.0155, e: 0.003, dark: [[0.008, 0.45], [0.02, 0.34], [0.05, 0.25], [0.1, 0.12]] },
  { f: feet, box: [-0.62, -0.02, -0.7, 0.62, 0.22, 0.68], h: 0.017, e: 0.004, dark: [[0.01, 0.4], [0.03, 0.3], [0.08, 0.2]] },
];
const chunks = [];
const sizes = [];
for (const { f, box, h, e, dark } of figures) {
  const { pos, index } = mesh(f, box, h);
  const n = pos.length / 3;
  if (n > 65535) throw new Error(`too many points: ${n}`);
  const size = max(box[3] - box[0], box[4] - box[1], box[5] - box[2]);
  const q = new Uint16Array(n * 3);
  const nor = new Int8Array(n * 3);
  const shade = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const [x, y, z] = pos.slice(i * 3, i * 3 + 3);
    const g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)];
    const l = hypot(...g) || 1;
    for (let k = 0; k < 3; k++) {
      q[i * 3 + k] = round(clamp((pos[i * 3 + k] - box[k]) / size, 0, 1) * 65535);
      nor[i * 3 + k] = round((g[k] / l) * 127);
    }
    let shut = 0;
    for (const [r, w] of dark) shut += w * clamp(1 - f(x + (g[0] / l) * r, y + (g[1] / l) * r, z + (g[2] / l) * r) / r, 0, 1);
    shade[i] = round(255 * clamp(1.03 - shut * 0.85, 0.2, 1));
  }
  const idx = new Uint16Array(index);
  sizes.push([n, idx.length, box[0], box[1], box[2], size]);
  for (const a of [q, nor, shade, idx]) {
    const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength);
    chunks.push(b, Buffer.alloc((4 - (b.length % 4)) % 4));
  }
  console.log(`${f.name}: ${n} points, ${idx.length / 3} faces`);
}
const top = Buffer.alloc(4 + sizes.length * 24);
top.writeUInt32LE(sizes.length, 0);
sizes.forEach(([n, m, ...box], i) => {
  top.writeUInt32LE(n, 4 + i * 24);
  top.writeUInt32LE(m, 8 + i * 24);
  box.forEach((v, k) => top.writeFloatLE(v, 12 + i * 24 + k * 4));
});
mkdirSync(new URL("../public/models/", import.meta.url), { recursive: true });
const out = Buffer.concat([top, ...chunks]);
writeFileSync(new URL("../public/models/stone-figures.bin", import.meta.url), out);
console.log(`${round(out.length / 1024)} KB`);
