import * as THREE from "three";

export interface BuiltTrain3D {
  root: THREE.Group;
  loco: THREE.Group;
  tender: THREE.Group;
  coach1: THREE.Group;
  coach2: THREE.Group;
  wheels: THREE.Group[];
  rods: THREE.Mesh[];
  bell: THREE.Group;
  stackMarker: THREE.Object3D;
  headlight: THREE.SpotLight;
  headlightTarget: THREE.Object3D;
  flags: THREE.Mesh[];
}

function createTrainPlateTexture(text: string, bg: string, fg: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = "#fbbf24";
  ctx.lineWidth = 5;
  ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);
  ctx.fillStyle = fg;
  ctx.font = "bold 34px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** True Spoked Railway Wheel with Steel Flange, 8 Brass Spokes, Counterweight & Hubcap */
function createWheel3D(
  radius: number,
  brassMat: THREE.Material,
  ironMat: THREE.Material,
  withCounterweight = false
): THREE.Group {
  const wheel = new THREE.Group();

  // Outer flanged steel tire
  const tire = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.05, 0.085, 8, 22), ironMat);
  tire.rotation.y = Math.PI / 2;
  const innerRim = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.82, 0.035, 6, 20),
    brassMat
  );
  innerRim.rotation.y = Math.PI / 2;

  // 8 Crisp Radial Spokes
  for (let i = 0; i < 4; i++) {
    const spoke = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, radius * 1.62, 0.06),
      brassMat
    );
    spoke.rotation.x = (i * Math.PI) / 4;
    wheel.add(spoke);
  }

  // Optional Crescent Counterweight on Driving Wheels
  if (withCounterweight) {
    const weight = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.72, radius * 0.72, 0.08, 10, 1, false, 0, Math.PI * 0.75),
      ironMat
    );
    weight.rotation.z = Math.PI / 2;
    wheel.add(weight);
  }

  // Central Brass Axle Hubcap
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.24, radius * 0.24, 0.2, 12),
    brassMat
  );
  hub.rotation.z = Math.PI / 2;

  wheel.add(tire, innerRim, hub);
  return wheel;
}

/** Front/Rear Buffer Beam with Twin Spring Buffers & Central Coupling Hook */
function addBuffersAndCoupler(
  car: THREE.Group,
  zPos: number,
  dir: 1 | -1,
  brassMat: THREE.Material,
  ironMat: THREE.Material,
  crimsonMat: THREE.Material
): void {
  const beam = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.26, 0.18), crimsonMat);
  beam.position.set(0, 0.62, zPos);
  car.add(beam);

  [-0.68, 0.68].forEach((bx) => {
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.24, 8), ironMat);
    sleeve.rotation.x = Math.PI / 2;
    sleeve.position.set(bx, 0.62, zPos + dir * 0.14);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 10), brassMat);
    pad.rotation.x = Math.PI / 2;
    pad.position.set(bx, 0.62, zPos + dir * 0.27);
    car.add(sleeve, pad);
  });

  const drawbar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.42), ironMat);
  drawbar.position.set(0, 0.56, zPos + dir * 0.22);
  car.add(drawbar);
}

/** Continuous Curved Scalloped Marigold Garland Swag (No Floating Spheres!) */
function createCoachGarlands3D(
  sideX: number,
  length: number,
  yTop: number
): THREE.Group {
  const g = new THREE.Group();
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });
  const swags = 3;
  const span = length / swags;

  for (let s = 0; s < swags; s++) {
    const z0 = -length / 2 + s * span;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const z = z0 + t * span;
      const sag = Math.sin(t * Math.PI) * -0.28;
      pts.push(new THREE.Vector3(sideX, yTop + sag, z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const garland = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.085, 6, false), orangeMat);
    g.add(garland);

    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.1, 7, 7), yellowMat);
    drop.position.set(sideX, yTop - 0.34, z0 + span / 2);
    g.add(drop);
  }
  return g;
}

