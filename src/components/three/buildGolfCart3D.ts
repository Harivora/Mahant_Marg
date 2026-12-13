import * as THREE from "three";
import { createDevoteeFigure3D } from "@/components/three/buildCampusDevotees3D";

/**
 * Swamishri's decorated electric golf car, modelled on the BAPS vicharan car:
 * white hatchback-nosed body, open sides, white canopy roof outlined with white & pink
 * flower garlands, marigold garland on the hood, pink mandala rosettes on the sides,
 * an orange cushioned raised seat at the back and a driver in white at the front.
 *
 * Life size (1 unit ≈ 1 m). Local +Z is forward, ground is y = 0.
 */

export interface CartEscort3D {
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  phase: number;
}

export interface BuiltGolfCart3D {
  root: THREE.Group;
  /** Rotate about local X to roll */
  wheels: THREE.Object3D[];
  escorts: CartEscort3D[];
  /** Swamishri's raised blessing arm, animated gently */
  blessingArm: THREE.Object3D;
  /** Emissive string-light material (evening glow) */
  lightMat: THREE.MeshStandardMaterial;
}

export const CART_LENGTH = 3.6;

function createMandalaTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const c = size / 2;
  ctx.clearRect(0, 0, size, size);

  const ring = (r: number, color: string) => {
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  };
  const petals = (count: number, inner: number, outer: number, width: number, color: string, rot = 0) => {
    ctx.fillStyle = color;
    for (let i = 0; i < count; i++) {
      const a = rot + (i / count) * Math.PI * 2;
      ctx.save();
      ctx.translate(c, c);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(inner, 0);
      ctx.quadraticCurveTo((inner + outer) / 2, width, outer, 0);
      ctx.quadraticCurveTo((inner + outer) / 2, -width, inner, 0);
      ctx.fill();
      ctx.restore();
    }
  };

  ring(62, "#9d174d");
  petals(16, 40, 62, 9, "#ec4899");
  ring(42, "#f9a8d4");
  petals(12, 22, 42, 8, "#a855f7", Math.PI / 12);
  ring(23, "#fdf2f8");
  petals(8, 8, 23, 5, "#db2777");
  ring(8, "#fbbf24");

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Side profile of the body in (z, y), extruded across the car's width. */
function createBodyGeometry(width: number): THREE.ExtrudeGeometry {
  const archR = 0.4;
  const wheelZ = 1.15;
  const sill = 0.3;
  const s = new THREE.Shape();
  s.moveTo(-1.74, sill + 0.04);
  s.lineTo(-wheelZ - archR, sill);
  s.absarc(-wheelZ, sill, archR, Math.PI, 0, true);
  s.lineTo(wheelZ - archR, sill);
  s.absarc(wheelZ, sill, archR, Math.PI, 0, true);
  s.lineTo(1.7, sill + 0.04);
  // rounded nose and bonnet
  s.quadraticCurveTo(1.84, 0.46, 1.79, 0.66);
  s.quadraticCurveTo(1.7, 0.84, 1.25, 0.93);
  s.lineTo(0.92, 0.98);
  // drop to the open cabin tub
  s.quadraticCurveTo(0.86, 0.8, 0.74, 0.78);
  s.lineTo(-1.42, 0.78);
  // rear deck
  s.quadraticCurveTo(-1.62, 0.8, -1.7, 0.9);
  s.quadraticCurveTo(-1.8, 0.7, -1.74, sill + 0.04);

  const depth = width - 0.12;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 4,
    curveSegments: 18,
  });
  // shape (x=z_car, y, extrude=z) -> car (x across, y, z forward)
  geo.rotateY(-Math.PI / 2);
  geo.translate(depth / 2, 0, 0);
  geo.computeVertexNormals();
  return geo;
}

function createWheel(tireMat: THREE.Material, rimMat: THREE.Material, hubMat: THREE.Material): THREE.Group {
  const wheel = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 24), tireMat);
  tire.rotation.z = Math.PI / 2;
  const sidewall = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.05, 8, 24), tireMat);
  sidewall.rotation.y = Math.PI / 2;
  wheel.add(tire, sidewall);
  for (const side of [-1, 1]) {
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.02, 20), rimMat);
    rim.rotation.z = Math.PI / 2;
    rim.position.x = side * 0.1;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 12), hubMat);
    hub.rotation.z = Math.PI / 2;
    hub.position.x = side * 0.112;
    wheel.add(rim, hub);
    for (let k = 0; k < 5; k++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.15, 0.035), hubMat);
      const a = (k / 5) * Math.PI * 2;
      spoke.position.set(side * 0.112, Math.cos(a) * 0.1, Math.sin(a) * 0.1);
      spoke.rotation.x = -a;
      wheel.add(spoke);
    }
  }
  return wheel;
}

