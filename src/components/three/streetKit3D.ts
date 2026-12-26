import * as THREE from "three";
import { mergeTinted, tinted } from "./batch3D";
import { seededRandom } from "./environment3D";
import { SignSheet, type SignLine, type SignSpec } from "./signs3D";
import { canvasTexture } from "./textureStore";

/** `u` is metres along Kalawad Road from the garden at Kotecha Circle toward the Mandir; this gives its place in the scene's road frame. */
export const at = (u: number) => -395.5 + u;

export interface Block { x: number; z: number; w: number; d: number; h: number; rotY: number }

export type Style = "ribbon" | "grid" | "curtain" | "fins" | "plain";
export type Front = "glass" | "shutter" | "goods";
interface Shop { w: number; sign?: Omit<SignSpec, "w" | "h">; front: Front }
interface Panel { x: number; y: number; z?: number; spec: SignSpec }
export interface Shopfront {
  /** Ends along the road */
  from: number;
  to: number;
  front: number;
  side: 1 | -1;
  d: number;
  h: number;
  base?: number;
  wall: number;
  trim?: number;
  glass?: number;
  style: Style;
  shops?: Shop[];
  panels?: Panel[];
  /** Turned from the line of the road */
  turn?: number;
}

export const one = (text: string, bg: string, color: string, more: Partial<SignLine> = {}): Omit<SignSpec, "w" | "h"> => ({
  bg, lines: [{ text, size: 0.56, color, y: 0.53, ...more }],
});
export const two = (a: string, b: string, bg: string, ca: string, cb = ca): Omit<SignSpec, "w" | "h"> => ({
  bg, lines: [{ text: a, size: 0.46, color: ca, y: 0.34 }, { text: b, size: 0.27, color: cb, y: 0.76 }],
});

export const frontArt = (kind: Front, seed: number, night: boolean) => (g: CanvasRenderingContext2D, w: number, h: number) => {
  const r = seededRandom(seed * 31 + 7);
  if (kind === "shutter") {
    g.fillStyle = "#8b9092";
    for (let y = 0.1; y < h; y += 0.14) g.fillRect(0, y, w, 0.045);
    g.fillStyle = "#6d7275";
    g.fillRect(0, h - 0.12, w, 0.12);
    g.fillRect(w / 2 - 0.12, h - 0.4, 0.24, 0.1);
    return;
  }
  const glow = g.createLinearGradient(0, 0, 0, h);
  glow.addColorStop(0, kind === "goods" ? "#c99a55" : night ? "#f6e3b8" : "#66757c");
  glow.addColorStop(1, kind === "goods" ? "#4e3524" : night ? "#a08050" : "#263037");
  g.fillStyle = glow;
  g.fillRect(0, 0, w, h);
  const goods = kind === "glass" ? ["#b9ab8c", "#a88a4f", "#586a78", "#87493c", "#d8d2c2"] : ["#d97706", "#b91c1c", "#f5f0dc", "#15803d", "#1d4ed8", "#facc15"];
  const rows = kind === "glass" ? [0.42, 0.68] : [0.22, 0.42, 0.62];
  rows.forEach((y) => {
    for (let x = 0.12; x < w - 0.2; x += 0.24) {
      const tall = 0.12 + r() * 0.2;
      g.fillStyle = goods[Math.floor(r() * goods.length)];
      g.fillRect(x, h * y - tall, 0.17, tall);
    }
    g.fillStyle = "#4a3828";
    g.fillRect(0.06, h * y, w - 0.12, 0.045);
  });
  if (kind === "goods") {
    g.fillStyle = "#6f4c30";
    g.fillRect(0, h * 0.72, w, h * 0.28);
    g.fillStyle = "#caa37a";
    g.fillRect(0, h * 0.7, w, 0.06);
    return;
  }
  // window frames and a glass door in the middle
  g.fillStyle = "#2b2f33";
  for (let x = 0; x <= w; x += w / Math.max(2, Math.round(w / 1.5))) g.fillRect(x - 0.035, 0, 0.07, h);
  g.fillRect(0, 0, w, 0.08);
  g.fillRect(0, h - 0.12, w, 0.12);
  g.fillStyle = "rgba(255,255,255,0.13)";
  g.beginPath(); g.moveTo(w * 0.1, h); g.lineTo(w * 0.32, 0); g.lineTo(w * 0.44, 0); g.lineTo(w * 0.22, h); g.fill();
};