function createCoach3D(
  bodyColor: number,
  brassMat: THREE.Material,
  ironMat: THREE.Material,
  crimsonMat: THREE.Material,
  windowGlowMat: THREE.Material,
  wheelsOut: THREE.Group[],
  flagsOut: THREE.Mesh[],
  isTailCoach = false
): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.42, metalness: 0.14 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.62 });
  const woodTrimMat = new THREE.MeshStandardMaterial({ color: 0x5c2d16, roughness: 0.55 });

  // Steel Underframe Chassis + Twin Side Boarding Steps
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.28, 5.45), ironMat);
  chassis.position.y = 0.56;
  g.add(chassis);
  [-1.12, 1.12].forEach((sx) => {
    [-1.95, 1.95].forEach((sz) => {
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.72), brassMat);
      step.position.set(sx, 0.48, sz);
      g.add(step);
    });
  });

  // Front & Rear Buffers + Accordion Gangway Bellows
  addBuffersAndCoupler(g, 2.74, 1, brassMat, ironMat, crimsonMat);
  const frontBellow = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.85, 0.26), ironMat);
  frontBellow.position.set(0, 1.65, 2.72);
  g.add(frontBellow);

  if (!isTailCoach) {
    addBuffersAndCoupler(g, -2.74, -1, brassMat, ironMat, crimsonMat);
    const rearBellow = frontBellow.clone();
    rearBellow.position.z = -2.72;
    g.add(rearBellow);
  } else {
    addBuffersAndCoupler(g, -2.74, -1, brassMat, ironMat, crimsonMat);
  }

  // Main Coach Body (slightly shortened on rear if tail observation balcony exists)
  const bodyLen = isTailCoach ? 4.45 : 5.15;
  const bodyZOffset = isTailCoach ? 0.35 : 0;
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.08, 1.9, bodyLen), bodyMat);
  body.position.set(0, 1.65, bodyZOffset);
  g.add(body);

  // Brass Gold Waistband + Lower Ivory Pinstripe + Side Nameplate
  const trim = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.16, bodyLen + 0.04), brassMat);
  trim.position.set(0, 1.15, bodyZOffset);
  const pin = new THREE.Mesh(
    new THREE.BoxGeometry(2.13, 0.06, bodyLen + 0.03),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7 })
  );
  pin.position.set(0, 0.85, bodyZOffset);
  g.add(trim, pin);

  const plateTex = createTrainPlateTexture("બી.એ.પી.એસ. ઉત્સવ એક્સપ્રેસ", "#6d1720", "#fde68a");
  [-1.06, 1.06].forEach((px) => {
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(2.5, 0.42),
      new THREE.MeshBasicMaterial({ map: plateTex })
    );
    plate.position.set(px, 1.15, bodyZOffset);
    plate.rotation.y = px > 0 ? Math.PI / 2 : -Math.PI / 2;
    g.add(plate);
  });

  // Clerestory Heritage Roof + Ventilator Cupolas
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.28, 5.45), roofMat);
  roof.position.y = 2.72;
  const upperVent = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.26, bodyLen * 0.78), bodyMat);
  upperVent.position.set(0, 2.98, bodyZOffset);
  const ventTrim = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.08, bodyLen * 0.82), brassMat);
  ventTrim.position.set(0, 3.12, bodyZOffset);
  g.add(roof, upperVent, ventTrim);

  // Brass-Framed Illuminated Passenger Windows + Devotee Silhouettes
  const windowZs = isTailCoach ? [-1.15, -0.1, 0.95, 1.95] : [-1.7, -0.6, 0.6, 1.7];
  const silhouetteMat = new THREE.MeshStandardMaterial({ color: 0x3b1814, roughness: 0.8 });
  windowZs.forEach((wz, idx) => {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.13, 0.84, 0.76), brassMat);
    frame.position.set(0, 1.88, wz);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.7, 0.62), windowGlowMat);
    pane.position.set(0, 1.88, wz);
    g.add(frame, pane);

    // Subtle seated Haribhakt silhouette visible inside illuminated window
    if (idx % 2 === 0) {
      const fig = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), silhouetteMat);
      fig.position.set(0.6, 1.82, wz);
      g.add(fig);
    }
  });

  // End Boarding Doors + Brass Vertical Grab Rails + Roof Gold Finials
  [-2.38, 2.38].forEach((dz) => {
    if (isTailCoach && dz < 0) return;
    const door = new THREE.Mesh(new THREE.BoxGeometry(2.12, 1.55, 0.45), woodTrimMat);
    door.position.set(0, 1.52, dz);
    g.add(door);
    [-1.08, 1.08].forEach((sx) => {
      const grab = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1.1, 6), brassMat);
      grab.position.set(sx, 1.52, dz + (dz > 0 ? -0.25 : 0.25));
      g.add(grab);
    });
  });
  [-bodyLen * 0.34, 0, bodyLen * 0.34].forEach((fz) => {
    const fin = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), brassMat);
    fin.position.set(0, 3.22, fz + bodyZOffset);
    g.add(fin);
  });

  // Continuous Swooping Festive Marigold Garlands on Both Sides
  g.add(createCoachGarlands3D(-1.14, 4.9, 2.58));
  g.add(createCoachGarlands3D(1.14, 4.9, 2.58));

  // Royal Tail Observation Balcony Deck + Brass Railing + Ruby Tail Lanterns + Saffron Dhwaj on Coach 2
  if (isTailCoach) {
    const backRail = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.1, 0.08), brassMat);
    backRail.position.set(0, 1.48, -2.62);
    [-0.98, 0, 0.98].forEach((px) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.82, 6), brassMat);
      post.position.set(px, 1.1, -2.62);
      g.add(post);
    });
    const leftRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.72), brassMat);
    leftRail.position.set(-0.98, 1.48, -2.26);
    const rightRail = leftRail.clone();
    rightRail.position.x = 0.98;
    g.add(backRail, leftRail, rightRail);

    // Twin Glowing Ruby Tail Marker Lanterns
    const rubyMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    [-0.86, 0.86].forEach((lx) => {
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.18), brassMat);
      housing.position.set(lx, 2.55, -2.65);
      const lens = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), rubyMat);
      lens.position.set(lx, 2.55, -2.74);
      g.add(housing, lens);
    });

    // Saffron Utsav Dhwaj Flag on Tail Roof
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.045, 1.45, 6),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7 })
    );
    pole.position.set(0, 3.45, -2.4);
    const flag = new THREE.Mesh(
      new THREE.PlaneGeometry(1.05, 0.52),
      new THREE.MeshStandardMaterial({ color: 0xf97316, side: THREE.DoubleSide })
    );
    flag.position.set(0, 3.85, -2.92);
    flag.rotation.y = Math.PI / 2;
    g.add(pole, flag);
    flagsOut.push(flag);
  }

  // Spoked Twin-Axle Bogie Trucks on Both Ends
  [-1.85, -1.0, 1.0, 1.85].forEach((wz) => {
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.04, 8), ironMat);
    axle.rotation.z = Math.PI / 2;
    axle.position.set(0, 0.42, wz);
    g.add(axle);

    [-1.02, 1.02].forEach((wx) => {
      const w = createWheel3D(0.42, brassMat, ironMat, false);
      w.position.set(wx, 0.42, wz);
      g.add(w);
      wheelsOut.push(w);
    });
  });

  return g;
}

