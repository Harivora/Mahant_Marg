import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { MANDAP_TOP, mandapRecess } from "./abhishek3D";
import { canvasTexture } from "./textureStore";

/**
 * The Main Mandir of BAPS Rajkot, laid out from photographs of the real one: a pillared hall that steps
 * forward to its porch under the great ribbed dome, three shikhars close together over the shrines, a
 * separate shrine on each side of the terrace facing inwards, four guru shrines along the back, and the
 * open marble podium with the grand steps in front.
 */

/** Floor of the hall and terrace, and of the lower podium in front of it. */
export const TERRACE = 4.75;
export const PODIUM = 3.85;
/**
 * The straight side stairs: top edge of the flight, the way down, and the side their stepped wall stands on.
 * On the left one comes out from the front corner, its foot in line with the garden tree, and one follows
 * the wall towards the back; on the right one follows the wall.
 */
export const SIDE_STAIRS = {
  leftFront: { x: -15.6, z: 11.8, dir: [-1, 0], out: [0, 1] },
  leftWall: { x: -21.35, z: -5, dir: [0, -1], out: [-1, 0] },
  rightWall: { x: 21.35, z: 3.6, dir: [0, -1], out: [1, 0] },
} as const;
const FLIGHT = { count: 14, half: 1.15, landing: 2 };
/** How far down the way each step ends: three flights with a deeper step to rest on between them. */
const STEP_ENDS = Array.from({ length: FLIGHT.count - 1 }, (_, i) => i + 1).reduce<number[]>((ends, i) => [...ends, ends[ends.length - 1] + (i === 5 || i === 9 ? 1 : 0.48)], [0]);
/** Where someone stands on step i (counted from the top) of a side stair: x, y, z. */
export const onSideStair = (stair: keyof typeof SIDE_STAIRS, i: number): [number, number, number] => {
  const { x, z, dir, out } = SIDE_STAIRS[stair];
  const d = (STEP_ENDS[i - 1] + STEP_ENDS[i]) / 2;
  return [x + dir[0] * d + out[0] * 0.72, (TERRACE * (FLIGHT.count - i)) / FLIGHT.count, z + dir[1] * d + out[1] * 0.72];
};
/** Middle of the shrine room behind the hall. */
export const SHRINE_Z = -9;
/** The grand steps: they start at the podium edge and come down to the courtyard. */
export const STEPS = { count: 11, rise: PODIUM / 11, tread: 0.6, top: 20, half: 7.9 };
/** Where the podium's front steps rise to the terrace. */
const STEP_UP = 10.6;
const EAVE = TERRACE + 4.75;
const ROOF = TERRACE + 5.75;

export type P2 = [number, number];
export type Ring = [number, number];

export interface MandirMaterials {
  stone: THREE.Material;
  trim: THREE.Material;
  marble: THREE.Material;
  gold: THREE.Material;
  steel: THREE.Material;
  opening: THREE.Material;
}

export const rect = (x0: number, x1: number, z0: number, z1: number): P2[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
/** Right half of an outline that is the same on both sides, listed from back to front. */
const mirrored = (half: P2[]): P2[] => [...half, ...half.map(([x, z]): P2 => [-x, z]).reverse()];
export const ngon = (r: number, n: number, x = 0, z = 0): P2[] =>
  Array.from({ length: n }, (_, i): P2 => {
    const a = ((i + 0.5) / n) * Math.PI * 2;
    return [x + Math.cos(a) * r, z + Math.sin(a) * r];
  });
/** The stepped square plan of a shikhar, its middle faces standing out. */
const stepped = (quarter: P2[]): P2[] =>
  [0, 1, 2, 3].flatMap((q) =>
    quarter.map(([x, z]): P2 => (q === 0 ? [x, z] : q === 1 ? [-z, x] : q === 2 ? [-x, -z] : [z, -x]))
  );
const SPIRE = stepped([[1, -0.24], [1, 0.24], [0.91, 0.24], [0.91, 0.52], [0.82, 0.52], [0.82, 0.82], [0.52, 0.82], [0.52, 0.91], [0.24, 0.91]]);
const SMALL_SPIRE = stepped([[1, -0.4], [1, 0.4], [0.8, 0.4], [0.8, 0.8], [0.4, 0.8]]);

export function moved(pts: P2[], by: number): P2[] {
  const n = pts.length;
  const normal = (i: number): P2 => {
    const [ax, az] = pts[i % n];
    const [bx, bz] = pts[(i + 1) % n];
    const l = Math.hypot(bx - ax, bz - az);
    return [(bz - az) / l, (ax - bx) / l];
  };
  return pts.map(([x, z], i): P2 => {
    const [a, b] = [normal(i + n - 1), normal(i)];
    const k = by / (1 + a[0] * b[0] + a[1] * b[1]);
    return [x + (a[0] + b[0]) * k, z + (a[1] + b[1]) * k];
  });
}

/** Stone courses round an outline: every ring is the outline moved outwards (or scaled) at a height. */
export function courses(outline: P2[], rings: Ring[], how: "move" | "scale" = "move", bottom = false): THREE.BufferGeometry {
  const area = outline.reduce((s, [x, z], i) => {
    const [bx, bz] = outline[(i + 1) % outline.length];
    return s + x * bz - bx * z;
  }, 0);
  const pts = area < 0 ? [...outline].reverse() : outline;
  const n = pts.length;
  const at = rings.map(([o]) => (how === "move" ? moved(pts, o) : pts.map(([x, z]): P2 => [x * o, z * o])));
  const pos: number[] = [];
  const uv: number[] = [];
  const put = (p: P2, y: number, u: number, v: number) => {
    pos.push(p[0], y, p[1]);
    uv.push(u / 4, v / 4);
  };
  const run = [0];
  for (let i = 0; i < n; i++) {
    const [a, b] = [at[0][i], at[0][(i + 1) % n]];
    run.push(run[i] + Math.hypot(a[0] - b[0], a[1] - b[1]));
  }
  let v = 0;
  for (let j = 0; j + 1 < rings.length; j++) {
    const up = Math.hypot(rings[j + 1][1] - rings[j][1], how === "move" ? rings[j + 1][0] - rings[j][0] : 0.1);
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n;
      const [a, b, c, d] = [at[j][i], at[j][k], at[j + 1][k], at[j + 1][i]];
      const [y0, y1] = [rings[j][1], rings[j + 1][1]];
      put(a, y0, run[i], v); put(c, y1, run[i + 1], v + up); put(b, y0, run[i + 1], v);
      put(a, y0, run[i], v); put(d, y1, run[i], v + up); put(c, y1, run[i + 1], v + up);
    }
    v += up;
  }
  const cap = (ring: P2[], y: number, facingUp: boolean) => {
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(ring.map(([x, z]) => new THREE.Vector2(x, z)), [])) {
      for (const i of facingUp ? [a, c, b] : [a, b, c]) put(ring[i], y, ring[i][0], ring[i][1]);
    }
  };
  cap(at[rings.length - 1], rings[rings.length - 1][1], true);
  if (bottom) cap(at[0], rings[0][1], false);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

export const turned = (profile: Ring[], segments: number): THREE.BufferGeometry =>
  new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments);

/** Collects pieces per material so the whole Mandir is drawn in a handful of calls. */
export class Masonry {
  private readonly parts = new Map<THREE.Material, THREE.BufferGeometry[]>();

