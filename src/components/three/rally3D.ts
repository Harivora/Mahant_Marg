import * as THREE from "three";
import { instances, tinted, type Placement3D } from "./batch3D";
import { buildBullets, BULLET_AXLES, BULLET_WHEEL, FLAG, flagTexture, POLE } from "./bullet3D";
import { rallyLane } from "./city3D";
import { GATE3 } from "./roadside3D";
import { CIRCLE_LX } from "./kotecha3D";
import { fortunerLegender, innovaHycross, rangeRover, type CarParts } from "./suv3D";
import { canvasTexture } from "./textureStore";
import { waveFlag } from "./vfx3D";

/*
 * Swamishri's arrival: 10 Bullets in two lines, 15 Fortuner Legenders, 5 Range Rovers, the golf car and an Innova
 * Hycross last, from Kotecha Circle along Kalawad Road, in by Gate No. 3 and up to the Mandir.
 */
const STEP = 0.5;
const ROAD_Y = 0.145;

/** Metres ahead of the golf car, and to the side */
interface Slot { ahead: number; side: number }
const rovers: Slot[] = Array.from({ length: 5 }, (_, i) => ({ ahead: 7.6 + i * 7.6, side: 0 }));
const fortuners: Slot[] = Array.from({ length: 15 }, (_, i) => ({ ahead: 45.6 + i * 7.3, side: 0 }));
const bullets: Slot[] = Array.from({ length: 10 }, (_, i) => ({ ahead: 154.6 + Math.floor(i / 2) * 4.6, side: i % 2 ? 0.95 : -0.95 }));
const last: Slot[] = [{ ahead: -7.4, side: 0 }];
/** From the golf car to the first Bullets */
export const RALLY_AHEAD = bullets[9].ahead + 1.1;

export interface RallyPath {
  length: number;
  /** The golf car's place when the first Bullets stand at Kotecha Circle */
  start: number;
  gate: number;
  /** The golf car's place before the Mandir */
  end: number;
  at: (s: number, out: THREE.Vector3) => THREE.Vector3;
  /** The place on the way nearest to a point of the scene, and how far off it is */
  nearest: (x: number, z: number) => { s: number; off: number };
}

/** The whole way in the scene's frame. `mandirU` is the golf car's stop at the Mandir on its own round. */
export function rallyPath(track: THREE.CatmullRomCurve3, mandirU: number, road: { x: number; z: number; rot: number }): RallyPath {
  const [c, s] = [Math.cos(road.rot), Math.sin(road.rot)];
  const scene = (lx: number, lz: number, y = ROAD_Y) => new THREE.Vector3(road.x + lx * c + lz * s, y, road.z - lx * s + lz * c);
  const rough: THREE.Vector3[] = [];
  for (let lx = -690; lx < 1; lx += 2) rough.push(scene(lx, rallyLane(lx)));
  // Left off the road and straight in through the gate
  const [dx, dz] = [GATE3.x - road.x, GATE3.z - road.z];
  const gx = dx * c - dz * s;
  const gz = dx * s + dz * c;
  rough.push(...new THREE.CubicBezierCurve3(scene(1, rallyLane(1)), scene(gx - 3, rallyLane(1)), scene(gx, gz + 7.5), scene(gx, gz + 0.8)).getPoints(24));
  const gatePoint = rough[rough.length - 1].clone();
  // Inside, round to the right on to the golf car's own way
  const total = track.getLength();
  const joinU = 13 / total;
  const join = track.getPointAt(joinU);
  const on = track.getTangentAt(joinU);
  const into = scene(gx, gz - 5).sub(gatePoint).setY(0).normalize();
  rough.push(...new THREE.CubicBezierCurve3(gatePoint, gatePoint.clone().addScaledVector(into, 7), join.clone().addScaledVector(on, -6.5), join).getPoints(24).slice(1));
  for (let m = 1; m < total - 30; m += 1) rough.push(track.getPointAt((joinU + m / total) % 1));

  // The same way in even steps
  const points: THREE.Vector3[] = [rough[0].clone()];
  let left = STEP;
  let run = 0;
  let gate = 0;
  let joined = 0;
  for (let i = 1; i < rough.length; i++) {
    const [a, b] = [rough[i - 1], rough[i]];
    const len = a.distanceTo(b);
    if (len < 1e-6) continue;
    for (let d = left; ; d += STEP) {
      if (d > len) {
        left = d - len;
        break;
      }
      points.push(new THREE.Vector3().lerpVectors(a, b, d / len));
    }
    run += len;
    if (b.equals(gatePoint)) gate = run;
    if (!joined && b.distanceTo(join) < 1e-6) joined = run;
  }
  const length = (points.length - 1) * STEP;
  const at = (m: number, out: THREE.Vector3) => {
    const k = THREE.MathUtils.clamp(m / STEP, 0, points.length - 1.001);
    const i = Math.floor(k);
    return out.lerpVectors(points[i], points[i + 1], k - i);
  };
  const nearest = (x: number, z: number, upTo = joined + 60) => {
    let [best, off] = [0, Infinity];
    const n = Math.min(points.length, Math.ceil(upTo / STEP));
    for (let i = 0; i < n; i++) {
      const d = Math.hypot(points[i].x - x, points[i].z - z);
      if (d < off) [best, off] = [i, d];
    }
    return { s: best * STEP, off };
  };
  const circle = nearest(...(({ x, z }) => [x, z] as [number, number])(scene(CIRCLE_LX, rallyLane(CIRCLE_LX)))).s;
  return { length, start: circle - RALLY_AHEAD + 12, gate, end: joined + (((mandirU - joinU) % 1) + 1) % 1 * total, at, nearest };
}

