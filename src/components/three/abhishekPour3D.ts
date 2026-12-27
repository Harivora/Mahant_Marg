import * as THREE from "three";
import { mergeTinted, tinted } from "./batch3D";
import type { DevoteeRig3D } from "./buildCampusDevotees3D";

/*
 * Abhishek with a brass kalash: two hands wrapped round it, arms that follow it, and water that leaves its lip
 * and falls as real water does. The kalash turns about the line between the palms, so the grip never slips.
 */
const UPPER = 0.3;
const FORE = 0.25;
const GRAVITY = 9.8;
const ROUND = 14; // seconds from one pouring to the next
const TILT = 1.34;
const LIP = new THREE.Vector3(0, 0.085, 0.056);
const FALL = 14; // rings along the stream
const SIDES = 6;
const DROPS = 7;

/** The kalash with its middle at the origin: 14 cm wide, full to the neck. */
const kalash = () => {
  const outline: Array<[number, number, number]> = [
    [0.001, -0.055, 0xb9822f], [0.036, -0.054, 0xb9822f], [0.038, -0.046, 0xd9a441], [0.056, -0.03, 0xe2b04e], [0.069, -0.006, 0xf0c765], [0.069, 0.012, 0xf0c765], [0.06, 0.034, 0xe2b04e],
    [0.043, 0.05, 0xc99238], [0.041, 0.062, 0xf0c765], [0.046, 0.075, 0xf0c765], [0.058, 0.084, 0xffdf8c], [0.056, 0.088, 0xffdf8c], [0.045, 0.078, 0xa87428], [0.04, 0.068, 0x9cc3d2], [0.001, 0.068, 0xb5d8e4],
  ];
  const geo = new THREE.LatheGeometry(outline.map(([r, y]) => new THREE.Vector2(r, y)), 28);
  const color = new Float32Array(geo.getAttribute("position").count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < color.length / 3; i++) c.setHex(outline[i % outline.length][2]).toArray(color, i * 3);
  geo.setAttribute("color", new THREE.BufferAttribute(color, 3));
  return geo;
};

/** Both hands round the belly of the kalash: fingers in front, thumbs over the shoulder. */
function graspingHands(skin: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const nail = new THREE.Color(skin).lerp(new THREE.Color(0xffd9cc), 0.45).getHex();
  for (const s of [-1, 1]) {
    // A point on the kalash's side, `a` round from the palm towards the front
    const at = (a: number, r: number, y: number) => new THREE.Vector3(s * Math.cos(a) * r, y, Math.sin(a) * r);
    const limb = (points: THREE.Vector3[], r: number, tip: number) => {
      const curve = new THREE.CatmullRomCurve3(points);
      const tube = new THREE.TubeGeometry(curve, 8, r, 7);
      const p = tube.getAttribute("position");
      const mid = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) {
        const t = Math.floor(i / 8) / 8;
        curve.getPointAt(t, mid);
        const k = 1 - (1 - tip) * t;
        p.setXYZ(i, mid.x + (p.getX(i) - mid.x) * k, mid.y + (p.getY(i) - mid.y) * k, mid.z + (p.getZ(i) - mid.z) * k);
      }
      const end = points[points.length - 1];
      parts.push(tinted(tube, skin), tinted(new THREE.SphereGeometry(r * tip, 7, 5).translate(end.x, end.y, end.z), skin));
      return end;
    };
    [0.031, 0.0125, -0.006, -0.0235].forEach((y, i) => {
      const reach = [0.92, 1.06, 1, 0.8][i];
      const r = [0.071, 0.078, 0.078, 0.07][i];
      const end = limb([at(-0.3, r + 0.004, y * 0.9), at(0.1, r + 0.004, y), at(reach * 0.55, r + 0.001, y), at(reach, r - 0.001, y)], 0.0088, 0.82);
      parts.push(tinted(new THREE.SphereGeometry(1, 6, 4).scale(0.0055, 0.0048, 0.0028).rotateY(s * (Math.PI / 2 - reach)).translate(end.x + s * Math.cos(reach) * 0.0056, y, end.z + Math.sin(reach) * 0.0056), nail));
    });
    limb([at(-0.85, 0.079, 0.012), at(-0.5, 0.079, 0.034), at(-0.12, 0.067, 0.05), at(0.16, 0.057, 0.056)], 0.0105, 0.82);
    // Palm, heel of the hand and wrist
    parts.push(
      tinted(new THREE.SphereGeometry(1, 12, 9).scale(0.0145, 0.037, 0.042).rotateY(s * 0.42).translate(s * 0.079, 0.003, -0.034), skin),
      tinted(new THREE.SphereGeometry(1, 10, 8).scale(0.024, 0.029, 0.03).translate(s * 0.07, 0, -0.075), skin)
    );
  }
  return mergeTinted(parts);
}

