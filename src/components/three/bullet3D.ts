import * as THREE from "three";
import { batchStatic, mergeTinted, tinted } from "./batch3D";
import { createDevoteeFigure3D, plainPeople, type DevoteeRig3D } from "./buildCampusDevotees3D";
import { canvasTexture } from "./textureStore";

/*
 * Royal Enfield Bullet 350 with two riders, the one at the back holding the big flag. It faces +x, ground is y = 0.
 */
const BLACK = 0x0c0d0f;
const CHROME = 0xd9dcdf;
const STEEL = 0x8d9296;
const GOLD = 0xd8a93a;
export const BULLET_AXLES = [-0.68, 0.7] as const;
export const BULLET_WHEEL = 0.325;
/** Where the flag's pole stands on the machine, and how high its cloth begins */
export const POLE = { x: -0.29, z: 0.31, from: 0.62, to: 3.72 };
export const FLAG = { w: 1.75, h: 1.15 };

type P3 = [number, number, number];
const tube = (points: P3[], r: number, color: number, sides = 8, steps = 14) =>
  tinted(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), steps, r, sides), color);

/** The machine without its wheels: shiny metal, and the dull parts */
function machine(): { shine: THREE.BufferGeometry; dull: THREE.BufferGeometry; lamps: THREE.BufferGeometry } {
  const shine: THREE.BufferGeometry[] = [];
  const dull: THREE.BufferGeometry[] = [];
  const box = (to: THREE.BufferGeometry[], c: number, w: number, h: number, d: number, x: number, y: number, z: number, turn = 0) =>
    to.push(tinted(new THREE.BoxGeometry(w, h, d).rotateZ(turn).translate(x, y, z), c));
  const round = (to: THREE.BufferGeometry[], c: number, r: number, len: number, x: number, y: number, z: number, axis: "x" | "y" | "z" = "z") => {
    const g = new THREE.CylinderGeometry(r, r, len, 20);
    if (axis === "z") g.rotateX(Math.PI / 2);
    if (axis === "x") g.rotateZ(Math.PI / 2);
    to.push(tinted(g.translate(x, y, z), c));
  };

  // Tear-drop tank with gold lines and round badges
  const tank = new THREE.SphereGeometry(1, 26, 18);
  const p = tank.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const wide = 0.155 * (1 - 0.32 * Math.max(0, -x));
    p.setXYZ(i, 0.17 + x * 0.29, 0.875 + (y > 0 ? y * 0.125 : y * 0.085) - Math.max(0, -x) * 0.03, Math.sign(z) * Math.pow(Math.abs(z), 0.72) * wide);
  }
  tank.computeVertexNormals();
  shine.push(tinted(tank, BLACK));
  for (const s of [-1, 1]) {
    shine.push(tube([[0.4, 0.9, s * 0.095], [0.3, 0.945, s * 0.142], [0.16, 0.945, s * 0.15], [0.02, 0.9, s * 0.125]], 0.0045, GOLD, 5));
    shine.push(tube([[0.38, 0.85, s * 0.115], [0.24, 0.815, s * 0.145], [0.08, 0.82, s * 0.138]], 0.0045, GOLD, 5));
    round(shine, GOLD, 0.042, 0.012, 0.2, 0.885, s * 0.155);
    round(shine, 0x7d1a1c, 0.034, 0.014, 0.2, 0.885, s * 0.156);
  }
  round(shine, CHROME, 0.032, 0.02, 0.24, 1.0, 0, "y");

  // Frame, engine with cooling fins, side panels
  dull.push(tube([[0.44, 0.93, 0], [0.4, 0.62, 0], [0.3, 0.36, 0]], 0.021, BLACK), tube([[0.44, 0.86, 0], [0.1, 0.8, 0], [-0.3, 0.76, 0]], 0.021, BLACK));
  for (const s of [-1, 1]) {
    dull.push(tube([[-0.2, 0.76, s * 0.11], [-0.55, 0.74, s * 0.12], [-0.92, 0.77, s * 0.11]], 0.015, BLACK));
    dull.push(tube([[-0.05, 0.34, s * 0.1], [-0.4, 0.33, s * 0.12], [BULLET_AXLES[0], BULLET_WHEEL, s * 0.12]], 0.02, BLACK));
    shine.push(tinted(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 12).rotateZ(0.16).translate(-0.6, 0.56, s * 0.155), CHROME)); // shocks
    shine.push(tinted(new THREE.SphereGeometry(1, 16, 12).scale(0.15, 0.115, 0.05).translate(-0.24, 0.63, s * 0.125), BLACK));
    shine.push(tube([[-0.34, 0.655, s * 0.165], [-0.24, 0.665, s * 0.178], [-0.14, 0.655, s * 0.165]], 0.004, GOLD, 5));
    dull.push(tube([[-0.02, 0.31, s * 0.1], [-0.02, 0.3, s * 0.32]], 0.013, 0x1d1e20, 6, 4)); // foot pegs
    dull.push(tube([[-0.44, 0.4, s * 0.12], [-0.44, 0.4, s * 0.31]], 0.013, 0x1d1e20, 6, 4));
  }
  box(dull, 0x34373a, 0.36, 0.24, 0.17, 0.06, 0.4, 0);
  for (let i = 0; i < 8; i++) box(dull, i % 2 ? 0x5a5e62 : 0x7f8488, 0.19, 0.016, 0.19, 0.13, 0.53 + i * 0.026, 0, 0.06);
  box(shine, STEEL, 0.16, 0.05, 0.15, 0.13, 0.75, 0, 0.06);
  for (const s of [-1, 1]) {
    round(shine, CHROME, 0.115, 0.035, 0.1, 0.4, s * 0.105);
    round(shine, STEEL, 0.07, 0.05, 0.1, 0.4, s * 0.112);
    shine.push(tinted(new THREE.SphereGeometry(1, 14, 10).scale(0.13, 0.085, 0.035).translate(-0.09, 0.4, s * 0.105), CHROME));
  }
  // Long pea-shooter exhaust on the right
  shine.push(tube([[0.2, 0.62, 0.09], [0.31, 0.5, 0.13], [0.25, 0.31, 0.16], [0, 0.27, 0.18], [-0.25, 0.28, 0.19]], 0.021, CHROME, 10, 22));
  shine.push(tinted(new THREE.LatheGeometry([[0.018, 0], [0.03, 0.05], [0.046, 0.14], [0.046, 0.62], [0.03, 0.74], [0.024, 0.75]].map(([a, b]) => new THREE.Vector2(a, b)), 16).rotateZ(Math.PI / 2 - 0.05).translate(-0.22, 0.285, 0.19), CHROME));

  // Seat, rear rail and mudguards
  const seat = new THREE.Shape();
  seat.moveTo(0.02, 0.775);
  seat.quadraticCurveTo(-0.02, 0.83, -0.12, 0.83);
  seat.quadraticCurveTo(-0.26, 0.825, -0.32, 0.86);
  seat.lineTo(-0.72, 0.875);
  seat.quadraticCurveTo(-0.79, 0.865, -0.78, 0.775);
  const cushion = new THREE.ExtrudeGeometry(seat, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.02, bevelSegments: 3, curveSegments: 8 }).translate(0, 0, -0.1);
  dull.push(tinted(cushion, 0x17181a));
  shine.push(tube([[-0.6, 0.84, 0.15], [-0.84, 0.9, 0.14], [-0.93, 1.0, 0], [-0.84, 0.9, -0.14], [-0.6, 0.84, -0.15]], 0.012, CHROME, 7, 24));
  const guard = (x: number, from: number, to: number) => {
    const g = new THREE.TorusGeometry(BULLET_WHEEL + 0.045, 0.068, 8, 26, to - from).rotateZ(from);
    const q = g.getAttribute("position");
    for (let i = 0; i < q.count; i++) {
      const d = Math.hypot(q.getX(i), q.getY(i));
      const k = Math.max(d, BULLET_WHEEL + 0.03) / d; // open underneath, clear of the tyre
      q.setXY(i, q.getX(i) * k, q.getY(i) * k);
    }
    g.computeVertexNormals();
    shine.push(tinted(g.translate(x, BULLET_WHEEL, 0), BLACK));
  };
  guard(BULLET_AXLES[0], 0.75, 3.25);
  guard(BULLET_AXLES[1], 0.55, 2.75);

  // Fork, headlamp in its casing, handlebar, clocks, mirrors
  const lean = 0.27;
  for (const s of [-1, 1]) {
    shine.push(tinted(new THREE.CylinderGeometry(0.022, 0.03, 0.62, 12).rotateZ(lean).translate(0.61, 0.62, s * 0.085), CHROME));
    shine.push(tube([[0.44, 0.99, s * 0.04], [0.42, 1.05, s * 0.16], [0.34, 1.06, s * 0.27], [0.27, 1.05, s * 0.33]], 0.0125, CHROME));
    dull.push(tube([[0.3, 1.055, s * 0.3], [0.2, 1.045, s * 0.39]], 0.019, 0x131416, 8, 4));
    shine.push(tube([[0.33, 1.06, s * 0.28], [0.35, 1.16, s * 0.33], [0.32, 1.23, s * 0.36]], 0.006, CHROME, 6));
    shine.push(tinted(new THREE.SphereGeometry(1, 14, 10).scale(0.018, 0.052, 0.062).translate(0.32, 1.26, s * 0.37), CHROME));
    round(shine, 0xe7791c, 0.03, 0.05, 0.56, 0.9, s * 0.19);
    round(shine, 0xe7791c, 0.028, 0.05, -0.93, 0.74, s * 0.16);
  }
  shine.push(tinted(new THREE.SphereGeometry(0.115, 20, 14).scale(1.15, 1, 1).translate(0.53, 0.92, 0), BLACK));
  shine.push(tinted(new THREE.TorusGeometry(0.1, 0.012, 8, 26).rotateY(Math.PI / 2).translate(0.62, 0.92, 0), CHROME));
  round(dull, 0xf1efe6, 0.045, 0.012, 0.47, 1.035, 0, "y");
  box(dull, 0xf5f5f1, 0.012, 0.11, 0.2, -1.06, 0.6, 0);
  box(dull, 0x22242a, 0.014, 0.05, 0.15, -1.061, 0.6, 0);
  box(dull, 0xf5f5f1, 0.14, 0.06, 0.012, 0.86, 0.72, 0.075);
  const lamps = mergeTinted([
    tinted(new THREE.SphereGeometry(1, 18, 10).scale(0.03, 0.092, 0.092).translate(0.62, 0.92, 0), 0xfff3cf),
    tinted(new THREE.SphereGeometry(1, 12, 8).scale(0.035, 0.045, 0.05).translate(-1.03, 0.76, 0), 0xe21d18),
  ]);
  return { shine: mergeTinted(shine), dull: mergeTinted(dull), lamps };
}

