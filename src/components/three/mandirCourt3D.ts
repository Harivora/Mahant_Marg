import * as THREE from "three";
import { instances, mergeTinted, tinted, type Placement3D } from "./batch3D";
import { leafMaterial } from "./foliage3D";
import {
  apronTexture, carvedStoneMaps, champoTree, clippedBush, graniteTexture, groundSheet, hedgeBlock, jaliTexture, LEAF, pinkLampGeometry,
  plain, tiledPanel,
} from "./gardenKit3D";
import { courses, domeGeometry, Masonry, moved, ngon, rect, turned, type P2, type Ring } from "./mandir3D";
import { SignSheet, type SignSpec } from "./signs3D";
import { CLOTH, coarser, loadStoneFigures } from "./stoneFigures3D";
import { buildGlowSprites } from "./vfx3D";
import { canvasTexture } from "./textureStore";

/**
 * What stands round the Mandir, from photographs taken there: the Charanarvind between two tall carved
 * pillars before the grand steps, an elephant in a stepped flower bed at each front corner, the pink stone
 * lamps, the clipped trees and hedges, the shoe house on the west side and the red granite round it all.
 * Everything is in the Mandir's own space: +z is its front, -x the side of the Sankul.
 */

/** Middle of the Charanarvind, on the line of the grand steps. */
export const CHARAN = { x: 0, z: 30.2, r: 2.6 };
export const SHOE_HOUSE = { x: -27.5, z: -2.2, half: 2.25 };

export interface CourtMaterials {
  stone: THREE.Material;
  trim: THREE.Material;
  marble: THREE.Material;
  gold: THREE.Material;
  steel: THREE.Material;
}

/** Collects the pieces of a garden so that all of it is drawn in a few calls. */
export class Garden {
  readonly stone = new Masonry();
  readonly granite = new THREE.MeshStandardMaterial({ map: graniteTexture(), roughness: 0.55, envMapIntensity: 0.45 });
  private readonly paint: THREE.BufferGeometry[] = [];
  private readonly leaves: THREE.BufferGeometry[] = [];
  private readonly lamps: Placement3D[] = [];
  private readonly glass: THREE.BufferGeometry[] = [];
  private readonly glow: THREE.Vector3[] = [];
  private readonly signs: THREE.BufferGeometry[] = [];
  private readonly sheet = new SignSheet(2048);
  private readonly shapes = new Map<string, THREE.BufferGeometry>();

  /** `bounce` is the light thrown back by the pale floor onto a front that stands in its own shade. */
  constructor(private readonly isEvening: boolean, private readonly bounce = 0) {}

  /** A painted piece in one flat colour. */
  put(geo: THREE.BufferGeometry, color: number, x = 0, y = 0, z = 0, turn = 0): void {
    const g = tinted(geo, color);
    if (turn) g.rotateY(turn);
    this.paint.push(g.translate(x, y, z));
  }
  /** A piece that already carries its colours. */
  raw(geo: THREE.BufferGeometry): void {
    this.paint.push(geo);
  }
  box(color: number, w: number, h: number, d: number, x: number, y: number, z: number, turn = 0): void {
    this.put(new THREE.BoxGeometry(w, h, d), color, x, y, z, turn);
  }
  /** A straight bar between two points. */
  bar(color: number, r: number, a: [number, number, number], b: [number, number, number], sides = 7): void {
    const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
    const g = new THREE.CylinderGeometry(r, r, p.distanceTo(q), sides);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize()));
    this.put(g, color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  }
  /** A plant; `key` lets plants of one shape share the work of making it. */
  grow(key: string, make: () => THREE.BufferGeometry, x: number, y: number, z: number, turn = 0, scale = 1): void {
    let shape = this.shapes.get(key);
    if (!shape) this.shapes.set(key, (shape = make()));
    this.leaves.push(shape.clone().scale(scale, scale, scale).rotateY(turn).translate(x, y, z));
  }
  /** A straight clipped hedge. */
  leavesBlock(w: number, h: number, d: number, color: keyof typeof LEAF, seed: number, x: number, y: number, z: number): void {
    this.leaves.push(hedgeBlock(w, h, d, LEAF[color], seed, 0.2).translate(x, y, z));
  }
  lamp(x: number, y: number, z: number, scale = 1): void {
    this.lamps.push({ x, y, z, scale, rotY: (x * 7 + z * 3) % 1 });
    this.glow.push(new THREE.Vector3(x, y + 1.05 * scale, z));
  }
  /** Something that shines after dark. */
  light(geo: THREE.BufferGeometry, x: number, y: number, z: number, halo = true): void {
    this.glass.push(tinted(geo, 0xffffff).translate(x, y, z));
    if (halo) this.glow.push(new THREE.Vector3(x, y, z));
  }
  sign(spec: SignSpec, x: number, y: number, z: number, turn = 0, density = 4): void {
    this.signs.push(this.sheet.panel(spec, density).rotateY(turn).translate(x, y, z));
  }

  /** Low planter of polished granite with earth inside; y of the earth is `h`. */
  planter(outline: P2[], h: number, coping = 0.3): void {
    this.stone.add(this.granite, courses(outline, [[0.06, 0], [0.06, 0.12], [0, 0.16], [0, h - 0.14], [0.06, h - 0.1], [0.06, h]]));
    const soil = groundSheet(moved(outline, -coping), 1);
    this.leaves.push(plain(tinted(soil, 0x7a5539)).translate(0, h + 0.012, 0));
  }
  /** Flat-topped tree clipped into a wide round table with a smaller one on it. */
  mushroom(x: number, z: number, scale = 1, box = true): void {
    if (box) this.planter(rect(x - 0.75, x + 0.75, z - 0.75, z + 0.75), 0.62, 0.22);
    const y = box ? 0.6 : 0.08;
    const trunk = turned([[0.15, 0], [0.11, 0.3], [0.09, 1.3], [0.12, 1.6]], 8).scale(scale, scale, scale);
    this.leaves.push(plain(tinted(trunk, 0x6e5a48)).translate(x, y, z));
    this.grow("mushroom", () => {
      const low = clippedBush([[0.12, 1.05], [0.95, 1.1], [1.28, 1.32], [1.3, 1.52], [1.05, 1.76], [0.5, 1.86], [0.05, 1.88]], LEAF.deep, 51, 0.2);
      const high = clippedBush([[0.1, 1.92], [0.55, 1.98], [0.72, 2.16], [0.62, 2.38], [0.3, 2.52], [0.02, 2.54]], LEAF.deep, 52, 0.18);
      return mergeTinted([low, high]);
    }, x, y, z, x, scale);
  }

  build(name: string): THREE.Group {
    const g = new THREE.Group();
    g.name = name;
    this.stone.build(g);
    const still = (geos: THREE.BufferGeometry[], mat: THREE.Material) => {
      if (geos.length) g.add(new THREE.Mesh(mergeTinted(geos), mat));
    };
    const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.48, metalness: 0.06 });
    if (this.bounce) {
      paint.emissive.set(0xffffff);
      paint.emissiveIntensity = this.bounce;
      paint.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n\ttotalEmissiveRadiance *= vColor.rgb;");
      };
      paint.customProgramCacheKey = () => "bouncePaint";
    }
    still(this.paint, paint);
    still(this.leaves, leafMaterial({ vertexColors: true, color: this.isEvening ? 0x9fb0a4 : 0xffffff }));
    if (this.signs.length) still(this.signs, new THREE.MeshStandardMaterial({ map: this.sheet.texture, roughness: 0.6, emissive: 0xffffff, emissiveMap: this.sheet.texture, emissiveIntensity: this.isEvening ? 0.35 : 0.05 }));
    const shine = this.isEvening ? new THREE.MeshBasicMaterial({ color: 0xfff0c8 }) : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 });
    still(this.glass, shine);
    if (this.lamps.length) {
      const { body, globe } = pinkLampGeometry();
      g.add(instances(body, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), this.lamps), instances(globe, shine, this.lamps));
    }
    if (this.isEvening && this.glow.length) g.add(buildGlowSprites(this.glow, "255,222,160", 1.7, 0.8));
    this.shapes.forEach((s) => s.dispose());
    return g;
  }
}