const DOWN = new THREE.Vector3(0, -1, 0);
const _to = new THREE.Vector3();
const _bend = new THREE.Vector3();
const _elbow = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _m = new THREE.Matrix4();

/** Bends one arm so that its wrist comes to `wrist` (in the body's own space), elbow low and a little outward. */
function reach(shoulder: THREE.Object3D, elbow: THREE.Object3D, wrist: THREE.Vector3, side: number) {
  _to.subVectors(wrist, shoulder.position);
  const d = Math.min(_to.length(), (UPPER + FORE) * 0.995);
  _to.normalize();
  const along = (UPPER * UPPER - FORE * FORE + d * d) / (2 * d);
  const off = Math.sqrt(Math.max(0, UPPER * UPPER - along * along));
  _bend.set(side * 0.42, -1, -0.25).addScaledVector(_to, -_bend.dot(_to)).normalize();
  _elbow.copy(_to).multiplyScalar(along).addScaledVector(_bend, off);
  shoulder.quaternion.setFromUnitVectors(DOWN, _bend.copy(_elbow).normalize());
  _to.multiplyScalar(d).sub(_elbow).normalize().applyQuaternion(_q.copy(shoulder.quaternion).invert());
  elbow.quaternion.setFromUnitVectors(DOWN, _to);
}

export interface Pourer3D {
  move: (tSec: number) => void;
}

/**
 * Gives a devotee (pose "abhishek") the kalash. `surface` is the height of the water in the bowl; `phase` shifts
 * the moment of pouring, so that one follows another.
 */