/** Spoked wheel, its middle at the origin */
export function bulletWheel(): THREE.BufferGeometry {
  const r = BULLET_WHEEL;
  const parts = [
    tinted(new THREE.TorusGeometry(r - 0.045, 0.045, 10, 34), 0x141517),
    tinted(new THREE.TorusGeometry(r - 0.095, 0.014, 7, 34), CHROME),
    tinted(new THREE.CylinderGeometry(0.075, 0.075, 0.1, 16).rotateX(Math.PI / 2), STEEL),
  ];
  for (let i = 0; i < 20; i++) {
    const s = i % 2 ? 1 : -1;
    parts.push(tinted(new THREE.BoxGeometry(r - 0.15, 0.005, 0.005).rotateY(s * 0.12).translate((r - 0.02) / 2, 0, s * 0.02).rotateZ((i / 20) * Math.PI * 2), CHROME));
  }
  return mergeTinted(parts);
}

/** Young men in kurtas (see createDevoteeFigure3D) */
const MEN = [704, 705, 706, 709, 711, 712, 713, 716, 717, 718];
const DOWN = new THREE.Vector3(0, -1, 0);
/** Bends a two-part limb so that its end comes to `to`; the joint in the middle goes towards `side`. */
function reach(root: THREE.Object3D, joint: THREE.Object3D, to: THREE.Vector3, upper: number, lower: number, side: THREE.Vector3): void {
  const line = to.clone().sub(root.position);
  const d = Math.min(line.length(), (upper + lower) * 0.998);
  line.normalize();
  const along = (upper * upper - lower * lower + d * d) / (2 * d);
  const bend = side.clone().addScaledVector(line, -side.dot(line)).normalize();
  const mid = line.clone().multiplyScalar(along).addScaledVector(bend, Math.sqrt(Math.max(0, upper * upper - along * along)));
  root.quaternion.setFromUnitVectors(DOWN, mid.clone().normalize());
  joint.quaternion.setFromUnitVectors(DOWN, line.multiplyScalar(d).sub(mid).normalize().applyQuaternion(root.quaternion.clone().invert()));
}