/** The marks of Bhagwan's feet, in gold, laid out like the ones before the Mandir: heels at the top. */
function solesTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fffaf6";
  g.fillRect(0, 0, 1024, 1024);
  g.strokeStyle = g.fillStyle = "#a8700c";
  g.lineWidth = 12;
  g.lineJoin = g.lineCap = "round";
  // Metres of the sculpted feet to the picture
  const at = (x: number, z: number): [number, number] => [((x + 0.7) / 1.4) * 1024, ((z + 0.7) / 1.4) * 1024];
  const path = (x: number, z: number, pts: Array<[number, number]>, close = true, fill = false) => {
    const [px, py] = at(x, z);
    g.beginPath();
    pts.forEach(([a, b], i) => (i ? g.lineTo(px + a, py + b) : g.moveTo(px + a, py + b)));
    if (close) g.closePath();
    if (fill) g.fill();
    else g.stroke();
  };
  const ring = (x: number, z: number, r: number, fill = false) => {
    const [px, py] = at(x, z);
    g.beginPath();
    g.arc(px, py, r, 0, Math.PI * 2);
    if (fill) g.fill();
    else g.stroke();
  };
  const flower = (x: number, z: number, r: number, n: number) => {
    const [px, py] = at(x, z);
    for (let i = 0; i < n; i++) {
      g.beginPath();
      const a = (i / n) * Math.PI * 2;
      g.ellipse(px + Math.cos(a) * r * 0.6, py + Math.sin(a) * r * 0.6, r * 0.42, r * 0.2, a, 0, Math.PI * 2);
      g.stroke();
    }
    ring(x, z, r * 0.2, true);
  };
  // Foot on the left of the picture: ashtakon, swastik, urdhvarekha, vajra, ankush, lotus, flag, jambu, jav
  path(-0.2, -0.46, [[-34, -34], [34, -34], [34, 34], [-34, 34]]);
  path(-0.2, -0.46, [[0, -48], [48, 0], [0, 48], [-48, 0]]);
  path(-0.21, -0.27, [[-26, -26], [-26, 0], [26, 0], [26, 26]], false);
  path(-0.21, -0.27, [[26, -26], [0, -26], [0, 26], [-26, 26]], false);
  path(-0.26, -0.02, [[0, -86], [8, 96]], false);
  path(-0.33, 0.0, [[-14, -34], [14, -34], [0, -8], [14, 18], [-14, 18], [0, -8]]);
  path(-0.17, 0.03, [[0, 40], [0, -34], [20, -26], [22, -8]], false);
  flower(-0.36, 0.24, 44, 8);
  path(-0.2, 0.22, [[-22, 40], [-22, -40], [26, -26], [-22, -10]], false);
  ring(-0.13, 0.36, 17);
  path(-0.12, 0.53, [[0, -26], [14, 0], [0, 26], [-14, 0]], true, true);
  // Foot on the right: fish, trikon, dhanush, gopad, vyom, half moon, kalash
  for (const s of [-1, 1]) {
    const [px, py] = at(0.2, -0.46);
    g.beginPath();
    g.ellipse(px, py + s * 14, 48, 32, 0, s > 0 ? Math.PI * 1.08 : Math.PI * 0.08, s > 0 ? Math.PI * 1.92 : Math.PI * 0.92);
    g.stroke();
  }
  path(0.2, -0.46, [[44, -4], [66, -20], [66, 20], [44, 4]]);
  ring(0.17, -0.465, 5, true);
  path(0.21, -0.27, [[0, -32], [32, 24], [-32, 24]]);
  {
    const [px, py] = at(0.25, -0.1);
    g.beginPath();
    g.arc(px, py + 22, 46, Math.PI * 1.1, Math.PI * 1.9);
    g.closePath();
    g.stroke();
  }
  path(0.2, 0.06, [[-20, 26], [-14, -24], [0, 4], [14, -24], [20, 26]]);
  ring(0.33, 0.07, 28);
  ring(0.33, 0.07, 13);
  {
    const [px, py] = at(0.36, 0.25);
    g.beginPath();
    g.arc(px, py, 34, 0.1, Math.PI - 0.1);
    g.quadraticCurveTo(px, py + 26, px + 34, py + 4);
    g.fill();
  }
  path(0.19, 0.25, [[-14, -36], [14, -36], [9, -22], [28, 4], [16, 34], [-16, 34], [-28, 4], [-9, -22]]);
  // The tilak on His right toe
  path(0.13, 0.55, [[0, -34], [13, 4], [0, 18], [-13, 4]], true, true);
  const t = canvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function charanarvind(k: Garden, group: THREE.Group, gold: THREE.Material): void {
  const { x, z } = CHARAN;
  const m = k.stone;
  const drum = (r: number, rings: Ring[]) => turned(rings.map(([o, y]): Ring => [Math.max(0.001, r + o), y]), 72);
  m.add(k.granite, drum(2.3, [[0.16, 0.08], [0.16, 0.2], [0.04, 0.26], [0.02, 0.62], [0.12, 0.68], [0.12, 0.72], [-0.3, 0.72]]), x, 0, z);
  k.put(drum(2.34, [[0, 0.72], [0, 0.84], [-0.08, 0.9]]), 0xf6ead2, x, 0, z);
  // Gold leaf moulding
  const leafA = new THREE.SphereGeometry(0.075, 7, 5).scale(1, 1.15, 0.55);
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    m.add(gold, leafA, x + Math.sin(a) * 2.35, 0.79, z + Math.cos(a) * 2.35, a);
  }
  const weave = new THREE.MeshStandardMaterial({ map: jaliTexture("diamond", "#eab3a4", "#d8907f"), roughness: 0.6 });
  weave.map!.repeat.set(26, 0.9);
  m.add(weave, new THREE.CylinderGeometry(2.2, 2.24, 0.34, 72, 1, true), x, 1.05, z);
  const swag = new THREE.TorusGeometry(0.25, 0.028, 6, 12, Math.PI).rotateZ(Math.PI).scale(1, 0.72, 1);
  const bud = new THREE.SphereGeometry(0.055, 8, 6).scale(1, 1.4, 0.8);
  for (let i = 0; i < 24; i++) {
    const a = ((i + 0.5) / 24) * Math.PI * 2;
    m.add(gold, swag, x + Math.sin(a) * 2.25, 1.17, z + Math.cos(a) * 2.25, a);
    for (const [d, y] of [[0, 0.98], [Math.PI / 24, 1.14], [Math.PI / 24, 1.04]]) m.add(gold, bud, x + Math.sin(a + d) * 2.26, y, z + Math.cos(a + d) * 2.26, a + d);
  }
  k.put(drum(2.3, [[-0.06, 1.2], [0.02, 1.23], [0.02, 1.3], [-0.12, 1.33]]), 0x6e1f22, x, 0, z);
  // Lotus: glossy pink petals, each with a line inside its edge
  const petal = (r: number, wide: number, tall: number, tilt: number, y: number, a: number, color: number) => {
    const shape = new THREE.SphereGeometry(1, 12, 8);
    const p = shape.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const v = p.getY(i);
      const w = v > 0 ? Math.sqrt(Math.max(0, 1 - v)) * (1 + 0.35 * v) : 1;
      p.setXYZ(i, p.getX(i) * wide * (v > 0 ? w / Math.sqrt(Math.max(0.05, 1 - v * v)) : 1), v * tall, p.getZ(i) * 0.09);
    }
    shape.computeVertexNormals();
    const line = new THREE.TorusGeometry(1, 0.045, 4, 18).scale(wide * 0.62, tall * 0.62, 0.3).translate(0, -tall * 0.03, 0.082);
    for (const [geo, c] of [[shape, color], [line, 0xd98f97]] as const) k.put(geo.rotateX(tilt).translate(0, y, r).rotateY(a), c, x, 0, z);
  };
  for (let i = 0; i < 30; i++) petal(2.3, 0.3, 0.4, 0.95, 1.42, (i / 30) * Math.PI * 2, 0xf2b3ba);
  for (let i = 0; i < 30; i++) petal(2.08, 0.27, 0.33, 0.55, 1.5, ((i + 0.5) / 30) * Math.PI * 2, 0xf8cdd0);
  const bead = new THREE.SphereGeometry(0.05, 7, 5);
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * Math.PI * 2;
    m.add(gold, bead, x + Math.sin(a) * 1.94, 1.6, z + Math.cos(a) * 1.94);
  }
  k.put(drum(1.9, [[0, 1.3], [0, 1.58], [-0.05, 1.62], [-1.899, 1.62]]), 0x74161d, x, 0, z);
  // Lotus bud of gold between the heels
  m.add(gold, turned([[0.02, 0], [0.12, 0.05], [0.15, 0.14], [0.1, 0.24], [0.001, 0.34]], 12), x, 1.62, z - 1.5);
  loadStoneFigures()
    .then(({ feet }) => {
      const [p, uv] = [feet.getAttribute("position"), new Float32Array(feet.getAttribute("position").count * 2)];
      for (let i = 0; i < p.count; i++) uv.set([(p.getX(i) + 0.7) / 1.4, 1 - (p.getZ(i) + 0.7) / 1.4], i * 2);
      const geo = feet.clone();
      geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
      const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: solesTexture(), vertexColors: true, roughness: 0.3 }));
      mesh.position.set(x, 1.6, z);
      mesh.scale.setScalar(2.3);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    })
    .catch((e) => console.warn("Charanarvind did not load", e));
}

