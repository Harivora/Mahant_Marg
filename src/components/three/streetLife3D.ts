import * as THREE from "three";
import { mergeTinted, tinted, weld, type Placement3D, type Seen } from "./batch3D";
import { seededRandom, type PlantPlacement } from "./environment3D";

/** A clear piece of a side street: points one after another, with the street's width. */
interface Run {
  w: number;
  pts: THREE.Vector3[];
  length: number;
}

interface StreetLife {
  people: THREE.InstancedMesh | null;
  cars: Placement3D[];
  plants: PlantPlacement[];
  update(t: number, seen?: Seen): void;
}

const SKIN = 0x8d5a3a;

/** A man walking towards +x. The legs and arms are swung in the shader. */
function walkerGeometry(): THREE.BufferGeometry {
  const part = (g: THREE.BufferGeometry, color: number) => tinted(g, color);
  const pieces: THREE.BufferGeometry[] = [
    part(new THREE.CylinderGeometry(0.15, 0.18, 0.62, 8).scale(0.78, 1, 1.16).translate(0, 1.13, 0), 0xffffff),
    part(new THREE.CylinderGeometry(0.05, 0.06, 0.1, 6).translate(0, 1.47, 0), SKIN),
    part(new THREE.SphereGeometry(0.105, 10, 8).scale(1, 1.18, 0.92).translate(0.01, 1.6, 0), SKIN),
    part(new THREE.SphereGeometry(0.112, 10, 6, 0, Math.PI * 2, 0, 1.45).scale(1.02, 1.1, 0.96).translate(-0.015, 1.625, 0), 0x17120f),
  ];
  for (const s of [-1, 1]) {
    pieces.push(part(new THREE.CylinderGeometry(0.085, 0.06, 0.78, 6).translate(0, 0.45, s * 0.095), 0x3a3d48));
    pieces.push(part(new THREE.BoxGeometry(0.24, 0.07, 0.09).translate(0.05, 0.035, s * 0.095), 0x1d1814));
    pieces.push(part(new THREE.CylinderGeometry(0.05, 0.042, 0.34, 6).translate(0, 1.24, s * 0.235), 0xffffff));
    pieces.push(part(new THREE.CylinderGeometry(0.036, 0.03, 0.3, 6).translate(0.02, 0.94, s * 0.24), SKIN));
  }
  return mergeTinted(pieces);
}

