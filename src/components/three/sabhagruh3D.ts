import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { CSS3DObject, CSS3DRenderer } from "three/examples/jsm/renderers/CSS3DRenderer.js";
import { parseLiveVideo } from "@/lib/liveVideo";
import { instances, mergeTinted, spreadInstances, tinted, type Placement3D } from "./batch3D";

/*
 * Pramukh Swami Sabhagruh from the inside, after photographs of the real hall: terracotta walls, a white
 * panelled ceiling with light panels, red stage curtains with gold swags and everyone seated on the floor.
 * The hall is a scene of its own (metres; the stage is at -z), so the campus is not drawn while inside.
 */
const HALF_W = 16;
const BACK = 40;
const STAGE_FRONT = -31;
const STAGE_BACK = -40;
const STAGE_H = 1.2;
const CEIL = 9.6;
const PILLAR_X = 11.6;
const SCREEN = { w: 10.4, h: 5.85, y: 4.75, z: -37 };
const PX = 1280;

export interface Sabhagruh3D {
  resize: (w: number, h: number) => void;
  /** Call on every frame inside. `free` lets the visitor look around. */
  render: (renderer: THREE.WebGLRenderer, tSec: number, free: boolean) => void;
  /** Call when the view goes back outside: the video stops */
  leave: () => void;
  setVideo: (link: string | undefined) => void;
  dispose: () => void;
}

