import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { tiles } from "./batch3D";
import { bothSidesLit, innerUv, leafMaterial, leafSprays, type LeafMass } from "./foliage3D";

/** Deterministic PRNG (mulberry32) so the scene looks identical on every load and device. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------------------------------------------------------------- textures */

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  return [c, c.getContext("2d")!];
}

function finishTexture(c: HTMLCanvasElement, rx: number, ry: number): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Saurashtra dusty ochre soil with irrigated green patches and pebbles. Tileable. */
export function createGroundTexture(isEvening: boolean, repeat: number): THREE.CanvasTexture {
  const S = 512;
  const [c, g] = makeCanvas(S);
  const rnd = seededRandom(11);
  g.fillStyle = isEvening ? "#1a1620" : "#d6c7a1";
  g.fillRect(0, 0, S, S);
  const blob = (col: string, n: number, rMin: number, rMax: number, alpha: number) => {
    for (let i = 0; i < n; i++) {
      const x = rnd() * S;
      const y = rnd() * S;
      const r = rMin + rnd() * (rMax - rMin);
      g.fillStyle = col;
      g.globalAlpha = alpha;
      // draw wrapped so the texture tiles without seams
      for (const ox of [-S, 0, S]) {
        for (const oy of [-S, 0, S]) {
          g.beginPath();
          g.ellipse(x + ox, y + oy, r, r * (0.6 + rnd() * 0.5), rnd() * 3, 0, Math.PI * 2);
          g.fill();
        }
      }
    }
    g.globalAlpha = 1;
  };
  if (isEvening) {
    blob("#241f2b", 40, 20, 70, 0.5);
    blob("#162a20", 26, 18, 60, 0.45);
    blob("#0f0c14", 120, 2, 7, 0.5);
  } else {
    blob("#c9b78c", 40, 20, 70, 0.45);
    blob("#9fae6a", 24, 18, 58, 0.4);
    blob("#7f9a52", 14, 10, 34, 0.35);
    blob("#b39d73", 160, 1.5, 5, 0.5);
    blob("#efe3c3", 120, 1, 3, 0.6);
  }
  return finishTexture(c, repeat, repeat);
}

/** Tarred road with aggregate grain and tyre wear. Tileable. */
export function createAsphaltTexture(isEvening: boolean, rx: number, ry: number, tracks = true): THREE.CanvasTexture {
  const S = 256;
  const [c, g] = makeCanvas(S);
  const rnd = seededRandom(23);
  g.fillStyle = isEvening ? "#2a2c38" : "#5a5650";
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 2600; i++) {
    const v = Math.floor(rnd() * 70);
    g.fillStyle = isEvening ? `rgba(${v + 20},${v + 22},${v + 34},0.55)` : `rgba(${v + 60},${v + 58},${v + 54},0.5)`;
    g.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 1.6, 1 + rnd() * 1.6);
  }
  g.globalAlpha = 0.12;
  g.fillStyle = "#000";
  // wheel tracks run along a road; an open junction has none
  if (tracks) for (let i = 0; i < 6; i++) g.fillRect(0, rnd() * S, S, 8 + rnd() * 14);
  g.globalAlpha = 1;
  return finishTexture(c, rx, ry);
}

/* ---------------------------------------------------------------- roads */

export interface RoadSpec {
  /** Size of road along its length axis and across it. */
  length: number;
  width: number;
  /** "x" = length runs along local x (Kalawad Rd). "z" = along local z (Sahakar Nagar Rd). */
  axis: "x" | "z";
}

