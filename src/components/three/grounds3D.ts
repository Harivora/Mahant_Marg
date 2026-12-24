import * as THREE from "three";
import { instances, mergeTinted, tinted, type Placement3D } from "./batch3D";
import { seededRandom } from "./environment3D";
import { bothSidesLit, innerUv, leafMaterial, leafSprays } from "./foliage3D";
import { buildGlowSprites } from "./vfx3D";

type Point = [number, number];

/** World units covered by one repeat of the paving picture. */
const PAVING = 19.2;

/** Courtyard paving: pale stone slabs framed by rose sandstone bands, with an inlaid lotus in every fourth frame. */
export function createPavingTexture(isEvening: boolean, width: number, depth: number, lowQuality: boolean): THREE.CanvasTexture {
  const S = 1024;
  const c = document.createElement("canvas");
  const size = lowQuality ? 1024 : 2048;
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  g.scale(size / (S * 2), size / (S * 2));
  const rnd = seededRandom(501);
  const dim = isEvening ? 0.66 : 1;
  const tone = (r: number, gr: number, b: number, a = 1) => `rgba(${r * dim},${gr * dim},${b * dim},${a})`;
  const slab = (x: number, y: number, w: number, h: number, r: number, gr: number, b: number) => {
    const v = (rnd() - 0.5) * 17;
    g.fillStyle = tone(r + v, gr + v, b + v * 0.9);
    g.fillRect(x, y, w, h);
    g.strokeStyle = tone(120, 100, 88, 0.55);
    g.lineWidth = 2;
    g.strokeRect(x, y, w, h);
    g.fillStyle = tone(255, 250, 240, 0.25);
    g.fillRect(x + 1.5, y + 1.5, w - 3, 1.6);
  };
  const panel = (lotus: boolean) => {
    const band = 34;
    const inner = S - band * 2;
    const n = 8;
    const s = inner / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) slab(band + x * s, band + y * s, s, s, 219, 208, 192);
    // Bands: half on each side of the picture, so they join into one when it repeats
    for (let k = 0; k < n; k++) {
      slab(band + k * s, -band, s, band * 2, 200, 160, 142);
      slab(-band, band + k * s, band * 2, s, 200, 160, 142);
    }
    for (let k = 0; k < n; k++) {
      slab(band + k * s, S - band, s, band * 2, 200, 160, 142);
      slab(S - band, band + k * s, band * 2, s, 200, 160, 142);
    }
    for (const x of [0, S]) {
      for (const y of [0, S]) {
        g.fillStyle = tone(236, 226, 210);
        g.fillRect(x - band, y - band, band * 2, band * 2);
        g.fillStyle = tone(160, 104, 86);
        g.beginPath();
        g.moveTo(x, y - band * 0.8);
        g.lineTo(x + band * 0.8, y);
        g.lineTo(x, y + band * 0.8);
        g.lineTo(x - band * 0.8, y);
        g.fill();
      }
    }
    if (!lotus) return;
    const petals = (count: number, from: number, to: number, wide: number, color: string, turn: number) => {
      for (let i = 0; i < count; i++) {
        g.save();
        g.translate(S / 2, S / 2);
        g.rotate(turn + (i / count) * Math.PI * 2);
        g.beginPath();
        g.moveTo(from, 0);
        g.quadraticCurveTo((from + to) / 2, wide, to, 0);
        g.quadraticCurveTo((from + to) / 2, -wide, from, 0);
        g.fillStyle = color;
        g.fill();
        g.strokeStyle = tone(110, 74, 60, 0.6);
        g.lineWidth = 1.6;
        g.stroke();
        g.restore();
      }
    };
    g.beginPath();
    g.arc(S / 2, S / 2, 158, 0, Math.PI * 2);
    g.fillStyle = tone(231, 221, 206);
    g.fill();
    g.strokeStyle = tone(176, 118, 96);
    g.lineWidth = 11;
    g.stroke();
    petals(16, 60, 146, 26, tone(206, 160, 138), Math.PI / 16);
    petals(8, 20, 112, 40, tone(186, 126, 104), 0);
    g.beginPath();
    g.arc(S / 2, S / 2, 22, 0, Math.PI * 2);
    g.fillStyle = tone(232, 205, 160);
    g.fill();
  };
  for (const [px, pz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    g.save();
    g.translate(px * S, pz * S);
    g.beginPath();
    g.rect(0, 0, S, S);
    g.clip();
    panel(px + pz === 0);
    g.restore();
  }
  // Grain, and faint marks of use
  for (let i = 0; i < 48000; i++) {
    g.fillStyle = rnd() < 0.5 ? tone(90, 72, 60, 0.1) : tone(255, 252, 244, 0.14);
    g.fillRect(rnd() * S * 2, rnd() * S * 2, 1.6, 1.6);
  }
  for (let i = 0; i < 240; i++) {
    const x = rnd() * S * 2;
    const y = rnd() * S * 2;
    const r = 30 + rnd() * 70;
    const cloud = g.createRadialGradient(x, y, 0, x, y, r);
    cloud.addColorStop(0, rnd() < 0.5 ? tone(120, 100, 84, 0.07) : tone(255, 252, 246, 0.08));
    cloud.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = cloud;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(width / PAVING, depth / PAVING);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Large coloured-powder and petal rangoli for the middle of the courtyard. */
function createGrandRangoli(): THREE.CanvasTexture {
  const S = 1024;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  g.translate(S / 2, S / 2);
  const ring = (r: number, color: string) => {
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.fillStyle = color;
    g.fill();
  };
  const petals = (n: number, from: number, to: number, wide: number, color: string, turn = 0, edge = "#fff7ed") => {
    for (let i = 0; i < n; i++) {
      g.save();
      g.rotate(turn + (i / n) * Math.PI * 2);
      g.beginPath();
      g.moveTo(from, 0);
      g.bezierCurveTo(from + (to - from) * 0.3, wide, from + (to - from) * 0.75, wide * 0.8, to, 0);
      g.bezierCurveTo(from + (to - from) * 0.75, -wide * 0.8, from + (to - from) * 0.3, -wide, from, 0);
      g.fillStyle = color;
      g.fill();
      g.strokeStyle = edge;
      g.lineWidth = 3.5;
      g.stroke();
      g.restore();
    }
  };
  const dots = (n: number, r: number, size: number, color: string, turn = 0) => {
    g.fillStyle = color;
    for (let i = 0; i < n; i++) {
      const a = turn + (i / n) * Math.PI * 2;
      g.beginPath();
      g.arc(Math.cos(a) * r, Math.sin(a) * r, size, 0, Math.PI * 2);
      g.fill();
    }
  };
  petals(24, 380, 508, 40, "#e8590c");
  petals(24, 380, 470, 22, "#fbbf24");
  ring(410, "#fff7ed");
  ring(400, "#9f1239");
  dots(48, 382, 7, "#fde68a");
  ring(364, "#fff7ed");
  ring(357, "#15803d");
  petals(16, 236, 352, 34, "#facc15", 0);
  petals(16, 236, 330, 18, "#dc2626", 0);
  petals(16, 262, 350, 17, "#fdf2f8", Math.PI / 16);
  ring(246, "#fff7ed");
  ring(238, "#c2410c");
  petals(12, 110, 232, 38, "#f9a8d4", Math.PI / 12);
  petals(12, 100, 226, 30, "#db2777");
  dots(12, 214, 8, "#fff7ed", Math.PI / 12);
  ring(118, "#fff7ed");
  ring(111, "#f59e0b");
  petals(8, 22, 106, 30, "#fff7ed", 0, "#b45309");
  petals(8, 18, 78, 17, "#dc2626", 0, "#fff7ed");
  ring(24, "#fde047");
  ring(10, "#9f1239");
  // Powder grain
  const rnd = seededRandom(77);
  for (let i = 0; i < 16000; i++) {
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(rnd()) * 480;
    g.fillStyle = rnd() < 0.5 ? "rgba(60,20,10,0.13)" : "rgba(255,255,255,0.16)";
    g.fillRect(Math.cos(a) * r, Math.sin(a) * r, 2.4, 2.4);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function createGrassTexture(): THREE.CanvasTexture {
  const S = 512;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  const rnd = seededRandom(64);
  g.fillStyle = "#7fa653";
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 9000; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const l = 5 + rnd() * 9;
    const a = rnd() * 6.3;
    const v = rnd();
    g.strokeStyle = `rgba(${98 + v * 90},${138 + v * 72},${58 + v * 50},0.6)`;
    g.lineWidth = 1.3;
    for (const ox of [-S, 0, S]) {
      if (x + ox < -20 || x + ox > S + 20) continue;
      g.beginPath();
      g.moveTo(x + ox, y);
      g.lineTo(x + ox + Math.cos(a) * l, y + Math.sin(a) * l);
      g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Lawns on ground that was bare: beside the Sankul, behind the Sant Ashram and by the east wall. */
const LAWNS: Point[][] = [
  [[-105.3, 8], [-91, 8], [-91, 30], [-93.5, 50], [-105.3, 53]],
  [[-104, -84.6], [-79, -84.6], [-79, -63], [-104, -63]],
  [[-75.5, -84.6], [-51.6, -84.6], [-51.6, -69], [-60, -62.5], [-75.5, -62.5]],
  [[-88, 47.5], [-71, 52], [-58, 61.5], [-58, 66.4], [-88, 58.3]],
  [[60.7, 11], [70.4, 34.8], [56.5, 39], [54.6, 36], [57.6, 24]],
];
/** Flower bed behind the railing on Kalawad Road. */
const ROADSIDE_BED: Point[] = [[33.7, 46.6], [-9.3, 62.3], [-9.9, 60.8], [33.1, 45.1]];

/** Trees standing on the lawns. */
export const LAWN_TREES: Array<[number, number, boolean]> = [
  [-100.5, 14, false], [-96, 29, false], [-100, 38, true],
  [-99, -79, false], [-88, -68, false], [-84, -80, false], [-94, -72, true],
  [-70, -78, false], [-57, -79, false], [-66, -67, true],
  [-79, 54.5, false], [-65, 61.5, true],
  [61.6, 31, false],
];

const inside = (poly: Point[], x: number, z: number) => {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) hit = !hit;
  }
  return hit;
};
const edgeGap = (poly: Point[], x: number, z: number) => {
  let best = Infinity;
  poly.forEach(([ax, az], i) => {
    const [bx, bz] = poly[(i + 1) % poly.length];
    const dx = bx - ax;
    const dz = bz - az;
    const t = THREE.MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  });
  return best;
};

/** True on a lawn or a flower bed, where no pots, benches or people are placed. */
export const onLawn = (x: number, z: number) => [...LAWNS, ROADSIDE_BED].some((p) => inside(p, x, z) || edgeGap(p, x, z) < 0.6);

/** Clipped hedge, one block long. */
function hedgeGeometry(): THREE.BufferGeometry {
  const rnd = seededRandom(313);
  const paintLeaves = (g: THREE.BufferGeometry, low: number, high: number) => {
    const pos = g.getAttribute("position");
    const col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const k = low + (high - low) * THREE.MathUtils.clamp(pos.getY(i) / 0.75, 0, 1);
      col.set([0.3 * k, 0.6 * k, 0.2 * k], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return g;
  };
  const core = new THREE.BoxGeometry(1.2, 0.62, 0.5).toNonIndexed();
  innerUv(core, new THREE.Vector3());
  core.translate(0, 0.31, 0);
  const sprays = leafSprays(
    [-0.4, 0, 0.4].map((x) => ({ x, y: 0.36, z: 0, r: 0.36, squash: 1 })),
    20,
    0.34,
    rnd
  );
  return mergeTinted([paintLeaves(core, 0.35, 0.8), paintLeaves(sprays, 0.5, 1.15)]);
}

function flowerGeometry(): THREE.BufferGeometry {
  const rnd = seededRandom(99);
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 2; i++) {
    const a = i * 3.1 + rnd();
    const r = 0.1;
    parts.push(tinted(new THREE.IcosahedronGeometry(0.17 + rnd() * 0.05, 0).scale(1, 0.75, 1).translate(Math.cos(a) * r, 0.1, Math.sin(a) * r), 0x3d6b2a));
  }
  return mergeTinted(parts);
}

function bloomGeometry(): THREE.BufferGeometry {
  const rnd = seededRandom(100);
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4;
    const r = 0.06 + rnd() * 0.2;
    parts.push(tinted(new THREE.TetrahedronGeometry(0.075, 0).rotateY(i).translate(Math.cos(a) * r, 0.2 + rnd() * 0.09, Math.sin(a) * r), 0xffffff));
  }
  return mergeTinted(parts);
}

function tuftGeometry(): THREE.BufferGeometry {
  const rnd = seededRandom(12);
  const pos: number[] = [];
  const col: number[] = [];
  const nor: number[] = [];
  for (let i = 0; i < 7; i++) {
    const a = rnd() * 6.3;
    const r = rnd() * 0.13;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const lean = 0.05 + rnd() * 0.07;
    const w = 0.014;
    pos.push(x - Math.sin(a) * w, 0, z + Math.cos(a) * w, x + Math.sin(a) * w, 0, z - Math.cos(a) * w);
    pos.push(x + Math.cos(a) * lean, 0.07 + rnd() * 0.07, z + Math.sin(a) * lean);
    for (let k = 0; k < 3; k++) {
      col.push(...(k === 2 ? [0.42, 0.6, 0.2] : [0.2, 0.36, 0.1]));
      nor.push(0, 1, 0);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return g;
}

const BLOOMS = [0xf97316, 0xfacc15, 0xf472b6, 0xffffff, 0xdc2626];

export function buildLawns3D(isEvening: boolean): THREE.Group {
  const group = new THREE.Group();
  group.name = "lawns";
  const rnd = seededRandom(2027);
  const grass = createGrassTexture();
  const tint = isEvening ? 0x9fb0a4 : 0xffffff;
  const grassMat = new THREE.MeshStandardMaterial({ map: grass, roughness: 0.95, color: tint });
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x5b4231, roughness: 1 });
  let hedges: Placement3D[] = [];
  let flowers: Placement3D[] = [];
  let tufts: Placement3D[] = [];
  const kerbs: THREE.BufferGeometry[] = [];

  const plain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, color: tint });
  const tuftMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide, color: tint });
  tuftMat.onBeforeCompile = bothSidesLit;
  tuftMat.customProgramCacheKey = () => "tuft";
  const hedgeMat = leafMaterial({ vertexColors: true, color: tint });
  const [hedgeGeo, bedGeo, bloomGeo, tuftGeo] = [hedgeGeometry(), flowerGeometry(), bloomGeometry(), tuftGeometry()];
  // One set per lawn, so lawns out of view cost nothing and grass blades show only up close
  const plant = (cx: number, cz: number) => {
    const local = (list: Placement3D[], color = true) =>
      list.map((p) => ({ ...p, x: p.x - cx, z: p.z - cz, color: color ? p.color : undefined }));
    const lod = new THREE.LOD();
    lod.position.set(cx, 0, cz);
    const always = [
      instances(hedgeGeo, hedgeMat, local(hedges)),
      instances(bedGeo, plain, local(flowers, false)),
      instances(bloomGeo, plain, local(flowers)),
    ].filter((m) => m.count > 0);
    const blades = instances(tuftGeo, tuftMat, local(tufts));
    always.forEach((m, i) => (m.castShadow = i === 0 && hedges.length > 0));
    blades.castShadow = false;
    const near = new THREE.Group();
    if (tufts.length) near.add(blades);
    lod.addLevel(near, 0);
    lod.addLevel(new THREE.Group(), 75);
    const still = new THREE.Group();
    still.position.copy(lod.position);
    still.add(...always);
    [...always, blades].forEach((m) => (m.frustumCulled = true));
    group.add(still, lod);
    hedges = [];
    flowers = [];
    tufts = [];
  };

  const surface = (poly: Point[], mat: THREE.Material) => {
    const geo = new THREE.ShapeGeometry(new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z))));
    const p = geo.getAttribute("position");
    const uv = geo.getAttribute("uv");
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 3.2, p.getY(i) / 3.2);
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, mat);
    m.position.y = 0.19;
    m.receiveShadow = true;
    group.add(m);
  };
  const eachEdge = (poly: Point[], visit: (ax: number, az: number, ux: number, uz: number, len: number, rotY: number) => void) =>
    poly.forEach(([ax, az], i) => {
      const [bx, bz] = poly[(i + 1) % poly.length];
      const len = Math.hypot(bx - ax, bz - az);
      visit(ax, az, (bx - ax) / len, (bz - az) / len, len, -Math.atan2(bz - az, bx - ax));
    });
  const kerb = (poly: Point[]) =>
    eachEdge(poly, (ax, az, ux, uz, len, rotY) => {
      const slabs = Math.max(1, Math.round(len / 1.5));
      for (let k = 0; k < slabs; k++) {
        const at = ((k + 0.5) * len) / slabs;
        const geo = new THREE.BoxGeometry(len / slabs - 0.03, 0.3, 0.24).rotateY(rotY).translate(ax + ux * at, 0.16, az + uz * at);
        kerbs.push(tinted(geo, k % 2 ? 0xcf9a7c : 0xd9a98c));
      }
    });
  const bloom = (x: number, z: number, i: number) =>
    flowers.push({ x, y: 0.19, z, rotY: rnd() * 6, scale: 0.9 + rnd() * 0.5, color: BLOOMS[Math.floor(i) % BLOOMS.length] });

  LAWNS.forEach((poly) => {
    surface(poly, grassMat);
    kerb(poly);
    const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length;
    const cz = poly.reduce((s, p) => s + p[1], 0) / poly.length;
    eachEdge(poly, (ax, az, ux, uz, len, rotY) => {
      // toward the middle of the lawn
      const side = Math.sign(-uz * (cx - ax) + ux * (cz - az));
      const nx = -uz * side;
      const nz = ux * side;
      const blocks = Math.floor((len - 1.3) / 1.12);
      for (let k = 0; k < blocks; k++) {
        const at = len / 2 + (k - (blocks - 1) / 2) * 1.12;
        // an opening in the longer sides, wide enough to walk through
        if (len > 13 && Math.abs(at - len / 2) < 1.7) continue;
        const x = ax + ux * at + nx * 0.62;
        const z = az + uz * at + nz * 0.62;
        hedges.push({ x, y: 0.17, z, rotY, scale: 1 });
        for (const f of [-0.3, 0.3]) bloom(x + ux * f + nx * 0.72, z + uz * f + nz * 0.72, k / 4);
      }
    });
    const xs = poly.map((p) => p[0]);
    const zs = poly.map((p) => p[1]);
    const area = (Math.max(...xs) - Math.min(...xs)) * (Math.max(...zs) - Math.min(...zs));
    for (let i = 0; i < area * 5; i++) {
      const x = Math.min(...xs) + rnd() * (Math.max(...xs) - Math.min(...xs));
      const z = Math.min(...zs) + rnd() * (Math.max(...zs) - Math.min(...zs));
      if (inside(poly, x, z) && edgeGap(poly, x, z) > 0.4) tufts.push({ x, y: 0.19, z, rotY: rnd() * 6, scale: 0.8 + rnd() * 0.7 });
    }
    plant(cx, cz);
  });

  surface(ROADSIDE_BED, soilMat);
  kerb(ROADSIDE_BED);
  eachEdge(ROADSIDE_BED, (ax, az, ux, uz, len) => {
    if (len < 10) return;
    for (let at = 0.5; at < len - 0.4; at += 0.52) {
      for (const inset of [0.38, 0.74]) {
        // both long sides lean toward each other
        const side = Math.sign(-uz * (12 - ax) + ux * (53.7 - az));
        bloom(ax + ux * at - uz * side * inset, az + uz * at + ux * side * inset, at / 4 + inset);
      }
    }
  });

  const kerbMesh = new THREE.Mesh(mergeTinted(kerbs), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
  kerbMesh.receiveShadow = true;
  plant(12, 53.7);
  group.add(kerbMesh);
  return group;
}

