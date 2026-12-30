import * as THREE from "three";
import { mergeTinted, tinted } from "./batch3D";
import { champoTree, clippedBush, jaliTexture, LEAF, plain, tiledPanel } from "./gardenKit3D";
import { Garden, lightPole } from "./mandirCourt3D";
import { courses, rect, turned, type P2 } from "./mandir3D";

/**
 * The Kalawad Road side of the courtyard as photographed: Gate No. 3, the iron gate Swamishri comes in by,
 * the spear railing with its white globes, and the granite planters along it. In the gate's own space:
 * +z looks into the courtyard, +x runs toward Akshar Brahm Sankul.
 */
export const GATE3 = { x: 12, z: 55.5, turn: Math.atan2(-0.3432, -0.9393), half: 27.68, open: 2.85 };

const RUST = 0x8c4026;
const WALL = 0xd2a896;

/** Spear railing on a low wall of pink slabs, from a to b along x. */
function spearRailing(k: Garden, a: number, b: number): void {
  const len = b - a;
  const mid = (a + b) / 2;
  k.box(WALL, len, 0.95, 0.42, mid, 0.475, 0);
  k.box(0xbd8d7a, len, 0.09, 0.54, mid, 0.985, 0);
  k.box(0xb98672, len, 0.12, 0.48, mid, 0.06, 0);
  for (let x = a + 1.2; x < b - 0.3; x += 1.2) for (const s of [-1, 1]) k.box(0xb08271, 0.018, 0.78, 0.01, x, 0.52, s * 0.213);
  for (const y of [1.14, 1.3, 2.02]) k.box(RUST, len, 0.05, 0.05, mid, y, 0);
  const spear = mergeTinted([
    tinted(new THREE.BoxGeometry(0.03, 1.2, 0.03).translate(0, 1.62, 0), RUST),
    tinted(new THREE.ConeGeometry(0.045, 0.16, 4).translate(0, 2.29, 0), RUST),
    tinted(new THREE.OctahedronGeometry(0.05).scale(1, 0.7, 0.6).translate(0, 2.14, 0), RUST),
    tinted(new THREE.OctahedronGeometry(0.06).scale(1, 1, 0.5).translate(0, 1.22, 0), RUST),
  ]);
  const n = Math.round(len / 0.2);
  for (let i = 0; i < n; i++) k.raw(spear.clone().translate(a + ((i + 0.5) * len) / n, 0, 0));
  const posts = Math.max(1, Math.round(len / 4.7));
  for (let i = 0; i <= posts; i++) {
    const x = Math.min(b - 0.12, Math.max(a + 0.12, a + (i * len) / posts));
    k.put(turned([[0.13, 1.02], [0.13, 1.14], [0.075, 1.2], [0.075, 2.3], [0.12, 2.36], [0.12, 2.42], [0.06, 2.46], [0.06, 2.56]], 10), 0x7a3a26, x, 0, 0);
    k.light(new THREE.SphereGeometry(0.17, 14, 10), x, 2.7, 0);
  }
}

/** Granite planters in one long bed that steps forward at every clipped tree. */
function steppedBed(k: Garden, a: number, b: number, bays: number[]): void {
  const edge: P2[] = [[a, 0.3]];
  for (const x of bays) edge.push([x - 0.85, 1.55], [x - 0.85, 2.25], [x + 0.85, 2.25], [x + 0.85, 1.55]);
  edge.splice(1, 0, [a, 1.55]);
  edge.push([b, 1.55], [b, 0.3]);
  // the outline runs the other way round from the courtyard side
  k.planter(edge.reverse(), 0.52, 0.2);
}

/** Two-tiered cone of clipped green. */
const topiary = () =>
  clippedBush([[0.3, 0.02], [0.62, 0.2], [0.66, 0.5], [0.42, 0.82], [0.3, 0.9], [0.42, 1.02], [0.4, 1.3], [0.2, 1.62], [0.03, 1.78]], LEAF.deep, 71, 0.17);

/** Round-headed tree of the long west planters. */
const roundTree = () =>
  mergeTinted([
    plain(tinted(turned([[0.14, 0], [0.1, 0.5], [0.09, 1.2]], 8).toNonIndexed(), 0x6b5746)),
    clippedBush([[0.1, 0.72], [0.95, 0.86], [1.42, 1.3], [1.5, 1.85], [1.25, 2.4], [0.72, 2.78], [0.04, 2.92]], LEAF.deep, 72, 0.24),
  ]);

