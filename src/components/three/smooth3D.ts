import * as THREE from "three";
import type { Tier } from "@/lib/device";
import { lasting } from "./stoneFigures3D";

/* Everything that keeps the map moving evenly: less to work out, less to draw, and no work left for later. */

/** Settings of one level of detail. Within a tier only these change while the map runs, so it never has to rebuild. */
export interface Level {
  /** Drawn dots per screen dot, at most */
  ratio: number;
  /** Things smaller than this many screen dots are left out */
  least: number;
}

export interface TierPlan {
  levels: Level[];
  /** How far away fine figures and shapes are used, against the full map */
  reach: number;
  /** How large the rounding of far shapes may look, as a share of `least` */
  rough: number;
  /** Plainer light sums, without mirror shine */
  plain: boolean;
  /** Lamps after dark, besides sun, moon and sky: each one costs a sum for every dot drawn */
  lamps: number;
  shadows: "live" | "kept" | "none";
  shadowSize: number;
}

export const PLANS: Record<Tier, TierPlan> = {
  full: {
    levels: [{ ratio: 2, least: 0.7 }, { ratio: 1.6, least: 1.2 }, { ratio: 1.25, least: 1.8 }, { ratio: 1, least: 2.4 }],
    reach: 1, rough: 0, plain: false, lamps: 20, shadows: "live", shadowSize: 4096,
  },
  high: {
    levels: [{ ratio: 2, least: 1.6 }, { ratio: 1.75, least: 2 }, { ratio: 1.5, least: 2.6 }, { ratio: 1.25, least: 3.2 }],
    reach: 0.75, rough: 0.9, plain: false, lamps: 7, shadows: "kept", shadowSize: 2048,
  },
  medium: {
    levels: [{ ratio: 1.75, least: 2.6 }, { ratio: 1.5, least: 3.2 }, { ratio: 1.25, least: 4 }, { ratio: 1, least: 5 }],
    reach: 0.55, rough: 1.15, plain: true, lamps: 4, shadows: "kept", shadowSize: 1536,
  },
  low: {
    levels: [{ ratio: 1.35, least: 4 }, { ratio: 1.15, least: 5 }, { ratio: 1, least: 6 }, { ratio: 0.85, least: 8 }],
    reach: 0.4, rough: 1.4, plain: true, lamps: 2, shadows: "none", shadowSize: 512,
  },
};

/* ---------------------------------------------------------------- standing still */

/**
 * Tells three.js not to work out the place of thousands of still objects again for every picture. Whatever moves
 * has to be placed with `updateMatrixWorld(true)` by hand. Call it again after adding still things.
 */
export function freeze(root: THREE.Object3D): void {
  root.updateMatrixWorld(true);
  // The scene passes over children only through this function, so an empty one leaves out the whole branch
  root.updateMatrixWorld = () => {};
  root.userData.settle = () => THREE.Object3D.prototype.updateMatrixWorld.call(root, true);
}

/* ---------------------------------------------------------------- simpler shapes afar */

/**
 * Adds plainer versions of big still shapes to the end of their own point lists: small triangles are merged on a
 * grid of `steps` metres, big ones stay exactly as they are. Returns the ranges, finest first.
 */
