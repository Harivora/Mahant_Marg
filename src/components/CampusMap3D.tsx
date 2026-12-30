"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { EXRLoader } from "three/examples/jsm/loaders/EXRLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Building2,
  Eye,
  Focus,
  Globe2,
  Landmark,
  Map as MapIcon,
  Droplets,
  Presentation,
  X,
  RotateCcw,
} from "lucide-react";
import type { CampusVenue, FlattenedStop, UtsavDay } from "@/types/utsav";
import { MapLoading } from "@/components/MapLoading";
import {
  buildMandirCampus3D,
  createLabelSpriteTexture,
  toWorldXZ,
  type BuiltCampus3D,
} from "@/components/three/buildMandirCampus3D";
import { MANDAP_Z } from "@/components/three/abhishek3D";
import { buildGolfCart3D, type BuiltGolfCart3D } from "@/components/three/buildGolfCart3D";
import { applyWalkPose, showFar } from "@/components/three/buildCampusDevotees3D";
import { buildSky3D } from "@/components/three/sky3D";
import { skipIdleLights } from "@/components/three/lighting3D";
import { buildAmbientVfx, waveFlag } from "@/components/three/vfx3D";
import { buildRajkot3D, CITY_LABELS, type Rajkot3D, type RajkotData } from "@/components/three/rajkot3D";
import { buildNilkanthHall3D, type NilkanthHall3D } from "@/components/three/nilkanthHall3D";
import { buildSabhagruh3D, type Sabhagruh3D, type Visitor } from "@/components/three/sabhagruh3D";
import { buildVisit3D, OUTSIDE, SABHA_DOORS, STAIRS, type Visit3D } from "@/components/three/visit3D";
import { mandapState, mandirDoors, type HallState } from "@/lib/mandir";
import { moonAt, sunAt } from "@/lib/sun";
import { packGeometry } from "@/components/three/packGeometry";
import { canvasTexture, disposeTextures, photosIn, sendPictures, setTextureDetail } from "@/components/three/textureStore";
import { loadStoneFigures } from "@/components/three/stoneFigures3D";
import { DetailKeeper, fewerLamps, freeze, PLANS, plainLight, releasePoints, warmUp } from "@/components/three/smooth3D";
import { earlierFit, keepTier, lighter, note3dFailure, watch3dStart, type Tier } from "@/lib/device";
import { buildRally3D, RALLY_AHEAD, rallyPath, type Rally3D, type RallyPath } from "@/components/three/rally3D";
import { snapToPath, type MapGps } from "@/lib/gps";
import { CAR_SPEED, driveEase, driveSeconds, formatDay, formatInstant, istDateISO, locate, poseOf, type LiveSource } from "@/lib/schedule";

const WHEEL_RADIUS = 0.3;
const HALF_WHEELBASE = 1.15;
// Where the Main Mandir stands and which way it faces (see buildMandirCampus3D)
const MANDIR_X = 22;
const MANDIR_Z = 8;
const MANDIR_COS = Math.cos(0.62);
const MANDIR_SIN = Math.sin(0.62);

export type CameraViewMode = "follow" | "cab" | "orbit" | "top" | "mandir" | "mandap" | "sabha" | "visit" | "city" | "rally";

/** Kalawad Road in the scene (see buildMandirCampus3D) */
const KALAWAD = { x: 6, z: 74, rot: 0.343 };
/** The phone's drive along the road is shown as the arrival rally on these days only; later he may come and go */
const ARRIVAL_FROM = Date.parse("2026-12-31T00:00:00+05:30");
const ARRIVAL_TO = Date.parse("2027-01-02T00:00:00+05:30");

/** Venues that can be seen from inside, and how long the car stands before one first */
type Hall = "sabha" | "mandap";
const HALL_OF: Record<string, Hall | undefined> = { "pramukh-swami-sabhagruh": "sabha", "abhishek-mandapam": "mandap" };
const HALL_WAIT = 12;
/** The round of the Mandir view, in seconds, and when it is inside the Abhishek Mandap */
const MANDIR_ROUND = 72;
const MANDAP_FROM = 41;
const MANDAP_TO = 68;

/** Roaming this near to a door of the Sabhagruh asks whether to go in; a little further off it stops asking */
const DOOR_NEAR = 15;
const DOOR_FAR = 21;

/** What the small card says about a hall: at its door, or while looking round inside */
interface HallCard {
  at: "door" | Hall;
  open: boolean;
  opensAtMs: number | null;
}

/** Views the visitor steers freely */
const isFree = (m: CameraViewMode) => m === "orbit" || m === "city";

interface CampusMap3DProps {
  venues: CampusVenue[];
  currentDay: UtsavDay | null;
  activeStop: FlattenedStop | null;
  theme: "evening" | "sandstone";
  language: "en" | "gu";
  isKioskMode: boolean;
  onSelectVenue: (venueId: string) => void;
  onTrainMoveStateChange?: (moving: boolean) => void;
  onTrainArrivedAtTarget?: (stop: FlattenedStop) => void;
  /** How much detail this device gets (see lib/device.ts) */
  tier: Tier;
  /** The detail was chosen by hand, so measuring must not change it */
  fixedTier?: boolean;
  /** Phones and tablets: smaller pictures, so the map fits in their memory */
  touch?: boolean;
  gpuName?: string;
  /** Show frame times and detail on screen */
  showPerf?: boolean;
  /** Called when WebGL cannot start or the graphics context is lost for good */
  onUnavailable?: () => void;
  /** When set, the car follows this schedule and ignores activeStop for movement */
  live?: LiveSource | null;
  /** Live GPS from the golf car; while set it moves the car instead of the timetable */
  gps?: MapGps | null;
  /** Link of the live video for the big stage screen */
  liveVideoUrl?: string;
  /** The clock on screen: real time, or the demo's */
  getNow: () => number;
  /** Whether the Sabhagruh is open at a moment, and how full */
  sabhaAt: (ms: number) => HallState;
  /** A building to look at that is not on Swamishri's way; `n` makes the same one count again */
  lookAt?: { venueId: string; n: number } | null;
  /** Goes up by one each time the Rally button is pressed */
  rallyPress?: number;
  onRallyChange?: (on: boolean) => void;
}

function createRenderer(): THREE.WebGLRenderer | null {
  try {
    // Smooth edges cost phones next to nothing, and hide that weak ones draw fewer dots
    return new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance", stencil: false });
  } catch {
    return null;
  }
}