/** One of the two carved pillars with a guardian at its foot and a lamp pavilion on top. */
function carvedPillar(k: Garden, mats: CourtMaterials, carved: THREE.Material, dark: THREE.Material, x: number, z: number): void {
  const m = k.stone;
  const { stone, trim } = mats;
  const square = (half: number, rings: Ring[], mat = stone) => m.add(mat, courses(rect(-half, half, -half, half), rings), x, 0, z);
  square(1.25, [[0, 0.08], [0, 0.4], [-0.08, 0.46]]);
  square(1, [[0.1, 0.44], [0.1, 0.62], [0, 0.7], [0, 1.72], [0.08, 1.78], [0.08, 1.92], [-0.04, 2], [-0.04, 2.12], [0.04, 2.18], [0.04, 2.32], [-0.18, 2.44]]);
  for (let f = 0; f < 4; f++) {
    const turn = (f * Math.PI) / 2;
    const face = (geo: THREE.BufferGeometry, mat: THREE.Material, across: number, y: number, out: number) =>
      m.add(mat, geo.rotateY(turn), x + Math.cos(turn) * across + Math.sin(turn) * out, y, z - Math.sin(turn) * across + Math.cos(turn) * out);
    // Strips of carved scrolls on the plinth, small temple fronts on the mouldings
    for (const a of [-0.7, 0, 0.7]) face(tiledPanel(a ? 0.44 : 0.72, 0.9, 1.1), carved, a, 1.21, 1.012);
    for (const a of [-0.35, 0.35]) face(new THREE.BoxGeometry(0.06, 0.98, 0.05), trim, a * 1.25, 1.21, 1.02);
    for (const a of [-0.68, -0.23, 0.23, 0.68]) face(new THREE.CylinderGeometry(0.001, 0.2, 0.26, 4).rotateY(Math.PI / 4).scale(1, 1, 0.35), trim, a, 2.06, 1.0);
    // The tall block: a niche with the guardian in front, pierced panels on the other sides
    for (const a of [-0.62, 0.62]) face(tiledPanel(0.2, 2.5, 1.0), carved, a, 3.85, 0.735);
    if (f) face(tiledPanel(0.86, 2.1, 0.62), dark, 0, 3.8, 0.745);
    face(new THREE.TorusGeometry(0.5, 0.075, 6, 16, Math.PI), trim, 0, 4.72, 0.78);
    face(turned([[0.2, 0], [0.24, 0.08], [0.09, 0.2], [0.001, 0.34]], 8), trim, 0, 5.24, 0.74);
    face(new THREE.BoxGeometry(1.0, 0.16, 0.34), trim, 0, 2.62, 0.84);
    // Bells on chains down the shaft
    face(new THREE.CylinderGeometry(0.02, 0.02, 0.8, 5), trim, 0, 6.9, 0.55);
    face(turned([[0.13, 0], [0.11, 0.08], [0.06, 0.2], [0.001, 0.24]], 8), trim, 0, 6.32, 0.55);
    // Brackets under the first cap
    face(new THREE.BoxGeometry(0.3, 0.34, 0.5).translate(0, 0, 0), trim, 0, 7.62, 0.68);
    face(new THREE.CylinderGeometry(0.16, 0.16, 0.3, 10).rotateZ(Math.PI / 2), trim, 0, 7.5, 0.9);
  }
  square(0.72, [[0, 2.44], [0, 5.2], [0.12, 5.28], [0.12, 5.44], [-0.06, 5.56]]);
  const round = (r: number, rings: Ring[], sides: number, mat = stone) => m.add(mat, courses(ngon(r, sides), rings), x, 0, z);
  round(0.54, [[0.12, 5.54], [0.12, 5.68], [0, 5.78], [0, 7.2], [0.08, 7.26], [0.08, 7.36]], 8);
  square(0.62, [[0, 7.34], [0.06, 7.44], [0.06, 7.7], [0.36, 7.86], [0.36, 8.02], [0, 8.1]]);
  round(0.44, [[0.12, 8.08], [0.12, 8.18], [0, 8.24], [0, 9.02], [0.1, 9.1], [0.1, 9.18]], 16);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    m.add(trim, new THREE.CylinderGeometry(0.045, 0.045, 0.76, 6), x + Math.cos(a) * 0.45, 8.63, z + Math.sin(a) * 0.45);
    m.add(trim, new THREE.SphereGeometry(0.05, 6, 5), x + Math.cos(a) * 0.52, 9.02 - 0.09 * Math.abs(Math.sin(a * 4)), z + Math.sin(a) * 0.52);
  }
  square(0.78, [[-0.2, 9.16], [0, 9.24], [0, 9.42], [-0.06, 9.46]]);
  // Lantern pavilion
  const post = turned([[0.11, 0], [0.11, 0.08], [0.06, 0.13], [0.085, 0.24], [0.055, 0.35], [0.085, 0.46], [0.055, 0.57], [0.085, 0.68], [0.06, 0.8], [0.11, 0.86], [0.11, 0.94]], 8);
  for (const a of [-0.5, 0.5]) for (const b of [-0.5, 0.5]) m.add(stone, post, x + a, 9.46, z + b);
  k.light(new THREE.SphereGeometry(0.29, 16, 12), x, 9.86, z);
  square(0.66, [[0.12, 10.38], [0.18, 10.46], [0.18, 10.54], [-0.04, 10.62], [-0.04, 10.72], [0.02, 10.76], [0.02, 10.82], [-0.2, 10.9], [-0.2, 11], [-0.14, 11.04], [-0.14, 11.1], [-0.36, 11.18], [-0.36, 11.28], [-0.3, 11.32], [-0.3, 11.37], [-0.52, 11.46]]);
  m.add(trim, turned([[0.14, 0], [0.19, 0.1], [0.1, 0.18], [0.12, 0.26], [0.04, 0.34], [0.001, 0.5]], 10), x, 11.44, z);
}

