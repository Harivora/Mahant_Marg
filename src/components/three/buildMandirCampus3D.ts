import * as THREE from "three";
import type { CampusVenue } from "@/types/utsav";

export const WORLD_SCALE = 0.1;

export function toWorldXZ(x: number, y: number): { wx: number; wz: number } {
  return {
    wx: (x - 900) * WORLD_SCALE,
    wz: (y - 525) * WORLD_SCALE,
  };
}

function createSignTexture(text: string, bg: string, fg: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = "#fbbf24";
  ctx.lineWidth = 5;
  ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);
  ctx.fillStyle = fg;
  ctx.font = "bold 36px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Soft, low-contrast marble courtyard border texture matching Photos 1 & 2 */
function createSubtleMarblePlazaTexture(isEvening: boolean): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = isEvening ? "#2f252e" : "#ede4d6";
  ctx.fillRect(0, 0, 512, 512);

  // Subtle architectural stone border squares (very gentle contrast, never noisy)
  ctx.strokeStyle = isEvening ? "#3d303c" : "#dfd3c1";
  ctx.lineWidth = 3;
  for (let y = 0; y < 512; y += 128) {
    for (let x = 0; x < 512; x += 128) {
      ctx.strokeRect(x + 2, y + 2, 124, 124);
      ctx.fillStyle = isEvening ? "#352a34" : "#e6dac9";
      ctx.fillRect(x + 26, y + 26, 76, 76);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 7);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createLabelSpriteTexture(
  label: string,
  badge: string,
  isActive: boolean,
  isEvening: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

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
  ctx.fillText(fullText, canvas.width / 2, canvas.height / 2 + 1);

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

/** Sculpted Cusped Hindu Toran Arch spanning between two pillars */
function createToranArch3D(width: number, mat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const segments = 7;
  for (let i = 0; i < segments; i++) {
    const t = i / (segments - 1) - 0.5;
    const x = t * width;
    const archY = Math.cos(t * Math.PI) * 0.62 - 0.62;
    const cusp = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), mat);
    cusp.scale.set(1.25, 0.85, 0.75);
    cusp.position.set(x, archY, 0);
    g.add(cusp);
  }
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

/** True Sculpted Nagara Rekha-Prasada Shikhar with Lathe curvature, Lata ribs, Urushringas, LEDs & Crossbar Dhwaja */
function createTrueNagaraShikhar3D(
  baseRadius: number,
  height: number,
  stoneMat: THREE.Material,
  shadeMat: THREE.Material,
  goldMat: THREE.Material,
  flagMat: THREE.Material,
  animatedFlags: THREE.Mesh[],
  isEvening: boolean
): THREE.Group {
  const group = new THREE.Group();

  // Curved Rekha-Prasada Lathe body (16 radial facets)
  const pts: THREE.Vector2[] = [];
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const r = baseRadius * (1 - Math.pow(t, 1.38) * 0.78);
    pts.push(new THREE.Vector2(r, t * height));
  }
  const core = new THREE.Mesh(new THREE.LatheGeometry(pts, 16), stoneMat);
  group.add(core);

  // Horizontal Bhumi Mouldings
  for (let i = 1; i < 8; i++) {
    const t = i / 8;
    const r = baseRadius * (1 - Math.pow(t, 1.38) * 0.78);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, baseRadius * 0.045, 5, 16), shadeMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = t * height;
    group.add(ring);
  }

  // 4 Vertical Lata Spine Projections + Evening LED Light Strips (Matches Photo 3!)
  for (let a = 0; a < 4; a++) {
    const ang = (a * Math.PI) / 2;
    for (let k = 0; k < 5; k++) {
      const t = (k + 0.5) / 6;
      const r = baseRadius * (1 - Math.pow(t, 1.38) * 0.78);
      const node = new THREE.Mesh(
        new THREE.BoxGeometry(baseRadius * 0.34, height * 0.13, baseRadius * 0.28),
        shadeMat
      );
      node.position.set(Math.cos(ang) * r * 0.92, t * height, Math.sin(ang) * r * 0.92);
      node.rotation.y = -ang;
      group.add(node);

      if (isEvening) {
        const led = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 6, 6),
          new THREE.MeshBasicMaterial({ color: 0xfef08a })
        );
        led.position.set(Math.cos(ang) * (r + 0.14), t * height, Math.sin(ang) * (r + 0.14));
        group.add(led);
      }
    }
  }

  // Two tiers of Urushringa miniature spires around lower & mid shoulders
  for (let tier = 0; tier < 2; tier++) {
    const scale = tier === 0 ? 1 : 0.68;
    const yBase = tier === 0 ? height * 0.23 : height * 0.48;
    const radOut = baseRadius * (tier === 0 ? 0.78 : 0.58);
    for (let a = 0; a < 4; a++) {
      const ang = (a * Math.PI) / 2 + (tier === 1 ? Math.PI / 4 : 0);
      const uru = new THREE.Mesh(
        new THREE.ConeGeometry(baseRadius * 0.25 * scale, height * 0.42 * scale, 8),
        stoneMat
      );
      uru.position.set(Math.cos(ang) * radOut, yBase, Math.sin(ang) * radOut);
      group.add(uru);
    }
  }

  // Ribbed Amalaka + Golden Kalash + Crossbar Saffron Flagpole
  const amalaka = new THREE.Mesh(
    new THREE.CylinderGeometry(baseRadius * 0.26, baseRadius * 0.28, 0.46, 16),
    goldMat
  );
  amalaka.position.y = height + 0.22;
  const kalash = new THREE.Mesh(new THREE.ConeGeometry(baseRadius * 0.16, 1.15, 12), goldMat);
  kalash.position.y = height + 0.98;
  group.add(amalaka, kalash);

  const poleMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.35, metalness: 0.7 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 3.1, 6), poleMat);
  pole.position.y = height + 2.55;
  const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.05, 6), poleMat);
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.y = height + 3.75;
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.88, 4, 1), flagMat);
  flag.position.set(0.88, height + 3.35, 0);
  group.add(pole, crossbar, flag);
  animatedFlags.push(flag);

  return group;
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

