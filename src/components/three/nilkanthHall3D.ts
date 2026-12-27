import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { instances, mergeTinted, tinted, type Placement3D } from "./batch3D";
import { applyWalkPose, createDevoteeFigure3D, type DevoteeRig3D, type DevoteeRole } from "./buildCampusDevotees3D";
import { createNilkanthMurti3D, goldLook } from "./nilkanthMurti3D";
import { coarser, loadStoneFigures } from "./stoneFigures3D";
import { disposeRoom, fitRoomCamera, paint, tiled, type Room3D } from "./roomKit3D";

/*
 * The Nilkanth Varni Abhishek Mandap under the Mandir, after photographs of the real one: a round hall of
 * eight painted pillars on lit pedestals, a lotus ceiling with a great chandelier, an inlaid floor, and the
 * silver and gold bowl in the middle where Shri Nilkanth Varni Maharaj stands. Mahant Swami Maharaj's
 * picture is behind, in a lit frame between garlands of roses. The way in is at +z.
 */
const RING = 5.6;
const WALL = 8.8;
const BEAM = 3.74;
const RIM = 0.95;
type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

const disc = (g: Ctx, x: number, y: number, r: number, fill: string) => {
  g.fillStyle = fill;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
};
const ring = (g: Ctx, x: number, y: number, r: number, wide: number, color: string) => {
  g.strokeStyle = color;
  g.lineWidth = wide;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.stroke();
};
/** Repeats a drawing round the origin. */
const around = (g: Ctx, n: number, draw: (i: number) => void, from = 0) => {
  for (let i = 0; i < n; i++) {
    g.save();
    g.rotate(from + (i / n) * TAU);
    draw(i);
    g.restore();
  }
};
const petalPath = (g: Ctx, from: number, to: number, half: number) => {
  g.beginPath();
  g.moveTo(0, -from);
  g.bezierCurveTo(half * 1.25, -from - (to - from) * 0.3, half, -to + (to - from) * 0.22, 0, -to);
  g.bezierCurveTo(-half, -to + (to - from) * 0.22, -half * 1.25, -from - (to - from) * 0.3, 0, -from);
  g.closePath();
};
/** A curling stem with leaves, drawn to one side of the origin; `s` is its size. */
function scroll(g: Ctx, s: number, stem: string, leaf: string) {
  g.lineCap = "round";
  g.strokeStyle = stem;
  g.lineWidth = s * 0.09;
  g.beginPath();
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * Math.PI * 3.1;
    const r = s * (0.5 - i * 0.0108);
    const [x, y] = [s * 0.52 - Math.cos(a) * r, -s * 0.1 - Math.sin(a) * r];
    if (i) g.lineTo(x, y);
    else g.moveTo(x, y);
  }
  g.stroke();
  g.fillStyle = leaf;
  for (const [a, k] of [[0.5, 1], [1.3, 1.15], [2.1, 1.1], [2.9, 0.95], [3.8, 0.8], [4.8, 0.65]]) {
    const r = s * 0.5 * (1 - a * 0.045);
    g.save();
    g.translate(s * 0.52 - Math.cos(a) * r, -s * 0.1 - Math.sin(a) * r);
    g.rotate(a - 0.7);
    g.beginPath();
    g.ellipse(-s * 0.1 * k, 0, s * 0.15 * k, s * 0.055 * k, 0, 0, TAU);
    g.fill();
    g.restore();
  }
  disc(g, s * 0.52, -s * 0.1, s * 0.09, leaf);
}
const mirrored = (g: Ctx, draw: () => void) => {
  draw();
  g.save();
  g.scale(-1, 1);
  draw();
  g.restore();
};

/** Marble floor, 9.56 m across: rings of brown and gold scrolls inlaid in white. */
const FLOOR_ART = 9.56;
const floorArt = (px: number) =>
  paint(px, px, (g) => {
    const m = px / FLOOR_ART;
    g.fillStyle = "#efe7d8";
    g.fillRect(0, 0, px, px);
    g.translate(px / 2, px / 2);
    const [brown, rust, gold, dark] = ["#6d2f17", "#93481d", "#c48a34", "#2a1712"];
    const band = (a: number, b: number, color: string) => ring(g, 0, 0, ((a + b) / 2) * m, (b - a) * m, color);
    const beads = (r: number, n: number, size: number, color: string) => around(g, n, () => disc(g, 0, -r * m, size * m, color));
    band(1.02, 1.07, dark);
    band(1.1, 1.36, brown);
    around(g, 30, () => {
      g.translate(0, -1.16 * m);
      mirrored(g, () => scroll(g, 0.13 * m, gold, "#e9d3a4"));
    });
    band(1.38, 1.41, gold);
    // Two fields of scrolls growing outwards from the middle
    for (const [r, n, s] of [[1.5, 14, 0.6], [3.12, 26, 0.56]] as const) {
      around(g, n, (i) => {
        g.translate(0, -r * m);
        mirrored(g, () => scroll(g, s * m * 0.72, i % 2 ? rust : brown, i % 2 ? gold : rust));
        petalPath(g, s * 0.42 * m, s * 1.16 * m, 0.13 * m);
        g.fillStyle = i % 2 ? brown : gold;
        g.fill();
        petalPath(g, s * 0.56 * m, s * 1.02 * m, 0.06 * m);
        g.fillStyle = "#f1e3c4";
        g.fill();
      });
      around(g, n, () => {
        g.translate(0, -(r + s * 1.36) * m);
        g.rotate(Math.PI);
        mirrored(g, () => scroll(g, s * m * 0.5, rust, gold));
      }, Math.PI / n);
    }
    band(2.42, 2.46, dark);
    band(2.5, 2.94, brown);
    around(g, 34, (i) => {
      g.translate(0, -2.72 * m);
      ring(g, 0, 0, 0.17 * m, 0.028 * m, gold);
      around(g, 8, () => {
        petalPath(g, 0.02 * m, 0.13 * m, 0.035 * m);
        g.fillStyle = i % 2 ? "#e9d3a4" : "#d79c45";
        g.fill();
      });
    });
    band(2.97, 3.01, dark);
    band(4.0, 4.04, dark);
    band(4.08, 4.5, rust);
    around(g, 52, () => {
      g.translate(0, -4.17 * m);
      mirrored(g, () => scroll(g, 0.22 * m, "#efdcb2", gold));
    });
    beads(4.62, 120, 0.022, gold);
    band(4.7, 4.76, dark);
  });

/** Shallow dome over the hall: a flower of great feathered petals round a painted ring. */
const domeArt = (px: number) =>
  paint(px, px, (g) => {
    const m = px / 2;
    g.fillStyle = "#e9d4b6";
    g.fillRect(0, 0, px, px);
    g.translate(m, m);
    const feather = (from: number, to: number, half: number, a: string, b: string, line: string) => {
      petalPath(g, from * m, to * m, half * m);
      g.fillStyle = a;
      g.fill();
      g.save();
      g.clip();
      for (let k = 0; k < 9; k++) {
        const r = (to - from) * (1 - k * 0.105);
        g.strokeStyle = k % 2 ? b : line;
        g.lineWidth = m * 0.011;
        g.beginPath();
        g.ellipse(0, -from * m, half * m * 1.02 * (1 - k * 0.1), r * m, 0, Math.PI, TAU);
        g.stroke();
        // Rows of small feathers between the lines
        for (let i = 1; i < 16; i++) {
          const t = Math.PI + (i / 16) * Math.PI;
          disc(g, Math.cos(t) * half * m * 0.97 * (1 - k * 0.1), -from * m + Math.sin(t) * r * m * 0.95, m * 0.0062, k % 3 ? b : "#8fb0ad");
        }
      }
      g.restore();
      petalPath(g, from * m, to * m, half * m);
      g.strokeStyle = line;
      g.lineWidth = m * 0.012;
      g.stroke();
    };
    around(g, 10, () => feather(0.56, 1.02, 0.21, "#d6b48c", "#f3e6cd", "#a87a4a"), Math.PI / 10);
    around(g, 10, () => feather(0.56, 1.0, 0.15, "#ecdabd", "#b98a58", "#b98540"));
    around(g, 10, () => {
      g.translate(0, -0.9 * m);
      ring(g, 0, 0, 0.032 * m, 0.01 * m, "#4f8f94");
      disc(g, 0, 0, 0.022 * m, "#d98a6c");
    }, Math.PI / 10);
    disc(g, 0, 0, 0.6 * m, "#f4ead8");
    ring(g, 0, 0, 0.585 * m, 0.02 * m, "#b98540");
    ring(g, 0, 0, 0.555 * m, 0.012 * m, "#7fa7a6");
    around(g, 16, (i) => feather(0.33, 0.54, 0.052, i % 2 ? "#b9cfc9" : "#e6c6a4", "#f6ecd8", "#a87a4a"));
    ring(g, 0, 0, 0.33 * m, 0.022 * m, "#b98540");
    disc(g, 0, 0, 0.318 * m, "#cfa877");
    around(g, 22, (i) => {
      petalPath(g, 0.18 * m, 0.31 * m, 0.03 * m);
      g.fillStyle = i % 2 ? "#f0dfbf" : "#b8774f";
      g.fill();
    });
    ring(g, 0, 0, 0.175 * m, 0.014 * m, "#8a5a2a");
    disc(g, 0, 0, 0.168 * m, "#e2bf8c");
  });

