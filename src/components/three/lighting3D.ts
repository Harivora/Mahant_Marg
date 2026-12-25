import * as THREE from "three";

let done = false;

/**
 * Leaves out light sums that come to nothing: a lamp beyond its reach, and the sun (with its shadow
 * look-up) on faces turned away from it. The picture stays the same and each dot costs less.
 * Call it before the first material is drawn.
 */
export function skipIdleLights(): void {
  if (done) return;
  done = true;
  const sun = "getDirectionalLightInfo( directionalLight, directLight );";
  const chunk = THREE.ShaderChunk.lights_fragment_begin;
  THREE.ShaderChunk.lights_fragment_begin = chunk
    .replace(sun, `${sun}\n\t\tdirectLight.visible = dot( geometryNormal, directLight.direction ) > 0.0;`)
    .replaceAll("RE_Direct( directLight,", "if ( directLight.visible ) RE_Direct( directLight,");
}