function paint(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const tiled = (t: THREE.Texture, x: number, y: number) => {
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(x, y);
  return t;
};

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

/** Lotus panel standing beside the screen, like the painted ones on the real stage. */
const lotusPanel = (ground: string, line: string) =>
  paint(384, 640, (g) => {
    g.fillStyle = "#f7e6ee";
    g.fillRect(0, 0, 384, 640);
    g.fillStyle = ground;
    g.fillRect(26, 26, 332, 588);
    g.strokeStyle = line;
    g.lineWidth = 5;
    g.strokeRect(42, 42, 300, 556);
    g.translate(192, 320);
    for (const [r, n, len] of [[118, 24, 34], [84, 16, 36], [48, 12, 32]]) {
      for (let i = 0; i < n; i++) {
        g.save();
        g.rotate((i / n) * Math.PI * 2);
        g.beginPath();
        g.ellipse(0, -r, len * 0.32, len * 0.62, 0, 0, Math.PI * 2);
        g.fillStyle = "#fff7fb";
        g.fill();
        g.lineWidth = 2.5;
        g.stroke();
        g.restore();
      }
      g.beginPath();
      g.arc(0, 0, r - len * 0.55, 0, Math.PI * 2);
      g.stroke();
    }
    for (const sy of [-1, 1]) {
      g.beginPath();
      g.arc(0, sy * 218, 32, 0, Math.PI * 2);
      g.stroke();
      g.beginPath();
      g.arc(0, sy * 218, 18, 0, Math.PI * 2);
      g.fillStyle = "#fff7fb";
      g.fill();
    }
  });

/** Carved stone screen in a window, with the light of the hour behind it. */
const jaliWindow = (isEvening: boolean) =>
  paint(256, 256, (g) => {
    const glow = g.createLinearGradient(0, 0, 0, 256);
    glow.addColorStop(0, isEvening ? "#2b3557" : "#eaf4ff");
    glow.addColorStop(1, isEvening ? "#51405a" : "#fff3d8");
    g.fillStyle = glow;
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = "#a8764f";
    g.lineWidth = 9;
    for (let x = 0; x <= 256; x += 64) {
      for (let y = 0; y <= 256; y += 64) {
        g.beginPath();
        g.arc(x, y, 38, 0, Math.PI * 2);
        g.stroke();
      }
    }
    g.lineWidth = 26;
    g.strokeStyle = "#8a5637";
    g.strokeRect(0, 0, 256, 256);
  });

/** One person seated cross-legged, facing the stage. Clothes are white here and coloured per person. */
function seatedPerson(woman: boolean): { clothes: THREE.BufferGeometry; head: THREE.BufferGeometry } {
  const lap = new THREE.SphereGeometry(0.29, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.72, 0.86).translate(0, 0, -0.08);
  const body = new THREE.CylinderGeometry(0.175, 0.165, 0.44, 7, 1, true).scale(1, 1, 0.66).translate(0, 0.34, 0.03);
  const shoulders = new THREE.SphereGeometry(0.175, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.12, 0.55, 0.66).translate(0, 0.555, 0.03);
  // Arms bent forward, hands together in the lap
  const arms = [-1, 1].flatMap((side) => [
    new THREE.CylinderGeometry(0.055, 0.05, 0.32, 5, 1, true).rotateZ(side * 0.22).translate(side * 0.215, 0.43, 0),
    new THREE.CylinderGeometry(0.05, 0.042, 0.27, 5, 1, true).rotateX(-1.25).rotateY(side * 0.65).translate(side * 0.16, 0.27, -0.12),
  ]);
  const parts = [lap, body, shoulders, ...arms];
  // The sari's end drawn over the head
  if (woman) parts.push(new THREE.SphereGeometry(0.128, 8, 6, 0, Math.PI).scale(1, 1.18, 1).translate(0, 0.78, 0.03));
  const face = new THREE.SphereGeometry(0.105, 8, 6).scale(0.92, 1.16, 1).translate(0, 0.77, 0.01);
  const hair = new THREE.SphereGeometry(0.113, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.56).scale(0.95, 1.12, 1).rotateX(0.5).translate(0, 0.785, 0.022);
  const neck = new THREE.CylinderGeometry(0.05, 0.058, 0.13, 6, 1, true).translate(0, 0.65, 0.025);
  return {
    clothes: mergeTinted(parts.map((p) => tinted(p, 0xffffff))),
    head: mergeTinted([tinted(neck, 0x9c6a47), tinted(face, 0xa9744f), tinted(hair, 0x17110e)]),
  };
}

const MEN = [0xf7f4ec, 0xf4f1e6, 0xffffff, 0xefe6d2, 0xe9edf2, 0xd9e2ea, 0xf3e3c3, 0xc9d3dc, 0x9fb2c4, 0xe8d3c0];
const WOMEN = [0xb8325a, 0xd9732e, 0x7b2d6e, 0x2f7f6d, 0xe2a93b, 0xa8283a, 0x3f5fa8, 0xd96a8f, 0x6f9a3b, 0xeadcc8];
const ORANGE = 0xe8761c;

export function buildSabhagruh3D(o: { overlay: HTMLElement; dom: HTMLElement; isEvening: boolean; light: boolean }): Sabhagruh3D {
  const { isEvening, light } = o;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x2a1712);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, rotY = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.y = rotY;
    scene.add(m);
    return m;
  };
  const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
  const flat = (color: number, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.82, ...extra });
  const glow = (map: THREE.Texture | null, color = 0xffffff) => new THREE.MeshBasicMaterial({ map, color, toneMapped: false });
  const rand = (() => {
    let s = 20261231;
    return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  })();

  scene.add(new THREE.HemisphereLight(0xfff4e6, 0x9c7a64, 2));
  const fill = new THREE.DirectionalLight(0xffe8c8, 1.1);
  fill.position.set(4, 14, 20);
  const stageLight = new THREE.PointLight(0xffe6c4, 34, 26, 1.3);
  stageLight.position.set(0, 6.4, -28);
  scene.add(fill, stageLight);

  const length = BACK - STAGE_BACK;
  const terracotta = flat(0xbd8464);
  const wood = flat(0x8a4f2a, { roughness: 0.55 });
  const cream = flat(0xf0e2cc);
  const gold = flat(0xd9a441, { roughness: 0.35, metalness: 0.55 });
  const dark = flat(0x1d1b1b, { roughness: 0.6 });

  // Floor of polished stone under long carpets, with the middle aisle left open
  const floorMap = tiled(
    paint(256, 256, (g) => {
      g.fillStyle = "#e6d8c3";
      g.fillRect(0, 0, 256, 256);
      g.strokeStyle = "#cdbb9f";
      g.lineWidth = 3;
      g.strokeRect(0, 0, 256, 256);
    }),
    HALF_W,
    length / 2
  );
  add(new THREE.PlaneGeometry(HALF_W * 2, length).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: floorMap, roughness: 0.4 }), 0, 0, 0);
  const carpet = flat(0x8d2f2c, { roughness: 0.95 });
  for (const side of [-1, 1]) add(new THREE.PlaneGeometry(9.9, 64).rotateX(-Math.PI / 2), carpet, side * 6.2, 0.012, 4.5);

  // Ceiling: white square panels, with rows of light panels among them
  const ceilMap = tiled(
    paint(256, 256, (g) => {
      g.fillStyle = "#f1ece2";
      g.fillRect(0, 0, 256, 256);
      g.strokeStyle = "#a99f90";
      g.lineWidth = 7;
      g.strokeRect(0, 0, 256, 256);
    }),
    HALF_W * 1.25,
    length / 1.6
  );
  add(new THREE.PlaneGeometry(HALF_W * 2, length).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ map: ceilMap, roughness: 0.9, emissive: 0xfff0d8, emissiveIntensity: 0.12 }), 0, CEIL, 0);
  const lamps: Placement3D[] = [];
  for (let z = -26; z <= 37; z += 4.8) for (const x of [-12.8, -7.2, -2.4, 2.4, 7.2, 12.8]) lamps.push({ x, y: CEIL - 0.02, z });
  const plain = (geo: THREE.BufferGeometry, mat: THREE.Material, places: Placement3D[]) => {
    const m = instances(geo, mat, places);
    m.castShadow = m.receiveShadow = false;
    scene.add(m);
    return m;
  };
  plain(new THREE.PlaneGeometry(1.5, 1.5).rotateX(Math.PI / 2), glow(null, 0xfff8e8), lamps);

  // Side walls: wood below, terracotta above, a wide jali window in every bay and small ones up high
  const winMap = jaliWindow(isEvening);
  const wideMap = tiled(winMap.clone(), 2, 1);
  const wide: Placement3D[] = [];
  const small: Placement3D[] = [];
  const doors: Placement3D[] = [];
  const pillars: Placement3D[] = [];
  const bays = 10;
  const bay = 6.6;
  for (const side of [-1, 1]) {
    const x = side * HALF_W;
    box(0.4, CEIL, length, terracotta, x + side * 0.2, CEIL / 2, 0);
    box(0.16, 2.5, length, wood, x - side * 0.08, 1.25, 0);
    box(0.3, 0.18, length, gold, x - side * 0.1, 2.58, 0);
    box(0.36, 0.3, length, cream, x - side * 0.12, 6.5, 0);
    const rotY = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    for (let i = 0; i < bays; i++) {
      const z = -24.5 + i * bay;
      wide.push({ x: x - side * 0.03, y: 4.5, z, rotY });
      for (const dz of [-1.7, 0, 1.7]) small.push({ x: x - side * 0.03, y: 7.85, z: z + dz, rotY });
      if (i % 3 === 1) doors.push({ x: x - side * 0.2, y: 1.25, z, rotY });
      if (i < bays - 1) pillars.push({ x: side * PILLAR_X, z: z + bay / 2 });
    }
  }
  const winGeo = new THREE.PlaneGeometry(1, 1);
  plain(winGeo.clone().scale(4.2, 2.5, 1), glow(wideMap), wide);
  plain(winGeo.clone().scale(1.15, 1.3, 1), glow(winMap), small);
  plain(new THREE.BoxGeometry(2.6, 2.5, 0.16), flat(0x4f2913, { roughness: 0.5 }), doors);

  // Round pillars with a moulded foot and a bracketed head, carrying beams along the hall
  const turned = [[0.62, 0], [0.62, 0.35], [0.5, 0.45], [0.55, 0.62], [0.42, 0.8], [0.4, 3.2], [0.46, 3.3], [0.4, 3.42], [0.39, 7.6], [0.48, 7.75], [0.42, 7.9], [0.62, 8.3], [0.95, 8.75], [0.95, 8.9]];
  plain(new THREE.LatheGeometry(turned.map(([r, y]) => new THREE.Vector2(r, y)), 18), cream, pillars);
  plain(new THREE.TorusGeometry(0.42, 0.05, 6, 18).rotateX(Math.PI / 2), gold, pillars.flatMap((p) => [3.3, 7.75].map((y) => ({ ...p, y }))));
  for (const side of [-1, 1]) box(1.1, CEIL - 8.9, BACK - STAGE_FRONT, terracotta, side * PILLAR_X, (CEIL + 8.9) / 2, (BACK + STAGE_FRONT) / 2);

  // Ceiling fans down both halves
  const blade = (r: number) => new THREE.BoxGeometry(0.72, 0.02, 0.15).translate(0.46, 0, 0).rotateY(r);
  const fanGeo = mergeTinted([
    ...[0, 1, 2].map((i) => tinted(blade((i * Math.PI * 2) / 3), 0xe9dfcf)),
    tinted(new THREE.CylinderGeometry(0.12, 0.12, 0.14, 10), 0x8a6a45),
    tinted(new THREE.CylinderGeometry(0.02, 0.02, 0.85, 5).translate(0, 0.45, 0), 0xe9dfcf),
  ]);
  const fanSpots: THREE.Vector3[] = [];
  for (let z = -18; z <= 36; z += 7.2) for (const x of [-14, -9.4, 9.4, 14]) fanSpots.push(new THREE.Vector3(x, CEIL - 0.88, z));
  const fans = plain(fanGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), fanSpots.map((p) => ({ x: p.x, y: p.y, z: p.z })));

  // Back wall, opposite the stage, with the way in
  box(HALF_W * 2, CEIL, 0.4, terracotta, 0, CEIL / 2, BACK + 0.2);
  box(HALF_W * 2, 2.5, 0.16, wood, 0, 1.25, BACK - 0.08);
  for (const x of [-9, 0, 9]) box(3.2, 3, 0.2, flat(0x4f2913, { roughness: 0.5 }), x, 1.5, BACK - 0.14);

  // Stage: red carpet, a gathered dark front, and steps at both ends
  const depth = STAGE_FRONT - STAGE_BACK;
  box(HALF_W * 2, STAGE_H, depth, flat(0xa3272b, { roughness: 0.95 }), 0, STAGE_H / 2, (STAGE_FRONT + STAGE_BACK) / 2);
  const gathered = (w: number, h: number, fold: number, deep: number) => {
    const geo = new THREE.PlaneGeometry(w, h, Math.round(w * 14), 1);
    const p = geo.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * fold) * deep + Math.sin(p.getX(i) * fold * 0.37) * deep * 0.5);
    geo.computeVertexNormals();
    return geo;
  };
  const stageWidth = HALF_W * 2;
  add(gathered(stageWidth, STAGE_H - 0.06, 16, 0.045), flat(0x57161b, { side: THREE.DoubleSide }), 0, STAGE_H / 2, STAGE_FRONT + 0.09);
  box(stageWidth, 0.1, 0.24, gold, 0, STAGE_H, STAGE_FRONT + 0.06);
  for (const side of [-1, 1]) {
    for (let s = 0; s < 4; s++) box(2.2, 0.3 * (4 - s), 0.36, cream, side * 13.6, 0.15 * (4 - s), STAGE_FRONT + 0.32 + s * 0.36);
  }
  // Curtains right across, gold swags along the top, and the terracotta wall above the stage
  const curtain = flat(0xa3141c, { roughness: 0.7, side: THREE.DoubleSide });
  add(gathered(stageWidth, CEIL - STAGE_H, 7.5, 0.13), curtain, 0, (CEIL + STAGE_H) / 2, STAGE_BACK + 0.4);
  const swagMat = flat(0xdaa83c, { roughness: 0.45, metalness: 0.25, side: THREE.DoubleSide });
  const swag = new THREE.CircleGeometry(1.05, 18, Math.PI, Math.PI).scale(1, 0.78, 1);
  const swags: Placement3D[] = [];
  for (let i = 0; i < 17; i++) swags.push({ x: -15.2 + i * 1.9, y: 8.6, z: STAGE_BACK + 0.75 + (i % 2) * 0.05 });
  plain(swag, swagMat, swags);
  box(stageWidth, CEIL - 8.4, 0.5, terracotta, 0, (CEIL + 8.4) / 2, STAGE_FRONT - 0.2);
  box(stageWidth, 0.16, 0.7, gold, 0, 8.36, STAGE_FRONT - 0.2);

  // The big screen in the middle of the stage, where the live picture is shown
  const { w: sw, h: sh, y: sy, z: sz } = SCREEN;
  box(sw + 0.5, sh + 0.5, 0.3, gold, 0, sy, sz - 0.2);
  box(sw + 0.2, sh + 0.2, 0.34, dark, 0, sy, sz - 0.19);
  add(new THREE.PlaneGeometry(sw, sh), glow(titleCard("લાઇવ દર્શન ટૂંક સમયમાં • Live soon")), 0, sy, sz);
  for (const x of [-4.2, 4.2]) box(0.28, sy - sh / 2 - STAGE_H, 0.28, gold, x, (STAGE_H + sy - sh / 2) / 2, sz - 0.2);
  // Lotus panels either side of it
  const panels = [lotusPanel("#f3b8cf", "#a63a6b"), lotusPanel("#b9cbee", "#4a5da8")];
  for (const side of [-1, 1]) {
    panels.forEach((map, i) => {
      const x = side * (7.25 + i * 3.2);
      box(2.7, 4.5, 0.14, gold, x, STAGE_H + 2.3, sz - 0.1);
      add(new THREE.PlaneGeometry(2.5, 4.3), new THREE.MeshStandardMaterial({ map, roughness: 0.8 }), x, STAGE_H + 2.3, sz - 0.02);
    });
  }
  // Two side screens for those seated further back, turned a little inwards
  const sideCard = glow(titleCard("પ્રમુખ સ્વામી સભાગૃહ, રાજકોટ"));
  for (const side of [-1, 1]) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.BoxGeometry(4.5, 2.62, 0.16), dark));
    const face = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 2.42), sideCard);
    face.position.z = 0.09;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 6), dark);
    pole.position.set(0, 2.4, 0);
    g.add(face, pole);
    g.position.set(side * 13.1, 6.1, STAGE_FRONT + 0.7);
    g.rotation.y = -side * 0.32;
    scene.add(g);
  }
  // Speakers hung before the stage
  const speakers: Placement3D[] = [];
  for (const x of [-8.6, -7.6, 7.6, 8.6]) for (const y of [8.2, 8.75]) speakers.push({ x, y, z: STAGE_FRONT + 1.2 });
  plain(new THREE.BoxGeometry(0.8, 0.5, 0.6), dark, speakers);

  // Flowers along the edge of the stage
  const petals: Placement3D[] = [];
  const petalColours = [0xf39a12, 0xf7c52b, 0xfdf6ee, 0xc42a3a];
  for (let i = 0; i < 230; i++) {
    const x = -12 + (i / 229) * 24;
    petals.push({ x, y: STAGE_H + 0.1 + (i % 3) * 0.05, z: STAGE_FRONT - 0.25 - (i % 2) * 0.12, color: petalColours[i % 4], scale: 0.8 + rand() * 0.5 });
  }
  plain(new THREE.IcosahedronGeometry(0.085, 1), flat(0xffffff), petals);

  // Everyone seated on the carpets: sants first, men in front, women behind a clear gap
  const men: Placement3D[] = [];
  const women: Placement3D[] = [];
  const sants: Placement3D[] = [];
  const [stepX, stepZ] = light ? [0.72, 0.92] : [0.52, 0.66];
  for (let z = -27.4; z < 36.2; z += stepZ) {
    if (z > 11 && z < 13.4) continue;
    const group = z < -25 ? sants : z < 12 ? men : women;
    const colours = group === men ? MEN : group === women ? WOMEN : [ORANGE, 0xdf6a14, 0xf08327];
    for (let x = 1.45; x < 15; x += stepX) {
      if (Math.abs(x - PILLAR_X) < 0.85) continue;
      for (const side of [-1, 1]) {
        if (rand() < 0.045) continue;
        group.push({
          x: side * x + (rand() - 0.5) * 0.12,
          z: z + (rand() - 0.5) * 0.16,
          rotY: Math.atan2(side * x, z - sz) * 1 + (rand() - 0.5) * 0.3,
          scale: 0.94 + rand() * 0.14,
          color: colours[Math.floor(rand() * colours.length)],
        });
      }
    }
  }
  // Sants on both wings of the stage, turned towards the middle
  for (const side of [-1, 1]) for (let i = 0; i < 6; i++) for (const row of [0, 1]) {
    sants.push({ x: side * (6.6 + i * 1.05), y: STAGE_H, z: -34.6 - row * 0.95, rotY: Math.PI - side * 0.75, color: ORANGE });
  }
  const cloth = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const skin = new THREE.MeshLambertMaterial({ vertexColors: true });
  const man = seatedPerson(false);
  const woman = seatedPerson(true);
  for (const [people, shape] of [[men, man], [sants, man], [women, woman]] as const) {
    const heads = people.map((p) => ({ ...p, color: undefined }));
    for (const m of [...spreadInstances(shape.clothes, cloth, people, 12), ...spreadInstances(shape.head, skin, heads, 12)]) {
      m.castShadow = m.receiveShadow = false;
      scene.add(m);
    }
  }

  // ---- the live picture, laid exactly over the big screen ----
  const css = new CSS3DRenderer();
  Object.assign(css.domElement.style, { position: "absolute", inset: "0", pointerEvents: "none", display: "none" });
  o.overlay.appendChild(css.domElement);
  const cssScene = new THREE.Scene();
  let link: string | undefined;
  let shown: CSS3DObject | null = null;
  const removeVideo = () => {
    if (!shown) return;
    shown.element.querySelector("video")?.pause();
    cssScene.remove(shown);
    shown.element.remove();
    shown = null;
  };
  const showVideo = () => {
    const video = parseLiveVideo(link);
    if (shown || !video) return;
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
    shown = new CSS3DObject(frame);
    shown.element.style.pointerEvents = "auto";
    shown.position.set(0, sy, sz + 0.01);
    shown.scale.setScalar(sw / PX);
    cssScene.add(shown);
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
  const gaze = new THREE.Vector3();
  const lookAt = new THREE.Vector3();
  /** How far back the whole screen fits the picture, with some stage around it */
  const seatZ = () => {
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    return THREE.MathUtils.clamp(sz + Math.max((sw * 1.12) / (2 * half * camera.aspect), (sh * 2.1) / (2 * half)), -22, 30);
  };
  const spin = new THREE.Object3D();
  return {
    resize: (w, h) => {
      camera.aspect = w / h;
      if (w < h) camera.setViewOffset(w, h, 0, h * 0.12, w, h);
      else if (h < 460) camera.setViewOffset(w, h, -w * 0.16, 0, w, h);
      else camera.clearViewOffset();
      camera.updateProjectionMatrix();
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
      if (free) {
        if (!wasFree) {
          camera.position.set(0, 4.4, seatZ() + 6);
          controls.target.set(0, 4.4, seatZ() + 2);
        }
        controls.enabled = true;
        controls.update();
        // Stay between the pillars and above the heads, and keep a point just ahead to turn about
        gaze.subVectors(controls.target, camera.position).normalize();
        const p = camera.position;
        p.set(THREE.MathUtils.clamp(p.x, -9, 9), THREE.MathUtils.clamp(p.y, 2, 7.4), THREE.MathUtils.clamp(p.z, -24, 36));
        controls.target.copy(p).addScaledVector(gaze, 4);
      } else {
        controls.enabled = false;
        // From the back of the hall over the sabha to a good seat, then hardly moving
        const t = tSec - since;
        const k = THREE.MathUtils.smootherstep(t, 0.5, 11);
        const seat = seatZ();
        camera.position.set(Math.sin(t * 0.09) * 2.4 * k, THREE.MathUtils.lerp(7, 4, k), THREE.MathUtils.lerp(35, seat, k));
        lookAt.set(0, THREE.MathUtils.lerp(3.4, sy - 0.5, k), sz);
        camera.lookAt(lookAt);
      }
      wasFree = free;
      fanSpots.forEach((p, i) => {
        spin.position.copy(p);
        spin.rotation.y = tSec * 7 + i;
        spin.updateMatrix();
        fans.setMatrixAt(i, spin.matrix);
      });
      fans.instanceMatrix.needsUpdate = true;
      renderer.render(scene, camera);
      if (shown) {
        camera.getWorldDirection(gaze);
        shown.visible = gaze.z < -0.15; // never while looking back at the sabha
        css.render(cssScene, camera);
      }
    },
    leave: () => {
      if (!inside) return;
      inside = false;
      controls.enabled = false;
      css.domElement.style.display = "none";
      removeVideo();
    },
    setVideo: (next) => {
      if (next === link) return;
      link = next;
      removeVideo();
      if (inside) showVideo();
    },
    dispose: () => {
      removeVideo();
      css.domElement.remove();
      controls.dispose();
      scene.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
        obj.geometry.dispose();
        const mat = obj.material as THREE.MeshStandardMaterial;
        mat.map?.dispose();
        mat.dispose();
        if (obj instanceof THREE.InstancedMesh) obj.dispose();
      });
    },
  };
}
