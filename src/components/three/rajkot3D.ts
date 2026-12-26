import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { instances, mergeTinted, tinted, type Placement3D } from "./batch3D";
import { seededRandom } from "./environment3D";

/** Made by scripts/build-rajkot.py from OpenStreetMap. Coordinates are scene metres. */
export interface RajkotData {
  circle: [number, number];
  circleLx: number;
  roads: Array<[number, number[]]>;
  water: number[][];
  river: number[][];
  parks: number[][];
  rail: number[][];
  /** Side streets joining Kalawad Road: position along it, side, width */
  gaps: Array<[number, number, number]>;
  /** x, z, rotation x 100, shape */
  houses: number[];
  places: Record<string, [number, number]>;
}

/** Width and depth must match SHAPES in scripts/build-rajkot.py. */
export const HOUSE_SHAPES = [
  { w: 12, d: 11, floors: 3 },
  { w: 15, d: 12, floors: 5 },
  { w: 18, d: 13, floors: 8 },
  { w: 13, d: 13, floors: 2 },
  { w: 22, d: 15, floors: 4 },
];

export const CITY_LABELS: Record<string, { en: string; gu: string; y: number }> = {
  mandir: { en: "BAPS Mandir", gu: "BAPS મંદિર", y: 70 },
  kotecha: { en: "Kotecha Circle", gu: "કોટેચા ચોક", y: 20 },
  kkv: { en: "KKV Circle", gu: "કે.કે.વી. ચોક", y: 45 },
  racecourse: { en: "Race Course", gu: "રેસકોર્સ", y: 45 },
  raiya: { en: "Raiya Circle", gu: "રૈયા ચોક", y: 45 },
  malaviya: { en: "Malaviya Chowk", gu: "માલવિયા ચોક", y: 45 },
  jubilee: { en: "Jubilee Garden", gu: "જ્યુબિલી ગાર્ડન", y: 45 },
  aji: { en: "Aji River", gu: "આજી નદી", y: 45 },
};

export interface Rajkot3D {
  group: THREE.Group;
  labels: Map<string, THREE.Sprite>;
  /** Shows only the parts of the city this camera can make out */
  /** `share` brings the far houses and trees nearer, 1 is the full map */
  update: (camera: THREE.Camera, share?: number) => void;
}

/** A flat strip along a line, with joined corners. */
export function ribbon(flat: number[], width: number, y: number): THREE.BufferGeometry | null {
  const n = flat.length / 2;
  if (n < 2) return null;
  const pos = new Float32Array(n * 6);
  const index: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1);
    const b = Math.min(n - 1, i + 1);
    const x = flat[i * 2];
    const z = flat[i * 2 + 1];
    let ax = x - flat[a * 2];
    let az = z - flat[a * 2 + 1];
    let bx = flat[b * 2] - x;
    let bz = flat[b * 2 + 1] - z;
    const al = Math.hypot(ax, az);
    const bl = Math.hypot(bx, bz);
    if (al) { ax /= al; az /= al; }
    if (bl) { bx /= bl; bz /= bl; }
    if (!al) { ax = bx; az = bz; }
    if (!bl) { bx = ax; bz = az; }
    let tx = ax + bx;
    let tz = az + bz;
    const tl = Math.hypot(tx, tz) || 1;
    tx /= tl;
    tz /= tl;
    const h = (width / 2) / Math.max(0.5, tx * ax + tz * az);
    pos.set([x - tz * h, y, z + tx * h, x + tz * h, y, z - tx * h], i * 6);
    if (i) index.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setIndex(index);
  return g;
}

function area(flat: number[], y: number): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i < flat.length; i += 2) pts.push(new THREE.Vector2(flat[i], -flat[i + 1]));
  const g = new THREE.ShapeGeometry(new THREE.Shape(pts)).rotateX(-Math.PI / 2).translate(0, y, 0);
  g.deleteAttribute("uv");
  g.deleteAttribute("normal");
  return g;
}

