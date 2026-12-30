import * as THREE from "three";
import { batchStatic } from "./batch3D";
import { clothRibbon, clothTube, figureDetail, onBody, type ClothRow } from "./cloth3D";
import { sculptFace } from "./face3D";

export type DevoteeRole = "man" | "woman" | "boy" | "girl" | "sant" | "student" | "swami";
/** "pradakshina" walks barefoot; "abhishek" is barefoot too and leaves out the hands, which come with the kalash. */
export type DevoteePose = "darshan-standing" | "darshan-sitting" | "walk" | "seated" | "pradakshina" | "abhishek";

/** Limbs a walk cycle can move. Knees and elbows are optional extras that make the gait read as human. */
export interface WalkLimbs {
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftKnee?: THREE.Object3D;
  rightKnee?: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftElbow?: THREE.Object3D;
  rightElbow?: THREE.Object3D;
  /** Long cloth (saree, dhoti) hides the legs, so the stride is shorter */
  skirted?: boolean;
}

export interface AnimatedWalker3D extends WalkLimbs {
  group: THREE.Group;
  start: THREE.Vector3;
  end: THREE.Vector3;
  speed: number;
  phase: number;
  /** One-piece copies for a distant camera: left foot forward, standing, right foot forward */
  far: THREE.Object3D[];
}

export interface AnimatedDarshan3D {
  head: THREE.Object3D;
  torso: THREE.Object3D;
  /** One-piece copy for a distant camera */
  far: THREE.Object3D[];
  phase: number;
}

export interface DevoteeRig3D extends WalkLimbs {
  group: THREE.Group;
  head: THREE.Object3D;
  torso: THREE.Object3D;
  skin: number;
}

/* ------------------------------------------------------------------ palettes */

const SKIN_TONES = [0xc68a5a, 0xa8693c, 0xd9a577, 0x8d5a34, 0xb97a4b, 0xe0b48a];
const KURTA_COLORS = [0xf6f2e8, 0xefe4cc, 0xe6eef4, 0xf2ead4, 0xe4e9ee, 0xf4dfdb, 0xdde6d3, 0xe8dec9];
const SAREE_COLORS = [0xd4501c, 0xc2185b, 0xdd9f0b, 0x0f8a64, 0x9b1b30, 0x6d3ca3, 0x1f6fa6, 0xe0525f];
const BLOUSE_COLORS = [0xf8e9c8, 0x8a1c3a, 0x1d4f7a, 0xd6a021, 0x2e7d5b, 0xf3d4dc];
const HAIR_DARK = 0x1a1512;
const HAIR_GREY = 0xc9c6c0;
const SHIRT_COLORS = [0x9fc0dc, 0xe9e2cf, 0xc9d8b6, 0xf1f1ee, 0xd8b7a6, 0xb7b4d6];
const JACKET_COLORS = [0x7a2e2e, 0x24405f, 0xc9a86a, 0x3f5b45, 0x6b4a2f];
const TRIM_COLORS = [0xd9b15a, 0xc79a4a, 0xcdb98e, 0xc98f5a];
const BORDER_COLORS = [0x8c1c2c, 0x0f5c4c, 0x5b1f6b, 0x14407a, 0xa8321c];
const ZARI = 0xe2b13c;
// Every sant's robe is saffron, each a shade of its own
const SAFFRONS: Array<[number, number, number]> = [
  [0xe87414, 0xf08a28, 0xc4560a],
  [0xe06a12, 0xeb8022, 0xb84f0a],
  [0xee7e1a, 0xf59636, 0xcb600e],
];

function pick<T>(arr: T[], idx: number): T {
  return arr[((Math.floor(idx) % arr.length) + arr.length) % arr.length];
}

/** Cheap integer hash so every seed gets its own, repeatable variation. */
function hash(n: number): number {
  let h = (Math.imul(n | 0, 0x9e3779b1) ^ 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
  return (h ^ (h >>> 15)) >>> 0;
}

/* --------------------------------------------------------- geometry helpers */

let figureMaterial: THREE.MeshStandardMaterial | null = null;
/** One shared material for every person: colour comes from vertex colours. */
function getFigureMaterial(): THREE.MeshStandardMaterial {
  if (!figureMaterial) {
    figureMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.74, metalness: 0.02 });
  }
  return figureMaterial;
}

