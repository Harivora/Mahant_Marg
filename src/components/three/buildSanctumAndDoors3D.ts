import * as THREE from "three";
import { photoTexture } from "./textureStore";
import { teakLeafMaterial } from "./joinery3D";

/**
 * Reusable Carved Heritage Entrance Doorway with Double Teak Leaves (lotus panels, brass bands),
 * Ring Handles, Chhajja Eave, Transom Glow, and Optional Entry Steps.
 */
export function createCarvedEntranceDoor3D(
  width: number,
  height: number,
  matFrame: THREE.Material,
  matGold: THREE.Material,
  matGlow: THREE.Material,
  withSteps = true
): THREE.Group {
  const g = new THREE.Group();
  // Lets the courtyard dressing keep the way in front of every door clear (the door faces +z)
  g.userData.doorWidth = width;
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x3b1808, roughness: 0.55 });
  const leafMat = teakLeafMaterial();
  const darkRecessMat = new THREE.MeshStandardMaterial({ color: 0x1c0b04, roughness: 0.75 });

  // Carved Stone Architrave Side Jambs + Top Lintel + Sloped Chhajja Canopy
  const jambW = Math.max(0.28, width * 0.11);
  const leftJamb = new THREE.Mesh(new THREE.BoxGeometry(jambW, height, 0.45), matFrame);
  leftJamb.position.set(-width / 2, height / 2, 0.14);
  const rightJamb = new THREE.Mesh(new THREE.BoxGeometry(jambW, height, 0.45), matFrame);
  rightJamb.position.set(width / 2, height / 2, 0.14);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(width + jambW * 1.4, jambW * 1.2, 0.54), matFrame);
  lintel.position.set(0, height + jambW * 0.45, 0.18);

  const chhajja = new THREE.Mesh(new THREE.BoxGeometry(width + jambW * 1.8, 0.18, 0.95), matFrame);
  chhajja.position.set(0, height + jambW * 1.15, 0.42);
  chhajja.rotation.x = 0.24;

  // Warm Illuminated Overhead Transom Lantern
  const transom = new THREE.Mesh(
    new THREE.BoxGeometry(width - jambW * 0.6, height * 0.18, 0.22),
    matGlow
  );
  transom.position.set(0, height - height * 0.12, 0.12);

  // Recessed Double Panelled Teak Doors + Center Split + Brass Handles
  const innerW = width - jambW * 0.85;
  const leafH = height * 0.8;
  const recessBack = new THREE.Mesh(new THREE.BoxGeometry(innerW, height * 0.95, 0.12), darkRecessMat);
  recessBack.position.set(0, height * 0.47, 0.02);

  [-1, 1].forEach((side) => {
    const leaf = new THREE.Mesh(
      new THREE.BoxGeometry(innerW * 0.48, leafH, 0.16),
      woodMat
    );
    leaf.position.set(side * innerW * 0.245, leafH / 2, 0.12);
    const carving = new THREE.Mesh(new THREE.PlaneGeometry(innerW * 0.475, leafH * 0.985), leafMat);
    carving.position.set(side * innerW * 0.245, leafH / 2, 0.203);
    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), matGold);
    boss.position.set(side * 0.17, leafH * 0.5, 0.22);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.018, 8, 18), matGold);
    ring.position.set(side * 0.17, leafH * 0.5 - 0.11, 0.255);
    g.add(leaf, carving, boss, ring);
  });
  // Turned bars across the light above the doors, and a raised sill
  const bars = Math.max(5, Math.round(width * 2.4));
  for (let i = 0; i <= bars; i++) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, height * 0.18, 6), woodMat);
    rod.position.set((i / bars - 0.5) * (width - jambW * 1.5), height * 0.88, 0.25);
    g.add(rod);
  }
  const sill = new THREE.Mesh(new THREE.BoxGeometry(innerW, 0.09, 0.3), woodMat);
  sill.position.set(0, withSteps ? 0.44 : 0.045, 0.16);
  g.add(sill);

  g.add(recessBack, leftJamb, rightJamb, lintel, chhajja, transom);

  if (withSteps) {
    for (let s = 0; s < 3; s++) {
      const sw = width + 0.9 + s * 0.45;
      const step = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.16, 0.46), matFrame);
      step.position.set(0, 0.08 + (2 - s) * 0.14, 0.42 + s * 0.38);
      g.add(step);
    }
  }

  return g;
}

