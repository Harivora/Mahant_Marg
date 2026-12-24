import * as THREE from "three";
import { mergeTinted, tinted, type Placement3D } from "./batch3D";
import { createAsphaltTexture, seededRandom, type PlantPlacement } from "./environment3D";
import { mig27 } from "./mig27";
import type { SignSpec } from "./signs3D";
import { at, createStreetKit, flat, frontArt, one, two, type Block, type Shopfront } from "./streetKit3D";

/**
 * Kotecha Circle and the real shops around it, measured from street photographs of 2025 and 2026.
 * `u` runs along Kalawad Road toward the Mandir, `z` across it: minus is the Mandir's side, plus is opposite.
 */
export const CIRCLE_LX = at(-7.5);
export const ISLAND = { x: CIRCLE_LX, z: -8, a: 13.5, b: 9.5 };
/** Where the shops modelled here end, toward the Mandir */
export const REAL_TO = at(209);

/** Necklace on a dark ground, for the jewellers' hoardings. */
const necklace = (g: CanvasRenderingContext2D, w: number, h: number) => {
  g.fillStyle = "rgba(255,214,120,0.12)";
  g.beginPath(); g.arc(w * 0.79, h * 0.5, h * 0.42, 0, 7); g.fill();
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i <= 18; i++) {
      const a = Math.PI * (0.08 + (0.84 * i) / 18);
      g.fillStyle = i % 3 ? "#e9bd55" : "#fff0bd";
      g.beginPath();
      g.arc(w * 0.79 + Math.cos(a) * h * (0.17 + r * 0.065), h * 0.28 + Math.sin(a) * h * (0.26 + r * 0.1), h * 0.022, 0, 7);
      g.fill();
    }
  }
};

