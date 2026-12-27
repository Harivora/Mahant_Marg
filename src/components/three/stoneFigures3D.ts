import * as THREE from "three";

/** The sculpted stone figures of the courtyard, in the order they lie in the file (scripts/build-stone-figures.mjs). */
export interface StoneFigures {
  elephant: THREE.BufferGeometry;
  guardian: THREE.BufferGeometry;
  feet: THREE.BufferGeometry;
}

/** Point lists that outlive a scene */
export const lasting = new WeakSet<object>();

let loading: Promise<StoneFigures> | null = null;

function unpack(data: ArrayBuffer): THREE.BufferGeometry[] {
  const view = new DataView(data);
  const count = view.getUint32(0, true);
  let at = 4 + count * 24;
  const next = (bytes: number) => {
    const from = at;
    at += bytes + ((4 - (bytes % 4)) % 4);
    return from;
  };
  return Array.from({ length: count }, (_, p) => {
    const head = 4 + p * 24;
    const [n, m] = [view.getUint32(head, true), view.getUint32(head + 4, true)];
    const lo = [0, 1, 2].map((k) => view.getFloat32(head + 8 + k * 4, true));
    const size = view.getFloat32(head + 20, true);
    const q = new Uint16Array(data, next(n * 6), n * 3);
    const nor = new Int8Array(data, next(n * 3), n * 3);
    const shade = new Uint8Array(data, next(n), n);
    const index = new Uint16Array(data, next(m * 2), m);
    const pos = new Float32Array(n * 3);
    const col = new Uint8Array(n * 3);
    for (let i = 0; i < n * 3; i++) {
      pos[i] = lo[i % 3] + (q[i] / 65535) * size;
      col[i] = 255 * (shade[(i / 3) | 0] / 255) ** [0.8, 1.1, 1.25][i % 3];
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3, true));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3, true));
    geo.setIndex(new THREE.BufferAttribute(index, 1));
    return geo;
  });
}

/** The elephant's cloth laid out flat, in metres: from tail to neck, and from hem to spine. */
export const CLOTH = { back: -2.2, front: 0.56, hem: 0.8, spine: 1.42 };

/** Lays the cloth's picture on the elephant, the same on both sides; everything else falls beyond its edge. */
function layCloth(geo: THREE.BufferGeometry) {
  const pos = geo.getAttribute("position");
  const uv = new Float32Array(pos.count * 2);
  const low = CLOTH.hem - 1.9;
  for (let i = 0; i < pos.count; i++) {
    const up = pos.getY(i) - 1.9;
    const arc = up > 0 ? 0.9 * Math.atan2(up, Math.max(0.001, Math.abs(pos.getX(i)))) : up;
    uv[i * 2] = (pos.getZ(i) - CLOTH.back) / (CLOTH.front - CLOTH.back);
    uv[i * 2 + 1] = (arc - low) / (CLOTH.spine - low);
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}

/** Fetched once; the scene is ready without them and they appear a moment later. */
export function loadStoneFigures(): Promise<StoneFigures> {
  loading ??= fetch("/models/stone-figures.bin")
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
    .then((data) => {
      const [elephant, guardian, feet] = unpack(data);
      layCloth(elephant);
      // Kept for the next scene, so their points must stay in memory (see releasePoints)
      [elephant, guardian, feet].forEach((g) => [...Object.values(g.attributes), g.index!].forEach((a) => lasting.add(a)));
      return { elephant, guardian, feet };
    })
    .catch((e) => {
      loading = null;
      throw e;
    });
  return loading;
}

/** The same shape with points closer than `step` drawn as one, for looking from afar. */
export function coarser(geo: THREE.BufferGeometry, step: number): THREE.BufferGeometry {
  const pos = geo.getAttribute("position");
  const first = new Map<string, number>();
  const stand = Array.from({ length: pos.count }, (_, i) => {
    const key = [pos.getX(i), pos.getY(i), pos.getZ(i)].map((v) => Math.round(v / step)).join("|");
    if (!first.has(key)) first.set(key, i);
    return first.get(key)!;
  });
  const kept: number[] = [];
  for (let i = 0; i < geo.index!.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => stand[geo.index!.getX(i + k)]);
    if (a !== b && b !== c && a !== c) kept.push(a, b, c);
  }
  const out = geo.clone();
  out.setIndex(kept);
  return out;
}
