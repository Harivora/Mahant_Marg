import * as THREE from "three";
import { mergeTinted, tinted } from "./batch3D";
import { at } from "./streetKit3D";

/**
 * Shree Ram Flyover, from Kalawad Road over KKV Circle. Everything is in the road's own frame:
 * x along Kalawad Road, z across it. The lines are printed by scripts/build-rajkot.py.
 */
type Line = Array<[number, number]>;
const MIDDLE: Line = [
  [-820, 0], [-860, 3.4], [-900, 9.1], [-940, 16.9], [-980, 25.4], [-1020, 33], [-1060, 37.6], [-1100, 40.1], [-1180, 44.9], [-1260, 49.1], [-1340, 53.6],
  [-1420, 58.1], [-1500, 60.5], [-1540, 63.3], [-1580, 69.1], [-1620, 77.3], [-1700, 94.5], [-1780, 111.1], [-1860, 126.2], [-1936, 140.5],
];
/** Side roads under the flyover, on the Mandir's side and opposite */
const SIDES: [Line, Line] = [
  [[-790, -12.9], [-840, -13], [-883, -9], [-1022, 18], [-1058, 23], [-1548, 52]],
  [[-790, 12.9], [-862, 17], [-975, 38], [-1058, 52], [-1548, 77]],
];
/** How high the deck stands above the street */
const RISE: Line = [[at(-385), 0], [at(-515), 6.4], [at(-690), 6.4], [at(-770), 8.6], [at(-885), 8.6], [at(-965), 6.4], [at(-1410), 6.4], [at(-1540), 0]];
const END = at(-1540);
const HALF = 8.3;

const ease = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
const along = (line: Line, x: number, shape = (t: number) => t) => {
  if (x >= line[0][0]) return line[0][1];
  for (let i = 1; i < line.length; i++) {
    const [x0, v0] = line[i - 1];
    const [x1, v1] = line[i];
    if (x >= x1) return v0 + (v1 - v0) * shape((x - x0) / (x1 - x0));
  }
  return line[line.length - 1][1];
};

/** 0 on the ordinary road, 1 where it has opened out into the flyover and its two side roads */
export const flare = (lx: number) => ease((at(-335) - lx) / 37);
export const flyoverRise = (lx: number) => along(RISE, lx, ease);
/** Where a lane runs here: the inner lanes climb the flyover, the outer ones take the side roads. */
export const westLane = (lx: number, z: number) =>
  Math.abs(z) < 4 ? along(MIDDLE, lx) + z * (1 + 0.5 * flare(lx)) : z + (along(SIDES[z < 0 ? 0 : 1], lx) - z) * flare(lx);

