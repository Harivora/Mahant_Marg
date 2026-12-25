// Sculpts the abhishek murti of Shri Nilkanth Varni Maharaj and writes public/models/nilkanth-varni.bin.
//   node scripts/build-nilkanth.mjs
// The figure is described as rounded forms that melt into one another (a distance field) and then turned
// into a mesh, finer on the face and hands. Metres; feet at y = 0, facing +z, His right hand at -x.
import { mkdirSync, writeFileSync } from "node:fs";

const { min, max, abs, sqrt, hypot, sin, cos, atan2, PI } = Math;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const step = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const smin = (a, b, k) => {
  const h = max(k - abs(a - b), 0) / k;
  return min(a, b) - h * h * k * 0.25;
};
const smax = (a, b, k) => -smin(-a, -b, k);

const ellipsoid = (x, y, z, cx, cy, cz, rx, ry, rz) => {
  const [px, py, pz] = [x - cx, y - cy, z - cz];
  const k0 = hypot(px / rx, py / ry, pz / rz);
  const k1 = hypot(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
  return k1 < 1e-9 ? -min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
};
/** A limb: a capsule that goes from radius r1 at a to r2 at b. */
const limb = (x, y, z, a, b, r1, r2) => {
  const [bx, by, bz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const [px, py, pz] = [x - a[0], y - a[1], z - a[2]];
  const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0, 1);
  return hypot(px - bx * t, py - by * t, pz - bz * t) - (r1 + (r2 - r1) * t);
};
/** Smooth curve through points, as short straight pieces. */
const curve = (pts, closed, per = 7) => {
  const out = [];
  const n = pts.length;
  const at = (i) => (closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let s = 0; s < per; s++) {
      const t = s / per;
      out.push([0, 1, 2].map((k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t ** 3)));
    }
  }
  out.push(closed ? out[0] : pts[n - 1]);
  const lo = [0, 1, 2].map((k) => min(...out.map((p) => p[k])));
  const hi = [0, 1, 2].map((k) => max(...out.map((p) => p[k])));
  const run = [0];
  for (let i = 1; i < out.length; i++) run.push(run[i - 1] + hypot(...[0, 1, 2].map((k) => out[i][k] - out[i - 1][k])));
  return { pts: out, lo, hi, run };
};
/** Distance to a cord along a curve; `twist` winds a rope pattern round it. */
const cord = (x, y, z, c, r, twist = 0) => {
  const far = hypot(max(c.lo[0] - x, 0, x - c.hi[0]), max(c.lo[1] - y, 0, y - c.hi[1]), max(c.lo[2] - z, 0, z - c.hi[2]));
  if (far > 0.05) return far - r;
  let best = 1e9;
  let along = 0;
  let dy = 0;
  let side = 0;
  for (let i = 0; i + 1 < c.pts.length; i++) {
    const [a, b] = [c.pts[i], c.pts[i + 1]];
    const [bx, by, bz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const [px, py, pz] = [x - a[0], y - a[1], z - a[2]];
    const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz + 1e-12), 0, 1);
    const [qx, qy, qz] = [px - bx * t, py - by * t, pz - bz * t];
    const d = qx * qx + qy * qy + qz * qz;
    if (d < best) {
      best = d;
      along = c.run[i] + t * (c.run[i + 1] - c.run[i]);
      dy = qy;
      side = (qx * bz - qz * bx) / (hypot(bx, bz) + 1e-9);
    }
  }
  const d = sqrt(best) - r;
  return twist ? d - r * 0.22 * sin(along * twist + 2 * atan2(dy, side)) : d;
};

// ---- Cloths, cords ---------------------------------------------------------------------------------
/** The gutko cloth round the neck: folds lying in a V on the chest. */
const scarf = [
  [0.062, 1.318, 0.013], [0.078, 1.288, 0.012], [0.094, 1.254, 0.0125],
].map(([w, low, r], i) => ({
  r,
  c: curve([[0, 1.392 - i * 0.008, -0.062 - i * 0.008], [w * 0.95, 1.384 - i * 0.006, -0.036], [w * 1.12, 1.362, 0.012], [w * 0.78, (1.36 + low) / 2, 0.071 + i * 0.004], [0.004, low, 0.094 + i * 0.002], [-w * 0.78, (1.36 + low) / 2, 0.071 + i * 0.004], [-w * 1.12, 1.362, 0.012], [-w * 0.95, 1.384 - i * 0.006, -0.036]], true),
}));
const scarfEnds = [curve([[-0.07, 1.375, -0.066], [-0.088, 1.33, -0.088], [-0.08, 1.27, -0.09]]), curve([[-0.066, 1.375, -0.066], [-0.06, 1.32, -0.092], [-0.052, 1.25, -0.092]])];
const belt = [0.962, 0.938].map((y, i) =>
  curve(Array.from({ length: 12 }, (_, k) => {
    const a = (k / 12) * PI * 2;
    return [cos(a) * (0.123 + i * 0.004), y - 0.006 * sin(a), sin(a) * (0.094 + i * 0.004) + 0.002];
  }), true, 5));
