import * as THREE from "three";

export interface FacadeMaterials {
  stone: THREE.Material;
  trim: THREE.Material;
  gold: THREE.Material;
  /** Plain opening material used by the builders (glows in the evening) */
  opening: THREE.Material;
  glass: THREE.Material;
  wood: THREE.Material;
}

export function box(
  parent: THREE.Object3D,
  mat: THREE.Material,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

/**
 * Turns every plain window slab that is a direct child of `building` into a carved window:
 * stone jambs, sill on brackets, sloping chhajja hood, and a wooden mullion grid over the glass.
 */
export function carveWindows(building: THREE.Object3D, mats: FacadeMaterials): void {
  const windows = building.children.filter((c): c is THREE.Mesh<THREE.BoxGeometry> => {
    const mesh = c as THREE.Mesh;
    if (!mesh.isMesh || mesh.material !== mats.opening || !(mesh.geometry instanceof THREE.BoxGeometry)) return false;
    const { width, height, depth } = mesh.geometry.parameters;
    return Math.min(width, depth) <= 0.31 && height >= 1.2 && Math.max(width, depth) >= 1.1;
  });
  windows.forEach((win) => {
    const { width, height, depth } = win.geometry.parameters;
    const alongX = width > depth;
    const w = alongX ? width : depth;
    const t = alongX ? depth : width;
    win.material = mats.glass;
    const g = new THREE.Group();
    g.position.copy(win.position);
    if (!alongX) g.rotation.y = Math.PI / 2;
    // Symmetric front to back: the inner half is hidden in the wall, so either facing works
    for (const s of [-1, 1]) box(g, mats.trim, 0.16, height + 0.1, t + 0.18, s * (w / 2 + 0.05), 0, 0);
    box(g, mats.trim, w + 0.34, 0.15, t + 0.2, 0, height / 2 + 0.06, 0);
    box(g, mats.stone, w + 0.5, 0.13, t + 0.42, 0, -height / 2 - 0.06, 0);
    for (const s of [-1, 1]) {
      box(g, mats.trim, 0.14, 0.22, t + 0.26, s * w * 0.34, -height / 2 - 0.22, 0);
      const hood = box(g, mats.trim, w + 0.7, 0.07, 0.56, 0, height / 2 + 0.2, s * (t / 2 + 0.2));
      hood.rotation.x = s * 0.32;
    }
    const cols = w > 1.9 ? 3 : 2;
    for (let i = 1; i < cols; i++) box(g, mats.wood, 0.06, height, t + 0.07, -w / 2 + (w * i) / cols, 0, 0);
    for (const f of [-0.16, 0.22]) box(g, mats.wood, w, 0.055, t + 0.07, 0, height * f, 0);
    building.add(g);
  });
}

/** Coping, plinth and evenly spaced capped piers along a straight compound wall. */
export function addWallDetail(
  root: THREE.Object3D,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  trim: THREE.Material,
  stone: THREE.Material
): void {
  const len = Math.hypot(x2 - x1, z2 - z1);
  const g = new THREE.Group();
  g.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
  g.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
  box(g, stone, len, 0.16, 1.06, 0, 2.36, 0);
  box(g, stone, len, 0.4, 0.98, 0, 0.2, 0);
  if (len > 9) {
    const n = Math.max(1, Math.round(len / 6));
    for (let i = 1; i < n; i++) {
      const x = -len / 2 + (len * i) / n;
      box(g, trim, 0.82, 2.75, 1.1, x, 1.375, 0);
      box(g, stone, 1.0, 0.16, 1.28, x, 2.8, 0);
      const finial = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.42, 4), trim);
      finial.rotation.y = Math.PI / 4;
      finial.position.set(x, 3.08, 0);
      g.add(finial);
    }
  }
  shade(g);
  root.add(g);
}

export function shade(o: THREE.Object3D): void {
  o.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });
}

