import * as THREE from "three";
import { instances, mergeTinted, tinted, type Placement3D } from "./batch3D";

/* Every vehicle faces +x. White parts take the colour given to each copy. */

const b = (color: number, w: number, h: number, d: number, x: number, y: number, z = 0) =>
  tinted(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);

/** Box narrowed toward the top. */
function cabin(color: number, w: number, h: number, d: number, x: number, y: number, topW: number, topD: number) {
  const g = new THREE.BoxGeometry(w, h, d);
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * topW, p.getY(i), p.getZ(i) * topD);
  }
  g.computeVertexNormals();
  return tinted(g.translate(x, y, 0), color);
}

type P = [number, number];
interface Slab { width: number; at?: number; bevel?: number; lean?: [from: number, perMetre: number]; holes?: P[][] }

/** A side profile given in (x, y), pushed out across the width. `lean` draws the sides in above a height. */
function slab(color: number, outline: P[], { width, at = 0, bevel = 0, lean, holes = [] }: Slab): THREE.BufferGeometry {
  const v = (list: P[]) => list.map(([x, y]) => new THREE.Vector2(x, y));
  const shape = new THREE.Shape(v(outline));
  holes.forEach((h) => shape.holes.push(new THREE.Path(v(h))));
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: width - bevel * 2,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelOffset: -bevel,
    bevelSegments: 2,
    curveSegments: 1,
  });
  g.translate(0, 0, at - width / 2 + bevel);
  if (lean) {
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * (1 - Math.max(0, p.getY(i) - lean[0]) * lean[1]));
    g.computeVertexNormals();
  }
  return tinted(g, color);
}

/** Half circle of a wheel arch, from front to back, for the underside of a profile. */
const arch = (x: number, r: number, y: number, back = false): P[] => {
  const list = Array.from({ length: 7 }, (_, i): P => {
    const a = (i / 6) * Math.PI;
    return [x + Math.cos(a) * r, y + Math.sin(a) * r];
  });
  return back ? list.reverse() : list;
};

/** Tyre with a bright hub on both faces. */
function wheel(x: number, z: number, r: number, w = 0.16): THREE.BufferGeometry[] {
  const disc = (radius: number, wide: number, color: number, sides = 14) =>
    tinted(new THREE.CylinderGeometry(radius, radius, wide, sides).rotateX(Math.PI / 2).translate(x, r, z), color);
  return [disc(r, w, 0x17181a), disc(r * 0.62, w + 0.012, 0xb9bdc2, 10), disc(r * 0.2, w + 0.03, 0x3a3d42, 8)];
}

const GLASS = 0x1c262e;

/** Small hatchback. */
export function carGeometry(): THREE.BufferGeometry {
  const body: P[] = [
    [1.9, 0.27], [1.97, 0.45], [1.95, 0.64], [1.82, 0.77], [1.45, 0.87], [0.98, 0.94],
    [-1.72, 0.98], [-1.9, 0.92], [-1.96, 0.66], [-1.95, 0.4], [-1.88, 0.27],
    ...arch(-1.2, 0.37, 0.27, true), ...arch(1.2, 0.37, 0.27, true),
  ];
  const lean: [number, number] = [0.92, 0.3];
  const front: P[] = [[0.78, 0.98], [0.3, 1.38], [-0.22, 1.4], [-0.22, 0.99]];
  const rear: P[] = [[-0.32, 0.99], [-0.32, 1.4], [-1.02, 1.39], [-1.42, 1.02]];
  const frame: P[] = [[0.98, 0.93], [0.34, 1.45], [-1.14, 1.46], [-1.72, 0.96]];
  const parts = [
    slab(0xffffff, body, { width: 1.64, bevel: 0.05 }),
    slab(GLASS, [[0.94, 0.92], [0.32, 1.42], [-1.12, 1.43], [-1.68, 0.95]], { width: 1.42, lean }),
    slab(0xffffff, [[0.4, 1.4], [0.24, 1.48], [-1.1, 1.5], [-1.24, 1.41]], { width: 1.44, bevel: 0.03, lean }),
    ...[-1, 1].map((s) => slab(0xffffff, frame, { width: 0.05, at: s * 0.715, lean, holes: [front, rear] })),
    b(0x24272a, 3.1, 0.2, 1.44, 0, 0.32), // dark underside between the wheels
    b(0x1b1d20, 0.05, 0.13, 0.86, 1.955, 0.56), // grille
    b(0x1b1d20, 0.05, 0.1, 1.2, 1.93, 0.36),
    b(0xf4f4ee, 0.02, 0.1, 0.42, 1.985, 0.44), // number plates
    b(0xf4f4ee, 0.02, 0.1, 0.42, -1.965, 0.6),
    b(0x1b1d20, 0.05, 0.12, 1.3, -1.93, 0.36),
  ];
  for (const s of [-1, 1]) {
    parts.push(cabin(0xf3f1e6, 0.3, 0.13, 0.36, 1.76, 0.74, 0.72, 0.9).translate(0, 0, s * 0.6)); // head lamps
    parts.push(b(0xb3261e, 0.1, 0.24, 0.2, -1.9, 0.82, s * 0.68));
    parts.push(b(0xffffff, 0.14, 0.12, 0.17, 0.72, 1.02, s * 0.88)); // mirrors
    parts.push(b(0x6d7074, 0.18, 0.03, 0.03, -0.06, 0.84, s * 0.825), b(0x6d7074, 0.18, 0.03, 0.03, -1.0, 0.86, s * 0.825)); // handles
    for (const x of [0.76, -0.27, -1.16]) parts.push(b(0x3d4043, 0.014, 0.48, 0.012, x, 0.68, s * 0.819)); // door gaps
    for (const x of [-1.2, 1.2]) parts.push(...wheel(x, s * 0.73, 0.3));
  }
  return mergeTinted(parts);
}