const beltEnds = [
  curve([[0.07, 0.95, 0.086], [0.082, 0.9, 0.106], [0.078, 0.84, 0.112], [0.084, 0.79, 0.112]]),
  curve([[0.082, 0.95, 0.08], [0.1, 0.91, 0.098], [0.1, 0.86, 0.104], [0.108, 0.825, 0.1]]),
];
const hipFold = curve([[0.085, 0.93, 0.085], [0.102, 0.86, 0.092], [0.108, 0.76, 0.092], [0.104, 0.64, 0.088], [0.1, 0.56, 0.08]]);
const kamandalHandle = curve([[0.172, 0.645, 0.04], [0.178, 0.715, 0.04], [0.216, 0.768, 0.04], [0.254, 0.715, 0.04], [0.26, 0.645, 0.04]]);
const spout = curve([[0.245, 0.6, 0.075], [0.262, 0.62, 0.105], [0.268, 0.655, 0.118]]);

// ---- Forms ------------------------------------------------------------------------------------------
const HAIR = 1;
function head(x, y, z) {
  const s = abs(x);
  let d = ellipsoid(x, y, z, 0, 1.574, -0.006, 0.0845, 0.108, 0.1);
  d = smin(d, ellipsoid(x, y, z, 0, 1.512, 0.024, 0.0635, 0.068, 0.067), 0.05); // a soft oval face
  d = smin(d, limb(s, y, z, [0.05, 1.503, 0.012], [0.012, 1.4625, 0.066], 0.02, 0.019), 0.03);
  d = smin(d, ellipsoid(x, y, z, 0, 1.4575, 0.0765, 0.0165, 0.0125, 0.0115), 0.02); // chin
  d = smin(d, ellipsoid(s, y, z, 0.04, 1.523, 0.0635, 0.025, 0.022, 0.0195), 0.034); // cheeks
  // Eyes: a soft hollow, the ball of the eye under full lids
  d = smax(d, -ellipsoid(s, y, z, 0.034, 1.5615, 0.108, 0.025, 0.0115, 0.0125), 0.026);
  const eyeY = 1.5595;
  let lids = ellipsoid(s, y, z, 0.0335, eyeY + 0.001, 0.0772, 0.0215, 0.0152, 0.0165);
  const u = (s - 0.034) / 0.0182;
  const upper = eyeY + 0.0062 * (1 - u * u) + 0.0012 * u;
  const lower = eyeY - 0.0044 * (1 - u * u) + 0.0012 * u;
  lids = smax(lids, -max(y - upper, lower - y, abs(u) * 0.0182 - 0.0182, 0.074 - z), 0.0016);
  d = smin(d, lids, 0.006);
  // High, calm brows, a straight nose and a gentle smile
  d = smin(d, limb(s, y, z, [0.016, 1.5905, 0.0895], [0.036, 1.5965, 0.083], 0.0022, 0.0034), 0.014);
  d = smin(d, limb(s, y, z, [0.036, 1.5965, 0.083], [0.058, 1.588, 0.0645], 0.0034, 0.002), 0.014);
  d = smin(d, limb(x, y, z, [0, 1.582, 0.089], [0, 1.5285, 0.1095], 0.0052, 0.0076), 0.013);
  d = smin(d, ellipsoid(s, y, z, 0.0098, 1.5232, 0.0985, 0.0068, 0.0056, 0.0085), 0.005);
  d = smax(d, -ellipsoid(s, y, z, 0.0058, 1.5165, 0.103, 0.0028, 0.0026, 0.0045), 0.003);
  d = smax(d, -limb(x, y, z, [0, 1.513, 0.099], [0, 1.506, 0.099], 0.0018, 0.0024), 0.006);
  d = smin(d, limb(s, y, z, [0.0035, 1.5, 0.0915], [0.0285, 1.4992, 0.0785], 0.0054, 0.0022), 0.0035);
  d = smin(d, limb(s, y, z, [0, 1.4885, 0.0905], [0.022, 1.4945, 0.081], 0.0068, 0.003), 0.0035);
  d = smax(d, -limb(s, y, z, [0, 1.495, 0.099], [0.031, 1.5005, 0.0815], 0.0014, 0.0014), 0.003);
  // Ears
  let ear = ellipsoid(s, y, z, 0.0885, 1.547, -0.006, 0.0085, 0.031, 0.0185);
  ear = smax(ear, -ellipsoid(s, y, z, 0.0985, 1.551, -0.002, 0.0085, 0.019, 0.0105), 0.006);
  ear = smin(ear, ellipsoid(s, y, z, 0.087, 1.5155, 0.001, 0.0065, 0.0095, 0.0075), 0.008);
  return smin(d, ear, 0.008);
}
function hair(x, y, z) {
  const round = atan2(x, z + 0.012);
  const rise = y - 1.6;
  let d = ellipsoid(x, y, z, 0, 1.598, -0.014, 0.0955, 0.1, 0.1105);
  d = smin(d, ellipsoid(x, y, z, 0, 1.53, -0.05, 0.072, 0.07, 0.066), 0.05);
  // The hairline: high over the brow, round the temples and behind the ears
  const line = 0.62 * (y - 1.6465) - 0.78 * (z - 0.071) - 0.55 * max(0, abs(x) - 0.03) + 5 * max(0, abs(x) - 0.03) ** 2;
  d = smax(d, -line, 0.012);
  d = smax(d, -ellipsoid(abs(x), y, z, 0.103, 1.543, 0.004, 0.026, 0.037, 0.03), 0.01);
  // Combed up and back from the brow to the knot
  const strands = 0.0011 * sin(round * 46 + rise * 30 * sin(round)) + 0.0008 * sin(round * 21 - rise * 34);
  d += strands * step(1.722, 1.69, y) * step(0.0, 0.02, line);
  // The coil and the full, pointed knot
  const coil = atan2(x, z + 0.008);
  const ring = hypot(hypot(x, z + 0.008) - 0.0475, (y - 1.7035 - 0.004 * sin(coil)) * 1.08);
  d = smin(d, ring - 0.021 - 0.0011 * sin(coil * 9 + atan2(y - 1.7035, hypot(x, z) - 0.0475) * 2), 0.01);
  const up = clamp((y - 1.712) / 0.085, 0, 1);
  const knot = limb(x, y, z, [0, 1.712, -0.008], [0, 1.795, -0.008], 0.044, 0.0055) - 0.0045 * sin(up * PI);
  return smin(d, knot - 0.0011 * sin(coil * 7 + up * 9), 0.008);
}

