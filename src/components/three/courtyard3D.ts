import * as THREE from "three";
import { batchStatic, instances, mergeTinted, spreadInstances, tinted, type Placement3D } from "./batch3D";
import { figureDetail } from "./cloth3D";
import { clippedBush } from "./gardenKit3D";
import { createDevoteeFigure3D, type AnimatedWalker3D, type DevoteeRole } from "./buildCampusDevotees3D";
import { seededRandom } from "./environment3D";
import { innerUv, leafMaterial, leafSprays } from "./foliage3D";
import { marigold } from "./joinery3D";

/** Answers "can something of radius r stand here?" against everything already built. */
export function createFreeSpotTest(opts: {
  root: THREE.Object3D;
  walkers: AnimatedWalker3D[];
  curve: THREE.Curve<THREE.Vector3>;
  trees: Array<{ x: number; z: number }>;
  onRoad: (x: number, z: number) => boolean;
}) {
  const { root, walkers, curve, trees, onRoad } = opts;
  root.updateMatrixWorld(true);
  const walkerGroups = new Set<THREE.Object3D>(walkers.map((w) => w.group));
  const solids: Array<{ inv: THREE.Matrix4; local: THREE.Box3; world: THREE.Box3 }> = [];
  const size = new THREE.Vector3();
  const visit = (o: THREE.Object3D) => {
    if (walkerGroups.has(o) || o.name === "vegetation") return;
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) {
      const geo = mesh.geometry;
      if (!geo.boundingBox) geo.computeBoundingBox();
      const local = geo.boundingBox!;
      local.getSize(size);
      if (size.x < 120 && size.z < 120) {
        const add = (mw: THREE.Matrix4) => {
          const world = local.clone().applyMatrix4(mw);
          if (world.max.y < 0.3 || world.min.y > 3) return;
          solids.push({ inv: mw.clone().invert(), local, world });
        };
        if (o instanceof THREE.InstancedMesh) {
          const im = new THREE.Matrix4();
          for (let i = 0; i < o.count; i++) {
            o.getMatrixAt(i, im);
            add(new THREE.Matrix4().multiplyMatrices(o.matrixWorld, im));
          }
        } else add(o.matrixWorld);
      }
    }
    o.children.forEach(visit);
  };
  visit(root);

  const lanes = walkers.map((w) => {
    const m = w.group.parent!.matrixWorld;
    return { line: new THREE.Line3(w.start.clone().applyMatrix4(m), w.end.clone().applyMatrix4(m)) };
  });
  // Clear space in front of every ground-floor door, so nothing stands in an entrance or exit
  const doorways: Array<{ x: number; z: number; r: number }> = [];
  const fwd = new THREE.Vector3();
  const at = new THREE.Vector3();
  root.traverse((o) => {
    const w = o.userData.doorWidth as number | undefined;
    if (!w) return;
    o.getWorldPosition(at);
    if (at.y > 1) return;
    fwd.set(0, 0, 1).transformDirection(o.matrixWorld);
    const r = Math.max(1.8, w / 2 + 0.9);
    doorways.push({ x: at.x + fwd.x * (r + 0.2), z: at.z + fwd.z * (r + 0.2), r });
  });
  const path = curve.getSpacedPoints(700);
  const taken: Array<{ x: number; z: number; r: number }> = [];
  const p = new THREE.Vector3();
  const q = new THREE.Vector3();

  const isFree = (x: number, z: number, r: number, pathGap: number, ignoreTree = false): boolean => {
    if (onRoad(x, z)) return false;
    if (taken.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + r)) return false;
    if (doorways.some((d) => Math.hypot(d.x - x, d.z - z) < d.r + r)) return false;
    if (path.some((c) => Math.hypot(c.x - x, c.z - z) < pathGap)) return false;
    if (!ignoreTree && trees.some((t) => Math.hypot(t.x - x, t.z - z) < r + 0.9)) return false;
    for (const { line } of lanes) {
      p.set(x, line.start.y, z);
      line.closestPointToPoint(p, true, q);
      if (q.distanceTo(p) < r + 0.5) return false;
    }
    for (const s of solids) {
      if (s.world.max.x < x - r || s.world.min.x > x + r || s.world.max.z < z - r || s.world.min.z > z + r) continue;
      for (let a = 0; a < 9; a++) {
        const ox = a === 8 ? 0 : Math.cos((a * Math.PI) / 4) * r;
        const oz = a === 8 ? 0 : Math.sin((a * Math.PI) / 4) * r;
        for (const y of [0.35, 0.9, 1.6]) {
          p.set(x + ox, y, z + oz).applyMatrix4(s.inv);
          if (s.local.containsPoint(p)) return false;
        }
      }
    }
    return true;
  };
  const claim = (x: number, z: number, r: number) => taken.push({ x, z, r });
  return { isFree, claim, doorways };
}

