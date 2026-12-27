import * as THREE from "three";

/**
 * A sculpted human head. The surface is one formula, so brows, lips, tilak and beard can be laid
 * exactly on it. Origin is the middle of the head, facing +z; the skull is about 0.19 wide.
 */
export interface FaceLook {
  skin: number;
  hair: number;
  /** Softer brow and jaw, fuller lips, kajal */
  soft: boolean;
  child: boolean;
  old: boolean;
  /** 0 none, 1 shaved shadow, 2 full beard, 3 a few days' white growth */
  beard: 0 | 1 | 2 | 3;
  moustache: boolean;
  /** Colour of a shaved scalp; leave out to grow hair on it */
  scalp?: number;
  /** How far the hair stands off the head */
  hairThick?: number;
  /** -1..1, small differences from person to person */
  vary: [number, number, number];
}

const W = 0.085;
const H = 0.114;
const D = 0.104;
const bell = (v: number, s: number) => {
  const q = (v / s) * (v / s);
  return q > 9 ? 0 : Math.exp(-q);
};
const step = THREE.MathUtils.smoothstep;

type Surface = (dx: number, dy: number, dz: number, out: THREE.Vector3) => THREE.Vector3;

function sculpt(o: FaceLook): Surface {
  const [wide, nose, full] = o.vary;
  const jaw = (o.soft ? 0.4 : 0.29) - (o.child ? 0.12 : 0) - wide * 0.04;
  const noseOut = (o.child ? 0.013 : o.soft ? 0.018 : 0.0215) + nose * 0.002;
  return (dx, dy, dz, out) => {
    const y = dy * H;
    let x = dx * W;
    let z = dz * D;
    if (dy < 0) {
      // Below the ears the skull becomes cheeks, jaw and chin instead of closing like an egg
      const t = -dy;
      const k = Math.min(1.3, Math.sqrt((1 - Math.min(0.999, t ** 2.9)) / (1 - Math.min(0.999, t * t))));
      x *= k * (1 - jaw * t ** 1.5);
      z *= dz > 0 ? k * (1 - 0.1 * t * t) : 1 - 0.12 * t;
    }
    if (dz > 0) {
      const f = step(dz, 0, 0.45);
      const ax = Math.abs(x);
      const eye = bell(ax - 0.032, 0.0165) * bell(y - 0.012, 0.0125);
      const ridge = step(-y, -0.03, 0.02) * (1 - step(-y, 0.0205, 0.034)); // from the bridge to the tip
      z +=
        f *
        (-0.0105 * eye +
          (o.soft || o.child ? 0.0015 : 0.004) * bell(ax - 0.028, 0.022) * bell(y - 0.036, 0.009) +
          noseOut * ridge * bell(x, 0.0075 + 0.0045 * step(-y, -0.005, 0.02)) +
          0.0085 * bell(ax - 0.0125, 0.0055) * bell(y + 0.0235, 0.0075) +
          (0.004 + full * 0.002 + (o.child ? 0.003 : 0)) * bell(ax - 0.046, 0.021) * bell(y + 0.022, 0.02) +
          0.0055 * bell(x, 0.026) * bell(y + 0.052, 0.015) -
          0.003 * bell(x, 0.018) * bell(y + 0.07, 0.006) +
          (o.soft || o.child ? 0.01 : 0.015) * bell(x, 0.022) * bell(y + 0.09, 0.016) -
          (o.old ? 0.0035 * bell(ax - 0.03 - (-0.02 - y) * 0.35, 0.004) * bell(y + 0.038, 0.014) : 0));
    }
    return out.set(x, y, z);
  };
}

const MEN_LINE = [[0, 0.081], [0.5, 0.079], [0.8, 0.067], [1.05, 0.05], [1.25, 0.018], [1.38, -0.02], [1.5, -0.016], [1.62, 0.016], [1.85, -0.03], [2.2, -0.068], [3.15, -0.078]];
const SOFT_LINE = [[0, 0.08], [0.4, 0.071], [0.8, 0.051], [1.1, 0.02], [1.35, -0.014], [1.7, -0.03], [2.2, -0.068], [3.15, -0.078]];
/** Height of the edge of the hair, going round from the forehead (0) to the nape (PI). */
function hairline(phi: number, soft: boolean): number {
  const line = soft ? SOFT_LINE : MEN_LINE;
  const i = Math.min(line.length - 2, Math.max(0, line.findIndex(([a]) => a > phi) - 1));
  return THREE.MathUtils.lerp(line[i][1], line[i + 1][1], THREE.MathUtils.clamp((phi - line[i][0]) / (line[i + 1][0] - line[i][0]), 0, 1));
}

/** Collects coloured triangles for one head. */
class Clay {
  pos: number[] = [];
  col: number[] = [];
  idx: number[] = [];

