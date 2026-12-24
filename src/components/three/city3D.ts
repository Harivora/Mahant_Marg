import * as THREE from "three";
import { batchStatic, instances, mergeTinted, tinted, type Placement3D } from "./batch3D";
import { addRoadsides, buildStreetLamps, createAsphaltTexture, seededRandom, type LampPlacement } from "./environment3D";
import { HOUSE_SHAPES, type RajkotData } from "./rajkot3D";

/** Metres covered by one repeat of a facade texture: 4 bays by 4 floors. */
const TILE = 12.8;
const FLOOR = 3.2;

const WALLS = [
  ["#e2c998", "#b08d58"],
  ["#c9d2c0", "#8fa088"],
  ["#dba98a", "#a8714f"],
  ["#ddd0b8", "#9c8b72"],
  ["#e8d08e", "#b98f3f"],
] as const;

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!];
}

function toTexture(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Flats with balconies, grilles, drying clothes and AC units; some windows are lit after dark. */
function facadeMaterial(style: number, isEvening: boolean): THREE.MeshStandardMaterial {
  const S = 512;
  const [c, g] = canvas(S, S);
  const [e, lit] = canvas(S, S);
  const rnd = seededRandom(700 + style);
  const [wall, trim] = WALLS[style];
  g.fillStyle = wall;
  g.fillRect(0, 0, S, S);
  lit.fillStyle = "#000";
  lit.fillRect(0, 0, S, S);
  const cell = S / 4;
  for (let i = 0; i < 160; i++) {
    g.fillStyle = `rgba(90,70,50,${rnd() * 0.05})`;
    g.fillRect(rnd() * S, rnd() * S, 4 + rnd() * 14, 20 + rnd() * 70); // rain streaks
  }
  for (let r = 0; r < 4; r++) {
    for (let b = 0; b < 4; b++) {
      const x = b * cell;
      const y = r * cell;
      const balcony = (b + style) % 2 === 0;
      const on = rnd() < 0.5;
      const wx = x + (balcony ? 22 : 34);
      const wy = y + 26;
      const ww = balcony ? 84 : 60;
      const wh = balcony ? 84 : 56;
      g.fillStyle = trim;
      g.fillRect(wx - 5, wy - 5, ww + 10, wh + 10);
      g.fillStyle = ["#36424c", "#2d3a40", "#46505a"][Math.floor(rnd() * 3)];
      g.fillRect(wx, wy, ww, wh);
      if (on) {
        lit.fillStyle = ["#ffcf7a", "#ffe2a8", "#dfe8ff"][Math.floor(rnd() * 3)];
        lit.fillRect(wx, wy, ww, wh);
      }
      for (const q of [g, lit]) {
        q.fillStyle = q === g ? "#d7d2c6" : "#000";
        q.fillRect(wx + ww / 2 - 2, wy, 4, wh);
      }
      if (balcony) {
        g.fillStyle = trim;
        g.fillRect(x + 12, y + 108, 104, 8);
        g.strokeStyle = "#5b5148";
        g.lineWidth = 2;
        for (let k = 0; k <= 12; k++) {
          g.beginPath();
          g.moveTo(x + 14 + k * 8.3, y + 82);
          g.lineTo(x + 14 + k * 8.3, y + 108);
          g.stroke();
        }
        g.fillStyle = "#5b5148";
        g.fillRect(x + 12, y + 79, 104, 4);
        if (rnd() < 0.55) {
          for (let k = 0; k < 4; k++) {
            g.fillStyle = ["#c2410c", "#1d4f7a", "#e8d9a8", "#9b1b30", "#f4f0e6"][Math.floor(rnd() * 5)];
            g.fillRect(x + 22 + k * 22, y + 84, 14, 18 + rnd() * 8);
          }
        }
      } else if (rnd() < 0.6) {
        g.fillStyle = "#eeeae0";
        g.fillRect(x + 44, y + 92, 38, 20);
        g.fillStyle = "#8b8f92";
        g.beginPath();
        g.arc(x + 56, y + 102, 7, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = "rgba(80,60,40,0.22)";
      g.fillRect(x, y + cell - 4, cell, 4);
    }
  }
  return new THREE.MeshStandardMaterial({
    map: toTexture(c),
    roughness: 0.9,
    ...(isEvening ? { emissive: 0xffffff, emissiveMap: toTexture(e), emissiveIntensity: 0.75 } : {}),
  });
}

/** Ground-floor shops: shutters, lit counters and plain Gujarati trade signs. */
function shopMaterial(isEvening: boolean): THREE.MeshStandardMaterial {
  const W = 1024;
  const H = 256;
  const [c, g] = canvas(W, H);
  const [e, lit] = canvas(W, H);
  lit.fillStyle = "#000";
  lit.fillRect(0, 0, W, H);
  g.fillStyle = "#8d7a66";
  g.fillRect(0, 0, W, H);
  const shops: Array<[string, string, boolean]> = [
    ["કરિયાણા", "#14532d", true],
    ["મેડિકલ", "#0f766e", true],
    ["ચા નાસ્તો", "#9a3412", true],
    ["સ્ટેશનરી", "#1e3a8a", false],
  ];
  shops.forEach(([name, bg, open], i) => {
    const x = i * 256;
    for (const q of [g, lit]) {
      q.fillStyle = q === g ? bg : isEvening ? bg : "#000";
      q.fillRect(x + 10, 14, 236, 52);
      q.fillStyle = "#fff7e0";
      q.font = "bold 34px system-ui, sans-serif";
      q.textAlign = "center";
      q.textBaseline = "middle";
      q.fillText(name, x + 128, 42);
    }
    if (open) {
      g.fillStyle = "#3a2f28";
      g.fillRect(x + 18, 78, 220, 178);
      lit.fillStyle = "#e9b867";
      lit.fillRect(x + 18, 78, 220, 120);
      const rnd = seededRandom(40 + i);
      for (let r = 0; r < 3; r++) {
        for (let k = 0; k < 14; k++) {
          g.fillStyle = ["#d97706", "#b91c1c", "#f5f5dc", "#15803d", "#1d4ed8", "#facc15"][Math.floor(rnd() * 6)];
          g.fillRect(x + 24 + k * 15, 92 + r * 34, 11, 22);
        }
      }
      g.fillStyle = "#7a5a3c";
      g.fillRect(x + 18, 206, 220, 50);
    } else {
      g.fillStyle = "#9aa3a8";
      g.fillRect(x + 18, 78, 220, 178);
      g.fillStyle = "#7d868b";
      for (let y = 84; y < 256; y += 10) g.fillRect(x + 18, y, 220, 3);
    }
  });
  return new THREE.MeshStandardMaterial({
    map: toTexture(c),
    roughness: 0.85,
    ...(isEvening ? { emissive: 0xffffff, emissiveMap: toTexture(e), emissiveIntensity: 0.8 } : {}),
  });
}

/** Box walls whose texture keeps real-world scale and starts at a random bay. */
function walls(w: number, h: number, d: number, tileW: number, tileH: number, shift: number): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.getAttribute("uv") as THREE.BufferAttribute;
  const n = geo.getAttribute("normal") as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    if (Math.abs(n.getY(i)) > 0.5) {
      uv.setXY(i, 0.002, 0.002); // plain wall colour on the roof slab
      continue;
    }
    const span = Math.abs(n.getX(i)) > 0.5 ? d : w;
    // whole bays only, so no window is cut in half at a corner
    const bays = Math.max(1, Math.round((span / tileW) * 4)) / 4;
    uv.setXY(i, uv.getX(i) * bays + shift / 4, uv.getY(i) * (h / tileH));
  }
  return geo;
}

interface CityOptions {
  isEvening: boolean;
  lowQuality: boolean;
  road: { x: number; z: number; rot: number };
}

export interface City3D {
  group: THREE.Group;
  /** Moves the Kalawad Road traffic */
  update: (tSec: number) => void;
  /** Builds Kalawad Road on to Kotecha Circle. Returns the building footprints, in the scene's frame. */
  addStretch: (data: RajkotData) => Footprint[];
  house: (shape: number) => { geometry: THREE.BufferGeometry; material: THREE.Material };
}

export interface Footprint { x: number; z: number; w: number; d: number; h: number; rotY: number }

/** Kotecha Circle: distance along Kalawad Road, then radius of the garden and of the paved ring. */
const CIRCLE_LX = -403;
const ISLAND_R = 9;
const RING_R = 25;

export function buildCity3D({ isEvening, lowQuality, road }: CityOptions): City3D {
  const group = new THREE.Group();
  group.name = "rajkotCity";
  const rnd = seededRandom(360001);
  const facades = WALLS.map((_, i) => facadeMaterial(i, isEvening));
  const shops = shopMaterial(isEvening);
  const slab = new THREE.MeshStandardMaterial({ color: isEvening ? 0x6d6470 : 0xc9bda8, roughness: 0.95 });
  const tank = new THREE.MeshStandardMaterial({ color: 0x1c1f22, roughness: 0.6 });
  const awnings = [0xb45309, 0x15803d, 0x1d4ed8].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.8 }));

  const building = (
    parent: THREE.Object3D, x: number, z: number, w: number, d: number, floors: number, rotY: number, withShops: boolean
  ) => {
    const b = new THREE.Group();
    b.position.set(x, 0, z);
    b.rotation.y = rotY;
    const base = withShops ? 3.4 : 0;
    const h = floors * FLOOR;
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, px: number, py: number, pz: number) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(px, py, pz);
      b.add(m);
    };
    if (withShops) {
      add(walls(w, base, d, 16, base, Math.floor(rnd() * 4)), shops, 0, base / 2, 0);
      add(new THREE.BoxGeometry(w + 0.4, 0.22, d + 1.6), slab, 0, base + 0.02, 0.6);
      const awning = new THREE.Mesh(new THREE.BoxGeometry(w * 0.42, 0.07, 1.5), awnings[Math.floor(rnd() * 3)]);
      awning.position.set((rnd() - 0.5) * w * 0.4, 2.62, d / 2 + 0.72);
      awning.rotation.x = 0.28;
      b.add(awning);
    }
    add(walls(w, h, d, TILE, TILE, Math.floor(rnd() * 4)), facades[Math.floor(rnd() * facades.length)], 0, base + h / 2, 0);
    const top = base + h;
    for (const s of [-1, 1]) {
      add(new THREE.BoxGeometry(w + 0.2, 0.9, 0.2), slab, 0, top + 0.45, (s * d) / 2);
      add(new THREE.BoxGeometry(0.2, 0.9, d), slab, (s * w) / 2, top + 0.45, 0);
    }
    // stair head-room and the black rooftop water tanks seen all over Rajkot
    const sx = (rnd() - 0.5) * w * 0.5;
    add(new THREE.BoxGeometry(3.2, 2.5, 3), slab, sx, top + 1.25, -d * 0.2);
    const tanks = 1 + Math.floor(rnd() * 3);
    for (let i = 0; i < tanks; i++) {
      const tx = -w * 0.35 + i * 1.6;
      add(new THREE.CylinderGeometry(0.6, 0.62, 1.3, 10), tank, tx, top + 1.0, d * 0.22);
    }
    parent.add(b);
  };

  // Shop-houses facing Kalawad Road from the south side, with taller flats behind (road-local frame)
  const roadside = new THREE.Group();
  roadside.position.set(road.x, 0, road.z);
  roadside.rotation.y = road.rot;
  for (const [front, minF, maxF, shopRow] of [[19.5, 1, 3, true], [43, 3, 5, false]] as const) {
    for (let x = -186; x < 180; ) {
      const w = 11 + rnd() * 9;
      const d = 12 + rnd() * 4;
      const floors = minF + Math.floor(rnd() * (maxF - minF + 1));
      building(roadside, x + w / 2, front + d / 2, w, d, floors, Math.PI, shopRow);
      x += w + (rnd() < 0.18 ? 9 : 1.4 + rnd() * 2);
    }
  }
  group.add(roadside);

  // Neighbourhood blocks west, north and east of the compound walls
  const blocks = (x0: number, x1: number, z0: number, z1: number, skip: (x: number, z: number) => boolean) => {
    for (let x = x0; x <= x1; x += 23) {
      for (let z = z0; z <= z1; z += 21) {
        if (skip(x, z) || rnd() < 0.1) continue;
        building(group, x + (rnd() - 0.5) * 2, z + (rnd() - 0.5) * 2, 12 + rnd() * 5, 11 + rnd() * 4, 2 + Math.floor(rnd() * 4), rnd() < 0.5 ? 0 : Math.PI, false);
      }
    }
  };
  // Signed distance across Kalawad Road; negative is the campus side
  const acrossRoad = (x: number, z: number) => (x - road.x) * Math.sin(road.rot) + (z - road.z) * Math.cos(road.rot);
  blocks(-196, -124, -150, 110, (x, z) => acrossRoad(x, z) > -27);
  blocks(164, 212, -150, 0, (x, z) => acrossRoad(x, z) > -27);
  // North rows leave a gap where Sahakar Nagar Main Road continues
  blocks(-104, 150, -156, -110, (x, z) => Math.abs((x - 66) * Math.cos(0.34) - (z + 12) * Math.sin(0.34)) < 19);

  batchStatic(group);

  /* ------------------------------------------------------------- traffic */
  const traffic = new THREE.Group();
  traffic.name = "traffic";
  traffic.position.set(road.x, 0.14, road.z);
  traffic.rotation.y = road.rot;
  group.add(traffic);
  const vMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.15 });
  const lampMat = new THREE.MeshBasicMaterial({ vertexColors: true });

  // Keep left, as in India: facing +x, the left-hand lanes are at negative z
  const lanes = [
    { z: -5.3, dir: 1, speed: 6.2 },
    { z: -2.2, dir: 1, speed: 9.4 },
    { z: 2.2, dir: -1, speed: 8.8 },
    { z: 5.3, dir: -1, speed: 5.6 },
  ];
  const kinds = [
    { make: carGeometry, colors: [0xf4f4f2, 0xb91c1c, 0x9aa5ad, 0x1e3a5f, 0xd6cbb2], front: 1.98, w: 0.6, y: 0.72 },
    { make: rickshawGeometry, colors: [0xffffff], front: 1.36, w: 0.3, y: 0.8 },
    { make: scooterGeometry, colors: [0xffffff, 0xf3d0d0, 0xcfe0f5], front: 0.82, w: 0.02, y: 0.92 },
    { make: busGeometry, colors: [0xffffff], front: 4.55, w: 0.85, y: 0.85 },
  ];
  const WEST = -640; // traffic runs on past Kotecha Circle
  const EAST = 186;
  const RUN = EAST - WEST;
  interface Mover { lane: number; offset: number; color: number }
  const movers: Mover[][] = kinds.map(() => []);
  lanes.forEach((_, lane) => {
    const n = lowQuality ? 8 : 18;
    for (let i = 0; i < n; i++) {
      const slow = lane === 0 || lane === 3;
      const roll = rnd();
      const kind = slow ? (roll < 0.45 ? 1 : 2) : roll < 0.72 ? 0 : roll < 0.88 ? 2 : 3;
      const { colors } = kinds[kind];
      movers[kind].push({ lane, offset: (i + 0.2 + rnd() * 0.45) * (RUN / n), color: colors[Math.floor(rnd() * colors.length)] });
    }
  });
  const fleets = kinds.map((k, i) => {
    const places = movers[i].map((m) => ({ x: 0, z: 0, color: m.color }));
    if (!places.length) return [];
    const set = [instances(k.make(), vMat, places)];
    if (isEvening) {
      const spots: THREE.BufferGeometry[] = [];
      for (const s of k.w > 0.1 ? [-1, 1] : [0]) {
        spots.push(tinted(new THREE.SphereGeometry(0.13, 8, 6).translate(k.front, k.y, s * k.w), 0xfff3cf));
        spots.push(tinted(new THREE.SphereGeometry(0.09, 8, 6).translate(-k.front, k.y, s * k.w), 0xff2a1a));
      }
      const lamps = instances(mergeTinted(spots), lampMat, movers[i].map(() => ({ x: 0, z: 0 })));
      lamps.castShadow = false;
      set.push(lamps);
    }
    traffic.add(...set);
    return set;
  });

  const o = new THREE.Object3D();
  const update = (t: number) => {
    fleets.forEach((set, k) => {
      if (!set.length) return;
      movers[k].forEach((m, i) => {
        const lane = lanes[m.lane];
        const run = (m.offset + t * lane.speed) % RUN;
        const x = lane.dir === 1 ? WEST + run : EAST - run;
        // Vehicles curve round the garden in the middle of the circle
        const near = Math.max(0, 1 - Math.abs(x - CIRCLE_LX) / 42);
        const side = Math.sign(lane.z);
        const bend = near * near * (3 - 2 * near);
        const slope = near > 0 ? (6 * near * (1 - near) * 11.5 * -Math.sign(x - CIRCLE_LX) * side) / 42 : 0;
        o.position.set(x, 0, lane.z + side * bend * 11.5);
        o.rotation.y = (lane.dir === 1 ? 0 : Math.PI) - Math.atan(slope);
        o.updateMatrix();
        set.forEach((mesh) => mesh.setMatrixAt(i, o.matrix));
      });
      set.forEach((mesh) => (mesh.instanceMatrix.needsUpdate = true));
    });
  };
  update(0);

  const addStretch = (data: RajkotData): Footprint[] => {
    const stretch = new THREE.Group();
    stretch.position.set(road.x, 0, road.z);
    stretch.rotation.y = road.rot;
    const footprints: Footprint[] = [];
    const cosR = Math.cos(road.rot);
    const sinR = Math.sin(road.rot);
    const toScene = (lx: number, lz: number) => ({ x: road.x + lx * cosR + lz * sinR, z: road.z - lx * sinR + lz * cosR });
    const asphalt = new THREE.MeshStandardMaterial({ map: createAsphaltTexture(isEvening, 18, 1.4), roughness: 0.88 });
    const plain = new THREE.MeshStandardMaterial({ map: createAsphaltTexture(isEvening, 5, 5), roughness: 0.88 });
    const paint = new THREE.MeshStandardMaterial({ color: isEvening ? 0xc9ccd6 : 0xf4f1e8, roughness: 0.8 });
    const kerb = new THREE.MeshStandardMaterial({ color: isEvening ? 0x6a667a : 0xe8e2d4, roughness: 0.9 });
    const foot = new THREE.MeshStandardMaterial({ color: isEvening ? 0x4a4658 : 0xb9b09f, roughness: 0.95 });
    const hedge = new THREE.MeshStandardMaterial({ color: isEvening ? 0x2b4d2d : 0x4f8a3c, roughness: 0.95 });
    const lawn = new THREE.MeshStandardMaterial({ color: isEvening ? 0x30522f : 0x74a552, roughness: 1 });
    const metal = new THREE.MeshStandardMaterial({ color: 0x8f979c, roughness: 0.45, metalness: 0.6 });
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rotY = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.y = rotY;
      stretch.add(m);
      return m;
    };
    const lamps: LampPlacement[] = [];
    for (const [x0, x1] of [[-606, CIRCLE_LX - 23], [CIRCLE_LX + 23, -184]] as const) {
      const len = x1 - x0;
      const part = new THREE.Group();
      part.position.set((x0 + x1) / 2, 0.05, 0);
      part.add(new THREE.Mesh(new THREE.BoxGeometry(len, 0.16, 16), asphalt));
      addRoadsides(part, { length: len, width: 16, axis: "x" }, 0, isEvening, 2.4);
      stretch.add(part);
      // planted divider down the middle, open at both ends for crossing traffic
      add(new THREE.BoxGeometry(len - 26, 0.34, 0.9), kerb, (x0 + x1) / 2, 0.24, 0);
      for (let x = x0 + 16; x < x1 - 14; x += 2.4) {
        add(new THREE.IcosahedronGeometry(0.42 + rnd() * 0.12, 0), hedge, x, 0.66, 0);
      }
      for (let x = x0 + 14; x < x1 - 8; x += 26) {
        for (const side of [-1, 1]) lamps.push({ ...toScene(x, side * 9.4), rotY: road.rot + (side * Math.PI) / 2 });
      }
    }

    // ---- Kotecha Circle
    const cx = CIRCLE_LX;
    add(new THREE.CylinderGeometry(RING_R, RING_R, 0.16, 56), plain, cx, 0.05, 0);
    for (let q = 0; q < 4; q++) {
      const arc = new THREE.RingGeometry(RING_R - 0.2, RING_R + 2.6, 14, 1, 0.62 + (q * Math.PI) / 2, 0.55).rotateX(-Math.PI / 2);
      add(arc, foot, cx, 0.16, 0);
    }
    add(new THREE.CylinderGeometry(ISLAND_R, ISLAND_R + 0.12, 0.42, 48), kerb, cx, 0.3, 0);
    add(new THREE.CylinderGeometry(ISLAND_R - 0.45, ISLAND_R - 0.45, 0.1, 48), lawn, cx, 0.52, 0);
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      add(new THREE.IcosahedronGeometry(0.5, 0), hedge, cx + Math.cos(a) * 7.7, 0.82, Math.sin(a) * 7.7);
    }
    const blooms = [0xf97316, 0xfacc15, 0xec4899].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.8 }));
    for (let i = 0; i < 66; i++) {
      const a = (i / 66) * Math.PI * 2;
      const r = 4.4 + (i % 3) * 0.55;
      add(new THREE.IcosahedronGeometry(0.24, 0), blooms[i % 3], cx + Math.cos(a) * r, 0.7, Math.sin(a) * r);
    }
    add(new THREE.CylinderGeometry(2.1, 2.4, 0.7, 24), kerb, cx, 0.9, 0);
    add(new THREE.CylinderGeometry(0.16, 0.3, 15, 10), metal, cx, 8.7, 0);
    const glow = new THREE.MeshStandardMaterial({ color: 0xfff2c4, emissive: 0xffd998, emissiveIntensity: isEvening ? 2.4 : 0 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      add(new THREE.BoxGeometry(0.95, 0.18, 0.4), glow, cx + Math.cos(a) * 1.15, 16.1, Math.sin(a) * 1.15, -a);
    }
    if (isEvening) {
      const light = new THREE.PointLight(0xffd9a0, 260, 60, 1.6);
      light.position.set(cx, 13, 0);
      stretch.add(light);
    }
    // Name board, readable from both directions of Kalawad Road
    const [c, g] = canvas(1024, 256);
    g.fillStyle = "#14532d";
    g.fillRect(0, 0, 1024, 256);
    g.strokeStyle = "#f8fafc";
    g.lineWidth = 10;
    g.strokeRect(16, 16, 992, 224);
    g.fillStyle = "#ffffff";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "bold 104px system-ui, sans-serif";
    g.fillText("કોટેચા ચોક", 512, 92);
    g.font = "bold 58px system-ui, sans-serif";
    g.fillText("KOTECHA CIRCLE", 512, 190);
    const board = new THREE.MeshBasicMaterial({ map: toTexture(c) });
    for (const dir of [-1, 1]) {
      add(new THREE.PlaneGeometry(6.4, 1.6), board, cx + dir * 5.72, 2.6, 0, (dir * Math.PI) / 2);
      add(new THREE.BoxGeometry(0.1, 1.72, 6.52), metal, cx + dir * 5.66, 2.6, 0);
      for (const z of [-2.6, 2.6]) add(new THREE.CylinderGeometry(0.07, 0.07, 2.6, 8), metal, cx + dir * 5.62, 1.3, z);
    }
    // Signals and zebra crossings on both arms of Kalawad Road
    const red = new THREE.MeshBasicMaterial({ color: 0xff3b2f });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.6 });
    for (const dir of [-1, 1]) {
      for (let z = -7; z <= 7; z += 1.4) add(new THREE.BoxGeometry(3, 0.02, 0.7), paint, cx + dir * 31, 0.145, z);
      const z = dir * 9.2;
      const x = cx + dir * 34;
      add(new THREE.CylinderGeometry(0.08, 0.1, 4.6, 8), metal, x, 2.3, z);
      add(new THREE.BoxGeometry(0.3, 1.1, 0.4), dark, x, 4.4, z);
      ["#ff3b2f", "#3a2f14", "#12331c"].forEach((_, i) => {
        add(new THREE.SphereGeometry(0.11, 8, 6), i === 0 ? red : dark, x + dir * 0.16, 4.74 - i * 0.33, z);
      });
    }

    // Shops and flats on both sides, leaving every real side street open
    const open = (x: number, w: number, side: number) =>
      Math.abs(x - cx) > w / 2 + 31 && !data.gaps.some(([gx, gs, gw]) => gs === side && Math.abs(gx - x) < w / 2 + gw / 2 + 1.5);
    for (const side of [-1, 1]) {
      for (const [front, minF, maxF, shopRow] of [[19.5, 2, 5, true], [42, 3, 7, false]] as const) {
        for (let x = -600; x < -204; ) {
          const w = 12 + rnd() * 9;
          const d = 12 + rnd() * 4;
          const mid = x + w / 2;
          if (open(mid, w, side)) {
            const floors = minF + Math.floor(rnd() * (maxF - minF + 1));
            const z = side * (front + d / 2);
            building(stretch, mid, z, w, d, floors, side === 1 ? Math.PI : 0, shopRow);
            footprints.push({ ...toScene(mid, z), w, d, h: floors * FLOOR + (shopRow ? 3.4 : 0) + 1, rotY: road.rot });
            x += w + 1.4 + rnd() * 2;
          } else x += 3;
        }
      }
    }
    batchStatic(stretch);
    group.add(stretch, buildStreetLamps(lamps, isEvening));
    return footprints;
  };

  const house = (k: number) => {
    const { w, d, floors } = HOUSE_SHAPES[k];
    const h = floors * FLOOR;
    return { geometry: walls(w, h, d, TILE, TILE, k).translate(0, h / 2, 0), material: facades[k] };
  };
  return { group, update, addStretch, house };
}

