import * as THREE from "three";
import { buildGlowSprites } from "./vfx3D";
import { MANDAP_Z, createAbhishekMandap3D, inMandap } from "./abhishek3D";
import { applyWorldScaleUVs, createMarbleMap, createStoneMaps } from "./materials3D";
import type { CampusVenue } from "@/types/utsav";
import {
  type AnimatedDarshan3D,
  type AnimatedWalker3D,
  placeDarshanDevotee,
  placeWalkingDevotee,
  type DevoteeRole,
} from "./buildCampusDevotees3D";
import {
  createCarvedEntranceDoor3D,
  createSwaminarayanGarbhagruh3D,
} from "./buildSanctumAndDoors3D";
import { buildCartPath3D, createRangoliTexture } from "./buildCartPath3D";
import { addDepthFirst, batchStatic, instances, splitForView, type Seen } from "./batch3D";
import { buildMandir3D, onSideStair, PODIUM, SHRINE_Z, STEPS, TERRACE } from "./mandir3D";
import { buildWalls3D, type Walls3D } from "./walls3D";
import { RAMPS } from "./kalawad3D";
import { buildCity3D, type City3D } from "./city3D";
import { marigoldToran, windowMaterial } from "./joinery3D";
import { buildParkedScooters } from "./vehicles3D";
import {
  buildGrandRangoli3D,
  buildLanterns3D,
  buildLawns3D,
  buildLightStrings3D,
  createPavingTexture,
  GRAND_RANGOLI,
  LAWN_TREES,
  onLawn,
  shoeRack3D,
  waterStand3D,
} from "./grounds3D";
import { createTerraceMaterial, finishAshram, finishChhatralay, finishSabhagruh, finishSankul } from "./roofs3D";
import { buildCourtyard3D, createFreeSpotTest } from "./courtyard3D";
import {
  addWallDetail,
  carveWindows,
  detailAshram,
  detailGate,
  detailSabhagruh,
  handrail,
  type FacadeMaterials,
} from "./facade3D";

import {
  addRoadsides,
  buildStreetLamps,
  buildVegetation,
  bushMaterial,
  createBushGeometry,
  createAsphaltTexture,
  createGroundTexture,
  seededRandom,
  type LampPlacement,
  type PlantPlacement,
} from "./environment3D";

export const WORLD_SCALE = 0.16;

// Kalawad Road centre line, set back so its north footpath runs clear of the campus walls and Main Gate
const KALAWAD_X = 6;
const KALAWAD_Z = 74;

export function toWorldXZ(x: number, y: number): { wx: number; wz: number } {
  return {
    wx: (x - 900) * WORLD_SCALE,
    wz: (y - 525) * WORLD_SCALE,
  };
}

/** `aspect` is the board's width / height, so letters are never stretched; the text shrinks to fit. */
function createSignTexture(text: string, bg: string, fg: string, aspect: number): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.height = 512;
  canvas.width = Math.round(512 * aspect);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = "#fbbf24";
  ctx.lineWidth = 20;
  ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);
  ctx.fillStyle = fg;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let size = 260;
  do {
    ctx.font = `bold ${size}px system-ui, sans-serif`;
    size -= 4;
  } while (size > 40 && ctx.measureText(text).width > canvas.width - 180);
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 8);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function createLabelSpriteTexture(
  label: string,
  badge: string,
  isActive: boolean,
  isEvening: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(2, 2);

  const x = 20;
  const y = 26;
  const w = 472;
  const h = 76;
  const r = 38;

  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();

  ctx.fillStyle = isActive
    ? "#d97706"
    : isEvening
    ? "rgba(24, 17, 34, 0.92)"
    : "rgba(255, 251, 244, 0.95)";
  ctx.fill();
  ctx.lineWidth = isActive ? 6 : 4;
  ctx.strokeStyle = isActive ? "#fef3c7" : "#d97706";
  ctx.stroke();

  ctx.fillStyle = isActive ? "#fffbeb" : isEvening ? "#fef3c7" : "#451a03";
  ctx.font = "bold 31px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const fullText = badge ? `${label}  [${badge}]` : label;
  ctx.fillText(fullText, 256, 65);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addShadows(obj: THREE.Object3D) {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

/** Ornate Carved Indian Temple Pillar: stepped base, octagonal shaft, flared capital & bracket */
function createCarvedPillar3D(
  height: number,
  radius: number,
  matMain: THREE.Material,
  matTrim: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const baseH = height * 0.16;
  const capH = height * 0.16;
  const shaftH = height - baseH - capH;

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(radius * 2.8, baseH, radius * 2.8), matTrim);
  plinth.position.y = baseH / 2;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.88, radius * 1.02, shaftH, 8), matMain);
  shaft.position.y = baseH + shaftH / 2;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.98, radius * 0.16, 6, 12), matTrim);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = baseH + shaftH * 0.68;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.65, radius * 0.9, capH, 8), matTrim);
  cap.position.y = baseH + shaftH + capH / 2;
  const bracket = new THREE.Mesh(new THREE.BoxGeometry(radius * 3.4, capH * 0.45, radius * 2.2), matTrim);
  bracket.position.y = height - capH * 0.18;

  g.add(plinth, shaft, ring, cap, bracket);
  return g;
}

/** Cusped toran arch between two pillars: a stone panel whose lower edge is cut into scallops */
function createToranArch3D(width: number, mat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const lobes = Math.max(7, Math.round(width / 0.62)) | 1; // odd, so one lobe crowns the middle
  const archY = (t: number) => Math.cos(t * Math.PI) * 0.62 - 0.7;
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2 - 0.3, 0.44);
  shape.lineTo(-width / 2 - 0.3, archY(-0.5));
  for (let k = 0; k < lobes; k++) {
    const a = k / lobes - 0.5;
    const b = (k + 1) / lobes - 0.5;
    for (let s = 0; s <= 8; s++) {
      const u = s / 8;
      const t = a + (b - a) * u;
      shape.lineTo(t * width, archY(t) + Math.sin(u * Math.PI) * 0.19);
    }
  }
  shape.lineTo(width / 2 + 0.3, archY(0.5));
  shape.lineTo(width / 2 + 0.3, 0.44);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.26, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 1 });
  geo.translate(0, 0, -0.13);
  const uv = geo.getAttribute("uv") as THREE.BufferAttribute;
  for (let n = 0; n < uv.count; n++) uv.setXY(n, uv.getX(n) / 4, uv.getY(n) / 4);
  g.add(new THREE.Mesh(geo, mat));
  return g;
}

/** Ribbed Fluted Samran Dome with octagonal drum, chhajja overhang, ribs & kalash */
function createRibbedSamranDome3D(
  radius: number,
  height: number,
  matBody: THREE.Material,
  matTrim: THREE.Material,
  matGold: THREE.Material,
  isEvening: boolean
): THREE.Group {
  const g = new THREE.Group();
  const drumH = height * 0.24;
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.95, radius, drumH, 12), matTrim);
  drum.position.y = drumH / 2;
  const chhajja = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.02, radius * 1.18, 0.28, 12), matTrim);
  chhajja.position.y = drumH;

  // Lathe curved dome profile
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const r = radius * 0.94 * Math.cos(t * Math.PI * 0.48);
    const y = drumH + Math.sin(t * Math.PI * 0.5) * (height - drumH);
    pts.push(new THREE.Vector2(r, y));
  }
  const domeMesh = new THREE.Mesh(new THREE.LatheGeometry(pts, 18), matBody);
  g.add(drum, chhajja, domeMesh);

  // Fluted vertical ribs around dome
  for (let i = 0; i < 12; i++) {
    const ang = (i * Math.PI * 2) / 12;
    const rib = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.62, 0.07, 5, 10, Math.PI * 0.5), matTrim);
    rib.position.set(Math.cos(ang) * radius * 0.32, drumH, Math.sin(ang) * radius * 0.32);
    rib.rotation.y = -ang;
    g.add(rib);
  }

  // Lotus cap + golden kalash
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.22, radius * 0.34, 0.28, 12), matGold);
  cap.position.y = height + 0.1;
  const kalash = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.14, 0.95, 10), matGold);
  kalash.position.y = height + 0.65;
  g.add(cap, kalash);

  if (isEvening) {
    const ringBulb = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 1.06, 0.055, 6, 24),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    ringBulb.rotation.x = Math.PI / 2;
    ringBulb.position.y = drumH + 0.05;
    g.add(ringBulb);
  }

  return g;
}

/** Carved Balustrade Wall with individual stone rods & corner lamp posts */
function createBalusterWall3D(
  length: number,
  height: number,
  postMat: THREE.Material,
  rodMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(length, 0.22, 0.38), postMat);
  topRail.position.y = height;
  const botRail = new THREE.Mesh(new THREE.BoxGeometry(length, 0.24, 0.4), postMat);
  botRail.position.y = 0.12;
  g.add(topRail, botRail);

  const count = Math.max(4, Math.floor(length / 0.78));
  for (let i = 0; i < count; i++) {
    const x = -length / 2 + 0.38 + (i / (count - 1)) * (length - 0.76);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, height - 0.2, 6), rodMat);
    rod.position.set(x, height / 2, 0);
    g.add(rod);
  }
  return g;
}

/** Open 4-pillar Rooftop Chhatri Pavilion with Chhajja Eaves & Dome (Photo 1 Sankul) */
function createRooftopChhatri3D(
  size: number,
  matBody: THREE.Material,
  matDark: THREE.Material,
  matGold: THREE.Material,
  isEvening: boolean
): THREE.Group {
  const g = new THREE.Group();
  const half = size * 0.38;
  [
    [-half, -half],
    [half, -half],
    [-half, half],
    [half, half],
  ].forEach(([px, pz]) => {
    const p = createCarvedPillar3D(2.1, 0.16, matBody, matDark);
    p.position.set(px, 0, pz);
    g.add(p);
  });
  const eave = new THREE.Mesh(new THREE.BoxGeometry(size * 1.15, 0.22, size * 1.15), matDark);
  eave.position.y = 2.15;
  g.add(eave);
  const dome = createRibbedSamranDome3D(size * 0.42, 1.5, matBody, matDark, matGold, isEvening);
  dome.position.y = 2.25;
  g.add(dome);
  return g;
}