/** A hand laid across the chest: fingers together, gently curled, the thumb lying over them. */
function rightHand(x, y, z) {
  let d = ellipsoid(x, y, z, -0.066, 1.168, 0.176, 0.031, 0.029, 0.0165);
  const f = [[1.194, 0], [1.177, 0.004], [1.16, 0.003], [1.145, -0.002]];
  f.forEach(([fy, out], i) => {
    const len = [0.9, 1, 0.95, 0.78][i];
    const a = [-0.045, fy - 0.003, 0.181 + out];
    const b = [-0.045 + 0.036 * len, fy + 0.004, 0.1895 + out];
    const c = [-0.045 + 0.056 * len, fy + 0.003, 0.176 + out];
    const e = [-0.045 + 0.05 * len, fy + 0.001, 0.157 + out];
    const finger = min(limb(x, y, z, a, b, 0.0088, 0.0082), limb(x, y, z, b, c, 0.0082, 0.0076), limb(x, y, z, c, e, 0.0076, 0.0068));
    d = smin(d, finger, 0.0045);
  });
  const thumb = min(limb(x, y, z, [-0.08, 1.188, 0.18], [-0.055, 1.212, 0.187], 0.0115, 0.0092), limb(x, y, z, [-0.055, 1.212, 0.187], [-0.028, 1.2165, 0.184], 0.0092, 0.0072));
  return smin(d, thumb, 0.008);
}
/** The left hand, closed round the handle of the kamandal. */
function leftHand(x, y, z) {
  let d = ellipsoid(x, y, z, 0.222, 0.806, 0.03, 0.02, 0.036, 0.029);
  for (let i = 0; i < 4; i++) {
    const fz = 0.062 - i * 0.0165;
    const len = [0.9, 1, 1, 0.85][i];
    const a = [0.241, 0.79, fz];
    const b = [0.2395, 0.79 - 0.03 * len, fz + 0.001];
    const c = [0.2165, 0.785 - 0.036 * len, fz + 0.001];
    const e = [0.1995, 0.783 - 0.018 * len, fz];
    d = smin(d, min(limb(x, y, z, a, b, 0.0088, 0.0082), limb(x, y, z, b, c, 0.0082, 0.0078), limb(x, y, z, c, e, 0.0078, 0.007)), 0.0045);
  }
  return smin(d, min(limb(x, y, z, [0.214, 0.82, 0.056], [0.204, 0.787, 0.074], 0.0105, 0.009), limb(x, y, z, [0.204, 0.787, 0.074], [0.21, 0.762, 0.072], 0.009, 0.0072)), 0.007);
}