export function buildFlyover3D({ isEvening, lowQuality }: { isEvening: boolean; lowQuality: boolean }): THREE.Group {
  const group = new THREE.Group();
  group.name = "shreeRamFlyover";
  const parts: THREE.BufferGeometry[] = [];
  const glow: THREE.BufferGeometry[] = [];
  const c = isEvening
    ? { tar: 0x3a3a44, stone: 0x6d6974, panel: [0x625e69, 0x696570], white: 0xb9bcc6, yellow: 0xb8871c, black: 0x1c1c20 }
    : { tar: 0x55514c, stone: 0xc9c3b7, panel: [0xbdb6a9, 0xc6bfb2], white: 0xe9e6dd, yellow: 0xe0a81f, black: 0x222224 };

  const spot = (x: number) => {
    const slope = (along(MIDDLE, x + 2) - along(MIDDLE, x - 2)) / 4;
    const l = Math.hypot(1, slope);
    // `side` points to plus z, square to the deck
    return { x, y: 0.14 + flyoverRise(x), z: along(MIDDLE, x), sx: -slope / l, sz: 1 / l, turn: -Math.atan(slope) };
  };
  type Spot = ReturnType<typeof spot>;
  const point = (s: Spot, off: number, y: number) => [s.x + s.sx * off, y, s.z + s.sz * off];
  /** One face of the deck between two stations */
  const face = (a: Spot, b: Spot, p: [number, number], q: [number, number], color: number) => {
    const v = [point(a, ...p), point(b, ...p), point(b, ...q), point(a, ...p), point(b, ...q), point(a, ...q)].flat();
    const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
    g.computeVertexNormals();
    parts.push(tinted(g, color));
  };
  const step = lowQuality ? 5 : 2.5;
  const stations: Spot[] = [];
  for (let x = at(-385); x > END; x -= stations.length * step < 160 ? step : step * 4) stations.push(spot(x));
  stations.push(spot(END));
  stations.slice(1).forEach((b, i) => {
    const a = stations[i];
    const near = i * step < 160;
    // the same shape at both ends, at each end's own height
    const run = (o0: number, h0: number, o1: number, h1: number, color: number) => {
      const v = [point(a, o0, a.y + h0), point(b, o0, b.y + h0), point(b, o1, b.y + h1), point(a, o0, a.y + h0), point(b, o1, b.y + h1), point(a, o1, a.y + h1)].flat();
      const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
      g.computeVertexNormals();
      parts.push(tinted(g, color));
    };
    run(-HALF, 0, HALF, 0, c.tar);
    for (const s of [-1, 1]) {
      run(s * (HALF - 0.35), 0, s * (HALF - 0.25), 0.95, near && i % 2 ? c.yellow : near ? c.black : c.stone);
      run(s * (HALF - 0.25), 0.95, s * HALF, 0.95, c.stone);
      run(s * HALF, 0.95, s * HALF, -0.55, c.stone);
      run(s * (HALF - 0.62), 0.012, s * (HALF - 0.78), 0.012, c.white);
      if (Math.floor(-a.x / 5) % 2) run(s * 4.05, 0.012, s * 4.2, 0.012, c.white);
      // solid ramp near the ground, open beams higher up
      if (Math.min(a.y, b.y) < 5) face(a, b, [s * HALF, 0], [s * HALF, Math.max(a.y, b.y) - 0.5], c.panel[i % 2]);
      else {
        run(s * HALF, -0.55, s * 5.4, -0.75, c.panel[0]);
        run(s * 5.4, -0.75, s * 5, -1.9, c.panel[1]);
      }
    }
    if (Math.min(a.y, b.y) >= 5) run(-5, -1.9, 5, -1.9, c.panel[0]);
    // barrier down the middle
    for (const s of [-1, 1]) run(s * 0.3, 0, s * 0.12, 0.85, near && i % 2 ? c.yellow : near ? c.black : c.stone);
    run(-0.12, 0.85, 0.12, 0.85, c.stone);
  });

  const box = (s: Spot, w: number, h: number, d: number, y: number, color: number, off = 0, list = parts) =>
    list.push(tinted(new THREE.BoxGeometry(w, h, d).translate(0, 0, off).rotateY(s.turn).translate(s.x, y, s.z), color));
  // closed face where the solid ramp gives way to pillars
  for (let i = 1; i < stations.length; i++) {
    const [a, b] = [stations[i - 1], stations[i]];
    if ((a.y < 5) !== (b.y < 5)) box(a.y < 5 ? a : b, 0.5, 4.6, HALF * 2, 2.3, c.panel[0]);
  }
  for (let x = at(-520); x > END; x -= 27) {
    const s = spot(x);
    if (s.y < 5.3) continue;
    box(s, 1.7, s.y - 3.4, 2.6, (s.y - 3.4) / 2, c.stone);
    const cap = new THREE.CylinderGeometry(5.1, 1.7, 1.5, 4, 1).rotateY(Math.PI / 4).scale(0.36, 1, 1.35);
    parts.push(tinted(cap.toNonIndexed().rotateY(s.turn).translate(s.x, s.y - 2.65, s.z), c.stone));
    box(s, 2.7, 0.7, 0.05, 0.75, c.yellow, 1.33);
    box(s, 2.7, 0.7, 0.05, 0.75, c.yellow, -1.33);
  }
  // twin lamps on the middle barrier
  for (let x = at(-398); x > END; x -= 30) {
    const s = spot(x);
    box(s, 0.16, 8, 0.16, s.y + 4.8, 0x6d767c);
    box(s, 0.1, 0.1, 4.4, s.y + 8.7, 0x6d767c);
    for (const o of [-1, 1]) box(s, 0.32, 0.12, 0.9, s.y + 8.62, isEvening ? 0xffe2a4 : 0xe6e8e6, o * 2.1, isEvening ? glow : parts);
  }
  [...parts, ...glow].forEach((g) => g.deleteAttribute("uv"));
  const mesh = new THREE.Mesh(mergeTinted(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }));
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  if (glow.length) group.add(new THREE.Mesh(mergeTinted(glow), new THREE.MeshBasicMaterial({ vertexColors: true })));
  return group;
}
