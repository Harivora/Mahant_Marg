import * as THREE from "three";

/** What a room seen from the inside offers to the map. Each room is a scene of its own, in metres. */
export interface Room3D {
  resize: (w: number, h: number) => void;
  /** Call on every frame inside. `free` lets the visitor look around. */
  render: (renderer: THREE.WebGLRenderer, tSec: number, free: boolean) => void;
  /** Call when the view goes back outside */
  leave: () => void;
  dispose: () => void;
}

export function paint(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export const tiled = <T extends THREE.Texture>(t: T, x: number, y: number): T => {
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(x, y);
  return t;
};

/** Keeps the subject in the part of the screen the cards leave free. */
export function fitRoomCamera(camera: THREE.PerspectiveCamera, w: number, h: number): void {
  camera.aspect = w / h;
  if (w < h) camera.setViewOffset(w, h, 0, h * 0.12, w, h);
  else if (h < 460) camera.setViewOffset(w, h, -w * 0.16, 0, w, h);
  else camera.clearViewOffset();
  camera.updateProjectionMatrix();
}

export function disposeRoom(scene: THREE.Scene): void {
  scene.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    obj.geometry.dispose();
    for (const mat of [obj.material].flat() as THREE.MeshStandardMaterial[]) {
      for (const map of [mat.map, mat.bumpMap, mat.emissiveMap, (mat as unknown as THREE.MeshMatcapMaterial).matcap]) map?.dispose();
      mat.dispose();
    }
    if (obj instanceof THREE.InstancedMesh) obj.dispose();
  });
}