function body(x, y, z) {
  const s = abs(x);
  // Slender young yogi: ribs, a drawn-in waist, collar bones
  let d = ellipsoid(x, y, z, 0, 1.232, -0.006, 0.128, 0.132, 0.08);
  d = smin(d, ellipsoid(x, y, z, 0, 1.075, -0.002, 0.094, 0.13, 0.065), 0.07);
  d = smin(d, ellipsoid(x, y, z, 0, 0.945, -0.002, 0.116, 0.075, 0.084), 0.06);
  d = smin(d, ellipsoid(s, y, z, 0.054, 1.25, 0.049, 0.06, 0.042, 0.022), 0.05);
  d = smin(d, limb(s, y, z, [0.012, 1.337, 0.052], [0.142, 1.352, 0.0], 0.0085, 0.0085), 0.024);
  d = smin(d, ellipsoid(s, y, z, 0.07, 1.33, -0.035, 0.085, 0.045, 0.035), 0.05); // shoulders behind
  if (y < 1.2 && y > 1.06 && z > 0) d += 0.0008 * sin((y + s * 0.35) * 150) * step(0.02, 0.06, s) * step(1.2, 1.17, y) * step(1.06, 1.09, y);
  d = smax(d, -limb(x, y, z, [0, 1.2, 0.092], [0, 1.03, 0.076], 0.004, 0.003), 0.022);
  d = smax(d, -ellipsoid(x, y, z, 0, 1.022, 0.0675, 0.005, 0.007, 0.007), 0.009);
  d = smin(d, limb(x, y, z, [0, 1.32, -0.02], [0, 1.47, -0.002], 0.043, 0.04), 0.035); // neck
  d = smin(d, limb(s, y, z, [0.022, 1.345, 0.05], [0.05, 1.45, -0.008], 0.005, 0.007), 0.03);
  // Shoulders and arms
  d = smin(d, ellipsoid(s, y, z, 0.158, 1.313, -0.008, 0.044, 0.05, 0.046), 0.045);
  const right = smin(smin(limb(x, y, z, [-0.17, 1.31, -0.006], [-0.214, 1.095, 0.012], 0.039, 0.029), limb(x, y, z, [-0.176, 1.25, 0.012], [-0.196, 1.17, 0.02], 0.026, 0.024), 0.02), smin(limb(x, y, z, [-0.214, 1.09, 0.012], [-0.17, 1.116, 0.09], 0.029, 0.0285), limb(x, y, z, [-0.17, 1.116, 0.09], [-0.093, 1.16, 0.169], 0.0285, 0.0185), 0.02), 0.022);
  const left = smin(smin(limb(x, y, z, [0.17, 1.31, -0.006], [0.206, 1.08, -0.018], 0.039, 0.0285), limb(x, y, z, [0.178, 1.25, 0.004], [0.194, 1.17, 0.002], 0.026, 0.024), 0.02), smin(limb(x, y, z, [0.206, 1.085, -0.018], [0.217, 0.99, 0.004], 0.0285, 0.0275), limb(x, y, z, [0.217, 0.99, 0.004], [0.222, 0.845, 0.028], 0.0275, 0.018), 0.02), 0.022);
  d = smin(d, right, 0.02);
  d = smin(d, left, 0.02);
  d = smin(d, rightHand(x, y, z), 0.012);
  d = smin(d, leftHand(x, y, z), 0.012);
  return d;
}
/** Shins and bare feet: He is walking, His right foot a step ahead. */
function legs(x, y, z) {
  let d = 1e9;
  for (const [side, fwd, out] of [[-1, 0.055, 0.074], [1, -0.045, 0.07]]) {
    const c = side * out;
    let leg = limb(x, y, z, [c, 0.6, fwd * 0.55 + 0.012], [c, 0.47, fwd * 0.75 + 0.014], 0.056, 0.043);
    leg = smin(leg, ellipsoid(x, y, z, c, 0.475, fwd * 0.75 + 0.034, 0.025, 0.034, 0.02), 0.04);
    leg = smin(leg, limb(x, y, z, [c, 0.45, fwd * 0.8 + 0.006], [c, 0.1, fwd], 0.039, 0.0235), 0.03);
    leg = smin(leg, ellipsoid(x, y, z, c, 0.345, fwd * 0.85 - 0.017, 0.035, 0.095, 0.031), 0.045);
    leg = smin(leg, ellipsoid(x, y, z, c, 0.085, fwd, 0.029, 0.016, 0.02), 0.026);
    const toeOut = side * 0.02;
    leg = smin(leg, limb(x, y, z, [c, 0.034, fwd - 0.034], [c, 0.058, fwd + 0.012], 0.0265, 0.028), 0.03);
    leg = smin(leg, limb(x, y, z, [c, 0.056, fwd + 0.014], [c + toeOut * 0.7, 0.026, fwd + 0.095], 0.028, 0.0185), 0.02);
    leg = smin(leg, ellipsoid(x, y, z, c + toeOut * 0.7, 0.024, fwd + 0.092, 0.036, 0.0165, 0.026), 0.018);
    for (let t = 0; t < 5; t++) {
      const tx = c + toeOut * 0.8 + side * (-0.025 + t * 0.0128);
      const tz = fwd + 0.127 - t * t * 0.0021;
      leg = smin(leg, limb(x, y, z, [tx, 0.02, tz - 0.026], [tx, 0.0155, tz], t ? 0.0074 : 0.0105, t ? 0.0072 : 0.0105), 0.005);
    }
    d = min(d, leg);
  }
  return max(d, 0.004 - y);
}
function cloth(x, y, z) {
  let d = ellipsoid(x, y, z, 0, 0.9, 0.002, 0.125, 0.09, 0.093);
  const swing = clamp((0.9 - y) / 0.4, 0, 1);
  const leg = smin(
    limb(x, y, z, [-0.055, 0.88, 0.004], [-0.076, 0.47, 0.046], 0.087, 0.074),
    limb(x, y, z, [0.055, 0.88, 0], [0.072, 0.47, -0.026], 0.087, 0.074), 0.075);
  d = smin(d, leg, 0.04);
  // Folds drawn from the knot on His left hip, across and down
  const [kx, ky] = [0.125, 1.0];
  const a = atan2(x - kx, ky - y);
  const reach = hypot(x - kx, y - ky);
  const wave = sin(a * 17 + 2.2 * sin(reach * 9));
  const front = step(-0.05, 0.02, z);
  d -= 0.0085 * (1 - sqrt(wave * wave + 0.05)) * front * step(0.05, 0.2, reach) - 0.002 * front;
  d -= (1 - front) * 0.003 * sin(x * 95 + y * 14);
  d = smin(d, cord(x, y, z, hipFold, 0.013 + 0.004 * sin(y * 40)), 0.014);
  const hem = y - (0.505 + 0.02 * sin(x * 16 + 0.6) - 0.012 * swing * sin(x * 60));
  d = smax(d, -hem, 0.008);
  return d;
}
function kamandal(x, y, z) {
  const [cx, cz] = [0.216, 0.04];
  const r = hypot(x - cx, z - cz);
  let d = ellipsoid(x, y, z, cx, 0.585, cz, 0.056, 0.047, 0.056);
  d = smin(d, max(abs(y - 0.632) - 0.014, r - 0.031), 0.014);
  d = smin(d, hypot(r - 0.036, y - 0.647) - 0.0055, 0.004);
  d = smin(d, hypot(r - 0.0555, y - 0.588) - 0.0035, 0.003);
  d = smin(d, ellipsoid(x, y, z, cx, 0.537, cz, 0.038, 0.009, 0.038), 0.01);
  d = smin(d, cord(x, y, z, kamandalHandle, 0.0062), 0.004);
  return smin(d, cord(x, y, z, spout, 0.0085), 0.006);
}