export function createPourer3D(rig: DevoteeRig3D, o: { surface: number; phase: number; light: boolean }): Pourer3D {
  const figure = rig.group;
  const pot = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.26, emissive: 0x5a3a10, emissiveIntensity: 0.45 });
  pot.add(new THREE.Mesh(kalash(), brass), new THREE.Mesh(graspingHands(rig.skin), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 })));
  figure.add(pot);

  // The stream is shaped afresh for every picture
  const water = new THREE.MeshStandardMaterial({ color: 0xe4f5ff, transparent: true, opacity: 0.66, roughness: 0.04, metalness: 0.1, emissive: 0xa9d3e6, emissiveIntensity: 0.42, depthWrite: false });
  const place = new THREE.BufferAttribute(new Float32Array((FALL + 1) * SIDES * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const facing = new THREE.BufferAttribute(new Float32Array((FALL + 1) * SIDES * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const index: number[] = [];
  for (let i = 0; i < FALL; i++) for (let k = 0; k < SIDES; k++) {
    const [a, b] = [i * SIDES + k, i * SIDES + ((k + 1) % SIDES)];
    index.push(a, b, a + SIDES, b, b + SIDES, a + SIDES);
  }
  const shape = new THREE.BufferGeometry().setAttribute("position", place).setAttribute("normal", facing).setIndex(index);
  const stream = new THREE.Mesh(shape, water);
  stream.frustumCulled = false;
  stream.renderOrder = 4;
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0052, 6, 5), water, o.light ? 4 : DROPS);
  drops.frustumCulled = false;
  drops.renderOrder = 4;
  const rings = [0, 1, 2].map(() => {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }));
    ring.renderOrder = 3;
    return ring;
  });
  const wet = new THREE.Group();
  wet.add(stream, drops, ...rings);
  figure.add(wet);

  const lip = new THREE.Vector3();
  const wrist = new THREE.Vector3();
  const floor = o.surface / figure.scale.y;
  const ease = THREE.MathUtils.smootherstep;
  return {
    move: (tSec) => {
      const t = (((tSec + o.phase) % ROUND) + ROUND) % ROUND;
      // Held before the heart, out over the bowl, tipped slowly, then back with a bow
      const out = ease(t, 0.4, 2) - ease(t, 9.4, 11);
      const tip = ease(t, 1.7, 3.3) - ease(t, 8.2, 9.5);
      const bow = ease(t, 11, 11.9) - ease(t, 12.8, 13.8);
      rig.torso.rotation.x = 0.03 + out * 0.07 + bow * 0.1;
      rig.head.rotation.x = 0.12 + out * 0.12 + bow * 0.2;
      pot.position.set(0, 1.16 + out * 0.09 - bow * 0.02, 0.33 + out * 0.15);
      pot.rotation.x = tip * TILT;
      pot.updateMatrix();
      rig.torso.updateMatrix();
      _m.copy(rig.torso.matrix).invert();
      for (const [arm, elbow, s] of [[rig.leftArm, rig.leftElbow, 1], [rig.rightArm, rig.rightElbow, -1]] as const) {
        if (elbow) reach(arm, elbow, wrist.set(s * 0.068, 0, -0.085).applyMatrix4(pot.matrix).applyMatrix4(_m), s);
      }

      // Water runs while the lip is low enough: its first drops fall ahead, its last ones after the kalash is raised
      const [begin, end] = [2.75, 8.75];
      lip.copy(LIP).applyMatrix4(pot.matrix);
      const speed = 0.34;
      const down = 0.12;
      const whole = (-down + Math.sqrt(down * down + 2 * GRAVITY * Math.max(0.01, lip.y - floor))) / GRAVITY;
      const head = Math.min(whole, t - begin);
      const tail = Math.max(0, t - end);
      wet.visible = t > begin && t < end + whole + 1.2;
      stream.visible = head > tail + 0.004;
      const flow = 0.0092 * (0.35 + 0.65 * ease(t, begin, begin + 0.9)) * (1 - 0.6 * ease(t, end - 1, end));
      if (stream.visible) {
        for (let i = 0; i <= FALL; i++) {
          const f = tail + ((head - tail) * i) / FALL;
          const v = down + GRAVITY * f;
          // Faster water is thinner; small waves run down it, and it leaves the lip as a flat tongue
          const wave = 1 + 0.13 * Math.sin(f * 62 - tSec * 21) + 0.07 * Math.sin(f * 131 - tSec * 34);
          const thin = flow * Math.pow((down + 0.55) / (v + 0.55), 0.5) * wave;
          const flat = 1 + 1.3 * Math.exp(-f * 26);
          const closing = (i === 0 && tail > 0) || (i === FALL && head < whole) ? 0.25 : 1;
          const x = 0.0022 * Math.sin(f * 40 - tSec * 9) * Math.min(1, f * 8);
          const y = lip.y - down * f - (GRAVITY * f * f) / 2;
          const z = lip.z + speed * f;
          const lean = Math.atan2(speed, v);
          for (let k = 0; k < SIDES; k++) {
            const a = (k / SIDES) * Math.PI * 2;
            const [cx, cz] = [Math.cos(a), Math.sin(a)];
            place.setXYZ(i * SIDES + k, x + cx * thin * flat * closing, y + cz * Math.sin(lean) * thin * closing, z + (cz * Math.cos(lean) * thin * closing) / flat);
            facing.setXYZ(i * SIDES + k, cx, cz * Math.sin(lean), cz * Math.cos(lean));
          }
        }
        place.needsUpdate = facing.needsUpdate = true;
      }
      // Rings and drops where it lands
      const landing = lip.z + speed * whole;
      const falling = t > begin + whole && tail < whole;
      drops.visible = falling;
      if (falling) {
        for (let i = 0; i < drops.count; i++) {
          const life = 0.17 + (i % 3) * 0.035;
          const beat = tSec / life + i * 0.37;
          const f = (beat % 1) * life;
          const a = i * 2.4 + Math.floor(beat) * 1.9;
          const go = 0.16 + ((i * 5) % 4) * 0.05;
          const up = (GRAVITY * life) / 2;
          _m.makeScale(1, 1, 1).setPosition(Math.sin(a) * go * f, floor + 0.004 + up * f - (GRAVITY * f * f) / 2, landing + Math.cos(a) * go * f);
          drops.setMatrixAt(i, _m);
        }
        drops.instanceMatrix.needsUpdate = true;
      }
      rings.forEach((ring, i) => {
        const beat = tSec * 1.15 + i / 3;
        const age = beat % 1;
        // A ring shows only if water was falling when it started
        const born = t - age / 1.15;
        ring.visible = born > begin + whole && born < end + whole;
        ring.position.set(0, floor + 0.002 + i * 0.0004, landing);
        ring.scale.setScalar(0.012 + age * 0.105);
        (ring.material as THREE.MeshBasicMaterial).opacity = 0.75 * (1 - age) * (1 - age);
      });
    },
  };
}