function addPlainer(geo: THREE.BufferGeometry, steps: number[], shared: Map<string, Uint32Array>, leafy: boolean): Array<[number, number]> | null {
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  if (!geo.index) geo.setIndex(new THREE.BufferAttribute(pos.count > 65535 ? new Uint32Array(pos.count).map((_, i) => i) : new Uint16Array(pos.count).map((_, i) => i), 1));
  const index = geo.index!;
  const nor = geo.getAttribute("normal") as THREE.BufferAttribute | undefined;
  if (!nor || !(pos.array instanceof Float32Array) || geo.groups.length) return null;
  const src = index.array;
  const p = pos.array;
  const lists: Uint32Array[] = [];
  const uv = geo.getAttribute("uv") as THREE.BufferAttribute | undefined;
  for (const [n, step] of steps.entries()) {
    const key = `${pos.id}|${step}`;
    // Tiles cut from one shape share its points, so the grid is worked out once for all of them
    let stand = shared.get(key);
    if (!stand) {
      const n = pos.count;
      stand = new Uint32Array(n);
      let room = 1024;
      while (room < n * 2) room *= 2;
      const table = new Int32Array(room).fill(-1);
      const cells = new Int32Array(n * 4);
      for (let i = 0; i < n; i++) {
        const x = Math.round(p[i * 3] / step);
        const y = Math.round(p[i * 3 + 1] / step);
        const z = Math.round(p[i * 3 + 2] / step);
        // Faces turned different ways keep their own points, so edges stay crisp
const [nx, ny, nz] = [nor.getX(i), nor.getY(i), nor.getZ(i)];
        const [ax, ay, az] = [Math.abs(nx), Math.abs(ny), Math.abs(nz)];
        const side = ax >= ay && ax >= az ? (nx > 0 ? 1 : 2) : ay >= az ? (ny > 0 ? 3 : 4) : nz > 0 ? 5 : 6;
        cells[i * 4] = x;
        cells[i * 4 + 1] = y;
        cells[i * 4 + 2] = z;
        cells[i * 4 + 3] = side;
        let at = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791) ^ Math.imul(side, 2654435761)) & (room - 1);
        for (;;) {
          const j = table[at];
          if (j < 0) {
            table[at] = i;
            stand[i] = i;
            break;
          }
          if (cells[j * 4] === x && cells[j * 4 + 1] === y && cells[j * 4 + 2] === z && cells[j * 4 + 3] === side) {
            stand[i] = j;
            break;
          }
          at = (at + 1) & (room - 1);
        }
      }
      shared.set(key, stand);
    }
    const big = (step * 6) ** 2;
    const kept = new Uint32Array(src.length);
    let m = 0;
    const far = (a: number, b: number) =>
      (p[a * 3] - p[b * 3]) ** 2 + (p[a * 3 + 1] - p[b * 3 + 1]) ** 2 + (p[a * 3 + 2] - p[b * 3 + 2]) ** 2;
    // Trees also lose some of the leafy cards round them; cards use the right half of the picture
    const cards = [0.62, 0.42, 0.26][n];
    let share = 0;
    for (let t = 0; t < src.length; t += 3) {
      if (leafy && uv && uv.getX(src[t]) > 0.5 && t + 5 < src.length) {
        share += cards;
        if (share >= 1) {
          share -= 1;
          for (let k = 0; k < 6; k++) kept[m++] = src[t + k];
        }
        t += 3; // a card is two triangles
        continue;
      }
      const [a, b, c] = [src[t], src[t + 1], src[t + 2]];
      if (far(a, b) > big || far(b, c) > big || far(a, c) > big) {
        kept[m++] = a;
        kept[m++] = b;
        kept[m++] = c;
        continue;
      }
      const [i, j, k] = [stand[a], stand[b], stand[c]];
      if (i === j || j === k || i === k) continue;
      kept[m++] = i;
      kept[m++] = j;
      kept[m++] = k;
    }
    lists.push(kept.slice(0, m));
  }
  if (lists[lists.length - 1].length > src.length * 0.8) return null; // nothing to gain
  const total = src.length + lists.reduce((sum, l) => sum + l.length, 0);
  const all = src instanceof Uint16Array ? new Uint16Array(total) : new Uint32Array(total);
  all.set(src);
  const ranges: Array<[number, number]> = [[0, src.length]];
  geo.userData.sizes = [src.length, ...lists.map((l) => l.length)];
  let at = src.length;
  lists.forEach((l) => {
    all.set(l, at);
    ranges.push([at, l.length]);
    at += l.length;
  });
  geo.setIndex(new THREE.BufferAttribute(all, 1));
  geo.setDrawRange(0, src.length);
  return ranges;
}

/* ---------------------------------------------------------------- what is worth drawing */