export function buildHeritageTrain3D(isEvening: boolean): BuiltTrain3D {
  const root = new THREE.Group();
  const wheels: THREE.Group[] = [];
  const rods: THREE.Mesh[] = [];
  const flags: THREE.Mesh[] = [];

  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.55, metalness: 0.6 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.86 });
  const boilerMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.4, metalness: 0.36 });
  const cabMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.48 });
  const crimsonMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.45 });
  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: isEvening ? 1.5 : 0.45,
    roughness: 0.3,
  });

  // 1. HERITAGE STEAM LOCOMOTIVE (+Z is forward nose!)
  const loco = new THREE.Group();
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.34, 6.25), ironMat);
  chassis.position.y = 0.62;
  loco.add(chassis);

  // Side Running Boards (Catwalk Ledges) + Vertical Steps + Brass Side Handrails
  [-1.18, 1.18].forEach((rx) => {
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 5.2), crimsonMat);
    board.position.set(rx, 1.05, 0.45);
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 3.9, 6), brassMat);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(rx * 0.9, 2.08, 1.0);
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.65), brassMat);
    step.position.set(rx * 0.96, 0.48, -2.55);
    loco.add(board, rail, step);
  });

  // Front Crimson Buffer Beam + Twin Spring Buffers + Ribbed Slatted Cowcatcher
  addBuffersAndCoupler(loco, 3.12, 1, brassMat, ironMat, crimsonMat);
  addBuffersAndCoupler(loco, -3.14, -1, brassMat, ironMat, crimsonMat);

  const cowFrame = new THREE.Group();
  cowFrame.position.set(0, 0.48, 3.32);
  for (let i = -3; i <= 3; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.56, 0.1), brassMat);
    slat.position.set(i * 0.25, 0, 0.24 - Math.abs(i) * 0.07);
    slat.rotation.x = -0.58;
    cowFrame.add(slat);
  }
  const cowBar = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.14), crimsonMat);
  cowBar.position.set(0, -0.18, 0.15);
  cowFrame.add(cowBar);
  loco.add(cowFrame);

  // Twin Horizontal Steam Cylinders (Piston Housing right ahead of Drive Wheels!)
  [-1.24, 1.24].forEach((cx) => {
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.95, 12), ironMat);
    cyl.rotation.x = Math.PI / 2;
    cyl.position.set(cx, 0.72, 2.28);
    const cylCapF = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.08, 12), brassMat);
    cylCapF.rotation.x = Math.PI / 2;
    cylCapF.position.set(cx, 0.72, 2.76);
    const valveChest = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.28, 0.75), brassMat);
    valveChest.position.set(cx * 0.95, 1.05, 2.28);
    loco.add(cyl, cylCapF, valveChest);
  });

  // Ornate Open-Window Driver Cab + Sanchalak Driver Silhouette + Curved Roof
  const cabLower = new THREE.Mesh(new THREE.BoxGeometry(2.14, 1.12, 2.05), cabMat);
  cabLower.position.set(0, 1.38, -1.92);
  const cabUpperGlow = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.95, 1.85), windowGlowMat);
  cabUpperGlow.position.set(0, 2.4, -1.92);
  // Four Corner Brass/Teak Cab Pillars + Arched Cab Roof
  [
    [-1.0, -2.86],
    [1.0, -2.86],
    [-1.0, -0.96],
    [1.0, -0.96],
  ].forEach(([px, pz]) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.32, 0.2), cabMat);
    pillar.position.set(px, 2.52, pz);
    loco.add(pillar);
  });
  const cabFrontWall = new THREE.Mesh(new THREE.BoxGeometry(2.14, 1.28, 0.22), cabMat);
  cabFrontWall.position.set(0, 2.52, -0.96);
  const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.22, 2.42), brassMat);
  cabRoof.position.set(0, 3.24, -1.92);
  const locoPlateTex = createTrainPlateTexture("ઉત્સવ એક્સપ્રેસ", "#7f1d1d", "#fef3c7");
  [-1.08, 1.08].forEach((px) => {
    const np = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 0.34),
      new THREE.MeshBasicMaterial({ map: locoPlateTex })
    );
    np.position.set(px, 1.45, -1.92);
    np.rotation.y = px > 0 ? Math.PI / 2 : -Math.PI / 2;
    loco.add(np);
  });

  // Subtle Driver Figure inside Open Cab
  const driverTorso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.18, 0.52, 8),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc })
  );
  driverTorso.position.set(-0.45, 2.15, -1.85);
  const driverHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xc68642 })
  );
  driverHead.position.set(-0.45, 2.52, -1.85);
  loco.add(cabLower, cabUpperGlow, cabFrontWall, cabRoof, driverTorso, driverHead);

  // Cylindrical Boiler, Smokebox Door & Fluted Brass Bands
  const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 2.95, 20), boilerMat);
  boiler.rotation.x = Math.PI / 2;
  boiler.position.set(0, 1.72, 0.55);
  const smokebox = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.12, 20), ironMat);
  smokebox.rotation.x = Math.PI / 2;
  smokebox.position.set(0, 1.72, 2.55);
  const smokeboxDoor = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.82, 0.14, 18), ironMat);
  smokeboxDoor.rotation.x = Math.PI / 2;
  smokeboxDoor.position.set(0, 1.72, 3.12);
  const dartHandle = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.07, 0.08), brassMat);
  dartHandle.position.set(0, 1.72, 3.21);
  loco.add(boiler, smokebox, smokeboxDoor, dartHandle);

  [-0.35, 0.55, 1.48].forEach((bz) => {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.055, 8, 22), brassMat);
    band.position.set(0, 1.72, bz);
    loco.add(band);
  });

  // Steam Dome, Brass Whistle, Sand Dome & Flared Smokestack
  const steamDome = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), brassMat);
  steamDome.position.set(0, 2.6, 0.35);
  const sandDome = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 8), brassMat);
  sandDome.position.set(0, 2.54, 1.38);
  const whistle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.42, 8), brassMat);
  whistle.position.set(0.28, 2.75, -0.5);
  loco.add(steamDome, sandDome, whistle);

  const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.24, 1.28, 14), ironMat);
  stack.position.set(0, 3.0, 2.55);
  const stackRim = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.36, 0.18, 14), brassMat);
  stackRim.position.set(0, 3.62, 2.55);
  loco.add(stack, stackRim);

  const stackMarker = new THREE.Object3D();
  stackMarker.position.set(0, 3.74, 2.55);
  loco.add(stackMarker);

  // Arrival Brass Bell in Frame
  const bell = new THREE.Group();
  bell.position.set(0, 2.82, -0.45);
  const bellBody = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.38, 12), brassMat);
  bell.add(bellBody);
  loco.add(bell);

  // Front Brass Headlight + SpotLight
  const lampHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.36, 12), brassMat);
  lampHousing.rotation.x = Math.PI / 2;
  lampHousing.position.set(0, 2.38, 3.15);
  const lampLens = new THREE.Mesh(new THREE.CircleGeometry(0.22, 12), windowGlowMat);
  lampLens.position.set(0, 2.38, 3.34);
  loco.add(lampHousing, lampLens);

  const headlight = new THREE.SpotLight(0xfef08a, isEvening ? 120 : 24, 46, Math.PI * 0.24, 0.55, 1.2);
  headlight.position.set(0, 2.38, 3.32);
  const headlightTarget = new THREE.Object3D();
  headlightTarget.position.set(0, 0.3, 18);
  loco.add(headlight, headlightTarget);
  headlight.target = headlightTarget;

  // Saffron Flag on Cab + Pair of Festive Front Mini-Flags on Smokebox!
  const locoPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.045, 1.5, 6),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7 })
  );
  locoPole.position.set(0, 4.02, -2.5);
  const locoFlag = new THREE.Mesh(
    new THREE.PlaneGeometry(1.05, 0.52),
    new THREE.MeshStandardMaterial({ color: 0xf97316, side: THREE.DoubleSide })
  );
  locoFlag.position.set(0, 4.42, -3.02);
  locoFlag.rotation.y = Math.PI / 2;
  loco.add(locoPole, locoFlag);
  flags.push(locoFlag);

  [-0.95, 0.95].forEach((fx) => {
    const mp = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.85, 6), brassMat);
    mp.position.set(fx, 1.45, 2.95);
    const mf = new THREE.Mesh(
      new THREE.PlaneGeometry(0.48, 0.26),
      new THREE.MeshStandardMaterial({ color: 0xf97316, side: THREE.DoubleSide })
    );
    mf.position.set(fx, 1.72, 2.71);
    mf.rotation.y = Math.PI / 2;
    loco.add(mp, mf);
    flags.push(mf);
  });

  // Spoked Front Leading Pony Truck (z = +2.4) + 3 Pairs of Spoked Drive Wheels + Piston Rods!
  [-1.02, 1.02].forEach((wx) => {
    const pw = createWheel3D(0.38, brassMat, ironMat, false);
    pw.position.set(wx, 0.38, 2.42);
    loco.add(pw);
    wheels.push(pw);
  });

  [-1.35, 0.05, 1.38].forEach((wz) => {
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.18, 8), ironMat);
    axle.rotation.z = Math.PI / 2;
    axle.position.set(0, 0.56, wz);
    loco.add(axle);

    [-1.08, 1.08].forEach((wx) => {
      const w = createWheel3D(0.56, brassMat, ironMat, true);
      w.position.set(wx, 0.56, wz);
      loco.add(w);
      wheels.push(w);
    });
  });

  // Brass Boiler Steam Pipes, Crosshead Slide Bars & Front Smokebox Festive Marigold Garland
  [-0.95, 0.95].forEach((px) => {
    const steamPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.9, 8), brassMat);
    steamPipe.rotation.x = Math.PI / 2;
    steamPipe.position.set(px, 1.4, 0.95);
    const slideBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.95), ironMat);
    slideBar.position.set(px * 1.24, 0.86, 1.55);
    loco.add(steamPipe, slideBar);
  });
  const frontPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10 - 0.5;
    frontPts.push(new THREE.Vector3(t * 1.75, 1.12 - Math.cos(t * Math.PI) * 0.32, 3.28));
  }
  const frontToran = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(frontPts), 14, 0.085, 6, false),
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 })
  );
  loco.add(frontToran);

  [-1.22, 1.22].forEach((rx) => {
    const rod = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 3.25), brassMat);
    rod.position.set(rx, 0.56, 0.22);
    loco.add(rod);
    rods.push(rod);
  });

  // 2. ROYAL TENDER CAR (Coal Bunker + Side Ladder + Brass Coping + Buffers)
  const tender = new THREE.Group();
  const tenderChassis = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.26, 3.35), ironMat);
  tenderChassis.position.y = 0.55;
  const tenderBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.98, 1.4, 3.15),
    crimsonMat
  );
  tenderBody.position.y = 1.36;
  const tenderTopRim = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 3.26), brassMat);
  tenderTopRim.position.y = 2.08;
  const tenderTrim = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.14, 3.2), brassMat);
  tenderTrim.position.y = 1.05;
  const coalMound = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.92, 1),
    new THREE.MeshStandardMaterial({ color: 0x262220, roughness: 0.92 })
  );
  coalMound.scale.set(0.84, 0.44, 1.18);
  coalMound.position.set(0, 2.08, 0.15);
  const waterHatch = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.18, 10), brassMat);
  waterHatch.position.set(0, 2.15, -1.2);
  tender.add(tenderChassis, tenderBody, tenderTopRim, tenderTrim, coalMound, waterHatch);
  addBuffersAndCoupler(tender, 1.68, 1, brassMat, ironMat, crimsonMat);
  addBuffersAndCoupler(tender, -1.68, -1, brassMat, ironMat, crimsonMat);

  [-0.92, 0.92].forEach((wz) => {
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.02, 8), ironMat);
    axle.rotation.z = Math.PI / 2;
    axle.position.set(0, 0.42, wz);
    tender.add(axle);

    [-1.0, 1.0].forEach((wx) => {
      const w = createWheel3D(0.42, brassMat, ironMat, false);
      w.position.set(wx, 0.42, wz);
      tender.add(w);
      wheels.push(w);
    });
  });

  // 3. TWO ORNATE HERITAGE Utsav COACHES
  const coach1 = createCoach3D(0xb45309, brassMat, ironMat, crimsonMat, windowGlowMat, wheels, flags, false);
  const coach2 = createCoach3D(0x881337, brassMat, ironMat, crimsonMat, windowGlowMat, wheels, flags, true);

  [loco, tender, coach1, coach2].forEach((car) => {
    car.traverse((c) => {
      if (c instanceof THREE.Mesh) {
        c.castShadow = true;
        c.receiveShadow = true;
      }
    });
    root.add(car);
  });

  return {
    root,
    loco,
    tender,
    coach1,
    coach2,
    wheels,
    rods,
    bell,
    stackMarker,
    headlight,
    headlightTarget,
    flags,
  };
}

export function createSmokeSpriteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
  grad.addColorStop(0, "rgba(255, 252, 245, 0.95)");
  grad.addColorStop(0.45, "rgba(235, 238, 244, 0.58)");
  grad.addColorStop(1, "rgba(220, 226, 235, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
