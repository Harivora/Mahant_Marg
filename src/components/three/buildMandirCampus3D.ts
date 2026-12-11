import * as THREE from "three";
import type { CampusVenue } from "@/types/utsav";

export const WORLD_SCALE = 0.1;

export function toWorldXZ(x: number, y: number): { wx: number; wz: number } {
  return {
    wx: (x - 900) * WORLD_SCALE,
    wz: (y - 525) * WORLD_SCALE,
  };
}

function createCheckeredMarbleTexture(isEvening: boolean): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  const a = isEvening ? "#3a2d36" : "#efe5d8";
  const b = isEvening ? "#493743" : "#ded0bd";
  const line = isEvening ? "#56414f" : "#cab8a2";

  const step = 128;
  for (let y = 0; y < 512; y += step) {
    for (let x = 0; x < 512; x += step) {
      const even = ((x / step + y / step) & 1) === 0;
      ctx.fillStyle = even ? a : b;
      ctx.fillRect(x, y, step, step);
      ctx.strokeStyle = line;
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, step, step);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 14);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSignTexture(text: string, bg: string, fg: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = "#fbbf24";
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);
  ctx.fillStyle = fg;
  ctx.font = "bold 40px system-ui, sans-serif";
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

  const x = 24;
  const y = 26;
  const w = 464;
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

  ctx.fillStyle = isActive ? "#d97706" : isEvening ? "rgba(28, 20, 38, 0.92)" : "rgba(255, 250, 240, 0.94)";
  ctx.fill();
  ctx.lineWidth = isActive ? 6 : 4;
  ctx.strokeStyle = isActive ? "#fef3c7" : "#d97706";
  ctx.stroke();

  ctx.fillStyle = isActive ? "#fffbeb" : isEvening ? "#fef3c7" : "#451a03";
  ctx.font = "bold 34px system-ui, sans-serif";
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
  animatedFlags: THREE.Mesh[],
  withFlag = true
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

  // 4 Urushringa miniature corner turrets
  for (let a = 0; a < 4; a++) {
    const ang = (a * Math.PI) / 2;
    const turret = new THREE.Mesh(
      new THREE.ConeGeometry(baseRadius * 0.28, height * 0.44, 6),
      stoneMat
    );
    turret.position.set(
      Math.cos(ang) * baseRadius * 0.7,
      height * 0.24,
      Math.sin(ang) * baseRadius * 0.7
    );
    group.add(turret);
  }

  // Amalaka & Kalash
  const amalaka = new THREE.Mesh(
    new THREE.CylinderGeometry(baseRadius * 0.24, baseRadius * 0.26, 0.45, 12),
    goldMat
  );
  amalaka.position.y = height + 0.22;
  group.add(amalaka);

  const kalash = new THREE.Mesh(new THREE.ConeGeometry(baseRadius * 0.16, 1.1, 10), goldMat);
  kalash.position.y = height + 0.95;
  group.add(kalash);

  if (withFlag) {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.08, 3.0, 6),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.4, metalness: 0.6 })
    );
    pole.position.y = height + 2.5;
    group.add(pole);

    const crossbar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 1.1, 6),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.4, metalness: 0.6 })
    );
    crossbar.rotation.z = Math.PI / 2;
    crossbar.position.y = height + 3.7;
    group.add(crossbar);

    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.95, 4, 1), flagMat);
    flag.position.set(0.95, height + 3.3, 0);
    group.add(flag);
    animatedFlags.push(flag);
  }

  return group;
}

function createMarigoldToran3D(width: number, y: number, z: number): THREE.Group {
  const g = new THREE.Group();
  const count = 9;
  const matOrange = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 });
  const matYellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55 });
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1) - 0.5;
    const bx = t * width;
    const sag = Math.cos(t * Math.PI) * -0.55;
    const bead = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 10, 10),
      i % 2 === 0 ? matOrange : matYellow
    );
    bead.position.set(bx, y + sag, z);
    g.add(bead);
  }
  return g;
}

export interface BuiltCampus3D {
  root: THREE.Group;
  trackCurve: THREE.CatmullRomCurve3;
  stationUByVenueId: Map<string, number>;
  landmarkGroups: Map<string, THREE.Group>;
  labelSprites: Map<string, THREE.Sprite>;
  fountainRipples: THREE.Mesh[];
  animatedFlags: THREE.Mesh[];
}