export function flat(points: Array<[number, number]>, y: number): THREE.BufferGeometry {
  const shape = new THREE.Shape(points.map(([u, z]) => new THREE.Vector2(at(u), -z)));
  return new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, y, 0);
}

/** Along the road, across the road */
export type Point = [number, number];

/** Tools for drawing a real street: everything put in is joined into a few meshes at the end. */
export function createStreetKit({ isEvening, lowQuality, seed }: { isEvening: boolean; lowQuality: boolean; seed: number }) {
  const solid: THREE.BufferGeometry[] = [];
  const lit: THREE.BufferGeometry[] = [];
  const signs: THREE.BufferGeometry[] = [];
  const sheet = new SignSheet(lowQuality ? 2048 : 4096);
  const rnd = seededRandom(seed);
  const rear = seededRandom(seed + 1);

  let frame = new THREE.Matrix4();
  const put = (g: THREE.BufferGeometry, color: number, x = 0, y = 0, z = 0, list = solid) =>
    list.push(tinted(g.translate(x, y, z).applyMatrix4(frame), color));
  const box = (color: number, w: number, h: number, d: number, x: number, y: number, z: number, list = solid) =>
    put(new THREE.BoxGeometry(w, h, d), color, x, y, z, list);
  const pole = (color: number, r: number, h: number, x: number, z: number, y = 0, n = 8) =>
    put(new THREE.CylinderGeometry(r, r * 1.15, h, n), color, x, y + h / 2, z);
  const sign = (spec: SignSpec, x: number, y: number, z: number, turn = 0, density = 1) =>
    signs.push(sheet.panel(spec, density).rotateY(turn).translate(x, y, z).applyMatrix4(frame));
  const move = (x: number, z: number, rotY = 0) => {
    frame = new THREE.Matrix4().makeRotationY(rotY).setPosition(x, 0, z);
  };
  const dark = isEvening ? 0xffd68c : 0x2f3f4b;

  /** One building with its front in the middle of (atX, atZ), facing +z before the turn */
  const building = (b: Omit<Shopfront, "front" | "side">, id: number, atX: number, atZ: number, turn: number) => {
    const w = b.to - b.from;
    const base = b.base ?? 3.6;
    const trim = b.trim ?? b.wall;
    move(atX, atZ, turn);
    const upper = b.h - base;
    if (base) box(trim, w, base, b.d - 0.5, 0, base / 2, -b.d / 2 - 0.25);
    box(b.wall, w, upper, b.d, 0, base + upper / 2, -b.d / 2);
    // parapet, stair head and water tanks
    for (const s of [-1, 1]) box(trim, 0.2, 0.9, b.d, s * (w / 2 - 0.1), b.h + 0.45, -b.d / 2);
    for (const z of [-0.1, -b.d + 0.1]) box(trim, w, 0.9, 0.2, 0, b.h + 0.45, z);
    box(b.wall, 3, 2.4, 3, w * 0.2, b.h + 1.2, -b.d * 0.65);
    for (let i = 0; i < 2; i++) pole(0x1c1f22, 0.6, 1.3, -w * 0.3 + i * 1.5, -b.d * 0.7, b.h, 10);
    if (b.h > 25) pole(0xc4453a, 0.07, 9, -w * 0.1, -b.d * 0.5, b.h);

    const floors = Math.max(1, Math.round(upper / 3.3));
    const fh = upper / floors;
    const glass = b.glass ?? 0x33424d;
    const pane = (pw: number, ph: number, x: number, y: number, z: number) => {
      const on = isEvening && rnd() < 0.55;
      box(on ? dark : isEvening ? 0x1b2530 : glass, pw, ph, 0.08, x, y, z, on ? lit : solid);
    };
    for (let f = 0; f < floors; f++) {
      const y = base + f * fh;
      if (b.style === "ribbon") {
        const bays = Math.max(3, Math.round(w / 2.4));
        for (let i = 0; i < bays; i++) pane((w - 0.8) / bays - 0.1, fh * 0.56, -w / 2 + 0.4 + ((i + 0.5) * (w - 0.8)) / bays, y + fh * 0.52, 0.02);
        box(trim, w + 0.3, 0.24, 1, 0, y + 0.12, 0.1);
      } else if (b.style === "curtain") {
        const bays = Math.max(3, Math.round(w / 1.9));
        for (let i = 0; i < bays; i++) pane((w - 0.6) / bays - 0.07, fh - 0.3, -w / 2 + 0.3 + ((i + 0.5) * (w - 0.6)) / bays, y + fh / 2 + 0.05, 0.03);
      } else if (b.style === "fins") {
        const n = Math.round(w / 0.8);
        if (f < floors - 1) for (let i = 0; i < n; i++) {
          pane(0.5, fh, -w / 2 + ((i + 0.5) * w) / n, y + fh / 2, 0.02);
          box(trim, 0.16, fh, 0.36, -w / 2 + ((i + 1) * w) / n, y + fh / 2, 0.12);
        }
      } else if (b.style === "grid") {
        const n = Math.max(2, Math.round(w / 3.1));
        for (let i = 0; i < n; i++) {
          const x = -w / 2 + ((i + 0.5) * w) / n;
          box(trim, 1.7, fh * 0.56, 0.12, x, y + fh * 0.54, 0.02);
          pane(1.4, fh * 0.46, x, y + fh * 0.54, 0.06);
          box(trim, 2, 0.1, 0.6, x, y + fh * 0.86, 0.26);
          if (rnd() < 0.3) box(0xe9e7e0, 0.8, 0.55, 0.32, x + 0.2, y + 0.3, 0.18);
        }
        box(trim, w + 0.08, 0.14, 0.14, 0, y + 0.07, 0.04);
      }
      if (b.style !== "plain") for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
        const on = isEvening && rear() < 0.4;
        box(on ? dark : isEvening ? 0x1b2530 : glass, 0.08, fh * 0.4, 1.3, s * (w / 2 + 0.01), y + fh * 0.54, -b.d * (0.2 + k * 0.3), on ? lit : solid);
        if (!lowQuality) box(trim, 0.42, 0.08, 1.6, s * (w / 2 + 0.18), y + fh * 0.78, -b.d * (0.2 + k * 0.3));
      }
      // the back: plain windows under small shades
      if (b.style !== "plain") for (let k = 0, n = Math.max(2, Math.round(w / 4)); k < n; k++) {
        const on = isEvening && rear() < 0.4;
        const bx = -w / 2 + ((k + 0.5) * w) / n;
        box(on ? dark : isEvening ? 0x1b2530 : glass, 1.2, fh * 0.38, 0.08, bx, y + fh * 0.54, -b.d - 0.01, on ? lit : solid);
        if (!lowQuality) box(trim, 1.5, 0.08, 0.4, bx, y + fh * 0.77, -b.d - 0.16);
      }
    }
    // rain pipes down the back
    if (!lowQuality) for (const s of [-1, 1]) pole(0x9a958c, 0.07, b.h, s * (w / 2 - 0.35), -b.d - 0.1, 0, 6);
    const total = b.shops?.reduce((s, q) => s + q.w, 0) ?? 1;
    let x = -w / 2;
    b.shops?.forEach((shop, i) => {
      const sw = (shop.w / total) * w;
      const c = x + sw / 2;
      const top = base - 1;
      sign({ w: sw - 0.3, h: top, bg: "#a2a7a9", lines: [], id: `${shop.front}${id}-${i}`, art: frontArt(shop.front, id * 7 + i, isEvening) }, c, top / 2 + 0.12, 0.03, 0, 0.5);
      box(trim, 0.26, base, 0.5, x, base / 2, 0);
      if (shop.sign) {
        box(0x2a2a2a, sw - 0.12, 0.98, 0.16, c, base - 0.42, 0.16);
        sign({ ...shop.sign, w: sw - 0.2, h: 0.9, id: `s${id}-${i}` }, c, base - 0.42, 0.26);
      }
      if (shop.front === "goods") put(new THREE.BoxGeometry(sw - 0.4, 0.05, 1.3).rotateX(0.3), [0xc2701e, 0x9d2b25, 0x2f6b4a, 0xe3d8c0][(id + i) % 4], c, top - 0.05, 0.85);
      x += sw;
    });
    if (b.shops) {
      box(trim, 0.26, base, 0.5, w / 2, base / 2, 0);
      box(0xa99f90, w, 0.24, 1.6, 0, 0.12, 0.8);
    }
    b.panels?.forEach((p) => {
      const px = -w / 2 + p.x * w;
      const pz = p.z ?? 0.2;
      const s = p.spec;
      box(0x2c2c2c, s.w + 0.12, s.h + 0.12, 0.14, px, p.y, pz);
      sign(s, px, p.y, pz + 0.09);
      // roof hoardings stand on a steel frame
      if (p.y - s.h / 2 > b.h - 0.5) {
        for (let k = 0; k <= 4; k++) {
          const lx = px - s.w / 2 + (k * s.w) / 4;
          const tall = p.y + s.h / 2 - b.h;
          box(0x6a5146, 0.1, tall, 0.1, lx, b.h + tall / 2, pz - 0.6);
          put(new THREE.BoxGeometry(0.08, tall * 1.1, 0.08).rotateX(0.42), 0x6a5146, lx, b.h + tall / 2, pz - 1.3);
        }
        for (const k of [0.15, 0.5, 0.85]) box(0x6a5146, s.w, 0.08, 0.08, px, p.y - s.h / 2 + k * s.h, pz - 0.6);
      }
    });
  };

  /** A compound wall with pillars, straight along the road */
  const wall = (u0: number, u1: number, z: number, h: number, color: number, cap = 0xd8cfbf) => {
    const n = Math.max(1, Math.round(Math.abs(u1 - u0) / 3.2));
    const step = (u1 - u0) / n;
    box(color, Math.abs(u1 - u0), h, 0.22, at((u0 + u1) / 2), h / 2, z);
    for (let i = 0; i <= n; i++) box(cap, 0.34, h + 0.16, 0.34, at(u0 + i * step), (h + 0.16) / 2, z);
  };

  /**
   * Ground of one plot with walls along its right, back and left (0, 1, 2), so none stands open.
   * Corners in order: front left, front right, back right, back left.
   */
  const plot = ([a, b, c, d]: [Point, Point, Point, Point], ground: number, color: number, h = 1.9, sides: Array<0 | 1 | 2> = [0, 1, 2]) => {
    const g = flat([a, b, c, d], 0.06);
    g.deleteAttribute("uv");
    solid.push(tinted(g.index ? g.toNonIndexed() : g, isEvening ? new THREE.Color(ground).multiplyScalar(0.5).getHex() : ground));
    for (const [[u0, z0], [u1, z1]] of sides.map((i) => [[b, c], [c, d], [d, a]][i])) {
      const len = Math.hypot(u1 - u0, z1 - z0);
      const turn = -Math.atan2(z1 - z0, u1 - u0);
      const n = Math.max(1, Math.round(len / 3.6));
      put(new THREE.BoxGeometry(len + 0.2, h, 0.2).rotateY(turn), color, at((u0 + u1) / 2), h / 2, (z0 + z1) / 2);
      put(new THREE.BoxGeometry(len + 0.3, 0.1, 0.32).rotateY(turn), 0xd8cfbf, at((u0 + u1) / 2), h + 0.05, (z0 + z1) / 2);
      for (let i = 0; i <= n; i++) box(0xd8cfbf, 0.3, h + 0.12, 0.3, at(u0 + ((u1 - u0) * i) / n), (h + 0.12) / 2, z0 + ((z1 - z0) * i) / n);
    }
  };

  /* ------------------------------------------------------------- street furniture, placed in the road's own frame */
  const yellow = 0xe0a81f;
  const white = isEvening ? 0xb9bcc6 : 0xe9e6dd;
  const shrub = isEvening ? [0x2b4d2d] : [0x4f8a3c, 0x5d9444, 0x457a38, 0x6b9a3e];
  const median = (u0: number, u1: number, hedge: boolean) => {
    box(isEvening ? 0x3f3a35 : 0x8a6d4d, u1 - u0, 0.34, 1.06, at((u0 + u1) / 2), 0.24, 0);
    for (let u = u0, i = 0; u < u1 - 0.3; u += 0.8, i++) for (const s of [-1, 1]) box(i % 2 ? yellow : 0x222224, 0.78, 0.46, 0.14, at(u + 0.4), 0.33, s * 0.58);
    for (let u = u0 + 0.8; u < u1 - 0.4; u += hedge ? 0.75 : 1.8) put(new THREE.IcosahedronGeometry(0.38 + rnd() * 0.12, lowQuality ? 0 : 1).scale(1.15, 0.85, 1), shrub[Math.floor(rnd() * shrub.length)], at(u), 0.82, 0);
  };
  /** Black post with trident lamps and a small lit board */
  const mast = (board: SignSpec, x: number, y: number, z: number) => {
    pole(0x17181a, 0.075, 6.4, x, z, y);
    for (const s of [-1, 0, 1]) {
      put(new THREE.BoxGeometry(0.05, 0.05, 0.8).translate(0, 0, s * 0.4), 0x17181a, x, y + 6, z);
      put(new THREE.SphereGeometry(0.17, 8, 6), isEvening ? 0xfff0c8 : 0xf1efe8, x, y + (s ? 6.2 : 6.65), z + s * 0.78, isEvening ? lit : solid);
    }
    box(0x17181a, 0.2, 1.75, 1.12, x, y + 3.3, z);
    for (const s of [-1, 1]) sign(board, x + s * 0.11, y + 3.3, z, (s * Math.PI) / 2);
  };
  const kerb = (u0: number, u1: number, z: number) => {
    const n = Math.round((u1 - u0) / 1.3);
    for (let k = 0; k < n; k++) box(k % 2 ? 0xdba91f : 0x222224, (u1 - u0) / n, 0.3, 0.3, at(u0 + ((k + 0.5) * (u1 - u0)) / n), 0.13, z);
  };
  const zebra = (x: number, z: number, turn: number, count: number, gap = 1.2) => {
    move(x, z, turn);
    for (let i = 0; i < count; i++) box(white, 3.2, 0.02, 0.62, 0, 0.148, (i - (count - 1) / 2) * gap);
    move(0, 0);
  };
  /** Tree trunk painted red and white, or behind a green guard */
  /** Green guard round a young tree */
  const guard = (u: number, z: number, scale: number) => {
    const r = 0.75 * scale + 0.12;
    for (let k = 0; k < 10; k++) box(0x1f7a4a, 0.05, 1.5, 0.05, at(u) + Math.cos(k * 0.628) * r, 0.85, z + Math.sin(k * 0.628) * r);
    for (const y of [0.5, 1.5]) put(new THREE.TorusGeometry(r, 0.04, 4, 16).rotateX(Math.PI / 2), 0x1f7a4a, at(u), y, z);
  };
  const nameplate = (x: number, z: number, turn: number, gu: string, en: string) => {
    move(x, z, turn);
    for (const s of [-1, 1]) pole(0x3f5a78, 0.05, 2.7, s, 0);
    for (const f of [0, Math.PI]) sign({ w: 2.4, h: 1.1, bg: "#1f5fae", border: "#fff", lines: [{ text: gu, size: 0.32, color: "#fff", y: 0.36 }, { text: en, size: 0.19, color: "#fff", y: 0.72 }] }, 0, 2.3, f ? -0.05 : 0.05, f);
    box(0x1c4f8f, 2.5, 1.2, 0.06, 0, 2.3, 0);
    move(0, 0);
  };
  const wires: number[] = [];
  const line = (us: number[], z: (u: number) => number) => us.forEach((u, i) => {
    const c = z(u);
    box(0x6d5648, 0.2, 9.4, 0.2, at(u), 4.7, c);
    for (const y of [8.3, 9]) box(0x5a463b, 0.1, 0.1, 1.9, at(u), y, c);
    if (!i) return;
    const p = us[i - 1];
    for (const y of [8.36, 9.06]) for (const off of [-0.85, 0.85]) for (let k = 0; k < 8; k++) for (const t of [k / 8, (k + 1) / 8]) wires.push(at(p + (u - p) * t), y - 2.6 * t * (1 - t), z(p) + (c - z(p)) * t + off);
  });

  /** Paving slabs laid in rows */
  const slabTexture = () => {
    const slabs = document.createElement("canvas");
    slabs.width = slabs.height = 256;
    const pen = slabs.getContext("2d")!;
    pen.fillStyle = isEvening ? "#5a5560" : "#c0b39d";
    pen.fillRect(0, 0, 256, 256);
    for (let r = 0; r < 8; r++) {
      for (let k = 0; k < 4; k++) {
        pen.fillStyle = `rgba(${rnd() < 0.5 ? "90,70,50" : "255,245,225"},${rnd() * 0.16})`;
        pen.fillRect(k * 64 + (r % 2) * 32, r * 32, 62, 30);
        pen.fillStyle = "rgba(70,58,46,0.3)";
        pen.fillRect(k * 64 + (r % 2) * 32 - 2, r * 32, 2, 32);
      }
      pen.fillStyle = "rgba(70,58,46,0.3)";
      pen.fillRect(0, r * 32 + 30, 256, 2);
    }
    const slabMap = canvasTexture(slabs);
    slabMap.wrapS = slabMap.wrapT = THREE.RepeatWrapping;
    slabMap.repeat.set(0.5, 0.5);
    slabMap.colorSpace = THREE.SRGBColorSpace;
    slabMap.anisotropy = 8;
    return slabMap;
  };

  /** Joins everything into the group. With `piece`, in lengths of the road, so those out of view are skipped. */
  const finish = (group: THREE.Group, piece = Infinity) => {
    const signMat = isEvening
      ? new THREE.MeshBasicMaterial({ map: sheet.texture, color: 0xd8d2c8 })
      : new THREE.MeshStandardMaterial({ map: sheet.texture, roughness: 0.7 });
    const show = (parts: THREE.BufferGeometry[], material: THREE.Material, shadow: boolean) => {
      const lengths = new Map<number, THREE.BufferGeometry[]>();
      parts.forEach((g) => {
        // parts differ in whether they carry a picture position; only colours are needed here
        if (material !== signMat) g.deleteAttribute("uv");
        const key = Number.isFinite(piece) ? Math.floor(g.getAttribute("position").getX(0) / piece) : 0;
        const list = lengths.get(key);
        if (list) list.push(g);
        else lengths.set(key, [g]);
      });
      lengths.forEach((list) => {
        const mesh = new THREE.Mesh(mergeTinted(list), material);
        mesh.castShadow = mesh.receiveShadow = shadow;
        group.add(mesh);
      });
    };
    show(solid, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }), true);
    show(lit, new THREE.MeshBasicMaterial({ vertexColors: true }), false);
    show(signs, signMat, false);
    if (wires.length) {
      const wireGeo = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(wires, 3));
      group.add(new THREE.LineSegments(wireGeo, new THREE.LineBasicMaterial({ color: 0x24262a })));
    }
    group.userData.sheet = sheet.used;
  };

  return { solid, lit, rnd, put, box, pole, sign, move, building, wall, plot, shrub, median, mast, kerb, zebra, guard, nameplate, line, slabs: slabTexture, finish };
}
