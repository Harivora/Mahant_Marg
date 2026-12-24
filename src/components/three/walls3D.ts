import * as THREE from "three";

const CELL = 0.4;
const X0 = -200;
const Z0 = -180;
const NX = 1030;
const NZ = 900;
const NY = 110;

/** Things a camera should pass through: people, plants, cloth, clouds and moving traffic. */
const SOFT = new Set(["vegetation", "clouds", "courtyardDressing", "lawns", "streetLamps", "traffic", "depthFirst", "people", "kalawad"]);

export interface Walls3D {
  /** True when a camera at this point would touch a wall */
  hits: (x: number, y: number, z: number) => boolean;
  /** Moves from one point toward another, sliding along walls and climbing steps. Writes to `out`. */
  move: (from: THREE.Vector3, to: THREE.Vector3, out: THREE.Vector3) => THREE.Vector3;
  addBox: (x: number, z: number, w: number, d: number, h: number, rotY: number) => void;
}

/** Marks every solid surface of the campus in a fine grid, so checking a point costs almost nothing. */
export function buildWalls3D(root: THREE.Object3D, skip: ReadonlySet<THREE.Object3D>): Walls3D {
  root.updateMatrixWorld(true);
  const bits = new Uint32Array(Math.ceil((NX * NZ * NY) / 32));
  const mark = (x: number, y: number, z: number) => {
    const i = Math.floor((x - X0) / CELL);
    const j = Math.floor(y / CELL);
    const k = Math.floor((z - Z0) / CELL);
    if (i < 0 || j < 0 || k < 0 || i >= NX || j >= NY || k >= NZ) return;
    const n = (j * NZ + k) * NX + i;
    bits[n >>> 5] |= 1 << (n & 31);
  };

  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const cross = new THREE.Vector3();
  const addMesh = (geo: THREE.BufferGeometry, m: THREE.Matrix4) => {
    const pos = geo.getAttribute("position");
    const index = geo.index;
    const count = index ? index.count : pos.count;
    const at = (v: THREE.Vector3, i: number) => v.fromBufferAttribute(pos, index ? index.getX(i) : i).applyMatrix4(m);
    for (let i = 0; i + 2 < count; i += 3) {
      at(a, i);
      at(b, i + 1);
      at(c, i + 2);
      if (Math.max(a.y, b.y, c.y) < 0.6) continue; // paving, kerbs and roads
      e1.subVectors(b, a);
      e2.subVectors(c, a);
      const longest = Math.sqrt(Math.max(e1.lengthSq(), e2.lengthSq(), b.distanceToSquared(c)));
      // Small carving and thin rails never stop the camera
      if (longest < 0.6 || cross.crossVectors(e1, e2).length() / 2 < 0.08) continue;
      const n = Math.ceil(longest / (CELL * 0.8));
      for (let p = 0; p <= n; p++) {
        for (let q = 0; q <= n - p; q++) {
          mark(a.x + (e1.x * p + e2.x * q) / n, a.y + (e1.y * p + e2.y * q) / n, a.z + (e1.z * p + e2.z * q) / n);
        }
      }
    }
  };
  const one = new THREE.Matrix4();
  const visit = (o: THREE.Object3D) => {
    if (skip.has(o) || SOFT.has(o.name)) return;
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      if (!mats.some((mat) => mat.transparent)) {
        if (o instanceof THREE.InstancedMesh) {
          for (let i = 0; i < o.count; i++) {
            o.getMatrixAt(i, one);
            addMesh(mesh.geometry, one.premultiply(o.matrixWorld));
          }
        } else addMesh(mesh.geometry, o.matrixWorld);
      }
    }
    o.children.forEach(visit);
  };
  visit(root);

  // Cells within the camera's own size
  const near: Array<[number, number, number]> = [];
  for (let i = -2; i <= 2; i++) {
    for (let j = -2; j <= 2; j++) {
      for (let k = -2; k <= 2; k++) if (Math.hypot(i, j, k) * CELL <= 0.7) near.push([i, j, k]);
    }
  }
  const boxes: Array<{ x: number; z: number; w: number; d: number; h: number; c: number; s: number }> = [];
  const hits = (x: number, y: number, z: number) => {
    const i = Math.floor((x - X0) / CELL);
    const j = Math.floor(y / CELL);
    const k = Math.floor((z - Z0) / CELL);
    if (i >= 2 && k >= 2 && i < NX - 2 && k < NZ - 2 && j < NY) {
      for (const [di, dj, dk] of near) {
        const jj = j + dj;
        if (jj < 0 || jj >= NY) continue;
        const n = (jj * NZ + k + dk) * NX + i + di;
        if ((bits[n >>> 5] >>> (n & 31)) & 1) return true;
      }
    }
    for (const q of boxes) {
      if (y > q.h + 0.7) continue;
      const dx = x - q.x;
      const dz = z - q.z;
      if (Math.abs(dx * q.c - dz * q.s) < q.w / 2 + 0.7 && Math.abs(dx * q.s + dz * q.c) < q.d / 2 + 0.7) return true;
    }
    return false;
  };

  const move = (from: THREE.Vector3, to: THREE.Vector3, out: THREE.Vector3) => {
    const { x: tx, y: ty, z: tz } = to;
    let { x, y, z } = from;
    if (hits(x, y, z)) return out.set(tx, ty, tz); // already inside something: let it out
    const steps = Math.min(400, Math.max(1, Math.ceil(Math.hypot(tx - x, ty - y, tz - z) / 0.3)));
    const dx = (tx - x) / steps;
    const dy = (ty - y) / steps;
    const dz = (tz - z) / steps;
    for (let i = 0; i < steps; i++) {
      if (!hits(x + dx, y + dy, z + dz)) {
        x += dx;
        y += dy;
        z += dz;
      } else if (!hits(x + dx, y + 0.45, z + dz)) {
        x += dx; // a step or a plinth edge
        y += 0.45;
        z += dz;
      } else {
        if (!hits(x + dx, y, z)) x += dx;
        if (!hits(x, y, z + dz)) z += dz;
        if (!hits(x, y + dy, z)) y += dy;
      }
    }
    return out.set(x, y, z);
  };
  return {
    hits,
    move,
    addBox: (x, z, w, d, h, rotY) => boxes.push({ x, z, w, d, h, c: Math.cos(rotY), s: Math.sin(rotY) }),
  };
}
