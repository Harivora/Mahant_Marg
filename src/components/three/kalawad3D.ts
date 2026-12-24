import * as THREE from "three";
import { mergeTinted, tinted, type Placement3D } from "./batch3D";
import { createAsphaltTexture, type LampPlacement, type PlantPlacement } from "./environment3D";
import type { SignSpec } from "./signs3D";
import { at, createStreetKit, flat, one, two, type Block, type Shopfront } from "./streetKit3D";

/**
 * Kalawad Road from the end of the Kotecha Circle shops, past the Mandir and through the railway underpass
 * to Sanj Samachar Circle, measured from street photographs of 2025 and 2026.
 * As in kotecha3D, `u` runs along the road and `z` across it: minus is the Mandir's side.
 */
export const KALAWAD_FROM = at(209);
export const KALAWAD_TO = at(870);
export const ROUND = { x: at(837.5), z: -4, a: 9.5, b: 14.5 };

/** Half the width of the cutting that takes the road under the railway */
const CUT = 8.25;
const DOWN = [at(572), at(650)] as const;
const DECK = [at(688), at(745)] as const;
const UP = [at(745), at(806)] as const;
const DEPTH = 5.2;

/** Openings to leave in the ground for the two ramps, in the road's frame: from, to, half width */
export const RAMPS: Array<[number, number, number]> = [[DOWN[0], DECK[0], CUT + 0.15], [DECK[1], UP[1], CUT + 0.15]];

const ease = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };

/** Height of the road surface against the ground */
export const roadDip = (lx: number) => -DEPTH * ease((lx - DOWN[0]) / (DOWN[1] - DOWN[0])) * (1 - ease((lx - UP[0]) / (UP[1] - UP[0])));

/** Middle of each direction's lanes from the underpass round the circle and on along Gaurav Path */
export const AWAY: Array<[number, number]> = [[400, -3.75], [410, -6], [420, -13.5], [430, -21], [442, -26], [456, -36], [475, -52], [494, -67.5], [526, -87], [560, -106], [600, -127]];
export const TOWARD: Array<[number, number]> = [[400, 3.75], [410, 5], [420, 10], [430, 14.5], [442, 16.6], [452, 12.5], [459, 1], [464, -10], [474, -25], [487, -42], [503, -57.5], [530, -73], [565, -92], [600, -111]];

const ink = (g: CanvasRenderingContext2D, color: string, points: number[][]) => {
  g.fillStyle = color;
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.fill();
};

/** A face on a hoarding, seen only as soft shapes: no real person. */
const portrait = (skin: string, cloth: string, x: number) => (g: CanvasRenderingContext2D, w: number, h: number) => {
  g.fillStyle = cloth;
  g.beginPath(); g.ellipse(w * x, h * 1.05, h * 0.42, h * 0.4, 0, 0, 7); g.fill();
  g.fillStyle = "#231a17";
  g.beginPath(); g.ellipse(w * x, h * 0.42, h * 0.21, h * 0.27, 0, 0, 7); g.fill();
  g.fillStyle = skin;
  g.fillRect(w * x - h * 0.06, h * 0.55, h * 0.12, h * 0.18);
  g.beginPath(); g.ellipse(w * x, h * 0.46, h * 0.14, h * 0.19, 0, 0, 7); g.fill();
};

