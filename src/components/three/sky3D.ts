import * as THREE from "three";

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
  uniform vec3 uMoonDir;
  uniform float uMoon;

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
    for (int i = 0; i < OCTAVES; i++) {
      s += a * noise(p);
      p = p * 2.03 + vec3(1.7, 3.1, 2.3);
      a *= 0.5;
    }
    return s * FBM_SCALE;
  }

  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;

    vec3 col;
    if (h >= 0.0) {
      col = mix(uHorizon, uMid, smoothstep(0.0, 0.32, h));
      col = mix(col, uZenith, smoothstep(0.22, 0.9, h));
    } else {
      col = mix(uGround, uHorizon, smoothstep(-0.45, -0.12, h));
    }

    // sun disc, halo and bloom
    float sd = max(dot(d, uSunDir), 0.0);
    col += uSunColor * (pow(sd, 6.0) * 0.2 + pow(sd, 48.0) * 0.42 + pow(sd, 900.0) * 2.4);
    col += (uSunColor + 0.25) * smoothstep(0.99965, 0.99985, sd) * smoothstep(-0.02, 0.0, uSunDir.y) * 5.0;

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
      // one round star somewhere inside a few of the cells, of differing size and tint
      vec3 cell = floor(d * 90.0);
      float pick = hash(cell);
      if (pick > 0.9) {
        vec3 at = normalize((cell + 0.25 + 0.5 * vec3(hash(cell + 3.1), hash(cell + 7.7), hash(cell + 11.3))) / 90.0);
        float mag = pow(hash(cell + 19.0), 5.0);
        float size = mix(0.0009, 0.0021, mag);
        float s = smoothstep(size, size * 0.25, length(d - at)) * mix(0.35, 1.5, mag);
        float tw = 0.75 + 0.25 * sin(uTime * 1.7 + pick * 900.0);
        vec3 tint = mix(vec3(0.72, 0.82, 1.0), vec3(1.0, 0.88, 0.7), hash(cell + 29.0));
        col += tint * s * tw * smoothstep(0.05, 0.4, h) * (1.0 - cloudMask) * uStars;
      }
    }

    // the moon where it truly stands, lit from the side the sun is on
    if (uMoon > 0.0) {
      float md = dot(d, uMoonDir);
      const float R = 0.021;
      vec3 off = (d - uMoonDir * md) / R;
      float r2 = dot(off, off);
      if (md > 0.0 && r2 < 1.0) {
        vec3 n = off - uMoonDir * sqrt(1.0 - r2);
        float lit = smoothstep(-0.05, 0.22, dot(n, uSunDir));
        float seas = smoothstep(0.38, 0.66, fbm(n * 2.3 + 4.0));
        vec3 face = mix(vec3(1.0, 0.97, 0.9), vec3(0.66, 0.66, 0.69), seas) * (0.03 + lit * 1.15);
        col = mix(col, max(col, face), smoothstep(1.0, 0.9, r2) * uMoon * (1.0 - cloudMask * 0.75));
      }
      float full = 0.5 - 0.5 * dot(uMoonDir, uSunDir);
      col += vec3(0.55, 0.62, 0.8) * (pow(max(md, 0.0), 900.0) * 0.22 + pow(max(md, 0.0), 60.0) * 0.05) * full * uMoon;
    }

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** The scene is turned this far from true north, so that Kalawad Road runs as modelled. */
const NORTH_TURN = 0.2068;

interface Mood {
  alt: number;
  zenith: number; mid: number; horizon: number; ground: number;
  glow: number; cloudLit: number; cloudShade: number; stars: number;
  key: number; keyI: number;
  hemiSky: number; hemiGround: number; hemiI: number;
  env: number; far: number;
}

