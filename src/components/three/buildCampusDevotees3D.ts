import * as THREE from "three";

export type DevoteeRole = "man" | "woman" | "child" | "sant" | "student";
export type DevoteePose = "darshan-standing" | "darshan-sitting" | "walk";

export interface AnimatedWalker3D {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  start: THREE.Vector3;
  end: THREE.Vector3;
  speed: number;
  phase: number;
}

export interface AnimatedDarshan3D {
  head: THREE.Object3D;
  torso: THREE.Object3D;
  phase: number;
}

export interface DevoteeRig3D {
  group: THREE.Group;
  head: THREE.Object3D;
  torso: THREE.Object3D;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
}

const KURTA_COLORS = [0xf8fafc, 0xfef3c7, 0xe0f2fe, 0xfde68a, 0xf1f5f9, 0xffe4e6];
const SAREE_COLORS = [0xf97316, 0xec4899, 0xeab308, 0x10b981, 0xbe123c, 0xa855f7, 0xf59e0b];
const SKIN_TONES = [0xc68642, 0xb87338, 0xd49b5e, 0xa96934];

function pick<T>(arr: T[], idx: number): T {
  return arr[((idx % arr.length) + arr.length) % arr.length];
}

/** Builds a clean 3D human figure (Haribhakt, Sant, Student, or Child) */
export function createDevoteeFigure3D(
  role: DevoteeRole,
  pose: DevoteePose,
  seedIdx: number
): DevoteeRig3D {
  const group = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({
    color: pick(SKIN_TONES, seedIdx),
    roughness: 0.72,
  });

  const isSant = role === "sant";
  const isWoman = role === "woman";
  const isStudent = role === "student";
  const isChild = role === "child";

  const topColor = isSant
    ? 0xf97316
    : isWoman
    ? pick(SAREE_COLORS, seedIdx)
    : isStudent
    ? 0xffffff
    : pick(KURTA_COLORS, seedIdx);

  const bottomColor = isSant
    ? 0xea580c
    : isWoman
    ? topColor
    : isStudent
    ? 0x1e3a5f
    : 0xf8fafc;

  const topMat = new THREE.MeshStandardMaterial({ color: topColor, roughness: 0.75 });
  const bottomMat = new THREE.MeshStandardMaterial({ color: bottomColor, roughness: 0.8 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.85 });
  const tilakMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

  // Torso pivot sits cleanly on hips so bowing gently rotates upper body
  const torso = new THREE.Group();
  torso.position.set(0, pose === "darshan-sitting" ? 0.34 : 0.74, 0);

  const chestMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(isWoman ? 0.16 : 0.19, isWoman ? 0.19 : 0.17, 0.56, 8),
    topMat
  );
  chestMesh.position.y = 0.28;
  torso.add(chestMesh);

  if (isWoman || isSant) {
    // Draped saree pallu / saffron uttariya across shoulder
    const drape = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.38), topMat);
    drape.position.set(0.08, 0.27, 0);
    drape.rotation.z = -0.22;
    torso.add(drape);
  }

  // Head + Hair + Sacred BAPS Tilak-Chandlo accent
  const head = new THREE.Group();
  head.position.set(0, 0.68, 0);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.155, 10, 10), skinMat);
  head.add(skull);

  if (!isSant) {
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.162, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
      hairMat
    );
    hairCap.rotation.x = -0.22;
    head.add(hairCap);
    if (isWoman) {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), hairMat);
      bun.position.set(0, -0.02, -0.17);
      head.add(bun);
    }
  }

  const chandlo = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), tilakMat);
  chandlo.position.set(0, 0.03, 0.152);
  head.add(chandlo);
  torso.add(head);

  // Arms
  const buildArm = (side: -1 | 1) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.22, 0.5, 0);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.44, 6), topMat);
    sleeve.position.y = -0.2;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 6, 6), skinMat);
    hand.position.y = -0.44;
    armPivot.add(sleeve, hand);
    return armPivot;
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  if (pose === "darshan-standing" || pose === "darshan-sitting") {
    // Folded hands in Pranam / Namaste gesture facing Sanctum (+Z)
    leftArm.rotation.set(-0.95, 0, -0.42);
    rightArm.rotation.set(-0.95, 0, 0.42);
    head.rotation.x = 0.14;
    if (pose === "darshan-sitting") {
      torso.rotation.x = 0.12;
    }
  }
  torso.add(leftArm, rightArm);
  group.add(torso);

  // Legs (standing/walking vs seated cross-legged / kneeling on marble floor)
  const legGeo = new THREE.CylinderGeometry(0.072, 0.06, 0.72, 6);
  const leftLeg = new THREE.Mesh(legGeo, bottomMat);
  const rightLeg = new THREE.Mesh(legGeo, bottomMat);

  if (pose === "darshan-sitting") {
    leftLeg.rotation.set(Math.PI / 2 - 0.1, 0, 0.48);
    rightLeg.rotation.set(Math.PI / 2 - 0.1, 0, -0.48);
    leftLeg.position.set(-0.14, 0.14, 0.18);
    rightLeg.position.set(0.14, 0.14, 0.18);
    // Seated cushion / folded dhoti base
    const baseSkirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.34, 0.26, 8),
      bottomMat
    );
    baseSkirt.position.y = 0.14;
    group.add(baseSkirt);
  } else {
    leftLeg.position.set(-0.095, 0.36, 0);
    rightLeg.position.set(0.095, 0.36, 0);
    if (isWoman) {
      const sareeSkirt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.25, 0.72, 8),
        bottomMat
      );
      sareeSkirt.position.y = 0.37;
      group.add(sareeSkirt);
    }
  }
  group.add(leftLeg, rightLeg);

  const scale = isChild ? 0.68 : isWoman ? 0.94 : 1.0;
  group.scale.setScalar(scale);

  return { group, head, torso, leftLeg, rightLeg, leftArm, rightArm };
}

/**
 * Adds a stationary Haribhakt or Sant doing Darshan (standing namaste or seated dhyan)
 * inside any local parent building group (e.g. mandirGroup, ashramGroup, root).
 */
export function placeDarshanDevotee(
  parent: THREE.Group,
  darshans: AnimatedDarshan3D[],
  role: DevoteeRole,
  pose: "darshan-standing" | "darshan-sitting",
  x: number,
  y: number,
  z: number,
  rotY: number,
  seedIdx: number
): void {
  const rig = createDevoteeFigure3D(role, pose, seedIdx);
  rig.group.position.set(x, y, z);
  rig.group.rotation.y = rotY;
  rig.group.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });
  parent.add(rig.group);
  darshans.push({
    head: rig.head,
    torso: rig.torso,
    phase: seedIdx * 0.85,
  });
}

/**
 * Adds a gently walking Haribhakt, Sant, or Student patrolling cleanly along a safe path
 * inside a local parent group (strictly off tracks and clear of walls).
 */
export function placeWalkingDevotee(
  parent: THREE.Group,
  walkers: AnimatedWalker3D[],
  role: DevoteeRole,
  start: THREE.Vector3,
  end: THREE.Vector3,
  speed: number,
  seedIdx: number
): void {
  const rig = createDevoteeFigure3D(role, "walk", seedIdx);
  rig.group.position.copy(start);
  rig.group.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });
  parent.add(rig.group);
  walkers.push({
    group: rig.group,
    leftLeg: rig.leftLeg,
    rightLeg: rig.rightLeg,
    leftArm: rig.leftArm,
    rightArm: rig.rightArm,
    start,
    end,
    speed,
    phase: seedIdx * 1.13,
  });
}