  add(mat: THREE.Material, geo: THREE.BufferGeometry, x = 0, y = 0, z = 0, turn = 0, scale = 1): void {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (scale !== 1) g.scale(scale, scale, scale);
    if (turn) g.rotateY(turn);
    g.translate(x, y, z);
    const list = this.parts.get(mat);
    if (list) list.push(g);
    else this.parts.set(mat, [g]);
  }

  box(mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, turn = 0): void {
    const geo = new THREE.BoxGeometry(w, h, d);
    const uv = geo.getAttribute("uv");
    const n = geo.getAttribute("normal");
    for (let i = 0; i < uv.count; i++) {
      const [a, b] = Math.abs(n.getX(i)) > 0.5 ? [d, h] : Math.abs(n.getY(i)) > 0.5 ? [w, d] : [w, h];
      uv.setXY(i, (uv.getX(i) * a) / 4, (uv.getY(i) * b) / 4);
    }
    this.add(mat, geo, x, y, z, turn);
  }

  build(into: THREE.Object3D): void {
    this.parts.forEach((list, mat) => {
      const merged = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      if (merged) into.add(new THREE.Mesh(merged, mat));
    });
  }
}

/** The red and white flag of the Mandir. */
function flagTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = "#c81f2d";
  g.fillRect(0, 0, 128, 64);
  g.fillStyle = "#fbf4ee";
  g.fillRect(0, 16, 128, 11);
  g.fillRect(0, 38, 128, 11);
  const t = canvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A pillar seen all over the hall: stepped square foot, ringed shaft, vase and bracket capital. */
function pillarGeometry(h: number, r: number): { shaft: THREE.BufferGeometry; trim: THREE.BufferGeometry[] } {
  const p = (f: number, y: number): Ring => [r * f, h * y];
  const shaft = turned(
    [p(1.22, 0.15), p(1.22, 0.2), p(1.02, 0.215), p(1.02, 0.33), p(1.16, 0.345), p(1.16, 0.37), p(0.98, 0.385), p(0.96, 0.52),
      p(1.12, 0.535), p(1.12, 0.56), p(0.94, 0.575), p(0.92, 0.68), p(1.14, 0.7), p(1.2, 0.74), p(0.9, 0.775), p(0.9, 0.8), p(1.3, 0.85), p(1.3, 0.88)],
    12
  );
  const foot = courses(rect(-1, 1, -1, 1), [[r * 1.75 - 1, 0], [r * 1.75 - 1, h * 0.05], [r * 1.5 - 1, h * 0.065], [r * 1.5 - 1, h * 0.12], [r * 1.62 - 1, h * 0.13], [r * 1.62 - 1, h * 0.15]]);
  const head = courses(rect(-1, 1, -1, 1), [[r * 1.3 - 1, h * 0.88], [r * 1.62 - 1, h * 0.905], [r * 1.62 - 1, h * 0.93], [r * 1.9 - 1, h * 0.95], [r * 1.9 - 1, h]], "move", true);
  // Carved brackets reaching out under the beams
  const arm = new THREE.Shape([[0, 0], [0, -h * 0.16], [r * 0.5, -h * 0.14], [r * 1.1, -h * 0.07], [r * 2.1, -h * 0.045], [r * 2.1, 0]].map(([x, y]) => new THREE.Vector2(x, y)));
  const bracket = new THREE.ExtrudeGeometry(arm, { depth: r * 0.8, bevelEnabled: false }).translate(r * 0.85, h, -r * 0.4);
  return { shaft, trim: [foot, head, ...[0, 1, 2, 3].map((q) => bracket.clone().rotateY((q * Math.PI) / 2))] };
}

/** Deep cusped arch between two pillars, hanging from the beam (y = 0). */
function archGeometry(width: number, drop: number): THREE.BufferGeometry {
  const lobes = Math.max(5, Math.round(width / 0.5)) | 1;
  const edge = (t: number) => -drop + (drop - 0.34) * Math.pow(Math.cos(t * Math.PI), 0.72);
  const s = new THREE.Shape();
  s.moveTo(-width / 2, 0);
  s.lineTo(-width / 2, -drop);
  for (let k = 0; k < lobes; k++) {
    for (let i = 1; i <= 5; i++) {
      const u = i / 5;
      const t = (k + u) / lobes - 0.5;
      const flat = edge(k / lobes - 0.5) * (1 - u) + edge((k + 1) / lobes - 0.5) * u;
      s.lineTo(t * width, flat + Math.sin(u * Math.PI) * 0.17);
    }
  }
  s.lineTo(width / 2, 0);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.24, bevelEnabled: false }).translate(0, 0, -0.12);
  const uv = geo.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 4, uv.getY(i) / 4);
  return geo;
}

/** Dome cut into broad flutes, as on the real ghummat. */
export function domeGeometry(r: number, h: number, flutes: number): THREE.BufferGeometry {
  const profile: Ring[] = [];
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * Math.PI * 0.5;
    profile.push([Math.max(0.001, r * Math.pow(Math.cos(a), 0.86)), h * Math.sin(a)]);
  }
  const geo = turned(profile, flutes * 4);
  const p = geo.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i));
    const f = 1 + 0.055 * (Math.abs(Math.sin((a * flutes) / 2)) - 0.6);
    p.setXYZ(i, p.getX(i) * f, p.getY(i), p.getZ(i) * f);
  }
  const flat = geo.toNonIndexed();
  flat.computeVertexNormals();
  const uv = flat.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * r * 1.5, uv.getY(i) * h * 0.3);
  return flat;
}

const KALASH: Ring[] = [[0.62, 0], [0.42, 0.18], [0.95, 0.62], [1, 0.85], [0.75, 1.15], [0.34, 1.32], [0.6, 1.46], [0.6, 1.56], [0.26, 1.72], [0.4, 1.86], [0.12, 2.1], [0.05, 2.7], [0.001, 2.75]];
const spireWidth = (t: number) => 1 - Math.pow(t, 2.3) * 0.7;

function spireGeometry(plan: P2[], half: number, height: number, bands: number): THREE.BufferGeometry {
  const rings: Ring[] = [];
  for (let i = 0; i < bands; i++) {
    const t0 = i / bands;
    const t1 = (i + 1) / bands;
    const tm = t0 + (t1 - t0) * 0.68;
    rings.push([half * spireWidth(t0), t0 * height], [half * spireWidth(tm), tm * height]);
    rings.push([half * spireWidth(tm) * 0.925, tm * height + 0.01], [half * spireWidth(t1) * 0.94, t1 * height]);
  }
  return courses(plan, rings, "scale");
}

