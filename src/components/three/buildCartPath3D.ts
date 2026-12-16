import * as THREE from "three";

/**
 * Paved stone path for Swamishri's golf car, following the campus loop.
 * Where the loop crosses a road it rises (with short ramps) to a raised zebra crossing
 * level with the kerbs, so neither the path nor the car ever cuts into a kerb or footpath.
 */

export interface BuiltCartPath3D {
  group: THREE.Group;
  /** Surface height of the path at loop position u (0..1) */
  heightAt: (u: number) => number;
}

export interface CartPathOptions {
  width: number;
  baseY: number;
  raisedY: number;
  rampLength: number;
  /** True where the path must sit at raisedY (road + footpaths) */
  isRaised: (x: number, z: number) => boolean;
  /** True where the path is on the carriageway itself (zebra stripes are painted there) */
  isCarriageway: (x: number, z: number) => boolean;
  isEvening: boolean;
}

function createPaverTexture(isEvening: boolean): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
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
  const img = ctx.getImageData(0, 0, size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rnd() - 0.5) * 14;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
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
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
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
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function buildCartPath3D(curve: THREE.Curve<THREE.Vector3>, opts: CartPathOptions): BuiltCartPath3D {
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

  // Height profile: raised on the road and footpaths, with smooth ramps either side.
  const raised = pts.map((p, idx) => {
    // test the centre and both edges (plus the border) so the whole width clears the kerb
    for (const k of [-0.6, 0, 0.6]) {
      const q = p.clone().addScaledVector(sides[idx], k * opts.width);
      if (opts.isRaised(q.x, q.z)) return true;
    }
    return false;
  });
  const dist = new Array<number>(samples).fill(Infinity);
  for (let pass = 0; pass < 2; pass++) {
    for (let k = 0; k < samples * 2; k++) {
      const i = pass === 0 ? k % samples : (samples * 2 - 1 - k) % samples;
      const prev = pass === 0 ? (i - 1 + samples) % samples : (i + 1) % samples;
      if (raised[i]) {
        dist[i] = 0;
        continue;
      }
      const step = pts[i].distanceTo(pts[prev]);
      dist[i] = Math.min(dist[i], dist[prev] + step);
    }
  }
  const heights = dist.map((d) => {
    const k = THREE.MathUtils.clamp(1 - d / opts.rampLength, 0, 1);
    const s = k * k * (3 - 2 * k);
    return opts.baseY + (opts.raisedY - opts.baseY) * s;
  });

  const heightAt = (u: number) => {
    const f = (((u % 1) + 1) % 1) * samples;
    const i0 = Math.floor(f) % samples;
    const i1 = (i0 + 1) % samples;
    return THREE.MathUtils.lerp(heights[i0], heights[i1], f - Math.floor(f));
  };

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
      const y = heights[j] + yOffset;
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

  // Zebra stripes on the carriageway part of each crossing
  const stripeMat = new THREE.MeshStandardMaterial({
    color: opts.isEvening ? 0xd9d6cf : 0xf8f6f0,
    roughness: 0.6,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const stripePlaces: Array<{ p: THREE.Vector3; side: THREE.Vector3; y: number }> = [];
  let lastStripe = -Infinity;
  for (let i = 0; i < samples; i++) {
    if (!opts.isCarriageway(pts[i].x, pts[i].z)) continue;
    if (along[i] - lastStripe < 1.0 && along[i] >= lastStripe) continue;
    lastStripe = along[i];
    stripePlaces.push({ p: pts[i], side: sides[i], y: heights[i] + 0.012 });
  }
  if (stripePlaces.length > 0) {
    const stripes = new THREE.InstancedMesh(
      new THREE.BoxGeometry(opts.width - 0.5, 0.01, 0.5),
      stripeMat,
      stripePlaces.length
    );
    const tmp = new THREE.Object3D();
    stripePlaces.forEach((s, i) => {
      tmp.position.set(s.p.x, s.y, s.p.z);
      // local X (stripe length) runs across the path, along the side vector
      tmp.rotation.set(0, Math.atan2(-s.side.z, s.side.x), 0);
      tmp.updateMatrix();
      stripes.setMatrixAt(i, tmp.matrix);
    });
    stripes.receiveShadow = true;
    group.add(stripes);
  }

  return { group, heightAt };
}
