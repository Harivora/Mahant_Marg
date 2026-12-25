import * as THREE from "three";
import { marigold } from "./joinery3D";
import { S, canvas, normalFromHeight, texture } from "./materials3D";
import { createNilkanthMurti3D } from "./nilkanthMurti3D";

/**
 * The Abhishek Mandap: a marble room inside the Mandir's lower storey. Shri Nilkanth Varni Maharaj stands
 * in a fluted basin before a carved crimson panel framed in white and gold.
 * The doorway is at z = 0 looking out along +z; the room runs back to z = -DEPTH.
 */
const HALF = 3.9;
const DEPTH = 7;
/** Floor of the room, and the underside of the storey above. */
const FLOOR = 0.3;
export const MANDAP_TOP = 3.5;
/** Middle of the doorway along the Mandir's west wall, in the Mandir's own measure. */
export const MANDAP_Z = 4.5;
const BASIN_Z = -4.75;

/** The space the room needs out of the lower storey: corners along the wall x = `wall`, from front to back. */
export const mandapRecess = (wall: number): Array<[number, number]> =>
  [[3.3, 0], [3.3, 1], [4.6, 1], [4.6, 7.7], [-4.6, 7.7], [-4.6, 1], [-3.3, 1], [-3.3, 0]].map(([along, inward]) => [wall + inward, MANDAP_Z + along]);
/** A place in the room as a place in the Mandir: x, z. */
export const inMandap = (x: number, z: number): [number, number] => [-20 - z, MANDAP_Z + x];

type Ctx = CanvasRenderingContext2D;
/** Draws the same strokes into the colour picture and the height picture. */
const both = (a: Ctx, b: Ctx, draw: (g: Ctx, height: boolean) => void) => {
  for (const [g, h] of [[a, false], [b, true]] as const) {
    g.save();
    draw(g, h);
    g.restore();
  }
};

function lotus(g: Ctx, x: number, y: number, r: number, petals: number, fill: (i: number) => string, line: string) {
  for (let i = 0; i < petals; i++) {
    g.save();
    g.translate(x, y);
    g.rotate((i / petals) * Math.PI * 2);
    g.beginPath();
    g.moveTo(0, -r * 0.3);
    g.quadraticCurveTo(r * 0.26, -r * 0.68, 0, -r);
    g.quadraticCurveTo(-r * 0.26, -r * 0.68, 0, -r * 0.3);
    g.fillStyle = fill(i);
    g.fill();
    g.strokeStyle = line;
    g.lineWidth = Math.max(1, r * 0.03);
    g.stroke();
    g.restore();
  }
}