/** Adds kerbs, footpaths and edge lines to a road group. The road box itself stays in the caller. */
export function addRoadsides(group: THREE.Group, spec: RoadSpec, centerOffset: number, isEvening: boolean, footW: number) {
  const footMat = new THREE.MeshStandardMaterial({ color: isEvening ? 0x4a4658 : 0xb9b09f, roughness: 0.95 });
  const kerbMat = new THREE.MeshStandardMaterial({ color: isEvening ? 0x6a667a : 0xe8e2d4, roughness: 0.9 });
  const lineMat = new THREE.MeshStandardMaterial({ color: isEvening ? 0xc9ccd6 : 0xf4f1e8, roughness: 0.8 });
  const half = spec.width / 2;
  for (const side of [-1, 1]) {
    const foot = new THREE.Mesh(
      new THREE.BoxGeometry(spec.axis === "x" ? spec.length : footW, 0.2, spec.axis === "x" ? footW : spec.length),
      footMat
    );
    const kerb = new THREE.Mesh(
      new THREE.BoxGeometry(spec.axis === "x" ? spec.length : 0.35, 0.26, spec.axis === "x" ? 0.35 : spec.length),
      kerbMat
    );
    const line = new THREE.Mesh(
      new THREE.BoxGeometry(spec.axis === "x" ? spec.length : 0.22, 0.04, spec.axis === "x" ? 0.22 : spec.length),
      lineMat
    );
    const fo = half + footW / 2 + 0.17;
    const ko = half + 0.17;
    const lo = half - 0.7;
    if (spec.axis === "x") {
      foot.position.set(0, 0.04, side * fo);
      kerb.position.set(0, 0.06, side * ko);
      line.position.set(0, 0.1, side * lo);
    } else {
      foot.position.set(side * fo, 0.04, centerOffset);
      kerb.position.set(side * ko, 0.06, centerOffset);
      line.position.set(side * lo, 0.1, centerOffset);
    }
    foot.receiveShadow = kerb.receiveShadow = true;
    group.add(foot, kerb, line);
  }
}

/* ---------------------------------------------------------------- vegetation */

type RGB = [number, number, number];

/** Paints a vertical gradient (dark base to lit top) plus per-vertex noise into a colour attribute. */
function paint(geo: THREE.BufferGeometry, base: RGB, top: RGB, rnd: () => number, noise = 0.06): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.computeBoundingBox();
  const bb = g.boundingBox!;
  const h = Math.max(0.001, bb.max.y - bb.min.y);
  const pos = g.getAttribute("position");
  const col = new Float32Array(pos.count * 3);
  // Colour follows height per vertex (smooth), with a faint per-facet variation for a hand-painted feel.
  for (let i = 0; i < pos.count; i += 3) {
    const n = (rnd() - 0.5) * noise * 0.55;
    for (let k = 0; k < 3; k++) {
      const t = THREE.MathUtils.clamp((pos.getY(i + k) - bb.min.y) / h, 0, 1);
      for (let c = 0; c < 3; c++) {
        col[(i + k) * 3 + c] = THREE.MathUtils.clamp(base[c] + (top[c] - base[c]) * t + n, 0, 1);
      }
    }
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  if (!g.getAttribute("uv")) g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
  return g;
}

function lumpy(radius: number, rnd: () => number, detail = 1, squash = 1): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(radius, detail);
  const pos = g.getAttribute("position");
  const seen = new Map<string, number>();
  for (let i = 0; i < pos.count; i++) {
    const key = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
    let k = seen.get(key);
    if (k === undefined) {
      k = 0.82 + rnd() * 0.36;
      seen.set(key, k);
    }
    pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k * squash, pos.getZ(i) * k);
  }
  // Weld coincident vertices so the normals average across faces and the foliage shades smoothly
  g.deleteAttribute("normal");
  g.deleteAttribute("uv");
  const welded = mergeVertices(g, 1e-3);
  g.dispose();
  welded.computeVertexNormals();
  return welded;
}

function cyl(rTop: number, rBot: number, h: number, seg = 7): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(rTop, rBot, h, seg, 1);
  // bark takes the plain corner of the leaf picture; its other parts have holes
  const uv = g.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.01, 0.02);
  return g;
}

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  // keep the smooth per-part normals so foliage shades as soft masses, not hard facets
  return merged;
}