/** Distinct 3-Story Akshar Brahm Sankul L-Wing Complex with Terracotta Jali Gallery & Jharokhas */
function createAksharBrahmSankul3D(
  width: number,
  depth: number,
  matLight: THREE.Material,
  matDark: THREE.Material,
  matGold: THREE.Material,
  jaliGlowMat: THREE.Material,
  isEvening: boolean
): THREE.Group {
  const g = new THREE.Group();

  // Main 3-story Sandstone Core (height 9.2)
  const core = new THREE.Mesh(new THREE.BoxGeometry(width, 9.2, depth), matLight);
  core.position.y = 4.6;
  g.add(core);

  // Rear SW L-Wing Step-Out matching Google Maps Satellite Silhouette
  const wingW = width * 0.44;
  const wingD = depth * 0.72;
  const rearWing = new THREE.Mesh(new THREE.BoxGeometry(wingW, 9.2, wingD), matLight);
  rearWing.position.set(width * 0.22, 4.6, -depth / 2 - wingD / 2 + 0.5);
  g.add(rearWing);

  // Horizontal Floor Cornices
  [3.4, 6.5].forEach((cy) => {
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(width + 0.7, 0.28, depth + 0.7), matDark);
    ledge.position.y = cy;
    g.add(ledge);
  });

  // Ground Covered Veranda Colonnade along Front (+Z Courtyard) & SE (-X Kalawad Rd) faces with Open Entry Gap
  const verandaDepth = 4.0;
  const verandaRoof = new THREE.Mesh(
    new THREE.BoxGeometry(width + 2.2, 0.42, verandaDepth),
    matDark
  );
  verandaRoof.position.set(0, 3.35, depth / 2 + verandaDepth / 2);
  // Railing along the veranda edge, open in front of the main door and both side doors
  const sideDoorX = width * 0.3;
  const railEnd = width / 2 + 0.9;
  const gaps: Array<[number, number]> = [
    [-sideDoorX - 1.8, -sideDoorX + 1.8],
    [-3.4, 3.4],
    [sideDoorX - 1.8, sideDoorX + 1.8],
  ];
  let from = -railEnd;
  [...gaps, [railEnd, railEnd] as [number, number]].forEach(([gapStart, gapEnd]) => {
    const len = gapStart - from;
    if (len > 1) {
      const rail = createBalusterWall3D(len, 1.15, matDark, matLight);
      rail.position.set(from + len / 2, 0, depth / 2 + verandaDepth - 0.15);
      g.add(rail);
    }
    from = gapEnd;
  });
  g.add(verandaRoof);

  // Carved Courtyard Doors & Entry Steps into Akshar Brahm Sankul (Center Grand Door + Flanking + SE Side)
  const sankulMainDoor = createCarvedEntranceDoor3D(4.2, 2.8, matDark, matGold, jaliGlowMat, true);
  sankulMainDoor.position.set(0, 0, depth / 2 + 0.05);
  const sankulSideL = createCarvedEntranceDoor3D(2.8, 2.55, matDark, matGold, jaliGlowMat, false);
  sankulSideL.position.set(-width * 0.3, 0, depth / 2 + 0.05);
  const sankulSideR = createCarvedEntranceDoor3D(2.8, 2.55, matDark, matGold, jaliGlowMat, false);
  sankulSideR.position.set(width * 0.3, 0, depth / 2 + 0.05);
  const sankulSeDoor = createCarvedEntranceDoor3D(3.2, 2.7, matDark, matGold, jaliGlowMat, true);
  sankulSeDoor.rotation.y = -Math.PI / 2;
  sankulSeDoor.position.set(-width / 2 - 0.05, 0, 0);
  g.add(sankulMainDoor, sankulSideL, sankulSideR, sankulSeDoor);

  // Warm Ground & 2nd-Floor Arched Windows along Sankul Courtyard Facade
  [-width * 0.4, -width * 0.18, width * 0.18, width * 0.4].forEach((wx) => {
    const win1 = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.4, 0.25), jaliGlowMat);
    win1.position.set(wx, 1.85, depth / 2 + 0.08);
    g.add(win1);
  });

  const pillarCount = Math.max(7, Math.floor(width / 3.8));
  for (let i = 0; i < pillarCount; i++) {
    const px = -width / 2 - 0.5 + (i / (pillarCount - 1)) * (width + 1.0);
    const col = createCarvedPillar3D(3.25, 0.22, matLight, matDark);
    col.position.set(px, 0, depth / 2 + verandaDepth - 0.22);
    g.add(col);
  }

  // Green Veranda Roof Planters (visible along 1st floor terrace in Photo 1)
  const bushMat = bushMaterial(isEvening);
  const bushGeo = createBushGeometry(0.5);
  for (let sx = -width / 2 + 1.5; sx <= width / 2 - 1.5; sx += 3.2) {
    const shrub = new THREE.Mesh(bushGeo, bushMat);
    shrub.rotation.y = sx;
    shrub.position.set(sx, 3.68, depth / 2 + verandaDepth - 0.5);
    g.add(shrub);
  }

  // 2nd Floor Projecting Carved Jharokha Balconies + Sloped Window Chhajjas
  [-width * 0.34, -width * 0.11, width * 0.11, width * 0.34].forEach((jx) => {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.26, 1.55), matDark);
    slab.position.set(jx, 4.4, depth / 2 + 0.72);
    const rail = createBalusterWall3D(4.6, 0.98, matDark, matLight);
    rail.position.set(jx, 4.5, depth / 2 + 1.38);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.22, 1.25), matDark);
    hood.position.set(jx, 6.2, depth / 2 + 0.62);
    hood.rotation.x = 0.25;
    const win = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.25, 0.25), jaliGlowMat); // opens onto the balcony
    win.position.set(jx, 5.2, depth / 2 + 0.08);
    g.add(slab, rail, hood, win);
  });

  // End Jharokha on SE Side facing Main Gate & Kalawad Rd
  const endSlab = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.26, 5.2), matDark);
  endSlab.position.set(-width / 2 - 0.72, 4.4, 0);
  const endRail = createBalusterWall3D(5.0, 0.98, matDark, matLight);
  endRail.rotation.y = Math.PI / 2;
  endRail.position.set(-width / 2 - 1.38, 4.5, 0);
  g.add(endSlab, endRail);

  // 3rd Floor Continuous Projecting Red-Sandstone Jali Gallery + Brackets
  const galFloor = new THREE.Mesh(new THREE.BoxGeometry(width + 1.4, 0.36, depth + 1.4), matDark);
  galFloor.position.set(0, 6.75, 0);
  const galRailF = createBalusterWall3D(width + 1.2, 1.55, matDark, jaliGlowMat);
  galRailF.position.set(0, 6.95, depth / 2 + 0.55);
  const galRailL = createBalusterWall3D(depth + 1.0, 1.55, matDark, jaliGlowMat);
  galRailL.rotation.y = Math.PI / 2;
  galRailL.position.set(-width / 2 - 0.55, 6.95, 0);
  const galRailR = galRailL.clone();
  galRailR.position.x = width / 2 + 0.55;
  const topCornice = new THREE.Mesh(new THREE.BoxGeometry(width + 1.9, 0.4, depth + 1.9), matDark);
  topCornice.position.y = 9.15;
  g.add(galFloor, galRailF, galRailL, galRailR, topCornice);

  // Four Ornate Corner Rooftop Chhatri Pavilions + Roof Signboard (Photo 1!)
  [
    [-width * 0.36, depth * 0.24],
    [width * 0.36, depth * 0.24],
    [-width * 0.36, -depth * 0.26],
    [width * 0.36, -depth * 0.26],
  ].forEach(([cx, cz]) => {
    const ch = createRooftopChhatri3D(3.2, matLight, matDark, matGold, isEvening);
    ch.position.set(cx, 9.35, cz);
    g.add(ch);
  });

  const signTex = createSignTexture("અક્ષર બ્રહ્મ સંકુલ", "#7c2d12", "#fef3c7", 11.5 / 2.2);
  const sankulSign = new THREE.Mesh(
    new THREE.PlaneGeometry(11.5, 2.2),
    new THREE.MeshBasicMaterial({ map: signTex })
  );
  sankulSign.position.set(0, 10.6, depth / 2 - 0.6);
  g.add(sankulSign);

  return g;
}

/**
 * Distinct 2-Story Sant Ashram (Sant Kutir) Quadrangle Haveli with Open Inner Sky Courtyard
 * Positioned right beside Pramukh Swami Sabhagruh & slightly rotated toward the Main Mandir.
 */
function createSantAshramQuadrangle3D(
  outerSize: number,
  innerHole: number,
  matCream: THREE.Material,
  matTrim: THREE.Material,
  matGold: THREE.Material,
  jaliGlowMat: THREE.Material,
  isEvening: boolean
): THREE.Group {
  const g = new THREE.Group();
  const h = 6.6;
  const wingT = (outerSize - innerHole) / 2;
  const offset = (outerSize - wingT) / 2;

  // 4-Sided Closed Quadrangle around an Open Landscaped Sky Courtyard (matches Satellite Photo!)
  const frontWing = new THREE.Mesh(new THREE.BoxGeometry(outerSize, h, wingT), matCream);
  frontWing.position.set(0, h / 2, offset);
  const backWing = new THREE.Mesh(new THREE.BoxGeometry(outerSize, h, wingT), matCream);
  backWing.position.set(0, h / 2, -offset);
  const leftWing = new THREE.Mesh(new THREE.BoxGeometry(wingT, h, innerHole + 0.4), matCream);
  leftWing.position.set(-offset, h / 2, 0);
  const rightWing = new THREE.Mesh(new THREE.BoxGeometry(wingT, h, innerHole + 0.4), matCream);
  rightWing.position.set(offset, h / 2, 0);
  g.add(frontWing, backWing, leftWing, rightWing);

  // Inner Courtyard Stone Paving & Central Sacred Tulsi-Kyaro Planter (visible inside hollow square!)
  const innerFloor = new THREE.Mesh(
    new THREE.BoxGeometry(innerHole + 0.4, 0.24, innerHole + 0.4),
    new THREE.MeshStandardMaterial({ color: isEvening ? 0x3b2c35 : 0xeaddca, roughness: 0.7 })
  );
  innerFloor.position.y = 0.12;
  const tulsiBase = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.0, 3.4), matTrim);
  tulsiBase.position.y = 0.62;
  const tulsiPlant = new THREE.Mesh(
    createBushGeometry(1.1, 8),
    bushMaterial(isEvening)
  );
  tulsiPlant.position.y = 1.65;
  g.add(innerFloor, tulsiBase, tulsiPlant);

  // Terracotta Plinth Band & Top Parapet Coping along Quadrangle Wings
  [
    [0, offset, outerSize + 0.6, wingT + 0.6],
    [0, -offset, outerSize + 0.6, wingT + 0.6],
    [-offset, 0, wingT + 0.6, innerHole + 0.4],
    [offset, 0, wingT + 0.6, innerHole + 0.4],
  ].forEach(([cx, cz, bw, bd]) => {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.42, bd), matTrim);
    cap.position.set(cx, h + 0.2, cz);
    const mid = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.24, bd), matTrim);
    mid.position.set(cx, 3.3, cz);
    g.add(cap, mid);
  });

  // Symmetrical Central Darwaja Entrance Porch + Samran Dome on Mandir-Facing Facade (+Z)
  const porch = new THREE.Mesh(new THREE.BoxGeometry(11.5, 4.2, 3.8), matCream);
  porch.position.set(0, 2.1, outerSize / 2 + 1.8);
  const porchTop = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.4, 4.2), matTrim);
  porchTop.position.set(0, 4.35, outerSize / 2 + 1.8);
  const porchFace = outerSize / 2 + 3.7;
  for (const px of [-5.3, -2.7, 2.7, 5.3]) {
    const col = createCarvedPillar3D(4.1, 0.24, matCream, matTrim);
    col.position.set(px, 0, porchFace + 0.2);
    g.add(col);
  }
  for (const px of [-4, 4]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.5, 0.25), jaliGlowMat);
    win.position.set(px, 2.1, porchFace + 0.02);
    g.add(win);
  }
  const archDoor = createCarvedEntranceDoor3D(3.8, 3.1, matTrim, matGold, jaliGlowMat, true);
  archDoor.position.set(0, 0, porchFace + 0.02); // on the porch front; it used to be buried inside the porch
  const eastAshramDoor = createCarvedEntranceDoor3D(3.2, 2.8, matTrim, matGold, jaliGlowMat, true);
  eastAshramDoor.rotation.y = Math.PI / 2;
  eastAshramDoor.position.set(outerSize / 2 + 0.05, 0, 0);
  const innerChowkDoor = createCarvedEntranceDoor3D(2.6, 2.5, matTrim, matGold, jaliGlowMat, false);
  innerChowkDoor.position.set(0, 0.12, -innerHole / 2 - 0.04);
  const centerDome = createRibbedSamranDome3D(2.8, 3.1, matCream, matTrim, matGold, isEvening);
  centerDome.position.set(0, h + 0.4, offset);
  g.add(porch, porchTop, archDoor, eastAshramDoor, innerChowkDoor, centerDome);

  // Two Rows of Quiet Recessed Arched Windows across Front & East Courtyard Walls
  for (let wx = -outerSize * 0.36; wx <= outerSize * 0.36; wx += 4.8) {
    if (Math.abs(wx) < 5.5) continue;
    [1.8, 4.9].forEach((wy) => {
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.5, 0.25), jaliGlowMat);
      win.position.set(wx, wy, outerSize / 2 + 0.08);
      g.add(win);
    });
  }
  for (let wz = -outerSize * 0.34; wz <= outerSize * 0.34; wz += 5.2) {
    [1.8, 4.9].forEach((wy) => {
      const winE = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.5, 1.75), jaliGlowMat);
      winE.position.set(outerSize / 2 + 0.08, wy, wz);
      g.add(winE);
    });
  }

  // Four Compact Corner Domes (Distinct from Sankul's Tall Open Chhatris!)
  [
    [-offset, offset],
    [offset, offset],
    [-offset, -offset],
    [offset, -offset],
  ].forEach(([dx, dz]) => {
    const cd = createRibbedSamranDome3D(1.7, 1.9, matTrim, matCream, matGold, isEvening);
    cd.position.set(dx, h + 0.42, dz);
    g.add(cd);
  });

  return g;
}