/* ------------------------------------------------------------- vehicles (facing +x) */

const b = (color: number, w: number, h: number, d: number, x: number, y: number, z = 0) =>
  tinted(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);

/** Box narrowed toward the top, for cabins and hoods. */
function cabin(color: number, w: number, h: number, d: number, x: number, y: number, topW: number, topD: number) {
  const g = new THREE.BoxGeometry(w, h, d);
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * topW, p.getY(i), p.getZ(i) * topD);
  }
  g.computeVertexNormals();
  return tinted(g.translate(x, y, 0), color);
}

const wheel = (x: number, z: number, r: number, w = 0.16) =>
  tinted(new THREE.CylinderGeometry(r, r, w, 12).rotateX(Math.PI / 2).translate(x, r, z), 0x17181a);

function carGeometry(): THREE.BufferGeometry {
  const parts = [
    b(0xffffff, 3.9, 0.5, 1.62, 0, 0.6),
    cabin(0x27333d, 2.2, 0.52, 1.5, -0.2, 1.1, 0.74, 0.86),
    b(0xffffff, 1.6, 0.06, 1.28, -0.2, 1.38),
    b(0x2a2c2e, 3.96, 0.16, 1.56, 0, 0.36),
    b(0xf6f3e2, 0.06, 0.14, 0.34, 1.95, 0.72, 0.58),
    b(0xf6f3e2, 0.06, 0.14, 0.34, 1.95, 0.72, -0.58),
    b(0xb3261e, 0.06, 0.14, 0.3, -1.95, 0.74, 0.6),
    b(0xb3261e, 0.06, 0.14, 0.3, -1.95, 0.74, -0.6),
  ];
  for (const x of [-1.2, 1.2]) for (const z of [-0.76, 0.76]) parts.push(wheel(x, z, 0.31));
  return mergeTinted(parts);
}

