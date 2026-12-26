/**
 * What this device can draw. The loading screen finds out in three steps:
 *  1. hints: the graphics chip's name, memory and cores
 *  2. a speed test of a fraction of a second on the graphics chip (`measureTier`)
 *  3. the map itself, timed behind the loading sign, which has the last word (`governor3D.ts`)
 * The answer is kept, so the next visit starts right away with the same detail.
 *
 * By hand in the address: ?view=2d, ?quality=full|high|medium|low, and ?perf=1 to see the numbers.
 */
export type Tier = "full" | "high" | "medium" | "low";
export const TIERS: readonly Tier[] = ["low", "medium", "high", "full"];
export const lighter = (t: Tier): Tier => TIERS[Math.max(0, TIERS.indexOf(t) - 1)];

export interface DeviceProfile {
  webgl: boolean;
  /** Phones and tablets */
  touch: boolean;
  /** Known from the address, an earlier visit or a failure; null means it has to be measured */
  tier: Tier | null;
  /** Chosen by hand in the address: never changed by the measurements */
  fixed: boolean;
  /** Open on the flat map */
  start2d: boolean;
  /** Show the numbers on screen */
  perf: boolean;
  gpu: string;
}

/* ------------------------------------------------------------- failures */

/**
 * When a page asks for too much, a phone does not report an error: it closes the tab and loads it again,
 * which would go on for ever. So each start of the 3D map leaves a mark that is wiped once it runs well.
 * A mark still there on the next visit means the last try was cut short, and this one asks for less.
 */
const MARK = "campus3d-unfinished";
/** Change the number when the map gets much heavier or lighter, so every device is measured again. */
const KEPT = "campus3d-detail-1";

function readMark(): number {
  try {
    return Number(sessionStorage.getItem(MARK)) || 0;
  } catch {
    return 0; // private mode
  }
}

function writeMark(n: number): void {
  try {
    if (n > 0) sessionStorage.setItem(MARK, String(n));
    else sessionStorage.removeItem(MARK);
  } catch {
    // private mode
  }
}

let cached: DeviceProfile | null = null;
let failuresBefore = 0;

/* ---------------------------------------------------------------- hints */

/** A first guess from the chip's name; null when the name says nothing (iPhones only say "Apple GPU"). */
export function tierFromName(gpu: string): Tier | null {
  const name = gpu.toLowerCase();
  const n = (re: RegExp) => Number(re.exec(name)?.[1] ?? NaN);
  if (/swiftshader|llvmpipe|software|basic render/.test(name)) return "low";
  const adreno = n(/adreno[^0-9]*(\d{3})/);
  if (adreno) return adreno >= 730 || (adreno >= 640 && adreno < 700) ? "high" : adreno >= 616 || adreno === 540 ? "medium" : "low";
  if (/immortalis|xclipse/.test(name)) return "high";
  const mali = n(/mali-g(\d+)/);
  if (mali) {
    if (mali >= 300) return mali >= 610 ? "high" : "medium"; // G310, G510, G610, G710...
    return mali >= 77 ? "high" : mali >= 57 ? "medium" : "low";
  }
  if (/mali-t|mali-4|powervr|sgx|videocore/.test(name)) return "low";
  if (/apple m\d|rtx|radeon rx|geforce gtx 1[06]|arc/.test(name)) return "full";
  if (/intel/.test(name)) return /iris|xe/.test(name) ? "high" : "medium";
  return null;
}

export function readDevice(): DeviceProfile {
  if (cached) return cached;
  const params = new URLSearchParams(window.location.search);
  const small = Math.min(window.screen.width, window.screen.height) <= 1100;
  const touch = small && window.matchMedia("(hover: none) and (pointer: coarse)").matches;
  failuresBefore = readMark();

  let gpu = "";
  let webgl = false;
  try {
    const probe = document.createElement("canvas");
    const gl = probe.getContext("webgl2"); // the 3D engine needs version 2
    if (gl) {
      webgl = true;
      const info = gl.getExtension("WEBGL_debug_renderer_info");
      gpu = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? "");
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
    probe.width = probe.height = 1;
  } catch {
    webgl = false;
  }

  const asked = params.get("quality") as Tier | null;
  const fixed = asked !== null && TIERS.includes(asked);
  let tier: Tier | null = fixed ? asked : keptTier(gpu);
  if (failuresBefore > 0) tier = "low";
  cached = {
    webgl,
    touch,
    tier,
    fixed: fixed && failuresBefore === 0,
    start2d: params.get("view") === "2d" || failuresBefore > 1,
    perf: params.get("perf") === "1",
    gpu,
  };
  return cached;
}

/* ----------------------------------------------------- the kept answer */

/** How the map ran at that detail: the level within it, and how long one picture took in ms. */
export interface Fit {
  level: number;
  ms: number;
  /** The lamps of the evening make each picture slower, so it is timed on its own */
  evening: boolean;
}
let keptFit: Fit | null = null;

/** The detail this device ran well with last time. Forgotten after a month: phones get updates, and slower. */
function keptTier(gpu: string): Tier | null {
  try {
    const k = JSON.parse(localStorage.getItem(KEPT) ?? "null") as { tier: Tier; fit?: Fit; gpu: string; at: number } | null;
    if (k && k.gpu === gpu && TIERS.includes(k.tier) && Date.now() - k.at < 30 * 86_400_000) {
      keptFit = k.fit ?? null;
      return k.tier;
    }
  } catch {
    // private mode or damaged: measure again
  }
  return null;
}