  /** A grid of points; `at` fills the position and returns the colour. */
  grid(nu: number, nv: number, at: (u: number, v: number, p: THREE.Vector3) => THREE.Color): this {
    const p = new THREE.Vector3();
    const base = this.pos.length / 3;
    for (let i = 0; i <= nv; i++) {
      for (let j = 0; j <= nu; j++) {
        const c = at(j / nu, i / nv, p);
        this.pos.push(p.x, p.y, p.z);
        this.col.push(c.r, c.g, c.b);
      }
    }
    for (let i = 0; i < nv; i++) {
      for (let j = 0; j < nu; j++) {
        const a = base + i * (nu + 1) + j;
        const b = a + nu + 1;
        this.idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
    return this;
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((this.pos.length / 3) * 2), 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    return g;
  }
}

export interface Face3D {
  geometry: THREE.BufferGeometry;
  /** Depth of the face at a point, for tilak, glasses and so on */
  depth: (x: number, y: number) => number;
  eye: { x: number; y: number; z: number };
}

export function sculptFace(o: FaceLook, low = false): Face3D {
  const surface = sculpt(o);
  const tmp = new THREE.Vector3();
  /** Finds the front of the face above (x, y). */
  const depth = (x: number, y: number) => {
    const dy = THREE.MathUtils.clamp(y / H, -0.97, 0.97);
    const ring = Math.sqrt(1 - dy * dy);
    // Across the head the surface is only stretched, so one look gives the scale
    surface(ring * 0.5, dy, ring * 0.5, tmp);
    const dx = THREE.MathUtils.clamp((x * ring * 0.5) / (tmp.x || 1), -ring, ring);
    return surface(dx, dy, Math.sqrt(ring * ring - dx * dx), tmp).z;
  };

  const skin = new THREE.Color(o.skin);
  const hair = new THREE.Color(o.hair);
  const scalp = o.scalp === undefined ? null : new THREE.Color(o.scalp);
  const blush = skin.clone().multiply(new THREE.Color(1.03, 0.84, 0.8));
  const shade = skin.clone().multiplyScalar(0.72);
  const lip = skin.clone().lerp(new THREE.Color(o.soft ? 0xb0404a : 0x9a4a44), o.soft ? 0.6 : 0.5);
  const line = lip.clone().multiplyScalar(0.42);
  const white = new THREE.Color(0xf3eee6);
  const iris = new THREE.Color(0x4a2814);
  const pupil = new THREE.Color(0x0c0706);
  const brow = o.old ? hair.clone() : new THREE.Color(0x1c1410);
  const c = new THREE.Color();
  const clay = new Clay();

  // ---- skull and face: points gather round the features
  const [nu, nv] = low ? [14, 10] : [42, 30];
  const rnd = (x: number, y: number) => Math.abs(Math.sin(x * 9137 + y * 5711) * 43758.5) % 1;
  clay.grid(nu, nv, (u, v, p) => {
    const a = (u * 2 - 1) * Math.PI;
    const phi = low ? a : a - 0.66 * Math.sin(a);
    const w = v * Math.PI * 2;
    const theta = Math.PI - (low ? v * Math.PI : (w + 0.42 * Math.sin(w - 0.25) + 0.42 * Math.sin(0.25)) / 2);
    const dy = Math.cos(theta);
    const ring = Math.sin(theta);
    surface(Math.sin(phi) * ring, dy, Math.cos(phi) * ring, p);
    const ax = Math.abs(p.x);
    c.copy(skin);
    if (p.z > 0) {
      c.lerp(blush, 0.6 * bell(ax - 0.046, 0.02) * bell(p.y + 0.022, 0.018) + 0.35 * bell(p.x, 0.012) * bell(p.y + 0.02, 0.012));
      c.lerp(shade, 0.42 * bell(ax - 0.032, 0.018) * bell(p.y - 0.012, 0.013) + 0.35 * bell(ax - 0.018, 0.004) * bell(p.y + 0.027, 0.006) + 0.3 * bell(p.x, 0.02) * bell(p.y + 0.071, 0.006));
      if (o.beard) {
        const jawline = step(-p.y, 0.012 + 0.028 * (1 - step(ax, 0.03, 0.062)), 0.05) * (1 - bell(p.x, 0.027) * bell(p.y + 0.054, 0.0115));
        const round = Math.max(jawline, step(ax, 0.07, 0.083) * step(-p.y, -0.02, 0.0));
        if (o.beard === 1) c.lerp(shade, round * 0.4);
        else {
          c.lerp(hair, round * (o.beard === 3 ? 0.45 + 0.2 * rnd(p.x, p.y) : 0.86 + 0.14 * rnd(p.x, p.y)));
          p.multiplyScalar(1 + round * (o.beard === 3 ? 0.012 : 0.05 + 0.03 * rnd(p.y, p.x)));
        }
      }
    }
    if (p.y < -0.085) c.multiplyScalar(0.86);
    if (scalp) {
      const line = hairline(Math.abs(phi), false);
      c.lerp(scalp, step(p.y, line - 0.004, line + 0.008));
    }
    return c;
  });

  // ---- hair, grown from the hairline up to the crown
  if (!scalp) {
    const thick = o.hairThick ?? 0.009;
    clay.grid(low ? 12 : 56, low ? 3 : 9, (u, v, p) => {
      const phi = (u * 2 - 1) * Math.PI;
      const edge = Math.acos(THREE.MathUtils.clamp(hairline(Math.abs(phi), o.soft) / H, -0.95, 0.95));
      const theta = edge * (1 - v);
      surface(Math.sin(phi) * Math.sin(theta), Math.cos(theta), Math.cos(phi) * Math.sin(theta), p);
      const strand = rnd(Math.abs(u - 0.5) * 3, 0.3);
      const off = 0.0006 + thick * Math.min(1, v * 3.4) ** 0.55 * (0.94 + 0.12 * strand);
      const l = p.length() || 1;
      p.multiplyScalar(1 + off / l);
      // combed back from a parting in the middle
      if (o.soft) p.y -= 0.0035 * bell(p.x, 0.006) * step(p.z, -0.02, 0.02);
      return c.copy(hair).multiplyScalar(0.8 + 0.75 * strand * (1 - v * 0.5));
    });
    if (o.soft && !low) {
      clay.grid(1, 8, (u, v, p) => {
        const theta = THREE.MathUtils.lerp(Math.acos(0.081 / H), 0.05, v);
        surface(0, Math.cos(theta), Math.sin(theta), p);
        p.multiplyScalar(1 + (thick * Math.min(1, v * 3.4) ** 0.55 + 0.001) / p.length());
        p.y -= 0.0028;
        p.x = (u * 2 - 1) * 0.0011;
        return c.copy(shade);
      });
    }
  }

  const at = (p: THREE.Vector3, x: number, y: number, lift: number) => p.set(x, y, depth(x, y) + lift);
  const eyeAt = { x: o.child ? 0.033 : 0.0318, y: 0.011, z: 0 };
  const R = o.child ? 0.0152 : o.soft ? 0.0146 : 0.014;
  eyeAt.z = depth(eyeAt.x, eyeAt.y) - R * 0.5;
  const fine = low ? 1 : 2;

  // ---- eyes
  for (const s of [-1, 1]) {
    const yaw = s * 0.16;
    const place = (p: THREE.Vector3, x: number, y: number, z: number) =>
      p.set(s * eyeAt.x + x * Math.cos(yaw) + z * Math.sin(yaw), eyeAt.y + y, eyeAt.z - x * Math.sin(yaw) + z * Math.cos(yaw));
    // rings from the pupil outwards; the doubled ones keep the iris edge sharp
    const rings: Array<[number, THREE.Color]> = [[0, pupil], [0.2, pupil], [0.21, iris], [0.5, iris], [0.53, pupil], [0.56, white], [1.2, white]];
    clay.grid(low ? 6 : 14, rings.length - 1, (u, v, p) => {
      const [r, tint] = rings[Math.round(v * (rings.length - 1))];
      const a = u * Math.PI * 2;
      place(p, -Math.cos(a) * Math.sin(r) * R, Math.sin(a) * Math.sin(r) * R, Math.cos(r) * R);
      return c.copy(tint);
    });
    if (low) continue;
    // the light in the eye
    clay.grid(6, 1, (u, v, p) => {
      const a = u * Math.PI * 2;
      place(p, 0.0032 - Math.cos(a) * v * 0.0014, 0.0036 + Math.sin(a) * v * 0.0014, R * 1.03);
      return c.setHex(0xffffff);
    });
    // lids: almond shaped, the outer corner a little higher
    for (const top of [1, -1]) {
      const open = top > 0 ? (o.old ? 0.3 : 0.42) : 0.36;
      const lash = o.soft ? 0.0022 : top > 0 ? 0.0013 : 0;
      clay.grid(12, 5, (u, v, p) => {
        const e = (u * 2 - 1) * 1.28;
        const bow = Math.cos(e * (Math.PI / 2 / 1.28));
        const lift = top * open * bow + 0.07 * e * s ; // edge of the lid
        const edge = v === 0;
        const h = edge ? lift : THREE.MathUtils.lerp(lift + (top * lash) / R, top * 1.25, ((v - 0.2) / 0.8) ** 1.2);
        const r = R * (edge ? 1.05 : 1.12);
        // u must run the other way for the lower lid, so that both face outward
        const q = top > 0 ? e : -e;
        const l = top > 0 ? h : THREE.MathUtils.lerp(top * open * bow - 0.07 * e * s, top * 1.25, edge ? 0 : ((v - 0.2) / 0.8) ** 1.2) + (edge ? 0 : (top * lash) / R);
        place(p, Math.sin(q) * Math.cos(l) * r, Math.sin(l) * r, Math.cos(q) * Math.cos(l) * r);
        if (v <= 0.2 && lash) return c.setHex(0x140c09);
        return c.copy(skin).lerp(shade, top > 0 ? 0.35 * (1 - v) + 0.12 : 0.2);
      });
    }
  }

  // ---- brows
  for (const s of [-1, 1]) {
    clay.grid(low ? 2 : 10, fine, (u, v, p) => {
      const t = s > 0 ? u : 1 - u;
      const x = 0.013 + t * (o.soft ? 0.037 : 0.04);
      const thick = (o.soft ? 0.0021 : o.child ? 0.0022 : 0.0036) * (0.55 + 0.6 * Math.sin(Math.min(1, t * 1.25 + 0.2) * Math.PI)) + 0.0003;
      const y = 0.0345 + 0.0052 * Math.sin(Math.min(1, t * 1.05) * Math.PI * 0.92) - 0.0022 * t;
      at(p, s * x, y + (v * 2 - 1) * thick, 0.0004 + 0.0016 * (1 - (v * 2 - 1) ** 2));
      return c.copy(brow).lerp(skin, 0.12);
    });
  }

  // ---- lips, with a small smile
  const half = o.child ? 0.0175 : o.soft ? 0.0205 : 0.0225;
  const corner = (k: number) => -0.0535 + 0.0042 * k * k;
  const plump = (o.soft ? 0.0062 : 0.005) + o.vary[2] * 0.0006;
  for (const top of [1, -1]) {
    clay.grid(low ? 4 : 14, low ? 1 : 3, (u, v, p) => {
      const k = (u * 2 - 1) * top;
      const taper = Math.max(0, 1 - k * k) ** 0.7;
      const cupid = top > 0 ? 1 - 0.28 * bell(k, 0.16) : 1.12;
      const t = 1 - v; // the outer edge is drawn first for the upper lip, so both face forward
      at(p, k * half, corner(k) + top * (1 - t) * plump * taper * cupid, 0.0004 + 0.0036 * Math.sin((low ? 0.5 : t) * Math.PI * 0.9) * taper);
      return c.copy(lip).lerp(skin, v * v * 0.35);
    });
  }
  if (!low) {
    clay.grid(14, 1, (u, v, p) => {
      const k = u * 2 - 1;
      at(p, k * half * 1.06, corner(k) + (v * 2 - 1) * 0.00075 * (1.2 - k * k), 0.0024 * Math.max(0, 1 - k * k) ** 0.7 + 0.0008);
      return c.copy(line);
    });
    // nostrils
    for (const s of [-1, 1]) {
      clay.grid(8, 1, (u, v, p) => {
        const a = u * Math.PI * 2;
        const x = s * 0.0075 - Math.cos(a) * v * 0.0032;
        const y = -0.0288 + Math.sin(a) * v * 0.0016;
        at(p, x, y, 0.0009);
        return c.copy(line).multiplyScalar(0.8);
      });
    }
  }
  if (o.moustache || o.beard === 2) {
    clay.grid(low ? 4 : 18, low ? 1 : 3, (u, v, p) => {
      const k = u * 2 - 1;
      const y = -0.0415 - 0.0085 * k * k;
      const thick = 0.0052 * (1 - Math.abs(k) ** 3) * (1 - 0.35 * bell(k, 0.08)) + 0.0004;
      at(p, k * 0.0285, y + (v * 2 - 1) * thick, 0.0006 + 0.0042 * (1 - (v * 2 - 1) ** 2));
      return c.copy(hair).multiplyScalar(0.85 + 0.3 * rnd(u, v));
    });
  }

  // ---- ears: an outer rim round a hollow
  for (const s of [-1, 1]) {
    clay.grid(low ? 6 : 14, low ? 2 : 5, (u, v, p) => {
      const a = u * Math.PI * 2 * s;
      const r = 1 - v;
      const x = Math.cos(a) * r * 0.0155;
      const y = Math.sin(a) * r * (0.027 + 0.003 * Math.sin(a));
      const rim = 0.011 * Math.sin(Math.min(1, (1 - r) * 3.2 + 0.05) * Math.PI * 0.62) - 0.009 * step(1 - r, 0.38, 0.9);
      p.set(s * (0.081 + rim + x * -0.32), y - 0.004, -0.006 + x - y * 0.18);
      return c.copy(skin).lerp(blush, 0.35).lerp(shade, 0.75 * step(1 - r, 0.4, 0.85));
    });
  }
  return { geometry: clay.build(), depth, eye: eyeAt };
}