/** The rangoli in the open courtyard, ringed with diyas. */
export const GRAND_RANGOLI = { x: -12.5, z: 5, r: 5 };

export function buildGrandRangoli3D(isEvening: boolean): THREE.Group {
  const g = new THREE.Group();
  g.name = "grandRangoli";
  const { x, z, r } = GRAND_RANGOLI;
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(r, 72),
    new THREE.MeshStandardMaterial({ map: createGrandRangoli(), transparent: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -3 })
  );
  disc.rotation.set(-Math.PI / 2, 0, 0);
  disc.position.set(x, 0.1, z);
  disc.receiveShadow = true;
  g.add(disc);
  const diya = mergeTinted([
    tinted(new THREE.CylinderGeometry(0.13, 0.07, 0.08, 10).translate(0, 0.04, 0), 0x9a4a22),
    tinted(new THREE.CylinderGeometry(0.1, 0.1, 0.01, 10).translate(0, 0.075, 0), 0xd8a24a),
  ]);
  const flame = new THREE.SphereGeometry(0.045, 6, 6).scale(1, 1.9, 1).translate(0, 0.15, 0);
  const places: Placement3D[] = Array.from({ length: 36 }, (_, i) => {
    const a = (i / 36) * Math.PI * 2;
    return { x: x + Math.cos(a) * (r + 0.3), y: 0.08, z: z + Math.sin(a) * (r + 0.3) };
  });
  g.add(
    instances(diya, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), places),
    instances(flame, new THREE.MeshBasicMaterial({ color: isEvening ? 0xffc04a : 0xffb03a }), places)
  );
  if (isEvening) g.add(buildGlowSprites(places.map((p) => new THREE.Vector3(p.x, 0.26, p.z)), "255,190,90", 0.9));
  return g;
}

