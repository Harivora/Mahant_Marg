import * as THREE from "three";
import { mergeTinted, tinted } from "./batch3D";
import { seededRandom } from "./environment3D";
import { canvas, normalFromHeight, S, texture } from "./materials3D";

let doorLeaf: { map: THREE.Texture; normalMap: THREE.Texture } | null = null;

/** One leaf of a teak door: carved lotus panels in a frame, with brass bands and studs. */
function teakLeafMaps() {
  if (doorLeaf) return doorLeaf;
  const [cc, color] = canvas();
  const [, height] = canvas();
  const rnd = seededRandom(271);
  color.fillStyle = "#6e3a1c";
  color.fillRect(0, 0, S, S);
  for (let i = 0; i < 420; i++) {
    const x = rnd() * S;
    color.strokeStyle = rnd() < 0.55 ? `rgba(38,16,6,${0.08 + rnd() * 0.2})` : `rgba(190,120,66,${0.06 + rnd() * 0.12})`;
    color.lineWidth = 0.6 + rnd() * 1.8;
    color.beginPath();
    color.moveTo(x, 0);
    color.bezierCurveTo(x + rnd() * 12 - 6, S * 0.3, x + rnd() * 12 - 6, S * 0.7, x + rnd() * 6 - 3, S);
    color.stroke();
  }
  height.fillStyle = "#808080";
  height.fillRect(0, 0, S, S);

  const cols = 2;
  const rows = 4;
  const edge = 34;
  const gap = 26;
  const w = (S - edge * 2 - gap * (cols - 1)) / cols;
  const h = (S - edge * 2 - gap * (rows - 1)) / rows;
  const petal = (g: CanvasRenderingContext2D, x: number, y: number, turn: number, len: number, wide: number) => {
    g.save();
    g.translate(x, y);
    g.scale(1.35, 0.62); // the leaf is about twice as tall as it is wide, so the picture is squeezed to suit
    g.rotate(turn);
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(len * 0.5, -wide, len, 0);
    g.quadraticCurveTo(len * 0.5, wide, 0, 0);
    g.fill();
    g.stroke();
    g.restore();
  };
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = edge + c * (w + gap);
      const y = edge + r * (h + gap);
      color.fillStyle = "rgba(28,11,4,0.5)";
      color.fillRect(x, y, w, h);
      color.fillStyle = "#7d4422";
      color.fillRect(x + 11, y + 7, w - 22, h - 14);
      height.fillStyle = "#303030";
      height.fillRect(x, y, w, h);
      height.fillStyle = "#8a8a8a";
      height.fillRect(x + 11, y + 7, w - 22, h - 14);
      const [mx, my] = [x + w / 2, y + h / 2];
      color.strokeStyle = "rgba(34,13,4,0.75)";
      color.lineWidth = 2;
      height.strokeStyle = "#3a3a3a";
      height.lineWidth = 3;
      for (const [n, len, wide, tone, up] of [[8, 58, 17, "#8f5129", "#b4b4b4"], [8, 36, 12, "#a5622f", "#e2e2e2"]] as const) {
        for (let k = 0; k < n; k++) {
          const turn = ((k + (len < 50 ? 0.5 : 0)) / n) * Math.PI * 2;
          color.fillStyle = tone;
          petal(color, mx, my, turn, len, wide);
          height.fillStyle = up;
          petal(height, mx, my, turn, len, wide);
        }
      }
    }
  }
  const stud = (x: number, y: number, rx: number, ry: number) => {
    const shine = color.createRadialGradient(x - rx * 0.3, y - ry * 0.4, 1, x, y, rx);
    shine.addColorStop(0, "#fff0b8");
    shine.addColorStop(0.5, "#d9a336");
    shine.addColorStop(1, "#7a4f12");
    color.fillStyle = shine;
    height.fillStyle = "#ffffff";
    for (const g of [color, height]) {
      g.beginPath();
      g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      g.fill();
    }
  };
  // Brass bands across the rails, a stud at each crossing
  for (let r = 1; r < rows; r++) {
    const y = edge + r * (h + gap) - gap / 2;
    color.fillStyle = "#b98327";
    color.fillRect(0, y - 6, S, 12);
    color.fillStyle = "rgba(255,232,160,0.55)";
    color.fillRect(0, y - 5, S, 3);
    height.fillStyle = "#c0c0c0";
    height.fillRect(0, y - 6, S, 12);
    for (let k = 0; k < 7; k++) stud(18 + (k * (S - 36)) / 6, y, 12, 6.5);
  }
  for (const y of [15, S - 15]) for (let k = 0; k < 7; k++) stud(18 + (k * (S - 36)) / 6, y, 12, 6.5);
  doorLeaf = { map: texture(cc, true, true), normalMap: normalFromHeight(height, 2.6, true) };
  return doorLeaf;
}

export const teakLeafMaterial = () => new THREE.MeshStandardMaterial({ ...teakLeafMaps(), roughness: 0.5, metalness: 0.08 });

