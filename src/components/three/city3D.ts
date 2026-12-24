import * as THREE from "three";
import { batchStatic, instances, mergeTinted, spreadInstances, tinted, type Placement3D } from "./batch3D";
import { buildStreetLamps, buildVegetation, seededRandom, type LampPlacement } from "./environment3D";
import { buildKotecha3D, ISLAND, laneSpread, REAL_TO } from "./kotecha3D";
import { buildFlyover3D, flare, flyoverRise, westLane } from "./flyover3D";
import { buildKalawadWest3D, WEST_FROM } from "./kalawadWest3D";
import { at } from "./streetKit3D";
import { AWAY, buildKalawad3D, KALAWAD_FROM, ROUND, roadDip, TOWARD } from "./kalawad3D";
import { buildStreetLife } from "./streetLife3D";
import { HOUSE_SHAPES, ribbon, type RajkotData } from "./rajkot3D";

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

/** Where a lane runs at this point of Kalawad Road: vehicles keep left round the garden at Kotecha Circle. */
function laneAt(lx: number, z: number): number {
  const away = Math.abs(lx - ISLAND.x);
  const near = Math.min(1, Math.max(0, 1 - (away - 13) / 32));
  const bend = near * near * (3 - 2 * near);
  const slow = Math.abs(z) > 4;
  const round = z < 0 ? ISLAND.z - ISLAND.b - (slow ? 6.4 : 2.9) : ISLAND.z + ISLAND.b + (slow ? 7.2 : 3.6);
  return westLane(lx, z) * laneSpread(lx) * (1 - bend) + round * bend;
}