interface Item {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  /** Radius of the ground the item covers */
  r: number;
  /** Size of one piece of it */
  size: number;
  ranges: Array<[number, number]> | null;
  shown: boolean;
  range: number;
}

/** Grid sizes in metres of the plainer shapes, and how large that is allowed to look in screen dots */
const STEPS = [0.06, 0.15, 0.34];

/** Leaves out what would only be a dot or two on screen, and picks plainer shapes for what is far. */
export class DetailKeeper {
  private items: Item[] = [];
  private known = new Set<THREE.Object3D>();
  private next = 0;
  private lastX = NaN;
  private lastY = NaN;
  private lastZ = NaN;
  private lastFocal = 0;
  private sweeping = 0;
  /** Set by the level of detail in use */
  least = 1;

  constructor(private readonly rough: number) {}

  /** Takes in all still meshes under `root`. `skip` holds what is animated or switched on and off elsewhere. */
  add(root: THREE.Object3D, skip: ReadonlySet<THREE.Object3D> = new Set()): void {
    const shared = new Map<string, Uint32Array>();
    const plainer = new Map<THREE.BufferGeometry, Array<[number, number]> | null>();
    const ball = new THREE.Sphere();
    const m = new THREE.Matrix4();
    const visit = (o: THREE.Object3D) => {
      if (skip.has(o)) return;
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh && !this.known.has(o) && o.name !== "depthFirst") {
        this.known.add(o);
        const geo = mesh.geometry;
        if (!geo.boundingSphere) geo.computeBoundingSphere();
        const own = geo.boundingSphere!.radius;
        if (own > 0) {
          let size = own;
          if (o instanceof THREE.InstancedMesh) {
            if (o.instanceMatrix.usage === THREE.DynamicDrawUsage) return;
            if (!o.boundingSphere) o.computeBoundingSphere();
            ball.copy(o.boundingSphere!);
            o.getMatrixAt(0, m);
            size = own * m.getMaxScaleOnAxis();
          } else ball.copy(geo.boundingSphere!);
          ball.applyMatrix4(o.matrixWorld);
          let ranges: Array<[number, number]> | null = null;
          const pieces = o instanceof THREE.InstancedMesh ? o.count : 1;
          const corners = geo.index?.count ?? geo.getAttribute("position").count;
          if (this.rough > 0 && (pieces > 1 ? corners >= 300 : corners >= 3000) && corners * pieces >= 6000) {
            const leafy = !Array.isArray(mesh.material) && mesh.material.alphaTest > 0;
            // Grid steps are in metres on the ground, and a shape may be drawn at another size
            const scale = pieces > 1 ? size / own : 1;
            const before = plainer.get(geo);
            if (before) {
              // Used twice: each needs its own choice of range over the same points
              const own = new THREE.BufferGeometry();
              for (const [name, a] of Object.entries(geo.attributes)) own.setAttribute(name, a);
              own.setIndex(geo.index);
              own.boundingSphere = geo.boundingSphere;
              own.boundingBox = geo.boundingBox;
              own.setDrawRange(...before[0]);
              mesh.geometry = own;
              ranges = before;
            } else if (before === undefined) plainer.set(geo, (ranges = addPlainer(geo, STEPS.map((v) => v / scale), shared, leafy)));
          }
          if (size < 9 || ranges)
            this.items.push({ mesh, x: ball.center.x, y: ball.center.y, z: ball.center.z, r: ball.radius, size: size * o.matrixWorld.getMaxScaleOnAxis(), ranges, shown: true, range: 0 });
        }
      }
      o.children.forEach(visit);
    };
    visit(root);
    this.lastX = NaN;
  }

  private judge(it: Item, x: number, y: number, z: number, focal: number): void {
    const away = Math.max(0.5, Math.hypot(it.x - x, it.y - y, it.z - z) - it.r);
    const dots = (it.size * 2 * focal) / away;
    // A little slack both ways, so nothing flickers at the edge
    const shown = dots > this.least * (it.shown ? 0.88 : 1.12);
    if (shown !== it.shown) {
      it.shown = shown;
      it.mesh.layers.mask = shown ? 1 : 0;
    }
    if (it.ranges && shown) {
      let want = 0;
      for (let k = 0; k < STEPS.length; k++) {
        if ((STEPS[k] * focal) / away < this.least * this.rough * (it.range > k ? 1.1 : 0.95)) want = k + 1;
      }
      if (want !== it.range) {
        it.range = want;
        it.mesh.geometry.setDrawRange(...it.ranges[want]);
      }
    }
  }

  /** Looks at a share of the items for each picture, so the work is spread evenly. */
  update(camera: THREE.PerspectiveCamera, screenHeight: number, all = false): void {
    const { x, y, z } = camera.position;
    const focal = screenHeight / 2 / Math.tan((camera.fov * Math.PI) / 360);
    const moved = !(Math.abs(x - this.lastX) + Math.abs(y - this.lastY) + Math.abs(z - this.lastZ) < 0.3) || focal !== this.lastFocal;
    if (moved) {
      this.sweeping = this.items.length;
      [this.lastX, this.lastY, this.lastZ, this.lastFocal] = [x, y, z, focal];
    }
    let n = all ? this.items.length : Math.min(this.sweeping, Math.ceil(this.items.length / 8));
    this.sweeping -= n;
    while (n-- > 0) {
      this.next = (this.next + 1) % this.items.length;
      this.judge(this.items[this.next], x, y, z, focal);
    }
  }

  /** Everything on, for drawing the shadows, which are kept while the camera moves elsewhere. */
  showAll(on: boolean): void {
    for (const it of this.items) if (!it.shown) it.mesh.layers.mask = on ? 1 : 0;
  }

  /** Judge all again soon, after the level changed */
  reset(): void {
    this.lastX = NaN;
  }
}