const vertexMat = (roughness = 0.8) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness });

/** Shades leaves from dark inside and below to fresh green on top. */
function leafTint(g: THREE.BufferGeometry, low: number, high: number): THREE.BufferGeometry {
  const pos = g.getAttribute("position");
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const k = low + ((high - low) * (pos.getY(i) - min.y)) / (max.y - min.y || 1);
    col.set([0.3 * k, 0.6 * k, 0.2 * k], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}

/** Points a solid part at the plain white corner of the leaf picture, so it keeps its own colour. */
function plain(g: THREE.BufferGeometry): THREE.BufferGeometry {
  g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(g.getAttribute("position").count * 2).fill(0.01), 2));
  return g;
}

/** Terracotta pot with a leafy marigold bush. */
function potGeometry(): THREE.BufferGeometry {
  const rnd = seededRandom(61);
  const profile = [[0, 0], [0.19, 0], [0.21, 0.03], [0.29, 0.34], [0.29, 0.36], [0.345, 0.37], [0.35, 0.45], [0.3, 0.46], [0.28, 0.4]];
  const bush = new THREE.Vector3(0, 0.6, 0);
  const inner = new THREE.IcosahedronGeometry(0.27, 1).scale(1, 0.75, 1);
  innerUv(inner, new THREE.Vector3());
  const parts = [
    plain(tinted(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 16), 0xb05a30)),
    plain(tinted(new THREE.TorusGeometry(0.262, 0.012, 5, 16).rotateX(Math.PI / 2).translate(0, 0.24, 0), 0xe9c9a0)),
    plain(tinted(new THREE.CircleGeometry(0.29, 14).rotateX(-Math.PI / 2).translate(0, 0.42, 0), 0x3c2a1c)),
    leafTint(inner.translate(0, bush.y, 0), 0.3, 0.75),
    leafTint(leafSprays([{ x: 0, y: bush.y, z: 0, r: 0.34, squash: 0.8 }], 34, 0.32, rnd), 0.5, 1.2),
  ];
  for (let i = 0; i < 13; i++) {
    const up = 1 - (i / 13) * 0.95;
    const flat = Math.sqrt(1 - up * up);
    const a = i * 2.4;
    parts.push(plain(marigold(0.062 + rnd() * 0.02, i % 3 === 0 ? 0xfbbf24 : 0xf0700f, Math.cos(a) * flat * 0.37, bush.y + up * 0.31, Math.sin(a) * flat * 0.37, i)));
  }
  return mergeTinted(parts);
}

function benchGeometry(): THREE.BufferGeometry {
  const parts = [
    tinted(new THREE.BoxGeometry(1.9, 0.1, 0.55).translate(0, 0.46, 0), 0xd9c3a5),
    tinted(new THREE.BoxGeometry(1.9, 0.42, 0.08).translate(0, 0.78, -0.25), 0xcdb492),
  ];
  for (const x of [-0.72, 0.72]) parts.push(tinted(new THREE.BoxGeometry(0.18, 0.42, 0.5).translate(x, 0.21, 0), 0xb08a6a));
  return mergeTinted(parts);
}

