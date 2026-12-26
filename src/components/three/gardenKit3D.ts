import * as THREE from "three";
import { mergeTinted, tinted } from "./batch3D";
import { seededRandom } from "./environment3D";
import { innerUv, leafSprays, type LeafMass } from "./foliage3D";
import { normalFromHeight, canvas, texture, S } from "./materials3D";
import { turned, type Ring } from "./mandir3D";
import { canvasTexture } from "./textureStore";

export type RGB = [number, number, number];
/** Leaf colours seen in the Mandir's garden. */
export const LEAF: Record<"lime" | "silver" | "russet" | "deep" | "fresh", RGB> = {
  lime: [0.72, 0.86, 0.14],
  silver: [0.42, 0.62, 0.42],
  russet: [0.5, 0.36, 0.17],
  deep: [0.2, 0.42, 0.14],
  fresh: [0.3, 0.6, 0.16],
};

/** Shades leaves from dark below to bright on top. */
export function leafy(g: THREE.BufferGeometry, [r, gr, b]: RGB, low: number, high: number): THREE.BufferGeometry {
  const pos = g.getAttribute("position");
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const k = low + ((high - low) * (pos.getY(i) - min.y)) / (max.y - min.y || 1);
    col.set([r * k, gr * k, b * k], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}

/** Points a solid part at the plain white corner of the leaf picture, so it keeps its own colour. */
export function plain(g: THREE.BufferGeometry): THREE.BufferGeometry {
  g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(g.getAttribute("position").count * 2).fill(0.01), 2));
  return g;
}

interface Tuft {
  at: THREE.Vector3;
  out: THREE.Vector3;
}
/** A small spray of leaves at every spot, looking roughly outwards and lit like the clipped face it grows on. */
function tufts(spots: Tuft[], leaf: number, rnd: () => number): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const tex: number[] = [];
  const [u, v, f, up] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (const { at, out } of spots) {
    f.set(out.x + (rnd() - 0.5) * 0.9, out.y + (rnd() - 0.5) * 0.9, out.z + (rnd() - 0.5) * 0.9).normalize();
    u.crossVectors(Math.abs(f.y) > 0.8 ? up.set(1, 0, 0) : up.set(0, 1, 0), f).normalize();
    v.crossVectors(f, u);
    const spin = rnd() * 6.3;
    const [c, s] = [Math.cos(spin) * leaf * 0.6, Math.sin(spin) * leaf * 0.6];
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
      const [q, r] = [x * c - y * s, x * s + y * c];
      pos.push(at.x + u.x * q + v.x * r, at.y + u.y * q + v.y * r, at.z + u.z * q + v.z * r);
      nor.push(out.x, out.y * 0.8 + 0.3, out.z);
      tex.push(0.75 + x * 0.245, 0.5 + y * 0.49);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(tex, 2));
  return g;
}

/** A clipped hedge with straight sides, standing on y = 0. */
export function hedgeBlock(w: number, h: number, d: number, color: RGB, seed: number, leaf = 0.24): THREE.BufferGeometry {
  const rnd = seededRandom(seed);
  const core = new THREE.BoxGeometry(w, h, d).toNonIndexed();
  const uv = core.getAttribute("uv");
  const p = core.getAttribute("position");
  const n = core.getAttribute("normal");
  for (let i = 0; i < uv.count; i++) {
    const [a, b] = Math.abs(n.getY(i)) > 0.5 ? [p.getX(i) / w, p.getZ(i) / d] : [Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) / d : p.getX(i) / w, p.getY(i) / h];
    uv.setXY(i, 0.27 + a * 0.4, 0.5 + b * 0.8);
  }
  core.translate(0, h / 2, 0);
  const spots: Tuft[] = [];
  const faces: Array<[THREE.Vector3, THREE.Vector3, THREE.Vector3, number, number]> = [
    [new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), w, d],
    [new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), w, h],
    [new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), w, h],
    [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), d, h],
    [new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), d, h],
  ];
  for (const [out, a, b, la, lb] of faces) {
    const deep = Math.abs(out.x) * w + Math.abs(out.y) * h + Math.abs(out.z) * d;
    const count = Math.ceil((la * lb) / (leaf * leaf * 0.62));
    for (let i = 0; i < count; i++) {
      const at = new THREE.Vector3(0, h / 2, 0).addScaledVector(out, deep / 2 - 0.02 + rnd() * 0.035).addScaledVector(a, (rnd() - 0.5) * la).addScaledVector(b, (rnd() - 0.5) * lb);
      spots.push({ at, out });
    }
  }
  const sprays = tufts(spots, leaf, rnd);
  return mergeTinted([leafy(core, color, 0.5, 0.95), leafy(sprays, color, 0.65, 1.3)]);
}

