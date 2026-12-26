import * as THREE from "three";
import { canvasTexture } from "./textureStore";

/**
 * Paved stone path for Swamishri's golf car, following the campus loop at the curve's own height.
 */

export interface CartPathOptions {
  width: number;
  isEvening: boolean;
  /** Paved mouth from a gate to the path: the gate's place and direction, and how far it reaches inward */
  spur?: { x: number; z: number; rotY: number; from: number; to: number; width: number };
}

function createPaverTexture(isEvening: boolean): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  const sharp = 4;
  canvas.width = canvas.height = size * sharp;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(sharp, sharp);
  const mortar = isEvening ? "#3a3036" : "#9c8a74";
  const tones = isEvening
    ? ["#6b5a5c", "#716062", "#665557", "#77666a"]
    : ["#d9c2a0", "#d2b994", "#e0caa8", "#cdb38c"];
  ctx.fillStyle = mortar;
  ctx.fillRect(0, 0, size, size);
  const rows = 8;
  const rowH = size / rows;
  const brickW = size / 4;
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : brickW / 2;
    for (let c = -1; c <= 4; c++) {
      const x = c * brickW + offset;
      ctx.fillStyle = tones[Math.floor(rnd() * tones.length)];
      ctx.fillRect(x + 2, r * rowH + 2, brickW - 4, rowH - 4);
    }
  }
  // fine grain
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rnd() - 0.5) * 14;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
  const tex = canvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Flat marigold-and-white rangoli used to mark each stop beside the path. */
export function createRangoliTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  const sharp = 4;
  canvas.width = canvas.height = size * sharp;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(sharp, sharp);
  const c = size / 2;
  const ring = (r: number, color: string) => {
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  };
  const petals = (n: number, inner: number, outer: number, w: number, color: string, rot = 0) => {
    ctx.fillStyle = color;
    for (let i = 0; i < n; i++) {
      ctx.save();
      ctx.translate(c, c);
      ctx.rotate(rot + (i / n) * Math.PI * 2);
      ctx.beginPath();
      ctx.moveTo(inner, 0);
      ctx.quadraticCurveTo((inner + outer) / 2, w, outer, 0);
      ctx.quadraticCurveTo((inner + outer) / 2, -w, inner, 0);
      ctx.fill();
      ctx.restore();
    }
  };
  ring(126, "#f97316");
  petals(24, 96, 126, 12, "#facc15");
  ring(96, "#fff7ed");
  petals(16, 58, 96, 14, "#ea580c", Math.PI / 16);
  ring(58, "#fde047");
  petals(8, 22, 58, 12, "#dc2626");
  ring(22, "#fff7ed");
  ring(10, "#f59e0b");
  const tex = canvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function buildCartPath3D(curve: THREE.Curve<THREE.Vector3>, opts: CartPathOptions): THREE.Group {
  const group = new THREE.Group();
  const samples = 900;
  const pts: THREE.Vector3[] = [];
  const sides: THREE.Vector3[] = [];
  const along: number[] = [];
  let acc = 0;
  for (let i = 0; i < samples; i++) {
    const u = i / samples;
    const p = curve.getPointAt(u);
    const t = curve.getTangentAt(u);
    const side = new THREE.Vector3(-t.z, 0, t.x).normalize();
    if (i > 0) acc += p.distanceTo(pts[i - 1]);
    pts.push(p);
    sides.push(side);
    along.push(acc);
  }
  const loopLen = acc + pts[samples - 1].distanceTo(pts[0]);

  // Ribbon builder: top strip plus vertical skirts down to the ground on both edges.
  const buildRibbon = (width: number, yOffset: number, withSkirts: boolean, uvScale: number) => {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const cols = withSkirts ? 4 : 2;
    for (let i = 0; i <= samples; i++) {
      const j = i % samples;
      const p = pts[j];
      const s = sides[j];
      const y = p.y + yOffset;
      const v = (i === samples ? loopLen : along[j]) / uvScale;
      const lx = p.x - s.x * (width / 2);
      const lz = p.z - s.z * (width / 2);
      const rx = p.x + s.x * (width / 2);
      const rz = p.z + s.z * (width / 2);
      if (withSkirts) {
        positions.push(lx, -0.02, lz, lx, y, lz, rx, y, rz, rx, -0.02, rz);
        uvs.push(0, v, 0, v, 1, v, 1, v);
      } else {
        positions.push(lx, y, lz, rx, y, rz);
        uvs.push(0, v, 1, v);
      }
      if (i < samples) {
        const a = i * cols;
        const b = (i + 1) * cols;
        for (let c = 0; c < cols - 1; c++) {
          // wound so the top faces the sky; the pavers are single-sided
          indices.push(a + c, a + c + 1, b + c, a + c + 1, b + c + 1, b + c);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  };

  const borderMat = new THREE.MeshStandardMaterial({
    color: opts.isEvening ? 0x3d3236 : 0x8b6f55,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });
  const border = new THREE.Mesh(buildRibbon(opts.width + 0.6, -0.008, true, 4), borderMat);
  border.receiveShadow = true;
  group.add(border);

  const paverMat = new THREE.MeshStandardMaterial({
    map: createPaverTexture(opts.isEvening),
    roughness: 0.82,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const pavers = new THREE.Mesh(buildRibbon(opts.width, 0.004, false, opts.width), paverMat);
  pavers.receiveShadow = true;
  group.add(pavers);

  if (opts.spur) {
    const { x, z, rotY, from, to, width } = opts.spur;
    for (const [mat, grow, y] of [[borderMat, 0.6, 0.098], [paverMat, 0, 0.106]] as const) {
      const geo = new THREE.PlaneGeometry(width + grow, to - from).rotateX(-Math.PI / 2).translate(0, 0, (from + to) / 2);
      const [p, uv] = [geo.getAttribute("position"), geo.getAttribute("uv")];
      for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / opts.width, p.getZ(i) / opts.width);
      const mouth = new THREE.Mesh(geo, mat);
      mouth.position.set(x, y, z);
      mouth.rotation.y = rotY;
      mouth.receiveShadow = true;
      group.add(mouth);
    }
  }

  return group;
}