/** Round stone kerb with soil and flowers, so courtyard trees grow from a bed and not from paving. */
function treeBedGeometry(): THREE.BufferGeometry {
  const rnd = seededRandom(88);
  const parts = [
    tinted(new THREE.CylinderGeometry(1.5, 1.55, 0.36, 20, 1, true).translate(0, 0.18, 0), 0xc98d6f),
    tinted(new THREE.RingGeometry(1.24, 1.5, 20).rotateX(-Math.PI / 2).translate(0, 0.36, 0), 0xe0ad8f),
    tinted(new THREE.CircleGeometry(1.26, 18).rotateX(-Math.PI / 2).translate(0, 0.28, 0), 0x5c4330),
  ];
  parts.forEach(plain);
  const clumps = Array.from({ length: 13 }, (_, i) => {
    const a = (i / 13) * Math.PI * 2 + rnd() * 0.25;
    const r = 0.8 + rnd() * 0.24;
    return { x: Math.cos(a) * r, y: 0.36, z: Math.sin(a) * r, r: 0.23, squash: 0.85 };
  });
  parts.push(leafTint(leafSprays(clumps, 13, 0.27, rnd), 0.5, 1.15));
  clumps.forEach((c, i) => {
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1 + i;
      const color = [0xf97316, 0xfacc15, 0xf472b6, 0xffffff][i % 4];
      parts.push(plain(marigold(0.052, color, c.x + Math.cos(a) * 0.12, 0.53 + rnd() * 0.05, c.z + Math.sin(a) * 0.12, k)));
    }
  });
  return mergeTinted(parts);
}

