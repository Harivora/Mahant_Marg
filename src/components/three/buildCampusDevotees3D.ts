import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type DevoteeRole = "man" | "woman" | "child" | "sant" | "student" | "swami";
export type DevoteePose = "darshan-standing" | "darshan-sitting" | "walk" | "seated";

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
}

export interface AnimatedDarshan3D {
  head: THREE.Object3D;
  torso: THREE.Object3D;
  phase: number;
}

export interface DevoteeRig3D extends WalkLimbs {
  group: THREE.Group;
  head: THREE.Object3D;
  torso: THREE.Object3D;
}

/* ------------------------------------------------------------------ palettes */

const SKIN_TONES = [0xc68a5a, 0xa8693c, 0xd9a577, 0x8d5a34, 0xb97a4b, 0xe0b48a];
const KURTA_COLORS = [0xf6f2e8, 0xefe4cc, 0xe6eef4, 0xf2ead4, 0xe4e9ee, 0xf4dfdb, 0xdde6d3, 0xe8dec9];
const SAREE_COLORS = [0xd4501c, 0xc2185b, 0xdd9f0b, 0x0f8a64, 0x9b1b30, 0x6d3ca3, 0x1f6fa6, 0xe0525f];
const BLOUSE_COLORS = [0xf8e9c8, 0x8a1c3a, 0x1d4f7a, 0xd6a021, 0x2e7d5b, 0xf3d4dc];
const HAIR_DARK = 0x1a1512;
const HAIR_GREY = 0xc9c6c0;
const SAFFRON = 0xe3701a;
const SAFFRON_LIGHT = 0xee8a2a;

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
const cylGeo = (rt: number, rb: number, h: number, seg = 10) =>
  cached(`cyl${rt}_${rb}_${h}_${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg));
const torusGeo = (r: number, tube: number, radial = 6, tubular = 20) =>
  cached(`tor${r}_${tube}_${radial}_${tubular}`, () => new THREE.TorusGeometry(r, tube, radial, tubular));
const boxGeo = () => cached("box", () => new THREE.BoxGeometry(1, 1, 1));

function latheGeo(points: Array<[number, number]>, seg = 16, phiStart = 0, phiLength = Math.PI * 2): THREE.BufferGeometry {
  return new THREE.LatheGeometry(
    points.map(([r, y]) => new THREE.Vector2(r, y)),
    seg,
    phiStart,
    phiLength
  );
}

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

/** Collects coloured pieces and merges them into one mesh (one draw call per body part). */
class PartBuilder {
  private geos: THREE.BufferGeometry[] = [];

  add(geo: THREE.BufferGeometry, color: number, x = 0, y = 0, z = 0, t: Xform = {}): this {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    _pos.set(x, y, z);
    _eul.set(t.rx ?? 0, t.ry ?? 0, t.rz ?? 0, "YXZ");
    _quat.setFromEuler(_eul);
    _scl.set(t.sx ?? 1, t.sy ?? 1, t.sz ?? 1);
    _mat.compose(_pos, _quat, _scl);
    g.applyMatrix4(_mat);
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

  sphere(color: number, x: number, y: number, z: number, sx: number, sy = sx, sz = sx, low = false): this {
    return this.add(low ? lowSphereGeo() : sphereGeo(), color, x, y, z, { sx, sy, sz });
  }

  build(): THREE.Mesh {
    const merged = mergeGeometries(this.geos, false);
    this.geos.forEach((g) => g.dispose());
    this.geos = [];
    const mesh = new THREE.Mesh(merged ?? new THREE.BufferGeometry(), getFigureMaterial());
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
  const isChild = role === "child";
  const elder = !isSant && !isChild && !isStudent && h % 7 === 3;

  const skin = isSwami ? 0xc98f60 : pick(SKIN_TONES, h >> 3);
  const skinShade = _col.setHex(skin).multiplyScalar(0.82).getHex();
  const kurta = pick(KURTA_COLORS, h >> 5);
  const saree = pick(SAREE_COLORS, h >> 4);
  const blouse = pick(BLOUSE_COLORS, h >> 7);
  const hairColor = elder ? HAIR_GREY : HAIR_DARK;
  const bottomColor = isSant ? SAFFRON : isWoman ? saree : isStudent ? 0x1f2f4d : 0xf4f0e6;
  const topColor = isSant ? SAFFRON_LIGHT : isWoman ? blouse : isStudent ? 0xf7f7f4 : kurta;
  const bareArms = isSant || isWoman || isStudent || isChild;
  const sleeveColor = isSant ? skin : isWoman ? blouse : isStudent ? 0xf7f7f4 : kurta;
  const skirted = isSant || isWoman;
  const seated = pose === "darshan-sitting" || pose === "seated";

  const group = new THREE.Group();

  // ---- pivots
  const hipY = pose === "darshan-sitting" ? 0.13 : pose === "seated" ? 0.5 : 0.92;
  const torso = new THREE.Group();
  torso.position.set(0, hipY, 0);
  group.add(torso);

  // ---- torso: clothing lathe (hip to shoulder), neck
  const torsoPart = new PartBuilder();
  const girth = isWoman ? 0.9 : isChild ? 0.92 : isStudent ? 0.92 : 1;
  if (isSant) {
    // bare skin torso under the saffron upper cloth
    torsoPart.add(
      latheGeo([
        [0.145, -0.02],
        [0.162, 0.1],
        [0.178, 0.28],
        [0.188, 0.42],
        [0.158, 0.5],
        [0.062, 0.545],
        [0.05, 0.57],
      ]),
      skin,
      0,
      0,
      0,
      { sx: girth, sz: 0.72 }
    );
    // upper cloth (khesh) draped over the left shoulder and chest, right shoulder left bare
    torsoPart.add(
      latheGeo(
        [
          [0.16, 0.02],
          [0.18, 0.1],
          [0.198, 0.28],
          [0.208, 0.42],
          [0.176, 0.5],
          [0.092, 0.54],
        ],
        14,
        0.15,
        Math.PI * 0.95
      ),
      SAFFRON_LIGHT,
      0,
      0,
      0,
      { sx: girth, sz: 0.72 }
    );
    torsoPart.sphere(SAFFRON_LIGHT, 0.185, 0.44, 0, 0.07, 0.055, 0.09, true);
    // kanthi (tulsi beads)
    torsoPart.add(torusGeo(0.062, 0.007, 5, 18), 0x5a3a1c, 0, 0.5, 0.012, { rx: Math.PI / 2 - 0.35 });
    torsoPart.add(torusGeo(0.075, 0.007, 5, 18), 0x6b4423, 0, 0.47, 0.016, { rx: Math.PI / 2 - 0.45 });
  } else if (isWoman) {
    // blouse and a saree pallu across the chest
    torsoPart.add(
      latheGeo([
        [0.14, -0.04],
        [0.152, 0.1],
        [0.17, 0.28],
        [0.178, 0.42],
        [0.15, 0.5],
        [0.062, 0.545],
        [0.05, 0.57],
      ]),
      blouse,
      0,
      0,
      0,
      { sx: girth, sz: 0.74 }
    );
    torsoPart.add(
      latheGeo(
        [
          [0.15, 0.02],
          [0.162, 0.1],
          [0.182, 0.28],
          [0.19, 0.42],
          [0.162, 0.5],
          [0.09, 0.538],
        ],
        14,
        0.1,
        Math.PI * 0.9
      ),
      saree,
      0,
      0,
      0,
      { sx: girth, sz: 0.74 }
    );
    torsoPart.sphere(saree, 0.165, 0.45, 0, 0.065, 0.05, 0.085, true);
    torsoPart.add(cylGeo(0.058, 0.062, 0.11, 8), skin, 0, 0.52, 0);
  } else {
    // kurta (men), shirt (students) or child's top: a flared lathe to mid thigh
    const hem = isStudent ? -0.12 : -0.4;
    torsoPart.add(
      latheGeo([
        [isStudent ? 0.168 : 0.228, hem],
        [isStudent ? 0.168 : 0.205, hem * 0.5],
        [0.172, 0.0],
        [0.185, 0.28],
        [0.2, 0.43],
        [0.158, 0.5],
        [0.066, 0.54],
        [0.058, 0.56],
      ]),
      topColor,
      0,
      0,
      0,
      { sx: girth, sz: 0.76 }
    );
    // collar band
    torsoPart.add(cylGeo(0.066, 0.07, 0.035, 10), isStudent ? 0xf7f7f4 : topColor, 0, 0.545, 0);
    if (isStudent) {
      // backpack
      torsoPart.add(boxGeo(), 0x1d3557, 0, 0.3, -0.16, { sx: 0.26, sy: 0.34, sz: 0.1 });
    } else if (!isChild) {
      // Nehru-style half jacket on some men
      if (h % 5 === 0) {
        torsoPart.add(
          latheGeo([
            [0.2, 0.0],
            [0.21, 0.3],
            [0.2, 0.43],
            [0.16, 0.5],
          ]),
          pick([0xd9c59a, 0x9aa78d, 0xc7a37a, 0x8fa3b5], h >> 9),
          0,
          0,
          0,
          { sz: 0.8, sx: 1.01 }
        );
      }
    }
  }
  // neck (skin) for every role
  torsoPart.add(cylGeo(0.047, 0.055, 0.12, 10), skin, 0, 0.55, 0);
  torso.add(torsoPart.build());

  // ---- head
  const head = new THREE.Group();
  head.position.set(0, 0.6, 0);
  const headScale = isChild ? 1.28 : 1;
  const headPart = new PartBuilder();
  const hy = 0.115;
  headPart.sphere(skin, 0, hy, 0, 0.093, 0.114, 0.104); // skull and face
  headPart.sphere(skin, 0, hy - 0.06, 0.03, 0.082, 0.07, 0.085, true); // jaw
  headPart.sphere(skin, 0, hy - 0.005, 0.1, 0.016, 0.022, 0.02, true); // nose
  headPart.sphere(skin, 0.094, hy - 0.005, -0.008, 0.016, 0.034, 0.026, true); // ears
  headPart.sphere(skin, -0.094, hy - 0.005, -0.008, 0.016, 0.034, 0.026, true);
  headPart.sphere(0x1b1411, 0.036, hy + 0.022, 0.093, 0.0105, 0.012, 0.008, true); // eyes
  headPart.sphere(0x1b1411, -0.036, hy + 0.022, 0.093, 0.0105, 0.012, 0.008, true);
  headPart.sphere(skinShade, 0, hy - 0.052, 0.094, 0.026, 0.0075, 0.012, true); // lips
  headPart.add(boxGeo(), hairColor, 0.036, hy + 0.048, 0.098, { sx: 0.036, sy: 0.007, sz: 0.008, rz: -0.12 }); // brows
  headPart.add(boxGeo(), hairColor, -0.036, hy + 0.048, 0.098, { sx: 0.036, sy: 0.007, sz: 0.008, rz: 0.12 });
  if (!isSant) {
    // hair
    if (isWoman) {
      headPart.sphere(hairColor, 0, hy + 0.012, -0.012, 0.102, 0.12, 0.112);
      headPart.sphere(hairColor, 0, hy + 0.1, -0.08, 0.05, 0.05, 0.05, true); // bun
    } else if (isChild) {
      headPart.sphere(hairColor, 0, hy + 0.016, -0.01, 0.099, 0.112, 0.106);
    } else {
      headPart.sphere(hairColor, 0, hy + 0.028, -0.016, 0.098, 0.108, 0.1);
    }
    if (!isWoman && !isChild && !isStudent && h % 4 === 1) {
      headPart.sphere(elder ? HAIR_GREY : HAIR_DARK, 0, hy - 0.05, 0.078, 0.058, 0.04, 0.034, true); // moustache and beard
    }
  } else {
    // sants: shaved head, faint stubble shadow
    headPart.sphere(skinShade, 0, hy + 0.045, -0.01, 0.09, 0.07, 0.096, true);
  }
  // chandlo (red mark) and sandal tilak
  headPart.sphere(0xc81d1d, 0, hy + 0.058, 0.1, 0.0125, 0.0155, 0.007, true);
  if (!isWoman && !isChild) {
    headPart.add(cylGeo(0.0045, 0.0045, 0.05, 5), 0xf0d28a, 0.02, hy + 0.074, 0.099, { rz: 0.1 });
    headPart.add(cylGeo(0.0045, 0.0045, 0.05, 5), 0xf0d28a, -0.02, hy + 0.074, 0.099, { rz: -0.1 });
  }
  if (isSwami) {
    // Swamishri's round glasses
    const frame = 0x3b3226;
    headPart.add(torusGeo(0.029, 0.0035, 5, 18), frame, 0.037, hy + 0.022, 0.1, {});
    headPart.add(torusGeo(0.029, 0.0035, 5, 18), frame, -0.037, hy + 0.022, 0.1, {});
    headPart.add(boxGeo(), frame, 0, hy + 0.025, 0.103, { sx: 0.012, sy: 0.003, sz: 0.003 });
  }
  const headMesh = headPart.build();
  head.add(headMesh);
  head.scale.setScalar(headScale);
  torso.add(head);

  // ---- arms
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * (isWoman || isChild ? 0.185 : 0.21), 0.47, 0);
    const upper = new PartBuilder();
    upper.sphere(sleeveColor === skin ? skin : sleeveColor, 0, 0, 0, 0.058, 0.058, 0.058, true);
    upper.add(cylGeo(0.05, 0.043, 0.3, 9), sleeveColor, 0, -0.15, 0);
    shoulder.add(upper.build());
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.3, 0);
    const fore = new PartBuilder();
    const foreColor = bareArms ? skin : sleeveColor;
    fore.sphere(sleeveColor, 0, 0, 0, 0.046, 0.046, 0.046, true);
    fore.add(cylGeo(0.042, 0.032, 0.25, 9), foreColor, 0, -0.125, 0);
    fore.sphere(skin, 0, -0.285, 0.006, 0.037, 0.05, 0.026, true); // palm
    if (isWoman) {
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
    const legColor = skirted ? (isSant ? skin : saree) : bottomColor;
    const thigh = new PartBuilder();
    thigh.add(cylGeo(0.078, 0.06, 0.45, 9), legColor, 0, -0.225, 0);
    thigh.sphere(legColor, 0, 0, 0, 0.08, 0.08, 0.08, true);
    hip.add(thigh.build());
    const knee = new THREE.Group();
    knee.position.set(0, -0.45, 0);
    const shin = new PartBuilder();
    const shinColor = skirted ? skin : bottomColor;
    shin.sphere(legColor, 0, 0, 0, 0.06, 0.06, 0.06, true);
    shin.add(cylGeo(0.058, 0.04, 0.4, 9), shinColor, 0, -0.2, 0);
    const shoe = isStudent ? 0x1a1a1a : skirted ? skin : 0x4a3426; // sandals / bare feet
    shin.sphere(shoe, 0, -0.43, 0.045, 0.05, 0.034, 0.11, true);
    knee.add(shin.build());
    hip.add(knee);
    return { hip, knee };
  };
  const legL = buildLeg(-1);
  const legR = buildLeg(1);
  group.add(legL.hip, legR.hip);

  // ---- lower cloth that hides the legs: dhoti (sants), saree (women)
  if (skirted && !seated) {
    const lower = new PartBuilder();
    if (isSant) {
      lower.add(
        latheGeo([
          [0.158, 1.0],
          [0.19, 0.88],
          [0.2, 0.6],
          [0.19, 0.32],
          [0.178, 0.09],
          [0.17, 0.035],
        ]),
        SAFFRON,
        0,
        0,
        0,
        { sz: 0.82 }
      );
      lower.add(boxGeo(), 0xc95f12, 0, 0.62, 0.158, { sx: 0.05, sy: 0.7, sz: 0.03 }); // front pleat
    } else {
      lower.add(
        latheGeo([
          [0.15, 1.0],
          [0.2, 0.86],
          [0.235, 0.55],
          [0.255, 0.26],
          [0.262, 0.07],
          [0.26, 0.02],
        ]),
        saree,
        0,
        0,
        0,
        { sz: 0.9 }
      );
      lower.add(
        latheGeo([
          [0.258, 0.012],
          [0.268, 0.02],
          [0.268, 0.115],
          [0.252, 0.12],
        ]),
        0xe6b422,
        0,
        0,
        0,
        { sz: 0.9 }
      ); // gold border
    }
    group.add(lower.build());
  } else if (skirted && seated) {
    // folded dhoti / saree pooled around the crossed legs
    const pool = new PartBuilder();
    pool.add(cylGeo(0.12, 0.38, 0.22, 16), isSant ? SAFFRON : saree, 0, 0.11, 0.06, { sz: 1.12 });
    pool.sphere(isSant ? SAFFRON : saree, -0.19, 0.12, 0.3, 0.1, 0.08, 0.13, true);
    pool.sphere(isSant ? SAFFRON : saree, 0.19, 0.12, 0.3, 0.1, 0.08, 0.13, true);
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
    leftLeg: legL.hip,
    rightLeg: legR.hip,
    leftKnee: legL.knee,
    rightKnee: legR.knee,
    leftArm: armL.shoulder,
    rightArm: armR.shoulder,
    leftElbow: armL.elbow,
    rightElbow: armR.elbow,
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
  });
}
