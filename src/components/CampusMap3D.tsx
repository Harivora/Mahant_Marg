"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Focus, Globe2, RotateCcw } from "lucide-react";
import type { CampusVenue, FlattenedStop, UtsavDay } from "@/types/utsav";
import {
  buildMandirCampus3D,
  createLabelSpriteTexture,
  toWorldXZ,
  type BuiltCampus3D,
} from "@/components/three/buildMandirCampus3D";
import {
  buildHeritageTrain3D,
  createSmokeSpriteTexture,
  type BuiltTrain3D,
} from "@/components/three/buildHeritageTrain3D";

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
}

interface SmokeSprite {
  sprite: THREE.Sprite;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  startScale: number;
  endScale: number;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function CampusMap3D({
  venues,
  currentDay,
  activeStop,
  theme,
  language,
  isKioskMode,
  onSelectVenue,
  onTrainMoveStateChange,
  onTrainArrivedAtTarget,
}: CampusMap3DProps) {
  const isEvening = theme === "evening";
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [cameraMode, setCameraMode] = useState<"follow" | "orbit">("follow");
  const cameraModeRef = useRef<"follow" | "orbit">("follow");
  const activeStopRef = useRef<FlattenedStop | null>(activeStop);
  const onSelectVenueRef = useRef(onSelectVenue);
  const onMoveStateRef = useRef(onTrainMoveStateChange);
  const onArrivedRef = useRef(onTrainArrivedAtTarget);

  useEffect(() => {
    cameraModeRef.current = cameraMode;
    activeStopRef.current = activeStop;
    onSelectVenueRef.current = onSelectVenue;
    onMoveStateRef.current = onTrainMoveStateChange;
    onArrivedRef.current = onTrainArrivedAtTarget;
  }, [cameraMode, activeStop, onSelectVenue, onTrainMoveStateChange, onTrainArrivedAtTarget]);

  const campusRef = useRef<BuiltCampus3D | null>(null);
  const trainRef = useRef<BuiltTrain3D | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);

  const currentURef = useRef<number>(0);
  const wheelSpinRef = useRef<number>(0);
  const isMovingRef = useRef<boolean>(false);
  const bellRingUntilRef = useRef<number>(0);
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

  const badgesByVenue = useMemo(() => {
    const map = new Map<string, number[]>();
    if (!currentDay) return map;
    currentDay.sessions.forEach((s, idx) => {
      const arr = map.get(s.venueId) || [];
      arr.push(idx + 1);
      map.set(s.venueId, arr);
    });
    return map;
  }, [currentDay]);

