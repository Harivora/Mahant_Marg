import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Materials that look identical get the same key, even when they are separate objects. */
function materialKey(m: THREE.Material): string {
  const s = m as THREE.MeshStandardMaterial;
  return [
    m.type,
    s.color?.getHex(),
    s.roughness,
    s.metalness,
    s.emissive?.getHex(),
    s.emissiveIntensity,
    s.map?.uuid,
    s.normalMap?.uuid,
    s.emissiveMap?.uuid,
    m.side,
    m.vertexColors,
    s.flatShading,
    m.polygonOffset,
    m.polygonOffsetFactor,
    s.fog,
  ].join("|");
}

/** A copy with only the shared attributes and always an index, so any two can be merged. */
function normalised(src: THREE.BufferGeometry, matrix: THREE.Matrix4, keepColor: boolean): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const count = src.getAttribute("position").count;
  g.setAttribute("position", src.getAttribute("position").clone());
  if (src.getAttribute("normal")) g.setAttribute("normal", src.getAttribute("normal").clone());
  else {
    if (src.index) g.setIndex(src.index.clone());
    g.computeVertexNormals();
  }
  g.setAttribute(
    "uv",
    src.getAttribute("uv")?.clone() ?? new THREE.BufferAttribute(new Float32Array(count * 2), 2)
  );
  if (keepColor) {
    g.setAttribute(
      "color",
      src.getAttribute("color")?.clone() ?? new THREE.BufferAttribute(new Float32Array(count * 3).fill(1), 3)
    );
  }
  const index = src.index ? Array.from(src.index.array) : Array.from({ length: count }, (_, i) => i);
  if (matrix.determinant() < 0) {
    for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]];
  }
  g.setIndex(index);
  g.applyMatrix4(matrix);
  return g;
}

/**
 * Merges every still mesh under `group` into one mesh per material, which cuts draw calls
 * from thousands to dozens. Anything in `skip` (people, flags, nested landmarks) is left alone,
 * as are instanced, transparent and multi-material meshes.
 */
export function batchStatic(group: THREE.Object3D, skip: ReadonlySet<THREE.Object3D> = new Set()): void {
  group.updateWorldMatrix(true, true);
  const inverse = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const buckets = new Map<string, { material: THREE.Material; meshes: THREE.Mesh[]; cast: boolean; receive: boolean }>();

  const visit = (o: THREE.Object3D) => {
    if (o !== group && skip.has(o)) return;
    const mesh = o as THREE.Mesh;
    if (
      mesh.isMesh &&
      o !== group &&
      !(o instanceof THREE.InstancedMesh) &&
      !Array.isArray(mesh.material) &&
      !mesh.material.transparent &&
      o.children.length === 0
    ) {
      const key = `${materialKey(mesh.material)}|${mesh.castShadow}|${mesh.receiveShadow}`;
      const bucket = buckets.get(key);
      if (bucket) bucket.meshes.push(mesh);
      else buckets.set(key, { material: mesh.material, meshes: [mesh], cast: mesh.castShadow, receive: mesh.receiveShadow });
    }
    o.children.forEach(visit);
  };
  visit(group);

  const m = new THREE.Matrix4();
  buckets.forEach(({ material, meshes, cast, receive }) => {
    if (meshes.length < 2) return;
    const parts = meshes.map((mesh) =>
      normalised(mesh.geometry, m.multiplyMatrices(inverse, mesh.matrixWorld), material.vertexColors)
    );
    const merged = mergeGeometries(parts, false);
    parts.forEach((p) => p.dispose());
    if (!merged) return;
    meshes.forEach((mesh) => mesh.removeFromParent());
    const out = new THREE.Mesh(merged, material);
    out.castShadow = cast;
    out.receiveShadow = receive;
    group.add(out);
  });
}

const DEPTH_ONLY = () =>
  new THREE.MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });

/**
 * Adds an invisible copy of each group's big still surfaces that only fills the depth buffer, drawn
 * first. The costly stone shading then runs once per pixel instead of once per wall behind a wall.
 */
export function addDepthFirst(groups: THREE.Object3D[], skip: ReadonlySet<THREE.Object3D>): void {
  const [a, b, c, ab, ac, cross] = Array.from({ length: 6 }, () => new THREE.Vector3());
  groups.forEach((group) => {
    const parts: THREE.BufferGeometry[] = [];
    group.children.forEach((o) => {
      const mesh = o as THREE.Mesh;
      if (skip.has(o) || !mesh.isMesh || o instanceof THREE.InstancedMesh || Array.isArray(mesh.material)) return;
      const m = mesh.material;
      if (m.transparent || m.alphaTest > 0 || m.side !== THREE.FrontSide || m.polygonOffset || !m.depthWrite) return;
      // Only the big faces: they hide the most, and carving would cost more than it saves
      const pos = mesh.geometry.getAttribute("position");
      const index = mesh.geometry.index;
      const count = index ? index.count : pos.count;
      const kept: number[] = [];
      mesh.updateMatrix();
      for (let i = 0; i + 2 < count; i += 3) {
        [a, b, c].forEach((v, k) => v.fromBufferAttribute(pos, index ? index.getX(i + k) : i + k).applyMatrix4(mesh.matrix));
        if (cross.crossVectors(ab.subVectors(b, a), ac.subVectors(c, a)).length() / 2 < 0.8) continue;
        kept.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      }
      if (!kept.length) return;
      parts.push(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(kept, 3)));
    });
    if (!parts.length) return;
    const merged = mergeGeometries(parts, false);
    parts.forEach((p) => p.dispose());
    if (!merged) return;
    const out = new THREE.Mesh(merged, DEPTH_ONLY());
    out.name = "depthFirst";
    out.renderOrder = -5;
    out.raycast = () => {};
    group.add(out);
  });
}

/** Colours a geometry with one flat vertex colour and strips it to the attributes used for merging. */
export function tinted(geo: THREE.BufferGeometry, color: number): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const n = g.getAttribute("position").count;
  const c = new THREE.Color(color);
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  return g;
}

export function mergeTinted(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  return merged;
}

export interface Placement3D {
  x: number;
  y?: number;
  z: number;
  rotY?: number;
  scale?: number;
  color?: number;
}

/** One draw call for any number of copies. */
export function instances(geo: THREE.BufferGeometry, mat: THREE.Material, places: Placement3D[]): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geo, mat, places.length);
  const o = new THREE.Object3D();
  const c = new THREE.Color();
  places.forEach((p, i) => {
    o.position.set(p.x, p.y ?? 0, p.z);
    o.rotation.set(0, p.rotY ?? 0, 0);
    o.scale.setScalar(p.scale ?? 1);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    if (p.color !== undefined) mesh.setColorAt(i, c.setHex(p.color));
  });
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

/** Splits places into squares, so whatever is out of view is not drawn. */
export function tiles<T extends { x: number; z: number }>(places: T[], size = 110): T[][] {
  const map = new Map<string, T[]>();
  for (const p of places) {
    const key = `${Math.floor(p.x / size)}|${Math.floor(p.z / size)}`;
    const list = map.get(key);
    if (list) list.push(p);
    else map.set(key, [p]);
  }
  return [...map.values()];
}

/** Copies spread over a wide area, drawn square by square. They must stand still. */
export function spreadInstances(geo: THREE.BufferGeometry, mat: THREE.Material, places: Placement3D[]): THREE.InstancedMesh[] {
  return tiles(places).map((list) => {
    const mesh = instances(geo, mat, list);
    mesh.computeBoundingSphere();
    mesh.frustumCulled = true;
    return mesh;
  });
}
