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
  ctx.font = "bold 38px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  const tex = new THREE.CanvasTexture(canvas);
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
  ctx.font = "bold 32px system-ui, sans-serif";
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

function createShikhar3D(
  baseRadius: number,
  height: number,
  stoneMat: THREE.Material,
  goldMat: THREE.Material,
  flagMat: THREE.Material,
  animatedFlags: THREE.Mesh[]
): THREE.Group {
  const group = new THREE.Group();
  const tiers = 7;
  for (let i = 0; i < tiers; i++) {
    const t0 = i / tiers;
    const t1 = (i + 1) / tiers;
    const r0 = baseRadius * (1 - Math.pow(t0, 1.3) * 0.78);
    const r1 = baseRadius * (1 - Math.pow(t1, 1.3) * 0.78);
    const h = height / tiers;
    const tierMesh = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, 8), stoneMat);
    tierMesh.position.y = t0 * height + h / 2;
    group.add(tierMesh);
  }

  for (let a = 0; a < 4; a++) {
    const ang = (a * Math.PI) / 2;
    const turret = new THREE.Mesh(
      new THREE.ConeGeometry(baseRadius * 0.27, height * 0.44, 6),
      stoneMat
    );
    turret.position.set(
      Math.cos(ang) * baseRadius * 0.68,
      height * 0.24,
      Math.sin(ang) * baseRadius * 0.68
    );
    group.add(turret);
  }

  const amalaka = new THREE.Mesh(
    new THREE.CylinderGeometry(baseRadius * 0.24, baseRadius * 0.26, 0.42, 12),
    goldMat
  );
  amalaka.position.y = height + 0.21;
  group.add(amalaka);

  const kalash = new THREE.Mesh(new THREE.ConeGeometry(baseRadius * 0.16, 1.05, 10), goldMat);
  kalash.position.y = height + 0.92;
  group.add(kalash);

  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.07, 2.9, 6),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.4, metalness: 0.6 })
  );
  pole.position.y = height + 2.45;
  const crossbar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 1.0, 6),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.4, metalness: 0.6 })
  );
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.y = height + 3.6;
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.85, 4, 1), flagMat);
  flag.position.set(0.88, height + 3.22, 0);
  group.add(pole, crossbar, flag);
  animatedFlags.push(flag);

  return group;
}

function createMarigoldToran3D(width: number, y: number, z: number): THREE.Group {
  const g = new THREE.Group();
  const count = 9;
  const matOrange = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 });
  const matYellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 });
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1) - 0.5;
    const bx = t * width;
    const sag = Math.cos(t * Math.PI) * -0.5;
    const bead = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 10, 10),
      i % 2 === 0 ? matOrange : matYellow
    );
    bead.position.set(bx, y + sag, z);
    g.add(bead);
  }
  return g;
}

