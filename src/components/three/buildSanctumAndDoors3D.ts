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
 * Housing Shri Swaminarayan Bhagwan & Aksharbrahma Gunatitanand Swami (Center),
 * Ghanshyam Maharaj (Left), and Guru Parampara (Right) behind carved open doors!
 */
export function createSwaminarayanGarbhagruh3D(
  mandirStoneMat: THREE.Material,
  mandirShadeMat: THREE.Material,
  marbleMat: THREE.Material,
  goldMat: THREE.Material,
  jaliGlowMat: THREE.Material,
  isEvening: boolean
): THREE.Group {
  const g = new THREE.Group();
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
  g.add(rearWall, leftOuter, rightOuter, innerBackdrop);

  // Two Interior Divider Piers separating Left, Central, and Right Shrine Bays
  [-3.8, 3.8].forEach((dx) => {
    const divider = new THREE.Mesh(new THREE.BoxGeometry(1.25, h, 7.8), mandirStoneMat);
    divider.position.set(dx, h / 2, -0.3);
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(1.5, h * 0.9, 0.6), mandirShadeMat);
    jamb.position.set(dx, h * 0.45, 3.6);
    g.add(divider, jamb);
  });

  // Front Shrine Header Wall above the 3 Open Sanctum Doors (`y = 3.85..5.4`)
  const topHeader = new THREE.Mesh(new THREE.BoxGeometry(22.6, 1.55, 1.2), mandirStoneMat);
  topHeader.position.set(0, h - 0.77, 3.6);
  g.add(topHeader);

  // Sculpted Shrine Bays: Center (Akshar-Purushottam), Left, Right
  const shrines: Array<{ x: number; w: number; center: boolean }> = [
    { x: 0, w: 6.2, center: true },
    { x: -7.1, w: 5.4, center: false },
    { x: 7.1, w: 5.4, center: false },
  ];

  shrines.forEach(({ x, w, center }) => {
    // Open Carved Gold Shrine Arch Frame & Carved Side Doors swung wide open
    const goldTop = new THREE.Mesh(new THREE.BoxGeometry(w, 0.32, 0.42), goldMat);
    goldTop.position.set(x, 3.9, 3.7);
    [-1, 1].forEach((side) => {
      const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.6, 1.05), velvetMat);
      doorLeaf.position.set(x + side * (w * 0.46), 1.8, 4.1);
      doorLeaf.rotation.y = side * -0.22;
      const goldSide = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.9, 0.38), goldMat);
      goldSide.position.set(x + side * (w * 0.48), 1.95, 3.7);
      g.add(doorLeaf, goldSide);
    });
    g.add(goldTop);

    // Marble & Gold Stepped Sinhasan Pedestal inside Shrine
    const sinhasan = new THREE.Mesh(new THREE.BoxGeometry(w * 0.74, 0.95, 2.2), marbleMat);
    sinhasan.position.set(x, 0.47, -1.6);
    const throneTrim = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 0.22, 2.32), goldMat);
    throneTrim.position.set(x, 0.96, -1.6);
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(w * 0.66, 0.2, 1.75), velvetMat);
    cushion.position.set(x, 1.12, -1.6);

    // Ornate Golden Makar-Toran Canopy above Sinhasan
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.28, 1.9), goldMat);
    canopy.position.set(x, 3.45, -1.6);
    const domeTop = new THREE.Mesh(new THREE.ConeGeometry(w * 0.22, 0.65, 8), goldMat);
    domeTop.position.set(x, 3.9, -1.6);
    g.add(sinhasan, throneTrim, cushion, canopy, domeTop);

    if (center) {
      // Shri Swaminarayan Bhagwan (Right of center, crowned with Golden Mukut & Ashirvad)
      const bhagwan = createSacredMurti3D(0xfffbeb, 0xf59e0b, goldMat, true, true);
      bhagwan.position.set(0.65, 1.22, -1.55);
      bhagwan.scale.setScalar(1.06);

      // Aksharbrahma Gunatitanand Swami (Left of center, saffron robes, folded bhakti hands)
      const akshar = createSacredMurti3D(0xf97316, 0xea580c, goldMat, false, false);
      akshar.position.set(-0.75, 1.22, -1.55);
      g.add(bhagwan, akshar);

      // Warm Golden Sanctuary Light illuminating Bhagwan Swaminarayan inside!
      const sanctumLight = new THREE.PointLight(0xfde047, isEvening ? 46 : 26, 18, 1.4);
      sanctumLight.position.set(0, 3.1, 0.8);
      g.add(sanctumLight);
    } else if (x < 0) {
      // Left Shrine: Shri Ghanshyam Maharaj / Radha-Krishna Murti
      const leftMurti = createSacredMurti3D(0x1d4ed8, 0xfbbf24, goldMat, true, true);
      leftMurti.position.set(x, 1.22, -1.55);
      g.add(leftMurti);
    } else {
      // Right Shrine: Guru Parampara (Saffron-clad Swamishri Murtis)
      const guruMurti = createSacredMurti3D(0xf97316, 0xfbbf24, goldMat, false, true);
      guruMurti.position.set(x, 1.22, -1.55);
      g.add(guruMurti);
    }
  });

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
  const shrineGlow = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: 0x0284c7,
    emissiveIntensity: 0.95,
    roughness: 0.3,
  });

  const frame = new THREE.Mesh(new THREE.BoxGeometry(5.4, 3.6, 1.0), mandirShadeMat);
  frame.position.y = 1.8;
  const chamber = new THREE.Mesh(new THREE.BoxGeometry(4.0, 2.8, 1.15), shrineGlow);
  chamber.position.y = 1.5;
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.55, 10), marbleMat);
  pedestal.position.set(0, 0.35, 0.35);
  const nilkanth = createSacredMurti3D(0xfef3c7, 0xfbbf24, goldMat, false, true);
  nilkanth.position.set(0, 0.62, 0.35);
  nilkanth.scale.setScalar(0.88);

  const step1 = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.16, 0.6), marbleMat);
  step1.position.set(0, 0.08, 0.72);
  g.add(frame, chamber, pedestal, nilkanth, step1);
  return g;
}