/** The three shrines of the Garbhagruh, left to right as seen on darshan. */
const SHRINES = [
  { x: -7.16, w: 5.4, photo: "left", aspect: 732 / 668 },
  { x: 0, w: 6.2, photo: "middle", aspect: 746 / 814 },
  { x: 7.16, w: 5.4, photo: "right", aspect: 396 / 1010 },
];

export interface ShrineDoors3D {
  group: THREE.Group;
  /** 1 open for darshan, 0 closed */
  set: (open: number) => void;
  /** Words on the closed doors, such as when they open next */
  say: (text: string) => void;
}

/** Carved teak doors that close the three shrines outside darshan hours. Placed where the Garbhagruh is. */
export function createShrineDoors3D(goldMat: THREE.Material): ShrineDoors3D {
  const group = new THREE.Group();
  group.name = "shrineDoors";
  const H = 4.29;
  const teak = teakLeafMaterial();
  teak.emissive.setHex(0x5a2f14);
  teak.emissiveIntensity = 0.5;
  const leaves: THREE.Group[] = [];
  const signs = new THREE.Group();
  const signMat = new THREE.MeshBasicMaterial({ toneMapped: false });
  SHRINES.forEach(({ x, w }) => {
    const half = w * 0.48 - 0.1;
    [-1, 1].forEach((side) => {
      // Each leaf folds away towards its own side of the opening
      const leaf = new THREE.Group();
      leaf.position.set(x + side * half, H / 2, 3.6);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(half - 0.015, H, 0.1), teak);
      panel.position.x = (-side * half) / 2;
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.07, H, 0.14), goldMat);
      edge.position.x = -side * (half - 0.05);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.024, 8, 20), goldMat);
      ring.position.set(-side * (half - 0.3), -0.2, 0.08);
      leaf.add(panel, edge, ring);
      leaves.push(leaf);
      group.add(leaf);
    });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.625), signMat);
    sign.position.set(x, 2.75, 3.76);
    signs.add(sign);
  });
  group.add(signs);
  group.visible = false;
  let said = "";
  return {
    group,
    set: (open) => {
      group.visible = open < 0.99;
      leaves.forEach((l) => (l.scale.x = Math.max(0.03, 1 - open)));
      signs.visible = open < 0.02 && said !== "";
    },
    say: (text) => {
      if (text === said) return;
      said = text;
      const c = document.createElement("canvas");
      c.width = 640;
      c.height = 160;
      const g = c.getContext("2d")!;
      g.fillStyle = "#7a1520";
      g.fillRect(0, 0, 640, 160);
      g.strokeStyle = "#e7b95a";
      g.lineWidth = 8;
      g.strokeRect(10, 10, 620, 140);
      g.fillStyle = "#ffe7b0";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = "700 62px 'Noto Sans Gujarati', 'Nirmala UI', 'Gujarati Sangam MN', sans-serif";
      g.fillText(text, 320, 84, 590);
      signMat.map?.dispose();
      signMat.map = new THREE.CanvasTexture(c);
      signMat.map.colorSpace = THREE.SRGBColorSpace;
      signMat.map.anisotropy = 8;
      signMat.needsUpdate = true;
    },
  };
}

/**
 * Open 3-Shrine Garbhagruh Sanctum inside Main Mandir (`y = 4.75` terrace level)
 * Each shrine shows a photograph of the Mandir's own murtis (public/images/murti), behind open doors.
 */