/** Courtyard lamp posts with two lanterns each, and the light they throw on the paving after dark. */
export function buildLanterns3D(places: Placement3D[], isEvening: boolean): THREE.Group {
  const g = new THREE.Group();
  g.name = "streetLamps";
  if (!places.length) return g;
  const iron = 0x3a2f2c;
  const parts = [
    tinted(new THREE.CylinderGeometry(0.24, 0.3, 0.34, 8).translate(0, 0.17, 0), 0xc08a70),
    tinted(new THREE.CylinderGeometry(0.11, 0.16, 0.5, 8).translate(0, 0.58, 0), iron),
    tinted(new THREE.CylinderGeometry(0.045, 0.07, 2.7, 8).translate(0, 2.1, 0), iron),
    tinted(new THREE.TorusGeometry(0.09, 0.025, 6, 12).rotateX(Math.PI / 2).translate(0, 2.55, 0), 0xc9a04a),
    tinted(new THREE.BoxGeometry(1.24, 0.05, 0.05).translate(0, 3.32, 0), iron),
    tinted(new THREE.ConeGeometry(0.07, 0.3, 8).translate(0, 3.6, 0), 0xc9a04a),
  ];
  const glass: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    parts.push(
      tinted(new THREE.TorusGeometry(0.22, 0.02, 5, 12, Math.PI / 2).rotateZ(s > 0 ? -Math.PI / 2 : Math.PI).translate(s * 0.26, 3.3, 0), iron),
      tinted(new THREE.CylinderGeometry(0.02, 0.02, 0.14, 5).translate(s * 0.58, 3.25, 0), iron),
      tinted(new THREE.ConeGeometry(0.22, 0.16, 6).translate(s * 0.58, 3.14, 0), iron),
      tinted(new THREE.CylinderGeometry(0.1, 0.07, 0.06, 6).translate(s * 0.58, 2.66, 0), iron)
    );
    glass.push(tinted(new THREE.CylinderGeometry(0.16, 0.1, 0.38, 6).translate(s * 0.58, 2.88, 0), 0xffffff));
  }
  const light = isEvening
    ? new THREE.MeshBasicMaterial({ color: 0xffdf9e })
    : new THREE.MeshStandardMaterial({ color: 0xf5ecd8, roughness: 0.35 });
  g.add(instances(mergeTinted(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.25 }), places));
  g.add(instances(mergeTinted(glass), light, places));
  if (isEvening) {
    g.add(
      buildGlowSprites(
        places.flatMap((p) => {
          const c = Math.cos(p.rotY ?? 0) * 0.58;
          const s = -Math.sin(p.rotY ?? 0) * 0.58;
          return [new THREE.Vector3(p.x + c, 2.95, p.z + s), new THREE.Vector3(p.x - c, 2.95, p.z - s)];
        }),
        "255,205,125",
        3.4,
        0.75
      )
    );
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const x = c.getContext("2d")!;
    const fade = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    fade.addColorStop(0, "rgba(255,196,110,0.62)");
    fade.addColorStop(0.45, "rgba(255,180,95,0.24)");
    fade.addColorStop(1, "rgba(255,170,80,0)");
    x.fillStyle = fade;
    x.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const pool = instances(
      new THREE.CircleGeometry(7, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4 }),
      places.map((p) => ({ x: p.x, y: 0.13, z: p.z }))
    );
    pool.castShadow = pool.receiveShadow = false;
    pool.renderOrder = 3;
    g.add(pool);
  }
  return g;
}