/** A window seen from outside: curtains drawn to the sides of a dim room, with the sky in the glass. */
export function windowMaterial(isEvening: boolean): THREE.MeshStandardMaterial {
  const [cc, g] = canvas();
  const room = g.createLinearGradient(0, 0, 0, S);
  room.addColorStop(0, isEvening ? "#ffd98a" : "#33424d");
  room.addColorStop(1, isEvening ? "#e59a3c" : "#151b20");
  g.fillStyle = room;
  g.fillRect(0, 0, S, S);
  const folds = 7;
  for (const side of [0, 1]) {
    for (let k = 0; k < folds; k++) {
      const top = (k / folds) * S * 0.36;
      const next = ((k + 1) / folds) * S * 0.36;
      const shade = g.createLinearGradient(side ? S - next : top, 0, side ? S - top : next, 0);
      const [lit, dim] = isEvening ? ["#ffe9b8", "#d99a4a"] : ["#d8cbb2", "#7d705c"];
      shade.addColorStop(0, dim);
      shade.addColorStop(0.5, lit);
      shade.addColorStop(1, dim);
      g.fillStyle = shade;
      // gathered at two thirds of the way down, falling straight below the tie
      const x = (v: number, squeeze: number) => (side ? S - v * squeeze : v * squeeze);
      g.beginPath();
      g.moveTo(x(top, 1), 0);
      g.lineTo(x(next, 1) + (side ? -1 : 1), 0);
      g.quadraticCurveTo(x(next, 0.95), S * 0.4, x(next, 0.45), S * 0.64);
      g.lineTo(x(next, 0.62), S);
      g.lineTo(x(top, 0.62), S);
      g.lineTo(x(top, 0.45), S * 0.64);
      g.quadraticCurveTo(x(top, 0.95), S * 0.4, x(top, 1), 0);
      g.fill();
    }
    g.fillStyle = isEvening ? "#b5651d" : "#7c2d2d";
    g.fillRect(side ? S - S * 0.17 : 0, S * 0.625, S * 0.17, 13);
  }
  if (!isEvening) {
    const sky = g.createLinearGradient(0, 0, S * 0.8, S);
    sky.addColorStop(0, "rgba(168,205,235,0.62)");
    sky.addColorStop(0.42, "rgba(168,205,235,0.2)");
    sky.addColorStop(0.43, "rgba(200,225,245,0.42)");
    sky.addColorStop(0.56, "rgba(200,225,245,0.3)");
    sky.addColorStop(0.57, "rgba(150,190,220,0.08)");
    sky.addColorStop(1, "rgba(150,190,220,0)");
    g.fillStyle = sky;
    g.fillRect(0, 0, S, S);
  }
  const map = texture(cc, true);
  return isEvening
    ? new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffc56a, emissiveIntensity: 1.1, roughness: 0.4 })
    : new THREE.MeshStandardMaterial({ map, roughness: 0.22, metalness: 0, envMapIntensity: 0.8 });
}

/** A ruffled marigold head. */
export function marigold(r: number, color: number, x: number, y: number, z: number, turn = 0): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(r, 1);
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    // the same corner is pushed the same way in every triangle, so the flower stays closed
    const k = 1 + 0.16 * Math.sin(p.getX(i) * (47 / r) * 0.1 + p.getY(i) * (31 / r) * 0.1 + p.getZ(i) * (59 / r) * 0.1);
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.86, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return tinted(g.rotateY(turn).translate(x, y, z), color);
}

const garlandMat = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });

/** A festive toran: marigolds strung close together, mango leaves below and short tassels. */
export function marigoldToran(width: number, y: number, z: number): THREE.Group {
  const parts: THREE.BufferGeometry[] = [];
  const swags = Math.max(1, Math.round(width / 3.2));
  const span = width / swags;
  const r = 0.115;
  for (let s = 0; s < swags; s++) {
    const n = Math.round(span / (r * 1.45));
    for (let i = 0; i <= n; i++) {
      if (s && !i) continue;
      const t = i / n;
      const x = -width / 2 + (s + t) * span;
      const drop = -Math.sin(t * Math.PI) * 0.42;
      parts.push(marigold(r, Math.floor(i / 3) % 3 === 2 ? 0xfacc15 : 0xf26a0c, x, y + drop, z, i));
      if (i % 2 === 1) {
        const leaf = new THREE.ConeGeometry(0.075, 0.36, 4, 1, true).scale(1, 1, 0.22).rotateX(Math.PI);
        parts.push(tinted(leaf.rotateZ(((i % 4) - 2) * 0.09).translate(x, y + drop - 0.26, z), i % 4 === 1 ? 0x2f6d2c : 0x3f8336));
      }
    }
  }
  for (let s = 0; s <= swags; s++) {
    const x = -width / 2 + s * span;
    for (let k = 1; k <= 5; k++) parts.push(marigold(k === 5 ? 0.13 : 0.085, k % 2 ? 0xfacc15 : 0xf26a0c, x, y - k * 0.16, z, k));
  }
  const g = new THREE.Group();
  g.add(new THREE.Mesh(mergeTinted(parts), garlandMat()));
  return g;
}