/** Green and yellow CNG auto-rickshaw. */
function rickshawGeometry(): THREE.BufferGeometry {
  return mergeTinted([
    b(0x1f7a3d, 1.7, 0.62, 1.28, -0.35, 0.66),
    cabin(0x1f7a3d, 0.95, 0.75, 1.05, 0.92, 0.72, 0.6, 0.8),
    b(0xf2c21a, 2.15, 0.1, 1.32, -0.1, 1.74),
    b(0xf2c21a, 0.1, 0.8, 1.28, -1.16, 1.34),
    b(0x2b3a44, 0.05, 0.55, 1.02, 0.86, 1.36),
    b(0x3b2a20, 0.5, 0.5, 1.15, -0.72, 1.16),
    b(0x33507a, 0.28, 0.5, 0.4, 0.32, 1.2),
    tinted(new THREE.SphereGeometry(0.13, 8, 6).translate(0.32, 1.56, 0), 0x8d5a34),
    wheel(1.0, 0, 0.23, 0.12),
    wheel(-0.75, 0.58, 0.23, 0.12),
    wheel(-0.75, -0.58, 0.23, 0.12),
  ]);
}

function scooterBody(): THREE.BufferGeometry[] {
  return [
    wheel(0.58, 0, 0.24, 0.1),
    wheel(-0.58, 0, 0.24, 0.1),
    b(0xd9d9d6, 0.75, 0.32, 0.32, -0.42, 0.56),
    b(0x22252a, 0.7, 0.1, 0.28, -0.36, 0.77),
    b(0xd9d9d6, 0.12, 0.7, 0.34, 0.46, 0.62),
    b(0xd9d9d6, 0.5, 0.06, 0.28, 0.16, 0.32),
    b(0x22252a, 0.05, 0.05, 0.62, 0.42, 1.0),
  ];
}