/** Crimson panel: woven border, two carved frames, a trellis field and a lotus wheel behind His head. */
function crimsonPanel() {
  const [c, a] = canvas();
  const [, h] = canvas();
  both(a, h, (g, height) => {
    const tone = (v: number) => (height ? `rgb(${v * 255},${v * 255},${v * 255})` : `hsl(${346 + v * 6} ${74 - v * 14}% ${19 + v * 38}%)`);
    g.fillStyle = tone(0.2);
    g.fillRect(0, 0, S, S);
    g.lineCap = "round";
    // Basket weave round the edge
    for (let y = 0; y < S; y += 16) {
      for (let x = 0; x < S; x += 16) {
        g.strokeStyle = tone(0.66);
        g.lineWidth = 6;
        g.beginPath();
        if (((x + y) / 16) % 2) { g.moveTo(x + 2, y + 2); g.lineTo(x + 14, y + 14); } else { g.moveTo(x + 14, y + 2); g.lineTo(x + 2, y + 14); }
        g.stroke();
      }
    }
    // Frames with rounded heads
    const frame = (m: number, top: number, fill: number, edge: number, wide: number) => {
      g.beginPath();
      g.moveTo(m, S);
      g.lineTo(m, top + 52);
      g.lineTo(m + 60, top + 44);
      g.quadraticCurveTo(S / 2, top - 34, S - m - 60, top + 44);
      g.lineTo(S - m, top + 52);
      g.lineTo(S - m, S);
      g.closePath();
      g.fillStyle = tone(fill);
      g.fill();
      g.strokeStyle = tone(edge);
      g.lineWidth = wide;
      g.stroke();
    };
    frame(66, 48, 0.3, 0.92, 13);
    // Scrolling leaves between the frames
    const leafRun = (x0: number, y0: number, dx: number, dy: number, n: number) => {
      for (let i = 0; i < n; i++) {
        const [x, y] = [x0 + dx * i, y0 + dy * i];
        g.strokeStyle = tone(0.74);
        g.lineWidth = 4;
        for (const s of [-1, 1]) {
          g.beginPath();
          g.arc(x + s * 7, y, 8, s > 0 ? Math.PI : 0, s > 0 ? Math.PI * 2.4 : Math.PI * 1.4, s < 0);
          g.stroke();
        }
        g.fillStyle = tone(0.88);
        g.beginPath();
        g.arc(x, y + 12, 3.6, 0, 7);
        g.fill();
      }
    };
    for (const x of [96, S - 96]) leafRun(x, 122, 0, 28, 14);
    leafRun(176, 74, 32, 0, 6);
    frame(126, 108, 0.34, 0.95, 10);
    g.strokeStyle = tone(0.6);
    g.lineWidth = 2.5;
    for (let i = -10; i < 24; i++) {
      for (const s of [-1, 1]) {
        g.save();
        g.beginPath();
        g.rect(134, 160, S - 268, S);
        g.clip();
        g.beginPath();
        g.moveTo(134 + i * 26, 160);
        g.lineTo(134 + i * 26 + s * 260, S + 60);
        g.stroke();
        g.restore();
      }
    }
    g.fillStyle = tone(0.28);
    g.beginPath();
    g.arc(S / 2, 236, 86, 0, 7);
    g.fill();
    lotus(g, S / 2, 236, 84, 20, (i) => tone(i % 2 ? 0.86 : 0.7), tone(0.2));
    lotus(g, S / 2, 236, 52, 12, (i) => tone(i % 2 ? 0.95 : 0.78), tone(0.24));
    g.strokeStyle = tone(1);
    g.lineWidth = 6;
    for (const r of [88, 22]) {
      g.beginPath();
      g.arc(S / 2, 236, r, 0, 7);
      g.stroke();
    }
    for (let k = 0; k < 3; k++) lotus(g, S / 2, 368 + k * 50, 24, 8, (i) => tone(i % 2 ? 0.9 : 0.72), tone(0.22));
  });
  return { map: texture(c, true), normalMap: normalFromHeight(h, 2.6) };
}

/** Cream wall with a soft gold damask. */
function damask() {
  const [c, g] = canvas();
  g.fillStyle = "#efe0c6";
  g.fillRect(0, 0, S, S);
  for (let j = 0; j <= 4; j++) {
    for (let i = 0; i <= 4; i++) {
      const [x, y] = [(i + (j % 2) / 2) * 128, j * 128];
      g.strokeStyle = "rgba(196,156,84,0.42)";
      g.lineWidth = 3;
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(x, y - 62);
        g.bezierCurveTo(x + s * 58, y - 40, x + s * 58, y + 22, x, y + 62);
        g.stroke();
      }
      lotus(g, x, y, 32, 8, (k) => (k % 2 ? "rgba(203,163,92,0.42)" : "rgba(203,163,92,0.24)"), "rgba(170,126,56,0.3)");
    }
  }
  return texture(c, true);
}