/**
 * The carving on the elephant's cloth, light where the stone stands out: flowers in a lattice between beaded
 * bands, a border of roses along the hem and the front, and an oval seat over the back.
 */
function clothRelief(): { bump: THREE.CanvasTexture; map: THREE.CanvasTexture } {
  const S = 1024;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, S, S);
  // Drawn in metres from the middle of the spine side: x towards the neck, y down to the hem
  const [wide, tall] = [CLOTH.front - CLOTH.back, CLOTH.spine - (CLOTH.hem - 1.9)];
  g.setTransform(S / wide, 0, 0, S / tall, (-CLOTH.back * S) / wide, 0);
  const hemY = tall - 0.06;
  const cloth = () => {
    g.beginPath();
    g.moveTo(-1.98, 0.02);
    g.lineTo(0.36, 0.02);
    g.lineTo(0.38, 0.6);
    g.lineTo(0.52, 1.5);
    g.lineTo(0.52, hemY);
    g.lineTo(-1.98, hemY);
    g.closePath();
  };
  const dot = (x: number, y: number, r: number, color: string) => {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  };
  const flower = (x: number, y: number, r: number, petals: number) => {
    g.fillStyle = "#e6e6e6";
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * Math.PI * 2;
      g.beginPath();
      g.ellipse(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.42, (r * 1.7) / petals, a, 0, Math.PI * 2);
      g.fill();
    }
    dot(x, y, r * 0.3, "#5a5a5a");
    dot(x, y, r * 0.2, "#fff");
  };
  g.save();
  cloth();
  g.fillStyle = "#6e6e6e";
  g.fill();
  g.clip();
  // Lattice of double cords with a flower in every field
  const p = 0.125;
  for (const [w, color] of [[0.036, "#d8d8d8"], [0.009, "#8a8a8a"]] as const) {
    g.strokeStyle = color;
    g.lineWidth = w;
    for (let k = -40; k < 40; k++) for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(k * p * 2, 0);
      g.lineTo(k * p * 2 + s * 3, 3);
      g.stroke();
    }
  }
  for (let i = -20; i < 8; i++) for (let j = 0; j < 22; j++) if ((i + j) % 2 !== 0) flower(i * p, j * p, 0.068, 8);
  // Beaded bands where the cloth gathers
  for (const x of [0.27, -0.28, -0.83, -1.38]) {
    g.fillStyle = "#777";
    g.fillRect(x - 0.085, 0, 0.17, 3);
    g.fillStyle = "#e8e8e8";
    for (const s of [-1, 1]) g.fillRect(x + s * 0.066 - 0.011, 0, 0.022, 3);
    for (let y = 0.03; y < 3; y += 0.062) dot(x, y, 0.027, "#fff");
  }
  // Roses between beads along the hem, and a beaded edge at the neck
  g.fillStyle = "#6a6a6a";
  g.fillRect(-2.2, hemY - 0.36, 3, 0.36);
  g.fillStyle = "#ececec";
  for (const up of [0.35, 0.3, 0.08]) g.fillRect(-2.2, hemY - up, 3, 0.022);
  for (let x = -2.1; x < 0.6; x += 0.2) flower(x, hemY - 0.18, 0.088, 10);
  for (let x = -2.15; x < 0.6; x += 0.06) dot(x, hemY - 0.032, 0.024, "#fff");
  cloth();
  g.strokeStyle = "#ededed";
  g.lineWidth = 0.09;
  g.stroke();
  // The seat: plain, with rings and a row of petals round it
  const oval = (r: number, color: string) => {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(-0.5, 0, 0.74 * r, 0.56 * r, 0, 0, Math.PI * 2);
    g.fill();
  };
  oval(1.2, "#707070");
  for (let i = 0; i <= 30; i++) {
    const a = (i / 30) * Math.PI;
    dot(-0.5 + Math.cos(a) * 0.82, Math.sin(a) * 0.62, 0.036, "#f2f2f2");
  }
  for (const [r, color] of [[1.02, "#fff"], [0.94, "#808080"], [0.9, "#dcdcdc"], [0.72, "#8c8c8c"], [0.69, "#e4e4e4"]] as const) oval(r, color);
  g.restore();

  // The hollows are darker too, as in weathered stone
  const d = document.createElement("canvas");
  d.width = d.height = S;
  const h = d.getContext("2d")!;
  h.fillStyle = "#fff";
  h.fillRect(0, 0, S, S);
  h.globalAlpha = 0.48;
  h.drawImage(c, 0, 0);
  const [bump, map] = [canvasTexture(c), canvasTexture(d)];
  map.colorSpace = THREE.SRGBColorSpace;
  bump.anisotropy = map.anisotropy = 8;
  return { bump, map };
}