const flowering = (color: number, seed: number) => () => {
  const parts = [clippedBush([[0.1, 0], [0.42, 0.12], [0.46, 0.34], [0.26, 0.58], [0.03, 0.66]], LEAF.fresh, seed, 0.2)];
  // Small open flowers: five rounded petals round a yellow eye
  for (let i = 0; i < 13; i++) {
    const [q, r] = [i * 2.4, 0.12 + ((i * 7) % 5) * 0.085];
    const lean = r * 1.7;
    for (let f = 0; f < 6; f++) {
      const bit = new THREE.SphereGeometry(f ? 0.036 : 0.02, 5, 3).scale(1, 0.4, 0.75).toNonIndexed();
      if (f) bit.translate(0.042, 0, 0).rotateY((f / 5) * Math.PI * 2);
      else bit.translate(0, 0.014, 0);
      parts.push(plain(tinted(bit.rotateZ(-lean).rotateY(-q).translate(Math.cos(q) * r, 0.72 - r * r * 1.35, Math.sin(q) * r), f ? color : 0xf4c531)));
    }
  }
  return mergeTinted(parts);
};

/** Tall steel pole with a long saffron pennant. The caller lets the pennant fly. */
function pennant(k: Garden, group: THREE.Group, flags: THREE.Mesh[], cloth: THREE.Material, x: number, z: number, h: number): void {
  k.put(new THREE.CylinderGeometry(0.035, 0.06, h, 8), 0xb9bcc0, x, h / 2, z);
  k.put(new THREE.SphereGeometry(0.08, 8, 6), 0xd8a53a, x, h + 0.05, z);
  const geo = new THREE.PlaneGeometry(1.9, 1.05, 12, 4);
  const p = geo.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const u = (p.getX(i) + 0.95) / 1.9;
    p.setY(i, p.getY(i) * (1 - u) - u * 0.12);
  }
  const flag = new THREE.Mesh(geo, cloth);
  flag.position.set(x + 0.97, h - 0.55, z);
  group.add(flag);
  flags.push(flag);
}

export interface Roadside {
  /** The iron gate alone, so that it can be pointed at */
  gate: THREE.Group;
  /** Its two leaves, and how far they stand open: 0 shut, 1 wide open into the courtyard */
  leaves: THREE.Group[];
  setOpen: (share: number) => void;
  rest: THREE.Group;
  flags: THREE.Mesh[];
}

