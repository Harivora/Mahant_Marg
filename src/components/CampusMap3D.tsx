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
import { moonAt, sunAt } from "@/lib/sun";
import { packGeometry } from "@/components/three/packGeometry";
import { disposeTextures, setTextureDetail } from "@/components/three/textureStore";
import { note3dFailure, watch3dStart } from "@/lib/device";
import { snapToPath, type MapGps } from "@/lib/gps";
import { CAR_SPEED, driveEase, driveSeconds, locate, poseOf, type LiveSource } from "@/lib/schedule";

const WHEEL_RADIUS = 0.3;
const HALF_WHEELBASE = 1.15;
// Where the Main Mandir stands and which way it faces (see buildMandirCampus3D)
const MANDIR_X = 22;
const MANDIR_Z = 8;
const MANDIR_COS = Math.cos(0.62);
const MANDIR_SIN = Math.sin(0.62);

export type CameraViewMode = "follow" | "cab" | "orbit" | "top" | "mandir" | "city";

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
  /** Cheaper rendering for weak devices: no shadows or antialiasing, 1x pixel ratio */
  lowQuality?: boolean;
  /** Phones and tablets: smaller pictures, so the map fits in their memory */
  saveMemory?: boolean;
  /** Called when WebGL cannot start or the graphics context is lost for good */
  onUnavailable?: () => void;
  /** When set, the car follows this schedule and ignores activeStop for movement */
  live?: LiveSource | null;
  /** Live GPS from the golf car; while set it moves the car instead of the timetable */
  gps?: MapGps | null;
}