const geoCache = new Map<string, THREE.BufferGeometry>();
function cached(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = geoCache.get(key);
  if (!g) {
    g = make();
    geoCache.set(key, g);
  }
  return g;
}
const sphereGeo = () => cached("sphere", () => new THREE.SphereGeometry(1, 14, 10));
const lowSphereGeo = () => cached("sphereLow", () => new THREE.SphereGeometry(1, 8, 6));
const tinySphereGeo = () => cached("sphereTiny", () => new THREE.SphereGeometry(1, 5, 4));
const cylGeo = (rt: number, rb: number, h: number, segments = 10, seg = figureDetail.low ? 6 : segments) =>
  cached(`cyl${rt}_${rb}_${h}_${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg));
const torusGeo = (r: number, tube: number, r0 = 6, t0 = 20, radial = figureDetail.low ? 3 : r0, tubular = figureDetail.low ? 9 : t0) =>
  cached(`tor${r}_${tube}_${radial}_${tubular}`, () => new THREE.TorusGeometry(r, tube, radial, tubular));
const fingerGeo = () => cached("finger", () => new THREE.CapsuleGeometry(0.0074, 0.036, 2, 6));
const boxGeo = () => cached("box", () => new THREE.BoxGeometry(1, 1, 1));

const _pos = new THREE.Vector3();
const _scl = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _eul = new THREE.Euler();
const _mat = new THREE.Matrix4();
const _col = new THREE.Color();

interface Xform {
  rx?: number;
  ry?: number;
  rz?: number;
  sx?: number;
  sy?: number;
  sz?: number;
}

/** Pieces share points where they can, which keeps a crowd small in memory. */
function indexed(g: THREE.BufferGeometry): THREE.BufferGeometry {
  if (!g.index) g.setIndex(Array.from({ length: g.getAttribute("position").count }, (_, i) => i));
  return g;
}

/** One geometry out of many, copied in whole blocks: far quicker than the general merge. */
function joined(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  const points = geos.reduce((n, g) => n + g.getAttribute("position").count, 0);
  for (const [name, size] of [["position", 3], ["normal", 3], ["uv", 2], ["color", 3]] as const) {
    const all = new Float32Array(points * size);
    let at = 0;
    for (const g of geos) {
      all.set(g.getAttribute(name).array, at);
      at += g.getAttribute(name).array.length;
    }
    out.setAttribute(name, new THREE.BufferAttribute(all, size));
  }
  const index = new (points > 65535 ? Uint32Array : Uint16Array)(geos.reduce((n, g) => n + g.index!.count, 0));
  let [at, first] = [0, 0];
  for (const g of geos) {
    const own = g.index!.array;
    for (let i = 0; i < own.length; i++) index[at + i] = own[i] + first;
    at += own.length;
    first += g.getAttribute("position").count;
  }
  out.setIndex(new THREE.BufferAttribute(index, 1));
  return out;
}

/** Collects coloured pieces and merges them into one mesh (one draw call per body part). */
class PartBuilder {
  private geos: THREE.BufferGeometry[] = [];

  add(geo: THREE.BufferGeometry, color: number, x = 0, y = 0, z = 0, t: Xform = {}): this {
    const g = indexed(geo.clone());
    _pos.set(x, y, z);
    _eul.set(t.rx ?? 0, t.ry ?? 0, t.rz ?? 0, "YXZ");
    _quat.setFromEuler(_eul);
    _scl.set(t.sx ?? 1, t.sy ?? 1, t.sz ?? 1);
    _mat.compose(_pos, _quat, _scl);
    g.applyMatrix4(_mat);
    if (figureDetail.low) {
      // Features thinner than a finger are smaller than a pixel from afar
      g.computeBoundingSphere();
      if (g.boundingSphere!.radius < 0.026) return this;
    }
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    _col.setHex(color);
    for (let i = 0; i < n; i++) {
      arr[i * 3] = _col.r;
      arr[i * 3 + 1] = _col.g;
      arr[i * 3 + 2] = _col.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
    for (const name of Object.keys(g.attributes)) {
      if (name !== "position" && name !== "normal" && name !== "uv" && name !== "color") g.deleteAttribute(name);
    }
    this.geos.push(g);
    return this;
  }

  /** Adds a garment that already carries its own colours. */
  addCloth(geo: THREE.BufferGeometry, x = 0, y = 0, z = 0): this {
    const g = indexed(geo).translate(x, y, z);
    this.geos.push(g);
    return this;
  }

  sphere(color: number, x: number, y: number, z: number, sx: number, sy = sx, sz = sx, low = false): this {
    // Beads, buttons and the like cannot be seen from afar
    if (figureDetail.low && Math.max(sx, sy, sz) < 0.02) return this;
    const round = figureDetail.low ? (Math.max(sx, sy, sz) < 0.08 ? tinySphereGeo : lowSphereGeo) : low ? lowSphereGeo : sphereGeo;
    return this.add(round(), color, x, y, z, { sx, sy, sz });
  }

  build(): THREE.Mesh {
    const merged = joined(this.geos);
    this.geos.forEach((g) => g.dispose());
    this.geos = [];
    const mesh = new THREE.Mesh(merged, getFigureMaterial());
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
}

/* ------------------------------------------------------------------- figure */

/** Builds a smooth, jointed 3D person (Haribhakt, Sant, Student, Child, or Swamishri). */
export function createDevoteeFigure3D(role: DevoteeRole, pose: DevoteePose, seedIdx: number): DevoteeRig3D {
  const h = hash(seedIdx * 31 + role.length * 7 + role.charCodeAt(0));
  const isSwami = role === "swami";
  const isSant = role === "sant" || isSwami;
  const isWoman = role === "woman";
  const isStudent = role === "student";
  const isGirl = role === "girl";
  const isChild = isGirl || role === "boy";
  const elder = !isSant && !isChild && !isStudent && h % 7 === 3;

  const skin = isSwami ? 0xc98f60 : pick(SKIN_TONES, h >> 3);
  const skinShade = _col.setHex(skin).multiplyScalar(0.82).getHex();
  const kurta = pick(KURTA_COLORS, h >> 5);
  const saree = pick(SAREE_COLORS, h >> 4);
  const blouse = pick(BLOUSE_COLORS, h >> 7);
  const hairColor = elder ? HAIR_GREY : HAIR_DARK;
  const [saffron, saffronLight, saffronDeep] = isSwami ? SAFFRONS[0] : pick(SAFFRONS, h >> 6);
  // Who wears what: men in kurtas or shirts, women in sarees or suits, girls in chaniya choli
  const suit = isWoman && h % 4 === 2;
  const shirt = isStudent || (role === "man" && h % 4 === 0);
  const jacket = role === "man" && !shirt && h % 3 === 0;
  const khes = role === "man" && !shirt && !jacket && h % 5 < 2;
  const checks = role === "man" && shirt && h % 8 === 0;
  const trim = pick(TRIM_COLORS, h >> 8);
  const jacketColor = pick(JACKET_COLORS, h >> 9);
  const zari = ZARI;
  const border = pick(BORDER_COLORS, h >> 10);
  const motif = h % 3 === 0 ? ZARI : _col.setHex(saree).lerp(new THREE.Color(ZARI), 0.45).getHex();
  const topColor = isStudent ? 0xeef2f5 : shirt ? pick(SHIRT_COLORS, h >> 6) : kurta;
  const topShade = _col.setHex(topColor).multiplyScalar(0.8).getHex();
  const bottomColor = suit ? border : isStudent ? 0x1f2f4d : shirt ? pick([0x2d3038, 0x4a3f35, 0x33415a], h >> 7) : 0xf4f0e6;
  const bareArms = isSant || isWoman || isStudent || isGirl;
  const sleeveColor = isSant ? saffronLight : isWoman && !suit ? blouse : suit ? saree : isGirl ? blouse : topColor;
  const skirted = isSant || (isWoman && !suit) || isGirl;
  const barefoot = pose === "pradakshina" || pose === "abhishek";
  const seated = pose === "darshan-sitting" || pose === "seated";

  const group = new THREE.Group();
  group.userData.role = role;

  // ---- pivots
  const hipY = pose === "darshan-sitting" ? 0.13 : pose === "seated" ? 0.5 : 0.92;
  const torso = new THREE.Group();
  torso.position.set(0, hipY, 0);
  group.add(torso);

  // ---- torso clothing
  const torsoPart = new PartBuilder();
  const girth = isWoman || isGirl ? 0.9 : isChild ? 0.92 : isStudent ? 0.92 : 1;
  if (isSant) {
    // Upper cloth wrapped right round the body, with a loose end thrown over the left shoulder
    torsoPart.addCloth(
      clothTube(
        [[0.178, -0.1, 0.007], [0.18, 0.02, 0.006], [0.19, 0.16, 0.006], [0.206, 0.3, 0.006], [0.213, 0.41, 0.005], [0.196, 0.475, 0.004], [0.142, 0.52, 0.003], [0.078, 0.55], [0.07, 0.565]],
        { segments: 28, pleats: 9, twist: 9, sx: girth, sz: 0.78, color: saffronLight }
      )
    );
    torsoPart.addCloth(
      clothRibbon(
        [onBody(-1.9, -0.02, 0.2), onBody(-1.05, 0.06, 0.222), onBody(-0.35, 0.2, 0.24), onBody(0.35, 0.36, 0.248), { p: new THREE.Vector3(0.14, 0.527, 0.092), out: new THREE.Vector3(0.3, 0.8, 0.5) }, { p: new THREE.Vector3(0.145, 0.532, -0.08), out: new THREE.Vector3(0.3, 0.8, -0.5) }, onBody(2.55, 0.3, 0.226), onBody(2.62, 0.02, 0.222), onBody(2.66, -0.26, 0.225)],
        { half: [0.07, 0.09, 0.1, 0.095, 0.075, 0.075, 0.09, 0.1, 0.11], pleats: 3, pleat: 0.007, color: (u) => (Math.abs(u) > 0.8 ? saffronDeep : saffron) }
      )
    );
    // kanthi (tulsi beads)
    torsoPart.add(torusGeo(0.068, 0.0045, 5, 24), 0x5a3a1c, 0, 0.535, 0.016, { rx: Math.PI / 2 - 0.35 });
    torsoPart.add(torusGeo(0.08, 0.0045, 5, 24), 0x6b4423, 0, 0.51, 0.022, { rx: Math.PI / 2 - 0.45 });
  } else if (isWoman && suit) {
    // Kurti to the knee with a gold yoke, and a dupatta across both shoulders
    torsoPart.addCloth(
      clothTube(
        seated
          ? [[0.24, -0.06, 0.008], [0.19, 0.0, 0.004], [0.158, 0.12], [0.176, 0.3], [0.18, 0.42], [0.152, 0.5], [0.075, 0.545], [0.06, 0.56]]
          : [[0.262, -0.47, 0.016], [0.26, -0.44, 0.016], [0.255, -0.4, 0.015], [0.225, -0.2, 0.01], [0.188, -0.02, 0.004], [0.158, 0.12], [0.176, 0.3], [0.18, 0.42], [0.152, 0.5], [0.075, 0.545], [0.06, 0.56]],
        { segments: 30, pleats: 12, sx: girth, sz: 0.8, color: ({ y }) => (y < -0.42 || y > 0.54 ? zari : saree) }
      )
    );
    const over = (s: number, z: number) => ({ p: new THREE.Vector3(s * 0.125, 0.5, z), out: new THREE.Vector3(s * 0.2, 0.8, Math.sign(z) * 0.6) });
    torsoPart.addCloth(
      clothRibbon(
        [onBody(-2.7, -0.2, 0.235), onBody(-2.7, 0.22, 0.212), over(-1, -0.06), over(-1, 0.07), onBody(-0.45, 0.36, 0.208), onBody(0, 0.28, 0.212), onBody(0.45, 0.36, 0.208), over(1, 0.07), over(1, -0.06), onBody(2.7, 0.22, 0.212), onBody(2.7, -0.2, 0.235)],
        { half: [0.075, 0.06, 0.045, 0.045, 0.05, 0.055, 0.05, 0.045, 0.045, 0.06, 0.075], steps: 34, across: 6, pleats: 2, color: (u, t) => (t < 0.04 || t > 0.96 || Math.abs(u) > 0.8 ? zari : blouse) }
      )
    );
  } else if (isWoman) {
    // Fitted blouse with a gold neckline
    torsoPart.addCloth(
      clothTube([[0.158, -0.06], [0.152, 0.06], [0.168, 0.22], [0.182, 0.34], [0.18, 0.43], [0.15, 0.5], [0.082, 0.535], [0.066, 0.548]], {
        segments: 22,
        sx: girth,
        sz: 0.8,
        color: ({ y }) => (y > 0.53 ? zari : y < 0.02 ? saree : blouse),
      })
    );
    // Pallu: from the right waist across the chest, over the left shoulder and down the back
    const hang = seated ? 0.02 : -0.52;
    torsoPart.addCloth(
      clothRibbon(
        [onBody(-2.1, 0.0, 0.18), onBody(-1.25, 0.03, 0.185), onBody(-0.45, 0.15, 0.198), onBody(0.3, 0.33, 0.212), { p: new THREE.Vector3(0.125, 0.5, 0.075), out: new THREE.Vector3(0.3, 0.8, 0.55) }, { p: new THREE.Vector3(0.13, 0.505, -0.06), out: new THREE.Vector3(0.3, 0.8, -0.5) }, onBody(2.6, 0.26, 0.205), onBody(2.66, -0.1 + hang * 0.2, 0.225), onBody(2.7, hang, 0.27)],
        { half: [0.08, 0.1, 0.115, 0.1, 0.07, 0.07, 0.1, 0.12, 0.13], steps: 28, pleats: 3, pleat: 0.007, color: (u, t) => (Math.abs(u) > 0.74 || t > 0.93 ? border : saree) }
      )
    );
  } else if (isGirl) {
    // Chaniya choli: bright blouse with a contrast dupatta
    torsoPart.addCloth(
      clothTube([[0.17, -0.08], [0.16, 0.02], [0.172, 0.24], [0.18, 0.4], [0.15, 0.5], [0.078, 0.54], [0.062, 0.555]], {
        segments: 20,
        sx: girth,
        sz: 0.8,
        color: ({ y }) => (y > 0.52 || y < -0.04 ? zari : blouse),
      })
    );
    torsoPart.addCloth(
      clothRibbon(
        [onBody(-1.6, 0.0, 0.2), onBody(-0.5, 0.16, 0.208), onBody(0.3, 0.35, 0.214), { p: new THREE.Vector3(0.13, 0.5, 0.0), out: new THREE.Vector3(0.3, 0.9, 0) }, onBody(2.6, 0.24, 0.215), onBody(2.65, -0.14, 0.25)],
        { half: [0.05, 0.06, 0.06, 0.05, 0.07, 0.08], steps: 16, across: 6, pleats: 2, color: (u) => (Math.abs(u) > 0.7 ? zari : border) }
      )
    );
  } else {
    // Kurta to the knee, or a shirt tucked into trousers (students and some men)
    const rows: ClothRow[] = shirt
      ? [[0.176, -0.06], [0.178, 0.0], [0.176, 0.06, 0.004], [0.186, 0.2, 0.002], [0.2, 0.36], [0.2, 0.43], [0.16, 0.5], [0.082, 0.54], [0.068, 0.555]]
      : seated
      ? [[0.27, -0.09, 0.008], [0.22, -0.03, 0.005], [0.186, 0.08], [0.19, 0.24], [0.204, 0.4], [0.198, 0.44], [0.16, 0.5], [0.082, 0.54], [0.068, 0.555]]
      : [[0.246, -0.44, 0.011], [0.244, -0.42, 0.011], [0.234, -0.28, 0.008], [0.208, -0.1, 0.004], [0.19, 0.04], [0.188, 0.2], [0.204, 0.38], [0.198, 0.44], [0.16, 0.5], [0.082, 0.54], [0.068, 0.555]];
    torsoPart.addCloth(
      clothTube(rows, {
        segments: 26,
        pleats: 10,
        sx: girth,
        sz: shirt ? 0.78 : 0.84,
        color: ({ y, col }) => (shirt && y < 0.03 ? 0x2b2018 : !shirt && y < -0.425 ? trim : checks && col % 3 === 0 ? trim : topColor),
      })
    );
    // Stand collar (kurta) or shirt collar, front placket and buttons
    torsoPart.add(cylGeo(0.062, 0.07, 0.045, 12), shirt ? topColor : trim, 0, 0.565, 0.004);
    // Depth of the chest at a height, so plackets and buttons lie on the cloth
    const front = (y: number) => {
      const up = [...rows].sort((p, q) => p[1] - q[1]);
      const i = Math.min(up.length - 2, Math.max(0, up.findIndex((q) => q[1] > y) - 1));
      return THREE.MathUtils.mapLinear(y, up[i][1], up[i + 1][1], up[i][0], up[i + 1][0]) * (shirt ? 0.78 : 0.84);
    };
    torsoPart.addCloth(
      clothRibbon(
        [0.535, 0.515, 0.5, 0.485, 0.46, 0.44, 0.42, 0.38, 0.34, 0.3, 0.25, 0.2, ...(shirt ? [0.12, 0.05] : [])].map((y) => ({ p: new THREE.Vector3(0, y, front(y) + 0.0055), out: new THREE.Vector3(0, y > 0.47 ? 0.6 : 0, 1) })),
        { half: [0.017, 0.017], steps: 26, across: 2, pleats: 0, color: shirt ? topShade : trim }
      )
    );
    for (let b = 0; b < 4; b++) {
      const y = 0.25 + b * 0.075;
      torsoPart.sphere(shirt ? 0xf4f1e8 : 0x8a5a24, 0, y, front(y) + 0.013, 0.0085, 0.0085, 0.006, true);
    }
    if (shirt) {
      for (const s of [-1, 1]) torsoPart.add(boxGeo(), topColor, s * 0.04, 0.545, 0.075, { sx: 0.06, sy: 0.018, sz: 0.05, rz: s * -0.5, rx: 0.5 });
      torsoPart.add(boxGeo(), 0xc9a24a, 0, 0.0, 0.142, { sx: 0.04, sy: 0.03, sz: 0.01 }); // buckle
      torsoPart.add(boxGeo(), topShade, 0.085, 0.34, 0.14, { sx: 0.065, sy: 0.07, sz: 0.008, ry: 0.4 }); // pocket
    }
    if (isStudent) {
      torsoPart.add(boxGeo(), 0x1d3557, 0, 0.28, -0.2, { sx: 0.27, sy: 0.36, sz: 0.12 }); // backpack
      torsoPart.add(boxGeo(), 0x2f5d8a, 0, 0.2, -0.265, { sx: 0.2, sy: 0.15, sz: 0.03 });
      for (const s of [-1, 1]) torsoPart.add(boxGeo(), 0x16283f, s * 0.115, 0.36, 0.135, { sx: 0.034, sy: 0.26, sz: 0.014, ry: s * 0.45, rx: -0.12 });
    } else if (jacket) {
      // Nehru jacket, open a finger's width down the front
      torsoPart.addCloth(
        clothTube([[0.226, -0.1], [0.217, -0.02], [0.204, 0.1], [0.206, 0.26], [0.216, 0.4], [0.209, 0.45], [0.168, 0.508], [0.09, 0.552]], {
          segments: 24,
          phi0: 0.1,
          phi1: Math.PI * 2 - 0.1,
          sx: girth * 1.01,
          sz: 0.86,
          color: ({ col }) => (col < 1 || col > 23 ? trim : jacketColor),
        })
      );
      torsoPart.add(boxGeo(), 0xf4efe2, 0.098, 0.37, 0.152, { sx: 0.045, sy: 0.018, sz: 0.01, ry: 0.5 }); // pocket square
    }
    if (khes) {
      // Folded shoulder cloth hanging evenly at both sides
      for (const s of [-1, 1]) {
        torsoPart.addCloth(
          clothRibbon(
            [{ p: new THREE.Vector3(0, 0.53, -0.1), out: new THREE.Vector3(0, 0.5, -1) }, { p: new THREE.Vector3(s * 0.09, 0.545, -0.02), out: new THREE.Vector3(s * 0.4, 1, 0) }, { p: new THREE.Vector3(s * 0.1, 0.48, 0.14), out: new THREE.Vector3(s * 0.2, 0.3, 1) }, onBody(s * 0.52, 0.28, 0.216, 0.86), onBody(s * 0.5, 0.02, 0.22, 0.86)],
            { half: [0.03, 0.035, 0.036, 0.04, 0.042], steps: 14, across: 4, pleats: 1.5, pleat: 0.004, color: (u, t) => (Math.abs(u) > 0.7 || t > 0.93 ? 0xb3261e : 0xf2a33a) }
          )
        );
      }
    }
  }
  // neck (skin) for every role
  torsoPart.add(cylGeo(0.047, 0.055, 0.12, 10), skin, 0, 0.555, 0);
  if (isWoman || isGirl) {
    torsoPart.add(torusGeo(0.07, 0.006, 5, 18), 0xe6b422, 0, 0.53, 0.02, { rx: Math.PI / 2 - 0.5 });
    if (h % 2 === 0) torsoPart.add(torusGeo(0.092, 0.0045, 5, 20), 0xe6b422, 0, 0.475, 0.055, { rx: Math.PI / 2 - 0.85 });
  }
  const torsoMesh = torsoPart.build();
  torsoMesh.scale.x = 0.9; // the arms make up the rest of the shoulders
  torso.add(torsoMesh);

  // ---- head
  const head = new THREE.Group();
  head.position.set(0, 0.6, 0);
  const headScale = isChild ? 1.28 : 1;
  const headPart = new PartBuilder();
  const hy = 0.115;
  const facial = !isWoman && !isChild && !isSant;
  const face = sculptFace(
    {
      skin,
      hair: isSwami ? 0xe4e0d8 : hairColor,
      soft: isWoman || isGirl,
      child: isChild,
      old: elder || isSwami,
      beard: isSwami ? 3 : facial && !isStudent && h % 4 === 1 ? 2 : facial ? 1 : 0,
      moustache: facial && !isStudent && h % 5 < 3,
      // sants: shaved head with a faint shadow; Swamishri's short white hair
      scalp: isSwami ? 0xe9e6df : isSant ? skinShade : undefined,
      hairThick: isWoman || isGirl ? 0.0125 : isChild ? 0.0115 : elder ? 0.0065 : 0.0095,
      vary: [((h >> 2) % 9) / 4 - 1, ((h >> 5) % 9) / 4 - 1, ((h >> 9) % 9) / 4 - 1],
    },
    figureDetail.low
  );
  headPart.addCloth(face.geometry, 0, hy, 0);
  if (!isSant) {
    // hair
    if (isWoman || isGirl) {
      for (const s of [-1, 1]) {
        headPart.sphere(0xe6b422, s * 0.0915, hy - 0.036, 0.002, 0.0058, 0.0058, 0.0058, true); // earrings
        headPart.sphere(0xd9a21c, s * 0.0915, hy - 0.05, 0.002, 0.0072, 0.0095, 0.0072, true);
      }
      if (isGirl) {
        for (const s of [-1, 1]) {
          for (let b = 0; b < 5; b++) headPart.sphere(hairColor, s * (0.085 + b * 0.006), hy - 0.03 - b * 0.036, -0.05, 0.02, 0.023, 0.02, true);
          headPart.sphere(border, s * 0.115, hy - 0.2, -0.05, 0.024, 0.016, 0.018, true); // ribbons
        }
      } else if (h % 3 === 0 && !suit) {
        // pallu drawn over the head
        headPart.addCloth(
          clothTube([[0.13, -0.08, 0.004], [0.128, 0.0, 0.004], [0.124, 0.08], [0.121, 0.15], [0.104, 0.205], [0.066, 0.24], [0.004, 0.254]], {
            segments: 22,
            phi0: 0.98,
            phi1: Math.PI * 2 - 0.98,
            pleats: 8,
            sz: 1.08,
            color: ({ col }) => (col < 2 || col > 20 ? border : saree),
          }),
          0,
          0,
          -0.012
        );
      } else if (h % 3 === 1) {
        for (let b = 0; b < 9; b++) headPart.sphere(hairColor, 0, hy - 0.03 - b * 0.036, -0.112 - b * 0.004, 0.026 - b * 0.0012, 0.024, 0.022, true); // long plait
      } else {
        headPart.sphere(hairColor, 0, hy + 0.02, -0.122, 0.052, 0.052, 0.042, true); // bun with a jasmine gajra
        for (let b = 0; b < 9; b++) {
          const a = (b / 9) * Math.PI * 2;
          headPart.sphere(0xfdfaf0, Math.cos(a) * 0.052, hy + 0.02 + Math.sin(a) * 0.052, -0.118, 0.0135, 0.0135, 0.0135, true);
        }
      }
    }
  }
  // chandlo (red mark) and sandal tilak, laid on the forehead
  const mark = (x: number, y: number) => face.depth(x, y);
  headPart.add(lowSphereGeo(), 0xc81d1d, 0, hy + 0.05, mark(0, 0.05), { sx: isWoman || isGirl ? 0.0062 : 0.0078, sy: isWoman || isGirl ? 0.0062 : 0.0085, sz: 0.0022 });
  if (!isWoman && !isChild) {
    const stroke = (a: [number, number], b: [number, number]) => {
      const [ax, ay, bx, by] = [...a, ...b];
      const [p, q] = [new THREE.Vector3(ax, ay, mark(ax, ay) + 0.0006), new THREE.Vector3(bx, by, mark(bx, by) + 0.0006)];
      const tilt = Math.atan2(q.z - p.z, by - ay);
      headPart.add(boxGeo(), 0xf0c878, (p.x + q.x) / 2, hy + (p.y + q.y) / 2, (p.z + q.z) / 2, { sx: 0.0036, sy: p.distanceTo(q) + 0.002, sz: 0.0022, rx: tilt, rz: -Math.atan2(bx - ax, by - ay) });
    };
    for (const s of [-1, 1]) {
      stroke([s * 0.0125, 0.045], [s * 0.0145, 0.06]);
      stroke([s * 0.0145, 0.06], [s * 0.016, 0.073]);
      stroke([s * 0.0045, 0.0375], [s * 0.0125, 0.045]);
    }
    stroke([-0.0045, 0.0375], [0.0045, 0.0376]);
  }
  if (isSwami) {
    // Swamishri's glasses
    const frame = 0x3b3226;
    const z = face.eye.z + 0.021;
    for (const s of [-1, 1]) {
      headPart.add(torusGeo(0.0215, 0.0014, 6, 28), frame, s * (face.eye.x + 0.0015), hy + face.eye.y - 0.001, z, { ry: s * 0.12, sy: 0.88 });
      headPart.add(boxGeo(), frame, s * 0.0755, hy + face.eye.y + 0.003, z - 0.05, { sx: 0.002, sy: 0.0026, sz: 0.104, ry: s * -0.36 });
    }
    headPart.add(boxGeo(), frame, 0, hy + face.eye.y + 0.003, z + 0.002, { sx: 0.026, sy: 0.0024, sz: 0.0024 });
  }
  const headMesh = headPart.build();
  head.add(headMesh);
  head.scale.setScalar(headScale);
  torso.add(head);

  // ---- arms
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * (isWoman || isChild ? 0.163 : 0.179), 0.44, 0);
    const upper = new PartBuilder();
    // A sant's right arm (side -1) comes out of the wrapped cloth; the left stays covered
    const shortSleeve = isSant ? side === -1 : (isWoman && !suit) || isGirl || isStudent;
    const sleeveEnd = shortSleeve ? (isSant ? -0.09 : -0.17) : -0.3;
    const open = pose !== "abhishek"; // the hand is part of this arm
    const loose = isSant ? 0.012 : isWoman || isGirl ? 0.002 : 0.007;
    upper.add(cylGeo(0.046, 0.04, 0.3, 9), shortSleeve ? skin : sleeveColor, 0, -0.15, 0);
    upper.sphere(sleeveColor, side * -0.012, 0.004, 0, 0.066, 0.06, 0.06);
    upper.addCloth(
      clothTube([[open || shortSleeve ? 0.053 + loose : 0.047, sleeveEnd, 0.003], [0.053 + loose, sleeveEnd + 0.016, 0.003], [0.053 + loose * 0.8, sleeveEnd * 0.5, 0.002], [0.0595, -0.045], [0.0612, 0.002], [0.03, 0.014]], {
        segments: 14,
        pleats: 5,
        color: ({ row }) => (row < 1 ? (isSant ? saffronDeep : isWoman || isGirl ? zari : topShade) : sleeveColor),
      })
    );
    shoulder.add(upper.build());
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.3, 0);
    const fore = new PartBuilder();
    const foreColor = bareArms ? skin : sleeveColor;
    const covered = !bareArms || suit;
    fore.sphere(covered ? sleeveColor : skin, 0, 0, 0, covered ? (open ? 0.052 : 0.0575) : 0.042, covered && !open ? 0.0575 : 0.05, covered ? (open ? 0.052 : 0.0575) : 0.042, open);
    fore.add(cylGeo(0.04, 0.029, 0.25, 9), foreColor, 0, -0.125, 0);
    if (covered) {
      const long = suit ? -0.1 : -0.225;
      fore.addCloth(
        clothTube([[suit ? 0.05 : open ? 0.043 : 0.036, long], [suit ? 0.05 : open ? 0.043 : 0.0365, long + 0.022], [0.048, long * 0.5, 0.002], [0.053, 0, 0.002]], {
          segments: open ? 14 : 24,
          pleats: 5,
          color: ({ row }) => (row < 1 ? (suit ? zari : shirt ? topShade : trim) : sleeveColor),
        })
      );
    }
    if (open && role === "man" && h % 2 === 0 && side === 1) fore.add(torusGeo(0.036, 0.007, 5, 14), 0x8a8f98, 0, -0.238, 0, { rx: Math.PI / 2 }); // watch
    if (open) fore.sphere(skin, 0, -0.272, 0.004, 0.031, 0.036, 0.0165, true); // palm
    if (!open) fore.sphere(skin, 0, -0.248, 0, 0.0285, 0.02, 0.0285, true);
    else if (figureDetail.low) fore.sphere(skin, 0, -0.318, 0.006, 0.029, 0.038, 0.013, true);
    else {
      for (let i = 0; i < 4; i++) {
        // four fingers, a little curled, the middle one longest
        const x = (i - 1.5) * 0.0142;
        const len = [0.05, 0.058, 0.054, 0.042][side > 0 ? i : 3 - i];
        fore.add(fingerGeo(), skin, x, -0.292 - len / 2, 0.006, { sy: len / 0.05, rx: -0.1, rz: (i - 1.5) * 0.05 });
      }
    }
    if (open) fore.add(fingerGeo(), skin, side * -0.033, -0.28, 0.013, { sx: 1.12, sy: 0.95, rz: side * -0.42 }); // thumb
    if (isWoman || isGirl) {
      fore.add(torusGeo(0.036, 0.006, 5, 14), border, 0, -0.18, 0, { rx: Math.PI / 2 });
      fore.add(torusGeo(0.036, 0.006, 5, 14), 0xe6b422, 0, -0.2, 0, { rx: Math.PI / 2 }); // bangles
      fore.add(torusGeo(0.036, 0.006, 5, 14), 0xe6b422, 0, -0.22, 0, { rx: Math.PI / 2 });
    }
    elbow.add(fore.build());
    shoulder.add(elbow);
    return { shoulder, elbow };
  };
  const armL = buildArm(-1);
  const armR = buildArm(1);
  torso.add(armL.shoulder, armR.shoulder);

  // ---- legs
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.085, hipY, 0);
    const legColor = skirted ? (isSant ? saffron : saree) : pose === "seated" && !shirt ? topColor : bottomColor;
    const thigh = new PartBuilder();
    thigh.add(cylGeo(0.086, 0.068, 0.45, 12), legColor, 0, -0.225, 0);
    thigh.sphere(legColor, 0, 0, 0, 0.08, 0.08, 0.08, true);
    hip.add(thigh.build());
    const knee = new THREE.Group();
    knee.position.set(0, -0.45, 0);
    const shin = new PartBuilder();
    const shinColor = skirted ? skin : bottomColor;
    shin.sphere(legColor, 0, 0, 0, 0.068, 0.068, 0.068, true);
    if (skirted) shin.add(cylGeo(0.05, 0.036, 0.4, 9), shinColor, 0, -0.2, 0);
    else {
      const wide = shirt ? 0.058 : suit ? 0.042 : 0.056;
      shin.addCloth(
        clothTube([[wide, -0.405, 0.004], [wide, -0.385, 0.004], [wide + 0.002, -0.3, 0.003], [0.062, -0.12, 0.002], [0.068, 0]], {
          segments: 14,
          pleats: 6,
          color: bottomColor,
        })
      );
    }
    const shoe = barefoot ? skin : isStudent ? 0x1a1a1a : skirted ? skin : 0x4a3426; // sandals / bare feet
    if (shirt) shin.sphere(shoe, 0, -0.43, 0.045, 0.05, 0.036, 0.112, true);
    else {
      shin.sphere(skin, 0, -0.428, 0.04, 0.042, 0.03, 0.1, true);
      if (!isSant && !barefoot) {
        shin.add(boxGeo(), 0x5a3a24, 0, -0.455, 0.045, { sx: 0.088, sy: 0.014, sz: 0.215 });
        shin.add(boxGeo(), 0x6b4427, 0, -0.41, 0.075, { sx: 0.086, sy: 0.022, sz: 0.035, rx: 0.3 });
      }
    }
    knee.add(shin.build());
    hip.add(knee);
    return { hip, knee };
  };
  const legL = buildLeg(-1);
  const legR = buildLeg(1);
  group.add(legL.hip, legR.hip);

  // ---- lower clothes that hide the legs: dhoti (sants), saree (women), chaniya (girls)
  if (skirted && !seated) {
    const lower = new PartBuilder();
    if (isSant) {
      lower.addCloth(
        clothTube(
          [[0.19, 0.045, 0.015], [0.193, 0.075, 0.015], [0.2, 0.2, 0.014], [0.204, 0.42, 0.011], [0.2, 0.66, 0.007], [0.188, 0.86, 0.004], [0.165, 0.99]],
          { segments: 40, pleats: 13, sz: 0.88, color: ({ y }) => (y < 0.08 ? saffronDeep : saffron) }
        )
      );
      // gathered front fall of the dhoti
      lower.addCloth(
        clothRibbon(
          [[0.93, 0.168], [0.6, 0.19], [0.28, 0.192], [0.055, 0.196]].map(([y, z]) => ({ p: new THREE.Vector3(0, y, z), out: new THREE.Vector3(0, 0, 1) })),
          { half: [0.028, 0.05, 0.062, 0.07], steps: 10, across: 10, pleats: 3, pleat: 0.012, color: (u, t) => (t > 0.96 ? saffronDeep : saffronLight) }
        )
      );
    } else {
      const girl = isGirl;
      const hem = girl ? 0.34 : 0.268;
      lower.addCloth(
        clothTube(
          [[hem, 0.02, 0.02], [hem, 0.05, 0.02], [hem - 0.002, 0.052, 0.02], [hem - 0.006, 0.13, 0.019], [hem - 0.007, 0.132, 0.019], [hem - 0.02, 0.26, 0.016], [hem - 0.035, 0.4, 0.013], [hem - 0.05, 0.54, 0.01], [0.205, 0.68, 0.007], [0.19, 0.82, 0.004], [0.172, 0.92, 0.002], [0.155, 0.99]],
          {
            segments: 48,
            pleats: girl ? 16 : 12,
            sz: 0.92,
            color: ({ y }) => (y < 0.051 ? zari : y < 0.131 ? border : y > 0.9 && girl ? zari : saree),
          }
        )
      );
      // small woven flowers in rows
      const folds = girl ? 16 : 12;
      for (const [row, y, out, fold] of [[0, 0.2, hem - 0.014, 0.018], [1, 0.31, hem - 0.026, 0.015], [0, 0.42, hem - 0.037, 0.0125], [1, 0.53, hem - 0.049, 0.01], [0, 0.64, 0.214, 0.008]] as const) {
        for (let k = 0; k < folds; k++) {
          // on the ridge of a fold
          const phi = ((k + 0.25 + row * 0.5) / folds) * Math.PI * 2;
          const rr = out + Math.sin(phi * folds) * fold + 0.001;
          lower.add(tinySphereGeo(), motif, Math.sin(phi) * rr, y, Math.cos(phi) * rr * 0.92, { ry: phi, sx: 0.0085, sy: 0.0125, sz: 0.003 });
        }
      }
      if (!girl) {
        // tucked front pleats of the saree
        lower.addCloth(
          clothRibbon(
            [[0.94, 0.168], [0.62, 0.208], [0.3, 0.245], [0.035, 0.272]].map(([y, z]) => ({ p: new THREE.Vector3(0, y, z), out: new THREE.Vector3(0, 0.12, 1) })),
            { half: [0.03, 0.055, 0.075, 0.09], steps: 12, across: 14, pleats: 4, pleat: 0.013, color: (u, t) => (t > 0.965 ? zari : t > 0.87 ? border : saree) }
          )
        );
      }
    }
    group.add(lower.build());
  } else if (pose === "darshan-sitting") {
    // cloth spread over the crossed legs
    const pool = new PartBuilder();
    const cloth = isSant ? saffron : isWoman || isGirl ? saree : bottomColor;
    const edge = isSant ? saffronDeep : isWoman || isGirl ? border : topShade;
    pool.addCloth(
      clothTube([[0.4, 0.004, 0.018], [0.4, 0.035, 0.018], [0.37, 0.09, 0.016], [0.3, 0.16, 0.012], [0.2, 0.215, 0.006], [0.12, 0.24]], {
        segments: 36,
        pleats: 11,
        sz: 1.08,
        color: ({ y }) => (y < 0.04 ? edge : cloth),
      }),
      0,
      0,
      0.07
    );
    group.add(pool.build());
  }

  // ---- Swamishri: marigold garland
  if (isSwami) {
    const garland = new PartBuilder();
    const n = 38;
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2; // 0 = front of the chest
      const w = (1 + Math.cos(t)) / 2; // hangs lowest at the front
      const col = i % 5 === 0 ? 0xf6f1e6 : i % 3 === 0 ? 0xf59e0b : 0xf4a712;
      garland.sphere(col, Math.sin(t) * 0.205, 0.5 - 0.24 * Math.pow(w, 1.4), Math.cos(t) * 0.158 + 0.012, 0.034, 0.034, 0.034, true);
    }
    torso.add(garland.build());
  }

  // ---- poses
  if (pose === "darshan-standing" || pose === "darshan-sitting") {
    // folded hands (pranam), eyes slightly lowered
    // (angles solved so both palms meet in front of the chest)
    armL.shoulder.rotation.set(0.1, 0.6, 0.4);
    armR.shoulder.rotation.set(0.1, -0.6, -0.4);
    armL.elbow.rotation.set(-2.05, -0.6, 0);
    armR.elbow.rotation.set(-2.05, 0.6, 0);
    head.rotation.x = 0.12;
    if (pose === "darshan-sitting") {
      torso.rotation.x = 0.06;
      // crossed legs (sukhasan)
      for (const [leg, side] of [
        [legL, -1],
        [legR, 1],
      ] as const) {
        leg.hip.position.set(side * 0.1, hipY, 0.02);
        leg.hip.rotation.order = "YXZ";
        leg.hip.rotation.set(-1.42, side * 0.62, 0);
        leg.knee.rotation.set(2.55, 0, 0);
      }
    }
  } else if (pose === "seated") {
    // sitting on a seat: thighs forward, shins down
    for (const leg of [legL, legR]) {
      leg.hip.rotation.set(-1.5, 0, 0);
      leg.knee.rotation.set(1.5, 0, 0);
    }
    armL.shoulder.rotation.set(-0.25, 0, 0.12);
    armR.shoulder.rotation.set(-0.25, 0, -0.12);
    armL.elbow.rotation.set(-0.5, 0, 0);
    armR.elbow.rotation.set(-0.5, 0, 0);
  } else {
    // relaxed standing
    armL.shoulder.rotation.set(0, 0, 0.06);
    armR.shoulder.rotation.set(0, 0, -0.06);
    armL.elbow.rotation.set(-0.12, 0, 0);
    armR.elbow.rotation.set(-0.12, 0, 0);
  }

  const scale = isChild ? 0.62 : isWoman ? 0.95 : isSwami ? 0.97 : 1.0 + ((h >> 11) % 7) * 0.008;
  group.scale.setScalar(scale);

  return {
    group,
    head,
    torso,
    skin,
    // The figure faces +z, so its own right side is at -x (armL and legL were built there)
    leftLeg: legR.hip,
    rightLeg: legL.hip,
    leftKnee: legR.knee,
    rightKnee: legL.knee,
    leftArm: armR.shoulder,
    rightArm: armL.shoulder,
    leftElbow: armR.elbow,
    rightElbow: armL.elbow,
    skirted,
  };
}

/**
 * One frame of a natural walk: legs swing with the knee bending as the foot lifts, and arms swing
 * the opposite way with a soft elbow. `stride` is a value around -0.4..0.4 from a sine wave.
 */
export function applyWalkPose(limbs: WalkLimbs, stride: number, lerp = 1): void {
  const k = limbs.skirted ? 0.55 : 1;
  const s = stride * k;
  const set = (o: THREE.Object3D | undefined, v: number) => {
    if (o) o.rotation.x = lerp >= 1 ? v : o.rotation.x + (v - o.rotation.x) * lerp;
  };
  set(limbs.leftLeg, s);
  set(limbs.rightLeg, -s);
  // a knee only flexes while its leg swings backwards and lifts
  set(limbs.leftKnee, Math.max(0, -s) * 1.7);
  set(limbs.rightKnee, Math.max(0, s) * 1.7);
  set(limbs.leftArm, -s * 0.8);
  set(limbs.rightArm, s * 0.8);
  set(limbs.leftElbow, -0.15 - Math.max(0, s) * 0.8);
  set(limbs.rightElbow, -0.15 - Math.max(0, -s) * 0.8);
}

/** The same person built plainly and in one piece, once for each stride given. */
function farFigure(role: DevoteeRole, pose: DevoteePose, seedIdx: number, strides: number[]): THREE.Object3D[] {
  figureDetail.low = true;
  const copies = strides.map((stride) => {
    const rig = createDevoteeFigure3D(role, pose, seedIdx);
    if (stride) applyWalkPose(rig, stride);
    batchStatic(rig.group);
    rig.group.traverse((o) => (o.castShadow = false));
    rig.group.visible = false;
    return rig.group;
  });
  figureDetail.low = false;
  return copies;
}

/** Whatever people are made inside are the plain kind, for weaker devices. */
export function plainPeople<T>(plain: boolean, make: () => T): T {
  figureDetail.low = plain;
  try {
    return make();
  } finally {
    figureDetail.low = false;
  }
}

/** Swaps a person between the full figure (`index` -1) and one of the plain copies. */
export function showFar(figure: THREE.Object3D, far: THREE.Object3D[], index: number): void {
  const shown = far.findIndex((f) => f.visible);
  if (shown === index) return;
  figure.children.forEach((c) => (c.visible = index < 0 ? !far.includes(c) : c === far[index]));
}

function shadows(root: THREE.Object3D) {
  root.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });
}

/**
 * Adds a stationary Haribhakt or Sant doing Darshan (standing namaste or seated dhyan)
 * inside any local parent building group (e.g. mandirGroup, ashramGroup, root).
 */
export function placeDarshanDevotee(
  parent: THREE.Group,
  darshans: AnimatedDarshan3D[],
  role: DevoteeRole,
  pose: "darshan-standing" | "darshan-sitting",
  x: number,
  y: number,
  z: number,
  rotY: number,
  seedIdx: number
): void {
  const rig = createDevoteeFigure3D(role, pose, seedIdx);
  rig.group.position.set(x, y, z);
  rig.group.rotation.y = rotY;
  shadows(rig.group);
  parent.add(rig.group);
  darshans.push({
    head: rig.head,
    torso: rig.torso,
    phase: seedIdx * 0.85,
    far: farFigure(role, pose, seedIdx, [0]),
  });
}

/**
 * Adds a gently walking Haribhakt, Sant, or Student patrolling cleanly along a safe path
 * inside a local parent group (strictly off tracks and clear of walls).
 */
export function placeWalkingDevotee(
  parent: THREE.Group,
  walkers: AnimatedWalker3D[],
  role: DevoteeRole,
  start: THREE.Vector3,
  end: THREE.Vector3,
  speed: number,
  seedIdx: number
): void {
  const rig = createDevoteeFigure3D(role, "walk", seedIdx);
  rig.group.position.copy(start);
  shadows(rig.group);
  parent.add(rig.group);
  walkers.push({
    group: rig.group,
    leftLeg: rig.leftLeg,
    rightLeg: rig.rightLeg,
    leftKnee: rig.leftKnee,
    rightKnee: rig.rightKnee,
    leftArm: rig.leftArm,
    rightArm: rig.rightArm,
    leftElbow: rig.leftElbow,
    rightElbow: rig.rightElbow,
    skirted: rig.skirted,
    start,
    end,
    speed,
    phase: seedIdx * 1.13,
    far: farFigure(role, "walk", seedIdx, [0.42, 0, -0.42]),
  });
}