/* The buildings in their real order. Shops and panels run left to right as seen from the road. */
const BLOCKS: Shopfront[] = [
  // ------------------------------------------------ Mandir's side, from the circle toward the Mandir
  {
    from: 11.5, to: 19.3, front: -36, side: -1, d: 13, h: 12.2, wall: 0x55534f, trim: 0x3f3d3a, style: "fins",
    shops: [{ w: 1, front: "goods", sign: one("શ્રી હરિ નમકીન", "#2f63a8", "#fff") }, { w: 1, front: "goods", sign: one("", "#8d2f22", "#fff") }, { w: 1, front: "goods", sign: one("", "#e8e4da", "#fff") }],
    panels: [{ x: 0.5, y: 11.2, spec: { w: 7, h: 1.1, bg: "#4b4946", lines: [{ text: "Spedito Pizzeria", size: 0.72, color: "#f4f1ea", y: 0.52 }] } }],
  },
  {
    from: 19.5, to: 33.4, front: -36, side: -1, d: 13, h: 14, wall: 0x7d7a75, trim: 0x54524f, style: "plain",
    shops: [
      { w: 2.5, front: "goods", sign: one("", "#c8a06a", "#fff") }, { w: 2.5, front: "glass", sign: one("KAIRAVI", "#191919", "#f2efe6") },
      { w: 3, front: "goods", sign: two("chocolate", "CORNER", "#a51c22", "#fff") }, { w: 3.4, front: "glass", sign: two("SPOKEN ENGLISH", "IELTS · GROUP TUITIONS", "#f2ead0", "#20376b") },
    ],
    panels: [{ x: 0.45, y: 8.7, spec: {
      w: 10.4, h: 8, bg: "#dfe6e0", lines: [
        { text: "Elegant Prodigy Pvt. Ltd.", size: 0.1, color: "#223b30", y: 0.15 }, { text: "50+", size: 0.24, color: "#a8842f", y: 0.42, x: 0.25 },
        { text: "PROJECTS", size: 0.06, color: "#223b30", y: 0.6, x: 0.25 },
      ], art: (g, w, h) => {
        g.fillStyle = "#b9c8bc"; for (let i = 0; i < 6; i++) g.fillRect(w * (0.48 + i * 0.08), h * (0.72 - ((i * 37) % 5) * 0.08), w * 0.07, h);
        g.fillStyle = "#c79a3c"; g.fillRect(0, h * 0.88, w, h * 0.12);
      },
    } }],
  },
  {
    from: 34.4, to: 56, front: -33.5, side: -1, d: 14, h: 15.6, base: 4.4, wall: 0x9b9891, trim: 0x6d6a65, glass: 0x3f6f93, style: "ribbon",
    shops: [
      { w: 2.6, front: "shutter", sign: one("RED & WHITE", "#c3202b", "#fff") }, { w: 6.4, front: "shutter", sign: { bg: "#77746d", lines: [{ text: "Minerva", size: 0.62, color: "#fff", y: 0.45, x: 0.36, italic: true, serif: true }, { text: "COLOURS", size: 0.38, color: "#ffd23f", y: 0.66, x: 0.78 }] } },
      { w: 3.4, front: "goods", sign: one("", "#e9e4dc", "#c2185b") }, { w: 5.4, front: "shutter", sign: one("GOKUL", "#23262a", "#dfe3e6") },
      { w: 3.8, front: "goods", sign: two("RS Sharbat", "JUICE · LASSI", "#1d2b52", "#ffc23c", "#fff") },
    ],
    panels: [
      { x: 0.5, y: 14.3, z: 0.7, spec: { w: 21.8, h: 2.5, bg: "#c71f2d", lines: [
        { text: "RED & WHITE", size: 0.5, color: "#fff", y: 0.36, x: 0.29 }, { text: "Multimedia Education", size: 0.23, color: "#fff", y: 0.78, x: 0.29 },
        { text: "WEB DESIGN · GAME DESIGN", size: 0.2, color: "#fff", y: 0.34, x: 0.76 }, { text: "GRAPHICS DESIGN · ANIMATION", size: 0.2, color: "#fff", y: 0.68, x: 0.76 }] } },
      { x: 0.09, y: 11, z: 0.66, spec: { w: 3.2, h: 0.7, bg: "#77746d", lines: [{ text: "PATEL", size: 0.8, color: "#e9e6df", y: 0.53 }] } },
      { x: 0.8, y: 8.7, z: 0.66, spec: { w: 2.9, h: 3.4, bg: "#f1efe9", lines: [{ text: "PATCON", size: 0.17, color: "#a63d2a", y: 0.5 }, { text: "HOUSE", size: 0.17, color: "#a63d2a", y: 0.7 }] } },
    ],
  },
  {
    from: 57.4, to: 65.4, front: -28, side: -1, d: 11, h: 13.5, wall: 0x8c3b30, trim: 0xe3cfb0, style: "grid",
    shops: [{ w: 1, front: "glass" }],
    panels: [{ x: 0.5, y: 11.5, spec: { w: 6, h: 1.3, bg: "#f4f0e8", lines: [{ text: "HOTEL KK", size: 0.66, color: "#c4202a", y: 0.53 }] } }],
  },
  { from: 60, to: 75.5, front: -40.5, side: -1, d: 14, h: 31, base: 0, wall: 0xeceae4, trim: 0xb7483a, style: "grid", panels: [{ x: 0.5, y: 29.3, spec: { w: 9, h: 2, bg: "#c4202a", lines: [{ text: "HOTEL KK by Spree", size: 0.56, color: "#fff", y: 0.53 }] } }] },
  {
    from: 65.8, to: 74, front: -26.5, side: -1, d: 12, h: 9.6, wall: 0x4a4a4c, trim: 0x2d2d2f, style: "plain",
    shops: [{ w: 1, front: "glass" }, { w: 2.4, front: "glass" }],
    panels: [
      { x: 0.5, y: 8.3, spec: { w: 8, h: 2.1, bg: "#5b5b5d", lines: [{ text: "MONA", size: 0.44, color: "#fff", y: 0.33, x: 0.58 }, { text: "OPTICAL AND GALLERY", size: 0.24, color: "#fff", y: 0.74, x: 0.58 }], art: (g, w, h) => { g.fillStyle = "#fff"; for (const x of [0.06, 0.1, 0.14]) g.fillRect(w * x, h * 0.2, w * 0.022, h * 0.6); } } },
      { x: 0.5, y: 5.6, spec: { w: 8, h: 3, bg: "#262b33", lines: [], id: "specs", art: (g, w, h) => {
        g.strokeStyle = "#e9dcc0"; g.lineWidth = 0.14;
        for (const x of [0.36, 0.64]) { g.fillStyle = "#0d1015"; g.beginPath(); g.ellipse(w * x, h * 0.45, w * 0.12, h * 0.24, 0, 0, 7); g.fill(); g.stroke(); }
        g.beginPath(); g.moveTo(w * 0.47, h * 0.4); g.lineTo(w * 0.53, h * 0.4); g.stroke();
      } } },
    ],
  },
  { from: 74.4, to: 82.8, front: -25.5, side: -1, d: 12, h: 11, wall: 0x908b83, trim: 0x7a756d, style: "plain", shops: [{ w: 1.2, front: "shutter" }, { w: 1, front: "shutter" }] },
  {
    from: 83.6, to: 92.4, front: -24.5, side: -1, d: 13, h: 18.6, wall: 0xe9e8e4, trim: 0xcfcdc7, glass: 0x4a5b68, style: "ribbon",
    shops: [{ w: 1, front: "glass", sign: one("fastrack", "#101010", "#fff", { size: 0.66 }) }],
    panels: [{ x: 0.52, y: 11.4, z: 0.66, spec: { w: 7, h: 1.2, bg: "#e6e5e0", lines: [{ text: "Nita's Salon", size: 0.74, color: "#6b5a3a", y: 0.5 }] } }],
  },
  {
    from: 92.8, to: 100.2, front: -24, side: -1, d: 13, h: 17, wall: 0xdedfdf, trim: 0x8d949a, glass: 0x35566e, style: "curtain",
    shops: [{ w: 1, front: "glass", sign: one("SBI", "#22408c", "#fff", { size: 0.7 }) }],
    panels: [
      { x: 0.5, y: 6.2, spec: { w: 6.6, h: 2.2, bg: "#f4f4f0", lines: [{ text: "STUDY MBBS", size: 0.36, color: "#c4202a", y: 0.34 }, { text: "RUSSIA · GEORGIA", size: 0.26, color: "#22408c", y: 0.74 }] } },
      { x: 0.5, y: 8.3, spec: { w: 6.6, h: 1.4, bg: "#f7efe0", lines: [{ text: "WIZDOM", size: 0.46, color: "#e06a1b", y: 0.53, x: 0.25 }, { text: "CANADA PR", size: 0.38, color: "#c4202a", y: 0.53, x: 0.74 }] } },
    ],
  },
  {
    from: 101, to: 116.2, front: -23.5, side: -1, d: 14, h: 18.2, base: 4, wall: 0xd9c8a4, trim: 0xbfa77c, glass: 0x51606a, style: "grid",
    shops: [
      { w: 5, front: "glass", sign: one("lenskart.com", "#141718", "#fff", { size: 0.6 }) }, { w: 5, front: "glass", sign: two("LALA PARMANAND", "& SONS", "#21170f", "#e6c36a") },
      { w: 5.2, front: "glass", sign: one("TITAN EYE+", "#1d2f2f", "#fff", { size: 0.62 }) },
    ],
    panels: [
      { x: 0.5, y: 7.9, z: 0.34, spec: { w: 14.6, h: 1.2, bg: "#23282d", lines: [{ text: "dv's Kitchen", size: 0.76, color: "#f3a62b", y: 0.5, x: 0.62 }, { text: "gujarati | punjabi | pizza", size: 0.34, color: "#fff", y: 0.55, x: 0.24 }] } },
      { x: 0.84, y: 5.9, z: 0.34, spec: { w: 4, h: 2.4, bg: "#f5efe2", lines: [{ text: "ગુજરાતી થાળ", size: 0.2, color: "#22201c", y: 0.26 }, { text: "પંજાબી થાળી", size: 0.2, color: "#22201c", y: 0.53 }, { text: "પીઝા", size: 0.2, color: "#22201c", y: 0.79 }] } },
      { x: 0.5, y: 13.2, z: 0.34, spec: { w: 14.6, h: 1.3, bg: "#3c4146", lines: [{ text: "CALIBRE ACADEMY", size: 0.66, color: "#fff", y: 0.53, x: 0.42 }, { text: "5th to 12th", size: 0.34, color: "#fff", y: 0.53, x: 0.86 }] } },
    ],
  },
  {
    from: 117, to: 124.7, front: -23, side: -1, d: 13, h: 8.6, wall: 0xcbb99b, trim: 0xa8957a, style: "grid",
    shops: [{ w: 3, front: "shutter" }, { w: 2.6, front: "glass" }],
    panels: [
      { x: 0.5, y: 4.4, z: 0.3, spec: { w: 7.4, h: 1.3, bg: "#e8551f", lines: [{ text: "બેંક ઓફ બરોડા", size: 0.54, color: "#fff", y: 0.36, x: 0.55 }, { text: "Bank of Baroda", size: 0.3, color: "#fff", y: 0.78, x: 0.55 }], art: (g, w, h) => { g.fillStyle = "#fff"; g.beginPath(); g.arc(w * 0.1, h / 2, h * 0.32, 0, 7); g.fill(); g.fillStyle = "#e8551f"; g.fillRect(w * 0.085, h * 0.28, w * 0.03, h * 0.44); } } },
      { x: 0.5, y: 11.8, spec: { w: 5.6, h: 5.4, bg: "#1c3f94", lines: [{ text: "MULTI CAP", size: 0.17, color: "#fff", y: 0.38 }, { text: "FUND", size: 0.17, color: "#fff", y: 0.58 }, { text: "HDFC", size: 0.12, color: "#ffd7d7", y: 0.14 }] } },
    ],
  },
  {
    from: 146, to: 157.2, front: -20, side: -1, d: 13, h: 16.6, base: 3.6, wall: 0xe5e8e6, trim: 0xc8cfcd, glass: 0x7fa6a8, style: "curtain",
    shops: [{ w: 4, front: "goods" }, { w: 6, front: "goods", sign: one("SAMSUNG · HOME APPLIANCES", "#efe9dc", "#b3202c") }],
    panels: [
      { x: 0.55, y: 11.8, spec: { w: 4.6, h: 1.4, bg: "#f3f5f3", lines: [{ text: "Narendra Mart", size: 0.52, color: "#2b2b2b", y: 0.56 }] } },
      { x: 0.12, y: 6.6, z: 0.5, spec: { w: 4, h: 1.6, bg: "#f0ede6", lines: [{ text: "NARENDRA", size: 0.4, color: "#c4202a", y: 0.34 }, { text: "MART", size: 0.36, color: "#d9661f", y: 0.72 }] } },
    ],
  },
  { from: 164, to: 188, front: -36, side: -1, d: 12, h: 13.5, base: 0, wall: 0xe4e3dd, trim: 0xb9b7ae, style: "grid" }, // college behind the trees
  // ------------------------------------------------ Prayosha corner and University Road
  { from: -73.5, to: -61, front: -50, side: -1, d: 11, h: 15.5, wall: 0xc9beb0, trim: 0x8f8375, style: "ribbon",
    shops: [{ w: 3, front: "glass", sign: one("BLOSSOM", "#2a2328", "#e9c9d3") }, { w: 3, front: "goods", sign: one("IVAAN JEWELS", "#ece4d6", "#2b2622") }, { w: 3, front: "glass", sign: one("THE HAIR SPA", "#17181a", "#fff") }],
    panels: [{ x: 0.2, y: 8.2, z: 0.6, spec: { w: 3.8, h: 2.4, bg: "#17181a", border: "#fff", lines: [{ text: "FITNESS-5", size: 0.34, color: "#fff", y: 0.5 }] } }] },
  { from: -60.4, to: -47, front: -50, side: -1, d: 10, h: 7.2, base: 0, wall: 0x6d5f52, trim: 0x4c4239, style: "plain",
    panels: [{ x: 0.62, y: 5.4, spec: { w: 6.4, h: 1.4, bg: "#65584c", lines: [{ text: "tranzit", size: 0.84, color: "#fff", y: 0.48 }] } }] },
  { from: -94, to: -82, front: -50.5, side: -1, d: 11, h: 34, base: 0, wall: 0xf0eee8, trim: 0xc9c6bd, style: "grid" },
  // ------------------------------------------------ Mandir's side, beyond the circle
  { from: -74, to: -60.6, front: -23, side: -1, d: 10, h: 12.8, base: 0, wall: 0xa87f4f, trim: 0x5d5650, glass: 0x3c4a54, style: "grid",
    panels: [{ x: 0.52, y: 16.2, z: 0.1, spec: { w: 12.8, h: 5.4, bg: "#c1121f", lines: [{ text: "KISNA", size: 0.32, color: "#fff", y: 0.42, x: 0.68, serif: true }, { text: "DIAMOND & GOLD JEWELLERY", size: 0.1, color: "#fff", y: 0.68, x: 0.68 }], art: (g, w, h) => { g.fillStyle = "#9d0d18"; g.fillRect(w * 0.05, h * 0.1, w * 0.26, h * 0.9); g.strokeStyle = "#e4606a"; g.lineWidth = 0.08; g.strokeRect(w * 0.08, h * 0.18, w * 0.2, h * 0.32); g.strokeRect(w * 0.08, h * 0.58, w * 0.2, h * 0.3); } } }] },
  { from: -101, to: -88, front: -24, side: -1, d: 12, h: 10.2, base: 0, wall: 0xeeece5, trim: 0xcfccc2, style: "ribbon" },
  { from: -124, to: -107, front: -24, side: -1, d: 12, h: 7.4, base: 0, wall: 0xe0c078, trim: 0xf3e7c8, style: "grid" },
  { from: -146, to: -129, front: -24, side: -1, d: 12, h: 10.4, base: 0, wall: 0xdfd6c6, trim: 0xa99b84, style: "ribbon" },
  // ------------------------------------------------ Opposite side, from the Mandir's end to the circle
  {
    from: 187.6, to: 208.6, front: 24.5, side: 1, d: 16, h: 25, base: 5.2, wall: 0x6f757a, trim: 0x4d5257, glass: 0x5f8496, style: "ribbon",
    shops: [{ w: 12, front: "glass", sign: one("THE WHITE CROW", "#f1f0ec", "#24262a") }, { w: 9, front: "glass", sign: one("STARBUCKS  સ્ટારબક્સ", "#17191b", "#fff", { size: 0.5 }) }],
    panels: [
      { x: 0.28, y: 8.1, z: 0.66, spec: { w: 11.6, h: 2.6, bg: "#c6202c", lines: [{ text: "Hamleys", size: 0.44, color: "#fff", y: 0.36, x: 0.8, italic: true, serif: true }, { text: "હેમલીઝ", size: 0.34, color: "#fff", y: 0.75, x: 0.8 }], art: (g, w, h) => { g.fillStyle = "#a91824"; for (let x = 0; x < w * 0.6; x += 0.3) g.fillRect(x, 0, 0.12, h); } } },
    ],
  },
  {
    from: 128, to: 150, front: 19, side: 1, d: 12, h: 5.6, wall: 0x9a8f80, trim: 0x6f675c, style: "plain",
    shops: [
      { w: 5, front: "goods", sign: one("", "#9c5a2c", "#fff") }, { w: 1.6, front: "shutter" }, { w: 6.2, front: "shutter", sign: one("મેડિકલ સ્ટોર્સ", "#4c463f", "#ece5d8") },
      { w: 2.4, front: "shutter", sign: one("M. UNADKAT", "#3a352f", "#ece5d8") }, { w: 2.8, front: "shutter", sign: one("", "#dedad0", "#fff") }, { w: 3.6, front: "goods", sign: one("MOTILAL OSWAL", "#f2c522", "#20376b") },
    ],
    panels: [{ x: 0.28, y: 10.4, z: -3, spec: { w: 9, h: 6, bg: "#1b1510", lines: [{ text: "J.P. Jewellers", size: 0.11, color: "#f0d48a", y: 0.2, x: 0.29 }, { text: "Light, Luxury", size: 0.11, color: "#e9bd55", y: 0.48, x: 0.29, italic: true, serif: true }, { text: "& Legacy", size: 0.11, color: "#e9bd55", y: 0.64, x: 0.29, italic: true, serif: true }], art: necklace } }],
  },
  {
    from: 114.5, to: 127.4, front: 19.5, side: 1, d: 12, h: 5.4, wall: 0xdad5ca, trim: 0xb3ada0, style: "plain",
    shops: [{ w: 3.4, front: "shutter", sign: one("ASIAN OPTICAL", "#e8eef2", "#2a5a86") }, { w: 5, front: "goods", sign: one("", "#d8b425", "#fff") }, { w: 4.5, front: "shutter", sign: two("પ્રમુખ મેડીસિન્સ", "દવાઓ", "#f3f0e8", "#1f1f1f", "#c4202a") }],
  },
  {
    from: 94, to: 111.5, front: 23.5, side: 1, d: 13, h: 7.6, base: 0, wall: 0xddc49a, trim: 0x8b6b4a, style: "grid",
    panels: [{ x: 0.62, y: 11.4, z: -1.5, spec: { w: 14, h: 5.6, bg: "#3a2030", lines: [{ text: "SIGNATURE BRIDAL", size: 0.12, color: "#f1d9a4", y: 0.36, x: 0.3, serif: true }, { text: "BY APPOINTMENT", size: 0.09, color: "#f1d9a4", y: 0.6, x: 0.3 }], art: necklace } }],
  },
  { from: 64, to: 79.6, front: 34, side: 1, d: 11, h: 16.8, base: 3.6, wall: 0xab7f55, trim: 0x6b4d35, glass: 0x4f6a70, style: "grid", shops: [{ w: 1.6, front: "glass" }, { w: 1, front: "shutter" }] },
  { from: 5, to: 61, front: 31, side: 1, d: 11.5, h: 7.4, base: 0, wall: 0xeff0ee, trim: 0xc9ccca, style: "grid" }, // school
  // ------------------------------------------------ Opposite side, beyond the circle
  {
    from: -63.6, to: -55.2, front: 22.5, side: 1, d: 9.5, h: 19, base: 3.6, wall: 0xb0a99d, trim: 0x8a8377, glass: 0x3b8fbf, style: "curtain",
    shops: [{ w: 1.8, front: "goods", sign: one("ICE CREAM", "#e9a2a8", "#8c1d2c") }, { w: 4.4, front: "goods", sign: two("ઉમિયાજી", "શોપિંગ સેન્ટર & આઈસ્ક્રીમ", "#efe6cf", "#c4202a", "#1d3f8c") }, { w: 4, front: "shutter" }],
  },
  {
    from: -89.2, to: -64.2, front: 23, side: 1, d: 16, h: 24, base: 4.4, wall: 0xe4dfd5, trim: 0xb4aa9a, glass: 0x3f5566, style: "ribbon",
    shops: [{ w: 8, front: "glass" }, { w: 7.6, front: "shutter", sign: one("નાગરિક સહકારી બેંક લિ.", "#2744a0", "#fff") }, { w: 11, front: "glass", sign: one("GOLDEN JEWELLERS", "#3b3733", "#e6bd58") }],
    panels: [
      { x: 0.79, y: 8, z: 0.66, spec: { w: 6, h: 0.9, bg: "#8b857c", lines: [{ text: "popular JEWELLERS", size: 0.62, color: "#fff", y: 0.52 }] } },
      { x: 0.3, y: 15, z: 0.66, spec: { w: 6, h: 1.1, bg: "#e4dfd5", lines: [{ text: "UNITY PRIDE", size: 0.7, color: "#5f574b", y: 0.52 }] } },
    ],
  },
  { from: -106.5, to: -90, front: 26, side: 1, d: 12, h: 8, base: 0, wall: 0xe7a585, trim: 0xd2714f, style: "grid" },
  {
    from: -146, to: -126, front: 26, side: 1, d: 13, h: 14, wall: 0xcfc2ac, trim: 0x9c8d74, style: "ribbon",
    shops: [{ w: 5, front: "goods", sign: one("Bake House", "#1f3fa0", "#fff", { italic: true }) }, { w: 4, front: "glass", sign: one("ATM", "#eef0ee", "#d5531f") }, { w: 4.4, front: "goods", sign: one("Monginis", "#d13a86", "#fff") }, { w: 5.2, front: "goods", sign: one("HONEST", "#c4202a", "#ffd23f") }],
  },
];