/* Shops and panels run left to right as seen from the road. */
const SHOPS: Shopfront[] = [
  // ------------------------------------------------ Mandir's side, from the college to the service gate
  {
    from: 226, to: 239.5, front: -20, side: -1, d: 13, h: 13.6, wall: 0xb9b0a0, trim: 0x8d8475, style: "grid",
    shops: [
      { w: 4, front: "glass", sign: one("", "#127c7a", "#fff") }, { w: 3.6, front: "goods", sign: one("વેલી", "#f0c419", "#a3141c") },
      { w: 5.6, front: "goods", sign: one("રામ શ્યામ ગોલાવાલા", "#f4c81d", "#b3141c") },
    ],
    panels: [
      { x: 0.5, y: 11.9, z: 0.62, spec: { w: 11.6, h: 2, bg: "#1d4fa3", lines: [{ text: "IANT", size: 0.68, color: "#fff", y: 0.52, x: 0.28 }, { text: "HARDWARE · NETWORKING", size: 0.26, color: "#ffd84a", y: 0.52, x: 0.7 }] } },
      { x: 0.06, y: 7.4, z: 0.75, spec: { w: 1.7, h: 5.4, bg: "#2168b4", lines: [] } },
    ],
  },
  {
    from: 248.5, to: 265.5, front: -20.5, side: -1, d: 11, h: 7.6, wall: 0x3a4249, trim: 0x22272b, glass: 0x2b3942, style: "curtain",
    shops: [{ w: 5, front: "glass", sign: one("kotak", "#d51f2a", "#fff") }, { w: 4, front: "glass", sign: one("", "#f1c40f", "#222") }, { w: 5, front: "goods", sign: one("", "#e9e5da", "#222") }, { w: 3, front: "shutter" }],
    panels: [{ x: 0.24, y: 6, z: 0.24, spec: { w: 6.6, h: 1.5, bg: "#f5f3ee", lines: [{ text: "JANKI", size: 0.62, color: "#1e2b6b", y: 0.53 }] } }],
  },
  {
    from: 248, to: 264, front: -37, side: -1, d: 13, h: 32, base: 0, wall: 0xe8dcc3, trim: 0xb2683a, style: "grid",
    panels: [{ x: 0.5, y: 33.7, spec: { w: 9, h: 2.4, bg: "#8f1d47", lines: [{ text: "AXIS BANK", size: 0.56, color: "#fff", y: 0.53, x: 0.58 }], art: (g, w, h) => ink(g, "#fff", [[w * 0.07, h * 0.76], [w * 0.13, h * 0.24], [w * 0.19, h * 0.24], [w * 0.25, h * 0.76], [w * 0.18, h * 0.76], [w * 0.16, h * 0.56]]) } }],
  },
  {
    from: 267, to: 277.5, front: -20, side: -1, d: 12, h: 11, wall: 0xf0eee8, trim: 0xd3cfc5, style: "ribbon",
    shops: [{ w: 4, front: "glass", sign: one("IMPERIAL TOURS", "#1b3f7d", "#fff") }, { w: 3, front: "goods", sign: one("ALPHA", "#c81e26", "#fff") }, { w: 3, front: "goods", sign: one("", "#c81e26", "#fff") }],
  },
  {
    from: 285, to: 300.6, front: -20.5, side: -1, d: 13, h: 12.4, wall: 0xc9ad84, trim: 0xa88a62, glass: 0x2f8d8b, style: "curtain",
    shops: [{ w: 6, front: "glass", sign: one("Shreyji", "#e7dac0", "#6a2f1b", { serif: true, italic: true }) }, { w: 3.4, front: "shutter" }, { w: 5.8, front: "glass", sign: one("airtel", "#e01a22", "#fff", { size: 0.68 }) }],
    panels: [{ x: 0.5, y: 11.1, z: 0.4, spec: { w: 13.6, h: 1.8, bg: "#17181a", lines: [{ text: "IFD", size: 0.7, color: "#e9e4d8", y: 0.52, x: 0.13 }, { text: "INSTITUTE OF FASHION & JEWELLERY DESIGN", size: 0.24, color: "#e9e4d8", y: 0.52, x: 0.61 }] } }],
  },
  {
    from: 302, to: 313.4, front: -20, side: -1, d: 12, h: 11.4, wall: 0xc8bda9, trim: 0x9c7a3c, style: "ribbon",
    shops: [
      { w: 4, front: "goods", sign: one("ટફન WORLD", "#231f20", "#f6f1e4") }, { w: 2.4, front: "goods", sign: one("શિવ", "#e9b31d", "#a3141c") },
      { w: 2.8, front: "glass", sign: two("Jio", "DIGITAL LIFE", "#1a6fd6", "#fff") }, { w: 2.6, front: "shutter", sign: one("BHAKTI MEDICAL STORE", "#1c3f94", "#fff") },
    ],
    panels: [
      { x: 0.4, y: 8.3, z: 0.68, spec: { w: 8, h: 2.5, bg: "#e7e5de", lines: [{ text: "GOVERNMENT JOB", size: 0.25, color: "#1c2f7a", y: 0.2 }, { text: "ICE", size: 0.42, color: "#b01f2e", y: 0.54 }, { text: "COACHING FOR COMPETITIVE EXAMS", size: 0.14, color: "#1c2f7a", y: 0.86 }] } },
      { x: 0.5, y: 10.8, z: 0.68, spec: { w: 10.4, h: 0.72, bg: "#d9c79c", lines: [{ text: "SHREE SADGURU SHOPPING CENTER", size: 0.62, color: "#8a1f1f", y: 0.53, serif: true }] } },
      { x: 0.75, y: 5.6, z: 0.68, spec: { w: 4.6, h: 0.8, bg: "#f4f4f0", lines: [{ text: "StockHolding", size: 0.66, color: "#0f6b52", y: 0.52 }] } },
    ],
  },
  {
    from: 316.6, to: 332.6, front: -19.5, side: -1, d: 7.3, h: 15.4, wall: 0xdfe3e6, trim: 0xf3f4f3, glass: 0x2d5f9a, style: "ribbon",
    shops: [
      { w: 3.4, front: "goods", sign: one("NORWOOD ELECTRICALS", "#c5202a", "#fff") }, { w: 3.6, front: "goods", sign: one("Pan Shop", "#1b1b1d", "#fff") },
      { w: 5, front: "goods", sign: two("P. P. FULWALA", "Shreeji Flowers", "#f3f1ea", "#b3202c", "#2c7a3f") }, { w: 4, front: "shutter" },
    ],
    panels: [
      { x: 0.86, y: 10.4, z: 0.7, spec: { w: 3.4, h: 9, bg: "#f4f4f1", lines: [{ text: "પોઇન્ટ ઓફ", size: 0.075, color: "#1d2f7a", y: 0.2 }] } },
      { x: 0.45, y: 5.1, z: 0.7, spec: { w: 9, h: 0.9, bg: "#23262a", lines: [{ text: "MEDIA HOUSE", size: 0.68, color: "#e6433a", y: 0.53 }] } },
    ],
  },
  // ------------------------------------------------ Opposite side
  {
    from: 276, to: 293, front: 21, side: 1, d: 14, h: 13.4, base: 5.4, wall: 0xb9a98c, trim: 0x8f8069, glass: 0x2f6fb5, style: "curtain",
    shops: [
      { w: 3, front: "goods", sign: one("", "#e9e4da", "#fff") }, { w: 4.4, front: "shutter", sign: one("FRANKE", "#d9232e", "#fff", { size: 0.66 }) },
      { w: 5.4, front: "glass", sign: one("FABER", "#191a1c", "#fff", { size: 0.7 }) }, { w: 4.2, front: "glass", sign: one("Oneday Shah", "#1f5b46", "#fff") },
    ],
    panels: [
      { x: 0.5, y: 6.1, z: 0.35, spec: { w: 16.6, h: 1, bg: "#f1eff3", lines: [0.15, 0.38, 0.62, 0.85].map((x) => ({ text: "SBI Life", size: 0.6, color: "#3b2f7d", y: 0.53, x })) } },
      { x: 0.34, y: 10.6, z: 0.5, spec: { w: 4.6, h: 1, bg: "#3c5f55", lines: [{ text: "Platinum", size: 0.66, color: "#e8d9a8", y: 0.52, serif: true }] } },
    ],
  },
  {
    from: 301.4, to: 330.6, front: 21, side: 1, d: 14, h: 14.6, wall: 0xd2bd93, trim: 0x8e7a59, style: "grid",
    shops: [
      { w: 5, front: "goods", sign: one("MRA", "#c5202a", "#fff") }, { w: 5, front: "shutter" }, { w: 5, front: "goods", sign: one("smart", "#2b2d31", "#f4c81d") },
      { w: 7, front: "glass", sign: one("BLUE DIAMOND OPTICALS", "#eef1f3", "#1d4fa3") }, { w: 5.4, front: "goods", sign: one("PINK POINT HAIR ART", "#d94a7c", "#fff") },
    ],
    panels: [{ x: 0.82, y: 10.4, z: 0.66, spec: { w: 7.4, h: 2.2, bg: "#2a2b2f", lines: [{ text: "Classic", size: 0.5, color: "#e2574a", y: 0.36, x: 0.58 }, { text: "NETWORK PVT. LTD.", size: 0.22, color: "#fff", y: 0.76, x: 0.58 }], art: (g, w, h) => ink(g, "#e2574a", [[w * 0.08, h * 0.74], [w * 0.15, h * 0.2], [w * 0.22, h * 0.74]]) } }],
  },
  { // Radhika Jewellers: the arch and lattice windows are added below
    from: 344, to: 368, front: 21, side: 1, d: 14, h: 10.4, base: 0, wall: 0xdcd2bf, trim: 0x4a3b31, style: "plain",
    panels: [{ x: 0.5, y: 8.7, spec: { w: 13, h: 1.7, bg: "#dcd2bf", lines: [{ text: "RADHIKA", size: 0.56, color: "#8a6424", y: 0.36, serif: true }, { text: "JEWELLERS", size: 0.26, color: "#8a6424", y: 0.82, serif: true }] } }],
  },
  {
    from: 379, to: 406, front: 21, side: 1, d: 13, h: 11.2, wall: 0x9b7d5c, trim: 0x6f5840, style: "grid",
    shops: [{ w: 5, front: "goods", sign: one("ગરમ ખમણ", "#f0c419", "#a3141c") }, { w: 4, front: "goods", sign: one("", "#c5202a", "#fff") }, { w: 5, front: "goods", sign: one("", "#2c7a3f", "#fff") }, { w: 4, front: "shutter" }, { w: 5, front: "goods", sign: one("", "#e9e4da", "#fff") }, { w: 4, front: "shutter" }],
    panels: [
      { x: 0.24, y: 14.8, z: -1.4, spec: { w: 11, h: 5.6, bg: "#2f6f92", lines: [{ text: "NEW COLLECTION", size: 0.11, color: "#fff", y: 0.5, x: 0.3, serif: true }], art: portrait("#c98f6a", "#d8c69a", 0.76) } },
      { x: 0.72, y: 14.4, z: -1.4, spec: { w: 11.6, h: 4.8, bg: "#2a1d17", lines: [{ text: "GRAND OPENING", size: 0.13, color: "#e9bd55", y: 0.4, x: 0.3, serif: true }, { text: "40% OFF", size: 0.16, color: "#fff", y: 0.66, x: 0.3 }], art: portrait("#c08a63", "#7d2130", 0.78) } },
    ],
  },
  { // glass corner tower at Akshar Marg, set back behind a hedge
    from: 429, to: 441, front: 32, side: 1, d: 14, h: 26, base: 0, wall: 0x7b4a3d, trim: 0xe6e8ea, glass: 0x2f7dbb, style: "curtain",
    panels: [{ x: 0.78, y: 24, z: 0.3, spec: { w: 4.2, h: 1.7, bg: "#7b4a3d", lines: [{ text: "BAN", size: 0.7, color: "#e6d3c5", y: 0.52 }] } }],
  },
  {
    from: 444.5, to: 457, front: 24, side: 1, d: 13, h: 18.5, wall: 0x3a4650, trim: 0x23292e, glass: 0x243540, style: "curtain",
    shops: [{ w: 4, front: "glass" }, { w: 5, front: "glass", sign: one("CHAHAL ACADEMY", "#16305f", "#fff") }, { w: 3, front: "shutter" }],
    panels: [
      { x: 0.08, y: 11, z: 0.3, spec: { w: 1.8, h: 12, bg: "#c5202a", lines: [] } },
      { x: 0.54, y: 15.9, z: 0.3, spec: { w: 9.4, h: 2.6, bg: "#16305f", lines: [{ text: "CHAHAL ACADEMY", size: 0.42, color: "#fff", y: 0.36 }, { text: "UPSC · GPSC", size: 0.28, color: "#ffd84a", y: 0.76 }] } },
      { x: 0.54, y: 7.4, z: 0.3, spec: { w: 9.4, h: 3.6, bg: "#f4c81d", lines: [{ text: "98241 99900", size: 0.32, color: "#b01f2e", y: 0.5 }] } },
    ],
  },
  { from: 459, to: 469, front: 25, side: 1, d: 12, h: 17, wall: 0xf1f1ee, trim: 0xcfd2d2, glass: 0x50636f, style: "ribbon", shops: [{ w: 1, front: "glass" }, { w: 1, front: "shutter" }] },
  { from: 473, to: 487, front: 24, side: 1, d: 11, h: 7.2, base: 0, wall: 0xeeece4, trim: 0xb9b3a4, style: "grid" },
  { from: 490, to: 507, front: 23, side: 1, d: 11, h: 7.8, wall: 0xaaa08f, trim: 0x7c7364, style: "grid", shops: [{ w: 1, front: "shutter" }, { w: 1, front: "goods", sign: one("", "#2168b4", "#fff") }, { w: 1, front: "shutter" }] },
  {
    from: 517, to: 536, front: 27, side: 1, d: 15, h: 39, base: 0, wall: 0xd9c6a2, trim: 0xa98f67, style: "grid",
    panels: [{ x: 0.5, y: 36.6, spec: { w: 9, h: 1.6, bg: "#d9c6a2", lines: [{ text: "KALAWAD ROAD 65", size: 0.6, color: "#6b4c28", y: 0.53 }] } }],
  },
  {
    from: 584, to: 597, front: 21.5, side: 1, d: 13, h: 17.6, base: 4, wall: 0xd8b48f, trim: 0xb4552f, style: "ribbon",
    shops: [
      { w: 7, front: "goods", sign: two("જય ભવાની", "DRYFRUIT DISH GOLA", "#c5202a", "#fff", "#ffd84a") }, { w: 3, front: "glass", sign: one("hindware", "#f3f2ee", "#a3141c") }, { w: 3, front: "goods", sign: one("પ્રેમધારા", "#2c7a3f", "#fff") },
    ],
    panels: [
      { x: 0.5, y: 6.7, z: 0.68, spec: { w: 11.8, h: 2.1, bg: "#f2c51c", lines: [{ text: "Tejas", size: 0.44, color: "#b01f2e", y: 0.5, x: 0.17, italic: true }, { text: "INTERNATIONAL TOURS", size: 0.24, color: "#16305f", y: 0.32, x: 0.64 }, { text: "HOLIDAY · AIR TICKETS · VISA", size: 0.19, color: "#16305f", y: 0.7, x: 0.64 }] } },
      { x: 0.28, y: 11, z: 0.68, spec: { w: 5.4, h: 1.1, bg: "#5b2a6e", lines: [{ text: "O.K. Hair & Beauty Care", size: 0.42, color: "#fff", y: 0.52 }] } },
      { x: 0.76, y: 11, z: 0.68, spec: { w: 5, h: 1.1, bg: "#1f7a86", lines: [{ text: "Sanskruti", size: 0.62, color: "#fff", y: 0.52 }] } },
      { x: 0.5, y: 20.6, z: -1, spec: { w: 10.6, h: 4.4, bg: "#1c1d21", lines: [{ text: "WHO AM I", size: 0.34, color: "#f4f4f0", y: 0.5 }] } },
    ],
  },
  {
    from: 609, to: 625, front: 24, side: 1, d: 12, h: 8.4, base: 0, wall: 0xf1efe8, trim: 0x9e9a90, style: "grid",
    panels: [{ x: 0.52, y: 3.9, z: 1.2, spec: { w: 12, h: 1.7, bg: "#f4f2ec", lines: [{ text: "શ્રી રાજકોટ લોહાણા મહાજન ટ્રસ્ટ", size: 0.5, color: "#a3141c", y: 0.52 }] } }],
  },
  { from: 629, to: 642, front: 25, side: 1, d: 11, h: 7.4, base: 0, wall: 0xcbb592, trim: 0x7a5a3a, style: "ribbon" },
  { from: 647, to: 665, front: 23.5, side: 1, d: 10, h: 8, base: 0, wall: 0xd9c5a0, trim: 0xa86d4a, style: "grid" }, // children's hospital
  // ------------------------------------------------ Mandir's side, past Premvati
  { from: 558, to: 567, front: -21, side: -1, d: 11, h: 14.4, base: 0, wall: 0xe2a9a0, trim: 0xb9736a, style: "ribbon" },
  { from: 628, to: 676, front: -34, side: -1, d: 14, h: 13.4, base: 0, wall: 0xe9dcc0, trim: 0xb98f63, style: "grid" }, // Matushri Virbaima Mahila College
];

/** Buildings round Sanj Samachar Circle: where the middle of the front stands, and which way it looks. */
const CORNERS: Array<[number, number, number, Omit<Shopfront, "from" | "to" | "front" | "side"> & { w: number }]> = [
  [428, -46.5, 0.12, { w: 22, d: 12, h: 11, base: 0, wall: 0xeeece5, trim: 0xb9b5a8, style: "ribbon", panels: [
    { x: 0.5, y: 14.2, z: -1, spec: { w: 19, h: 5.4, bg: "#e9eef0", lines: [{ text: "GUJARAT 2026", size: 0.2, color: "#1d4f7a", y: 0.5, x: 0.3 }], art: portrait("#c98f6a", "#2f6f92", 0.78) } }] }],
  [446, -69, 0.3, { w: 18, d: 13, h: 33, base: 0, wall: 0xf0eee6, trim: 0xcfcabd, style: "grid" }],
  [482, -1.5, -2.25, { w: 9.5, d: 7, h: 9.6, base: 0, wall: 0xf3f0e8, trim: 0xd8d2c2, style: "ribbon" }],
  [489.2, -14.6, -2.25, { w: 8.4, d: 6.4, h: 11.6, base: 0, wall: 0x9c5a44, trim: 0xe9e2d4, style: "ribbon", panels: [{ x: 0.5, y: 10.6, z: 0.66, spec: { w: 5, h: 1, bg: "#e9e2d4", lines: [{ text: "પ્રેમ લક્ષ્મી", size: 0.66, color: "#5d6672", y: 0.52 }] } }] }],
  [458.5, 38, -Math.PI / 2 - 0.02, { w: 15, d: 9.5, h: 15, base: 0, wall: 0xb0a79a, trim: 0x877e72, style: "ribbon", panels: [{ x: 0.86, y: 12.4, spec: { w: 1.9, h: 1.9, bg: "#b0a79a", lines: [{ text: "ૐ", size: 0.8, color: "#f4efe4", y: 0.52 }] } }] }],
  [454, 60, -Math.PI / 2, { w: 17, d: 9, h: 7.6, base: 0, wall: 0xd9b184, trim: 0xa9764c, style: "ribbon" }],
];

export interface Kalawad3D {
  group: THREE.Group;
  blocks: Block[];
  plants: PlantPlacement[];
  lamps: LampPlacement[];
  parked: { scooters: Placement3D[]; cars: Placement3D[]; rickshaws: Placement3D[] };
}