/** Dark inner masses with sprays of real leaves standing over them. */
function canopy(masses: LeafMass[], sprays: number, size: number, rnd: () => number, base: RGB, top: RGB, hang = 0) {
  const inside = masses.map((m) => {
    const b = lumpy(m.r * 0.86, rnd, 1, m.squash);
    innerUv(b, new THREE.Vector3());
    b.translate(m.x, m.y, m.z);
    return paint(b, base, top.map((v) => v * 0.72) as RGB, rnd, 0.05);
  });
  return [...inside, paint(leafSprays(masses, sprays, size, rnd, hang), base.map((v) => v * 1.5) as RGB, top, rnd, 0.16)];
}

/** Broad shade tree (neem / banyan style): forked trunk plus clustered leaf masses. */
function makeNeem(seed: number, painted = false): THREE.BufferGeometry {
  const rnd = seededRandom(seed);
  const parts: THREE.BufferGeometry[] = [];
  // the trunk widens into its roots, with ridges of bark up its sides
  const rings: Array<[number, number]> = [[0, 0.62], [0.28, 0.5], [1.4, 0.4], [2.8, 0.32]];
  rings.slice(1).forEach(([y, r], i) => {
    const [y0, r0] = rings[i];
    parts.push(paint(cyl(r, r0, y - y0, 12).translate(0, (y + y0) / 2, 0), [0.23, 0.16, 0.1], [0.3, 0.215, 0.14], rnd, 0.12));
  });
  for (let k = 0; k < 9; k++) {
    const ridge = cyl(0.05, 0.075, 2.5, 6).rotateZ(0.07).translate(0.385, 1.27, 0).rotateY(k * 0.698 + rnd() * 0.3);
    parts.push(paint(ridge, [0.17, 0.115, 0.07], [0.26, 0.18, 0.115], rnd, 0.05));
  }
  if (painted) {
    // bands of red and white, as the city paints its roadside trees
    ([[0.5, 0.1, 0.07], [0.82, 0.8, 0.75], [0.5, 0.1, 0.07]] as RGB[]).forEach((c, i) => parts.push(paint(cyl(0.555 - i * 0.02, 0.575 - i * 0.02, 0.34, 14).translate(0, 0.42 + i * 0.34, 0), c, c, rnd, 0.03)));
  }
  const limb = (dx: number, dz: number) => {
    const b = cyl(0.14, 0.24, 2.2, 6);
    b.translate(0, 1.1, 0);
    b.rotateZ(-dx * 0.5);
    b.rotateX(dz * 0.5);
    b.translate(0, 2.4, 0);
    parts.push(paint(b, [0.22, 0.15, 0.09], [0.32, 0.23, 0.14], rnd, 0.04));
  };
  limb(0.8, 0.2);
  limb(-0.7, -0.4);
  limb(0.1, 0.9);
  const masses: LeafMass[] = [
    [0, 5.1, 0, 2.3],
    [1.9, 4.2, 0.4, 1.7],
    [-1.8, 4.3, -0.5, 1.8],
    [0.3, 4.1, 1.9, 1.6],
    [-0.4, 4.4, -1.9, 1.7],
    [0.9, 6.0, -0.6, 1.4],
  ].map(([x, y, z, r]) => ({ x, y, z, r, squash: 0.78 }));
  parts.push(...canopy(masses, 74, 1.35, rnd, [0.1, 0.27, 0.09], [0.4, 0.66, 0.22]));
  return mergeParts(parts);
}

/** Tall slim Ashoka (Polyalthia) tree: dark conical column, a common sight in temple campuses. */
function makeAshoka(seed: number): THREE.BufferGeometry {
  const rnd = seededRandom(seed);
  const parts: THREE.BufferGeometry[] = [];
  const trunk = cyl(0.2, 0.34, 1.6, 6);
  trunk.translate(0, 0.8, 0);
  parts.push(paint(trunk, [0.2, 0.14, 0.09], [0.3, 0.22, 0.14], rnd, 0.03));
  const masses: LeafMass[] = [[1.5, 1.3], [2.5, 1.16], [3.6, 0.96], [4.7, 0.74], [5.7, 0.46]].map(([y, r]) => ({
    x: 0, y: y + 0.4, z: 0, r, squash: 1.35,
  }));
  parts.push(...canopy(masses, 62, 0.72, rnd, [0.07, 0.24, 0.08], [0.24, 0.52, 0.17], 1));
  return mergeParts(parts);
}

