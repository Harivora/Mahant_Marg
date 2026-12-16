import * as THREE from "three";

export interface Sky3D {
  mesh: THREE.Mesh;
  /** Unit vector pointing at the sun; the directional light uses the same one */
  sunDirection: THREE.Vector3;
  /** Colour of the haze at the horizon, used for the scene fog */
  horizonColor: THREE.Color;
  update: (tSec: number) => void;
}

const VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    vec4 p = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * p;
    gl_Position.z = gl_Position.w; // always at the far plane
  }
`;

const FRAG = /* glsl */ `
  varying vec3 vDir;
  uniform float uTime;
  uniform vec3 uSunDir;
  uniform vec3 uZenith;
  uniform vec3 uMid;
  uniform vec3 uHorizon;
  uniform vec3 uGround;
  uniform vec3 uSunColor;
  uniform vec3 uCloudLit;
  uniform vec3 uCloudShade;
  uniform float uCover;
  uniform float uStars;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
      f.z);
  }
  float fbm(vec3 p) {
    float a = 0.5;
    float s = 0.0;
    for (int i = 0; i < 5; i++) {
      s += a * noise(p);
      p = p * 2.03 + vec3(1.7, 3.1, 2.3);
      a *= 0.5;
    }
    return s;
  }

  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;

    vec3 col;
    if (h >= 0.0) {
      col = mix(uHorizon, uMid, smoothstep(0.0, 0.32, h));
      col = mix(col, uZenith, smoothstep(0.22, 0.9, h));
    } else {
      col = mix(uHorizon, uGround, smoothstep(0.0, -0.18, h));
    }

    // sun disc, halo and bloom
    float sd = max(dot(d, uSunDir), 0.0);
    col += uSunColor * (pow(sd, 6.0) * 0.16 + pow(sd, 48.0) * 0.34 + pow(sd, 900.0) * 2.4);

    // drifting clouds projected on a flat layer
    float cloudMask = 0.0;
    if (h > 0.012) {
      vec2 uv = d.xz / (h + 0.14);
      vec3 p = vec3(uv * 1.15 + vec2(uTime * 0.010, uTime * 0.004), uTime * 0.006);
      float n = fbm(p);
      float cov = smoothstep(uCover, uCover + 0.22, n);
      cov *= smoothstep(0.012, 0.16, h);
      // brighter on the side facing the sun, darker underneath
      float towardSun = fbm(p + vec3(uSunDir.x, uSunDir.z, 0.0) * 0.16);
      float lit = clamp(0.55 + (n - towardSun) * 3.2, 0.0, 1.0);
      vec3 cloudCol = mix(uCloudShade, uCloudLit, lit);
      cloudCol += uSunColor * pow(sd, 6.0) * 0.25 * lit;
      col = mix(col, cloudCol, cov * 0.94);
      cloudMask = cov;
    }

    // stars after dusk
    if (uStars > 0.0 && h > 0.05) {
      float s = step(0.9972, hash(floor(d * 260.0)));
      float tw = 0.6 + 0.4 * sin(uTime * 2.0 + hash(floor(d * 260.0)) * 40.0);
      col += vec3(1.0, 0.95, 0.85) * s * tw * smoothstep(0.05, 0.4, h) * (1.0 - cloudMask) * uStars;
    }

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** Procedural sky: gradient, sun, drifting clouds and, at dusk, stars. */
export function buildSky3D(isEvening: boolean): Sky3D {
  const palette = isEvening
    ? {
        zenith: 0x161d44,
        mid: 0x6b4272,
        horizon: 0xf0985a,
        ground: 0x4d3c44,
        sun: 0xff9a4d,
        cloudLit: 0xffb27a,
        cloudShade: 0x5b3f6b,
        cover: 0.55,
        stars: 1,
        dir: new THREE.Vector3(-0.78, 0.2, 0.5),
      }
    : {
        zenith: 0x2f6fc4,
        mid: 0x79aee3,
        horizon: 0xe6ecf0,
        ground: 0xcfc3a6,
        sun: 0xfff0cf,
        cloudLit: 0xffffff,
        cloudShade: 0xa9bad0,
        cover: 0.5,
        stars: 0,
        dir: new THREE.Vector3(0.55, 0.72, 0.46),
      };
  const sunDirection = palette.dir.clone().normalize();
  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: sunDirection },
    uZenith: { value: new THREE.Color(palette.zenith) },
    uMid: { value: new THREE.Color(palette.mid) },
    uHorizon: { value: new THREE.Color(palette.horizon) },
    uGround: { value: new THREE.Color(palette.ground) },
    uSunColor: { value: new THREE.Color(palette.sun) },
    uCloudLit: { value: new THREE.Color(palette.cloudLit) },
    uCloudShade: { value: new THREE.Color(palette.cloudShade) },
    uCover: { value: palette.cover },
    uStars: { value: palette.stars },
  };
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(400, 32, 20),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: VERT,
      fragmentShader: FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    })
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  // keep the dome centred on the camera so it never parallaxes
  mesh.onBeforeRender = (_r, _s, camera) => {
    mesh.position.copy(camera.position);
  };
  return {
    mesh,
    sunDirection,
    horizonColor: new THREE.Color(palette.horizon),
    update: (t) => {
      uniforms.uTime.value = t;
    },
  };
}