/** Scooter with a helmeted rider. */
function scooterGeometry(): THREE.BufferGeometry {
  return mergeTinted([
    ...scooterBody(),
    b(0x3d5a80, 0.26, 0.52, 0.4, -0.25, 1.08),
    b(0x3d5a80, 0.5, 0.1, 0.1, 0.08, 1.16, 0.22),
    b(0x3d5a80, 0.5, 0.1, 0.1, 0.08, 1.16, -0.22),
    b(0x2b2f38, 0.5, 0.14, 0.13, -0.02, 0.8, 0.14),
    b(0x2b2f38, 0.5, 0.14, 0.13, -0.02, 0.8, -0.14),
    tinted(new THREE.SphereGeometry(0.16, 10, 8).translate(-0.22, 1.5, 0), 0x1b1d20),
  ]);
}

/** Red and white city bus. */
function busGeometry(): THREE.BufferGeometry {
  const parts = [
    b(0xc62828, 9, 1.1, 2.3, 0, 1.0),
    b(0x22303a, 8.8, 0.85, 2.32, 0, 1.95),
    b(0xf5f1e6, 9, 0.45, 2.3, 0, 2.6),
  ];
  for (let x = -3.9; x <= 4; x += 1.3) parts.push(b(0xf5f1e6, 0.12, 0.85, 2.36, x, 1.95));
  for (const x of [-2.9, 3]) for (const z of [-1.05, 1.05]) parts.push(wheel(x, z, 0.46, 0.26));
  return mergeTinted(parts);
}

/** Visitors' two-wheelers parked in neat rows. */
export function buildParkedScooters(places: Placement3D[]): THREE.InstancedMesh {
  return instances(
    mergeTinted(scooterBody()),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.2 }),
    places
  );
}