/** A bush clipped to a turned shape (radius and height pairs). */
export function clippedBush(profile: Ring[], color: RGB, seed: number, leaf = 0.24): THREE.BufferGeometry {
  const rnd = seededRandom(seed);
  const core = turned(profile, 16).toNonIndexed();
  const mid = (profile[0][1] + profile[profile.length - 1][1]) / 2;
  innerUv(core, new THREE.Vector3(0, mid, 0));
  const spots: Tuft[] = [];
  for (let i = 0; i + 1 < profile.length; i++) {
    const [[r0, y0], [r1, y1]] = [profile[i], profile[i + 1]];
    const slope = Math.hypot(r1 - r0, y1 - y0) || 1;
    const n = Math.ceil((slope * (r0 + r1) * Math.PI) / (leaf * leaf * 0.62));
    for (let k = 0; k < n; k++) {
      const t = rnd();
      const a = rnd() * Math.PI * 2;
      const r = r0 + (r1 - r0) * t;
      const flat = (y1 - y0) / slope;
      spots.push({
        at: new THREE.Vector3(Math.cos(a) * r, y0 + (y1 - y0) * t, Math.sin(a) * r),
        out: new THREE.Vector3(Math.cos(a) * flat, (r0 - r1) / slope, Math.sin(a) * flat),
      });
    }
  }
  return mergeTinted([leafy(core, color, 0.4, 0.95), leafy(tufts(spots, leaf, rnd), color, 0.55, 1.25)]);
}

/** Champo (frangipani): thick grey branches, long leaves in tufts at their ends, and flowers. */
export function champoTree(height: number, bloom: number, seed: number): THREE.BufferGeometry {
  const rnd = seededRandom(seed);
  const parts: THREE.BufferGeometry[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const wood = (a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number) => {
    const dir = b.clone().sub(a);
    const g = new THREE.CylinderGeometry(r1, r0, dir.length(), 7).toNonIndexed();
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    parts.push(plain(tinted(g, 0x8f8375)));
  };
  const leaves: LeafMass[] = [];
  const grow = (from: THREE.Vector3, dir: THREE.Vector3, len: number, r: number, depth: number) => {
    const to = from.clone().addScaledVector(dir, len);
    wood(from, to, r, r * 0.72);
    if (depth === 0) {
      leaves.push({ x: to.x, y: to.y + 0.06, z: to.z, r: 0.2 * height * 0.42, squash: 0.62 });
      for (let k = 0; k < 4; k++) {
        const a = rnd() * 6.3;
        parts.push(plain(tinted(new THREE.OctahedronGeometry(0.055).scale(1, 0.5, 1).toNonIndexed().translate(to.x + Math.cos(a) * 0.12, to.y + 0.22 + rnd() * 0.08, to.z + Math.sin(a) * 0.12), bloom)));
      }
      return;
    }
    const n = 3;
    const turn = rnd() * 6.3;
    for (let i = 0; i < n; i++) {
      const a = turn + (i / n) * Math.PI * 2;
      grow(to, dir.clone().multiplyScalar(0.75).add(new THREE.Vector3(Math.cos(a) * 0.75, 0.35, Math.sin(a) * 0.75)).normalize(), len * (0.6 + rnd() * 0.2), r * 0.66, depth - 1);
    }
  };
  grow(new THREE.Vector3(), new THREE.Vector3(0.05, 1, 0).normalize(), height * 0.36, height * 0.034, 2);
  parts.push(leafy(leafSprays(leaves, 17, height * 0.19, rnd), LEAF.fresh, 0.5, 1.15));
  return mergeTinted(parts);
}

/** Polished red-brown granite of the planters. */
export function graniteTexture(): THREE.CanvasTexture {
  const [c, g] = canvas();
  const rnd = seededRandom(71);
  g.fillStyle = "#9a6d5a";
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 26000; i++) {
    const v = rnd();
    g.fillStyle = v < 0.35 ? "rgba(60,34,28,0.5)" : v < 0.75 ? "rgba(186,130,108,0.5)" : "rgba(226,190,170,0.45)";
    const r = 1 + rnd() * 2.6;
    g.fillRect(rnd() * S, rnd() * S, r, r);
  }
  return texture(c, true);
}