export interface BuiltCampus3D {
  root: THREE.Group;
  trackCurve: THREE.CatmullRomCurve3;
  stationUByVenueId: Map<string, number>;
  landmarkGroups: Map<string, THREE.Group>;
  labelSprites: Map<string, THREE.Sprite>;
  animatedFlags: THREE.Mesh[];
  animatedWalkers: AnimatedWalker3D[];
  animatedDarshans: AnimatedDarshan3D[];
  /** Time value that drives the foliage wind; set it every frame */
  windUniform: { value: number };
  /** Moves the Kalawad Road traffic; call every frame */
  updateTraffic: (tSec: number, seen?: Seen) => void;
  /** Solid surfaces the free camera cannot pass */
  walls: Walls3D;
  city: City3D;
  /** Moves the shadows of people who walk */
  updatePeople: () => void;
  /** Tree trunks and canopies the camera must keep out of */
  obstacles: Array<{ x: number; z: number; r: number }>;
}

/** Level ground, left open where Kalawad Road goes down to pass under the railway. */
function groundWithRamps(size: number): THREE.BufferGeometry {
  const h = size / 2;
  const shape = new THREE.Shape([[-h, -h], [h, -h], [h, h], [-h, h]].map(([x, y]) => new THREE.Vector2(x, y)));
  const c = Math.cos(0.343);
  const s = Math.sin(0.343);
  RAMPS.forEach(([from, to, half]) => {
    const corners = [[from, -half], [to, -half], [to, half], [from, half]];
    shape.holes.push(new THREE.Path(corners.map(([lx, lz]) => new THREE.Vector2(KALAWAD_X + lx * c + lz * s, -(KALAWAD_Z - lx * s + lz * c)))));
  });
  const geo = new THREE.ShapeGeometry(shape);
  const uv = geo.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / size + 0.5, uv.getY(i) / size + 0.5);
  return geo;
}

