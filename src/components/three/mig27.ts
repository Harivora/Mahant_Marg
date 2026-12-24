import * as THREE from "three";
import { tinted } from "./batch3D";

const GREY = 0x9a9fa2;
const LIGHT = 0xb4b8b9;
const DARK = 0x54585b;
const TYRE = 0x1b1c1e;

/** Skin stretched over rounded sections: x, half width, half height, height of the centre. */
function loft(sections: Array<[number, number, number, number]>, z = 0, square = 2.4): THREE.BufferGeometry {
  const around = 20;
  const pos: number[] = [];
  const index: number[] = [];
  sections.forEach(([x, w, h, y]) => {
    for (let i = 0; i < around; i++) {
      const a = (i / around) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      pos.push(x, y + Math.sign(s) * Math.abs(s) ** (2 / square) * h, z + Math.sign(c) * Math.abs(c) ** (2 / square) * w);
    }
  });
  for (let r = 0; r + 1 < sections.length; r++) {
    for (let i = 0; i < around; i++) {
      const a = r * around + i;
      const b = r * around + ((i + 1) % around);
      index.push(a, a + around, b, b, a + around, b + around);
    }
  }
  for (const r of [0, sections.length - 1]) {
    const [x, , , y] = sections[r];
    const mid = pos.length / 3;
    pos.push(x, y, z);
    for (let i = 0; i < around; i++) {
      const a = r * around + i;
      const b = r * around + ((i + 1) % around);
      index.push(...(r ? [mid, b, a] : [mid, a, b]));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  // sections run nose to tail, so the skin faces outward only when wound this way
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Flat plate from an outline, `thick` metres deep and centred on its own plane. */
function plate(outline: Array<[number, number]>, thick: number): THREE.BufferGeometry {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false }).translate(0, 0, -thick / 2);
}

/**
 * The Indian Air Force MiG-27 kept at Kotecha Circle: nose toward +x, standing on its wheels at y = 0.
 * Shaped from its published size (17.1 m long) and photographs of the one in Rajkot.
 */
export function mig27(): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const Y = 2.05; // height of the fuselage axis above the platform
  const add = (g: THREE.BufferGeometry, color: number, x = 0, y = 0, z = 0) => parts.push(tinted(g.translate(x, y + Y, z), color));

  // Fuselage, with the sloping "duck bill" nose of the ground-attack version
  add(loft([
    [8.3, 0.1, 0.12, -0.46], [8.0, 0.24, 0.24, -0.4], [7.2, 0.4, 0.42, -0.27], [6.2, 0.52, 0.6, -0.12], [5.0, 0.62, 0.76, 0],
    [3.6, 0.72, 0.9, 0.04], [1.8, 0.82, 0.98, 0.05], [-0.8, 0.88, 1.0, 0.05], [-3.4, 0.86, 0.95, 0.05], [-5.6, 0.78, 0.82, 0.05], [-7.5, 0.64, 0.66, 0.05],
  ]), GREY);
  add(loft([[-7.45, 0.66, 0.68, 0.05], [-7.95, 0.58, 0.6, 0.05]], 0, 2), DARK);
  add(new THREE.CylinderGeometry(0.56, 0.56, 0.06, 20).rotateZ(Math.PI / 2), 0xc79a5b, -7.99, 0.05); // wooden cover over the exhaust
  add(new THREE.CylinderGeometry(0.03, 0.05, 1.5, 6).rotateZ(Math.PI / 2), DARK, 8.75, -0.1, 0.12);
  add(new THREE.CylinderGeometry(0.02, 0.03, 0.9, 6).rotateZ(Math.PI / 2), DARK, 7.6, 0.2, -0.22);
  // Cockpit: flat windscreen, bulged canopy and the spine behind it
  add(new THREE.SphereGeometry(1, 16, 10).scale(1.3, 0.44, 0.42), 0x2a3a45, 4.75, 0.72);
  add(new THREE.BoxGeometry(0.07, 0.5, 0.78), GREY, 5.25, 0.8);
  add(loft([[4.1, 0.4, 0.4, 0.68], [2.6, 0.42, 0.36, 0.76], [0, 0.4, 0.3, 0.86], [-3, 0.34, 0.26, 0.88]]), GREY);

  for (const s of [-1, 1]) {
    // Square air intakes stand off the fuselage behind a thin plate
    add(loft([[3.2, 0.36, 0.64, 0.05], [2.2, 0.4, 0.66, 0.05], [0, 0.42, 0.6, 0.06], [-2.4, 0.26, 0.42, 0.1], [-3.8, 0.1, 0.2, 0.1]], s * 1.0, 6), GREY);
    add(new THREE.BoxGeometry(0.05, 1.12, 0.56), 0x17191b, 3.22, 0.05, s * 1.02);
    add(plate([[3.1, -0.6], [4.1, -0.44], [4.1, 0.52], [3.1, 0.7]], 0.05), LIGHT, 0, 0, s * 0.8);
    add(new THREE.BoxGeometry(0.5, 0.78, 0.03), 0xd4572a, 1.05, 0.1, s * 1.435); // red panel
    // Fixed wing root, then the outer wing swept back
    const wing = (o: Array<[number, number]>, t: number, y: number, color: number) =>
      add(plate(o.map(([x, z]) => [x, z]), t).rotateX((s * Math.PI) / 2), color, 0, y, 0);
    wing([[2.3, 0.85], [-0.15, 2.45], [-2.9, 2.45], [-3.6, 0.7]], 0.24, 0.62, GREY);
    wing([[-0.1, 2.3], [-3.75, 6.25], [-4.9, 6.25], [-3.0, 2.3]], 0.13, 0.62, LIGHT);
    wing([[-0.75, 3.0], [-0.55, 3.14], [-3.0, 5.8], [-3.2, 5.66]], 0.15, 0.62, DARK);
    wing([[-5.2, 0.6], [-7.7, 3.0], [-8.7, 3.0], [-7.9, 0.55]], 0.11, 0.08, LIGHT);
    // Main wheels, splayed out from the belly
    add(new THREE.CylinderGeometry(0.08, 0.1, 1.45, 8).rotateX(s * 0.62), LIGHT, -0.95, -1.12, s * 0.98);
    add(new THREE.CylinderGeometry(0.42, 0.42, 0.28, 18).rotateX(Math.PI / 2), TYRE, -0.95, -1.63, s * 1.42);
    add(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 12).rotateX(Math.PI / 2), LIGHT, -0.95, -1.63, s * 1.42);
    add(new THREE.CylinderGeometry(0.28, 0.28, 0.13, 16).rotateX(Math.PI / 2), TYRE, 4.35, -1.77, s * 0.16);
    add(new THREE.BoxGeometry(1.1, 0.5, 0.04), LIGHT, -0.4, -1.02, s * 0.72);
    // Air Force roundel on the side: saffron, white, green
    [[0.42, 0xe8772e], [0.29, 0xf5f4ee], [0.15, 0x1f7a3f]].forEach(([r, color], i) => {
      add(new THREE.CircleGeometry(r, 24).rotateY(s > 0 ? 0 : Math.PI), color, 4.45, 0.02, s * (0.715 + i * 0.006));
    });
    // Tricolour on the fin
    [0xe8772e, 0xf5f4ee, 0x1f7a3f].forEach((color, i) => add(new THREE.BoxGeometry(0.24, 0.6, 0.012), color, -6.05 - i * 0.24, 2.1, s * 0.085));
  }
  add(plate([[-2.6, 0.95], [-4.6, 1.5], [-6.75, 4.0], [-7.75, 4.0], [-7.9, 0.6], [-5, 0.7]], 0.15), GREY);
  add(plate([[-7.75, 3.75], [-6.55, 3.75], [-6.8, 4.12], [-7.8, 4.12]], 0.17), DARK);
  add(plate([[-4.6, -0.75], [-7.0, -0.55], [-7.0, -1.25], [-6.0, -1.3]], 0.1), GREY);
  add(new THREE.CylinderGeometry(0.07, 0.09, 1.0, 8), LIGHT, 4.35, -1.25);
  add(new THREE.CylinderGeometry(0.18, 0.18, 2.1, 10).rotateZ(Math.PI / 2), LIGHT, 0.6, -1.12); // gun pod under the belly
  return parts;
}