/** Smooth clean baluster railing with individual vertical carved stone rods */
function createBalusterWall3D(
  length: number,
  height: number,
  postMat: THREE.Material,
  rodMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(length, 0.22, 0.36), postMat);
  topRail.position.y = height;
  const botRail = new THREE.Mesh(new THREE.BoxGeometry(length, 0.24, 0.38), postMat);
  botRail.position.y = 0.12;
  g.add(topRail, botRail);

  const count = Math.max(4, Math.floor(length / 0.85));
  for (let i = 0; i < count; i++) {
    const x = -length / 2 + 0.4 + (i / (count - 1)) * (length - 0.8);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, height - 0.2, 6), rodMat);
    rod.position.set(x, height / 2, 0);
    g.add(rod);
  }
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

  // Clean Low-Texture Architectural Materials (Prioritizing Crisp 3D Visual Geometry!)
  const mandirStoneMat = new THREE.MeshStandardMaterial({
    color: isEvening ? 0xe13b86 : 0xe0a16e,
    roughness: 0.58,
    metalness: 0.04,
    emissive: isEvening ? 0x5c0c36 : 0x000000,
    emissiveIntensity: isEvening ? 0.32 : 0,
  });
  const mandirShadeMat = new THREE.MeshStandardMaterial({
    color: isEvening ? 0x9d174d : 0xbc7245,
    roughness: 0.65,
  });
  const haveliStoneMat = new THREE.MeshStandardMaterial({
    color: isEvening ? 0xd9906a : 0xe7b68e,
    roughness: 0.62,
  });
  const haveliDarkMat = new THREE.MeshStandardMaterial({
    color: isEvening ? 0x8a3d2a : 0xab5d3d,
    roughness: 0.68,
  });
  const marbleMat = new THREE.MeshStandardMaterial({
    color: isEvening ? 0xfce7f3 : 0xf7efe4,
    roughness: 0.32,
    metalness: 0.06,
  });
  const courtyardMat = new THREE.MeshStandardMaterial({
    color: isEvening ? 0x2e252c : 0xe8decb,
    roughness: 0.72,
    metalness: 0.02,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.25,
    metalness: 0.85,
  });
  const jaliGlowMat = new THREE.MeshStandardMaterial({
    color: isEvening ? 0xfde047 : 0x6b3a22,
    emissive: isEvening ? 0xfbbf24 : 0x000000,
    emissiveIntensity: isEvening ? 1.3 : 0,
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

  // 1. Clean Smooth Campus Courtyard Base (Zero Noisy Grid Texture!)
  const plinthSlab = new THREE.Mesh(
    new THREE.BoxGeometry(178, 3.6, 114),
    new THREE.MeshStandardMaterial({ color: isEvening ? 0x211924 : 0xd2bfa5, roughness: 0.85 })
  );
  plinthSlab.position.set(0, -1.82, 0);
  plinthSlab.receiveShadow = true;
  root.add(plinthSlab);

  const courtyardFloor = new THREE.Mesh(new THREE.BoxGeometry(168, 0.2, 102), courtyardMat);
  courtyardFloor.position.set(0, 0.02, -2);
  courtyardFloor.receiveShadow = true;
  root.add(courtyardFloor);

  // Subtle architectural stone border lines on the plaza (clean, minimal, non-noisy)
  const plazaHighlight = new THREE.Mesh(
    new THREE.PlaneGeometry(54, 48),
    new THREE.MeshStandardMaterial({
      color: isEvening ? 0x382c36 : 0xf2eadb,
      roughness: 0.68,
    })
  );
  plazaHighlight.rotation.x = -Math.PI / 2;
  plazaHighlight.position.set(6, 0.13, 12);
  plazaHighlight.receiveShadow = true;
  root.add(plazaHighlight);

  // Kalawad Road (SH-23) along the bottom-right diagonal matching Satellite Photo 2!
  const roadGroup = new THREE.Group();
  roadGroup.position.set(16, 0.08, 43);
  roadGroup.rotation.y = 0.34; // Diagonal bottom-center toward east-northeast
  const roadSurface = new THREE.Mesh(
    new THREE.BoxGeometry(160, 0.22, 12),
    new THREE.MeshStandardMaterial({ color: isEvening ? 0x1c1e28 : 0x524e49, roughness: 0.9 })
  );
  roadGroup.add(roadSurface);
  for (let rx = -70; rx <= 70; rx += 11) {
    const dash = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 0.06, 0.42),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24 })
    );
    dash.position.set(rx, 0.14, 0);
    roadGroup.add(dash);
  }
  root.add(roadGroup);

  // Outer Perimeter Compound Walls (Left, Top, Right, and Kalawad Rd segments)
  const buildCompoundWall = (x1: number, z1: number, x2: number, z2: number) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(len, 2.2, 0.75), haveliDarkMat);
    wall.position.set((x1 + x2) / 2, 1.1, (z1 + z2) / 2);
    wall.rotation.y = -Math.atan2(dz, dx);
    addShadows(wall);
    root.add(wall);
  };
  buildCompoundWall(-62, 34, -62, -46); // West perimeter wall
  buildCompoundWall(-62, -46, 56, -46); // North perimeter wall
  buildCompoundWall(56, -46, 56, 20);   // East perimeter wall
  buildCompoundWall(-62, 34, -14, 43);  // SW wall leading up to Entry Gate
  buildCompoundWall(2, 38, 56, 20);     // SE Kalawad Rd wall from Entry Gate to East corner

  // 2. Clean 3D Trees Along Real Satellite Locations (Perimeter + Sant Ashram + Front of Sabhagruh)
  const treeCoords: Array<[number, number, boolean]> = [
    [-58, 28, false], [-58, 12, false], [-58, -16, false], [-58, -35, false],
    [16, -21, false], [24, -22, false], [32, -23, false],
    [52, -16, false], [52, 6, false], [48, 20, false],
    [36, 28, true], [22, 33, true], [10, 37, true], [-18, 43, true],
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

  // 3. REAL SATELLITE ARCHITECTURAL BUILDINGS (Clean Visual Detail!)

  // A. MASSIVE NORTH SABHAGRUH COMPLEX: Yogi Sabhagruh (Ground) + Pramukh Swami Sabhagruh (Upstairs)
  const sabhaComplex = new THREE.Group();
  sabhaComplex.position.set(4, 0, -34);
  sabhaComplex.rotation.y = 0.16; // Matches satellite top building angle

  const sabhaBody = new THREE.Mesh(new THREE.BoxGeometry(54, 9.6, 22), haveliStoneMat);
  sabhaBody.position.y = 4.8;
  sabhaComplex.add(sabhaBody);

  // 6 Distinct Rooftop Skylight / Solar Bays (Directly visible in User's Satellite Photo!)
  const bayMat = new THREE.MeshStandardMaterial({ color: isEvening ? 0x334155 : 0x94a3b8, roughness: 0.4, metalness: 0.3 });
  for (let b = 0; b < 6; b++) {
    const bx = -18 + b * 7.2;
    const bay = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.7, 9.5), bayMat);
    bay.position.set(bx, 9.95, -2.5);
    sabhaComplex.add(bay);
  }
  // Roof Front Parapet & Pointed Merlons
  const roofParapet = new THREE.Mesh(new THREE.BoxGeometry(54.4, 0.8, 0.6), haveliDarkMat);
  roofParapet.position.set(0, 10.0, 10.8);
  sabhaComplex.add(roofParapet);
  for (let mx = -25.5; mx <= 25.5; mx += 2.2) {
    const merlon = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.85, 4), haveliDarkMat);
    merlon.position.set(mx, 10.8, 10.8);
    sabhaComplex.add(merlon);
  }

  // Red Gujarati Signboard ("શ્રી સ્વામિનારાયણ મંદિર") on Upper Left Front
  const signTex = createSignTexture("શ્રી સ્વામિનારાયણ મંદિર", "#7f1d1d", "#fecaca");
  const signBoard = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 2.0), new THREE.MeshBasicMaterial({ map: signTex }));
  signBoard.position.set(-19, 8.0, 11.1);
  sabhaComplex.add(signBoard);

  // Upstairs: Pramukh Swami Sabhagruh Golden Jali Row + Balcony Rail
  for (let jx = -11; jx <= 23; jx += 2.6) {
    const jali = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.5, 0.25), jaliGlowMat);
    jali.position.set(jx, 7.8, 11.08);
    sabhaComplex.add(jali);
  }
  // Mid Balcony Level & Golden Jali Row
  const midLedge = new THREE.Mesh(new THREE.BoxGeometry(36, 0.5, 2.0), haveliDarkMat);
  midLedge.position.set(8, 5.2, 11.8);
  sabhaComplex.add(midLedge);
  for (let jx = -8; jx <= 22; jx += 2.6) {
    const jaliMid = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.3, 0.25), jaliGlowMat);
    jaliMid.position.set(jx, 4.3, 11.08);
    sabhaComplex.add(jaliMid);
  }

  // Ground Floor: Yogi Sabhagruh Pillared Portico + Access Ramp + Samran Chhatri Dome
  const portico = new THREE.Mesh(new THREE.BoxGeometry(9.5, 3.8, 3.2), haveliStoneMat);
  portico.position.set(2, 1.9, 12.2);
  const porticoDome = new THREE.Mesh(
    new THREE.SphereGeometry(2.1, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
    haveliDarkMat
  );
  porticoDome.position.set(-12, 6.2, 12.2);
  const chhatriBase = new THREE.Mesh(new THREE.BoxGeometry(5.0, 3.6, 3.0), haveliStoneMat);
  chhatriBase.position.set(-12, 4.4, 12.2);
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(14, 0.7, 2.2), haveliDarkMat);
  ramp.position.set(-15, 0.35, 12.4);
  sabhaComplex.add(portico, porticoDome, chhatriBase, ramp);
  addShadows(sabhaComplex);
  root.add(sabhaComplex);

  // B. AKSHAR BRAHM SANKUL (Bottom-Left 3-Story Courtyard Wing — Photo 2 + Satellite 2)
  const sankulGroup = new THREE.Group();
  sankulGroup.position.set(-28, 0, 21);
  sankulGroup.rotation.y = -0.68; // Aligned parallel to Sant Ashram & SW courtyard edge

  const sankulMain = new THREE.Mesh(new THREE.BoxGeometry(22, 7.6, 13), haveliStoneMat);
  sankulMain.position.y = 3.8;
  sankulGroup.add(sankulMain);

  // Ground Covered Veranda + Pillars + Carved Baluster Railing
  const verandaRoof = new THREE.Mesh(new THREE.BoxGeometry(23.5, 0.5, 3.6), haveliDarkMat);
  verandaRoof.position.set(0, 3.0, 8.0);
  const verandaRail = createBalusterWall3D(23.2, 1.05, haveliDarkMat, haveliStoneMat);
  verandaRail.position.set(0, 0, 9.6);
  sankulGroup.add(verandaRoof, verandaRail);
  for (let px = -10; px <= 10; px += 3.3) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 2.9, 8), haveliStoneMat);
    col.position.set(px, 1.45, 9.5);
    sankulGroup.add(col);
  }
  // 2nd Floor Jharokha Balconies + 3rd Floor Continuous Jali + Rooftop Chhatris
  [-6.5, 0, 6.5].forEach((jx) => {
    const jh = new THREE.Mesh(new THREE.BoxGeometry(4.0, 1.4, 1.2), haveliDarkMat);
    jh.position.set(jx, 4.4, 6.9);
    sankulGroup.add(jh);
  });
  const s3Jali = createBalusterWall3D(22.2, 1.25, haveliDarkMat, jaliGlowMat);
  s3Jali.position.set(0, 6.4, 6.55);
  sankulGroup.add(s3Jali);
  [-8.5, 8.5].forEach((cx) => {
    const ch = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.8, 2.8), haveliStoneMat);
    ch.position.set(cx, 8.5, 2.5);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.3, 1.4, 4), haveliDarkMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(cx, 10.1, 2.5);
    sankulGroup.add(ch, roof);
  });
  addShadows(sankulGroup);
  root.add(sankulGroup);

  // C. SANT ASHRAM (Middle-Left Mahant Swami Stay — Photo 1 Satellite)
  const ashramGroup = new THREE.Group();
  ashramGroup.position.set(-41, 0, -4);
  ashramGroup.rotation.y = -0.68;
  const ashramMain = new THREE.Mesh(new THREE.BoxGeometry(20, 6.8, 14), haveliStoneMat);
  ashramMain.position.y = 3.4;
  const ashramVeranda = new THREE.Mesh(new THREE.BoxGeometry(21, 0.45, 3.2), haveliDarkMat);
  ashramVeranda.position.set(0, 2.8, 8.2);
  const ashramRail = createBalusterWall3D(20.6, 1.0, haveliDarkMat, haveliStoneMat);
  ashramRail.position.set(0, 0, 9.6);
  const ashramCourtyardGlow = new THREE.Mesh(new THREE.BoxGeometry(14, 1.3, 0.25), jaliGlowMat);
  ashramCourtyardGlow.position.set(0, 5.1, 7.05);
  ashramGroup.add(ashramMain, ashramVeranda, ashramRail, ashramCourtyardGlow);
  addShadows(ashramGroup);
  root.add(ashramGroup);

  // D. MAIN MANDIR & UNDERGROUND ABHISHEK MANDAPAM (Right-Center, Facing SE Kalawad Rd!)
  const mandirGroup = new THREE.Group();
  mandirGroup.position.set(34, 0, 4);
  mandirGroup.rotation.y = 0.56; // Faces Southeast directly toward Kalawad Road!

  // Raised Jagati Terrace Plinth (Over Underground Abhishek Mandapam)
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(27, 4.0, 17), mandirStoneMat);
  plinth.position.y = 2.0;
  mandirGroup.add(plinth);

  // Outer & Inner Carved Terrace Balustrade Walls with Rods (User: "wall, the rod inside and outside")
  const outerRailL = createBalusterWall3D(7.8, 1.15, mandirShadeMat, marbleMat);
  outerRailL.position.set(-9.4, 4.0, 8.3);
  const outerRailR = createBalusterWall3D(7.8, 1.15, mandirShadeMat, marbleMat);
  outerRailR.position.set(9.4, 4.0, 8.3);
  const innerSideRailL = createBalusterWall3D(16.4, 1.05, mandirShadeMat, marbleMat);
  innerSideRailL.rotation.y = Math.PI / 2;
  innerSideRailL.position.set(-13.3, 4.0, 0);
  const innerSideRailR = innerSideRailL.clone();
  innerSideRailR.position.x = 13.3;
  const backRail = createBalusterWall3D(26.4, 1.05, mandirShadeMat, marbleMat);
  backRail.position.set(0, 4.0, -8.3);
  mandirGroup.add(outerRailL, outerRailR, innerSideRailL, innerSideRailR, backRail);

  // 4 Lower Carved Temple Doors + Underground Abhishek Mandapam Portal
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.55 });
  [-11.2, -8.0, 8.0, 11.2].forEach((dx) => {
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.5, 0.35), doorMat);
    door.position.set(dx, 1.4, 8.55);
    mandirGroup.add(door);
  });
  // Sacred Underground Abhishek Mandapam Glowing Archway beneath side plinth
  const abhishekPortal = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 2.4, 0.5),
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: isEvening ? 1.1 : 0.45,
      roughness: 0.3,
    })
  );
  abhishekPortal.position.set(-13.55, 1.3, 3.5);
  abhishekPortal.rotation.y = Math.PI / 2;
  mandirGroup.add(abhishekPortal);

  // Full-Width Grand Central Staircase with Twin White Marble Strips & Silver Handrails
  const stepsCount = 10;
  for (let s = 0; s < stepsCount; s++) {
    const stepH = 0.4;
    const stepD = 0.62;
    const yPos = s * stepH + stepH / 2;
    const zPos = 8.5 + (stepsCount - 1 - s) * stepD;
    const mainStep = new THREE.Mesh(new THREE.BoxGeometry(11.0, stepH, stepD), mandirShadeMat);
    mainStep.position.set(0, yPos, zPos);
    mandirGroup.add(mainStep);

    [-2.4, 2.4].forEach((mx) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(1.75, stepH + 0.04, stepD + 0.02), marbleMat);
      strip.position.set(mx, yPos, zPos);
      mandirGroup.add(strip);
    });
  }
  [-1.9, 1.9].forEach((rx) => {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 7.3, 8), silverMat);
    rail.position.set(rx, 2.85, 11.3);
    rail.rotation.x = Math.PI * 0.33;
    mandirGroup.add(rail);
  });

  // Upper Mandapam Body, Columns & Sanctum Glow
  const upperBody = new THREE.Mesh(new THREE.BoxGeometry(23.5, 4.1, 13.0), mandirStoneMat);
  upperBody.position.set(0, 6.05, -0.5);
  mandirGroup.add(upperBody);

  for (let px = -10.5; px <= 10.5; px += 3.5) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 4.1, 8), marbleMat);
    col.position.set(px, 6.05, 6.1);
    mandirGroup.add(col);
  }
  const sanctumGlow = new THREE.Mesh(new THREE.BoxGeometry(4.8, 3.0, 0.5), jaliGlowMat);
  sanctumGlow.position.set(0, 5.6, 6.0);
  mandirGroup.add(sanctumGlow);

  // 5 Iconic Rajkot Shikhars + Central Ribbed Samran Dome
  const mShikhar = createShikhar3D(2.7, 11.2, mandirStoneMat, goldMat, flagMat, animatedFlags);
  mShikhar.position.set(0, 8.1, -2.2);
  const inL = createShikhar3D(1.9, 8.4, mandirStoneMat, goldMat, flagMat, animatedFlags);
  inL.position.set(-4.6, 8.1, -1.6);
  const inR = createShikhar3D(1.9, 8.4, mandirStoneMat, goldMat, flagMat, animatedFlags);
  inR.position.set(4.6, 8.1, -1.6);
  const outL = createShikhar3D(1.9, 7.2, mandirStoneMat, goldMat, flagMat, animatedFlags);
  outL.position.set(-10.8, 8.1, 0.5);
  const outR = createShikhar3D(1.9, 7.2, mandirStoneMat, goldMat, flagMat, animatedFlags);
  outR.position.set(10.8, 8.1, 0.5);
  mandirGroup.add(mShikhar, inL, inR, outL, outR);

  const centerDome = new THREE.Mesh(
    new THREE.SphereGeometry(3.1, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    mandirStoneMat
  );
  centerDome.position.set(0, 8.1, 2.8);
  const sideDomeL = new THREE.Mesh(
    new THREE.SphereGeometry(1.85, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
    mandirStoneMat
  );
  sideDomeL.position.set(-5.0, 8.1, 3.6);
  const sideDomeR = sideDomeL.clone();
  sideDomeR.position.x = 5.0;
  mandirGroup.add(centerDome, sideDomeL, sideDomeR);

  if (isEvening) {
    const pinkLight = new THREE.PointLight(0xf472b6, 52, 42, 1.3);
    pinkLight.position.set(0, 14, 10);
    const warmLight = new THREE.PointLight(0xfbbf24, 34, 28, 1.5);
    warmLight.position.set(0, 7, 9);
    mandirGroup.add(pinkLight, warmLight);
  }
  addShadows(mandirGroup);
  root.add(mandirGroup);

  // E. MAIN ENTRY GATE (Right below Akshar Brahm Sankul on Kalawad Rd)
  const gateGroup = new THREE.Group();
  gateGroup.position.set(-6, 0, 41);
  gateGroup.rotation.y = 0.34;
  const towerL = new THREE.Mesh(new THREE.BoxGeometry(3.4, 7.2, 3.4), haveliStoneMat);
  towerL.position.set(-5.6, 3.6, 0);
  const towerR = towerL.clone();
  towerR.position.x = 5.6;
  const archTop = new THREE.Mesh(new THREE.BoxGeometry(13.2, 2.3, 3.0), haveliDarkMat);
  archTop.position.set(0, 5.9, 0);
  const domeL = new THREE.Mesh(new THREE.SphereGeometry(1.75, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), haveliDarkMat);
  domeL.position.set(-5.6, 7.2, 0);
  const domeR = domeL.clone();
  domeR.position.x = 5.6;
  const domeC = new THREE.Mesh(new THREE.SphereGeometry(2.2, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), marbleMat);
  domeC.position.set(0, 7.05, 0);
  gateGroup.add(towerL, towerR, archTop, domeL, domeR, domeC);
  gateGroup.add(createMarigoldToran3D(7.2, 4.3, 1.6));
  gateGroup.add(createMarigoldToran3D(7.2, 4.3, -1.6));
  addShadows(gateGroup);
  root.add(gateGroup);

  // Register interactive raycast groups by Venue ID
  landmarkGroups.set("entry-gate", gateGroup);
  landmarkGroups.set("akshar-brahm-sankul", sankulGroup);
  landmarkGroups.set("sant-ashram", ashramGroup);
  landmarkGroups.set("yogi-sabhagruh", sabhaComplex);
  landmarkGroups.set("pramukh-swami-sabhagruh", sabhaComplex);
  landmarkGroups.set("main-mandir", mandirGroup);
  landmarkGroups.set("abhishek-mandapam", mandirGroup);

  // 4. CLOSED 3D RAILWAY LOOP THROUGH OPEN COURTYARDS (Never cuts any wall or building!)
  const stationWorldPoints = [
    new THREE.Vector3(-6, 0.35, 37.5),    // 0: Entry Gate (just inside Kalawad Rd gate)
    new THREE.Vector3(-13, 0.35, 17),     // 1: Akshar Brahm Sankul (open east plaza)
    new THREE.Vector3(-22, 0.35, -2),     // 2: Sant Ashram (open courtyard lane)
    new THREE.Vector3(-4.5, 0.35, -16),   // 3: Yogi Sabhagruh (ground front promenade)
    new THREE.Vector3(16.5, 0.35, -19.5), // 4: Pramukh Swami Sabhagruh (upstairs stairs promenade)
    new THREE.Vector3(49.5, 0.35, -10),   // East perimeter courtyard turn (clear of Mandir)
    new THREE.Vector3(36.5, 0.35, 23),    // 5: Main Mandir (front plaza facing Kalawad Rd)
    new THREE.Vector3(18.5, 0.35, 30),    // 6: Abhishek Mandapam (underground portal plaza)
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

  // Clean Ballast + Twin Steel Rails + Wooden Ties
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

  // Station Platforms & Floating Signposts
  venues.forEach((venue) => {
    const { wx, wz } = toWorldXZ(venue.x, venue.y);
    const { wx: sx, wz: sz } = toWorldXZ(venue.stationX, venue.stationY);

    const platform = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.42, 2.4),
      new THREE.MeshStandardMaterial({ color: isEvening ? 0x4b3842 : 0xe5ceb0, roughness: 0.7 })
    );
    platform.position.set(sx, 0.21, sz);
    platform.receiveShadow = true;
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
        ? 9.5
        : venue.iconType === "pramukh-hall"
        ? 16.5
        : 13.5;
    sprite.position.set(wx, labelY, wz);
    sprite.scale.set(17, 4.25, 1);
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