/** Coconut / date style palm: gently curved ringed trunk and drooping fronds. */
function makePalm(seed: number): THREE.BufferGeometry {
  const rnd = seededRandom(seed);
  const parts: THREE.BufferGeometry[] = [];
  let x = 0;
  let y = 0;
  const segs = 7;
  for (let i = 0; i < segs; i++) {
    const r0 = 0.4 - i * 0.025;
    const s = cyl(r0 - 0.025, r0, 0.95, 7);
    s.translate(0, 0.475, 0);
    s.rotateZ(-0.05);
    s.translate(x, y, 0);
    const ring = i % 2 === 0 ? 0.04 : 0;
    parts.push(paint(s, [0.36 + ring, 0.27 + ring, 0.18], [0.5 + ring, 0.4 + ring, 0.28], rnd, 0.03));
    x += Math.sin(0.05) * 0.95;
    y += Math.cos(0.05) * 0.95;
  }
  // Arching fronds: a thin midrib with leaflets hanging from both sides, shorter toward the tip
  const fronds = 15;
  const pos: number[] = [];
  const p0 = new THREE.Vector3();
  const p1 = new THREE.Vector3();
  const tip = new THREE.Vector3();
  for (let f = 0; f < fronds; f++) {
    const a = f * 2.39996;
    const len = 2.9 + rnd() * 0.7;
    const lift = 0.95 - (f / fronds) * 1.0; // inner fronds stand up, outer ones droop
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const at = (t: number, out: THREE.Vector3) =>
      out.set(x + ca * len * t * (1 - 0.12 * t), y + len * (lift * t - (0.75 + lift * 0.35) * t * t), sa * len * t * (1 - 0.12 * t));
    const steps = 15;
    for (let i = 0; i < steps; i++) {
      at(i / steps, p0);
      at((i + 1) / steps, p1);
      const t = (i + 0.5) / steps;
      const w = 0.78 * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.84)) + 0.06;
      for (const side of [-1, 1]) {
        // leaflet: root on the midrib, tip swept outward, forward and down
        tip.set(-sa * side * w, -w * 0.5, ca * side * w).add(p1).add(new THREE.Vector3(ca * 0.22, 0, sa * 0.22));
        pos.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, tip.x, tip.y, tip.z);
      }
      pos.push(p0.x - sa * 0.03, p0.y, p0.z + ca * 0.03, p0.x + sa * 0.03, p0.y, p0.z - ca * 0.03, p1.x, p1.y, p1.z);
    }
  }
  const leaves = new THREE.BufferGeometry();
  leaves.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  leaves.computeVertexNormals();
  parts.push(paint(leaves, [0.12, 0.3, 0.1], [0.34, 0.56, 0.2], rnd, 0.12));
  return mergeParts(parts);
}

/** Low flowering / hedge shrub cluster. */
function makeShrub(seed: number, flowers: boolean): THREE.BufferGeometry {
  const rnd = seededRandom(seed);
  const parts: THREE.BufferGeometry[] = [];
  const masses: LeafMass[] = [[0, 0.5, 0, 0.8], [0.7, 0.4, 0.3, 0.6], [-0.6, 0.4, -0.3, 0.65]].map(([x, y, z, r]) => ({
    x, y, z, r, squash: 0.8,
  }));
  parts.push(...canopy(masses, 30, 0.52, rnd, [0.1, 0.28, 0.1], [0.32, 0.6, 0.22]));
  if (flowers) {
    for (let i = 0; i < 9; i++) {
      const f = new THREE.IcosahedronGeometry(0.14, 0);
      const a = rnd() * Math.PI * 2;
      const rr = 0.3 + rnd() * 0.5;
      f.translate(Math.cos(a) * rr, 0.75 + rnd() * 0.35, Math.sin(a) * rr);
      const orange = rnd() > 0.45;
      parts.push(paint(f, orange ? [0.9, 0.42, 0.04] : [0.95, 0.72, 0.08], orange ? [1, 0.55, 0.1] : [1, 0.85, 0.2], rnd, 0.04));
    }
  }
  return mergeParts(parts);
}