/** Elephant in a stepped bed of clipped hedges; `side` is -1 on the Sankul side. */
function elephantBed(k: Garden, side: 1 | -1): { x: number; z: number; y: number; turn: number } {
  const [near, far, z0, z1] = [14.35, 20, 14.6, 22];
  const [x0, x1] = side < 0 ? [-far, -near] : [near, far];
  const h = 0.76;
  k.planter(rect(x0, x1, z0, z1), h, 0.36);
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  // The wall steps out in the middle of the front and at both front corners, where the tall bushes stand
  k.planter(rect(cx - 0.9, cx + 0.9, z1 - 0.3, z1 + 0.42), h + 0.08, 0.2);
  for (const x of [x0 + 0.42, x1 - 0.42]) {
    k.planter(rect(x - 0.78, x + 0.78, z1 - 0.86, z1 + 0.66), h + 0.26, 0.22);
    k.grow("cypress", () => clippedBush([[0.42, 0], [0.62, 0.35], [0.68, 0.8], [0.6, 1.35], [0.42, 1.85], [0.2, 2.2], [0.03, 2.38]], [0.16, 0.36, 0.16], 61, 0.2), x, h + 0.24, z1 - 0.1, x);
  }
  // Red-green border outside, silver-green ring inside
  const [w, d] = [x1 - x0, z1 - z0];
  const rows = (inset: number, thick: number, tall: number, color: "russet" | "silver", seed: number) => {
    const long = d - inset * 2 - thick * 2 - 1.1;
    for (const s of [-1, 1]) {
      k.leavesBlock(thick, tall, long, color, seed, cx + s * (w / 2 - inset - thick / 2), h, z0 + inset + thick + long / 2);
    }
    k.leavesBlock(w - inset * 2, tall, thick, color, seed + 1, cx, h, z0 + inset + thick / 2);
    k.leavesBlock(w - inset * 2 - 1.6, tall, thick, color, seed + 2, cx, h, z1 - inset - thick / 2 - (color === "silver" ? 0.12 : 0));
  };
  rows(0.38, 0.32, 0.26, "russet", 71);
  rows(0.76, 0.4, 0.4, "silver", 74);
  for (const [x, z] of [[x0 + 0.2, z0 + 0.2], [x1 - 0.2, z0 + 0.2], [x0 + 0.2, cz], [x1 - 0.2, cz]]) k.lamp(x, h, z);
  k.lamp(cx, h + 0.08, z1 + 0.16);
  for (const s of [-1, 1]) k.lamp(cx + s * 1.5, h, z1 - 0.2, 0.92);
  return { x: cx, z: cz - 0.25, y: h, turn: -side * 0.24 };
}