/** White floor with an inlaid lotus carpet in coloured marble. */
function inlay() {
  const [c, g] = canvas();
  g.fillStyle = "#efe9df";
  g.fillRect(0, 0, S, S);
  g.strokeStyle = "rgba(150,140,128,0.35)";
  g.lineWidth = 1.5;
  for (let i = 0; i <= 8; i++) {
    g.strokeRect(i * 64, -4, 64, S + 8);
    g.strokeRect(-4, i * 64, S + 8, 64);
  }
  for (const [m, col, w] of [[18, "#7c2a2a", 9], [32, "#b98a3b", 4], [44, "#35513f", 5]] as const) {
    g.strokeStyle = col;
    g.lineWidth = w;
    g.strokeRect(m, m, S - 2 * m, S - 2 * m);
  }
  for (const [r, w, col] of [[128, 5, "#a9763a"], [138, 3, "#7c3a34"]] as const) {
    g.strokeStyle = col;
    g.lineWidth = w;
    g.beginPath();
    g.arc(256, 210, r, 0, 7);
    g.stroke();
  }
  lotus(g, 256, 210, 122, 24, (i) => (i % 2 ? "#b06a5c" : "#dcb886"), "#7d5138");
  lotus(g, 256, 210, 78, 16, (i) => (i % 2 ? "#6f8a78" : "#e6d6b4"), "#7d5138");
  lotus(g, 256, 210, 40, 10, (i) => (i % 2 ? "#b06a5c" : "#dcb886"), "#7d5138");
  for (const [x, y] of [[92, 92], [420, 92], [92, 420], [420, 420]]) lotus(g, x, y, 34, 8, (i) => (i % 2 ? "#a83f3a" : "#d6a24a"), "#6d3524");
  return texture(c, true);
}

/** White and gold ceiling with a painted lotus sky in the middle. */
function ceilingArt() {
  const [c, g] = canvas();
  g.fillStyle = "#efe0c4";
  g.fillRect(0, 0, S, S);
  g.strokeStyle = "#c79a45";
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < 4; i++) {
      const [x, y] = [i * 128 + 64, j * 128 + 64];
      g.lineWidth = 6;
      g.strokeRect(x - 56, y - 56, 112, 112);
      g.lineWidth = 2;
      g.strokeRect(x - 47, y - 47, 94, 94);
      lotus(g, x, y, 38, 12, (k) => (k % 2 ? "#d9a94c" : "#efd9ac"), "#a9782c");
    }
  }
  const sky = g.createRadialGradient(256, 256, 20, 256, 256, 150);
  sky.addColorStop(0, "#fdf0cf");
  sky.addColorStop(1, "#d9b878");
  g.fillStyle = sky;
  g.beginPath();
  g.arc(256, 256, 112, 0, 7);
  g.fill();
  lotus(g, 256, 256, 104, 32, (i) => (i % 2 ? "#c9808a" : "#efd2c4"), "#9c5a5c");
  lotus(g, 256, 256, 66, 20, (i) => (i % 2 ? "#d3a248" : "#f3dcaa"), "#a9782c");
  lotus(g, 256, 256, 34, 12, (i) => (i % 2 ? "#c9808a" : "#f3dcaa"), "#a9782c");
  for (const [r, w, col] of [[113, 10, "#c79a45"], [124, 5, "#a34a58"], [132, 4, "#c79a45"]] as const) {
    g.lineWidth = w;
    g.strokeStyle = col;
    g.beginPath();
    g.arc(256, 256, r, 0, 7);
    g.stroke();
  }
  return texture(c, true);
}

const lathe = (profile: Array<[number, number]>, n = 24) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), n);

