import * as THREE from "three";

/**
 * Cloth for the characters: tubes and ribbons with real pleats. Colour is painted per vertex, so a
 * whole outfit (weave, border, fold shadows) still draws as part of one mesh.
 */

/** While true, figures are built plainer: same colours and shapes, no pleats. For distant crowds. */
export const figureDetail = { low: false };

/** One ring of a garment: radius, height and how deep its pleats are there. */
export type ClothRow = [radius: number, y: number, pleat?: number];

export interface ClothPoint {
  /** Angle round the body: 0 = front, +PI/2 = the wearer's left */
  phi: number;
  y: number;
  /** Vertex and ring numbers, for scattering small woven motifs */
  col: number;
  row: number;
}

export interface ClothOptions {
  segments?: number;
  /** Angular range; the default closes the tube with its seam at the back */
  phi0?: number;
  phi1?: number;
  pleats?: number;
  /** Turns pleats diagonal, as in a wrapped cloth (radians per unit of height) */
  twist?: number;
  sx?: number;
  sz?: number;
  color: number | ((p: ClothPoint) => number);
}

const _c = new THREE.Color();

function paint(out: number[], hex: number, light: number) {
  _c.setHex(hex).multiplyScalar(light);
  out.push(_c.r, _c.g, _c.b);
}

/** A draped tube (skirt, kurta, dhoti, wrapped upper cloth). */
export function clothTube(rowsIn: ClothRow[], o: ClothOptions): THREE.BufferGeometry {
  const rows = [...rowsIn].sort((a, b) => a[1] - b[1]);
  const { low } = figureDetail;
  const seg = low ? Math.max(8, Math.round((o.segments ?? 24) / 3)) : o.segments ?? 24;
  const phi0 = o.phi0 ?? -Math.PI;
  const phi1 = o.phi1 ?? Math.PI;
  const closed = phi1 - phi0 > Math.PI * 2 - 1e-3;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  rows.forEach(([r, y, fold = 0], row) => {
    const pleat = low ? 0 : fold;
    for (let j = 0; j <= seg; j++) {
      const phi = phi0 + ((phi1 - phi0) * j) / seg;
      const wave = Math.sin(phi * (o.pleats ?? 0) + y * (o.twist ?? 0));
      const rr = r + wave * pleat;
      pos.push(Math.sin(phi) * rr * (o.sx ?? 1), y, Math.cos(phi) * rr * (o.sz ?? 1));
      const hex = typeof o.color === "number" ? o.color : o.color({ phi, y, col: low ? Math.round((j / seg) * (o.segments ?? 24)) : j, row });
      // Fold valleys sit in shade
      paint(col, hex, 1 - Math.min(0.34, pleat * 22) * (0.5 - wave * 0.5));
    }
  });
  const w = seg + 1;
  for (let i = 0; i < rows.length - 1; i++) {
    for (let j = 0; j < seg; j++) {
      const a = i * w + j;
      idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w);
    }
  }
  const g = finish(pos, col, idx);
  if (closed) {
    // Same normal on both sides of the seam, so no line shows down the back
    const n = g.getAttribute("normal") as THREE.BufferAttribute;
    for (let i = 0; i < rows.length; i++) {
      const a = i * w;
      const b = a + seg;
      const v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
      n.setXYZ(a, v.x, v.y, v.z);
      n.setXYZ(b, v.x, v.y, v.z);
    }
  }
  return g;
}

export interface RibbonOptions {
  /** Half width at each path point */
  half: number[];
  steps?: number;
  across?: number;
  pleats?: number;
  pleat?: number;
  /** `u` runs -1..1 across the cloth, `t` 0..1 along it */
  color: number | ((u: number, t: number) => number);
}

/**
 * A length of cloth laid along a path (pallu, dupatta, khes, a sant's upper cloth). `path` gives
 * points and the outward direction of the body there. Both faces are built, since ends hang free.
 */
export function clothRibbon(path: Array<{ p: THREE.Vector3; out: THREE.Vector3 }>, o: RibbonOptions): THREE.BufferGeometry {
  const { low } = figureDetail;
  const steps = low ? 9 : o.steps ?? 22;
  const across = low ? 2 : o.across ?? 8;
  const curve = new THREE.CatmullRomCurve3(path.map((q) => q.p));
  const outs = new THREE.CatmullRomCurve3(path.map((q) => q.out));
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const w = across + 1;
  const front = (steps + 1) * w;
  const side = new THREE.Vector3();
  for (const face of [0, 1]) {
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const c = curve.getPoint(t);
      const out = outs.getPoint(t).normalize();
      side.crossVectors(out, curve.getTangent(t)).normalize();
      const f = t * (o.half.length - 1);
      const k = Math.min(o.half.length - 2, Math.floor(f));
      const half = THREE.MathUtils.lerp(o.half[k], o.half[k + 1], f - k);
      for (let j = 0; j <= across; j++) {
        const u = (j / across) * 2 - 1;
        const wave = low ? 0 : Math.sin(u * Math.PI * (o.pleats ?? 3));
        const lift = wave * (o.pleat ?? 0.006) - face * 0.005;
        pos.push(c.x + side.x * u * half + out.x * lift, c.y + side.y * u * half + out.y * lift, c.z + side.z * u * half + out.z * lift);
        const hex = typeof o.color === "number" ? o.color : o.color(u, t);
        paint(col, hex, (face ? 0.8 : 1) * (0.88 + wave * 0.12));
      }
    }
    for (let i = 0; i < steps; i++) {
      for (let j = 0; j < across; j++) {
        const a = face * front + i * w + j;
        if (face === 0) idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
        else idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w);
      }
    }
  }
  return finish(pos, col, idx);
}

/** Path point on an oval body: angle, height and distance from the centre. */
export function onBody(phi: number, y: number, r: number, sz = 0.78): { p: THREE.Vector3; out: THREE.Vector3 } {
  return {
    p: new THREE.Vector3(Math.sin(phi) * r, y, Math.cos(phi) * r * sz),
    out: new THREE.Vector3(Math.sin(phi) * sz, 0, Math.cos(phi)).normalize(),
  };
}

function finish(pos: number[], col: number[], idx: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
