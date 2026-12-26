import * as THREE from "three";
import { freeCanvas } from "./textureStore";

/** Small deterministic generator, kept here so this file has no imports from the scene builders. */
type Rnd = () => number;

const W = 1024;
const H = 512;
let sheet: THREE.DataTexture | null = null;

/**
 * One picture for every plant. Left half: a solid mass of leaves for the inside of a canopy, with a
 * plain white corner for trunks and flowers. Right half: a cut-out spray of leaves.
 */
function leafSheet(): THREE.DataTexture {
  if (sheet) return sheet;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  let a = 90210;
  const rnd: Rnd = () => {
    a = (Math.imul(a, 1664525) + 1013904223) >>> 0;
    return a / 4294967296;
  };
  const leaf = (x: number, y: number, len: number, wide: number, turn: number, tone: number) => {
    g.save();
    g.translate(x, y);
    g.rotate(turn);
    g.fillStyle = `rgb(${tone * 0.97},${tone},${tone * 0.82})`;
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(len * 0.45, -wide, len, 0);
    g.quadraticCurveTo(len * 0.45, wide, 0, 0);
    g.fill();
    g.strokeStyle = `rgba(255,255,225,0.35)`;
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(2, 0);
    g.lineTo(len * 0.9, 0);
    g.stroke();
    g.restore();
  };
  // Inside of the canopy: dark first, lighter leaves on top
  g.fillStyle = "#4a4d40";
  g.fillRect(0, 0, W / 2, H);
  g.save();
  g.beginPath();
  g.rect(0, 0, W / 2, H);
  g.clip();
  for (let i = 0; i < 1500; i++) {
    leaf(rnd() * W * 0.5, rnd() * H, 26 + rnd() * 20, 6 + rnd() * 5, rnd() * 6.3, 80 + (i / 1500) * 130 + rnd() * 25);
  }
  g.restore();
  // The spray: twigs from the middle outward, leaflets in pairs along each
  const cx = W * 0.75;
  const cy = H / 2;
  for (let pass = 0; pass < 2; pass++) {
    for (let t = 0; t < 13; t++) {
      const turn = (t / 13) * Math.PI * 2 + rnd() * 0.4 + pass * 0.24;
      const long = (pass ? 150 : 205) + rnd() * 34;
      const bend = (rnd() - 0.5) * 0.7;
      for (let s = 0.12; s <= 1; s += 0.105) {
        const dir = turn + bend * s;
        const x = cx + Math.cos(dir) * long * s;
        const y = cy + Math.sin(dir) * long * s;
        const tone = (pass ? 175 : 135) + s * 55 + rnd() * 22;
        for (const side of [-1, 1]) leaf(x, y, 36 + rnd() * 12, 8.5, dir + side * (0.85 - s * 0.25), tone);
      }
    }
  }
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, 24, 24);
  const img = g.getImageData(0, 0, W, H);
  freeCanvas(c);
  // Clear pixels keep a leaf colour, so shrinking the picture never draws a dark edge
  for (let i = 0; i < img.data.length; i += 4) {
    if (img.data[i + 3] < 200) {
      img.data[i] = 165;
      img.data[i + 1] = 172;
      img.data[i + 2] = 140;
    }
  }
  sheet = new THREE.DataTexture(new Uint8Array(img.data.buffer), W, H, THREE.RGBAFormat);
  sheet.colorSpace = THREE.SRGBColorSpace;
  sheet.generateMipmaps = true;
  sheet.minFilter = THREE.LinearMipmapLinearFilter;
  sheet.magFilter = THREE.LinearFilter;
  sheet.anisotropy = 4;
  sheet.needsUpdate = true;
  return sheet;
}

/** Points the inside of a canopy at the solid half of the picture. */
export function innerUv(geo: THREE.BufferGeometry, center: THREE.Vector3): THREE.BufferGeometry {
  const pos = geo.getAttribute("position");
  const uv = new Float32Array(pos.count * 2);
  const d = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    d.fromBufferAttribute(pos, i).sub(center).normalize();
    uv[i * 2] = 0.26 + (d.x * 0.7 + d.z * 0.7) * 0.18;
    uv[i * 2 + 1] = 0.52 + (d.y * 0.75 + (d.z - d.x) * 0.3) * 0.38;
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geo;
}

export interface LeafMass {
  x: number;
  y: number;
  z: number;
  r: number;
  squash: number;
}

/**
 * Sprays of leaves standing over the surface of the given masses. Their normals point away from the
 * middle of the mass, so light falls softly over the whole canopy.
 */
export function leafSprays(masses: LeafMass[], perMass: number, size: number, rnd: Rnd, hang = 0): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const dir = new THREE.Vector3();
  const at = new THREE.Vector3();
  const u = new THREE.Vector3();
  const v = new THREE.Vector3();
  const face = new THREE.Vector3();
  masses.forEach((m, self) => {
    for (let i = 0; i < perMass; i++) {
      const up = 1 - ((i + 0.5) / perMass) * 1.75; // little on the underside
      const turn = i * 2.39996 + rnd() * 0.5;
      const flat = Math.sqrt(Math.max(0, 1 - up * up));
      dir.set(Math.cos(turn) * flat, up, Math.sin(turn) * flat);
      const reach = m.r * (0.84 + rnd() * 0.2);
      at.set(m.x + dir.x * reach, m.y + dir.y * reach * m.squash, m.z + dir.z * reach);
      const hidden = masses.some(
        (o, k) => k !== self && Math.hypot(at.x - o.x, (at.y - o.y) / o.squash, at.z - o.z) < o.r * 0.78
      );
      if (hidden) continue;
      face.set(dir.x + (rnd() - 0.5) * 1.1, dir.y + (rnd() - 0.5) * 1.1 - hang * dir.y, dir.z + (rnd() - 0.5) * 1.1).normalize();
      u.set(0, 1, 0).cross(face);
      if (u.lengthSq() < 0.01) u.set(1, 0, 0);
      u.normalize();
      v.crossVectors(face, u);
      const half = (size * (0.8 + rnd() * 0.45)) / 2;
      const spin = hang ? 0 : rnd() * 6.3;
      const cs = Math.cos(spin) * half;
      const sn = Math.sin(spin) * half;
      const corner = (a: number, b: number) => {
        const p = a * cs - b * sn;
        const q = (a * sn + b * cs) * (1 + hang * 0.7);
        pos.push(at.x + u.x * p + v.x * q, at.y + u.y * p + v.y * q, at.z + u.z * p + v.z * q);
        nor.push(dir.x, dir.y * 0.8 + 0.25, dir.z);
        uv.push(0.75 + a * 0.245, 0.5 + b * 0.49);
      };
      corner(-1, -1);
      corner(1, -1);
      corner(1, 1);
      corner(-1, -1);
      corner(1, 1);
      corner(-1, 1);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

/** Leaves are lit the same from both sides instead of turning black when seen from behind. */
export function bothSidesLit(shader: THREE.WebGLProgramParametersWithUniforms): void {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <normal_fragment_begin>",
    "#include <normal_fragment_begin>\n#ifndef FLAT_SHADED\nnormal = normalize(vNormal);\nnonPerturbedNormal = normal;\n#endif"
  );
}

/** Settings shared by every leafy material. */
export function leafMaterial(params: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    map: leafSheet(),
    alphaTest: 0.4,
    side: THREE.DoubleSide,
    roughness: 0.85,
    metalness: 0,
    ...params,
  });
  m.onBeforeCompile = bothSidesLit;
  m.customProgramCacheKey = () => "leaf";
  return m;
}
