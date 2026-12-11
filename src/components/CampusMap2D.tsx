"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Focus, Maximize, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import type { CampusVenue, FlattenedStop, UtsavDay } from "@/types/utsav";
import { buildClosedTrackSegments, buildFullClosedPathD } from "@/lib/track-geometry";
import { CampusLandmarkArt } from "@/components/CampusLandmarkArt";
import {
  HeritageTrainSvg,
  type CarTransform,
  type SmokeParticle,
} from "@/components/HeritageTrainSvg";

const CANVAS_W = 1800;
const CANVAS_H = 1050;

interface CampusMap2DProps {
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

function getTransformAtDist(pathEl: SVGPathElement, totalLen: number, dist: number): CarTransform {
  const wrapped = ((dist % totalLen) + totalLen) % totalLen;
  const pt = pathEl.getPointAtLength(wrapped);
  const delta = 3;
  const pPrev = pathEl.getPointAtLength(((wrapped - delta) % totalLen + totalLen) % totalLen);
  const pNext = pathEl.getPointAtLength((wrapped + delta) % totalLen);
  const angleDeg = (Math.atan2(pNext.y - pPrev.y, pNext.x - pPrev.x) * 180) / Math.PI;
  return { x: pt.x, y: pt.y, angleDeg };
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function PalmTree({ x, y, scale = 1, isEvening }: { x: number; y: number; scale?: number; isEvening: boolean }) {
  const frondColor = isEvening ? "#1e4d32" : "#228b45";
  const frondLight = isEvening ? "#2a6945" : "#34a853";
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`}>
      <ellipse cx="4" cy="22" rx="16" ry="5" fill="#000" opacity="0.22" />
      <path d="M -2 22 Q 1 4 0 -16 L 3 -16 Q 4 4 2 22 Z" fill="#6b4423" />
      {[-55, -20, 20, 55, 130, 170, 210].map((deg, idx) => (
        <path
          key={idx}
          d="M 1 -16 Q 16 -24 28 -10 Q 14 -14 1 -14 Z"
          fill={idx % 2 === 0 ? frondColor : frondLight}
          transform={`rotate(${deg} 1 -16)`}
        />
      ))}
    </g>
  );
}

function BotanicalTree({
  x,
  y,
  scale = 1,
  isEvening,
}: {
  x: number;
  y: number;
  scale?: number;
  isEvening: boolean;
}) {
  const darkLeaf = isEvening ? "#143d25" : "#166534";
  const midLeaf = isEvening ? "#1d5434" : "#228b45";
  const topLeaf = isEvening ? "#286b42" : "#4ade80";
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`}>
      <ellipse cx="5" cy="20" rx="22" ry="7.5" fill="#000" opacity="0.22" />
      <path d="M -3.5 20 L -2 2 L 2 2 L 3.5 20 Z" fill="#5c3a21" />
      <circle cx="-11" cy="-2" r="14" fill={darkLeaf} />
      <circle cx="11" cy="-1" r="13" fill={darkLeaf} />
      <circle cx="0" cy="-12" r="17" fill={midLeaf} />
      <circle cx="-6" cy="-14" r="10" fill={topLeaf} opacity="0.72" />
      <circle cx="7" cy="-9" r="9" fill={topLeaf} opacity="0.55" />
    </g>
  );
}

function LampPost({ x, y, isEvening }: { x: number; y: number; isEvening: boolean }) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      {isEvening && <circle cx="0" cy="-16" r="34" fill="#fbbf24" opacity="0.16" />}
      <ellipse cx="0" cy="4" rx="5" ry="2" fill="#000" opacity="0.25" />
      <rect x="-1.5" y="-14" width="3" height="18" fill="#57534e" />
      <circle cx="0" cy="-16" r="3.5" fill={isEvening ? "#fef08a" : "#e7e5e4"} stroke="#b45309" strokeWidth="0.9" />
    </g>
  );
}

