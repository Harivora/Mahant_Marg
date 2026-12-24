import * as THREE from "three";
import { mergeTinted, type Placement3D } from "./batch3D";
import { createAsphaltTexture, type PlantPlacement } from "./environment3D";
import { flare } from "./flyover3D";
import type { SignSpec } from "./signs3D";
import { at, createStreetKit, flat, one, two, type Block, type Point, type Shopfront } from "./streetKit3D";

/**
 * Kalawad Road beyond Kotecha Circle, away from the Mandir, as far as the Shree Ram Flyover.
 * Measured from street photographs. `u` falls as you leave the circle; minus `z` is the Mandir's side.
 */
export const WEST_FROM = at(-402);

/** A plain board: for signs whose words cannot be read in the photographs */
const board = (bg: string, ink: string): Omit<SignSpec, "w" | "h"> => ({ bg, lines: [], art: (g, w, h) => {
  g.fillStyle = ink;
  g.beginPath(); g.arc(h * 0.75, h * 0.5, h * 0.26, 0, 7); g.fill();
  g.fillRect(h * 1.3, h * 0.42, w - h * 2, h * 0.14);
} });

/* In their real order from the circle outward. Shops and panels run left to right as seen from the road. */
const BUILDINGS: Shopfront[] = [
  // ------------------------------------------------ Mandir's side
  { from: -310, to: -296, front: -27, side: -1, d: 14, h: 23.4, base: 0, wall: 0xe9d3bd, trim: 0xc98f7c, style: "grid" },
  {
    from: -333.6, to: -325.6, front: -20.5, side: -1, d: 8, h: 4.3, base: 4.2, wall: 0xc9b48d, trim: 0x8d7a5c, style: "plain",
    shops: [{ w: 1, front: "goods", sign: board("#e9a21c", "#7a1d12") }, { w: 1, front: "goods", sign: board("#c8501e", "#fff3d6") }, { w: 1, front: "shutter", sign: board("#e9a21c", "#7a1d12") }],
  },
  {
    from: -350, to: -335, front: -22.6, side: -1, d: 15, h: 18.4, base: 4.8, wall: 0xf0eee8, trim: 0xdedbd2, glass: 0x4a5c62, style: "ribbon",
    shops: [{ w: 5, front: "glass", sign: { bg: "#efece4", lines: [{ text: "HARIT ZAVERI", size: 0.4, color: "#7a5a26", y: 0.36, serif: true }, { text: "JEWELLERS", size: 0.28, color: "#7a5a26", y: 0.76, serif: true }] } }, { w: 3, front: "shutter" }],
  },
  { from: -376.5, to: -362, front: -32, side: -1, d: 12, h: 20.4, base: 0, wall: 0xe0a68c, trim: 0xc27c62, style: "grid" },
  // ------------------------------------------------ opposite side
  {
    from: -165, to: -149.6, front: 21, side: 1, d: 14, h: 11.4, base: 3.8, wall: 0xe8dfc9, trim: 0xd2c6aa, glass: 0x37474c, style: "ribbon",
    shops: [{ w: 3, front: "glass" }, { w: 5, front: "glass", sign: one("ICICI Bank", "#a8391f", "#fff", { italic: true }) }, { w: 3, front: "glass" }],
    panels: [
      { x: 0.5, y: 10.4, z: 0.66, spec: { w: 15, h: 1.3, bg: "#a8391f", lines: [{ text: "ICICI Bank", size: 0.66, color: "#fff", y: 0.53, italic: true }], border: "#e07a1c" } },
      { x: 0.15, y: 5.7, z: 0.66, spec: { w: 3, h: 2.4, bg: "#2f7d4a", lines: [{ text: "HOME LOAN", size: 0.2, color: "#fff", y: 0.4 }, { text: "ICICI Bank", size: 0.15, color: "#ffd9a8", y: 0.72 }] } },
    ],
  },
  {
    from: -184.6, to: -168.4, front: 21.4, side: 1, d: 16, h: 27.6, base: 6.4, wall: 0xe3bb98, trim: 0xc98b5f, glass: 0x40525e, style: "ribbon",
    shops: [{ w: 5, front: "glass", sign: board("#dfe3e6", "#3a5fa8") }, { w: 6, front: "glass", sign: one("TITAN WORLD", "#3a3f46", "#f2efe6") }],
  },
  {
    from: -200, to: -186.8, front: 22, side: 1, d: 13, h: 11.6, base: 3.7, wall: 0xe6e8e9, trim: 0xcdd1d3, glass: 0x4b5d68, style: "ribbon",
    shops: [{ w: 3, front: "shutter" }, { w: 6, front: "glass", sign: board("#f6f6f4", "#28456e") }, { w: 2.2, front: "shutter" }],
    panels: [{ x: 0.52, y: 7.4, z: 0.66, spec: { w: 6.4, h: 1.2, bg: "#4c4850", lines: [], art: (g, w, h) => { g.fillStyle = "#e07a2c"; g.fillRect(w * 0.26, h * 0.3, w * 0.34, h * 0.26); g.fillRect(w * 0.5, h * 0.66, w * 0.3, h * 0.12); g.fillStyle = "#f2efe6"; g.fillRect(w * 0.08, h * 0.36, w * 0.14, h * 0.14); } } }],
  },
  {
    from: -213, to: -200.2, front: 22, side: 1, d: 13, h: 11.6, base: 3.7, wall: 0xdfe1e2, trim: 0xc3c8cb, glass: 0x3c5a4a, style: "ribbon",
    shops: [{ w: 4, front: "goods", sign: one("STUDIO CITY FLASH", "#23262a", "#f2efe6") }, { w: 5, front: "glass", sign: board("#23262a", "#9aa5ad") }],
    panels: [
      { x: 0.17, y: 9.4, z: 0.66, spec: { w: 3.2, h: 3.4, bg: "#2b2226", lines: [], art: (g, w, h) => { g.fillStyle = "#c5202a"; g.beginPath(); g.ellipse(w * 0.66, h * 0.44, w * 0.22, h * 0.26, 0.4, 0, 7); g.fill(); g.fillStyle = "#7a1d24"; g.fillRect(0, h * 0.86, w, h * 0.14); } } },
      { x: 0.66, y: 7.6, z: 0.66, spec: { w: 8, h: 1, bg: "#e9ecee", lines: [], art: (g, w, h) => { g.fillStyle = "#22408c"; g.beginPath(); g.arc(h * 0.8, h * 0.5, h * 0.3, 0, 7); g.fill(); g.fillRect(h * 1.5, h * 0.34, w * 0.66, h * 0.32); } } },
    ],
  },
  {
    from: -268.6, to: -261.6, front: 20.4, side: 1, d: 11, h: 7.4, base: 3.8, wall: 0xe4e2da, trim: 0xb9b5a8, style: "ribbon",
    shops: [{ w: 1, front: "glass", sign: two("Eye Can See", "OPTICIANS", "#f4f3ee", "#c5202a", "#22408c") }],
  },
  { from: -286, to: -270.6, front: 27, side: 1, d: 14, h: 27, base: 0, wall: 0xf0eedc, trim: 0xc8bd62, style: "grid" },
  {
    from: -312.4, to: -289, front: 23.6, side: 1, d: 17, h: 30.4, base: 5.4, wall: 0xe2c3b4, trim: 0xcfa995, glass: 0x4e6672, style: "ribbon",
    shops: [{ w: 1, front: "glass", sign: board("#1f2f55", "#e9ecf4") }, { w: 1, front: "goods" }, { w: 1, front: "shutter" }],
    panels: [
      { x: 0.5, y: 6.1, z: 0.7, spec: { w: 6.8, h: 1.7, bg: "#c3202b", lines: [{ text: "કાલાવડ રોડ", size: 0.4, color: "#fff", y: 0.36 }], art: (g, w, h) => { g.fillStyle = "#f4d7d2"; g.fillRect(w * 0.16, h * 0.66, w * 0.68, h * 0.12); } } },
      ...[0.17, 0.5, 0.83].map((x) => ({ x, y: 12.3, z: 0.66, spec: { w: 6, h: 0.9, id: "tower", ...board("#2449a6", "#e9ecf4") } })),
    ],
  },
  { from: -349.6, to: -338.4, front: 31, side: 1, d: 12, h: 23, base: 0, wall: 0xeeeade, trim: 0xb9b3a2, style: "grid" },
  {
    from: -350, to: -340, front: 23, side: 1, d: 6.5, h: 5, base: 4.8, wall: 0x4a3530, trim: 0x3a2925, style: "plain",
    shops: [{ w: 1, front: "goods", sign: { bg: "#3a2320", lines: [], art: (g, w, h) => { g.fillStyle = "#c3202b"; g.beginPath(); g.arc(w * 0.9, h * 0.5, h * 0.4, 0, 7); g.fill(); g.fillStyle = "#a98f86"; g.fillRect(w * 0.2, h * 0.38, w * 0.5, h * 0.26); } } }],
  },
  {
    from: -357, to: -350.6, front: 24, side: 1, d: 9, h: 8.6, base: 3.6, wall: 0xe5d6cb, trim: 0xc9ab97, style: "ribbon",
    shops: [{ w: 1, front: "glass", sign: one("ATM", "#c9246a", "#fff") }],
  },
  {
    from: -364.4, to: -357.6, front: 23.6, side: 1, d: 7, h: 4.6, base: 4.4, wall: 0xb9a98e, trim: 0x8d7a5c, style: "plain",
    shops: [{ w: 1, front: "goods", sign: board("#22409c", "#fff") }, { w: 1, front: "goods", sign: board("#eab11d", "#6b1d12") }],
  },
  {
    from: -379.6, to: -365, front: 23.6, side: 1, d: 8, h: 4.4, base: 4.2, wall: 0xe9e4da, trim: 0xcbbfa9, style: "plain",
    shops: [{ w: 1, front: "shutter" }, { w: 1, front: "shutter", sign: board("#d8581f", "#fff") }, { w: 1, front: "shutter" }],
  },
  {
    from: -402, to: -389.6, front: 24, side: 1, d: 16, h: 24.6, base: 4.2, wall: 0x575a5f, trim: 0x44474b, glass: 0x5d83a8, style: "grid",
    shops: [{ w: 1, front: "glass", sign: { bg: "#26201c", lines: [{ text: "The Belgian Waffle", size: 0.52, color: "#f0c14a", y: 0.53 }] } }, { w: 1, front: "glass", sign: one("HOTEL", "#23262a", "#e9ecf4") }],
  },
];

