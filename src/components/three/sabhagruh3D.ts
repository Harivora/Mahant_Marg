import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { CSS3DObject, CSS3DRenderer } from "three/examples/jsm/renderers/CSS3DRenderer.js";
import { parseLiveVideo, type LiveVideo } from "@/lib/liveVideo";
import { instances, mergeTinted, tiles, tinted, weld, type Placement3D } from "./batch3D";
import { applyWalkPose, createDevoteeFigure3D, type DevoteeRig3D } from "./buildCampusDevotees3D";
import { disposeRoom, fitRoomCamera, paint, tiled, type Room3D } from "./roomKit3D";

/*
 * Pramukh Swami Sabhagruh from the inside, after a photograph of the real hall: white pillars that open out
 * at the top, a ceiling of tilted squares with deep pyramids among them, a stage under a wide arch, and a
 * screen on each side of it. The hall is a plain rectangle; its floor rises in wide steps to the back.
 * It is a scene of its own (metres; the stage is at -z), so the campus is not drawn while inside.
 */
const NAVE = 19.5; // half the width of the high part of the hall
const HALF_W = 26;
const BACK = 40;
const FRONT = -31;
const STAGE_BACK = -41;
const STAGE_H = 1.3;
const CEIL = 9.8;
const AISLE = 6.4; // ceiling height over the sides
const SCREEN = { w: 6.9, h: 3.88, x: 14.8, y: 4.12, z: FRONT - 0.14 };
const PX = 1280;
const STEP = { from: -9, deep: 3.5, high: 0.2 };
/** The men's doors, one in each side wall beside their part of the hall */
const BAY = (BACK - FRONT) / 11;
const MEN_DOOR = FRONT + 4.5 * BAY;
const DOOR = { half: 1.12, h: 2.55 };
const LANDING = { half: 1.7, deep: 1.7 };
/** Height of the floor: flat before the stage, then up in wide steps to the back wall. */
const floorAt = (z: number) => Math.max(0, Math.floor((z - STEP.from) / STEP.deep) + 1) * STEP.high;

export interface Sabhagruh3D extends Room3D {
  setVideo: (link: string | undefined) => void;
  /** How full the hall is, 0 to 1. People come in one after another and sit down. */
  setFill: (fill: number, open: boolean) => void;
  /** The visitor's own figure comes in by the door, walks to a free place and sits down. */
  welcome: (who: Visitor) => void;
  /** The visitor has sat down */
  settled: () => boolean;
}

export type Visitor = "man" | "woman";

/** What a screen shows while there is no live video. */
const titleCard = (small: string) =>
  paint(1280, 720, (g) => {
    const bg = g.createRadialGradient(640, 330, 60, 640, 360, 760);
    bg.addColorStop(0, "#a8321f");
    bg.addColorStop(1, "#4a0d12");
    g.fillStyle = bg;
    g.fillRect(0, 0, 1280, 720);
    g.strokeStyle = "#e7b95a";
    g.lineWidth = 6;
    g.strokeRect(34, 34, 1212, 652);
    g.lineWidth = 2;
    g.strokeRect(50, 50, 1180, 620);
    g.textAlign = "center";
    g.fillStyle = "#ffe7b0";
    g.font = "700 92px 'Noto Sans Gujarati', 'Nirmala UI', 'Gujarati Sangam MN', sans-serif";
    g.fillText("જય સ્વામિનારાયણ", 640, 350);
    g.font = "600 50px 'Noto Sans Gujarati', 'Nirmala UI', 'Gujarati Sangam MN', sans-serif";
    g.fillStyle = "#f6cf86";
    g.fillText(small, 640, 460);
  });

/** One tilted square of the ceiling: fine white tiles in a wooden frame. */
const ceilingCell = () =>
  paint(256, 256, (g) => {
    g.fillStyle = "#f3f0ea";
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = "#c9c4bb";
    g.lineWidth = 2;
    for (let i = 1; i < 4; i++) {
      g.beginPath();
      g.moveTo(i * 64, 0);
      g.lineTo(i * 64, 256);
      g.moveTo(0, i * 64);
      g.lineTo(256, i * 64);
      g.stroke();
    }
    g.strokeStyle = "#94703f";
    g.lineWidth = 15;
    g.strokeRect(0, 0, 256, 256);
  });

/** One bay of the side wall: an arched beige panel in white mouldings with a gold flourish. */
const wallBay = () =>
  paint(512, 512, (g) => {
    g.fillStyle = "#f4efe5";
    g.fillRect(0, 0, 512, 512);
    const arch = (m: number, top: number) => {
      g.beginPath();
      g.moveTo(m, 512);
      g.lineTo(m, top + 110);
      g.quadraticCurveTo(m, top, 256, top);
      g.quadraticCurveTo(512 - m, top, 512 - m, top + 110);
      g.lineTo(512 - m, 512);
      g.closePath();
    };
    arch(56, 70);
    g.fillStyle = "#c9b8a3";
    g.fill();
    arch(82, 96);
    g.fillStyle = "#d9c6ad";
    g.fill();
    g.lineWidth = 7;
    g.strokeStyle = "#fffaf0";
    g.stroke();
    g.strokeStyle = "#c19a4e";
    g.lineWidth = 5;
    for (const s of [-1, 1]) {
      for (const [x, y, r] of [[24, 178, 22], [58, 190, 13], [16, 214, 11]]) {
        g.beginPath();
        g.arc(256 + s * x, y, r, s > 0 ? Math.PI : 0, s > 0 ? Math.PI * 2.5 : Math.PI * 1.5, s < 0);
        g.stroke();
      }
    }
    g.fillStyle = "#c19a4e";
    g.fillRect(0, 26, 512, 8);
    g.fillRect(0, 44, 512, 4);
    for (let x = 16; x < 512; x += 32) g.fillRect(x - 8, 8, 16, 10);
    g.strokeStyle = "#e4dccd";
    g.lineWidth = 3;
    for (const x of [14, 30, 482, 498]) {
      g.beginPath();
      g.moveTo(x, 60);
      g.lineTo(x, 512);
      g.stroke();
    }
  });