/** Rounded bush made of small leafy clumps, for pots and terrace planters. */
export function createBushGeometry(radius: number, seed = 3): THREE.BufferGeometry {
  const rnd = seededRandom(seed);
  const mass: LeafMass = { x: 0, y: radius * 0.45, z: 0, r: radius, squash: 0.78 };
  const parts = canopy([mass], 42, radius * 0.72, rnd, [0.12, 0.34, 0.12], [0.36, 0.68, 0.24]);
  return mergeParts(parts);
}

/** Material for bushes made with createBushGeometry. */
export const bushMaterial = (isEvening: boolean) =>
  leafMaterial({ vertexColors: true, color: isEvening ? 0x9fb0a4 : 0xffffff });

export type PlantKind = "neem" | "paintedNeem" | "ashoka" | "palm" | "shrub" | "flowerShrub";

export interface PlantPlacement {
  kind: PlantKind;
  x: number;
  z: number;
  scale?: number;
}

/**
 * Builds all vegetation as one InstancedMesh per plant kind (6 draw calls at most, for any number of trees).
 * Returns a group to add to the scene. Geometry and the material are owned by the group and
 * released by the existing scene traversal cleanup.
 */
export function buildVegetation(placements: PlantPlacement[], isEvening: boolean): THREE.Group {
  const group = new THREE.Group();
  group.name = "vegetation";
  const mat = leafMaterial({ vertexColors: true, color: isEvening ? 0x8aa0a4 : 0xffffff });
  // Gentle wind: foliage sways more the higher it is, each tree out of step with its neighbours
  const wind = { value: 0 };
  const sway = (leafy: boolean) => (shader: THREE.WebGLProgramParametersWithUniforms) => {
    shader.uniforms.uWind = wind;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uWind;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        float swayAmt = smoothstep(0.8, 9.0, position.y);
        #ifdef USE_INSTANCING
          vec2 ip = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
        #else
          vec2 ip = vec2(0.0);
        #endif
        transformed.x += sin(uWind * 1.25 + ip.x * 0.37 + position.y * 0.55) * 0.16 * swayAmt;
        transformed.z += cos(uWind * 1.05 + ip.y * 0.31 + position.y * 0.45) * 0.11 * swayAmt;`
      );
    if (!leafy) return;
    bothSidesLit(shader);
  };
  mat.onBeforeCompile = sway(true);
  mat.customProgramCacheKey = () => "tree";
  // Palm fronds are modelled leaf by leaf, so they need no leaf pattern but must show both sides
  const palmMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    color: mat.color,
    side: THREE.DoubleSide,
  });
  palmMat.onBeforeCompile = sway(false);
  palmMat.customProgramCacheKey = () => "palm";
  group.userData.wind = wind;
  const makers: Record<PlantKind, () => THREE.BufferGeometry> = {
    neem: () => makeNeem(101),
    paintedNeem: () => makeNeem(101, true),
    ashoka: () => makeAshoka(202),
    palm: () => makePalm(303),
    shrub: () => makeShrub(404, false),
    flowerShrub: () => makeShrub(505, true),
  };
  const rnd = seededRandom(777);
  const tint = new THREE.Color();
  (Object.keys(makers) as PlantKind[]).forEach((kind) => {
    const list = placements.filter((p) => p.kind === kind);
    if (!list.length) return;
    const geometry = makers[kind]();
    tiles(list).forEach((part) => plant(kind, geometry, part));
  });
  function plant(kind: PlantKind, geometry: THREE.BufferGeometry, list: PlantPlacement[]) {
    const mesh = new THREE.InstancedMesh(geometry, kind === "palm" ? palmMat : mat, list.length);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    list.forEach((p, i) => {
      const s = (p.scale ?? 1) * (0.88 + rnd() * 0.3);
      q.setFromAxisAngle(up, rnd() * Math.PI * 2);
      m.compose(new THREE.Vector3(p.x, 0, p.z), q, new THREE.Vector3(s, s * (0.92 + rnd() * 0.2), s));
      mesh.setMatrixAt(i, m);
      tint.setHSL(0, 0, 0.9 + rnd() * 0.1);
      mesh.setColorAt(i, tint);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = kind !== "shrub" && kind !== "flowerShrub";
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    if (mesh.boundingSphere) mesh.boundingSphere.radius += 0.5; // room to sway
    group.add(mesh);
  }
  return group;
}

/* ---------------------------------------------------------------- street furniture */

export interface LampPlacement {
  x: number;
  z: number;
  /** Rotation around Y so the arm points over the road. */
  rotY: number;
}

/** Street lamps: one instanced pole mesh plus one instanced glowing head mesh (2 draw calls). */
export function buildStreetLamps(lamps: LampPlacement[], isEvening: boolean): THREE.Group {
  const group = new THREE.Group();
  group.name = "streetLamps";
  if (!lamps.length) return group;
  const poleGeo = (() => {
    const rnd = seededRandom(9);
    const pole = cyl(0.09, 0.15, 5.2, 6);
    pole.translate(0, 2.6, 0);
    const base = cyl(0.22, 0.28, 0.5, 6);
    base.translate(0, 0.25, 0);
    const arm = new THREE.BoxGeometry(1.5, 0.08, 0.08);
    arm.translate(0.7, 5.15, 0);
    return mergeParts([
      paint(pole, [0.25, 0.26, 0.3], [0.4, 0.42, 0.46], rnd, 0.02),
      paint(base, [0.2, 0.2, 0.24], [0.3, 0.3, 0.34], rnd, 0.02),
      paint(arm, [0.3, 0.3, 0.34], [0.4, 0.4, 0.44], rnd, 0.02),
    ]);
  })();
  const poleMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.4 });
  const headGeo = new THREE.BoxGeometry(0.9, 0.18, 0.4);
  headGeo.translate(1.35, 5.05, 0);
  const headMat = new THREE.MeshStandardMaterial({
    color: isEvening ? 0xfff2c4 : 0xd9d4c4,
    emissive: isEvening ? 0xffd27a : 0x000000,
    emissiveIntensity: isEvening ? 2.2 : 0,
    roughness: 0.4,
  });
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, lamps.length);
  const heads = new THREE.InstancedMesh(headGeo, headMat, lamps.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const one = new THREE.Vector3(1, 1, 1);
  lamps.forEach((l, i) => {
    q.setFromAxisAngle(up, l.rotY);
    m.compose(new THREE.Vector3(l.x, 0, l.z), q, one);
    poles.setMatrixAt(i, m);
    heads.setMatrixAt(i, m);
  });
  poles.castShadow = true;
  poles.frustumCulled = false;
  heads.frustumCulled = false;
  group.add(poles, heads);
  return group;
}

/** A handful of soft cumulus clouds drifting far above the campus (daytime only). */
export function buildClouds(): THREE.Group {
  const group = new THREE.Group();
  group.name = "clouds";
  const rnd = seededRandom(31);
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const b = lumpy(1, rnd, 1, 0.55);
    b.scale(14 + rnd() * 10, 6, 9 + rnd() * 5);
    b.translate((i - 2) * 11, rnd() * 3, rnd() * 6 - 3);
    parts.push(paint(b, [0.86, 0.88, 0.92], [1, 1, 1], rnd, 0.03));
  }
  const geo = mergeParts(parts);
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: 0.92 });
  const spots: Array<[number, number, number, number]> = [
    [-190, 95, -170, 1.2], [150, 110, -220, 1.5], [-60, 120, 210, 1.3], [230, 100, 90, 1.1], [-250, 105, 40, 1.4],
  ];
  spots.forEach(([x, y, z, s]) => {
    const c = new THREE.Mesh(geo, mat);
    c.position.set(x, y, z);
    c.scale.setScalar(s);
    c.rotation.y = rnd() * 3;
    group.add(c);
  });
  return group;
}