/** Tall golden pole: two street arms, and floodlights on a slanted bar or as two bright panels. */
export function lightPole(k: Garden, x: number, z: number, turn: number, kind: "spots" | "panels"): void {
  const tan = 0xc9a55c;
  const at = (across: number, y: number, out: number): [number, number, number] => [x + Math.cos(turn) * across + Math.sin(turn) * out, y, z - Math.sin(turn) * across + Math.cos(turn) * out];
  k.put(new THREE.CylinderGeometry(0.24, 0.28, 0.4, 10), 0x9a6d5a, x, 0.28, z);
  k.put(new THREE.CylinderGeometry(0.09, 0.14, 4.2, 10), tan, x, 2.5, z);
  k.put(new THREE.CylinderGeometry(0.065, 0.09, 4.4, 10), tan, x, 6.8, z);
  for (const y of [0.55, 4.6, 8.9]) k.put(new THREE.CylinderGeometry(0.15, 0.15, 0.1, 10), 0xb28e47, x, y, z);
  for (const s of [-1, 1]) {
    k.bar(tan, 0.035, at(0, 7.7, 0), at(s * 1.25, 8.35, 0));
    k.put(new THREE.BoxGeometry(0.62, 0.09, 0.22), 0x3a3a3c, ...at(s * 1.5, 8.38, 0), turn);
    k.light(new THREE.BoxGeometry(0.5, 0.03, 0.16).rotateY(turn), ...at(s * 1.5, 8.32, 0));
  }
  if (kind === "panels") {
    for (const s of [-1, 1]) {
      k.put(new THREE.BoxGeometry(0.52, 0.42, 0.1), 0x3a3a3c, ...at(s * 0.32, 6.5, 0.2), turn);
      k.light(new THREE.BoxGeometry(0.44, 0.34, 0.03).rotateY(turn), ...at(s * 0.32, 6.5, 0.265), false);
    }
    k.bar(tan, 0.03, at(-0.5, 6.5, 0.08), at(0.5, 6.5, 0.08));
    return;
  }
  k.bar(tan, 0.045, at(-1.15, 6.0, 0.1), at(1.15, 6.7, 0.1));
  for (let i = 0; i < 6; i++) {
    const a = -1 + i * 0.4;
    const y = 6.35 + a * 0.3;
    const drum = new THREE.CylinderGeometry(0.17, 0.13, 0.26, 12).rotateX(Math.PI / 2 + 0.35).rotateY(turn);
    k.put(drum, 0x1d1d20, ...at(a, y + (i % 2 ? 0.2 : -0.2), 0.28));
    k.light(new THREE.CylinderGeometry(0.135, 0.135, 0.02, 12).rotateX(Math.PI / 2 + 0.35).rotateY(turn), ...at(a, y + (i % 2 ? 0.2 : -0.2) - 0.05, 0.42), false);
  }
}

/** The shoe house: pierced stone walls between ringed pillars, under a wide flat eave. */
function shoeHouse(k: Garden, mats: CourtMaterials): void {
  const m = k.stone;
  const { x, z, half } = SHOE_HOUSE;
  const cream = 0xefe0c6;
  const pink = 0xe5ae98;
  const block = new THREE.MeshStandardMaterial({ map: jaliTexture("flower", "#eedcc0", "#6b5140"), roughness: 0.75 });
  const lattice = new THREE.MeshStandardMaterial({ map: jaliTexture("diamond", "#f4f1ea", null), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.45 });
  m.add(k.granite, courses(rect(x - half - 0.35, x + half + 0.35, z - half - 0.35, z + half + 0.35), [[0, 0.08], [0, 0.3], [-0.04, 0.32]]));
  const top = 3.1;
  // Dark racks of shoes seen through the holes
  k.box(0x4a3427, half * 1.3, 1.9, half * 1.3, x, 1.27, z);
  for (let f = 0; f < 4; f++) {
    const turn = (f * Math.PI) / 2;
    const at = (a: number, y: number, out: number): [number, number, number] => [x + Math.cos(turn) * a + Math.sin(turn) * out, y, z - Math.sin(turn) * a + Math.cos(turn) * out];
    const plank = (w: number, h: number, d: number, a: number, y: number, out: number, c = cream) => k.put(new THREE.BoxGeometry(w, h, d), c, ...at(a, y, out), turn);
    const w = half * 2 - 0.5;
    plank(w, 0.34, 0.24, 0, 0.49, half - 0.1);
    plank(w, 0.36, 0.24, 0, top - 0.18, half - 0.1);
    if (f === 0) {
      // Front: a lattice door of white steel between two narrow pierced panels
      for (const s of [-1, 1]) {
        m.add(block, tiledPanel(1.1, 2.1, 0.7).rotateY(turn), ...at(s * 1.45, 1.7, half));
        plank(0.16, 2.2, 0.26, s * 0.84, 1.7, half - 0.1, pink);
        m.add(lattice, tiledPanel(0.74, 2.1, 0.34).rotateY(turn), ...at(s * 0.38, 1.7, half - 0.02));
        for (const e of [0.03, 0.74]) plank(0.05, 2.1, 0.06, s * e, 1.7, half - 0.02, 0xf4f1ea);
      }
      for (const y of [0.68, 1.7, 2.72]) plank(1.5, 0.06, 0.06, 0, y, half - 0.02, 0xf4f1ea);
      k.sign({ w: 1.9, h: 0.42, bg: "#f6ecd8", border: "#8a2f22", lines: [{ text: "બૂટ હાઉસ", size: 0.62, color: "#8a1f1a", y: 0.52 }] }, ...at(0, 2.98, half + 0.05), turn);
      continue;
    }
    // Three by four carved blocks
    m.add(block, tiledPanel(w, 2.1, 0.7).rotateY(turn), ...at(0, 1.7, half));
    for (let i = 0; i <= 3; i++) plank(0.09, 2.1, 0.12, -w / 2 + (w * i) / 3, 1.7, half - 0.02);
    for (let i = 1; i < 4; i++) plank(w, 0.07, 0.12, 0, 0.65 + (2.1 * i) / 4, half - 0.02);
  }
  const pillar = turned([[0.3, 0.3], [0.3, 0.44], [0.22, 0.5], [0.25, 0.62], [0.2, 0.7], [0.2, 1.1], [0.24, 1.16], [0.24, 1.26], [0.19, 1.32], [0.19, 1.86], [0.24, 1.92], [0.24, 2.02], [0.19, 2.08], [0.19, 2.5], [0.24, 2.56], [0.22, 2.68], [0.34, 2.94], [0.36, top]], 14);
  for (const a of [-1, 1]) for (const b of [-1, 1]) k.put(pillar.clone(), pink, x + a * half, 0, z + b * half);
  // Eave with a carved band, stepped top and a parapet of rosettes
  const plan = rect(x - half, x + half, z - half, z + half);
  k.put(courses(plan, [[0.3, top], [0.4, top + 0.08], [0.4, top + 0.24], [0.95, top + 0.32], [0.95, top + 0.44], [0.2, top + 0.56], [0.2, top + 0.7]], "move", true), pink);
  k.put(courses(plan, [[-0.15, top + 0.68], [-0.15, top + 0.9], [-0.05, top + 0.94], [-0.05, top + 1.02], [-0.7, top + 1.06]]), cream);
  const wheel = new THREE.TorusGeometry(0.17, 0.045, 6, 14);
  const hub = new THREE.SphereGeometry(0.07, 8, 6).scale(1, 1, 0.6);
  for (let f = 0; f < 4; f++) {
    const turn = (f * Math.PI) / 2;
    for (let i = 0; i < 9; i++) {
      const a = -1.9 + i * 0.475;
      const [px, pz] = [x + Math.cos(turn) * a + Math.sin(turn) * 2.1, z - Math.sin(turn) * a + Math.cos(turn) * 2.1];
      k.put(wheel.clone(), pink, px, top + 1.24, pz, turn);
      k.put(hub.clone(), cream, px, top + 1.24, pz, turn);
      k.put(new THREE.BoxGeometry(0.05, 0.36, 0.05), cream, px, top + 1.2, pz, turn);
    }
  }
  k.put(courses(plan, [[-0.08, top + 1.42], [-0.08, top + 1.5], [-0.24, top + 1.54]]), pink);
  m.add(mats.trim, domeGeometry(1.1, 0.7, 16), x, top + 1.5, z);
}