export function buildRajkot3D(
  data: RajkotData,
  opts: {
    isEvening: boolean;
    lowQuality: boolean;
    /** One textured house geometry and material for each shape */
    house: (shape: number) => { geometry: THREE.BufferGeometry; material: THREE.Material };
    label: (text: string, strong: boolean) => THREE.Texture;
  }
): Rajkot3D {
  const { isEvening, lowQuality } = opts;
  const group = new THREE.Group();
  group.name = "rajkot";

  const layer = (parts: Array<THREE.BufferGeometry | null>, color: number) => {
    const list = parts.filter((p): p is THREE.BufferGeometry => !!p);
    const merged = list.length ? mergeGeometries(list, false) : null;
    list.forEach((p) => p.dispose());
    if (!merged) return;
    const n = merged.getAttribute("position").count;
    const up = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) up[i * 3 + 1] = 1;
    merged.setAttribute("normal", new THREE.BufferAttribute(up, 3));
    const mesh = new THREE.Mesh(merged, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }));
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  layer(data.parks.map((p) => area(p, -0.05)), isEvening ? 0x2f4a30 : 0x7f9f5a);
  layer(data.water.map((p) => area(p, -0.02)), isEvening ? 0x2b3f63 : 0x5d93ad);
  layer(data.river.map((p) => ribbon(p, 36, -0.03)), isEvening ? 0x2b3f63 : 0x6d9aa8);
  layer(data.rail.map((p) => ribbon(p, 5, 0.0)), isEvening ? 0x3b3438 : 0x8a7a68);
  layer(data.roads.filter(([w]) => w < 7).map(([w, p]) => ribbon(p, w, 0.015)), isEvening ? 0x3c3a46 : 0x77716a);
  layer(data.roads.filter(([w]) => w >= 7 && w < 10).map(([w, p]) => ribbon(p, w, 0.03)), isEvening ? 0x4a4550 : 0x605b56);
  layer(data.roads.filter(([w]) => w >= 10).map(([w, p]) => ribbon(p, w, 0.045)), isEvening ? 0x5a4f52 : 0x55514d);

  // ---- houses and street trees, in square districts so far ones can be left out
  const [homeX, homeZ] = data.circle;
  const rnd = seededRandom(5150);
  const count = Math.min(data.houses.length / 4, lowQuality ? 5000 : Infinity);
  const tiles = new Map<string, { houses: Placement3D[][]; trees: Placement3D[] }>();
  const tints = [0xffffff, 0xf3e6d2, 0xe4ebe6, 0xf6dcc8, 0xe9e2f0, 0xfff3d6];
  for (let i = 0; i < count; i++) {
    const [x, z, r, k] = data.houses.slice(i * 4, i * 4 + 4);
    const size = Math.hypot(x - homeX, z - homeZ) < 1300 ? 400 : 1200; // finer where people look closely
    const key = `${size}:${Math.floor(x / size)},${Math.floor(z / size)}`;
    let tile = tiles.get(key);
    if (!tile) tiles.set(key, (tile = { houses: HOUSE_SHAPES.map(() => []), trees: [] }));
    const rotY = r / 100;
    tile.houses[k].push({ x, z, rotY, scale: 0.94 + rnd() * 0.12, color: tints[Math.floor(rnd() * tints.length)] });
    if (i % 3 === 0) {
      const off = HOUSE_SHAPES[k].w / 2 + 2;
      tile.trees.push({ x: x + Math.cos(rotY) * off, z: z - Math.sin(rotY) * off, rotY: rnd() * 6, scale: 0.7 + rnd() * 0.5 });
    }
  }
  const shapes = HOUSE_SHAPES.map((_, k) => opts.house(k));
  const treeGeo = mergeTinted([
    tinted(new THREE.CylinderGeometry(0.14, 0.2, 2.2, 5).translate(0, 1.1, 0), 0x6b4a30),
    tinted(new THREE.IcosahedronGeometry(1.7, 0).scale(1, 0.85, 1).translate(0, 3.2, 0), isEvening ? 0x274a2a : 0x4c8038),
    tinted(new THREE.IcosahedronGeometry(1.2, 0).translate(0.7, 4.2, 0.3), isEvening ? 0x2e5531 : 0x5c9244),
  ]);
  const treeMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const districts: Array<{ node: THREE.Group; trees: THREE.Object3D | null; sphere: THREE.Sphere }> = [];
  tiles.forEach(({ houses, trees }) => {
    const node = new THREE.Group();
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, places: Placement3D[]) => {
      if (!places.length) return;
      const mesh = instances(geo, mat, places);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.frustumCulled = true;
      mesh.computeBoundingSphere();
      node.add(mesh);
    };
    houses.forEach((places, k) => add(shapes[k].geometry, shapes[k].material, places));
    const houseMeshes = node.children.length;
    add(treeGeo, treeMat, trees);
    const sphere = new THREE.Sphere();
    node.children.forEach((c, i) => {
      const s = (c as THREE.InstancedMesh).boundingSphere!;
      if (i) sphere.union(s);
      else sphere.copy(s);
    });
    districts.push({ node, trees: node.children[houseMeshes] ?? null, sphere });
    group.add(node);
  });

  const labels = new Map<string, THREE.Sprite>();
  Object.entries(CITY_LABELS).forEach(([id, l]) => {
    const at = id === "mandir" ? ([22, 8] as const) : data.places[id];
    if (!at) return;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: opts.label(l.en, id === "mandir"), transparent: true, fog: false, toneMapped: false }));
    sprite.position.set(at[0], l.y, at[1]);
    labels.set(id, sprite);
    group.add(sprite);
  });

  return {
    group,
    labels,
    update: (camera, share = 1) => {
      const reach = (520 + Math.max(0, camera.position.y - 14) * 18) * (0.4 + 0.6 * share);
      const treeReach = (160 + Math.max(0, camera.position.y - 14) * 6) * share;
      districts.forEach(({ node, trees, sphere }) => {
        const away = sphere.distanceToPoint(camera.position);
        node.visible = away < reach;
        if (trees) trees.visible = away < Math.min(treeReach, 2600);
      });
    },
  };
}