/** Edges of the tarmac, along then across. The road opens out toward the circle. */
const NORTH: Array<[number, number]> = [
  [212, -8], [195, -8.4], [150, -11.5], [110, -13], [60, -16], [28, -23], [12, -31], [7, -38], [0, -38], [-6, -34], [-27, -34], [-44, -41], [-60, -46], [-63, -37.5], [-58, -32], [-49, -26], [-39.5, -21], [-46, -14.5], [-110, -11], [-203.5, -8],
];
const SOUTH: Array<[number, number]> = [
  [-203.5, 8], [-110, 13], [-49, 16], [-44, 22], [-34, 30], [-24, 27], [-16, 18.5], [28, 17], [60, 15.5], [110, 12.5], [150, 11], [195, 8.4], [212, 8],
];

/** Outline of the garden: long sides nearly straight, ends rounded. */
function oval(a: number, b: number, n = 72): Array<[number, number]> {
  return Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2;
    const c = Math.cos(t);
    const s = Math.sin(t);
    return [Math.sign(c) * Math.abs(c) ** 0.8 * a, Math.sign(s) * Math.abs(s) ** 0.8 * b];
  });
}

export function buildKotecha3D({ isEvening, lowQuality }: { isEvening: boolean; lowQuality: boolean }) {
  const group = new THREE.Group();
  group.name = "kotecha";
  const blocks: Block[] = [];
  const plants: PlantPlacement[] = [];
  const parked = { scooters: [] as Placement3D[], cars: [] as Placement3D[], rickshaws: [] as Placement3D[] };
  const kit = createStreetKit({ isEvening, lowQuality, seed: 27 });
  const { solid, lit, rnd, put, box, pole, sign, move } = kit;
  /* ------------------------------------------------------------- buildings */
  BLOCKS.forEach((b, id) => {
    const mid = at((b.from + b.to) / 2);
    kit.building(b, id, mid, b.front, (b.side > 0 ? Math.PI : 0) + (b.turn ?? 0));
    blocks.push({ x: mid, z: b.front + (b.side * b.d) / 2, w: b.to - b.from, d: b.d, h: b.h, rotY: b.turn ?? 0 });
  });

  // Prayosha Jewellers: cream stone, tall arched windows and a tiled top storey
  move(at(-16), -42, -0.13);
  blocks.push({ x: at(-16), z: -49.5, w: 18, d: 14, h: 16, rotY: -0.13 });
  box(0xcbb796, 18, 12, 14, 0, 6, -7);
  box(0xe2d3b6, 18.8, 0.5, 14.8, 0, 12.1, -7);
  box(0x8c4a33, 16.4, 2.8, 12.4, 0, 13.7, -7);
  put(new THREE.CylinderGeometry(9.2, 13.4, 1.1, 4).rotateY(Math.PI / 4).scale(1, 1, 0.78), 0x6e3a29, 0, 15.6, -7);
  for (let i = 0; i <= 14; i++) box(0xf0e7d3, 0.1, 0.8, 0.1, -9 + i * 1.29, 12.7, 0.2);
  box(0xf0e7d3, 18.4, 0.1, 0.12, 0, 13.1, 0.2);
  for (const [ox, oz, r, W] of [[-2.5, 0.05, 0, 5.4], [9.05, -7, Math.PI / 2, 4.4]] as const) {
    const arch = (hw: number, tall: number, z: number, color: number, list = solid) => {
      const s = new THREE.Shape();
      s.moveTo(-hw, 0); s.lineTo(hw, 0); s.lineTo(hw, tall); s.absarc(0, tall, hw, 0, Math.PI, false); s.lineTo(-hw, 0);
      const g = new THREE.ShapeGeometry(s, 20).toNonIndexed().translate(0, 2.2, z).rotateY(r);
      put(g, color, ox, 0, oz, list);
    };
    arch(W / 2, 4.6, 0, 0x7a3f28);
    arch(W / 2 - 0.35, 4.6, 0.04, isEvening ? 0xffcf82 : 0x3d3a3a, isEvening ? lit : solid);
    for (let k = -2; k <= 2; k++) put(new THREE.BoxGeometry(0.12, 6.3, 0.08).translate((k * W) / 5.6, 5.3, 0.08).rotateY(r), 0x7a3f28, ox, 0, oz);
    for (const y of [3.6, 5.2, 6.8]) put(new THREE.BoxGeometry(W - 0.6, 0.12, 0.08).translate(0, y, 0.08).rotateY(r), 0x7a3f28, ox, 0, oz);
  }
  sign({ w: 7.6, h: 1.2, bg: "#cbb796", lines: [{ text: "PRAYOSHA", size: 0.6, color: "#6b4128", y: 0.34, serif: true }, { text: "JEWELLERS", size: 0.32, color: "#6b4128", y: 0.8, serif: true }] }, -2.5, 10.6, 0.06);
  sign({ w: 5.6, h: 3, bg: "#a2a7a9", lines: [], id: "prayosha", art: frontArt("shutter", 3, isEvening) }, 5.4, 1.6, 0.05, 0, 0.6);

  // Old school building along the street to the south: weathered concrete, three open floors
  move(at(-22), 38.5, -Math.PI / 2 - 0.8);
  blocks.push({ x: at(-22), z: 38.5, w: 38, d: 12, h: 11.4, rotY: -Math.PI / 2 - 0.8 });
  box(0x7f786d, 37.4, 11, 9.6, 0, 5.5, -1);
  for (let f = 0; f < 3; f++) {
    box(0x958d80, 38, 0.5, 12, 0, 3.6 * (f + 1), 0);
    for (let i = 0; i <= 11; i++) box(0x8a8276, 0.45, 3.6, 0.5, -18.7 + i * 3.4, 3.6 * f + 1.8, 5.6);
    if (f) box(0x9b9385, 38, 1, 0.16, 0, 3.6 * f + 0.6, 5.9);
    for (let i = 0; i < 11; i++) {
      if (f) box(isEvening ? 0x1b2530 : 0x3d4448, 2, 1.7, 0.08, -17 + i * 3.4, 3.6 * f + 2, 3.85);
      else sign({ w: 3, h: 2.6, bg: "#a2a7a9", lines: [], id: `old${i % 3}`, art: frontArt(i % 3 ? "goods" : "shutter", 60 + (i % 3), isEvening) }, -17 + i * 3.4, 1.4, 3.86, 0, 0.5);
    }
  }
  sign({ w: 6.6, h: 0.9, bg: "#2f6fae", lines: [{ text: "સાગર ફરસાણ માર્ટ", size: 0.6, color: "#fff", y: 0.53 }] }, 13.6, 3.2, 6.02);

  /* ------------------------------------------------------------- compound walls, gates and boards */
  move(0, 0);
  const { wall, plot } = kit;
  wall(2, 27, 21.5, 2, 0xe9e7e1);
  wall(33, 49, 21.5, 2, 0xe9e7e1);
  box(0x6f777b, 5.6, 1.9, 0.1, at(30), 0.95, 21.5);
  // yellow stall beside the bus stop
  box(0xf0b41c, 7, 3, 2.4, at(55), 1.5, 20.5);
  sign({ w: 7, h: 1.1, bg: "#f0b41c", lines: [{ text: "U&I", size: 0.8, color: "#22408c", y: 0.52 }] }, at(55), 2.45, 19.28, Math.PI);
  wall(63, 67.5, 21, 2.6, 0xe9e5dc);
  sign({ w: 4.4, h: 2, bg: "#ded9d0", lines: [{ text: "SMT. M. T. DHAMSANIA", size: 0.17, color: "#9d2630", y: 0.3 }, { text: "COLLEGE OF COMMERCE", size: 0.13, color: "#9d2630", y: 0.52 }, { text: "SAURASHTRA EDUCATIONAL TRUST", size: 0.12, color: "#22408c", y: 0.82 }] }, at(65.2), 3, 20.86, Math.PI);
  box(0xe9e5dc, 4.6, 2.3, 0.2, at(65.2), 3, 21);
  wall(68.5, 72, 21, 1.3, 0xe9e1cf);
  wall(76.8, 81, 21, 1.3, 0xe9e1cf);
  for (let i = 0; i < 24; i++) box(0xcfc7b4, 0.06, 1.9, 0.06, at(72.1 + i * 0.2), 0.95, 21);
  wall(94, 97, 18.6, 1.7, 0xddc49a);
  wall(103.5, 111.5, 18.6, 1.7, 0xddc49a);
  box(0x5a3a26, 6.3, 1.9, 0.1, at(100.2), 0.95, 18.6);
  wall(167, 186, 19, 2, 0x9b9891);
  // bungalow with the arched gate
  wall(-106.5, -101, 20.5, 1.8, 0xe7a585, 0xd2714f);
  wall(-96, -90, 20.5, 1.8, 0xe7a585, 0xd2714f);
  put(new THREE.TorusGeometry(2.1, 0.36, 8, 20, Math.PI), 0xd2714f, at(-98.5), 2.2, 20.5);
  for (const s of [-1, 1]) box(0xd2714f, 0.7, 2.3, 0.7, at(-98.5 + s * 2.1), 1.15, 20.5);
  // bungalows on the other side of the road
  wall(-73.5, -60, -17.6, 1.1, 0xb98b52, 0xb98b52);
  for (let i = 0; i < 66; i++) box(0x4c3a30, 0.05, 1.5, 0.05, at(-73.3 + i * 0.2), 1.8, -17.6);
  wall(-101, -89, -17, 1.9, 0x8d9296);
  // yards behind the fronts, each closed by its own walls
  const yard = 0xbdb09a;
  plot([[-149.1, -24.4], [-126.2, -24.4], [-126.2, -45], [-149.1, -45]], yard, 0xcfc4b0, 1.9, [0, 1]);
  plot([[-126.2, -17], [-104.4, -17], [-104.4, -42.6], [-126.2, -45]], 0x7d9a50, 0xe0c078, 1.9, [0, 1]);
  plot([[-104.4, -17], [-86, -17], [-86, -38.6], [-104.4, -42.6]], yard, 0xd5d8d9, 1.9, [0, 1]);
  plot([[-86, -23.6], [-75.2, -23.6], [-75.2, -36], [-86, -38.6]], 0x7d9a50, 0xb5a78f, 1.9, [0, 1]);
  wall(-86, -75.2, -23.6, 1.9, 0xb5a78f);
  plot([[-75.2, -17.6], [-59.6, -17.6], [-59.6, -33.3], [-75.2, -34.6]], yard, 0xb98b52, 1.9, [0, 1]);
  plot([[-125.2, 26], [-149, 26], [-149, 45], [-125.2, 45]], yard, 0xcfc2ac, 1.9, [1, 2]);
  plot([[-107.3, 24], [-119, 24], [-119, 45], [-107.3, 45]], 0xa8906a, 0xb5a78f);
  wall(-119, -107.3, 24, 1.9, 0xb5a78f);
  plot([[-89.8, 20.5], [-107.1, 20.5], [-107.1, 45], [-89.8, 45]], 0x7d9a50, 0xe7a585, 1.9, [0, 1]);
  plot([[-63.9, 23], [-89.6, 23], [-89.6, 44.6], [-63.9, 44.6]], yard, 0xd8d2c6);
  plot([[-54.6, 22.5], [-63.7, 22.5], [-63.7, 44.6], [-54.6, 44.6]], yard, 0xb0a99d, 1.9, [1, 2]);
  wall(-125, -119, -17, 2, 0xd3a95c, 0xe9d3a0);
  wall(-112, -106, -17, 2, 0xd3a95c, 0xe9d3a0);
  box(0xcaa257, 6.6, 1.9, 0.1, at(-115.5), 0.95, -17);

  // Painted advertisement wall on University Road, words as they stand there
  move(at(-47), -47.2, 0.2);
  box(0xe9e2d2, 25, 2.9, 0.22, 0, 1.45, 0);
  sign({ w: 25, h: 2.8, bg: "#ece6da", lines: [
    { text: "કચ્છ ખાવડાવાળા", size: 0.34, color: "#2356a8", y: 0.52, x: 0.2 }, { text: "પ્રિમિયમ કાજુકતરી", size: 0.3, color: "#c4202a", y: 0.26, x: 0.63 },
    { text: "કિસમિશ પૌવા ચેવડો", size: 0.24, color: "#2f7a78", y: 0.64, x: 0.62 }],
    art: (g, w, h) => { g.fillStyle = "#e8962a"; g.fillRect(0, 0, w, h * 0.09); g.beginPath(); g.ellipse(w * 0.2, h * 0.52, w * 0.17, h * 0.27, 0, 0, 7); g.fill(); } }, 0, 1.45, 0.13, 0, 1.6);

  // College wall painted by its students
  move(0, 0);
  const murals: Array<[string, string, string]> = [
    ["", "#5f9d4a", "#f5e9b8"], ["STOP SMOKING SAVE LIFE", "#f0e8da", "#a83232"], ["", "#2d6db0", "#f0c14a"], ["GIRL POWER", "#efe9df", "#1d1d1f"],
    ["", "#f1ede4", "#8cb0c9"], ["WOMEN EMPOWERMENT", "#efeae0", "#22408c"], ["", "#dfe6d6", "#c94f3d"], ["GIVE LIFE", "#d99aa0", "#4a1d24"], ["", "#3f8d86", "#f2e2b6"],
  ];
  murals.forEach(([text, bg, ink], i) => {
    const u = 162 + i * 3.5;
    box(0xe4dfd3, 0.4, 2.5, 0.4, at(u - 1.75), 1.25, -17.6);
    box(0xe9e4d8, 3.4, 2, 0.2, at(u), 1, -17.7);
    put(new THREE.CylinderGeometry(3, 3, 0.2, 16, 1, false, Math.PI * 0.81, Math.PI * 0.38).rotateX(Math.PI / 2), 0xe4dfd3, at(u), -0.75, -17.7);
    sign({ w: 2.9, h: 1.6, bg, lines: text ? [{ text, size: 0.17, color: ink, y: 0.2 }] : [], id: `mural${i}`, art: (g, w, h) => {
      const r = seededRandom(90 + i);
      for (let k = 0; k < 9; k++) {
        g.fillStyle = ["#e4572e", "#f3a712", "#669bbc", "#29335c", "#a8c686", ink][Math.floor(r() * 6)];
        g.beginPath(); g.ellipse(w * (0.12 + r() * 0.76), h * (0.45 + r() * 0.42), 0.1 + r() * 0.28, 0.08 + r() * 0.2, r() * 3, 0, 7); g.fill();
      }
    } }, at(u), 1.05, -17.58, 0, 0.7);
  });

  // Tea hoarding on a single steel post
  move(at(177), 16.6, Math.PI + 0.16);
  pole(0x33373b, 0.32, 6.4, 0, -0.5, 0, 12);
  box(0x26292c, 10.4, 5, 0.3, 0, 7.4, -0.2);
  sign({ w: 10, h: 4.6, bg: "#5d9440", lines: [{ text: "UMIYA", size: 0.2, color: "#fff", y: 0.2, x: 0.78 }, { text: "TEA", size: 0.13, color: "#fff", y: 0.38, x: 0.78 }, { text: "ઉમિયા ચા", size: 0.17, color: "#fff", y: 0.24, x: 0.3 }], art: (g, w, h) => {
    g.fillStyle = "#8cc152"; g.beginPath(); g.moveTo(0, h * 0.6); g.quadraticCurveTo(w * 0.3, h * 0.3, w * 0.6, h * 0.62); g.quadraticCurveTo(w * 0.8, h * 0.45, w, h * 0.6); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    g.fillStyle = "#c4202a"; g.beginPath(); g.ellipse(w * 0.78, h * 0.27, w * 0.17, h * 0.2, 0, 0, 7); g.fill();
    g.fillStyle = "#6d3b1f"; g.fillRect(w * 0.1, h * 0.52, w * 0.14, h * 0.3); g.fillStyle = "#c88b4a"; g.beginPath(); g.ellipse(w * 0.17, h * 0.52, w * 0.07, h * 0.05, 0, 0, 7); g.fill();
    for (const x of [0.62, 0.8]) { g.fillStyle = "#22408c"; g.fillRect(w * x, h * 0.52, w * 0.13, h * 0.4); g.fillStyle = "#c4202a"; g.fillRect(w * x, h * 0.6, w * 0.13, h * 0.1); }
  } }, 0, 7.4, -0.03);

  // Bus stop, direction boards and police barricades
  move(at(40), 18.9, Math.PI);
  for (const x of [-2.6, 2.6]) for (const z of [-0.6, 0.6]) pole(0x8f979c, 0.05, 2.6, x, z);
  box(0x2f5f9e, 6, 0.14, 1.8, 0, 2.65, 0);
  box(0x9aa3a8, 4.6, 0.08, 0.5, 0, 0.5, -0.3);
  sign({ w: 5.8, h: 0.5, bg: "#1f4f96", lines: [{ text: "કોટેચા ચોક", size: 0.7, color: "#fff", y: 0.52 }] }, 0, 2.95, 0.6);
  move(0, 0);
  for (const [u, z, r, gu, en] of [[-46.5, 19.4, Math.PI / 2, "કોમર્શિયલ એરિયા", "COMMERCIAL AREA"], [31, 0, Math.PI / 2, "BAPS મંદિર  ↑", "BAPS MANDIR"], [-50, 0, -Math.PI / 2, "યુનિવર્સિટી રોડ", "UNIVERSITY ROAD"]] as const) {
    move(at(u), z, r);
    for (const x of [-1, 1]) pole(0x3f5a78, 0.05, 3.6, x, 0);
    box(0x1c4f8f, 2.6, 1.3, 0.08, 0, 3.1, 0);
    for (const f of [0, Math.PI]) sign({ w: 2.5, h: 1.2, bg: "#1f5fae", border: "#fff", lines: [{ text: gu, size: 0.3, color: "#fff", y: 0.36 }, { text: en, size: 0.2, color: "#fff", y: 0.72 }] }, 0, 3.1, f ? -0.06 : 0.06, f);
  }
  for (const [u, z, r] of [[-101, -14.5, 0.1], [-57, -14.8, 0.2], [-38.6, -19, 0.7], [22, -24.5, 0.4]] as const) {
    move(at(u), z, r);
    for (const x of [-0.95, 0.95]) for (const s of [-1, 1]) put(new THREE.BoxGeometry(0.07, 1.4, 0.07).rotateX(s * 0.24), 0xe0a21d, x, 0.68, s * 0.16);
    box(0xe0a21d, 2, 0.86, 0.06, 0, 0.88, 0);
    sign({ w: 1.94, h: 0.8, bg: "#f3f1ea", lines: [{ text: "રાજકોટ પોલીસ", size: 0.42, color: "#22408c", y: 0.4 }], art: (g, w, h) => { g.fillStyle = "#c4202a"; g.fillRect(0, h * 0.74, w, h * 0.26); } }, 0, 0.88, 0.05);
  }

  /* ------------------------------------------------------------- the garden with the MiG-27 */
  move(ISLAND.x, ISLAND.z);
  const tier = (a: number, b: number, y0: number, y1: number, color: number) => {
    const s = new THREE.Shape(oval(a, b).map(([x, z]) => new THREE.Vector2(x, -z)));
    put(new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false }).rotateX(-Math.PI / 2), color, 0, y0, 0);
  };
  tier(ISLAND.a - 0.15, ISLAND.b - 0.15, 0, 0.72, 0xa8684a);
  tier(ISLAND.a - 0.05, ISLAND.b - 0.05, 0.72, 0.8, 0xc48f6c);
  tier(ISLAND.a - 1.7, ISLAND.b - 1.7, 0.8, 1.28, 0x7c322c);
  tier(ISLAND.a - 1.6, ISLAND.b - 1.6, 1.28, 1.36, 0xb7a88f);
  const DECK = 1.36;
  const around = (a: number, b: number, n: number, draw: (x: number, z: number, turn: number, len: number, i: number) => void) => {
    const p = oval(a, b, 720);
    const run = [0];
    p.forEach((q, i) => run.push(run[i] + Math.hypot(p[(i + 1) % 720][0] - q[0], p[(i + 1) % 720][1] - q[1])));
    const spot = (s: number) => p[Math.min(719, run.findIndex((r) => r > s % run[720]) - 1)];
    for (let i = 0; i < n; i++) {
      const [x0, z0] = spot((i / n) * run[720]);
      const [x1, z1] = spot(((i + 1) / n) * run[720]);
      draw((x0 + x1) / 2, (z0 + z1) / 2, -Math.atan2(z1 - z0, x1 - x0), Math.hypot(x1 - x0, z1 - z0), i);
    }
  };
  around(ISLAND.a, ISLAND.b, 72, (x, z, r, len, i) => put(new THREE.BoxGeometry(len + 0.03, 0.34, 0.3).rotateY(r), i % 2 ? 0xe8b21c : 0x1d1d1f, x, 0.3, z));
  // cream railing, its tips bent outward
  around(ISLAND.a - 0.5, ISLAND.b - 0.5, lowQuality ? 120 : 200, (x, z, r, len) => {
    put(new THREE.BoxGeometry(0.035, 0.72, 0.035).rotateY(r), 0xe6d9bd, x, 1.16, z);
    put(new THREE.BoxGeometry(0.035, 0.26, 0.035).translate(0, 0.12, 0).rotateX(-0.65).rotateY(r), 0xe6d9bd, x, 1.51, z);
    for (const y of [0.92, 1.42]) put(new THREE.BoxGeometry(len + 0.03, 0.05, 0.05).rotateY(r), 0xe6d9bd, x, y, z);
  });
  // steel posts and hanging chain round the aircraft
  around(ISLAND.a - 2.1, ISLAND.b - 2.1, 28, (x, z, r, len) => {
    pole(0xb9bec2, 0.05, 1, x, z, DECK);
    put(new THREE.SphereGeometry(0.09, 8, 6), 0xd5d9dc, x, DECK + 1.05, z);
    for (let k = 0; k < 6; k++) {
      const t = (k + 0.5) / 6 - 0.5;
      const sag = 0.3 * (1 - 4 * t * t);
      put(new THREE.BoxGeometry(len / 6 + 0.03, 0.035, 0.035).rotateZ(t * 0.75).translate((t + 0.5) * len, 0, 0).rotateY(r), 0x9aa0a4, x, DECK + 0.9 - sag, z);
    }
  });
  const jet = mergeTinted(mig27()).translate(0, DECK, 0);
  const jetMesh = new THREE.Mesh(jet, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.25 }));
  jetMesh.position.set(ISLAND.x - 0.4, 0, ISLAND.z);
  jetMesh.castShadow = jetMesh.receiveShadow = true;
  group.add(jetMesh);
  for (const s of [-1, 1]) sign({ w: 1.5, h: 0.42, bg: "#9a9fa2", lines: [{ text: "TU 505", size: 0.8, color: "#22262a", y: 0.52 }] }, 5.55 - 0.4, DECK + 1.62, s * 0.74, s > 0 ? 0 : Math.PI);
  // The chowk's own name, as painted on its blue boards
  const nameBoard: SignSpec = { w: 2.5, h: 1.6, bg: "#1b49b8", border: "#fff", lines: [
    { text: "બા.બ્ર.પૂ", size: 0.2, color: "#fff", y: 0.25 }, { text: "શ્રી ઇન્દુબાઈ મહાસતીજી", size: 0.2, color: "#fff", y: 0.5 }, { text: "ચોક", size: 0.21, color: "#fff", y: 0.76 }] };
  for (const [x, z, r] of [[-10.9, 0, -Math.PI / 2], [-2.6, -7, Math.PI], [-2.6, 7, 0]] as const) {
    const side = Math.abs(Math.sin(r)) > 0.5;
    for (const s of [-1, 1]) pole(0x17181a, 0.05, 2.7, x + (side ? 0 : s * 1.32), z + (side ? s * 1.32 : 0), DECK - 0.1);
    put(new THREE.BoxGeometry(2.6, 1.7, 0.08).rotateY(r), 0x123584, x, DECK + 1.75, z);
    sign(nameBoard, x + Math.sin(r) * 0.06, DECK + 1.75, z + Math.cos(r) * 0.06, r, 1.4);
  }
  // high mast with its ring of lamps
  pole(0x9aa0a4, 0.26, 27, -3.4, 6.4, DECK, 12);
  put(new THREE.TorusGeometry(1.1, 0.09, 6, 20).rotateX(Math.PI / 2), 0x7f868b, -3.4, 28, 6.4);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    put(new THREE.BoxGeometry(0.7, 0.24, 0.5).rotateY(-a), isEvening ? 0xfff0c8 : 0xd7dadb, -3.4 + Math.cos(a) * 1.4, 27.8, 6.4 + Math.sin(a) * 1.4, isEvening ? lit : solid);
  }
  if (isEvening) {
    const light = new THREE.PointLight(0xffdfb0, 420, 75, 1.6);
    light.position.set(ISLAND.x + 4, 15, ISLAND.z + 8);
    group.add(light);
  }

  /* ------------------------------------------------------------- corner garden with the golden statue */
  move(0, 0);
  const garden: Array<[number, number]> = [[-41, -21.6], [-46.5, -17], [-57.5, -17.2], [-57.5, -31], [-49, -27.4]];
  solid.push(tinted(flat(garden, 0.42), isEvening ? 0x2c4a2b : 0x6e9b4e));
  const rainbow = [0xd7352b, 0xf08a24, 0xf3cf2e, 0x3d9a4a, 0x2f6fc4, 0xf2efe8, 0x7a4ea3, 0x35b0c9];
  let stripe = 0;
  garden.forEach(([u0, z0], i) => {
    const [u1, z1] = garden[(i + 1) % garden.length];
    const len = Math.hypot(u1 - u0, z1 - z0);
    const turn = -Math.atan2(z1 - z0, u1 - u0);
    const n = Math.round(len / 0.36);
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      put(new THREE.BoxGeometry(len / n + 0.01, 0.7, 0.24).rotateY(turn), rainbow[stripe++ % 8], at(u0 + (u1 - u0) * t), 0.35, z0 + (z1 - z0) * t);
      if (k % 2) put(new THREE.BoxGeometry(0.05, 0.8, 0.05), 0x2f6b4a, at(u0 + (u1 - u0) * t), 1.1, z0 + (z1 - z0) * t);
    }
    for (const y of [1.0, 1.46]) put(new THREE.BoxGeometry(len, 0.05, 0.05).rotateY(turn), 0x2f6b4a, at((u0 + u1) / 2), y, (z0 + z1) / 2);
  });
  move(at(-47.4), -21.6, Math.PI / 2 - 0.25);
  const GOLD = 0xd9a72e;
  box(0x5d2f27, 1.7, 0.5, 1.7, 0, 0.6, 0);
  box(0x74392f, 1.3, 2.3, 1.3, 0, 1.9, 0);
  box(0x5d2f27, 1.6, 0.2, 1.6, 0, 3.1, 0);
  put(new THREE.CylinderGeometry(0.33, 0.44, 1.5, 14).scale(1, 1, 0.75), GOLD, 0, 3.95, 0); // robe
  put(new THREE.CylinderGeometry(0.36, 0.33, 0.75, 14).scale(1.12, 1, 0.72), GOLD, 0, 5.0, 0); // chest
  put(new THREE.SphereGeometry(0.4, 14, 8).scale(1.05, 0.34, 0.68), GOLD, 0, 5.37, 0); // shoulders
  put(new THREE.CylinderGeometry(0.1, 0.13, 0.2, 10), GOLD, 0, 5.52, 0);
  put(new THREE.SphereGeometry(0.2, 14, 12).scale(0.92, 1.15, 1), GOLD, 0, 5.77, 0);
  for (const s of [-1, 1]) {
    put(new THREE.CapsuleGeometry(0.1, 0.46, 4, 8).rotateZ(s * 0.18), GOLD, s * 0.43, 5.08, 0.04);
    put(new THREE.CapsuleGeometry(0.085, 0.5, 4, 8).rotateZ(Math.PI / 2 + s * 0.2), 0xc9962a, s * 0.1, 4.93 + s * 0.05, 0.3 + s * 0.03);
  }

  /* ------------------------------------------------------------- road surface, kerbs and paint */
  move(0, 0);
  const asphaltMap = createAsphaltTexture(isEvening, 1 / 11, 1 / 11);
  const tarmac = new THREE.Mesh(flat([...NORTH, ...SOUTH], 0.13), new THREE.MeshStandardMaterial({ map: asphaltMap, roughness: 0.9 }));
  tarmac.receiveShadow = true;
  group.add(tarmac);
  const slabMap = kit.slabs();
  const paving: THREE.BufferGeometry[] = [];
  // forecourts: from the shop fronts to the road, a step lower than the tarmac's crown
  paving.push(flat([[212, -20], [160, -20], [134, -23.6], [101, -24], [66, -27], [57, -33], [11, -36.6], [9, -30], [28, -22], [60, -15], [110, -12], [150, -10.5], [212, -7.4]], 0.07).toNonIndexed());
  paving.push(flat([[212, 25], [187, 25], [160, 20], [112, 24], [62, 22], [0, 22], [-14, 22], [-16, 17.5], [28, 16], [60, 14.5], [110, 11.5], [150, 10], [212, 7.4]], 0.07).toNonIndexed());
  paving.push(flat([[-49, 23], [-88, 24], [-149, 26], [-149, 17.1], [-203.5, 17.1], [-203.5, 7], [-110, 12], [-49, 15]], 0.07).toNonIndexed());
  paving.push(flat([[-58, -23.5], [-149, -24.5], [-149, -17.1], [-203.5, -17.1], [-203.5, -7], [-110, -10], [-46, -13.5]], 0.07).toNonIndexed());
  paving.push(flat([[-6, -43.6], [-26, -41.4], [-29, -33], [-5, -33]], 0.07).toNonIndexed());
  const white = isEvening ? 0xb9bcc6 : 0xe9e6dd;
  const edge = (line: Array<[number, number]>, inset: number) => {
    for (let i = 0; i + 1 < line.length; i++) {
      const [u0, z0] = line[i];
      const [u1, z1] = line[i + 1];
      const len = Math.hypot(u1 - u0, z1 - z0);
      const turn = -Math.atan2(z1 - z0, u1 - u0);
      put(new THREE.BoxGeometry(len, 0.02, 0.16).rotateY(turn), white, at((u0 + u1) / 2), 0.145, (z0 + z1) / 2 + inset);
      const n = Math.floor(len / 1.3);
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n;
        put(new THREE.BoxGeometry(len / n, 0.26, 0.3).rotateY(turn), k % 2 ? 0xdba91f : 0x222224, at(u0 + (u1 - u0) * t), 0.13, z0 + (z1 - z0) * t);
      }
    }
  };
  edge([[210, -8], [195, -8.4], [150, -11.5], [132, -12.2]], 0.9);
  edge([[124, -12.5], [110, -13], [60, -16], [31, -22.2]], 0.9);
  edge([[-48, -14.4], [-110, -11], [-168.4, -9.1]], 0.9);
  edge([[-178.6, -8.8], [-203.4, -8]], 0.9);
  edge([[-203.4, 8], [-128, 12]], -0.9);
  edge([[-118, 12.5], [-110, 13], [-50, 16]], -0.9);
  edge([[-10, 18.3], [26, 17.1]], -0.9);
  edge([[34, 16.8], [60, 15.5], [84, 14.2]], -0.9);
  edge([[92, 13.6], [110, 12.5], [150, 11]], -0.9);
  edge([[166, 10], [195, 8.4], [210, 8]], -0.9);
  // divider with its plants, from each side of the circle
  const shrubs: number[] = [];
  for (const [u0, u1] of [[34, 150], [160, 210], [-122, -46], [-167, -132]]) {
    box(0xcfc8ba, u1 - u0, 0.3, 1.1, at((u0 + u1) / 2), 0.2, 0);
    for (let u = u0; u < u1; u += 1.2) for (const s of [-1, 1]) box(Math.round((u - u0) / 1.2) % 2 ? 0xdba91f : 0x222224, 1.18, 0.24, 0.1, at(u + 0.6), 0.23, s * 0.56);
    for (let u = u0 + 1; u < u1 - 0.6; u += 1.9) shrubs.push(u);
  }
  shrubs.forEach((u) => put(new THREE.IcosahedronGeometry(0.44 + rnd() * 0.16, 0), isEvening ? 0x2b4d2d : [0x4f8a3c, 0x5d9444, 0x457a38][Math.floor(rnd() * 3)], at(u), 0.75, 0));
  // lane dashes
  for (let u = -196; u < 206; u += 7) {
    if (u > -52 && u < 38) continue;
    const spread = 4.3 * laneSpread(at(u));
    for (const s of [-1, 1]) box(white, 2.6, 0.02, 0.13, at(u), 0.145, s * spread);
  }
  const zebra = (u: number, z: number, turn: number, count: number, gap = 1.25) => {
    move(at(u), z, turn);
    for (let i = 0; i < count; i++) box(white, 3.2, 0.02, 0.62, 0, 0.146, (i - (count - 1) / 2) * gap);
    move(0, 0);
  };
  zebra(29.5, -11, 0, 17);
  zebra(30, 8.6, 0, 12);
  zebra(-43.5, -7.6, 0, 9);
  zebra(-44, 9.6, 0, 11);
  zebra(-34, -29, -0.5, 9);
  zebra(4, -33.4, Math.PI / 2 + 0.25, 7);

  /* ------------------------------------------------------------- poles and overhead wires */
  const wires: number[] = [];
  const line = (us: number[], z: (u: number) => number) => {
    us.forEach((u, i) => {
      const c = z(u);
      box(0x6d5648, 0.2, 9.4, 0.2, at(u), 4.7, c);
      for (const y of [8.3, 9]) box(0x5a463b, 0.1, 0.1, 1.9, at(u), y, c);
      if (!i) return;
      const p = us[i - 1];
      for (const y of [8.36, 9.06]) for (const off of [-0.85, 0.85]) {
        for (let k = 0; k < 8; k++) {
          for (const t of [k / 8, (k + 1) / 8]) wires.push(at(p + (u - p) * t), y - 2.6 * t * (1 - t), z(p) + (c - z(p)) * t + off);
        }
      }
    });
  };
  line([37, 60.5, 83, 109, 134, 160, 186, 208], (u) => -19.6 + ((u - 37) / 171) * 9);
  line([1, 32, 62, 88, 113, 153, 185, 208], (u) => 19.2 - Math.max(0, u - 60) * 0.045);
  line([-48, -75, -104, -121, -148, -176, -200], () => 18.6);
  line([-60, -87, -104, -128, -152, -178, -200], () => -14.9);
  const wireGeo = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(wires, 3));
  group.add(new THREE.LineSegments(wireGeo, new THREE.LineBasicMaterial({ color: 0x24262a })));

  /* ------------------------------------------------------------- trees, and vehicles at rest */
  const plant = (kind: PlantPlacement["kind"], u: number, z: number, scale = 1) => plants.push({ kind, x: at(u), z, scale });
  plant("neem", -2.5, -36.6, 2.1); // the great tree at the Nirmala Convent Road corner
  for (const [u, z, s] of [[163, -21, 1.3], [170, -23, 1.5], [178, -21.5, 1.35], [186, -23, 1.5], [139, 16.4, 0.8], [147, 16.6, 0.8], [131.5, 16.4, 0.8], [121, 16.6, 0.8], [113, 27, 1.3], [80.6, 27, 1.2], [68, 24.6, 1.4], [61.5, 24, 1.3], [12, 20, 0.8], [22, 20, 0.8], [36, 20, 0.8], [47, 24, 1], [-10, 23, 1.2], [-88.4, 19.6, 1.4], [-108, 22, 1.3], [-124.5, 20.4, 1.4], [-134, 20.6, 1.3], [-144, 20.4, 1.3], [-113.5, -13.6, 1.5], [-104, -19.4, 1.2], [-86, -20, 1.2], [-79, -21, 1.3], [-140, -19, 1.3], [-31, -40.5, 1]] as const) plant("neem", u, z, s);
  for (const [u, z] of [[-50.5, -20.4], [-52.8, -26.5], [-55.6, -20], [-55.8, -27], [0, 24.4]]) plant("ashoka", u, z, 0.95);
  for (const [u, z] of [[-49.6, -24.6], [-53, -22.6], [58.5, -25.2], [81, 25.5], [72, 25.5], [205, 21.5]]) plant("palm", u, z, 0.8);
  for (let i = 0; i < 12; i++) plant(i % 3 ? "shrub" : "flowerShrub", -44.5 - i, -20.4 - (i % 4) * 1.5 - i * 0.22, 0.8);

  const rows: Array<[number, number, number]> = [[13, 33, -31.5], [37, 55, -28], [66.5, 73, -23], [85, 100, -20.5], [102, 116, -19.5], [118, 124, -17], [146.5, 157, -16.6], [130, 149, 16.2], [115, 126, 16.9], [189, 207, 19.6], [-62.6, -56, 19.6], [-88, -65, 19.8], [-145, -127, 21.6]];
  rows.forEach(([u0, u1, z]) => {
    for (let u = u0; u < u1; u += 0.95) {
      if (rnd() < 0.38) continue;
      parked.scooters.push({ x: at(u), z: z + (rnd() - 0.5) * 0.3, y: 0.08, rotY: (z < 0 ? 1 : -1) * (Math.PI / 2) + (rnd() - 0.5) * 0.35, color: [0xffffff, 0x2a2d33, 0xb3302a, 0x5d6d84, 0xd9d2c0][Math.floor(rnd() * 5)] });
    }
  });
  for (const [u, z, r] of [[16, -27.6, 0.35], [44, -22.4, 0.18], [51, -21.2, 0.12], [-68, -14.2, 0.02], [-63, -14.4, 0.02], [-83, 17.6, 0], [-76, 17.4, 0], [16, 19.6, 0], [22, 19.5, 0], [135, -15.4, 0.03], [196, 15.5, 0]] as const) {
    parked.cars.push({ x: at(u), z, y: 0.08, rotY: r, color: [0xf4f4f2, 0x9aa5ad, 0x2c3138, 0xb91c1c][Math.floor(rnd() * 4)] });
  }
  for (const [u, z, r] of [[-20, 16.6, Math.PI], [-16.4, 16.4, Math.PI], [36, 15.4, Math.PI], [32.4, 15.6, Math.PI], [144, 13.6, Math.PI], [2, -30.6, 1.9]] as const) parked.rickshaws.push({ x: at(u), z, y: 0.14, rotY: r });

  /* ------------------------------------------------------------- put together */
  const ground = new THREE.Mesh(mergeTinted(paving), new THREE.MeshStandardMaterial({ map: slabMap, roughness: 0.95 }));
  ground.receiveShadow = true;
  group.add(ground);
  kit.finish(group);
  return { group, blocks, plants, parked };
}

/** How far the lanes stand apart: the road is widest beside the circle. */
export function laneSpread(lx: number): number {
  const away = Math.min(1, Math.max(0, (Math.abs(lx - CIRCLE_LX) - 70) / 120));
  return 1.55 - 0.55 * away * away * (3 - 2 * away);
}