export function buildMandir3D(opts: {
  mats: MandirMaterials;
  isEvening: boolean;
  animatedFlags: THREE.Mesh[];
}): THREE.Group {
  const { mats, isEvening, animatedFlags } = opts;
  const { stone, trim, marble, gold, steel, opening } = mats;
  const g = new THREE.Group();
  const m = new Masonry();
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd98a });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xe7c88a, roughness: 0.4, metalness: 0.6 });
  const flagMat = new THREE.MeshStandardMaterial({ map: flagTexture(), side: THREE.DoubleSide, roughness: 0.7 });
  const bulbGeo = new THREE.OctahedronGeometry(0.06);
  const bulb = (x: number, y: number, z: number) => isEvening && m.add(bulbMat, bulbGeo, x, y, z);

  // ---- Flags and golden kalashas -----------------------------------------------------------------
  const kalash = turned(KALASH, 14);
  const stillFlag = new THREE.PlaneGeometry(1, 0.5, 8, 1).translate(0.5, 0, 0);
  const wave = stillFlag.getAttribute("position");
  for (let i = 0; i < wave.count; i++) wave.setZ(i, Math.sin(wave.getX(i) * 6) * 0.09 * wave.getX(i));
  stillFlag.computeVertexNormals();
  /** Pole beside the kalash with a gold bar on top. Only the big flags move. */
  const flagPole = (x: number, y: number, z: number, h: number, moving: boolean) => {
    m.add(poleMat, new THREE.CylinderGeometry(0.035 + h * 0.008, 0.05 + h * 0.008, h, 6), x, y + h / 2, z);
    m.box(gold, h * 0.26, 0.07, 0.09, x, y + h + 0.03, z);
    if (moving) {
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.88, 10, 3), flagMat);
      flag.position.set(x + 0.88, y + h - 0.62, z);
      g.add(flag);
      animatedFlags.push(flag);
    } else m.add(flagMat, stillFlag, x, y + h - h * 0.18, z, 0, h * 0.42);
  };

  // ---- Shikhars ----------------------------------------------------------------------------------
  const shikhar = (x: number, y: number, z: number, half: number, height: number) => {
    // Upright base with its mouldings, then the curved tower
    const base = half * 0.62;
    m.add(stone, courses(SPIRE, [[half * 1.1, 0], [half * 1.1, base * 0.16], [half * 1.02, base * 0.24], [half * 1.02, base * 0.62], [half * 1.13, base * 0.74], [half * 1.13, base * 0.82], [half, base]], "scale"), x, y, z);
    const y0 = y + base;
    m.add(stone, spireGeometry(SPIRE, half * 0.97, height, 20), x, y0, z);
    // Half-towers against each face and small ones climbing the corners
    const face = spireGeometry(SMALL_SPIRE, half * 0.42, height * 0.6, 12);
    const low = spireGeometry(SMALL_SPIRE, half * 0.3, height * 0.36, 8);
    const small = spireGeometry(SMALL_SPIRE, half * 0.19, height * 0.23, 6);
    const pot = turned([[0.5, 0], [0.9, 0.25], [0.9, 0.5], [0.3, 0.8], [0.45, 0.95], [0.001, 1.5]], 8);
    const top = (h: number, w: number, px: number, py: number, pz: number) => m.add(trim, pot, px, py + h, pz, 0, w * 0.3);
    for (let q = 0; q < 4; q++) {
      const a = (q * Math.PI) / 2;
      const [cx, cz] = [Math.cos(a), Math.sin(a)];
      m.add(stone, face, x + cx * half * 0.68, y0, z + cz * half * 0.68);
      top(height * 0.6, half * 0.42, x + cx * half * 0.68, y0, z + cz * half * 0.68);
      m.add(trim, low, x + cx * half * 0.92, y0, z + cz * half * 0.92);
      top(height * 0.36, half * 0.3, x + cx * half * 0.92, y0, z + cz * half * 0.92);
      for (const [out, lift, s] of [[0.84, 0, 1], [0.76, 0.2, 0.9], [0.68, 0.39, 0.76]]) {
        const [px, pz] = [x + (cx - cz) * half * out, z + (cz + cx) * half * out];
        m.add(lift === 0.2 ? trim : stone, small, px, y0 + lift * height, pz, 0, s);
        top(height * 0.23 * s, half * 0.19 * s, px, y0 + lift * height, pz);
      }
      // Leaf-shaped bosses up the middle of each face
      const boss = new THREE.ConeGeometry(half * 0.13, half * 0.3, 4);
      for (let k = 0; k < 7; k++) {
        const t = 0.62 + k * 0.05;
        const r = half * 0.97 * spireWidth(t) * 1.01;
        m.add(trim, boss, x + cx * r, y0 + t * height, z + cz * r, a + Math.PI / 4);
      }
      // Small domed balcony (zarukho) low on each face
      const [bx, bz] = [x + cx * half * 1.22, z + cz * half * 1.22];
      const b = half * 0.27;
      m.box(trim, b * 2.2, b * 0.3, b * 2.2, bx, y0 - b * 0.1, bz);
      for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.box(stone, b * 0.24, b * 1.6, b * 0.24, bx + sx * b * 0.8, y0 + b * 0.8, bz + sz * b * 0.8);
      m.box(trim, b * 2.5, b * 0.2, b * 2.5, bx, y0 + b * 1.7, bz);
      m.add(stone, domeGeometry(b, b * 0.95, 8), bx, y0 + b * 1.8, bz);
      m.add(gold, kalash, bx, y0 + b * 2.7, bz, 0, b * 0.24);
    }
    if (isEvening) {
      for (let q = 0; q < 8; q++) {
        const a = (q * Math.PI) / 4;
        const f = q % 2 ? 1.13 : 1.03;
        for (let t = q % 2 ? 0.64 : 0.64; t < 1; t += 0.045) {
          const r = half * spireWidth(t) * f;
          bulb(x + Math.cos(a) * r, y0 + t * height, z + Math.sin(a) * r);
        }
        for (let t = 0.02; t < 0.6; t += 0.05) {
          const r = half * (q % 2 ? 1.36 - t * 0.52 : 1.13 - t * 0.32);
          bulb(x + Math.cos(a) * r, y0 + t * height, z + Math.sin(a) * r);
        }
      }
    }
    // Neck, ribbed disc and kalash
    const neck = half * 0.28;
    m.add(trim, new THREE.CylinderGeometry(neck * 0.8, neck * 0.9, 0.3, 12), x, y0 + height + 0.1, z);
    m.add(stone, domeGeometry(neck * 1.5, neck * 0.55, 14), x, y0 + height + 0.2, z);
    m.add(stone, domeGeometry(neck * 1.5, neck * 0.3, 14).rotateX(Math.PI), x, y0 + height + 0.2, z);
    m.add(gold, kalash, x, y0 + height + 0.2 + neck * 0.5, z, 0, neck * 0.78);
    flagPole(x - neck * 1.15, y0 + height + 0.1, z - neck * 0.3, half * 1.45, true);
  };

  // ---- Domes -------------------------------------------------------------------------------------
  const smallDome = domeGeometry(1, 0.86, 14);
  const ghummat = (x: number, y: number, z: number, r: number, flag = true) => {
    m.add(trim, courses(ngon(r, 8), [[0.32, 0], [0.32, 0.2], [0.12, 0.3], [0.12, 0.5], [0.26, 0.58], [0.26, 0.7], [0.02, 0.78]]), x, y, z);
    m.add(stone, smallDome, x, y + 0.74, z, 0, r);
    const top = y + 0.7 + r * 0.86;
    m.add(trim, turned([[0.42, 0], [0.5, 0.08], [0.3, 0.2], [0.001, 0.24]], 12), x, top - 0.04, z, 0, r * 0.75);
    m.add(gold, kalash, x, top + 0.08, z, 0, r * 0.17);
    if (flag) flagPole(x - r * 0.2, top, z - r * 0.1, 1.5, false);
    if (isEvening) for (let i = 0; i < 16; i++) bulb(x + Math.cos((i * Math.PI) / 8) * (r + 0.42), y + 0.24, z + Math.sin((i * Math.PI) / 8) * (r + 0.42));
  };

  // ---- Roof edges --------------------------------------------------------------------------------
  const finial = turned([[0.14, 0], [0.09, 0.08], [0.19, 0.24], [0.15, 0.36], [0.06, 0.44], [0.1, 0.5], [0.001, 0.68]], 6);
  const alongEdges = (pts: P2[], gap: number, put: (x: number, z: number, turn: number, i: number) => void) => {
    let i = 0;
    pts.forEach(([ax, az], k) => {
      const [bx, bz] = pts[(k + 1) % pts.length];
      const len = Math.hypot(bx - ax, bz - az);
      const n = Math.max(1, Math.round(len / gap));
      for (let j = 0; j < n; j++) put(ax + ((bx - ax) * (j + 0.5)) / n, az + ((bz - az) * (j + 0.5)) / n, -Math.atan2(bz - az, bx - ax), i++);
    });
  };
  const cloth = new THREE.BufferGeometry();
  cloth.setAttribute("position", new THREE.Float32BufferAttribute([-0.2, 0, 0, 0, -0.36, 0, 0.2, 0, 0], 3));
  cloth.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 2));
  cloth.computeVertexNormals();
  const pink = new THREE.MeshStandardMaterial({ color: 0xc93a86, side: THREE.DoubleSide, roughness: 0.8 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf6ecef, side: THREE.DoubleSide, roughness: 0.8 });
  /** Beam, sloping eave, layered cornice and a row of little kalashas; `y` is the underside. */
  const roof = (outline: P2[], y: number, lift = 0, fringe = true) => {
    m.add(trim, courses(outline, [[-0.28, y], [-0.28, y + 0.42], [-0.1, y + 0.46], [-0.1, y + 0.56]], "move", true));
    m.add(stone, courses(outline, [[0.62, y + 0.36], [0.64, y + 0.44], [0.1, y + 0.72], [0.02, y + 0.74], [0.02, y + 0.84 + lift]], "move", true));
    const t = y + 0.84 + lift;
    m.add(trim, courses(outline, [[0.02, t], [0.2, t + 0.1], [0.2, t + 0.22], [0.04, t + 0.3], [-0.14, t + 0.32], [-0.14, t + 0.42]]));
    alongEdges(outline, 0.82, (x, z) => m.add(trim, finial, x, t + 0.3, z));
    if (fringe) alongEdges(moved2(outline, 0.63), 0.4, (x, z, turn, i) => m.add(i % 2 ? pink : white, cloth, x, y + 0.38, z, turn));
    if (isEvening) alongEdges(moved2(outline, 0.22), 0.75, (x, z) => bulb(x, t + 0.17, z));
    return t + 0.42;
  };
  const moved2 = (pts: P2[], by: number) => {
    const area = pts.reduce((s, [x, z], i) => s + x * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * z, 0);
    return moved(pts, area < 0 ? -by : by);
  };

  // ---- Pillars and arches ------------------------------------------------------------------------
  const slim = pillarGeometry(4.75, 0.26);
  const thick = pillarGeometry(4.75, 0.36);
  const pillar = (x: number, z: number, p = slim, y = TERRACE) => {
    m.add(stone, p.shaft, x, y, z);
    p.trim.forEach((t) => m.add(trim, t, x, y, z));
  };
  const arch = (ax: number, az: number, bx: number, bz: number, drop = 1.7, y = EAVE) => {
    const len = Math.hypot(bx - ax, bz - az);
    m.add(trim, archGeometry(len - 0.5, drop), (ax + bx) / 2, y, (az + bz) / 2, -Math.atan2(bz - az, bx - ax));
  };

  // ---- Lower storey, terrace and podium ----------------------------------------------------------
  const base = rect(-20, 20, -22, STEP_UP);
  const front = rect(-13.6, 13.6, STEP_UP - 0.5, STEPS.top);
  const storey = (top: number): Ring[] => [
    [0.55, 0], [0.55, 0.35], [0.4, 0.42], [0.4, 0.62], [0.12, 0.78], [0, 0.8], [0, top - 1.18],
    [0.16, top - 1.1], [0.16, top - 0.94], [0.02, top - 0.88], [0.02, top - 0.56], [0.34, top - 0.4], [0.42, top - 0.24], [0.42, top - 0.06], [0.3, top - 0.05],
  ];
  // The doorway of the Abhishek Mandap is set into this storey: its walls stop round it, and the cornice carries on above
  const roomy: P2[] = [...base, ...mandapRecess(-20)];
  const rings = storey(TERRACE);
  m.add(stone, courses(roomy, [...rings.slice(0, 6), [0, MANDAP_TOP]]));
  m.add(stone, courses(base, [[0, MANDAP_TOP], ...rings.slice(6)], "move", true));
  m.add(stone, courses(front, storey(PODIUM)));
  m.add(marble, courses(base, [[-0.35, TERRACE - 0.06], [-0.35, TERRACE]]));
  m.add(marble, courses(front, [[-0.35, PODIUM - 0.06], [-0.35, PODIUM]]));
  // Shallow steps the full width of the podium, up to the hall
  m.box(marble, 26.2, TERRACE - PODIUM, 0.9, 0, (TERRACE + PODIUM) / 2, STEP_UP + 0.05);
  for (let i = 0; i < 2; i++) {
    m.box(marble, 26.2, 0.3 * (2 - i), 0.46, 0, PODIUM + 0.15 * (2 - i), STEP_UP + 0.73 + i * 0.46);
    m.box(trim, 26.22, 0.03, 0.05, 0, PODIUM + 0.3 * (2 - i) - 0.03, STEP_UP + 0.95 + i * 0.46);
  }
  m.box(trim, 26.22, 0.03, 0.05, 0, TERRACE - 0.03, STEP_UP + 0.49);
  // Dwarf pilasters and carved panels all round the lower storey
  const clear = (x: number, z: number) =>
    !(Math.abs(x) < STEPS.half + 1 && z > 15) && // grand steps
    !(x < 0 && z > 0.6 && z < 8.4 && x < -15) && // Abhishek Mandapam
    !(Math.abs(x) < 14 && z > STEP_UP - 1 && z < STEPS.top - 0.5 && Math.abs(x) < 13);
  const lotus = new THREE.SphereGeometry(0.13, 8, 5);
  const dress = (outline: P2[], top: number, skipFront: boolean) =>
    outline.forEach(([ax, az], k) => {
      const [bx, bz] = outline[(k + 1) % outline.length];
      const len = Math.hypot(bx - ax, bz - az);
      const n = Math.round(len / 2.9);
      const turn = -Math.atan2(bz - az, bx - ax);
      const [nx, nz] = [(bz - az) / len, (ax - bx) / len];
      for (let i = 0; i <= n; i++) {
        const [x, z] = [ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n];
        if (skipFront && z > STEP_UP - 0.1 && Math.abs(x) < 14.2) continue;
        if (!skipFront && z < STEP_UP) continue;
        if (!clear(x, z)) continue;
        m.box(stone, 0.5, top - 1.95, 0.24, x + nx * 0.06, 0.78 + (top - 1.95) / 2, z + nz * 0.06, turn);
        for (const y of [0.98, top - 1.36]) m.box(trim, 0.64, 0.2, 0.34, x + nx * 0.06, y, z + nz * 0.06, turn);
      }
      for (let i = 0; i < n * 5; i++) {
        const t = (i + 0.5) / (n * 5);
        const [x, z] = [ax + (bx - ax) * t, az + (bz - az) * t];
        if (clear(x, z) && !(skipFront && z > STEP_UP - 0.1 && Math.abs(x) < 14) && !(!skipFront && z < STEP_UP)) m.add(trim, lotus, x + nx * 0.04, top - 0.72, z + nz * 0.04);
      }
    });
  dress(base, TERRACE, true);
  dress(front, PODIUM, false);

  // Doors and windows of the lower storey, each in a stone frame under a small pointed hood
  const wood = new THREE.MeshStandardMaterial({ color: 0x5a2f18, roughness: 0.6 });
  const panel = new THREE.MeshStandardMaterial({ color: 0x8a5230, roughness: 0.55 });
  const rosette = new THREE.TorusGeometry(0.14, 0.035, 5, 10);
  const stud = new THREE.SphereGeometry(0.05, 7, 5);
  const hood = new THREE.CylinderGeometry(0.001, 1.25, 0.55, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.28);
  const place = (x: number, z: number, turn: number, lx: number, ly: number, lz: number): [number, number, number] => [
    x + lx * Math.cos(turn) + lz * Math.sin(turn), ly, z - lx * Math.sin(turn) + lz * Math.cos(turn),
  ];
  const bay = (x: number, z: number, turn: number, door: boolean) => {
    const [w, h, y] = door ? [1.5, 2.25, 0.35] : [1.3, 1.25, 1.25];
    const part = (mat: THREE.Material, bw: number, bh: number, bd: number, lx: number, ly: number, lz: number) => m.box(mat, bw, bh, bd, ...place(x, z, turn, lx, ly, lz), turn);
    if (door) {
      for (const s of [-1, 1]) {
        part(wood, w / 2 - 0.02, h, 0.12, (s * w) / 4, y + h / 2, 0.1);
        // Three panels to a leaf, each with a carved rosette
        for (const f of [0.18, 0.5, 0.82]) {
          part(panel, w / 2 - 0.2, h * 0.26, 0.05, (s * w) / 4, y + h * f, 0.17);
          m.add(wood, rosette, ...place(x, z, turn, (s * w) / 4, y + h * f, 0.2), turn);
          m.add(wood, stud, ...place(x, z, turn, (s * w) / 4, y + h * f, 0.2), turn);
        }
        m.add(gold, stud, ...place(x, z, turn, s * 0.1, y + h * 0.46, 0.2), turn);
      }
      part(trim, w + 0.8, 0.35, 0.9, 0, 0.17, 0.45);
    } else {
      part(opening, w, h, 0.1, 0, y + h / 2, 0.08);
      for (const f of [-0.25, 0, 0.25]) part(wood, 0.05, h, 0.08, w * f, y + h / 2, 0.13);
      part(trim, w + 0.5, 0.14, 0.42, 0, y - 0.07, 0.15);
    }
    for (const s of [-1, 1]) part(trim, 0.2, h + 0.1, 0.32, s * (w / 2 + 0.1), y + h / 2, 0.1);
    part(trim, w + 0.7, 0.18, 0.5, 0, y + h + 0.09, 0.18);
    m.add(stone, hood, ...place(x, z, turn, 0, y + h + 0.42, 0.1), turn);
  };
  for (const s of [-1, 1]) {
    if (s > 0) bay(s * 16.9, STEP_UP, 0, true); // on the left the side stairs stand here
    bay(s * 11.3, STEPS.top, 0, true);
    [12.6, 15.3, 18].forEach((z, i) => (s > 0 || i > 0) && bay(s * 13.6, z, (s * Math.PI) / 2, i === 1));
    (s > 0 ? [-19, -13.2, -10.2] : [-19, -15.2, -1.05]).forEach((z, i) => bay(s * 20, z, (s * Math.PI) / 2, s < 0 || i === 1));
  }
  for (const x of [-15.9, -10.1, -4.3, 1.5, 7.3, 13]) bay(x, -22, Math.PI, Math.abs(x) < 2);
  bay(20, 7.8, Math.PI / 2, false);

  // Grand steps with their stepped side blocks, two pale strips and steel rails
  const { count, rise, tread, top: stepTop, half: stepHalf } = STEPS;
  for (let i = 0; i < count; i++) {
    const y = rise * (count - i);
    const z = stepTop + tread * (i + 0.5);
    m.box(stone, stepHalf * 2, y - 0.02, tread, 0, y / 2 - 0.01, z);
    m.box(trim, stepHalf * 2 + 0.02, 0.07, tread + 0.07, 0, y - 0.035, z + 0.035);
    for (const x of [-4.9, 4.9]) m.box(marble, 1.7, 0.08, tread + 0.09, x, y - 0.034, z + 0.035);
  }
  const run = count * tread;
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const h = PODIUM * (1 - k * 0.31) - (k ? 0.1 : 0.05);
      const x = s * (stepHalf + 0.62);
      const z0 = stepTop + (run / 3) * k;
      m.add(stone, courses(rect(x - 0.6, x + 0.6, z0 + 0.02, z0 + run / 3), [[0.02, 0], [0.02, 0.4], [0, 0.44], [0, h - 0.24], [0.1, h - 0.16], [0.1, h]]));
      m.add(trim, turned([[0.34, 0], [0.34, 0.12], [0.16, 0.2], [0.38, 0.5], [0.42, 0.66], [0.3, 0.7], [0.001, 0.7]], 12), x, h, z0 + run / 6);
    }
    // Low flat-topped wall at the foot
    m.add(stone, courses(rect(s * (stepHalf + 0.62) - 0.42, s * (stepHalf + 0.62) + 0.42, stepTop + run + 0.02, stepTop + run + 1.5), [[0.06, 0.08], [0.06, 0.24], [0, 0.3], [0, 0.56], [0.08, 0.62], [0.08, 0.74]]));
    // One steel rail down the middle of each pale strip
    for (const x of [s * 4.9]) {
      const [a, b] = [new THREE.Vector3(x, PODIUM + 0.95, stepTop + 0.1), new THREE.Vector3(x, rise + 0.95, stepTop + run - 0.3)];
      for (const d of [0, 0.42]) {
        const pipe = new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 1, 0.035, 8);
        m.add(steel, pipe, 0, -d, 0);
      }
      for (let i = 0; i <= 5; i++) {
        const p = a.clone().lerp(b, i / 5);
        m.add(steel, new THREE.CylinderGeometry(0.03, 0.03, 0.98, 8), p.x, p.y - 0.47, p.z);
      }
    }
  }

  // ---- Balustrades -------------------------------------------------------------------------------
  const baluster = turned([[0.09, 0], [0.05, 0.08], [0.1, 0.25], [0.05, 0.41], [0.08, 0.48]], 6);
  const wheel = new THREE.TorusGeometry(0.1, 0.028, 4, 8);
  const lampGlass = isEvening ? bulbMat : marble;
  /** Turned balusters under a band of carved rosettes. */
  const balustrade = (ax: number, az: number, bx: number, bz: number, y: number) => {
    const len = Math.hypot(bx - ax, bz - az);
    const turn = -Math.atan2(bz - az, bx - ax);
    const [mx, mz] = [(ax + bx) / 2, (az + bz) / 2];
    const [nx, nz] = [(-(bz - az) / len) * 0.14, ((bx - ax) / len) * 0.14];
    m.box(stone, len, 0.18, 0.36, mx, y + 0.09, mz, turn);
    m.box(trim, len, 0.3, 0.24, mx, y + 0.8, mz, turn);
    m.box(stone, len, 0.05, 0.32, mx, y + 0.675, mz, turn);
    m.box(stone, len, 0.13, 0.42, mx, y + 1.01, mz, turn);
    const n = Math.max(2, Math.round(len / 0.42));
    for (let i = 0; i < n; i++) {
      const [x, z] = [ax + ((bx - ax) * (i + 0.5)) / n, az + ((bz - az) * (i + 0.5)) / n];
      m.add(trim, baluster, x, y + 0.18, z);
      for (const f of [-1, 1]) m.add(stone, wheel, x + nx * f, y + 0.82, z + nz * f, turn);
    }
    const posts = Math.max(1, Math.round(len / 4.4));
    for (let i = 0; i <= posts; i++) m.box(trim, 0.46, 1.18, 0.46, ax + ((bx - ax) * i) / posts, y + 0.59, az + ((bz - az) * i) / posts, turn);
  };
  // Ringed column carrying a small open lantern
  const ringed = turned([[0.2, 0], [0.13, 0.05], ...Array.from({ length: 11 }, (_, i): Ring[] => [[0.17, 0.1 + i * 0.1], [0.12, 0.15 + i * 0.1]]).flat(), [0.2, 1.24], [0.27, 1.34], [0.27, 1.42], [0.001, 1.42]], 10);
  const lampPost = (x: number, z: number, y: number) => {
    m.add(stone, courses(rect(-0.3, 0.3, -0.3, 0.3), [[0.05, 0], [0.05, 0.3], [0, 0.34], [0, 0.98], [0.08, 1.04], [0.08, 1.2], [-0.06, 1.26]]), x, y, z);
    m.add(trim, ringed, x, y + 1.24, z);
    for (const a of [-0.17, 0.17]) for (const b of [-0.17, 0.17]) m.box(stone, 0.06, 0.42, 0.06, x + a, y + 2.87, z + b);
    m.add(lampGlass, new THREE.SphereGeometry(0.17, 12, 8), x, y + 2.86, z);
    m.add(stone, courses(rect(-0.24, 0.24, -0.24, 0.24), [[0.03, 3.06], [0.08, 3.12], [0.08, 3.17], [-0.06, 3.24], [-0.06, 3.3], [-0.18, 3.38]]), x, y, z);
    m.add(trim, finial, x, y + 3.36, z);
  };
  const T = TERRACE;
  balustrade(-19.6, -21.6, -19.6, -5.1, T);
  balustrade(-19.6, -2.9, -19.6, 3.8, T);
  balustrade(19.6, -21.6, 19.6, 3.5, T);
  balustrade(-19.6, 10.2, -15.8, 10.2, T);
  balustrade(14, 10.2, 19.6, 10.2, T);
  for (const s of [-1, 1]) {
    balustrade(s * 13.2, 11.6, s * 13.2, 19.6, PODIUM);
    balustrade(s * 13.2, 19.6, s * 9.3, 19.6, PODIUM);
    lampPost(s * 13.2, 19.6, PODIUM);
    lampPost(s * 9.1, 19.6, PODIUM);
    lampPost(s * 13.2, 11.5, PODIUM);
    lampPost(s * 19.6, -21.6, T);
    lampPost(s * 19.6, 10.2, T);
  }

  // ---- Side stairs ---------------------------------------------------------------------------------
  for (const { x, z, dir, out } of Object.values(SIDE_STAIRS)) {
    const { count: n, half, landing } = FLIGHT;
    const length = STEP_ENDS[n - 1];
    // Point `along` the way down and `across` towards the open side
    const at = (along: number, across: number): P2 => [x + dir[0] * along + out[0] * across, z + dir[1] * along + out[1] * across];
    const block = (mat: THREE.Material, a0: number, a1: number, c0: number, c1: number, y0: number, y1: number) => {
      const [[ax, az], [bx, bz]] = [at(a0, c0), at(a1, c1)];
      m.box(mat, Math.abs(bx - ax), y1 - y0, Math.abs(bz - az), (ax + bx) / 2, (y0 + y1) / 2, (az + bz) / 2);
    };
    /** A length of side wall under a cornice with a scalloped edge. */
    const walls = (a0: number, a1: number, c0: number, c1: number, h: number) => {
      const [[ax, az], [bx, bz]] = [at(a0, c0), at(a1, c1)];
      m.add(stone, courses(rect(Math.min(ax, bx), Math.max(ax, bx), Math.min(az, bz), Math.max(az, bz)), [[0.08, 0], [0.08, 0.3], [0, 0.36], [0, h - 0.3], [0.05, h - 0.24], [0.1, h - 0.14], [0.1, h]]));
      const n = Math.max(1, Math.round((a1 - a0) / 0.24));
      for (let i = 0; i < n; i++) {
        const [px, pz] = at(a0 + ((a1 - a0) * (i + 0.5)) / n, c1 + 0.03);
        m.add(trim, scallop, px, h - 0.26, pz);
      }
    };
    const scallop = new THREE.SphereGeometry(0.085, 6, 4);
    const inner = -half + 0.3;
    block(stone, -landing, 0, -half, half, 0, T - 0.06);
    block(marble, -landing, 0.03, -half, half, T - 0.06, T);
    for (let i = 1; i < n; i++) {
      const y = (T * (n - i)) / n;
      const [from, to] = [STEP_ENDS[i - 1], STEP_ENDS[i]];
      block(stone, from, to, -half, half, 0, y - 0.07);
      block(trim, from, to + 0.04, inner, half, y - 0.07, y);
      // Rounded nose of the step, and the white strip down the middle
      const [ax, az] = at(to + 0.04, (inner + half) / 2);
      const nose = new THREE.CylinderGeometry(0.035, 0.035, half - inner, 6).rotateX(Math.PI / 2);
      m.add(trim, nose, ax, y - 0.035, az, dir[0] ? 0 : Math.PI / 2);
      block(marble, from, to + 0.055, -0.15, 0.45, y - 0.068, y + 0.008);
      if (i !== 5 && i !== 9) continue;
      // Carved band with a lace edge under each resting step
      block(trim, to, to + 0.09, inner, half, y - 0.26, y - 0.08);
      for (let k = 0; k < 9; k++) {
        const [px, pz] = at(to + 0.08, inner + ((k + 0.5) / 9) * (half - inner));
        m.add(trim, scallop, px, y - 0.27, pz, 0, 0.8);
      }
    }
    // Stepped walls on both sides, going down with the stairs
    walls(-landing, 0, half, half + 0.6, T + 0.95);
    const marks = [0, 2, 4, 6, 8, 10, n - 1];
    for (let k = 0; k + 1 < marks.length; k++) {
      const h = (T * (n - marks[k])) / n + 0.42;
      walls(STEP_ENDS[marks[k]] + 0.01, STEP_ENDS[marks[k + 1]], half, half + 0.6, h);
      walls(STEP_ENDS[marks[k]] + 0.01, STEP_ENDS[marks[k + 1]], -half, inner, h);
    }
    // Low, flat walls opening out at the foot
    walls(length + 0.02, length + 1.05, half + 0.04, half + 0.66, 0.72);
    walls(length + 0.02, length + 1.05, -half - 0.12, inner - 0.06, 0.72);
    // One steel rail down the middle, in lengths with a gap at each resting step
    for (const [a, b] of [[0, 4], [5, 8], [9, n - 1]]) {
      const post = (i: number): THREE.Vector3 => {
        const [px, pz] = at((STEP_ENDS[i] + STEP_ENDS[Math.min(i + 1, n - 1)]) / 2, 0.15);
        return new THREE.Vector3(px, (T * (n - i - 1)) / n + 0.92, pz);
      };
      const [p, q] = [post(a), post(b === n - 1 ? n - 2 : b - 1)];
      for (const drop of [0, 0.42]) m.add(steel, new THREE.TubeGeometry(new THREE.LineCurve3(p, q), 1, 0.035, 8), 0, -drop, 0);
      for (let i = 0; i <= 2; i++) {
        const c = p.clone().lerp(q, i / 2);
        m.add(steel, new THREE.CylinderGeometry(0.03, 0.03, 0.94, 8), c.x, c.y - 0.46, c.z);
      }
    }
  }
  // The front landing stands a little above the podium beside it
  balustrade(-13.85, 10.8, -13.85, 12.8, T);

  // ---- The hall ----------------------------------------------------------------------------------
  const hall = mirrored([[13, -4.6], [13, 4.1], [7.6, 4.1], [7.6, 6.1], [3.9, 6.1], [3.9, 8]]);
  roof(hall, EAVE, 0);
  // Raised roof over the middle and the porch
  const middle = mirrored([[5.6, -4.4], [5.6, 4.6], [3.1, 4.6], [3.1, 7.2]]);
  m.add(stone, courses(middle, [[0, ROOF], [0, ROOF + 0.42], [0.2, ROOF + 0.5], [0.2, ROOF + 0.64], [-0.1, ROOF + 0.72]]));
  for (const s of [-1, 1]) {
    for (const [x, z] of [[12.2, 3.35], [9.9, 3.35], [12.2, 0], [12.2, -3.6], [8.4, 0]]) pillar(s * x, z);
    for (const [x, z] of [[6.85, 5.35], [4.1, 5.35], [6.85, 3.35]]) pillar(s * x, z);
    pillar(s * 3.15, 7.25, thick);
    arch(s * 12.2, 3.35, s * 9.9, 3.35);
    arch(s * 9.9, 3.35, s * 6.85, 3.35);
    arch(s * 6.85, 5.35, s * 4.1, 5.35);
    arch(s * 6.85, 5.35, s * 6.85, 3.35, 1.1);
    arch(s * 12.2, 3.35, s * 12.2, 0);
    arch(s * 12.2, 0, s * 12.2, -3.6);
    arch(s * 3.5, 7.25, s * 3.9, 5.35, 1);
    // Marigold strings on the front pillars
    for (const [x, z, r] of [[3.15, 7.25, 0.44], [6.85, 5.35, 0.34], [9.9, 3.35, 0.34], [12.2, 3.35, 0.34]]) {
      for (const y of [1.75, 2.75]) m.add(y > 2 ? marigold() : marigold(true), new THREE.TorusGeometry(r, 0.07, 5, 14).rotateX(Math.PI / 2), s * x, T + y, z);
    }
  }
  arch(-3.15, 7.25, 3.15, 7.25, 2.1);
  // Two low steps into the porch
  m.box(marble, 5.6, 0.12, 0.7, 0, T + 0.06, 8.1);

  // The great dome on its stepped drum
  const DOME = { z: 0, r: 4.45 };
  const drum = ROOF + 0.72;
  m.add(stone, courses(ngon(DOME.r, 16), [[0.95, 0], [0.95, 0.24], [0.7, 0.32], [0.7, 0.56], [0.46, 0.64], [0.46, 0.9], [0.6, 0.98], [0.6, 1.1], [0.2, 1.2], [0.2, 1.4], [0.05, 1.45]]), 0, drum, DOME.z);
  alongEdges(moved2(ngon(DOME.r, 16), 0.72), 0.95, (x, z) => m.add(trim, finial, x, drum + 0.3, z + DOME.z));
  m.add(stone, domeGeometry(DOME.r, 3.5, 28), 0, drum + 1.42, DOME.z);
  const crown = drum + 1.42 + 3.5;
  m.add(trim, turned([[1.05, 0], [1.2, 0.14], [0.7, 0.36], [0.62, 0.52], [0.001, 0.56]], 20), 0, crown - 0.12, DOME.z);
  m.add(gold, kalash, 0, crown + 0.36, DOME.z, 0, 0.44);
  flagPole(-0.55, crown + 0.2, DOME.z - 0.2, 2.6, true);
  if (isEvening) {
    for (let a = 0; a < 28; a += 2) {
      for (let k = 0; k < 7; k++) {
        const e = (k / 7) * Math.PI * 0.5;
        const r = DOME.r * Math.pow(Math.cos(e), 0.86) * 1.03;
        const t = (a / 28) * Math.PI * 2;
        bulb(Math.cos(t) * r, drum + 1.42 + Math.sin(e) * 3.55, DOME.z + Math.sin(t) * r);
      }
    }
  }
  // Carved ceiling under it
  for (const [r, y] of [[3.7, 0], [3.2, 0.04], [2.7, 0.08], [2.2, 0.12], [1.7, 0.16], [1.2, 0.2]]) m.add(trim, new THREE.TorusGeometry(r, 0.1, 6, 32).rotateX(Math.PI / 2), 0, EAVE - y, DOME.z);
  m.add(gold, turned([[0.001, -0.5], [0.16, -0.42], [0.3, -0.2], [0.55, 0], [0.55, 0.06]], 14), 0, EAVE - 0.1, DOME.z);

  // Small ghummats stepping down on both sides
  ghummat(0, ROOF + 0.72, 6.05, 1.35);
  for (const s of [-1, 1]) {
    ghummat(s * 6.35, ROOF - 0.1, 5, 1.05);
    ghummat(s * 10.6, ROOF - 0.1, 2.1, 1.65);
    ghummat(s * 10.6, ROOF - 0.1, -2.4, 1.3);
    ghummat(s * 7.35, ROOF - 0.1, 1.9, 1.05);
  }

  // ---- Over the three shrines ----------------------------------------------------------------------
  const block = rect(-11.35, 11.35, SHRINE_Z - 4.9, SHRINE_Z + 4.4);
  m.add(stone, courses(block, [[0.1, ROOF - 0.32], [0.55, ROOF - 0.2], [0.55, ROOF - 0.04], [0.1, ROOF + 0.12], [0.1, ROOF + 0.5], [0.3, ROOF + 0.6], [0.3, ROOF + 0.74], [0, ROOF + 0.84]]));
  alongEdges(block, 0.82, (x, z) => m.add(trim, finial, x, ROOF + 0.8, z));
  // Moulded foot, belt courses and niches on the outer walls
  for (const s of [-1, 1]) {
    for (const [y, h, d] of [[0.25, 0.5, 0.5], [0.72, 0.2, 0.34], [3.7, 0.18, 0.3], [4.6, 0.24, 0.4]]) {
      m.box(trim, d, h, 9.6 + d, s * 11.3, T + y, SHRINE_Z);
    }
    for (const z of [-3, 0, 3]) {
      m.box(trim, 0.3, 1.9, 1.3, s * 11.4, T + 2.15, SHRINE_Z + z);
      m.box(opening, 0.34, 1.3, 0.8, s * 11.42, T + 2.1, SHRINE_Z + z);
      m.add(stone, hood, s * 11.45, T + 3.35, SHRINE_Z + z, Math.PI / 2, 0.75);
    }
  }
  for (const [y, h, d] of [[0.25, 0.5, 0.5], [0.72, 0.2, 0.34], [3.7, 0.18, 0.3], [4.6, 0.24, 0.4]]) m.box(trim, 22.6 + d, h, d, 0, T + y, SHRINE_Z - 4.8);
  for (const x of [-9, -5.4, -1.8, 1.8, 5.4, 9]) {
    m.box(trim, 1.3, 1.9, 0.3, x, T + 2.15, SHRINE_Z - 4.86);
    m.box(opening, 0.8, 1.3, 0.34, x, T + 2.1, SHRINE_Z - 4.88);
    m.add(stone, hood, x, T + 3.35, SHRINE_Z - 4.9, 0, 0.75);
  }
  const deck = ROOF + 0.8;
  shikhar(0, deck, SHRINE_Z - 0.6, 3.1, 12.4);
  for (const s of [-1, 1]) shikhar(s * 6.6, deck, SHRINE_Z + 0.4, 2.6, 9.9);
  for (const s of [-1, 1]) ghummat(s * 10.05, deck - 0.1, SHRINE_Z + 3, 0.8, false);

  // ---- Separate shrine on each side, facing the middle -----------------------------------------------
  for (const s of [-1, 1]) {
    const [x, z] = [s * 16.75, 6.9];
    const plan = SPIRE.map(([a, b]): P2 => [a * 2.55, b * 2.55]);
    m.add(stone, courses(plan, [[0.3, 0], [0.3, 0.3], [0.18, 0.36], [0.18, 0.6], [0.02, 0.72], [0, 0.74], [0, 1.3], [0.1, 1.36], [0.1, 1.5], [0, 1.56], [0, 3.5], [0.12, 3.58], [0.12, 3.76], [0.02, 3.84], [0.02, 4.3], [0.36, 4.5], [0.36, 4.66], [0.06, 4.86], [0.06, 5.2], [0.22, 5.32], [0.22, 5.5], [0, 5.6]]), x, T, z);
    for (const [dx, dz] of [[s, 0], [0, 1], [0, -1]]) {
      const turn = dx ? Math.PI / 2 : 0;
      m.box(trim, 1.15, 1.75, 0.3, x + dx * 2.6, T + 2.5, z + dz * 2.6, turn);
      m.box(opening, 0.7, 1.2, 0.34, x + dx * 2.62, T + 2.45, z + dz * 2.62, turn);
      m.add(stone, hood, x + dx * 2.62, T + 3.62, z + dz * 2.62, turn, 0.7);
    }
    shikhar(x, T + 5.5, z, 2.25, 7);
    // Doorway with a lit sanctum and the pillared porch before it
    m.box(trim, 0.3, 3, 2.3, x - s * 2.56, T + 1.5, z);
    m.box(opening, 0.34, 2.5, 1.5, x - s * 2.6, T + 1.35, z);
    for (const dz of [-0.55, 0.55]) m.box(wood, 0.12, 2.5, 0.42, x - s * 2.84, T + 1.35, z + dz);
    m.box(gold, 0.12, 0.14, 1.9, x - s * 2.84, T + 2.72, z);
    const out = x - s * 6.35;
    const inn = x - s * 3.35;
    const porch = rect(Math.min(out, inn) - 0.5, Math.max(out, inn) + 0.5, z - 2.35, z + 2.35);
    roof(porch, T + 4.1);
    for (const px of [out, inn]) for (const dz of [-1.8, 1.8]) pillar(px, z + dz, porchPillar);
    arch(out, z - 1.8, out, z + 1.8, 1.3, T + 4.1);
    for (const dz of [-1.8, 1.8]) arch(out, z + dz, inn, z + dz, 1.2, T + 4.1);
    ghummat((out + inn) / 2, T + 5.2, z, 1.55);
    m.box(marble, 3.9, 0.14, 4.5, (out + inn) / 2, T + 0.07, z);
  }

  // ---- Four guru shrines along the back, joined by a pillared gallery ----------------------------------
  const cell = (x: number) => {
    const z = -19.4;
    const w = 2;
    m.add(stone, courses(rect(-w, w, -w, w), [[0.2, 0], [0.2, 0.4], [0.06, 0.5], [0, 0.52], [0, 2.9], [0.1, 2.98], [0.1, 3.12], [0.3, 3.3], [0.34, 3.46], [0.06, 3.62], [0.06, 3.76]]), x, T, z);
    // Stepped pyramid roof
    for (let k = 0; k < 6; k++) {
      const o = 0.12 - k * 0.32;
      m.add(k % 2 ? trim : stone, courses(rect(-w, w, -w, w), [[o, 0], [o + 0.04, 0.16], [o - 0.12, 0.24], [o - 0.12, 0.34]]), x, T + 3.76 + k * 0.33, z);
    }
    m.add(stone, domeGeometry(0.42, 0.36, 10), x, T + 5.72, z);
    m.add(gold, kalash, x, T + 6.02, z, 0, 0.2);
    flagPole(x - 0.18, T + 5.9, z, 1.5, false);
    m.box(trim, 2, 2.6, 0.3, x, T + 1.3, z + w);
    m.box(opening, 1.3, 2.1, 0.34, x, T + 1.15, z + w + 0.02);
    for (const s of [-1, 1]) m.box(wood, 0.3, 2.1, 0.12, x + s * 0.52, T + 1.15, z + w + 0.22);
    m.box(trim, 1, 1.4, 0.26, x, T + 1.9, z - w);
    m.box(opening, 0.6, 0.95, 0.3, x, T + 1.85, z - w - 0.02);
    m.add(stone, hood, x, T + 2.8, z - w, 0, 0.6);
  };
  [-16.4, -5.6, 5.6, 16.4].forEach(cell);
  for (const [a, b] of [[-14.2, -7.8], [-3.4, 3.4], [7.8, 14.2]]) {
    roof(rect(a, b, -21, -17.8), T + 2.95);
    const n = 3;
    for (let i = 0; i < n; i++) {
      const x = a + 0.45 + ((b - a - 0.9) * i) / (n - 1);
      for (const z of [-20.55, -18.25]) pillar(x, z, galleryPillar);
      if (i) for (const z of [-20.55, -18.25]) arch(x - (b - a - 0.9) / (n - 1), z, x, z, 0.85, T + 2.95);
    }
    ghummat((a + b) / 2, T + 4.1, -19.4, 1.05, false);
  }

  m.build(g);
  return g;

  function marigold(light = false): THREE.Material {
    return light ? marigolds[0] : marigolds[1];
  }
}

const marigolds = [0xf2b21b, 0xe8741a].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.8 }));
const porchPillar = pillarGeometry(4.1, 0.25);
const galleryPillar = pillarGeometry(2.95, 0.19);