export function CampusMap2D({
  venues,
  currentDay,
  activeStop,
  theme,
  language,
  isKioskMode,
  onSelectVenue,
  onTrainMoveStateChange,
  onTrainArrivedAtTarget,
}: CampusMap2DProps) {
  const isEvening = theme === "evening";

  const trackWaypoints = useMemo(
    () => venues.map((v) => ({ x: v.stationX, y: v.stationY, venueId: v.id })),
    [venues]
  );

  const segments = useMemo(
    () => buildClosedTrackSegments(trackWaypoints.map((p) => ({ x: p.x, y: p.y }))),
    [trackWaypoints]
  );

  const fullPathD = useMemo(() => {
    if (segments.length === 0) return "";
    const first = segments[0].from;
    const cmds = segments.map(
      (s) =>
        `C ${s.cp1.x.toFixed(2)} ${s.cp1.y.toFixed(2)}, ${s.cp2.x.toFixed(2)} ${s.cp2.y.toFixed(2)}, ${s.to.x.toFixed(2)} ${s.to.y.toFixed(2)}`
    );
    return `M ${first.x.toFixed(2)} ${first.y.toFixed(2)} ${cmds.join(" ")} Z`;
  }, [segments]);
  void buildFullClosedPathD;

  const fullPathRef = useRef<SVGPathElement | null>(null);
  const segRefs = useRef<(SVGPathElement | null)[]>([]);
  const stationDistancesRef = useRef<Map<string, number>>(new Map());
  const totalLengthRef = useRef<number>(0);
  const currentDistRef = useRef<number>(0);
  const animFrameRef = useRef<number | null>(null);
  const lastTargetStopIdRef = useRef<string | null>(null);
  const isMovingRef = useRef<boolean>(false);
  const locoRef = useRef<CarTransform>({
    x: venues[0]?.stationX ?? 330,
    y: venues[0]?.stationY ?? 755,
    angleDeg: -90,
  });
  const smokeIdRef = useRef<number>(1);
  const lastSmokeSpawnRef = useRef<number>(0);

  const [cameraMode, setCameraMode] = useState<"follow" | "full">("follow");
  const [isMoving, setIsMoving] = useState(false);
  const [isRingingBell, setIsRingingBell] = useState(false);
  const [wheelAngleDeg, setWheelAngleDeg] = useState(0);
  const [smokeParticles, setSmokeParticles] = useState<SmokeParticle[]>([]);
  const [trainCars, setTrainCars] = useState<{
    loco: CarTransform;
    tender: CarTransform;
    coach1: CarTransform;
    coach2: CarTransform;
  }>({
    loco: { x: venues[0]?.stationX ?? 330, y: venues[0]?.stationY ?? 755, angleDeg: -90 },
    tender: { x: venues[0]?.stationX ?? 330, y: (venues[0]?.stationY ?? 755) + 52, angleDeg: -90 },
    coach1: { x: venues[0]?.stationX ?? 330, y: (venues[0]?.stationY ?? 755) + 108, angleDeg: -90 },
    coach2: { x: venues[0]?.stationX ?? 330, y: (venues[0]?.stationY ?? 755) + 178, angleDeg: -90 },
  });

  // Manual Zoom & Pan in Full Campus mode
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const updateAllTrainCars = (pathEl: SVGPathElement, total: number, dist: number) => {
    const loco = getTransformAtDist(pathEl, total, dist);
    locoRef.current = loco;
    setTrainCars({
      loco,
      tender: getTransformAtDist(pathEl, total, dist - 55),
      coach1: getTransformAtDist(pathEl, total, dist - 114),
      coach2: getTransformAtDist(pathEl, total, dist - 184),
    });
  };

  // Measure exact SVG path distances for every venue station
  useEffect(() => {
    const pathEl = fullPathRef.current;
    if (!pathEl || venues.length === 0) return;

    const total = pathEl.getTotalLength();
    totalLengthRef.current = total;

    const map = new Map<string, number>();
    let cumulative = 0;
    trackWaypoints.forEach((wp, idx) => {
      if (wp.venueId) {
        map.set(wp.venueId, cumulative);
      }
      const segEl = segRefs.current[idx];
      if (segEl) {
        cumulative += segEl.getTotalLength();
      }
    });
    stationDistancesRef.current = map;

    const startDist = map.get(activeStop?.venue.id || venues[0].id) ?? 0;
    currentDistRef.current = startDist;
    updateAllTrainCars(pathEl, total, startDist);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fullPathD, venues.length]);

  // Real world-space volumetric smoke particle loop
  useEffect(() => {
    let rafId: number;
    let lastTime = performance.now();

    const tickSmoke = (now: number) => {
      const dt = Math.min(0.06, (now - lastTime) / 1000);
      lastTime = now;

      const moving = isMovingRef.current;
      const spawnInterval = moving ? 65 : 420;
      const shouldSpawn = now - lastSmokeSpawnRef.current >= spawnInterval;

      setSmokeParticles((prev) => {
        const updated = prev
          .map((p) => ({
            ...p,
            x: p.x + p.vx * dt,
            y: p.y + p.vy * dt,
            age: p.age + dt,
          }))
          .filter((p) => p.age < p.maxAge);

        if (shouldSpawn) {
          lastSmokeSpawnRef.current = now;
          const loco = locoRef.current;
          const rad = (loco.angleDeg * Math.PI) / 180;
          // Exact world coordinates of the smokestack tip (local x=29, y=-30, mirrored when leftward)
          const stackLocalY = Math.abs(loco.angleDeg) > 90 ? 30 : -30;
          const stackX = loco.x + Math.cos(rad) * 29 - Math.sin(rad) * stackLocalY;
          const stackY = loco.y + Math.sin(rad) * 29 + Math.cos(rad) * stackLocalY;
          const backVx = -Math.cos(rad) * (moving ? 26 : 6) + (Math.random() - 0.5) * 10;
          const backVy = -Math.sin(rad) * (moving ? 14 : 4) - (moving ? 28 : 18);

          updated.push({
            id: smokeIdRef.current++,
            x: stackX,
            y: stackY,
            vx: backVx,
            vy: backVy,
            age: 0,
            maxAge: moving ? 1.55 : 1.8,
            startR: moving ? 4.5 : 3.2,
            endR: moving ? 25 : 15,
          });
        }

        return updated.slice(-45);
      });

      rafId = requestAnimationFrame(tickSmoke);
    };

    rafId = requestAnimationFrame(tickSmoke);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Latest props, read by the animation without restarting it
  const latestRef = useRef({ activeStop, onTrainArrivedAtTarget, onTrainMoveStateChange });
  useEffect(() => {
    latestRef.current = { activeStop, onTrainArrivedAtTarget, onTrainMoveStateChange };
  });

  const targetKey = activeStop
    ? `${activeStop.day.id}:${activeStop.session.id}:${activeStop.venue.id}`
    : null;

  // FORWARD-ONLY train movement around the closed campus loop (Train NEVER reverses!)
  useEffect(() => {
    const pathEl = fullPathRef.current;
    const total = totalLengthRef.current;
    const activeStop = latestRef.current.activeStop;
    if (!pathEl || !total || !activeStop || !targetKey) return;

    const isInitialMount = lastTargetStopIdRef.current === null;
    lastTargetStopIdRef.current = targetKey;

    const setMoving = (moving: boolean) => {
      isMovingRef.current = moving;
      setIsMoving(moving);
      latestRef.current.onTrainMoveStateChange?.(moving);
    };

    const targetDist = stationDistancesRef.current.get(activeStop.venue.id) ?? 0;
    const startDist = currentDistRef.current;

    if (isInitialMount) {
      currentDistRef.current = targetDist;
      updateAllTrainCars(pathEl, total, targetDist);
      return;
    }

    // Strictly non-negative forward distance clockwise along the closed track
    const forwardDelta = ((targetDist - startDist) % total + total) % total;

    const triggerArrival = () => {
      setIsRingingBell(true);
      setTimeout(() => setIsRingingBell(false), 1800);
      latestRef.current.onTrainArrivedAtTarget?.(latestRef.current.activeStop ?? activeStop);
    };

    if (forwardDelta < 6 || forwardDelta > total - 6) {
      setMoving(false);
      triggerArrival();
      return;
    }

    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);

    const durationMs = Math.min(4300, Math.max(1700, forwardDelta * 1.15));
    const startTime = performance.now();

    setMoving(true);

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = easeInOutCubic(progress);
      const traveled = forwardDelta * eased;
      const d = startDist + traveled;
      currentDistRef.current = ((d % total) + total) % total;

      setWheelAngleDeg((d / 38) * 360);
      updateAllTrainCars(pathEl, total, currentDistRef.current);

      if (progress < 1) {
        animFrameRef.current = requestAnimationFrame(step);
      } else {
        setMoving(false);
        triggerArrival();
      }
    };

    animFrameRef.current = requestAnimationFrame(step);

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [targetKey]);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const [aspect, setAspect] = useState(1140 / 665);
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) setAspect(width / height);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const viewBoxStr = useMemo(() => {
    if (cameraMode === "full") {
      return `0 0 ${CANVAS_W} ${CANVAS_H}`;
    }
    let camW: number;
    let camH: number;
    if (aspect < 1) {
      camW = 620;
      camH = Math.min(CANVAS_H, camW / aspect);
    } else {
      camH = Math.max(450, Math.min(665, 1140 / aspect));
      camW = Math.min(CANVAS_W, camH * aspect);
    }
    const focusX = activeStop && !isMoving
      ? trainCars.loco.x * 0.5 + activeStop.venue.x * 0.5
      : trainCars.loco.x;
    const focusY = activeStop && !isMoving
      ? trainCars.loco.y * 0.5 + activeStop.venue.y * 0.5
      : trainCars.loco.y;
    const vx = Math.max(0, Math.min(CANVAS_W - camW, focusX - camW / 2));
    const vy = Math.max(0, Math.min(CANVAS_H - camH, focusY - camH / 2));
    return `${vx.toFixed(1)} ${vy.toFixed(1)} ${camW.toFixed(1)} ${camH.toFixed(1)}`;
  }, [cameraMode, activeStop, isMoving, aspect, trainCars.loco.x, trainCars.loco.y]);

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

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (cameraMode !== "full" || (e.target as HTMLElement).closest("[role='button']")) return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    setPan({
      x: dragRef.current.origX + (e.clientX - dragRef.current.startX),
      y: dragRef.current.origY + (e.clientY - dragRef.current.startY),
    });
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  return (
    <div
      ref={rootRef}
      className="relative w-full h-full overflow-hidden select-none touch-none"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
    >
      {/* Camera Mode & Zoom Controls */}
      {!isKioskMode && (
        <div className="absolute right-3 top-3 z-20 flex flex-col gap-1.5 rounded-xl border border-amber-400/30 bg-stone-950/75 p-1.5 backdrop-blur-md shadow-lg">
          <button
            type="button"
            onClick={() => {
              setCameraMode((m) => (m === "follow" ? "full" : "follow"));
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
              cameraMode === "follow"
                ? "bg-amber-500 text-stone-950"
                : "text-amber-100 hover:bg-amber-500/20"
            }`}
          >
            {cameraMode === "follow" ? (
              <>
                <Maximize className="w-3.5 h-3.5" />
                <span>{language === "gu" ? "સંપૂર્ણ પરિસર" : "Full Map"}</span>
              </>
            ) : (
              <>
                <Focus className="w-3.5 h-3.5" />
                <span>{language === "gu" ? "ટ્રેન કેમેરા" : "Follow Train"}</span>
              </>
            )}
          </button>

          {cameraMode === "full" && (
            <div className="flex items-center justify-around border-t border-amber-400/20 pt-1">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(3, +(z + 0.2).toFixed(2)))}
                className="p-1.5 rounded-lg text-amber-100 hover:bg-amber-500/20"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.8, +(z - 0.2).toFixed(2)))}
                className="p-1.5 rounded-lg text-amber-100 hover:bg-amber-500/20"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                }}
                className="p-1.5 rounded-lg text-amber-100 hover:bg-amber-500/20"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      <div
        className="w-full h-full flex items-center justify-center transition-transform duration-150 ease-out"
        style={
          cameraMode === "full"
            ? { transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }
            : undefined
        }
      >
        <svg
          viewBox={viewBoxStr}
          className="w-full h-full"
          preserveAspectRatio={cameraMode === "full" ? "xMidYMid meet" : "xMidYMid slice"}
        >
          <defs>
            <linearGradient id="rajkotSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={isEvening ? "#110c1c" : "#fef3df"} />
              <stop offset="50%" stopColor={isEvening ? "#24162d" : "#fae3c2"} />
              <stop offset="100%" stopColor={isEvening ? "#3b1d28" : "#f3cfa2"} />
            </linearGradient>

            <radialGradient id="mandirHalo" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fbbf24" stopOpacity={isEvening ? "0.38" : "0.22"} />
              <stop offset="100%" stopColor="#fbbf24" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Sky Horizon */}
          <rect width={CANVAS_W} height={CANVAS_H} fill="url(#rajkotSky)" />

          {isEvening ? (
            <g>
              {[
                [120, 55], [270, 42], [490, 58], [670, 35], [1080, 38],
                [1280, 52], [1510, 42], [1690, 75], [1620, 130], [95, 130],
              ].map(([sx, sy], i) => (
                <circle key={i} cx={sx} cy={sy} r={i % 2 === 0 ? 2.4 : 1.5} fill="#fef3c7" opacity="0.78">
                  <animate
                    attributeName="opacity"
                    values="0.35;0.95;0.35"
                    dur={`${2.6 + (i % 4)}s`}
                    repeatCount="indefinite"
                  />
                </circle>
              ))}
              <circle cx="1635" cy="74" r="24" fill="#fef3c7" opacity="0.92" />
              <circle cx="1646" cy="68" r="21" fill="#181226" />
            </g>
          ) : (
            <g>
              <circle cx="1635" cy="78" r="34" fill="#f59e0b" opacity="0.68" />
              <circle cx="1635" cy="78" r="58" fill="#fde68a" opacity="0.25" />
            </g>
          )}

          {/* Main Campus Footprint Polygon (West of Sahakar Nagar Main Rd) */}
          <polygon
            points="220,865 220,75 1070,75 1235,705 790,925 650,955"
            fill={isEvening ? "#221b26" : "#efe6d6"}
            stroke={isEvening ? "#8c4a2b" : "#b86b43"}
            strokeWidth="6"
            strokeLinejoin="round"
          />

          {/* East Campus Polygon: BAPS Chhatralay & Premvati (East of Sahakar Nagar Main Rd) */}
          <polygon
            points="1260,375 1640,345 1660,685 1360,745"
            fill={isEvening ? "#221b26" : "#efe6d6"}
            stroke={isEvening ? "#8c4a2b" : "#b86b43"}
            strokeWidth="6"
            strokeLinejoin="round"
          />

          {/* Clean Central Courtyard Plaza Highlight */}
          <polygon
            points="600,350 1055,350 1085,805 730,870 615,655"
            fill={isEvening ? "#2b222f" : "#f6efe2"}
            stroke={isEvening ? "#4b3844" : "#d9c6ab"}
            strokeWidth="2"
          />

          {/* Sahakar Nagar Main Rd separating Main Campus & Chhatralay/Premvati */}
          <g transform="translate(1210, 445) rotate(71)">
            <rect x="-430" y="-42" width="860" height="84" fill={isEvening ? "#1d1e29" : "#56524d"} />
            <line
              x1="-410"
              y1="0"
              x2="410"
              y2="0"
              stroke="#fbbf24"
              strokeWidth="3"
              strokeDasharray="28 22"
              opacity="0.7"
            />
            <text
              x="0"
              y="-14"
              textAnchor="middle"
              fontSize="13"
              fontWeight="700"
              letterSpacing="2"
              fill="#fef3c7"
              opacity="0.9"
            >
              SAHAKAR NAGAR MAIN RD
            </text>
          </g>

          {/* Diagonal Kalawad Road (SH-23) matching Satellite Photo */}
          <g transform="translate(1060, 955) rotate(-19)">
            <rect x="-780" y="-42" width="1680" height="90" fill={isEvening ? "#1d1e29" : "#56524d"} />
            <line
              x1="-740"
              y1="3"
              x2="860"
              y2="3"
              stroke="#fbbf24"
              strokeWidth="3.5"
              strokeDasharray="34 26"
              opacity="0.7"
            />
            <text
              x="0"
              y="34"
              textAnchor="middle"
              fontSize="15"
              fontWeight="700"
              letterSpacing="3"
              fill="#fef3c7"
              opacity="0.9"
            >
              {language === "gu"
                ? "કાલાવડ રોડ (SH-23) • બી.એ.પી.એસ. રાજકોટ"
                : "KALAWAD ROAD (SH-23) • BAPS RAJKOT MANDIR"}
            </text>
          </g>

          {/* Real Campus Perimeter Trees & Palms along Roads & Courtyards */}
          <PalmTree x={620} y={950} scale={1.05} isEvening={isEvening} />
          <PalmTree x={870} y={910} scale={1.05} isEvening={isEvening} />
          <PalmTree x={1010} y={860} scale={1.05} isEvening={isEvening} />
          <PalmTree x={1150} y={810} scale={1.05} isEvening={isEvening} />

          <BotanicalTree x={280} y={795} scale={1.05} isEvening={isEvening} />
          <BotanicalTree x={280} y={640} scale={1.05} isEvening={isEvening} />
          <BotanicalTree x={280} y={370} scale={1.05} isEvening={isEvening} />
          <BotanicalTree x={280} y={180} scale={1.05} isEvening={isEvening} />
          <BotanicalTree x={1000} y={310} scale={0.95} isEvening={isEvening} />
          <BotanicalTree x={1075} y={300} scale={0.95} isEvening={isEvening} />
          <BotanicalTree x={1420} y={740} scale={1.05} isEvening={isEvening} />
          <BotanicalTree x={1510} y={715} scale={1.05} isEvening={isEvening} />
          <BotanicalTree x={1595} y={665} scale={1.05} isEvening={isEvening} />
          <BotanicalTree x={1610} y={400} scale={1.05} isEvening={isEvening} />

          {/* Sandstone Deepstambh Lamp Posts */}
          {[
            [705, 845], [690, 625], [645, 420], [885, 365], [1110, 460], [1340, 505],
          ].map(([lx, ly], i) => (
            <LampPost key={i} x={lx} y={ly} isEvening={isEvening} />
          ))}

          {/* Aura behind Main Mandir */}
          <circle cx="1025" cy="585" r="245" fill="url(#mandirHalo)" />

          {/* Invisible Exact Measurement Paths */}
          <path ref={fullPathRef} d={fullPathD} fill="none" stroke="none" />
          {segments.map((seg, i) => (
            <path
              key={i}
              ref={(el) => {
                segRefs.current[i] = el;
              }}
              d={seg.d}
              fill="none"
              stroke="none"
            />
          ))}

          {/* Realistic Ballast Embankment, Timber Sleepers & Twin Steel Rails */}
          <path
            d={fullPathD}
            fill="none"
            stroke={isEvening ? "#312832" : "#b8a68e"}
            strokeWidth="38"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={fullPathD}
            fill="none"
            stroke={isEvening ? "#4b2e1e" : "#6b3d1e"}
            strokeWidth="25"
            strokeDasharray="6 12"
          />
          <path
            d={fullPathD}
            fill="none"
            stroke={isEvening ? "#a8a29e" : "#44403c"}
            strokeWidth="12"
          />
          <path
            d={fullPathD}
            fill="none"
            stroke={isEvening ? "#221b26" : "#d6c3a5"}
            strokeWidth="7"
          />
          <path
            d={fullPathD}
            fill="none"
            stroke="#fbbf24"
            strokeWidth="2.2"
            strokeOpacity="0.45"
          />

          {/* Covered Station Platforms & Beacons */}
          {venues.map((v, idx) => (
            <g key={`plat-${v.id}`} transform={`translate(${v.stationX}, ${v.stationY})`}>
              {/* Platform Stone Curb */}
              <rect
                x="-28"
                y="-11"
                width="56"
                height="22"
                rx="6"
                fill={isEvening ? "#3f2e30" : "#e7d3b7"}
                stroke={activeStop?.venue.id === v.id ? "#fbbf24" : "#92400e"}
                strokeWidth={activeStop?.venue.id === v.id ? "2" : "1.2"}
                opacity="0.9"
              />
              <circle
                r={activeStop?.venue.id === v.id ? 20 : 10}
                fill={activeStop?.venue.id === v.id ? "#fbbf24" : v.accentColor}
                opacity={activeStop?.venue.id === v.id ? 0.32 : 0.16}
              >
                {activeStop?.venue.id === v.id && (
                  <animate attributeName="r" values="14;25;14" dur="1.8s" repeatCount="indefinite" />
                )}
              </circle>
              <circle
                r="5.5"
                fill={activeStop?.venue.id === v.id ? "#fef08a" : "#f59e0b"}
                stroke="#451a03"
                strokeWidth="1.8"
              />
              {idx === 0 && (
                <text
                  x="-46"
                  y="24"
                  fontSize="11.5"
                  fontWeight="800"
                  fill={isEvening ? "#fde68a" : "#7c2d12"}
                >
                  {language === "gu" ? "પ્રારંભ" : "START"}
                </text>
              )}
            </g>
          ))}

          {/* 8 Authentic Architectural Landmarks */}
          {venues.map((venue) => {
            const badges = badgesByVenue.get(venue.id) || [];
            return (
              <CampusLandmarkArt
                key={venue.id}
                venue={venue}
                theme={theme}
                language={language}
                isActive={activeStop?.venue.id === venue.id}
                hasSessionOnDay={badges.length > 0}
                sessionBadges={badges}
                onClick={() => onSelectVenue(venue.id)}
              />
            );
          })}

          {/* Realistic Heritage Steam Train + World-Space Smoke Plumes */}
          <HeritageTrainSvg
            loco={trainCars.loco}
            tender={trainCars.tender}
            coach1={trainCars.coach1}
            coach2={trainCars.coach2}
            wheelAngleDeg={wheelAngleDeg}
            isRingingBell={isRingingBell}
            theme={theme}
            smokeParticles={smokeParticles}
          />
        </svg>
      </div>
    </div>
  );
}
