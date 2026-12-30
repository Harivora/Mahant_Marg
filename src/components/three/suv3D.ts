import * as THREE from "three";
import { mergeTinted, tinted } from "./batch3D";

/*
 * The cars of the arrival rally, measured from photographs: Toyota Fortuner Legender, Range Rover Autobiography
 * and Toyota Innova Hycross. A body is a stack of level slices, so every panel, lamp and window can be drawn
 * flat, as seen from the side or the front, and laid on the curved metal. Cars face +x; ground is y = 0.
 */

/** Height, rear end, front end, half width */
type Slice = [y: number, back: number, front: number, half: number];
type Flat = Array<[number, number]>;

interface CarSpec {
  slices: Slice[];
  /** How far the corners reach, seen from above: rear, front low, front at the windscreen */
  corner: [number, number, number];
  /** Where the glass begins and where the roof does */
  belt: number;
  roof: number;
  paint: number;
  roofPaint: number;
  axles: [rear: number, front: number];
  wheel: number;
  rim: number;
  spokes: number;
  dress: (d: Dresser) => void;
  /** Painted parts between the windows, as drawn from the side */
  posts?: Flat[];
}

export interface CarParts {
  gloss: THREE.BufferGeometry;
  matt: THREE.BufferGeometry;
  lamps: THREE.BufferGeometry;
  /** One wheel, its middle at the origin, its face to +z */
  wheel: THREE.BufferGeometry;
  /** Where the four wheels stand: x, y, z, and which side */
  wheels: Array<[number, number, number, 1 | -1]>;
  length: number;
}

type Sheet = "gloss" | "matt" | "lamps";
const BLACK = 0x0d0e10;
const GLASS = 0x10161b;
const CHROME = 0xd5d9dc;
const ROUND = 2.7;

const within = (shape: Flat, x: number, y: number): boolean =>
  shape.reduce((inside, [x1, y1], i) => {
    const [x0, y0] = shape[(i + shape.length - 1) % shape.length];
    return y1 > y !== y0 > y && x < ((x0 - x1) * (y - y1)) / (y0 - y1) + x1 ? !inside : inside;
  }, false);

class Dresser {
  readonly out: Record<Sheet, THREE.BufferGeometry[]> = { gloss: [], matt: [], lamps: [] };
  constructor(readonly spec: CarSpec, private readonly light: boolean) {}

  private at(y: number): Slice {
    const s = this.spec.slices;
    const above = s.findIndex((q) => q[0] > y);
    const i = above < 0 ? s.length - 2 : Math.max(0, above - 1);
    const k = THREE.MathUtils.clamp((y - s[i][0]) / (s[i + 1][0] - s[i][0]), 0, 1);
    return s[i].map((v, n) => v + (s[i + 1][n] - v) * k) as Slice;
  }
  private corners(y: number): [number, number] {
    const [rear, low, high] = this.spec.corner;
    const k = THREE.MathUtils.smoothstep(y, this.spec.belt - 0.12, this.spec.belt + 0.1);
    return [rear, low + (high - low) * k];
  }
  /** Half width of the body at a place along it */
  side(x: number, y: number): number {
    const [, back, front, half] = this.at(y);
    const [cr, cf] = this.corners(y);
    const d = x > front - cf ? (x - front + cf) / cf : x < back + cr ? (back + cr - x) / cr : 0;
    return half * Math.pow(1 - Math.pow(Math.min(1, d), ROUND), 1 / ROUND);
  }
  /** Where the nose (or the tail) stands at a height and a distance from the middle */
  end(z: number, y: number, dir: 1 | -1): number {
    const [, back, front, half] = this.at(y);
    const [cr, cf] = this.corners(y);
    const d = Math.pow(1 - Math.pow(Math.min(1, Math.abs(z) / half), ROUND), 1 / ROUND);
    return dir > 0 ? front - cf + cf * d : back + cr - cr * d;
  }