/** A board on two legs under a small roof. */
export function noticeBoard(k: Garden, x: number, z: number, turn: number, spec: SignSpec, legs = 0x2b2b2d): void {
  const at = (a: number, y: number, out: number): [number, number, number] => [x + Math.cos(turn) * a + Math.sin(turn) * out, y, z - Math.sin(turn) * a + Math.cos(turn) * out];
  const y = 0.85 + spec.h / 2;
  k.put(new THREE.BoxGeometry(spec.w + 0.12, spec.h + 0.12, 0.07), legs, ...at(0, y, 0), turn);
  for (const s of [-1, 1]) {
    k.put(new THREE.BoxGeometry(0.06, y + spec.h / 2, 0.06), legs, ...at(s * (spec.w / 2 + 0.05), (y + spec.h / 2) / 2 + 0.06, 0), turn);
    k.put(new THREE.BoxGeometry(0.07, 0.05, 0.62), legs, ...at(s * (spec.w / 2 + 0.05), 0.12, 0), turn);
  }
  k.put(new THREE.BoxGeometry(spec.w + 0.34, 0.04, 0.34).rotateX(0.22), legs, ...at(0, y + spec.h / 2 + 0.14, 0.05), turn);
  k.sign(spec, ...at(0, y, 0.045), turn);
}

const DARSHAN_TIMES: SignSpec = {
  w: 1.1, h: 1.5, bg: "#1d1a18", border: "#d8b25a",
  lines: [
    { text: "મંદિર દર્શન", size: 0.17, color: "#ffd98a", y: 0.24 },
    { text: "સમય", size: 0.17, color: "#ffd98a", y: 0.46 },
    { text: "જય શ્રી", size: 0.12, color: "#ffffff", y: 0.7 },
    { text: "સ્વામિનારાયણ", size: 0.12, color: "#ffffff", y: 0.86 },
  ],
};

/** Hedges, palms, champo and lamps along the west side, with a way through after the third hedge. */
function westGarden(k: Garden): void {
  const x = -26.4;
  for (const [i, z] of [-6.3, -7.95, -9.6, -12.1, -13.75, -15.4].entries()) {
    k.planter(rect(x - 0.72, x + 0.72, z - 0.72, z + 0.72), 0.56, 0.18);
    k.grow("limeHedge", () => mergeTinted([hedgeBlock(1.16, 0.78, 1.16, LEAF.lime, 81, 0.2), clippedBush([[0.22, 0.78], [0.42, 0.86], [0.44, 1.04], [0.28, 1.2], [0.02, 1.26]], LEAF.lime, 82, 0.16)]), x, 0.54, z, (i % 4) * (Math.PI / 2));
    if (i !== 2 && i !== 5) k.lamp(x, 0.08, z - 0.825, 0.78);
  }
  k.box(0x7c2a24, 2.4, 0.03, 1.0, x + 0.6, 0.125, -10.85);
  const champo = () => champoTree(2.7, 0xfff1d2, 91);
  k.grow("champo", champo, -24.3, 0.08, -8.2, 0.4);
  k.grow("champo", champo, -24.4, 0.08, -13.4, 2.1, 1.05);
  // Behind the shoe house
  k.grow("champo", champo, -31.1, 0.08, -4.4, 1.2);
  k.leavesBlock(0.7, 0.8, 3.2, "lime", 84, -31.4, 0.08, -0.9);
}