function createCornerUrnLamp3D(postMat: THREE.Material, isEvening: boolean): THREE.Group {
  const g = new THREE.Group();
  const ped = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.35, 0.6), postMat);
  ped.position.y = 0.67;
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 10, 10),
    isEvening
      ? new THREE.MeshBasicMaterial({ color: 0xfde047 })
      : new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.3 })
  );
  bulb.position.y = 1.55;
  g.add(ped, bulb);
  return g;
}

function createMarigoldToran3D(width: number, y: number, z: number): THREE.Group {
  const g = new THREE.Group();
  const pts: THREE.Vector3[] = [];
  const count = 16;
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1) - 0.5;
    const bx = t * width;
    const sag = Math.cos(t * Math.PI) * -0.45;
    pts.push(new THREE.Vector3(bx, y + sag, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const garland = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 24, 0.14, 8, false),
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 })
  );
  g.add(garland);
  const matYellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 });
  for (let i = 1; i < count - 1; i += 2) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.055, 6, 10), matYellow);
    ring.position.copy(pts[i]);
    ring.rotation.y = Math.PI / 2;
    g.add(ring);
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

/** 3-Story Courtyard Haveli Wing (Akshar Brahm Sankul & Sant Ashram — Photo 1!) */
function createHaveliWing3D(
  width: number,
  depth: number,
  matLight: THREE.Material,
  matDark: THREE.Material,
  matGold: THREE.Material,
  jaliGlowMat: THREE.Material,
  isEvening: boolean
): THREE.Group {
  const g = new THREE.Group();

  // Main 3-story Sandstone Core
  const core = new THREE.Mesh(new THREE.BoxGeometry(width, 7.8, depth), matLight);
  core.position.y = 3.9;
  g.add(core);

  // Horizontal Floor Cornices
  [3.0, 5.6].forEach((cy) => {
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(width + 0.5, 0.24, depth + 0.5), matDark);
    ledge.position.y = cy;
    g.add(ledge);
  });

  // Ground Covered Veranda Colonnade + Baluster Railing + Rooftop Shrub Planters (Photo 1!)
  const verandaDepth = 3.4;
  const verandaRoof = new THREE.Mesh(
    new THREE.BoxGeometry(width + 1.8, 0.38, verandaDepth),
    matDark
  );
  verandaRoof.position.set(0, 2.95, depth / 2 + verandaDepth / 2);
  const verandaRail = createBalusterWall3D(
    width + 1.4,
    1.05,
    matDark,
    matLight
  );
  verandaRail.position.set(0, 0, depth / 2 + verandaDepth - 0.15);
  g.add(verandaRoof, verandaRail);

  const pillarCount = Math.max(5, Math.floor(width / 3.2));
  for (let i = 0; i < pillarCount; i++) {
    const px = -width / 2 - 0.4 + (i / (pillarCount - 1)) * (width + 0.8);
    const col = createCarvedPillar3D(2.85, 0.2, matLight, matDark);
    col.position.set(px, 0, depth / 2 + verandaDepth - 0.22);
    g.add(col);
  }

  // Green Veranda Roof Planters (visible along 1st floor terrace in Photo 1)
  const bushMat = new THREE.MeshStandardMaterial({
    color: isEvening ? 0x164e32 : 0x228b45,
    roughness: 0.8,
  });
  for (let sx = -width / 2 + 1.2; sx <= width / 2 - 1.2; sx += 2.6) {
    const shrub = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), bushMat);
    shrub.position.set(sx, 3.32, depth / 2 + verandaDepth - 0.45);
    g.add(shrub);
  }

  // 2nd Floor Projecting Carved Jharokha Balconies + Sloped Window Chhajjas
  [-width * 0.32, 0, width * 0.32].forEach((jx) => {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.24, 1.35), matDark);
    slab.position.set(jx, 3.85, depth / 2 + 0.65);
    const rail = createBalusterWall3D(4.1, 0.9, matDark, matLight);
    rail.position.set(jx, 3.95, depth / 2 + 1.22);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.2, 1.1), matDark);
    hood.position.set(jx, 5.4, depth / 2 + 0.55);
    hood.rotation.x = 0.25;
    g.add(slab, rail, hood);
  });

  // 3rd Floor Continuous Projecting Red-Sandstone Jali Gallery + Brackets
  const galFloor = new THREE.Mesh(new THREE.BoxGeometry(width + 1.2, 0.32, depth + 1.2), matDark);
  galFloor.position.set(0, 5.85, 0);
  const galRailF = createBalusterWall3D(width + 1.0, 1.3, matDark, jaliGlowMat);
  galRailF.position.set(0, 6.0, depth / 2 + 0.48);
  const galRailL = createBalusterWall3D(depth + 0.8, 1.3, matDark, jaliGlowMat);
  galRailL.rotation.y = Math.PI / 2;
  galRailL.position.set(-width / 2 - 0.48, 6.0, 0);
  const galRailR = galRailL.clone();
  galRailR.position.x = width / 2 + 0.48;
  const topCornice = new THREE.Mesh(new THREE.BoxGeometry(width + 1.6, 0.34, depth + 1.6), matDark);
  topCornice.position.y = 7.75;
  g.add(galFloor, galRailF, galRailL, galRailR, topCornice);

  // Two Ornate Corner Rooftop Chhatri Pavilions (Photo 1!)
  [-width * 0.34, width * 0.34].forEach((cx) => {
    const ch = createRooftopChhatri3D(2.8, matLight, matDark, matGold, isEvening);
    ch.position.set(cx, 7.9, depth * 0.18);
    g.add(ch);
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
}

export function buildMandirCampus3D(
  venues: CampusVenue[],
  isEvening: boolean
): BuiltCampus3D {
  const root = new THREE.Group();
  const landmarkGroups = new Map<string, THREE.Group>();
  const labelSprites = new Map<string, THREE.Sprite>();
  const animatedFlags: THREE.Mesh[] = [];

  // Authentic Rajkot Mandir Sandstone & Evening Pink-Gold Floodlight Materials
  const mandirStoneMat = new THREE.MeshStandardMaterial({
    color: isEvening ? 0xe13b86 : 0xdf9e6b,
    roughness: 0.56,
    metalness: 0.04,
    emissive: isEvening ? 0x620c39 : 0x000000,
    emissiveIntensity: isEvening ? 0.34 : 0,
  });
  const mandirShadeMat = new THREE.MeshStandardMaterial({
    color: isEvening ? 0x9d174d : 0xb56d40,
    roughness: 0.64,
  });
  const haveliStoneMat = new THREE.MeshStandardMaterial({
    color: isEvening ? 0xd9906a : 0xe9bc95,
    roughness: 0.62,
  });
  const haveliDarkMat = new THREE.MeshStandardMaterial({
    color: isEvening ? 0x8a3d2a : 0xac5e3e,
    roughness: 0.68,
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
    color: isEvening ? 0xfde047 : 0x733f25,
    emissive: isEvening ? 0xfbbf24 : 0x000000,
    emissiveIntensity: isEvening ? 1.35 : 0,
    roughness: 0.4,
  });
  const flagMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    side: THREE.DoubleSide,
    roughness: 0.5,
  });
  const silverMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.9,
    roughness: 0.2,
  });

  // 1. Continuous Ground Plane + Soft Clean Stone Courtyard Base (No Floating Slabs or Roads!)
  const outerEarth = new THREE.Mesh(
    new THREE.PlaneGeometry(420, 420),
    new THREE.MeshStandardMaterial({
      color: isEvening ? 0x17121b : 0xdfd3be,
      roughness: 0.95,
    })
  );
  outerEarth.rotation.x = -Math.PI / 2;
  outerEarth.position.set(0, -0.05, 0);
  outerEarth.receiveShadow = true;
  root.add(outerEarth);

  const plazaTex = createSubtleMarblePlazaTexture(isEvening);
  const courtyardFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(168, 104),
    new THREE.MeshStandardMaterial({ map: plazaTex, roughness: 0.65, metalness: 0.03 })
  );
  courtyardFloor.rotation.x = -Math.PI / 2;
  courtyardFloor.position.set(0, 0.08, -2);
  courtyardFloor.receiveShadow = true;
  root.add(courtyardFloor);

  // Diagonal Kalawad Road (SH-23) + Sahakar Nagar Main Rd flush on ground plane
  const roadMat = new THREE.MeshStandardMaterial({ color: isEvening ? 0x1c1e28 : 0x4f4b46, roughness: 0.9 });
  const dashMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24 });

  const kalawadRd = new THREE.Group();
  kalawadRd.position.set(16, 0.05, 49);
  kalawadRd.rotation.y = 0.34;
  const kSurface = new THREE.Mesh(new THREE.BoxGeometry(240, 0.16, 12), roadMat);
  kalawadRd.add(kSurface);
  for (let rx = -105; rx <= 105; rx += 11) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.05, 0.42), dashMat);
    dash.position.set(rx, 0.11, 0);
    kalawadRd.add(dash);
  }
  root.add(kalawadRd);

  const sahakarRd = new THREE.Group();
  sahakarRd.position.set(31, 0.06, -8);
  sahakarRd.rotation.y = -0.34;
  const sSurface = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.16, 118), roadMat);
  sahakarRd.add(sSurface);
  for (let rz = -50; rz <= 50; rz += 9.5) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.05, 4.4), dashMat);
    dash.position.set(0, 0.11, rz);
    sahakarRd.add(dash);
  }
  root.add(sahakarRd);

  // Exact Perimeter Compound Wall Map (Leaving all 4 real entry points open!)
  const buildCompoundWall = (x1: number, z1: number, x2: number, z2: number) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(len, 2.1, 0.7), haveliDarkMat);
    wall.position.set((x1 + x2) / 2, 1.05, (z1 + z2) / 2);
    wall.rotation.y = -Math.atan2(dz, dx);
    addShadows(wall);
    root.add(wall);
  };
  buildCompoundWall(-68, 34, -68, -46);
  buildCompoundWall(-68, -46, 17, -46);
  buildCompoundWall(17, -46, 22, -26);
  buildCompoundWall(26, -11, 34, 18);
  buildCompoundWall(-68, 34, -26, 46); // stops cleanly before Main Entry Gate
  buildCompoundWall(-10, 41, 12, 33);  // resumes past Main Entry Gate up to Mandir Plaza

  buildCompoundWall(36, -15, 38, -2);
  buildCompoundWall(36, -15, 74, -18);
  buildCompoundWall(74, -18, 76, 16);
  buildCompoundWall(76, 16, 46, 22);
  buildCompoundWall(46, 22, 41, 9);

  // Real Perimeter Trees & Palms (including dense trees around Premvati & Sahakar Nagar Rd)
  const treeCoords: Array<[number, number, boolean]> = [
    [-62, 28, false], [-62, 12, false], [-62, -16, false], [-62, -35, false],
    [2, -21, false], [10, -22, false], [18, -23, false],
    [26, -4, false], [28, 8, false], [26, 20, false],
    [52, 22, false], [60, 19, false], [69, 14, false], [71, -12, false],
    [24, 28, true], [10, 34, true], [-3, 39, true], [-28, 43, true],
  ];
  treeCoords.forEach(([tx, tz, isPalm]) => {
    const tg = new THREE.Group();
    tg.position.set(tx, 0, tz);
    if (isPalm) {
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.45, 5.5, 8),
        new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 })
      );
      trunk.position.y = 2.75;
      tg.add(trunk);
      const leafMat = new THREE.MeshStandardMaterial({
        color: isEvening ? 0x1d5235 : 0x228b45,
        roughness: 0.75,
      });
      for (let f = 0; f < 6; f++) {
        const frond = new THREE.Mesh(new THREE.ConeGeometry(0.85, 3.8, 5), leafMat);
        frond.position.y = 5.5;
        frond.rotation.z = Math.PI * 0.36;
        frond.rotation.y = (f * Math.PI) / 3;
        tg.add(frond);
      }
    } else {
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.48, 2.4, 8),
        new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 })
      );
      trunk.position.y = 1.2;
      const canopy = new THREE.Mesh(
        new THREE.DodecahedronGeometry(2.2, 1),
        new THREE.MeshStandardMaterial({
          color: isEvening ? 0x1b4d30 : 0x2a8f49,
          roughness: 0.78,
        })
      );
      canopy.position.y = 3.4;
      tg.add(trunk, canopy);
    }
    addShadows(tg);
    root.add(tg);
  });

  // 2. MONUMENTAL NORTH SABHAGRUH (Yogi Ground + Pramukh Swami Upstairs — Photo 4 + Screenshot 1 Fix)
  const sabhaComplex = new THREE.Group();
  sabhaComplex.position.set(-4, 0, -34);
  sabhaComplex.rotation.y = 0.24;

  const sabhaBody = new THREE.Mesh(new THREE.BoxGeometry(54, 9.8, 22), haveliStoneMat);
  sabhaBody.position.y = 4.9;
  sabhaComplex.add(sabhaBody);

  // 6 Skylight/Solar Roof Bays
  const bayMat = new THREE.MeshStandardMaterial({
    color: isEvening ? 0x334155 : 0x94a3b8,
    roughness: 0.38,
    metalness: 0.35,
  });
  for (let b = 0; b < 6; b++) {
    const bay = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.75, 9.5), bayMat);
    bay.position.set(-18 + b * 7.2, 10.1, -2.5);
    sabhaComplex.add(bay);
  }
  const roofParapet = new THREE.Mesh(new THREE.BoxGeometry(54.6, 0.75, 0.65), haveliDarkMat);
  roofParapet.position.set(0, 10.2, 10.8);
  sabhaComplex.add(roofParapet);
  for (let mx = -25.5; mx <= 25.5; mx += 2.0) {
    const merlon = new THREE.Mesh(new THREE.ConeGeometry(0.44, 0.85, 4), haveliDarkMat);
    merlon.position.set(mx, 10.95, 10.8);
    sabhaComplex.add(merlon);
  }

  const signTex = createSignTexture("શ્રી સ્વામિનારાયણ મંદિર", "#7f1d1d", "#fecaca");
  const signBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(11.5, 2.0),
    new THREE.MeshBasicMaterial({ map: signTex })
  );
  signBoard.position.set(-19, 8.2, 11.1);
  sabhaComplex.add(signBoard);

  for (let jx = -11; jx <= 23; jx += 2.5) {
    const jali = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.55, 0.25), jaliGlowMat);
    jali.position.set(jx, 8.0, 11.08);
    sabhaComplex.add(jali);
  }
  const midChhajja = new THREE.Mesh(new THREE.BoxGeometry(36, 0.42, 2.2), haveliDarkMat);
  midChhajja.position.set(8, 5.4, 11.9);
  sabhaComplex.add(midChhajja);
  for (let jx = -8; jx <= 22; jx += 2.5) {
    const jaliMid = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.3, 0.25), jaliGlowMat);
    jaliMid.position.set(jx, 4.4, 11.08);
    sabhaComplex.add(jaliMid);
  }

  // Grounded 2-Story Projecting Staircase & Entrance Block on Left (NO Floating Box! Matches Photo 4!)
  const lowerStairWing = new THREE.Mesh(new THREE.BoxGeometry(16.5, 5.2, 4.2), haveliStoneMat);
  lowerStairWing.position.set(-16.5, 2.6, 13.0);
  const lowerWingRoof = new THREE.Mesh(new THREE.BoxGeometry(17.1, 0.35, 4.6), haveliDarkMat);
  lowerWingRoof.position.set(-16.5, 5.3, 13.0);
  sabhaComplex.add(lowerStairWing, lowerWingRoof);

  // Two vertical glowing stair windows on front of the 2-story block (visible in Photo 4!)
  [-19.5, -13.5].forEach((wx) => {
    [1.6, 3.6].forEach((wy) => {
      const win = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.4, 0.22), jaliGlowMat);
      win.position.set(wx, wy, 15.12);
      sabhaComplex.add(win);
    });
  });

  // Open 4-Pillar Samran-Domed Chhatri standing ON TOP of the grounded 2-story terrace!
  const rooftopChhatri = createRooftopChhatri3D(3.6, haveliStoneMat, haveliDarkMat, goldMat, isEvening);
  rooftopChhatri.position.set(-12.5, 5.45, 13.2);
  sabhaComplex.add(rooftopChhatri);

  // Left Entrance Doorway + Real Exterior Steps & Sloped Ramp with Silver Handrails up to Sabhagruh
  const stairDoorFrame = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.2, 0.6), haveliDarkMat);
  stairDoorFrame.position.set(-22.5, 1.6, 15.2);
  const stairDoorOpening = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 2.5, 0.7),
    new THREE.MeshStandardMaterial({ color: 0x2e150e, roughness: 0.7 })
  );
  stairDoorOpening.position.set(-22.5, 1.25, 15.22);
  sabhaComplex.add(stairDoorFrame, stairDoorOpening);

  // Real 8-Step Exterior Staircase leading up to the Pramukh Swami Sabhagruh Doorway
  for (let st = 0; st < 8; st++) {
    const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.26, 0.52), haveliDarkMat);
    stepMesh.position.set(-16.5, st * 0.26 + 0.13, 17.6 - st * 0.34);
    sabhaComplex.add(stepMesh);
  }
  // Sloped Accessibility Ramp with Silver Steel Handrails (Matches Photo 4!)
  const rampSlope = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.25, 1.7), haveliDarkMat);
  rampSlope.position.set(-14.2, 0.75, 16.1);
  rampSlope.rotation.z = 0.12;
  const rampRail = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 11.5, 6), silverMat);
  rampRail.rotation.z = Math.PI / 2 + 0.12;
  rampRail.position.set(-14.2, 1.65, 16.9);
  sabhaComplex.add(rampSlope, rampRail);

  // Ground-Floor Yogi Sabhagruh Pillared Entrance Portico
  const portico = new THREE.Mesh(new THREE.BoxGeometry(9.6, 3.6, 3.2), haveliStoneMat);
  portico.position.set(2.5, 1.8, 12.3);
  for (let px = -1.3; px <= 6.3; px += 2.5) {
    const col = createCarvedPillar3D(3.5, 0.24, haveliStoneMat, haveliDarkMat);
    col.position.set(px, 0, 13.7);
    sabhaComplex.add(col);
  }
  sabhaComplex.add(portico);
  addShadows(sabhaComplex);
  root.add(sabhaComplex);

  // 3. AKSHAR BRAHM SANKUL & SANT ASHRAM (Facing INWARD into Central Courtyard! rotation.y = +0.89!)
  const sankulGroup = createHaveliWing3D(
    22,
    13,
    haveliStoneMat,
    haveliDarkMat,
    goldMat,
    jaliGlowMat,
    isEvening
  );
  sankulGroup.position.set(-34, 0, 21);
  sankulGroup.rotation.y = 0.89;
  addShadows(sankulGroup);
  root.add(sankulGroup);

  const ashramGroup = createHaveliWing3D(
    20,
    13,
    haveliStoneMat,
    haveliDarkMat,
    goldMat,
    jaliGlowMat,
    isEvening
  );
  ashramGroup.position.set(-47, 0, -4);
  ashramGroup.rotation.y = 0.89;
  addShadows(ashramGroup);
  root.add(ashramGroup);

  // 4. MUSEUM-GRADE 3D MAIN MANDIR & UNDERGROUND ABHISHEK MANDAPAM (Photos 2 & 3!)
  const mandirGroup = new THREE.Group();
  mandirGroup.position.set(12.5, 0, 6);
  mandirGroup.rotation.y = 0.56;

  // Raised Carved Jagati Terrace Plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(27, 4.0, 17), mandirStoneMat);
  plinth.position.y = 2.0;
  const plinthCornice = new THREE.Mesh(new THREE.BoxGeometry(27.5, 0.35, 17.5), mandirShadeMat);
  plinthCornice.position.y = 3.95;
  mandirGroup.add(plinth, plinthCornice);

  // Inner & Outer Terrace Balustrade Walls + Carved Corner Urn Lamps (Photo 3!)
  const outerRailL = createBalusterWall3D(7.8, 1.15, mandirShadeMat, marbleMat);
  outerRailL.position.set(-9.4, 4.1, 8.3);
  const outerRailR = createBalusterWall3D(7.8, 1.15, mandirShadeMat, marbleMat);
  outerRailR.position.set(9.4, 4.1, 8.3);
  const sideRailL = createBalusterWall3D(16.4, 1.1, mandirShadeMat, marbleMat);
  sideRailL.rotation.y = Math.PI / 2;
  sideRailL.position.set(-13.3, 4.1, 0);
  const sideRailR = sideRailL.clone();
  sideRailR.position.x = 13.3;
  const backRail = createBalusterWall3D(26.4, 1.1, mandirShadeMat, marbleMat);
  backRail.position.set(0, 4.1, -8.3);
  mandirGroup.add(outerRailL, outerRailR, sideRailL, sideRailR, backRail);

  [
    [-13.1, 8.1],
    [-5.8, 8.1],
    [5.8, 8.1],
    [13.1, 8.1],
  ].forEach(([lx, lz]) => {
    const urn = createCornerUrnLamp3D(mandirShadeMat, isEvening);
    urn.position.set(lx, 4.1, lz);
    mandirGroup.add(urn);
  });

  // 4 Recessed Ground-Level Wooden Doors with Sloped Stone Chhajjas (Photo 3!)
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.55 });
  [-11.2, -7.9, 7.9, 11.2].forEach((dx) => {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.9, 0.3), jaliGlowMat);
    frame.position.set(dx, 1.5, 8.48);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.5, 0.38), doorMat);
    door.position.set(dx, 1.4, 8.56);
    const chhajja = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, 0.75), mandirShadeMat);
    chhajja.position.set(dx, 3.05, 8.75);
    chhajja.rotation.x = 0.25;
    mandirGroup.add(frame, door, chhajja);
  });

  // Underground Abhishek Mandapam Glowing Portal beneath side plinth
  const abhishekPortal = new THREE.Mesh(
    new THREE.BoxGeometry(3.5, 2.5, 0.5),
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: isEvening ? 1.15 : 0.45,
      roughness: 0.3,
    })
  );
  abhishekPortal.position.set(-13.55, 1.35, 3.5);
  abhishekPortal.rotation.y = Math.PI / 2;
  mandirGroup.add(abhishekPortal);

  // Full-Width Grand Central Staircase with Wing-Walls, Twin Marble Strips & Silver Handrails (Photo 3!)
  const stepsCount = 12;
  for (let s = 0; s < stepsCount; s++) {
    const stepH = 0.34;
    const stepD = 0.54;
    const yPos = s * stepH + stepH / 2;
    const zPos = 8.5 + (stepsCount - 1 - s) * stepD;
    const mainStep = new THREE.Mesh(new THREE.BoxGeometry(11.2, stepH, stepD), mandirShadeMat);
    mainStep.position.set(0, yPos, zPos);
    mandirGroup.add(mainStep);

    [-2.4, 2.4].forEach((mx) => {
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(1.75, stepH + 0.04, stepD + 0.02),
        marbleMat
      );
      strip.position.set(mx, yPos, zPos);
      mandirGroup.add(strip);
    });
  }
  [-5.75, 5.75].forEach((wx) => {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.2, 6.6), mandirStoneMat);
    wing.position.set(wx, 1.1, 11.7);
    mandirGroup.add(wing);
  });
  [-1.9, 1.9].forEach((rx) => {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 7.5, 8), silverMat);
    rail.position.set(rx, 2.95, 11.4);
    rail.rotation.x = Math.PI * 0.33;
    mandirGroup.add(rail);
  });

  // Open Airy Pillared Sabhamandap + Carved Toran Arches + Rear Garbhagruh Core (Photo 2!)
  const garbhagruhCore = new THREE.Mesh(new THREE.BoxGeometry(16, 4.2, 7.5), mandirStoneMat);
  garbhagruhCore.position.set(0, 6.2, -3.0);
  mandirGroup.add(garbhagruhCore);

  // Open Pillared Front Colonnade & Side Galleries with Carved Torans
  const pillarRowsZ = [1.2, 5.8];
  const pillarColsX = [-11.0, -7.4, -3.8, 0, 3.8, 7.4, 11.0];
  pillarRowsZ.forEach((pz) => {
    pillarColsX.forEach((px, idx) => {
      const p = createCarvedPillar3D(4.1, 0.26, mandirStoneMat, mandirShadeMat);
      p.position.set(px, 4.1, pz);
      mandirGroup.add(p);
      if (idx < pillarColsX.length - 1 && pz === 5.8) {
        const span = pillarColsX[idx + 1] - px;
        const toran = createToranArch3D(span * 0.86, mandirShadeMat);
        toran.position.set(px + span / 2, 7.75, pz);
        mandirGroup.add(toran);
      }
    });
  });
  // Open Roof Entablature Deck over Mandapam
  const roofDeck = new THREE.Mesh(new THREE.BoxGeometry(24.5, 0.48, 12.2), mandirShadeMat);
  roofDeck.position.set(0, 8.35, -0.2);
  mandirGroup.add(roofDeck);

  // Warm Sanctum Golden Glow inside Open Mandapam
  const sanctumGlow = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.0, 0.5), jaliGlowMat);
  sanctumGlow.position.set(0, 5.8, 0.9);
  mandirGroup.add(sanctumGlow);

  // 5 True Sculpted Nagara Shikhars + Tiered Ribbed Samran Domes (Photos 2 & 3!)
  const mShikhar = createTrueNagaraShikhar3D(
    2.65,
    11.4,
    mandirStoneMat,
    mandirShadeMat,
    goldMat,
    flagMat,
    animatedFlags,
    isEvening
  );
  mShikhar.position.set(0, 8.6, -2.5);
  const inL = createTrueNagaraShikhar3D(
    1.9,
    8.6,
    mandirStoneMat,
    mandirShadeMat,
    goldMat,
    flagMat,
    animatedFlags,
    isEvening
  );
  inL.position.set(-4.6, 8.6, -1.8);
  const inR = createTrueNagaraShikhar3D(
    1.9,
    8.6,
    mandirStoneMat,
    mandirShadeMat,
    goldMat,
    flagMat,
    animatedFlags,
    isEvening
  );
  inR.position.set(4.6, 8.6, -1.8);
  const outL = createTrueNagaraShikhar3D(
    1.95,
    7.4,
    mandirStoneMat,
    mandirShadeMat,
    goldMat,
    flagMat,
    animatedFlags,
    isEvening
  );
  outL.position.set(-10.8, 8.6, 0.2);
  const outR = createTrueNagaraShikhar3D(
    1.95,
    7.4,
    mandirStoneMat,
    mandirShadeMat,
    goldMat,
    flagMat,
    animatedFlags,
    isEvening
  );
  outR.position.set(10.8, 8.6, 0.2);
  mandirGroup.add(mShikhar, inL, inR, outL, outR);

  // Central Ribbed Samran Dome + Flanking Front Mandapam Domes
  const centerDome = createRibbedSamranDome3D(
    3.2,
    3.6,
    mandirStoneMat,
    mandirShadeMat,
    goldMat,
    isEvening
  );
  centerDome.position.set(0, 8.6, 3.0);
  const sideDomeL = createRibbedSamranDome3D(
    1.9,
    2.3,
    mandirStoneMat,
    mandirShadeMat,
    goldMat,
    isEvening
  );
  sideDomeL.position.set(-5.6, 8.6, 3.8);
  const sideDomeR = createRibbedSamranDome3D(
    1.9,
    2.3,
    mandirStoneMat,
    mandirShadeMat,
    goldMat,
    isEvening
  );
  sideDomeR.position.set(5.6, 8.6, 3.8);
  const outerDomeL = createRibbedSamranDome3D(
    1.75,
    2.1,
    mandirStoneMat,
    mandirShadeMat,
    goldMat,
    isEvening
  );
  outerDomeL.position.set(-10.8, 8.6, 4.2);
  const outerDomeR = createRibbedSamranDome3D(
    1.75,
    2.1,
    mandirStoneMat,
    mandirShadeMat,
    goldMat,
    isEvening
  );
  outerDomeR.position.set(10.8, 8.6, 4.2);
  mandirGroup.add(centerDome, sideDomeL, sideDomeR, outerDomeL, outerDomeR);

  if (isEvening) {
    const pinkLight = new THREE.PointLight(0xf472b6, 56, 44, 1.3);
    pinkLight.position.set(0, 14, 11);
    const warmLight = new THREE.PointLight(0xfbbf24, 38, 30, 1.5);
    warmLight.position.set(0, 7, 9);
    mandirGroup.add(pinkLight, warmLight);
  }
  addShadows(mandirGroup);
  root.add(mandirGroup);

  // 5. MAIN ENTRY GATE (Seated on Kalawad Rd compound edge — Train stops cleanly IN FRONT at z=37!)
  const gateGroup = new THREE.Group();
  gateGroup.position.set(-18, 0, 44.5);
  gateGroup.rotation.y = 0.34;
  const towerL = new THREE.Mesh(new THREE.BoxGeometry(3.4, 7.2, 3.4), haveliStoneMat);
  towerL.position.set(-5.6, 3.6, 0);
  const towerR = towerL.clone();
  towerR.position.x = 5.6;
  const archTop = new THREE.Mesh(new THREE.BoxGeometry(13.2, 2.3, 3.0), haveliDarkMat);
  archTop.position.set(0, 5.9, 0);
  const domeL = createRibbedSamranDome3D(1.85, 2.2, haveliDarkMat, haveliStoneMat, goldMat, isEvening);
  domeL.position.set(-5.6, 7.2, 0);
  const domeR = createRibbedSamranDome3D(1.85, 2.2, haveliDarkMat, haveliStoneMat, goldMat, isEvening);
  domeR.position.set(5.6, 7.2, 0);
  const domeC = createRibbedSamranDome3D(2.3, 2.5, marbleMat, haveliDarkMat, goldMat, isEvening);
  domeC.position.set(0, 7.05, 0);
  gateGroup.add(towerL, towerR, archTop, domeL, domeR, domeC);
  gateGroup.add(createMarigoldToran3D(7.2, 4.3, 1.6));
  gateGroup.add(createMarigoldToran3D(7.2, 4.3, -1.6));
  addShadows(gateGroup);
  root.add(gateGroup);

  // 6. EAST CAMPUS BLOCK ACROSS SAHAKAR NAGAR MAIN RD: BAPS Chhatralay (Student Living) & Premvati!
  const chhatralayGroup = new THREE.Group();
  chhatralayGroup.position.set(55.5, 0, 3);
  chhatralayGroup.rotation.y = 0.24;

  // North Hostel Wing with Rooftop Solar Panels (exact match to Satellite Photo!)
  const hostelN = new THREE.Mesh(new THREE.BoxGeometry(14.5, 7.2, 8.2), haveliStoneMat);
  hostelN.position.set(-2, 3.6, -7);
  const solarMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.25, metalness: 0.6 });
  for (let sp = -4.5; sp <= 1.5; sp += 2.6) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.25, 5.2), solarMat);
    panel.position.set(sp, 7.35, -7);
    chhatralayGroup.add(panel);
  }
  for (let wx = -7.5; wx <= 3.5; wx += 2.2) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.1, 0.2), jaliGlowMat);
    win.position.set(wx, 4.8, -2.85);
    chhatralayGroup.add(win);
  }

  // East Hostel Wing forming L-shape around central student courtyard
  const hostelE = new THREE.Mesh(new THREE.BoxGeometry(7.8, 7.2, 14.5), haveliStoneMat);
  hostelE.position.set(8.2, 3.6, 1.5);
  for (let sz = -3.0; sz <= 5.5; sz += 2.8) {
    const panelE = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.25, 1.8), solarMat);
    panelE.position.set(8.2, 7.35, sz);
    chhatralayGroup.add(panelE);
  }

  // Premvati Dining Pavilion (Orange Pin location on South side of East campus)
  const premvatiPavilion = new THREE.Mesh(new THREE.BoxGeometry(11.5, 4.2, 7.5), haveliStoneMat);
  premvatiPavilion.position.set(-4.5, 2.1, 11.2);
  const premvatiRoof = new THREE.Mesh(
    new THREE.ConeGeometry(8.2, 2.4, 4),
    new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.6 })
  );
  premvatiRoof.rotation.y = Math.PI / 4;
  premvatiRoof.position.set(-4.5, 5.4, 11.2);
  const premvatiGlow = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.0, 0.25), jaliGlowMat);
  premvatiGlow.position.set(-4.5, 2.0, 7.4);
  chhatralayGroup.add(hostelN, hostelE, premvatiPavilion, premvatiRoof, premvatiGlow);
  chhatralayGroup.add(createMarigoldToran3D(8.5, 3.7, 7.35));
  addShadows(chhatralayGroup);
  root.add(chhatralayGroup);

  // Entry Pillars for Green Arrows #3 (Sabhagruh Gate) & #4 (Chhatralay/Premvati Gate)
  [
    [24, -18, -0.34],
    [36.5, 3.5, -0.34],
  ].forEach(([gx, gz, rot]) => {
    const entryPillars = new THREE.Group();
    entryPillars.position.set(gx, 0, gz);
    entryPillars.rotation.y = rot;
    [-3.5, 3.5].forEach((oz) => {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.4, 1.1), haveliDarkMat);
      pil.position.set(0, 1.7, oz);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), goldMat);
      cap.position.set(0, 3.65, oz);
      entryPillars.add(pil, cap);
    });
    addShadows(entryPillars);
    root.add(entryPillars);
  });

  landmarkGroups.set("entry-gate", gateGroup);
  landmarkGroups.set("akshar-brahm-sankul", sankulGroup);
  landmarkGroups.set("sant-ashram", ashramGroup);
  landmarkGroups.set("yogi-sabhagruh", sabhaComplex);
  landmarkGroups.set("pramukh-swami-sabhagruh", sabhaComplex);
  landmarkGroups.set("chhatralay-premvati", chhatralayGroup);
  landmarkGroups.set("main-mandir", mandirGroup);
  landmarkGroups.set("abhishek-mandapam", mandirGroup);

  // 7. CLOSED 3D RAILWAY LOOP THROUGH OPEN COURTYARDS (ZERO wall or building intersection!)
  const stationWorldPoints = [
    new THREE.Vector3(-16, 0.35, 37.0),  // 0: In front of Main Entry Gate inside courtyard
    new THREE.Vector3(-18.5, 0.35, 18.5),// 1: In front of Akshar Brahm Sankul veranda
    new THREE.Vector3(-28.5, 0.35, -2.5),// 2: In front of Sant Ashram courtyard
    new THREE.Vector3(-11, 0.35, -15.5), // 3: In front of Yogi Sabhagruh ground portico
    new THREE.Vector3(11, 0.35, -18.5),  // 4: In front of Pramukh Swami Sabhagruh stairs
    new THREE.Vector3(42, 0.35, 3.0),    // 5: Chhatralay & Premvati courtyard across Sahakar Nagar Rd
    new THREE.Vector3(23.5, 0.35, 24.5), // 6: Main Mandir Southeast front grand steps
    new THREE.Vector3(4, 0.35, 30.5),    // 7: Abhishek Mandapam underground portal entrance
  ];
  const trackCurve = new THREE.CatmullRomCurve3(stationWorldPoints, true, "catmullrom", 0.45);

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

  const ballastCurvePts: THREE.Vector3[] = [];
  const leftRailPts: THREE.Vector3[] = [];
  const rightRailPts: THREE.Vector3[] = [];
  const trackSamples = 260;
  for (let i = 0; i <= trackSamples; i++) {
    const u = i / trackSamples;
    const pt = trackCurve.getPointAt(u);
    const tan = trackCurve.getTangentAt(u).normalize();
    const right = new THREE.Vector3(-tan.z, 0, tan.x);
    ballastCurvePts.push(new THREE.Vector3(pt.x, 0.14, pt.z));
    leftRailPts.push(pt.clone().addScaledVector(right, -0.76));
    rightRailPts.push(pt.clone().addScaledVector(right, 0.76));
  }

  const ballastMesh = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ballastCurvePts, true), 260, 1.65, 6, true),
    new THREE.MeshStandardMaterial({ color: isEvening ? 0x2b222a : 0xb09e88, roughness: 0.92 })
  );
  ballastMesh.scale.y = 0.14;
  ballastMesh.receiveShadow = true;
  root.add(ballastMesh);

  const railMat = new THREE.MeshStandardMaterial({
    color: isEvening ? 0xfde68a : 0x57534e,
    metalness: 0.85,
    roughness: 0.25,
  });
  const leftRail = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(leftRailPts, true), 260, 0.1, 6, true),
    railMat
  );
  const rightRail = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rightRailPts, true), 260, 0.1, 6, true),
    railMat
  );
  leftRail.castShadow = true;
  rightRail.castShadow = true;
  root.add(leftRail, rightRail);

  const sleeperGeo = new THREE.BoxGeometry(2.25, 0.13, 0.38);
  const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x5c3419, roughness: 0.9 });
  const sleeperCount = 195;
  const sleepers = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < sleeperCount; i++) {
    const u = i / sleeperCount;
    const pt = trackCurve.getPointAt(u);
    const tan = trackCurve.getTangentAt(u);
    dummy.position.set(pt.x, 0.22, pt.z);
    dummy.rotation.set(0, Math.atan2(tan.x, tan.z), 0);
    dummy.updateMatrix();
    sleepers.setMatrixAt(i, dummy.matrix);
  }
  sleepers.receiveShadow = true;
  root.add(sleepers);

  venues.forEach((venue) => {
    const { wx, wz } = toWorldXZ(venue.x, venue.y);
    const u = stationUByVenueId.get(venue.id) ?? 0;
    const trackPt = trackCurve.getPointAt(u);
    const tan = trackCurve.getTangentAt(u).normalize();
    // Offset station platform 2.85 units BESIDE the rails toward its building (NEVER clips rails!)
    const perp = new THREE.Vector3(-tan.z, 0, tan.x);
    const toBuilding = new THREE.Vector3(wx - trackPt.x, 0, wz - trackPt.z);
    const sideSign = perp.dot(toBuilding) >= 0 ? 1 : -1;
    const platPos = trackPt.clone().addScaledVector(perp, sideSign * 2.85);

    const platform = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.45, 5.2),
      new THREE.MeshStandardMaterial({ color: isEvening ? 0x4b3842 : 0xe5ceb0, roughness: 0.7 })
    );
    platform.position.set(platPos.x, 0.22, platPos.z);
    platform.rotation.y = Math.atan2(tan.x, tan.z);
    platform.receiveShadow = true;
    platform.castShadow = true;
    root.add(platform);

    const spriteMat = new THREE.SpriteMaterial({
      map: createLabelSpriteTexture(venue.shortEn, "", false, isEvening),
      transparent: true,
      depthTest: false,
    });
    const sprite = new THREE.Sprite(spriteMat);
    const labelY =
      venue.iconType === "mandir"
        ? 23.5
        : venue.iconType === "mandapam"
        ? 10.0
        : venue.iconType === "pramukh-hall"
        ? 21.0
        : venue.iconType === "yogi-hall"
        ? 14.8
        : 13.8;
    sprite.position.set(wx, labelY, wz);
    sprite.scale.set(11.5, 2.85, 1);
    sprite.userData = { venueId: venue.id };
    root.add(sprite);
    labelSprites.set(venue.id, sprite);
  });

  return {
    root,
    trackCurve,
    stationUByVenueId,
    landmarkGroups,
    labelSprites,
    animatedFlags,
  };
}