/** The look of the sky and the light for each height of the sun, from deep night to full day. */
const MOODS: Mood[] = [
  { alt: -14, zenith: 0x050916, mid: 0x0b1330, horizon: 0x22264a, ground: 0x14141f, glow: 0x000000, cloudLit: 0x252c4c, cloudShade: 0x0d1226, stars: 1, key: 0x9fb4ff, keyI: 1.7, hemiSky: 0x8c96d8, hemiGround: 0x5a4450, hemiI: 1.15, env: 0.3, far: 0x23202c },
  { alt: -6, zenith: 0x111a40, mid: 0x3a3468, horizon: 0x9a5f5c, ground: 0x2e2833, glow: 0x7a3a24, cloudLit: 0x7a5470, cloudShade: 0x2c2547, stars: 0.7, key: 0x9fb4ff, keyI: 0.9, hemiSky: 0x8a88d0, hemiGround: 0x543c48, hemiI: 1.0, env: 0.3, far: 0x3e3440 },
  { alt: -2.2, zenith: 0x1c2a5c, mid: 0x6b4272, horizon: 0xe08a58, ground: 0x4d3c44, glow: 0xd87a40, cloudLit: 0xe89a74, cloudShade: 0x5b3f6b, stars: 0.25, key: 0xffa763, keyI: 0, hemiSky: 0x8b7fd0, hemiGround: 0x4a3036, hemiI: 0.72, env: 0.3, far: 0x6a5560 },
  { alt: 0, zenith: 0x2c4a8a, mid: 0xa07a92, horizon: 0xf8a35c, ground: 0x7d6a5e, glow: 0xff8a3c, cloudLit: 0xffb07c, cloudShade: 0x80638a, stars: 0, key: 0xff8a42, keyI: 1.5, hemiSky: 0xc4a8b4, hemiGround: 0x80583e, hemiI: 0.72, env: 0.3, far: 0x9a8272 },
  { alt: 7, zenith: 0x3a6fb8, mid: 0xa3b8d2, horizon: 0xfad3a0, ground: 0xc2ae8c, glow: 0xffb968, cloudLit: 0xffe6c4, cloudShade: 0xa9a2b4, stars: 0, key: 0xffb566, keyI: 3.5, hemiSky: 0xdcdce8, hemiGround: 0xcf9c70, hemiI: 0.62, env: 0.26, far: 0xbdae8a },
  { alt: 20, zenith: 0x2f6fc4, mid: 0x79aee3, horizon: 0xe6ecf0, ground: 0xcfc3a6, glow: 0xffeabf, cloudLit: 0xffffff, cloudShade: 0xa9bad0, stars: 0, key: 0xffe6bc, keyI: 3.7, hemiSky: 0xe8eef6, hemiGround: 0xdab48a, hemiI: 0.6, env: 0.25, far: 0xc6bc98 },
  { alt: 42, zenith: 0x2a69c0, mid: 0x70a9e2, horizon: 0xe2ebf2, ground: 0xcfc3a6, glow: 0xfff4da, cloudLit: 0xffffff, cloudShade: 0xadbdd2, stars: 0, key: 0xfff6e4, keyI: 3.7, hemiSky: 0xeaf0f8, hemiGround: 0xdab48a, hemiI: 0.64, env: 0.26, far: 0xc6bc98 },
];

export interface SkyLight {
  /** Toward the light that casts shadows: the sun by day, the moon by night */
  direction: THREE.Vector3;
  key: THREE.Color;
  keyIntensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  environment: number;
  horizon: THREE.Color;
  /** Colour of the open land beyond the campus */
  far: THREE.Color;
}

export interface Sky3D {
  mesh: THREE.Mesh;
  light: SkyLight;
  /** Puts the sun at this height above the horizon and compass bearing, both in degrees */
  setSun: (altitude: number, azimuth: number) => void;
  /** Puts the moon in the sky; call after setSun, which decides how bright it looks */
  setMoon: (altitude: number, azimuth: number) => void;
  update: (tSec: number) => void;
}

