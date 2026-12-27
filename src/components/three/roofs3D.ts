import * as THREE from "three";
import { SANKUL_TOP } from "./sankulFront3D";
import { mergeTinted, tinted } from "./batch3D";
import { box, type FacadeMaterials } from "./facade3D";
import { seededRandom } from "./environment3D";
import { canvasTexture } from "./textureStore";

/** Pale broken-china mosaic, the usual finish of a terrace in Gujarat. */
export function createTerraceMaterial(isEvening: boolean): THREE.MeshStandardMaterial {
  const S = 512;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  const rnd = seededRandom(818);
  g.fillStyle = "#a89a8a";
  g.fillRect(0, 0, S, S);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const v = 214 + rnd() * 34;
      const px = x * 16 + rnd() * 3;
      const py = y * 16 + rnd() * 3;
      g.fillStyle = `rgb(${v},${v - 5},${v - 15})`;
      g.beginPath();
      g.moveTo(px + rnd() * 3, py);
      g.lineTo(px + 13, py + rnd() * 4);
      g.lineTo(px + 14 - rnd() * 3, py + 13);
      g.lineTo(px, py + 14 - rnd() * 4);
      g.fill();
    }
  }
  const t = canvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map: t, color: isEvening ? 0xb0a4a4 : 0xffffff, roughness: 0.75 });
}

const fittings = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });

function fitting(parent: THREE.Object3D, parts: THREE.BufferGeometry[], x: number, y: number, z: number, rotY = 0) {
  const m = new THREE.Mesh(mergeTinted(parts), fittings());
  m.position.set(x, y, z);
  m.rotation.y = rotY;
  parent.add(m);
}

/** Flat terrace floor. */
function terrace(g: THREE.Object3D, mat: THREE.Material, w: number, d: number, x: number, y: number, z: number) {
  const geo = new THREE.PlaneGeometry(w, d);
  const uv = geo.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / 4, (uv.getY(i) * d) / 4);
  const m = new THREE.Mesh(geo, mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  g.add(m);
}

/** Low wall with a coping round a roof. `open` leaves out a side: n, s, e or w. */
function parapet(g: THREE.Object3D, m: FacadeMaterials, w: number, d: number, x: number, y: number, z: number, h = 0.75, open = "") {
  const t = 0.3;
  const sides: Array<[string, number, number, number, number]> = [
    ["s", w, t, 0, d / 2 - t / 2],
    ["n", w, t, 0, -d / 2 + t / 2],
    ["e", t, d - t * 2, w / 2 - t / 2, 0],
    ["w", t, d - t * 2, -w / 2 + t / 2, 0],
  ];
  sides.forEach(([name, sw, sd, sx, sz]) => {
    if (open.includes(name)) return;
    box(g, m.stone, sw, h, sd, x + sx, y + h / 2, z + sz);
    box(g, m.trim, sw + (sw > sd ? 0.16 : 0.16), 0.13, sd + (sw > sd ? 0.16 : 0), x + sx, y + h + 0.06, z + sz);
  });
}

function tanks(g: THREE.Object3D, x: number, y: number, z: number, count: number, rotY = 0) {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < count; i++) {
    const at = (i - (count - 1) / 2) * 1.9;
    parts.push(
      tinted(new THREE.BoxGeometry(1.7, 0.45, 1.7).translate(at, 0.22, 0), 0xb9a797),
      tinted(new THREE.CylinderGeometry(0.72, 0.76, 1.5, 18).translate(at, 1.2, 0), 0x23262a),
      tinted(new THREE.CylinderGeometry(0.3, 0.72, 0.28, 18).translate(at, 2.09, 0), 0x2d3136),
      tinted(new THREE.CylinderGeometry(0.26, 0.26, 0.1, 14).translate(at, 2.27, 0), 0x15171a)
    );
    for (const h of [0.8, 1.2, 1.6]) parts.push(tinted(new THREE.CylinderGeometry(0.775, 0.775, 0.06, 18).translate(at, h, 0), 0x30353b));
  }
  parts.push(tinted(new THREE.CylinderGeometry(0.05, 0.05, count * 1.9, 6).rotateZ(Math.PI / 2).translate(0, 0.56, 0.98), 0xd6d9dc));
  fitting(g, parts, x, y, z, rotY);
}