  // Build & run the Three.js scene
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(isEvening ? 0x130d1d : 0xf6dfc0);
    scene.fog = new THREE.FogExp2(isEvening ? 0x181026 : 0xf6dfc0, isEvening ? 0.0038 : 0.0026);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.5, 450);
    camera.position.set(-55, 36, 56);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = isEvening ? 1.12 : 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI * 0.46;
    controls.minDistance = 18;
    controls.maxDistance = 165;
    controls.target.set(0, 3, 0);
    controlsRef.current = controls;

    // Tactile Diorama Sun / Moon Lighting
    const hemi = new THREE.HemisphereLight(
      isEvening ? 0x818cf8 : 0xfff7ed,
      isEvening ? 0x2e1a29 : 0xc27849,
      isEvening ? 0.65 : 0.95
    );
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(isEvening ? 0xc7d2fe : 0xfff1d6, isEvening ? 0.95 : 2.15);
    sun.position.set(58, 74, 48);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 240;
    const d = 105;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    scene.add(sun);

    // Evening stars & crescent moon OR warm rim light
    if (isEvening) {
      const starGeo = new THREE.BufferGeometry();
      const starPts: number[] = [];
      for (let i = 0; i < 220; i++) {
        const theta = Math.random() * Math.PI * 2;
        const r = 130 + Math.random() * 60;
        starPts.push(Math.cos(theta) * r, 35 + Math.random() * 80, Math.sin(theta) * r);
      }
      starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPts, 3));
      scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xfef3c7, size: 1.1 })));
    }

    // Build Campus & Heritage Train
    const campus = buildMandirCampus3D(venues, isEvening);
    scene.add(campus.root);
    campusRef.current = campus;

    const train = buildHeritageTrain3D(isEvening);
    scene.add(train.root);
    trainRef.current = train;

    // Initial placement at activeStop or first station
    const initVenueId = activeStopRef.current?.venue.id || venues[0]?.id || "entry-gate";
    const initU = campus.stationUByVenueId.get(initVenueId) ?? 0;
    currentURef.current = initU;

    const placeCar = (car: THREE.Object3D, uOffsetMeters: number, totalCurveLen: number) => {
      const u = (((currentURef.current - uOffsetMeters / totalCurveLen) % 1) + 1) % 1;
      const pos = campus.trackCurve.getPointAt(u);
      const ahead = campus.trackCurve.getPointAt((u + 0.004) % 1);
      car.position.copy(pos);
      car.lookAt(ahead);
    };

    const totalLen = campus.trackCurve.getLength();
    const syncTrainCars = () => {
      placeCar(train.loco, 0, totalLen);
      placeCar(train.tender, 5.2, totalLen);
      placeCar(train.coach1, 10.2, totalLen);
      placeCar(train.coach2, 16.0, totalLen);
    };
    syncTrainCars();

    // Smoke particle pool
    const smokeTex = createSmokeSpriteTexture();
    const smokes: SmokeSprite[] = [];
    let lastSmokeMs = 0;
    const stackWorld = new THREE.Vector3();
    const locoForward = new THREE.Vector3();

    // Pointer click picking for 3D buildings & signposts
    const raycaster = new THREE.Raycaster();
    const pointerDownPos = { x: 0, y: 0 };

    const handlePointerDown = (ev: PointerEvent) => {
      pointerDownPos.x = ev.clientX;
      pointerDownPos.y = ev.clientY;
    };

    const handlePointerUp = (ev: PointerEvent) => {
      const dx = ev.clientX - pointerDownPos.x;
      const dy = ev.clientY - pointerDownPos.y;
      if (Math.hypot(dx, dy) > 6) return;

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

    // ResizeObserver for crisp responsiveness
    const ro = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 600;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    // Main 60fps Animation Loop
    let rafId = 0;
    let prevNow = performance.now();
    const desiredCamPos = new THREE.Vector3();
    const desiredLookAt = new THREE.Vector3();

    const animate = (now: number) => {
      const dt = Math.min(0.05, (now - prevNow) / 1000);
      prevNow = now;
      const tSec = now * 0.001;

      // 1. Forward-only train interpolation along CatmullRomCurve3
      const anim = animStateRef.current;
      if (anim.active) {
        const progress = Math.min(1, (now - anim.startTime) / anim.durationMs);
        const eased = easeInOutCubic(progress);
        const prevU = currentURef.current;
        const nextUnwrapped = anim.startU + anim.forwardDelta * eased;
        const stepDelta = Math.max(0, nextUnwrapped - anim.startU - ((prevU - anim.startU + 1) % 1) * 0);
        void stepDelta;
        currentURef.current = ((nextUnwrapped % 1) + 1) % 1;
        wheelSpinRef.current = nextUnwrapped * totalLen * 1.4;
        syncTrainCars();

        if (progress >= 1) {
          anim.active = false;
          isMovingRef.current = false;
          onMoveStateRef.current?.(false);
          bellRingUntilRef.current = now + 1800;
          if (anim.stop) onArrivedRef.current?.(anim.stop);
        }
      }

      // 2. Wheels, Piston Rods, Bell & Flags
      train.wheels.forEach((w) => {
        w.rotation.x = wheelSpinRef.current;
      });
      const rodY = 0.56 + Math.sin(wheelSpinRef.current) * 0.14;
      const rodZ = 0.1 + Math.cos(wheelSpinRef.current) * 0.22;
      train.rods.forEach((r) => {
        r.position.y = rodY;
        r.position.z = rodZ;
      });
      if (now < bellRingUntilRef.current) {
        train.bell.rotation.z = Math.sin(tSec * 22) * 0.35;
      } else {
        train.bell.rotation.z *= 0.85;
      }

      campus.animatedFlags.forEach((flag, idx) => {
        flag.rotation.y = Math.sin(tSec * 3.2 + idx) * 0.22;
      });
      train.flags.forEach((flag, idx) => {
        flag.rotation.z = Math.sin(tSec * 4.5 + idx) * 0.14;
      });
      campus.fountainRipples.forEach((rip, idx) => {
        const s = 1 + ((tSec * 0.35 + idx * 0.5) % 1) * 0.65;
        rip.scale.set(s, s, 1);
      });

      // 3. 3D Volumetric Steam Smoke Sprites
      const spawnInterval = isMovingRef.current ? 55 : 420;
      if (now - lastSmokeMs >= spawnInterval) {
        lastSmokeMs = now;
        train.stackMarker.getWorldPosition(stackWorld);
        train.loco.getWorldDirection(locoForward);
        const sprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: smokeTex,
            transparent: true,
            depthWrite: false,
            opacity: 0.72,
          })
        );
        sprite.position.copy(stackWorld);
        const moving = isMovingRef.current;
        const startScale = moving ? 0.95 : 0.65;
        sprite.scale.set(startScale, startScale, 1);
        scene.add(sprite);
        smokes.push({
          sprite,
          vx: -locoForward.x * (moving ? 3.2 : 0.5) + (Math.random() - 0.5) * 0.8,
          vy: moving ? 3.6 : 2.1,
          vz: -locoForward.z * (moving ? 3.2 : 0.5) + (Math.random() - 0.5) * 0.8,
          age: 0,
          maxAge: moving ? 1.85 : 1.9,
          startScale,
          endScale: moving ? 5.2 : 2.8,
        });
      }

      for (let i = smokes.length - 1; i >= 0; i--) {
        const sp = smokes[i];
        sp.age += dt;
        const life = sp.age / sp.maxAge;
        if (life >= 1) {
          scene.remove(sp.sprite);
          sp.sprite.material.dispose();
          smokes.splice(i, 1);
          continue;
        }
        sp.sprite.position.x += sp.vx * dt;
        sp.sprite.position.y += sp.vy * dt;
        sp.sprite.position.z += sp.vz * dt;
        const sc = sp.startScale + (sp.endScale - sp.startScale) * Math.pow(life, 0.72);
        sp.sprite.scale.set(sc, sc, 1);
        sp.sprite.material.opacity = (1 - life) * (life < 0.15 ? life / 0.15 : 0.72);
      }

      // 4. Cinematic 3D Follow / Orbit Camera Choreography
      if (cameraModeRef.current === "follow") {
        controls.enabled = false;
        const stop = activeStopRef.current;
        train.loco.getWorldDirection(locoForward);
        const outward = new THREE.Vector3(train.loco.position.x, 0, train.loco.position.z);
        if (outward.lengthSq() < 1) outward.set(0, 0, 1);
        outward.normalize();

        if (isMovingRef.current || !stop) {
          // Swooping 3/4 Chase Drone behind & outward of the locomotive
          desiredCamPos
            .copy(train.loco.position)
            .addScaledVector(locoForward, -22)
            .addScaledVector(outward, 16)
            .add(new THREE.Vector3(0, 13.5, 0));
          desiredLookAt.copy(train.loco.position).addScaledVector(locoForward, 8).add(new THREE.Vector3(0, 2.2, 0));
        } else {
          // Gentle Architectural 3D Orbit around the destination Mandir & Train
          const { wx, wz } = toWorldXZ(stop.venue.x, stop.venue.y);
          const midX = train.loco.position.x * 0.4 + wx * 0.6;
          const midZ = train.loco.position.z * 0.4 + wz * 0.6;
          const orbitAng = tSec * 0.22;
          const dist = stop.venue.iconType === "mandir" ? 39 : 31;
          desiredCamPos.set(
            midX + Math.sin(orbitAng) * 14 + outward.x * dist * 0.7,
            stop.venue.iconType === "mandir" ? 19 : 15,
            midZ + Math.cos(orbitAng) * 10 + outward.z * dist * 0.7
          );
          desiredLookAt.set(midX, stop.venue.iconType === "mandir" ? 5.5 : 3.5, midZ);
        }

        camera.position.lerp(desiredCamPos, 1 - Math.exp(-3.2 * dt));
        controls.target.lerp(desiredLookAt, 1 - Math.exp(-4.0 * dt));
        camera.lookAt(controls.target);
      } else {
        controls.enabled = true;
        controls.update();
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.domElement.removeEventListener("pointerdown", handlePointerDown);
      renderer.domElement.removeEventListener("pointerup", handlePointerUp);
      controls.dispose();
      smokes.forEach((s) => s.sprite.material.dispose());
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // Rebuild cleanly when theme or venues layout changes
  }, [venues, isEvening]);

  // Update 3D floating label sprites cleanly when language or active stop changes
  useEffect(() => {
    const campus = campusRef.current;
    if (!campus) return;
    venues.forEach((v) => {
      const sprite = campus.labelSprites.get(v.id);
      if (!sprite) return;
      const isActive = activeStop?.venue.id === v.id;
      const badges = badgesByVenue.get(v.id) || [];
      const badgeStr = badges.length > 0 ? `#${badges.join(",")}` : "";
      const label = language === "gu" ? v.shortGu : v.shortEn;
      const oldTex = sprite.material.map;
      sprite.material.map = createLabelSpriteTexture(label, badgeStr, isActive, isEvening);
      sprite.material.needsUpdate = true;
      oldTex?.dispose();
    });
  }, [venues, activeStop, badgesByVenue, language, isEvening]);

  // Trigger forward-only 3D train journey when activeStop changes
  useEffect(() => {
    const campus = campusRef.current;
    if (!campus || !activeStop) return;

    const stopKey = `${activeStop.day.id}:${activeStop.session.id}`;
    if (lastTargetKeyRef.current === stopKey) return;
    const isInitial = lastTargetKeyRef.current === null;
    lastTargetKeyRef.current = stopKey;

    const targetU = campus.stationUByVenueId.get(activeStop.venue.id) ?? 0;
    if (isInitial) {
      currentURef.current = targetU;
      return;
    }

    const startU = currentURef.current;
    const forwardDelta = ((targetU - startU) % 1 + 1) % 1;

    if (forwardDelta < 0.004 || forwardDelta > 0.996) {
      bellRingUntilRef.current = performance.now() + 1800;
      onArrivedRef.current?.(activeStop);
      return;
    }

    const durationMs = Math.min(4400, Math.max(1750, forwardDelta * 6200));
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

  const resetOrbitView = () => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    cam.position.set(0, 68, 86);
    ctrl.target.set(0, 2, 0);
    ctrl.update();
  };

  return (
    <div className="relative w-full h-full overflow-hidden">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* 3D Camera Mode Switcher */}
      {!isKioskMode && (
        <div className="absolute right-3 top-3 z-20 flex flex-col gap-1.5 rounded-xl border border-amber-400/30 bg-stone-950/75 p-1.5 backdrop-blur-md shadow-lg">
          <button
            type="button"
            onClick={() => setCameraMode((m) => (m === "follow" ? "orbit" : "follow"))}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
              cameraMode === "follow"
                ? "bg-amber-500 text-stone-950"
                : "text-amber-100 hover:bg-amber-500/20"
            }`}
            title="Switch between Cinematic 3D Follow & Free 360° Drone Orbit"
          >
            {cameraMode === "follow" ? (
              <>
                <Globe2 className="w-3.5 h-3.5" />
                <span>{language === "gu" ? "360° ડ્રોન વ્યૂ" : "360° Campus"}</span>
              </>
            ) : (
              <>
                <Focus className="w-3.5 h-3.5" />
                <span>{language === "gu" ? "3D ટ્રેન કેમેરા" : "Follow Train"}</span>
              </>
            )}
          </button>

          {cameraMode === "orbit" && (
            <button
              type="button"
              onClick={resetOrbitView}
              className="flex items-center justify-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold text-amber-200 hover:bg-amber-500/20 border-t border-amber-400/20 pt-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{language === "gu" ? "રીસેટ વ્યૂ" : "Reset 3D"}</span>
            </button>
          )}
        </div>
      )}

      {!isKioskMode && cameraMode === "orbit" && (
        <div className="pointer-events-none absolute bottom-3 left-3 z-20 rounded-full bg-stone-950/70 border border-amber-400/25 px-3 py-1 text-[11px] text-amber-200 backdrop-blur-md">
          {language === "gu"
            ? "૩૬૦° ફેરવવા માટે ડ્રેગ કરો • ઝૂમ માટે સ્ક્રોલ કરો • મંદિર પર ક્લિક કરો"
            : "Drag to rotate 360° • Scroll/pinch to zoom • Click any 3D Mandir"}
        </div>
      )}
    </div>
  );
}
