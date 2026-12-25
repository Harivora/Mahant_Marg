import * as THREE from "three";

/** Lowest corner and size of the box the points were stored in: see scripts/build-nilkanth.mjs. */
const LO = [-0.3, -0.02, -0.18];
const SIZE = 1.9;
/** Height of the murti in its own measure, feet to the tip of the hair knot. */
export const MURTI_HEIGHT = 1.8;

/** Polished gold as seen under the lamps of the mandap, so the murti shines the same by day and night. */
function goldLook(): THREE.CanvasTexture {
  const N = 256;
  const c = document.createElement("canvas");
  c.width = c.height = N;
  const g = c.getContext("2d")!;
  const img = g.createImageData(N, N);
  const soft = (v: number, a: number, b: number) => {
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      let x = ((i + 0.5) / N) * 2 - 1;
      let y = 1 - ((j + 0.5) / N) * 2;
      const r = Math.hypot(x, y);
      if (r > 0.995) [x, y] = [(x / r) * 0.995, (y / r) * 0.995];
      const z = Math.sqrt(1 - x * x - y * y);
      // What a mirror facing this way would show: lamps above and in front, warm walls, dark floor
      const [rx, ry, rz] = [2 * z * x, 2 * z * y, 2 * z * z - 1];
      let light = 0.5 + 0.26 * soft(ry, -0.7, 0.8) + 0.12 * soft(rz, -0.6, 1);
      const lamp = (lx: number, ly: number, lz: number, wide: number, power: number) => {
        const l = Math.hypot(lx, ly, lz);
        light += power * soft((rx * lx + ry * ly + rz * lz) / l, 1 - wide, 1);
      };
      lamp(-0.7, 0.75, 0.75, 0.42, 0.62);
      lamp(0.85, 0.5, 0.55, 0.3, 0.36);
      lamp(0.1, 1, 0.1, 0.35, 0.25);
      lamp(-0.95, -0.05, 0.1, 0.2, 0.16);
      light *= 1 - 0.16 * soft(-ry, 0.0, 0.6) * (1 - soft(-ry, 0.55, 1) * 0.4);
      const edge = (1 - z) ** 4 * 0.25;
      const hot = Math.max(0, light - 0.82);
      const k = (j * N + i) * 4;
      img.data[k] = 255 * Math.min(1, light * 1.0 + 0.06 + edge);
      img.data[k + 1] = 255 * Math.min(1, light * 0.765 + hot * 0.5 + edge * 0.75);
      img.data[k + 2] = 255 * Math.min(1, light * 0.25 + hot * 1.1 + edge * 0.35);
      img.data[k + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function unpack(data: ArrayBuffer): THREE.BufferGeometry[] {
  const head = new Uint32Array(data, 0, 1);
  const sizes = new Uint32Array(data, 4, head[0] * 2);
  let at = 4 + head[0] * 8;
  const next = (bytes: number) => {
    const from = at;
    at += bytes + ((4 - (bytes % 4)) % 4);
    return from;
  };
  return Array.from({ length: head[0] }, (_, p) => {
    const [n, m] = [sizes[p * 2], sizes[p * 2 + 1]];
    const q = new Uint16Array(data, next(n * 6), n * 3);
    const nor = new Int8Array(data, next(n * 3), n * 3);
    const shade = new Uint8Array(data, next(n), n);
    const index = new Uint16Array(data, next(m * 2), m);
    const pos = new Float32Array(n * 3);
    const col = new Uint8Array(n * 3);
    for (let i = 0; i < n * 3; i++) {
      pos[i] = LO[i % 3] + (q[i] / 65535) * SIZE;
      // Folds fall into a deep warm brown, not grey
      const s = shade[(i / 3) | 0] / 255;
      col[i] = 255 * s ** [0.8, 1.15, 1.6][i % 3];
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3, true));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3, true));
    geo.setIndex(new THREE.BufferAttribute(index, 1));
    return geo;
  });
}

/** White of the eye with a dark pupil, looking gently down at the devotees. */
function eyeLook(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "#f4ece0";
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = "#1d120c";
  g.beginPath();
  g.arc(64, 64, 25, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#ffffff";
  g.beginPath();
  g.arc(57, 55, 5, 0, Math.PI * 2);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** The same shape with points closer than `step` drawn as one, for looking from afar. */
function coarser(geo: THREE.BufferGeometry, step: number): THREE.BufferGeometry {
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

/**
 * The gilded abhishek murti of Shri Nilkanth Varni Maharaj, modelled after the ones in BAPS mandirs: hair
 * gathered in a pointed knot, a cloth folded round the neck, the right hand before the chest, the kamandal
 * in the left. Feet at y = 0, facing +z. The shape arrives a moment after the scene.
 */
export function createNilkanthMurti3D(): THREE.Group {
  const murti = new THREE.Group();
  murti.name = "nilkanthVarni";
  const gold = new THREE.MeshMatcapMaterial({ matcap: goldLook(), vertexColors: true, fog: false });
  const eye = new THREE.MeshBasicMaterial({ map: eyeLook(), fog: false });
  fetch("/models/nilkanth-varni.bin")
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
    .then((data) => {
      const [close, away] = [new THREE.Group(), new THREE.Group()];
      for (const geo of unpack(data)) {
        close.add(new THREE.Mesh(geo, gold));
        away.add(new THREE.Mesh(coarser(geo, 0.022), gold));
      }
      const lod = new THREE.LOD();
      lod.addLevel(close, 0);
      lod.addLevel(away, 18);
      murti.add(lod);
      for (const s of [-1, 1]) {
        // Only the front of a ball, with the picture of the eye laid straight on it
        const ball = new THREE.SphereGeometry(0.0168, 20, 14);
        const [p, uv] = [ball.getAttribute("position"), ball.getAttribute("uv")];
        for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / 0.034, 0.5 + p.getY(i) / 0.034);
        const e = new THREE.Mesh(ball, eye);
        e.position.set(s * 0.0335, 1.5597, 0.0742);
        murti.add(e);
      }
    })
    .catch((e) => console.warn("Murti did not load", e));
  return murti;
}