  body(): void {
    const { slices, belt, roof, paint, roofPaint } = this.spec;
    const ys: number[] = [];
    slices.slice(1).forEach(([y], i) => {
      const from = slices[i][0];
      const n = Math.max(1, Math.ceil((y - from) / (this.light ? 0.12 : 0.05)));
      for (let k = 0; k < n; k++) ys.push(from + ((y - from) * k) / n);
    });
    ys.push(slices[slices.length - 1][0]);
    const [turn, run] = this.light ? [6, 5] : [14, 12];
    const around = (y: number): Flat => {
      const [, back, front, half] = this.at(y);
      const [cr, cf] = this.corners(y);
      const right: Flat = [];
      for (let i = 0; i <= turn; i++) {
        const a = (i / turn) * (Math.PI / 2);
        right.push([front - cf + cf * Math.pow(Math.cos(a), 2 / ROUND), half * Math.pow(Math.sin(a), 2 / ROUND)]);
      }
      for (let i = 1; i < run; i++) right.push([front - cf + ((back + cr - front + cf) * i) / run, half]);
      for (let i = turn; i >= 0; i--) {
        const a = (i / turn) * (Math.PI / 2);
        right.push([back + cr - cr * Math.pow(Math.cos(a), 2 / ROUND), half * Math.pow(Math.sin(a), 2 / ROUND)]);
      }
      return [...right, ...right.slice(1, -1).reverse().map(([x, z]): [number, number] => [x, -z])];
    };
    const rings = ys.map(around);
    const n = rings[0].length;
    const pos: number[] = [];
    rings.forEach((r, i) => r.forEach(([x, z]) => pos.push(x, ys[i], z)));
    const index: number[] = [];
    for (let i = 0; i + 1 < rings.length; i++) {
      for (let k = 0; k < n; k++) {
        const [a, b] = [i * n + k, i * n + ((k + 1) % n)];
        index.push(a, a + n, b, b, a + n, b + n);
      }
    }
    for (const [i, up] of [[rings.length - 1, true], [0, false]] as const) {
      const mid = pos.length / 3;
      const r = rings[i];
      pos.push((r[0][0] + r[turn * 2 + run][0]) / 2, ys[i] + (up ? 0.012 : 0), 0);
      for (let k = 0; k < n; k++) {
        const [a, b] = [i * n + k, i * n + ((k + 1) % n)];
        index.push(...(up ? [a, mid, b] : [a, b, mid]));
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    const flat = g.toNonIndexed();
    const p = flat.getAttribute("position");
    const color = new Float32Array(p.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i += 3) {
      const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
      const z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
      const post = this.spec.posts?.some((q) => [i, i + 1, i + 2].every((j) => within(q, p.getX(j), p.getY(j)))) && Math.abs(z) > this.at(y)[3] * 0.72;
      c.setHex(y > roof ? roofPaint : y > belt && !post ? GLASS : paint);
      for (let k = 0; k < 3; k++) c.toArray(color, (i + k) * 3);
    }
    flat.setAttribute("color", new THREE.BufferAttribute(color, 3));
    this.out.gloss.push(flat);
  }

  /** Lays a flat drawing on the body. `place` turns a point of the drawing into one on the metal. */
  private lay(sheet: Sheet, color: number, shape: Flat, place: (a: number, b: number) => THREE.Vector3, lift: number, fine: number): void {
    const tri = THREE.ShapeUtils.triangulateShape(shape.map(([x, y]) => new THREE.Vector2(x, y)), []);
    let faces: Flat[] = tri.map((t) => t.map((i) => shape[i]));
    for (let turn = 0; turn < 7; turn++) {
      let cut = false;
      faces = faces.flatMap((f) => {
        const len = [0, 1, 2].map((i) => Math.hypot(f[i][0] - f[(i + 1) % 3][0], f[i][1] - f[(i + 1) % 3][1]));
        const i = len.indexOf(Math.max(...len));
        if (len[i] < fine) return [f];
        cut = true;
        const [a, b, c] = [f[i], f[(i + 1) % 3], f[(i + 2) % 3]];
        const m: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        return [[a, m, c], [m, b, c]];
      });
      if (!cut) break;
    }
    const pos: number[] = [];
    const nor: number[] = [];
    const e = 0.004;
    const middle = new THREE.Vector3(0, 0.7, 0);
    for (const f of faces) {
      const pts = f.map(([a, b]) => {
        const p = place(a, b);
        const u = place(a + e, b).sub(p);
        const v = place(a, b + e).sub(p);
        const out = u.cross(v).normalize();
        if (out.dot(middle.clone().sub(p).setY(0)) > 0) out.negate();
        return { p: p.addScaledVector(out, lift), out };
      });
      const wind = new THREE.Vector3().subVectors(pts[1].p, pts[0].p).cross(new THREE.Vector3().subVectors(pts[2].p, pts[0].p));
      if (wind.dot(pts[0].out) < 0) pts.reverse();
      pts.forEach(({ p, out }) => (pos.push(p.x, p.y, p.z), nor.push(out.x, out.y, out.z)));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    this.out[sheet].push(tinted(g, color));
  }
  /** Drawn from the side (x, y) and laid on both flanks */
  flank(sheet: Sheet, color: number, shape: Flat, lift = 0.004, fine = 0.16): void {
    for (const s of [-1, 1]) this.lay(sheet, color, shape, (x, y) => new THREE.Vector3(x, y, s * this.side(x, y)), lift + 0.006, this.light ? 0.4 : fine);
  }
  /** Drawn from the front or behind (z, y); `both` repeats it on the other side */
  face(dir: 1 | -1, sheet: Sheet, color: number, shape: Flat, lift = 0.004, both = false): void {
    for (const s of both ? [-1, 1] : [1]) this.lay(sheet, color, shape, (z, y) => new THREE.Vector3(this.end(z, y, dir), y, z * s), lift + 0.014, this.light ? 0.3 : 0.07);
  }
  strip(x0: number, y0: number, x1: number, y1: number, w: number): Flat {
    const [dx, dy] = [x1 - x0, y1 - y0];
    const l = Math.hypot(dx, dy);
    const [nx, ny] = [(-dy / l) * (w / 2), (dx / l) * (w / 2)];
    return [[x0 - nx, y0 - ny], [x1 - nx, y1 - ny], [x1 + nx, y1 + ny], [x0 + nx, y0 + ny]];
  }
  box(sheet: Sheet, color: number, w: number, h: number, d: number, x: number, y: number, z: number, both = true): void {
    for (const s of both ? [-1, 1] : [1]) this.out[sheet].push(tinted(new THREE.BoxGeometry(w, h, d).translate(x, y, z * s), color));
  }
  oval(dir: 1 | -1, color: number, r: number, y: number, flat = 0.66): void {
    const ring: Flat = Array.from({ length: 18 }, (_, i) => [Math.cos((i / 18) * Math.PI * 2) * r, y + Math.sin((i / 18) * Math.PI * 2) * r * flat]);
    this.face(dir, "gloss", color, ring, 0.012);
    this.face(dir, "gloss", BLACK, ring.map(([z, q]) => [z * 0.78, y + (q - y) * 0.74]), 0.015);
    this.face(dir, "gloss", color, [[-r * 0.13, y - r * flat * 0.8], [r * 0.13, y - r * flat * 0.8], [r * 0.13, y + r * flat * 0.8], [-r * 0.13, y + r * flat * 0.8]], 0.018);
    this.face(dir, "gloss", color, [[-r * 0.7, y + r * flat * 0.25], [r * 0.7, y + r * flat * 0.25], [r * 0.6, y + r * flat * 0.52], [-r * 0.6, y + r * flat * 0.52]], 0.018);
  }
  /** What every car has: arches, door gaps, handles, mirrors, number plates */
  usual(o: { doors: number[]; handles: Array<[number, number]>; mirror: [number, number]; mirrorPaint: number; plate: [number, number]; pillars: number[] }): void {
    const { axles, wheel, belt, roof } = this.spec;
    for (const x of axles) {
      const r = wheel + 0.065;
      const arc = (q: number): Flat => Array.from({ length: 17 }, (_, i) => {
        const a = -0.35 + (i / 16) * (Math.PI + 0.7);
        return [x + Math.cos(a) * q, Math.max(this.spec.slices[0][0] + 0.005, wheel + Math.sin(a) * q)];
      });
      this.flank("matt", 0x17181a, arc(r + 0.045), 0.005, 0.12);
      this.flank("matt", 0x050506, arc(r), 0.008, 0.12);
    }
    const low = this.spec.slices[1][0] + 0.05;
    for (const x of o.doors) this.flank("matt", 0x2a2c2f, this.strip(x, low, x, belt - 0.01, 0.009), 0.003);
    this.flank("matt", 0x2a2c2f, this.strip(o.doors[0], low, o.doors[o.doors.length - 1], low, 0.009), 0.003);
    for (const x of o.pillars) this.flank("matt", 0x08090a, this.strip(x, belt + 0.01, x - 0.05, roof - 0.02, 0.07), 0.004);
    for (const [x, y] of o.handles) this.box("gloss", this.spec.paint, 0.2, 0.032, 0.03, x, y, this.side(x, y) + 0.018);
    const [mx, my] = o.mirror;
    const mz = this.side(mx, my);
    this.box("matt", BLACK, 0.06, 0.05, 0.14, mx, my - 0.02, mz + 0.05);
    for (const s of [-1, 1]) this.out.gloss.push(tinted(new THREE.SphereGeometry(1, 12, 9).scale(0.085, 0.085, 0.125).translate(mx - 0.01, my + 0.045, s * (mz + 0.17)), o.mirrorPaint));
    const [front, rear] = o.plate;
    for (const [dir, y] of [[1, front], [-1, rear]] as const) {
      this.box("matt", 0xf5f5f1, 0.014, 0.115, 0.5, this.end(0, y, dir) + dir * 0.034, y, 0, false);
      this.box("matt", 0x22242a, 0.016, 0.05, 0.36, this.end(0, y, dir) + dir * 0.0345, y, 0, false);
    }
    this.box("matt", 0x101113, axles[1] - axles[0] + 0.7, 0.2, 1.4, (axles[0] + axles[1]) / 2, 0.29, 0, false); // underside
  }
  rails(color: number, x0: number, x1: number, y: number, z: number): void {
    this.box("gloss", color, x1 - x0, 0.026, 0.034, (x0 + x1) / 2, y + 0.045, z);
    for (const x of [x0 + 0.03, x1 - 0.03]) this.box("gloss", color, 0.09, 0.06, 0.034, x, y + 0.015, z);
  }
  fin(x: number, y: number, color: number): void {
    const s = new THREE.Shape([new THREE.Vector2(0.09, 0), new THREE.Vector2(-0.07, 0.07), new THREE.Vector2(-0.09, 0)]);
    this.out.gloss.push(tinted(new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false }).translate(x, y, -0.015), color));
  }
}

function wheelOf(r: number, rim: number, spokes: number): THREE.BufferGeometry {
  const w = 0.25;
  const parts: THREE.BufferGeometry[] = [];
  const tyre: Flat = [[r * 0.7, -w / 2], [r * 0.93, -w / 2], [r, -w / 2 + 0.035], [r, w / 2 - 0.035], [r * 0.93, w / 2], [r * 0.72, w / 2], [r * 0.7, w / 2 - 0.02]];
  parts.push(tinted(new THREE.LatheGeometry(tyre.map(([a, b]) => new THREE.Vector2(a, b)), 30).rotateX(Math.PI / 2), 0x141517));
  parts.push(tinted(new THREE.LatheGeometry([[r * 0.72, w / 2 - 0.004], [r * 0.685, w / 2 - 0.004], [r * 0.66, w / 2 - 0.05], [0.001, w / 2 - 0.1]].map(([a, b]) => new THREE.Vector2(a, b)), 30).rotateX(Math.PI / 2), 0x26282b));
  const dish = new THREE.TorusGeometry(r * 0.695, 0.011, 6, 36).translate(0, 0, w / 2 - 0.008);
  parts.push(tinted(dish, rim));
  for (let i = 0; i < spokes; i++) {
    for (const s of [-1, 1]) {
      const g = new THREE.BoxGeometry(r * 0.6, 0.026, 0.03).translate(r * 0.38, 0, 0);
      const p = g.getAttribute("position");
      for (let k = 0; k < p.count; k++) {
        const out = p.getX(k) / (r * 0.68);
        p.setXYZ(k, p.getX(k), p.getY(k) + s * (0.012 + out * 0.036), p.getZ(k) + w / 2 - 0.035 + out * 0.016);
      }
      g.computeVertexNormals();
      parts.push(tinted(g.rotateZ((i / spokes) * Math.PI * 2), rim));
    }
  }
  parts.push(tinted(new THREE.CylinderGeometry(r * 0.17, r * 0.2, 0.05, 14).rotateX(Math.PI / 2).translate(0, 0, w / 2 - 0.03), rim));
  parts.push(tinted(new THREE.CylinderGeometry(r * 0.1, r * 0.1, 0.054, 12).rotateX(Math.PI / 2).translate(0, 0, w / 2 - 0.028), 0x1b1c1f));
  return mergeTinted(parts.map(bare));
}

/** Only what every piece shares, so that they can be joined */
function bare(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const f = g.index ? g.toNonIndexed() : g;
  for (const name of Object.keys(f.attributes)) if (!["position", "normal", "color"].includes(name)) f.deleteAttribute(name);
  return f;
}

function build(spec: CarSpec, light: boolean): CarParts {
  const d = new Dresser(spec, light);
  d.body();
  spec.dress(d);
  const wheels: CarParts["wheels"] = [];
  for (const x of spec.axles) for (const s of [1, -1] as const) wheels.push([x, spec.wheel, s * (d.side(x, 0.6) - 0.11), s]);
  const join = (s: Sheet) => mergeTinted(d.out[s].map(bare));
  const xs = spec.slices.flatMap(([, a, b]) => [a, b]);
  return { gloss: join("gloss"), matt: join("matt"), lamps: join("lamps"), wheel: wheelOf(spec.wheel, spec.rim, spec.spokes), wheels, length: Math.max(...xs) - Math.min(...xs) };
}

const RED = 0xc4161c;
const LED = 0xfffbef;

/** Toyota Fortuner Legender, white with the black roof. */
export const fortunerLegender = (light: boolean): CarParts => build({
  slices: [
    [0.32, -2.12, 2.08, 0.84], [0.44, -2.28, 2.3, 0.9], [0.56, -2.34, 2.37, 0.918], [0.76, -2.37, 2.395, 0.926], [0.92, -2.37, 2.36, 0.926], [0.98, -2.36, 2.29, 0.925],
    [1.02, -2.35, 2.17, 0.922], [1.06, -2.34, 1.94, 0.918], [1.1, -2.34, 1.62, 0.912], [1.13, -2.33, 1.31, 0.902], [1.16, -2.33, 1.07, 0.885],
    [1.35, -2.27, 0.72, 0.83], [1.55, -2.16, 0.35, 0.765], [1.68, -2.06, 0.1, 0.715], [1.74, -1.98, -0.05, 0.68], [1.78, -1.85, -0.25, 0.6], [1.8, -1.6, -0.5, 0.45],
  ],
  corner: [0.32, 0.5, 0.3], belt: 1.16, roof: 1.68, paint: 0xf3f4f2, roofPaint: 0x0b0c0e, axles: [-1.345, 1.4], wheel: 0.39, rim: 0x9da2a7, spokes: 6,
  dress: (d) => {
    d.usual({ doors: [0.98, 0.02, -0.9], handles: [[0.2, 0.98], [-0.72, 0.99]], mirror: [0.78, 1.14], mirrorPaint: 0x0b0c0e, plate: [0.62, 0.86], pillars: [0.02, -0.92, -1.62] });
    // Split grille: a slim upper one between the lamps, the big mesh mouth below
    d.face(1, "matt", BLACK, [[-0.5, 0.83], [0.5, 0.83], [0.58, 0.97], [-0.58, 0.97]], 0.005);
    d.face(1, "gloss", 0x4a4e52, [[-0.52, 0.9], [0.52, 0.9], [0.53, 0.915], [-0.53, 0.915]], 0.012);
    d.oval(1, CHROME, 0.095, 0.9);
    d.face(1, "matt", 0x08090a, [[-0.46, 0.46], [0.46, 0.46], [0.66, 0.73], [0.6, 0.77], [-0.6, 0.77], [-0.66, 0.73]], 0.005);
    for (let i = 0; i < 4; i++) d.face(1, "gloss", 0x34373a, [[-0.5 - i * 0.035, 0.51 + i * 0.062], [0.5 + i * 0.035, 0.51 + i * 0.062], [0.5 + i * 0.035, 0.522 + i * 0.062], [-0.5 - i * 0.035, 0.522 + i * 0.062]], 0.009);
    d.face(1, "gloss", 0xaeb4b8, [[-0.62, 0.35], [0.62, 0.35], [0.7, 0.43], [-0.7, 0.43]], 0.012);
    d.face(1, "matt", BLACK, [[0.7, 0.5], [0.83, 0.52], [0.86, 0.78], [0.74, 0.7]], 0.006, true);
    d.face(1, "lamps", LED, [[0.74, 0.56], [0.79, 0.565], [0.8, 0.65], [0.75, 0.64]], 0.01, true);
    // Slanting headlamps that run round the corner, each with a white line beneath
    d.face(1, "gloss", 0x1a1d20, [[0.52, 0.85], [0.82, 0.88], [0.84, 0.99], [0.56, 0.955]], 0.007, true);
    d.flank("gloss", 0x1a1d20, [[2.18, 0.88], [1.72, 0.97], [1.78, 1.015], [2.14, 0.99]], 0.006);
    d.face(1, "lamps", LED, [[0.53, 0.852], [0.84, 0.878], [0.84, 0.9], [0.55, 0.876]], 0.012, true);
    for (const z of [0.6, 0.69, 0.78]) d.face(1, "lamps", LED, [[z, 0.915], [z + 0.055, 0.919], [z + 0.055, 0.958], [z, 0.95]], 0.012, true);
    // Side: black step, bright line under the glass that kicks up behind
    d.box("matt", 0x131416, 1.9, 0.05, 0.2, 0.02, 0.37, 0.92);
    d.box("gloss", 0x9da2a7, 1.8, 0.012, 0.03, 0.02, 0.398, 1.0);
    d.flank("gloss", CHROME, d.strip(0.86, 1.172, -1.52, 1.19, 0.018), 0.008);
    d.flank("gloss", CHROME, d.strip(-1.52, 1.19, -1.86, 1.36, 0.018), 0.008);
    d.flank("gloss", 0xf3f4f2, [[-1.62, 1.158], [-2.2, 1.158], [-2.19, 1.33], [-1.9, 1.31]], 0.02, 0.07);
    d.rails(0x8c9195, -1.6, 0.1, 1.755, 0.6);
    // Tail: slim red lamps joined by a dark bar
    d.face(-1, "gloss", 0x111214, [[-0.46, 1.03], [0.46, 1.03], [0.46, 1.1], [-0.46, 1.1]], 0.007);
    d.face(-1, "lamps", RED, [[0.4, 1.035], [0.86, 1.06], [0.87, 1.14], [0.4, 1.095]], 0.009, true);
    d.flank("lamps", RED, [[-2.2, 1.07], [-1.96, 1.1], [-1.98, 1.13], [-2.2, 1.14]], 0.007);
    d.oval(-1, CHROME, 0.075, 1.065);
    d.face(-1, "matt", BLACK, [[-0.72, 0.36], [0.72, 0.36], [0.82, 0.52], [-0.82, 0.52]], 0.006);
    d.face(-1, "gloss", 0xaeb4b8, [[-0.42, 0.35], [0.42, 0.35], [0.46, 0.41], [-0.46, 0.41]], 0.012);
    d.face(-1, "lamps", 0x9c1216, [[0.62, 0.55], [0.82, 0.55], [0.82, 0.59], [0.62, 0.59]], 0.008, true);
    d.box("gloss", 0x0b0c0e, 0.26, 0.03, 1.16, -1.93, 1.765, 0, false); // spoiler
    d.fin(-1.55, 1.8, 0x0b0c0e);
  },
}, light);

/** Range Rover Autobiography, black. */
export const rangeRover = (light: boolean): CarParts => build({
  slices: [
    [0.3, -2.15, 2.24, 0.9], [0.42, -2.36, 2.44, 0.96], [0.6, -2.45, 2.505, 0.988], [0.85, -2.46, 2.526, 0.998], [1.0, -2.44, 2.5, 0.995], [1.05, -2.42, 2.43, 0.992],
    [1.09, -2.4, 2.24, 0.988], [1.12, -2.39, 1.94, 0.984], [1.145, -2.38, 1.58, 0.974], [1.17, -2.37, 1.24, 0.95],
    [1.4, -2.24, 0.84, 0.885], [1.62, -2.08, 0.43, 0.82], [1.74, -1.98, 0.16, 0.775], [1.79, -1.9, 0, 0.72], [1.82, -1.75, -0.25, 0.62], [1.838, -1.5, -0.5, 0.45],
  ],
  corner: [0.36, 0.42, 0.3], belt: 1.17, roof: 1.74, paint: 0x121417, roofPaint: 0x0a0b0d, axles: [-1.357, 1.64], wheel: 0.405, rim: 0xc3c7ca, spokes: 7,
  dress: (d) => {
    d.usual({ doors: [1.02, 0.02, -1.0], handles: [], mirror: [0.84, 1.17], mirrorPaint: 0x121417, plate: [0.67, 0.72], pillars: [0.02, -1.02, -1.72] });
    for (const x of [0.2, -0.82]) d.flank("gloss", 0x2e3236, d.strip(x + 0.12, 1.01, x - 0.12, 1.01, 0.03), 0.004); // flush handles
    // One wide grille with bright cross bars, the lamps level beside it
    d.face(1, "matt", BLACK, [[-0.52, 0.86], [0.52, 0.86], [0.54, 1.0], [-0.54, 1.0]], 0.005);
    for (let i = 0; i < 3; i++) d.face(1, "gloss", 0xb4b9bd, [[-0.5, 0.882 + i * 0.044], [0.5, 0.882 + i * 0.044], [0.5, 0.897 + i * 0.044], [-0.5, 0.897 + i * 0.044]], 0.012);
    d.face(1, "gloss", 0x1b1f23, [[0.56, 0.86], [0.93, 0.87], [0.94, 0.99], [0.56, 1.0]], 0.006, true);
    d.face(1, "lamps", LED, [[0.56, 0.982], [0.93, 0.972], [0.93, 0.99], [0.56, 1.0]], 0.012, true);
    for (const z of [0.62, 0.74, 0.85]) d.face(1, "lamps", LED, [[z, 0.895], [z + 0.06, 0.897], [z + 0.06, 0.95], [z, 0.95]], 0.012, true);
    d.flank("gloss", 0x1b1f23, [[2.42, 0.88], [2.12, 0.92], [2.12, 0.97], [2.42, 0.985]], 0.006);
    d.face(1, "matt", 0x090a0b, [[-0.86, 0.46], [0.86, 0.46], [0.9, 0.58], [-0.9, 0.58]], 0.005);
    d.face(1, "gloss", 0xb4b9bd, [[-0.86, 0.445], [0.86, 0.445], [0.87, 0.468], [-0.87, 0.468]], 0.012);
    d.face(1, "gloss", 0xb4b9bd, [[-0.8, 0.515], [0.8, 0.515], [0.8, 0.528], [-0.8, 0.528]], 0.01);
    // The three upright blades on the front door, and the bright line low on the sides
    for (const x of [0.86, 0.9, 0.94]) d.flank("gloss", 0xb4b9bd, d.strip(x, 0.56, x, 0.98, 0.016), 0.009);
    d.flank("gloss", 0xb4b9bd, d.strip(1.0, 0.5, -0.8, 0.5, 0.018), 0.007);
    d.flank("gloss", 0x5a6066, d.strip(1.0, 1.176, -2.1, 1.176, 0.012), 0.006);
    // Tail: black uprights with thin red lamps, joined by a black band
    d.face(-1, "gloss", 0x060708, [[0.78, 0.74], [0.93, 0.74], [0.93, 1.12], [0.78, 1.12]], 0.006, true);
    d.face(-1, "lamps", RED, [[0.8, 0.8], [0.835, 0.8], [0.835, 1.1], [0.8, 1.1]], 0.011, true);
    d.face(-1, "lamps", RED, [[0.87, 0.8], [0.89, 0.8], [0.89, 1.1], [0.87, 1.1]], 0.011, true);
    d.face(-1, "gloss", 0x060708, [[-0.78, 0.97], [0.78, 0.97], [0.78, 1.05], [-0.78, 1.05]], 0.006);
    d.face(-1, "matt", 0x090a0b, [[-0.8, 0.36], [0.8, 0.36], [0.86, 0.52], [-0.86, 0.52]], 0.006);
    d.face(-1, "gloss", 0xb4b9bd, [[-0.8, 0.5], [0.8, 0.5], [0.8, 0.516], [-0.8, 0.516]], 0.012);
    d.box("gloss", 0x0a0b0d, 0.3, 0.03, 1.3, -1.9, 1.8, 0, false);
    d.fin(-1.6, 1.835, 0x0a0b0d);
  },
}, light);

/** Toyota Innova Hycross, silver. */
export const innovaHycross = (light: boolean): CarParts => build({
  slices: [
    [0.25, -2.1, 2.1, 0.83], [0.4, -2.27, 2.3, 0.89], [0.6, -2.34, 2.37, 0.917], [0.85, -2.35, 2.36, 0.924], [0.95, -2.34, 2.28, 0.922], [1.0, -2.33, 2.13, 0.92],
    [1.05, -2.32, 1.86, 0.914], [1.09, -2.31, 1.6, 0.905], [1.12, -2.3, 1.4, 0.892],
    [1.3, -2.23, 1.03, 0.845], [1.5, -2.11, 0.55, 0.785], [1.64, -1.99, 0.16, 0.735], [1.71, -1.88, -0.1, 0.69], [1.75, -1.7, -0.35, 0.58], [1.768, -1.45, -0.6, 0.42],
  ],
  corner: [0.34, 0.52, 0.32], belt: 1.12, roof: 1.64, paint: 0xb7bcc1, roofPaint: 0xb7bcc1, axles: [-1.43, 1.42], wheel: 0.355, rim: 0xc3c7ca, spokes: 5,
  posts: [[[1.36, 1.115], [1.12, 1.115], [0.02, 1.645], [0.1, 1.645]], [[-1.52, 1.115], [-2.25, 1.115], [-1.98, 1.645], [-1.7, 1.645], [-1.92, 1.42]]],
  dress: (d) => {
    const paint = d.spec.paint;
    d.usual({ doors: [1.02, 0.04, -0.95], handles: [[0.24, 0.95], [-0.74, 0.96]], mirror: [0.94, 1.12], mirrorPaint: paint, plate: [0.44, 0.84], pillars: [0.04, -0.93] });
    // Painted pillars: beside the windscreen, and the broad one at the back
    for (const post of d.spec.posts!) d.flank("gloss", paint, post, 0.022, 0.07);
    d.flank("gloss", CHROME, d.strip(1.08, 1.13, -1.5, 1.13, 0.016), 0.009);
    // Six-sided grille edged with chrome
    d.face(1, "gloss", CHROME, [[-0.5, 0.5], [0.5, 0.5], [0.66, 0.74], [0.56, 0.95], [-0.56, 0.95], [-0.66, 0.74]], 0.006);
    d.face(1, "matt", 0x0b0c0e, [[-0.485, 0.515], [0.485, 0.515], [0.635, 0.74], [0.54, 0.932], [-0.54, 0.932], [-0.635, 0.74]], 0.01);
    for (let i = 0; i < 6; i++) {
      const y = 0.555 + i * 0.062;
      const w = 0.61 - Math.abs(y - 0.74) * 0.6;
      d.face(1, "gloss", 0x33373b, [[-w, y], [w, y], [w, y + 0.014], [-w, y + 0.014]], 0.014);
    }
    d.oval(1, CHROME, 0.1, 0.82);
    d.face(1, "gloss", 0x1b1f23, [[0.58, 0.86], [0.86, 0.9], [0.87, 0.99], [0.58, 0.955]], 0.007, true);
    d.flank("gloss", 0x1b1f23, [[2.16, 0.9], [1.72, 0.97], [1.76, 1.0], [2.1, 0.99]], 0.006);
    d.face(1, "lamps", LED, [[0.59, 0.935], [0.87, 0.968], [0.87, 0.985], [0.59, 0.952]], 0.012, true);
    for (const z of [0.63, 0.74]) d.face(1, "lamps", LED, [[z, 0.878], [z + 0.075, 0.888], [z + 0.075, 0.925], [z, 0.918]], 0.012, true);
    d.face(1, "matt", BLACK, [[0.68, 0.5], [0.83, 0.52], [0.85, 0.64], [0.72, 0.6]], 0.006, true);
    d.face(1, "gloss", 0x8b9095, [[-0.6, 0.31], [0.6, 0.31], [0.66, 0.36], [-0.66, 0.36]], 0.01);
    d.flank("matt", 0x17181a, [[1.0, 0.34], [-0.96, 0.34], [-0.96, 0.42], [1.0, 0.42]], 0.006);
    // Tail lamps that run round the corner
    d.face(-1, "lamps", RED, [[0.34, 1.0], [0.88, 1.0], [0.89, 1.1], [0.34, 1.05]], 0.009, true);
    d.flank("lamps", RED, [[-2.2, 1.0], [-1.86, 1.06], [-1.88, 1.085], [-2.2, 1.1]], 0.007);
    d.face(-1, "gloss", CHROME, [[-0.34, 1.0], [0.34, 1.0], [0.34, 1.025], [-0.34, 1.025]], 0.01);
    d.oval(-1, CHROME, 0.075, 1.07);
    d.face(-1, "matt", BLACK, [[-0.72, 0.3], [0.72, 0.3], [0.84, 0.48], [-0.84, 0.48]], 0.006);
    d.box("gloss", paint, 0.26, 0.03, 1.2, -1.88, 1.73, 0, false);
    d.fin(-1.5, 1.768, paint);
  },
}, light);