/** Everything together. `part` gets HAIR where the hair is on top. */
function field(x, y, z, part) {
  let d = 1e9;
  if (y > 1.36) {
    const f = head(x, y, z);
    const h = hair(x, y, z);
    if (part) part.v = h < f ? HAIR : 0;
    d = smin(f, h, 0.003);
  }
  if (y < 1.52) d = smin(d, body(x, y, z), y > 1.4 ? 0.016 : 0.012);
  if (y < 0.68) d = min(d, legs(x, y, z));
  if (y > 0.42 && y < 1.02) d = smin(d, cloth(x, y, z), 0.01);
  if (y > 0.7 && y < 1.02) {
    for (const b of belt) d = smin(d, cord(x, y, z, b, 0.0118, 250), 0.007);
    for (const e of beltEnds) d = smin(d, cord(x, y, z, e, 0.0078, 300), 0.007);
    d = smin(d, ellipsoid(x, y, z, 0.076, 0.952, 0.092, 0.02, 0.017, 0.014), 0.004);
  }
  if (y > 1.18 && y < 1.45) {
    for (const { c, r } of scarf) d = smin(d, cord(x, y, z, c, r), 0.014);
    for (const e of scarfEnds) d = smin(d, cord(x, y, z, e, 0.0125), 0.009);
    d = smin(d, ellipsoid(x, y, z, -0.069, 1.382, -0.066, 0.019, 0.017, 0.016), 0.006);
  }
  if (y > 0.5 && y < 0.82) d = min(d, kamandal(x, y, z));
  return d;
}