/** Saffron pennants that ripple in the vertex shader: one draw call for all of them. */
/** Small flags on poles: saffron pennants, or square coloured ones where the places carry a colour. */
export function pennants(places: Placement3D[], wind: { value: number }): THREE.Object3D[] {
  const pole = mergeTinted([
    tinted(new THREE.CylinderGeometry(0.035, 0.05, 4.4, 6).translate(0, 2.2, 0), 0xd8cbb0),
    tinted(new THREE.SphereGeometry(0.085, 8, 6).translate(0, 4.45, 0), 0xf0b429),
    tinted(new THREE.CylinderGeometry(0.2, 0.26, 0.16, 8).translate(0, 0.08, 0), 0xb08a6a),
  ]);
  const coloured = places[0]?.color !== undefined;
  const cloth = new THREE.PlaneGeometry(1.1, coloured ? 0.78 : 0.62, 8, 2);
  const pos = cloth.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const u = (pos.getX(i) + 0.55) / 1.1;
    pos.setXY(i, pos.getX(i) + 0.58, 4.0 + pos.getY(i) * (1 - u * (coloured ? 0.1 : 0.8))); // the pennants taper to a point
  }
  cloth.computeVertexNormals();
  const clothMat = new THREE.MeshStandardMaterial({ color: coloured ? 0xffffff : 0xf97316, side: THREE.DoubleSide, roughness: 0.6 });
  clothMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWind = wind;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uWind;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        float ph = instanceMatrix[3][0] * 0.7 + instanceMatrix[3][2] * 0.4;
        transformed.z += sin(uWind * 4.0 - position.x * 5.5 + ph) * 0.13 * position.x;`
      );
  };
  return [instances(pole, vertexMat(0.5), places.map((p) => ({ ...p, color: undefined }))), instances(cloth, clothMat, places)];
}

const FLAG_COLOURS = [0xd81b72, 0x19a7c9, 0xf2c21a, 0x7b2d9b, 0xd3202c];
/** Coloured flags round the two elephant beds in front of the Mandir, in the Mandir's own axes. */
export function gardenFlags(wind: { value: number }): THREE.Object3D[] {
  const spots = [[20.6, 15.4], [20.6, 18], [20.6, 20.6], [19.4, 23.3], [16.9, 23.5], [14.5, 23.3]];
  return pennants(
    [-1, 1].flatMap((s) => spots.map(([x, z], i) => ({ x: s * x, y: 0.09, z, rotY: s * 0.35, scale: 1.05, color: FLAG_COLOURS[(i + (s > 0 ? 2 : 0)) % 5] }))),
    wind
  );
}

type Look = [DevoteeRole, number];
/** Only men, boys and sants stand along Swamishri's path. */
const PATH_CROWD: Look[] = [
  ["man", 401], ["man", 402], ["man", 405], ["boy", 407], ["man", 409], ["man", 412], ["boy", 415], ["sant", 418],
];
/** Women and girls have their own place in the middle of the courtyard. */
const WOMEN: Look[] = [["woman", 402], ["woman", 407], ["girl", 409], ["woman", 415], ["woman", 421], ["girl", 430]];
const WOMEN_AREA = { x: -8, z: 18, cols: 6, rows: 4 };

/**
 * One frozen namaste figure per look, baked to a single geometry. Each stop gets its own instanced
 * set so stops out of view are skipped, and swaps to plainer figures when the camera is far away.
 * A simple stand-in body casts the shadows.
 */
function crowdMeshes(stops: Placement3D[][], crowd: Look[]): THREE.Object3D[] {
  const all = stops.flat();
  if (!all.length) return [];
  const proxyMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const proxy = instances(new THREE.CapsuleGeometry(0.2, 1.15, 2, 6).translate(0, 0.8, 0), proxyMat, all);
  proxy.receiveShadow = false;
  const bake = (low: boolean) => {
    figureDetail.low = low;
    const looks = crowd.map(([role, seed]) => {
      const holder = new THREE.Group();
      holder.add(createDevoteeFigure3D(role, "darshan-standing", seed).group);
      batchStatic(holder);
      return holder.children.find((c): c is THREE.Mesh => (c as THREE.Mesh).isMesh);
    });
    figureDetail.low = false;
    return looks;
  };
  const near = bake(false);
  const far = bake(true);
  const figures = stops.filter((places) => places.length).map((places) => {
    const cx = places.reduce((sum, p) => sum + p.x, 0) / places.length;
    const cz = places.reduce((sum, p) => sum + p.z, 0) / places.length;
    const lod = new THREE.LOD();
    lod.position.set(cx, 0, cz);
    for (const [looks, distance] of [[near, 0], [far, 24]] as const) {
      const level = new THREE.Group();
      looks.forEach((look, k) => {
        const mine = places.filter((_, n) => n % crowd.length === k).map((p) => ({ ...p, x: p.x - cx, z: p.z - cz }));
        if (!look || !mine.length) return;
        const mesh = instances(look.geometry, look.material as THREE.Material, mine);
        mesh.castShadow = false;
        mesh.frustumCulled = true;
        level.add(mesh);
      });
      lod.addLevel(level, distance);
    }
    return lod;
  });
  return [proxy, ...figures];
}

export interface CourtyardOptions {
  curve: THREE.Curve<THREE.Vector3>;
  stations: Array<{ u: number; rangoli: THREE.Vector3 }>;
  /** `bed` marks a spot already checked by eye, close beside a building */
  trees: Array<{ x: number; z: number; bed?: boolean }>;
  spot: ReturnType<typeof createFreeSpotTest>;
  wind: { value: number };
}

/** Everything that dresses the courtyard for Swamishri's visit. Each item is placed only on a free spot. */
export function buildCourtyard3D({ curve, stations, trees, spot, wind }: CourtyardOptions): THREE.Group {
  const group = new THREE.Group();
  group.name = "courtyardDressing";
  const rnd = seededRandom(1933);
  const length = curve.getLength();
  stations.forEach((s) => spot.claim(s.rangoli.x, s.rangoli.z, 1.35));

  const beds: Placement3D[] = [];
  trees.forEach((t) => {
    if (!t.bed && !spot.isFree(t.x, t.z, 1.6, 4.1, true)) return;
    beds.push({ x: t.x, y: 0.08, z: t.z, rotY: rnd() * 6 });
    spot.claim(t.x, t.z, 1.6);
  });

  // Haribhaktos lining both sides of the path at every stop, hands folded, facing the car
  const crowd: Placement3D[][] = [];
  stations.forEach(({ u, rangoli }) => {
    const here: Placement3D[] = [];
    crowd.push(here);
    for (const side of [-1, 1]) {
      for (let k = -6; k <= 6; k++) {
        // The camera films from the side away from the building: leave it a clear view of Swamishri
        const stop = curve.getPointAt(u);
        const st = curve.getTangentAt(u);
        const buildingSide = Math.sign(-st.z * (rangoli.x - stop.x) + st.x * (rangoli.z - stop.z));
        if (side !== buildingSide && Math.abs(k) < 5) continue;
        const uu = (((u + (k * 1.15 + (rnd() - 0.5) * 0.35) / length) % 1) + 1) % 1;
        const c = curve.getPointAt(uu);
        const t = curve.getTangentAt(uu);
        const off = side * (3.5 + rnd() * 0.5 + (Math.abs(k) % 2) * 0.55);
        const x = c.x - t.z * off;
        const z = c.z + t.x * off;
        if (!spot.isFree(x, z, 0.36, 3.2)) continue;
        spot.claim(x, z, 0.36);
        here.push({ x, y: 0.08, z, rotY: Math.atan2(c.x - x, c.z - z) + (rnd() - 0.5) * 0.3, scale: 0.97 + rnd() * 0.07 });
      }
    }
  });

  // Staggered rows facing the Mandir
  const women: Placement3D[] = [];
  const facing = Math.atan2(22 - WOMEN_AREA.x, 8 - WOMEN_AREA.z);
  for (let r = 0; r < WOMEN_AREA.rows; r++) {
    for (let c = 0; c < WOMEN_AREA.cols; c++) {
      const across = (c - (WOMEN_AREA.cols - 1) / 2) * 1.25 + (r % 2) * 0.6 + (rnd() - 0.5) * 0.25;
      const back = -r * 1.35 + (rnd() - 0.5) * 0.2;
      const x = WOMEN_AREA.x + across * Math.cos(facing) + back * Math.sin(facing);
      const z = WOMEN_AREA.z - across * Math.sin(facing) + back * Math.cos(facing);
      if (!spot.isFree(x, z, 0.36, 12)) continue;
      spot.claim(x, z, 0.36);
      women.push({ x, y: 0.08, z, rotY: facing + (rnd() - 0.5) * 0.25, scale: 0.97 + rnd() * 0.06 });
    }
  }

  const flags: Placement3D[] = [];
  const pots: Placement3D[] = [];
  const step = 2.5 / length;
  for (let i = 0; i * step < 1; i++) {
    const c = curve.getPointAt(i * step);
    const t = curve.getTangentAt(i * step);
    for (const side of [-1, 1]) {
      const isFlag = i % 8 === (side === 1 ? 2 : 6);
      if (!isFlag && i % 2 === 1) continue;
      if (stations.some((s) => Math.hypot(s.rangoli.x - c.x, s.rangoli.z - c.z) < (isFlag ? 15 : 6))) continue;
      const off = side * 2.85;
      const x = c.x - t.z * off;
      const z = c.z + t.x * off;
      if (!spot.isFree(x, z, 0.36, 2.65)) continue;
      spot.claim(x, z, 0.36);
      if (isFlag) flags.push({ x, y: 0.08, z, rotY: 0.5 });
      else pots.push({ x, y: 0.08, z, rotY: rnd() * 6, scale: 0.95 + rnd() * 0.2 });
    }
  }

  // Clipped cypresses and little flags along the wall of Sahakar Nagar Road
  const cones: Placement3D[] = [];
  const bright: Placement3D[] = [];
  for (let d = 5; d < 62; d += 1.7) {
    const [x, z] = [48 + 0.374 * d - 0.927 * 1.7, -26 + 0.927 * d + 0.374 * 1.7];
    if (!spot.isFree(x, z, 0.45, 2.2)) continue;
    spot.claim(x, z, 0.45);
    if (Math.round(d / 1.7) % 2) cones.push({ x, y: 0.08, z, rotY: rnd() * 6, scale: 0.9 + rnd() * 0.2 });
    else bright.push({ x, y: 0.08, z, rotY: -0.4, scale: 0.8, color: FLAG_COLOURS[bright.length % FLAG_COLOURS.length] });
  }
  if (cones.length) {
    const bush = clippedBush([[0.4, 0], [0.56, 0.3], [0.5, 0.8], [0.32, 1.4], [0.14, 1.85], [0.02, 2.1]], [0.17, 0.36, 0.17], 63, 0.24);
    group.add(...spreadInstances(bush, leafMaterial({ vertexColors: true }), cones, 45));
  }
  if (bright.length) group.add(...pennants(bright, wind));

  const benches: Placement3D[] = [];
  beds.forEach((b) => {
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      const x = b.x + Math.sin(a) * 2.75;
      const z = b.z + Math.cos(a) * 2.75;
      if (!spot.isFree(x, z, 1.05, 4)) continue;
      spot.claim(x, z, 1.05);
      benches.push({ x, y: 0.08, z, rotY: a });
      break;
    }
  });

  if (beds.length) group.add(...spreadInstances(treeBedGeometry(), leafMaterial({ vertexColors: true }), beds, 45));
  if (pots.length) group.add(...spreadInstances(potGeometry(), leafMaterial({ vertexColors: true }), pots, 45));
  if (benches.length) group.add(instances(benchGeometry(), vertexMat(0.6), benches));
  if (flags.length) group.add(...pennants(flags, wind));
  const womenArea = new THREE.Group();
  womenArea.name = "womenArea";
  womenArea.add(...crowdMeshes([women], WOMEN));
  group.add(...crowdMeshes(crowd, PATH_CROWD), womenArea);
  return group;
}
