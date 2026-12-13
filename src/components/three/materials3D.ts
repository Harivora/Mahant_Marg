import * as THREE from "three";
import { seededRandom } from "./environment3D";

/** World units covered by one repeat of the surface textures. */
const TILE = 4;
const S = 512;

function canvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  return [c, c.getContext("2d", { willReadFrequently: true })!];
}

function texture(c: HTMLCanvasElement, isColor: boolean): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (isColor) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Tileable normal map from a grayscale height canvas. */
function normalFromHeight(height: CanvasRenderingContext2D, strength: number): THREE.CanvasTexture {
  const src = height.getImageData(0, 0, S, S).data;
  const [c, g] = canvas();
  const out = g.createImageData(S, S);
  const h = (x: number, y: number) => src[(((y + S) % S) * S + ((x + S) % S)) * 4] / 255;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const nx = (h(x - 1, y) - h(x + 1, y)) * strength;
      const ny = (h(x, y + 1) - h(x, y - 1)) * strength;
      const len = Math.hypot(nx, ny, 1);
      const i = (y * S + x) * 4;
      out.data[i] = (nx / len) * 127.5 + 127.5;
      out.data[i + 1] = (ny / len) * 127.5 + 127.5;
      out.data[i + 2] = (1 / len) * 127.5 + 127.5;
      out.data[i + 3] = 255;
    }
  }
  g.putImageData(out, 0, 0);
  return texture(c, false);
}

/** Coursed sandstone blocks with a carved band. Colour is near white so the material colour tints it. */
export function createStoneMaps() {
  const [cc, color] = canvas();
  const [, height] = canvas();
  const rnd = seededRandom(31);
  color.fillStyle = "#b9b2aa";
  color.fillRect(0, 0, S, S);
  height.fillStyle = "#202020";
  height.fillRect(0, 0, S, S);
  const rows = 8;
  const rh = S / rows;
  for (let r = 0; r < rows; r++) {
    const carved = r % 4 === 3;
    const bw = carved ? S / 16 : S / 4;
    const offset = carved ? 0 : (r % 2) * (bw / 2);
    for (let x = -bw; x < S + bw; x += bw) {
      // Keyed to the wrapped column so the block cut by the edge matches on both sides
      const col = Math.round((((x + S) % S) / bw) * 7);
      const tone = 222 + seededRandom(r * 97 + col)() * 30;
      const bx = x + offset + 2;
      const by = r * rh + 2;
      color.fillStyle = `rgb(${tone},${tone - 4},${tone - 10})`;
      color.fillRect(bx, by, bw - 4, rh - 4);
      height.fillStyle = "#b0b0b0";
      height.fillRect(bx, by, bw - 4, rh - 4);
      if (carved) {
        for (const [radius, level] of [[0.4, "#f0f0f0"], [0.26, "#606060"], [0.12, "#e0e0e0"]] as const) {
          height.fillStyle = level;
          height.beginPath();
          height.ellipse(bx + bw / 2 - 2, by + rh / 2 - 2, bw * radius, rh * radius, 0, 0, Math.PI * 2);
          height.fill();
        }
      }
    }
  }
  // Stone grain
  for (let i = 0; i < 9000; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const d = 1 + rnd() * 2;
    color.fillStyle = rnd() < 0.5 ? "rgba(90,60,40,0.14)" : "rgba(255,250,240,0.16)";
    color.fillRect(x, y, d, d);
    height.fillStyle = rnd() < 0.5 ? "rgba(0,0,0,0.18)" : "rgba(255,255,255,0.14)";
    height.fillRect(x, y, d, d);
  }
  return { map: texture(cc, true), normalMap: normalFromHeight(height, 3) };
}

/** Polished marble with soft grey veins. */
export function createMarbleMap(): THREE.CanvasTexture {
  const [c, g] = canvas();
  const rnd = seededRandom(47);
  g.fillStyle = "#f6f3ee";
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 26; i++) {
    let x = rnd() * S;
    let y = rnd() * S;
    const pts: [number, number][] = [[x, y]];
    for (let k = 0; k < 14; k++) {
      x += 8 + rnd() * 26;
      y += (rnd() - 0.45) * 34;
      pts.push([x, y]);
    }
    g.strokeStyle = `rgba(120,118,125,${0.08 + rnd() * 0.16})`;
    g.lineWidth = 0.6 + rnd() * 2.2;
    for (const ox of [-S, 0]) {
      for (const oy of [-S, 0, S]) {
        g.beginPath();
        pts.forEach(([px, py], k) => (k ? g.lineTo(px + ox, py + oy) : g.moveTo(px + ox, py + oy)));
        g.stroke();
      }
    }
  }
  return texture(c, true);
}

/**
 * Give every box that uses one of these materials world-scaled UVs, so a stone block
 * is the same size on a small plinth and on a long wall.
 */
export function applyWorldScaleUVs(root: THREE.Object3D, materials: THREE.Material[]) {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !(o.geometry instanceof THREE.BoxGeometry)) return;
    if (!materials.includes(o.material as THREE.Material)) return;
    const { width, height, depth } = o.geometry.parameters;
    const geo = o.geometry.clone();
    const uv = geo.getAttribute("uv") as THREE.BufferAttribute;
    const normal = geo.getAttribute("normal") as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) {
      const [w, h] =
        Math.abs(normal.getX(i)) > 0.5 ? [depth, height] : Math.abs(normal.getY(i)) > 0.5 ? [width, depth] : [width, height];
      uv.setXY(i, (uv.getX(i) * w * o.scale.x) / TILE, (uv.getY(i) * h * o.scale.y) / TILE);
    }
    o.geometry = geo;
  });
}