/* ---------------------------------------------------------------- plainer light */

/** Swaps the costly stone and metal shading for a plain one that looks much the same without mirror shine. */
export function plainLight(root: THREE.Object3D): void {
  const made = new Map<THREE.Material, THREE.Material>();
  const swap = (m: THREE.Material): THREE.Material => {
    if (!(m instanceof THREE.MeshStandardMaterial)) return m;
    let out = made.get(m);
    if (!out) {
      const l = new THREE.MeshLambertMaterial({
        color: m.color, map: m.map, emissive: m.emissive, emissiveMap: m.emissiveMap, emissiveIntensity: m.emissiveIntensity,
        vertexColors: m.vertexColors, side: m.side, transparent: m.transparent, opacity: m.opacity, alphaTest: m.alphaTest, flatShading: m.flatShading,
        depthWrite: m.depthWrite, depthTest: m.depthTest, blending: m.blending, fog: m.fog, colorWrite: m.colorWrite,
        polygonOffset: m.polygonOffset, polygonOffsetFactor: m.polygonOffsetFactor, polygonOffsetUnits: m.polygonOffsetUnits,
      });
      // Metal is nearly black without its mirror picture
      if (m.metalness > 0.5) l.emissive.copy(m.color).multiplyScalar(0.22).add(m.emissive);
      l.name = m.name;
      if (m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) {
        l.onBeforeCompile = m.onBeforeCompile;
        const key = m.customProgramCacheKey();
        l.customProgramCacheKey = () => `plain-${key}`;
      }
      made.set(m, (out = l));
    }
    return out;
  };
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
  });
  made.forEach((_, m) => m.dispose());
}

/**
 * Keeps the `most` telling lamps of the night and takes the others away: first the floodlight before the Mandir and
 * the lamp over the shrines, then the side floodlights, then the rest. What stays shines for what went.
 */