/** Lace of cream leaves over a pink and gold lattice, as on the shafts. */
const laceArt = () =>
  paint(512, 512, (g) => {
    g.fillStyle = "#d9b3a6";
    g.fillRect(0, 0, 512, 512);
    g.lineWidth = 9;
    g.strokeStyle = "#f3e3d0";
    for (let i = -8; i <= 16; i++) {
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(i * 64, 0);
        g.lineTo(i * 64 + s * 512, 512);
        g.stroke();
      }
    }
    for (let y = 0; y <= 8; y++) for (let x = 0; x <= 8; x++) {
      g.save();
      g.translate(x * 64 + (y % 2 ? 32 : 0), y * 32 * 2);
      around(g, 4, () => {
        petalPath(g, 1, 17, 6);
        g.fillStyle = "#c08a2c";
        g.fill();
      });
      disc(g, 0, 0, 5, "#f7e7c4");
      g.restore();
    }
    for (const x of [0, 256, 512]) for (let y = 0; y < 3; y++) {
      g.save();
      g.translate(x, y * 256 + 40);
      mirrored(g, () => scroll(g, 84, "#f8efdf", "#efdcc2"));
      disc(g, 0, -44, 11, "#5f9aa0");
      disc(g, 0, -20, 7, "#c0603f");
      g.restore();
    }
  });

/** Lit glass of the pedestals: a red wheel between green and gold leaves. */
const paneArt = () =>
  paint(256, 512, (g) => {
    const bg = g.createRadialGradient(128, 256, 20, 128, 256, 320);
    bg.addColorStop(0, "#fffef0");
    bg.addColorStop(1, "#e9f0cf");
    g.fillStyle = bg;
    g.fillRect(0, 0, 256, 512);
    g.translate(128, 256);
    around(g, 2, () => {
      g.save();
      g.translate(0, -58);
      mirrored(g, () => scroll(g, 92, "#4b8a2f", "#d9a21f"));
      g.translate(0, -84);
      mirrored(g, () => scroll(g, 66, "#5e9c33", "#cf4a2b"));
      g.restore();
      petalPath(g, 66, 232, 16);
      g.fillStyle = "#4b8a2f";
      g.fill();
      petalPath(g, 96, 206, 8);
      g.fillStyle = "#e6b62c";
      g.fill();
      for (const x of [-30, 30]) disc(g, x, -196, 9, "#cf3a2b");
    });
    around(g, 18, (i) => {
      petalPath(g, 20, 62, 8);
      g.fillStyle = i % 2 ? "#c22f22" : "#e59a22";
      g.fill();
    });
    ring(g, 0, 0, 62, 6, "#b9321f");
    disc(g, 0, 0, 19, "#e6b62c");
    disc(g, 0, 0, 10, "#b9321f");
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.strokeStyle = "#c9a04a";
    g.lineWidth = 8;
    g.strokeRect(4, 4, 248, 504);
  });

/** Woven gold lattice; also laid, brighter, round the picture. */
const latticeArt = (ground: string, dot: string, line: string, edge: string) =>
  paint(256, 256, (g) => {
    g.fillStyle = ground;
    g.fillRect(0, 0, 256, 256);
    for (let y = 0; y <= 4; y++) for (let x = 0; x <= 4; x++) {
      const [cx, cy] = [x * 64 + (y % 2 ? 0 : 32), y * 64];
      g.save();
      g.translate(cx, cy + (y % 2 ? 0 : 0));
      around(g, 4, () => {
        petalPath(g, 0, 15, 6);
        g.fillStyle = dot;
        g.fill();
      });
      g.restore();
    }
    for (const [w, c] of [[15, edge], [9, line]] as const) {
      g.lineWidth = w;
      g.strokeStyle = c;
      for (let i = -4; i <= 8; i++) for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(i * 64, 0);
        g.lineTo(i * 64 + s * 128, 256);
        g.stroke();
      }
    }
  });

/** Pierced white stone, clear between its leaves. */
const jaliArt = () =>
  paint(256, 256, (g) => {
    g.clearRect(0, 0, 256, 256);
    g.strokeStyle = "#f6eee2";
    g.lineWidth = 15;
    for (const x of [0, 128, 256]) for (const y of [0, 128, 256]) {
      g.beginPath();
      g.arc(x, y, 62, 0, TAU);
      g.stroke();
      g.save();
      g.translate(x, y);
      around(g, 6, () => {
        petalPath(g, 4, 48, 11);
        g.fillStyle = "#f6eee2";
        g.fill();
      });
      g.restore();
    }
  });

type Band = [r: number, y: number, color: number];
/** Turned shape in painted bands: each band takes the colour of its upper edge. */
const turned = (bands: Band[], n: number, start = 0): THREE.BufferGeometry[] =>
  bands.slice(1).map(([r, y, color], i) => {
    const [r0, y0] = bands[i];
    const g = new THREE.LatheGeometry([new THREE.Vector2(r0, y0), new THREE.Vector2(r, y)], n, start);
    if (n > 8) return tinted(g, color);
    const sharp = g.toNonIndexed();
    sharp.computeVertexNormals();
    return tinted(sharp, color);
  });
const torus = (r: number, t: number, y: number, n = 28) => new THREE.TorusGeometry(r, t, 6, n).rotateX(Math.PI / 2).translate(0, y, 0);
const ball = (sx: number, sy: number, sz: number) => new THREE.SphereGeometry(1, 8, 6).scale(sx, sy, sz);
/** Places a shape made for +z at an angle round the axis. */
const turnedTo = (g: THREE.BufferGeometry, a: number) => g.rotateY(a);
const SHINE = 0xffffff;
const spiral = (x: number, y: number, r: number, turns: number, dir: number, thick: number, z: number) =>
  new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(Array.from({ length: 22 }, (_, i) => {
      const a = (i / 21) * TAU * turns;
      const k = r * (1 - i / 25);
      return new THREE.Vector3(x + dir * Math.cos(a) * k, y + Math.sin(a) * k, z);
    })),
    34, thick, 5
  );

const [CREAM, WHITE, PINK, BLUE, LILAC, ROSE, TEAL] = [0xead9c2, 0xf6efe4, 0xd9a08f, 0x7fb0bd, 0xb9a3c6, 0x9c5a44, 0x3f8f93];

