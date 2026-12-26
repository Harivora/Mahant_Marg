/**
 * What this device can draw, decided once from the browser.
 * Override in the address with ?view=2d and ?quality=low or ?quality=high.
 */
export interface DeviceProfile {
  webgl: boolean;
  /** Phones and tablets: short of memory, so pictures are stored smaller */
  touch: boolean;
  /** Weak device: no shadows, fewer people and buildings */
  low: boolean;
  /** Open on the flat map */
  start2d: boolean;
}

/**
 * When a page asks for too much, a phone does not report an error: it closes the tab and loads it again,
 * which would go on for ever. So each start of the 3D map leaves a mark that is wiped once it runs well.
 * A mark still there on the next visit means the last try was cut short, and this one asks for less.
 */
const MARK = "campus3d-unfinished";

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

export function readDevice(): DeviceProfile {
  if (cached) return cached;
  const params = new URLSearchParams(window.location.search);
  const nav = navigator as Navigator & { deviceMemory?: number };
  const small = Math.min(window.screen.width, window.screen.height) <= 1100;
  const touch = small && window.matchMedia("(hover: none) and (pointer: coarse)").matches;
  const weak = (nav.hardwareConcurrency ?? 8) <= 2 || (nav.deviceMemory ?? 8) <= (touch ? 3 : 2);
  const quality = params.get("quality");
  failuresBefore = readMark();

  let webgl = false;
  try {
    const probe = document.createElement("canvas");
    const gl = probe.getContext("webgl2"); // the 3D engine needs version 2
    webgl = Boolean(gl);
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    probe.width = probe.height = 1;
  } catch {
    webgl = false;
  }
  cached = {
    webgl,
    touch,
    low: failuresBefore > 0 || (quality === "low" ? true : quality === "high" ? false : weak),
    start2d: params.get("view") === "2d" || failuresBefore > 1,
  };
  return cached;
}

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
  if (cached) cached = { ...cached, low: true };
}

/** The visitor asks for 3D again after a fallback to the flat map. */
export function forgive3dFailures(): void {
  failuresBefore = Math.min(1, failuresBefore);
  writeMark(failuresBefore);
}