export function buildKalawad3D({ isEvening, lowQuality }: { isEvening: boolean; lowQuality: boolean }): Kalawad3D {
  const group = new THREE.Group();
  group.name = "kalawad";
  const kit = createStreetKit({ isEvening, lowQuality, seed: 440 });
  const { solid, lit, rnd, put, box, pole, sign, move, wall } = kit;
  const blocks: Block[] = [];
  const plants: PlantPlacement[] = [];
  const lamps: LampPlacement[] = [];
  const parked = { scooters: [] as Placement3D[], cars: [] as Placement3D[], rickshaws: [] as Placement3D[] };
  const plant = (kind: PlantPlacement["kind"], u: number, z: number, scale = 1) => plants.push({ kind, x: at(u), z, scale });

  SHOPS.forEach((b, id) => {
    const mid = at((b.from + b.to) / 2);
    kit.building(b, id, mid, b.front, b.side > 0 ? Math.PI : 0);
    blocks.push({ x: mid, z: b.front + (b.side * b.d) / 2, w: b.to - b.from, d: b.d, h: b.h, rotY: 0 });
  });
  CORNERS.forEach(([x, z, turn, { w, ...b }], i) => {
    kit.building({ from: 0, to: w, ...b }, 60 + i, x, z, turn);
    blocks.push({ x: x - (Math.sin(turn) * b.d) / 2, z: z - (Math.cos(turn) * b.d) / 2, w, d: b.d, h: b.h, rotY: turn });
  });
  const block = (u0: number, u1: number, z0: number, z1: number, h: number) => blocks.push({ x: at((u0 + u1) / 2), z: (z0 + z1) / 2, w: u1 - u0, d: Math.abs(z1 - z0), h, rotY: 0 });

  /* ------------------------------------------------------------- what makes each building itself */
  // Platinum: a great golden ring over a leaning glass wall
  move(at(284.5), 21, Math.PI);
  put(new THREE.TorusGeometry(4.6, 0.42, 10, 40), 0xe0a02a, 3.4, 11.6, 0.9);
  put(new THREE.BoxGeometry(5.6, 5, 0.3).rotateX(-0.14), isEvening ? 0x24405e : 0x3f83c6, 5.4, 15.6, -0.5);
  for (let i = 0; i <= 4; i++) put(new THREE.BoxGeometry(0.08, 5, 0.06).rotateX(-0.14), 0xd9e4ec, 2.7 + i * 1.35, 15.6, -0.3);
  box(0x9a3b2c, 6, 0.4, 6, -5.2, 15.4, -2.6);
  // Classic: dark awnings along the shops
  move(at(316), 21, Math.PI);
  put(new THREE.BoxGeometry(28.6, 0.08, 2.2).rotateX(0.24), 0x2c2f33, 0, 3.9, 1.1);
  // Radhika Jewellers
  move(at(356), 21, Math.PI);
  box(0x3b2e26, 24.6, 0.5, 14.6, 0, 10.6, -7);
  box(0x3b2e26, 24.4, 0.3, 0.7, 0, 7.4, 0.2);
  const arch = (hw: number, tall: number, z: number, color: number, list = solid) => {
    const s = new THREE.Shape();
    s.moveTo(-hw, 0); s.lineTo(hw, 0); s.lineTo(hw, tall); s.absarc(0, tall, hw, 0, Math.PI, false); s.lineTo(-hw, 0);
    put(new THREE.ShapeGeometry(s, 20).toNonIndexed(), color, 0, 0.3, z, list);
  };
  arch(2.7, 3.6, 0.3, 0xb98f45);
  arch(2.3, 3.6, 0.36, isEvening ? 0xffd68c : 0x3a2e28, isEvening ? lit : solid);
  box(0xb98f45, 0.12, 5.6, 0.08, 0, 3.1, 0.42);
  for (const x of [-9.4, -5.6, 5.6, 9.4]) {
    box(0x3b2e26, 2.6, 5, 0.12, x, 3.6, 0.04);
    box(isEvening ? 0xffd68c : 0x5a5148, 2.2, 4.6, 0.06, x, 3.6, 0.1, isEvening ? lit : solid);
    for (let k = -4; k <= 4; k++) for (const s of [-1, 1]) {
      const g = new THREE.BoxGeometry(0.05, 2.5, 0.05).rotateZ(s * 0.72);
      if (Math.abs(k) <= 3) put(g, 0x241c17, x, 3.6 + k * 0.45, 0.16);
    }
  }
  for (const x of [-11.9, -3.4, 3.4, 11.9]) box(0xcabd9f, 0.7, 10.2, 0.5, x, 5.1, 0.12);
  box(0xbfb39c, 7, 0.3, 2.6, 0, 0.15, 1.3);
  // corner tower: its white side fin
  move(at(435), 32, Math.PI);
  box(0xe9ebec, 3, 27.4, 3, 5.2, 13.7, 0.3);
  for (let y = 1; y < 27; y += 1.2) box(0xbcc3c7, 3.04, 0.06, 0.04, 5.2, y, 1.82);
  // residential tower: balconies
  move(at(526.5), 27, Math.PI);
  for (let f = 0; f < 11; f++) for (const x of [-6.2, 6.2]) {
    box(0xe7dbc0, 4.6, 0.2, 1.5, x, 3.4 * f + 3.2, 0.75);
    box(0xb79e74, 4.6, 0.9, 0.1, x, 3.4 * f + 3.75, 1.46);
  }
  // hoarding on scaffolding beside it
  move(at(549), 19.6, Math.PI);
  for (let i = 0; i <= 6; i++) for (const z of [-0.5, -1.9]) box(0x6a5146, 0.1, 9.6, 0.1, -6 + i * 2, 4.8, z);
  for (const y of [2, 4, 6, 8]) box(0x6a5146, 12, 0.08, 0.08, 0, y, -0.5);
  box(0x26292c, 12.4, 5.8, 0.2, 0, 7.4, -0.3);
  sign({ w: 12, h: 5.4, bg: "#101113", lines: [{ text: "OPTIONS", size: 0.24, color: "#fff", y: 0.44, x: 0.34 }, { text: "MEN'S WEAR", size: 0.1, color: "#d8b76a", y: 0.66, x: 0.34 }], art: portrait("#b9835d", "#39424d", 0.78) }, 0, 7.4, -0.18);
  block(542.8, 555.2, 19.6, 21.6, 10.4);
  // car park with its cabin
  move(0, 0);
  box(0xe9e5da, 2.4, 2.5, 2.4, at(541), 1.25, 18);
  box(0x2c5f8c, 2.9, 0.16, 2.9, at(541), 2.58, 18);
  for (let i = 0; i < 7; i++) parked.cars.push({ x: at(558.5 + i * 3.1), z: 26, y: 0.08, rotY: Math.PI / 2, color: [0xf4f4f2, 0x9aa5ad, 0x2c3138, 0xb91c1c][i % 4] });
  // chequered forecourt of the gola shop, and the lettering on its side
  for (let i = 0; i < 13; i++) for (let k = 0; k < 4; k++) if ((i + k) % 2) box(0xb5443a, 0.98, 0.02, 0.98, at(584.5 + i), 0.17, 17.5 + k);
  move(at(597.12), 28, Math.PI / 2);
  sign({ w: 10.6, h: 3, bg: "#f4f1e8", lines: [{ text: "I ♥ JAY BHAVANI GOLA", size: 0.32, color: "#c5202a", y: 0.5 }] }, 0, 7, 0.06);
  // Gunjan Children's Hospital: the peaked porch at the gate
  move(at(661), 19, Math.PI);
  for (const x of [-2.5, 2.5]) pole(0x5b6066, 0.07, 3, x, 0);
  put(new THREE.CylinderGeometry(0.1, 3.4, 1.4, 4).rotateY(Math.PI / 4).scale(1, 1, 0.5), 0x8a5a3c, 0, 3.8, -0.6);
  sign({ w: 5.2, h: 1.1, bg: "#d9a94a", lines: [{ text: "ગુંજન બાળકોની હોસ્પિટલ", size: 0.42, color: "#33261a", y: 0.52 }] }, 0, 3.1, 0.66);
  box(0x33261a, 5.3, 1.2, 0.06, 0, 3.1, 0.6);
  // plot under construction: tin sheets, a raw frame and stacks of timber
  move(0, 0);
  for (let i = 0; i < 41; i++) box(i % 2 ? 0x2c6fb0 : 0x3580c4, 1.02, 2.7, 0.08, at(216.5 + i), 1.35, 19.4 + (i % 2) * 0.05);
  for (let f = 1; f <= 3; f++) box(0x9d978c, 24, 0.3, 11, at(238), f * 3.4, 29);
  for (let i = 0; i <= 5; i++) for (const z of [24, 29, 34]) box(0x8b857a, 0.45, 11.2, 0.45, at(226.6 + i * 4.6), 5.6, z);
  block(226, 250, 23.5, 34.5, 11);
  for (let i = 0; i < 6; i++) for (let k = 0; k < 5; k++) box([0xb98a55, 0xa87845, 0xc79a63][(i + k) % 3], 3.2, 0.2, 2.6, at(261 + i * 2.1), 0.2 + k * 0.22, 22.4 + (i % 2) * 0.3);
  box(0xe9bb2c, 12, 2.2, 0.1, at(266), 1.1, 19.6);

  // Little shikhar temple beside the road
  move(at(574), -18, 0);
  const cream = 0xf3efe4;
  const red = 0xb5342c;
  box(0xd9d0bd, 8.4, 0.6, 8.6, 0, 0.3, -4);
  for (const x of [-3.4, -1.2, 1.2, 3.4]) pole(cream, 0.2, 3, x, -0.4, 0.6, 10);
  box(cream, 8, 0.4, 3, 0, 3.8, -1.2);
  box(red, 8.2, 0.14, 3.2, 0, 4.06, -1.2);
  box(cream, 6.4, 3.6, 4.6, 0, 2.4, -5);
  box(isEvening ? 0xffd68c : 0x6b3a22, 1.7, 2.5, 0.1, 0, 1.9, -2.65, isEvening ? lit : solid);
  const spire = (x: number, z: number, r: number, y: number, h: number) => {
    for (let i = 0; i < 7; i++) {
      const t = i / 7;
      const bulge = Math.cos(t * Math.PI * 0.46);
      put(new THREE.BoxGeometry(r * 2 * bulge, h / 7 + 0.02, r * 2 * bulge), i % 2 ? 0xe8e0cf : cream, x, y + ((i + 0.5) * h) / 7, z);
      for (const s of [-1, 1]) for (const q of [-1, 1]) box(red, 0.12, h / 7, 0.12, x + s * r * bulge, y + ((i + 0.5) * h) / 7, z + q * r * bulge);
    }
    put(new THREE.SphereGeometry(r * 0.3, 10, 8).scale(1, 0.6, 1), red, x, y + h + 0.05, z);
    put(new THREE.ConeGeometry(r * 0.13, r * 0.7, 8), 0xd9a72e, x, y + h + r * 0.45, z);
  };
  spire(0, -5, 1.9, 4.2, 5.4);
  spire(-2.6, -3.4, 0.8, 4.2, 2.2);
  spire(2.6, -3.4, 0.8, 4.2, 2.2);
  pole(0x9a9a9a, 0.04, 3, 0, -5, 10.4);
  put(new THREE.BoxGeometry(1, 0.55, 0.03), 0xf08a24, 0.5, 13, -5);
  box(0xf2c51c, 7, 0.08, 2.2, 0, 3.1, 1);
  block(569.8, 578.2, -26.4, -17.6, 9);

  /* ------------------------------------------------------------- boundaries */
  move(0, 0);
  // service gate with its pink stone guard room, before the Mandir's own gate
  box(0xd9a08c, 3, 2.9, 3, at(341.5), 1.45, -14.4);
  box(0xb87967, 3.6, 0.24, 3.6, at(341.5), 3, -14.4);
  put(new THREE.SphereGeometry(1, 12, 6, 0, 7, 0, Math.PI / 2), 0xd9a08c, at(341.5), 3.1, -14.4);
  box(isEvening ? 0xffd68c : 0x37454c, 1.1, 1, 0.06, at(341.5), 1.7, -12.88, isEvening ? lit : solid);
  // railing with a hedge at the corner of Akshar Marg
  const lowRail = (u0: number, u1: number, z: number, color: number, h = 1.1) => {
    for (let u = u0; u <= u1 + 0.01; u += 0.5) box(color, 0.05, h, 0.05, at(u), h / 2 + 0.1, z);
    for (const y of [0.45, 0.98]) box(color, u1 - u0, 0.06, 0.06, at((u0 + u1) / 2), h * y + 0.1, z);
  };
  lowRail(426, 470, 14.6, 0xe9e9e6);
  lowRail(472, 508, 14.6, 0xe9e9e6);
  wall(427.5, 443, 20.5, 1.2, 0xcfc4b0);
  wall(473, 477.5, 20, 1.6, 0xe9e6dc);
  wall(481.5, 487, 20, 1.6, 0xe9e6dc);
  box(0x5b6a72, 3.8, 1.6, 0.08, at(479.5), 0.8, 20);
  wall(609, 621, 19.4, 1.9, 0xf1efe8);
  box(0x4a3b35, 3.2, 1.8, 0.08, at(623), 0.9, 19.4);
  wall(629, 635, 20, 2, 0xb8a58a);
  wall(638.5, 643, 20, 2, 0xb8a58a);
  box(0x6b4327, 3.4, 2, 0.1, at(636.8), 1, 20);
  wall(647, 657.6, 19.2, 1.7, 0xa89d90);

  // College wall, painted by its students
  const bay = 5.2;
  const art: Array<[string, string, (g: CanvasRenderingContext2D, w: number, h: number) => void]> = [
    ["", "#e9d9bc", (g, w, h) => { // tree people
      for (const [x, c] of [[0.2, "#3f7d3a"], [0.5, "#c8632c"], [0.8, "#2f7f86"]] as const) {
        g.strokeStyle = "#5b3a22"; g.lineWidth = 0.12;
        g.beginPath(); g.moveTo(w * x, h); g.lineTo(w * x, h * 0.5); g.moveTo(w * x, h * 0.66); g.lineTo(w * x - 0.4, h * 0.42); g.moveTo(w * x, h * 0.66); g.lineTo(w * x + 0.4, h * 0.42); g.stroke();
        g.fillStyle = c; for (let i = 0; i < 16; i++) { g.beginPath(); g.arc(w * x + Math.cos(i * 2.4) * 0.09 * Math.sqrt(i) * 1.5, h * 0.3 + Math.sin(i * 2.4) * 0.07 * Math.sqrt(i) * 1.4, 0.13, 0, 7); g.fill(); }
      }
    }],
    ["SAVE WATER", "#cfe6ee", (g, w, h) => { g.fillStyle = "#2168b4"; for (const x of [0.14, 0.86]) { g.beginPath(); g.moveTo(w * x, h * 0.3); g.quadraticCurveTo(w * x + 0.55, h * 0.75, w * x, h * 0.86); g.quadraticCurveTo(w * x - 0.55, h * 0.75, w * x, h * 0.3); g.fill(); } }],
    ["બેટી બચાવો બેટી પઢાવો", "#f3d6d0", (g, w, h) => { g.fillStyle = "#b5342c"; for (const x of [0.4, 0.6]) { g.beginPath(); g.arc(w * x, h * 0.62, 0.16, 0, 7); g.fill(); ink(g, "#b5342c", [[w * x, h * 0.68], [w * x - 0.32, h], [w * x + 0.32, h]]); } }],
    ["", "#8a4b2c", (g, w, h) => { // Warli figures
      g.strokeStyle = g.fillStyle = "#f6efe0"; g.lineWidth = 0.04;
      for (let i = 0; i < 9; i++) {
        const x = w * (0.08 + i * 0.105);
        const y = h * (0.52 + (i % 2) * 0.1);
        ink(g, "#f6efe0", [[x - 0.13, y - 0.2], [x + 0.13, y - 0.2], [x, y]]);
        ink(g, "#f6efe0", [[x - 0.13, y + 0.2], [x + 0.13, y + 0.2], [x, y]]);
        g.beginPath(); g.arc(x, y - 0.3, 0.07, 0, 7); g.fill();
        g.beginPath(); g.moveTo(x - 0.08, y + 0.2); g.lineTo(x - 0.16, y + 0.48); g.moveTo(x + 0.08, y + 0.2); g.lineTo(x + 0.16, y + 0.48); g.moveTo(x + 0.13, y - 0.2); g.lineTo(x + 0.36, y - 0.36); g.stroke();
      }
    }],
    ["", "#d8c7e2", (g, w, h) => { g.fillStyle = "#5b2a6e"; g.beginPath(); g.ellipse(w * 0.5, h * 0.52, w * 0.16, h * 0.34, 0, 0, 7); g.fill(); g.strokeStyle = "#f4c81d"; g.lineWidth = 0.05; for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.28; g.beginPath(); g.moveTo(w * 0.5 + Math.cos(a) * w * 0.18, h * 0.52 + Math.sin(a) * h * 0.38); g.lineTo(w * 0.5 + Math.cos(a) * w * 0.3, h * 0.52 + Math.sin(a) * h * 0.46); g.stroke(); } }],
    ["GROW MORE TREES", "#dce8c6", (g, w, h) => { g.fillStyle = "#3f7d3a"; for (let i = 0; i < 7; i++) ink(g, "#3f7d3a", [[w * (0.12 + i * 0.125), h * 0.5], [w * (0.12 + i * 0.125) - 0.24, h * 0.92], [w * (0.12 + i * 0.125) + 0.24, h * 0.92]]); }],
  ];
  const GATE = 632;
  for (let i = 0; 581 + i * bay < 703; i++) {
    const u = 581 + (i + 0.5) * bay;
    if (Math.abs(u - GATE) < 4.5) continue;
    box(0xc99c86, bay, 1.9, 0.24, at(u), 0.95, -16.4);
    box(0xf0e6d0, bay - 0.5, 0.9, 0.18, at(u), 2.35, -16.4);
    box(0xb98672, 0.44, 3, 0.4, at(u - bay / 2), 1.5, -16.4);
    box(0xe3cdb2, bay, 0.14, 0.4, at(u), 2.86, -16.4);
    const [text, bg, draw] = art[i % art.length];
    sign({ w: bay - 0.7, h: 1.5, bg, id: `college${i % art.length}`, lines: text ? [{ text, size: 0.24, color: "#1f2f55", y: 0.19 }] : [], art: draw }, at(u), 1, -16.26, 0, 0.9);
  }
  for (const s of [-1, 1]) box(0xb98672, 0.9, 3.6, 0.9, at(GATE + s * 4.6), 1.8, -16.4);
  box(0xe8dcc0, 8.4, 2.4, 0.12, at(GATE), 1.3, -16.4);
  for (let i = 0; i < 14; i++) box(0xc9b78f, 0.07, 2.4, 0.16, at(GATE - 4 + i * 0.62), 1.3, -16.4);
  sign({ w: 9.4, h: 1, bg: "#f0e6d0", lines: [{ text: "માતુશ્રી વીરબાઈમા મહિલા કોલેજ", size: 0.56, color: "#8a1f1f", y: 0.52 }] }, at(GATE), 3.9, -16.2);
  box(0xb98672, 10, 1.2, 0.2, at(GATE), 3.9, -16.34);

  /* ------------------------------------------------------------- road surface */
  const asphalt = new THREE.MeshStandardMaterial({ map: createAsphaltTexture(isEvening, 1 / 11, 1 / 11), roughness: 0.9 });
  const openTar = new THREE.MeshStandardMaterial({ map: createAsphaltTexture(isEvening, 1 / 11, 1 / 11, false), roughness: 0.9 });
  const tar = (geo: THREE.BufferGeometry, material = asphalt) => {
    const mesh = new THREE.Mesh(geo, material);
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  const smooth = (points: Array<[number, number]>, n: number) =>
    new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "centripetal").getSpacedPoints(n).map((p) => [p.x, p.z] as [number, number]);
  /** Flat surface from an outline given in the road's own metres, not `u` */
  const patch = (points: Array<[number, number]>, y: number) => flat(points.map(([x, z]) => [x + 395.5, z]), y);
  const CROWN = 0.13;
  tar(flat([[209, -8], [580, -8], [580, 8], [209, 8]], CROWN));
  // ramps and the floor of the underpass
  const lengths: number[] = [];
  for (let x = DOWN[0]; x < UP[1]; x += 3) lengths.push(x);
  lengths.push(UP[1]);
  const strip = (row: (x: number) => Array<[number, number, number, number]>, xs = lengths) => {
    // each row holds two edges as z, y, u, v
    const pos: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    xs.forEach((x, i) => {
      row(x).forEach(([z, y, s, t]) => { pos.push(x, y, z); uv.push(s, t); });
      if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  };
  tar(strip((x) => [[-CUT, CROWN + roadDip(x), x, 0], [CUT, CROWN + roadDip(x), x, CUT * 2]]));
  // service roads beside the cutting, opening from the main road
  tar(flat([[540, -7.9], [552, -9.5], [562, -12.6], [580, -14], [705, -14], [712, -17], [716, -17], [712, -8.6], [572, -8.6], [572, -7.9]], CROWN - 0.005));
  tar(flat([[540, 7.9], [572, 7.9], [572, 8.6], [692, 8.6], [692, 14.3], [580, 14.3], [560, 13], [550, 10]], CROWN - 0.005));
  // the circle, and Gaurav Path beyond it
  const ring = Array.from({ length: 56 }, (_, i) => [ROUND.x - 0.5 + Math.cos((i / 56) * 6.2832) * 23, -4.5 + Math.sin((i / 56) * 6.2832) * 28] as [number, number]);
  tar(patch(ring, CROWN), openTar);
  tar(patch([[UP[1] - 1, -8], [414, -13], [423, -22], [432, -20], [432, 14], [423, 18], [414, 12], [UP[1] - 1, 8]], CROWN - 0.006), openTar);
  const away = smooth(AWAY.slice(5), 40);
  const toward = smooth(TOWARD.slice(6), 40);
  tar(patch([[436, -31], ...band2(away, -4.6), ...band2(toward, 4.6).reverse(), [450, 4], [440, -10]], CROWN - 0.01), openTar);
  // footpaths round the outside, a little lower than the tarmac
  const edges = [
    patch(ring.map(([x, z]) => [ROUND.x + (x - ROUND.x) * 1.14, -4.5 + (z + 4.5) * 1.11]), 0.1),
    patch([[436, -34], ...band2(away, -7.6), ...band2(toward, 7.2).reverse(), [452, 6], [440, -10]], 0.095),
    patch([[421, 16], [421.6, 40], [426, 70], [432.6, 88], [449.4, 88], [453.5, 70], [450.6, 40], [454, 16]], 0.09),
  ].map((g) => g.toNonIndexed());
  tar(patch([[424, 16], [424.6, 40], [429, 70], [435.6, 88], [446.4, 88], [450.5, 70], [447.6, 40], [450, 16]], CROWN - 0.012), openTar);
  // mouths of the side streets, and the open ground by the car park
  for (const [a, b, z] of [[293.5, 300.5, 23], [331.5, 338.5, 24], [368.5, 375.5, 24], [409.5, 424.1, 26], [597.3, 604.7, 26]]) tar(flat([[a, 7.8], [b, 7.8], [b, z], [a, z]], CROWN - 0.015), openTar);
  tar(flat([[539.9, 7.8], [574, 7.8], [583, 14.5], [583, 31], [557, 31], [557, 22], [539.9, 22]], CROWN - 0.02), openTar);
  tar(flat([[471.9, -7.8], [489.1, -7.8], [489.1, -13], [471.9, -13]], CROWN - 0.015), openTar);
  tar(flat([[238.9, -7.8], [247.1, -7.8], [247.1, -24], [238.9, -24]], CROWN - 0.015), openTar);
  tar(flat([[539.9, -7.8], [566.1, -7.8], [566.1, -17], [539.9, -13]], CROWN - 0.02), openTar);

  /* ------------------------------------------------------------- the underpass */
  const paintW = 2048;
  const paintH = 256;
  const paint = document.createElement("canvas");
  paint.width = paintW;
  paint.height = paintH;
  const pen = paint.getContext("2d")!;
  pen.fillStyle = "#86bccb";
  pen.fillRect(0, 0, paintW, paintH);
  const wave = (color: string, base: number, thick: number, k: number, shift: number) => {
    const y = (x: number, o: number) => base + o + Math.sin((x / paintW) * Math.PI * 2 * k + shift) * 30 + Math.sin((x / paintW) * Math.PI * 2 * (k + 1) + shift * 2) * 16;
    for (const [c, grow] of [["#e9dfcf", 3], [color, 0]] as const) {
      const fat = (x: number) => (thick * (0.65 + 0.55 * Math.sin((x / paintW) * Math.PI * 2 * (k + 2) + shift))) / 2 + grow;
      pen.fillStyle = c;
      pen.beginPath();
      for (let x = 0; x <= paintW; x += 8) pen.lineTo(x, y(x, 0) - fat(x));
      for (let x = paintW; x >= 0; x -= 8) pen.lineTo(x, y(x, 0) + fat(x));
      pen.fill();
    }
  };
  wave("#e7a226", 86, 62, 2, 0.6);
  wave("#1f5660", 136, 62, 3, 2.1);
  wave("#d5452f", 172, 70, 2, 4);
  wave("#6f3f8d", 150, 22, 4, 1.2);
  pen.fillStyle = "#d9982c";
  pen.fillRect(0, 214, paintW, 42);
  // two sunrises, and the college students' words
  for (const x of [300, 1420]) {
    for (const [r, c] of [[44, "#f3ead8"], [36, "#5e9a72"], [28, "#e9d9a4"], [20, "#5e9a72"], [12, "#f3ead8"]] as const) { pen.fillStyle = c; pen.beginPath(); pen.arc(x, 96, r, Math.PI, 0); pen.fill(); }
  }
  pen.fillStyle = "#fdf8ec";
  pen.font = "bold 24px system-ui, sans-serif";
  pen.textAlign = "center";
  pen.fillText("I AM STRONG · I AM INVINCIBLE · I AM WOMAN", 860, 38);
  pen.fillText("THERE IS NO LIMIT TO WHAT WE AS WOMEN CAN ACCOMPLISH", 1690, 38);
  // hennaed hands on a sun
  pen.fillStyle = "#f0a62a"; pen.beginPath(); pen.arc(860, 130, 52, 0, 7); pen.fill();
  for (const s of [-1, 1]) {
    pen.fillStyle = "#c98a62"; pen.beginPath(); pen.ellipse(860 + s * 20, 146, 15, 26, s * 0.2, 0, 7); pen.fill();
    for (let f = -2; f <= 2; f++) { pen.beginPath(); pen.ellipse(860 + s * 24 + f * 7, 112 + Math.abs(f) * 4, 3.4, 17, f * 0.12, 0, 7); pen.fill(); }
    pen.fillStyle = "#7a2f22"; pen.beginPath(); pen.arc(860 + s * 20, 146, 6, 0, 7); pen.fill();
  }
  const paintMap = new THREE.CanvasTexture(paint);
  paintMap.wrapS = THREE.RepeatWrapping;
  paintMap.colorSpace = THREE.SRGBColorSpace;
  paintMap.anisotropy = 8;
  const paintMat = new THREE.MeshStandardMaterial({ map: paintMap, roughness: 0.9, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: paintMap, emissiveIntensity: isEvening ? 0.3 : 0.12 });
  const TOP = 0.95;
  const HIGH = DEPTH + 0.2;
  const walls = [-1, 1].map((s) => strip((x) => {
    const y = CROWN + roadDip(x);
    // letters must read the right way round from the road on both sides
    const along = (-s * x) / 44;
    // under the deck the picture stops at the ceiling
    const top = x > DECK[0] + 0.5 && x < DECK[1] - 0.5 ? -0.5 : TOP;
    return [[s * CUT, y, along, 0], [s * CUT, top, along, (top - y) / HIGH]];
  }));
  for (const s of [-1, 1]) walls.push(strip((x) => [[s * 0.22, CROWN - DEPTH, (s * x) / 44, 0], [s * 0.22, -0.5, (s * x) / 44, (DEPTH - 0.63) / HIGH]], [DECK[0], DECK[1]]));
  // the street and the railway pass through the parapets
  const open = (x: number, s: number) => (s > 0 ? x > 292.5 && x < 304.5 : x > 303 && x < 315) || Math.abs(x - (s > 0 ? 332.4 : 343.6)) < 5.4;
  group.add(new THREE.Mesh(mergeTinted(walls), paintMat));
  const concrete = isEvening ? 0x6a6670 : 0xcfc8bb;
  for (const s of [-1, 1]) {
    for (let x = DOWN[0]; x < UP[1]; x += 1.5) {
      const len = Math.min(1.5, UP[1] - x);
      if (open(x + len / 2, s)) continue;
      box(concrete, len, 1.1, 0.4, x + len / 2, 0.45, s * (CUT + 0.22));
      box(0xe9e2d2, len, 0.14, 0.6, x + len / 2, TOP + 0.05, s * (CUT + 0.16));
    }
  }
  // black fan railing along the top
  const fan = (x: number, y: number, z: number, turn: number, s = 1) => {
    const rail = 0x20242b;
    for (const e of [-1, 1]) put(new THREE.BoxGeometry(0.08, 1.05, 0.08).translate(e * 0.92 * s, 0.52, 0).rotateY(turn), rail, x, y, z);
    [-0.62, 0, 0.62].forEach((a) => put(new THREE.BoxGeometry(0.05, 0.86, 0.05).translate(0, 0.43, 0).rotateZ(-a * 1.2).translate(0, 0.06, 0).rotateY(turn), rail, x, y, z));
    put(new THREE.TorusGeometry(0.78 * s, 0.035, 4, 8, 1.9).rotateZ(Math.PI / 2 - 0.95).translate(0, 0.14, 0).rotateY(turn), rail, x, y, z);
  };
  for (const s of [-1, 1]) for (let x = DOWN[0] + 1; x < UP[1]; x += lowQuality ? 4 : 2) if (!open(x, s)) fan(x, TOP + 0.1, s * (CUT + 0.2), 0);

  // middle of the road: kerb blocks, posts with lit boards, and a solid wall under the railway
  const yellow = 0xe0a81f;
  for (let x = DOWN[0]; x < UP[1] - 0.6; x += 1.2) {
    const y = CROWN + roadDip(x + 0.6);
    const tilt = Math.atan((roadDip(x + 1.2) - roadDip(x)) / 1.2);
    put(new THREE.BoxGeometry(1.2, 0.5, 0.64).rotateZ(tilt), Math.round((x - DOWN[0]) / 1.2) % 2 ? yellow : 0x222224, x + 0.6, y + 0.22, 0);
  }
  box(0xd6cebf, DECK[1] - DECK[0], DEPTH - 0.6, 0.4, (DECK[0] + DECK[1]) / 2, -DEPTH + 2.4, 0);
  // the deck that carries the railway and the street across
  box(concrete, DECK[1] - DECK[0], 0.62, CUT * 2 + 0.4, (DECK[0] + DECK[1]) / 2, -0.23, 0);
  tar(patch([[294.5, 9], [302.5, 9], [318, -14.6], [321, -20], [313.5, -20], [310, -14.6]], 0.115), openTar);
  for (const x of DECK) {
    const s = x === DECK[0] ? -1 : 1;
    box(0xbdb5a6, 0.5, 1.5, CUT * 2 + 0.8, x + s * 0.25, 0.3, 0);
    for (let k = 0; k < 14; k++) box(k % 2 ? yellow : 0x222224, 0.06, 0.4, 1.2, x + s * 0.53, -0.12, -7.8 + k * 1.2);
    const words: SignSpec = { w: 7, h: 0.7, bg: "#1f5fae", lines: [{ text: "HEIGHT LIMIT 4.0 m", size: 0.6, color: "#fff", y: 0.53 }] };
    for (const z of [-4.2, 4.2]) sign(words, x + s * 0.54, 0.55, z, (s * Math.PI) / 2);
  }
  for (let x = DECK[0] + 4; x < DECK[1]; x += 7) for (const z of [-4.2, 4.2]) box(0xfff3d6, 1.6, 0.08, 0.24, x, -0.6, z, lit);

  // height gauges over the road before the ramps
  for (const [u, s] of [[566, -1], [811, 1]] as const) {
    const wide = s < 0 ? 8.7 : 12.4;
    for (const z of [-wide, wide]) for (let k = 0; k < 7; k++) box(k % 2 ? 0xf2f2ef : 0x1f5fae, 0.24, 0.72, 0.24, at(u), 0.45 + k * 0.72, z);
    for (let k = 0; k < Math.round(wide * 1.6); k++) box(k % 2 ? 0xf2f2ef : 0x1f5fae, 0.3, 0.36, 1.26, at(u), 5.2, -wide + 0.62 + k * 1.25);
    for (const z of [-4.2, 4.2]) sign({ w: 2.4, h: 0.6, bg: "#c5202a", lines: [{ text: "4.0 m", size: 0.7, color: "#fff", y: 0.53 }] }, at(u) + s * 0.18, 4.7, z, (s * Math.PI) / 2);
  }

  /* ------------------------------------------------------------- railway */
  // the line crosses at a slant: from (320.5, 23.5) to (374.5, -56.5) in the road's frame
  const railTurn = Math.atan2(80, 54);
  move(338, 0, railTurn);
  box(0x857769, 116, 0.2, 4.6, 0, 0.14, 0);
  for (let i = -72; i <= 72; i++) box(0xa59c90, 0.26, 0.12, 2.7, i * 0.8, 0.28, 0);
  for (const s of [-1, 1]) box(0x7b6a5e, 116, 0.16, 0.09, 0, 0.42, s * 0.84);
  // yellow fences keep people off the line where it crosses the road
  for (const s of [-1, 1]) {
    for (let i = -5; i <= 5; i++) box(0x8d8f8c, 0.1, 1.3, 0.1, i * 2.1, 0.7, s * 3.4);
    for (const y of [0.7, 1.25]) box(0xd8b130, 21, 0.09, 0.07, 0, y, s * 3.4);
  }
  for (let i = -2; i <= 2; i++) {
    box(0x9aa0a4, 0.28, 6.8, 0.28, i * 24, 3.4, 3.9);
    box(0x9aa0a4, 0.12, 0.12, 3.9, i * 24, 6.4, 2);
  }
  box(0x3a3d40, 104, 0.035, 0.035, 0, 5.9, 0);

  /* ------------------------------------------------------------- middle of the road */
  move(0, 0);
  const shrub = isEvening ? [0x2b4d2d] : [0x4f8a3c, 0x5d9444, 0x457a38, 0x6b9a3e];
  const median = (u0: number, u1: number, hedge: boolean) => {
    box(isEvening ? 0x3f3a35 : 0x8a6d4d, u1 - u0, 0.34, 1.06, at((u0 + u1) / 2), 0.24, 0);
    for (let u = u0, i = 0; u < u1 - 0.3; u += 0.8, i++) for (const s of [-1, 1]) box(i % 2 ? yellow : 0x222224, 0.78, 0.46, 0.14, at(u + 0.4), 0.33, s * 0.58);
    for (let u = u0 + 0.8; u < u1 - 0.4; u += hedge ? 0.75 : 1.8) put(new THREE.IcosahedronGeometry(0.38 + rnd() * 0.12, lowQuality ? 0 : 1).scale(1.15, 0.85, 1), shrub[Math.floor(rnd() * shrub.length)], at(u), 0.82, 0);
  };
  const GAPS = [[330, 339], [359, 371], [409, 425], [474, 488]];
  let from = 212;
  for (const [a, b] of [...GAPS, [564, 564]]) {
    median(from, a, from > 360);
    from = b;
  }
  // rust railing and seated stone figures opposite the Mandir
  const rust = 0x8a3f2c;
  for (const [u0, u1] of [[372, 408], [427, 472]]) {
    for (let u = u0; u <= u1; u += 0.6) box(rust, 0.05, 1, 0.05, at(u), 1.05, 0);
    for (const y of [0.85, 1.5]) box(rust, u1 - u0, 0.07, 0.07, at((u0 + u1) / 2), y, 0);
    for (let u = u0; u <= u1; u += 6) { box(rust, 0.2, 1.3, 0.2, at(u), 1.15, 0); put(new THREE.SphereGeometry(0.14, 8, 6), 0xc08a3e, at(u), 1.9, 0); }
  }
  for (const u of [375, 390, 405, 430, 451, 470]) {
    const stone = 0xd49a86;
    box(0xb87967, 0.8, 1, 0.8, at(u), 0.9, 0);
    put(new THREE.SphereGeometry(0.42, 10, 6).scale(1.1, 0.5, 0.9), stone, at(u), 1.56, 0);
    put(new THREE.CylinderGeometry(0.2, 0.29, 0.62, 10), stone, at(u), 1.94, 0);
    put(new THREE.SphereGeometry(0.17, 10, 8), stone, at(u), 2.42, 0);
    for (const s of [-1, 1]) put(new THREE.CapsuleGeometry(0.075, 0.34, 3, 6).rotateX(s * 0.5), stone, at(u), 1.94, s * 0.29);
  }
  // black posts with trident lamps and small lit boards
  const boards: SignSpec[] = [
    { w: 1, h: 1.6, bg: "#f4e4e6", lines: [{ text: "બીઇંગ મોમ", size: 0.15, color: "#c5202a", y: 0.24 }, { text: "WELCOMING 2027", size: 0.08, color: "#1d2f7a", y: 0.46 }], art: (g, w, h) => { g.fillStyle = "#e0ac8c"; g.beginPath(); g.arc(w / 2, h * 0.74, 0.2, 0, 7); g.fill(); } },
    { w: 1, h: 1.6, bg: "#f3f1ea", lines: [{ text: "RADHIKA", size: 0.13, color: "#8a6424", y: 0.42, serif: true }, { text: "JEWELLERS", size: 0.08, color: "#8a6424", y: 0.56, serif: true }] },
    { w: 1, h: 1.6, bg: "#1c3f94", lines: [{ text: "સ્વચ્છ", size: 0.17, color: "#fff", y: 0.38 }, { text: "રાજકોટ", size: 0.17, color: "#ffd84a", y: 0.62 }] },
  ];
  const mast = (x: number, y: number, z: number, i: number) => {
    pole(0x17181a, 0.075, 6.4, x, z, y);
    for (const s of [-1, 0, 1]) {
      put(new THREE.BoxGeometry(0.05, 0.05, 0.8).translate(0, 0, s * 0.4), 0x17181a, x, y + 6, z);
      put(new THREE.SphereGeometry(0.17, 8, 6), isEvening ? 0xfff0c8 : 0xf1efe8, x, y + (s ? 6.2 : 6.65), z + s * 0.78, isEvening ? lit : solid);
    }
    box(0x17181a, 0.2, 1.75, 1.12, x, y + 3.3, z);
    for (const s of [-1, 1]) sign(boards[i % 3], x + s * 0.11, y + 3.3, z, (s * Math.PI) / 2);
  };
  [220, 246, 272, 298, 324, 349, 384, 399, 440, 461, 496, 518, 540, 560].forEach((u, i) => mast(at(u), 0.3, 0, i));
  [590, 610, 630, 650, 670, 762, 782, 802].forEach((u, i) => mast(at(u), CROWN + roadDip(at(u)) + 0.3, 0, i));

  /* ------------------------------------------------------------- footpaths, kerbs and paint */
  const paving: THREE.BufferGeometry[] = [...edges];
  paving.push(flat([[358.9, -7.9], [371.1, -7.9], [371.1, -13.4], [358.9, -14.4]], 0.12).toNonIndexed());
  const pave = (u0: number, u1: number, z0: number, z1: number) => paving.push(flat([[u0, z0], [u1, z0], [u1, z1], [u0, z1]], 0.155).toNonIndexed());
  const white = isEvening ? 0xb9bcc6 : 0xe9e6dd;
  const kerb = (u0: number, u1: number, z: number) => {
    const n = Math.round((u1 - u0) / 1.3);
    for (let k = 0; k < n; k++) box(k % 2 ? 0xdba91f : 0x222224, (u1 - u0) / n, 0.3, 0.3, at(u0 + ((k + 0.5) * (u1 - u0)) / n), 0.13, z);
  };
  const SOUTH = [[212, 293.6], [300.4, 331.6], [338.4, 368.6], [375.4, 409.6], [424, 540]];
  SOUTH.forEach(([a, b]) => { pave(a, b, 8.2, 21.4); kerb(a, b, 8.2); });
  pave(540, 597.4, 14.4, 22);
  pave(604.6, 676, 14.4, 25);
  kerb(562, 597.4, 14.4);
  kerb(604.6, 676, 14.4);
  const NORTH = [[212, 239], [247, 278], [284, 313.6], [316.4, 333.4]];
  NORTH.forEach(([a, b]) => { pave(a, b, -20.8, -8.2); kerb(a, b, -8.2); });
  paving.push(flat([[333.4, -8.2], [359, -8.2], [359, -14], [350.5, -15], [345, -19], [333.4, -20.8]], 0.155).toNonIndexed());
  kerb(333.4, 359, -8.2);
  pave(371, 472, -12.6, -8.2);
  kerb(371, 472, -8.2);
  pave(489, 540, -12.8, -8.2);
  kerb(489, 540, -8.2);
  pave(566, 703, -18, -14.1);
  kerb(570, 703, -14.1);

  for (let u = 212; u < 566; u += 7) for (const s of [-1, 1]) box(white, 2.6, 0.02, 0.13, at(u), 0.145, s * 3.9);
  for (const [a, b] of [[212, 239], [247, 278], [284, 359], [371, 472], [489, 540]]) box(white, b - a, 0.02, 0.15, at((a + b) / 2), 0.145, -7.3);
  SOUTH.forEach(([a, b]) => box(white, b - a, 0.02, 0.15, at((a + b) / 2), 0.145, 7.3));
  for (let x = DOWN[0] + 2; x < UP[1]; x += 7) for (const s of [-1, 1]) {
    const y = CROWN + 0.02 + (roadDip(x) + roadDip(x + 2.4)) / 2;
    put(new THREE.BoxGeometry(2.4, 0.02, 0.13).rotateZ(Math.atan((roadDip(x + 2.4) - roadDip(x)) / 2.4)), white, x + 1.2, y, s * 4.2);
  }
  const zebra = (x: number, z: number, turn: number, count: number, gap = 1.2) => {
    move(x, z, turn);
    for (let i = 0; i < count; i++) box(white, 3.2, 0.02, 0.62, 0, 0.148, (i - (count - 1) / 2) * gap);
    move(0, 0);
  };
  for (const u of [336, 365, 412, 477, 556]) zebra(at(u), 0, 0, 13);
  zebra(at(417), 11, Math.PI / 2, 9);
  zebra(at(481), -11, Math.PI / 2, 8);
  zebra(417.5, -14, 0.7, 6);
  zebra(417.5, 11.6, -0.5, 6);

  // the little street beside Shreyji
  tar(flat([[278.3, -7.8], [283.7, -7.8], [283.7, -78], [278.3, -78]], CROWN - 0.008));

  // tree trunks painted red and white, green guards and blue street names
  const tree = (u: number, z: number, scale: number, guard: boolean) => {
    plant("neem", u, z, scale);
    if (guard) for (let k = 0; k < 10; k++) box(0x1f7a4a, 0.05, 1.5, 0.05, at(u) + Math.cos(k * 0.628) * 0.55, 0.85, z + Math.sin(k * 0.628) * 0.55);
    if (guard) for (const y of [0.5, 1.5]) put(new THREE.TorusGeometry(0.55, 0.04, 4, 12).rotateX(Math.PI / 2), 0x1f7a4a, at(u), y, z);
    else [red, white, red].forEach((c, i) => pole(c, 0.4 * scale, 0.36, at(u), z, 0.16 + i * 0.36, 10));
  };
  for (const u of [304, 311, 318, 325]) tree(u, 12.8, 0.9, true);
  for (const u of [277, 288]) tree(u, 12.8, 0.62, true);
  for (const u of [222, 236, 254, 266, 348, 364, 382, 395, 405]) tree(u, 12.6, 0.8, u % 2 === 0);
  for (const u of [433, 445, 457, 468, 480, 493, 505]) tree(u, 11.6, 0.95, false);
  for (const u of [216, 243.6 - 9, 252, 263, 274, 292, 308, 314.8, 330, 339, 349, 355]) tree(u, u === 314.8 ? -13 : -12.6, u === 314.8 ? 1.45 : 0.85, u % 2 === 0);
  for (const u of [378, 391, 404, 417, 430, 443, 456, 468]) tree(u, -10.4, 0.8, false);
  for (const u of [496, 509, 522, 535]) tree(u, -10.6, 0.8, false);
  for (const u of [588, 600, 614, 645, 658, 672, 688, 700]) plant("neem", u, -20.5, 1.15);
  for (const u of [594, 621, 651, 680]) plant("flowerShrub", u, -18.4, 1.7);
  for (const u of [752, 764, 777, 790, 802]) plant("neem", u, 13.5, 0.95);
  for (const u of [766, 779, 792, 803]) plant("neem", u, -13.5, 1);
  for (const [x, z] of [[409, -30], [413, -37], [446, -50], [484, -80], [473, 8], [470, 16], [468, 26], [414, 36], [413, 64], [451.5, 73], [500, -30]]) plants.push({ kind: "neem", x, z, scale: 1.05 });
  for (const u of [510, 512.5, 515]) plant("ashoka", u, 21, 1);
  for (const u of [627, 644.6, 671]) plant("neem", u, 21.5, 1.35);
  for (const u of [611, 616, 620]) plant("shrub", u, 21, 1.2);
  for (const u of [430, 434, 438, 442]) plant("palm", u, 24.5, 0.8);
  for (let u = 428.4; u < 443; u += 1.1) plant("shrub", u, 21.6, 0.8);

  const nameplate = (x: number, z: number, turn: number, gu: string, en: string) => {
    move(x, z, turn);
    for (const s of [-1, 1]) pole(0x3f5a78, 0.05, 2.7, s, 0);
    for (const f of [0, Math.PI]) sign({ w: 2.4, h: 1.1, bg: "#1f5fae", border: "#fff", lines: [{ text: gu, size: 0.32, color: "#fff", y: 0.36 }, { text: en, size: 0.19, color: "#fff", y: 0.72 }] }, 0, 2.3, f ? -0.05 : 0.05, f);
    box(0x1c4f8f, 2.5, 1.2, 0.06, 0, 2.3, 0);
    move(0, 0);
  };
  nameplate(at(471), -11.4, 0.5, "સહકાર નગર મેઈન રોડ", "SAHAKAR NAGAR MAIN ROAD");
  nameplate(at(426.5), 10.2, Math.PI, "અક્ષર માર્ગ", "AKSHAR MARG");
  nameplate(at(286), -10, 0, "કાલાવડ રોડ", "KALAWAD ROAD");
  // black LED hoarding on its steel frame in the lane beside Radhika
  move(at(340.2), 14.6, Math.PI + 0.4);
  for (const x of [-1.5, 1.5]) box(0x17181a, 0.22, 10.4, 0.22, x, 5.2, 0);
  box(0x17181a, 3.8, 5.6, 0.5, 0, 8, 0);
  sign({ w: 3.4, h: 5.2, bg: "#0f1d3d", lines: [{ text: "RAJKOT", size: 0.12, color: "#fff", y: 0.36 }, { text: "2027", size: 0.17, color: "#f4c81d", y: 0.54 }] }, 0, 8, 0.27);
  // tall hoarding post at the corner of Akshar Marg
  move(at(427), 17, -Math.PI / 2 - 0.4);
  pole(0x26292c, 0.24, 5, 0, 0);
  box(0x26292c, 4, 9, 0.5, 0, 9, 0);
  sign({ w: 3.7, h: 8.6, bg: "#6c2434", lines: [{ text: "GARBA NIGHTS", size: 0.055, color: "#ffd84a", y: 0.2 }], art: portrait("#c98f6a", "#d6a02c", 0.5) }, 0, 9, 0.27);
  // high masts opposite the Mandir
  move(0, 0);
  for (const u of [351.5, 425.5]) {
    pole(0x9aa0a4, 0.22, 19, at(u), -10.2, 0, 10);
    for (let i = 0; i < 6; i++) put(new THREE.BoxGeometry(0.6, 0.22, 0.44).rotateY(-i), isEvening ? 0xfff0c8 : 0xd7dadb, at(u) + Math.cos(i) * 1.1, 18.9, -10.2 + Math.sin(i) * 1.1, isEvening ? lit : solid);
  }

  /* ------------------------------------------------------------- Sanj Samachar Circle */
  const garden = (outline: Array<[number, number]>, grass = 0.36) => {
    solid.push(tinted(patch(outline, grass), isEvening ? 0x2c4a2b : 0x78994c));
    outline.forEach(([x0, z0], i) => {
      const [x1, z1] = outline[(i + 1) % outline.length];
      const len = Math.hypot(x1 - x0, z1 - z0);
      const turn = -Math.atan2(z1 - z0, x1 - x0);
      const n = Math.max(1, Math.round(len / 1.1));
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n;
        put(new THREE.BoxGeometry(len / n + 0.03, 0.46, 0.34).rotateY(turn), (i * 3 + k) % 2 ? yellow : 0x222224, x0 + (x1 - x0) * t, 0.22, z0 + (z1 - z0) * t);
      }
    });
  };
  const oval = (a: number, b: number, n: number) => Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2;
    return [ROUND.x + Math.cos(t) * a, ROUND.z + Math.sin(t) * b, t] as [number, number, number];
  });
  garden(oval(ROUND.a, ROUND.b, 72).map(([x, z]) => [x, z]));
  const railN = lowQuality ? 30 : 42;
  oval(ROUND.a - 0.5, ROUND.b - 0.5, railN).forEach(([x, z], i, all) => {
    const [bx, bz] = all[(i + 1) % railN];
    fan((x + bx) / 2, 0.36, (z + bz) / 2, -Math.atan2(bz - z, bx - x), 0.95);
  });
  for (const [a, b, n] of [[ROUND.a - 2, ROUND.b - 2, 34], [ROUND.a - 3.3, ROUND.b - 3.4, 26]]) {
    oval(a, b, n).forEach(([x, z, t]) => { if (Math.abs(Math.cos(t)) < 0.93) put(new THREE.IcosahedronGeometry(0.62 + rnd() * 0.2, 1).scale(1.2, 0.8, 1.2), shrub[Math.floor(rnd() * shrub.length)], x, 0.72, z); });
  }
  move(ROUND.x, ROUND.z);
  // brick drum
  put(new THREE.CylinderGeometry(2.7, 2.7, 0.5, 28), 0x7e4f38, 0, 0.6, 0);
  for (let r = 0; r < 14; r++) for (let k = 0; k < 24; k++) {
    if (lowQuality && r % 2) continue;
    const a = ((k + (r % 2) * 0.5) / 24) * Math.PI * 2;
    put(new THREE.BoxGeometry(0.1, 0.25, 0.53).translate(2.3, 0, 0).rotateY(a), [0xb07a55, 0xa06b48, 0xbd8963][(k + r) % 3], 0, 0.98 + r * 0.28, 0);
  }
  put(new THREE.CylinderGeometry(2.28, 2.28, 3.95, 28), 0x8a5a3e, 0, 2.82, 0);
  put(new THREE.CylinderGeometry(2.5, 2.4, 0.28, 28), 0x7e4f38, 0, 4.92, 0);
  // rider with a raised sword, facing the city
  const bronze = isEvening ? 0x3a3e40 : 0x2f3437;
  const limb = (r: number, len: number, x: number, y: number, z: number, rz: number, rx = 0) => put(new THREE.CapsuleGeometry(r, len, 4, 8).rotateZ(rz).rotateX(rx), bronze, x, y, z);
  put(new THREE.BoxGeometry(3, 0.24, 1.2), bronze, 0, 5.18, 0);
  put(new THREE.SphereGeometry(0.62, 14, 10).scale(1.75, 0.95, 0.85), bronze, 0, 7.2, 0); // body
  limb(0.3, 0.95, 1.15, 7.85, 0, -0.62); // neck
  put(new THREE.SphereGeometry(0.3, 10, 8).scale(1.5, 0.72, 0.62).rotateZ(-0.55), bronze, 1.72, 8.32, 0);
  for (const s of [-1, 1]) put(new THREE.ConeGeometry(0.08, 0.26, 5), bronze, 1.46, 8.62, s * 0.12);
  limb(0.13, 1.35, -0.72, 6.1, 0.3, 0.16);
  limb(0.13, 1.35, -0.88, 6.1, -0.3, -0.1);
  limb(0.12, 1.35, 0.78, 6.1, 0.28, -0.06);
  limb(0.12, 0.6, 1.12, 6.72, -0.28, 0.9); // lifted foreleg
  limb(0.09, 0.5, 1.34, 6.28, -0.28, -0.3);
  limb(0.12, 0.95, -1.25, 6.85, 0, -0.5); // tail
  put(new THREE.CylinderGeometry(0.24, 0.32, 0.95, 10), bronze, 0, 8.1, 0);
  put(new THREE.SphereGeometry(0.21, 12, 10), bronze, 0.03, 8.82, 0);
  put(new THREE.SphereGeometry(0.26, 12, 6).scale(1, 0.55, 1), bronze, 0.02, 8.98, 0); // turban
  for (const s of [-1, 1]) limb(0.12, 0.8, 0.14, 7.3, s * 0.52, 0.3);
  limb(0.085, 0.6, 0.26, 8.75, -0.34, -0.5, 0.3);
  put(new THREE.BoxGeometry(0.07, 1.7, 0.03).rotateZ(-0.25), bronze, 0.62, 9.85, -0.42);
  limb(0.08, 0.6, 0.35, 8.02, 0.3, 1.1);
  // the circle's own name boards
  for (const [x, z, r] of [[-7.2, 3, -Math.PI / 2], [5.4, 7.6, 0.5], [3.5, -10, Math.PI * 0.8]] as const) {
    move(ROUND.x + x, ROUND.z + z, r);
    pole(0x8a1f1f, 0.07, 3.4, 0, 0, 0.36);
    box(0xc5202a, 2.7, 1.5, 0.12, 0, 4.3, 0);
    for (const f of [0, Math.PI]) sign({ w: 2.6, h: 1.4, bg: "#f6f1f0", border: "#c5202a", lines: [{ text: "સાંજ સમાચાર", size: 0.28, color: "#b0141c", y: 0.3 }, { text: "સર્કલ", size: 0.28, color: "#b0141c", y: 0.62 }, { text: "sanjsamachar.net", size: 0.13, color: "#33261a", y: 0.87 }] }, 0, 4.3, f ? -0.07 : 0.07, f, 1.4);
  }
  move(0, 0);
  // small gardens where the roads part
  garden([[411.5, 0], [421.5, -7.5], [422.5, 4.8]]);
  garden([[468.5, -25], [476, -37], [500, -61.8], [493.5, -61], [472.5, -42], [465, -32]]);
  for (const [x, z] of [[418.5, -3], [419, 1.5], [416, 0], [472, -34], [479, -43.5], [487, -51.5]]) put(new THREE.IcosahedronGeometry(1, 1).scale(1.5, 0.7, 1.1), shrub[0], x, 0.8, z);
  // Mahila College Road's planted middle
  garden([[436, 30], [438, 30], [441.4, 72], [439.4, 72]]);
  for (let z = 33; z < 71; z += 2.4) put(new THREE.IcosahedronGeometry(0.7, 1).scale(0.9, 0.8, 1.3), shrub[Math.floor(rnd() * shrub.length)], 437 + (z - 30) * 0.081, 0.72, z);

  /** Painted wall with its picture facing the road, topped by the fan railing */
  const mural = (x: number, z: number, turn: number, w: number, spec: Omit<SignSpec, "w" | "h">, railing: boolean) => {
    move(x, z, turn);
    box(0xe3dccd, w, 1.9, 0.24, 0, 0.95, -0.14);
    sign({ ...spec, w: w - 0.1, h: 1.7 }, 0, 0.98, 0, 0, 1.4);
    if (railing) for (let k = -w / 2 + 1; k < w / 2; k += 2) fan(k, 1.9, -0.14, 0);
    move(0, 0);
  };
  const lotus = (g: CanvasRenderingContext2D, x: number, y: number, r: number, c: string) => {
    for (let i = -3; i <= 3; i++) { g.save(); g.translate(x, y); g.rotate(i * 0.42); g.fillStyle = i % 2 ? c : "#fff"; g.globalAlpha = i % 2 ? 1 : 0.75; g.beginPath(); g.ellipse(0, -r * 0.55, r * 0.17, r * 0.55, 0, 0, 7); g.fill(); g.restore(); }
    g.fillStyle = "#1f6b3f"; g.beginPath(); g.ellipse(x, y + r * 0.12, r * 0.7, r * 0.14, 0, 0, 7); g.fill();
  };
  // the turtle with headphones on Gaurav Path
  const [tx, tz, turtle] = [477.6, -10.6, -2.25];
  mural(tx, tz, turtle, 25, { bg: "#2f8fd0", lines: [], id: "turtle", art: (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#58b6e4"); sky.addColorStop(1, "#1866ae");
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    g.fillStyle = "rgba(255,255,255,0.8)";
    for (const x of [2, 7, 12]) for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(x + i * 0.22, 0.32 + (i % 2) * 0.05, 0.14, 0, 7); g.fill(); }
    [1.4, 3.6, 5.4, 7.6, 9.6, 11.6, 13.4].forEach((x, i) => lotus(g, x, h * (0.8 + (i % 2) * 0.08), 0.62 + (i % 3) * 0.1, ["#d62839", "#ec6aa0", "#c81e4a"][i % 3]));
    const sx = w * 0.79;
    g.fillStyle = "#3d6b35"; g.beginPath(); g.ellipse(sx + 1.6, h * 0.72, 2.7, h * 0.52, 0, 0, 7); g.fill();
    for (let i = 0; i < 26; i++) { g.fillStyle = ["#c9a23a", "#7d8f2e", "#a4662a"][i % 3]; g.beginPath(); g.arc(sx - 0.3 + (i % 9) * 0.45, h * (0.42 + Math.floor(i / 9) * 0.17), 0.15, 0, 7); g.fill(); }
    g.fillStyle = "#6f8f3a"; g.beginPath(); g.ellipse(sx - 1.5, h * 0.48, 0.72, 0.5, 0, 0, 7); g.fill();
    g.beginPath(); g.ellipse(sx - 2.6, h * 0.9, 1.6, 0.2, -0.08, 0, 7); g.fill();
    g.fillStyle = "#16181a"; g.beginPath(); g.arc(sx - 1.86, h * 0.42, 0.09, 0, 7); g.fill();
    g.strokeStyle = "#c81e4a"; g.lineWidth = 0.12; g.beginPath(); g.arc(sx - 1.3, h * 0.46, 0.55, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
    g.fillStyle = "#e33a6a"; g.beginPath(); g.ellipse(sx - 1.05, h * 0.5, 0.24, 0.32, 0, 0, 7); g.fill();
    g.fillStyle = "#38b0a0"; g.beginPath(); g.ellipse(sx - 1.05, h * 0.5, 0.12, 0.18, 0, 0, 7); g.fill();
  } }, true);
  // parapet to the north of the circle
  mural(432, -36.6, 0.12, 22, { bg: "#eef0ec", lines: [{ text: "GUJARAT 2026", size: 0.34, color: "#1d4f7a", y: 0.5, x: 0.5 }], id: "gujarat", art: (g, w, h) => {
    for (const [x, c] of [[0.1, "#e4572e"], [0.24, "#2f7f86"], [0.76, "#f3a712"], [0.9, "#6f3f8d"]] as const) { g.strokeStyle = c; g.lineWidth = 0.16; g.beginPath(); g.arc(w * x, h * 0.5, 0.5, 0, 7); g.stroke(); g.fillStyle = c; g.beginPath(); g.arc(w * x, h * 0.5, 0.2, 0, 7); g.fill(); }
    g.fillStyle = "#d5452f"; g.fillRect(0, h * 0.88, w, h * 0.12);
  } }, false);
  // long painted wall down Mahila College Road, with hoardings above it
  mural(421.6, 50, Math.PI / 2 - 0.09, 36, { bg: "#7fb7c4", lines: [], id: "sun", art: (g, w, h) => {
    for (const [c, y, a, k] of [["#1f5660", 0.72, 0.16, 1.1], ["#d5452f", 0.52, 0.14, 0.8], ["#e7a226", 0.9, 0.1, 1.4]] as const) {
      g.strokeStyle = c; g.lineWidth = 0.34; g.beginPath(); for (let x = 0; x <= w; x += 0.3) g.lineTo(x, h * (y + Math.sin(x * 0.4 * k) * a)); g.stroke();
    }
    for (const x of [w * 0.12, w * 0.62]) { g.fillStyle = "#f0b13a"; for (let i = 0; i < 12; i++) { g.save(); g.translate(x, h); g.rotate(-Math.PI / 2 + (i - 5.5) * 0.27); g.fillRect(0.7, -0.07, 0.75, 0.14); g.restore(); } g.beginPath(); g.arc(x, h, 0.62, Math.PI, 0); g.fill(); }
    g.fillStyle = "#f4efe4"; g.beginPath(); g.arc(w * 0.36, h * 0.52, 0.72, 0, 7); g.fill();
    for (const [x, c] of [[0.35, "#c5202a"], [0.37, "#1d4f7a"]] as const) { g.fillStyle = c; g.beginPath(); g.ellipse(w * x, h * 0.78, 0.26, 0.36, 0, 0, 7); g.fill(); g.fillStyle = "#c08a63"; g.beginPath(); g.arc(w * x, h * 0.42, 0.17, 0, 7); g.fill(); }
  } }, false);
  move(420.6, 50, Math.PI / 2 - 0.09);
  for (let k = 0; k <= 8; k++) box(0x6a5146, 0.12, 7.4, 0.12, -15 + k * 3.75, 3.7, -0.5);
  box(0x26292c, 14.4, 2.1, 0.2, 7.4, 3.6, -0.3);
  sign({ w: 14, h: 1.8, bg: "#17261c", lines: [{ text: "Neelam", size: 0.56, color: "#fff", y: 0.4, x: 0.66 }, { text: "TEA", size: 0.26, color: "#f4c81d", y: 0.8, x: 0.66 }], art: portrait("#c08a63", "#2c7a3f", 0.3) }, 7.4, 3.6, -0.18);
  box(0x26292c, 14.4, 2.1, 0.2, -7.6, 3.6, -0.3);
  sign({ w: 14, h: 1.8, bg: "#b9182a", lines: [{ text: "LOVE AND CELEBRATION", size: 0.42, color: "#fff", y: 0.52 }] }, -7.6, 3.6, -0.18);
  box(0x26292c, 14.4, 3.3, 0.2, 7.4, 6.5, -0.3);
  sign({ w: 14, h: 3, bg: "#dbe7ee", lines: [{ text: "100 વર્ષનું આયોજન!", size: 0.24, color: "#1d2f7a", y: 0.34, x: 0.66 }, { text: "આજથી શરૂ કરો", size: 0.18, color: "#a3141c", y: 0.68, x: 0.66 }], art: (g, w, h) => { g.strokeStyle = "#a3141c"; g.lineWidth = 0.08; for (const x of [0.12, 0.24]) { g.beginPath(); g.arc(w * x, h * 0.72, 0.45, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(w * 0.12, h * 0.72); g.lineTo(w * 0.16, h * 0.42); g.lineTo(w * 0.22, h * 0.42); g.lineTo(w * 0.24, h * 0.72); g.stroke(); } }, 7.4, 6.5, -0.18);
  box(0x26292c, 14.4, 3.3, 0.2, -7.6, 6.5, -0.3);
  sign({ w: 14, h: 3, bg: "#f1c92a", lines: [{ text: "રાજકોટ શહેર", size: 0.26, color: "#1d2f7a", y: 0.5 }] }, -7.6, 6.5, -0.18);
  blocks.push({ x: 420.6, z: 50, w: 32, d: 1.4, h: 8, rotY: Math.PI / 2 - 0.09 });

  // Curved office building with its wrap-round hoarding, on concrete stilts
  const PARTS = 7;
  const R = 34;
  const [ox, oz] = [463.4, -64.6];
  const look = 0.671;
  for (let i = 0; i < PARTS; i++) {
    const a = ((i - (PARTS - 1) / 2) * 5.1) / R;
    // centre of curvature lies in front of the building, so it opens toward the circle
    const x = ox + Math.sin(look) * R - Math.sin(look + a) * R;
    const z = oz + Math.cos(look) * R - Math.cos(look + a) * R;
    move(x, z, look + a);
    box(0x6b4b38, 5.3, 0.6, 11, 0, 3.9, -5.5);
    box(0x7d5a44, 5.3, 0.5, 12.4, 0, 7.2, -5.4);
    box(0x7d5a44, 5.3, 0.5, 11, 0, 10.4, -5.5);
    box(0x5c4436, 5.2, 6, 0.3, 0, 7.4, -7);
    for (const s of [-1, 1]) box(0x9b8069, 0.6, 10.4, 0.6, s * 2.3, 5.2, -1);
    for (let k = 0; k < 3; k++) box(isEvening ? 0xffd68c : 0x55656f, 1.4, 1.7, 0.08, -1.7 + k * 1.7, 5.5, -6.8, isEvening ? lit : solid);
    for (const y of [4.7, 7.9]) box(0xc7b49b, 5.3, 0.9, 0.1, 0, y, 0.6);
    box(0x26292c, 5.3, 5.2, 0.2, 0, 13.3, -0.1);
    sign(i === 3
      ? { w: 5.2, h: 5, bg: "#f2f5f4", lines: [{ text: "LIC", size: 0.26, color: "#1d3f8c", y: 0.42 }, { text: "OF INDIA", size: 0.1, color: "#1d3f8c", y: 0.66 }] }
      : i % 3 === 0
        ? { w: 5.2, h: 5, bg: "#f2f5f4", lines: [], id: "face", art: portrait("#c08a63", "#33383d", 0.5) }
        : { w: 5.2, h: 5, bg: "#f2f5f4", id: `ai${i % 2}`, lines: [{ text: i % 2 ? "OPPO" : "AI PHONE", size: 0.16, color: "#17694c", y: 0.5 }] }, 0, 13.3, 0.02);
    blocks.push({ x: x - Math.sin(look + a) * 5.5, z: z - Math.cos(look + a) * 5.5, w: 5.2, d: 11, h: 16, rotY: look + a });
  }
  // LED board and its post where Gaurav Path begins
  move(496.5, -36, -2.5);
  pole(0x26292c, 0.3, 6, 0, 0);
  box(0x17181a, 8, 5, 0.6, 0, 8.4, 0);
  sign({ w: 7.6, h: 4.6, bg: "#4a1d5e", lines: [{ text: "ગૌરવ પથ", size: 0.24, color: "#fff", y: 0.5 }], art: (g, w, h) => { for (let i = 0; i < 6; i++) { g.fillStyle = ["#d62e7a", "#f08a24", "#38b0a0"][i % 3]; g.beginPath(); g.arc(w * (0.1 + i * 0.16), h * (i % 2 ? 0.16 : 0.86), 0.5, 0, 7); g.fill(); } } }, 0, 8.4, 0.32);
  move(0, 0);

  /* ------------------------------------------------------------- poles, wires, people's vehicles */
  const wires: number[] = [];
  const line = (us: number[], z: (u: number) => number) => us.forEach((u, i) => {
    const c = z(u);
    box(0x6d5648, 0.2, 9.4, 0.2, at(u), 4.7, c);
    for (const y of [8.3, 9]) box(0x5a463b, 0.1, 0.1, 1.9, at(u), y, c);
    if (!i) return;
    const p = us[i - 1];
    for (const y of [8.36, 9.06]) for (const off of [-0.85, 0.85]) for (let k = 0; k < 8; k++) for (const t of [k / 8, (k + 1) / 8]) wires.push(at(p + (u - p) * t), y - 2.6 * t * (1 - t), z(p) + (c - z(p)) * t + off);
  });
  line([212, 239, 257, 284, 312.6, 335], (u) => -10.6 - Math.max(0, 239 - u) * 0.01);
  line([213, 243, 270, 302, 330, 352, 376, 402], () => 10);
  line([429, 454, 478, 502, 528, 552], (u) => (u > 540 ? 16.6 : 9.8));
  line([582, 606, 631, 655, 673], () => 16.4);
  const wireGeo = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(wires, 3));
  group.add(new THREE.LineSegments(wireGeo, new THREE.LineBasicMaterial({ color: 0x24262a })));
  // transformer by the flower shop
  box(0x70787d, 1.3, 1.5, 0.9, at(335), 5.6, -11.4);
  box(0x5a463b, 2, 0.14, 1.2, at(335), 4.8, -11.2);

  for (const [u0, u1, z] of [[227, 238, -16.4], [249, 264, -16.8], [285, 300, -16.8], [302.5, 313, -16.4], [317, 332, -16], [277, 292, 17.4], [303, 329, 17.6], [380, 405, 17.4], [446, 456, 20.6], [491, 506, 19.8], [585, 596, 20.4]]) {
    for (let u = u0; u < u1; u += 0.95) {
      if (rnd() < 0.4) continue;
      parked.scooters.push({ x: at(u), z: z + (rnd() - 0.5) * 0.3, y: 0.16, rotY: (z < 0 ? 1 : -1) * (Math.PI / 2) + (rnd() - 0.5) * 0.35, color: [0xffffff, 0x2a2d33, 0xb3302a, 0x5d6d84, 0xd9d2c0][Math.floor(rnd() * 5)] });
    }
  }
  for (const [u, z] of [[348, 16.6], [353.4, 16.6], [362, 16.6], [610, 16.6], [631, 16.7], [650, 16.6]]) parked.cars.push({ x: at(u), z, y: 0.16, rotY: Math.PI, color: [0xf4f4f2, 0x9aa5ad, 0x2c3138, 0xb91c1c][Math.floor(rnd() * 4)] });
  for (const [u, z, r] of [[388, 14.9, Math.PI], [392.4, 14.9, Math.PI], [325, -14.2, 0]] as const) parked.rickshaws.push({ x: at(u), z, y: 0.16, rotY: r });

  for (let u = 584; u < 690; u += 26) lamps.push({ x: at(u), z: -14.8, rotY: -Math.PI / 2 }, { x: at(u + 13), z: 15.4, rotY: Math.PI / 2 });

  const ground = new THREE.Mesh(mergeTinted(paving), new THREE.MeshStandardMaterial({ map: kit.slabs(), roughness: 0.95 }));
  ground.receiveShadow = true;
  group.add(ground);
  kit.finish(group, 130);
  return { group, blocks, plants, lamps, parked };
}

/** The line moved sideways: plus is to the right of its direction */
function band2(points: Array<[number, number]>, off: number): Array<[number, number]> {
  return points.map(([x, z], i) => {
    const [ax, az] = points[Math.max(0, i - 1)];
    const [bx, bz] = points[Math.min(points.length - 1, i + 1)];
    const l = Math.hypot(bx - ax, bz - az);
    return [x - ((bz - az) / l) * off, z + ((bx - ax) / l) * off];
  });
}