/** One pillar, 3.74 m tall, seen from the middle of the hall along its -z. */
function pillarParts(n: number) {
  const paintwork: THREE.BufferGeometry[] = [];
  const gold: THREE.BufferGeometry[] = [];
  const lace: THREE.BufferGeometry[] = [];
  const panes: THREE.BufferGeometry[] = [];
  const g = (geo: THREE.BufferGeometry, shade = SHINE) => gold.push(tinted(geo, shade));
  const eighth = Math.PI / 8;
  // Pedestal with a lit pane on each of its eight sides and blue ribs with gold drops at the corners
  paintwork.push(...turned([[0.74, 0, 0], [0.74, 0.07, ROSE], [0.7, 0.07, ROSE], [0.68, 0.13, 0xc08a5a], [0.62, 0.17, CREAM], [0.62, 0.22, BLUE], [0.56, 0.24, CREAM], [0.56, 1.06, 0xcfe0dc], [0.62, 1.1, 0xc79a4a], [0.66, 1.18, ROSE], [0.72, 1.23, ROSE], [0.78, 1.26, WHITE], [0.78, 1.34, WHITE], [0.2, 1.34, WHITE]], 8, eighth));
  for (let k = 0; k < 8; k++) {
    const face = (k * Math.PI) / 4;
    panes.push(turnedTo(new THREE.PlaneGeometry(0.31, 0.74).translate(0, 0.65, 0.524), face));
    const corner = face + eighth;
    for (const dx of [-0.032, 0.032]) paintwork.push(tinted(turnedTo(new THREE.CylinderGeometry(0.022, 0.022, 0.78, 6).translate(dx, 0.65, 0.555), corner), BLUE));
    for (const y of [0.36, 0.62, 0.9]) g(turnedTo(ball(0.03, 0.06, 0.022).translate(0, y, 0.58), corner));
    for (const dx of [-0.17, 0, 0.17]) g(turnedTo(ball(0.05, 0.035, 0.02).rotateX(-0.5).translate(dx, 1.175, 0.645), face), 0xd9c9a8);
  }
  // Small lotus columns in pairs, with the lace shaft behind them
  for (let k = 0; k < 8; k++) {
    const a = eighth + (k * Math.PI) / 4;
    const small = turned([[0.1, 1.34, 0], [0.1, 1.38, WHITE], [0.085, 1.44, LILAC], [0.095, 1.47, 0xc79a4a], [0.055, 1.5, WHITE], [0.062, 1.72, WHITE], [0.05, 1.76, BLUE], [0.08, 1.81, PINK], [0.08, 1.87, PINK], [0.05, 1.91, BLUE], [0.1, 1.98, WHITE], [0.1, 2.02, WHITE]], n > 20 ? 10 : 6);
    for (const s of small) paintwork.push(s.translate(Math.sin(a) * 0.54, 0, Math.cos(a) * 0.54));
    for (const y of [1.47, 1.84]) g(torus(y > 1.6 ? 0.083 : 0.09, 0.011, y, 12).translate(Math.sin(a) * 0.54, 0, Math.cos(a) * 0.54));
  }
  lace.push(new THREE.CylinderGeometry(0.4, 0.42, 0.7, n, 1, true).translate(0, 1.68, 0));
  paintwork.push(...turned([[0.68, 2.02, 0], [0.7, 2.06, CREAM], [0.7, 2.11, 0xc79a4a], [0.62, 2.16, PINK], [0.3, 2.18, WHITE]], 8, eighth));
  // Shaft and flaring head
  lace.push(new THREE.CylinderGeometry(0.35, 0.42, 0.92, n, 1, true).translate(0, 2.62, 0));
  lace.push(new THREE.CylinderGeometry(0.62, 0.38, 0.36, n, 1, true).translate(0, 3.38, 0));
  paintwork.push(...turned([[0.36, 3.06, 0], [0.46, 3.1, CREAM], [0.46, 3.15, PINK], [0.38, 3.2, TEAL]], n));
  paintwork.push(...turned([[0.62, 3.56, 0], [0.68, 3.58, CREAM], [0.68, 3.64, 0xc79a4a], [0.74, 3.66, WHITE], [0.74, BEAM, WHITE]], 8, eighth));
  for (const [r, y] of [[0.435, 2.2], [0.41, 2.5], [0.37, 3.04], [0.475, 3.125], [0.63, 3.55]]) g(torus(r, 0.017, y, n));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    g(turnedTo(ball(0.05, 0.09, 0.02).rotateX(0.35).translate(0, 3.3, 0.47), a), i % 2 ? SHINE : 0xe8cfc0);
    paintwork.push(tinted(turnedTo(ball(0.062, 0.075, 0.025).translate(0, 2.3, 0.42), a), i % 2 ? PINK : CREAM));
  }
  // Corbels for the standing figures
  for (let k = 0; k < 4; k++) {
    const a = eighth * 2 + (k * Math.PI) / 2;
    const under = new THREE.CylinderGeometry(0.13, 0.03, 0.14, 8).translate(0, 2.42, 0.47);
    paintwork.push(tinted(turnedTo(under, a), PINK));
    g(turnedTo(torus(0.125, 0.012, 2.485, 12).translate(0, 0, 0.47), a));
  }
  // Swan-necked brackets reaching out to both sides, under the ring beam
  const arm = new THREE.Shape();
  arm.moveTo(0.34, 2.72);
  arm.bezierCurveTo(0.62, 2.74, 0.5, 3.12, 0.82, 3.2);
  arm.bezierCurveTo(1.12, 3.26, 1.1, 3.46, 1.38, 3.6);
  arm.lineTo(1.38, BEAM);
  arm.lineTo(0.66, BEAM);
  arm.bezierCurveTo(0.66, 3.4, 0.4, 3.3, 0.34, 3.02);
  const flat = new THREE.ExtrudeGeometry(arm, { depth: 0.13, curveSegments: 10, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 }).translate(0, 0, -0.065);
  const fuv = flat.getAttribute("uv");
  for (let i = 0; i < fuv.count; i++) fuv.setXY(i, fuv.getX(i) * 0.45, fuv.getY(i) * 1.35);
  for (const s of [0, Math.PI]) {
    lace.push(flat.clone().rotateY(s));
    for (const z of [-0.09, 0.09]) {
      for (const [x, y, r, dir] of [[0.62, 3.06, 0.11, 1], [0.98, 3.44, 0.13, -1], [0.72, 3.5, 0.09, 1], [1.24, 3.63, 0.07, -1]]) g(spiral(x, y, r, 1.4, dir, 0.014, z).rotateY(s));
      paintwork.push(tinted(ball(0.05, 0.07, 0.02).translate(0.5, 2.92, z).rotateY(s), TEAL));
      paintwork.push(tinted(ball(0.04, 0.05, 0.02).translate(0.85, 3.33, z).rotateY(s), ROSE));
    }
    // Lace edge hanging below the curve
    for (let i = 0; i < 9; i++) {
      const p = new THREE.CubicBezierCurve(new THREE.Vector2(0.5, 2.8), new THREE.Vector2(0.6, 3.1), new THREE.Vector2(1.05, 3.2), new THREE.Vector2(1.34, 3.56)).getPoint(i / 8);
      paintwork.push(tinted(ball(0.05, 0.05, 0.03).translate(p.x, p.y, 0).rotateY(s), i % 2 ? WHITE : PINK));
    }
  }
  return { paintwork: mergeTinted(paintwork), gold: mergeTinted(gold), lace: mergeTinted(lace.map((l) => tinted(l, 0xffffff))), panes: mergeTinted(panes.map((p) => tinted(p, 0xffffff))) };
}