/** A man on the seat. Figures face +z, and their own right side is at -x. */
function rider(seed: number, seat: [number, number], peg: P3, hands: { right: P3; left: P3 }, lean: number): THREE.Group {
  const rig: DevoteeRig3D = createDevoteeFigure3D("man", "seated", seed);
  const [x, y] = seat;
  const size = rig.group.scale.y;
  rig.group.rotation.y = Math.PI / 2;
  rig.group.position.set(x, y + 0.09 - 0.5 * size, 0);
  rig.torso.rotation.x = lean;
  rig.group.updateMatrixWorld(true);
  const local = (o: THREE.Object3D, p: P3) => o.worldToLocal(new THREE.Vector3(...p));
  for (const [arm, elbow, p, s] of [[rig.rightArm, rig.rightElbow, hands.right, -1], [rig.leftArm, rig.leftElbow, hands.left, 1]] as const) {
    if (elbow) reach(arm, elbow, local(rig.torso, p), 0.3, 0.27, new THREE.Vector3(s * 0.7, -0.7, -0.3));
  }
  for (const [leg, knee, s] of [[rig.rightLeg, rig.rightKnee, -1], [rig.leftLeg, rig.leftKnee, 1]] as const) {
    if (!knee) continue;
    leg.position.x = s * 0.1;
    reach(leg, knee, local(rig.group, [peg[0] - 0.05, peg[1] + 0.05, -s * peg[2]]), 0.45, 0.43, new THREE.Vector3(s * 0.75, 0.35, 1));
  }
  return rig.group;
}