/** Solar water heater: sloping tubes under a long insulated tank. */
function solarHeaters(g: THREE.Object3D, x: number, y: number, z: number, count: number, rotY = 0) {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < count; i++) {
    const at = (i - (count - 1) / 2) * 2.7;
    parts.push(tinted(new THREE.CylinderGeometry(0.27, 0.27, 2.2, 14).rotateZ(Math.PI / 2).translate(at, 1.35, -0.75), 0xe3e6e8));
    parts.push(tinted(new THREE.BoxGeometry(2, 0.05, 1.75).rotateX(0.62).translate(at, 0.72, 0.12), 0x1d2a3f));
    for (let k = 0; k < 8; k++) parts.push(tinted(new THREE.CylinderGeometry(0.045, 0.045, 1.78, 6).rotateX(Math.PI / 2 + 0.62).translate(at - 0.87 + k * 0.25, 0.79, 0.12), 0x35507c));
    for (const s of [-0.95, 0.95]) parts.push(tinted(new THREE.BoxGeometry(0.06, 1.2, 0.06).translate(at + s, 0.6, -0.75), 0x9aa1a6));
  }
  fitting(g, parts, x, y, z, rotY);
}

function solarPanels(g: THREE.Object3D, x: number, y: number, z: number, rows: number, cols: number, rotY = 0) {
  const parts: THREE.BufferGeometry[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const px = (c - (cols - 1) / 2) * 1.12;
      const pz = (r - (rows - 1) / 2) * 2.3;
      const lay = (geo: THREE.BufferGeometry) => geo.rotateX(0.3).translate(px, 0.75, pz);
      parts.push(tinted(lay(new THREE.BoxGeometry(1.06, 0.04, 1.86)), 0xc4cad0));
      parts.push(tinted(lay(new THREE.BoxGeometry(0.99, 0.05, 1.79).translate(0, 0.004, 0)), 0x18243d));
      for (const f of [-0.6, 0, 0.6]) parts.push(tinted(lay(new THREE.BoxGeometry(0.99, 0.008, 0.02).translate(0, 0.032, f)), 0x5a6a86));
      parts.push(tinted(new THREE.BoxGeometry(0.05, 0.95, 0.05).translate(px, 0.5, pz - 0.75), 0x9aa1a6));
      parts.push(tinted(new THREE.BoxGeometry(0.05, 0.45, 0.05).translate(px, 0.23, pz + 0.75), 0x9aa1a6));
    }
  }
  fitting(g, parts, x, y, z, rotY);
}

function coolers(g: THREE.Object3D, x: number, y: number, z: number, count: number, gap = 1.7, rotY = 0) {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < count; i++) {
    const at = (i - (count - 1) / 2) * gap;
    parts.push(
      tinted(new THREE.BoxGeometry(1.15, 0.12, 0.5).translate(at, 0.06, 0), 0x8b8f92),
      tinted(new THREE.BoxGeometry(1.05, 0.9, 0.42).translate(at, 0.57, 0), 0xe6e6e0),
      tinted(new THREE.CylinderGeometry(0.35, 0.35, 0.03, 18).rotateX(Math.PI / 2).translate(at - 0.12, 0.58, 0.215), 0x3b4044),
      tinted(new THREE.TorusGeometry(0.35, 0.02, 5, 18).translate(at - 0.12, 0.58, 0.235), 0xcfd2d2)
    );
    for (let k = 0; k < 3; k++) parts.push(tinted(new THREE.BoxGeometry(0.68, 0.025, 0.02).rotateZ((k * Math.PI) / 3).translate(at - 0.12, 0.58, 0.24), 0xb9bcbc));
  }
  fitting(g, parts, x, y, z, rotY);
}

/** Room over the stairs where they reach the roof. */
function stairRoom(g: THREE.Object3D, m: FacadeMaterials, x: number, y: number, z: number, rotY = 0) {
  const room = new THREE.Group();
  room.position.set(x, y, z);
  room.rotation.y = rotY;
  box(room, m.stone, 3.6, 2.5, 3, 0, 1.25, 0);
  box(room, m.trim, 4.1, 0.22, 3.6, 0, 2.6, 0.1);
  box(room, m.wood, 1.1, 2, 0.08, 0, 1.02, 1.53);
  for (const s of [-1, 1]) box(room, m.trim, 0.14, 2.1, 0.16, s * 0.62, 1.05, 1.53);
  box(room, m.trim, 1.4, 0.14, 0.18, 0, 2.12, 1.53);
  g.add(room);
}

const win = (g: THREE.Object3D, m: FacadeMaterials, along: "x" | "z", x: number, y: number, z: number, w = 1.8, h = 1.4) =>
  along === "x" ? box(g, m.opening, w, h, 0.25, x, y, z) : box(g, m.opening, 0.25, h, w, x, y, z);