/** Darkens a wall towards its edges, as lamplight does in a real room. */
function roomShade(geo: THREE.BufferGeometry, w: number, h: number): THREE.BufferGeometry {
  const uv = geo.getAttribute("uv");
  const col = new Float32Array(uv.count * 3);
  for (let i = 0; i < uv.count; i++) {
    const [u, v] = [uv.getX(i), uv.getY(i)];
    const near = (m: number, reach: number) => 1 - Math.min(1, m / reach);
    const corner = near(Math.min(u, 1 - u) * w, 1.3);
    const low = near(v * h, 1.2);
    const top = near((1 - v) * h, 0.8);
    const k = (1 - 0.34 * corner ** 1.6) * (1 - 0.3 * low ** 1.5) * (1 - 0.26 * top ** 1.5);
    col.set([k, k ** 1.12, k ** 1.3], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return geo;
}

/** The abhishek basin: a deep fluted bowl on a turned foot. */
function basinGeometry(): THREE.BufferGeometry {
  const profile: Array<[number, number]> = [
    [0.001, 0], [0.66, 0], [0.66, 0.08], [0.6, 0.11], [0.5, 0.15], [0.36, 0.22], [0.31, 0.3], [0.36, 0.37], [0.42, 0.39], [0.56, 0.42], [0.74, 0.5],
    [0.87, 0.6], [0.94, 0.71], [0.96, 0.78], [1.03, 0.8], [1.05, 0.835], [1.03, 0.87], [0.96, 0.87], [0.92, 0.84], [0.86, 0.73], [0.7, 0.66], [0.001, 0.64],
  ];
  const geo = lathe(profile, 144);
  const p = geo.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const row = i % profile.length;
    if (row < 9 || row > 12) continue;
    const swell = 1 + 0.06 * Math.abs(Math.cos(Math.atan2(z, x) * 12)) * (row === 9 || row === 12 ? 0.5 : 1);
    p.setXYZ(i, x * swell, y, z * swell);
  }
  geo.computeVertexNormals();
  return geo;
}

export interface MandapMaterials {
  stone: THREE.Material;
  trim: THREE.Material;
  marble: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
}

export function createAbhishekMandap3D({ stone, trim, marble, gold }: MandapMaterials): THREE.Group {
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };
  const box = (mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
  // The room's own lamplight is part of its materials, so it looks the same by day and by night
  const lamplit = (map: THREE.Texture | null, color: number, glow: number, extra: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ map, color, emissive: map ? 0xffffff : color, emissiveMap: map, emissiveIntensity: glow, roughness: 0.42, ...extra });

  const white = lamplit(null, 0xeed9b8, 0.38, { roughness: 0.28 });
  const shine = gold.clone();
  shine.emissive.setHex(0xb8781c);
  shine.emissiveIntensity = 0.45;
  const wall = damask();
  wall.repeat.set(3.4, 1.6);
  // Walls and ceiling carry their light painted on, brightest in the middle of the room
  const painted = (map: THREE.Texture, color: number) => new THREE.MeshBasicMaterial({ map, color, vertexColors: true, fog: false });
  const wallMat = painted(wall, 0xd9c8ae);
  const crimson = crimsonPanel();
  const crimsonMat = lamplit(crimson.map, 0xffffff, 0.62, { normalMap: crimson.normalMap, roughness: 0.34, metalness: 0.25 });
  const floorMat = lamplit(inlay(), 0xe8dcc8, 0.24, { roughness: 0.14 });
  const roofMat = painted(ceilingArt(), 0xe0cdb0);
  const flame = new THREE.MeshBasicMaterial({ color: 0xffd27a });
  const glass = new THREE.MeshStandardMaterial({ color: 0xfff6e2, emissive: 0xffe2a8, emissiveIntensity: 1.1, roughness: 0.15 });

  // ---- The room ----------------------------------------------------------------------------------
  const high = MANDAP_TOP - FLOOR;
  box(marble, HALF * 2, FLOOR, DEPTH + 0.6, 0, FLOOR / 2, 0.3 - DEPTH / 2);
  add(new THREE.PlaneGeometry(HALF * 2 - 0.3, DEPTH - 0.4).rotateX(-Math.PI / 2), floorMat, 0, FLOOR + 0.006, -DEPTH / 2 - 0.1);
  add(roomShade(new THREE.PlaneGeometry(HALF * 2, DEPTH, 24, 24), HALF * 2, DEPTH).rotateX(Math.PI / 2), roofMat, 0, MANDAP_TOP - 0.03, -DEPTH / 2);
  add(roomShade(new THREE.PlaneGeometry(HALF * 2, high, 24, 14), HALF * 2, high), wallMat, 0, FLOOR + high / 2, -DEPTH);
  for (const s of [-1, 1]) {
    add(roomShade(new THREE.PlaneGeometry(DEPTH, high, 24, 14), DEPTH, high).rotateY((-s * Math.PI) / 2), wallMat, s * HALF, FLOOR + high / 2, -DEPTH / 2);
    // Skirting, cornice, and gilded half-pillars along the walls
    box(white, 0.12, 0.34, DEPTH - 1.6, s * (HALF - 0.06), FLOOR + 0.17, -DEPTH / 2 - 0.8);
    box(shine, 0.15, 0.04, DEPTH - 1.6, s * (HALF - 0.06), FLOOR + 0.36, -DEPTH / 2 - 0.8);
    box(white, 0.26, 0.2, DEPTH - 1.6, s * (HALF - 0.13), MANDAP_TOP - 0.13, -DEPTH / 2 - 0.8);
    box(shine, 0.3, 0.05, DEPTH - 1.6, s * (HALF - 0.15), MANDAP_TOP - 0.25, -DEPTH / 2 - 0.8);
  }
  box(white, HALF * 2, 0.34, 0.12, 0, FLOOR + 0.17, -DEPTH + 0.06);
  box(white, HALF * 2, 0.2, 0.26, 0, MANDAP_TOP - 0.13, -DEPTH + 0.13);
  box(shine, HALF * 2, 0.05, 0.3, 0, MANDAP_TOP - 0.25, -DEPTH + 0.15);
  const shaft = lathe([[0.19, 0], [0.19, 0.2], [0.13, 0.26], [0.16, 0.42], [0.12, 0.56], [0.115, 2.3], [0.15, 2.4], [0.115, 2.48], [0.2, 2.72], [0.2, 2.78]], 20);
  const rings = [0.25, 0.58, 1.44, 2.3, 2.5].map((y) => new THREE.TorusGeometry(y > 2.2 || y < 0.5 ? 0.15 : 0.125, 0.022, 6, 20).rotateX(Math.PI / 2).translate(0, y, 0));
  const pillar = (x: number, z: number) => {
    add(shaft, white, x, FLOOR + 0.02, z);
    for (const r of rings) add(r, shine, x, FLOOR + 0.02, z);
  };
  for (const s of [-1, 1]) for (const z of [-1.95, -4.35, -6.78]) pillar(s * (HALF - 0.14), z);

  // Strings of leaves and pink flowers hanging between the pillars
  const leaf = new THREE.MeshStandardMaterial({ color: 0xa8c24a, emissive: 0x6d8424, emissiveIntensity: 0.4, roughness: 0.8 });
  const pink = new THREE.MeshStandardMaterial({ color: 0xd12a78, emissive: 0x9c1450, emissiveIntensity: 0.4, roughness: 0.8 });
  const string = new THREE.CylinderGeometry(0.022, 0.022, 2.05, 6);
  const bloom = new THREE.IcosahedronGeometry(0.052, 1);
  const hang = (x: number, z: number) => {
    add(string, leaf, x, MANDAP_TOP - 1.3, z);
    for (let k = 0; k < 6; k++) add(bloom, pink, x, MANDAP_TOP - 0.5 - k * 0.36, z);
  };
  for (const s of [-1, 1]) {
    for (const z of [-2.55, -3.15, -3.75, -4.95, -5.55, -6.15]) hang(s * (HALF - 0.09), z);
    for (const x of [2.35, 2.85, 3.35]) hang(s * x, -DEPTH + 0.09);
  }

  // ---- Panel behind the murti, in a white and gold frame ---------------------------------------------
  const back = -DEPTH + 0.34;
  add(new THREE.PlaneGeometry(2.7, 2.46), crimsonMat, 0, FLOOR + 1.29, back + 0.02);
  box(white, 3.7, 0.16, 0.7, 0, FLOOR + 0.08, back);
  const post = lathe([[0.2, 0], [0.2, 0.12], [0.15, 0.17], [0.19, 0.3], [0.12, 0.42], [0.17, 0.56], [0.17, 0.62], [0.11, 0.7], [0.105, 1.78], [0.18, 1.9], [0.19, 2.0], [0.12, 2.1], [0.2, 2.24], [0.2, 2.32]], 24);
  for (const s of [-1, 1]) {
    add(post, white, s * 1.5, FLOOR + 0.16, back + 0.14);
    for (const [y, r] of [[0.14, 0.17], [0.44, 0.13], [0.66, 0.13], [1.0, 0.118], [1.4, 0.118], [1.78, 0.13], [2.1, 0.135]]) {
      add(new THREE.TorusGeometry(r, 0.026, 6, 22).rotateX(Math.PI / 2), shine, s * 1.5, FLOOR + 0.16 + y, back + 0.14);
    }
    // Finials and side scrolls
    add(lathe([[0.1, 0], [0.12, 0.05], [0.05, 0.1], [0.09, 0.17], [0.05, 0.25], [0.012, 0.31], [0.001, 0.34]], 16), shine, s * 1.72, FLOOR + 2.72, back + 0.12);
    const scroll = Array.from({ length: 30 }, (_, i) => {
      const t = (i / 29) * Math.PI * 2.6;
      const r = 0.2 * (1 - i / 38);
      return new THREE.Vector3(s * (2.02 + Math.cos(t - Math.PI) * r), FLOOR + 2.3 + Math.sin(t - Math.PI) * r * 1.2, back + 0.1);
    });
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(scroll), 50, 0.034, 6), shine);
  }
  box(white, 3.7, 0.14, 0.5, 0, FLOOR + 2.55, back + 0.1);
  box(shine, 3.84, 0.05, 0.58, 0, FLOOR + 2.65, back + 0.1);
  // Cusped valance under the beam and a rising crest with a lotus on it
  const cusp = new THREE.Shape();
  cusp.moveTo(-1.36, 0);
  for (let i = 0; i < 9; i++) {
    const [a, b] = [-1.36 + (i * 2.72) / 9, -1.36 + ((i + 1) * 2.72) / 9];
    cusp.quadraticCurveTo((a + b) / 2, -0.2 - 0.05 * Math.abs(i - 4), b, i === 8 ? 0 : -0.03 - 0.02 * Math.abs(i - 3.5));
  }
  cusp.lineTo(1.36, 0.05);
  cusp.lineTo(-1.36, 0.05);
  add(new THREE.ExtrudeGeometry(cusp, { depth: 0.08, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }), shine, 0, FLOOR + 2.46, back + 0.16);
  const crest = new THREE.Shape();
  crest.moveTo(-1.25, 0);
  crest.bezierCurveTo(-1.05, 0.02, -1.02, 0.24, -0.72, 0.2);
  crest.bezierCurveTo(-0.5, 0.18, -0.5, 0.4, 0, 0.42);
  crest.bezierCurveTo(0.5, 0.4, 0.5, 0.18, 0.72, 0.2);
  crest.bezierCurveTo(1.02, 0.24, 1.05, 0.02, 1.25, 0);
  add(new THREE.ExtrudeGeometry(crest, { depth: 0.1, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }), white, 0, FLOOR + 2.68, back + 0.06);
  for (let i = -3; i <= 3; i++) {
    const petal = new THREE.SphereGeometry(0.075, 10, 8).scale(0.55, 1.5, 0.4).translate(0, 0.12, 0).rotateZ(-i * 0.42);
    add(petal, shine, 0, FLOOR + 2.76, back + 0.21);
  }

  // ---- Basin and murti --------------------------------------------------------------------------------
  add(new THREE.CylinderGeometry(1.25, 1.3, 0.1, 48), white, 0, FLOOR + 0.05, BASIN_Z);
  add(new THREE.TorusGeometry(1.265, 0.022, 6, 64).rotateX(Math.PI / 2), shine, 0, FLOOR + 0.1, BASIN_Z);
  const basinY = FLOOR + 0.1;
  add(basinGeometry(), white, 0, basinY, BASIN_Z);
  for (const [r, y, t] of [[0.61, 0.11, 0.016], [0.325, 0.3, 0.024], [1.045, 0.835, 0.026], [0.99, 0.775, 0.014]]) {
    add(new THREE.TorusGeometry(r, t, 6, 72).rotateX(Math.PI / 2), shine, 0, basinY + y, BASIN_Z);
  }
  // Long gilded lotus petals climbing the bowl
  for (let i = 0; i < 24; i++) {
    const a = ((i + 0.5) / 24) * Math.PI * 2;
    const petal = new THREE.SphereGeometry(0.1, 10, 8).scale(0.72, 1.9, 0.26).rotateX(0.86).rotateY(a);
    add(petal, i % 2 ? shine : white, Math.sin(a) * 0.85, basinY + 0.565, BASIN_Z + Math.cos(a) * 0.85);
  }
  // Soft shadow where the basin meets the floor
  const dim = new THREE.CircleGeometry(1.95, 48).rotateX(-Math.PI / 2);
  const reach = dim.getAttribute("position");
  const fade = new Float32Array(reach.count * 4);
  for (let i = 0; i < reach.count; i++) fade.set([0.25, 0.16, 0.1, i === 0 ? 0.85 : 0], i * 4);
  dim.setAttribute("color", new THREE.BufferAttribute(fade, 4));
  add(dim, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }), 0, FLOOR + 0.012, BASIN_Z);
  const bead = new THREE.SphereGeometry(0.026, 8, 6);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    add(bead, shine, Math.cos(a) * 1.0, basinY + 0.885, BASIN_Z + Math.sin(a) * 1.0);
  }
  const water = new THREE.MeshStandardMaterial({ color: 0xbfe0e6, transparent: true, opacity: 0.55, roughness: 0.04, metalness: 0.1 });
  add(new THREE.CircleGeometry(0.885, 48).rotateX(-Math.PI / 2), water, 0, basinY + 0.78, BASIN_Z);
  // Lotus seat under His feet
  add(lathe([[0.001, 0], [0.3, 0], [0.32, 0.04], [0.26, 0.09], [0.24, 0.13], [0.27, 0.17], [0.27, 0.19], [0.001, 0.19]], 40), shine, 0, basinY + 0.66, BASIN_Z);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const petal = new THREE.SphereGeometry(0.05, 8, 6).scale(0.8, 1.25, 0.4).rotateX(0.5).rotateY(a);
    add(petal, shine, Math.sin(a) * 0.285, basinY + 0.735, BASIN_Z + Math.cos(a) * 0.285);
  }
  const murti = createNilkanthMurti3D();
  murti.position.set(0, basinY + 0.846, BASIN_Z);
  murti.scale.setScalar(0.82);
  g.add(murti);
  // Rose petals and flowers laid round the rim
  const petals = [0xd12a78, 0xf59e0b, 0xfff4ea].map((color) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.25, roughness: 0.8 }));
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    add(bloom, petals[i % 3], Math.cos(a) * 0.42, basinY + 0.79, BASIN_Z + Math.sin(a) * 0.42);
  }

  // ---- Lamps, kalash tables, rope --------------------------------------------------------------------
  const lampStand = lathe([[0.2, 0], [0.21, 0.04], [0.08, 0.09], [0.04, 0.2], [0.07, 0.3], [0.03, 0.4], [0.03, 0.72], [0.06, 0.8], [0.03, 0.88], [0.035, 1.08], [0.2, 1.16], [0.22, 1.2], [0.05, 1.19], [0.03, 1.34], [0.05, 1.4], [0.001, 1.5]], 20);
  const light = new THREE.SphereGeometry(0.026, 8, 6).scale(0.8, 1.7, 0.8);
  const kalash = lathe([[0.001, 0], [0.06, 0], [0.05, 0.03], [0.1, 0.08], [0.115, 0.14], [0.09, 0.2], [0.05, 0.225], [0.055, 0.25], [0.08, 0.265], [0.075, 0.272], [0.001, 0.26]], 20);
  const cloth = new THREE.MeshStandardMaterial({ color: 0x8f1730, emissive: 0x5c0b1c, emissiveIntensity: 0.4, roughness: 0.85 });
  for (const s of [-1, 1]) {
    add(lampStand, shine, s * 2.05, FLOOR, -5.95);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      add(light, flame, s * 2.05 + Math.cos(a) * 0.19, FLOOR + 1.24, -5.95 + Math.sin(a) * 0.19);
    }
    box(cloth, 0.6, 0.74, 1.5, s * 3.3, FLOOR + 0.37, -3.15);
    box(shine, 0.63, 0.05, 1.53, s * 3.3, FLOOR + 0.72, -3.15);
    for (let i = 0; i < 5; i++) {
      add(kalash, shine, s * (3.2 + (i % 2) * 0.2), FLOOR + 0.745, -3.72 + i * 0.285);
      add(bloom, petals[i % 3], s * 3.06, FLOOR + 0.78, -3.6 + i * 0.26);
    }
    // Brass posts and a red rope keep two rows, one each side
    for (const z of [-1.1, -2.7]) {
      add(lathe([[0.13, 0], [0.13, 0.03], [0.03, 0.06], [0.025, 0.86], [0.045, 0.9], [0.05, 0.94], [0.001, 0.99]], 14), shine, s * 1.05, FLOOR, z);
    }
    const rope = new THREE.CatmullRomCurve3([new THREE.Vector3(s * 1.05, FLOOR + 0.86, -1.1), new THREE.Vector3(s * 1.05, FLOOR + 0.66, -1.9), new THREE.Vector3(s * 1.05, FLOOR + 0.86, -2.7)]);
    add(new THREE.TubeGeometry(rope, 16, 0.026, 6), cloth);
  }
  // Chandelier
  const chain = -2.5;
  add(new THREE.CylinderGeometry(0.018, 0.018, 0.3, 6), shine, 0, MANDAP_TOP - 0.15, chain);
  [[0.42, -0.3], [0.3, -0.42], [0.17, -0.52]].forEach(([r, y], k) => {
    add(new THREE.TorusGeometry(r, 0.018, 6, 36).rotateX(Math.PI / 2), shine, 0, MANDAP_TOP + y, chain);
    const n = 22 - k * 6;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      add(new THREE.OctahedronGeometry(0.034).scale(0.8, 1.5, 0.8), glass, Math.cos(a) * r, MANDAP_TOP + y - 0.05, chain + Math.sin(a) * r);
    }
  });

  // ---- The doorway in the Mandir's wall -------------------------------------------------------------
  for (const s of [-1, 1]) {
    box(stone, 0.62, MANDAP_TOP, 1.72, s * 3.04, MANDAP_TOP / 2, -0.24);
    box(white, 0.72, high, 0.06, s * 3.5, FLOOR + high / 2, -1.63);
    // Carved half-pillar on the front of each jamb
    box(trim, 0.6, 0.62, 0.34, s * 3.02, 0.31, 0.72);
    add(lathe([[0.26, 0], [0.26, 0.12], [0.2, 0.2], [0.23, 0.44], [0.18, 0.6], [0.17, 1.86], [0.24, 1.98], [0.18, 2.08], [0.28, 2.34], [0.28, 2.42]], 20), stone, s * 3.02, 0.62, 0.7);
    for (const y of [0.82, 1.28, 1.92, 2.6]) add(new THREE.TorusGeometry(0.205, 0.035, 6, 20).rotateX(Math.PI / 2), trim, s * 3.02, y, 0.7);
    box(trim, 0.66, 0.16, 0.66, s * 3.02, 3.12, 0.62);
  }
  const arch = new THREE.Shape();
  arch.moveTo(-2.76, -0.62);
  const lobes = 9;
  for (let i = 0; i < lobes; i++) {
    const at = (k: number) => Math.PI - (k / lobes) * Math.PI;
    const [m, e] = [at(i + 0.5), at(i + 1)];
    arch.quadraticCurveTo(Math.cos(m) * 2.98, -0.62 + Math.sin(m) * 0.74, Math.cos(e) * 2.76, -0.62 + Math.sin(e) * 0.5);
  }
  arch.lineTo(2.76, 0.16);
  arch.lineTo(-2.76, 0.16);
  add(new THREE.ExtrudeGeometry(arch, { depth: 0.24, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }), trim, 0, 3.32, 0.44);
  box(stone, 5.5, 0.12, 1.1, 0, MANDAP_TOP - 0.03, -0.1);
  box(trim, 7, 0.14, 1.25, 0, 3.28, 0.62);
  box(stone, 7.3, 0.08, 1.45, 0, 3.39, 0.66);
  // Short swags of marigolds along the arch, kept high so nothing hangs before Maharaj
  const flowers = [0xf28c1a, 0xf6c22d].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.85 }));
  for (let k = 0; k < 6; k++) {
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      add(marigold(0.046, 0xffffff, 0, 0, 0, i + k), flowers[(i >> 1) % 2], -2.7 + (k + t) * 0.9, 3.2 - Math.sin(t * Math.PI) * 0.17, 0.8);
    }
  }
  for (const s of [-1, 1]) for (let i = 0; i < 12; i++) add(marigold(0.05, 0xffffff, 0, 0, 0, i), flowers[(i >> 1) % 2], s * 2.7, 3.14 - i * 0.082, 0.8);
  for (let i = 0; i < 2; i++) box(marble, 5.5, FLOOR / 2 - i * 0.0 + (1 - i) * 0.15, 0.42, 0, (FLOOR / 2 + (1 - i) * 0.15) / 2, 0.76 + i * 0.4);
  return g;
}