export interface Rally3D {
  group: THREE.Group;
  /** Puts everybody in place round the golf car, which is `s` metres along the way */
  place: (s: number, tSec: number) => void;
  dispose: () => void;
}

/** A soft round dark spot, or a pool of light */
function softTexture(stops: Array<[number, string]>, long: boolean): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const r = long ? g.createRadialGradient(20, 64, 2, 40, 64, 84) : g.createRadialGradient(64, 64, 8, 64, 64, 64);
  stops.forEach(([at, color]) => r.addColorStop(at, color));
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  if (long) {
    // Two beams that open out, fading at the edges
    const img = g.getImageData(0, 0, 128, 128);
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
      const wide = 0.3 + (x / 128) * 0.7;
      const k = Math.max(0, 1 - Math.pow(Math.abs(y - 63.5) / 64 / wide, 2.4)) * Math.min(1, (127 - x) / 40) * Math.min(1, x / 6) * Math.min(1, Math.min(y, 127 - y) / 10);
      img.data[(y * 128 + x) * 4 + 3] *= k;
    }
    g.putImageData(img, 0, 0);
  }
  return canvasTexture(c);
}

export function buildRally3D(path: RallyPath, o: { isEvening: boolean; light: boolean; shadows: boolean }): Rally3D {
  const group = new THREE.Group();
  group.name = "rally";
  const gloss = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, metalness: 0.3, envMapIntensity: 1.15 });
  const matt = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  const blank = (n: number): Placement3D[] => Array.from({ length: n }, () => ({ x: 0, z: 0 }));
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, n: number, cast = true) => {
    const mesh = instances(geo, mat, blank(n));
    mesh.castShadow = cast && o.shadows;
    mesh.receiveShadow = cast;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(mesh);
    return mesh;
  };

  interface Fleet {
    slots: Slot[];
    axles: readonly [number, number];
    body: Array<{ mesh: THREE.InstancedMesh; of: number[] }>;
    wheel: THREE.InstancedMesh;
    wheels: Array<[number, number, number, 1 | -1]>;
    radius: number;
    size: [number, number];
    beam: number;
  }
  const fleets: Fleet[] = [];
  const car = (parts: CarParts, slots: Slot[], axles: [number, number], width: number) => {
    const all = slots.map((_, i) => i);
    fleets.push({
      slots, axles,
      body: [add(parts.gloss, gloss, slots.length), add(parts.matt, matt, slots.length, false), add(parts.lamps, glow, slots.length, false)].map((mesh) => ({ mesh, of: all })),
      wheel: add(parts.wheel, matt, slots.length * 4, false), wheels: parts.wheels, radius: parts.wheels[0][1], size: [parts.length + 0.7, width + 0.7], beam: 2.2,
    });
  };
  car(fortunerLegender(o.light), fortuners, [-1.345, 1.4], 1.86);
  car(rangeRover(o.light), rovers, [-1.357, 1.64], 2);
  car(innovaHycross(o.light), last, [-1.43, 1.42], 1.85);

  const kinds = o.light ? 2 : 5;
  const bikes = buildBullets(kinds, o.light);
  const body: Fleet["body"] = bikes.sets.flatMap((set, k) => {
    const of = bullets.map((_, i) => i).filter((i) => i % kinds === k);
    return set.map((m) => ({ mesh: add(m.geometry, m.material as THREE.Material, of.length), of }));
  });
  body.push({ mesh: add(bikes.lamps, glow, bullets.length, false), of: bullets.map((_, i) => i) });
  fleets.push({
    slots: bullets, axles: BULLET_AXLES, body, wheel: add(bikes.wheel, matt, bullets.length * 2, false),
    wheels: BULLET_AXLES.map((x) => [x, BULLET_WHEEL, 0, 1]), radius: BULLET_WHEEL, size: [2.5, 1], beam: 0.9,
  });

  // The big flags stream back from their poles; each side reads the right way round
  const lit = o.isEvening ? 0.34 : 0.06;
  const cloth = [false, true].map((back) => {
    const map = flagTexture(back);
    return new THREE.MeshStandardMaterial({ map, side: back ? THREE.BackSide : THREE.FrontSide, roughness: 0.8, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: lit });
  });
  const flags = bullets.map(() => {
    const holder = new THREE.Group();
    const geo = new THREE.PlaneGeometry(FLAG.w, FLAG.h, 14, 5);
    const sides = cloth.map((m) => new THREE.Mesh(geo, m));
    sides.forEach((f) => {
      f.position.set(POLE.x - FLAG.w / 2 - 0.02, POLE.to - FLAG.h / 2 - 0.08, POLE.z);
      f.rotation.y = Math.PI;
      f.frustumCulled = false;
    });
    sides[0].castShadow = o.shadows;
    holder.add(...sides);
    holder.matrixAutoUpdate = false;
    group.add(holder);
    return { holder, cloth: sides[0] };
  });

  // Dark under every vehicle; after dark its headlamps light the road
  const count = fleets.reduce((n, f) => n + f.slots.length, 0);
  const sheet = () => tinted(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), 0xffffff);
  const under = add(sheet(), new THREE.MeshBasicMaterial({ map: softTexture([[0, "rgba(0,0,0,0.62)"], [0.55, "rgba(0,0,0,0.5)"], [1, "rgba(0,0,0,0)"]], false), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), count, false);
  under.renderOrder = 1;
  const beams = o.isEvening
    ? add(sheet(), new THREE.MeshBasicMaterial({ map: softTexture([[0, "rgba(255,240,205,0.5)"], [0.45, "rgba(255,232,185,0.24)"], [1, "rgba(255,225,170,0)"]], true), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3 }), count, false)
    : null;
  if (beams) beams.renderOrder = 2;

  const [front, rear, pos] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const base = new THREE.Object3D();
  base.rotation.order = "YZX";
  const m = new THREE.Matrix4();
  const w = new THREE.Matrix4();
  const spin = new THREE.Euler();
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const place = (s: number, tSec: number) => {
    let n = 0;
    fleets.forEach((f) => {
      const at: THREE.Matrix4[] = f.slots.map((slot) => {
        const mid = s + slot.ahead;
        path.at(mid + f.axles[1], front);
        path.at(mid + f.axles[0], rear);
        const [dx, dy, dz] = [front.x - rear.x, front.y - rear.y, front.z - rear.z];
        const l = Math.hypot(dx, dz) || 1;
        // The machine's own origin lies between its axles, not always in the middle
        pos.lerpVectors(rear, front, -f.axles[0] / (f.axles[1] - f.axles[0]));
        base.position.set(pos.x - (dz / l) * slot.side, pos.y, pos.z + (dx / l) * slot.side);
        base.rotation.set(0, Math.atan2(-dz, dx), Math.atan2(dy, l));
        base.updateMatrix();
        under.setMatrixAt(n, m.makeScale(f.size[0], 1, f.size[1]).setPosition(0, 0.012, 0).premultiply(base.matrix));
        beams?.setMatrixAt(n, m.makeScale(8.5, 1, f.beam * 2).setPosition(f.size[0] / 2 + 4, 0.02, 0).premultiply(base.matrix));
        n++;
        return base.matrix.clone();
      });
      f.body.forEach(({ mesh, of }) => {
        of.forEach((i, k) => mesh.setMatrixAt(k, at[i]));
        mesh.instanceMatrix.needsUpdate = true;
      });
      const angle = (s / f.radius) % (Math.PI * 2);
      at.forEach((a, i) => f.wheels.forEach(([x, y, z, side], k) => {
        q.setFromEuler(spin.set(0, side < 0 ? Math.PI : 0, -side * angle, "YZX"));
        w.compose(pos.set(x, y, z), q, one).premultiply(a);
        f.wheel.setMatrixAt(i * f.wheels.length + k, w);
      }));
      f.wheel.instanceMatrix.needsUpdate = true;
      if (f.slots === bullets) flags.forEach((flag, i) => {
        flag.holder.matrix.copy(at[i]);
        flag.holder.matrixWorldNeedsUpdate = true;
        waveFlag(flag.cloth, tSec * 1.25, i * 1.7);
      });
    });
    under.instanceMatrix.needsUpdate = true;
    if (beams) beams.instanceMatrix.needsUpdate = true;
  };
  return {
    group,
    place,
    dispose: () => group.traverse((x) => {
      const mesh = x as THREE.Mesh;
      if (mesh.isMesh) mesh.geometry.dispose();
    }),
  };
}