export function buildRoadside3D(isEvening: boolean): Roadside {
  const flags: THREE.Mesh[] = [];
  const cloth = new THREE.MeshStandardMaterial({ color: 0xe8641b, side: THREE.DoubleSide, roughness: 0.75 });
  const place = (o: THREE.Object3D) => {
    o.position.set(GATE3.x, 0, GATE3.z);
    o.rotation.y = GATE3.turn;
    return o;
  };
  const { half, open } = GATE3;

  // ---- The gate: two leaves of square bars between low red piers ------------------------------------
  const main = new Garden(isEvening);
  const leaves: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    let g = main;
    const x = s * (open + 0.42);
    g.box(0xa3492f, 0.8, 1.08, 0.62, x, 0.54, 0);
    g.box(0x8c3b25, 0.9, 0.1, 0.72, x, 1.12, 0);
    g.box(0x8c3b25, 0.88, 0.14, 0.7, x, 0.07, 0);
    for (const f of [-1, 1]) {
      g.put(new THREE.BoxGeometry(0.34, 0.34, 0.03).rotateZ(Math.PI / 4), 0x86381f, x, 0.62, f * 0.32);
      g.put(new THREE.OctahedronGeometry(0.1).scale(1, 1, 0.4), 0xb9603f, x, 0.62, f * 0.345);
    }
    // Square iron post the leaf hangs from
    g.box(RUST, 0.13, 2.4, 0.13, s * (open - 0.02), 1.2, 0);
    g.put(new THREE.ConeGeometry(0.11, 0.2, 4).rotateY(Math.PI / 4), RUST, s * (open - 0.02), 2.5, 0);
    for (const y of [0.45, 1.95]) g.put(new THREE.CylinderGeometry(0.035, 0.035, 0.2, 8), 0x5d2a1a, s * (open - 0.1), y, 0.05);
    // The leaf itself, hung so that it can swing
    g = new Garden(isEvening);
    const [in0, out0] = [0.03, open - 0.12];
    const w = out0 - in0;
    const cx = s * ((in0 + out0) / 2);
    for (const e of [in0 + 0.04, out0 - 0.04]) g.box(RUST, 0.08, 2.14, 0.07, s * e, 1.19, 0);
    for (const y of [0.16, 0.4, 1.12, 1.4, 2.2]) g.box(RUST, w, 0.065, 0.06, cx, y, 0);
    const n = 15;
    for (let i = 0; i < n; i++) {
      const bx = s * (in0 + 0.08 + ((w - 0.16) * (i + 0.5)) / n);
      g.box(RUST, 0.028, 2.02, 0.028, bx, 1.2, 0);
      g.put(new THREE.ConeGeometry(0.045, 0.18, 4), RUST, bx, 2.42, 0);
      g.put(new THREE.OctahedronGeometry(0.05).scale(1, 0.7, 0.6), RUST, bx, 2.28, 0);
      // Cast flowers on the bars, and rings between the rails
      for (const y of [0.76, 1.8]) g.put(new THREE.OctahedronGeometry(0.052).scale(1, 1, 0.5), 0x9a4a2e, bx, y, 0);
      for (const y of [0.28, 1.26]) g.put(new THREE.TorusGeometry(0.06, 0.013, 4, 10), 0x9a4a2e, bx + s * (w / n) * 0.5, y, 0);
    }
    // The solid half of each leaf shows as a close lattice
    g.stone.add(new THREE.MeshStandardMaterial({ map: jaliTexture("diamond", "#7d3823", null), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6 }), tiledPanel(w - 0.1, 0.66, 0.24), cx, 0.77, -0.015);
    if (s > 0) g.box(0x4a4a4c, 0.07, 0.3, 0.09, 0, 1.24, 0.04); // latch
    const hung = g.build("gateLeaf");
    hung.position.x = -s * (open - 0.1);
    const leaf = new THREE.Group();
    leaf.position.x = s * (open - 0.1);
    leaf.add(hung);
    leaves.push(leaf);
  }
  const g = main;
  // White post and boards on the left of the gate
  g.box(0xf2f0ec, 0.1, 2.75, 0.1, -open - 0.98, 1.38, 0.26);
  g.put(new THREE.SphereGeometry(0.09, 10, 8), 0x55565a, -open - 0.98, 2.82, 0.26);
  g.box(0xf4f1ea, 1.5, 1.25, 0.05, -open - 2.05, 1.95, 0.3);
  g.sign({ w: 1.42, h: 1.17, bg: "#fdfbf6", border: "#b5432a", lines: [
    { text: "ગેટ નં. ૩", size: 0.29, color: "#a12a1c", y: 0.36 },
    { text: "GATE NO. 3", size: 0.18, color: "#5b2417", y: 0.72 },
  ] }, -open - 2.05, 1.95, 0.33);
  g.sign({ w: 1.42, h: 1.17, bg: "#fdfbf6", border: "#b5432a", id: "road", lines: [
    { text: "ગેટ નં. ૩", size: 0.29, color: "#a12a1c", y: 0.36 },
    { text: "GATE NO. 3", size: 0.18, color: "#5b2417", y: 0.72 },
  ] }, -open - 2.05, 1.95, 0.27, Math.PI);
  const gate = place(g.build("gate3")) as THREE.Group;
  gate.add(...leaves);
  const setOpen = (share: number) => leaves.forEach((leaf, i) => {
    leaf.rotation.y = (i ? 1 : -1) * share * 1.78;
    leaf.updateMatrixWorld(true);
  });

  // ---- Railing and planters --------------------------------------------------------------------------
  const k = new Garden(isEvening);
  const rest = new THREE.Group();
  const start = open + 0.84;
  spearRailing(k, -half, -start);
  spearRailing(k, start, half);

  // Left of the gate: cones, flowering shrubs and stone lamps
  const cones = [-6.4, -12, -17.6, -23.2];
  steppedBed(k, -27.2, -4.4, cones.slice().reverse());
  const kinds = [0xf0a32e, 0xe4573f, 0xf6d046, 0xf3e7e2];
  for (const x of cones) k.grow("cone", topiary, x, 0.52, 1.5, x, 1.02);
  for (let x = -5.1, i = 0; x > -27; x -= 0.8, i++) {
    if (cones.some((c) => Math.abs(c - x) < 0.85)) continue;
    if (cones.some((c) => Math.abs(c - 2.8 - x) < 0.42)) {
      k.lamp(x, 0.52, 1.08, 0.95);
      continue;
    }
    const c = i % kinds.length;
    k.grow(`bloom${c}`, flowering(kinds[c], 80 + c), x, 0.52, 0.85 + (i % 2) * 0.22, i * 1.3, 0.95 + (i % 3) * 0.14);
  }

  // Right of the gate: two champos in tapered red pots, then the light pole
  for (const [x, seed, tall] of [[5.4, 91, 2.5], [10.2, 92, 2.35]] as const) {
    k.put(new THREE.CylinderGeometry(0.62, 0.45, 0.82, 4).rotateY(Math.PI / 4), 0xa63b22, x, 0.61, 1.5);
    k.put(new THREE.CylinderGeometry(0.68, 0.66, 0.1, 4).rotateY(Math.PI / 4), 0xb5472b, x, 1.03, 1.5);
    k.put(new THREE.CylinderGeometry(0.55, 0.55, 0.02, 4).rotateY(Math.PI / 4), 0x4d3526, x, 1.085, 1.5);
    for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(0x7d2c1a, 0.12, 0.14, 0.12, x + a * 0.24, 0.14, 1.5 + b * 0.24);
    k.grow(`champo${seed}`, () => champoTree(tall, 0xf4c9d4, seed), x, 1.05, 1.5, seed);
  }
  lightPole(k, 12.9, 1.5, 0, "panels");
  lightPole(k, -20.4, 2.7, 0, "panels");

  // Further right: round trees in granite all the way to the Sankul's end
  const rounds = [15.6, 19.7, 23.8];
  steppedBed(k, 14, 27, rounds);
  for (const x of rounds) k.grow("round", roundTree, x, 0.5, 1.3, x, 1);
  for (const x of [17.65, 21.75, 25.9]) {
    k.lamp(x, 0.52, 1.1, 0.95);
    for (const d of [-0.62, 0.62]) k.grow("bloom3", flowering(kinds[3], 83), x + d, 0.52, 0.85, x + d, 0.9);
  }
  pennant(k, rest, flags, cloth, 7.6, -0.6, 8.2);
  pennant(k, rest, flags, cloth, 21.8, -0.6, 8.2);
  pennant(k, rest, flags, cloth, -14.8, -0.6, 8.2);
  rest.add(k.build("roadside"));
  rest.name = "roadsideCourt";
  place(rest);

  return { gate, leaves, setOpen, rest, flags };
}

