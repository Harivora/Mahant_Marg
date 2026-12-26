import * as THREE from "three";

/** Stands in for a shape's own points, so shapes that share points go on sharing them. */
const packedAttributes = new WeakMap<THREE.BufferAttribute, THREE.BufferAttribute>();
const packedShapes = new WeakMap<THREE.BufferGeometry, Map<boolean, THREE.BufferGeometry>>();
const done = new WeakSet<THREE.BufferGeometry>();

const MAPS = ["map", "normalMap", "emissiveMap", "roughnessMap", "metalnessMap", "aoMap", "alphaMap", "bumpMap", "clearcoatMap"];

/** Whether a material looks anything up in a picture; when unsure, yes. */
function usesPictures(m: THREE.Material): boolean {
  if (!(m instanceof THREE.MeshStandardMaterial || m instanceof THREE.MeshLambertMaterial || m instanceof THREE.MeshBasicMaterial)) return true;
  if (m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) return true;
  return MAPS.some((k) => Boolean((m as unknown as Record<string, unknown>)[k]));
}

/** Directions in one byte a number instead of four, colours in two. The eye cannot tell on a phone. */
function pack(name: string, a: THREE.BufferAttribute): THREE.BufferAttribute {
  if ((name !== "normal" && name !== "color") || !(a.array instanceof Float32Array) || a.itemSize !== 3) return a;
  let out = packedAttributes.get(a);
  if (out) return out;
  const src = a.array;
  if (name === "normal") {
    // Four numbers a point, the last unused: graphics chips read whole words faster
    const dst = new Int8Array(a.count * 4);
    for (let i = 0; i < a.count; i++) {
      for (let k = 0; k < 3; k++) dst[i * 4 + k] = Math.round(Math.max(-1, Math.min(1, src[i * 3 + k])) * 127);
    }
    out = new THREE.BufferAttribute(dst, 4, true);
  } else {
    const dst = new Uint16Array(src.length);
    for (let i = 0; i < src.length; i++) {
      if (src[i] > 1) return a; // brighter than white: leave as it is
      dst[i] = Math.round(Math.max(0, src[i]) * 65535);
    }
    out = new THREE.BufferAttribute(dst, 3, true);
  }
  packedAttributes.set(a, out);
  return out;
}

/**
 * Stores the shapes under `root` in about half the memory. Each mesh gets a packed copy; the shape it had
 * is left as it was, since others may still build from it. Shapes in `skip` keep changing and are left alone.
 */
export function packGeometry(root: THREE.Object3D, skip: ReadonlySet<THREE.Object3D> = new Set()): void {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || skip.has(o)) return;
    const src = mesh.geometry;
    if (done.has(src) || src instanceof THREE.InstancedBufferGeometry || Object.keys(src.morphAttributes).length) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const pictures = mats.some(usesPictures);
    let made = packedShapes.get(src);
    if (!made) packedShapes.set(src, (made = new Map()));
    let out = made.get(pictures);
    if (!out) {
      out = new THREE.BufferGeometry();
      for (const [name, a] of Object.entries(src.attributes)) {
        if (name === "uv" && !pictures) continue;
        out.setAttribute(name, a instanceof THREE.BufferAttribute ? pack(name, a) : a);
      }
      out.setIndex(src.index);
      src.groups.forEach((g) => out!.addGroup(g.start, g.count, g.materialIndex));
      out.setDrawRange(src.drawRange.start, src.drawRange.count);
      out.boundingBox = src.boundingBox;
      out.boundingSphere = src.boundingSphere;
      done.add(out);
      made.set(pictures, out);
    }
    mesh.geometry = out;
  });
}