/** Real sky for the hour: gradient, sun, drifting clouds and, after dusk, stars. */
/** `plain` draws the clouds with less fine detail, for weaker graphics chips: the sky fills much of the screen. */
export function buildSky3D(plain = false): Sky3D {
  const color = () => ({ value: new THREE.Color() });
  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uZenith: color(),
    uMid: color(),
    uHorizon: color(),
    uGround: color(),
    uSunColor: color(),
    uCloudLit: color(),
    uCloudShade: color(),
    uCover: { value: 0.52 },
    uStars: { value: 0 },
    uMoonDir: { value: new THREE.Vector3(0, -1, 0) },
    uMoon: { value: 0 },
  };
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(400, 32, 20),
    new THREE.ShaderMaterial({
      defines: { OCTAVES: plain ? 3 : 5, FBM_SCALE: plain ? "1.107" : "1.0" },
      uniforms,
      vertexShader: VERT,
      fragmentShader: FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    })
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 10; // after everything solid, so clouds are only worked out where sky shows
  // keep the dome centred on the camera so it never parallaxes
  mesh.onBeforeRender = (_r, _s, camera) => {
    mesh.position.copy(camera.position);
    mesh.updateMatrixWorld();
    mesh.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld);
  };

  const light: SkyLight = {
    direction: new THREE.Vector3(0, 1, 0),
    key: new THREE.Color(),
    keyIntensity: 0,
    hemiSky: new THREE.Color(),
    hemiGround: new THREE.Color(),
    hemiIntensity: 0,
    environment: 0,
    horizon: new THREE.Color(),
    far: new THREE.Color(),
  };
  const from = new THREE.Color();
  const to = new THREE.Color();
  const RAD = Math.PI / 180;
  const toward = (out: THREE.Vector3, altitude: number, azimuth: number) => {
    const e = Math.sin(azimuth * RAD) * Math.cos(altitude * RAD);
    const n = Math.cos(azimuth * RAD) * Math.cos(altitude * RAD);
    const c = Math.cos(NORTH_TURN);
    const s = Math.sin(NORTH_TURN);
    return out.set(e * c + n * s, Math.sin(altitude * RAD), -(n * c - e * s));
  };
  const setSun = (altitude: number, azimuth: number) => {
    let i = 0;
    while (i < MOODS.length - 2 && altitude > MOODS[i + 1].alt) i++;
    const a = MOODS[i];
    const b = MOODS[i + 1];
    const t = THREE.MathUtils.clamp((altitude - a.alt) / (b.alt - a.alt), 0, 1);
    const mix = (out: THREE.Color, k: "zenith" | "mid" | "horizon" | "ground" | "glow" | "cloudLit" | "cloudShade" | "key" | "hemiSky" | "hemiGround" | "far") =>
      out.lerpColors(from.setHex(a[k]), to.setHex(b[k]), t);
    const num = (k: "stars" | "keyI" | "hemiI" | "env") => a[k] + (b[k] - a[k]) * t;
    mix(uniforms.uZenith.value, "zenith");
    mix(uniforms.uMid.value, "mid");
    mix(uniforms.uHorizon.value, "horizon");
    mix(uniforms.uGround.value, "ground");
    mix(uniforms.uSunColor.value, "glow");
    mix(uniforms.uCloudLit.value, "cloudLit");
    mix(uniforms.uCloudShade.value, "cloudShade");
    uniforms.uStars.value = num("stars");
    toward(uniforms.uSunDir.value, altitude, azimuth);
    // Sun and moon change places while both are dark, so shadows never jump. A very low sun would
    // stretch shadows without end, so its light comes from a little higher.
    if (altitude > -2.2) toward(light.direction, Math.max(altitude, 7), azimuth);
    else toward(light.direction, 48, 140);
    mix(light.key, "key");
    if (altitude <= -2.2) light.key.setHex(0x9fb4ff);
    else if (altitude < 0) light.key.setHex(0xff9d58);
    light.keyIntensity = num("keyI");
    mix(light.hemiSky, "hemiSky");
    mix(light.hemiGround, "hemiGround");
    light.hemiIntensity = num("hemiI");
    light.environment = num("env");
    light.horizon.copy(uniforms.uHorizon.value);
    mix(light.far, "far");
  };
  const setMoon = (altitude: number, azimuth: number) => {
    toward(uniforms.uMoonDir.value, altitude, azimuth);
    // pale by day, bright once the sun is down, gone below the horizon
    uniforms.uMoon.value = (0.3 + 0.7 * uniforms.uStars.value) * THREE.MathUtils.smoothstep(altitude, -1, 3);
  };
  setSun(45, 180);
  return {
    mesh,
    light,
    setSun,
    setMoon,
    update: (t) => {
      uniforms.uTime.value = t;
    },
  };
}
