import * as THREE from "three";
import { mergeTinted, tinted } from "./batch3D";
import { champoTree, jaliTexture, plain, tiledPanel } from "./gardenKit3D";
import { Garden } from "./mandirCourt3D";
import { courses, rect, turned } from "./mandir3D";

/** Height of the Sankul's walls, and of the raised floor of its veranda. */
export const SANKUL_TOP = 12.1;
export const SANKUL_PLINTH = 0.95;
/** Doors in the front, each with steps up to the veranda. */
export const SANKUL_DOORS = [0, 12.1];

const PINK = 0xefb7a3;
const RED = 0xb0614c;

/** Small cycad kept in the gutter over the veranda. */
function cycad(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 16; i++) {
    const lift = i % 2 ? 0.55 : 1.0;
    for (const [from, len, tilt] of [[0, 0.42, lift], [0.4, 0.42, lift - 0.55]]) {
      const frond = new THREE.BoxGeometry(0.1 - from * 0.1, 0.012, len).translate(0, 0, len / 2).rotateX(-tilt);
      if (from) frond.translate(0, Math.sin(lift) * 0.4, Math.cos(lift) * 0.4);
      parts.push(plain(tinted(frond.rotateY((i / 16) * Math.PI * 2), 0x9cc04a)));
    }
  }
  return mergeTinted(parts);
}

/**
 * The courtyard front of Akshar Brahm Sankul as photographed: a pillared veranda on a red plinth, a scalloped
 * parapet with plants behind it, pink walls with pierced windows, three hanging balconies and the long gallery
 * of stone screens under the tiled eave. In the building's own space, its front at z = depth / 2.
 */