export interface BulletParts {
  /** The machine, its riders and the pole, as meshes that share one place */
  sets: THREE.Mesh[][];
  lamps: THREE.BufferGeometry;
  wheel: THREE.BufferGeometry;
}

export function buildBullets(kinds: number, light: boolean): BulletParts {
  const { shine, dull, lamps } = machine();
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.45 });
  const matt = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
  const pole = mergeTinted([
    tinted(new THREE.CylinderGeometry(0.014, 0.019, POLE.to - POLE.from, 9).translate(POLE.x, (POLE.to + POLE.from) / 2, POLE.z), 0xc99a4e),
    tinted(new THREE.SphereGeometry(0.036, 12, 9).scale(1, 1.4, 1).translate(POLE.x, POLE.to + 0.04, POLE.z), GOLD),
  ]);
  const sets = plainPeople(light, () => Array.from({ length: kinds }, (_, i) => {
    const people = new THREE.Group();
    people.add(
      rider(MEN[i * 2], [-0.17, 0.83], [-0.02, 0.31, 0.24], { right: [0.24, 1.075, 0.35], left: [0.24, 1.075, -0.35] }, 0.1),
      rider(MEN[i * 2 + 1], [-0.56, 0.875], [-0.44, 0.41, 0.25], { right: [POLE.x - 0.02, 1.5, POLE.z], left: [POLE.x - 0.01, 1.22, POLE.z - 0.03] }, 0.04)
    );
    batchStatic(people);
    const meshes: THREE.Mesh[] = [new THREE.Mesh(shine, metal), new THREE.Mesh(dull, matt), new THREE.Mesh(pole, matt)];
    people.updateMatrixWorld(true);
    people.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.geometry = m.geometry.clone().applyMatrix4(m.matrixWorld);
      meshes.push(m);
    });
    return meshes;
  }));
  return { sets, lamps, wheel: bulletWheel() };
}

/** The big saffron flag: the U tilak and chandlo on white, with BAPS below. `back` is what shows through from behind. */
export function flagTexture(back: boolean): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 768;
  c.height = 512;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ef7a12";
  g.fillRect(0, 0, 768, 512);
  g.fillStyle = "#b3261e";
  g.fillRect(0, 0, 768, 26);
  g.fillRect(0, 486, 768, 26);
  g.fillStyle = "#fffaf0";
  g.beginPath();
  g.arc(384, 196, 140, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#f59e0b";
  g.lineWidth = 25;
  g.beginPath();
  g.moveTo(322, 98);
  g.lineTo(322, 212);
  g.arc(384, 212, 62, Math.PI, 0, true);
  g.lineTo(446, 98);
  g.stroke();
  g.fillStyle = "#d8202a";
  g.beginPath();
  g.arc(384, 190, 34, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#fffaf0";
  g.font = "900 118px Georgia, 'Times New Roman', serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("BAPS", 384, 414);
  const t = canvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (back) {
    t.wrapS = THREE.RepeatWrapping;
    t.repeat.x = -1;
  }
  return t;
}