// ---- Turning the forms into a mesh (surface nets) ------------------------------------------------------
const inside = (b, x, y, z, m) => x > b[0] + m && x < b[3] - m && y > b[1] + m && y < b[4] - m && z > b[2] + m && z < b[5] - m;
function mesh(box, h, skip, overlap) {
  const n = [0, 1, 2].map((k) => Math.ceil((box[k + 3] - box[k]) / h) + 1);
  const at = (i, j, k) => i + n[0] * (j + n[1] * k);
  const v = new Float32Array(n[0] * n[1] * n[2]);
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) v[at(i, j, k)] = field(box[0] + i * h, box[1] + j * h, box[2] + k * h);
  const id = new Int32Array(v.length).fill(-1);
  const pos = [];
  for (let k = 0; k + 1 < n[2]; k++) for (let j = 0; j + 1 < n[1]; j++) for (let i = 0; i + 1 < n[0]; i++) {
    const [cx, cy, cz] = [box[0] + (i + 0.5) * h, box[1] + (j + 0.5) * h, box[2] + (k + 0.5) * h];
    if (skip.some((b) => inside(b, cx, cy, cz, overlap))) continue;
    let [sx, sy, sz, c] = [0, 0, 0, 0];
    for (let e = 0; e < 12; e++) {
      const ax = e >> 2;
      const [u, w] = [e & 1, (e >> 1) & 1];
      const a = ax === 0 ? [0, u, w] : ax === 1 ? [u, 0, w] : [u, w, 0];
      const b = [...a];
      b[ax] = 1;
      const [va, vb] = [v[at(i + a[0], j + a[1], k + a[2])], v[at(i + b[0], j + b[1], k + b[2])]];
      if (va < 0 === vb < 0) continue;
      const t = va / (va - vb);
      sx += a[0] + (b[0] - a[0]) * t;
      sy += a[1] + (b[1] - a[1]) * t;
      sz += a[2] + (b[2] - a[2]) * t;
      c++;
    }
    if (!c) continue;
    id[at(i, j, k)] = pos.length / 3;
    pos.push(box[0] + (i + sx / c) * h, box[1] + (j + sy / c) * h, box[2] + (k + sz / c) * h);
  }
  const index = [];
  for (let k = 1; k + 1 < n[2]; k++) for (let j = 1; j + 1 < n[1]; j++) for (let i = 1; i + 1 < n[0]; i++) {
    const a = v[at(i, j, k)] < 0;
    for (const [di, dj, dk, q] of [
      [1, 0, 0, [at(i, j - 1, k - 1), at(i, j, k - 1), at(i, j, k), at(i, j - 1, k)]],
      [0, 1, 0, [at(i - 1, j, k - 1), at(i - 1, j, k), at(i, j, k), at(i, j, k - 1)]],
      [0, 0, 1, [at(i - 1, j - 1, k), at(i, j - 1, k), at(i, j, k), at(i - 1, j, k)]],
    ]) {
      if (a === v[at(i + di, j + dj, k + dk)] < 0) continue;
      const p = q.map((c) => id[c]);
      if (p.some((c) => c < 0)) continue;
      if (a) index.push(p[0], p[1], p[2], p[0], p[2], p[3]);
      else index.push(p[0], p[2], p[1], p[0], p[3], p[2]);
    }
  }
  return { pos, index };
}