function rodBetween(a: THREE.Vector3, b: THREE.Vector3, radius: number, mat: THREE.Material): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, dir.length(), 10), mat);
  rod.position.copy(a).addScaledVector(dir, 0.5);
  rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return rod;
}

/** Evenly spaced points along a polyline. */
function samplePolyline(points: THREE.Vector3[], spacing: number): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const n = Math.max(1, Math.round(a.distanceTo(b) / spacing));
    for (let k = 0; k < n; k++) out.push(new THREE.Vector3().lerpVectors(a, b, k / n));
  }
  out.push(points[points.length - 1].clone());
  return out;
}

export function buildGolfCart3D(isEvening: boolean): BuiltGolfCart3D {
  const root = new THREE.Group();
  const cart = new THREE.Group();
  root.add(cart);

  const W = 1.5;
  const halfW = W / 2;

  const paintMat = new THREE.MeshStandardMaterial({ color: 0xf7f7f5, roughness: 0.28, metalness: 0.15 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1f2329, roughness: 0.6, metalness: 0.2 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.18, metalness: 0.95 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xcfe8f5,
    roughness: 0.05,
    metalness: 0.1,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.1,
    metalness: 0.4,
    emissive: isEvening ? 0xfff4d6 : 0x000000,
    emissiveIntensity: isEvening ? 1.6 : 0,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.3,
    emissive: isEvening ? 0x991b1b : 0x000000,
    emissiveIntensity: isEvening ? 1.2 : 0,
  });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0xf3ead8, roughness: 0.75 });
  const saffronSeatMat = new THREE.MeshStandardMaterial({ color: 0xea6a0c, roughness: 0.62 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf5b82e, roughness: 0.3, metalness: 0.8 });
  const lightMat = new THREE.MeshStandardMaterial({
    color: 0xfff1c2,
    emissive: 0xffd27a,
    emissiveIntensity: isEvening ? 1.8 : 0.15,
    roughness: 0.4,
  });

  // ---- body
  const body = new THREE.Mesh(createBodyGeometry(W), paintMat);
  cart.add(body);

  // black sill strip and bumpers
  for (const side of [-1, 1]) {
    const sillStrip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.07, 1.42), trimMat);
    sillStrip.position.set(side * (halfW + 0.005), 0.36, 0);
    cart.add(sillStrip);
  }
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, 0.1, 0.1), trimMat);
  frontBumper.position.set(0, 0.36, 1.8);
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, 0.1, 0.1), trimMat);
  rearBumper.position.set(0, 0.37, -1.8);
  cart.add(frontBumper, rearBumper);

  // grille, badge, number plate
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.16, 0.05), trimMat);
  grille.position.set(0, 0.52, 1.82);
  grille.rotation.x = -0.25;
  const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 14), chromeMat);
  badge.rotation.x = Math.PI / 2 - 0.25;
  badge.position.set(0, 0.53, 1.85);
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.11, 0.02),
    new THREE.MeshStandardMaterial({ color: 0xfafafa, roughness: 0.5 })
  );
  plate.position.set(0, 0.41, 1.865);
  cart.add(grille, badge, plate);

  // swept headlights and tail lamps
  for (const side of [-1, 1]) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 10), headlightMat);
    lamp.scale.set(1.5, 0.55, 0.8);
    lamp.position.set(side * 0.5, 0.72, 1.66);
    lamp.rotation.y = side * 0.5;
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.03), tailMat);
    tail.position.set(side * 0.55, 0.72, -1.79);
    cart.add(lamp, tail);
  }

  // ---- wheels
  const wheels: THREE.Object3D[] = [];
  for (const z of [-1.15, 1.15]) {
    for (const side of [-1, 1]) {
      const wheel = createWheel(tireMat, chromeMat, trimMat);
      wheel.position.set(side * (halfW - 0.08), 0.3, z);
      cart.add(wheel);
      wheels.push(wheel);
    }
  }

  // ---- mandala rosettes on both sides
  const mandalaMat = new THREE.MeshStandardMaterial({
    map: createMandalaTexture(),
    transparent: true,
    roughness: 0.5,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const mandalaGeo = new THREE.CircleGeometry(0.17, 28);
  for (const side of [-1, 1]) {
    for (const z of [-0.32, 0.32]) {
      const m = new THREE.Mesh(mandalaGeo, mandalaMat);
      m.position.set(side * (halfW + 0.012), 0.55, z);
      m.rotation.y = side * (Math.PI / 2);
      cart.add(m);
    }
  }

  // ---- windscreen, pillars and canopy roof
  const roofY = 2.12;
  const wsBottom = new THREE.Vector3(0, 0.98, 0.92);
  const wsTop = new THREE.Vector3(0, roofY - 0.04, 0.76);
  const wsHeight = wsBottom.distanceTo(wsTop);
  const windscreen = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.16, wsHeight), glassMat);
  windscreen.position.copy(wsBottom).lerp(wsTop, 0.5);
  windscreen.rotation.x = -Math.atan2(wsTop.z - wsBottom.z, wsTop.y - wsBottom.y);
  cart.add(windscreen);

  const pillarR = 0.032;
  const rearPostZ = -1.5;
  for (const side of [-1, 1]) {
    const x = side * (halfW - 0.07);
    cart.add(
      rodBetween(new THREE.Vector3(x, 0.96, 0.9), new THREE.Vector3(x, roofY, 0.76), pillarR, paintMat),
      rodBetween(new THREE.Vector3(x, 0.86, rearPostZ), new THREE.Vector3(x, roofY, rearPostZ), pillarR, paintMat)
    );
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(W + 0.1, 0.07, 2.72), paintMat);
  roof.position.set(0, roofY + 0.035, -0.4);
  const roofLip = new THREE.Mesh(new THREE.BoxGeometry(W + 0.14, 0.035, 2.76), trimMat);
  roofLip.position.set(0, roofY - 0.005, -0.4);
  cart.add(roof, roofLip);

  // ---- seats
  const frontSeat = new THREE.Mesh(new THREE.BoxGeometry(W - 0.2, 0.14, 0.52), seatMat);
  frontSeat.position.set(0, 0.86, 0.22);
  const frontBack = new THREE.Mesh(new THREE.BoxGeometry(W - 0.2, 0.52, 0.1), seatMat);
  frontBack.position.set(0, 1.18, -0.06);
  frontBack.rotation.x = -0.1;
  cart.add(frontSeat, frontBack);

  // Swamishri's raised saffron gaddi at the back
  const gaddi = new THREE.Mesh(new THREE.BoxGeometry(W - 0.22, 0.2, 0.74), saffronSeatMat);
  gaddi.position.set(0, 0.9, -0.88);
  const gaddiBack = new THREE.Mesh(new THREE.BoxGeometry(W - 0.22, 0.72, 0.12), saffronSeatMat);
  gaddiBack.position.set(0, 1.36, -1.3);
  const gaddiTrim = new THREE.Mesh(new THREE.BoxGeometry(W - 0.2, 0.035, 0.76), goldMat);
  gaddiTrim.position.set(0, 1.005, -0.88);
  cart.add(gaddi, gaddiBack, gaddiTrim);
  for (const side of [-1, 1]) {
    const bolster = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.62, 14), saffronSeatMat);
    bolster.rotation.x = Math.PI / 2;
    bolster.position.set(side * (halfW - 0.24), 1.1, -0.88);
    cart.add(bolster);
  }

  // steering wheel (right-hand drive)
  const driverX = -0.36;
  const steering = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 8, 24), trimMat);
  steering.position.set(driverX, 1.22, 0.66);
  steering.rotation.x = -0.9;
  const column = rodBetween(new THREE.Vector3(driverX, 0.98, 0.84), new THREE.Vector3(driverX, 1.2, 0.67), 0.025, trimMat);
  cart.add(steering, column);

  // ---- people in the car
  const driver = createDevoteeFigure3D("man", "darshan-sitting", 4);
  driver.group.scale.setScalar(0.8);
  driver.group.position.set(driverX, 0.93, 0.24);
  driver.leftArm.rotation.set(-1.25, 0, -0.1);
  driver.rightArm.rotation.set(-1.25, 0, 0.1);
  driver.head.rotation.x = 0;
  driver.torso.rotation.x = 0;
  cart.add(driver.group);

  const swamishri = createDevoteeFigure3D("sant", "darshan-sitting", 0);
  swamishri.group.scale.setScalar(0.8);
  swamishri.group.position.set(0, 1.0, -0.86);
  swamishri.head.rotation.x = 0.05;
  swamishri.torso.rotation.x = 0;
  swamishri.leftArm.rotation.set(-0.7, 0, -0.25);
  swamishri.rightArm.rotation.set(-2.15, 0, 0.3);
  // marigold garland
  const garland = new THREE.Mesh(
    new THREE.TorusGeometry(0.2, 0.045, 8, 20),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.85 })
  );
  garland.position.set(0, 0.56, 0.05);
  garland.rotation.x = Math.PI / 2 - 0.35;
  swamishri.torso.add(garland);
  cart.add(swamishri.group);

  // ---- flower garlands outlining the canopy (white & pink), plus string lights
  const flowerPts: THREE.Vector3[] = [];
  for (const side of [-1, 1]) {
    const x = side * (halfW - 0.035);
    flowerPts.push(
      ...samplePolyline(
        [
          new THREE.Vector3(x, 0.98, 0.9),
          new THREE.Vector3(x, roofY - 0.06, 0.77),
          new THREE.Vector3(x, roofY - 0.06, rearPostZ),
          new THREE.Vector3(x, 0.88, rearPostZ),
        ],
        0.1
      )
    );
  }
  flowerPts.push(
    ...samplePolyline(
      [new THREE.Vector3(-halfW + 0.05, roofY - 0.06, 0.8), new THREE.Vector3(halfW - 0.05, roofY - 0.06, 0.8)],
      0.1
    )
  );
  const flowerGeo = new THREE.IcosahedronGeometry(0.06, 1);
  const flowerMat = new THREE.MeshStandardMaterial({ roughness: 0.85 });
  const flowers = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerPts.length);
  const tmp = new THREE.Object3D();
  const white = new THREE.Color(0xfdf8f3);
  const pink = new THREE.Color(0xf472b6);
  flowerPts.forEach((p, i) => {
    tmp.position.copy(p);
    tmp.updateMatrix();
    flowers.setMatrixAt(i, tmp.matrix);
    flowers.setColorAt(i, i % 3 === 0 ? pink : white);
  });
  cart.add(flowers);

  // fairy lights along the roof edge
  const bulbPts: THREE.Vector3[] = [];
  for (const side of [-1, 1]) {
    bulbPts.push(
      ...samplePolyline(
        [
          new THREE.Vector3(side * (halfW + 0.06), roofY + 0.0, 0.95),
          new THREE.Vector3(side * (halfW + 0.06), roofY + 0.0, -1.74),
        ],
        0.2
      )
    );
  }
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.025, 6, 6), lightMat, bulbPts.length);
  bulbPts.forEach((p, i) => {
    tmp.position.copy(p);
    tmp.updateMatrix();
    bulbs.setMatrixAt(i, tmp.matrix);
  });
  cart.add(bulbs);

  // marigold garland swag and red flowers on the bonnet
  const hoodY = (z: number) => (z <= 1.25 ? 0.93 + (1.25 - z) * 0.15 : 0.93 - (z - 1.25) * 0.42);
  const swagPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 22; i++) {
    const t = -1 + (i / 22) * 2;
    const z = 1.02 + 0.5 * (1 - t * t);
    swagPts.push(new THREE.Vector3(0.62 * t, hoodY(z) + 0.06, z));
  }
  const swag = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(0.07, 1),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.9 }),
    swagPts.length
  );
  swagPts.forEach((p, i) => {
    tmp.position.copy(p);
    tmp.updateMatrix();
    swag.setMatrixAt(i, tmp.matrix);
  });
  cart.add(swag);
  const redFlowerMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.85 });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.075, 1), redFlowerMat);
    const z = 1.2 + Math.sin(a) * 0.11;
    f.position.set(Math.cos(a) * 0.13, hoodY(z) + 0.07, z);
    cart.add(f);
  }

  cart.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  windscreen.castShadow = false;
  bulbs.castShadow = false;

  // ---- sants walking alongside
  const escorts: CartEscort3D[] = [];
  const escortSpots: Array<[number, number]> = [
    [1.32, -0.55],
    [-1.32, -0.55],
    [0, -2.75],
  ];
  escortSpots.forEach(([x, z], i) => {
    const rig = createDevoteeFigure3D("sant", "walk", 3 + i);
    rig.group.position.set(x, 0, z);
    rig.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = true;
    });
    root.add(rig.group);
    escorts.push({
      leftLeg: rig.leftLeg,
      rightLeg: rig.rightLeg,
      leftArm: rig.leftArm,
      rightArm: rig.rightArm,
      phase: i * 1.7,
    });
  });

  return { root, wheels, escorts, blessingArm: swamishri.rightArm, lightMat };
}