export function fewerLamps(roots: THREE.Object3D[], most: number): void {
  const lamps: Array<{ lamp: THREE.PointLight | THREE.SpotLight; worth: number }> = [];
  roots.forEach((root) =>
    root.traverse((o) => {
      if (!(o instanceof THREE.PointLight || o instanceof THREE.SpotLight)) return;
      const flood = o instanceof THREE.SpotLight && o.intensity > 100;
      const shrine = o instanceof THREE.PointLight && o.distance > 20 && o.distance < 30;
      lamps.push({ lamp: o, worth: shrine ? 900 : flood ? 800 : o.distance > 70 ? 0 : o.intensity });
    })
  );
  if (lamps.length <= most) return;
  const floods = lamps.filter((l) => l.worth === 800);
  if (floods.length > 1) floods[floods.length >> 1].worth = 1000; // the middle one
  lamps.sort((a, b) => b.worth - a.worth);
  lamps.slice(most).forEach(({ lamp }) => lamp.removeFromParent());
  const left = lamps.slice(0, most).filter((l) => floods.includes(l)).length;
  floods.forEach((l) => {
    const spot = l.lamp as THREE.SpotLight;
    if (!left || left === floods.length) return;
    spot.intensity *= floods.length / left / 1.25;
    spot.angle = Math.min(1.1, spot.angle * 1.35);
  });
}

/* ---------------------------------------------------------------- nothing left for later */

/**
 * Phones have one memory for script and graphics, so a shape's points would be stored twice. This gives the
 * script's copy back once the graphics chip has its own. Shapes in `tapped` keep what is needed to find a tap.
 */
export function releasePoints(root: THREE.Object3D, tapped: ReadonlySet<THREE.Object3D>, skip: ReadonlySet<THREE.Object3D>): void {
  const letGo = function (this: THREE.BufferAttribute) {
    this.array = new (this.array.constructor as Float32ArrayConstructor)(0);
  };
  const visit = (o: THREE.Object3D, keep: boolean) => {
    if (skip.has(o)) return;
    keep ||= tapped.has(o);
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) {
      const geo = mesh.geometry;
      if (!geo.boundingSphere) geo.computeBoundingSphere();
      if (o instanceof THREE.InstancedMesh && !o.boundingSphere) o.computeBoundingSphere();
      const lists: Array<[string, THREE.BufferAttribute | THREE.InterleavedBufferAttribute | null]> = [...Object.entries(geo.attributes), ["index", geo.index]];
      for (const [name, a] of lists) {
        if (!(a instanceof THREE.BufferAttribute) || a instanceof THREE.InstancedBufferAttribute || lasting.has(a)) continue;
        if (keep && (name === "position" || name === "index")) {
          a.onUpload(() => {});
          lasting.add(a);
        } else a.onUpload(letGo);
      }
    }
    o.children.forEach((c) => visit(c, keep));
  };
  visit(root, false);
}

/**
 * Hands every shape, picture and shader to the graphics chip while the loading sign is up. Otherwise each one is
 * prepared the moment it first comes into view, and the picture halts there.
 */
export function warmUp(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void {
  const undo: Array<() => void> = [];
  scene.traverse((o) => {
    if ((o as THREE.Light).isLight) return; // another light would mean another set of shaders
    const { visible, frustumCulled } = o;
    const mask = o.layers.mask;
    if (!visible) {
      o.visible = true;
      undo.push(() => (o.visible = false));
    }
    if (mask !== 1) {
      o.layers.mask = 1;
      undo.push(() => (o.layers.mask = mask));
    }
    if (frustumCulled) {
      o.frustumCulled = false;
      undo.push(() => (o.frustumCulled = true));
    }
    if (o instanceof THREE.LOD && o.autoUpdate) {
      o.autoUpdate = false;
      undo.push(() => (o.autoUpdate = true));
    }
  });
  const size = renderer.getSize(new THREE.Vector2());
  renderer.setScissorTest(true);
  renderer.setScissor(0, 0, 2, 2);
  renderer.render(scene, camera);
  renderer.setScissorTest(false);
  renderer.setScissor(0, 0, size.x, size.y);
  undo.forEach((f) => f());
}