export function buildMandirCampus3D(
  venues: CampusVenue[],
  isEvening: boolean
): BuiltCampus3D {
  const root = new THREE.Group();
  const landmarkGroups = new Map<string, THREE.Group>();
  const labelSprites = new Map<string, THREE.Sprite>();
  const fountainRipples: THREE.Mesh[] = [];
  const animatedFlags: THREE.Mesh[] = [];

  // Shared Diorama Materials
  const mandirStoneMat = new THREE.MeshStandardMaterial({
    color: isEvening ? 0xe13b86 : 0xde9a67,
    roughness: 0.62,
    metalness: 0.05,
    emissive: isEvening ? 0x6b103f : 0x000000,
    emissiveIntensity: isEvening ? 0.35 : 0,
  });
  const mandirShadeMat = new THREE.MeshStandardMaterial({
    color: isEvening ? 0x9d174d : 0xb3693b,
    roughness: 0.68,
  });
  const haveliStoneMat = new THREE.MeshStandardMaterial({
    color: isEvening ? 0xd0815b : 0xe4ad84,
    roughness: 0.68,
  });
  const haveliDarkMat = new THREE.MeshStandardMaterial({
    color: isEvening ? 0x833726 : 0xa55739,
    roughness: 0.72,
  });
  const marbleMat = new THREE.MeshStandardMaterial({
    color: isEvening ? 0xfce7f3 : 0xf7efe4,
    roughness: 0.35,
    metalness: 0.08,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.28,
    metalness: 0.85,
    emissive: isEvening ? 0x78350f : 0x000000,
    emissiveIntensity: 0.3,
  });
  const jaliGlowMat = new THREE.MeshStandardMaterial({
    color: isEvening ? 0xfde047 : 0x6b3a22,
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

  // 1. Tactile Diorama Base Slab & Checkered Marble Courtyard Floor
  const plinthSlab = new THREE.Mesh(
    new THREE.BoxGeometry(182, 4, 108),
    new THREE.MeshStandardMaterial({ color: isEvening ? 0x281e28 : 0xd6bfa2, roughness: 0.85 })
  );
  plinthSlab.position.set(0, -2.02, 0);
  plinthSlab.receiveShadow = true;
  root.add(plinthSlab);

  const marbleTex = createCheckeredMarbleTexture(isEvening);
  const courtyardFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(172, 86),
    new THREE.MeshStandardMaterial({ map: marbleTex, roughness: 0.55, metalness: 0.06 })
  );
  courtyardFloor.rotation.x = -Math.PI / 2;
  courtyardFloor.position.set(0, 0.02, -4);
  courtyardFloor.receiveShadow = true;
  root.add(courtyardFloor);

  // Kalawad Road Boulevard at South Front
  const road = new THREE.Mesh(
    new THREE.BoxGeometry(182, 0.25, 11.5),
    new THREE.MeshStandardMaterial({ color: isEvening ? 0x1e202b : 0x57534e, roughness: 0.9 })
  );
  road.position.set(0, 0.05, 47.5);
  road.receiveShadow = true;
  root.add(road);

  for (let rx = -80; rx <= 80; rx += 10) {
    const dash = new THREE.Mesh(
      new THREE.BoxGeometry(5, 0.06, 0.45),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24 })
    );
    dash.position.set(rx, 0.19, 47.5);
    root.add(dash);
  }

  // Compound Wall along Kalawad Road
  const wallLeft = new THREE.Mesh(new THREE.BoxGeometry(46, 2.2, 0.8), haveliDarkMat);
  wallLeft.position.set(-14, 1.1, 41.2);
  const wallRight = new THREE.Mesh(new THREE.BoxGeometry(84, 2.2, 0.8), haveliDarkMat);
  wallRight.position.set(44, 1.1, 41.2);
  addShadows(wallLeft);
  addShadows(wallRight);
  root.add(wallLeft, wallRight);

  // 2. Four Vedic Garden Parterres (Pushpa Vatika) + Central 3D Lotus Fountain
  const grassMat = new THREE.MeshStandardMaterial({
    color: isEvening ? 0x1c402c : 0x5da457,
    roughness: 0.88,
  });
  const curbMat = haveliDarkMat;

  const parterres = [
    { x: -23, z: -6.5, w: 34, d: 11.5 },
    { x: 23, z: -6.5, w: 34, d: 11.5 },
    { x: -23, z: 9.5, w: 34, d: 11.5 },
    { x: 23, z: 9.5, w: 34, d: 11.5 },
  ];
  parterres.forEach((p) => {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(p.w + 1.2, 0.55, p.d + 1.2), curbMat);
    curb.position.set(p.x, 0.27, p.z);
    const lawn = new THREE.Mesh(new THREE.BoxGeometry(p.w, 0.65, p.d), grassMat);
    lawn.position.set(p.x, 0.33, p.z);
    addShadows(curb);
    addShadows(lawn);
    root.add(curb, lawn);
  });

  // Central Lotus Fountain Plaza
  const fountainGroup = new THREE.Group();
  fountainGroup.position.set(0, 0, 1.5);
  const fountainBase = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.2, 0.8, 32), marbleMat);
  fountainBase.position.y = 0.4;
  const waterPool = new THREE.Mesh(
    new THREE.CylinderGeometry(7.2, 7.2, 0.85, 32),
    new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.15,
      metalness: 0.35,
      emissive: isEvening ? 0x075985 : 0x000000,
      emissiveIntensity: 0.35,
    })
  );
  waterPool.position.y = 0.44;
  const lotusCenter = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.2, 1.8, 12), goldMat);
  lotusCenter.position.y = 1.2;
  fountainGroup.add(fountainBase, waterPool, lotusCenter);

  for (let r = 0; r < 2; r++) {
    const ripple = new THREE.Mesh(
      new THREE.RingGeometry(2.4 + r * 1.8, 2.7 + r * 1.8, 32),
      new THREE.MeshBasicMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      })
    );
    ripple.rotation.x = -Math.PI / 2;
    ripple.position.y = 0.9;
    fountainGroup.add(ripple);
    fountainRipples.push(ripple);
  }
  addShadows(fountainGroup);
  root.add(fountainGroup);

  // 3. 3D Botanical Trees & Royal Palms
  const treePositions: Array<[number, number, boolean]> = [
    [-75, 38, true],
    [-46, 38, true],
    [16, 38, true],
    [76, 38, true],
    [66, -6, true],
    [-34, -6, false],
    [-12, -6, false],
    [12, -6, false],
    [34, -6, false],
    [-34, 9.5, false],
    [34, 9.5, false],
    [-77, -23, false],
    [77, -23, false],
  ];
  treePositions.forEach(([tx, tz, isPalm]) => {
    const tg = new THREE.Group();
    tg.position.set(tx, 0, tz);
    if (isPalm) {
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.52, 6.2, 8),
        new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 })
      );
      trunk.position.y = 3.1;
      tg.add(trunk);
      const leafMat = new THREE.MeshStandardMaterial({
        color: isEvening ? 0x1e5638 : 0x228b45,
        roughness: 0.75,
      });
      for (let f = 0; f < 6; f++) {
        const frond = new THREE.Mesh(new THREE.ConeGeometry(0.95, 4.2, 5), leafMat);
        frond.position.y = 6.2;
        frond.rotation.z = Math.PI * 0.36;
        frond.rotation.y = (f * Math.PI) / 3;
        tg.add(frond);
      }
    } else {
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.38, 0.55, 2.8, 8),
        new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 })
      );
      trunk.position.y = 1.4;
      const canopy = new THREE.Mesh(
        new THREE.DodecahedronGeometry(2.4, 1),
        new THREE.MeshStandardMaterial({
          color: isEvening ? 0x1b4d30 : 0x278a47,
          roughness: 0.8,
        })
      );
      canopy.position.y = 3.8;
      tg.add(trunk, canopy);
    }
    addShadows(tg);
    root.add(tg);
  });

  // 4. Closed 3D Campus Railway Track (`CatmullRomCurve3`)
  const stationWorldPoints = venues.map((v) => {
    const { wx, wz } = toWorldXZ(v.stationX, v.stationY);
    return new THREE.Vector3(wx, 0.35, wz);
  });
  const trackCurve = new THREE.CatmullRomCurve3(stationWorldPoints, true, "catmullrom", 0.5);

  // Exact u fraction [0..1) on curve for each station platform
  const stationUByVenueId = new Map<string, number>();
  const sampleCount = 1200;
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

  // Gravel Ballast Ribbon + Twin Steel Rails + Wooden Ties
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
    leftRailPts.push(pt.clone().addScaledVector(right, -0.78));
    rightRailPts.push(pt.clone().addScaledVector(right, 0.78));
  }
  const ballastMesh = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ballastCurvePts, true), 260, 1.75, 6, true),
    new THREE.MeshStandardMaterial({ color: isEvening ? 0x2f252e : 0xa38f78, roughness: 0.95 })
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
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(leftRailPts, true), 260, 0.11, 6, true),
    railMat
  );
  const rightRail = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rightRailPts, true), 260, 0.11, 6, true),
    railMat
  );
  leftRail.castShadow = true;
  rightRail.castShadow = true;
  root.add(leftRail, rightRail);

  // Wooden Sleepers around loop
  const sleeperGeo = new THREE.BoxGeometry(2.35, 0.14, 0.42);
  const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x5c3419, roughness: 0.9 });
  const sleeperCount = 190;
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

  // 5. Build All 8 Real 3D BAPS Rajkot Mandir Landmarks
  venues.forEach((venue) => {
    const { wx, wz } = toWorldXZ(venue.x, venue.y);
    const { wx: sx, wz: sz } = toWorldXZ(venue.stationX, venue.stationY);

    // Stone Station Platform beside the track
    const platform = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.45, 2.6),
      new THREE.MeshStandardMaterial({ color: isEvening ? 0x4b3842 : 0xe5ceb0, roughness: 0.7 })
    );
    platform.position.set(sx, 0.22, sz);
    platform.receiveShadow = true;
    root.add(platform);

    const group = new THREE.Group();
    group.position.set(wx, 0, wz);
    group.userData = { venueId: venue.id };

    if (venue.iconType === "mandir") {
      // REAL 3D BAPS RAJKOT MAIN MANDIR (Photos 1 & 3)
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(36, 3.8, 17), mandirStoneMat);
      plinth.position.y = 1.9;
      group.add(plinth);

      // Balustrade Parapet
      const parapetL = new THREE.Mesh(new THREE.BoxGeometry(11, 1.1, 0.55), mandirShadeMat);
      parapetL.position.set(-12, 4.35, 8.2);
      const parapetR = parapetL.clone();
      parapetR.position.x = 12;
      group.add(parapetL, parapetR);

      // 4 Lower Carved Temple Doors
      const doorMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.6 });
      [-14.5, -10.5, 10.5, 14.5].forEach((dx) => {
        const door = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.5, 0.35), doorMat);
        door.position.set(dx, 1.4, 8.55);
        group.add(door);
      });

      // Full-Width Grand Central Staircase with Twin White Marble Strips & Silver Handrails
      const stepsCount = 10;
      for (let s = 0; s < stepsCount; s++) {
        const stepH = 0.38;
        const stepDepth = 0.65;
        const yPos = s * stepH + stepH / 2;
        const zPos = 8.5 + (stepsCount - 1 - s) * stepDepth;
        const mainStep = new THREE.Mesh(new THREE.BoxGeometry(13.5, stepH, stepDepth), mandirShadeMat);
        mainStep.position.set(0, yPos, zPos);
        group.add(mainStep);

        // Twin White Marble Runner Strips
        [-2.8, 2.8].forEach((mx) => {
          const strip = new THREE.Mesh(new THREE.BoxGeometry(2.1, stepH + 0.04, stepDepth + 0.02), marbleMat);
          strip.position.set(mx, yPos, zPos);
          group.add(strip);
        });
      }
      // Twin Silver Handrails
      [-2.1, 2.1].forEach((rx) => {
        const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 7.6, 8), silverMat);
        rail.position.set(rx, 2.7, 11.4);
        rail.rotation.x = Math.PI * 0.33;
        group.add(rail);
      });

      // Upper Mandapam Body & Pillars
      const body = new THREE.Mesh(new THREE.BoxGeometry(31, 4.2, 13.5), mandirStoneMat);
      body.position.set(0, 5.9, -0.5);
      group.add(body);

      for (let px = -14; px <= 14; px += 4.6) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 4.2, 8), marbleMat);
        col.position.set(px, 5.9, 6.4);
        group.add(col);
      }

      // Sanctum Glow Core
      const sanctumGlow = new THREE.Mesh(new THREE.BoxGeometry(5.5, 3.2, 0.6), jaliGlowMat);
      sanctumGlow.position.set(0, 5.5, 6.3);
      group.add(sanctumGlow);

      // 5 Prominent Shikhars (3 clustered center + 2 wide-set outer corner Shikhars)
      const mainShikhar = createShikhar3D(3.1, 12.2, mandirStoneMat, goldMat, flagMat, animatedFlags, true);
      mainShikhar.position.set(0, 8.0, -2.5);
      const innerL = createShikhar3D(2.2, 9.2, mandirStoneMat, goldMat, flagMat, animatedFlags, true);
      innerL.position.set(-5.6, 8.0, -1.8);
      const innerR = createShikhar3D(2.2, 9.2, mandirStoneMat, goldMat, flagMat, animatedFlags, true);
      innerR.position.set(5.6, 8.0, -1.8);
      const outerL = createShikhar3D(2.2, 7.8, mandirStoneMat, goldMat, flagMat, animatedFlags, true);
      outerL.position.set(-14.2, 8.0, 0.5);
      const outerR = createShikhar3D(2.2, 7.8, mandirStoneMat, goldMat, flagMat, animatedFlags, true);
      outerR.position.set(14.2, 8.0, 0.5);
      group.add(mainShikhar, innerL, innerR, outerL, outerR);

      // Central Ribbed Samran Dome + Side Toran Domes
      const centerDome = new THREE.Mesh(new THREE.SphereGeometry(3.5, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), mandirStoneMat);
      centerDome.position.set(0, 8.0, 3.0);
      const domeL = new THREE.Mesh(new THREE.SphereGeometry(2.1, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), mandirStoneMat);
      domeL.position.set(-6.0, 8.0, 4.0);
      const domeR = domeL.clone();
      domeR.position.x = 6.0;
      group.add(centerDome, domeL, domeR);

      if (isEvening) {
        const pinkLight = new THREE.PointLight(0xf472b6, 48, 38, 1.4);
        pinkLight.position.set(0, 14, 10);
        const warmLight = new THREE.PointLight(0xfbbf24, 34, 28, 1.5);
        warmLight.position.set(0, 7, 9);
        group.add(pinkLight, warmLight);
      }
    } else if (venue.iconType === "pramukh-hall" || venue.iconType === "yogi-hall") {
      // REAL 3D PRAMUKH SWAMI & YOGI SABHAGRUH (Photo 4)
      const hall = new THREE.Mesh(new THREE.BoxGeometry(27, 8.4, 12), haveliStoneMat);
      hall.position.y = 4.2;
      group.add(hall);

      // Pointed Merlon Roofline
      for (let mx = -12.5; mx <= 12.5; mx += 1.65) {
        const merlon = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.9, 4), haveliDarkMat);
        merlon.position.set(mx, 8.85, 5.8);
        group.add(merlon);
      }

      // Glowing Red Gujarati Fascia Signboard
      const signTex = createSignTexture("શ્રી સ્વામિનારાયણ મંદિર", "#7f1d1d", "#fecaca");
      const signBoard = new THREE.Mesh(
        new THREE.PlaneGeometry(8.5, 1.7),
        new THREE.MeshBasicMaterial({ map: signTex })
      );
      signBoard.position.set(-8.2, 7.1, 6.08);
      group.add(signBoard);

      // Two Tiers of Golden Illuminated Jali Lattice Panels
      for (let jx = -2.5; jx <= 12; jx += 1.9) {
        const upperJali = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.4, 0.25), jaliGlowMat);
        upperJali.position.set(jx, 7.0, 6.05);
        group.add(upperJali);
      }
      for (let jx = -1.5; jx <= 11.5; jx += 2.1) {
        const midJali = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, 0.25), jaliGlowMat);
        midJali.position.set(jx, 4.4, 6.05);
        group.add(midJali);
      }

      // Projecting Domed Entrance Portico
      const portico = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.6, 2.4), haveliStoneMat);
      portico.position.set(-6.5, 1.8, 7.0);
      const pDome = new THREE.Mesh(
        new THREE.SphereGeometry(1.8, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
        haveliDarkMat
      );
      pDome.position.set(-6.5, 3.6, 7.0);
      group.add(portico, pDome);
    } else if (venue.iconType === "kutir" || venue.iconType === "sabha") {
      // REAL 3D 3-STORY COURTYARD HAVELI WING (Photo 2)
      const baseWing = new THREE.Mesh(new THREE.BoxGeometry(24, 7.6, 12), haveliStoneMat);
      baseWing.position.y = 3.8;
      group.add(baseWing);

      // Ground Veranda Porch + Pillars + Red Balustrade
      const verandaRoof = new THREE.Mesh(new THREE.BoxGeometry(25.4, 0.55, 4.2), haveliDarkMat);
      verandaRoof.position.set(0, 3.1, 7.2);
      const verandaFence = new THREE.Mesh(new THREE.BoxGeometry(25.2, 1.1, 0.4), haveliDarkMat);
      verandaFence.position.set(0, 0.55, 9.1);
      group.add(verandaRoof, verandaFence);
      for (let px = -11.5; px <= 11.5; px += 3.8) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 3.0, 8), haveliStoneMat);
        col.position.set(px, 1.5, 8.9);
        group.add(col);
      }

      // 2nd Floor Projecting Jharokha Balconies
      [-7.2, 0, 7.2].forEach((jx) => {
        const jharokha = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.4, 1.3), haveliDarkMat);
        jharokha.position.set(jx, 4.4, 6.55);
        group.add(jharokha);
      });

      // 3rd Floor Continuous Jali Gallery + Rooftop Chhatris
      const jaliGallery = new THREE.Mesh(new THREE.BoxGeometry(24.4, 1.6, 0.4), haveliDarkMat);
      jaliGallery.position.set(0, 6.8, 6.1);
      group.add(jaliGallery);
      for (let jx = -10.5; jx <= 10.5; jx += 2.1) {
        const glow = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.9, 0.2), jaliGlowMat);
        glow.position.set(jx, 6.8, 6.32);
        group.add(glow);
      }
      [-9.5, 9.5].forEach((cx) => {
        const chhatri = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.9, 2.6), haveliStoneMat);
        chhatri.position.set(cx, 8.5, 2.5);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(2.3, 1.5, 4), haveliDarkMat);
        roof.rotation.y = Math.PI / 4;
        roof.position.set(cx, 10.2, 2.5);
        group.add(chhatri, roof);
      });
    } else if (venue.iconType === "gate") {
      // 3D KALAWAD ROAD GRAND PRAVESH DWAR + MARIGOLD TORAN
      const towerL = new THREE.Mesh(new THREE.BoxGeometry(4.2, 8.2, 4.2), haveliStoneMat);
      towerL.position.set(-6.5, 4.1, 0);
      const towerR = towerL.clone();
      towerR.position.x = 6.5;
      const archTop = new THREE.Mesh(new THREE.BoxGeometry(15, 2.8, 3.6), haveliDarkMat);
      archTop.position.set(0, 6.6, 0);
      const domeL = new THREE.Mesh(new THREE.SphereGeometry(2.1, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), haveliDarkMat);
      domeL.position.set(-6.5, 8.2, 0);
      const domeR = domeL.clone();
      domeR.position.x = 6.5;
      const domeC = new THREE.Mesh(new THREE.SphereGeometry(2.6, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), marbleMat);
      domeC.position.set(0, 8.0, 0);
      group.add(towerL, towerR, archTop, domeL, domeR, domeC);
      group.add(createMarigoldToran3D(8.2, 4.7, 1.9));
      group.add(createMarigoldToran3D(8.2, 4.7, -1.9));
    } else if (venue.iconType === "mandapam") {
      // 3D ABHISHEK MANDAPAM
      const kund = new THREE.Mesh(
        new THREE.CylinderGeometry(7.2, 7.6, 0.7, 24),
        new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.2, metalness: 0.3 })
      );
      kund.position.y = 0.35;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(5.4, 5.8, 1.1, 8), marbleMat);
      base.position.y = 0.85;
      group.add(kund, base);
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4;
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 4.2, 8), marbleMat);
        col.position.set(Math.cos(ang) * 4.4, 3.3, Math.sin(ang) * 4.4);
        group.add(col);
      }
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(4.8, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
        haveliStoneMat
      );
      dome.position.y = 5.4;
      const kalash = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.8, 8), goldMat);
      kalash.position.y = 8.9;
      group.add(dome, kalash);
    } else {
      // PREMVATI & PRASAD MANDAP
      const body = new THREE.Mesh(new THREE.BoxGeometry(15, 4.8, 9), haveliStoneMat);
      body.position.y = 2.4;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(10.5, 3.4, 4), new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.65 }));
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 6.5;
      const glow = new THREE.Mesh(new THREE.BoxGeometry(9.5, 2.2, 0.3), jaliGlowMat);
      glow.position.set(0, 2.2, 4.6);
      group.add(body, roof, glow);
      group.add(createMarigoldToran3D(11, 4.2, 4.7));
    }

    addShadows(group);
    root.add(group);
    landmarkGroups.set(venue.id, group);

    // Floating 3D Signpost Sprite above each venue
    const spriteMat = new THREE.SpriteMaterial({
      map: createLabelSpriteTexture(venue.shortEn, "", false, isEvening),
      transparent: true,
      depthTest: false,
    });
    const sprite = new THREE.Sprite(spriteMat);
    const labelY = venue.iconType === "mandir" ? 24.5 : 14.5;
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
    fountainRipples,
    animatedFlags,
  };
}