export function buildMandirCourt3D(mats: CourtMaterials, isEvening: boolean): THREE.Group {
  const k = new Garden(isEvening);
  const late = new THREE.Group();
  const carvedLook = { ...carvedStoneMaps() };
  carvedLook.map.repeat.set(1, 1);
  const carved = new THREE.MeshStandardMaterial({ ...carvedLook, color: isEvening ? 0xf0bfa5 : 0xe9b496, roughness: 0.7 });
  const pierced = new THREE.MeshStandardMaterial({ map: jaliTexture("flower", "#e2ab8e", "#5d3527"), roughness: 0.75 });

  charanarvind(k, late, mats.gold);
  for (const x of [-7.6, 7.6]) carvedPillar(k, mats, carved, pierced, x, CHARAN.z);
  const beds = [elephantBed(k, -1), elephantBed(k, 1)];

  // Clipped trees going on from the left bed, a champo, and lamps between them
  for (const [i, x] of [-23, -25.9, -28.8].entries()) {
    k.mushroom(x, 21.4, 1.02);
    if (i) k.lamp(x + 1.45, 0.08, 21.4, 0.95);
  }
  k.planter(rect(-32, -30.8, 20.8, 22), 0.5, 0.2);
  k.grow("champo", () => champoTree(2.7, 0xfff1d2, 91), -31.4, 0.48, 21.4, 0.9, 1.1);
  k.mushroom(-31.6, -15.2, 1.45);
  lightPole(k, -21.7, 23.2, 0.5, "spots");
  lightPole(k, 21.6, 12.4, -0.6, "spots");
  lightPole(k, -24.6, 1, -Math.PI / 2, "panels");

  shoeHouse(k, mats);
  westGarden(k);
  noticeBoard(k, -30.1, 1.3, 0.25, { w: 1.3, h: 0.95, bg: "#15171b", border: "#c9a55c", lines: [{ text: "ચંપલ અહીં મૂકો", size: 0.2, color: "#ffffff", y: 0.34 }, { text: "બૂટ હાઉસ", size: 0.22, color: "#ffd98a", y: 0.68 }] });
  noticeBoard(k, 9.6, 27.6, 0, DARSHAN_TIMES);

  // Carpet at the foot of the side stairs and the board of darshan times on their wall
  k.box(0x6d1f28, 0.9, 0.03, 2.1, -23.6, 0.125, 11.8);
  k.sign({ w: 1.5, h: 0.8, bg: "#1d1a18", border: "#d8b25a", lines: [{ text: "મંદિર દર્શન સમય", size: 0.24, color: "#ffd98a", y: 0.34 }, { text: "જય શ્રી સ્વામિનારાયણ", size: 0.18, color: "#ffffff", y: 0.7 }] }, -19.6, 1.35, 13.58);
  // Round lids of the drains, with their lifting handles
  for (const [x, z] of [[-22.3, 26], [-26.2, 24.6], [-29.5, 9]]) {
    k.put(new THREE.CylinderGeometry(0.42, 0.42, 0.03, 20), 0x6f6a66, x, 0.105, z);
    k.put(new THREE.TorusGeometry(0.42, 0.03, 5, 20).rotateX(Math.PI / 2), 0x8d8782, x, 0.115, z);
    for (const s of [-1, 1]) k.put(new THREE.TorusGeometry(0.06, 0.012, 4, 8, Math.PI), 0x3c3a38, x + s * 0.2, 0.12, z);
  }

  const g = k.build("mandirCourt");
  g.add(late, ...floorRound(mats, isEvening));

  loadStoneFigures()
    .then(({ elephant, guardian }) => {
      const look = new THREE.MeshStandardMaterial({ vertexColors: true, color: isEvening ? 0xf0bfa5 : 0xeab79f, roughness: 0.62 });
      const { bump, map } = clothRelief();
      const carved = look.clone();
      Object.assign(carved, { map, bumpMap: bump, bumpScale: 5 });
      const [farElephant, farGuardian] = [coarser(elephant, 0.09), coarser(guardian, 0.05)];
      const stand = (near: THREE.BufferGeometry, far: THREE.BufferGeometry, x: number, y: number, z: number, turn: number, scale: number, until: number, mat = look) => {
        const lod = new THREE.LOD();
        for (const [geo, from] of [[near, 0], [far, until]] as const) {
          const mesh = new THREE.Mesh(geo, mat);
          mesh.castShadow = mesh.receiveShadow = true;
          lod.addLevel(mesh, from);
        }
        lod.position.set(x, y, z);
        lod.rotation.y = turn;
        lod.scale.setScalar(scale);
        late.add(lod);
      };
      for (const b of beds) stand(elephant, farElephant, b.x, b.y, b.z, b.turn, 0.84, 34, carved);
      for (const x of [-7.6, 7.6]) stand(guardian, farGuardian, x, 2.7, CHARAN.z + 0.84, 0, 1.02, 22);
    })
    .catch((e) => console.warn("Stone figures did not load", e));
  return g;
}

/** Red granite round the whole Mandir with a darker border, and the white marble ways across it. */
function floorRound(mats: CourtMaterials, isEvening: boolean): THREE.Mesh[] {
  const edge: P2[] = [
    [-24.9, -16.8], [-24.9, 26.6], [-14.5, 29.4], [-9.4, 32.9], [9.4, 32.9], [15, 30.4], [19.6, 26.2], [21.6, 22], [23.4, 14], [24.4, 4], [24.4, -24.4], [-20.4, -24.4], [-20.4, -16.8],
  ];
  const sheet = (pts: P2[], tile: number, y: number, mat: THREE.MeshStandardMaterial, order: number) => {
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = -order;
    const mesh = new THREE.Mesh(groundSheet(pts, tile).translate(0, y, 0), mat);
    mesh.receiveShadow = true;
    mesh.userData.flat = true;
    return mesh;
  };
  const dim = isEvening ? 0xb9a6a0 : 0xffffff;
  const area = edge.reduce((s, [x, z], i) => s + x * edge[(i + 1) % edge.length][1] - edge[(i + 1) % edge.length][0] * z, 0);
  const inner = moved(edge, area > 0 ? -0.55 : 0.55);
  const white = (mats.marble as THREE.MeshStandardMaterial).clone();
  return [
    sheet(edge, 2, 0.088, new THREE.MeshStandardMaterial({ color: isEvening ? 0x4a2622 : 0x7a3d34, roughness: 0.42 }), 1),
    sheet(inner, 6, 0.094, new THREE.MeshStandardMaterial({ map: apronTexture(), color: dim, roughness: 0.45 }), 2),
    // From the wall to the door of the shoe house, and along the foot of the side stairs
    sheet([[-20.3, 1.35], [-26, 1.35], [-26.8, 0.3], [-28.2, 0.3], [-26.8, 2.65], [-20.3, 2.65]], 3, 0.1, white, 3),
    sheet([[-25.4, 2.65], [-24.15, 2.65], [-24.15, 14.2], [-25.4, 14.2]], 3, 0.1, white, 3),
  ];
}
