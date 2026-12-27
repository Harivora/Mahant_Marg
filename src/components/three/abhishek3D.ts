import * as THREE from "three";
import { marigold } from "./joinery3D";
import { woodenDoor } from "./nilkanthHall3D";
import { canvasTexture } from "./textureStore";

/**
 * The way in to the Abhishek Mandap, in the west wall of the Mandir's lower storey: two carved teak doors in
 * stone frames with the name board between them. What is behind the doors is in nilkanthHall3D.ts.
 * The wall is at z = 0 and looks out along +z.
 */
const HALF = 3.3;
/** Top of the doorway, the underside of the storey above. */
export const MANDAP_TOP = 3.5;
/** Middle of the doorway along the Mandir's west wall, in the Mandir's own measure. */
export const MANDAP_Z = 4.5;

/** The space the doorway needs out of the lower storey: corners along the wall x = `wall`. */
export const mandapRecess = (wall: number): Array<[number, number]> =>
  [[HALF, 0], [HALF, 0.8], [-HALF, 0.8], [-HALF, 0]].map(([along, inward]) => [wall + inward, MANDAP_Z + along]);
/** A place before the doors as a place in the Mandir: x, z. */
export const inMandap = (x: number, z: number): [number, number] => [-20 - z, MANDAP_Z + x];

function nameBoard(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 768;
  c.height = 448;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fbf8f1";
  g.fillRect(0, 0, 768, 448);
  g.strokeStyle = "#d8cfc0";
  g.lineWidth = 8;
  g.strokeRect(4, 4, 760, 440);
  // Orange outline of the Mandir over the name
  g.strokeStyle = "#d9560a";
  g.lineWidth = 11;
  g.lineJoin = "round";
  g.beginPath();
  g.moveTo(214, 182);
  g.lineTo(300, 128);
  g.lineTo(334, 146);
  g.lineTo(384, 58);
  g.lineTo(434, 146);
  g.lineTo(468, 128);
  g.lineTo(554, 182);
  g.stroke();
  g.fillStyle = "#b23c08";
  g.textAlign = "center";
  g.font = "700 100px 'Noto Sans Gujarati', 'Nirmala UI', 'Gujarati Sangam MN', sans-serif";
  g.fillText("અભિષેક મંડપ", 384, 336, 700);
  const t = canvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export interface MandapMaterials {
  stone: THREE.Material;
  trim: THREE.Material;
  marble: THREE.Material;
}

export function createAbhishekDoor3D({ stone, trim, marble }: MandapMaterials): THREE.Group {
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };
  const box = (mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z);

  box(stone, HALF * 2, MANDAP_TOP, 0.4, 0, MANDAP_TOP / 2, -0.24);
  box(trim, HALF * 2, 0.34, 0.5, 0, 0.17, -0.1);
  const teak = woodenDoor();
  const wood = new THREE.MeshStandardMaterial({ map: teak, bumpMap: teak, bumpScale: 3, roughness: 0.5 });
  const lit = new THREE.MeshStandardMaterial({ color: 0xffe2a6, emissive: 0xffc870, emissiveIntensity: 0.9 });
  const boss = new THREE.CylinderGeometry(0.075, 0.095, 0.05, 12).rotateX(Math.PI / 2);
  for (const x of [-1.86, 1.86]) {
    add(new THREE.PlaneGeometry(1.52, 2.5), wood, x, 1.6, 0.03);
    // Stepped stone frame, a carved lintel with bosses, a lamp under the eave, and a marble sill
    for (const [grow, deep] of [[0, 0.2], [0.17, 0.12]]) {
      for (const s of [-1, 1]) box(grow ? trim : stone, 0.17, 2.66 + grow, deep, x + s * (0.845 + grow), 1.49 + grow / 2, 0.02 + deep / 2);
      box(grow ? trim : stone, 1.86 + grow * 2, 0.16, deep, x, 2.93 + grow * 0.98, 0.02 + deep / 2);
    }
    for (let i = 0; i < 7; i++) add(boss, trim, x - 0.75 + i * 0.25, 2.935, 0.24);
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) add(boss, trim, x + s * 0.845, 0.5 + i * 0.28, 0.235);
    box(stone, 2.3, 0.09, 0.62, x, 3.24, 0.26);
    box(trim, 2.42, 0.06, 0.7, x, 3.31, 0.28);
    box(lit, 1.5, 0.03, 0.07, x, 3.18, 0.4);
    for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.05, 0.13, 0.26, 8), trim, x + s * 1.02, 3.08, 0.2);
    box(marble, 1.9, 0.2, 0.5, x, 0.27, 0.26);
    box(marble, 2.1, 0.17, 0.44, x, 0.085, 0.7);
  }
  // Carved half-pillars at both ends and beside the board
  const post = new THREE.LatheGeometry([[0.2, 0], [0.2, 0.14], [0.14, 0.22], [0.17, 0.44], [0.12, 0.58], [0.115, 1.9], [0.17, 2.02], [0.12, 2.12], [0.21, 2.36], [0.21, 2.44]].map(([r, y]) => new THREE.Vector2(r, y)), 14);
  for (const x of [-0.6, 0.6, -3.1, 3.1]) {
    box(trim, 0.42, 0.5, 0.3, x, 0.42, 0.1);
    add(post, stone, x, 0.66, 0.1);
    box(trim, 0.44, 0.16, 0.36, x, 3.18, 0.1);
  }
  // Panel with a border of bosses, and the name board on it
  box(trim, 0.86, 1.1, 0.06, 0, 1.05, 0.0);
  for (let i = 0; i < 5; i++) for (const y of [0.58, 1.52]) add(boss, stone, -0.32 + i * 0.16, y, 0.05);
  add(new THREE.PlaneGeometry(1.02, 0.595), new THREE.MeshStandardMaterial({ map: nameBoard(), roughness: 0.4, emissive: 0xffffff, emissiveIntensity: 0.05 }), 0, 2.18, 0.345);
  box(marble, 1.06, 0.635, 0.05, 0, 2.18, 0.315);
  for (const s of [-1, 1]) box(trim, 0.05, 0.05, 0.34, s * 0.4, 2.36, 0.16);
  // Marigolds over both doors
  const flowers = [0xf28c1a, 0xf6c22d].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.85 }));
  for (const x of [-1.86, 1.86]) for (let k = 0; k < 2; k++) for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    add(marigold(0.042, 0xffffff, 0, 0, 0, i + k), flowers[(i >> 1) % 2], x - 0.84 + (k + t) * 0.84, 3.1 - Math.sin(t * Math.PI) * 0.15, 0.5);
  }
  return g;
}