/** Red granite slabs laid cornerwise round the Mandir, worn by many feet. */
export function apronTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  const g = c.getContext("2d")!;
  const rnd = seededRandom(72);
  g.fillStyle = "#7d584b";
  g.fillRect(0, 0, 1024, 1024);
  const step = 128;
  for (let j = -1; j < 17; j++) {
    for (let i = -1; i < 9; i++) {
      const x = i * step + (j % 2 ? step / 2 : 0);
      const y = (j * step) / 2;
      const key = ((((i % 8) + 8) % 8) * 31 + (((j % 16) + 16) % 16) * 17) % 23;
      const v = key / 23 - 0.5;
      g.beginPath();
      g.moveTo(x, y - step / 2 + 2);
      g.lineTo(x + step / 2 - 2, y);
      g.lineTo(x, y + step / 2 - 2);
      g.lineTo(x - step / 2 + 2, y);
      g.fillStyle = `rgb(${152 + v * 26},${113 + v * 24},${98 + v * 24})`;
      g.fill();
    }
  }
  for (let i = 0; i < 30000; i++) {
    g.fillStyle = rnd() < 0.5 ? "rgba(70,44,36,0.16)" : "rgba(214,178,160,0.18)";
    g.fillRect(rnd() * 1024, rnd() * 1024, 2.4, 2.4);
  }
  const t = texture(c, true);
  t.anisotropy = 8;
  return t;
}

/** Scrolls, leaves and flowers cut into sandstone: a colour picture and its relief. */
export function carvedStoneMaps(): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } {
  const [c, a] = canvas();
  const [, h] = canvas();
  for (const [g, height] of [[a, false], [h, true]] as const) {
    const tone = (v: number) => (height ? `rgb(${v * 255},${v * 255},${v * 255})` : `rgb(${120 + v * 135},${108 + v * 147},${100 + v * 155})`);
    g.fillStyle = tone(0.2);
    g.fillRect(0, 0, S, S);
    g.lineCap = "round";
    // One vine up the middle, curling to both sides, with a flower in every curl
    for (const [w, v] of [[20, 0.55], [10, 0.95]]) {
      g.strokeStyle = tone(v);
      g.lineWidth = w;
      for (let k = -1; k < 5; k++) {
        for (const s of [-1, 1]) {
          const y = k * 128 + (s > 0 ? 64 : 0);
          for (let arm = 0; arm < 2; arm++) {
            const x = 128 + arm * 256;
            g.beginPath();
            g.arc(x + s * 52, y, 46, s > 0 ? Math.PI : 0, s > 0 ? Math.PI * 2.55 : -Math.PI * 1.55, s < 0);
            g.stroke();
            g.beginPath();
            g.moveTo(x, y - 64);
            g.quadraticCurveTo(x - s * 22, y, x, y + 64);
            g.stroke();
          }
        }
      }
    }
    for (let k = -1; k < 5; k++) {
      for (const s of [-1, 1]) {
        for (let arm = 0; arm < 2; arm++) {
          const [x, y] = [128 + arm * 256 + s * 52, k * 128 + (s > 0 ? 64 : 0)];
          for (let p = 0; p < 7; p++) {
            const t = (p / 7) * Math.PI * 2;
            g.fillStyle = tone(0.82);
            g.beginPath();
            g.ellipse(x + Math.cos(t) * 13, y + Math.sin(t) * 13, 10, 6, t, 0, Math.PI * 2);
            g.fill();
          }
          g.fillStyle = tone(1);
          g.beginPath();
          g.arc(x, y, 6, 0, Math.PI * 2);
          g.fill();
        }
      }
    }
  }
  return { map: texture(c, true), normalMap: normalFromHeight(h, 2.2) };
}