function walkerMaterial(time: { value: number }): THREE.Material {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWalk = time;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uWalk;\nattribute float aStep;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        float beat = sin(uWalk * 6.2 + aStep * 1.7) * (position.z > 0.0 ? 1.0 : -1.0);
        if (position.y < 0.86) transformed.x += beat * (0.86 - position.y) * 0.42;
        else if (abs(position.z) > 0.19 && position.y < 1.42) transformed.x -= beat * (1.42 - position.y) * 0.4;`
      );
  };
  mat.customProgramCacheKey = () => "walker";
  return mat;
}

/**
 * People, parked cars and trees along the side streets around Kalawad Road. `blocked` tells whether a
 * spot of the given size stands against a building; streets are in scene coordinates.
 */
export function buildStreetLife(opts: {
  streets: Array<{ w: number; line: number[] }>;
  /** True where a street point lies on Kalawad Road, in the campus or inside a building. */
  closed: (x: number, z: number, r: number) => boolean;
  /** True where a tree may stand. */
  open: (x: number, z: number) => boolean;
  lowQuality: boolean;
}): StreetLife {
  const { streets, closed, open, lowQuality } = opts;
  const rnd = seededRandom(5150);
  const runs: Run[] = [];
  for (const { w, line } of streets) {
    let pts: THREE.Vector3[] = [];
    const end = () => {
      let length = 0;
      for (let i = 1; i < pts.length; i++) length += pts[i].distanceTo(pts[i - 1]);
      if (length > 18) runs.push({ w, pts, length });
      pts = [];
    };
    for (let i = 0; i < line.length; i += 2) {
      if (closed(line[i], line[i + 1], w / 2)) end();
      else pts.push(new THREE.Vector3(line[i], 0, line[i + 1]));
    }
    end();
  }

  /** Point and direction `s` metres along a run, moved `off` metres to its right. */
  const place = (run: Run, s: number, off: number, out: THREE.Vector3): number => {
    let left = s;
    for (let i = 1; i < run.pts.length; i++) {
      const [a, b] = [run.pts[i - 1], run.pts[i]];
      const len = a.distanceTo(b);
      if (left > len && i < run.pts.length - 1) {
        left -= len;
        continue;
      }
      const [dx, dz] = [(b.x - a.x) / (len || 1), (b.z - a.z) / (len || 1)];
      out.set(a.x + dx * left - dz * off, 0, a.z + dz * left + dx * off);
      return Math.atan2(-dz, dx);
    }
    return 0;
  };

  const cars: Placement3D[] = [];
  const plants: PlantPlacement[] = [];
  const at = new THREE.Vector3();
  const paints = [0xf4f4f2, 0x9aa5ad, 0x8e1f1f, 0x23405f, 0xd6cbb2, 0x2f3236];
  runs.forEach((run) => {
    // cars stand on one side only, so people have the other side free
    if (run.w >= 6) {
      for (let s = 7 + rnd() * 8; s < run.length - 6; s += 9 + rnd() * 22) {
        const rotY = place(run, s, run.w / 2 - 1, at) + (rnd() < 0.5 ? Math.PI : 0);
        cars.push({ x: at.x, y: 0.1, z: at.z, rotY, color: paints[Math.floor(rnd() * paints.length)] });
      }
    }
    for (let s = 5 + rnd() * 6; s < run.length - 3; s += 11 + rnd() * 9) {
      const side = rnd() < 0.5 ? -1 : 1;
      for (const k of [side, -side]) {
        place(run, s, k * (run.w / 2 + 2.6), at);
        if (!open(at.x, at.z)) continue;
        const roll = rnd();
        plants.push({ kind: roll < 0.62 ? "neem" : roll < 0.86 ? "ashoka" : "flowerShrub", x: at.x, z: at.z, scale: roll < 0.62 ? 0.5 + rnd() * 0.16 : roll < 0.86 ? 0.6 : 0.9 });
        break;
      }
    }
  });

  interface Walker { run: Run; from: number; dir: 1 | -1; speed: number; off: number }
  const walkers: Walker[] = [];
  const most = lowQuality ? 40 : 130;
  const total = runs.reduce((s, r) => s + r.length, 0);
  runs.forEach((run) => {
    const n = Math.round((run.length / total) * most);
    for (let i = 0; i < n; i++) {
      // friends walk side by side now and then
      const w: Walker = { run, from: rnd() * run.length, dir: rnd() < 0.5 ? 1 : -1, speed: 1 + rnd() * 0.35, off: -(run.w / 2 - 0.5) };
      walkers.push(w);
      if (rnd() < 0.3) walkers.push({ ...w, off: w.off + 0.7, from: w.from + 0.15 });
    }
  });
  if (!walkers.length) return { people: null, cars, plants, update: () => {} };

  const time = { value: 0 };
  const people = new THREE.InstancedMesh(weld(walkerGeometry()), walkerMaterial(time), walkers.length);
  people.name = "streetPeople";
  people.frustumCulled = false;
  const steps = new THREE.InstancedBufferAttribute(new Float32Array(walkers.length), 1);
  people.geometry.setAttribute("aStep", steps);
  people.receiveShadow = true;
  const shirts = [0xf6f4ee, 0xd7e4f2, 0xf2dcc6, 0xc7d9c4, 0xf0c9c0, 0xb9c4e0, 0xe9e2a8];
  const tint = new THREE.Color();
  const wears = walkers.map(() => shirts[Math.floor(rnd() * shirts.length)]);
  wears.forEach((c, i) => people.setColorAt(i, tint.setHex(c)));
  const o = new THREE.Object3D();
  const update = (t: number, seen?: Seen) => {
    time.value = t;
    let shown = 0;
    walkers.forEach(({ run, from, dir, speed, off }, i) => {
      // to the end of the street and back again
      const loop = (from + t * speed) % (run.length * 2);
      const back = loop > run.length;
      const s = back ? run.length * 2 - loop : loop;
      const flip = dir === 1 ? s : run.length - s;
      const forward = (dir === 1) !== back;
      const turn = place(run, flip, off, o.position);
      o.position.y = 0.11;
      if (seen && !seen(o.position.x, 0, o.position.z, 3)) return;
      o.rotation.y = turn + (forward ? 0 : Math.PI);
      o.updateMatrix();
      people.setMatrixAt(shown, o.matrix);
      steps.setX(shown, i);
      people.setColorAt(shown++, tint.setHex(wears[i]));
    });
    people.count = shown;
    people.instanceColor!.needsUpdate = true;
    steps.needsUpdate = true;
    people.instanceMatrix.needsUpdate = true;
  };
  update(0);
  return { people, cars, plants, update };
}
