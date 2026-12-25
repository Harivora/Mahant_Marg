// Tools for sculpting: rounded forms that melt into one another (a distance field), and the mesh made from them.

const { min, max, abs, sqrt, hypot, sin, cos, atan2, PI } = Math;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const step = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const smin = (a, b, k) => {
  const h = max(k - abs(a - b), 0) / k;
  return min(a, b) - h * h * k * 0.25;
};
export const smax = (a, b, k) => -smin(-a, -b, k);

export const ellipsoid = (x, y, z, cx, cy, cz, rx, ry, rz) => {
  const [px, py, pz] = [x - cx, y - cy, z - cz];
  const k0 = hypot(px / rx, py / ry, pz / rz);
  const k1 = hypot(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
  return k1 < 1e-9 ? -min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
};
/** A limb: a capsule that goes from radius r1 at a to r2 at b. */
export const limb = (x, y, z, a, b, r1, r2) => {
  const [bx, by, bz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const [px, py, pz] = [x - a[0], y - a[1], z - a[2]];
  const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0, 1);
  return hypot(px - bx * t, py - by * t, pz - bz * t) - (r1 + (r2 - r1) * t);
};
/** Smooth curve through points, as short straight pieces. */
export const curve = (pts, closed, per = 7) => {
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
export const cord = (x, y, z, c, r, twist = 0) => {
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

// ---- Turning the forms into a mesh (surface nets) ------------------------------------------------------
const inside = (b, x, y, z, m) => x > b[0] + m && x < b[3] - m && y > b[1] + m && y < b[4] - m && z > b[2] + m && z < b[5] - m;
/** The surface of `field` inside a box, in cells of size `h`; boxes in `skip` are meshed on their own. */
export function mesh(field, box, h, skip = [], overlap = 0) {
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