/** Green and yellow CNG auto-rickshaw. */
export function rickshawGeometry(): THREE.BufferGeometry {
  const GREEN = 0x1f7a3d;
  const YELLOW = 0xf2c21a;
  const parts = [
    slab(GREEN, [[1.28, 0.42], [1.34, 0.72], [1.2, 1.0], [0.92, 1.06], [0.84, 0.5], [0.1, 0.4], [0.1, 0.32], [1.1, 0.32]], { width: 0.92, bevel: 0.05 }), // nose
    slab(GREEN, [[0.12, 0.32], [0.12, 0.44], [-0.32, 0.46], [-0.4, 0.98], [-1.22, 1.0], [-1.3, 0.62], [-1.2, 0.36]], { width: 1.28, bevel: 0.05 }), // rear body
    slab(YELLOW, [[1.02, 1.7], [0.92, 1.8], [0, 1.88], [-0.95, 1.84], [-1.26, 1.62], [-1.28, 0.98], [-1.16, 0.98], [-1.14, 1.56], [-0.92, 1.74], [0, 1.78]], { width: 1.32, bevel: 0.03 }), // hood
    b(0x33424c, 0.03, 0.56, 0.9, 0.96, 1.38).applyMatrix4(new THREE.Matrix4().makeShear(0, 0, -0.12, 0, 0, 0).setPosition(0.16, 0, 0)),
    b(0x4a2f22, 0.52, 0.14, 1.12, -0.66, 0.92), // back seat
    b(0x4a2f22, 0.12, 0.52, 1.12, -1.02, 1.2),
    b(0x4a2f22, 0.34, 0.1, 0.5, 0.18, 0.82),
    b(0xc9a227, 0.3, 0.44, 0.4, 0.24, 1.1), // driver in khaki
    tinted(new THREE.SphereGeometry(0.12, 8, 7).translate(0.26, 1.46, 0), 0x8d5a34),
    tinted(new THREE.SphereGeometry(0.126, 8, 5, 0, Math.PI * 2, 0, 1.4).translate(0.24, 1.48, 0), 0x17120f),
    b(0x22252a, 0.05, 0.05, 0.62, 0.62, 1.12),
    tinted(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 12).rotateZ(Math.PI / 2).translate(1.33, 0.82, 0), 0xf6f3e2),
    b(0xf4f4ee, 0.02, 0.1, 0.36, -1.31, 0.6),
    ...wheel(1.02, 0, 0.23, 0.12),
  ];
  for (const s of [-1, 1]) {
    parts.push(b(0x22252a, 0.04, 0.74, 0.04, 1.0, 1.38, s * 0.5), b(0x22252a, 0.04, 0.9, 0.04, -0.3, 1.36, s * 0.6));
    parts.push(b(0xb3261e, 0.04, 0.12, 0.12, -1.29, 0.78, s * 0.5), ...wheel(-0.78, s * 0.6, 0.23, 0.12));
  }
  return mergeTinted(parts);
}

/** Step-through scooter in the manner of an Activa. */
function scooterBody(): THREE.BufferGeometry[] {
  const PAINT = 0xd9d9d6;
  return [
    ...wheel(0.58, 0, 0.23, 0.1),
    ...wheel(-0.58, 0, 0.23, 0.1),
    slab(PAINT, [[-0.02, 0.4], [-0.08, 0.72], [-0.78, 0.76], [-0.9, 0.62], [-0.72, 0.5], [-0.5, 0.48], [-0.36, 0.3]], { width: 0.34, bevel: 0.05 }),
    slab(0x22252a, [[0, 0.72], [-0.02, 0.8], [-0.34, 0.8], [-0.44, 0.86], [-0.8, 0.86], [-0.82, 0.74]], { width: 0.29, bevel: 0.03 }),
    slab(PAINT, [[0.42, 0.3], [0.34, 0.34], [0.36, 0.92], [0.44, 1.02], [0.5, 0.9], [0.52, 0.5]], { width: 0.38, bevel: 0.03 }),
    slab(PAINT, [[0.3, 0.44], [0.42, 0.52], [0.66, 0.52], [0.84, 0.42], [0.86, 0.36], [0.66, 0.46], [0.46, 0.44]], { width: 0.16 }),
    b(0x3a3d42, 0.52, 0.06, 0.28, 0.16, 0.31),
    b(0x22252a, 0.05, 0.05, 0.62, 0.42, 1.0),
    b(0xf6f3e2, 0.04, 0.1, 0.16, 0.5, 0.92),
    b(0xb3261e, 0.04, 0.08, 0.18, -0.9, 0.64),
    ...[-1, 1].map((s) => tinted(new THREE.SphereGeometry(0.055, 6, 5).scale(0.4, 1, 1).translate(0.38, 1.16, s * 0.27), 0x22252a)),
  ];
}