/** One person seated cross-legged, facing the stage. Clothes are white here and coloured per person. */
function seatedPerson(woman: boolean, hands = true): { clothes: THREE.BufferGeometry; head: THREE.BufferGeometry } {
  const lap = new THREE.SphereGeometry(0.29, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.72, 0.86).translate(0, 0, -0.08);
  const body = new THREE.CylinderGeometry(0.175, 0.165, 0.44, 7, 1, true).scale(1, 1, 0.66).translate(0, 0.34, 0.03);
  const shoulders = new THREE.SphereGeometry(0.175, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.36, 0.6, 0.74).translate(0, 0.55, 0.03);
  // Arms bent forward, hands together in the lap
  const arms = [-1, 1].flatMap((side) => [
    new THREE.CylinderGeometry(0.055, 0.052, 0.36, 6, 1, true).rotateZ(side * 0.2).translate(side * 0.208, 0.42, 0),
    new THREE.CylinderGeometry(0.042, 0.053, 0.28, 6, 1, true).rotateX(-1.25).rotateY(side * 0.65).translate(side * 0.16, 0.27, -0.12),
  ]);
  const parts = [lap, body, shoulders, ...arms];
  // The sari's end drawn over the head
  if (woman) parts.push(new THREE.SphereGeometry(0.128, 8, 6, 0, Math.PI).scale(1, 1.18, 1).translate(0, 0.78, 0.03));
  const face = new THREE.SphereGeometry(0.105, 8, 6).scale(0.92, 1.16, 1).translate(0, 0.77, 0.01);
  const hair = new THREE.SphereGeometry(0.113, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(0.95, 1.12, 1).rotateX(0.5).translate(0, 0.785, 0.013);
  const neck = new THREE.CylinderGeometry(0.05, 0.058, 0.13, 6, 1, true).translate(0, 0.65, 0.025);
  // Eyes, brows, nose and mouth: flat pieces laid on the face, light enough for thousands
  const on = (w: number, h: number, x: number, y: number, lift: number, color: number, tilt = 0) => {
    const depth = 0.105 * Math.sqrt(1 - (x / 0.0966) ** 2 - (y / 0.1218) ** 2);
    return tinted(new THREE.PlaneGeometry(w, h).rotateZ(tilt).rotateY(Math.PI - x * 9).rotateX(-y * 3).translate(x, 0.77 + y, 0.01 - depth - lift), color);
  };
  const features = [-1, 1].flatMap((s) => [
    on(0.029, 0.0135, s * 0.034, 0.012, 0.003, 0xf1ebe2),
    on(0.0125, 0.0135, s * 0.033, 0.012, 0.0045, 0x1a100c),
    on(0.034, 0.0065, s * 0.035, 0.034, 0.0035, 0x1a120e, s * 0.1),
  ]);
  features.push(on(0.04, 0.0085, 0, -0.056, 0.004, woman ? 0x9c3f42 : 0x7d443a), on(0.011, 0.011, 0, 0.052, 0.004, 0xc81d1d, Math.PI / 4));
  features.push(tinted(new THREE.ConeGeometry(0.0145, 0.05, 4, 1, true).rotateX(0.22).translate(0, 0.77 - 0.012, 0.01 - 0.106), 0xb27c56));
  return {
    clothes: mergeTinted(parts.map((p) => tinted(p, 0xffffff))),
    head: mergeTinted([tinted(neck, 0x9c6a47), tinted(face, 0xa9744f), tinted(hair, 0x17110e), ...features, ...(hands ? [tinted(new THREE.SphereGeometry(0.05, 7, 5).scale(1.75, 0.72, 1).translate(0, 0.315, -0.235), 0x9c6a47)] : [])]),
  };
}

/** One person walking in: `stride` is the leg in front, -1 to 1. */
function walkingPerson(woman: boolean, stride: number): { clothes: THREE.BufferGeometry; head: THREE.BufferGeometry } {
  const parts = [
    new THREE.CylinderGeometry(0.17, woman ? 0.15 : 0.19, 0.5, 8, 1, true).scale(1, 1, 0.68).translate(0, 1.2, 0),
    new THREE.SphereGeometry(0.175, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.12, 0.5, 0.68).translate(0, 1.44, 0),
    ...[-1, 1].map((s) => new THREE.CylinderGeometry(0.052, 0.042, 0.58, 5, 1, true).translate(0, -0.29, 0).rotateX(s * stride * 0.42).translate(s * 0.215, 1.44, 0)),
  ];
  // A sari to the floor, or a long kurta over the legs
  if (woman) parts.push(new THREE.CylinderGeometry(0.15, 0.25, 0.97, 10, 1, true).scale(1, 1, 0.8 + Math.abs(stride) * 0.35).translate(0, 0.5, 0));
  else {
    parts.push(new THREE.CylinderGeometry(0.19, 0.225, 0.42, 8, 1, true).scale(1, 1, 0.72 + Math.abs(stride) * 0.2).translate(0, 0.76, 0));
    for (const s of [-1, 1]) parts.push(new THREE.CylinderGeometry(0.085, 0.06, 0.88, 6, 1, true).translate(0, -0.44, 0).rotateX(-s * stride * 0.45).translate(s * 0.085, 0.9, 0));
  }
  if (woman) parts.push(new THREE.SphereGeometry(0.128, 8, 6, 0, Math.PI).rotateY(Math.PI).scale(1, 1.18, 1).translate(0, 1.67, 0));
  const sit = seatedPerson(false, false).head.rotateY(Math.PI).translate(0, 0.89, 0);
  return { clothes: mergeTinted(parts.map((p) => tinted(p, 0xffffff))), head: sit };
}

const MEN = [0xf7f4ec, 0xf4f1e6, 0xffffff, 0xefe6d2, 0xe9edf2, 0xd9e2ea, 0xf3e3c3, 0xc9d3dc, 0x9fb2c4, 0xe8d3c0];
const WOMEN = [0xb8325a, 0xd9732e, 0x7b2d6e, 0x2f7f6d, 0xe2a93b, 0xa8283a, 0x3f5fa8, 0xd96a8f, 0x6f9a3b, 0xeadcc8];
const ORANGE = 0xe8761c;
/** Which of the drawn figures the visitor becomes */
export const VISITOR_LOOK: Record<Visitor, number> = { man: 5, woman: 6 };

export function buildSabhagruh3D(o: { overlay: HTMLElement; dom: HTMLElement; light: boolean }): Sabhagruh3D {
  const { light } = o;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x2a221c);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    scene.add(m);
    return m;
  };
  const flat = (color: number, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.82, ...extra });
  const glow = (map: THREE.Texture | null, color = 0xffffff) => new THREE.MeshBasicMaterial({ map, color, toneMapped: false });
  const plain = (geo: THREE.BufferGeometry, mat: THREE.Material, places: Placement3D[]) => {
    const m = instances(geo, mat, places);
    m.castShadow = m.receiveShadow = false;
    scene.add(m);
    return m;
  };
  const rand = (() => {
    let s = 20261231;
    return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  })();

  scene.add(new THREE.HemisphereLight(0xfffaf2, 0xa99684, 2.1));
  const soft = new THREE.DirectionalLight(0xfff4e8, 1.5);
  soft.position.set(4, 14, 20);
  const stageLight = new THREE.PointLight(0xfff0d8, 46, 24, 1.3);
  stageLight.position.set(0, 6, FRONT - 1.5);
  scene.add(soft, stageLight);

  // Everything plain and still goes into one coloured mesh
  const parts: THREE.BufferGeometry[] = [];
  const box = (color: number, w: number, h: number, d: number, x: number, y: number, z: number) => parts.push(tinted(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color));
  const [WALL, TAN, WOOD, GOLD, GREY, BLACK] = [0xf5f1e8, 0xc6a077, 0x8a5a33, 0xc99a45, 0x9d9a96, 0x1b1b1d];

  // ---- floor: flat in front, wide steps behind, the same width all the way ----
  const stone = tiled(
    paint(256, 256, (g) => {
      g.fillStyle = "#dccfbb";
      g.fillRect(0, 0, 256, 256);
      g.strokeStyle = "#c4b59d";
      g.lineWidth = 3;
      g.strokeRect(0, 0, 256, 256);
    }),
    1, 1
  );
  const tread: THREE.BufferGeometry[] = [];
  const lay = (z0: number, z1: number, y: number) => {
    const g = new THREE.PlaneGeometry(HALF_W * 2, z1 - z0).rotateX(-Math.PI / 2).translate(0, y, (z0 + z1) / 2);
    const [p, uv] = [g.getAttribute("position"), g.getAttribute("uv")];
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 1.2, p.getZ(i) / 1.2);
    tread.push(tinted(g, 0xffffff));
    for (const side of [-1, 1]) parts.push(tinted(new THREE.PlaneGeometry(NAVE - 1.8, z1 - z0 - 0.1).rotateX(-Math.PI / 2).translate(side * (NAVE / 2 + 0.1), y + 0.012, (z0 + z1) / 2 + 0.04), 0x9a3a33));
  };
  lay(FRONT, STEP.from, 0);
  for (let z = STEP.from; z < BACK; z += STEP.deep) {
    const y = floorAt(z + 0.01);
    lay(z, Math.min(BACK, z + STEP.deep), y);
    box(0xcdbda5, HALF_W * 2, STEP.high, 0.04, 0, y - STEP.high / 2, z + 0.02);
    box(GOLD, HALF_W * 2, 0.02, 0.07, 0, y + 0.004, z + 0.035);
  }
  add(mergeTinted(tread), new THREE.MeshStandardMaterial({ map: stone, roughness: 0.42 }));

  // ---- ceiling: tilted squares, some of them deep grey pyramids, small lamps where the beams cross ----
  const H = 2.15; // half the width of a square, corner to corner
  const cells: number[] = [];
  const cellUv: number[] = [];
  const deep: number[] = [];
  const deepColor: number[] = [];
  const lamps: Placement3D[] = [];
  const shades = [0x8f8d8a, 0xb7b4af, 0x7b7977, 0xa3a09c].map((c) => new THREE.Color(c));
  for (let i = -10; i <= 10; i++) for (let j = -1; j <= 33; j++) {
    const [x, z] = [i * H, FRONT + j * H];
    if (Math.abs(x) > NAVE + H - 0.1 || z > BACK + H) continue;
    if ((i + j) % 2 === 0) {
      if (Math.abs(x) < NAVE - 0.4 && z > FRONT + 0.5 && z < BACK - 0.5) lamps.push({ x, y: CEIL - 0.05, z });
      continue;
    }
    // Corners: towards the stage, right, back, left
    const c = [[x, z - H], [x + H, z], [x, z + H], [x - H, z]];
    if (Math.abs(j) % 4 === 1 && (((i + (((j - 1) / 4) % 2) * 2) % 4) + 4) % 4 === 0 && Math.abs(x) < NAVE - H) {
      for (let k = 0; k < 4; k++) {
        const [a, b] = [c[k], c[(k + 1) % 4]];
        deep.push(a[0], CEIL, a[1], b[0], CEIL, b[1], x, CEIL + 1.5, z);
        for (let v = 0; v < 3; v++) deepColor.push(shades[k].r, shades[k].g, shades[k].b);
      }
      continue;
    }
    for (const [k, u, v] of [[0, 0, 0], [1, 1, 0], [2, 1, 1], [0, 0, 0], [2, 1, 1], [3, 0, 1]]) {
      cells.push(c[k][0], CEIL, c[k][1]);
      cellUv.push(u, v);
    }
  }
  const sheet = (pos: number[], name: string, extra: number[], size: number) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute(name, new THREE.Float32BufferAttribute(extra, size));
    g.computeVertexNormals();
    return g;
  };
  add(sheet(cells, "uv", cellUv, 2), new THREE.MeshStandardMaterial({ map: ceilingCell(), roughness: 0.9, side: THREE.DoubleSide, emissive: 0xfff4e4, emissiveIntensity: 0.16 }));
  add(sheet(deep, "color", deepColor, 3), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  plain(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 12), glow(null, 0xffffff), lamps);

  // ---- sides: a lower ceiling behind a wide wooden band, white pillars, arched panels on the walls ----
  const length = BACK - FRONT;
  const midZ = (BACK + FRONT) / 2;
  const bays = 11;
  const bay = length / bays;
  const pillars: Placement3D[] = [];
  const [TEAK, PANEL, DARK, BRASS] = [0x6f401f, 0x8f5a30, 0x4a2912, 0xd6a84a];
  /** One leaf of a carved door, from its hinge along +x, the same on both faces */
  const leaf = () => {
    const w = DOOR.half - 0.01;
    const g = [tinted(new THREE.BoxGeometry(w, DOOR.h - 0.02, 0.06).translate(w / 2, DOOR.h / 2, 0), TEAK)];
    for (const f of [-1, 1]) {
      for (const [y, h] of [[0.42, 0.56], [1.22, 0.74], [2.06, 0.7]]) {
        g.push(tinted(new THREE.BoxGeometry(w - 0.24, h, 0.016).translate(w / 2, y, f * 0.036), DARK));
        g.push(tinted(new THREE.BoxGeometry(w - 0.32, h - 0.08, 0.03).translate(w / 2, y, f * 0.044), PANEL));
        // A brass flower in each panel
        for (let k = 0; k < 8; k++) g.push(tinted(new THREE.SphereGeometry(0.035, 6, 4).scale(1, 2, 0.5).translate(0, 0.085, 0).rotateZ((k * Math.PI) / 4).translate(w / 2, y, f * 0.062), BRASS));
        g.push(tinted(new THREE.SphereGeometry(0.036, 8, 6).scale(1, 1, 0.7).translate(w / 2, y, f * 0.066), 0xb3402f));
      }
      for (const y of [0.08, 0.77, 1.65, 2.47]) for (let k = 0; k < 6; k++) g.push(tinted(new THREE.SphereGeometry(0.019, 6, 4).translate(0.1 + (k * (w - 0.2)) / 5, y, f * 0.034), BRASS));
      g.push(tinted(new THREE.BoxGeometry(0.05, 0.34, 0.012).translate(w - 0.06, 1.2, f * 0.037), BRASS));
      g.push(tinted(new THREE.TorusGeometry(0.06, 0.012, 6, 16).translate(w - 0.06, 1.15, f * 0.07), BRASS));
    }
    return g;
  };
  /** A carved teak door in a side wall; the men's stands open with a passage behind it. */
  const sideDoor = (side: number, z: number, open: boolean) => {
    const y = floorAt(z);
    const { half, h } = DOOR;
    const wallX = side * HALF_W;
    const into = (d: number) => wallX - side * d; // so far from the wall into the hall
    for (const s of [-1, 1]) {
      box(TEAK, 0.2, h + 0.06, 0.24, into(0.06), y + h / 2, z + s * (half + 0.12));
      box(PANEL, 0.06, h - 0.5, 0.1, into(0.18), y + h / 2 + 0.1, z + s * (half + 0.12));
      box(DARK, 0.28, 0.3, 0.3, into(0.08), y + 0.15, z + s * (half + 0.12));
      box(BRASS, 0.3, 0.035, 0.32, into(0.08), y + 0.31, z + s * (half + 0.12));
      box(DARK, 0.27, 0.12, 0.3, into(0.07), y + h - 0.04, z + s * (half + 0.12));
      // Open leaves stand back along the passage, closed ones meet in the middle
      const turn = open ? (side > 0 ? 0 : Math.PI) : (s * Math.PI) / 2;
      for (const g of leaf()) parts.push(g.rotateY(turn).translate(open ? wallX + side * 0.05 : into(0.03), y, z + s * (open ? half - 0.035 : half)));
    }
    box(TEAK, 0.24, 0.26, half * 2 + 0.56, into(0.07), y + h + 0.13, z);
    box(BRASS, 0.03, 0.03, half * 2 + 0.4, into(0.2), y + h + 0.05, z);
    box(DARK, 0.34, 0.07, half * 2 + 0.72, into(0.1), y + h + 0.29, z);
    box(PANEL, 0.4, 0.05, half * 2 + 0.84, into(0.12), y + h + 0.35, z);
    for (let k = -5; k <= 5; k++) if (Math.abs(k) > 1) parts.push(tinted(new THREE.SphereGeometry(0.05, 8, 5).scale(0.4, 1, 1).translate(into(0.2), y + h + 0.16, z + k * 0.22), BRASS));
    box(0x2f9e4f, 0.03, 0.14, 0.42, into(0.21), y + h + 0.165, z);
    box(0xe9fff0, 0.02, 0.035, 0.22, into(0.225), y + h + 0.165, z);
    // A level landing where a step of the floor would run through the door
    const edge = STEP.from + Math.floor((z - STEP.from) / STEP.deep) * STEP.deep;
    if (z > STEP.from && edge > z - half - 0.3) {
      const from = z - LANDING.half;
      box(0xe2d6c4, LANDING.deep, STEP.high, edge - from, into(LANDING.deep / 2), y - STEP.high / 2 + 0.002, (from + edge) / 2);
      box(GOLD, LANDING.deep, 0.02, 0.05, into(LANDING.deep / 2), y + 0.006, from + 0.025);
      box(GOLD, 0.05, 0.02, edge - from, into(LANDING.deep - 0.025), y + 0.006, (from + edge) / 2);
    }
    if (!open) return;
    // Marigolds over the door and down both sides
    const bead = (dy: number, dz: number, k: number) => parts.push(tinted(new THREE.SphereGeometry(0.055, 7, 5).translate(into(0.25), y + dy, z + dz), k % 5 === 4 ? 0xc5303a : k % 2 ? 0xf39a12 : 0xf7c52b));
    for (let k = 0; k <= 36; k++) bead(h + 0.02 - 0.2 * Math.abs(Math.sin((k / 36) * Math.PI * 4)), (k / 36 - 0.5) * (half * 2 + 0.24), k);
    for (const s of [-1, 1]) for (let k = 0; k < 11; k++) bead(h - 0.06 - k * 0.09, s * (half + 0.12), k);
    // The passage: it turns the corner, so people come into sight from the side
    const [far, z0, z1] = [3.6, z - 1.5, z + 6];
    const mid = wallX + side * (far / 2 + 0.03); // just behind the wall, or its edges shine through
    const long = z1 - z0;
    box(0xe2d6c4, far, 0.1, long, mid, y - 0.05, (z0 + z1) / 2);
    box(TEAK, 0.26, 0.024, half * 2, wallX, y + 0.004, z);
    box(0x9a2f2c, far, 0.012, 1.7, mid, y + 0.006, z);
    box(0xf6efe2, far, 0.1, long, mid, y + 3.2, (z0 + z1) / 2);
    box(0xefe3cf, 0.1, 3.2, long, wallX + side * far, y + 1.6, (z0 + z1) / 2);
    box(0xe7d8c0, far, 3.2, 0.1, mid, y + 1.6, z0);
    box(0xe7d8c0, far, 3.2, 0.1, mid, y + 1.6, z1);
    for (const d of [-1.25, 1.25]) box(BRASS, 0.03, 2.1, 0.05, wallX + side * (far - 0.07), y + 1.5, z + d);
    for (const d of [0.45, 2.55]) box(BRASS, 0.03, 0.05, 2.55, wallX + side * (far - 0.07), y + d, z);
    box(TAN, 0.02, 2.05, 2.45, wallX + side * (far - 0.06), y + 1.5, z);
    add(new THREE.PlaneGeometry(1.2, 0.5).rotateX(Math.PI / 2), glow(null, 0xfff1d0), wallX + side * 2, y + 3.14, z);
  };
  const sideLamps: Placement3D[] = [];
  const wallMap = tiled(wallBay(), bays, 1);
  for (const side of [-1, 1]) {
    box(TAN, 0.3, CEIL - AISLE + 1.6, length, side * (NAVE + 0.15), (CEIL + AISLE) / 2 + 0.8, midZ);
    box(GREY, 0.5, 0.34, length, side * (NAVE + 0.1), AISLE + 0.1, midZ);
    for (let i = 0; i <= bays * 2; i++) box(0xa8835c, 0.02, CEIL - AISLE - 0.3, 0.05, side * (NAVE - 0.01), (CEIL + AISLE) / 2 + 0.15, FRONT + (i * bay) / 2);
    parts.push(tinted(new THREE.PlaneGeometry(HALF_W - NAVE, length).rotateX(Math.PI / 2).translate((side * (HALF_W + NAVE)) / 2, AISLE, midZ), WALL));
    // The wall is open where the men come in
    const face = new THREE.Shape([[-length / 2, -AISLE / 2], [length / 2, -AISLE / 2], [length / 2, AISLE / 2], [-length / 2, AISLE / 2]].map(([a, b]) => new THREE.Vector2(a, b)));
    const [gap, sill] = [side * (MEN_DOOR - midZ), floorAt(MEN_DOOR) - AISLE / 2];
    face.holes.push(new THREE.Path([[gap - DOOR.half, sill], [gap - DOOR.half, sill + DOOR.h], [gap + DOOR.half, sill + DOOR.h], [gap + DOOR.half, sill]].map(([a, b]) => new THREE.Vector2(a, b))));
    const wallGeo = new THREE.ShapeGeometry(face);
    const [at, uv] = [wallGeo.getAttribute("position"), wallGeo.getAttribute("uv")];
    for (let i = 0; i < at.count; i++) uv.setXY(i, at.getX(i) / length + 0.5, at.getY(i) / AISLE + 0.5);
    const wall = add(wallGeo, new THREE.MeshStandardMaterial({ map: wallMap, roughness: 0.8 }), side * HALF_W, AISLE / 2, midZ);
    wall.rotation.y = (-side * Math.PI) / 2;
    for (let i = 0; i < bays; i++) {
      const z = FRONT + (i + 0.5) * bay;
      if (i < bays - 1) pillars.push({ x: side * (NAVE + 0.35), z: z + bay / 2 });
      for (const dz of [-1.6, 1.6]) sideLamps.push({ x: side * 22.9, y: AISLE - 0.02, z: z + dz });
      if (i % 3 === 1) {
        sideDoor(side, z, i === 4);
      }
    }
  }
  plain(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 10), glow(null, 0xfffaf0), sideLamps);
  const horn = [[0.4, 0], [0.4, 3.6], [0.42, 4.4], [0.5, 5.1], [0.66, 5.7], [0.9, 6.15], [0.98, 6.25], [0.98, 6.42]];
  plain(new THREE.LatheGeometry(horn.map(([r, y]) => new THREE.Vector2(r, y)), light ? 16 : 26), flat(0xfaf7f0, { roughness: 0.5 }), pillars);

  // Back wall with the way in
  const top = floorAt(BACK - 0.01);
  box(WALL, HALF_W * 2, CEIL + 0.4, 0.4, 0, CEIL / 2, BACK + 0.2);
  for (const x of [-12, 0, 12]) {
    box(WOOD, 3.2, 2.8, 0.2, x, top + 1.4, BACK - 0.05);
    box(0x5f3a1c, 0.06, 2.7, 0.24, x, top + 1.35, BACK - 0.05);
  }

  // ---- front wall: a wide low arch over the stage and an arch for each screen ----
  const front = new THREE.Shape();
  front.moveTo(-NAVE, 0);
  front.lineTo(NAVE, 0);
  front.lineTo(NAVE, CEIL);
  front.lineTo(-NAVE, CEIL);
  const opening = (x: number, half: number, low: number, spring: number, high: number) => {
    const p = new THREE.Path();
    p.moveTo(x - half, low);
    p.lineTo(x - half, spring);
    p.quadraticCurveTo(x, high * 2 - spring, x + half, spring);
    p.lineTo(x + half, low);
    front.holes.push(p);
    // White rounded edge along the arch
    const edge = [new THREE.Vector3(x - half, low, 0), ...Array.from({ length: 21 }, (_, i) => {
      const t = i / 20;
      return new THREE.Vector3(x - half + t * half * 2, spring + (high - spring) * 4 * t * (1 - t), 0);
    }), new THREE.Vector3(x + half, low, 0)];
    parts.push(tinted(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge, false, "catmullrom", 0.05), 80, 0.07, 6).translate(0, 0, FRONT + 0.02), 0xffffff));
  };
  opening(0, 9, STAGE_H, 6.2, 7.2);
  for (const s of [-1, 1]) opening(s * SCREEN.x, 3.72, 1.95, 6.25, 7.1);
  parts.push(tinted(new THREE.ExtrudeGeometry(front, { depth: 0.7, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, FRONT - 0.7), WALL));
  for (const s of [-1, 1]) {
    box(TAN, 7.6, 6, 0.1, s * SCREEN.x, 4.5, FRONT - 0.78);
    box(BLACK, SCREEN.w + 0.16, SCREEN.h + 0.16, 0.1, s * SCREEN.x, SCREEN.y, SCREEN.z - 0.07);
    // Fluted strips between the arches, and the plain wall in front of the sides with a door
    for (const x of [9.7, 10.4, 18.95]) for (const d of [-0.12, 0, 0.12]) box(0xe6dfd1, 0.05, 6.4, 0.05, s * (x + d), 3.6, FRONT + 0.02);
    box(WALL, HALF_W - NAVE, AISLE, 0.3, (s * (HALF_W + NAVE)) / 2, AISLE / 2, FRONT - 0.15);
    box(0x5b86ad, 1.7, 2.4, 0.1, s * 22.8, 1.2, FRONT + 0.05);
    box(GOLD, NAVE - 10, 0.05, 0.06, (s * (NAVE + 10)) / 2, 7.55, FRONT + 0.02);
  }
  // Golden lotus medallion over the stage
  const medal = [tinted(new THREE.CylinderGeometry(0.56, 0.56, 0.08, 32).rotateX(Math.PI / 2), GOLD), tinted(new THREE.CylinderGeometry(0.48, 0.48, 0.1, 32).rotateX(Math.PI / 2), 0xf3e2bd)];
  for (let i = 0; i < 12; i++) medal.push(tinted(new THREE.SphereGeometry(0.1, 8, 6).scale(0.6, 1.9, 0.4).translate(0, 0.25, 0.06).rotateZ((i / 12) * Math.PI * 2), i % 2 ? 0xd9732e : GOLD));
  parts.push(...medal.map((m) => m.translate(0, 7.95, FRONT + 0.05)));

  // ---- stage: wooden back wall, gold drape, the white seat of honour ----
  const depth = FRONT - STAGE_BACK;
  box(0xb98a5c, 19, STAGE_H, depth, 0, STAGE_H / 2, (FRONT + STAGE_BACK) / 2 + 0.05);
  box(0x7a4a2a, 18, 0.07, 0.3, 0, STAGE_H + 0.01, FRONT + 0.1);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) box(0xd9c7a8, 1.6, 0.32 * (4 - i), 0.34, s * 8.1, 0.16 * (4 - i), FRONT + 0.3 + i * 0.34);
  box(TAN, 19, 8, 0.2, 0, 4.2, STAGE_BACK);
  for (let i = -6; i <= 6; i++) box(0xb08a5f, 0.05, 6.4, 0.04, i * 1.5, 4.4, STAGE_BACK + 0.12);
  for (const y of [3, 5]) box(0xb08a5f, 19, 0.04, 0.04, 0, y, STAGE_BACK + 0.12);
  for (const s of [-1, 1]) box(TAN, 0.2, 8, depth, s * 9.4, 4.2, (FRONT + STAGE_BACK) / 2);
  box(0xead7b6, 19, 0.1, depth, 0, 7.4, (FRONT + STAGE_BACK) / 2);
  const swag = new THREE.CircleGeometry(0.75, 14, Math.PI, Math.PI).scale(1, 0.62, 1);
  plain(swag, flat(0xd8a94a, { roughness: 0.5, side: THREE.DoubleSide }), Array.from({ length: 14 }, (_, i) => ({ x: -9.1 + i * 1.4, y: 6.75, z: STAGE_BACK + 0.3 + (i % 2) * 0.05 })));
  box(0xd8a94a, 19, 0.5, 0.08, 0, 7, STAGE_BACK + 0.25);

  const Z = -38;
  const LACE = 0xfbf7f1;
  for (const [w, h, d, y] of [[13, 0.3, 2.6, 0.15], [12, 0.34, 2.1, 0.47], [10.8, 0.34, 1.7, 0.81]]) box(LACE, w, h, d, 0, STAGE_H + y, Z + (2.6 - d) / 3);
  for (const [w, y, d] of [[13, 0.3, 1.31], [12, 0.64, 1.22], [10.8, 0.98, 1.15]]) box(0xd46a7f, w, 0.035, 0.03, 0, STAGE_H + y - 0.05, Z + d);
  /** Lace wheel: petals round a red heart. */
  const wheel = (x: number, y: number, z: number, r: number) => {
    parts.push(tinted(new THREE.TorusGeometry(r, r * 0.09, 6, 26).translate(x, y, z), LACE), tinted(new THREE.TorusGeometry(r * 0.62, r * 0.06, 6, 22).translate(x, y, z), 0xd46a7f), tinted(new THREE.SphereGeometry(r * 0.2, 10, 8).translate(x, y, z), 0xb8324f));
    for (let i = 0; i < 12; i++) {
      const petal = new THREE.SphereGeometry(r * 0.2, 6, 5).scale(0.62, 1.5, 0.3).translate(0, r * 0.72, 0).rotateZ((i / 12) * Math.PI * 2).translate(x, y, z);
      parts.push(tinted(petal, i % 2 ? LACE : 0xf0d9d2));
    }
  };
  // Five backs with pointed crests, wheels between them, and the picture of the murtis in the middle
  for (const [x, w, h] of [[0, 2.7, 2.7], [-2.5, 1.7, 1.75], [2.5, 1.7, 1.75], [-4.4, 1.6, 1.45], [4.4, 1.6, 1.45]]) {
    const y = STAGE_H + 0.98;
    box(LACE, w, h, 0.16, x, y + h / 2, Z - 0.3);
    box(x ? 0xf2cfae : 0xf6e6c6, w - 0.3, h - 0.35, 0.04, x, y + h / 2, Z - 0.2);
    for (const s of [-1, 1]) {
      parts.push(tinted(new THREE.CylinderGeometry(0.07, 0.09, h + 0.2, 8).translate(x + (s * w) / 2, y + h / 2, Z - 0.22), LACE));
      parts.push(tinted(new THREE.SphereGeometry(0.11, 8, 6).scale(1, 1.4, 1).translate(x + (s * w) / 2, y + h + 0.25, Z - 0.22), GOLD));
    }
    for (let i = -3; i <= 3; i++) parts.push(tinted(new THREE.SphereGeometry(w * 0.09, 8, 6).scale(0.7, 1.9 - Math.abs(i) * 0.3, 0.4).translate(x + i * w * 0.12, y + h + 0.12 - Math.abs(i) * 0.03, Z - 0.25), i % 2 ? 0xd46a7f : LACE));
    if (x) {
      box(0xe8761c, w * 0.5, 0.34, 0.5, x, y + 0.2, Z + 0.05);
      box(0xd9651a, w * 0.5, 0.6, 0.14, x, y + 0.5, Z - 0.14);
    }
  }
  for (const s of [-1, 1]) {
    wheel(s * 1.62, STAGE_H + 3.3, Z - 0.16, 0.42);
    wheel(s * 3.45, STAGE_H + 3.0, Z - 0.16, 0.62);
    wheel(s * 5.6, STAGE_H + 1.25, Z + 0.35, 0.72);
    wheel(s * 6.5, STAGE_H + 0.75, Z + 0.5, 0.5);
  }
  wheel(0, STAGE_H + 4.25, Z - 0.2, 0.46);
  let gone = false;
  new THREE.TextureLoader().load("/images/murti/middle.webp", (t) => {
    if (gone) return t.dispose();
    t.colorSpace = THREE.SRGBColorSpace;
    const { width, height } = t.image as { width: number; height: number };
    const k = Math.min(2.3 / width, 2.2 / height);
    add(new THREE.PlaneGeometry(width * k, height * k), glow(t, 0xeee6dc), 0, STAGE_H + 0.98 + 1.3, Z - 0.16);
  });
  // Speaker's stand on the left, and black boxes of sound along the edge
  box(LACE, 0.8, 1.15, 0.5, -7.4, STAGE_H + 0.57, FRONT - 2.2);
  box(0xd46a7f, 0.5, 0.6, 0.02, -7.4, STAGE_H + 0.6, FRONT - 1.94);
  for (const x of [-5.4, -1.8, 1.8, 5.4]) box(BLACK, 0.7, 0.32, 0.45, x, STAGE_H + 0.18, FRONT - 0.5);

  // ---- hung from the ceiling: sound boxes, the bar of stage lights, fans ----
  const hung = (x: number, y: number, z: number, w: number, h: number) => {
    box(BLACK, w, h, 0.7, x, y, z);
    box(0x3d3f42, w - 0.1, h - 0.1, 0.03, x, y, z + 0.36);
    for (const s of [-1, 1]) box(BLACK, 0.03, CEIL - y, 0.03, x + s * w * 0.42, (CEIL + y) / 2, z);
  };
  for (const s of [-1, 1]) {
    for (const [z, y] of [[-24, 7.9], [-6, 8.2], [14, 8.4]]) hung(s * 10.2, y, z, 1.7, 0.9);
    hung(s * 9.7, 8.3, FRONT + 1.6, 0.5, 1.1);
  }
  box(0x3d3f42, 17, 0.07, 0.07, 0, 8.75, FRONT + 2.4);
  for (let i = 0; i < 15; i++) box(BLACK, 0.26, 0.34, 0.3, -8.1 + i * 1.16, 8.5, FRONT + 2.4);
  plain(new THREE.CircleGeometry(0.1, 10).rotateX(Math.PI), glow(null, 0xfff6e0), Array.from({ length: 15 }, (_, i) => ({ x: -8.1 + i * 1.16, y: 8.5, z: FRONT + 2.24 })));
  // Six big helicopter fans: long slim blades with tips turned up, turning slowly
  const SPAN = 3.4;
  const blade = (r: number) => [
    tinted(new THREE.BoxGeometry(SPAN - 0.3, 0.03, 0.3).rotateX(0.16).translate(SPAN / 2 + 0.15, 0, 0).rotateY(r), 0xd3d5d6),
    tinted(new THREE.BoxGeometry(0.03, 0.15, 0.3).rotateX(0.16).translate(SPAN, 0.06, 0).rotateY(r), 0xc0392b),
    tinted(new THREE.BoxGeometry(0.42, 0.05, 0.13).translate(0.36, 0.01, 0).rotateY(r), 0x55585c),
  ];
  const fanGeo = mergeTinted([
    ...[0, 1, 2, 3, 4, 5].flatMap((i) => blade((i * Math.PI) / 3)),
    tinted(new THREE.CylinderGeometry(0.26, 0.26, 0.12, 20), 0x55585c),
    tinted(new THREE.CylinderGeometry(0.17, 0.22, 0.34, 16).translate(0, 0.22, 0), 0xe9eaea),
    tinted(new THREE.SphereGeometry(0.2, 14, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1, 0.45, 1).translate(0, -0.05, 0), 0xe9eaea),
    tinted(new THREE.CylinderGeometry(0.045, 0.045, 1.2, 8).translate(0, 0.9, 0), 0x55585c),
    tinted(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 14).translate(0, 1.46, 0), 0xe9eaea),
  ]);
  const fanSpots: THREE.Vector3[] = [];
  for (const z of [-15, 4, 24]) for (const x of [-7.8, 7.8]) fanSpots.push(new THREE.Vector3(x, CEIL - 1.5, z));
  const fans = plain(fanGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), fanSpots.map((p) => ({ x: p.x, y: p.y, z: p.z })));
  add(mergeTinted(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }));

  // Flowers along the edge of the stage
  const petals: Placement3D[] = [];
  for (let i = 0; i < 180; i++) petals.push({ x: -8.7 + (i / 179) * 17.4, y: STAGE_H + 0.09 + (i % 3) * 0.05, z: FRONT - 0.08 - (i % 2) * 0.12, color: [0xf39a12, 0xf7c52b, 0xfdf6ee, 0xc42a3a][i % 4], scale: 0.8 + rand() * 0.5 });
  plain(new THREE.IcosahedronGeometry(0.085, 1), flat(0xffffff), petals);

  // ---- a place for everyone: sants first, men in front, women behind a clear gap ----
  const men: Placement3D[] = [];
  const women: Placement3D[] = [];
  const sants: Placement3D[] = [];
  const [stepX, stepZ] = light ? [0.9, 1.165] : [0.6, 0.873];
  for (let z = FRONT + 3.4; z < BACK - 2.4; z += stepZ) {
    if (z > 5 && z < 8) continue;
    // Whole rows on each step, never over its edge
    const at = z < STEP.from ? z : STEP.from + Math.floor((z - STEP.from) / STEP.deep) * STEP.deep + 0.5 + (Math.floor(((z - STEP.from) % STEP.deep) / stepZ) * stepZ);
    const group = z < FRONT + 5.4 ? sants : z < 6 ? men : women;
    const colours = group === men ? MEN : group === women ? WOMEN : [ORANGE, 0xdf6a14, 0xf08327];
    for (let x = 1.15; x < NAVE - 1; x += stepX) {
      for (const side of [-1, 1]) {
        if (rand() < 0.045) continue;
        group.push({
          x: side * x + (rand() - 0.5) * 0.14,
          y: floorAt(at),
          z: at + (rand() - 0.5) * 0.12,
          rotY: Math.atan2(side * x * 0.6, z - STAGE_BACK) + (rand() - 0.5) * 0.3,
          scale: 0.94 + rand() * 0.14,
          color: colours[Math.floor(rand() * colours.length)],
        });
      }
    }
  }
  // Sants on the stage, turned towards the middle
  for (const side of [-1, 1]) for (let i = 0; i < 4; i++) for (const row of [0, 1]) sants.push({ x: side * (5 + i * 0.95), y: STAGE_H, z: FRONT - 3.6 - row * 0.95, rotY: Math.PI - side * 0.75, color: ORANGE });
  const cloth = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const skin = new THREE.MeshLambertMaterial({ vertexColors: true });

  // Two places stay free: one among the men and one among the women, for the visitor
  const free = (group: Placement3D[], x: number, z: number): Placement3D => {
    const far = (p: Placement3D) => Math.abs(p.x - x) + Math.abs(p.z - z);
    const best = group.reduce((a, b) => (far(b) < far(a) ? b : a));
    group.splice(group.indexOf(best), 1);
    return { ...best, x: best.x, rotY: Math.atan2(best.x * 0.6, best.z - STAGE_BACK) };
  };
  const place: Record<Visitor, Placement3D> = { man: free(men, 5.2, -11), woman: free(women, -2.6, 13) };

  // The order in which they come: sants, then the front rows before the back ones, but never quite in line
  type Seat = Placement3D & { woman: boolean; turn: number };
  const seats: Seat[] = [];
  for (const [group, woman, z0, z1] of [[men, false, FRONT, 6], [women, true, 7, BACK]] as const) {
    for (const p of group) seats.push({ ...p, woman, turn: 0.04 + ((p.z - z0) / (z1 - z0)) * 0.62 + rand() * 0.34 });
  }
  for (const p of sants) seats.push({ ...p, woman: false, turn: rand() * 0.12 });
  seats.sort((a, b) => a.turn - b.turn);
  seats.forEach((p, i) => (p.turn = i));

  const seated: Array<{ mesh: THREE.InstancedMesh; turns: number[] }> = [];
  for (const woman of [false, true]) {
    const shape = seatedPerson(woman);
    for (const list of tiles(seats.filter((p) => p.woman === woman), 12)) {
      list.sort((a, b) => a.turn - b.turn);
      for (const [geo, mat, coloured] of [[shape.clothes, cloth, true], [shape.head, skin, false]] as const) {
        const mesh = instances(geo, mat, coloured ? list : list.map((p) => ({ ...p, color: undefined })));
        mesh.computeBoundingSphere();
        mesh.frustumCulled = true;
        mesh.castShadow = mesh.receiveShadow = false;
        seated.push({ mesh, turns: list.map((p) => p.turn) });
        scene.add(mesh);
      }
    }
  }

  // ---- people on their way in: women from the back down the middle aisle, men by their own side doors ----
  const groundAt = (x: number, z: number) => floorAt(Math.abs(x) > HALF_W - LANDING.deep && (Math.abs(x) > HALF_W || Math.abs(z - MEN_DOOR) < LANDING.half) ? MEN_DOOR : z);
  const LANE = 18.95;
  /** From the door down an aisle, then along the row to the place. */
  const wayTo = (p: Placement3D, woman: boolean): THREE.Vector2[] => {
    const side = p.x < 0 ? -1 : 1;
    const lane = side * (woman ? 0.5 : LANE);
    // Not all in one line through the door
    const door = MEN_DOOR + ((Math.abs(p.x * 7.3) % 1) - 0.5) * 0.9;
    const start = woman ? [[lane, BACK - 0.7]] : [[side * (HALF_W + 2.4), MEN_DOOR + 5], [side * (HALF_W + 2.4), door], [lane, door]];
    return [...start, [lane, p.z + 0.4], [p.x, p.z + 0.4], [p.x, p.z]].map(([x, z]) => new THREE.Vector2(x, z));
  };
  const lengthOf = (way: THREE.Vector2[]) => way.slice(1).reduce((sum, q, i) => sum + q.distanceTo(way[i]), 0);
  /** Where someone stands after `gone` metres, and which way they face. */
  const along = (way: THREE.Vector2[], gone: number) => {
    let left = gone;
    for (let i = 1; i < way.length; i++) {
      const [a, b] = [way[i - 1], way[i]];
      const len = a.distanceTo(b);
      if (left <= len || i === way.length - 1) {
        const k = len ? Math.min(1, left / len) : 1;
        return { x: a.x + (b.x - a.x) * k, z: a.y + (b.y - a.y) * k, turn: Math.atan2(b.x - a.x, b.y - a.y), last: i === way.length - 1 ? k : 0 };
      }
      left -= len;
    }
    return { x: way[0].x, z: way[0].y, turn: 0, last: 0 };
  };
  const WALKERS = light ? 40 : 84; // so many are on their way at a time
  const walking = [false, true].map((woman) =>
    [-1, 0, 1].map((stride) => {
      const shape = walkingPerson(woman, stride);
      return ([[shape.clothes, cloth], [shape.head, skin]] as const).map(([geo, mat], i) => {
        const mesh = new THREE.InstancedMesh(weld(geo), mat, WALKERS);
        if (!i) mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(WALKERS * 3).fill(1), 3);
        mesh.frustumCulled = false;
        mesh.count = 0;
        scene.add(mesh);
        return mesh;
      });
    })
  );
  let fill = 0;
  let shownFill = -1;
  let coming = true;
  const ways = new Map<number, { way: THREE.Vector2[]; length: number }>();
  const body = new THREE.Object3D();
  const tint = new THREE.Color();
  const updatePeople = () => {
    if (fill === shownFill) return;
    shownFill = fill;
    // The first are on their way as the doors open, the last sits down when the hall is full
    const at = fill * seats.length;
    for (const { mesh, turns } of seated) {
      let [lo, hi] = [0, turns.length];
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (turns[mid] < at) lo = mid + 1;
        else hi = mid;
      }
      mesh.count = lo;
      mesh.visible = lo > 0;
    }
    walking.flat(2).forEach((m) => (m.count = 0));
    if (coming && fill > 0 && fill < 1) {
      const next = Math.ceil(at);
      for (const k of ways.keys()) if (k < next) ways.delete(k);
      for (let i = next; i < Math.min(seats.length, next + WALKERS); i++) {
        const p = seats[i];
        let w = ways.get(i);
        if (!w) {
          const way = wayTo(p, p.woman);
          ways.set(i, (w = { way, length: lengthOf(way) }));
        }
        // A near place is reached sooner, so that person comes in later
        const share = Math.min(1, w.length / 58);
        const done = 1 - (i - at) / WALKERS;
        if (done < 1 - share) continue;
        const gone = ((done - (1 - share)) / share) * w.length;
        const here = along(w.way, gone);
        const step = Math.sin(gone * 4.3 + i);
        const [clothes, head] = walking[p.woman ? 1 : 0][step > 0.4 ? 2 : step < -0.4 ? 0 : 1];
        const floor = groundAt(here.x, here.z);
        body.position.set(here.x, floor + Math.max(0, (p.y ?? 0) - floor) * here.last + Math.abs(step) * 0.02, here.z);
        body.rotation.y = here.turn;
        body.scale.setScalar((p.scale ?? 1) * 0.98);
        body.updateMatrix();
        clothes.setMatrixAt(clothes.count, body.matrix);
        clothes.setColorAt(clothes.count++, tint.setHex(p.color ?? 0xffffff));
        head.setMatrixAt(head.count++, body.matrix);
      }
    }
    for (const m of walking.flat(2)) {
      m.visible = m.count > 0;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  };

  // ---- the visitor ----
  const PACE = 3.1; // metres a second; brisk, so nobody waits long for a seat
  let guest: { who: Visitor; walk: DevoteeRig3D; sit: DevoteeRig3D; way: THREE.Vector2[]; length: number; since: number; seated: boolean } | null = null;
  const guests: Partial<Record<Visitor, [DevoteeRig3D, DevoteeRig3D]>> = {};
  const sendGuestAway = () => {
    if (guest) guest.walk.group.visible = guest.sit.group.visible = false;
    guest = null;
  };
  const welcome = (who: Visitor) => {
    sendGuestAway();
    const [walk, sit] = (guests[who] ??= [createDevoteeFigure3D(who, "walk", VISITOR_LOOK[who]), createDevoteeFigure3D(who, "darshan-sitting", VISITOR_LOOK[who])]);
    const p = place[who];
    sit.group.position.set(p.x, p.y ?? 0, p.z);
    sit.group.rotation.y = (p.rotY ?? 0) + Math.PI;
    sit.group.visible = false;
    walk.group.visible = true;
    scene.add(walk.group, sit.group);
    const way = wayTo(p, who === "woman");
    guest = { who, walk, sit, way, length: lengthOf(way), since: -1, seated: false };
  };
  let guestSeen = 0;
  const eyes = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  const inDoor = new THREE.Vector3();
  /** Walks the visitor on and keeps the view just behind. True while that leads the camera. */
  const followGuest = (tSec: number, camera: THREE.PerspectiveCamera) => {
    if (!guest) return false;
    if (guest.since < 0) guest.since = tSec;
    const gone = (tSec - guest.since) * PACE;
    // By time, not by picture: a slow phone keeps up as well
    const glide = 1 - Math.exp(-3.6 * Math.max(0, tSec - guestSeen));
    guestSeen = tSec;
    const p = place[guest.who];
    const here = along(guest.way, Math.min(gone, guest.length));
    const y = groundAt(here.x, here.z);
    const first = gone < 0.1;
    if (gone < guest.length) {
      guest.walk.group.position.set(here.x, y, here.z);
      const turn = guest.walk.group.rotation;
      const off = Math.atan2(Math.sin(here.turn - turn.y), Math.cos(here.turn - turn.y));
      turn.y = first ? here.turn : turn.y + off * Math.min(1, glide * 2.3);
      applyWalkPose(guest.walk, Math.sin(gone * 3.6) * 0.42);
    } else if (!guest.seated) {
      guest.seated = true;
      guest.walk.group.visible = false;
      guest.sit.group.visible = true;
    }
    // Behind and above, a little towards the middle so no pillar comes between; closer once seated
    const rest = THREE.MathUtils.smoothstep(gone, guest.length - 5, guest.length + 5);
    const toMid = here.x > 0 ? -1 : 1;
    const wide = guest.who === "man" ? 2.6 : 0;
    eyes.set(here.x + toMid * wide * (1 - rest), y + THREE.MathUtils.lerp(3.2, 2.35, rest), Math.min(BACK - 0.6, here.z + THREE.MathUtils.lerp(4.4, 2.7, rest)));
    ahead.set(p.x * 0.4 * rest + here.x * (1 - rest), THREE.MathUtils.lerp(y + 1.1, SCREEN.y - 0.4, rest), THREE.MathUtils.lerp(here.z - 3, SCREEN.z, rest));
    if (guest.who === "man") {
      // First from inside the hall, as he comes in by the door; then along behind him
      const side = Math.sign(p.x) || 1;
      const k = THREE.MathUtils.smoothstep(gone, 12.5, 17);
      const from = floorAt(MEN_DOOR);
      eyes.lerpVectors(inDoor.set(side * 17.2, from + 2.7, MEN_DOOR + 0.9), eyes, k);
      ahead.lerpVectors(inDoor.set(side * HALF_W, from + 1.35, MEN_DOOR), ahead, k);
    }
    if (first) {
      camera.position.copy(eyes);
      lookAt.copy(ahead);
    } else {
      camera.position.lerp(eyes, glide);
      lookAt.lerp(ahead, glide);
    }
    camera.lookAt(lookAt);
    return gone < guest.length + 6;
  };

  // The two screens, with a card while there is no live picture
  const { w: sw, h: sh, x: sx, y: sy, z: sz } = SCREEN;
  const card = glow(titleCard("લાઇવ દર્શન ટૂંક સમયમાં • Live soon"));
  for (const s of [-1, 1]) add(new THREE.PlaneGeometry(sw, sh), card, s * sx, sy, sz);

  // ---- the live picture, laid exactly over both screens (on phones over the right one only, to save data) ----
  const css = new CSS3DRenderer();
  Object.assign(css.domElement.style, { position: "absolute", inset: "0", pointerEvents: "none", display: "none" });
  o.overlay.appendChild(css.domElement);
  const cssScene = new THREE.Scene();
  let link: string | undefined;
  let shown: CSS3DObject[] = [];
  const removeVideo = () => {
    for (const s of shown) {
      s.element.querySelector("video")?.pause();
      cssScene.remove(s);
      s.element.remove();
    }
    shown = [];
  };
  const showVideo = () => {
    const video = parseLiveVideo(link);
    if (shown.length || !video) return;
    for (const side of light ? [1] : [-1, 1]) shown.push(videoFrame(video, side));
  };
  const videoFrame = (video: LiveVideo, side: number) => {
    const frame = document.createElement("div");
    Object.assign(frame.style, { width: `${PX}px`, height: `${(PX * sh) / sw}px`, background: "#000", pointerEvents: "auto" });
    const el = document.createElement(video.kind === "youtube" ? "iframe" : "video");
    Object.assign(el.style, { width: "100%", height: "100%", border: "0", display: "block" });
    if (el instanceof HTMLIFrameElement) {
      el.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      el.referrerPolicy = "strict-origin-when-cross-origin";
      el.title = "Live";
    } else {
      Object.assign(el, { autoplay: true, muted: true, controls: true, playsInline: true });
    }
    el.src = video.src;
    frame.appendChild(el);
    const screen = new CSS3DObject(frame);
    screen.element.style.pointerEvents = "auto";
    screen.position.set(side * sx, sy, sz + 0.01);
    screen.scale.setScalar(sw / PX);
    cssScene.add(screen);
    return screen;
  };

  // ---- the visitor's view ----
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 140);
  const controls = new OrbitControls(camera, o.dom);
  controls.enabled = false;
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.rotateSpeed = -0.45; // drag the picture itself, as when turning one's head
  controls.zoomSpeed = 5;
  controls.minDistance = 0.4;
  controls.maxDistance = 14;
  controls.maxPolarAngle = Math.PI * 0.72;
  let inside = false;
  let since = 0;
  let wasFree = false;
  let followingGuest = false;
  const gaze = new THREE.Vector3();
  const lookAt = new THREE.Vector3();
  /** The seat, and where it looks: stage and both screens, or on a narrow phone one screen while live, else the stage */
  const seat = () => {
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
    const narrow = camera.aspect < 1;
    const x = narrow && shown.length ? sx : 0;
    const wide = x ? sw * 0.6 : narrow ? 7.6 : sx + sw * 0.56;
    const z = THREE.MathUtils.clamp(sz + wide / half, -20, 30);
    return { x, z, y: floorAt(z) + 3.3 };
  };
  const spin = new THREE.Object3D();
  return {
    resize: (w, h) => {
      fitRoomCamera(camera, w, h);
      css.setSize(w, h);
    },
    render: (renderer, tSec, free) => {
      if (!inside) {
        inside = true;
        wasFree = false;
        since = tSec;
        css.domElement.style.display = "block";
        showVideo();
      }
      updatePeople();
      if (guest && !guest.seated) free = false;
      followingGuest = !free && followGuest(tSec, camera);
      if (followingGuest) {
        controls.enabled = false;
      } else if (free) {
        if (!wasFree && guest) {
          // Look round from the visitor's own place
          camera.getWorldDirection(gaze);
          controls.target.copy(camera.position).addScaledVector(gaze, 4);
        } else if (!wasFree) {
          const { x, y, z } = seat();
          camera.position.set(x, y + 0.6, Math.min(36, z + 3));
          controls.target.set(x, y + 0.6, Math.min(36, z + 3) - 4);
        }
        controls.enabled = true;
        controls.update();
        // Stay between the pillars and above the heads, and keep a point just ahead to turn about
        gaze.subVectors(controls.target, camera.position).normalize();
        const p = camera.position;
        p.set(THREE.MathUtils.clamp(p.x, -17, 17), THREE.MathUtils.clamp(p.y, floorAt(p.z) + 2.2, 7.6), THREE.MathUtils.clamp(p.z, -24, 36));
        controls.target.copy(p).addScaledVector(gaze, 4);
      } else {
        controls.enabled = false;
        // From the back of the hall over the sabha to a good seat, then hardly moving
        const t = tSec - since;
        const k = THREE.MathUtils.smootherstep(t, 0.5, 11);
        const to = seat();
        camera.position.set(to.x * k + Math.sin(t * 0.09) * 1.8 * k, THREE.MathUtils.lerp(6, to.y, k), THREE.MathUtils.lerp(36.5, to.z, k));
        lookAt.set(to.x * k, THREE.MathUtils.lerp(4.2, sy + 0.2, k), sz);
        camera.lookAt(lookAt);
      }
      wasFree = free;
      fanSpots.forEach((p, i) => {
        spin.position.copy(p);
        spin.rotation.y = tSec * 3.4 + i;
        spin.updateMatrix();
        fans.setMatrixAt(i, spin.matrix);
      });
      fans.instanceMatrix.needsUpdate = true;
      renderer.render(scene, camera);
      if (shown.length) {
        camera.getWorldDirection(gaze);
        for (const screen of shown) screen.visible = gaze.z < -0.15; // never while looking back at the sabha
        css.render(cssScene, camera);
      }
    },
    leave: () => {
      if (!inside) return;
      inside = false;
      controls.enabled = false;
      css.domElement.style.display = "none";
      removeVideo();
      sendGuestAway();
    },
    setFill: (next, open) => {
      fill = next;
      coming = open;
    },
    welcome,
    settled: () => !!guest?.seated && !followingGuest,
    setVideo: (next) => {
      if (next === link) return;
      link = next;
      removeVideo();
      if (inside) showVideo();
    },
    dispose: () => {
      gone = true;
      removeVideo();
      css.domElement.remove();
      controls.dispose();
      disposeRoom(scene);
    },
  };
}