export function buildMandirCampus3D(
  venues: CampusVenue[],
  isEvening: boolean,
  lowQuality = false
): BuiltCampus3D {
  const root = new THREE.Group();
  const landmarkGroups = new Map<string, THREE.Group>();
  const labelSprites = new Map<string, THREE.Sprite>();
  const animatedFlags: THREE.Mesh[] = [];
  const animatedWalkers: AnimatedWalker3D[] = [];
  const animatedDarshans: AnimatedDarshan3D[] = [];
  let windUniform: { value: number } = { value: 0 };
  let obstacles: Array<{ x: number; z: number; r: number }> = [];

  // Authentic Rajkot Mandir Sandstone & Evening Pink-Gold Floodlight Materials
  const mandirStoneMat = new THREE.MeshStandardMaterial({
    color: isEvening ? 0xf0bfa5 : 0xe9b496,
    roughness: 0.62,
    metalness: 0.0,
    emissive: isEvening ? 0x6b2a18 : 0x000000,
    emissiveIntensity: isEvening ? 0.28 : 0,
  });
  const mandirShadeMat = new THREE.MeshStandardMaterial({
    color: isEvening ? 0xcf9279 : 0xd99f84,
    roughness: 0.68,
  });
  const haveliStoneMat = new THREE.MeshStandardMaterial({
    color: isEvening ? 0xeab49a : 0xe5b094,
    roughness: 0.66,
  });
  const haveliDarkMat = new THREE.MeshStandardMaterial({
    color: isEvening ? 0xb56b53 : 0xc87c62,
    roughness: 0.72,
  });
  const marbleMat = new THREE.MeshStandardMaterial({
    color: isEvening ? 0xfce7f3 : 0xf7efe4,
    roughness: 0.3,
    metalness: 0.06,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.25,
    metalness: 0.85,
  });
  const jaliGlowMat = new THREE.MeshStandardMaterial({
    color: isEvening ? 0xfde047 : 0x5a3a26,
    emissive: isEvening ? 0xfbbf24 : 0x000000,
    emissiveIntensity: isEvening ? 1.35 : 0,
    roughness: isEvening ? 0.4 : 0.85,
    metalness: 0,
  });
  const silverMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.9,
    roughness: 0.2,
  });

  // Carved sandstone and veined marble surface detail
  const stone = createStoneMaps();
  const stoneMats = [mandirStoneMat, mandirShadeMat, haveliStoneMat, haveliDarkMat];
  stoneMats.forEach((m) => {
    m.map = stone.map;
    m.normalMap = stone.normalMap;
  });
  marbleMat.map = createMarbleMap();

  const facadeMats: FacadeMaterials = {
    stone: haveliStoneMat,
    trim: haveliDarkMat,
    gold: goldMat,
    opening: jaliGlowMat,
    glass: windowMaterial(isEvening),
    wood: new THREE.MeshStandardMaterial({ color: 0x5b3317, roughness: 0.7 }),
  };

  // 1. Wide Continuous Ground Plane + Spacious Open Stone Courtyard Plaza (Zero Cramped Layout!)
  const outerEarth = new THREE.Mesh(
    groundWithRamps(2400),
    new THREE.MeshStandardMaterial({
      map: createGroundTexture(isEvening, 149),
      roughness: 0.95,
    })
  );
  outerEarth.rotation.x = -Math.PI / 2;
  outerEarth.position.set(0, -0.06, 0);
  outerEarth.receiveShadow = true;
  root.add(outerEarth);

  // Endless ground beyond the campus so the horizon dissolves into the haze instead of ending in an edge
  // Near and far parts apart: one sheet this wide has triangles too long to draw without flicker
  const farMat = new THREE.MeshBasicMaterial({ color: isEvening ? 0x6a5560 : 0xd5c7a8 });
  const square = (h: number) => [[-h, -h], [h, -h], [h, h], [-h, h]].map(([x, y]) => new THREE.Vector2(x, y));
  const horizon = new THREE.Shape(square(30000));
  horizon.holes.push(new THREE.Path(square(2500)));
  const farGround = new THREE.Mesh(groundWithRamps(5000), farMat);
  farGround.add(new THREE.Mesh(new THREE.ShapeGeometry(horizon), farMat));
  farGround.rotation.x = -Math.PI / 2;
  farGround.position.y = -0.3;
  farGround.name = "farGround";
  root.add(farGround);

  const plazaTex = createPavingTexture(isEvening, 310, 200, lowQuality);
  // The stone floor ends at the compound walls and at the two roads
  const paved: Array<[number, number]> = [
    [-108.4, -88.4], [39, -88.4], [55.9, -40.4], [144.4, -40.4], [148.4, 6], [150, 12], [-42, 80.5], [-42, 74.4], [-108.4, 56.4],
  ];
  const floorGeo = new THREE.ShapeGeometry(new THREE.Shape(paved.map(([x, z]) => new THREE.Vector2(x - 12, -(z + 10)))));
  const floorAt = floorGeo.getAttribute("position");
  floorGeo.setAttribute("uv", new THREE.Float32BufferAttribute(Array.from({ length: floorAt.count }, (_, i) => [floorAt.getX(i) / 310 + 0.5, floorAt.getY(i) / 200 + 0.5]).flat(), 2));
  const courtyardFloor = new THREE.Mesh(
    floorGeo,
    new THREE.MeshStandardMaterial({ map: plazaTex, roughness: 0.65, metalness: 0.03 })
  );
  courtyardFloor.rotation.x = -Math.PI / 2;
  courtyardFloor.position.set(12, 0.08, -10);
  courtyardFloor.receiveShadow = true;
  root.add(courtyardFloor);

  // Back lanes behind the west and north walls, with a kerb on each side
  const laneMat = new THREE.MeshStandardMaterial({ map: createAsphaltTexture(isEvening, 1, 14, false), roughness: 0.9 });
  const laneKerb = new THREE.MeshStandardMaterial({ color: isEvening ? 0x6a667a : 0xd8d0c0, roughness: 0.9 });
  for (const [x, z, w, d] of [[-111.5, -14.4, 5, 160], [-40.75, -92, 146.5, 5], [-116.5, 63, 5, 5.2]]) {
    const lane = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), laneMat);
    lane.position.set(x, 0.04, z);
    lane.receiveShadow = true;
    root.add(lane);
  }
  for (const [x, z, w, d] of [[-114.15, -17, 0.3, 155], [-42, -94.65, 144, 0.3], [-108.7, -16, 0.6, 145], [-39.5, -89, 138.5, 0.6]]) {
    const kerb = new THREE.Mesh(new THREE.BoxGeometry(w, 0.24, d), laneKerb);
    kerb.position.set(x, 0.06, z);
    kerb.receiveShadow = true;
    root.add(kerb);
  }

  // Kalawad Road, outside the southern boundary, is drawn with the city (kalawad3D)
  const sRoadMat = new THREE.MeshStandardMaterial({ map: createAsphaltTexture(isEvening, 1, 20), roughness: 0.88 });
  const dashMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24 });

  // Sahakar Nagar Main Rd running NNW-to-SSE (`rotation.y = +0.34`) strictly between Main Campus & Premvati!
  const sahakarRd = new THREE.Group();
  sahakarRd.position.set(66, 0.06, -12);
  sahakarRd.rotation.y = 0.34;
  const sSurface = new THREE.Mesh(new THREE.BoxGeometry(11, 0.16, 228), sRoadMat);
  sSurface.position.set(0, 0, -61.5); // runs on north between the neighbourhood blocks
  sahakarRd.add(sSurface);
  addRoadsides(sahakarRd, { length: 228, width: 11, axis: "z" }, -61.5, isEvening, 1.2);
  for (let rz = -174; rz <= 42; rz += 12) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 5.5), dashMat);
    dash.position.set(0, 0.11, rz);
    sahakarRd.add(dash);
  }
  root.add(sahakarRd);

  // Perimeter Compound Walls   MAIN CAMPUS HAS ONLY 2 GATES (Gate near Sankul + Gate near Sabhagruh!)
  const buildCompoundWall = (x1: number, z1: number, x2: number, z2: number) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(len, 2.3, 0.8), haveliDarkMat);
    wall.position.set((x1 + x2) / 2, 1.15, (z1 + z2) / 2);
    wall.rotation.y = -Math.atan2(dz, dx);
    addShadows(wall);
    root.add(wall);
    addWallDetail(root, x1, z1, x2, z2, haveliDarkMat, haveliStoneMat);
  };
  // Along Kalawad Road the boundary is a low stone wall with a rust-red railing, so the Mandir shows through
  const rustMat = new THREE.MeshStandardMaterial({ color: isEvening ? 0x5e2d22 : 0x8a3f2c, roughness: 0.6, metalness: 0.2 });
  const buildRailing = (x1: number, z1: number, x2: number, z2: number) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const run = new THREE.Group();
    run.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
    run.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
    const add = (mat: THREE.Material, w: number, h: number, d: number, x: number, y: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, 0);
      run.add(m);
    };
    add(haveliStoneMat, len, 0.85, 0.5, 0, 0.42);
    add(haveliDarkMat, len, 0.14, 0.66, 0, 0.92);
    for (const y of [1.12, 2.12]) add(rustMat, len, 0.07, 0.07, 0, y);
    const posts = Math.max(1, Math.round(len / 3.6));
    for (let i = 0; i <= posts; i++) {
      const x = -len / 2 + (i * len) / posts;
      add(haveliDarkMat, 0.5, 2.3, 0.6, x, 1.15);
      add(haveliStoneMat, 0.66, 0.16, 0.76, x, 2.38);
      if (i === posts) break;
      const bars = Math.round(len / posts / 0.24);
      for (let k = 2; k < bars - 1; k++) add(rustMat, 0.045, k % 2 ? 1.5 : 1.3, 0.045, x + ((k + 0.5) * len) / posts / bars, k % 2 ? 1.74 : 1.64);
    }
    addShadows(run);
    root.add(run);
  };
  buildCompoundWall(-108, 56, -108, -88);
  // North-East: the Sabhagruh's own East face is the boundary along Sahakar Nagar Rd, so the wall
  // stops at its corners instead of running through its East entrance and onto the footpath.
  buildCompoundWall(-108, -88, 31.2, -88);
  buildCompoundWall(31.2, -88, 31.8, -84.4);  // to the Sabhagruh's North-East corner
  buildCompoundWall(39.9, -51.2, 44, -45);    // Sabhagruh's South-East corner to North pillar of Gate near Sabhagruh
  buildCompoundWall(48, -26, 73, 36);    // resumes from South pillar of Gate near Sabhagruh (100% solid!)
  buildRailing(73, 36, 38, 46);     // SE Mandir corner
  buildRailing(38, 46, -14, 65);    // along Kalawad Road to East pillar of Main Entry Gate near Sankul
  buildCompoundWall(-42, 74, -108, 56);  // West pillar of Main Entry Gate near Sankul to SW corner

  // Premvati / Chhatralay Compound Walls   ONLY 1 GATE (Premvati Gate opposite Sabhagruh Gate!)
  buildCompoundWall(64, -40, 67, -33);   // North pillar of Premvati Gate
  buildCompoundWall(78, -3, 88, 28);     // South pillar of Premvati Gate to SW Premvati corner
  buildRailing(88, 28, 148, 6);     // Parallel to Kalawad Rd North shoulder (NEVER touches Premvati or Kalawad Rd!)
  buildCompoundWall(148, 6, 144, -40);
  buildCompoundWall(144, -40, 64, -40);

  // Real Perimeter Shade Trees, Palms & Mandir Flanking Garden Islands (Satellite Photo!)
  const treeCoords: Array<[number, number, boolean, number?]> = [
    [-98, 45, false], [-98, 22, false], [-98, -12, false], [-98, -55, false],
    [-4, -36, false], [24, -41, false], // none in front of the Yogi Sabhagruh doors
    [60, -2, false], [61.6, 19, false],
    [96, 19, false], [120, 13, false], [138, 5, false], [134, -30, false],
    [32.9, 45.7, true], [20, 48.5, true], [-3.4, 58, true], [-46, 68, true],
    // Flanking green gardens around Main Mandir perimeter (each spot checked clear of plinths, walls and porticos)
    [-0.8, -10, false], [5, -14.3, false], [10.9, -17.3, false],
    [-2.3, 20.4, false], [12.5, 35.1, false, 0.62], [36.8, -14.8, false],
    ...LAWN_TREES,
    [15.2, 39, false, 0.62], // with the small tree above, in line with the foot of the left front stairs
  ];
  const plantRnd = seededRandom(4242);
  const plants: PlantPlacement[] = treeCoords.map(([tx, tz, isPalm, scale]) => ({
    kind: isPalm ? "palm" : plantRnd() > 0.45 || scale ? "neem" : "ashoka",
    x: tx,
    z: tz,
    scale,
  }));
  const treeRadius: Record<string, number> = { neem: 3.6, ashoka: 1.5, palm: 1.4, shrub: 0, flowerShrub: 0 };
  obstacles = plants
    .filter((p) => treeRadius[p.kind] > 0)
    .map((p) => ({ x: p.x, z: p.z, r: treeRadius[p.kind] * (p.scale ?? 1) * 1.1 }));
  const vegetation = buildVegetation(plants, isEvening);
  windUniform = vegetation.userData.wind as { value: number };
  root.add(vegetation, buildLawns3D(isEvening), buildGrandRangoli3D(isEvening));
  const terraceMat = createTerraceMaterial(isEvening);

  // Street lamps along both footpaths of Kalawad Rd and the east footpath of Sahakar Nagar Rd
  {
    const lamps: LampPlacement[] = [];
    const kth = 0.343;
    // Keep lamps off the Sahakar Nagar Rd junction and clear of the Main Gate pillars
    const sth = 0.34;
    const onSahakar = (x: number, z: number) =>
      Math.abs((x - 66) * Math.cos(sth) - (z + 12) * Math.sin(sth)) < 8.5;
    const nearMainGate = (x: number, z: number) =>
      [[-34.8, 74.5], [-21.2, 69.5]].some(([gx, gz]) => Math.hypot(x - gx, z - gz) < 5);
    for (let lx = -160; lx <= 160; lx += 30) {
      for (const side of [-1, 1]) {
        const lz = side * 10.9;
        const x = KALAWAD_X + lx * Math.cos(kth) + lz * Math.sin(kth);
        const z = KALAWAD_Z - lx * Math.sin(kth) + lz * Math.cos(kth);
        const sideStreet = side === 1 && [-98.5, -60.5, -23.5, 21].some((m) => Math.abs(lx - m) < 9);
        if (onSahakar(x, z) || nearMainGate(x, z) || sideStreet) continue;
        lamps.push({
          x,
          z,
          // arm points toward the road centre (local -side z)
          rotY: kth + (side === 1 ? Math.PI / 2 : -Math.PI / 2),
        });
      }
    }
    root.add(buildStreetLamps(lamps, isEvening));
    if (isEvening) {
      // soft halos around each lamp head
      root.add(
        buildGlowSprites(
          lamps.map(
            (l) => new THREE.Vector3(l.x + Math.cos(l.rotY) * 1.35, 5.0, l.z - Math.sin(l.rotY) * 1.35)
          ),
          "255,214,140",
          9
        )
      );
    }
  }

  // 2. MONUMENTAL WIDE NORTH SABHAGRUH (Slightly Tilted +0.24 rad, 82x34 Authentic Scale!)
  const sabhaComplex = new THREE.Group();
  sabhaComplex.position.set(-4, 0, -58);
  sabhaComplex.rotation.y = 0.24;

  const sabhaBody = new THREE.Mesh(new THREE.BoxGeometry(82, 12.2, 34), haveliStoneMat);
  sabhaBody.position.y = 6.1;
  sabhaComplex.add(sabhaBody);

  // 7 Skylight/Solar Roof Bays (Exact match to Satellite Photo!)
  const bayMat = new THREE.MeshStandardMaterial({
    color: isEvening ? 0x334155 : 0x94a3b8,
    roughness: 0.38,
    metalness: 0.35,
  });
  for (let b = 0; b < 7; b++) {
    const bay = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.9, 15.0), bayMat);
    bay.position.set(-28.5 + b * 9.5, 12.6, -4.0);
    sabhaComplex.add(bay);
  }
  const roofParapet = new THREE.Mesh(new THREE.BoxGeometry(82.8, 0.9, 0.8), haveliDarkMat);
  roofParapet.position.set(0, 12.65, 16.7);
  sabhaComplex.add(roofParapet);
  for (let mx = -39.5; mx <= 39.5; mx += 2.6) {
    const merlon = new THREE.Mesh(new THREE.ConeGeometry(0.54, 1.0, 4), haveliDarkMat);
    merlon.position.set(mx, 13.55, 16.7);
    sabhaComplex.add(merlon);
  }

  const signTex = createSignTexture("શ્રી સ્વામિનારાયણ મંદિર • પ્રમુખ સ્વામી સભાગૃહ", "#7f1d1d", "#fecaca", 18.5 / 2.6);
  const signBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(18.5, 2.6),
    new THREE.MeshBasicMaterial({ map: signTex })
  );
  signBoard.position.set(-31, 10.0, 17.12); // clear of the terrace chhatri in front
  sabhaComplex.add(signBoard);

  for (let jx = -16; jx <= 36; jx += 3.2) {
    const jali = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.9, 0.3), jaliGlowMat);
    jali.position.set(jx, 9.8, 17.1);
    sabhaComplex.add(jali);
  }
  const midChhajja = new THREE.Mesh(new THREE.BoxGeometry(56, 0.5, 2.8), haveliDarkMat);
  midChhajja.position.set(11, 6.6, 18.2);
  sabhaComplex.add(midChhajja);
  for (let jx = -12; jx <= 35; jx += 3.2) {
    const jaliMid = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.6, 0.3), jaliGlowMat);
    jaliMid.position.set(jx, 5.4, 17.1);
    sabhaComplex.add(jaliMid);
  }

  // Grounded 2-Story Projecting Staircase & Entrance Block on Left (Matches Photo 4!)
  const lowerStairWing = new THREE.Mesh(new THREE.BoxGeometry(24, 6.2, 6.4), haveliStoneMat);
  lowerStairWing.position.set(-25, 3.1, 20.0);
  const lowerWingRoof = new THREE.Mesh(new THREE.BoxGeometry(24.8, 0.42, 6.9), haveliDarkMat);
  lowerWingRoof.position.set(-25, 6.3, 20.0);
  sabhaComplex.add(lowerStairWing, lowerWingRoof);

  // Two vertical glowing stair windows on front of the 2-story block
  [-29.5, -20.5].forEach((wx) => {
    [2.0, 4.4].forEach((wy) => {
      const win = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.7, 0.25), jaliGlowMat);
      win.position.set(wx, wy, 23.22);
      sabhaComplex.add(win);
    });
  });

  // Open 4-Pillar Samran-Domed Chhatri standing ON TOP of the grounded 2-story terrace
  const rooftopChhatri = createRooftopChhatri3D(4.4, haveliStoneMat, haveliDarkMat, goldMat, isEvening);
  rooftopChhatri.position.set(-19, 6.5, 20.2);
  sabhaComplex.add(rooftopChhatri);

  // Left Ground Entrance Doorway + Upstairs Stair Top Carved Entrance + Real Exterior Steps & Ramp
  const stairDoor = createCarvedEntranceDoor3D(3.4, 3.1, haveliDarkMat, goldMat, jaliGlowMat, true);
  stairDoor.position.set(-34, 0, 23.22);
  const upperStairDoor = createCarvedEntranceDoor3D(3.6, 2.75, haveliDarkMat, goldMat, jaliGlowMat, false);
  upperStairDoor.position.set(-25, 2.65, 23.22);
  sabhaComplex.add(stairDoor, upperStairDoor);

  for (let st = 0; st < 9; st++) {
    const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.3, 0.62), haveliDarkMat);
    stepMesh.position.set(-25, st * 0.3 + 0.15, 26.8 - st * 0.42);
    sabhaComplex.add(stepMesh);
  }
  // Solid wheelchair ramp along the wall, rising to a landing beside the top step
  const RAMP_TOP = 2.7;
  const rampGeo = new THREE.ExtrudeGeometry(
    new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(9, 0), new THREE.Vector2(0, RAMP_TOP)]),
    { depth: 1.4, bevelEnabled: false }
  );
  const rampUv = rampGeo.getAttribute("uv") as THREE.BufferAttribute;
  for (let i = 0; i < rampUv.count; i++) rampUv.setXY(i, rampUv.getX(i) / 4, rampUv.getY(i) / 4);
  const ramp = new THREE.Mesh(rampGeo, haveliDarkMat);
  ramp.position.set(-20.5, 0, 23.25);
  const landing = new THREE.Mesh(new THREE.BoxGeometry(1.42, RAMP_TOP, 1.4), haveliDarkMat);
  landing.position.set(-21.2, RAMP_TOP / 2, 23.95);
  sabhaComplex.add(
    ramp,
    landing,
    handrail(new THREE.Vector3(-11.7, 0.06, 24.56), new THREE.Vector3(-20.5, RAMP_TOP, 24.56), 7, silverMat),
    ...[-27.9, -22.1].map((x) =>
      handrail(new THREE.Vector3(x, 0.3, 26.8), new THREE.Vector3(x, 2.7, 23.44), 4, silverMat)
    )
  );

  // Ground-Floor Yogi Sabhagruh Pillared Entrance Portico + Twin Carved Double Doors & Steps
  const portico = new THREE.Mesh(new THREE.BoxGeometry(15.0, 4.4, 4.8), haveliStoneMat);
  portico.position.set(6, 2.2, 19.2);
  for (const px of [-0.9, 6, 12.9]) {
    const col = createCarvedPillar3D(4.3, 0.28, haveliStoneMat, haveliDarkMat);
    col.position.set(px, 0, 21.78);
    sabhaComplex.add(col);
  }
  const yogiMainDoorL = createCarvedEntranceDoor3D(3.8, 3.2, haveliDarkMat, goldMat, jaliGlowMat, true);
  yogiMainDoorL.position.set(3.2, 0, 21.6);
  const yogiMainDoorR = createCarvedEntranceDoor3D(3.8, 3.2, haveliDarkMat, goldMat, jaliGlowMat, true);
  yogiMainDoorR.position.set(8.8, 0, 21.6);
  sabhaComplex.add(portico, yogiMainDoorL, yogiMainDoorR);

  // East Sahakar Nagar Entrance Portico on Right Edge of Sabhagruh (with Carved Entrance Door & Steps!)
  const eastPortico = new THREE.Mesh(new THREE.BoxGeometry(3.5, 4.2, 11.0), haveliDarkMat);
  eastPortico.position.set(42.5, 2.1, 8.0);
  const sabhaEastDoor = createCarvedEntranceDoor3D(4.2, 3.2, haveliDarkMat, goldMat, jaliGlowMat, true);
  sabhaEastDoor.rotation.y = Math.PI / 2;
  sabhaEastDoor.position.set(44.25, 0, 8.0);
  sabhaComplex.add(eastPortico, sabhaEastDoor);

  // Haribhaktos & Sants visiting Yogi & Pramukh Swami Sabhagruh
  placeDarshanDevotee(sabhaComplex, animatedDarshans, "sant", "darshan-standing", 2, 0.08, 22.8, Math.PI, 1);
  placeDarshanDevotee(sabhaComplex, animatedDarshans, "man", "darshan-standing", 7, 0.08, 22.8, Math.PI, 2);
  placeWalkingDevotee(
    sabhaComplex,
    animatedWalkers,
    "man",
    new THREE.Vector3(-34, 0.08, 26.5),
    new THREE.Vector3(-25, 0.08, 28.0),
    0.45,
    3
  );
  placeWalkingDevotee(
    sabhaComplex,
    animatedWalkers,
    "man",
    new THREE.Vector3(-14, 0.08, 25.5),
    new THREE.Vector3(10, 0.08, 25.5),
    0.55,
    4
  );

  detailSabhagruh(sabhaComplex, facadeMats);
  finishSabhagruh(sabhaComplex, facadeMats, terraceMat);
  const sabhaToran = marigoldToran(13.6, 4.25, 22.2);
  sabhaToran.position.x = 6;
  sabhaComplex.add(sabhaToran);
  carveWindows(sabhaComplex, facadeMats);
  addShadows(sabhaComplex);
  root.add(sabhaComplex);

  // 3A. AKSHAR BRAHM SANKUL (SW 3-Story Sandstone L-Complex, Facing NE Across Courtyard!)
  const sankulGroup = createAksharBrahmSankul3D(
    48,
    17,
    haveliStoneMat,
    haveliDarkMat,
    goldMat,
    jaliGlowMat,
    isEvening
  );
  sankulGroup.position.set(-58, 0, 32);
  sankulGroup.rotation.y = 2.22; // Front veranda (+Z) faces NE directly into courtyard toward Main Mandir!
  // Haribhaktos walking along Akshar Brahm Sankul covered veranda plaza
  placeWalkingDevotee(
    sankulGroup,
    animatedWalkers,
    "man",
    new THREE.Vector3(-18, 0.08, 15.2),
    new THREE.Vector3(16, 0.08, 15.2),
    0.52,
    5
  );
  placeWalkingDevotee(
    sankulGroup,
    animatedWalkers,
    "man",
    new THREE.Vector3(12, 0.08, 17.5),
    new THREE.Vector3(-14, 0.08, 17.5),
    0.48,
    6
  );
  placeDarshanDevotee(sankulGroup, animatedDarshans, "man", "darshan-standing", -4, 0.08, 14.5, 0, 7);
  placeDarshanDevotee(sankulGroup, animatedDarshans, "boy", "darshan-standing", -2.5, 0.08, 14.5, 0, 8);
  finishSankul(sankulGroup, facadeMats, terraceMat, 48, 17);
  carveWindows(sankulGroup, facadeMats);
  addShadows(sankulGroup);
  root.add(sankulGroup);

  // 3B. SANT ASHRAM / SANT KUTIR (Distinct Open-Courtyard Quadrangle Beside Sabhagruh, Facing SE Toward Mandir!)
  const ashramGroup = createSantAshramQuadrangle3D(
    36,
    15,
    haveliStoneMat,
    haveliDarkMat,
    goldMat,
    jaliGlowMat,
    isEvening
  );
  ashramGroup.position.set(-72, 0, -31);
  ashramGroup.rotation.y = 0.58; // Distinct angle right beside Sabhagruh, slightly facing Main Mandir!
  // Pujya Sants inside Sant Ashram inner quadrangle & entrance portico
  placeDarshanDevotee(ashramGroup, animatedDarshans, "sant", "darshan-sitting", -3.8, 0.24, 3.2, 0.8, 9);
  placeDarshanDevotee(ashramGroup, animatedDarshans, "sant", "darshan-sitting", 3.8, 0.24, -3.2, -2.2, 10);
  placeDarshanDevotee(ashramGroup, animatedDarshans, "sant", "darshan-standing", -4, 0.08, 23.4, 0.1, 11);
  placeWalkingDevotee(
    ashramGroup,
    animatedWalkers,
    "sant",
    new THREE.Vector3(-10, 0.08, 24.5),
    new THREE.Vector3(10, 0.08, 24.5),
    0.42,
    12
  );
  // Men who serve and accompany the sants
  placeDarshanDevotee(ashramGroup, animatedDarshans, "man", "darshan-standing", -6.2, 0.08, 23.8, 0.6, 13);
  placeDarshanDevotee(ashramGroup, animatedDarshans, "man", "darshan-standing", 6.4, 0.08, 23.2, -0.5, 14);
  placeDarshanDevotee(ashramGroup, animatedDarshans, "man", "darshan-sitting", 1.6, 0.24, 3.4, -0.9, 16);
  detailAshram(ashramGroup, facadeMats);
  finishAshram(ashramGroup, facadeMats, terraceMat, 36, 15);
  ashramGroup.add(marigoldToran(11, 4.05, 22.35));
  carveWindows(ashramGroup, facadeMats);
  addShadows(ashramGroup);
  root.add(ashramGroup);

  // 4. GRAND BAPS RAJKOT MANDIR & MANDIR PARISAR (Adhishthana Plinth, Flanking Mandaps, Parikrama & Darshan!)
  const mandirGroup = new THREE.Group();
  mandirGroup.position.set(22, 0, 8);
  mandirGroup.rotation.y = 0.62;

  if (isEvening) {
    // Pink and gold floodlights washing the shikhars, as at the real mandir after dark
    const floods: Array<[number, number, number, number]> = [
      [-17, 1.2, 28, 0xff4f96],
      [0, 1.2, 28, 0xffc27a],
      [17, 1.2, 28, 0xff4f96],
    ];
    floods.forEach(([fx, fy, fz, col]) => {
      const spot = new THREE.SpotLight(col, 330, 70, 0.62, 0.95, 1.5);
      spot.position.set(fx, fy, fz);
      spot.target.position.set(fx * 0.4, 16, -6);
      mandirGroup.add(spot, spot.target);
    });
  }

  // The whole building, laid out like the real one (see mandir3D)
  mandirGroup.add(
    buildMandir3D({
      mats: { stone: mandirStoneMat, trim: mandirShadeMat, marble: marbleMat, gold: goldMat, steel: silverMat, opening: jaliGlowMat },
      isEvening,
      animatedFlags,
    })
  );

  // Abhishek Mandap with Nilkanth Varni Maharaj, a room inside the lower storey on the west side
  const abhishekMandap = createAbhishekMandap3D({ stone: mandirStoneMat, trim: mandirShadeMat, marble: marbleMat, gold: goldMat });
  abhishekMandap.position.set(-20, 0, MANDAP_Z);
  abhishekMandap.rotation.y = -Math.PI / 2;
  mandirGroup.add(abhishekMandap);

  const garbhagruhChamber = createSwaminarayanGarbhagruh3D(
    mandirStoneMat,
    mandirShadeMat,
    marbleMat,
    goldMat,
    jaliGlowMat,
    isEvening
  );
  garbhagruhChamber.position.set(0, TERRACE, SHRINE_Z);
  mandirGroup.add(garbhagruhChamber);

  // Temple bell in the porch, high and clear of the darshan
  const mandirBell = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.55, 12), goldMat);
  mandirBell.position.set(0, 8.95, 5.6);
  const bellChain = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6), goldMat);
  bellChain.position.set(0, 9.3, 5.6);
  mandirGroup.add(mandirBell, bellChain);

  // HARIBHAKTOS DOING DARSHAN & PRADAKSHINA FLOW IN MAIN MANDIR & PARISAR!
  const darshanQueue: Array<[DevoteeRole, "darshan-standing" | "darshan-sitting", number, number, number]> = [
    ["sant", "darshan-sitting", -2.8, 4.75, -1.4],
    ["sant", "darshan-sitting", 2.8, 4.75, -1.4],
    ["sant", "darshan-sitting", 0, 4.75, -1.9],
    // men and boys stay behind the sants
    ["man", "darshan-standing", -6.6, 4.75, 0],
    ["man", "darshan-standing", -5.2, 4.75, 0.7],
    ["man", "darshan-standing", -1.6, 4.75, 0.4],
    ["man", "darshan-standing", 1.6, 4.75, 0.4],
    ["man", "darshan-standing", 5.8, 4.75, 0.3],
    ["boy", "darshan-standing", 0.2, 4.75, 0.8],
    ["man", "darshan-standing", -10.4, 4.75, 0.6],
    // women and girls together at the back, with a clear gap
    ["woman", "darshan-sitting", -2.3, 4.75, 4.6],
    ["girl", "darshan-sitting", -0.9, 4.75, 4.9],
    ["woman", "darshan-sitting", 0.8, 4.75, 4.6],
    ["woman", "darshan-sitting", 2.3, 4.75, 4.8],
    ["woman", "darshan-standing", 5.2, 4.75, 4.3],
    ["woman", "darshan-standing", 5.6, 4.75, 7.5],
    ["girl", "darshan-standing", 6.7, 4.75, 7.2],
    ["woman", "darshan-standing", 7.8, 4.75, 7.5],
  ];
  darshanQueue.forEach(([role, pose, dx, dy, dz], idx) => {
    placeDarshanDevotee(mandirGroup, animatedDarshans, role, pose, dx, dy, dz, Math.PI, 20 + idx);
  });

  // Walking Pradakshina Flow around Garbhagruh Corridor on Mandir Terrace (`y = 4.75`)
  placeWalkingDevotee(
    mandirGroup,
    animatedWalkers,
    "sant",
    new THREE.Vector3(-17.2, 4.75, 2.2),
    new THREE.Vector3(-17.2, 4.75, -15.6),
    0.42,
    301
  );
  placeWalkingDevotee(
    mandirGroup,
    animatedWalkers,
    "man",
    new THREE.Vector3(17.2, 4.75, -15.6),
    new THREE.Vector3(17.2, 4.75, 2.2),
    0.45,
    302
  );
  placeWalkingDevotee(
    mandirGroup,
    animatedWalkers,
    "man",
    new THREE.Vector3(-14.0, 4.75, -15.7),
    new THREE.Vector3(14.0, 4.75, -15.7),
    0.4,
    303
  );
  placeWalkingDevotee(
    mandirGroup,
    animatedWalkers,
    "woman",
    new THREE.Vector3(-8, 4.75, 9.4),
    new THREE.Vector3(8, 4.75, 9.4),
    0.44,
    304
  );

  // Devotees on the grand steps and the podium
  const onStep = (i: number): [number, number] => [STEPS.rise * (STEPS.count - i), STEPS.top + STEPS.tread * (i + 0.5)];
  [
    ["man", "darshan-standing", -3.6, ...onStep(7)],
    ["woman", "darshan-standing", 3.8, ...onStep(5)],
    ["man", "darshan-sitting", -6.2, ...onStep(8)],
    ["woman", "darshan-sitting", 6.1, ...onStep(7)],
    ["girl", "darshan-standing", 3.2, ...onStep(3)],
    ["man", "darshan-standing", -1.2, ...onStep(2)],
    ["man", "darshan-standing", -5.5, PODIUM, 15.5],
    ["man", "darshan-standing", -7, PODIUM, 16.2],
    ["boy", "darshan-standing", -6.2, PODIUM, 17],
    ["woman", "darshan-standing", 7, PODIUM, 15.8],
    ["woman", "darshan-standing", 8.3, PODIUM, 16.6],
  ].forEach(([role, pose, dx, dy, dz], idx) => {
    placeDarshanDevotee(
      mandirGroup,
      animatedDarshans,
      role as DevoteeRole,
      pose as "darshan-standing" | "darshan-sitting",
      dx as number,
      dy as number,
      dz as number,
      Math.PI,
      40 + idx
    );
  });

  // Men on the left side stairs, on their way up
  placeDarshanDevotee(mandirGroup, animatedDarshans, "man", "darshan-standing", ...onSideStair("leftFront", 9), Math.PI / 2, 52);
  placeDarshanDevotee(mandirGroup, animatedDarshans, "man", "darshan-standing", ...onSideStair("leftWall", 6), 0, 53);

  // Devotees & Strolling Families across the Broad Marble Mandir Parisar Apron
  [
    [-12, 23.4, "man"], [-10.6, 24.2, "man"], [-13.2, 24.6, "boy"], [-11.4, 26, "man"],
    [11, 23.6, "woman"], [12.4, 24.2, "woman"], [11.7, 25.4, "girl"],
  ].forEach(([dx, dz, role], idx) => {
    placeDarshanDevotee(
      mandirGroup,
      animatedDarshans,
      role as DevoteeRole,
      "darshan-standing",
      dx as number,
      0.08,
      dz as number,
      Math.PI,
      55 + idx
    );
  });
  placeWalkingDevotee(
    mandirGroup,
    animatedWalkers,
    "man",
    new THREE.Vector3(-15, 0.08, 21.6),
    new THREE.Vector3(-10.4, 0.08, 27.4),
    0.48,
    305
  );
  placeWalkingDevotee(
    mandirGroup,
    animatedWalkers,
    "woman",
    new THREE.Vector3(10.2, 0.08, 27),
    new THREE.Vector3(15.2, 0.08, 21.6),
    0.44,
    306
  );

  // Abhishek: men stand by the basin; more men wait on one side of the door and women on the other
  const abhishekers: Array<[DevoteeRole, number, number, number, number]> = [
    ["man", -1.75, -4.6, 0.3, 0],
    ["boy", -1.7, -3.7, 0.3, 0.45],
    ["man", 1.75, -4.6, 0.3, Math.PI],
    ["man", -4.1, 2.1, 0.08, 0.75],
    ["man", -4.6, 3.2, 0.08, 0.75],
    ["woman", 4.1, 2.1, 0.08, 2.4],
    ["woman", 4.6, 3.2, 0.08, 2.4],
  ];
  abhishekers.forEach(([role, x, z, y, turn], idx) => {
    const [mx, mz] = inMandap(x, z);
    placeDarshanDevotee(mandirGroup, animatedDarshans, role, "darshan-standing", mx, y, mz, turn, 70 + idx);
    if (z > 0) return;
    // Those inside stand in the room's lamplight
    mandirGroup.children[mandirGroup.children.length - 1].traverse((o) => {
      if (!(o instanceof THREE.Mesh) || !(o.material instanceof THREE.MeshStandardMaterial)) return;
      const lit = o.material.clone();
      lit.emissive.copy(lit.color);
      lit.emissiveIntensity = 0.42;
      if (lit.vertexColors) {
        // Clothes and skin are coloured point by point: the light must take that colour too
        lit.onBeforeCompile = (shader) => {
          shader.fragmentShader = shader.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n\ttotalEmissiveRadiance *= vColor.rgb;");
        };
        lit.customProgramCacheKey = () => "lamplitPeople";
      }
      o.material = lit;
    });
  });

  if (isEvening) {
    const pinkLight = new THREE.PointLight(0xff4fa0, 42, 62, 1.3);
    pinkLight.position.set(0, 18, 15);
    const warmLight = new THREE.PointLight(0xfbbf24, 24, 42, 1.5);
    warmLight.position.set(0, 8.4, 3);
    mandirGroup.add(pinkLight, warmLight);
  }
  addShadows(mandirGroup);
  root.add(mandirGroup);

  // 5. MAIN ENTRY GATE (Seated on Kalawad Rd boundary   golf car stops inside the courtyard, well clear)
  const gateGroup = new THREE.Group();
  gateGroup.position.set(-28, 0, 72);
  gateGroup.rotation.y = 0.35;
  const towerL = new THREE.Mesh(new THREE.BoxGeometry(4.4, 9.2, 4.4), haveliStoneMat);
  towerL.position.set(-7.2, 4.6, 0);
  const towerR = towerL.clone();
  towerR.position.x = 7.2;
  const archTop = new THREE.Mesh(new THREE.BoxGeometry(17.2, 2.8, 3.8), haveliDarkMat);
  archTop.position.set(0, 7.4, 0);
  gateGroup.add(towerL, towerR, archTop);
  [-7.2, 7.2].forEach((tx) => {
    const towerDoor = createCarvedEntranceDoor3D(2.1, 2.8, haveliDarkMat, goldMat, jaliGlowMat, false);
    towerDoor.rotation.y = Math.PI;
    towerDoor.position.set(tx, 0, -2.22);
    gateGroup.add(towerDoor);
  });
  gateGroup.add(marigoldToran(9.4, 5.4, 1.9));
  gateGroup.add(marigoldToran(9.4, 5.4, -1.9));
  const gateSignTex = createSignTexture("બી.એ.પી.એસ. શ્રી સ્વામિનારાયણ મંદિર • રાજકોટ", "#7f1d1d", "#fde9c8", 9 / 1.8);
  [1, -1].forEach((face) => {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.8), new THREE.MeshBasicMaterial({ map: gateSignTex }));
    sign.position.set(0, 7.4, face * 1.96);
    if (face < 0) sign.rotation.y = Math.PI;
    gateGroup.add(sign);
  });
  detailGate(gateGroup, facadeMats, (w) => createToranArch3D(w, haveliStoneMat));
  carveWindows(gateGroup, facadeMats);
  addShadows(gateGroup);
  root.add(gateGroup);

  // 6. EAST CAMPUS ACROSS SAHAKAR NAGAR MAIN RD: BAPS Chhatralay & Premvati (comfortably clear inside walls!)
  const chhatralayGroup = new THREE.Group();
  chhatralayGroup.position.set(116, 0, -6);
  chhatralayGroup.rotation.y = 0.24;

  const hostelN = new THREE.Mesh(new THREE.BoxGeometry(22, 8.4, 11.5), haveliStoneMat);
  hostelN.position.set(-3, 4.2, -10.5);
  const solarMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.25, metalness: 0.6 });
  for (let sp = -9.5; sp <= 3.5; sp += 3.2) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.3, 7.2), solarMat);
    panel.position.set(sp, 8.6, -10.5);
    chhatralayGroup.add(panel);
  }
  for (let wx = -11.5; wx <= 5.5; wx += 3.0) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.4, 0.25), jaliGlowMat);
    win.position.set(wx, 5.6, -4.65);
    chhatralayGroup.add(win);
  }

  const hostelNEntry = createCarvedEntranceDoor3D(3.6, 2.9, haveliDarkMat, goldMat, jaliGlowMat, true);
  hostelNEntry.position.set(-3, 0, -4.75);
  chhatralayGroup.add(hostelNEntry);

  const hostelE = new THREE.Mesh(new THREE.BoxGeometry(11.0, 8.4, 22), haveliStoneMat);
  hostelE.position.set(12.5, 4.2, 2.0);
  for (let sz = -5.5; sz <= 8.5; sz += 3.5) {
    const panelE = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.3, 2.4), solarMat);
    panelE.position.set(12.5, 8.6, sz);
    chhatralayGroup.add(panelE);
  }
  const hostelEEntry = createCarvedEntranceDoor3D(3.4, 2.85, haveliDarkMat, goldMat, jaliGlowMat, true);
  hostelEEntry.rotation.y = -Math.PI / 2;
  hostelEEntry.position.set(7.0, 0, 2.0);
  chhatralayGroup.add(hostelEEntry);

  const premvatiPavilion = new THREE.Mesh(new THREE.BoxGeometry(16.5, 5.2, 10.5), haveliStoneMat);
  premvatiPavilion.position.set(-5.0, 2.6, 10.5);
  const premvatiRoof = new THREE.Mesh(
    new THREE.ConeGeometry(11.5, 3.2, 4),
    new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.6 })
  );
  premvatiRoof.rotation.y = Math.PI / 4;
  premvatiRoof.position.set(-5.0, 6.8, 10.5);
  const premvatiDoorC = createCarvedEntranceDoor3D(4.0, 3.1, haveliDarkMat, goldMat, jaliGlowMat, true);
  premvatiDoorC.rotation.y = Math.PI;
  premvatiDoorC.position.set(-5.0, 0, 5.22);
  const premvatiDoorW = createCarvedEntranceDoor3D(3.2, 2.8, haveliDarkMat, goldMat, jaliGlowMat, true);
  premvatiDoorW.rotation.y = -Math.PI / 2;
  premvatiDoorW.position.set(-13.28, 0, 10.5);
  const premSignTex = createSignTexture("પ્રેમવતી પ્રસાદ • PREMVATI", "#9a3412", "#fef3c7", 8.2 / 1.4);
  const premSign = new THREE.Mesh(
    new THREE.PlaneGeometry(8.2, 1.4),
    new THREE.MeshBasicMaterial({ map: premSignTex })
  );
  premSign.rotation.y = Math.PI;
  premSign.position.set(-5.0, 4.4, 5.15);
  chhatralayGroup.add(hostelN, hostelE, premvatiPavilion, premvatiRoof, premvatiDoorC, premvatiDoorW, premSign);
  chhatralayGroup.add(marigoldToran(11.5, 4.5, 5.05));

  // BAPS Chhatralay Students, Outdoor Prasad Seating & Active Devotee Flow at Premvati
  const benchMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.7 });
  [
    // prasad tables either side of the Premvati west door, never in front of it
    [-16, 5.6],
    [-16, 15.2],
  ].forEach(([bx, bz]) => {
    const tbl = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.75, 1.5), benchMat);
    tbl.position.set(bx, 0.55, bz);
    chhatralayGroup.add(tbl);
    placeDarshanDevotee(chhatralayGroup, animatedDarshans, "man", "darshan-sitting", bx - 0.8, 0.08, bz - 1.15, 0, 320);
    placeDarshanDevotee(chhatralayGroup, animatedDarshans, "man", "darshan-sitting", bx + 0.8, 0.08, bz - 1.15, 0, 321);
    placeDarshanDevotee(chhatralayGroup, animatedDarshans, "student", "darshan-sitting", bx, 0.08, bz + 1.15, Math.PI, 322);
  });

  placeWalkingDevotee(
    chhatralayGroup,
    animatedWalkers,
    "student",
    new THREE.Vector3(-12, 0.08, -1.5),
    new THREE.Vector3(3, 0.08, -1.5),
    0.58,
    80
  );
  placeWalkingDevotee(
    chhatralayGroup,
    animatedWalkers,
    "student",
    new THREE.Vector3(3, 0.08, 2.8),
    new THREE.Vector3(-11, 0.08, 3.8),
    0.52,
    81
  );
  placeWalkingDevotee(
    chhatralayGroup,
    animatedWalkers,
    "man",
    new THREE.Vector3(-16, 0.08, 2.2),
    new THREE.Vector3(-6, 0.08, 4.8),
    0.46,
    323
  );
  placeWalkingDevotee(
    chhatralayGroup,
    animatedWalkers,
    "man",
    new THREE.Vector3(-14, 0.08, -0.5),
    new THREE.Vector3(-18, 0.08, 8.5),
    0.42,
    324
  );
  placeWalkingDevotee(
    chhatralayGroup,
    animatedWalkers,
    "boy",
    new THREE.Vector3(-13.2, 0.08, -0.2),
    new THREE.Vector3(-17.2, 0.08, 8.5),
    0.42,
    325
  );
  placeWalkingDevotee(
    chhatralayGroup,
    animatedWalkers,
    "sant",
    new THREE.Vector3(4.5, 0.08, -3.2),
    new THREE.Vector3(-6.0, 0.08, 3.8),
    0.38,
    326
  );
  placeDarshanDevotee(chhatralayGroup, animatedDarshans, "student", "darshan-standing", -10, 0.08, 4.2, 0.2, 82);
  placeDarshanDevotee(chhatralayGroup, animatedDarshans, "man", "darshan-standing", -3.5, 0.08, 4.2, 0, 83);
  placeDarshanDevotee(chhatralayGroup, animatedDarshans, "man", "darshan-standing", -2.0, 0.08, 4.2, -0.2, 84);
  placeDarshanDevotee(chhatralayGroup, animatedDarshans, "student", "darshan-standing", -7.5, 0.08, 4.0, 0.1, 327);
  finishChhatralay(chhatralayGroup, facadeMats, terraceMat);
  carveWindows(chhatralayGroup, facadeMats);
  addShadows(chhatralayGroup);
  root.add(chhatralayGroup);

  // Ornate Gate Pillars ONLY for Gate near Sabhagruh & Premvati Gate (Main Gate near Sankul uses gateGroup)
  [
    { x: 46, z: -35.5, rot: 0.207, halfSpan: 9.7 },
    // Premvati Gate: North pillar (67,-33), South pillar (78,-3)   South pillar kept clear of the Sahakar Rd footpath
    { x: 72.5, z: -18, rot: Math.atan2(11, 30), halfSpan: Math.hypot(11, 30) / 2 },
  ].forEach(({ x, z, rot, halfSpan }) => {
    const entryPillars = new THREE.Group();
    entryPillars.position.set(x, 0, z);
    entryPillars.rotation.y = rot;
    [-halfSpan, halfSpan].forEach((oz) => {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(1.6, 4.6, 1.6), haveliDarkMat);
      pil.position.set(0, 2.3, oz);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.8, 8, 8), goldMat);
      cap.position.set(0, 4.9, oz);
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.24, 1.95), haveliStoneMat);
      cornice.position.set(0, 4.35, oz);
      entryPillars.add(pil, cap, cornice);
    });
    addShadows(entryPillars);
    root.add(entryPillars);
  });

  // Walking Haribhaktos & Families inside the courtyard and at the Main Gate (all clear of the golf-car path)
  // Women and girls keep to the middle of the courtyard, far from the path and from every sant.
  const courtyardWalkPaths: Array<[DevoteeRole, number, number, number, number, number]> = [
    ["man", -25, -2.5, -10, -2.5, 0.52],
    ["man", -18, 12, -22, 1, 0.48],
    ["boy", -16.8, 12, -20.8, 1, 0.48],
    ["sant", -22, -6.5, -8, -9.5, 0.4], // beside (not on) the golf-car path
    ["man", -27, 14, -28, 2, 0.56],
    ["woman", -13, 27.5, -3, 27.5, 0.46],
    ["man", -26, 65, -24, 71, 0.5],
    ["man", -30, 66, -27, 72, 0.46],
  ];
  courtyardWalkPaths.forEach(([role, x1, z1, x2, z2, spd], idx) => {
    placeWalkingDevotee(
      root,
      animatedWalkers,
      role,
      new THREE.Vector3(x1, 0.08, z1),
      new THREE.Vector3(x2, 0.08, z2),
      spd,
      90 + idx
    );
  });

  landmarkGroups.set("entry-gate", gateGroup);
  landmarkGroups.set("akshar-brahm-sankul", sankulGroup);
  landmarkGroups.set("sant-ashram", ashramGroup);
  landmarkGroups.set("yogi-sabhagruh", sabhaComplex);
  landmarkGroups.set("pramukh-swami-sabhagruh", sabhaComplex);
  landmarkGroups.set("chhatralay-premvati", chhatralayGroup);
  landmarkGroups.set("main-mandir", mandirGroup);
  landmarkGroups.set("abhishek-mandapam", mandirGroup);

  // 7. PAVED GOLF-CAR PATH LOOP: stays inside the Mandir campus and never crosses Sahakar Nagar Rd.
  const PATH_Y = 0.11;
  const trackControlPoints = [
    new THREE.Vector3(-24, PATH_Y, 56),  // 0: Main Entry Gate (near Sankul)
    new THREE.Vector3(-33, PATH_Y, 22),  // 1: Akshar Brahm Sankul
    new THREE.Vector3(-48, PATH_Y, -8),  // 2: Sant Ashram / Sant Kutir
    new THREE.Vector3(-16, PATH_Y, -14), // 3: Yogi Sabhagruh
    new THREE.Vector3(20, PATH_Y, -26),  // 4: Pramukh Swami Sabhagruh
    new THREE.Vector3(33, PATH_Y, -26.5), // Turns south before the Sabhagruh Gate
    new THREE.Vector3(42, PATH_Y, -20),   // 5: Inside the gate, the nearest point to Premvati
    new THREE.Vector3(49, PATH_Y, -8),   // East courtyard of the main campus
    new THREE.Vector3(54, PATH_Y, 14),   // Between Main Mandir East corner & East Wall
    new THREE.Vector3(44, PATH_Y, 34),   // 6: Main Mandir SE Grand Steps
    new THREE.Vector3(6, PATH_Y, 48),    // 7: Underground Abhishek Mandapam
  ];
  const trackCurve = new THREE.CatmullRomCurve3(trackControlPoints, true, "catmullrom", 0.45);

  const stationUByVenueId = new Map<string, number>();
  const sampleCount = 1400;
  const sampledPts = trackCurve.getSpacedPoints(sampleCount);
  venues.forEach((v) => {
    const { wx, wz } = toWorldXZ(v.stationX, v.stationY);
    let bestIdx = 0;
    let bestD = Infinity;
    for (let i = 0; i < sampledPts.length; i++) {
      const dx = sampledPts[i].x - wx;
      const dz = sampledPts[i].z - wz;
      const d = dx * dx + dz * dz;
      if (d < bestD) {
        bestD = d;
        bestIdx = i;
      }
    }
    stationUByVenueId.set(v.id, bestIdx / sampleCount);
  });

  // Sahakar Nagar Rd in its own frame (matches sahakarRd above): centre (66,-12), rot 0.34, surface offset -18
  const toSahakarLocal = (x: number, z: number) => {
    const dx = x - 66;
    const dz = z + 12;
    const c = Math.cos(0.34);
    const s = Math.sin(0.34);
    return { lx: dx * c - dz * s, lz: dx * s + dz * c + 18 };
  };
  root.add(buildCartPath3D(trackCurve, { width: 4.0, isEvening }));

  const rangoliMat = new THREE.MeshStandardMaterial({
    map: createRangoliTexture(),
    transparent: true,
    roughness: 0.8,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });
  const rangoliGeo = new THREE.CircleGeometry(1.25, 40);
  const stations: Array<{ u: number; rangoli: THREE.Vector3 }> = [];

  venues.forEach((venue) => {
    const { wx, wz } = toWorldXZ(venue.x, venue.y);
    const u = stationUByVenueId.get(venue.id) ?? 0;
    const trackPt = trackCurve.getPointAt(u);
    const tan = trackCurve.getTangentAt(u).normalize();
    // Flat rangoli stop mark beside the path, on the building's side
    const perp = new THREE.Vector3(-tan.z, 0, tan.x);
    const toBuilding = new THREE.Vector3(wx - trackPt.x, 0, wz - trackPt.z);
    const sideSign = perp.dot(toBuilding) >= 0 ? 1 : -1;
    const markPos = trackPt.clone().addScaledVector(perp, sideSign * 3.75);
    const rangoli = new THREE.Mesh(rangoliGeo, rangoliMat);
    rangoli.rotation.x = -Math.PI / 2;
    rangoli.position.set(markPos.x, 0.1, markPos.z);
    rangoli.receiveShadow = true;
    root.add(rangoli);
    stations.push({ u, rangoli: markPos });

    const spriteMat = new THREE.SpriteMaterial({
      map: createLabelSpriteTexture(venue.shortEn, "", false, isEvening),
      transparent: true,
    });
    const sprite = new THREE.Sprite(spriteMat);
    const labelY =
      venue.iconType === "mandir"
        ? 30.5
        : venue.iconType === "mandapam"
        ? 11.5
        : venue.iconType === "pramukh-hall"
        ? 23.0
        : venue.iconType === "yogi-hall"
        ? 16.2
        : 15.2;
    sprite.position.set(wx, labelY, wz);
    sprite.scale.set(14.5, 3.6, 1);
    sprite.userData = { venueId: venue.id };
    root.add(sprite);
    labelSprites.set(venue.id, sprite);
  });

  // Courtyard dressing goes only where nothing else stands
  const onRoad = (x: number, z: number) => {
    const across = (x - KALAWAD_X) * Math.sin(0.343) + (z - KALAWAD_Z) * Math.cos(0.343);
    return Math.abs(across) < 11.5 || Math.abs(toSahakarLocal(x, z).lx) < 8.6 || onLawn(x, z);
  };
  const campusTrees = treeCoords.map(([x, z, , small]) => ({ x, z, bed: !!small }));
  const spot = createFreeSpotTest({ root, walkers: animatedWalkers, curve: trackCurve, trees: campusTrees, onRoad });
  root.userData.doorways = spot.doorways;
  spot.claim(GRAND_RANGOLI.x, GRAND_RANGOLI.z, GRAND_RANGOLI.r + 0.5);
  // The nearest free place to a wished-for spot
  const settle = (x: number, z: number, r: number, rotY: number, gap = 5.5) => {
    for (let k = 0; k < 160; k++) {
      const far = 0.42 * Math.sqrt(k) * 1.6;
      const px = x + Math.cos(k * 2.4) * far;
      const pz = z + Math.sin(k * 2.4) * far;
      if (!spot.isFree(px, pz, r, gap)) continue;
      spot.claim(px, pz, r);
      return [{ x: px, y: 0.08, z: pz, rotY }];
    }
    return [];
  };
  const useful = new THREE.Group();
  useful.name = "courtyardDressing";
  const racks = [...settle(7.2, 36.4, 2.1, 0.62), ...settle(45, 14, 1.75, 0.62), ...settle(10.1, 40.4, 2.1, 0.62)];
  const water = [...settle(-22, 37, 2, 2.2), ...settle(15, -38.5, 2, 0.24)];
  if (racks.length) useful.add(shoeRack3D(racks));
  if (water.length) useful.add(waterStand3D(water));
  root.add(useful);
  root.add(buildCourtyard3D({ curve: trackCurve, stations, trees: campusTrees, spot, wind: windUniform }));
  // Lamp posts down both sides of the path in turn, then through the open courtyard and by the lawns
  const lanterns: Array<{ x: number; y: number; z: number; rotY: number }> = [];
  const post = (x: number, z: number, rotY: number, gap: number) => {
    if (lanterns.some((l) => Math.hypot(l.x - x, l.z - z) < 9) || !spot.isFree(x, z, 0.5, gap)) return false;
    spot.claim(x, z, 0.5);
    lanterns.push({ x, y: 0.08, z, rotY });
    return true;
  };
  for (let i = 0; i < 60; i++) {
    const p = trackCurve.getPointAt(i / 60);
    const t = trackCurve.getTangentAt(i / 60);
    const side = Math.floor(i / 3) % 2 ? 1 : -1;
    post(p.x - t.z * side * 5.4, p.z + t.x * side * 5.4, Math.atan2(t.x, t.z) + Math.PI / 2, 4.9);
  }
  for (const [x, z] of [[-21, 9], [-3, 0], [-20, 24], [-1, 36], [-14, 40], [-89, 18], [-89, 40], [-104, -20], [-103, -50], [-77.3, -60.5], [-49, -76], [-82, -8], [-86, -30]]) {
    post(x, z, 0.4, 4.9);
  }
  root.add(buildLanterns3D(lanterns, isEvening));
  if (isEvening) {
    const loop = (w: number, d: number, y: number): Array<[number, number, number]> => [
      [-w, y, d], [w, y, d], [w, y, -d], [-w, y, -d], [-w, y, d],
    ];
    root.add(
      buildLightStrings3D([
        { on: sabhaComplex, path: loop(41.5, 17.25, 13.2) },
        { on: sabhaComplex, path: [[-37.5, 6.05, 23.5], [-12.5, 6.05, 23.5]] },
        { on: sabhaComplex, path: [[-1.6, 4.75, 21.95], [13.6, 4.75, 21.95]] },
        { on: ashramGroup, path: loop(18.45, 18.45, 6.75) },
        { on: ashramGroup, path: [[-6.2, 4.35, 22.1], [6.2, 4.35, 22.1]] },
        { on: sankulGroup, path: loop(25.05, 9.55, 9.1) },
        { on: sankulGroup, path: [[-25.2, 3.3, 12.65], [25.2, 3.3, 12.65]] },
        // Round the lower storey, broken where the side stairs stand
        { on: mandirGroup, path: [[-20.6, 4.5, 10.3], [-20.6, 4.5, -2.7]] },
        { on: mandirGroup, path: [[-20.6, 4.5, -12.8], [-20.6, 4.5, -22.6], [20.6, 4.5, -22.6], [20.6, 4.5, -4.2]] },
        { on: mandirGroup, path: [[20.6, 4.5, 5.8], [20.6, 4.5, 11.2]] },
        { on: gateGroup, path: [[-9.8, 9.25, 2.6], [9.8, 9.25, 2.6]] },
        { on: gateGroup, path: [[-9.8, 9.25, -2.6], [9.8, 9.25, -2.6]] },
      ])
    );
  }
  const scooters: Array<{ x: number; y: number; z: number; rotY: number; color: number }> = [];
  const paints = [0xffffff, 0xe7c3c3, 0xb9cfe6, 0xd8d8d8, 0xf0dfae];
  for (let i = 0; i < 46; i++) {
    const z = -46 + i * 1.05;
    if (!spot.isFree(-105.4, z, 0.45, 4) || i % 9 === 8) continue;
    scooters.push({ x: -105.4, y: 0.08, z, rotY: Math.PI + 0.25, color: paints[(i * 7) % paints.length] });
  }
  if (scooters.length) root.add(buildParkedScooters(scooters));

  applyWorldScaleUVs(root, [...stoneMats, marbleMat]);

  // Merge everything that never moves: one draw call per material instead of one per stone
  const landmarks = new Set<THREE.Object3D>(landmarkGroups.values());
  const keep = new Set<THREE.Object3D>([...animatedFlags, ...animatedWalkers.map((w) => w.group)]);
  animatedDarshans.forEach((d) => {
    const figure = d.torso.parent!;
    batchStatic(d.head);
    batchStatic(d.torso, new Set([d.head]));
    batchStatic(figure, new Set([d.torso]));
    keep.add(figure);
    figure.add(...d.far);
  });
  animatedWalkers.forEach((w) => w.group.add(...w.far));
  landmarks.forEach((g) => batchStatic(g, keep));
  batchStatic(root, new Set([...keep, ...landmarks]));

  // People throw one simple shadow each, drawn together
  const people = [...animatedDarshans.map((d) => d.torso.parent!), ...animatedWalkers.map((w) => w.group)];
  people.forEach((p) => p.traverse((o) => (o.castShadow = false)));
  const shade = instances(
    new THREE.CapsuleGeometry(0.2, 1.15, 2, 6).translate(0, 0.8, 0),
    new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
    people.map(() => ({ x: 0, z: 0 }))
  );
  shade.name = "people";
  shade.receiveShadow = false;
  const seatedShape = new THREE.Matrix4().makeScale(1.25, 0.6, 1.25);
  const shadeAt = new THREE.Matrix4();
  const updatePeople = (all = false) => {
    people.forEach((p, i) => {
      if (!all && i < animatedDarshans.length) return;
      p.updateWorldMatrix(all, false);
      shadeAt.copy(p.matrixWorld);
      if (i < animatedDarshans.length && animatedDarshans[i].torso.position.y < 0.6) shadeAt.multiply(seatedShape);
      shade.setMatrixAt(i, shadeAt);
    });
    shade.instanceMatrix.needsUpdate = true;
  };
  updatePeople(true);
  root.add(shade);

  addDepthFirst([...landmarks, root], keep);

  const city = buildCity3D({ isEvening, lowQuality, road: { x: KALAWAD_X, z: KALAWAD_Z, rot: 0.343 } });
  root.add(city.group);
  const walls = buildWalls3D(root, new Set(people));
  splitForView(city.group, 80);
  splitForView(root, 36, new Set([...keep, city.group]));

  return {
    walls,
    city,
    updatePeople,
    root,
    trackCurve,
    stationUByVenueId,
    landmarkGroups,
    labelSprites,
    animatedFlags,
    animatedWalkers,
    animatedDarshans,
    windUniform,
    updateTraffic: city.update,
    obstacles,
  };
}