export type Jali = "flower" | "hex" | "diamond" | "square";
/** Pierced stone or metal: one repeat of the pattern; the holes are cut out or filled with `hole`. */
export function jaliTexture(kind: Jali, solid: string, hole: string | null): THREE.CanvasTexture {
  const N = 256;
  const c = document.createElement("canvas");
  c.width = c.height = N;
  const g = c.getContext("2d")!;
  g.fillStyle = solid;
  g.fillRect(0, 0, N, N);
  const cut = (draw: () => void) => {
    g.beginPath();
    draw();
    g.globalCompositeOperation = hole ? "source-over" : "destination-out";
    g.fillStyle = hole ?? "#000";
    g.fill();
    g.globalCompositeOperation = "source-over";
    g.strokeStyle = "rgba(60,20,10,0.35)";
    g.lineWidth = 3;
    g.stroke();
  };
  const poly = (x: number, y: number, r: number, n: number, turn = 0) => {
    for (let i = 0; i <= n; i++) {
      const a = turn + (i / n) * Math.PI * 2;
      if (i) g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      else g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
  };
  if (kind === "diamond") {
    for (let i = 0; i <= 4; i++) for (let j = 0; j <= 8; j++) cut(() => poly(i * 64 + (j % 2 ? 32 : 0), j * 32, 21, 4));
  } else if (kind === "square") {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) cut(() => g.rect(i * 64 + 12, j * 64 + 12, 40, 40));
  } else if (kind === "hex") {
    for (let j = 0; j <= 4; j++) for (let i = -1; i <= 4; i++) {
      const [x, y] = [i * 64 + (j % 2 ? 32 : 0), j * 64];
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3 + Math.PI / 6;
        cut(() => poly(x + Math.cos(a) * 21, y + Math.sin(a) * 21, 10.5, 4, a));
      }
      cut(() => poly(x + 32, y + 12, 6, 3, -Math.PI / 2));
    }
  } else {
    for (let j = 0; j <= 2; j++) for (let i = 0; i <= 2; i++) {
      const [x, y] = [i * 128, j * 128];
      for (const [cx, cy] of [[x, y], [x + 64, y + 64]]) {
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2;
          cut(() => {
            const [px, py] = [cx + Math.cos(a) * 25, cy + Math.sin(a) * 25];
            g.ellipse(px, py, 19, 11, a, 0, Math.PI * 2);
          });
          cut(() => poly(cx + Math.cos(a + Math.PI / 4) * 24, cy + Math.sin(a + Math.PI / 4) * 24, 8, 4, 0));
        }
      }
    }
  }
  const t = canvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Flat panel w by h whose picture repeats every `tile` metres. */
export function tiledPanel(w: number, h: number, tile: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / tile, (uv.getY(i) * h) / tile);
  return g;
}

/** A patch of ground as a flat sheet; the picture repeats every `tile` metres. */
export function groundSheet(points: Array<[number, number]>, tile: number): THREE.BufferGeometry {
  const g = new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z))));
  const p = g.getAttribute("position");
  const uv = g.getAttribute("uv");
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / tile, p.getY(i) / tile);
  return g.rotateX(-Math.PI / 2);
}

const PINK = 0xecb9a6;
/** Carved pink lamp: a leafy vase carrying a tiny six-pillared pavilion. The globe comes on its own. */
export function pinkLampGeometry(): { body: THREE.BufferGeometry; globe: THREE.BufferGeometry } {
  const parts: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, color = PINK) => parts.push(tinted(g, color));
  add(new THREE.BoxGeometry(0.42, 0.1, 0.42).translate(0, 0.05, 0));
  add(new THREE.BoxGeometry(0.36, 0.07, 0.36).translate(0, 0.13, 0), 0xe0a994);
  add(turned([[0.17, 0.16], [0.2, 0.2], [0.13, 0.27], [0.11, 0.3], [0.13, 0.33], [0.19, 0.42], [0.185, 0.52], [0.11, 0.62], [0.09, 0.66], [0.11, 0.69], [0.16, 0.73], [0.27, 0.8], [0.29, 0.83], [0.29, 0.88], [0.001, 0.88]], 18));
  for (let i = 0; i < 9; i++) {
    // Leaves folded up round the vase
    const a = (i / 9) * Math.PI * 2;
    add(new THREE.SphereGeometry(0.05, 6, 5).scale(0.8, 2, 0.5).translate(0, 0.45, 0.185).rotateY(a), 0xf3cabb);
    add(new THREE.SphereGeometry(0.03, 6, 4).scale(1, 1.2, 0.6).translate(0, 0.78, 0.23).rotateY(a), 0xf3cabb);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const post = turned([[0.034, 0], [0.034, 0.04], [0.018, 0.06], [0.02, 0.17], [0.03, 0.2], [0.018, 0.23], [0.02, 0.3], [0.036, 0.34]], 7);
    add(post.translate(0.225, 0.88, 0).rotateY(a));
    add(new THREE.BoxGeometry(0.03, 0.05, 0.2).translate(0.205, 0.92, 0).rotateY(a + Math.PI / 6), 0xe0a994);
    // Petals of the roof, drooping at the tips
    const petal = new THREE.SphereGeometry(0.16, 9, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.75, 0.62, 1.25).translate(0, 0, 0.11).rotateX(0.32).translate(0, 1.24, 0);
    add(petal.rotateY(a), i % 2 ? 0xe8b19d : PINK);
  }
  add(new THREE.CylinderGeometry(0.29, 0.27, 0.035, 6).translate(0, 1.23, 0), 0xe0a994);
  add(turned([[0.17, 1.27], [0.15, 1.36], [0.07, 1.42], [0.09, 1.45], [0.04, 1.5], [0.05, 1.53], [0.001, 1.6]], 10));
  return { body: mergeTinted(parts), globe: new THREE.SphereGeometry(0.135, 14, 10).translate(0, 1.05, 0) };
}
