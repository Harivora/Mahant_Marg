import * as THREE from "three";
import { seededRandom } from "./environment3D";
import { canvasTexture } from "./textureStore";

export interface Vfx3D {
  group: THREE.Group;
  update: (tSec: number, dt: number) => void;
}

function softDot(color = "255,255,255"): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, `rgba(${color},1)`);
  grad.addColorStop(0.35, `rgba(${color},0.55)`);
  grad.addColorStop(1, `rgba(${color},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = canvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Glowing halos for lamps and lights after dusk (one draw call). */
export function buildGlowSprites(positions: THREE.Vector3[], color: string, size: number, opacity = 0.9): THREE.Points {
  const geo = new THREE.BufferGeometry().setFromPoints(positions);
  const mat = new THREE.PointsMaterial({
    map: softDot(color),
    size,
    sizeAttenuation: true,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 5;
  return pts;
}

/** Gives a flag a rippling cloth motion by moving its vertices. Call every frame. */
export function waveFlag(flag: THREE.Mesh, tSec: number, phase: number): void {
  const geo = flag.geometry as THREE.PlaneGeometry;
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const w = geo.parameters.width;
  for (let i = 0; i < pos.count; i++) {
    const u = (pos.getX(i) + w / 2) / w; // 0 at the pole, 1 at the free edge
    const wave = Math.sin(tSec * 4.2 - u * 7 + phase) * 0.11 + Math.sin(tSec * 7.3 - u * 12 + phase * 1.7) * 0.03;
    pos.setZ(i, wave * u);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
}

interface BirdRig {
  group: THREE.Group;
  wingL: THREE.Mesh;
  wingR: THREE.Mesh;
  radius: number;
  height: number;
  speed: number;
  phase: number;
  cx: number;
  cz: number;
}

/**
 * Ambient life: dust motes in the light, marigold petals drifting down by the Mandir steps and
 * doves circling the shikhars. `center` is the Mandir's position in world units.
 */
export function buildAmbientVfx(opts: { isEvening: boolean; lowQuality: boolean; center: THREE.Vector3 }): Vfx3D {
  const { isEvening, lowQuality, center } = opts;
  const group = new THREE.Group();
  group.name = "ambientVfx";
  const rnd = seededRandom(2027);

  // ---- dust motes
  const moteCount = lowQuality ? 90 : 260;
  const motePos = new Float32Array(moteCount * 3);
  const moteSeed: number[] = [];
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = center.x + (rnd() - 0.5) * 150;
    motePos[i * 3 + 1] = 0.6 + rnd() * 16;
    motePos[i * 3 + 2] = center.z + (rnd() - 0.2) * 120;
    moteSeed.push(rnd() * 100);
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
  const motes = new THREE.Points(
    moteGeo,
    new THREE.PointsMaterial({
      map: softDot(isEvening ? "255,200,140" : "255,244,214"),
      size: 0.34,
      transparent: true,
      opacity: isEvening ? 0.5 : 0.42,
      depthWrite: false,
      blending: isEvening ? THREE.AdditiveBlending : THREE.NormalBlending,
    })
  );
  motes.frustumCulled = false;
  group.add(motes);

  // ---- marigold petals falling near the Mandir steps
  const petalCount = lowQuality ? 0 : 70;
  const petalPos = new Float32Array(petalCount * 3);
  const petalCol = new Float32Array(petalCount * 3);
  const petalSeed: number[] = [];
  const palette = [new THREE.Color(0xf59e0b), new THREE.Color(0xfb7185), new THREE.Color(0xfacc15), new THREE.Color(0xfda4af)];
  for (let i = 0; i < petalCount; i++) {
    petalPos[i * 3] = center.x + 6 + (rnd() - 0.5) * 46;
    petalPos[i * 3 + 1] = rnd() * 15;
    petalPos[i * 3 + 2] = center.z + 14 + rnd() * 30;
    const c = palette[i % palette.length];
    petalCol.set([c.r, c.g, c.b], i * 3);
    petalSeed.push(rnd() * 100);
  }
  let petals: THREE.Points | null = null;
  if (petalCount > 0) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(petalPos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(petalCol, 3));
    petals = new THREE.Points(
      g,
      new THREE.PointsMaterial({
        map: softDot("255,255,255"),
        vertexColors: true,
        size: 0.32,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      })
    );
    petals.frustumCulled = false;
    group.add(petals);
  }

  // ---- doves circling the shikhars
  const birds: BirdRig[] = [];
  if (!lowQuality) {
    const bodyMat = new THREE.MeshStandardMaterial({ color: isEvening ? 0xe8dfe6 : 0xfafafa, roughness: 0.8 });
    const wingGeo = new THREE.PlaneGeometry(0.62, 0.22);
    wingGeo.translate(0.31, 0, 0);
    const wingMat = new THREE.MeshStandardMaterial({ color: isEvening ? 0xdcd2dc : 0xf2f2f2, roughness: 0.8, side: THREE.DoubleSide });
    const bodyGeo = new THREE.SphereGeometry(0.13, 8, 6);
    bodyGeo.scale(1, 0.8, 2.1);
    for (let i = 0; i < 9; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      const wingL = new THREE.Mesh(wingGeo, wingMat);
      const wingR = new THREE.Mesh(wingGeo, wingMat);
      wingL.scale.x = -1;
      wingL.rotation.x = wingR.rotation.x = -Math.PI / 2;
      wingL.position.set(-0.06, 0.03, 0);
      wingR.position.set(0.06, 0.03, 0);
      g.add(body, wingL, wingR);
      group.add(g);
      birds.push({
        group: g,
        wingL,
        wingR,
        radius: 16 + rnd() * 18,
        height: 20 + rnd() * 16,
        speed: (0.1 + rnd() * 0.07) * (i % 2 ? 1 : -1),
        phase: rnd() * Math.PI * 2,
        cx: center.x + (rnd() - 0.5) * 8,
        cz: center.z + (rnd() - 0.5) * 8,
      });
    }
  }

  const update = (t: number, dt: number) => {
    const mp = moteGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < moteCount; i++) {
      const s = moteSeed[i];
      mp.setX(i, mp.getX(i) + (Math.sin(t * 0.21 + s) * 0.35 + 0.18) * dt);
      mp.setY(i, mp.getY(i) + Math.sin(t * 0.33 + s * 1.7) * 0.12 * dt);
      mp.setZ(i, mp.getZ(i) + Math.cos(t * 0.17 + s) * 0.25 * dt);
      if (mp.getX(i) > center.x + 80) mp.setX(i, center.x - 80);
      if (mp.getX(i) < center.x - 80) mp.setX(i, center.x + 80);
      if (mp.getY(i) > 17) mp.setY(i, 0.6);
      if (mp.getY(i) < 0.5) mp.setY(i, 16);
    }
    mp.needsUpdate = true;

    if (petals) {
      const pp = petals.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < petalCount; i++) {
        const s = petalSeed[i];
        pp.setY(i, pp.getY(i) - (0.55 + (i % 5) * 0.08) * dt);
        pp.setX(i, pp.getX(i) + Math.sin(t * 0.9 + s) * 0.5 * dt);
        pp.setZ(i, pp.getZ(i) + Math.cos(t * 0.7 + s) * 0.35 * dt);
        if (pp.getY(i) < 0.1) pp.setY(i, 14 + (i % 4));
      }
      pp.needsUpdate = true;
    }

    birds.forEach((b) => {
      const a = t * b.speed + b.phase;
      const x = b.cx + Math.cos(a) * b.radius;
      const z = b.cz + Math.sin(a) * b.radius;
      b.group.position.set(x, b.height + Math.sin(t * 0.6 + b.phase) * 1.2, z);
      // face the direction of travel
      const dir = b.speed > 0 ? 1 : -1;
      b.group.rotation.y = Math.atan2(-Math.sin(a) * dir, Math.cos(a) * dir);
      const flap = Math.sin(t * 9 + b.phase * 3) * 0.55;
      b.wingR.rotation.z = flap;
      b.wingL.rotation.z = -flap;
    });
  };

  return { group, update };
}