export function CampusMap3D({
  venues,
  activeStop,
  theme,
  language,
  isKioskMode,
  onSelectVenue,
  onTrainMoveStateChange,
  onTrainArrivedAtTarget,
  tier: startTier,
  fixedTier = false,
  touch = false,
  gpuName = "",
  showPerf = false,
  onUnavailable,
  live = null,
  gps = null,
  liveVideoUrl,
  getNow,
  sabhaAt,
  lookAt = null,
  rallyPress = 0,
  onRallyChange,
}: CampusMap3DProps) {
  const isEvening = theme === "evening";
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [cameraMode, setCameraMode] = useState<CameraViewMode>("follow");
  /** The build blocks the page for some seconds, so it waits until the loading sign is on screen */
  const [armed, setArmed] = useState(false);
  /** The first picture is drawn */
  const [ready, setReady] = useState(false);
  /** Goes up when the graphics chip drops the map: the scene is then built again, lighter if it was too much */
  const [attempt, setAttempt] = useState<{ n: number; tier: Tier | null }>({ n: 0, tier: null });
  const tier = attempt.tier ?? startTier;
  /** The visitor took hold of the map in a guided view and now moves it freely from there */
  const [grabbed, setGrabbed] = useState(false);
  const grabbedRef = useRef(false);
  const perfRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const raf = requestAnimationFrame(() => {
      timer = setTimeout(() => setArmed(true), 40);
    });
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
  }, []);

  const cameraModeRef = useRef<CameraViewMode>("follow");
  const activeStopRef = useRef<FlattenedStop | null>(activeStop);
  const onSelectVenueRef = useRef(onSelectVenue);
  const onMoveStateRef = useRef(onTrainMoveStateChange);
  const onArrivedRef = useRef(onTrainArrivedAtTarget);
  const onUnavailableRef = useRef(onUnavailable);
  const liveRef = useRef<LiveSource | null>(live);
  const kioskRef = useRef(isKioskMode);
  const gpsRef = useRef<MapGps | null>(gps);
  const languageRef = useRef(language);
  const liveVideoRef = useRef(liveVideoUrl);
  const insideRef = useRef(false);
  const getNowRef = useRef(getNow);
  const rallyPressRef = useRef(rallyPress);
  const onRallyRef = useRef(onRallyChange);
  const sabhaAtRef = useRef(sabhaAt);
  const [hallCard, setHallCard] = useState<HallCard | null>(null);
  const [cardClosed, setCardClosed] = useState(false);
  /** The visitor's own walk into the Sabhagruh, from the pop-up at its door */
  const visitRef = useRef<{ who: Visitor; n: number } | null>(null);
  const visitsRef = useRef(0);
  const fadeRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    liveRef.current = live;
    kioskRef.current = isKioskMode;
    gpsRef.current = gps;
    languageRef.current = language;
    liveVideoRef.current = liveVideoUrl;
    getNowRef.current = getNow;
    rallyPressRef.current = rallyPress;
    onRallyRef.current = onRallyChange;
    sabhaAtRef.current = sabhaAt;
    cameraModeRef.current = cameraMode;
    activeStopRef.current = activeStop;
    onSelectVenueRef.current = onSelectVenue;
    onMoveStateRef.current = onTrainMoveStateChange;
    onArrivedRef.current = onTrainArrivedAtTarget;
    onUnavailableRef.current = onUnavailable;
  }, [cameraMode, activeStop, onSelectVenue, onTrainMoveStateChange, onTrainArrivedAtTarget, onUnavailable, live, gps, language, liveVideoUrl, isKioskMode, getNow, sabhaAt, rallyPress, onRallyChange]);

  const campusRef = useRef<BuiltCampus3D | null>(null);
  const cartRef = useRef<BuiltGolfCart3D | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const pressedKeysRef = useRef<Set<string>>(new Set());
  const touchRoamRef = useRef<{ forward: number; right: number; up: number }>({
    forward: 0,
    right: 0,
    up: 0,
  });

  const rajkotRef = useRef<Rajkot3D | null>(null);
  const savedViewRef = useRef<{ position: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  /** Set when the camera is placed somewhere new on purpose, so walls in between do not matter */
  const jumpRef = useRef(true);
  const [cityReady, setCityReady] = useState(0);
  const currentURef = useRef<number>(0);
  const wheelSpinRef = useRef<number>(0);
  const isMovingRef = useRef<boolean>(false);
  const lastTargetKeyRef = useRef<string | null>(null);
  const animStateRef = useRef<{
    active: boolean;
    startU: number;
    forwardDelta: number;
    startTime: number;
    durationMs: number;
    stop: FlattenedStop | null;
  }>({
    active: false,
    startU: 0,
    forwardDelta: 0,
    startTime: 0,
    durationMs: 0,
    stop: null,
  });

  useEffect(() => {
    const container = mountRef.current;
    if (!container || !armed) return;

    const settleStart = watch3dStart();
    const began = performance.now();
    /** How long each part of loading took, for ?perf=1 */
    const stages: string[] = [];
    const stage = (name: string) => stages.push(`${name} ${((performance.now() - began) / 1000).toFixed(1)}`);
    const plan = PLANS[tier];
    const lowQuality = tier === "medium" || tier === "low"; // built with fewer people, houses and trims
    const saveMemory = touch || tier !== "full";
    disposeTextures(); // anything left by a build that broke off
    setTextureDetail(!saveMemory ? "full" : tier === "low" ? "small" : "compact");
    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;

    const scene = new THREE.Scene();
    const sky = buildSky3D(plan.plain);
    scene.add(sky.mesh);
    scene.fog = new THREE.FogExp2(0xffffff, 0.0013);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.5, 1500);
    camera.position.set(-28, 38, 92);
    cameraRef.current = camera;

    skipIdleLights();
    const renderer = createRenderer();
    if (!renderer) {
      sky.mesh.geometry.dispose();
      (sky.mesh.material as THREE.Material).dispose();
      settleStart();
      onUnavailableRef.current?.();
      return;
    }
    renderer.setSize(width, height);
    // Level within the tier: how sharp, and how small a thing may be to be drawn. Chosen by timing the map itself.
    let level = 0;
    /** Every how many screen refreshes a picture is drawn. An even 30 looks smoother than an uneven 45. */
    let every = 1;
    const setLevel = (n: number) => {
      level = Math.min(plan.levels.length - 1, n);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, plan.levels[level].ratio));
      detail.least = plan.levels[level].least;
      detail.reset();
    };
    const detail = new DetailKeeper(plan.rough);
    setLevel(0);
    renderer.shadowMap.enabled = plan.shadows !== "none";
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false; // see drawShadows()
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = isEvening ? 1.0 : 0.98;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    // Phones take the graphics chip away from pages in the background, and from pages that ask too much of it.
    // Its copy of every picture is gone then, so the scene is built again: as it was after a pause in the
    // background, lighter after a failure in use, and the 2D map takes over if that fails too.
    let shownSince = performance.now();
    const handleVisible = () => {
      if (document.visibilityState === "visible") shownSince = performance.now();
    };
    let rebuildTimer: ReturnType<typeof setTimeout> | undefined;
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(rafId);
      const paused = document.visibilityState === "hidden" || (frame > 0 && performance.now() - shownSince < 1500);
      const rebuild = () => {
        if (document.visibilityState === "hidden") {
          document.addEventListener("visibilitychange", rebuild, { once: true });
          rebuildTimer = undefined;
          return;
        }
        rebuildTimer = setTimeout(() => {
          if (!paused) note3dFailure();
          if (!paused && tier === "low") return onUnavailableRef.current?.();
          setReady(false);
          setAttempt((a) => ({ n: a.n + 1, tier: paused ? a.tier : "low" }));
        }, 300);
      };
      stopRebuild = () => document.removeEventListener("visibilitychange", rebuild);
      rebuild();
    };
    let stopRebuild = () => {};
    document.addEventListener("visibilitychange", handleVisible);
    renderer.domElement.addEventListener("webglcontextlost", handleContextLost);

    let rafId = 0;
    let frame = 0;
    let startedAt = 0;
    let shadowMode = plan.shadows;
    let shadowsDue = true;
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.minDistance = 2.5;
    controls.maxDistance = 9000;
    controls.screenSpacePanning = false;
    controls.panSpeed = 1.45;
    controls.zoomSpeed = 1.25;
    controls.rotateSpeed = 0.9;
    controls.target.set(0, 4, 0);
    controlsRef.current = controls;
    // Dragging, pinching or scrolling in a guided view takes over from there, without a jump
    const handleHold = () => (holding = true);
    const handleLetGo = () => (holding = false);
    const handleGrab = () => {
      if (!holding || isFree(cameraModeRef.current)) return;
      cameraModeRef.current = "orbit";
      grabbedRef.current = true;
      setGrabbed(true);
      setCameraMode("orbit");
    };
    controls.addEventListener("start", handleHold);
    controls.addEventListener("end", handleLetGo);
    controls.addEventListener("change", handleGrab);

    // Keyboard Free-Roam Listeners (WASD / Arrows = Move, E/Space = Up, Q/C = Down, Shift = Fast)
    const keys = pressedKeysRef.current;
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const k = e.key.toLowerCase();
      if (
        ["w", "a", "s", "d", "q", "e", "c", " ", "arrowup", "arrowdown", "arrowleft", "arrowright", "pageup", "pagedown", "shift"].includes(
          k
        )
      ) {
        if (isFree(cameraModeRef.current) && ["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) {
          e.preventDefault();
        }
        keys.add(k);
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.key.toLowerCase());
    };
    const handleBlur = () => {
      keys.clear();
      touchRoamRef.current = { forward: 0, right: 0, up: 0 };
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleBlur);

    // Image-based lighting from a real photographed sky (skipped on weak devices)
    let envTarget: THREE.WebGLRenderTarget | undefined;
    let disposed = false;
    const skyLight = new Promise<void>((done) => {
      if (plan.plain) return done();
      new EXRLoader().load(isEvening ? "/hdri/sunset.exr" : "/hdri/park.exr", (hdr) => {
        if (!disposed) {
          const pmrem = new THREE.PMREMGenerator(renderer);
          envTarget = pmrem.fromEquirectangular(hdr);
          pmrem.dispose();
          scene.environment = envTarget.texture;
          scene.environmentIntensity = sky.light.environment;
          // The environment now supplies most of the ambient light
          hemiShare = 0.55;
          litAt = 0;
        }
        hdr.dispose();
        done();
      }, undefined, () => done());
    });

    // Sun (or low evening sun) and sky light, matched to the sky shader's sun position
    const hemi = new THREE.HemisphereLight();
    let hemiShare = 1;
    let litAt = 0;
    scene.add(hemi);

    const sun = new THREE.DirectionalLight();
    sun.castShadow = plan.shadows !== "none";
    const shadowSize = Math.min(renderer.capabilities.maxTextureSize, plan.shadowSize);
    sun.shadow.mapSize.set(shadowSize, shadowSize);
    sun.shadow.camera.near = 20;
    sun.shadow.camera.far = 420;
    const d = 165;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.35;
    sun.shadow.radius = 1.6;
    scene.add(sun);

    const campus = buildMandirCampus3D(venues, isEvening, lowQuality);
    scene.add(campus.root);
    campusRef.current = campus;


    const cart = buildGolfCart3D(isEvening);
    scene.add(cart.root);
    cartRef.current = cart;

    // Light for the real moment in Rajkot, or for the demo clock's moment while a demo runs
    const farGround = campus.root.getObjectByName("farGround") as THREE.Mesh | undefined;
    let doorsWant = 1;
    let doorsNow = -1;
    const setDaylight = () => {
      const now = getNowRef.current();
      const { altitude, azimuth } = sunAt(now);
      sky.setSun(altitude, azimuth);
      const moon = moonAt(now);
      sky.setMoon(moon.altitude, moon.azimuth);
      const l = sky.light;
      sun.position.copy(l.direction).multiplyScalar(210);
      sun.color.copy(l.key);
      sun.intensity = l.keyIntensity;
      hemi.color.copy(l.hemiSky);
      hemi.groundColor.copy(l.hemiGround);
      hemi.intensity = l.hemiIntensity * hemiShare;
      scene.environmentIntensity = l.environment;
      const doors = mandirDoors(now);
      doorsWant = doors.open ? 1 : 0;
      if (doors.opensAtMs !== null) {
        const at = formatInstant(doors.opensAtMs, languageRef.current);
        campus.shrineDoors.say(languageRef.current === "gu" ? `${at} વાગ્યે ખુલશે` : `Opens ${at}`);
      }
      (scene.fog as THREE.FogExp2).color.copy(l.horizon);
      (farGround?.material as THREE.MeshBasicMaterial | undefined)?.color.copy(l.far);
    };
    setDaylight();

    // The rest of Rajkot arrives after the campus is on screen
    let rajkot: Rajkot3D | null = null;
    const cityLoad = new AbortController();
    const cityIn = fetch("/data/rajkot.json", { signal: cityLoad.signal })
      .then((res) => (res.ok ? (res.json() as Promise<RajkotData>) : Promise.reject(new Error(String(res.status)))))
      .then((data) => {
        if (disposed) return;
        campus.city.addStretch(data).forEach((f) => campus.walls.addBox(f.x, f.z, f.w, f.d, f.h, f.rotY));
        rajkot = buildRajkot3D(data, {
          isEvening,
          lowQuality,
          house: campus.city.house,
          label: (text, strong) => createLabelSpriteTexture(text, "", strong, isEvening),
        });
        rajkotRef.current = rajkot;
        scene.add(rajkot.group);
        setCityReady((n) => n + 1);
        if (prepared) prepare(); // it came late, on a slow line
      })
      .catch((e: unknown) => {
        // the campus works without it
        if (!cityLoad.signal.aborted) console.error("Rajkot city did not load", e);
      });

    const vfx = buildAmbientVfx({ isEvening, lowQuality, center: new THREE.Vector3(22, 0, 8) });
    scene.add(vfx.group);

    const initVenueId = activeStopRef.current?.venue.id || venues[0]?.id || "entry-gate";
    const initU = campus.stationUByVenueId.get(initVenueId) ?? 0;
    currentURef.current = initU;

    const totalLen = campus.trackCurve.getLength();
    const wrapU = (u: number) => ((u % 1) + 1) % 1;
    const frontAxle = new THREE.Vector3();
    const rearAxle = new THREE.Vector3();
    // Places the cart with its front and rear axles on the path, so it turns along the path
    const syncCart = () => {
      const u = currentURef.current;
      const du = HALF_WHEELBASE / totalLen;
      const uf = wrapU(u + du);
      const ur = wrapU(u - du);
      frontAxle.copy(campus.trackCurve.getPointAt(uf));
      rearAxle.copy(campus.trackCurve.getPointAt(ur));
      cart.root.position.lerpVectors(rearAxle, frontAxle, 0.5);
      cart.root.lookAt(cart.root.position.clone().add(frontAxle).sub(rearAxle));
    };
    syncCart();
    const cartForward = new THREE.Vector3();

    // The arrival rally: made the first time it is wanted. `run.s` is the golf car's place on the way, in metres.
    let way: RallyPath | null = null;
    let rally: Rally3D | null = null;
    let run: { live: boolean; s: number; speed: number; still: number; lost: number; shot: string; since: number } | null = null;
    let liveRallyDone = false;
    let pressSeen = rallyPressRef.current;
    let fade = 0;
    let afterFade: (() => void) | null = null;
    const mandirU = campus.stationUByVenueId.get("main-mandir") ?? 0.12;
    const theWay = () => (way ??= rallyPath(campus.trackCurve, mandirU, KALAWAD));
    const setRallyView = (mode: CameraViewMode) => {
      cameraModeRef.current = mode;
      grabbedRef.current = false;
      setGrabbed(false);
      setCameraMode(mode);
    };
    const startRally = (isLive: boolean, s: number) => {
      const path = theWay();
      if (!rally) {
        rally = buildRally3D(path, { isEvening, light: lowQuality || plan.plain, shadows: shadowMode === "live" });
        if (plan.plain) plainLight(rally.group);
        scene.add(rally.group);
      }
      rally.group.visible = true;
      campus.city.clearWay(true);
      cart.escorts.forEach((e) => (e.group.visible = false)); // they walk beside the car inside, not on the road
      animStateRef.current.active = false;
      run = { live: isLive, s, speed: 0, still: 0, lost: 0, shot: "", since: 0 };
      if (!isLive || cameraModeRef.current === "follow") setRallyView("rally");
      onRallyRef.current?.(true);
    };
    const endRally = () => {
      if (!run) return;
      if (run.live) liveRallyDone = true;
      run = null;
      if (rally) rally.group.visible = false;
      campus.city.clearWay(false);
      campus.gate3.setOpen(0);
      cart.escorts.forEach((e) => (e.group.visible = true));
      isMovingRef.current = false;
      onMoveStateRef.current?.(false);
      liveFirst = true;
      syncCart();
      if (cameraModeRef.current === "rally") setRallyView("follow");
      onRallyRef.current?.(false);
    };
    /** Moves the rally on. True while it, and not the timetable, places the golf car. */
    let rallyAt = 0;
    const moveRally = (tSec: number): boolean => {
      // Real time, also where pictures come slowly: the live line must not fall behind
      const dt = THREE.MathUtils.clamp(tSec - rallyAt, 0, 0.4);
      rallyAt = tSec;
      if (pressSeen !== rallyPressRef.current) {
        pressSeen = rallyPressRef.current;
        if (!run) afterFade ??= () => startRally(false, theWay().start);
        else if (cameraModeRef.current !== "rally") setRallyView("rally");
        else if (!run.live) afterFade ??= endRally;
      }
      const g = gpsRef.current;
      const now = getNowRef.current();
      if (g?.kind === "road" && !run?.live && !liveRallyDone && !afterFade && now > ARRIVAL_FROM && now < ARRIVAL_TO) {
        const { s, off } = theWay().nearest(g.x, g.z);
        if (off < 45 && s < theWay().gate - 8) afterFade = () => {
          if (run) endRally();
          startRally(true, s);
        };
      }
      if (afterFade) {
        fade = Math.min(1, fade + dt / 0.4);
        if (fade === 1) {
          afterFade();
          afterFade = null;
        }
      } else if (fade > 0) fade = Math.max(0, fade - dt / 0.6);
      else if (!run) return false;
      if (fadeRef.current && cameraModeRef.current !== "visit") fadeRef.current.style.opacity = String(fade);
      if (!run || !rally) return false;

      const path = theWay();
      const before = run.s;
      if (run.live) {
        const target = g?.kind === "road" ? path.nearest(g.x, g.z).s : null;
        run.lost = target === null ? run.lost + dt : 0;
        if (target !== null) {
          const gap = Math.min(target, path.end) - run.s;
          // GPS wanders a few metres: never roll back for that
          if (gap > 0) run.s += Math.min(gap * (1 - Math.exp(-0.9 * dt)), 15 * dt);
          else if (gap < -40) run.s += gap;
        } else if (run.s > path.gate - 30) run.s = Math.min(path.end, run.s + 3.5 * dt); // in the campus: on to the Mandir
        else if (run.lost > 120) afterFade ??= endRally;
      } else {
        const lead = run.s + RALLY_AHEAD;
        const want = run.s > path.gate - 22 ? 4.2 : lead > path.gate - 30 ? 7 : 10;
        run.speed += THREE.MathUtils.clamp(want - run.speed, -3 * dt, 2.2 * dt);
        const brake = Math.sqrt(2 * 0.9 * Math.max(0, path.end - run.s));
        run.s = Math.min(path.end, run.s + Math.min(run.speed, brake + 0.05) * dt);
      }
      run.still = run.s > path.end - 5 && run.s - before < 0.3 * dt ? run.still + dt : 0;
      if (run.still > (run.live ? 45 : 7)) afterFade ??= endRally;
      isMovingRef.current = run.s - before > 0.2 * dt;
      wheelSpinRef.current += (run.s - before) / WHEEL_RADIUS;
      path.at(run.s + HALF_WHEELBASE, frontAxle);
      path.at(run.s - HALF_WHEELBASE, rearAxle);
      cart.root.position.lerpVectors(rearAxle, frontAxle, 0.5);
      cart.root.lookAt(cart.root.position.clone().add(frontAxle).sub(rearAxle));
      campus.gate3.setOpen(THREE.MathUtils.smoothstep(run.s + RALLY_AHEAD, path.gate - 60, path.gate - 25));
      rally.place(run.s, tSec);
      return true;
    };
    const [shotA, shotB, along] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    let filmedAt = 0;
    /** The rally's own pictures: the whole line from above, its head, Swamishri, the gate from outside and inside */
    const filmRally = (tSec: number) => {
      if (!run) return;
      const path = theWay();
      const { s } = run;
      const lead = s + RALLY_AHEAD;
      const tall = THREE.MathUtils.clamp(1.35 / camera.aspect, 1, 1.9);
      const beat = tSec % 27;
      const shot = s > path.gate + 9 ? "mandir" : s > path.gate - 24 ? "home" : lead > path.gate - 12 ? (beat % 20 < 13 ? "gate" : "court") : beat < 13 ? "whole" : beat < 19 ? "head" : "swami";
      if (shot !== run.shot) [run.shot, run.since] = [shot, tSec];
      /** A point beside the way: `out` metres to the right of travel */
      const beside = (m: number, out: number, y: number, to: THREE.Vector3) => {
        path.at(m, to);
        path.at(m + 3, along).sub(to).setY(0).normalize();
        return to.set(to.x - along.z * out, y, to.z + along.x * out);
      };
      if (shot === "whole") {
        beside(lead + 30 * tall, 13, 27 * tall, shotA);
        beside(lead - 62, 2, 0, shotB);
      } else if (shot === "head") {
        beside(lead + 13 * tall, 5.5 / tall, 2.6 * tall, shotA);
        beside(lead - 9, 0, 1.6, shotB);
      } else if (shot === "swami") {
        beside(s + 7.5 * tall, 8.5 * tall, 3.4 * tall, shotA);
        beside(s - 1, 0, 1.4, shotB);
      } else if (shot === "gate") {
        beside(path.gate - 50, 20 * tall, 38 * tall, shotA);
        beside(path.gate - 15, -7, 0, shotB);
      } else if (shot === "court" || shot === "home") {
        // From the courtyard, over the way in
        path.at(path.gate, shotB);
        shotA.set(shotB.x - 12, 6.2 * tall, shotB.z - 19 * tall);
        if (shot === "home") shotB.lerp(cart.root.position, 0.6);
        shotB.y = 1.4;
      } else {
        // Swamishri before the Mandir
        const p = cart.root.position;
        beside(s + 3.9 * tall, 4.4, 2.3, shotA);
        shotB.set(p.x, 1.75, p.z);
      }
      // Cuts between pictures are clean; within one the camera glides
      const glide = tSec === run.since ? 1 : 1 - Math.exp(-7 * Math.min(0.5, tSec - filmedAt));
      filmedAt = tSec;
      camera.position.lerp(shotA, glide);
      controls.target.lerp(shotB, glide);
      camera.lookAt(controls.target);
    };

    // Click picking on 3D buildings & signposts
    const raycaster = new THREE.Raycaster();
    const pointerDownPos = { x: 0, y: 0 };
    const handlePointerDown = (ev: PointerEvent) => {
      pointerDownPos.x = ev.clientX;
      pointerDownPos.y = ev.clientY;
    };
    const handlePointerUp = (ev: PointerEvent) => {
      if (insideRef.current) return; // the campus is not in the picture
      if (Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((ev.clientX - rect.left) / rect.width) * 2 - 1,
        -((ev.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, camera);
      const targets = [
        ...Array.from(campus.landmarkGroups.values()),
        ...Array.from(campus.labelSprites.values()),
      ];
      const hits = raycaster.intersectObjects(targets, true);
      if (hits.length > 0) {
        let obj: THREE.Object3D | null = hits[0].object;
        while (obj && !obj.userData?.venueId) {
          obj = obj.parent;
        }
        if (obj?.userData?.venueId) {
          onSelectVenueRef.current(obj.userData.venueId as string);
        }
      }
    };

    renderer.domElement.addEventListener("pointerdown", handlePointerDown);
    renderer.domElement.addEventListener("pointerup", handlePointerUp);

    // Pramukh Swami Sabhagruh and the Abhishek Mandap from the inside, each built when somebody first goes in
    let hall: Sabhagruh3D | null = null;
    let mandap: NilkanthHall3D | null = null;
    let parkedFor = 0;
    /** The visitor on the way in, and for how long already */
    let visit: Visit3D | null = null;
    let visitNo = -1;
    let visitFor = 0;
    const endVisit = () => {
      visit?.dispose();
      visit = null;
      if (fadeRef.current) fadeRef.current.style.opacity = "0";
    };
    let cardKey = "";
    const showCard = (card: HallCard | null) => {
      const key = card ? `${card.at}|${card.open}|${card.opensAtMs}` : "";
      if (key === cardKey) return;
      if (card?.at !== (cardKey.split("|")[0] || undefined)) setCardClosed(false);
      cardKey = key;
      setHallCard(card);
    };
    const ro = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 600;
      camera.aspect = w / h;
      // Keep the subject in the part of the screen the cards leave free
      if (w < h) camera.setViewOffset(w, h, 0, h * 0.15, w, h);
      else if (h < 460) camera.setViewOffset(w, h, -Math.min(w * 0.22, 160), 0, w, h); // clear of the left column
      else camera.clearViewOffset();
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      hall?.resize(w, h);
      mandap?.resize(w, h);
      visit?.resize(w, h);
    });
    ro.observe(container);

    let mandirSince = 0;
    let prepared = false;
    let holding = false; // a finger or the mouse is on the map
    const taken = new Set<THREE.Object3D>();
    const cameraBefore = new THREE.Vector3();
    const cameraSafe = new THREE.Vector3(); // where the camera last stood, clear of walls
    const freed = new THREE.Vector3();
    const personAt = new THREE.Vector3();
    const gaze = new THREE.Vector3();
    let liveFirst = true;
    let lastSnap: number | null = null;
    // Path points in the ground plane, for snapping GPS positions onto the path
    const pathSamples = Array.from({ length: 900 }, (_, i) => {
      const p = campus.trackCurve.getPointAt(i / 900);
      return { x: p.x, y: p.z };
    });
    // Street traffic and people are drawn only where the camera looks
    const viewMatrix = new THREE.Matrix4();
    const viewFrustum = new THREE.Frustum();
    const viewBall = new THREE.Sphere();
    const inView = (x: number, y: number, z: number, r: number) => {
      viewBall.center.set(x, y, z);
      viewBall.radius = r;
      return viewFrustum.intersectsSphere(viewBall);
    };
    let prevMode: CameraViewMode = cameraModeRef.current;
    // Lamps come on at sunset by building the evening scene: keep the visitor's view through that
    jumpRef.current = true;
    if (savedViewRef.current) {
      camera.position.copy(savedViewRef.current.position);
      controls.target.copy(savedViewRef.current.target);
    }
    const prevCartPos = new THREE.Vector3();
    const cartForwardNow = new THREE.Vector3(0, 0, 1);
    let prevCartSpeed = 0;
    let suspPitch = 0;
    let suspRoll = 0;
    let prevLiveTarget = 0;
    let prevNow = performance.now();
    const desiredCamPos = new THREE.Vector3();
    const desiredLookAt = new THREE.Vector3();
    const spot = new THREE.Vector3();
    /** A point given in the Mandir's own measure. */
    const onMandir = (out: THREE.Vector3, x: number, y: number, z: number) =>
      out.set(MANDIR_X + x * MANDIR_COS + z * MANDIR_SIN, y, MANDIR_Z - x * MANDIR_SIN + z * MANDIR_COS);
    /** Leads the view to the Abhishek Mandap: 0 leaves it as it is, 1 is before the doors, 2 right at them. */
    const abhishekView = (k: number) => {
      if (k <= 0) return;
      const [out, inside] = [Math.min(1, k), Math.max(0, k - 1)];
      const mix = THREE.MathUtils.lerp;
      desiredCamPos.lerp(onMandir(spot, mix(-31, -24.2, inside), mix(4, 2, inside), mix(8, MANDAP_Z, inside)), out);
      desiredLookAt.lerp(onMandir(spot, mix(-18, -19.6, inside), mix(2.4, 1.8, inside), MANDAP_Z), out);
    };
    /** How much of the line from the car to a camera spot is free of walls and tree crowns, 0 to 1. */
    const clearShare = (from: THREE.Vector3, x: number, y: number, z: number) => {
      const [dx, dy, dz] = [x - from.x, y - 1.5, z - from.z];
      const far = Math.hypot(dx, dy, dz);
      for (let d = 2.6; d < far + 0.8; d += 0.45) {
        const k = d / far;
        const [px, py, pz] = [from.x + dx * k, 1.5 + dy * k, from.z + dz * k];
        if (campus.walls.hits(px, py, pz)) return Math.min(1, (d - 2.6) / far);
        // The nearer a tree stands to the lens, the more of the picture it covers
        const wide = 0.9 + 0.9 * k;
        if (py > 2.2 && py < 10 && campus.obstacles.some((o) => Math.hypot(px - o.x, pz - o.z) < o.r * wide)) return Math.min(1, (d - 2.6) / far);
      }
      return 1;
    };
    /**
     * Where the camera stands by the parked car: as straight before the venue and as far back as it can with a
     * free view of the car. Where trees or towers are in the way it comes closer first, then goes to the side.
     */
    let parkedKey = "";
    let parkedTurn = 0;
    let parkedSway = 0.55;
    let parkedNear = 1;
    const findParkedView = (key: string, car: THREE.Vector3, vx: number, vz: number, back: number, y: number, closest: number) => {
      if (key === parkedKey) return;
      parkedKey = key;
      const step = Math.PI / 18;
      let best = -Infinity;
      for (const near of [1, 0.85, 0.7, 0.55, 0.45]) {
        if (near < 1 && back * near < closest) continue;
        const free = Array.from({ length: 36 }, (_, i) => {
          const [c, n] = [Math.cos(i * step), Math.sin(i * step)];
          const d = back * near;
          return clearShare(car, car.x + (-vx * c + vz * n) * d, Math.max(3.4, y * near), car.z + (-vz * c - vx * n) * d);
        });
        for (const wide of [3, 2, 1]) {
          for (let i = -18; i < 18; i++) {
            let least = 1;
            for (let k = -wide; k <= wide; k++) least = Math.min(least, free[(i + k + 72) % 36]);
            const score = least * 10 + wide * 0.4 - Math.abs(i) * 0.3 - (1 - near) * 3;
            if (score <= best) continue;
            best = score;
            parkedTurn = i * step;
            parkedSway = wide * step;
            parkedNear = near;
          }
        }
      }
    };
    let chaseSide = 1;
    const roamFwd = new THREE.Vector3();
    const roamRight = new THREE.Vector3();
    const roamDelta = new THREE.Vector3();
    const worldUp = new THREE.Vector3(0, 1, 0);

    const animate = (now: number) => {
      // Never negative: the first frame can carry a timestamp from before the scene finished building
      const dt = THREE.MathUtils.clamp((now - prevNow) / 1000, 0, 0.05);
      prevNow = now;
      const tSec = now * 0.001;

      const anim = animStateRef.current;
      const liveSrc = liveRef.current;
      if (moveRally(tSec)) {
        // the golf car is on its way in from Kotecha Circle
      } else if (liveSrc) {
        anim.active = false;
        // Clock-driven: place the car from the schedule and let it chase that spot smoothly
        const pose = poseOf(locate(liveSrc.schedule, liveSrc.getNow()));
        const ua = campus.stationUByVenueId.get(pose.fromVenueId);
        const ub = campus.stationUByVenueId.get(pose.toVenueId);
        // Live GPS, when the phone in the car is sending, wins over the timetable
        const g = gpsRef.current;
        let gpsTarget: number | null = null;
        if (g?.kind === "venue") gpsTarget = campus.stationUByVenueId.get(g.venueId) ?? null;
        else if (g?.kind === "point") {
          const { wx, wz } = toWorldXZ(g.x, g.y);
          lastSnap = snapToPath({ x: wx, y: wz }, pathSamples, lastSnap, 3);
          gpsTarget = lastSnap / pathSamples.length;
        } else lastSnap = null;
        if (gpsTarget !== null) {
          // GPS can step back a little (or the car can reverse), so move the short way round
          const cur = currentURef.current;
          let delta = wrapU(gpsTarget - cur);
          if (delta > 0.5) delta -= 1;
          const step = liveFirst
            ? delta
            : Math.sign(delta) * Math.min(Math.abs(delta) * (1 - Math.exp(-3 * dt)), (CAR_SPEED * 2.5 * dt) / totalLen);
          liveFirst = false;
          prevLiveTarget = gpsTarget;
          currentURef.current = wrapU(cur + step);
          wheelSpinRef.current += (step * totalLen) / WHEEL_RADIUS;
          syncCart();
          const speed = dt > 0 ? (Math.abs(step) * totalLen) / dt : 0;
          const moving = isMovingRef.current ? speed > 0.12 : speed > 0.3;
          if (moving !== isMovingRef.current) {
            isMovingRef.current = moving;
            onMoveStateRef.current?.(moving);
            if (!moving && activeStopRef.current) onArrivedRef.current?.(activeStopRef.current);
          }
        } else if (ua !== undefined && ub !== undefined) {
          const target = wrapU(ua + wrapU(ub - ua) * driveEase(pose.progress));
          const cur = currentURef.current;
          const delta = wrapU(target - cur);
          let step: number;
          // How fast the clock itself moves the target; the car may go a little quicker to catch up
          const trackSpeed = dt > 0 ? (wrapU(target - prevLiveTarget) * totalLen) / dt : 0;
          prevLiveTarget = target;
          if (liveFirst || (delta > 0.5 && delta < 0.998)) {
            // First frame, or the clock jumped backwards: place the car directly
            step = delta;
            liveFirst = false;
          } else {
            const cap = Math.max(CAR_SPEED * 1.3, trackSpeed * 1.3);
            step = Math.min(delta * (1 - Math.exp(-6 * dt)), (cap * dt) / totalLen);
          }
          currentURef.current = wrapU(cur + step);
          wheelSpinRef.current += (step * totalLen) / WHEEL_RADIUS;
          syncCart();
          const speed = dt > 0 ? (step * totalLen) / dt : 0;
          const moving = isMovingRef.current ? speed > 0.12 : speed > 0.3;
          if (moving !== isMovingRef.current) {
            isMovingRef.current = moving;
            onMoveStateRef.current?.(moving);
            if (!moving && activeStopRef.current) onArrivedRef.current?.(activeStopRef.current);
          }
        }
      } else if (anim.active) {
        const progress = Math.min(1, (now - anim.startTime) / anim.durationMs);
        const eased = driveEase(progress);
        const nextUnwrapped = anim.startU + anim.forwardDelta * eased;
        currentURef.current = wrapU(nextUnwrapped);
        wheelSpinRef.current = (nextUnwrapped * totalLen) / WHEEL_RADIUS;
        syncCart();

        if (progress >= 1) {
          anim.active = false;
          isMovingRef.current = false;
          onMoveStateRef.current?.(false);
          if (anim.stop) onArrivedRef.current?.(anim.stop);
        }
      }

      cart.wheels.forEach((w) => {
        w.rotation.x = wheelSpinRef.current;
      });
      // Sants walk in step with the car while it moves, and stand still when it stops
      const walking = isMovingRef.current;
      cart.escorts.forEach((e) => {
        const stride = walking ? Math.sin(wheelSpinRef.current * 0.55 + e.phase) * 0.36 : 0;
        applyWalkPose(e, stride, 0.25);
      });
      // Swamishri's gentle blessing
      cart.blessingArm.rotation.z = -0.35 - Math.sin(tSec * 1.3) * 0.05;
      cart.blessingElbow.rotation.x = -1.75 + Math.sin(tSec * 1.3 + 0.8) * 0.1;

      campus.animatedFlags.forEach((flag, idx) => waveFlag(flag, tSec, idx * 1.3));
      sky.update(tSec);
      if (now - litAt > 250) {
        litAt = now;
        setDaylight();
      }
      if (doorsNow !== doorsWant) {
        const step = doorsNow < 0 ? 1 : dt / 3;
        doorsNow = THREE.MathUtils.clamp(doorsNow + Math.sign(doorsWant - doorsNow) * step, Math.min(doorsWant, Math.max(doorsNow, 0)), Math.max(doorsWant, doorsNow));
        campus.shrineDoors.set(THREE.MathUtils.smoothstep(doorsNow, 0, 1));
        campus.shrineDoors.group.updateMatrixWorld(true); // the campus around them is taken to stand still
      }
      campus.windUniform.value = tSec;
      viewMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      viewFrustum.setFromProjectionMatrix(viewMatrix);
      campus.updateTraffic(tSec, inView);
      vfx.update(tSec, dt);

      // Suspension: the body bobs over bumps, noses down when braking and leans into curves
      {
        const pos = cart.root.position;
        const moved = Math.hypot(pos.x - prevCartPos.x, pos.z - prevCartPos.z);
        const speed = dt > 0 ? moved / dt : 0;
        const heading = Math.atan2(cartForwardNow.x, cartForwardNow.z);
        cart.root.getWorldDirection(cartForwardNow);
        const newHeading = Math.atan2(cartForwardNow.x, cartForwardNow.z);
        let dHead = newHeading - heading;
        dHead = Math.atan2(Math.sin(dHead), Math.cos(dHead));
        const yawRate = dt > 0 ? dHead / dt : 0;
        const accel = dt > 0 ? (speed - prevCartSpeed) / dt : 0;
        prevCartSpeed = THREE.MathUtils.lerp(prevCartSpeed, speed, 0.2);
        const k = 1 - Math.exp(-6 * dt);
        suspPitch = THREE.MathUtils.lerp(suspPitch, THREE.MathUtils.clamp(-accel * 0.012, -0.045, 0.045), k);
        suspRoll = THREE.MathUtils.lerp(suspRoll, THREE.MathUtils.clamp(-yawRate * Math.min(speed, 6) * 0.008, -0.05, 0.05), k);
        const bob = Math.min(speed, 5) * 0.0045 * Math.sin(wheelSpinRef.current * 2.3);
        cart.body.rotation.x = suspPitch;
        cart.body.rotation.z = suspRoll;
        cart.body.position.y = bob;
        prevCartPos.copy(pos);
      }

      // Living Haribhaktos & Sants: gentle darshan pranam bow + smooth courtyard stroll
      campus.animatedDarshans.forEach((d) => {
        const figure = d.torso.parent!;
        const away = camera.position.distanceTo(personAt.setFromMatrixPosition(figure.matrixWorld));
        figure.visible = away < 95 * plan.reach; // smaller than a few pixels beyond this
        const isFar = away > 26 * plan.reach;
        showFar(figure, d.far, isFar ? 0 : -1);
        if (isFar || !figure.visible) return;
        const bow = Math.sin(tSec * 1.45 + d.phase) * 0.05;
        d.head.rotation.x = 0.14 + bow;
        d.torso.rotation.x = 0.04 + bow * 0.6;
        figure.updateMatrixWorld(true);
      });
      campus.animatedWalkers.forEach((w) => {
        const raw = ((tSec * w.speed * 0.14 + w.phase) % 2 + 2) % 2;
        const forward = raw <= 1;
        const tWalk = forward ? raw : 2 - raw;
        w.group.position.lerpVectors(w.start, w.end, tWalk);
        const headingDx = forward ? w.end.x - w.start.x : w.start.x - w.end.x;
        const headingDz = forward ? w.end.z - w.start.z : w.start.z - w.end.z;
        w.group.rotation.y = Math.atan2(headingDx, headingDz);
        const away = camera.position.distanceTo(personAt.setFromMatrixPosition(w.group.matrixWorld));
        w.group.visible = away < 95 * plan.reach;
        const stride = Math.sin(tSec * w.speed * 7.2 + w.phase);
        if (!w.group.visible) return;
        if (away > 30 * plan.reach) {
          showFar(w.group, w.far, stride > 0.4 ? 0 : stride < -0.4 ? 2 : 1);
          return w.group.updateMatrixWorld(true);
        }
        showFar(w.group, w.far, -1);
        applyWalkPose(w, stride * 0.42);
        w.group.updateMatrixWorld(true);
      });
      campus.updatePeople();
      walkerSpots?.update();

      // THE CAMERA VIEWS
      const mode = cameraModeRef.current;
      // Inside a hall: on request, when the car has stood at its door for a little while, or on the Mandir round
      const doorOf = isMovingRef.current || run ? undefined : HALL_OF[activeStopRef.current?.venue.id ?? ""];
      parkedFor = doorOf ? parkedFor + dt : 0;
      const round = (tSec - mandirSince) % MANDIR_ROUND;
      const trip = mode === "visit" ? visitRef.current : null;
      if (!trip && visit) endVisit();
      if (trip && visitNo !== trip.n) {
        endVisit();
        visit = buildVisit3D(trip.who);
        visit.resize(container.clientWidth || 800, container.clientHeight || 600);
        visitNo = trip.n;
        visitFor = 0;
        if (hall) hall.leave();
      }
      const toHall = OUTSIDE + STAIRS;
      if (visit && trip) {
        const before = visitFor;
        visitFor += dt;
        // Dark for a moment at each door
        const gap = Math.min(Math.abs(visitFor - OUTSIDE), Math.abs(visitFor - toHall));
        if (fadeRef.current) fadeRef.current.style.opacity = String(THREE.MathUtils.clamp(1.15 - gap / 0.4, 0, 1));
        if (before < OUTSIDE && visitFor >= OUTSIDE) visit.goneIn();
      }
      const hallNow = sabhaAtRef.current(getNowRef.current());
      const mandapNow = mandapState(getNowRef.current());
      const inside: Hall | undefined =
        mode === "sabha" || (trip && visitFor >= toHall)
          ? "sabha"
          : mode === "mandap"
            ? mode
            : mode === "follow" && parkedFor > HALL_WAIT
              ? doorOf
              : mode === "mandir" && prevMode === "mandir" && round > MANDAP_FROM && round < MANDAP_TO
                ? "mandap"
                : undefined;
      insideRef.current = !!inside || !!trip;
      if (mode === "sabha") showCard({ at: "sabha", ...hallNow });
      else if (mode === "mandap") showCard({ at: "mandap", ...mandapNow });
      else if (isFree(mode)) {
        const reach = cardKey.startsWith("door") ? DOOR_FAR : DOOR_NEAR;
        const near = camera.position.y < 13 && SABHA_DOORS.some((d) => Math.hypot(camera.position.x - d.x, camera.position.z - d.z) < reach);
        showCard(near ? { at: "door", ...hallNow } : null);
      } else showCard(null);
      if (visit && trip && !inside && visitFor >= OUTSIDE) {
        visit.stairs(renderer, visitFor - OUTSIDE);
        prevMode = mode;
        return;
      }
      if (inside !== "sabha") hall?.leave();
      if (inside !== "mandap") mandap?.leave();
      if (inside) {
        const { clientWidth, clientHeight } = container;
        const [w, h] = [clientWidth || 800, clientHeight || 600];
        const light = lowQuality || Math.min(w, h) < 600;
        controls.enabled = false;
        if (inside === "sabha") {
          if (!hall) {
            hall = buildSabhagruh3D({ overlay: container, dom: renderer.domElement, light });
            hall.resize(w, h);
          }
          hall.setVideo(liveVideoRef.current);
          hall.setFill(hallNow.fill, hallNow.open);
          if (visit && trip) {
            if (visitFor - dt < toHall) hall.welcome(trip.who);
            hall.render(renderer, tSec, true);
            // Seated: from here the visitor looks round freely
            if (hall.settled()) {
              visitRef.current = null;
              cameraModeRef.current = "sabha";
              setCameraMode("sabha");
            }
          } else hall.render(renderer, tSec, mode === "sabha");
        } else {
          if (!mandap) {
            mandap = buildNilkanthHall3D({ dom: renderer.domElement, light });
            mandap.resize(w, h);
          }
          mandap.setPeople(mandapNow.open);
          mandap.render(renderer, tSec, mode === "mandap");
        }
        prevMode = mode;
        return;
      }
      if (mode !== prevMode) {
        // Entering free orbit: start from a clear three-quarter view of the whole campus
        if (mode === "orbit" && !grabbedRef.current) {
          camera.position.set(52, 40, 96);
          controls.target.set(10, 5, 2);
        }
        // Kotecha Circle in front, with the Mandir further up Kalawad Road. Zoom out for all of Rajkot.
        if (mode === "city") {
          camera.position.set(-444, 52, 271);
          if (camera.aspect < 1) controls.target.set(-372, 0, 203); // tall screens: the circle itself
          else controls.target.set(-331, 2, 188);
        }
        if (mode === "mandir") mandirSince = tSec;
        prevMode = mode;
        jumpRef.current = true;
      }
      if (isFree(mode)) {
        controls.enabled = true;
        // The glide after letting go lasts as long at 30 pictures a second as at 60
        controls.dampingFactor = 1 - Math.exp(-6.5 * dt);
        // Wheel, pinch and drag move the camera between frames: check that path against the walls too
        if (jumpRef.current) jumpRef.current = false;
        else if (camera.position.distanceToSquared(cameraSafe) > 1e-8) {
          campus.walls.move(cameraSafe, camera.position, freed);
          camera.position.copy(freed);
        }
        // Always leave room to zoom on: the view point moves ahead of the camera
        gaze.subVectors(controls.target, camera.position);
        if (gaze.lengthSq() < 25) controls.target.copy(camera.position).addScaledVector(gaze.normalize(), 5);
        // Apply 6-DOF Free-Roam movement (WASD / Arrows / Q-E Up-Down / Touch D-Pad)
        let fwd = touchRoamRef.current.forward;
        let rgt = touchRoamRef.current.right;
        let upv = touchRoamRef.current.up;
        if (keys.has("w") || keys.has("arrowup")) fwd += 1;
        if (keys.has("s") || keys.has("arrowdown")) fwd -= 1;
        if (keys.has("d") || keys.has("arrowright")) rgt += 1;
        if (keys.has("a") || keys.has("arrowleft")) rgt -= 1;
        if (keys.has("e") || keys.has(" ") || keys.has("pageup")) upv += 1;
        if (keys.has("q") || keys.has("c") || keys.has("pagedown")) upv -= 1;

        if (fwd !== 0 || rgt !== 0 || upv !== 0) {
          const mult = (keys.has("shift") ? 2.2 : 1.0) * Math.max(1, camera.position.y / 70);
          roamFwd.subVectors(controls.target, camera.position);
          roamFwd.y = 0;
          if (roamFwd.lengthSq() < 0.001) roamFwd.set(0, 0, -1);
          roamFwd.normalize();
          roamRight.crossVectors(roamFwd, worldUp).normalize();

          roamDelta
            .set(0, 0, 0)
            .addScaledVector(roamFwd, fwd * 42 * mult * dt)
            .addScaledVector(roamRight, rgt * 42 * mult * dt);

          const nextCamY = THREE.MathUtils.clamp(camera.position.y + upv * 26 * mult * dt, 1.4, 9000);
          const dy = nextCamY - camera.position.y;
          roamDelta.y = dy;

          // Walls stop the camera; it slides along them
          freed.copy(camera.position).add(roamDelta);
          freed.x = THREE.MathUtils.clamp(freed.x, -12000, 12000);
          freed.z = THREE.MathUtils.clamp(freed.z, -12000, 12000);
          campus.walls.move(camera.position, freed, freed);
          controls.target.add(freed).sub(camera.position);
          camera.position.copy(freed);
        }
        cameraBefore.copy(camera.position);
        controls.update();
        if (camera.position.y < 1.4) camera.position.y = 1.4;
        if (camera.position.distanceToSquared(cameraBefore) > 1e-8) {
          campus.walls.move(cameraBefore, camera.position, freed);
          if (freed.distanceToSquared(camera.position) > 1e-8) {
            camera.position.copy(freed);
            camera.lookAt(controls.target);
          }
        }
      } else {
        controls.enabled = !kioskRef.current; // so a drag or pinch is noticed, see handleGrab()
        cart.root.getWorldDirection(cartForward);
        cartForward.y = 0;
        cartForward.normalize();
        const cartPos = cart.root.position;

        if (visit && trip) {
          controls.enabled = false;
          visit.outside(scene, camera, visitFor);
        } else if (mode === "rally" && run) {
          filmRally(tSec);
        } else if (mode === "cab") {
          // Seated view from inside the car, under the canopy, looking down the path
          desiredCamPos
            .copy(cartPos)
            .addScaledVector(cartForward, 0.15)
            .add(new THREE.Vector3(0, 1.72, 0));
          desiredLookAt
            .copy(cartPos)
            .addScaledVector(cartForward, 22)
            .add(new THREE.Vector3(0, 1.3, 0));
          camera.position.lerp(desiredCamPos, 1 - Math.exp(-8 * dt));
          controls.target.lerp(desiredLookAt, 1 - Math.exp(-8 * dt));
          camera.lookAt(controls.target);
        } else if (mode === "top") {
          // Exact Overhead Satellite View framing the entire expanded Rajkot Campus
          desiredCamPos.set(14, 218, 12);
          desiredLookAt.set(14, 0, -4);
          camera.position.lerp(desiredCamPos, 1 - Math.exp(-4.5 * dt));
          controls.target.lerp(desiredLookAt, 1 - Math.exp(-4.5 * dt));
          camera.lookAt(controls.target);
        } else if (mode === "mandir") {
          // The whole Mandir from the steps, then darshan of the middle, left and right shrines in turn
          const fitM = THREE.MathUtils.clamp(1.35 / camera.aspect, 1, 1.7);
          const lerp = THREE.MathUtils.lerp;
          const ease = THREE.MathUtils.smoothstep;
          const t = round;
          const near = ease(t, 3, 6) - ease(t, 32, 35);
          const aside = -ease(t, 11, 13.5) + 2 * ease(t, 18, 21.5) - ease(t, 26, 28.5);
          // For the side shrines step in between the hall pillars, so nothing stands before the murtis
          const inside = Math.min(1, Math.abs(aside) * 2);
          const back = lerp(10.2, 8.2, 1 - ease(camera.aspect, 1, 1.5));
          onMandir(desiredCamPos, lerp(5, aside * 6.2, near), lerp(11.5, 6.9, near), lerp(44 * fitM, lerp(back, 2.8, inside), near));
          onMandir(desiredLookAt, aside * 7.16 * near, lerp(11.5, 7.2, near), lerp(-6, -10.7, near));
          // Then down and round to the doors of the Abhishek Mandap below; inside, its own view takes over
          abhishekView(ease(t, 34, 38) - ease(t, MANDAP_TO, MANDIR_ROUND) + ease(t, 37.5, MANDAP_FROM) - ease(t, MANDAP_TO, MANDIR_ROUND - 1));
          camera.position.lerp(desiredCamPos, 1 - Math.exp(-3.5 * dt));
          controls.target.lerp(desiredLookAt, 1 - Math.exp(-3.5 * dt));
          camera.lookAt(controls.target);
        } else {
          // Cinematic 3/4 follow of the golf car, then a slow orbit framing car + building at each stop
          const stop = activeStopRef.current;
          const outward = new THREE.Vector3(cartPos.x, 0, cartPos.z);
          if (outward.lengthSq() < 1) outward.set(0, 0, 1);
          outward.normalize();
          // Narrow (portrait) screens see less side-to-side: pull the camera back to keep the framing
          const fit = THREE.MathUtils.clamp(1.35 / camera.aspect, 1, 1.8);

          if (isMovingRef.current || !stop) {
            // Stay on the side it is on while the car can be seen from there, else the first side that is free
            const chase = (side: number) =>
              desiredCamPos
                .copy(cartPos)
                .addScaledVector(cartForward, -11 * fit)
                .addScaledVector(outward, 6.5 * fit * side)
                .setY(cartPos.y + 6.8 * fit);
            const free = (side: number) => {
              const c = chase(side);
              return clearShare(cartPos, c.x, c.y, c.z) === 1;
            };
            if (!free(chaseSide)) chaseSide = [1, 0.5, 0, -0.5, -1].find(free) ?? 0;
            chase(chaseSide);
            desiredLookAt
              .copy(cartPos)
              .addScaledVector(cartForward, 5)
              .add(new THREE.Vector3(0, 1.4, 0));
          } else {
            // Parked: a slow documentary orbit around the car, with the venue as the backdrop
            const { wx, wz } = toWorldXZ(stop.venue.x, stop.venue.y);
            const toVenue = new THREE.Vector3(wx - cartPos.x, 0, wz - cartPos.z);
            if (toVenue.lengthSq() < 4) toVenue.copy(cartForward);
            toVenue.normalize();
            const isMandirStop = stop.venue.iconType === "mandir";
            const fullBack = (isMandirStop ? 17 : 13.5) * fit;
            const fullY = (isMandirStop ? 5.6 : 4.4) * fit + 0.4;
            const parkedAt = [stop.venue.id, cartPos.x.toFixed(0), cartPos.z.toFixed(0), fit.toFixed(1)].join();
            findParkedView(parkedAt, cartPos, toVenue.x, toVenue.z, fullBack, fullY, 8.6 * fit);
            const back = fullBack * parkedNear;
            const camY = Math.max(3.4, fullY * parkedNear);
            const sway = parkedTurn + Math.sin(tSec * 0.16) * parkedSway;
            const cosS = Math.cos(sway);
            const sinS = Math.sin(sway);
            // camera stands opposite the venue, rotated a little over time
            const bx = -toVenue.x * cosS + toVenue.z * sinS;
            const bz = -toVenue.z * cosS - toVenue.x * sinS;
            desiredCamPos.set(cartPos.x + bx * back, camY, cartPos.z + bz * back);
            // A little toward the venue, but never so far that the car leaves the free part of the screen
            const lean =
              Math.min(Math.hypot(wx - cartPos.x, wz - cartPos.z) * 0.28, isMandirStop ? 4.5 : 2.5) * Math.max(0, Math.cos(sway));
            desiredLookAt.set(cartPos.x + toVenue.x * lean, (isMandirStop ? 3.4 : 2.2) * parkedNear, cartPos.z + toVenue.z * lean);
            // To the doors of the Abhishek Mandap, just before the view goes in
            if (doorOf === "mandap") abhishekView(THREE.MathUtils.smoothstep(parkedFor, 4, 8) + THREE.MathUtils.smoothstep(parkedFor, 8, HALL_WAIT));
          }

          // Open right at the car: flying in would show empty paving for seconds on a slow phone
          const arrive = frame < 2;
          camera.position.lerp(desiredCamPos, arrive ? 1 : 1 - Math.exp(-3.2 * dt));
          controls.target.lerp(desiredLookAt, arrive ? 1 : 1 - Math.exp(-4.0 * dt));
          // keep the lens out of tree canopies
          for (const o of campus.obstacles) {
            const dx = camera.position.x - o.x;
            const dz = camera.position.z - o.z;
            const dist = Math.hypot(dx, dz);
            if (dist < o.r + 1.2 && camera.position.y < 10) {
              const push = (o.r + 1.2 - dist) / Math.max(dist, 0.001);
              camera.position.x += dx * push;
              camera.position.z += dz * push;
              camera.position.y = Math.max(camera.position.y, 3.2);
            }
          }
          camera.lookAt(controls.target);
        }
      }

      cameraSafe.copy(camera.position);

      // Shrink venue labels up close so they never cover the buildings
      const overview = cameraModeRef.current === "top" || isFree(cameraModeRef.current);
      campus.labelSprites.forEach((sprite, venueId) => {
        sprite.visible = overview || venueId === activeStopRef.current?.venue.id;
        const k = THREE.MathUtils.clamp(camera.position.distanceTo(sprite.position) / 110, 0.2, 1);
        sprite.scale.set(14.5 * k, 3.6 * k, 1);
        if (sprite.visible) sprite.updateMatrixWorld(true);
      });

      // See further from higher up, all the way across the city
      const height = Math.max(0, camera.position.y - 45);
      const nearPlane = 0.5 + height * 0.05;
      const farPlane = 1500 + height * 14;
      if (Math.abs(nearPlane - camera.near) > camera.near * 0.02) {
        camera.near = nearPlane;
        camera.far = farPlane;
        camera.updateProjectionMatrix();
      }
      (scene.fog as THREE.FogExp2).density = 0.0013 / (1 + height / 130);
      if (rajkot) {
        rajkot.update(camera, plan.reach);
        rajkot.labels.forEach((sprite, id) => {
          const dist = camera.position.distanceTo(sprite.position);
          sprite.visible = overview && (id === "kotecha" ? dist > 130 : camera.position.y > 240);
          const k = THREE.MathUtils.clamp(dist / 110, 0.3, 60);
          sprite.scale.set(14.5 * k, 3.6 * k, 1);
          if (sprite.visible) sprite.updateMatrixWorld(true);
        });
      }

      detail.update(camera, container.clientHeight || 600);
      drawShadows();
      renderer.render(scene, camera);
      frame++;
    };

    /**
     * Shadows cost as much as the picture itself, so drawing them now and then makes the map stutter. Strong
     * computers draw them for every picture. Others keep one shadow picture of all that stands still until the
     * sun has moved on, and moving people and the car carry a soft spot instead.
     */
    const shadowSun = new THREE.Vector3();
    const drawShadows = () => {
      if (shadowMode === "none") return;
      const turned = shadowSun.angleTo(sun.position);
      renderer.shadowMap.needsUpdate = shadowMode === "live" || shadowsDue || (turned > 0.03 && !holding);
      if (shadowMode === "live" || !renderer.shadowMap.needsUpdate) return;
      shadowsDue = false;
      shadowSun.copy(sun.position);
      detail.showAll(true);
      hiddenAgain = true;
    };
    let hiddenAgain = false;
    const keepShadows = () => {
      if (shadowMode !== "kept") return;
      shadowsDue = true;
      const still = (o: THREE.Object3D) => (o.castShadow = false);
      cart.root.traverse(still);
      campus.root.getObjectByName("people")?.traverse(still);
      campus.root.getObjectByName("traffic")?.traverse(still);
    };

    /** Soft spots under people who walk, where shadows are kept or left out */
    let walkerSpots: { update: () => void } | null = null;
    const addWalkerSpots = () => {
      const c = document.createElement("canvas");
      c.width = c.height = 64;
      const g = c.getContext("2d")!;
      const fade = g.createRadialGradient(32, 32, 4, 32, 32, 32);
      fade.addColorStop(0, "rgba(0,0,0,0.5)");
      fade.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = fade;
      g.fillRect(0, 0, 64, 64);
      const spots = new THREE.InstancedMesh(
        new THREE.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ map: canvasTexture(c), transparent: true, depthWrite: false }),
        campus.animatedWalkers.length
      );
      spots.frustumCulled = false;
      const m = new THREE.Matrix4();
      const at = new THREE.Vector3();
      walkerSpots = {
        update: () => {
          campus.animatedWalkers.forEach((w, i) => {
            at.setFromMatrixPosition(w.group.matrixWorld);
            spots.setMatrixAt(i, m.makeTranslation(at.x, at.y + 0.03, at.z));
          });
          spots.instanceMatrix.needsUpdate = true;
        },
      };
      scene.add(spots);
    };

    /** Everything that would otherwise be done the moment it first comes into view. Also takes in late arrivals. */
    const prepare = () => {
      prepared = true;
      const moving = new Set<THREE.Object3D>([
        campus.shrineDoors.group,
        ...campus.gate3.leaves,
        ...campus.animatedFlags,
        ...campus.animatedWalkers.map((w) => w.group),
        ...campus.animatedDarshans.map((d) => d.torso.parent!),
      ]);
      for (const name of ["people", "traffic", "streetPeople"]) {
        const o = campus.root.getObjectByName(name);
        if (o) moving.add(o);
      }
      const roots = [campus.root, ...(rajkot ? [rajkot.group] : [])];
      if (tier !== "full") {
        // Phone chips sort out hidden walls by themselves
        const first: THREE.Object3D[] = [];
        campus.root.traverse((o) => o.name === "depthFirst" && first.push(o));
        first.forEach((o) => {
          o.removeFromParent();
          (o as THREE.Mesh).geometry?.dispose();
        });
      }
      if (saveMemory) roots.forEach((o) => packGeometry(o, new Set(campus.animatedFlags)));
      fewerLamps([campus.root, cart.root], plan.lamps);
      if (plan.plain) [...roots, cart.root].forEach(plainLight);
      campus.root.traverse((o) => {
        if (!(o instanceof THREE.LOD) || taken.has(o)) return;
        taken.add(o);
        o.levels.forEach((l) => (l.distance *= plan.reach));
      });
      roots.forEach((o) => {
        if (o.userData.settle) (o.userData.settle as () => void)();
        else freeze(o);
        detail.add(o, moving);
      });
      if (shadowMode !== "live" && !walkerSpots) addWalkerSpots();
      keepShadows();
      setDaylight();
      renderer.shadowMap.needsUpdate = renderer.shadowMap.enabled;
      if (saveMemory) {
        const tapped = new Set<THREE.Object3D>(campus.landmarkGroups.values());
        roots.forEach((o) => releasePoints(o, tapped, moving));
      }
      warmUp(renderer, scene, camera);
    };

    const dot = new Uint8Array(4);
    const gl = renderer.getContext();
    /** Draws a few pictures and waits for the graphics chip: how long one takes, in ms. */
    const timePicture = (draw: () => void): number => {
      const took: number[] = [];
      for (let i = 0; i < 4; i++) {
        const t = performance.now();
        draw();
        const cpu = performance.now() - t;
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot);
        // Script and chip work side by side, so the slower of the two sets the pace
        if (i) took.push(Math.max(cpu, performance.now() - t - cpu * 0.8));
      }
      return Math.min(...took);
    };
    const breathe = () => new Promise<void>((done) => setTimeout(done, 0));
    /** How often this screen can show a new picture, in ms */
    const screenPace = async () => {
      const at: number[] = [];
      await new Promise<void>((done) => {
        const step = (t: number) => (at.push(t) > 9 ? done() : requestAnimationFrame(step));
        requestAnimationFrame(step);
        setTimeout(done, 700);
      });
      const gaps = at.slice(1).map((t, i) => t - at[i]).sort((a, b) => a - b);
      return THREE.MathUtils.clamp(gaps[gaps.length >> 1] || 16.7, 5, 34);
    };
    let pace = 16.7;
    let measured = 0;
    /** Times the map itself, behind the loading sign, and settles how sharp and how often it is drawn. */
    const fitToDevice = async (): Promise<"fits" | "too much"> => {
      pace = await screenPace();
      const settle = (n: number, ms: number) => {
        measured = ms;
        setLevel(n);
        every = Math.max(1, Math.min(Math.ceil(50 / pace), Math.ceil(Math.max(ms * 1.1, 10) / pace - 0.1)));
      };
      const before = earlierFit(tier, isEvening);
      if (before) {
        settle(before.level, before.ms);
        animate(performance.now()); // so the first picture shown is already at the car
        return "fits";
      }
      const home = { position: camera.position.clone(), target: controls.target.clone() };
      const results: number[] = [];
      const deadline = performance.now() + 2500;
      for (let n = 0; n < plan.levels.length; n++) {
        setLevel(n);
        prevNow = performance.now();
        const near = timePicture(() => animate(performance.now()));
        home.position.copy(camera.position);
        home.target.copy(controls.target);
        await breathe();
        if (disposed) return "fits";
        // The widest view the visitor can ask for
        camera.position.set(52, 40, 96);
        camera.lookAt(10, 5, 2);
        detail.update(camera, container.clientHeight || 600, true);
        const wide = timePicture(() => renderer.render(scene, camera));
        camera.position.copy(home.position);
        camera.lookAt(home.target);
        detail.reset();
        results.push(Math.max(near, wide * 0.85));
        await breathe();
        if (disposed || results[n] <= 13.5 || performance.now() > deadline) break;
      }
      let best = results.findIndex((ms) => ms <= 14.5);
      if (best < 0) best = results.findIndex((ms) => ms <= 28);
      if (best < 0) best = results.length - 1;
      settle(best, results[best]);
      return measured > 34 ? "too much" : "fits";
    };

    /* Afterwards it keeps an eye on the pace, for phones that grow warm and slow down */
    let late = 0;
    let counted = 0;
    let slowSpells = 0;
    let lastDrawn = 0;
    let calmFrom = 0;
    let gapSum = 0;
    const watchPace = (now: number) => {
      const gap = now - lastDrawn;
      lastDrawn = now;
      if (now < calmFrom || gap > 400) return;
      gapSum += gap;
      if (gap > pace * every * 1.5) late++;
      if (++counted < 60) return;
      const [share, mean] = [late / counted, gapSum / counted];
      late = counted = gapSum = 0;
      slowSpells = share > 0.25 ? slowSpells + 1 : 0;
      if (slowSpells < 2 || holding) return; // never change anything under the visitor's finger
      slowSpells = 0;
      calmFrom = now + 3000;
      if (shadowMode === "live") {
        shadowMode = "kept";
        keepShadows();
        if (!walkerSpots) addWalkerSpots();
      } else if (level < plan.levels.length - 1) {
        setLevel(level + 1);
        if (!fixedTier) keepTier(tier, { level, ms: measured, evening: isEvening });
      } else if (pace * (every + 1) <= 51) every++;
      else if (tier !== "low" && !fixedTier) {
        keepTier(lighter(tier));
        if (mean > 75) setAttempt((a) => ({ n: a.n + 1, tier: lighter(tier) }));
        calmFrom = Infinity;
      }
    };

    let tick = 0;
    let shownPictures = 0;
    let shownAt = 0;
    const loop = (now: number) => {
      rafId = requestAnimationFrame(loop);
      if (++tick % every) return;
      if (hiddenAgain) {
        detail.showAll(false);
        hiddenAgain = false;
      }
      const t = performance.now();
      animate(now);
      watchPace(now);
      if (showPerf && perfRef.current) {
        shownPictures++;
        if (now - shownAt > 500) {
          const { calls, triangles } = renderer.info.render;
          perfRef.current.textContent = `${tier} ${level + 1}/${plan.levels.length} · ${Math.round((shownPictures * 1000) / (now - shownAt))} fps (goal ${Math.round(1000 / (pace * every))}) · script ${(performance.now() - t).toFixed(1)} ms · picture ${measured.toFixed(1)} ms · ${renderer.getPixelRatio().toFixed(2)}x · ${calls} draws · ${Math.round(triangles / 1000)}k · loaded: ${stages.join(", ")} s · ${gpuName}`;
          shownPictures = 0;
          shownAt = now;
        }
      }
      // Running well for a while: this device can take it
      if (startedAt && now - startedAt > 6000) {
        startedAt = 0;
        settleStart();
      }
    };

    sendPictures(renderer);
    stage("built");
    // The rest of the city, the sculpted figures and the sky light come from the network: wait a little for them,
    // so the work they bring is done before the map is shown
    const inTime = new Promise<void>((done) => setTimeout(done, 9000));
    const murti = campus.root.getObjectByName("nilkanthVarni")?.userData.ready as Promise<void> | undefined;
    void Promise.race([inTime, Promise.allSettled([cityIn, skyLight, loadStoneFigures(), murti, photosIn()])])
      .then(async () => {
        await breathe();
        if (disposed) return;
        stage("arrived");
        prepare();
        stage("ready");
        await breathe();
        if (disposed) return;
        const verdict = await fitToDevice();
        if (disposed) return;
        if (verdict === "too much" && !fixedTier && tier !== "low") {
          keepTier(lighter(tier));
          setAttempt((a) => ({ n: a.n + 1, tier: lighter(tier) }));
          return;
        }
        if (!fixedTier) keepTier(tier, { level, ms: measured, evening: isEvening });
        stage("timed");
        if (showPerf) console.info("[map]", tier, stages.join(" · "));
        prevNow = lastDrawn = startedAt = performance.now();
        calmFrom = startedAt + 2500;
        rafId = requestAnimationFrame(loop);
        setReady(true);
      })
      .catch((e: unknown) => {
        if (disposed) return;
        console.error("[map] could not be prepared", e);
        if (tier === "low") return onUnavailableRef.current?.();
        note3dFailure();
        setAttempt((a) => ({ n: a.n + 1, tier: "low" }));
      });

    return () => {
      cancelAnimationFrame(rafId);
      visit?.dispose();
      hall?.dispose();
      mandap?.dispose();
      setReady(false);
      settleStart();
      cityLoad.abort();
      savedViewRef.current = { position: camera.position.clone(), target: controls.target.clone() };
      rajkotRef.current = null;
      ro.disconnect();
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleBlur);
      renderer.domElement.removeEventListener("pointerdown", handlePointerDown);
      renderer.domElement.removeEventListener("pointerup", handlePointerUp);
      renderer.domElement.removeEventListener("webglcontextlost", handleContextLost);
      document.removeEventListener("visibilitychange", handleVisible);
      stopRebuild();
      clearTimeout(rebuildTimer);
      controls.removeEventListener("start", handleHold);
      controls.removeEventListener("end", handleLetGo);
      controls.removeEventListener("change", handleGrab);
      controls.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      disposeTextures();
      disposed = true;
      envTarget?.dispose();
      renderer.dispose();
      renderer.forceContextLoss(); // or the old picture memory stays taken while the next scene is built
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [venues, isEvening, tier, touch, fixedTier, gpuName, showPerf, armed, attempt.n]);

  useEffect(() => {
    const campus = campusRef.current;
    if (!campus) return;
    venues.forEach((v) => {
      const sprite = campus.labelSprites.get(v.id);
      if (!sprite) return;
      const isActive = activeStop?.venue.id === v.id;
      const label = language === "gu" ? v.shortGu : v.shortEn;
      const oldTex = sprite.material.map;
      sprite.material.map = createLabelSpriteTexture(label, "", isActive, isEvening);
      sprite.material.needsUpdate = true;
      oldTex?.dispose();
    });
  }, [venues, activeStop, language, isEvening, armed, attempt]);

  useEffect(() => {
    rajkotRef.current?.labels.forEach((sprite, id) => {
      const oldTex = sprite.material.map;
      sprite.material.map = createLabelSpriteTexture(CITY_LABELS[id][language], "", id === "mandir", isEvening);
      sprite.material.needsUpdate = true;
      oldTex?.dispose();
    });
  }, [language, isEvening, cityReady]);

  useEffect(() => {
    const campus = campusRef.current;
    if (!campus || !activeStop) return;

    const stopKey = `${activeStop.day.id}:${activeStop.session.id}:${activeStop.venue.id}`;
    if (lastTargetKeyRef.current === stopKey) return;
    const isInitial = lastTargetKeyRef.current === null;
    lastTargetKeyRef.current = stopKey;
    if (liveRef.current) return;

    const targetU = campus.stationUByVenueId.get(activeStop.venue.id) ?? 0;
    if (isInitial) {
      currentURef.current = targetU;
      return;
    }

    const startU = currentURef.current;
    const forwardDelta = ((targetU - startU) % 1 + 1) % 1;

    if (forwardDelta < 0.004 || forwardDelta > 0.996) {
      onArrivedRef.current?.(activeStop);
      return;
    }

    const durationMs = driveSeconds(forwardDelta) * 1000;
    animStateRef.current = {
      active: true,
      startU,
      forwardDelta,
      startTime: performance.now(),
      durationMs,
      stop: activeStop,
    };
    isMovingRef.current = true;
    onMoveStateRef.current?.(true);
  }, [activeStop]);

  const cameraButtons: Array<{
    id: CameraViewMode;
    labelEn: string;
    labelGu: string;
    icon: React.ReactNode;
  }> = [
    { id: "follow", labelEn: "Follow", labelGu: "ફોલો", icon: <Focus className="w-4 h-4 2xl:w-5 2xl:h-5" /> },
    { id: "cab", labelEn: "1st Person", labelGu: "કારમાંથી", icon: <Eye className="w-4 h-4 2xl:w-5 2xl:h-5" /> },
    { id: "orbit", labelEn: "360° Orbit", labelGu: "૩૬૦° ડ્રોન", icon: <Globe2 className="w-4 h-4 2xl:w-5 2xl:h-5" /> },
    { id: "top", labelEn: "Satellite", labelGu: "સેટેલાઇટ", icon: <MapIcon className="w-4 h-4 2xl:w-5 2xl:h-5" /> },
    { id: "mandir", labelEn: "Mandir", labelGu: "મંદિર", icon: <Landmark className="w-4 h-4 2xl:w-5 2xl:h-5" /> },
    { id: "mandap", labelEn: "Abhishek Mandap", labelGu: "અભિષેક મંડપ", icon: <Droplets className="w-4 h-4 2xl:w-5 2xl:h-5" /> },
    { id: "sabha", labelEn: "Sabhagruh", labelGu: "સભાગૃહ", icon: <Presentation className="w-4 h-4 2xl:w-5 2xl:h-5" /> },
    { id: "city", labelEn: "Rajkot city", labelGu: "રાજકોટ શહેર", icon: <Building2 className="w-4 h-4 2xl:w-5 2xl:h-5" /> },
  ];

  /** Stands before a building that Swamishri's programme does not name, on the side of the path. */
  useEffect(() => {
    const [campus, cam, ctrl] = [campusRef.current, cameraRef.current, controlsRef.current];
    const venue = lookAt && venues.find((v) => v.id === lookAt.venueId);
    if (!venue || !campus || !cam || !ctrl) return;
    const { wx, wz } = toWorldXZ(venue.x, venue.y);
    const stop = campus.trackCurve.getPointAt(campus.stationUByVenueId.get(venue.id) ?? 0);
    const away = new THREE.Vector3(stop.x - wx, 0, stop.z - wz);
    const far = Math.max(1, away.length());
    away.normalize();
    const back = far + (cam.aspect < 1 ? 26 : 16);
    grabbedRef.current = true; // keep this view, not the first one of the free view
    jumpRef.current = true;
    cam.position.set(wx + away.x * back, 15, wz + away.z * back);
    ctrl.target.set(wx, 5, wz);
    ctrl.update();
    const id = setTimeout(() => {
      setCameraMode("orbit");
      setGrabbed(false);
    }, 0);
    return () => clearTimeout(id);
  }, [lookAt, venues]);

  const goIn = (who: Visitor) => {
    visitRef.current = { who, n: ++visitsRef.current };
    grabbedRef.current = false;
    setGrabbed(false);
    setCameraMode("visit");
  };
  const gu = language === "gu";
  const opensAt = hallCard?.opensAtMs ?? null;
  const opensText = () => {
    if (opensAt === null) return gu ? "હાલ બંધ" : "Closed now";
    const day = istDateISO(opensAt) === istDateISO(getNow()) ? "" : `${formatDay(opensAt, language)} · `;
    return gu ? `${day}${formatInstant(opensAt, "gu")} વાગ્યે ખુલશે` : `Opens ${day}${formatInstant(opensAt, "en")}`;
  };

  const resetOrbitView = () => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    jumpRef.current = true;
    cam.position.set(0, 68, 86);
    ctrl.target.set(0, 2, 0);
    ctrl.update();
  };

  return (
    <div className="relative w-full h-full overflow-hidden">
      <div ref={mountRef} className="relative z-0 w-full h-full overflow-hidden cursor-grab active:cursor-grabbing" />
      {showPerf && (
        <div ref={perfRef} className="pointer-events-none absolute inset-x-2 top-1/2 z-20 rounded bg-black/70 p-1.5 font-mono text-[10px] leading-snug text-lime-300" />
      )}
      {!ready && (
        <div className="absolute inset-0 z-10">
          <MapLoading language={language} />
        </div>
      )}
      {/* The city map's licence asks for this credit; phones carry it in the header menu instead */}
      <a
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noreferrer"
        className={`absolute bottom-0.5 right-2 z-10 whitespace-nowrap text-[9px] leading-none text-white/80 [text-shadow:0_0_3px_rgb(0_0_0/0.9)] ${
          isKioskMode ? "" : "max-sm:hidden"
        }`}
      >
        © OpenStreetMap
      </a>

      {/* Camera views: a slim icon dock; names show on hover and to screen readers */}
      {!isKioskMode && (
        <div className="absolute right-[max(0.5rem,env(safe-area-inset-right))] top-2 sm:top-3 z-20 flex flex-col max-sm:flex-row max-sm:gap-0.5 short:top-2 short:flex-row gap-1 2xl:gap-1.5 rounded-xl border border-amber-400/30 bg-stone-950/82 p-1 sm:p-1.5 2xl:p-2 backdrop-blur-md shadow-xl">
          {cameraButtons.map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => {
                grabbedRef.current = false;
                setGrabbed(false);
                setCameraMode(btn.id);
              }}
              title={language === "gu" ? btn.labelGu : btn.labelEn}
              aria-label={language === "gu" ? btn.labelGu : btn.labelEn}
              aria-pressed={cameraMode === btn.id}
              className={`flex h-9 w-9 2xl:h-11 2xl:w-11 items-center justify-center rounded-lg text-[11px] 2xl:text-xs font-bold transition cursor-pointer ${
                cameraMode === btn.id
                  ? "bg-amber-500 text-stone-950 shadow"
                  : "text-amber-100 hover:bg-amber-500/20"
              }`}
            >
              {btn.icon}
            </button>
          ))}

          {isFree(cameraMode) && (
            <button
              type="button"
              onClick={resetOrbitView}
              title={language === "gu" ? "રીસેટ" : "Reset"}
              aria-label={language === "gu" ? "રીસેટ" : "Reset"}
              className="flex h-9 w-9 2xl:h-11 2xl:w-11 items-center justify-center rounded-lg text-amber-200 hover:bg-amber-500/20 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      <div ref={fadeRef} className="pointer-events-none absolute inset-0 z-10 bg-[#120c08] opacity-0" />

      {/* At the door of the Sabhagruh: go in? */}
      {!isKioskMode && ready && hallCard?.at === "door" && isFree(cameraMode) && !cardClosed && (
        <div
          role="dialog"
          aria-label={gu ? "પ્રમુખ સ્વામી સભાગૃહ" : "Pramukh Swami Sabhagruh"}
          className="absolute left-1/2 top-[34%] z-20 w-[min(19rem,calc(100%-1.5rem))] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-amber-400/40 bg-stone-950/90 p-4 text-center text-amber-50 shadow-2xl backdrop-blur-md short:top-1/2 short:left-auto short:right-4 short:translate-x-0"
        >
          <button
            type="button"
            onClick={() => setCardClosed(true)}
            aria-label={gu ? "બંધ" : "Close"}
            className="absolute right-1 top-1 flex h-10 w-10 items-center justify-center rounded-full text-amber-200 hover:bg-amber-500/20 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="px-6 text-base font-extrabold leading-snug">{gu ? "પ્રમુખ સ્વામી સભાગૃહ" : "Pramukh Swami Sabhagruh"}</div>
          {hallCard.open ? (
            <>
              <div className="mt-0.5 text-sm text-amber-100/85">{gu ? "અંદર જઈને સભામાં બેસવું છે?" : "Go in and sit in the sabha?"}</div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {(["man", "woman"] as const).map((who) => (
                  <button
                    key={who}
                    type="button"
                    onClick={() => goIn(who)}
                    className="h-11 rounded-xl bg-amber-500 text-sm font-extrabold text-stone-950 hover:bg-amber-400 cursor-pointer"
                  >
                    {who === "man" ? (gu ? "પુરુષ" : "Man") : gu ? "મહિલા" : "Woman"}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="mt-1 text-sm font-semibold text-amber-300">{opensText()}</div>
          )}
        </div>
      )}
      {/* Inside while the hall is closed: when it opens */}
      {!isKioskMode && hallCard && hallCard.at === cameraMode && !hallCard.open && (
        <div className="pointer-events-none absolute left-1/2 top-16 z-20 -translate-x-1/2 whitespace-nowrap rounded-full border border-amber-400/40 bg-stone-950/85 px-3.5 py-1.5 text-xs font-bold text-amber-200 shadow-xl sm:top-3">
          {opensText()}
        </div>
      )}

      {!isKioskMode && isFree(cameraMode) && !grabbed && (
        <>
          {/* 360° free-roam pad: under the view buttons on phones, top left on tablets, bottom right on wide screens, always clear of the cards */}
          <div className="absolute left-2 top-16 sm:left-3 sm:top-3 lg:left-auto lg:top-auto lg:right-3 lg:bottom-20 short:left-auto short:top-auto short:right-[max(0.5rem,env(safe-area-inset-right))] short:bottom-3 z-20 flex items-center gap-1.5 rounded-2xl border border-amber-400/30 bg-stone-950/80 p-1.5 backdrop-blur-md shadow-xl select-none">
            <div className="grid grid-cols-3 gap-0.5">
              <div />
              <button
                type="button"
                aria-label="Move Forward"
                onPointerDown={() => (touchRoamRef.current.forward = 1)}
                onPointerUp={() => (touchRoamRef.current.forward = 0)}
                onPointerLeave={() => (touchRoamRef.current.forward = 0)}
                onPointerCancel={() => (touchRoamRef.current.forward = 0)}
                className="p-1.5 rounded-lg bg-stone-800/80 hover:bg-amber-500 hover:text-stone-950 text-amber-200 cursor-pointer touch-none"
                title="Forward (W / ↑)"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <div />
              <button
                type="button"
                aria-label="Move Left"
                onPointerDown={() => (touchRoamRef.current.right = -1)}
                onPointerUp={() => (touchRoamRef.current.right = 0)}
                onPointerLeave={() => (touchRoamRef.current.right = 0)}
                onPointerCancel={() => (touchRoamRef.current.right = 0)}
                className="p-1.5 rounded-lg bg-stone-800/80 hover:bg-amber-500 hover:text-stone-950 text-amber-200 cursor-pointer touch-none"
                title="Left (A / ←)"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Move Back"
                onPointerDown={() => (touchRoamRef.current.forward = -1)}
                onPointerUp={() => (touchRoamRef.current.forward = 0)}
                onPointerLeave={() => (touchRoamRef.current.forward = 0)}
                onPointerCancel={() => (touchRoamRef.current.forward = 0)}
                className="p-1.5 rounded-lg bg-stone-800/80 hover:bg-amber-500 hover:text-stone-950 text-amber-200 cursor-pointer touch-none"
                title="Back (S / ↓)"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Move Right"
                onPointerDown={() => (touchRoamRef.current.right = 1)}
                onPointerUp={() => (touchRoamRef.current.right = 0)}
                onPointerLeave={() => (touchRoamRef.current.right = 0)}
                onPointerCancel={() => (touchRoamRef.current.right = 0)}
                className="p-1.5 rounded-lg bg-stone-800/80 hover:bg-amber-500 hover:text-stone-950 text-amber-200 cursor-pointer touch-none"
                title="Right (D / →)"
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex flex-col gap-0.5 border-l border-amber-400/20 pl-1.5">
              <button
                type="button"
                aria-label="Move Up"
                onPointerDown={() => (touchRoamRef.current.up = 1)}
                onPointerUp={() => (touchRoamRef.current.up = 0)}
                onPointerLeave={() => (touchRoamRef.current.up = 0)}
                onPointerCancel={() => (touchRoamRef.current.up = 0)}
                className="flex items-center gap-0.5 px-2 py-1 rounded-lg bg-stone-800/80 hover:bg-amber-500 hover:text-stone-950 text-amber-200 text-[10px] font-bold cursor-pointer touch-none"
                title="Move Up (E / Space)"
              >
                <ChevronUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Move Down"
                onPointerDown={() => (touchRoamRef.current.up = -1)}
                onPointerUp={() => (touchRoamRef.current.up = 0)}
                onPointerLeave={() => (touchRoamRef.current.up = 0)}
                onPointerCancel={() => (touchRoamRef.current.up = 0)}
                className="flex items-center gap-0.5 px-2 py-1 rounded-lg bg-stone-800/80 hover:bg-amber-500 hover:text-stone-950 text-amber-200 text-[10px] font-bold cursor-pointer touch-none"
                title="Move Down (Q / C)"
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