/** The railing on the Mandir's south-east corner, between two points of the campus. */
export function buildSpearRailing3D(x1: number, z1: number, x2: number, z2: number, isEvening: boolean): THREE.Group {
  const k = new Garden(isEvening);
  const half = Math.hypot(x2 - x1, z2 - z1) / 2;
  spearRailing(k, -half, half);
  const g = k.build("roadside");
  g.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
  g.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
  return g;
}

/** Security cabin with its red roof, and white benches, at the far end of the courtyard by the Sankul. */
export function buildCabin3D(isEvening: boolean): THREE.Group {
  const k = new Garden(isEvening);
  const [w, d] = [2.9, 2.5];
  k.stone.add(k.granite, courses(rect(-w / 2 - 0.2, w / 2 + 0.2, -d / 2 - 0.2, d / 2 + 0.2), [[0, 0.06], [0, 0.24]]));
  k.box(0xe9b3a4, w, 2.4, d, 0, 1.44, 0);
  k.box(0xb0614c, w + 0.08, 0.3, d + 0.08, 0, 0.42, 0);
  k.box(0xa8543f, w + 1.1, 0.16, d + 1.1, 0, 2.72, 0.12);
  k.box(0xb0614c, w + 0.5, 0.18, d + 0.5, 0, 2.89, 0.05);
  k.box(0x7a4a33, 0.86, 1.95, 0.05, -0.72, 1.22, d / 2 + 0.02);
  k.put(new THREE.SphereGeometry(0.04, 8, 6), 0xd8a53a, -0.4, 1.2, d / 2 + 0.07);
  const pane = isEvening ? 0xffd88a : 0x7fa3b5;
  k.box(0xf4f1ea, 1.14, 0.96, 0.05, 0.62, 1.72, d / 2 + 0.02);
  k.box(pane, 1, 0.82, 0.03, 0.62, 1.72, d / 2 + 0.045);
  k.box(0xf4f1ea, 0.05, 0.82, 0.04, 0.62, 1.72, d / 2 + 0.055);
  for (const s of [-1, 1]) {
    k.box(0xf4f1ea, 0.05, 0.96, 1.14, s * (w / 2 + 0.02), 1.72, 0);
    k.box(pane, 0.03, 0.82, 1, s * (w / 2 + 0.045), 1.72, 0);
  }
  k.sign({ w: 1.3, h: 0.3, bg: "#fdfbf6", border: "#8a1f1a", lines: [{ text: "સિક્યુરિટી", size: 0.2, color: "#8a1f1a", y: 0.54 }] }, 0, 2.44, d / 2 + 0.035);
  for (const x of [3.2, 5.6]) {
    for (const s of [-1, 1]) k.box(0xe8e6e0, 0.12, 0.4, 0.42, x + s * 0.7, 0.28, 0.5);
    k.box(0xf7f5f0, 1.8, 0.09, 0.5, x, 0.52, 0.5);
    k.box(0xf7f5f0, 1.8, 0.4, 0.07, x, 0.86, 0.27);
    for (const s of [-1, 1]) k.box(0xe8e6e0, 0.07, 0.36, 0.06, x + s * 0.7, 0.72, 0.27);
  }
  return k.build("cabin");
}