/** Strings of small lamps along building edges, as hung for an utsav. Each row is in its building's own space. */
export function buildLightStrings3D(rows: Array<{ on: THREE.Object3D; path: Array<[number, number, number]> }>): THREE.Points {
  const at: THREE.Vector3[] = [];
  rows.forEach(({ on, path }) => {
    on.updateWorldMatrix(true, false);
    for (let i = 0; i + 1 < path.length; i++) {
      const a = new THREE.Vector3(...path[i]).applyMatrix4(on.matrixWorld);
      const b = new THREE.Vector3(...path[i + 1]).applyMatrix4(on.matrixWorld);
      const n = Math.max(1, Math.round(a.distanceTo(b) / 0.55));
      for (let k = 0; k < n; k++) at.push(a.clone().lerp(b, k / n));
    }
  });
  const strings = buildGlowSprites(at, "255,200,110", 0.62, 1);
  strings.name = "lightStrings";
  return strings;
}

const steelMat = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });

/** Open shoe rack with pairs of sandals, as kept beside the Mandir steps. */
export function shoeRack3D(places: Placement3D[]): THREE.InstancedMesh {
  const rnd = seededRandom(48);
  const parts: THREE.BufferGeometry[] = [];
  for (const x of [-1.55, 1.55]) parts.push(tinted(new THREE.BoxGeometry(0.07, 1.4, 0.42).translate(x, 0.7, 0), 0x7a4a2c));
  parts.push(tinted(new THREE.BoxGeometry(3.3, 0.06, 0.52).translate(0, 1.43, 0), 0x8a5733));
  parts.push(tinted(new THREE.BoxGeometry(3.1, 1.3, 0.03).translate(0, 0.72, -0.2), 0x6d4227));
  const shoes = [0x2b2320, 0x5a3420, 0x8a5a34, 0x23324d, 0x7c1f2c, 0xb99a6b];
  for (let s = 0; s < 4; s++) {
    const y = 0.14 + s * 0.33;
    parts.push(tinted(new THREE.BoxGeometry(3.06, 0.035, 0.4).translate(0, y, 0), 0x9a653d));
    for (let i = 0; i < 9; i++) {
      if (rnd() < 0.2) continue;
      const color = shoes[Math.floor(rnd() * shoes.length)];
      for (const f of [-0.06, 0.06]) {
        parts.push(tinted(new THREE.BoxGeometry(0.09, 0.05, 0.27).translate(-1.33 + i * 0.333 + f, y + 0.045, 0.03), color));
        parts.push(tinted(new THREE.BoxGeometry(0.095, 0.035, 0.05).translate(-1.33 + i * 0.333 + f, y + 0.085, 0.08), color));
      }
    }
  }
  return instances(mergeTinted(parts), steelMat(), places);
}