/** Scooter with a helmeted rider. */
export function scooterGeometry(): THREE.BufferGeometry {
  const limb = (color: number, from: [number, number, number], to: [number, number, number], r1: number, r2: number) => {
    const [a, c] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
    const g = new THREE.CylinderGeometry(r2, r1, a.distanceTo(c), 7);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), c.clone().sub(a).normalize()));
    g.translate((a.x + c.x) / 2, (a.y + c.y) / 2, (a.z + c.z) / 2);
    return tinted(g, color);
  };
  const parts = [
    ...scooterBody(),
    tinted(new THREE.CylinderGeometry(0.2, 0.16, 0.54, 10).scale(0.72, 1, 1).translate(-0.27, 1.12, 0), 0x3d5a80),
    limb(0x8d5a34, [-0.27, 1.36, 0], [-0.25, 1.48, 0], 0.05, 0.05),
    tinted(new THREE.SphereGeometry(0.15, 12, 9).scale(1.06, 1.05, 0.95).translate(-0.22, 1.56, 0), 0x1b1d20),
    b(0x55626c, 0.06, 0.09, 0.2, -0.09, 1.55),
  ];
  for (const s of [-1, 1]) {
    parts.push(limb(0x3d5a80, [-0.25, 1.32, s * 0.2], [0.02, 1.08, s * 0.27], 0.055, 0.048));
    parts.push(limb(0x8d5a34, [0.02, 1.08, s * 0.27], [0.38, 1.03, s * 0.25], 0.042, 0.036));
    parts.push(limb(0x2b2f38, [-0.3, 0.9, s * 0.1], [0.08, 0.86, s * 0.14], 0.085, 0.07));
    parts.push(limb(0x2b2f38, [0.08, 0.86, s * 0.14], [0.12, 0.4, s * 0.13], 0.066, 0.052));
    parts.push(b(0x1d1814, 0.22, 0.06, 0.09, 0.17, 0.37, s * 0.13));
  }
  return mergeTinted(parts);
}

/** Red and white city bus. */
export function busGeometry(): THREE.BufferGeometry {
  const RED = 0xc62828;
  const CREAM = 0xf5f1e6;
  const shell = (y0: number, y1: number): P[] => [[4.5, y0], [4.5 - Math.max(0, y1 - 2.2) * 0.3, y1], [-4.5, y1], [-4.5, y0]];
  const parts = [
    slab(RED, [
      [4.5, 0.42], [4.5, 1.52], [-4.5, 1.52], [-4.5, 0.42],
      ...arch(-2.9, 0.56, 0.42, true), ...arch(3, 0.56, 0.42, true),
    ], { width: 2.3, bevel: 0.05 }),
    slab(0x22303a, shell(1.48, 2.42), { width: 2.24 }),
    slab(CREAM, [[4.52, 2.38], [4.44, 2.78], [4.2, 2.86], [-4.4, 2.86], [-4.5, 2.76], [-4.5, 2.38]], { width: 2.32, bevel: 0.07 }),
    b(CREAM, 9.01, 0.1, 2.32, 0, 1.32),
    b(0x1b1d20, 7.6, 0.2, 2.0, 0, 0.42),
    b(0xffb02e, 0.03, 0.22, 1.5, 4.5, 2.58), // route board
    b(0x1b1d20, 0.04, 0.24, 1.3, 4.5, 0.78),
    b(0xe3e0d6, 2.2, 0.2, 1.4, -1.2, 2.94), // roof vent
  ];
  for (const s of [-1, 1]) {
    for (let x = -4.42; x <= 4.4; x += 1.26) parts.push(b(CREAM, 0.11, 0.92, 0.05, x, 1.95, s * 1.13));
    parts.push(b(0xf6f3e2, 0.05, 0.2, 0.3, 4.5, 0.85, s * 0.88), b(0xb3261e, 0.05, 0.3, 0.2, -4.5, 1.0, s * 0.95));
    parts.push(b(0x22252a, 0.12, 0.34, 0.2, 4.62, 2.05, s * 1.2));
    for (const x of [-2.9, 3]) parts.push(...wheel(x, s * 1.02, 0.46, 0.26));
  }
  // passenger door on the left, the kerb side in India
  parts.push(b(0x33424c, 0.95, 1.75, 0.04, 1.7, 1.42, -1.16), b(CREAM, 0.05, 1.75, 0.05, 1.7, 1.42, -1.17));
  return mergeTinted(parts);
}

export const scooterStand = () => mergeTinted(scooterBody());
export const scooterMat = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.2 });

/** Visitors' two-wheelers parked in neat rows. */
export function buildParkedScooters(places: Placement3D[]): THREE.InstancedMesh {
  return instances(scooterStand(), scooterMat(), places);
}