/** Windows, floor bands and terrace for Akshar Brahm Sankul (width along x, depth along z). */
export function finishSankul(g: THREE.Group, m: FacadeMaterials, roof: THREE.Material, width: number, depth: number): void {
  const back = -depth / 2 - 0.08;
  const wingW = width * 0.44;
  const wingD = depth * 0.72;
  const wx = width * 0.22;
  const wz = -depth / 2 - wingD / 2 + 0.5;
  const left = wx - wingW / 2;
  // Rear of the main block, beside the wing
  for (let x = -width / 2 + 3; x < left - 1.6; x += 4.2) for (const y of [1.85, 5.0, 7.8, 10.5]) win(g, m, "x", x, y, back);
  for (const z of [-5.6, 5.6]) {
    win(g, m, "z", -width / 2 - 0.08, 1.85, z);
    win(g, m, "z", -width / 2 - 0.08, 5.0, z);
  }
  for (const z of [-5.2, 0, 5.2]) {
    win(g, m, "z", width / 2 + 0.08, 1.85, z);
    win(g, m, "z", width / 2 + 0.08, 5.0, z);
  }
  // Rear wing: three free sides
  for (const y of [3.9, 6.2, 8.75]) box(g, m.trim, wingW + 0.5, 0.28, wingD + 0.2, wx, y, wz - 0.15);
  box(g, m.trim, wingW + 0.36, 0.7, wingD + 0.1, wx, 0.35, wz - 0.12);
  box(g, m.trim, wingW + 0.8, 0.4, wingD + 0.2, wx, SANKUL_TOP - 0.05, wz - 0.3);
  for (const y of [1.85, 5.0, 7.8, 10.5]) {
    for (let k = 0; k < 5; k++) win(g, m, "x", wx + (k - 2) * 4.1, y, wz - wingD / 2 - 0.08);
    for (const z of [-3.6, 0.4]) {
      win(g, m, "z", wx - wingW / 2 - 0.08, y, wz + z);
      win(g, m, "z", wx + wingW / 2 + 0.08, y, wz + z);
    }
  }
  for (const s of [-1, 1]) box(g, m.trim, 0.7, 9, 0.7, wx + s * (wingW / 2 - 0.25), 4.5, wz - wingD / 2 + 0.25);

  terrace(g, roof, width + 1.3, depth + 1.3, 0, SANKUL_TOP + 0.17, 0);
  parapet(g, m, width + 1.7, depth + 1.7, 0, SANKUL_TOP + 0.15, 0);
  const wingBack = wz - 0.7;
  terrace(g, roof, wingW + 0.4, wingD - 1.2, wx, SANKUL_TOP + 0.17, wingBack);
  parapet(g, m, wingW + 0.7, wingD - 0.9, wx, SANKUL_TOP + 0.15, wingBack, 0.75, "s");
  stairRoom(g, m, 0, SANKUL_TOP + 0.16, -4.6);
  tanks(g, wx + 6.4, SANKUL_TOP + 0.17, wz - 2.6, 3);
  solarHeaters(g, wx - 4, SANKUL_TOP + 0.17, wz - 2.4, 4);
  solarPanels(g, 9.6, SANKUL_TOP + 0.17, 1.6, 2, 7);
  coolers(g, -9.4, SANKUL_TOP + 0.17, -6.6, 5);
}

/** Terrace for the Sant Ashram's four wings, and windows on its inner court. */
export function finishAshram(g: THREE.Group, m: FacadeMaterials, roof: THREE.Material, outer: number, hole: number): void {
  const y = 7.02;
  const t = (outer - hole) / 2;
  const mid = (outer - t) / 2;
  for (const s of [-1, 1]) {
    terrace(g, roof, outer, t, 0, y, s * mid);
    terrace(g, roof, t, hole, s * mid, y, 0);
  }
  parapet(g, m, outer + 0.5, outer + 0.5, 0, y - 0.02, 0, 0.7);
  parapet(g, m, hole + 0.7, hole + 0.7, 0, y - 0.02, 0, 0.7);
  for (const s of [-1, 1]) {
    for (const a of [-4.6, 0, 4.6]) {
      win(g, m, "z", s * (hole / 2 - 0.08), 4.9, a, 1.6);
      win(g, m, "x", a, 4.9, s * (hole / 2 - 0.08), 1.6);
      win(g, m, "z", s * (hole / 2 - 0.08), 1.8, a, 1.6);
      if (a) win(g, m, "x", a, 1.8, s * (hole / 2 - 0.08), 1.6);
    }
  }
  stairRoom(g, m, -mid, y, 1, Math.PI / 2);
  tanks(g, 6, y, -mid - 1.4, 2);
  solarHeaters(g, -3.6, y, -mid - 1.2, 4);
  solarPanels(g, mid, y, 0, 3, 5);
}