export interface KalawadWest3D {
  group: THREE.Group;
  blocks: Block[];
  plants: PlantPlacement[];
  parked: { scooters: Placement3D[]; cars: Placement3D[]; rickshaws: Placement3D[] };
}

export function buildKalawadWest3D({ isEvening, lowQuality }: { isEvening: boolean; lowQuality: boolean }): KalawadWest3D {
  const group = new THREE.Group();
  group.name = "kalawadWest";
  const kit = createStreetKit({ isEvening, lowQuality, seed: 812 });
  const { solid, lit, rnd, put, box, pole, sign, move, wall, plot, median, mast, zebra, guard, nameplate, line } = kit;
  const blocks: Block[] = [];
  const plants: PlantPlacement[] = [];
  const parked = { scooters: [] as Placement3D[], cars: [] as Placement3D[], rickshaws: [] as Placement3D[] };
  const plant = (kind: PlantPlacement["kind"], u: number, z: number, scale = 1) => plants.push({ kind, x: at(u), z, scale });
  const block = (u0: number, u1: number, z0: number, z1: number, h: number) => blocks.push({ x: at((u0 + u1) / 2), z: (z0 + z1) / 2, w: u1 - u0, d: Math.abs(z1 - z0), h, rotY: 0 });
  const glassList = isEvening ? lit : solid;

  const raise = (b: Shopfront, id: number) => {
    const mid = at((b.from + b.to) / 2);
    kit.building(b, id, mid, b.front, b.side > 0 ? Math.PI : 0);
    blocks.push({ x: mid, z: b.front + (b.side * b.d) / 2, w: b.to - b.from, d: b.d, h: b.h, rotY: 0 });
  };
  BUILDINGS.forEach((b, i) => raise(b, 200 + i));

  /* ------------------------------------------------------------- bungalows with their porches */
  interface Bungalow { from: number; to: number; front: number; side: 1 | -1; d: number; h: number; wall: number; trim: number; roof?: number }
  const bungalow = (b: Bungalow, id: number) => {
    raise({ ...b, base: 0, style: "grid" }, id);
    move(at((b.from + b.to) / 2), b.front, b.side > 0 ? Math.PI : 0);
    const w = b.to - b.from;
    const px = -w * 0.2;
    const pw = Math.min(5.4, w * 0.44);
    const roof = b.roof ?? 0xa4553a;
    box(b.trim, pw, 0.28, 3, px, 3.05, 1.5);
    box(0xcfc4b2, pw, 0.3, 3.2, px, 0.15, 1.6);
    box(0xbfb39f, pw * 0.6, 0.16, 0.5, px, 0.08, 3.4);
    for (const s of [-1, 1]) {
      pole(b.trim, 0.15, 2.9, px + s * (pw / 2 - 0.25), 2.7, 0.15, 10);
      box(b.trim, 0.44, 0.2, 0.44, px + s * (pw / 2 - 0.25), 2.86, 2.7);
    }
    box(0x5d3a22, 1.3, 2.3, 0.1, px, 1.45, 0.08);
    box(b.trim, 1.6, 0.14, 0.2, px, 2.66, 0.1);
    box(0xd9b46a, 0.06, 0.3, 0.06, px + 0.45, 1.45, 0.16);
    // railing round the balcony over the porch
    for (let k = 0; k <= 10; k++) box(0x5c5148, 0.05, 0.85, 0.05, px - pw / 2 + 0.08 + ((pw - 0.16) * k) / 10, 3.6, 2.92);
    box(0x5c5148, pw, 0.07, 0.07, px, 4.02, 2.92);
    for (const s of [-1, 1]) box(0x5c5148, 0.06, 0.07, 2.9, px + s * (pw / 2 - 0.05), 4.02, 1.46);
    // tiled eaves
    put(new THREE.BoxGeometry(w + 0.7, 0.1, 1.1).rotateX(0.42), roof, 0, b.h + 0.1, 0.42);
    for (let k = 0; k < Math.round(w / 0.9); k++) put(new THREE.BoxGeometry(0.06, 0.13, 1.1).rotateX(0.42), 0x7d3d29, -w / 2 + 0.4 + k * 0.9, b.h + 0.14, 0.42);
    move(0, 0);
  };
  bungalow({ from: -166.5, to: -152, front: -25, side: -1, d: 12, h: 7.2, wall: 0xe9dcc0, trim: 0xc9a274 }, 240);
  bungalow({ from: -198, to: -182, front: -25, side: -1, d: 12, h: 7.4, wall: 0xf0e6cc, trim: 0xd2bb8d }, 241);
  bungalow({ from: -215, to: -202, front: -25.5, side: -1, d: 12, h: 4.4, wall: 0xb9693f, trim: 0xe3cfae, roof: 0x8f4a2e }, 242);
  bungalow({ from: -236, to: -220, front: -29, side: -1, d: 11, h: 7, wall: 0xf2efe6, trim: 0xd5cfc0 }, 243);
  bungalow({ from: -262, to: -246, front: -27, side: -1, d: 12, h: 7.6, wall: 0xf1dcd6, trim: 0xf6f2ea, roof: 0xb56a5a }, 244);
  bungalow({ from: -287, to: -270, front: -28, side: -1, d: 12, h: 7, wall: 0xefe4cf, trim: 0xb99f7a }, 245);
  bungalow({ from: -226.6, to: -215.6, front: 26, side: 1, d: 12, h: 7, wall: 0xf3f1ea, trim: 0xd9d4c6 }, 246);
  bungalow({ from: -259.6, to: -246, front: 26, side: 1, d: 11, h: 7.2, wall: 0xf4f2ec, trim: 0xc9b08c, roof: 0x7d5a3c }, 247);

  /* ------------------------------------------------------------- what makes each building itself */
  // ICICI Bank: garish band repeated over the ground floor
  move(at(-157.3), 21, Math.PI);
  box(0xe07a1c, 15.5, 0.16, 1.05, 0, 3.94, 0.14);
  // peach stone tower: pillars two floors high, and cornices
  move(at(-176.5), 21.4, Math.PI);
  for (const x of [-7.9, -1.4, 7.9]) box(0xd9ab84, 1, 27.6, 0.7, x, 13.8, 0.2);
  for (const y of [6.5, 13.2, 20.2, 27.2]) box(0xc98b5f, 16.9, 0.5, 1.3, 0, y, 0.3);
  for (let i = 0; i < 9; i++) box(0x7a4a38, 0.06, 1, 0.06, -7.6 + i * 1.9, 0.7, 2.4);
  box(0x7a4a38, 15.4, 0.08, 0.08, 0, 1.2, 2.4);
  // office with marigolds over its door, and the stair up its side
  move(at(-193.4), 22, Math.PI);
  for (let i = 0; i < 26; i++) put(new THREE.SphereGeometry(0.17, 6, 5), i % 3 ? 0xf0a01c : 0xd8581f, -2.6 + i * 0.24, 2.66 - Math.abs(Math.sin((i * Math.PI) / 5)) * 0.24, 0.5);
  for (let i = 0; i < 14; i++) box(0xd3d6d8, 1.7, 0.27 * (i + 1), 0.36, 5.4, 0.135 * (i + 1), 5.1 - i * 0.36);
  for (const s of [-1, 1]) put(new THREE.BoxGeometry(0.12, 0.9, 6.2).rotateX(0.64), 0xe6e8e9, 5.4 + s * 0.9, 2.6, 2.7);
  // white twin: a deep frame round its upper floors
  move(at(-206.6), 22, Math.PI);
  for (const s of [-1, 1]) box(0xf0f1f1, 0.5, 8, 1.3, s * 6.1, 7.7, 0.4);
  box(0xf0f1f1, 12.7, 0.5, 1.3, 0, 11.5, 0.4);
  // flats: balconies in yellow-green bands
  const balconies = (u: number, front: number, turn: number, floors: number, xs: number[], slab: number, rail: number) => {
    move(at(u), front, turn);
    for (let f = 1; f < floors; f++) for (const x of xs) {
      box(slab, 3.8, 0.18, 1.4, x, 3.35 * f, 0.7);
      box(rail, 3.8, 0.85, 0.1, x, 3.35 * f + 0.5, 1.36);
      for (const s of [-1, 1]) box(rail, 0.1, 0.85, 1.4, x + s * 1.85, 3.35 * f + 0.5, 0.7);
      if (rnd() < 0.35) for (let k = 0; k < 4; k++) box([0xc5202a, 0xf2efe6, 0x2f6fc4, 0xe9a21c][Math.floor(rnd() * 4)], 0.5, 0.7, 0.03, x - 1.2 + k * 0.8, 3.35 * f + 0.7, 1.46);
    }
    move(0, 0);
  };
  balconies(-278.3, 27, Math.PI, 8, [-4.6, 4.6], 0xe9e6d2, 0xc8bd62);
  balconies(-303, -27, 0, 7, [-4.2, 4.2], 0xf2e6d8, 0xd6a390);
  balconies(-344, 31, Math.PI, 7, [-3.2, 3.2], 0xf4f1e8, 0xd9d4c4);
  balconies(-369.2, -32, 0, 6, [-4.2, 4.2], 0xe9c0ac, 0xc27c62);
  // green awning at the foot of the pink flats
  move(at(-303), -27, 0);
  put(new THREE.BoxGeometry(6, 0.08, 2.4).rotateX(0.24), 0x2f7d4a, 0, 3, 1.2);
  for (const s of [-1, 1]) pole(0x5b6066, 0.05, 2.7, s * 2.8, 2.2);
  // jeweller: white fins and a tall glass corner
  move(at(-342.5), -22.6, 0);
  for (const y of [8.4, 11.8, 15.2, 18.6]) box(0xffffff, 15.9, 0.7, 1.7, 0, y, 0.5);
  box(isEvening ? 0xffe2a4 : 0x54707c, 2.6, 13, 0.14, 6, 11.6, 1.3, glassList);
  for (let k = 0; k < 9; k++) box(0xe9ecee, 2.6, 0.07, 0.06, 6, 5.6 + k * 1.5, 1.4);
  // big pink stone tower: four pillars, cornices, steps between planters
  move(at(-300.7), 23.6, Math.PI);
  for (const x of [-11.4, -3.9, 3.9, 11.4]) {
    box(0xe7ccbf, 1.7, 30.4, 0.8, x, 15.2, 0.3);
    for (const y of [5.6, 10.6, 17.4, 24.2, 30.6]) box(0xd9b3a1, 2.2, 0.5, 1.2, x, y, 0.36);
  }
  for (const y of [5.2, 30.6]) box(0xd9b3a1, 24.2, 0.6, 1.5, 0, y, 0.3);
  put(new THREE.CylinderGeometry(3.4, 3.4, 0.6, 24, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), 0xe7ccbf, 0, 31.2, 0.2);
  for (let i = 0; i < 4; i++) box(0x8c8580, 5.6, 0.18 * (4 - i), 0.5, 0, 0.09 * (4 - i), 1.8 + i * 0.5);
  for (const x of [-7.2, -3.7, 3.7, 7.2]) {
    box(0xe0b7a4, 2.4, 0.9, 1.1, x, 0.45, 2.8);
    put(new THREE.IcosahedronGeometry(0.8, 1).scale(1.35, 0.85, 0.7), isEvening ? 0x2b4d2d : 0x4f8a3c, x, 1.35, 2.8);
  }
  // small pink house: the room on its roof
  move(at(-353.8), 24, Math.PI);
  box(0xe5d6cb, 3.4, 2.6, 3.6, 0, 9.9, -3.4);
  box(0x6b4038, 1.7, 1.5, 0.08, 0, 9.9, -1.56);
  box(0xd9b46a, 3.9, 0.2, 4.1, 0, 11.3, -3.4);
  // hotel: blue glass corner and a two-storey hall in front
  move(at(-395.8), 24, Math.PI);
  box(isEvening ? 0x35608c : 0x4f86bd, 3.4, 20, 0.5, 4.6, 14.4, 0.3);
  for (let k = 0; k < 13; k++) box(0x9fc0dc, 3.4, 0.06, 0.06, 4.6, 4.8 + k * 1.6, 0.58);
  for (let k = 0; k < 4; k++) box(0xe9ecee, 1.7, 1, 0.5, -5 + k * 2.3, 24, 0.1);

  // building going up: walls below, open floors on props above
  move(at(-386), -24, 0);
  const raw = 0xb4ada0;
  box(raw, 15.4, 3.2, 12, 0, 6.4, -6);
  for (const x of [-7.4, -2.9, 2.6, 7.4]) for (const z of [-0.4, -11.6]) box(0xa79f92, 0.7, 19, 0.7, x, 9.5, z);
  box(raw, 4.2, 5, 0.3, -5.3, 2.5, -0.3);
  box(raw, 9, 5, 0.3, 3.1, 2.5, -0.3);
  for (const s of [-1, 1]) box(raw, 0.3, 5, 12, s * 7.55, 2.5, -6);
  box(raw, 15.4, 5, 0.3, 0, 2.5, -11.8);
  for (const x of [-4.8, 0, 4.8]) box(0x2a2826, 0.7, 0.7, 0.06, x, 6.5, 0.02);
  for (const y of [8.2, 12.6, 17]) box(0xc3bcae, 16.2, 0.45, 13, 0, y, -6);
  for (const y of [8.4, 12.8]) for (let i = 0; i < 13; i++) for (const z of [-0.8, -4, -8]) pole(0x8a5a34, 0.05, 4.1, -6.9 + i * 1.15, z, y, 5);
  for (let i = 0; i < 12; i++) pole(0x8d5f45, 0.03, 1.6, -7.4 + (i % 4) * 4.95 + (i % 3) * 0.1, -0.4 - (i % 3) * 0.12, 17.2, 4);
  box(0x7ba3b8, 2.9, 0.9, 0.6, -2.1, 1, 0.3);
  for (let i = 0; i < 6; i++) box([0xa3673a, 0xb98a55][i % 2], 6, 0.12, 0.26, 3, 0.1 + Math.floor(i / 3) * 0.13, 1.4 + (i % 3) * 0.34);
  put(new THREE.ConeGeometry(1.5, 1.1, 10), 0xc9b48d, -5.6, 0.6, 2);
  move(0, 0);
  block(-394, -378, -36, -23.6, 18);

  /* ------------------------------------------------------------- plots: ground, side walls and back wall, with no open gaps */
  const lawn = 0x7d9a50;
  const stone = 0xbdb09a;
  const N = -17;
  const NB = -45;
  plot([[-169.8, N], [-149.4, N], [-149.4, NB], [-171.6, NB]], lawn, 0xe2d3b4);
  plot([[-200, N], [-177.2, N], [-178.6, NB], [-200, NB]], lawn, 0xefe6d2);
  plot([[-217, N], [-200, N], [-200, NB], [-217, NB]], lawn, 0xc08a63);
  plot([[-238, N], [-217, N], [-217, NB], [-238, NB]], lawn, 0xefece3, 2.4);
  plot([[-266, N], [-238, N], [-238, NB], [-266, NB]], lawn, 0xa9a55c);
  plot([[-290, N], [-266, N], [-266, NB], [-290, NB]], lawn, 0xeadfc6);
  plot([[-317.2, N], [-290, N], [-290, NB], [-310.4, NB]], stone, 0xb5a78f);
  plot([[-351, -20.4], [-324.6, -20.4], [-318.2, NB], [-351, NB]], stone, 0xd3c7b2);
  plot([[-377.4, -20.4], [-351, -20.4], [-351, NB], [-377.4, NB]], 0xa8906a, 0xcab99b);
  plot([[-402, -20.4], [-377.4, -20.4], [-377.4, NB], [-402, NB]], 0xb39c74, 0x9aa3a8);
  const S = 17;
  const SB = 45;
  plot([[-166.8, S], [-149.2, S], [-149.2, SB], [-166.8, SB]], stone, 0xd8cdb4);
  plot([[-185.8, S], [-166.8, S], [-166.8, SB], [-185.8, SB]], stone, 0xd9b591);
  plot([[-214.4, S], [-185.8, S], [-185.8, SB], [-214.4, SB]], stone, 0xdcdedf);
  plot([[-230, S], [-214.4, S], [-214.4, SB], [-239.6, SB]], lawn, 0xefece4);
  plot([[-260.6, S], [-236.8, S], [-246.2, SB], [-260.6, SB]], lawn, 0xf0eee6);
  plot([[-269.4, S], [-260.6, S], [-260.6, SB], [-269.4, SB]], stone, 0xd9d5c8);
  plot([[-287.4, S], [-269.4, S], [-269.4, SB], [-287.4, SB]], 0x9d9678, 0xe0b7a4);
  plot([[-325, S], [-287.4, S], [-287.4, SB], [-331.2, SB]], stone, 0xe0b7a4);
  plot([[-380.6, 21], [-332.8, 21], [-337.8, SB], [-380.6, SB]], stone, 0xcfc4b0);
  plot([[-402, 21], [-388.6, 21], [-390.4, SB], [-402, SB]], stone, 0x8d9094);

  /** Two pillars with lamps, and the leaf between them */
  const gate = (u: number, z: number, w: number, h: number, color: number, pillar: number, slats: "wood" | "bars" | "sheet") => {
    for (const s of [-1, 1]) {
      box(pillar, 0.6, h + 0.5, 0.6, at(u + s * (w / 2 + 0.3)), (h + 0.5) / 2, z);
      box(0xe9e2d2, 0.78, 0.14, 0.78, at(u + s * (w / 2 + 0.3)), h + 0.57, z);
      put(new THREE.SphereGeometry(0.17, 8, 6), isEvening ? 0xfff0c8 : 0xf1efe8, at(u + s * (w / 2 + 0.3)), h + 0.82, z, glassList);
    }
    const dark = new THREE.Color(color).multiplyScalar(0.66).getHex();
    if (slats === "bars") {
      for (let k = 0; k <= w / 0.2; k++) box(color, 0.06, h - 0.2, 0.06, at(u - w / 2 + k * 0.2), h / 2 + 0.05, z);
      for (const y of [0.2, h * 0.5, h - 0.1]) box(color, w, 0.1, 0.09, at(u), y, z);
    } else {
      box(color, w, h - 0.1, 0.08, at(u), h / 2 + 0.05, z);
      const n = slats === "wood" ? Math.round(h / 0.26) : 2;
      for (let k = 0; k < n; k++) box(dark, w, 0.05, 0.12, at(u), 0.2 + ((h - 0.3) * k) / Math.max(1, n - 1), z);
      box(dark, 0.06, h - 0.1, 0.13, at(u), h / 2 + 0.05, z);
    }
    // ramp over the kerb stone
    box(0xa99f90, w + 0.6, 0.12, 1.6, at(u), 0.1, z - Math.sign(z) * 0.9);
  };
  /** Front wall from u0 to u1, left open for a gate */
  const front = (u0: number, u1: number, z: number, h: number, color: number, cap: number, open?: [number, number]) => {
    if (!open) return wall(u0, u1, z, h, color, cap);
    wall(u0, open[0] - open[1] / 2 - 0.6, z, h, color, cap);
    wall(open[0] + open[1] / 2 + 0.6, u1, z, h, color, cap);
  };
  const rails = (u0: number, u1: number, z: number, y: number, h: number, color: number) => {
    for (let u = u0; u <= u1; u += 0.24) box(color, 0.045, h, 0.045, at(u), y + h / 2, z);
    for (const t of [0.12, 0.9]) box(color, u1 - u0, 0.05, 0.06, at((u0 + u1) / 2), y + h * t, z);
  };

  // Mandir's side
  front(-169.8, -149.4, N, 1, 0xe0cfae, 0xc9a274, [-154, 3.6]);
  rails(-169.6, -156.4, N, 1, 0.9, 0x4c3a30);
  gate(-154, N, 3.6, 1.8, 0x4c3a30, 0xc9a274, "bars");
  front(-200, -177.2, N, 2, 0xefe6d2, 0xd2bb8d, [-184.5, 4]);
  gate(-184.5, N, 4, 2, 0x2b2d30, 0xd2bb8d, "sheet");
  front(-217, -200, N, 1.8, 0xc7a077, 0xe3cfae, [-206, 3.8]);
  for (let k = 0; k < 7; k++) { // carved stone panels
    if (Math.abs(-215.4 + k * 2.4 + 206) < 3.2) continue;
    box(0xe3cfae, 1.7, 1.1, 0.06, at(-215.4 + k * 2.4), 0.95, N + 0.13);
    put(new THREE.TorusGeometry(0.34, 0.07, 5, 14), 0xb9804f, at(-215.4 + k * 2.4), 0.95, N + 0.17);
    put(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 10).rotateX(Math.PI / 2), 0xb9804f, at(-215.4 + k * 2.4), 0.95, N + 0.17);
  }
  gate(-206, N, 3.8, 1.9, 0x7a4a2c, 0xc08a63, "wood");
  front(-238, -217, N, 2.6, 0xf1eee5, 0xe2ddd0, [-222, 1.6]);
  gate(-222, N, 1.6, 2.4, 0x1f4a35, 0xf1eee5, "sheet");
  for (const u of [-236, -232.8, -229.6, -226.4]) { // arched relief panels
    const arch = new THREE.Shape();
    arch.moveTo(-0.8, 0); arch.lineTo(0.8, 0); arch.lineTo(0.8, 1.1); arch.absarc(0, 1.1, 0.8, 0, Math.PI, false); arch.lineTo(-0.8, 0);
    put(new THREE.ShapeGeometry(arch, 12).toNonIndexed(), 0xdcd5c5, at(u + 0.8), 0.4, N + 0.14);
  }
  front(-266, -238, N, 1.9, 0xaeaa5e, 0xd6d29a, [-252, 4]);
  gate(-252, N, 4, 1.9, 0xc8421f, 0xaeaa5e, "sheet");
  front(-290, -266, N, 1.8, 0xeadfc6, 0xcdbb98, [-276, 4]);
  gate(-276, N, 4, 2, 0x222428, 0xcdbb98, "bars");
  front(-317.2, -290, N, 1.5, 0x9c8f7c, 0xc2b69f, [-303, 5]);
  for (let i = 0; i < 60; i++) { // rough stones
    const u = -316.6 + i * 0.45;
    if (Math.abs(u + 303) > 3.4) box([0x8a7d6b, 0xa89b87, 0x958874][i % 3], 0.4, 0.3, 0.06, at(u), 0.35 + (i % 3) * 0.42, N + 0.13);
  }
  // corrugated sheets round the building site, and the white flats' transformer beside it
  for (let i = 0; i < 9; i++) box(i % 2 ? 0xd9d5cb : 0xe9e6dd, 0.92, 2.2, 0.07, at(-401.4 + i * 0.93), 1.1, -20.4 + (i % 2) * 0.05);
  box(0xe0a01c, 8.4, 0.4, 0.1, at(-397.6), 0.5, -20.3);
  sign({ w: 3, h: 1, bg: "#f4f1ea", border: "#33383d", lines: [], id: "site", art: (g, w, h) => { g.fillStyle = "#c5202a"; g.fillRect(w * 0.14, h * 0.3, w * 0.72, h * 0.16); g.fillRect(w * 0.24, h * 0.6, w * 0.5, h * 0.12); } }, at(-397.6), 2.8, -20.24);
  for (const s of [-1, 1]) pole(0x5b6066, 0.05, 3.3, at(-397.6 + s * 1.3), -20.4);

  // Opposite side
  for (const [u0, u1] of [[-166.8, -166], [-150, -149.2]]) wall(u0, u1, S, 1, 0xd8cdb4);
  wall(-185.8, -183.4, S, 1.5, 0xd9b591, 0xc98b5f);
  front(-230, -214.4, S, 1.3, 0xf3f1ea, 0x9c4a34, [-221.5, 3.2]);
  gate(-221.5, S, 3.2, 1.6, 0xd8691f, 0xf3f1ea, "bars");
  for (const s of [-1, 1]) box(0xf3f1ea, 0.4, 3, 0.4, at(-221.5 + s * 1.9), 1.5, S + 0.5);
  put(new THREE.CylinderGeometry(0.3, 3.2, 1, 4).rotateY(Math.PI / 4).scale(1, 1, 0.5), 0x9c4a34, at(-221.5), 3.4, S + 0.4);
  front(-260.6, -236.8, S, 0.9, 0x7a5a42, 0xa88a68, [-250, 7]);
  rails(-260.4, -254.4, S, 0.95, 0.9, 0x5c5148);
  rails(-245.6, -237, S, 0.95, 0.9, 0x5c5148);
  gate(-250, S, 7, 2.1, 0x9a6a3c, 0x7a5a42, "wood");
  for (let i = 0; i < 30; i++) put(new THREE.SphereGeometry(0.13, 6, 5), i % 3 ? 0xf0a01c : 0xd8581f, at(-253.4 + i * 0.235), 2.2 - Math.abs(Math.sin((i * Math.PI) / 6)) * 0.4, S - 0.14);
  front(-287.4, -269.4, S, 1.8, 0xe0b7a4, 0xcf9d86, [-279, 4.4]);
  gate(-279, S, 4.4, 1.9, 0x34383c, 0xcf9d86, "bars");
  sign({ w: 1.6, h: 1.1, ...board("#22409c", "#fff") }, at(-285), 1.05, S - 0.13, Math.PI);
  wall(-325, -314, S, 1.9, 0xe0b7a4, 0xcf9d86);
  block(-325, -314, S, S + 0.4, 2);

  /* ------------------------------------------------------------- road surface */
  const asphalt = new THREE.MeshStandardMaterial({ map: createAsphaltTexture(isEvening, 1 / 11, 1 / 11), roughness: 0.9 });
  const openTar = new THREE.MeshStandardMaterial({ map: createAsphaltTexture(isEvening, 1 / 11, 1 / 11, false), roughness: 0.9 });
  const tar = (points: Point[], y: number, material: THREE.Material) => {
    const mesh = new THREE.Mesh(flat(points, y), material);
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  const FROM = -401;
  const TO = -203.4;
  /** Half the width of the road, wider where the flyover's side roads part */
  const half = (u: number) => 8 + 8.8 * flare(at(u));
  const edge = (u0: number, u1: number, s: number, more = 0) => {
    const line: Point[] = [];
    const n = u1 < -330 || u0 > -330 ? Math.max(1, Math.ceil((u1 - u0) / (u0 > -330 ? 60 : 3))) : Math.ceil((u1 - u0) / 3);
    for (let i = 0; i <= n; i++) line.push([u0 + ((u1 - u0) * i) / n, s * (half(u0 + ((u1 - u0) * i) / n) + more)]);
    return line;
  };
  tar([...edge(FROM, TO, -1), ...edge(FROM, TO, 1).reverse()], 0.13, asphalt);
  // on past the ramp, into the side roads of the flyover
  for (const s of [-1, 1]) tar([[-412, s * 8.2], [FROM, s * 8.2], [FROM, s * 16.8], [-412, s * 16.9]], 0.13, asphalt);
  // mouths of the side streets, running back between the plots
  const MOUTHS: Array<[number, number, number, number, number, 1 | -1]> = [ // at the road: from, to; at the back: from, to, how far
    [-324.4, -317.6, -317.8, -311, 45, -1], [-236.4, -230.4, -245.8, -240, 45, 1], [-332.4, -325.4, -337.4, -331.6, 45, 1], [-388.2, -381, -390, -381, 45, 1],
  ];
  MOUTHS.forEach(([a, b, c, d, far, s]) => {
    const near = half((a + b) / 2) - 0.6;
    tar([[a - 2.4, s * near], [b + 2.4, s * near], [b, s * (near + 4)], [d, s * far], [c, s * far], [a, s * (near + 4)]], 0.118, openTar);
  });
  tar([[-179.4, -7.4], [-167.6, -7.4], [-170, -11.4], [-172, -45], [-178.4, -45], [-177, -11.4]], 0.118, openTar);

  /* ------------------------------------------------------------- footpaths, kerbs and paint */
  const white = isEvening ? 0xb9bcc6 : 0xe9e6dd;
  const paving: THREE.BufferGeometry[] = [];
  const kerbLine = (points: Point[]) => points.slice(1).forEach(([u1, z1], i) => {
    const [u0, z0] = points[i];
    const len = Math.hypot(u1 - u0, z1 - z0);
    const turn = -Math.atan2(z1 - z0, u1 - u0);
    const n = Math.max(1, Math.round(len / 1.3));
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      const u = u0 + (u1 - u0) * t;
      put(new THREE.BoxGeometry(len / n + 0.01, 0.3, 0.3).rotateY(turn), Math.floor(u / 1.3) % 2 ? 0xdba91f : 0x222224, at(u), 0.13, z0 + (z1 - z0) * t);
    }
    put(new THREE.BoxGeometry(len + 0.02, 0.02, 0.15).rotateY(turn), white, at((u0 + u1) / 2), 0.145, (z0 + z1) / 2 - Math.sign(z0) * 0.8);
  });
  /** One run of footpath from the kerb to the front walls */
  const footpath = (u0: number, u1: number, s: 1 | -1, back: number) => {
    paving.push(flat([...edge(u0, u1, s), [u1, s * back], [u0, s * back]], 0.155).toNonIndexed());
    kerbLine(edge(u0, u1, s, 0.1));
  };
  footpath(-317.6, TO, -1, 17);
  footpath(-351, -324.6, -1, 20.5);
  footpath(-401, -351, -1, 20.5);
  footpath(-230.2, TO, 1, 17);
  footpath(-325.2, -236.6, 1, 17);
  footpath(-380.8, -332.6, 1, 21.1);
  footpath(-401, -388.4, 1, 21.1);
  // forecourts of the shops, open to the road
  const court = (u0: number, u1: number, z0: number, z1: number) => paving.push(flat([[u0, z0], [u1, z0], [u1, z1], [u0, z1]], 0.1).toNonIndexed());
  court(-351, -324.8, -23, -20.4);
  court(-166.8, -149.2, 17, 21.2);
  court(-213.6, -166.8, 17, 22.2);
  court(-269.4, -260.8, 17, 20.6);
  court(-313.4, -287.6, 17, 23.8);
  court(-402, -388.8, 21, 24.2);
  court(-380.4, -333.6, 21, 24.2);

  for (let u = -396; u < -202; u += 7) for (const s of [-1, 1]) {
    if (u > -372) box(white, 2.6, 0.02, 0.13, at(u), 0.145, s * 4);
    if (u < -372) box(white, 2.6, 0.02, 0.13, at(u), 0.145, s * 12.9);
  }
  zebra(at(-226), 0, 0, 13);
  zebra(at(-329), 0, 0, 13);
  zebra(at(-321), -12, Math.PI / 2 + 0.24, 5);
  zebra(at(-233.4), 12, Math.PI / 2 + 0.3, 5);
  zebra(at(-328.8), 12.6, Math.PI / 2 + 0.2, 5);

  /* ------------------------------------------------------------- middle of the road */
  move(0, 0);
  const RUNS: Point[] = [[-222.4, -180], [-317, -237], [-385, -333.6]];
  RUNS.forEach(([a, b]) => median(a, b, true));
  const boards: SignSpec[] = [
    { w: 1, h: 1.6, bg: "#f3f1ea", lines: [{ text: "HARIT", size: 0.13, color: "#7a5a26", y: 0.42, serif: true }, { text: "ZAVERI", size: 0.13, color: "#7a5a26", y: 0.58, serif: true }] },
    { w: 1, h: 1.6, bg: "#1c3f94", lines: [{ text: "સ્વચ્છ", size: 0.17, color: "#fff", y: 0.38 }, { text: "રાજકોટ", size: 0.17, color: "#ffd84a", y: 0.62 }] },
  ];
  [-190, -214, -245, -271, -297, -314, -341, -360].forEach((u, i) => mast(boards[i % 2], at(u), 0.3, 0));
  // islands where the side roads part from the flyover
  for (const s of [-1, 1]) {
    box(0x9d978c, 18, 0.26, 0.6, at(-376), 0.2, s * 8.72);
    for (let i = 0; i < 22; i++) for (const e of [-1, 1]) box(i % 2 ? 0xe0a81f : 0x222224, 0.8, 0.4, 0.12, at(-384.6 + i * 0.8), 0.32, s * 8.72 + e * 0.34);
    put(new THREE.CylinderGeometry(0.42, 0.42, 0.42, 12), 0xe0a81f, at(-366.9), 0.32, s * 8.72);
    pole(0x5b6066, 0.05, 2, at(-367), s * 8.72);
    sign({ w: 0.8, h: 0.8, bg: "#1f5fae", border: "#fff", lines: [{ text: s > 0 ? "↖" : "↗", size: 0.8, color: "#fff", y: 0.55 }] }, at(-366.9), 2.2, s * 8.72, Math.PI / 2);
  }
  // the yellow arch over the way up to the flyover
  move(at(-369), 0);
  for (const z of [0, 8.72]) box(0xb9bec2, 0.42, 6.2, 0.42, 0, 3.4, z);
  for (let i = 0; i < 12; i++) {
    const t = (i + 0.5) / 12;
    const y = 6.7 + Math.sin(t * Math.PI) * 0.7;
    const z = -0.7 + t * 10.12;
    box(0xe9c62a, 1, 1.5, 0.86, 0, y, z);
    box(0x8d6d1a, 1.06, 0.1, 0.86, 0, y - 0.76, z);
    box(0x6fae4a, 1.06, 0.08, 0.86, 0, y + 0.76, z);
  }
  for (const s of [-1, 1]) sign({ w: 9.2, h: 1.1, bg: "#e9c62a", lines: [{ text: s < 0 ? "દીકરી વ્હાલનો દરિયો" : "શ્રી રામ બ્રિજ", size: 0.62, color: s < 0 ? "#b5342c" : "#1d3f8c", y: 0.53 }] }, s * 0.54, 7.2, 4.36, (s * Math.PI) / 2);
  // the city's blue and green board at the foot of the arch
  move(at(-373), 8.72, -Math.PI / 2);
  for (const f of [0, Math.PI]) sign({ w: 1.7, h: 4.2, bg: "#1b7f86", lines: [{ text: "રાજકોટ", size: 0.075, color: "#fff", y: 0.1 }], art: (g, w, h) => {
    g.fillStyle = "#1b49b8"; g.fillRect(w * 0.08, h * 0.05, w * 0.84, h * 0.45);
    g.fillStyle = "#e9d9a4"; g.beginPath(); g.arc(w / 2, h * 0.3, w * 0.22, 0, 7); g.fill();
    g.fillStyle = "#1b49b8"; g.beginPath(); g.arc(w / 2, h * 0.3, w * 0.14, 0, 7); g.fill();
    g.fillStyle = "#26352c"; g.fillRect(w * 0.12, h * 0.58, w * 0.76, h * 0.24);
  } }, 0, 2.5, f ? -0.16 : 0.16, f);
  box(0x156a70, 1.8, 4.3, 0.28, 0, 2.5, 0);
  // direction board over the road toward the circle
  move(at(-352), 0);
  pole(0x7f868b, 0.16, 6.6, 0, 12.2, 0, 10);
  box(0x7f868b, 0.16, 0.16, 8, -0.14, 6.3, 8.4);
  box(0x1c4f8f, 0.1, 1.5, 5.6, 0, 5.9, 7);
  sign({ w: 5.4, h: 1.4, bg: "#1f5fae", border: "#fff", lines: [{ text: "KKV ચોક  ↑", size: 0.36, color: "#fff", y: 0.32 }, { text: "KALAVAD · AIRPORT", size: 0.24, color: "#fff", y: 0.72 }] }, 0.07, 5.9, 7, Math.PI / 2);
  move(0, 0);
  nameplate(at(-236.6), 9.8, Math.PI, "શેરી નં. ૨", "STREET NO. 2");
  nameplate(at(-167.4), -11.6, 0, "શેરી નં. ૧", "STREET NO. 1");
  nameplate(at(-335), 13.4, Math.PI, "જયમલ પરમાર માર્ગ", "JAYMAL PARMAR MARG");
  // blue and orange poster board at the corner of Street No. 1
  move(at(-180.4), -14.6, 0.14);
  for (const x of [-1.5, 1.5]) pole(0x5b6066, 0.06, 1.4, x, 0);
  box(0x2c2f33, 3.7, 2.5, 0.12, 0, 2.6, 0);
  sign({ w: 3.5, h: 2.3, bg: "#2356a8", lines: [{ text: "સ્વચ્છ ભારત", size: 0.24, color: "#fff", y: 0.36 }], art: (g, w, h) => { g.fillStyle = "#e8821e"; g.fillRect(0, h * 0.62, w, h * 0.38); g.fillStyle = "#fff"; g.fillRect(w * 0.16, h * 0.76, w * 0.68, h * 0.1); } }, 0, 2.6, 0.07);
  move(0, 0);

  /* ------------------------------------------------------------- poles, wires, trees and people's vehicles */
  const transformer = (u: number, z: number) => {
    for (const s of [-1, 1]) box(0x6d5648, 0.22, 7.6, 0.22, at(u + s * 1.1), 3.8, z);
    for (const y of [3.4, 6.2, 7.3]) box(0x5a463b, 2.7, 0.12, 0.3, at(u), y, z);
    box(0x70787d, 1.4, 1.5, 0.9, at(u), 4.3, z);
    for (let k = 0; k < 6; k++) box(0x5c6469, 0.06, 1.2, 1.1, at(u - 0.6 + k * 0.24), 4.3, z);
    for (const x of [-0.4, 0, 0.4]) pole(0x8a4a2c, 0.06, 0.5, at(u + x), z, 5.05, 6);
    rails(u - 1.6, u + 1.6, z + 1, 0.15, 1.5, 0x3f6b4a);
    rails(u - 1.6, u + 1.6, z - 1, 0.15, 1.5, 0x3f6b4a);
  };
  transformer(-166.4, -14.4);
  transformer(-398.4, -18.6);
  line([-200, -219, -240, -264, -288, -313], () => -14.9);
  line([-326.6, -352, -377, -400], (u) => -14.9 - 4 * flare(at(u)));
  line([-200, -225, -240, -262, -286, -320], () => 15.4);
  line([-335, -358, -380], () => 19);

  const tree = (u: number, z: number, scale: number, young = false) => { plant(young ? "neem" : "paintedNeem", u, z, scale); if (young) guard(u, z, scale); };
  for (const [u, z, s] of [[-159, -13.4, 1.2], [-190.4, -12.4, 1.8], [-203.5, -13, 1.25], [-213, -13.4, 1.35], [-226, -12.6, 1.55], [-234.6, -12.8, 1.45], [-244, -13, 1.2], [-258, -12.8, 1.35], [-269.6, -13, 1.5], [-283, -12.6, 1.5], [-296.6, -12.2, 2], [-311.6, -13, 1.2], [-337.4, -16.2, 1.15], [-356.4, -19, 1.9], [-368, -18.8, 1.3]] as const) tree(u, z, s);
  for (const [u, z, s] of [[-148, 13, 1.1], [-187.6, 13.2, 0.9], [-216.6, 12.8, 1.4], [-226.4, 13, 1.25], [-241.4, 12.8, 1.3], [-257.4, 12.8, 1.25], [-272.4, 13, 1.6], [-284.6, 13, 1.45], [-317, 13, 1.3], [-323, 13.2, 1.1], [-338, 18.6, 1.3], [-347.6, 19, 1.35], [-392, 19, 0.9]] as const) tree(u, z, s);
  for (const [u, z] of [[-172.4, 13], [-179, 13], [-200.6, 12.8], [-293, 12.6], [-303, 12.6]]) tree(u, z, 0.62, true);
  // gardens behind the walls
  for (const [u, z, s] of [[-161, -40, 1.3], [-179.6, -41, 1.3], [-196, -41.6, 1.2], [-212, -41.4, 1.4], [-234, -42, 1.3], [-242, -24, 1.35], [-264, -41.6, 1.4], [-268, -24, 1.2], [-288, -42, 1.3], [-219, 41.6, 1.2], [-254, 41.4, 1.3], [-318, 29, 1.4], [-322, 40, 1.2]] as const) plant("neem", u, z, s);
  for (const [u, z] of [[-150.8, -21], [-179, -21], [-201.6, -21.4], [-218.6, -21], [-239.6, -20.6], [-243, 21.6], [-229.6, 21.4]]) plant("ashoka", u, z, 0.95);
  for (const [u, z] of [[-168, -22], [-264, -21.6], [-289, -21.4], [-215.6, 22]]) plant("palm", u, z, 0.75);
  for (const [u0, u1, z] of [[-168.6, -157, -18.6], [-198.6, -188, -18.6], [-216, -209.4, -18.6], [-236.6, -225, -18.8], [-264.6, -255.4, -18.6], [-288.6, -279.6, -18.6], [-229, -224.4, 18.6], [-259.6, -254.6, 18.6], [-245, -239.6, 18.8], [-286.6, -282.6, 18.6]]) {
    for (let u = u0, i = 0; u <= u1; u += 1.25, i++) plant(i % 3 ? "shrub" : "flowerShrub", u, z, 0.72);
  }

  const paint = [0xffffff, 0x2a2d33, 0xb3302a, 0x5d6d84, 0xd9d2c0];
  for (const [u0, u1, z] of [[-165, -151, 18.8], [-184, -170, 18.6], [-199, -189, 18.2], [-213, -201.4, 18.6], [-267.6, -262.4, 18], [-256, -251.6, 14.9], [-312, -305, 18.4], [-349, -341, 20], [-364, -351, 20.4], [-333, -326, -18.2], [-350, -340, -19.4]]) {
    for (let u = u0; u < u1; u += 0.95) {
      if (rnd() < 0.3) continue;
      parked.scooters.push({ x: at(u), z: z + (rnd() - 0.5) * 0.3, y: 0.15, rotY: (z < 0 ? 1 : -1) * (Math.PI / 2) + (rnd() - 0.5) * 0.35, color: paint[Math.floor(rnd() * 5)] });
    }
  }
  for (const [u, z, r] of [[-183.6, -10.6, 0], [-208.6, -10.4, 0], [-219, -10.4, 0], [-240, -10.3, 0], [-263.6, -10.4, 0], [-289, -10.3, 0], [-303.6, -10.4, 0], [-277.6, 10.5, Math.PI], [-311, 10.5, Math.PI], [-245.6, 10.4, Math.PI], [-370, 19.2, Math.PI], [-376, 19.2, Math.PI], [-345, -18, 0], [-394.6, -19, 0]] as const) {
    parked.cars.push({ x: at(u), z, y: 0.155, rotY: r, color: [0xf4f4f2, 0x9aa5ad, 0x2c3138, 0xf4f4f2, 0xb91c1c][Math.floor(rnd() * 5)] });
  }
  for (const [u, z, r] of [[-223, 10.4, Math.PI], [-238.6, 10.4, Math.PI], [-314.4, -10.3, 0], [-355, 18.6, Math.PI]] as const) parked.rickshaws.push({ x: at(u), z, y: 0.155, rotY: r });

  const ground = new THREE.Mesh(mergeTinted(paving), new THREE.MeshStandardMaterial({ map: kit.slabs(), roughness: 0.95 }));
  ground.receiveShadow = true;
  group.add(ground);
  kit.finish(group, 100);
  return { group, blocks, plants, parked };
}