/** The timing of an earlier visit, so it need not be done again. */
export const earlierFit = (tier: Tier, evening: boolean): Fit | null =>
  cached?.tier === tier && !cached.fixed && keptFit?.evening === evening ? keptFit : null;

export function keepTier(tier: Tier, fit: Fit | null = null): void {
  if (!cached || cached.fixed) return;
  cached = { ...cached, tier };
  keptFit = fit;
  try {
    localStorage.setItem(KEPT, JSON.stringify({ tier, fit, gpu: cached.gpu, at: Date.now() }));
  } catch {
    // private mode
  }
}

/* ------------------------------------------------------- the speed test */

const TEST_VERTEX = `#version 300 es
void main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;
/** About 400 sums a dot, much like a lit stone wall in the map */
const TEST_FRAGMENT = `#version 300 es
precision highp float;
uniform float k;
out vec4 c;
void main() {
  vec3 v = vec3(gl_FragCoord.xy * 0.013, k);
  for (int i = 0; i < 24; i++) { v = fract(v * 1.317 + v.yzx * 0.731 + 0.113); v += dot(v, v.zxy + 3.1) * 0.27; v = normalize(v) * sqrt(abs(v)); }
  c = vec4(v, 0.02);
}`;

/** Billions of sums a second this graphics chip manages, 0 when the test cannot run. */
async function graphicsSpeed(): Promise<number> {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const gl = canvas.getContext("webgl2", { powerPreference: "high-performance", antialias: false });
  if (!gl) return 0;
  try {
    const program = gl.createProgram()!;
    for (const [type, code] of [[gl.VERTEX_SHADER, TEST_VERTEX], [gl.FRAGMENT_SHADER, TEST_FRAGMENT]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, code);
      gl.compileShader(s);
      gl.attachShader(program, s);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return 0;
    gl.useProgram(program);
    gl.enable(gl.BLEND); // so no layer may be skipped
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    const k = gl.getUniformLocation(program, "k");
    const dot = new Uint8Array(4);
    const run = (layers: number) => {
      const t = performance.now();
      for (let i = 0; i < layers; i++) {
        gl.uniform1f(k, i * 0.37);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot); // waits until all is drawn
      return performance.now() - t;
    };
    run(1);
    // Chips idle at a low speed and take a moment to wake, so keep the best of a growing load
    let layers = 2;
    let best = 0;
    const until = performance.now() + 320;
    while (performance.now() < until) {
      const ms = run(layers);
      if (ms > 4) best = Math.max(best, (layers * 512 * 512 * 400) / ms / 1e6);
      if (ms < 24) layers = Math.min(400, Math.ceil(layers * 1.8));
      await new Promise((r) => setTimeout(r, 0));
    }
    return best;
  } catch {
    return 0;
  } finally {
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    canvas.width = canvas.height = 1;
  }
}

/** Picks the detail to build. Run it while the loading sign is on screen; takes about a third of a second. */
export async function measureTier(): Promise<Tier> {
  const device = readDevice();
  if (device.tier) return device.tier;
  const nav = navigator as Navigator & { deviceMemory?: number };
  const named = tierFromName(device.gpu);
  const speed = await graphicsSpeed();
  let rank = speed > 0 ? (speed > 420 ? 3 : speed > 130 ? 2 : speed > 45 ? 1 : 0) : named ? TIERS.indexOf(named) : 1;
  // The name and the test keep each other honest: never more than one step from what the name says
  if (named) rank = Math.min(TIERS.indexOf(named) + 1, Math.max(TIERS.indexOf(named) - 1, rank));
  if (device.touch) rank = Math.min(2, rank);
  const memory = nav.deviceMemory ?? 8;
  const cores = nav.hardwareConcurrency ?? 8;
  if (memory <= 2 || cores <= 2) rank = 0;
  else if (memory <= 4 && device.touch) rank = Math.min(1, rank);
  const tier = TIERS[rank];
  cached = { ...device, tier };
  return tier;
}

/* ------------------------------------------------------ starts and falls */

/** The 3D map starts to build. Returns the function to call once it runs well or is left on purpose. */
export function watch3dStart(): () => void {
  let settled = false;
  const settle = () => {
    if (settled) return;
    settled = true;
    window.removeEventListener("pagehide", settle);
    document.removeEventListener("visibilitychange", onHidden);
    writeMark(failuresBefore);
  };
  // Leaving the page, or the phone closing it in the background, is not a failure
  const onHidden = () => {
    if (document.visibilityState === "hidden") settle();
  };
  writeMark(failuresBefore + 1);
  window.addEventListener("pagehide", settle);
  document.addEventListener("visibilitychange", onHidden);
  return settle;
}

/** The graphics chip gave up on the 3D map while in use: later visits in this tab start lighter. */
export function note3dFailure(): void {
  failuresBefore = Math.max(1, failuresBefore);
  writeMark(failuresBefore);
  keptFit = null;
  if (cached) cached = { ...cached, tier: "low", fixed: false };
}

/** The visitor asks for 3D again after a fallback to the flat map. */
export function forgive3dFailures(): void {
  failuresBefore = Math.min(1, failuresBefore);
  writeMark(failuresBefore);
}