export function buildSankulFront3D(width: number, depth: number, stone: THREE.MeshStandardMaterial, isEvening: boolean): THREE.Group {
  const bounce = isEvening ? 0.06 : 0.2;
  const k = new Garden(isEvening, bounce);
  const red = stone.clone();
  red.emissive.set(0xa8655a);
  red.emissiveIntensity = bounce * 0.85;
  const m = k.stone;
  const wall = depth / 2;
  const edge = wall + 4;
  const half = width / 2;
  const P = SANKUL_PLINTH;
  const hole = isEvening ? "#e8a94e" : "#4a241b";
  const glow = isEvening ? { emissive: 0xffffff, emissiveIntensity: 0.45 } : {};
  const screen = (kind: "flower" | "hex" | "square" | "diamond", solid: string, dark: string, cut = false) => {
    const map = jaliTexture(kind, solid, cut ? null : dark);
    return new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: bounce, roughness: 0.7, ...(cut ? { alphaTest: 0.5, side: THREE.DoubleSide } : glow) });
  };
  const windowJali = screen("hex", "#8a4534", hole);
  const railJali = screen("diamond", "#b8634d", "#000", true);
  const balusterJali = screen("flower", "#b8634d", "#000", true);
  const galleryJali = screen("square", "#b8634d", "#000", true);
  const vent = new THREE.MeshStandardMaterial({ map: jaliTexture("hex", "#a85a47", "#160c0a"), roughness: 0.8 });

  // Plaster: cream inside the veranda, pink above it
  k.box(0xf0d3ae, width, 2.8, 0.05, 0, P + 1.4, wall + 0.03);
  k.box(PINK, width, SANKUL_TOP - 4.3, 0.05, 0, (SANKUL_TOP + 4.3) / 2, wall + 0.03);

  // ---- Plinth, steps and veranda ------------------------------------------------------------------
  const ends = half + 0.9;
  m.add(red, courses(rect(-ends, ends, wall, edge), [[0.08, 0], [0.08, 0.14], [0, 0.18], [0, P - 0.22], [0.08, P - 0.14], [0.08, P]]));
  k.box(0xd9c6b0, ends * 2 - 0.1, 0.02, 3.9, 0, P + 0.012, wall + 1.98);
  for (const x of SANKUL_DOORS) {
    for (let i = 0; i < 5; i++) k.box(i % 2 ? 0xc9b4a2 : 0xd8c5b2, 3.2, P * (1 - i / 6), 0.32, x, (P * (1 - i / 6)) / 2, edge + 0.24 + i * 0.32);
    for (const s of [-1, 1]) {
      m.add(red, courses(rect(x + s * 1.82 - 0.2, x + s * 1.82 + 0.2, edge + 0.08, edge + 1.7), [[0.04, 0], [0.04, 0.12], [0, 0.16], [0, P - 0.06], [0.06, P], [0.06, P + 0.1]]));
      k.put(new THREE.SphereGeometry(0.17, 10, 8), RED, x + s * 1.82, P + 0.26, edge + 1.45);
    }
  }
  const pitch = 4.03;
  const pillars = Array.from({ length: 12 }, (_, i) => (i - 5.5) * pitch);
  const pillar = turned([[0.3, 0.5], [0.24, 0.56], [0.2, 0.62], [0.2, 1.72], [0.25, 1.78], [0.25, 1.88], [0.19, 1.94], [0.23, 2.06], [0.34, 2.24]], 8);
  for (const x of [...pillars, -ends + 0.3, ends - 0.3]) {
    m.add(red, courses(rect(-0.3, 0.3, -0.3, 0.3), [[0.04, 0], [0.04, 0.12], [0, 0.16], [0, 0.5]]), x, P, edge - 0.32);
    m.add(red, pillar, x, P, edge - 0.32);
    m.box(red, 0.62, 0.2, 0.62, x, P + 2.34, edge - 0.32);
    m.box(red, 1.35, 0.18, 0.34, x, P + 2.52, edge - 0.32);
    m.box(red, 0.34, 0.18, 1.1, x, P + 2.52, edge - 0.32);
    for (const s of [-1, 1]) k.put(new THREE.CylinderGeometry(0.09, 0.09, 0.34, 8).rotateX(Math.PI / 2), RED, x + s * 0.6, P + 2.4, edge - 0.32);
  }
  for (let i = -1; i < pillars.length; i++) {
    const a = i < 0 ? -ends + 0.3 : pillars[i];
    const b = i + 1 < pillars.length ? pillars[i + 1] : ends - 0.3;
    const [mid, w] = [(a + b) / 2, b - a - 0.5];
    if (w < 0.6) continue;
    // Three pierced vents low in the plinth under every bay
    if (w > 3 && !SANKUL_DOORS.some((x) => Math.abs(x - mid) < 2.4)) {
      for (const v of [-0.85, 0, 0.85]) {
        k.box(0x8d4636, 0.66, 0.5, 0.03, mid + v, 0.44, edge + 0.015);
        m.add(vent, tiledPanel(0.54, 0.38, 0.5), mid + v, 0.44, edge + 0.035);
      }
    }
    if (SANKUL_DOORS.some((x) => Math.abs(x - mid) < 0.6)) continue;
    m.box(red, w, 0.12, 0.26, mid, P + 0.06, edge - 0.32);
    m.box(red, w, 0.13, 0.3, mid, P + 0.94, edge - 0.32);
    m.add(balusterJali, tiledPanel(w, 0.76, 0.62), mid, P + 0.5, edge - 0.3);
    for (const f of [-1 / 6, 1 / 6, -0.5, 0.5]) m.box(red, 0.12, 0.8, 0.16, mid + w * f, P + 0.5, edge - 0.32);
  }

  // Roof of the veranda, its moulded edge and the scalloped parapet
  m.box(red, ends * 2 + 0.6, 0.3, 4.5, 0, 3.85, wall + 2.15);
  m.add(red, courses(rect(-ends, ends, wall, edge), [[0.5, 3.98], [0.56, 4.06], [0.56, 4.16], [0.38, 4.22]]));
  // A pointed petal
  const petal = new THREE.SphereGeometry(1, 8, 8);
  const pp = petal.getAttribute("position");
  for (let i = 0; i < pp.count; i++) {
    const v = pp.getY(i);
    pp.setXYZ(i, pp.getX(i) * 0.21 * (v > 0 ? 1 - 0.55 * v * v : 1.05), v > 0 ? v * 0.36 : v * 0.16, pp.getZ(i) * 0.07);
  }
  petal.computeVertexNormals();
  const core = new THREE.SphereGeometry(1, 6, 4).scale(0.09, 0.14, 0.05);
  const scallops = Math.round((ends * 2 + 0.8) / 0.4);
  for (let i = 0; i < scallops; i++) {
    const x = -ends - 0.3 + ((i + 0.5) * (ends * 2 + 0.6)) / scallops;
    m.add(red, petal, x, 4.3, edge + 0.42);
    k.put(core.clone(), 0xd99681, x, 4.33, edge + 0.47);
    m.add(red, new THREE.SphereGeometry(0.05, 5, 4), x, 3.78, edge + 0.46);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 10; i++) m.add(red, petal, s * (ends + 0.4), 4.3, wall + 0.3 + i * 0.41, Math.PI / 2);
  for (let i = 0; i < 15; i++) k.grow("cycad", cycad, -half + 1.7 + i * 3.22, 4.22, edge - 0.35, i * 1.3, 1.05 + (i % 3) * 0.12);

  // On the inner wall: numbered windows, boards and the book stall
  const bars = (x: number, w = 1.1) => {
    k.box(0x7a3a2a, w + 0.2, 1.3, 0.06, x, P + 1.45, wall + 0.08);
    k.box(isEvening ? 0xe9b765 : 0x3a2a24, w, 1.12, 0.04, x, P + 1.45, wall + 0.11);
    for (let i = 1; i < 7; i++) k.box(0x9b5a45, 0.03, 1.12, 0.03, x - w / 2 + (w * i) / 7, P + 1.45, wall + 0.15);
  };
  const plate = (text: string, x: number, y: number, w: number, h: number, bg: string, color: string) =>
    k.sign({ w, h, bg, border: color, lines: [{ text, size: 0.52, color, y: 0.52 }] }, x, y, wall + 0.1);
  [["08", -20.2], ["09", -12.1], ["10", -9.4]].forEach(([n, x]) => {
    bars(x as number);
    plate(n as string, x as number, P + 2.36, 0.44, 0.34, "#c98a5c", "#5b2417");
  });
  plate("થાળ-ભેટ", -16.4, P + 2.2, 1.9, 0.52, "#c98a5c", "#5b2417");
  bars(-16.4, 1.6);
  for (const x of [5.4, 8, 16.1, 18.7, 21.6]) bars(x);
  const paper = ["#fbf7ef", "#eef3f7", "#f7efdc"];
  for (let i = 0; i < 6; i++) {
    const x = -7.2 + i * 0.82;
    k.box(0x8a4a38, 0.74, 1.04, 0.04, x, P + 1.5, wall + 0.08);
    k.sign({ w: 0.64, h: 0.92, bg: paper[i % 3], id: `notice${i}`, lines: [0.16, 0.32, 0.46, 0.6, 0.74, 0.88].map((y, r) => ({ text: r ? "▬▬▬▬▬▬" : ["સભા", "સેવા", "ઉત્સવ", "દર્શન", "યાત્રા", "પુસ્તકો"][i], size: r ? 0.045 : 0.14, color: r ? "#8b8580" : "#8a1f1a", y })) }, x, P + 1.5, wall + 0.11);
  }
  k.sign({ w: 2, h: 0.72, bg: "#fdfaf4", border: "#8a1f1a", lines: [{ text: "બુકસ્ટોલ", size: 0.32, color: "#8a1f1a", y: 0.52, x: 0.27 }, { text: "BOOK", size: 0.27, color: "#5b2417", y: 0.34, x: 0.76 }, { text: "STALL", size: 0.27, color: "#5b2417", y: 0.7, x: 0.76 }] }, -4.03, P + 2.3, edge - 0.02);
  k.box(0x5b2417, 2.06, 0.78, 0.05, -4.03, P + 2.3, edge - 0.06);

  // ---- Upper floors ---------------------------------------------------------------------------------
  const pierced = (x: number, y: number, w: number, h: number) => {
    k.box(0x9c5140, w + 0.24, h + 0.24, 0.1, x, y, wall + 0.09);
    m.add(windowJali, tiledPanel(w, h, 0.62), x, y, wall + 0.15);
    k.box(0x9c5140, 0.07, h, 0.05, x, y, wall + 0.16);
    k.box(0x9c5140, w + 0.4, 0.1, 0.26, x, y - h / 2 - 0.12, wall + 0.14);
  };
  for (let i = 0; i < 12; i++) {
    const x = -22 + i * 4;
    pierced(x, 5.1, 1.7, 0.85);
    if (i > 2 && i < 6) k.box(0xb8705c, 2.3, 0.16, 0.7, x, 5.75, wall + 0.36); // little hoods
    pierced(x, 7.65, 1.8, 1.55);
  }
  const out = 1.65;
  const balconies: Array<[number, number]> = [[-half + 0.1, -10.4], [-3.9, 7.9], [13.6, half - 0.1]];
  for (const [a, b] of balconies) {
    const [mid, w] = [(a + b) / 2, b - a];
    m.add(red, courses(rect(a, b, wall, wall + out), [[-0.42, 5.82], [-0.3, 5.92], [-0.12, 6.0], [-0.12, 6.14], [0.02, 6.24], [0.02, 6.42]], "move", true));
    m.add(railJali, tiledPanel(w, 0.78, 0.42), mid, 6.84, wall + out - 0.02);
    for (const s of [-1, 1]) m.add(railJali, tiledPanel(out, 0.78, 0.42), s > 0 ? b - 0.03 : a + 0.03, 6.84, wall + out / 2, Math.PI / 2);
    m.box(red, w + 0.1, 0.1, 0.16, mid, 7.27, wall + out - 0.02);
    for (const x of [a + 0.03, b - 0.03]) m.box(red, 0.14, 0.1, out, x, 7.27, wall + out / 2);
    const n = Math.max(3, Math.round(w / 3.1) + 1);
    for (let i = 0; i < n; i++) {
      const x = a + 0.2 + ((w - 0.4) * i) / (n - 1);
      m.add(red, turned([[0.2, 0], [0.13, 0.1], [0.13, 1.3], [0.18, 1.36], [0.13, 1.44], [0.22, 1.7], [0.32, 1.84]], 8), x, 6.42, wall + out - 0.2);
      m.box(red, 0.95, 0.16, 0.26, x, 8.34, wall + out - 0.2);
      m.box(red, 0.24, 0.18, out, x, 8.5, wall + out / 2);
    }
    for (let x = a + 1.2; x < b; x += 2.6) k.box(RED, 0.2, 0.34, 0.9, x, 5.7, wall + 0.45); // beam ends
  }
  k.box(0x6a1a18, 4.7, 0.92, 0.05, 2, 6.86, wall + out + 0.04);
  k.sign({ w: 4.6, h: 0.82, bg: "#fdfbf7", border: "#8a1f1a", lines: [{ text: "અક્ષરબ્રહ્મ સંકુલ", size: 0.56, color: "#8a1f1a", y: 0.52 }] }, 2, 6.86, wall + out + 0.075);

  // The long gallery: a lace band, screens of square holes between pillars, open above, tiled eave
  const deck = 8.62;
  const G = half + 0.5;
  m.add(red, courses(rect(-G, G, wall, wall + out + 0.1), [[-0.06, deck], [0.02, deck + 0.06], [0.02, deck + 0.2], [0.1, deck + 0.28], [0.1, deck + 0.42]], "move", true));
  m.add(railJali, tiledPanel(G * 2, 0.3, 0.26), 0, deck + 0.56, wall + out + 0.14);
  const bays = 16;
  for (let i = 0; i <= bays; i++) {
    const x = -G + 0.15 + ((G * 2 - 0.3) * i) / bays;
    m.add(red, turned([[0.17, 0], [0.12, 0.08], [0.12, 1.5], [0.17, 1.56], [0.12, 1.64], [0.2, 1.88]], 8), x, deck + 0.42, wall + out - 0.02);
    m.box(red, 0.8, 0.14, 0.24, x, deck + 2.36, wall + out - 0.02);
    m.box(red, 0.16, 0.16, 1.1, x, deck + 2.52, wall + out + 0.3);
    if (i === bays) break;
    const w = (G * 2 - 0.3) / bays - 0.3;
    m.add(galleryJali, tiledPanel(w, 1.36, 1.0), x + w / 2 + 0.15, deck + 1.18, wall + out);
    k.put(new THREE.TorusGeometry(0.24, 0.045, 5, 10, Math.PI), RED, x + w / 2 + 0.15, deck + 1.06, wall + out + 0.03);
    m.box(red, w, 0.09, 0.14, x + w / 2 + 0.15, deck + 1.9, wall + out);
  }
  k.box(isEvening ? 0xb58a5a : 0x6d3b2e, G * 2, 2.1, 0.04, 0, deck + 1.5, wall + 0.08);
  m.box(red, G * 2 + 0.3, 0.18, 0.4, 0, deck + 2.68, wall + out - 0.02);
  // Eave of half-round tiles
  const [ey, ez] = [SANKUL_TOP - 0.55, wall + out + 0.12];
  k.put(new THREE.BoxGeometry(G * 2 + 1, 0.08, 2.5).rotateX(0.36), 0x94493a, 0, ey, ez - 0.35);
  for (let i = 0; i < 124; i++) k.put(new THREE.CylinderGeometry(0.075, 0.075, 2.5, 5, 1, true).rotateX(Math.PI / 2 + 0.36), i % 3 ? 0xa65443 : 0xb4614d, -G - 0.4 + (i * (G * 2 + 0.8)) / 123, ey + 0.07, ez - 0.33);

  // ---- In front ---------------------------------------------------------------------------------------
  const pot = turned([[0.2, 0], [0.27, 0.04], [0.35, 0.5], [0.38, 0.62], [0.34, 0.64], [0.001, 0.6]], 16);
  const shrub = () => champoTree(1.25, 0xffffff, 97);
  for (const [i, x] of [-7.4, -5.6, -3.8, 4, 5.8, 7.6, 16.2].entries()) {
    k.put(pot.clone(), 0xeadfc4, x, 0.08, edge + 1.05);
    k.grow("shrub", shrub, x, 0.66, edge + 1.05, i * 1.7);
    k.leavesBlock(0.5, 0.26, 0.5, "deep", 98, x, 0.68, edge + 1.05);
  }
  // Barriers of red stone lattice on wheels, and the notice beside them
  for (let i = 0; i < 3; i++) {
    const z = edge + 1.8 + i * 2.15;
    const x = 19.4;
    m.add(balusterJali, tiledPanel(1.9, 0.56, 0.56), x, 0.62, z, Math.PI / 2);
    for (const y of [0.3, 0.94]) k.box(RED, 0.12, 0.1, 2.04, x, y, z);
    for (const s of [-1, 1]) {
      k.box(RED, 0.16, 0.86, 0.14, x, 0.6, z + s * 0.98);
      k.box(RED, 0.6, 0.09, 0.12, x, 0.22, z + s * 0.98);
      for (const e of [-0.24, 0.24]) k.put(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 8).rotateX(Math.PI / 2), 0x2a2a2c, x + e, 0.14, z + s * 0.98);
    }
  }
  const [bx, bz] = [19.05, edge + 3.2];
  for (const s of [-1, 1]) k.box(0xf4f2ee, 0.06, 1.75, 0.06, bx, 0.95, bz + s * 1.0);
  k.box(0xf4f2ee, 0.04, 0.96, 2.06, bx, 1.32, bz);
  k.sign({ w: 1.96, h: 0.86, bg: "#ffffff", border: "#8a1f1a", lines: [{ text: "બહેનોએ આ રસ્તાનો ઉપયોગ ન કરવા વિનંતી", size: 0.14, color: "#8a1f1a", y: 0.32 }, { text: "Ladies are kindly requested", size: 0.13, color: "#8a1f1a", y: 0.56 }, { text: "not to use this way", size: 0.13, color: "#8a1f1a", y: 0.76 }] }, bx - 0.03, 1.32, bz, -Math.PI / 2);

  return k.build("sankulFront");
}