/** Gives the carved guardian painted skin, clothes and a gold crown. */
function paintedFigure(source: THREE.BufferGeometry, step: number, clothes: number): THREE.BufferGeometry {
  const geo = coarser(source, step);
  const p = geo.getAttribute("position");
  const shade = geo.getAttribute("color");
  const col = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    c.setHex(y > 1.665 || y < 0.05 ? 0xd9a441 : y > 0.98 ? 0xe2b592 : y > 0.16 ? clothes : 0xe2b592);
    if (p.getZ(i) < -0.03 && y > 1.38) c.setHex(0xd9a441); // halo
    const s = 0.35 + 0.65 * shade.getX(i);
    col.set([c.r * s, c.g * s, c.b * s], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return geo;
}

/** Outline of the bowl, from the foot up and down again inside. */
const BOWL: Array<[number, number]> = [
  [0.001, 0], [0.56, 0], [0.57, 0.05], [0.5, 0.1], [0.41, 0.12], [0.4, 0.34], [0.47, 0.37], [0.52, 0.4], [0.5, 0.43], [0.53, 0.46], [0.57, 0.52], [0.54, 0.57], [0.47, 0.6],
  [0.45, 0.63], [0.5, 0.67], [0.58, 0.74], [0.625, 0.83], [0.66, 0.87], [0.68, 0.9], [0.67, RIM], [0.62, RIM], [0.6, 0.9], [0.57, 0.865], [0.001, 0.86],
];

export interface NilkanthHall3D extends Room3D {
  /** Whether devotees are in the hall, doing abhishek and pradakshina */
  setPeople: (on: boolean) => void;
}

export function buildNilkanthHall3D(o: { dom: HTMLElement; light: boolean }): NilkanthHall3D {
  const { light } = o;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x3a2a44);
  const n = light ? 16 : 28;
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    scene.add(m);
    return m;
  };
  const many = (geo: THREE.BufferGeometry, mat: THREE.Material, places: Placement3D[]) => {
    const m = instances(geo, mat, places);
    m.castShadow = m.receiveShadow = false;
    scene.add(m);
  };

  const daylight = new THREE.HemisphereLight(0xfff3e2, 0xb08e72, 1.75);
  scene.add(daylight);
  const key = new THREE.DirectionalLight(0xffe9c9, 0.9);
  key.position.set(3, 6, 7);
  const lamp = new THREE.PointLight(0xffdca6, 16, 11, 1.4);
  lamp.position.set(0, 3.5, 0);
  const altar = new THREE.PointLight(0xfff0d0, 7, 6, 1.5);
  altar.position.set(0, 2.7, -4.6);
  scene.add(key, lamp, altar);

  const painted = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42 });
  const shine = new THREE.MeshMatcapMaterial({ matcap: goldLook(), vertexColors: true });
  const glow = (map: THREE.Texture | null, color = 0xffffff) => new THREE.MeshBasicMaterial({ map, color, toneMapped: false });
  const carved = (map: THREE.Texture, bump: number, extra: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: bump, roughness: 0.5, ...extra });

  // ---- floor, walls and ceiling ----
  const slab = tiled(
    paint(256, 256, (g) => {
      g.fillStyle = "#e9dfcf";
      g.fillRect(0, 0, 256, 256);
      g.strokeStyle = "#cdbfa9";
      g.lineWidth = 3;
      g.strokeRect(0, 0, 256, 256);
    }),
    18, 18
  );
  add(new THREE.PlaneGeometry(WALL * 2, WALL * 2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: slab, roughness: 0.22 }));
  add(new THREE.CircleGeometry(FLOOR_ART / 2, 96).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: floorArt(light ? 1024 : 2048), roughness: 0.16 }), 0, 0.008);
  const wallMap = tiled(latticeArt("#ddcdac", "#b9964f", "#f8efda", "#bda273"), 22, 5);
  const wallMat = carved(wallMap, 1.2);
  for (let k = 0; k < 4; k++) {
    const wall = add(new THREE.PlaneGeometry(WALL * 2, 4.3).translate(0, 2.15, -WALL), wallMat);
    wall.rotation.y = (k * Math.PI) / 2;
    const foot = add(mergeTinted([
      tinted(new THREE.BoxGeometry(WALL * 2, 0.36, 0.1).translate(0, 0.18, 0.05 - WALL), ROSE),
      tinted(new THREE.BoxGeometry(WALL * 2, 0.06, 0.14).translate(0, 0.39, 0.07 - WALL), 0xd9a441),
      tinted(new THREE.BoxGeometry(WALL * 2, 0.26, 0.2).translate(0, 3.95, 0.1 - WALL), CREAM),
      tinted(new THREE.BoxGeometry(WALL * 2, 0.08, 0.26).translate(0, 3.8, 0.13 - WALL), 0xd9a441),
    ]), painted);
    foot.rotation.y = wall.rotation.y;
  }
  const outerCeiling = new THREE.RingGeometry(5.1, WALL * 1.42, 48).rotateX(Math.PI / 2);
  const panels = tiled(latticeArt("#e6d3b4", "#bf8f45", "#f7edd9", "#c9a46c"), 14, 14);
  add(outerCeiling, carved(panels, 1, { emissive: 0xffffff, emissiveMap: panels, emissiveIntensity: 0.4 }), 0, 4.08);
  const DOME = 5.15;
  const height = (r: number) => 4.16 + 0.95 * Math.sqrt(Math.max(0, 1 - (r / (DOME * 1.04)) ** 2)) - 0.24;
  const dome = new THREE.LatheGeometry(Array.from({ length: 25 }, (_, i) => new THREE.Vector2(Math.max(0.001, (i / 24) * DOME), height((i / 24) * DOME))), 72);
  const [dp, duv] = [dome.getAttribute("position"), dome.getAttribute("uv")];
  for (let i = 0; i < dp.count; i++) duv.setXY(i, 0.5 + dp.getX(i) / DOME / 2, 0.5 + dp.getZ(i) / DOME / 2);
  const sky = domeArt(light ? 1024 : 2048);
  add(dome, carved(sky, 3, { side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: sky, emissiveIntensity: 0.34, roughness: 0.7 }));

  // Ring beam on the pillars, with a hidden strip of light above it
  add(mergeTinted(turned([[6.05, 4.1, 0], [6.05, BEAM, CREAM], [5.16, BEAM, PINK], [5.16, 3.8, 0xc79a4a], [5.24, 3.84, WHITE], [5.24, 4.02, CREAM], [5.12, 4.06, WHITE], [5.12, 4.14, WHITE]], 96)), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, side: THREE.DoubleSide }));
  add(new THREE.TorusGeometry(5.13, 0.035, 6, 96).rotateX(Math.PI / 2), glow(null, 0xfffaf0), 0, 4.17);
  const goldParts: THREE.BufferGeometry[] = [torus(5.17, 0.025, BEAM + 0.01, 96), torus(5.13, 0.025, 4.05, 96), torus(DOME * 0.585, 0.035, height(DOME * 0.585) - 0.01, 72), torus(DOME * 0.33, 0.03, height(DOME * 0.33) - 0.01, 56)];
  const spots = (count: number, r: number, y: number, from = 0): Placement3D[] =>
    Array.from({ length: count }, (_, i) => {
      const a = from + (i / count) * TAU;
      return { x: Math.sin(a) * r, y, z: Math.cos(a) * r, rotY: a };
    });
  many(tinted(ball(0.045, 0.07, 0.03), SHINE), shine, spots(light ? 90 : 150, 5.22, 3.93));
  many(mergeTinted([tinted(ball(0.028, 0.05, 0.028), SHINE), tinted(ball(0.014, 0.02, 0.014).translate(0, -0.06, 0), SHINE)]), shine, spots(light ? 60 : 110, 5.2, BEAM - 0.06));

  // ---- pillars: eight round the hall, and a second row along the walls ----
  const pillar = pillarParts(n);
  const eighth = Math.PI / 8;
  const eight = spots(8, RING, 0, eighth);
  const far: Placement3D[] = light ? [] : [[4.7, -8.1], [-4.7, -8.1], [8.1, 3.36], [8.1, -3.36], [-8.1, 3.36], [-8.1, -3.36], [4.7, 8.1], [-4.7, 8.1]].map(([x, z]) => ({ x, z, rotY: Math.abs(x) > Math.abs(z) ? Math.PI / 2 : 0 }));
  const all = [...eight, ...far];
  const laceMap = tiled(laceArt(), 3, 1);
  many(pillar.paintwork, painted, all);
  many(pillar.gold, shine, all);
  many(pillar.lace, carved(laceMap, 2.4), all);
  const paneMat = new THREE.MeshBasicMaterial({ map: paneArt(), color: 0xf4f0e2, toneMapped: false });
  many(pillar.panes, paneMat, all);
  // Soft shade where pillars and bowl meet the floor
  const shade = new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2);
  const fade = new Float32Array(shade.getAttribute("position").count * 4);
  for (let i = 0; i < fade.length / 4; i++) fade.set([0.16, 0.09, 0.06, i ? 0 : 0.8], i * 4);
  shade.setAttribute("color", new THREE.BufferAttribute(fade, 4));
  const shadeMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });
  many(shade, shadeMat, [...all.map((p) => ({ x: p.x, z: p.z, y: 0.012, scale: 1.25 })), { x: 0, y: 0.014, z: 0, scale: 1.05 }]);

  let gone = false;
  loadStoneFigures()
    .then(({ guardian }) => {
      if (gone) return;
      [0xc7452f, 0x2f8a86, 0xd99a2b, 0x7b4f9c].forEach((clothes, c) => {
        const figure = paintedFigure(guardian, light ? 0.07 : 0.034, clothes);
        const places: Placement3D[] = [];
        for (const p of eight) for (let k = 0; k < 4; k++) {
          if (k !== c) continue;
          const low = (p.rotY ?? 0) + (k * Math.PI) / 2;
          places.push({ x: p.x + Math.sin(low) * 0.56, y: 1.35, z: p.z + Math.cos(low) * 0.56, rotY: low, scale: 0.33 });
          const up = low + Math.PI / 4;
          places.push({ x: p.x + Math.sin(up) * 0.5, y: 2.49, z: p.z + Math.cos(up) * 0.5, rotY: up, scale: 0.29 });
        }
        many(figure, painted, places);
        // The gilded figures round the foot of the bowl
        if (c === 0) many(paintedGold(figure), shine, spots(10, 0.445, 0.11).map((p) => ({ ...p, scale: 0.135 })));
      });
    })
    .catch((e) => console.warn("Figures did not load", e));

  // ---- low rails between the pillars, open towards the way in ----
  const railWood: THREE.BufferGeometry[] = [];
  const railNet: THREE.BufferGeometry[] = [];
  const steel: THREE.BufferGeometry[] = [];
  for (const k of [3, 5]) {
    const a = (k * Math.PI) / 4;
    const out = RING * Math.cos(eighth);
    const put = (g: THREE.BufferGeometry) => g.translate(0, 0, out).rotateY(a);
    railWood.push(tinted(put(new THREE.BoxGeometry(2.7, 0.08, 0.16).translate(0, 0.86, 0)), WHITE), tinted(put(new THREE.BoxGeometry(2.7, 0.1, 0.14).translate(0, 0.17, 0)), ROSE));
    goldParts.push(put(new THREE.BoxGeometry(2.7, 0.025, 0.18).translate(0, 0.81, 0)));
    railNet.push(put(new THREE.PlaneGeometry(2.6, 0.58).translate(0, 0.51, 0.02)));
    for (const s of [-1, 1]) for (const part of turned([[0.1, 0, 0], [0.1, 0.92, PINK], [0.13, 0.95, WHITE], [0.13, 0.99, WHITE], [0.06, 1.02, BLUE], [0.09, 1.07, PINK], [0.08, 1.13, WHITE], [0.001, 1.22, 0xc79a4a]], 8)) railWood.push(put(part.translate(s * 1.33, 0, 0)));
  }
  for (const k of [2, 6]) {
    const put = (g: THREE.BufferGeometry) => g.translate(0, 0, RING * Math.cos(eighth)).rotateY((k * Math.PI) / 4);
    for (const y of [0.5, 0.92]) steel.push(tinted(put(new THREE.CylinderGeometry(0.02, 0.02, 2.7, 8).rotateZ(Math.PI / 2).translate(0, y, 0)), 0xdfe3e6));
    for (const x of [-1.33, 0, 1.33]) steel.push(tinted(put(new THREE.CylinderGeometry(0.024, 0.024, 0.94, 8).translate(x, 0.47, 0)), 0xdfe3e6));
  }
  add(mergeTinted(railWood), painted);
  add(mergeTinted(steel), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.6 }));
  add(mergeTinted(railNet.map((g) => tinted(g, 0xffffff))), new THREE.MeshStandardMaterial({ map: tiled(latticeArt("#7c6a5c", "#c79a4a", "#efe0c8", "#8f6f4e"), 5, 1.2), roughness: 0.6, side: THREE.DoubleSide }));

  // Openings in the side walls to the lit passage, behind pierced white stone, and the wooden doors
  const dusk = paint(64, 256, (g) => {
    const c = g.createLinearGradient(0, 0, 0, 256);
    c.addColorStop(0, "#6f6ad0");
    c.addColorStop(0.7, "#a79be0");
    c.addColorStop(1, "#d9c9d6");
    g.fillStyle = c;
    g.fillRect(0, 0, 64, 256);
  });
  const jali = new THREE.MeshStandardMaterial({ map: tiled(jaliArt(), 2, 3.4), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.6 });
  for (const s of [-1, 1]) {
    for (const z of [0, 5.9]) {
      add(new THREE.PlaneGeometry(2.3, 3), glow(dusk, 0xb8aed0), s * (WALL - 0.03), 1.75, z).rotation.y = (-s * Math.PI) / 2;
      for (const dz of [-1.02, 1.02]) add(new THREE.PlaneGeometry(0.85, 3.2), jali, s * (WALL - 0.25), 1.85, z + dz * 1.15).rotation.y = (-s * Math.PI) / 2;
    }
  }
  const wood = new THREE.MeshStandardMaterial({ map: woodenDoor(), roughness: 0.55 });
  add(new THREE.BoxGeometry(2.7, 3.1, 0.2), new THREE.MeshStandardMaterial({ color: CREAM, roughness: 0.6 }), 0, 1.55, WALL - 0.08);
  add(new THREE.PlaneGeometry(2.2, 2.8), wood, 0, 1.42, WALL - 0.19).rotation.y = Math.PI;

  // ---- chandeliers ----
  const crystal = new THREE.MeshStandardMaterial({ color: 0xfff4dc, emissive: 0xffdf9e, emissiveIntensity: 0.9, roughness: 0.1, flatShading: true });
  const drops: Placement3D[] = [];
  const top = height(0);
  for (const [r, down, count] of [[0.95, 0.42, 48], [0.95, 0.54, 48], [0.72, 0.68, 38], [0.72, 0.8, 38], [0.48, 0.94, 26], [0.26, 1.08, 14], [0.05, 1.2, 4]]) {
    drops.push(...spots(count, r, top - down));
    goldParts.push(torus(r, 0.016, top - down + 0.07, 44));
  }
  add(new THREE.CylinderGeometry(0.9, 0.42, 0.34, 40, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd894, side: THREE.DoubleSide }), 0, top - 0.52);
  goldParts.push(new THREE.CylinderGeometry(0.04, 0.04, 0.4, 8).translate(0, top - 0.18, 0), new THREE.CylinderGeometry(0.34, 0.12, 0.12, 24).translate(0, top - 0.06, 0));
  // Small ones between the pillars, and the one before the picture
  const smallLamps: Array<[number, number, number]> = [[0, 3.42, -5.35], ...spots(6, 6.9, 3.3, Math.PI / 4).filter((_, i) => i !== 3).map((p): [number, number, number] => [p.x, 3.3, p.z])];
  for (const [x, y, z] of smallLamps) {
    for (const [r, down, count] of [[0.2, 0, 14], [0.2, 0.08, 14], [0.13, 0.17, 10], [0.05, 0.25, 4]]) drops.push(...spots(count, r, y - down).map((p) => ({ ...p, x: p.x + x, z: p.z + z, scale: 0.75 })));
    goldParts.push(torus(0.2, 0.012, y + 0.05, 20).translate(x, 0, z), torus(0.13, 0.01, y - 0.11, 16).translate(x, 0, z), new THREE.CylinderGeometry(0.008, 0.008, 4.06 - y, 5).translate(x, (4.06 + y) / 2, z));
  }
  many(new THREE.OctahedronGeometry(0.032).scale(0.8, 1.6, 0.8), crystal, drops);

  // ---- the bowl ----
  const silver = new THREE.MeshStandardMaterial({ color: 0xcdb9ae, roughness: 0.3, metalness: 0.35, emissive: 0x5a4438, emissiveIntensity: 0.35 });
  add(new THREE.LatheGeometry(BOWL.map(([r, y]) => new THREE.Vector2(r, y)), light ? 56 : 112), silver);
  for (const [r, t, y] of [[0.68, 0.014, 0.905], [0.655, 0.01, 0.868], [0.455, 0.018, 0.63], [0.535, 0.016, 0.445], [0.47, 0.013, 0.375], [0.565, 0.014, 0.06], [0.42, 0.01, 0.125]]) goldParts.push(torus(r, t, y, 72));
  const leaf = (sx: number, sy: number, tilt: number) => tinted(ball(sx, sy, 0.016).rotateX(tilt), SHINE);
  const silverLeaf = (sx: number, sy: number, tilt: number) => ball(sx, sy, 0.016).rotateX(tilt);
  // Acanthus leaves: gold and silver by turns, big on the bowl, small on the collar and the foot
  many(leaf(0.034, 0.095, 0.62), shine, spots(30, 0.575, 0.75));
  many(silverLeaf(0.036, 0.1, 0.62), silver, spots(30, 0.572, 0.755, Math.PI / 30));
  many(leaf(0.026, 0.04, 0.2), shine, spots(40, 0.665, 0.915));
  many(leaf(0.034, 0.05, 0.35), shine, spots(26, 0.558, 0.505));
  many(silverLeaf(0.034, 0.05, 0.35), silver, spots(26, 0.556, 0.51, Math.PI / 26));
  many(leaf(0.036, 0.042, -0.8), shine, spots(28, 0.525, 0.085));
  many(tinted(new THREE.SphereGeometry(0.016, 8, 6), SHINE), shine, [...spots(64, 0.52, 0.415), ...spots(80, 0.655, RIM + 0.004)]);
  // Painted elephants' brows and peacocks between the gilded figures
  many(mergeTinted([tinted(ball(0.05, 0.075, 0.04), 0xb9b4bd), tinted(ball(0.02, 0.07, 0.025).translate(0, -0.06, 0.03), 0xb9b4bd), tinted(ball(0.035, 0.02, 0.03).translate(0, 0.05, 0.02), 0xc7452f), tinted(ball(0.022, 0.05, 0.02).translate(0, 0.1, 0), TEAL)]), painted, spots(10, 0.43, 0.24, Math.PI / 10));
  // White floor of the bowl with roses on it, and the glass round His feet
  add(new THREE.CircleGeometry(0.575, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xf7f3ec, roughness: 0.2 }), 0, 0.872);
  const rand = (() => {
    let s = 8086;
    return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  })();
  const rose = roseShape(light);
  const roses: Placement3D[] = [];
  for (let i = 0; i < 46; i++) {
    const cluster = i % 6;
    const a = (cluster / 6) * TAU + 0.35 + (rand() - 0.5) * 0.62;
    const r = 0.26 + rand() * 0.27;
    roses.push({ x: Math.sin(a) * r, y: 0.885 + rand() * 0.018, z: Math.cos(a) * r, rotY: rand() * TAU, scale: 0.42 + rand() * 0.34, color: [0xa30f2c, 0xc2183a, 0x8d0c26][i % 3] });
  }
  goldParts.push(new THREE.CylinderGeometry(0.15, 0.17, 0.035, 32).translate(0, 0.89, 0));
  const murti = createNilkanthMurti3D();
  murti.position.y = 0.905;
  murti.scale.setScalar(0.5);
  scene.add(murti);
  // Polished gold that mirrors the hall itself: a picture taken all round from where He stands
  const mirror = new THREE.WebGLCubeRenderTarget(light ? 128 : 256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const eye = new THREE.CubeCamera(0.12, 30, mirror);
  eye.position.y = 1.5;
  scene.add(eye);
  const polished = new THREE.MeshStandardMaterial({ color: 0xffbe4d, metalness: 1, roughness: 0.1, envMapIntensity: 2.5, vertexColors: true });
  let mirrored = false;
  const takeMirror = (renderer: THREE.WebGLRenderer) => {
    // Taken with the lamps low, so the gold shows bright lights against a dim hall, as polished gold does
    const bright = [daylight, key, lamp, altar].map((l) => ({ l, was: l.intensity }));
    for (const { l, was } of bright) l.intensity = was * 0.16;
    const crowd = people.visible;
    murti.visible = people.visible = false;
    const tone = renderer.toneMapping;
    renderer.toneMapping = THREE.NoToneMapping;
    eye.update(renderer, scene);
    renderer.toneMapping = tone;
    for (const { l, was } of bright) l.intensity = was;
    murti.visible = mirrored = true;
    people.visible = crowd;
    polished.envMap = mirror.texture;
    polished.needsUpdate = true;
    murti.traverse((m) => {
      if (m instanceof THREE.Mesh && m.material instanceof THREE.MeshMatcapMaterial) m.material = polished;
    });
  };
  let complete = false;
  Promise.allSettled([murti.userData.ready as Promise<void>, loadStoneFigures()]).then(() => (complete = true));
  const glass = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, roughness: 0.03, side: THREE.DoubleSide, depthWrite: false });
  add(new THREE.CylinderGeometry(0.185, 0.185, 0.25, 40, 1, true), glass, 0, 1.0).renderOrder = 2;
  add(torus(0.185, 0.0035, 1.125, 40), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, roughness: 0.05 })).renderOrder = 2;
  // The pale rose in His right hand
  roses.push({ x: -0.022, y: 0.905 + 0.605, z: 0.104, scale: 0.55, color: 0xf3cfd0 });

  // ---- the lit picture behind, on its table of flowers ----
  const Z = -5.95;
  const cloth = tinted(new THREE.BoxGeometry(1.62, 1.26, 0.56).translate(0, 0.63, Z), 0x7c1526);
  add(mergeTinted([cloth, tinted(new THREE.BoxGeometry(1.72, 0.09, 0.66).translate(0, 1.28, Z), 0xc79a4a), tinted(new THREE.BoxGeometry(2.5, 0.12, 0.9).translate(0, 0.06, Z), WHITE)]), painted);
  const border = tiled(latticeArt("#fff9e6", "#e7c36a", "#fffdf2", "#c48f2f"), 5, 5);
  const frame = new THREE.Shape();
  const [fw, fh] = [0.86, 1.62];
  frame.moveTo(-fw, 0);
  frame.lineTo(-fw, fh);
  frame.bezierCurveTo(-fw * 0.7, fh, -fw * 0.62, fh + 0.2, -fw * 0.34, fh + 0.2);
  frame.bezierCurveTo(-fw * 0.2, fh + 0.36, fw * 0.2, fh + 0.36, fw * 0.34, fh + 0.2);
  frame.bezierCurveTo(fw * 0.62, fh + 0.2, fw * 0.7, fh, fw, fh);
  frame.lineTo(fw, 0);
  add(new THREE.ExtrudeGeometry(frame, { depth: 0.08, bevelEnabled: false, curveSegments: 14 }), [glow(border, 0xfff6de), glow(null, 0xffe9b0)], 0, 1.32, Z - 0.14);
  border.repeat.set(4, 4);
  const beige = carved(tiled(laceArt(), 1, 1.6), 1.6, { emissive: 0x8a7458, emissiveIntensity: 0.5 });
  add(new THREE.PlaneGeometry(1.34, 1.5), beige, 0, 2.08, Z - 0.05);
  const purple = glow(tiled(latticeArt("#5b3f7c", "#7d5da0", "#d9ac4c", "#8a6420"), 2.4, 3), 0xd8d0d8);
  const arch = new THREE.Shape();
  arch.moveTo(-0.5, 0);
  arch.lineTo(-0.5, 1.2);
  arch.lineTo(-0.36, 1.22);
  arch.bezierCurveTo(-0.24, 1.36, 0.24, 1.36, 0.36, 1.22);
  arch.lineTo(0.5, 1.2);
  arch.lineTo(0.5, 0);
  const archGeo = new THREE.ShapeGeometry(arch, 14);
  const [ap, auv] = [archGeo.getAttribute("position"), archGeo.getAttribute("uv")];
  for (let i = 0; i < ap.count; i++) auv.setXY(i, ap.getX(i) + 0.5, ap.getY(i) / 1.3);
  add(archGeo, purple, 0, 1.36, Z - 0.03);
  goldParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arch.getPoints(12).map((p) => new THREE.Vector3(p.x, p.y + 1.36, Z - 0.02)), false, "catmullrom", 0.1), 90, 0.02, 6));
  goldParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(frame.getPoints(12).map((p) => new THREE.Vector3(p.x, p.y + 1.32, Z - 0.05)), false, "catmullrom", 0.1), 110, 0.022, 6));
  new THREE.TextureLoader().load("/images/murti/mahant-swami.webp", (t) => {
    if (gone) return t.dispose();
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    const lit = glow(t);
    add(new THREE.PlaneGeometry(0.96, 1.012), lit, 0, 1.36 + 0.55, Z - 0.012);
    // Lit from behind its frame, so a little brighter than the photograph
    lit.color.setScalar(1.35);
  });
  // Garlands: thick columns of red and white roses on both sides, joined by an arch
  const garland = (x: number, y: number, z: number, red: boolean, scale: number) => roses.push({ x, y, z, rotY: rand() * TAU, scale: scale * (0.9 + rand() * 0.2), color: red ? [0xb0122e, 0x8f0d24][Math.floor(rand() * 2)] : 0xf6efe0 });
  const across = light ? 4 : 5;
  for (const s of [-1, 1]) {
    for (let row = 0; row < 25; row++) for (let k = 0; k < across; k++) for (const col of [0, 1]) {
      const a = (k / across) * Math.PI - Math.PI / 2 + (row % 2) * 0.3;
      garland(s * (1.03 + col * 0.2) + Math.sin(a) * 0.085, 0.42 + row * 0.108, Z + 0.1 + Math.cos(a) * 0.085, (row + col) % 2 === 0, 1.12);
    }
    for (const col of [0, 1]) for (let k = 0; k < 4; k++) garland(s * (1.03 + col * 0.2), 0.36 - k * 0.05, Z + 0.14, false, 0.5 - k * 0.07);
  }
  for (let i = 0; i <= 34; i++) {
    const t = i / 34;
    const x = (t - 0.5) * 2.3;
    const y = 2.98 + Math.sin(t * Math.PI) * 0.42;
    for (let k = 0; k < 3; k++) garland(x, y + (k - 1) * 0.07, Z + 0.1 + (k === 1 ? 0.05 : 0), (i + k) % 3 !== 0, 1.05);
  }
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU;
    roses.push({ x: Math.cos(a) * 0.2 * (i % 2 ? 1 : 0.5), y: 3.44 + Math.sin(a) * 0.14 * (i % 2 ? 1 : 0.5), z: Z + 0.18, scale: 1, color: [0xe8641c, 0xc42a3a, 0x3f7f3a][i % 3] });
  }
  // White strings and red roses over the front of the table
  for (let i = 0; i < 17; i++) {
    const x = -0.76 + i * 0.095;
    const red = i % 4 === 2;
    for (let k = 0; k < 9; k++) garland(x, 1.12 - k * 0.07, Z + 0.31, k === 8 || (red && k < 2), k === 8 ? 0.62 : 0.4);
  }
  for (let i = 0; i < 20; i++) garland(-0.78 + i * 0.082, 1.2, Z + 0.33, i % 3 !== 0, 0.72);
  for (let i = 0; i < 26; i++) roses.push({ x: -0.6 + i * 0.048, y: 1.36 + (i % 2) * 0.02, z: Z + 0.1 + (i % 3) * 0.05, rotY: i, scale: 0.62, color: [0xb0122e, 0xd12a78, 0xf0c02c, 0xb0122e][i % 4] });
  many(rose, new THREE.MeshStandardMaterial({ roughness: 0.75, emissive: 0x2a0c0c, emissiveIntensity: 0.4 }), roses);
  // Brass lamps burning at the foot of the garlands
  const stand = new THREE.LatheGeometry([[0.1, 0], [0.1, 0.03], [0.03, 0.06], [0.02, 0.2], [0.04, 0.26], [0.02, 0.32], [0.02, 0.62], [0.09, 0.66], [0.1, 0.69], [0.02, 0.68], [0.001, 0.8]].map(([r, y]) => new THREE.Vector2(r, y)), 16);
  const flames: Placement3D[] = [];
  for (const s of [-1, 1]) {
    goldParts.push(stand.clone().translate(s * 1.0, 0, -4.7));
    flames.push(...spots(5, 0.085, 0.725).map((p) => ({ ...p, x: p.x + s, z: p.z - 4.7 })));
  }
  many(ball(0.012, 0.026, 0.012), glow(null, 0xffd060), flames);
  add(mergeTinted(goldParts.map((g) => tinted(g, SHINE))), shine);

  // ---- devotees: some pour water at the bowl, the others walk round Him, keeping Him on their right ----
  const people = new THREE.Group();
  people.visible = false;
  scene.add(people);
  const spot = (figure: THREE.Object3D) => {
    const under = new THREE.Mesh(shade, shadeMat);
    under.scale.setScalar(0.42);
    under.position.y = 0.016;
    figure.add(under);
  };
  const lota = turned([[0.001, 0, 0xd9a441], [0.03, 0.002, 0xd9a441], [0.052, 0.03, 0xf0c765], [0.056, 0.055, 0xf0c765], [0.036, 0.085, 0xd9a441], [0.034, 0.1, 0xf0c765], [0.046, 0.112, 0xf0c765], [0.03, 0.108, 0x8a6420], [0.001, 0.09, 0x6b4a18]], 18);
  const lotaGeo = mergeTinted(lota);
  const brass = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.28, emissive: 0x5a3a10, emissiveIntensity: 0.5 });
  const water = new THREE.MeshStandardMaterial({ color: 0xe6f6ff, transparent: true, opacity: 0.72, roughness: 0.05, emissive: 0x9fc4d6, emissiveIntensity: 0.35, depthWrite: false });
  /** Water falling from the spout to the bowl: one unit forward and one down, bent like a real stream */
  const fall = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0], [0.42, -0.06], [0.76, -0.32], [0.93, -0.66], [1, -1]].map(([z, y]) => new THREE.Vector3(0, y, z))), 14, 0.0075, 6);
  const pourers: Array<{ rig: DevoteeRig3D; pot: THREE.Mesh; stream: THREE.Mesh; phase: number }> = [];
  // Men on the left of the bowl, women on the right
  const atBowl: Array<[DevoteeRole, number]> = light ? [["man", -1.75], ["woman", 1.75]] : [["man", -1.35], ["man", -2.2], ["woman", 1.35], ["woman", 2.2]];
  atBowl.forEach(([role, a], i) => {
    const rig = createDevoteeFigure3D(role, "walk", 60 + i * 3);
    const figure = rig.group;
    figure.position.set(Math.sin(a) * 1.12, 0, Math.cos(a) * 1.12);
    figure.rotation.y = a + Math.PI;
    figure.scale.setScalar(0.97);
    const pot = new THREE.Mesh(lotaGeo, brass);
    const stream = new THREE.Mesh(fall, water);
    stream.renderOrder = 3;
    figure.add(pot, stream);
    spot(figure);
    people.add(figure);
    pourers.push({ rig, pot, stream, phase: i * 2.3 });
  });
  const WAY = 2.75; // radius of the pradakshina
  const round: Array<[DevoteeRole, number]> = light
    ? [["man", 0], ["boy", 0.55], ["man", 1.2], ["woman", 3.1], ["girl", 3.65], ["woman", 4.3]]
    : [["man", 0], ["boy", 0.42], ["man", 0.95], ["man", 1.55], ["man", 2.05], ["woman", 3.1], ["girl", 3.5], ["woman", 4.0], ["woman", 4.6], ["woman", 5.1]];
  const walkers = round.map(([role, a], i) => {
    const rig = createDevoteeFigure3D(role, "walk", 20 + i * 5);
    spot(rig.group);
    people.add(rig.group);
    return { rig, a, r: WAY + ((i * 7) % 3) * 0.12 };
  });
  const movePeople = (tSec: number, eye: THREE.Vector3) => {
    for (const { rig, a, r } of walkers) {
      const turn = a - (tSec * 0.62) / WAY; // a slow, steady walk
      rig.group.position.set(Math.sin(turn) * r, 0, Math.cos(turn) * r);
      rig.group.rotation.y = Math.atan2(-Math.cos(turn), Math.sin(turn)) + 0.12;
      applyWalkPose(rig, Math.sin(tSec * 3.1 + a * 5) * 0.3);
      // Palms together while walking
      for (const [arm, elbow, s] of [[rig.leftArm, rig.leftElbow, 1], [rig.rightArm, rig.rightElbow, -1]] as const) {
        arm.rotation.set(0.1, s * -0.6, s * -0.4);
        elbow?.rotation.set(-2.05, s * 0.6, 0);
      }
      // Never right in front of the lens
      rig.group.visible = Math.hypot(rig.group.position.x - eye.x, rig.group.position.z - eye.z) > 1.05;
    }
    for (const { rig, pot, stream, phase } of pourers) {
      // Lift, tip and pour, then lower again
      const t = (tSec * 0.42 + phase) % TAU;
      const pour = THREE.MathUtils.smoothstep(Math.sin(t), -0.1, 0.45);
      for (const [arm, elbow, s] of [[rig.leftArm, rig.leftElbow, 1], [rig.rightArm, rig.rightElbow, -1]] as const) {
        arm.rotation.set(-0.7 - pour * 0.06, 0, s * -0.4);
        elbow?.rotation.set(-1.2, 0, 0);
      }
      rig.head.rotation.x = 0.2;
      pot.position.set(0, 1.19 + pour * 0.05, 0.47);
      pot.rotation.x = pour * 1.25;
      stream.visible = pour > 0.55;
      stream.position.set(0, pot.position.y + 0.02, 0.57);
      stream.scale.set(1, pot.position.y + 0.02 - 0.9, 0.16);
    }
  };

  // ---- the visitor's view ----
  const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 40);
  const controls = new OrbitControls(camera, o.dom);
  controls.enabled = false;
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 0.9;
  controls.maxDistance = 5.4;
  controls.minPolarAngle = Math.PI * 0.3;
  controls.maxPolarAngle = Math.PI * 0.62;
  const from = new THREE.Vector3();
  const look = new THREE.Vector3();
  let inside = false;
  let touched = false;
  let since = 0;
  const touch = () => (touched = inside);
  o.dom.addEventListener("pointerdown", touch);
  o.dom.addEventListener("wheel", touch, { passive: true });
  /** Far enough back for the whole bowl and the garlands, on narrow screens too */
  const seat = () => (people.visible ? THREE.MathUtils.clamp(4.6 / Math.min(1, camera.aspect * 1.7), 4.6, 5.4) : THREE.MathUtils.clamp(3.1 / Math.min(1, camera.aspect * 1.55), 3.1, 4.5));
  return {
    setPeople: (on) => (people.visible = on),
    resize: (w, h) => fitRoomCamera(camera, w, h),
    render: (renderer, tSec, free) => {
      if (!inside) [inside, touched, since] = [true, false, tSec];
      const t = tSec - since;
      const mix = THREE.MathUtils.lerp;
      // The view moves by itself until the visitor takes hold of it
      if (free && touched) {
        if (!controls.enabled) controls.target.set(0, 1.4, 0);
        controls.enabled = true;
        controls.update();
        camera.position.y = THREE.MathUtils.clamp(camera.position.y, 0.5, 3.3);
      } else {
        controls.enabled = false;
        // In from the door under the great ceiling, up to the bowl, then a slow step to either side and closer
        const k = THREE.MathUtils.smootherstep(t, 0.4, 8.5);
        const later = Math.max(0, t - 9);
        const near = 0.5 - 0.5 * Math.cos(later * 0.16);
        const a = Math.sin(later * 0.11) * 0.34;
        // With devotees in the hall it stays outside their round and looks over their heads
        const full = people.visible;
        const back = full ? seat() - near * 0.35 : mix(seat(), 2.15, near * 0.75);
        from.set(Math.sin(a) * back, full ? 2.75 : mix(1.98, 1.8, near), Math.cos(a) * back);
        camera.position.set(mix(0, from.x, k), mix(1.75, from.y, k), mix(7.2, from.z, k));
        look.set(0, mix(3.3, mix(1.42, 1.36, near), THREE.MathUtils.smootherstep(t, 1.6, 8)), mix(-4, 0, k));
        camera.lookAt(look);
      }
      if (complete && !mirrored) takeMirror(renderer);
      if (people.visible) movePeople(tSec, camera.position);
      renderer.render(scene, camera);
    },
    leave: () => {
      inside = false;
      controls.enabled = false;
    },
    dispose: () => {
      gone = true;
      o.dom.removeEventListener("pointerdown", touch);
      o.dom.removeEventListener("wheel", touch);
      controls.dispose();
      mirror.dispose();
      disposeRoom(scene);
    },
  };
}

