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

function createWheel3D(
  radius: number,
  brassMat: THREE.Material,
  ironMat: THREE.Material
): THREE.Group {
  const wheel = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.11, 8, 18), ironMat);
  tire.rotation.y = Math.PI / 2;
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.85, radius * 0.85, 0.12, 12), brassMat);
  rim.rotation.z = Math.PI / 2;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.28, radius * 0.28, 0.24, 10), brassMat);
  hub.rotation.z = Math.PI / 2;
  wheel.add(tire, rim, hub);
  return wheel;
}

function createCoach3D(
  bodyColor: number,
  brassMat: THREE.Material,
  ironMat: THREE.Material,
  windowGlowMat: THREE.Material,
  wheelsOut: THREE.Group[],
  flagsOut: THREE.Mesh[],
  withFlag = false
): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.45, metalness: 0.12 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.65 });

  // Chassis
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.3, 5.4), ironMat);
  chassis.position.y = 0.55;
  g.add(chassis);

  // Coach Body
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.85, 5.1), bodyMat);
  body.position.y = 1.6;
  g.add(body);

  // Gold Waistband Trim
  const trim = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.18, 5.14), brassMat);
  trim.position.y = 1.15;
  g.add(trim);

  // Clerestory Heritage Roof
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.32, 5.4), roofMat);
  roof.position.y = 2.66;
  const upperVent = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.28, 4.1), brassMat);
  upperVent.position.y = 2.94;
  g.add(roof, upperVent);

  // Glowing Illuminated Windows on Both Sides
  [-1.65, -0.55, 0.55, 1.65].forEach((wz) => {
    const win = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.72, 0.68), windowGlowMat);
    win.position.set(0, 1.82, wz);
    g.add(win);
  });

  // Marigold Garlands on Both Sides
  const matOrange = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 });
  const matYellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 });
  [-1.08, 1.08].forEach((sx) => {
    for (let i = 0; i < 7; i++) {
      const z = -1.9 + i * 0.63;
      const sag = Math.abs(Math.sin((i / 6) * Math.PI * 2)) * -0.15;
      const bead = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 8, 8),
        i % 2 === 0 ? matOrange : matYellow
      );
      bead.position.set(sx, 2.4 + sag, z);
      g.add(bead);
    }
  });

  if (withFlag) {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.04, 1.3, 6),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7 })
    );
    pole.position.set(0, 3.6, -1.8);
    const flag = new THREE.Mesh(
      new THREE.PlaneGeometry(0.9, 0.45),
      new THREE.MeshStandardMaterial({ color: 0xf97316, side: THREE.DoubleSide })
    );
    flag.position.set(0, 3.95, -2.25);
    flag.rotation.y = Math.PI / 2;
    g.add(pole, flag);
    flagsOut.push(flag);
  }

  // Wheels on Left & Right Bogies
  [-1.75, -0.9, 0.9, 1.75].forEach((wz) => {
    [-1.02, 1.02].forEach((wx) => {
      const w = createWheel3D(0.42, brassMat, ironMat);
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

  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.6, metalness: 0.55 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.28, metalness: 0.85 });
  const boilerMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.42, metalness: 0.35 });
  const cabMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.5 });
  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: isEvening ? 1.5 : 0.45,
    roughness: 0.3,
  });

  // 1. LOCOMOTIVE (+Z is forward nose!)
  const loco = new THREE.Group();
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.36, 6.2), ironMat);
  chassis.position.y = 0.62;
  loco.add(chassis);

  // Cowcatcher at Front (+Z)
  const cowcatcher = new THREE.Mesh(new THREE.ConeGeometry(1.1, 1.1, 4), brassMat);
  cowcatcher.rotation.x = Math.PI / 2;
  cowcatcher.rotation.z = Math.PI / 4;
  cowcatcher.position.set(0, 0.52, 3.5);
  loco.add(cowcatcher);

  // Driver Cab (-Z)
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.35, 2.0), cabMat);
  cab.position.set(0, 1.95, -1.9);
  const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.25, 2.35), brassMat);
  cabRoof.position.set(0, 3.22, -1.9);
  const cabWin = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.78, 1.05), windowGlowMat);
  cabWin.position.set(0, 2.35, -1.9);
  loco.add(cab, cabRoof, cabWin);

  // Cylindrical Boiler & Smokebox
  const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 2.9, 18), boilerMat);
  boiler.rotation.x = Math.PI / 2;
  boiler.position.set(0, 1.68, 0.55);
  const smokebox = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.1, 18), ironMat);
  smokebox.rotation.x = Math.PI / 2;
  smokebox.position.set(0, 1.68, 2.55);
  loco.add(boiler, smokebox);

  // Brass Boiler Bands
  [-0.3, 0.55, 1.45].forEach((bz) => {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.055, 8, 20), brassMat);
    band.position.set(0, 1.68, bz);
    loco.add(band);
  });

  // Steam Dome & Sand Dome
  const steamDome = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), brassMat);
  steamDome.position.set(0, 2.56, 0.3);
  const sandDome = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), brassMat);
  sandDome.position.set(0, 2.5, 1.35);
  loco.add(steamDome, sandDome);

  // Flared Smokestack
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.24, 1.25, 12), ironMat);
  stack.position.set(0, 2.95, 2.55);
  const stackRim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.16, 12), brassMat);
  stackRim.position.set(0, 3.55, 2.55);
  loco.add(stack, stackRim);

  const stackMarker = new THREE.Object3D();
  stackMarker.position.set(0, 3.68, 2.55);
  loco.add(stackMarker);

  // Arrival Brass Bell
  const bell = new THREE.Group();
  bell.position.set(0, 2.75, -0.5);
  const bellBody = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.38, 10), brassMat);
  bell.add(bellBody);
  loco.add(bell);

  // Front Headlight + Real 3D SpotLight
  const lampHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.36, 12), brassMat);
  lampHousing.rotation.x = Math.PI / 2;
  lampHousing.position.set(0, 2.05, 3.18);
  const lampLens = new THREE.Mesh(new THREE.CircleGeometry(0.22, 12), windowGlowMat);
  lampLens.position.set(0, 2.05, 3.37);
  loco.add(lampHousing, lampLens);

  const headlight = new THREE.SpotLight(0xfef08a, isEvening ? 115 : 22, 42, Math.PI * 0.24, 0.55, 1.2);
  headlight.position.set(0, 2.1, 3.35);
  const headlightTarget = new THREE.Object3D();
  headlightTarget.position.set(0, 0.3, 18);
  loco.add(headlight, headlightTarget);
  headlight.target = headlightTarget;

  // Saffron Flag on Cab
  const locoPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.045, 1.5, 6),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7 })
  );
  locoPole.position.set(0, 4.0, -2.5);
  const locoFlag = new THREE.Mesh(
    new THREE.PlaneGeometry(1.0, 0.5),
    new THREE.MeshStandardMaterial({ color: 0xf97316, side: THREE.DoubleSide })
  );
  locoFlag.position.set(0, 4.4, -3.0);
  locoFlag.rotation.y = Math.PI / 2;
  loco.add(locoPole, locoFlag);
  flags.push(locoFlag);

  // Drive Wheels & Piston Rods
  [-1.3, 0.15, 1.45].forEach((wz) => {
    [-1.08, 1.08].forEach((wx) => {
      const w = createWheel3D(0.56, brassMat, ironMat);
      w.position.set(wx, 0.56, wz);
      loco.add(w);
      wheels.push(w);
    });
  });
  [-1.2, 1.2].forEach((rx) => {
    const rod = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 3.0), brassMat);
    rod.position.set(rx, 0.56, 0.1);
    loco.add(rod);
    rods.push(rod);
  });

  // 2. TENDER CAR
  const tender = new THREE.Group();
  const tenderBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.95, 1.45, 3.2),
    new THREE.MeshStandardMaterial({ color: 0x881337, roughness: 0.45 })
  );
  tenderBody.position.y = 1.3;
  const tenderTrim = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.16, 3.24), brassMat);
  tenderTrim.position.y = 1.0;
  const coalMound = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.95, 1),
    new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.9 })
  );
  coalMound.scale.set(0.85, 0.48, 1.25);
  coalMound.position.y = 2.02;
  tender.add(tenderBody, tenderTrim, coalMound);
  [-0.9, 0.9].forEach((wz) => {
    [-1.0, 1.0].forEach((wx) => {
      const w = createWheel3D(0.42, brassMat, ironMat);
      w.position.set(wx, 0.42, wz);
      tender.add(w);
      wheels.push(w);
    });
  });

  // 3. TWO ORNATE HERITAGE COACHES
  const coach1 = createCoach3D(0xb45309, brassMat, ironMat, windowGlowMat, wheels, flags, true);
  const coach2 = createCoach3D(0x881337, brassMat, ironMat, windowGlowMat, wheels, flags, false);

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