/** Pilasters, brackets, string courses and rear/side windows for the 82 x 12.2 x 34 Sabhagruh hall. */
export function detailSabhagruh(g: THREE.Group, m: FacadeMaterials): void {
  for (let x = -14.4; x <= 38; x += 3.2) {
    box(g, m.trim, 0.42, 11.9, 0.34, x, 5.95, 17.1);
    box(g, m.stone, 0.62, 0.3, 0.5, x, 11.7, 17.16);
    box(g, m.trim, 0.2, 0.42, 1.1, x, 6.14, 17.75);
  }
  for (const [w, d, z] of [[82.5, 0.4, 17.06], [82.5, 0.4, -17.06]] as const) {
    box(g, m.trim, w, 0.26, d, 0, 11.95, z);
    box(g, m.stone, w, 0.7, d, 0, 0.35, z);
  }
  for (const s of [-1, 1]) {
    box(g, m.trim, 0.4, 0.26, 34.5, s * 41.06, 11.95, 0);
    box(g, m.trim, 0.4, 0.26, 34.5, s * 41.06, 6.6, 0);
    box(g, m.trim, 0.8, 0.9, 34, s * 41, 12.65, 0);
    for (let z = -12; z <= 12.1; z += 4) {
      box(g, m.opening, 0.3, 1.8, 2.0, s * 41.1, 9.4, z);
      if (s < 0) box(g, m.opening, 0.3, 1.7, 2.0, -41.1, 3.9, z);
    }
  }
  box(g, m.trim, 82.8, 0.9, 0.8, 0, 12.65, -16.7);
  box(g, m.trim, 82.5, 0.26, 0.4, 0, 6.6, -17.06);
  for (let x = -36; x <= 36; x += 4) {
    box(g, m.opening, 2.0, 1.8, 0.3, x, 9.4, -17.1);
    box(g, m.opening, 2.0, 1.7, 0.3, x, 3.9, -17.1);
    if (x < 36) box(g, m.trim, 0.42, 11.9, 0.34, x + 2, 5.95, -17.1);
  }
}

/** Windows on the two outer walls of the Sant Ashram that had none. */
export function detailAshram(g: THREE.Group, m: FacadeMaterials): void {
  for (let a = -13.5; a <= 13.6; a += 4.5) {
    for (const y of [1.8, 4.9]) {
      box(g, m.opening, 1.75, 1.5, 0.25, a, y, -18.08);
      box(g, m.opening, 0.25, 1.5, 1.75, -18.08, y, a);
    }
  }
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) box(g, m.trim, 0.9, 6.5, 0.9, s * 17.8, 3.25, t * 17.8);
  }
}

/** Plinths, string courses, corner shafts, niches and crenels for the Kalawad Road main gate. */
export function detailGate(g: THREE.Group, m: FacadeMaterials, toran: (w: number) => THREE.Group): void {
  for (const tx of [-7.2, 7.2]) {
    box(g, m.trim, 4.8, 0.9, 4.8, tx, 0.45, 0);
    box(g, m.trim, 4.66, 0.22, 4.66, tx, 3.5, 0);
    box(g, m.trim, 4.66, 0.22, 4.66, tx, 6.4, 0);
    box(g, m.trim, 5.0, 0.4, 5.0, tx, 9.0, 0);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 8, 8), m.trim);
        shaft.position.set(tx + sx * 2.22, 4.9, sz * 2.22);
        g.add(shaft);
      }
    }
    for (const sz of [-1, 1]) {
      box(g, m.opening, 1.5, 1.7, 0.25, tx, 4.95, sz * 2.22);
      box(g, m.opening, 1.5, 1.4, 0.25, tx, 7.65, sz * 2.22);
    }
    box(g, m.opening, 1.5, 1.7, 0.25, tx, 2.1, 2.22);
  }
  for (const z of [-1.95, 1.95]) {
    box(g, m.stone, 9.9, 0.2, 0.3, 0, 6.08, z);
    box(g, m.stone, 9.9, 0.2, 0.3, 0, 8.72, z);
    const t = toran(9.2);
    t.position.set(0, 6.0, z * 0.85);
    g.add(t);
    for (let x = -4.4; x <= 4.5; x += 0.8) {
      if (Math.abs(x) < 3.3) continue;
      const crenel = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.6, 4), m.trim);
      crenel.position.set(x, 9.1, z * 0.92);
      g.add(crenel);
    }
  }
}

/** Straight round bar between two points. */
function bar(a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material): THREE.Mesh {
  const dir = b.clone().sub(a);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, dir.length(), 8), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return m;
}