const FACE = [-0.13, 1.4, -0.16, 0.13, 1.83, 0.14];
const RIGHT = [-0.12, 1.11, 0.13, 0.03, 1.24, 0.21];
const NECK = [-0.1, 1.23, 0.045, 0.1, 1.41, 0.13];
const LEFT = [0.15, 0.51, -0.03, 0.285, 0.85, 0.135];
const parts = [mesh([-0.29, -0.01, -0.17, 0.3, 1.43, 0.22], 0.007, [FACE, RIGHT, LEFT, NECK], 0.013), mesh(FACE, 0.0033, [], 0), mesh(RIGHT, 0.0036, [], 0), mesh(NECK, 0.0042, [], 0), mesh(LEFT, 0.0042, [], 0)];

// Exact normals, and how open to the light each point is (dark in the folds)
const LO = [-0.3, -0.02, -0.18];
const SIZE = 1.9;
const chunks = [];
const head8 = new Uint32Array(1 + parts.length * 2);
head8[0] = parts.length;
let total = 0;
parts.forEach(({ pos, index }, p) => {
  const n = pos.length / 3;
  if (n > 65535) throw new Error("part too large");
  const q = new Uint16Array(n * 3);
  const nor = new Int8Array(n * 3);
  const shade = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const [x, y, z] = pos.slice(i * 3, i * 3 + 3);
    const e = p ? 0.0012 : 0.003;
    const g = [field(x + e, y, z) - field(x - e, y, z), field(x, y + e, z) - field(x, y - e, z), field(x, y, z + e) - field(x, y, z - e)];
    const l = hypot(...g) || 1;
    for (let k = 0; k < 3; k++) {
      q[i * 3 + k] = Math.round(((pos[i * 3 + k] - LO[k]) / SIZE) * 65535);
      nor[i * 3 + k] = Math.round((g[k] / l) * 127);
    }
    // His young face stays clear: its lower half is turned a little to the light, with hardly any shadow
    const face = step(1.435, 1.465, y) * step(1.55, 1.52, y) * step(0.02, 0.055, z);
    if (face > 0 && g[1] < 0) {
      const up = [g[0] / l, (g[1] / l) * (1 - 0.72 * face), g[2] / l];
      const m = hypot(...up);
      for (let k = 0; k < 3; k++) nor[i * 3 + k] = Math.round((up[k] / m) * 127);
    }
    let dark = 0;
    for (const [r, w] of [[0.004, 0.5], [0.01, 0.34], [0.022, 0.2], [0.05, 0.12]]) dark += w * clamp(1 - field(x + (g[0] / l) * r, y + (g[1] / l) * r, z + (g[2] / l) * r) / r, 0, 1);
    const part = { v: 0 };
    field(x, y, z, part);
    shade[i] = Math.round(255 * clamp(1 - dark * 0.95 * (1 - 0.72 * face), 0.12, 1) * (part.v === HAIR ? 0.86 : 1));
  }
  const idx = new Uint16Array(index);
  head8[1 + p * 2] = n;
  head8[2 + p * 2] = idx.length;
  for (const a of [q, nor, shade, idx]) {
    const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength);
    chunks.push(b, Buffer.alloc((4 - (b.length % 4)) % 4));
  }
  total += n;
});
mkdirSync(new URL("../public/models/", import.meta.url), { recursive: true });
const out = Buffer.concat([Buffer.from(head8.buffer), ...chunks]);
writeFileSync(new URL("../public/models/nilkanth-varni.bin", import.meta.url), out);
console.log(`${total} points, ${Math.round(out.length / 1024)} KB`);