/** The same figure all in gold, keeping the shade of its folds. */
function paintedGold(figure: THREE.BufferGeometry): THREE.BufferGeometry {
  const geo = figure.clone();
  const c = geo.getAttribute("color");
  for (let i = 0; i < c.count; i++) {
    const s = Math.min(1, 0.55 + Math.max(c.getX(i), c.getY(i)));
    c.setXYZ(i, s, s, s);
  }
  return geo;
}

/** A small full rose: petals round a tight heart. */
function roseShape(light: boolean): THREE.BufferGeometry {
  const parts = [new THREE.SphereGeometry(0.034, 6, 5)];
  const rows = light ? [[5, 0.038, 0.5]] : [[4, 0.026, 0.25], [6, 0.044, 0.75]];
  for (const [count, r, tilt] of rows) {
    for (let i = 0; i < count; i++) {
      parts.push(new THREE.SphereGeometry(0.034, 6, 4).scale(1, 0.9, 0.4).rotateX(-tilt).translate(0, 0.004, r).rotateY((i / count) * TAU + tilt));
    }
  }
  return mergeTinted(parts.map((p) => {
    const g = tinted(p, 0xffffff);
    g.deleteAttribute("color");
    return g;
  }));
}

/** Two leaves of carved teak: six rows of panels, a ringed boss on each. */
export const woodenDoor = () =>
  paint(512, 1024, (g) => {
    g.fillStyle = "#5e3216";
    g.fillRect(0, 0, 512, 1024);
    for (const leaf of [0, 1]) {
      const x0 = leaf * 256;
      g.fillStyle = "#8a5024";
      g.fillRect(x0 + 6, 8, 244, 1008);
      for (let row = 0; row < 6; row++) for (let col = 0; col < 2; col++) {
        const [x, y, w, h] = [x0 + 22 + col * 110, 26 + row * 165, 100, 148];
        g.fillStyle = "#4a240d";
        g.fillRect(x - 4, y - 4, w + 8, h + 8);
        const lit = g.createLinearGradient(x, y, x + w, y + h);
        lit.addColorStop(0, "#b8743a");
        lit.addColorStop(1, "#7d4519");
        g.fillStyle = lit;
        g.fillRect(x, y, w, h);
        g.strokeStyle = "#d39a58";
        g.lineWidth = 3;
        g.strokeRect(x + 10, y + 10, w - 20, h - 20);
        g.save();
        g.translate(x + w / 2, y + h / 2);
        disc(g, 0, 0, 34, "#5e3216");
        around(g, 10, () => {
          petalPath(g, 8, 32, 7);
          g.fillStyle = "#cf9350";
          g.fill();
        });
        disc(g, 0, 0, 12, "#e0ab67");
        disc(g, 2, 3, 7, "#7d4519");
        g.restore();
      }
    }
    g.fillStyle = "#2c1406";
    g.fillRect(253, 0, 6, 1024);
    for (const x of [236, 276]) {
      g.fillStyle = "#e2c06a";
      g.fillRect(x - 5, 470, 10, 90);
    }
  });