/** Handrail that follows a flight of steps or a ramp: posts, top rail and a lower rail. */
export function handrail(foot: THREE.Vector3, head: THREE.Vector3, posts: number, mat: THREE.Material, height = 0.95): THREE.Group {
  const g = new THREE.Group();
  const up = new THREE.Vector3(0, height, 0);
  g.add(bar(foot.clone().add(up), head.clone().add(up), 0.055, mat));
  const mid = up.clone().multiplyScalar(0.55);
  g.add(bar(foot.clone().add(mid), head.clone().add(mid), 0.03, mat));
  for (let i = 0; i < posts; i++) {
    const p = foot.clone().lerp(head, i / (posts - 1));
    g.add(bar(p, p.clone().add(up), 0.045, mat));
  }
  return g;
}

/**
 * Carved belts for the Main Mandir: a row of lotus bosses and dwarf pilasters round the plinth,
 * crenels along the roof edge, and diyas up both sides of the grand steps.
 */
export function detailMandir(g: THREE.Group, m: FacadeMaterials, isEvening: boolean): void {
  const lotus = new THREE.SphereGeometry(0.19, 10, 6);
  const boss = (x: number, z: number) => {
    const b = new THREE.Mesh(lotus, m.trim);
    b.position.set(x, 3.45, z);
    g.add(b);
  };
  for (let x = -19.2; x <= 19.3; x += 1.2) {
    if (Math.abs(x - Math.round(x / 3) * 3) < 0.4) continue; // a pilaster stands here
    boss(x, -12.5);
    // front: keep clear of the steps and the four doors
    const atDoor = [-16.4, -11.4, 11.4, 16.4].some((d) => Math.abs(x - d) < 1.7);
    if (Math.abs(x) > 9 && !atDoor) boss(x, 12.5);
  }
  for (let z = -11.4; z <= 11.5; z += 1.2) {
    if (Math.abs(z - 1.5 - Math.round((z - 1.5) / 3) * 3) < 0.4) continue;
    boss(20, z);
    if (z < -0.5 || z > 9.5) boss(-20, z); // Abhishek Mandapam opening
  }
  for (let x = -18; x <= 18.1; x += 3) box(g, m.trim, 0.36, 4.1, 0.3, x, 2.4, -12.55);
  for (let z = -10.5; z <= 10.6; z += 3) {
    if (Math.abs(Math.abs(z) - 7.5) > 1.2 && Math.abs(z) > 1.2) box(g, m.trim, 0.3, 4.1, 0.36, 20.05, 2.4, z);
    if (z < -1.5 || z > 10) box(g, m.trim, 0.3, 4.1, 0.36, -20.05, 2.4, z);
  }

  const crenel = new THREE.ConeGeometry(0.24, 0.5, 4);
  const addCrenel = (x: number, z: number) => {
    const c = new THREE.Mesh(crenel, m.trim);
    c.rotation.y = Math.PI / 4;
    c.position.set(x, 10.8, z);
    g.add(c);
  };
  for (let x = -17.6; x <= 17.7; x += 0.8) {
    addCrenel(x, 8.3);
    addCrenel(x, -8.9);
  }
  for (let z = -8.1; z <= 7.6; z += 0.8) {
    addCrenel(-17.8, z);
    addCrenel(17.8, z);
  }

  const bowl = new THREE.CylinderGeometry(0.13, 0.07, 0.08, 10);
  const flame = new THREE.SphereGeometry(0.055, 6, 6);
  const clay = new THREE.MeshStandardMaterial({ color: 0x9a4a22, roughness: 0.9 });
  const fire = isEvening
    ? new THREE.MeshBasicMaterial({ color: 0xffc04a })
    : new THREE.MeshStandardMaterial({ color: 0xffb03a, roughness: 0.6 });
  for (let s = 0; s < 13; s++) {
    for (const x of [-7.45, 7.45]) {
      const y = (s + 1) * 0.36;
      const z = 12.5 + (12 - s) * 0.66;
      const b = new THREE.Mesh(bowl, clay);
      b.position.set(x, y + 0.04, z);
      const f = new THREE.Mesh(flame, fire);
      f.scale.y = 1.8;
      f.position.set(x, y + 0.16, z);
      g.add(b, f);
    }
  }
}