/** Terrace, cooling units and stair room behind the Sabhagruh parapet. */
export function finishSabhagruh(g: THREE.Group, m: FacadeMaterials, roof: THREE.Material): void {
  // White sheet roof with raised seams, a long bank of solar panels at the front and eight vents behind
  const parts: THREE.BufferGeometry[] = [tinted(new THREE.BoxGeometry(81.4, 0.1, 32.7).translate(0, 0, 0), 0xf3f1ec)];
  for (let x = -39; x <= 39.1; x += 2.6) parts.push(tinted(new THREE.BoxGeometry(0.1, 0.1, 32.6).translate(x, 0.08, 0), 0xdedbd3));
  for (const [row, z] of [6.6, 9.4, 12.2].entries()) {
    parts.push(tinted(new THREE.BoxGeometry(64.6, 0.05, 2.36).rotateX(0.17).translate(3, 0.56, z), 0xd4d9dd));
    for (let i = 0; i < 32; i++) parts.push(tinted(new THREE.BoxGeometry(1.9, 0.05, 2.24).rotateX(0.17).translate(3 + (i - 15.5) * 2.01, 0.6, z), (i + row) % 5 ? 0x6d86a3 : 0x7890ab));
    for (let x = -28; x <= 34; x += 6.2) for (const s of [-1, 1]) parts.push(tinted(new THREE.CylinderGeometry(0.05, 0.05, 0.6 - s * 0.17, 6).translate(x, 0.28, z + s * 0.95), 0x9aa0a4));
  }
  for (let i = 0; i < 8; i++) {
    const x = -28 + i * 8.4;
    parts.push(tinted(new THREE.BoxGeometry(6.2, 0.5, 2.5).translate(x, 0.28, -2.6), 0xe6e4de), tinted(new THREE.BoxGeometry(6.5, 0.1, 2.8).translate(x, 0.56, -2.6), 0xc9c8c2));
    for (let k = 0; k < 4; k++) {
      const vx = x + (k - 1.5) * 1.5;
      parts.push(
        tinted(new THREE.CylinderGeometry(0.42, 0.5, 0.45, 14).translate(vx, 0.82, -2.6), 0xb7bbbd),
        tinted(new THREE.SphereGeometry(0.62, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1).translate(vx, 1.04, -2.6), 0x8f979b)
      );
    }
  }
  fitting(g, parts, 0, 12.26, 0);
  stairRoom(g, m, -36.6, 12.2, 9.5);
  coolers(g, -14, 12.36, -10, 8, 2.1);
  coolers(g, 8, 12.36, -10, 8, 2.1);
  tanks(g, 32, 12.36, -10.5, 4);
  // Low roofs in front
  terrace(g, roof, 14.6, 2.4, 6, 4.42, 20.3);
  box(g, m.trim, 15.5, 0.34, 0.5, 6, 4.5, 21.5);
  for (const s of [-1, 1]) box(g, m.trim, 0.5, 0.34, 4.4, 6 + s * 7.5, 4.5, 19.3);
}

/** Windows on the bare sides of the Chhatralay, with parapets and water tanks. */
export function finishChhatralay(g: THREE.Group, m: FacadeMaterials, roof: THREE.Material): void {
  const [ax, az] = [-3, -10.5];
  const [bx, bz] = [12.5, 2];
  for (const y of [2.1, 5.6]) {
    for (let x = -11.5; x <= 5.6; x += 3) win(g, m, "x", x, y, az - 5.83, 1.5);
    for (const z of [-13.5, -10.5, -7.5]) win(g, m, "z", ax - 11.08, y, z, 1.5);
    for (let z = -6.4; z <= 11; z += 3.4) {
      win(g, m, "z", bx + 5.58, y, z, 1.5);
      if (z > -4 && (y > 3 || Math.abs(z - bz) > 3)) win(g, m, "z", bx - 5.58, y, z, 1.5);
    }
    for (const x of [-3, 0, 3]) win(g, m, "x", bx + x, y, bz + 11.08, 1.5);
  }
  for (const x of [-11.5, -8.5, 2.5]) win(g, m, "x", x, 2.1, az + 5.83, 1.5);
  for (const [x, z, w, d] of [[ax, az, 22, 11.5], [bx, bz, 11, 22]]) {
    box(g, m.trim, w + 0.4, 0.24, d + 0.4, x, 4, z);
    box(g, m.trim, w + 0.3, 0.6, d + 0.3, x, 0.3, z);
    terrace(g, roof, w, d, x, 8.42, z);
  }
  parapet(g, m, 22.3, 11.8, ax, 8.4, az, 0.7);
  parapet(g, m, 11.3, 22.3, bx, 8.4, bz, 0.7);
  tanks(g, 5.4, 8.42, az, 1);
  tanks(g, bx, 8.42, 11, 2);
}
