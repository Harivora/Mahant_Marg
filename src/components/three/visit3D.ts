import * as THREE from "three";
import { mergeTinted, tinted } from "./batch3D";
import { applyWalkPose, createDevoteeFigure3D, type DevoteeRig3D } from "./buildCampusDevotees3D";
import { disposeRoom, fitRoomCamera } from "./roomKit3D";
import { VISITOR_LOOK, type Visitor } from "./sabhagruh3D";

/*
 * The visitor's way into Pramukh Swami Sabhagruh: up the outside steps, then up the stairs inside. The hall
 * itself (sabhagruh3D) takes over at its own door.
 */

/** Where the Sabhagruh stands and which way it faces (see buildMandirCampus3D) */
const HOUSE = { x: -4, z: -58, turn: 0.24 };
const onHouse = (out: THREE.Vector3, x: number, y: number, z: number) =>
  out.set(HOUSE.x + x * Math.cos(HOUSE.turn) + z * Math.sin(HOUSE.turn), y, HOUSE.z - x * Math.sin(HOUSE.turn) + z * Math.cos(HOUSE.turn));

/** The doors in front, on the ground: the steps to the Sabhagruh upstairs, the door under them, and Yogi Sabhagruh */
export const SABHA_DOORS = [[-25, 27], [-34, 25], [6, 24]].map(([x, z]) => onHouse(new THREE.Vector3(), x, 0, z));

/** Seconds outside, and on the stairs */
export const OUTSIDE = 6.4;
export const STAIRS = 5.6;
const PACE = 1.55;

export interface Visit3D {
  /** Walks up to the door in the campus scene; `t` is seconds since the start */
  outside: (scene: THREE.Scene, camera: THREE.PerspectiveCamera, t: number) => void;
  /** Leaves the campus scene */
  goneIn: () => void;
  stairs: (renderer: THREE.WebGLRenderer, t: number) => void;
  resize: (w: number, h: number) => void;
  dispose: () => void;
}

/** Height of the outside steps at a point on the way in. */
const outsideStep = (z: number) => (z > 27.1 ? 0.08 : Math.min(2.7, (Math.floor((27.1 - z) / 0.42) + 1) * 0.3));

const RISE = 0.17;
const GO = 0.31;
const COUNT = 15;
const WIDE = 2.6;

function buildStairs(): THREE.Scene {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe9dcc6);
  scene.add(new THREE.HemisphereLight(0xfff8ee, 0xb59c7c, 2.2));
  const lamp = new THREE.PointLight(0xffe2b0, 22, 14, 1.4);
  lamp.position.set(0, 5.2, -5.4);
  scene.add(lamp);
  const parts: THREE.BufferGeometry[] = [];
  const box = (color: number, w: number, h: number, d: number, x: number, y: number, z: number) => parts.push(tinted(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color));
  const top = COUNT * RISE;
  const end = -COUNT * GO;
  box(0xd8c8ae, WIDE * 2, 0.1, 6, 0, -0.05, 3);
  for (let i = 0; i < COUNT; i++) {
    box(0xeadfcb, WIDE * 2, RISE * (i + 1), GO, 0, (RISE * (i + 1)) / 2, -GO * (i + 0.5));
    box(0xb08a55, WIDE * 2, 0.02, 0.05, 0, RISE * (i + 1) + 0.004, -GO * i - 0.03);
    box(0x9a3a33, 2.6, 0.014, GO, 0, RISE * (i + 1) + 0.008, -GO * (i + 0.5));
    box(0x9a3a33, 2.6, RISE, 0.014, 0, RISE * (i + 0.5), -GO * i + 0.006);
  }
  box(0xd8c8ae, WIDE * 2, top, 4, 0, top / 2, end - 2);
  box(0x9a3a33, 2.6, 0.014, 4, 0, top + 0.008, end - 2);
  // Walls with a carved band, and the open door of the hall at the head of the stairs
  for (const s of [-1, 1]) {
    box(0xf3eadb, 0.2, 7.5, 16, s * (WIDE + 0.1), 3.7, -2);
    for (let k = 0; k < 4; k++) {
      box(0xdcc7a4, 0.05, 1.5, 1.05, s * (WIDE - 0.02), 2.2 + k * 0.75, 1.4 - k * 2.0);
      box(0xc79a4a, 0.07, 0.06, 1.15, s * (WIDE - 0.02), 2.98 + k * 0.75, 1.4 - k * 2.0);
    }
    const [a, b] = [new THREE.Vector3(s * (WIDE - 0.2), 0.95, 0.3), new THREE.Vector3(s * (WIDE - 0.2), top + 0.95, end)];
    parts.push(tinted(new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 1, 0.035, 8), 0xc9ced2));
    parts.push(tinted(new THREE.TubeGeometry(new THREE.LineCurve3(b, b.clone().setZ(end - 3.6)), 1, 0.035, 8), 0xc9ced2));
    for (let i = 0; i <= 7; i++) {
      const p = a.clone().lerp(b, i / 7);
      parts.push(tinted(new THREE.CylinderGeometry(0.02, 0.02, 0.95, 6).translate(p.x, p.y - 0.47, p.z), 0xc9ced2));
    }
    box(0xf3eadb, WIDE - 1.05, 5, 0.3, s * (WIDE + 1.05) / 2, top + 2.5, end - 4);
    box(0x7a4a2a, 0.16, 2.9, 0.4, s * 1.1, top + 1.45, end - 3.95);
    const leaf = new THREE.BoxGeometry(1.0, 2.75, 0.07).translate(-s * 0.5, 0, 0).rotateY(-s * 1.75).translate(s * 1.02, top + 1.38, end - 4.1);
    parts.push(tinted(leaf, 0x8a5a33));
  }
  box(0xf3eadb, WIDE * 2, 2.2, 0.3, 0, top + 4.0, end - 4);
  box(0x7a4a2a, 2.5, 0.18, 0.42, 0, top + 2.95, end - 3.95);
  box(0xf6efe2, WIDE * 2.2, 0.1, 17, 0, 7.2, -2);
  // Marigolds over the door
  for (let i = 0; i <= 26; i++) {
    const x = (i / 26 - 0.5) * 2.3;
    parts.push(tinted(new THREE.SphereGeometry(0.06, 7, 5).translate(x, top + 2.82 - 0.16 * Math.abs(Math.sin((i / 26) * Math.PI * 4)), end - 3.72), i % 2 ? 0xf39a12 : 0xf7c52b));
  }
  scene.add(new THREE.Mesh(mergeTinted(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide })));
  const beyond = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.95), new THREE.MeshBasicMaterial({ color: 0xffe9bd }));
  beyond.position.set(0, top + 1.45, end - 4.9);
  scene.add(beyond);
  return scene;
}