/** One lane from end to end, as points a metre apart: x, height, z. Ends run on along Gaurav Path. */
function lanePath(z: number, west: number): THREE.Vector3[] {
  const points: THREE.Vector3[] = [];
  for (let x = west; x < 399; x += 3) points.push(new THREE.Vector3(x, Math.abs(z) < 4 ? roadDip(x) + flyoverRise(x) : roadDip(x), laneAt(x, z)));
  const middle = (z < 0 ? AWAY : TOWARD).map(([x, mz]) => new THREE.Vector3(x, 0, mz));
  const off = z - (z < 0 ? -3.75 : 3.75);
  const bend = new THREE.CatmullRomCurve3(middle, false, "centripetal").getSpacedPoints(90);
  bend.forEach((p, i) => {
    const a = bend[Math.max(0, i - 1)];
    const b = bend[Math.min(bend.length - 1, i + 1)];
    const l = Math.hypot(b.x - a.x, b.z - a.z);
    points.push(new THREE.Vector3(p.x - ((b.z - a.z) / l) * off, 0, p.z + ((b.x - a.x) / l) * off));
  });
  const out: THREE.Vector3[] = [];
  let left = 0;
  for (let i = 0; i + 1 < points.length; i++) {
    const len = points[i].distanceTo(points[i + 1]);
    for (; left < len; left++) out.push(points[i].clone().lerp(points[i + 1], left / len));
    left -= len;
  }
  return out;
}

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
    if (!withShops) add(new THREE.BoxGeometry(w + 2.6, 0.24, d + 2.6), slab, 0, 0.06, 0); // paved round its foot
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

  // Kalawad Road itself, with its real shops, past the Mandir and on to Sanj Samachar Circle
  const kalawad = buildKalawad3D({ isEvening, lowQuality });
  kalawad.group.position.set(road.x, 0, road.z);
  kalawad.group.rotation.y = road.rot;
  const cosR = Math.cos(road.rot);
  const sinR = Math.sin(road.rot);
  const toScene = (lx: number, lz: number) => ({ x: road.x + lx * cosR + lz * sinR, z: road.z - lx * sinR + lz * cosR });
  const still = (list: Placement3D[]) => list.map((p) => ({ ...p, ...toScene(p.x, p.z), rotY: road.rot + (p.rotY ?? 0) }));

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
  const alongRoad = (x: number, z: number) => (x - road.x) * cosR - (z - road.z) * sinR;
  blocks(-196, -124, -150, 110, (x, z) => acrossRoad(x, z) > -61 || Math.abs(alongRoad(x, z) + 114.5) < 13 || Math.abs(alongRoad(x, z) + 152.5) < 14);
  blocks(164, 212, -150, 0, (x, z) => acrossRoad(x, z) > -73);
  // North rows leave a gap where Sahakar Nagar Main Road continues
  blocks(-104, 150, -156, -110, (x, z) => Math.abs((x - 66) * Math.cos(0.34) - (z + 12) * Math.sin(0.34)) < 19);

  // the block beside Premvati, east of Sahakar Nagar Main Road
  blocks(52, 146, -92, -49, (x, z) => Math.abs((x - 66) * Math.cos(0.34) - (z + 12) * Math.sin(0.34)) < 18);

  batchStatic(group);
  group.add(kalawad.group, buildVegetation(kalawad.plants.map((p) => ({ ...p, ...toScene(p.x, p.z) })), isEvening));
  group.add(buildStreetLamps(kalawad.lamps.map((l) => ({ ...toScene(l.x, l.z), rotY: road.rot + l.rotY })), isEvening));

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
  const WEST = -1155; // traffic runs on past Kotecha Circle and over the flyover
  const paths = lanes.map((l) => lanePath(l.z, WEST));
  interface Mover { lane: number; offset: number; color: number }
  const movers: Mover[][] = kinds.map(() => []);
  lanes.forEach((_, lane) => {
    const n = lowQuality ? 16 : 42;
    for (let i = 0; i < n; i++) {
      const slow = lane === 0 || lane === 3;
      const roll = rnd();
      const kind = slow ? (roll < 0.45 ? 1 : 2) : roll < 0.72 ? 0 : roll < 0.88 ? 2 : 3;
      const { colors } = kinds[kind];
      movers[kind].push({ lane, offset: (i + 0.2 + rnd() * 0.45) * (paths[lane].length / n), color: colors[Math.floor(rnd() * colors.length)] });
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
  o.rotation.order = "YZX"; // turn, then lean with the slope
  const update = (t: number) => {
    fleets.forEach((set, k) => {
      if (!set.length) return;
      movers[k].forEach((m, i) => {
        const lane = lanes[m.lane];
        const path = paths[m.lane];
        const last = path.length - 3;
        const run = 1 + ((m.offset + t * lane.speed) % last);
        const s = lane.dir === 1 ? run : last + 2 - run;
        const j = Math.floor(s);
        const a = path[j];
        const b = path[j + 1];
        o.position.lerpVectors(a, b, s - j);
        // facing comes from a longer piece, so vehicles turn smoothly
        const p = path[Math.max(0, j - 2)];
        const q = path[Math.min(path.length - 1, j + 3)];
        const dx = (q.x - p.x) * lane.dir;
        const dz = (q.z - p.z) * lane.dir;
        o.rotation.set(0, Math.atan2(-dz, dx), Math.atan2((q.y - p.y) * lane.dir, Math.hypot(dx, dz)));
        o.updateMatrix();
        set.forEach((mesh) => mesh.setMatrixAt(i, o.matrix));
      });
      set.forEach((mesh) => (mesh.instanceMatrix.needsUpdate = true));
    });
  };
  update(0);

  let walk: (t: number) => void = () => {};
  const addStretch = (data: RajkotData): Footprint[] => {
    const stretch = new THREE.Group();
    stretch.position.set(road.x, 0, road.z);
    stretch.rotation.y = road.rot;
    const footprints: Footprint[] = [];
    const real = buildKotecha3D({ isEvening, lowQuality });
    const west = buildKalawadWest3D({ isEvening, lowQuality });
    const flyover = buildFlyover3D({ isEvening, lowQuality });
    for (const g of [real.group, west.group, flyover]) {
      g.position.copy(stretch.position);
      g.rotation.copy(stretch.rotation);
    }
    [...real.blocks, ...west.blocks, ...kalawad.blocks].forEach((b) => footprints.push({ ...toScene(b.x, b.z), w: b.w, d: b.d, h: b.h, rotY: road.rot + b.rotY }));

    // Street surfaces laid over the forecourts, along the surveyed lines
    const streets = data.roads.flatMap(([w, flat]) => {
      const near: number[][] = [[]];
      const keep = (x: number, z: number) => {
        const [dx, dz] = [x - road.x, z - road.z];
        const lx = dx * cosR - dz * sinR;
        const run = near[near.length - 1];
        if (lx > WEST_FROM - 40 && lx < ROUND.x - 21 && Math.abs(dx * sinR + dz * cosR) < 82) run.push(x, z);
        else if (run.length) near.push([]);
      };
      keep(flat[0], flat[1]);
      for (let i = 2; i < flat.length; i += 2) {
        const [ax, az, bx, bz] = flat.slice(i - 2, i + 2);
        // the lines are stored with few points, so walk along each piece
        const n = Math.hypot(ax - data.circle[0], az - data.circle[1]) < 700 ? Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 6)) : 1;
        for (let k = 1; k <= n; k++) keep(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n);
      }
      return near.filter((n) => n.length > 3).map((line) => ({ w, line }));
    });
    const tar = new THREE.MeshStandardMaterial({ color: isEvening ? 0x3c3b45 : 0x5c5852, roughness: 0.92, side: THREE.DoubleSide });
    const surface = new THREE.Group();
    streets.forEach(({ w, line }) => {
      const geo = ribbon(line, w, 0.105);
      if (!geo) return;
      const up = new Float32Array(geo.getAttribute("position").count * 3).map((_, i) => (i % 3 === 1 ? 1 : 0));
      surface.add(new THREE.Mesh(geo.setAttribute("normal", new THREE.BufferAttribute(up, 3)), tar));
    });
    // a pale paved edge shows on both sides of the tar
    const edge = new THREE.MeshStandardMaterial({ color: isEvening ? 0x6d6770 : 0xb9ad9a, roughness: 0.95, side: THREE.DoubleSide });
    streets.forEach(({ w, line }) => {
      const geo = ribbon(line, w + 2.2, 0.075);
      if (!geo) return;
      const up = new Float32Array(geo.getAttribute("position").count * 3).map((_, i) => (i % 3 === 1 ? 1 : 0));
      surface.add(new THREE.Mesh(geo.setAttribute("normal", new THREE.BufferAttribute(up, 3)), edge));
    });
    batchStatic(surface);

    const lamps: LampPlacement[] = [];
    for (let x = WEST_FROM + 8; x < REAL_TO; x += 27) {
      if (Math.abs(x - ISLAND.x) < 46) continue;
      const wide = laneSpread(x) - 1 + flare(x) * 0.75;
      const across = x + (x < at(-203) ? 18 : 13); // clear of the side streets
      lamps.push({ ...toScene(x, -10 - wide * 9), rotY: road.rot - Math.PI / 2 }, { ...toScene(across, 10 + wide * 12), rotY: road.rot + Math.PI / 2 });
    }

    // Other houses fill the ground behind, never on a street or against a building already there
    const taken = footprints.map((f) => {
      const [dx, dz] = [f.x - road.x, f.z - road.z];
      const r = f.rotY - road.rot;
      const c = Math.abs(Math.cos(r));
      const q = Math.abs(Math.sin(r));
      return { x: dx * cosR - dz * sinR, z: dx * sinR + dz * cosR, w: f.w * c + f.d * q, d: f.w * q + f.d * c };
    });
    // the first rows of the surveyed city stand close behind
    for (let i = 0; i < data.houses.length; i += 4) {
      const [hx, hz, , k] = data.houses.slice(i, i + 4);
      const x = (hx - road.x) * cosR - (hz - road.z) * sinR;
      const z = (hx - road.x) * sinR + (hz - road.z) * cosR;
      if (x < WEST_FROM - 40 || x > ROUND.x + 60 || Math.abs(z) > 90) continue;
      const span = Math.hypot(HOUSE_SHAPES[k].w, HOUSE_SHAPES[k].d);
      taken.push({ x, z, w: span, d: span });
    }
    const railway = data.rail.filter((r) => r.some((v, i) => i % 2 === 0 && Math.hypot(v - toScene(338, 0).x, r[i + 1] - toScene(338, 0).z) < 150)).map((line) => ({ w: 13, line }));
    const free = (x: number, z: number, w: number, d: number) => {
      // the campus and Premvati keep their own ground
      if (z < 0 && x > KALAWAD_FROM && x < 172) return false;
      if (taken.some((t) => Math.abs(t.x - x) < (t.w + w) / 2 + 0.8 && Math.abs(t.z - z) < (t.d + d) / 2 + 0.8)) return false;
      return offRoads(x, z, w, d);
    };
    const offRoads = (x: number, z: number, w: number, d: number) =>
      [...streets, ...railway].every(({ w: sw, line }) => {
        for (let i = 0; i + 3 < line.length; i += 2) {
          const n = Math.ceil(Math.hypot(line[i + 2] - line[i], line[i + 3] - line[i + 1]) / 2) || 1;
          for (let k = 0; k <= n; k++) {
            const px = line[i] + ((line[i + 2] - line[i]) * k) / n - road.x;
            const pz = line[i + 1] + ((line[i + 3] - line[i + 1]) * k) / n - road.z;
            const ox = Math.max(0, Math.abs(px * cosR - pz * sinR - x) - w / 2);
            const oz = Math.max(0, Math.abs(px * sinR + pz * cosR - z) - d / 2);
            if (Math.hypot(ox, oz) < sw / 2 + 1.5) return false;
          }
        }
        return true;
      });
    // a walled yard behind each shop on Kalawad Road, wherever the ground is free
    const yardMat = new THREE.MeshStandardMaterial({ color: isEvening ? 0x5b5561 : 0xb3a792, roughness: 0.95 });
    kalawad.blocks.forEach((b) => {
      const side = Math.sign(b.z);
      if (b.rotY || b.h < 3.5 || b.d < 5 || Math.abs(b.z) > 40) return;
      const [w, d] = [b.w + 0.9, 5];
      const z = b.z + side * (b.d / 2 + d / 2);
      // the Mandir's own land begins behind the shops nearest its gate
      if (side < 0 && [-1, 1].some((s) => toScene(b.x + (s * w) / 2, z - d / 2).x > -116 && b.x < 172)) return;
      if (!offRoads(b.x, z, w, d) || taken.some((t) => (t.x !== b.x || t.z !== b.z) && Math.abs(t.x - b.x) < (t.w + w) / 2 - 0.5 && Math.abs(t.z - z) < (t.d + d) / 2)) return;
      const add = (mat: THREE.Material, bw: number, h: number, bd: number, x: number, y: number, bz: number) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(bw, h, bd), mat);
        m.position.set(x, y, bz);
        stretch.add(m);
      };
      add(yardMat, w, 0.16, d, b.x, 0.02, z);
      add(slab, w, 1.9, 0.2, b.x, 0.95, z + (side * d) / 2);
      for (const s of [-1, 1]) add(slab, 0.2, 1.9, d, b.x + s * (w / 2 - 0.1), 0.95, z);
      taken.push({ x: b.x, z, w, d });
    });
    for (const side of [-1, 1]) {
      for (const [front, minF, maxF, from, to, shopRow] of [
        [47, 3, 7, WEST_FROM, ROUND.x - 26, false], [22, 2, 4, 352, ROUND.x - 26, true],
      ] as const) {
        for (let x = from; x < to; ) {
          const w = 12 + rnd() * 8;
          const d = 11 + rnd() * 3;
          const mid = x + w / 2;
          const z = side * (front + d / 2);
          if (mid + w / 2 < to && Math.hypot(mid - ISLAND.x, z) > 58 && Math.hypot(mid - ROUND.x, z) > 58 && free(mid, z, w, d)) {
            const floors = minF + Math.floor(rnd() * (maxF - minF + 1));
            building(stretch, mid, z, w, d, floors, side === 1 ? Math.PI : 0, shopRow);
            taken.push({ x: mid, z, w, d });
            footprints.push({ ...toScene(mid, z), w, d, h: floors * FLOOR + (shopRow ? 3.4 : 0) + 1, rotY: road.rot });
            x += w + 1.4 + rnd() * 2;
          } else x += 3;
        }
      }
    }
    const [scooters, cars, rickshaws] = (["scooters", "cars", "rickshaws"] as const).map((k) => [...real.parked[k], ...west.parked[k], ...kalawad.parked[k]]);
    // People, parked cars and trees on the side streets, clear of Kalawad Road, the campus and every building
    const inRoad = (x: number, z: number): [number, number] => {
      const [dx, dz] = [x - road.x, z - road.z];
      return [dx * cosR - dz * sinR, dx * sinR + dz * cosR];
    };
    const life = buildStreetLife({
      streets,
      lowQuality,
      closed: (sx, sz, r) => {
        const [x, z] = inRoad(sx, sz);
        if (Math.abs(z) < 21 || (z < 0 && x > KALAWAD_FROM && x < 172)) return true;
        if (Math.hypot(x - ISLAND.x, z) < 52 || Math.hypot(x - ROUND.x, z) < 52) return true;
        return taken.some((t) => Math.abs(t.x - x) < t.w / 2 + r && Math.abs(t.z - z) < t.d / 2 + r);
      },
      open: (sx, sz) => {
        const [x, z] = inRoad(sx, sz);
        return Math.abs(z) > 26 && free(x, z, 1.4, 1.4);
      },
    });
    if (life.people) group.add(life.people);
    walk = life.update;
    group.add(
      ...spreadInstances(scooterStand(), scooterMat(), still(scooters)),
      ...spreadInstances(carGeometry(), vMat, [...still(cars), ...life.cars]),
      ...spreadInstances(rickshawGeometry(), vMat, still(rickshaws))
    );
    group.add(real.group, west.group, flyover, surface, buildVegetation([...[...real.plants, ...west.plants].map((p) => ({ ...p, ...toScene(p.x, p.z) })), ...life.plants], isEvening));
    batchStatic(stretch);
    group.add(stretch, buildStreetLamps(lamps, isEvening));
    return footprints;
  };

  const house = (k: number) => {
    const { w, d, floors } = HOUSE_SHAPES[k];
    const h = floors * FLOOR;
    return { geometry: walls(w, h, d, TILE, TILE, k).translate(0, h / 2, 0), material: facades[k] };
  };
  const updateAll = (t: number) => {
    update(t);
    walk(t);
  };
  return { group, update: updateAll, addStretch, house };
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

const scooterStand = () => mergeTinted(scooterBody());
const scooterMat = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.2 });

/** Visitors' two-wheelers parked in neat rows. */
export function buildParkedScooters(places: Placement3D[]): THREE.InstancedMesh {
  return instances(scooterStand(), scooterMat(), places);
}