export function createSwaminarayanGarbhagruh3D(
  stoneMat: THREE.MeshStandardMaterial,
  mandirShadeMat: THREE.Material,
  plainMarble: THREE.MeshStandardMaterial,
  goldMat: THREE.Material,
  jaliGlowMat: THREE.Material,
  isEvening: boolean
): THREE.Group {
  const g = new THREE.Group();
  // The lamplit look is baked into the shrine's own materials. Real lamps in every shrine would be
  // calculated for every pixel of the whole campus.
  const lamplit = (m: THREE.MeshStandardMaterial, glow: number, strength: number) => {
    const c = m.clone();
    c.emissive.setHex(glow);
    c.emissiveIntensity = strength;
    c.userData = { worldUv: true };
    return c;
  };
  const mandirStoneMat = lamplit(stoneMat, 0x8a5a34, isEvening ? 0.3 : 0.42);
  const marbleMat = lamplit(plainMarble, 0xa88a66, isEvening ? 0.25 : 0.35);
  const h = 5.4;
  const velvetMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.65 });
  const warmSanctumBgMat = new THREE.MeshStandardMaterial({
    color: 0x451a03,
    emissive: 0x92400e,
    emissiveIntensity: isEvening ? 0.55 : 0.22,
    roughness: 0.5,
  });

  // Back Rear Wall & Two Outer Side Walls of Open Garbhagruh
  const rearWall = new THREE.Mesh(new THREE.BoxGeometry(22.6, h, 1.4), mandirStoneMat);
  rearWall.position.set(0, h / 2, -4.1);
  const leftOuter = new THREE.Mesh(new THREE.BoxGeometry(1.4, h, 9.6), mandirStoneMat);
  leftOuter.position.set(-10.6, h / 2, 0);
  const rightOuter = leftOuter.clone();
  rightOuter.position.x = 10.6;
  const innerBackdrop = new THREE.Mesh(new THREE.BoxGeometry(19.6, h - 0.5, 0.2), warmSanctumBgMat);
  innerBackdrop.position.set(0, h / 2, -3.3);
  // Ceiling, so no sky shows over the murtis from close by
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(21.6, 0.24, 7.4), mandirStoneMat);
  ceiling.position.set(0, h - 0.14, -0.4);
  g.add(rearWall, leftOuter, rightOuter, innerBackdrop, ceiling);

  // Two Interior Divider Piers separating Left, Central, and Right Shrine Bays
  [-3.8, 3.8].forEach((dx) => {
    const divider = new THREE.Mesh(new THREE.BoxGeometry(1.25, h, 7.8), mandirStoneMat);
    divider.position.set(dx, h / 2, -0.3);
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(1.5, h * 0.9, 0.6), mandirShadeMat);
    jamb.position.set(dx, h * 0.45, 3.6);
    g.add(divider, jamb);
  });

  // Front Shrine Header Wall above the 3 Open Sanctum Doors (`y = 3.85..5.4`)
  const topHeader = new THREE.Mesh(new THREE.BoxGeometry(22.6, 0.9, 1.2), mandirStoneMat);
  topHeader.position.set(0, h - 0.45, 3.6);
  g.add(topHeader);

  // Three shrines with the Mandir's own murti photographs, left to right as seen on darshan
  const curtainMat = new THREE.MeshStandardMaterial({ color: 0x44207a, emissive: 0x3a1a70, emissiveIntensity: 0.3, roughness: 0.8, side: THREE.DoubleSide });
  const fringeMat = new THREE.MeshStandardMaterial({ color: 0xc2452d, roughness: 0.7 });
  const petalMats = [0xf59e0b, 0xb3122e, 0xfdf3f6].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.8 }));
  const FLOOR = 0.95; // top of the marble throne
  const TOP = 4.3;

  SHRINES.forEach(({ x, w, photo, aspect }) => {
    const goldTop = new THREE.Mesh(new THREE.BoxGeometry(w, 0.26, 0.42), goldMat);
    goldTop.position.set(x, 4.42, 3.7);
    g.add(goldTop);
    [-1, 1].forEach((side) => {
      // Doors folded right back against the wall, so they never cover the darshan from an angle
      const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.6, 4.0, 0.1), velvetMat);
      doorLeaf.position.set(x + side * (w / 2 + 0.31), 2.0, 3.97);
      const goldSide = new THREE.Mesh(new THREE.BoxGeometry(0.24, 4.3, 0.38), goldMat);
      goldSide.position.set(x + side * (w * 0.48), 2.15, 3.7);
      g.add(doorLeaf, goldSide);
    });

    // Marble throne in two steps with a gold edge
    const low = new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, 0.45, 3.0), marbleMat);
    low.position.set(x, 0.225, -1.3);
    const high = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, FLOOR, 2.0), marbleMat);
    high.position.set(x, FLOOR / 2, -1.9);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, 0.09, 2.08), goldMat);
    edge.position.set(x, FLOOR - 0.06, -1.9);
    g.add(low, high, edge);

    // Pleated purple curtain across the whole shrine
    const curtain = new THREE.PlaneGeometry(w, TOP - FLOOR + 0.5, 90, 1);
    const cp = curtain.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < cp.count; i++) cp.setZ(i, Math.sin(cp.getX(i) * 13) * 0.07 + Math.sin(cp.getX(i) * 5.3) * 0.04);
    curtain.computeVertexNormals();
    const drape = new THREE.Mesh(curtain, curtainMat);
    drape.position.set(x, (TOP + FLOOR) / 2 + 0.1, -2.75);
    g.add(drape);

    // The murti photograph, shown in its true colours whatever the time of day
    const H = TOP - FLOOR;
    const W = H * aspect;
    const map = photoTexture(`/images/murti/${photo}.webp`, 800 * 800);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const darshan = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map, toneMapped: false, fog: false }));
    darshan.position.set(x, FLOOR + H / 2, -1.75);
    g.add(darshan);

    // Turned gold pillars and a cusped gold arch frame the photograph
    const turned = [[0.2, 0], [0.2, 0.14], [0.13, 0.2], [0.17, 0.42], [0.1, 0.62], [0.12, 0.9], [0.085, 1.4], [0.13, 1.7], [0.085, 2.0], [0.1, 2.7], [0.16, 2.9], [0.1, 3.02], [0.2, 3.18], [0.2, 3.35], [0, 3.35]];
    const pillarGeo = new THREE.LatheGeometry(turned.map(([r, y]) => new THREE.Vector2(r * 0.9, (y / 3.35) * H)), 16);
    [-1, 1].forEach((side) => {
      const pillar = new THREE.Mesh(pillarGeo, goldMat);
      pillar.position.set(x + side * (W / 2 + 0.1), FLOOR, -1.68);
      g.add(pillar);
    });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(W + 0.75, 0.2, 0.4), goldMat);
    beam.position.set(x, TOP + 0.08, -1.66);
    const crest = new THREE.Mesh(new THREE.CylinderGeometry(W * 0.3 + 0.2, W * 0.3 + 0.2, 0.16, 24, 1, false, -Math.PI / 2, Math.PI), goldMat);
    crest.rotation.x = -Math.PI / 2;
    crest.scale.z = 0.4;
    crest.position.set(x, TOP + 0.16, -1.66);
    g.add(beam, crest);

    // Curtain swags with fringe either side of the photograph
    const gap = w / 2 - W / 2 - 0.3;
    if (gap > 0.5) {
      [-1, 1].forEach((side) => {
        const from = x + side * (W / 2 + 0.25);
        const to = x + side * (w / 2 - 0.05);
        for (let k = 0; k < 3; k++) {
          const pts = Array.from({ length: 9 }, (_, i) => {
            const t = i / 8;
            return new THREE.Vector3(from + (to - from) * t, TOP - 0.05 - k * 0.13 - Math.sin(t * Math.PI) * (0.3 + k * 0.12), -2.5 + k * 0.03);
          });
          g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, k === 2 ? 0.035 : 0.1, 6), k === 2 ? fringeMat : curtainMat));
        }
      });
    }

    // Fresh flowers laid along the foot of the throne
    const petal = new THREE.IcosahedronGeometry(0.095, 1);
    const n = Math.round((W + 0.5) / 0.15);
    for (let i = 0; i <= n; i++) {
      const flower = new THREE.Mesh(petal, petalMats[i % 3]);
      flower.position.set(x - (W + 0.5) / 2 + (i * (W + 0.5)) / n, FLOOR + 0.07 + (i % 2) * 0.03, -1.55 + (i % 2) * 0.09);
      g.add(flower);
    }
  });

  // One warm lamp for the whole hall, hung out over the devotees
  const lamp = new THREE.PointLight(0xffdcb0, isEvening ? 12 : 34, 26, 1.3);
  lamp.position.set(0, 3.9, 8.6);
  g.add(lamp);

  // Flanking Golden Aarti Lamp Stands (Deepaks) on Threshold Steps
  [-2.8, 2.8].forEach((lx) => {
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 1.35, 8), goldMat);
    stand.position.set(lx, 0.67, 4.35);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), jaliGlowMat);
    flame.position.set(lx, 1.45, 4.35);
    g.add(stand, flame);
  });

  return g;
}