/** Drinking-water stand: stone counter with taps and clay water pots under a small roof. */
export function waterStand3D(places: Placement3D[]): THREE.InstancedMesh {
  const stone = 0xd8a98e;
  const dark = 0xa8604a;
  const parts = [
    tinted(new THREE.BoxGeometry(3.3, 0.12, 1.7).translate(0, 0.06, 0.1), 0xcbb9a4),
    tinted(new THREE.BoxGeometry(2.7, 0.86, 0.7).translate(0, 0.55, -0.2), stone),
    tinted(new THREE.BoxGeometry(2.9, 0.09, 0.86).translate(0, 1.02, -0.2), 0xeee6d8),
    tinted(new THREE.BoxGeometry(2.5, 0.1, 0.34).translate(0, 0.17, 0.34), 0x9aa3a8),
    tinted(new THREE.BoxGeometry(3.5, 0.12, 1.9).translate(0, 2.56, 0), dark),
    tinted(new THREE.ConeGeometry(1.5, 0.55, 4).rotateY(Math.PI / 4).scale(1.35, 1, 0.75).translate(0, 2.88, 0), dark),
    tinted(new THREE.SphereGeometry(0.11, 8, 6).translate(0, 3.2, 0), 0xe0a93a),
  ];
  for (const x of [-1.45, 1.45]) {
    for (const z of [-0.65, 0.65]) parts.push(tinted(new THREE.CylinderGeometry(0.07, 0.09, 2.5, 8).translate(x, 1.3, z), stone));
  }
  for (const x of [-0.85, 0, 0.85]) {
    parts.push(tinted(new THREE.SphereGeometry(0.27, 14, 10).scale(1, 0.92, 1).translate(x, 1.3, -0.2), 0xa5522d));
    parts.push(tinted(new THREE.CylinderGeometry(0.13, 0.11, 0.12, 12).translate(x, 1.57, -0.2), 0xb5623a));
    parts.push(tinted(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 12).translate(x, 1.64, -0.2), 0xd9dde0));
    parts.push(tinted(new THREE.CylinderGeometry(0.022, 0.022, 0.16, 6).rotateX(Math.PI / 2).translate(x, 0.78, 0.22), 0xc7ccd0));
    parts.push(tinted(new THREE.CylinderGeometry(0.02, 0.02, 0.09, 6).translate(x, 0.74, 0.29), 0xc7ccd0));
  }
  return instances(mergeTinted(parts), steelMat(), places);
}