export function buildVisit3D(who: Visitor): Visit3D {
  const rig: DevoteeRig3D = createDevoteeFigure3D(who, "walk", VISITOR_LOOK[who]);
  const stairs = buildStairs();
  const view = new THREE.PerspectiveCamera(48, 1, 0.1, 60);
  const [from, to] = [new THREE.Vector3(), new THREE.Vector3()];
  const height = { y: 0 };
  /** Puts the figure down with its feet following the steps softly */
  const walk = (y: number, gone: number, first: boolean) => {
    height.y = first ? y : height.y + (y - height.y) * 0.25;
    applyWalkPose(rig, Math.sin(gone * 4.6) * 0.4);
    return height.y;
  };
  return {
    outside: (scene, camera, t) => {
      if (rig.group.parent !== scene) scene.add(rig.group);
      const gone = t * PACE;
      const z = Math.max(23.1, 32.6 - gone);
      const y = walk(outsideStep(z), gone, t < 0.1);
      onHouse(rig.group.position, -25, y, z);
      rig.group.rotation.y = HOUSE.turn + Math.PI;
      rig.group.updateMatrixWorld(true);
      const k = THREE.MathUtils.smootherstep(t, 0, OUTSIDE);
      camera.position.copy(onHouse(from, -25 + 3.4 * (1 - k), y + 3.1 - k * 0.7, z + 7.6 - k * 1.8));
      camera.lookAt(onHouse(to, -25, y + 1.5, z - 1.5));
    },
    goneIn: () => rig.group.removeFromParent(),
    stairs: (renderer, t) => {
      if (rig.group.parent !== stairs) stairs.add(rig.group);
      const gone = t * PACE;
      const z = 1.3 - gone;
      const y = walk(z > 0 ? 0 : Math.min(COUNT, Math.floor(-z / GO) + 1) * RISE, gone, t < 0.1);
      rig.group.position.set(0, y, z);
      rig.group.rotation.y = Math.PI;
      view.position.set(0.9, y + 2.5, z + 3.5);
      view.lookAt(0, y + 1.3, z - 1.4);
      renderer.render(stairs, view);
    },
    resize: (w, h) => fitRoomCamera(view, w, h),
    dispose: () => {
      rig.group.removeFromParent();
      disposeRoom(stairs);
    },
  };
}