function createRenderer(lowQuality: boolean): THREE.WebGLRenderer | null {
  try {
    return new THREE.WebGLRenderer({
      antialias: !lowQuality,
      powerPreference: lowQuality ? "low-power" : "high-performance",
    });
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
  lowQuality: weakDevice = false,
  saveMemory = false,
  onUnavailable,
  live = null,
  gps = null,
}: CampusMap3DProps) {
  const isEvening = theme === "evening";
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [cameraMode, setCameraMode] = useState<CameraViewMode>("follow");
  /** The build blocks the page for some seconds, so it waits until the loading sign is on screen */
  const [armed, setArmed] = useState(false);
  /** The first picture is drawn */
  const [ready, setReady] = useState(false);
  /** Goes up when the graphics chip drops the map: the scene is then built again, lighter if it was too much */
  const [attempt, setAttempt] = useState({ n: 0, lighter: false });
  const lowQuality = weakDevice || attempt.lighter;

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
  const gpsRef = useRef<MapGps | null>(gps);

  useEffect(() => {
    liveRef.current = live;
    gpsRef.current = gps;
    cameraModeRef.current = cameraMode;
    activeStopRef.current = activeStop;
    onSelectVenueRef.current = onSelectVenue;
    onMoveStateRef.current = onTrainMoveStateChange;
    onArrivedRef.current = onTrainArrivedAtTarget;
    onUnavailableRef.current = onUnavailable;
  }, [cameraMode, activeStop, onSelectVenue, onTrainMoveStateChange, onTrainArrivedAtTarget, onUnavailable, live, gps]);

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
    disposeTextures(); // anything left by a build that broke off
    setTextureDetail(!saveMemory ? "full" : lowQuality ? "small" : "compact");
    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;

    const scene = new THREE.Scene();
    const sky = buildSky3D();
    scene.add(sky.mesh);
    scene.fog = new THREE.FogExp2(0xffffff, 0.0013);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.5, 1500);
    camera.position.set(-28, 38, 92);
    cameraRef.current = camera;

    skipIdleLights();
    const renderer = createRenderer(lowQuality);
    if (!renderer) {
      sky.mesh.geometry.dispose();
      (sky.mesh.material as THREE.Material).dispose();
      settleStart();
      onUnavailableRef.current?.();
      return;
    }
    renderer.setSize(width, height);
    // The picture starts as sharp as the screen. A fast device draws it finer still; only a really slow one
    // goes a little below, and never under one drawn dot per screen dot.
    const screenRatio = Math.min(window.devicePixelRatio || 1, lowQuality ? 1 : 2);
    const minRatio = Math.min(screenRatio, Math.max(1, screenRatio * 0.75));
    const slowFrame = 42; // ms
    let ratio = screenRatio;
    let ratioCeiling = lowQuality ? screenRatio : Math.max(1.5, screenRatio);
    let slowSum = 0;
    let slowCount = 0;
    let wasRaised = false;
    let calmFrom = performance.now() + 8000; // loading is always slow: it says nothing about the device
    let meanBefore = 0; // frame time before the last drop in sharpness, 0 once that is settled
    let shadowEvery = 2;
    let slowRuns = 0; // one slow moment is not a slow device
    renderer.setPixelRatio(ratio);
    renderer.shadowMap.enabled = !lowQuality;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false; // redrawn every other frame in animate()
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
          if (!paused && lowQuality) return onUnavailableRef.current?.();
          setReady(false);
          setAttempt((a) => ({ n: a.n + 1, lighter: a.lighter || !paused }));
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
    if (!lowQuality) {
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
      });
    }

    // Sun (or low evening sun) and sky light, matched to the sky shader's sun position
    const hemi = new THREE.HemisphereLight();
    let hemiShare = 1;
    let litAt = 0;
    scene.add(hemi);

    const sun = new THREE.DirectionalLight();
    sun.castShadow = !lowQuality;
    // Twice as fine on big screens, where soft-edged shadows would show
    const shadowSize = Math.min(renderer.capabilities.maxTextureSize, saveMemory || Math.min(width, height) < 600 ? 2048 : 4096);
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

    const flags = new Set<THREE.Object3D>(campus.animatedFlags); // their cloth is reshaped every frame
    if (saveMemory) packGeometry(campus.root, flags);

    const cart = buildGolfCart3D(isEvening);
    scene.add(cart.root);
    cartRef.current = cart;

    // Light for the real moment in Rajkot, or for the demo clock's moment while a demo runs
    const farGround = campus.root.getObjectByName("farGround") as THREE.Mesh | undefined;
    const setDaylight = () => {
      const now = liveRef.current?.getNow() ?? Date.now();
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
      (scene.fog as THREE.FogExp2).color.copy(l.horizon);
      (farGround?.material as THREE.MeshBasicMaterial | undefined)?.color.copy(l.far);
    };
    setDaylight();

    // The rest of Rajkot arrives after the campus is on screen
    let rajkot: Rajkot3D | null = null;
    const cityLoad = new AbortController();
    fetch("/data/rajkot.json", { signal: cityLoad.signal })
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
        if (saveMemory) {
          packGeometry(campus.root, flags);
          packGeometry(rajkot.group);
        }
        rajkotRef.current = rajkot;
        scene.add(rajkot.group);
        setCityReady((n) => n + 1);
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

    // Click picking on 3D buildings & signposts
    const raycaster = new THREE.Raycaster();
    const pointerDownPos = { x: 0, y: 0 };
    const handlePointerDown = (ev: PointerEvent) => {
      pointerDownPos.x = ev.clientX;
      pointerDownPos.y = ev.clientY;
    };
    const handlePointerUp = (ev: PointerEvent) => {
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
    });
    ro.observe(container);

    let mandirSince = 0;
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
    /** Leads the view to the Abhishek Mandap: 0 leaves it as it is, 1 is before the door, 2 at the threshold. */
    const abhishekView = (k: number) => {
      if (k <= 0) return;
      const [out, inside] = [Math.min(1, k), Math.max(0, k - 1)];
      const mix = THREE.MathUtils.lerp;
      desiredCamPos.lerp(onMandir(spot, mix(-31, -20.6, inside), mix(4, 2.15, inside), mix(8, MANDAP_Z, inside)), out);
      desiredLookAt.lerp(onMandir(spot, mix(-18, -15.25, inside), mix(2.4, 1.85, inside), MANDAP_Z), out);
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
      const frameMs = now - prevNow;
      prevNow = now;
      if (frameMs > 0 && frameMs < 250 && now > calmFrom) {
        slowSum += frameMs;
        if (++slowCount === 50) {
          const mean = slowSum / slowCount;
          slowSum = slowCount = 0;
          shadowEvery = mean > 21 ? 4 : 2;
          slowRuns = mean > slowFrame ? slowRuns + 1 : 0;
          let next = ratio;
          if (meanBefore && mean > meanBefore * 0.9) {
            next = screenRatio; // drawing fewer dots did not help, so keep the sharp picture
            calmFrom = Infinity;
          } else if (wasRaised && mean > 19) {
            next = ratioCeiling = Math.max(screenRatio, ratio / 1.12); // too much: do not try again
            wasRaised = false;
          } else if (slowRuns > 1 && ratio > minRatio) {
            next = Math.max(minRatio, ratio * 0.87);
          } else if (mean < 17.6 && ratio < ratioCeiling) {
            next = Math.min(ratioCeiling, ratio * 1.12);
            wasRaised = true;
          }
          meanBefore = next < ratio && slowRuns > 1 ? mean : 0;
          if (next !== ratio) {
            ratio = next;
            renderer.setPixelRatio(ratio);
          }
        }
      }
      const tSec = now * 0.001;

      const anim = animStateRef.current;
      const liveSrc = liveRef.current;
      if (liveSrc) {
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
        figure.visible = away < 95; // smaller than a few pixels beyond this
        const isFar = away > 26;
        showFar(figure, d.far, isFar ? 0 : -1);
        if (isFar || !figure.visible) return;
        const bow = Math.sin(tSec * 1.45 + d.phase) * 0.05;
        d.head.rotation.x = 0.14 + bow;
        d.torso.rotation.x = 0.04 + bow * 0.6;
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
        w.group.visible = away < 95;
        const stride = Math.sin(tSec * w.speed * 7.2 + w.phase);
        if (away > 30) return showFar(w.group, w.far, stride > 0.4 ? 0 : stride < -0.4 ? 2 : 1);
        showFar(w.group, w.far, -1);
        applyWalkPose(w, stride * 0.42);
      });
      campus.updatePeople();

      // ALL 5 CAMERA VIEWS
      const mode = cameraModeRef.current;
      if (mode !== prevMode) {
        // Entering free orbit: start from a clear three-quarter view of the whole campus
        if (mode === "orbit") {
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
        controls.enabled = false;
        cart.root.getWorldDirection(cartForward);
        cartForward.y = 0;
        cartForward.normalize();
        const cartPos = cart.root.position;

        if (mode === "cab") {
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
          const t = (tSec - mandirSince) % 58;
          const near = ease(t, 3, 6) - ease(t, 32, 35);
          const aside = -ease(t, 11, 13.5) + 2 * ease(t, 18, 21.5) - ease(t, 26, 28.5);
          // For the side shrines step in between the hall pillars, so nothing stands before the murtis
          const inside = Math.min(1, Math.abs(aside) * 2);
          const back = lerp(10.2, 8.2, 1 - ease(camera.aspect, 1, 1.5));
          onMandir(desiredCamPos, lerp(5, aside * 6.2, near), lerp(11.5, 6.9, near), lerp(44 * fitM, lerp(back, 2.8, inside), near));
          onMandir(desiredLookAt, aside * 7.16 * near, lerp(11.5, 7.2, near), lerp(-6, -10.7, near));
          // Then down and round to the Abhishek Mandap below, for darshan of Nilkanth Varni Maharaj
          abhishekView(ease(t, 35, 39) - ease(t, 54, 58) + ease(t, 39.5, 43) - ease(t, 51, 54));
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
            if (stop.venue.id === "abhishek-mandapam") {
              // Now by the car, now at the abhishek itself
              const t = tSec % 40;
              const ease = THREE.MathUtils.smoothstep;
              abhishekView(ease(t, 14, 18) - ease(t, 36, 40) + ease(t, 18.5, 22) - ease(t, 33, 36));
            }
          }

          // Phones open right at the car: flying in would show empty paving for seconds on a slow one
          const arrive = saveMemory && frame < 2;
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
        rajkot.update(camera);
        rajkot.labels.forEach((sprite, id) => {
          const dist = camera.position.distanceTo(sprite.position);
          sprite.visible = overview && (id === "kotecha" ? dist > 130 : camera.position.y > 240);
          const k = THREE.MathUtils.clamp(dist / 110, 0.3, 60);
          sprite.scale.set(14.5 * k, 3.6 * k, 1);
        });
      }

      // Shadows keep up with the moving car; when it is parked a slower pace looks the same
      renderer.shadowMap.needsUpdate = frame++ % (isMovingRef.current ? shadowEvery : 4) === 0;
      renderer.render(scene, camera);
      if (frame === 2) {
        startedAt = now;
        setReady(true);
      }
      // Running well for a while with the city in place: this device can take it
      if (startedAt && now - startedAt > 6000 && (rajkot || now - startedAt > 20000)) {
        startedAt = 0;
        settleStart();
      }
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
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
  }, [venues, isEvening, lowQuality, saveMemory, armed, attempt.n]);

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
    { id: "city", labelEn: "Rajkot city", labelGu: "રાજકોટ શહેર", icon: <Building2 className="w-4 h-4 2xl:w-5 2xl:h-5" /> },
  ];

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
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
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
              onClick={() => setCameraMode(btn.id)}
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

      {!isKioskMode && isFree(cameraMode) && (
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
