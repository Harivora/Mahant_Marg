import * as THREE from "three";

/**
 * Reusable Carved Heritage Entrance Doorway with Double Teak Panels,
 * Brass Knockers, Chhajja Eave, Transom Glow, and Optional Entry Steps.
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
    const panelTrim = new THREE.Mesh(
      new THREE.BoxGeometry(innerW * 0.34, leafH * 0.72, 0.04),
      matGold
    );
    panelTrim.position.set(side * innerW * 0.245, leafH / 2, 0.21);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), matGold);
    knob.position.set(side * 0.18, leafH * 0.46, 0.25);
    g.add(leaf, panelTrim, knob);
  });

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

/** Sculpted Divine Murti with Sinhasan Cushion, Silk Vastra, Mukut/Halo & Garland */
function createSacredMurti3D(
  vastraColor: number,
  trimColor: number,
  matGold: THREE.Material,
  withCrown: boolean,
  raisedBlessingHand: boolean
): THREE.Group {
  const g = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6a87c, roughness: 0.45 });
  const robeMat = new THREE.MeshStandardMaterial({
    color: vastraColor,
    roughness: 0.45,
    metalness: 0.1,
  });
  const khesMat = new THREE.MeshStandardMaterial({
    color: trimColor,
    roughness: 0.4,
    metalness: 0.18,
  });
  const garlandMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 });

  // Radiant Golden Prabhavali Halo behind Head
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.045, 8, 20), matGold);
  halo.position.set(0, 1.56, -0.14);
  const haloGlow = new THREE.Mesh(
    new THREE.CircleGeometry(0.38, 16),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.42 })
  );
  haloGlow.position.set(0, 1.56, -0.16);
  g.add(halo, haloGlow);

  // Lower Silk Dhoti & Upper Angarkhu / Khes
  const lowerRobe = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.72, 10), robeMat);
  lowerRobe.position.y = 0.36;
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.21, 0.58, 10), robeMat);
  torso.position.y = 0.98;
  const shoulderKhes = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.18, 0.3), khesMat);
  shoulderKhes.position.set(0, 1.2, 0);

  // Sacred Marigold Garland (Har)
  const har = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.055, 6, 12), garlandMat);
  har.rotation.x = Math.PI * 0.38;
  har.position.set(0, 1.06, 0.14);
  g.add(lowerRobe, torso, shoulderKhes, har);

  // Head + Mukut Crown (for Purushottam Bhagwan)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.165, 12, 12), skinMat);
  head.position.y = 1.48;
  g.add(head);

  if (withCrown) {
    const mukutBase = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.18, 0.12, 12), matGold);
    mukutBase.position.y = 1.62;
    const mukutSpire = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.32, 10), matGold);
    mukutSpire.position.y = 1.82;
    const kalgi = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), khesMat);
    kalgi.position.set(0, 1.98, 0.02);
    g.add(mukutBase, mukutSpire, kalgi);
  }

  // Arms (Ashirvad blessing or folded namaste)
  const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.42, 6), robeMat);
  const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.42, 6), robeMat);
  if (raisedBlessingHand) {
    rightArm.position.set(-0.27, 1.16, 0.12);
    rightArm.rotation.set(-0.85, 0, -0.2);
    leftArm.position.set(0.27, 1.04, 0.06);
    leftArm.rotation.set(-0.25, 0, 0.15);
  } else {
    leftArm.position.set(-0.18, 1.08, 0.2);
    leftArm.rotation.set(-1.05, 0, -0.45);
    rightArm.position.set(0.18, 1.08, 0.2);
    rightArm.rotation.set(-1.05, 0, 0.45);
  }
  g.add(leftArm, rightArm);

  return g;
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
  const shrines = [
    { x: -7.16, w: 5.4, photo: "left", aspect: 732 / 668 },
    { x: 0, w: 6.2, photo: "middle", aspect: 746 / 814 },
    { x: 7.16, w: 5.4, photo: "right", aspect: 396 / 1010 },
  ];
  const loader = new THREE.TextureLoader();
  const curtainMat = new THREE.MeshStandardMaterial({ color: 0x44207a, emissive: 0x3a1a70, emissiveIntensity: 0.3, roughness: 0.8, side: THREE.DoubleSide });
  const fringeMat = new THREE.MeshStandardMaterial({ color: 0xc2452d, roughness: 0.7 });
  const petalMats = [0xf59e0b, 0xb3122e, 0xfdf3f6].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.8 }));
  const FLOOR = 0.95; // top of the marble throne
  const TOP = 4.3;

  shrines.forEach(({ x, w, photo, aspect }) => {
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
    const map = loader.load(`/images/murti/${photo}.webp`);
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

/**
 * Recessed Underground Abhishek Mandapam Shrine Alcove with Golden Nilkanth Varni Murti
 */
export function createAbhishekAlcove3D(
  mandirShadeMat: THREE.Material,
  marbleMat: THREE.Material,
  goldMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };
  add(new THREE.BoxGeometry(5.4, 3.6, 1.0), mandirShadeMat, 0, 1.8, 0);
  // Painted marble back wall with a halo behind the murti, softly lit
  const wall = createShrineWallTexture();
  add(
    new THREE.PlaneGeometry(4.2, 2.8),
    new THREE.MeshStandardMaterial({ map: wall, emissiveMap: wall, emissive: 0xffffff, emissiveIntensity: 0.45, roughness: 0.4 }),
    0, 1.62, 0.52
  );
  // Floor, steps and a small pillared mandap standing out from the wall
  add(new THREE.BoxGeometry(5.0, 0.24, 1.5), marbleMat, 0, 0.12, 1.2);
  add(new THREE.BoxGeometry(5.6, 0.12, 0.42), marbleMat, 0, 0.06, 2.1);
  for (const x of [-2.2, 2.2]) {
    add(new THREE.BoxGeometry(0.46, 0.4, 0.46), mandirShadeMat, x, 0.44, 1.55);
    add(new THREE.CylinderGeometry(0.15, 0.18, 2.1, 12), marbleMat, x, 1.65, 1.55);
    for (const y of [0.78, 1.7, 2.6]) add(new THREE.TorusGeometry(0.18, 0.045, 6, 16).rotateX(Math.PI / 2), goldMat, x, y, 1.55);
    add(new THREE.BoxGeometry(0.5, 0.24, 0.5), mandirShadeMat, x, 2.8, 1.55);
    // brass lamp on a stand
    add(new THREE.CylinderGeometry(0.03, 0.12, 0.8, 8), goldMat, x * 0.68, 0.64, 1.6);
    add(new THREE.CylinderGeometry(0.14, 0.05, 0.08, 10), goldMat, x * 0.68, 1.06, 1.6);
  }
  const arch = new THREE.Shape();
  arch.moveTo(-2.2, 0);
  const cusps = 7;
  for (let i = 0; i < cusps; i++) {
    const from = Math.PI - (i / cusps) * Math.PI;
    const to = Math.PI - ((i + 1) / cusps) * Math.PI;
    const mid = (from + to) / 2;
    arch.quadraticCurveTo(Math.cos(mid) * 2.42, Math.sin(mid) * 0.78, Math.cos(to) * 2.2, Math.sin(to) * 0.58);
  }
  arch.lineTo(2.42, 0);
  arch.lineTo(2.42, 0.9);
  arch.lineTo(-2.42, 0.9);
  arch.lineTo(-2.42, 0);
  add(new THREE.ExtrudeGeometry(arch, { depth: 0.16, bevelEnabled: false }), mandirShadeMat, 0, 2.05, 1.47);
  add(new THREE.BoxGeometry(5.2, 0.26, 1.75), mandirShadeMat, 0, 3.06, 1.15);
  add(new THREE.BoxGeometry(5.5, 0.1, 1.95), marbleMat, 0, 3.24, 1.15);
  for (const x of [-2.2, 0, 2.2]) add(new THREE.SphereGeometry(0.14, 10, 8), goldMat, x, 3.42, 1.55);

  add(new THREE.CylinderGeometry(0.62, 0.72, 0.42, 24), marbleMat, 0, 0.45, 1.1);
  add(new THREE.TorusGeometry(0.64, 0.035, 6, 28).rotateX(Math.PI / 2), goldMat, 0, 0.62, 1.1);
  const nilkanth = createSacredMurti3D(0xfef3c7, 0xfbbf24, goldMat, false, true);
  nilkanth.position.set(0, 0.66, 1.1);
  nilkanth.scale.setScalar(0.88);
  g.add(nilkanth);
  return g;
}

/** Cream marble panels with gold lines, and a rayed halo in the middle. */
function createShrineWallTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 768;
  c.height = 512;
  const x = c.getContext("2d")!;
  const warm = x.createRadialGradient(384, 220, 30, 384, 240, 430);
  warm.addColorStop(0, "#fff3d6");
  warm.addColorStop(0.55, "#f0d3a4");
  warm.addColorStop(1, "#b9804f");
  x.fillStyle = warm;
  x.fillRect(0, 0, 768, 512);
  x.strokeStyle = "#a8742a";
  for (const [px, w] of [[18, 176], [574, 176]]) {
    x.lineWidth = 7;
    x.strokeRect(px, 22, w, 468);
    x.lineWidth = 2.5;
    x.strokeRect(px + 14, 36, w - 28, 440);
    for (let k = 0; k < 4; k++) {
      for (let p = 0; p < 8; p++) {
        x.save();
        x.translate(px + w / 2, 92 + k * 110);
        x.rotate((p * Math.PI) / 4);
        x.beginPath();
        x.ellipse(24, 0, 20, 8, 0, 0, Math.PI * 2);
        x.fillStyle = p % 2 ? "#b4552d" : "#c98a2e";
        x.fill();
        x.restore();
      }
    }
  }
  x.lineWidth = 9;
  x.strokeRect(210, 14, 348, 484);
  for (let i = 0; i < 36; i++) {
    x.save();
    x.translate(384, 225);
    x.rotate((i / 36) * Math.PI * 2);
    x.fillStyle = i % 2 ? "rgba(202,138,4,0.75)" : "rgba(234,88,12,0.5)";
    x.beginPath();
    x.moveTo(92, -7);
    x.lineTo(i % 2 ? 158 : 138, 0);
    x.lineTo(92, 7);
    x.fill();
    x.restore();
  }
  x.lineWidth = 6;
  x.strokeStyle = "#b07a1c";
  x.beginPath();
  x.arc(384, 225, 90, 0, Math.PI * 2);
  x.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
