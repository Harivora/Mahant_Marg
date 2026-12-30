"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Focus, Maximize, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import type { CampusVenue, FlattenedStop, UtsavDay } from "@/types/utsav";
import { buildClosedTrackSegments, buildFullClosedPathD } from "@/lib/track-geometry";
import { CampusLandmarkArt } from "@/components/CampusLandmarkArt";
import { GolfCartSvg, type CarTransform } from "@/components/GolfCartSvg";
import { snapToPath, type MapGps } from "@/lib/gps";
import { driveEase, driveSeconds, locate, poseOf, type LiveSource } from "@/lib/schedule";

const CANVAS_W = 1800;
const CANVAS_H = 1050;

/** The path runs between the Main Mandir and the east wall, always inside the campus. */
const AFTER_STOP: Record<string, Array<{ x: number; y: number }>> = {
  "entry-gate": [{ x: 1069, y: 801 }],
  "main-mandir": [{ x: 1231, y: 694 }, { x: 1253, y: 612 }, { x: 1206, y: 475 }],
  "chhatralay-premvati": [{ x: 1106, y: 359 }],
  "akshar-brahm-sankul": [{ x: 769, y: 756 }],
};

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
  /** When set, the cart follows this schedule and ignores activeStop for movement */
  live?: LiveSource | null;
  /** Live GPS from the golf car; while set it moves the car instead of the timetable */
  gps?: MapGps | null;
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
  live = null,
  gps = null,
}: CampusMap2DProps) {
  const isEvening = theme === "evening";

  const trackWaypoints = useMemo(
    () =>
      venues.flatMap((v): Array<{ x: number; y: number; venueId?: string }> => {
        const stop = { x: v.stationX, y: v.stationY, venueId: v.id };
        return [stop, ...(AFTER_STOP[v.id] ?? [])];
      }),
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

  const [cameraMode, setCameraMode] = useState<"follow" | "full">("follow");
  const [isMoving, setIsMoving] = useState(false);
  const [walkPhase, setWalkPhase] = useState(0);
  const [cart, setCart] = useState<CarTransform>({
    x: venues[0]?.stationX ?? 330,
    y: venues[0]?.stationY ?? 755,
    angleDeg: -90,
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

  const updateCart = (pathEl: SVGPathElement, total: number, dist: number) => {
    const t = getTransformAtDist(pathEl, total, dist);
    locoRef.current = t;
    setCart(t);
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
    updateCart(pathEl, total, startDist);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fullPathD, venues.length]);

  // Latest props, read by the animation without restarting it
  const latestRef = useRef({ activeStop, onTrainArrivedAtTarget, onTrainMoveStateChange, live, gps });
  useEffect(() => {
    latestRef.current = { activeStop, onTrainArrivedAtTarget, onTrainMoveStateChange, live, gps };
  });
  const isLive = live !== null;

  // Live mode: the cart is placed from the schedule clock every frame and chases it smoothly
  useEffect(() => {
    if (!isLive) return;
    let raf = 0;
    let last = performance.now();
    let first = true;
    let prevTarget = 0;
    let movingNow = false;
    let lastSnap: number | null = null;
    let samples: { total: number; pts: Array<{ x: number; y: number }> } | null = null;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const src = latestRef.current.live;
      const pathEl = fullPathRef.current;
      const total = totalLengthRef.current;
      if (!src || !pathEl || !total) return;
      const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
      last = now;
      const pose = poseOf(locate(src.schedule, src.getNow()));
      const a = stationDistancesRef.current.get(pose.fromVenueId);
      const b = stationDistancesRef.current.get(pose.toVenueId);
      if (a === undefined || b === undefined) return;
      const fwd = (((b - a) % total) + total) % total;
      const eased = driveEase(pose.progress);
      let target = (a + fwd * eased) % total;
      // Live GPS, when the phone in the car is sending, wins over the timetable
      const g = latestRef.current.gps;
      let gpsOn = false;
      if (g?.kind === "venue") {
        const at = stationDistancesRef.current.get(g.venueId);
        if (at !== undefined) {
          target = at;
          gpsOn = true;
        }
      } else if (g?.kind === "point") {
        if (!samples || samples.total !== total) {
          samples = { total, pts: Array.from({ length: 600 }, (_, i) => pathEl.getPointAtLength((i / 600) * total)) };
        }
        lastSnap = snapToPath(g, samples.pts, lastSnap, 18);
        target = (lastSnap / 600) * total;
        gpsOn = true;
      } else if (g?.kind === "road") {
        // Still on the way from Kotecha Circle: the car's path begins at Gate No. 3
        target = 0;
        gpsOn = true;
      } else lastSnap = null;
      const cur = currentDistRef.current;
      let delta = (((target - cur) % total) + total) % total;
      let step: number;
      if (gpsOn && !first) {
        // GPS can step back a little (or the car can reverse), so move the short way round
        if (delta > total / 2) delta -= total;
        const cap = (total / driveSeconds(1)) * 2.5 * dt;
        step = Math.sign(delta) * Math.min(Math.abs(delta) * (1 - Math.exp(-3 * dt)), cap);
      } else if (first || (delta > total * 0.5 && delta < total - 3)) {
        // First frame, or the clock jumped backwards: place the cart directly
        step = delta;
        first = false;
      } else {
        const trackSpeed = dt > 0 ? ((((target - prevTarget) % total) + total) % total) / dt : 0;
        step = Math.min(delta * (1 - Math.exp(-6 * dt)), Math.max((total / driveSeconds(1)) * 1.3, trackSpeed * 1.3) * dt);
      }
      prevTarget = target;
      delta = step;
      const nextDist = (((cur + step) % total) + total) % total;
      currentDistRef.current = nextDist;
      setWalkPhase((w) => w + Math.abs(step));
      updateCart(pathEl, total, nextDist);
      const speed = dt > 0 ? Math.abs(step) / dt : 0;
      const moving = movingNow ? speed > 3 : speed > 9;
      if (moving !== movingNow) {
        movingNow = moving;
        isMovingRef.current = moving;
        setIsMoving(moving);
        latestRef.current.onTrainMoveStateChange?.(moving);
        const stopNow = latestRef.current.activeStop;
        if (!moving && stopNow) latestRef.current.onTrainArrivedAtTarget?.(stopNow);
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [isLive]);

  const targetKey = activeStop
    ? `${activeStop.day.id}:${activeStop.session.id}:${activeStop.venue.id}`
    : null;

  // The golf car only moves forward around the closed campus loop
  useEffect(() => {
    const pathEl = fullPathRef.current;
    const total = totalLengthRef.current;
    const activeStop = latestRef.current.activeStop;
    if (!pathEl || !total || !activeStop || !targetKey) return;

    const isInitialMount = lastTargetStopIdRef.current === null;
    lastTargetStopIdRef.current = targetKey;
    if (latestRef.current.live) return;

    const setMoving = (moving: boolean) => {
      isMovingRef.current = moving;
      setIsMoving(moving);
      latestRef.current.onTrainMoveStateChange?.(moving);
    };

    const targetDist = stationDistancesRef.current.get(activeStop.venue.id) ?? 0;
    const startDist = currentDistRef.current;

    if (isInitialMount) {
      currentDistRef.current = targetDist;
      updateCart(pathEl, total, targetDist);
      return;
    }

    // Strictly non-negative forward distance clockwise along the closed track
    const forwardDelta = ((targetDist - startDist) % total + total) % total;

    const triggerArrival = () => {
      latestRef.current.onTrainArrivedAtTarget?.(latestRef.current.activeStop ?? activeStop);
    };

    if (forwardDelta < 6 || forwardDelta > total - 6) {
      setMoving(false);
      triggerArrival();
      return;
    }

    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);

    const durationMs = driveSeconds(forwardDelta / total) * 1000;
    const startTime = performance.now();

    setMoving(true);

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = driveEase(progress);
      const traveled = forwardDelta * eased;
      const d = startDist + traveled;
      currentDistRef.current = ((d % total) + total) % total;

      setWalkPhase(d);
      updateCart(pathEl, total, currentDistRef.current);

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
  const [size, setSize] = useState({ w: 1140, h: 665 });
  const aspect = size.w / size.h;
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) setSize({ w: width, h: height });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const viewRect = useMemo(() => {
    if (cameraMode === "full") {
      return { x: 0, y: 0, w: CANVAS_W, h: CANVAS_H };
    }
    let camW: number;
    let camH: number;
    if (aspect < 1) {
      camW = 460;
      camH = camW / aspect;
    } else {
      camH = Math.max(450, Math.min(665, 1140 / aspect));
      camW = Math.min(CANVAS_W, camH * aspect);
    }
    const focusX = activeStop && !isMoving
      ? cart.x * 0.5 + activeStop.venue.x * 0.5
      : cart.x;
    const focusY = activeStop && !isMoving
      ? cart.y * 0.5 + activeStop.venue.y * 0.5
      : cart.y;
    const vx = Math.max(0, Math.min(CANVAS_W - camW, focusX - camW / 2));
    // Portrait: the cards cover the lower part, so the car sits higher and the map may scroll past its edge
    const vy =
      aspect < 1
        ? Math.max(0, Math.min(CANVAS_H - camH * 0.66, focusY - camH * 0.4))
        : Math.max(0, Math.min(CANVAS_H - camH, focusY - camH / 2));
    return { x: vx, y: vy, w: camW, h: camH };
  }, [cameraMode, activeStop, isMoving, aspect, cart.x, cart.y]);

  const viewBoxStr = `${viewRect.x.toFixed(1)} ${viewRect.y.toFixed(1)} ${viewRect.w.toFixed(1)} ${viewRect.h.toFixed(1)}`;

  // Screen pixels per map unit. Labels are drawn at 13 map units, which is only ~6-8px on a phone,
  // so scale the name pills and #badges up until they read at about 11px.
  const pxPerUnit =
    cameraMode === "full"
      ? Math.min(size.w / CANVAS_W, size.h / CANVAS_H) * zoom
      : size.w / viewRect.w;
  const labelScale = Math.min(
    cameraMode === "full" ? 1.6 : 1.8,
    Math.max(1, 11 / (13 * pxPerUnit))
  );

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

  // Full-map gestures: one finger / mouse drags, two fingers pinch-zoom, wheel zooms
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<{ dist: number; zoom: number } | null>(null);
  const clampZoom = (z: number) => Math.min(3, Math.max(0.8, +z.toFixed(2)));
  const pinchDistance = () => {
    const [a, b] = [...pointersRef.current.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  const startDrag = (x: number, y: number) => {
    dragRef.current = { active: true, startX: x, startY: y, origX: pan.x, origY: pan.y };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (cameraMode !== "full" || (e.target as HTMLElement).closest("button, [role='button']")) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 2) {
      dragRef.current.active = false;
      pinchRef.current = { dist: pinchDistance(), zoom };
    } else if (pointersRef.current.size === 1) {
      startDrag(e.clientX, e.clientY);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinchRef.current && pointersRef.current.size >= 2) {
      const d = pinchDistance();
      if (pinchRef.current.dist > 0) setZoom(clampZoom((pinchRef.current.zoom * d) / pinchRef.current.dist));
      return;
    }
    if (!dragRef.current.active) return;
    setPan({
      x: dragRef.current.origX + (e.clientX - dragRef.current.startX),
      y: dragRef.current.origY + (e.clientY - dragRef.current.startY),
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchRef.current = null;
    if (pointersRef.current.size === 1) {
      // Lifting one finger of a pinch continues as a drag from where the other finger is
      const [rest] = [...pointersRef.current.values()];
      startDrag(rest.x, rest.y);
    } else if (pointersRef.current.size === 0) {
      dragRef.current.active = false;
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (cameraMode !== "full") return;
    setZoom((z) => clampZoom(z * (e.deltaY < 0 ? 1.1 : 1 / 1.1)));
  };

  return (
    <div
      ref={rootRef}
      className="relative w-full h-full overflow-hidden select-none touch-none"
      style={{ background: isEvening ? "#3b1d28" : "#f3cfa2" }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={handlePointerUp}
      onWheel={handleWheel}
    >
      {/* Camera Mode & Zoom Controls */}
      {!isKioskMode && (
        <div className="absolute right-2 top-2 sm:right-3 sm:top-3 z-20 flex flex-col gap-1.5 rounded-xl border border-amber-400/30 bg-stone-950/75 p-1.5 backdrop-blur-md shadow-lg">
          <button
            type="button"
            onClick={() => {
              setCameraMode((m) => (m === "follow" ? "full" : "follow"));
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
            aria-label={cameraMode === "follow" ? (language === "gu" ? "સંપૂર્ણ પરિસર" : "Full map") : language === "gu" ? "ગોલ્ફ કાર" : "Follow car"}
            title={cameraMode === "follow" ? (language === "gu" ? "સંપૂર્ણ પરિસર" : "Full map") : language === "gu" ? "ગોલ્ફ કાર" : "Follow car"}
            className={`flex h-9 items-center justify-center px-2.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
              cameraMode === "follow"
                ? "bg-amber-500 text-stone-950"
                : "text-amber-100 hover:bg-amber-500/20"
            }`}
          >
            {cameraMode === "follow" ? <Maximize className="w-4 h-4" /> : <Focus className="w-4 h-4" />}
          </button>

          {cameraMode === "full" && (
            <div className="flex flex-col items-center border-t border-amber-400/20 pt-1">
              <button
                type="button"
                onClick={() => setZoom((z) => clampZoom(z + 0.2))}
                aria-label="Zoom in"
                className="flex items-center justify-center p-1.5 rounded-lg text-amber-100 hover:bg-amber-500/20"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => clampZoom(z - 0.2))}
                aria-label="Zoom out"
                className="flex items-center justify-center p-1.5 rounded-lg text-amber-100 hover:bg-amber-500/20"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                }}
                aria-label="Reset view"
                className="flex items-center justify-center p-1.5 rounded-lg text-amber-100 hover:bg-amber-500/20"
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
            points="220,865 220,75 1120,75 1365,755 790,925 650,955"
            fill={isEvening ? "#221b26" : "#efe6d6"}
            stroke={isEvening ? "#8c4a2b" : "#b86b43"}
            strokeWidth="6"
            strokeLinejoin="round"
          />

          {/* East Campus Polygon: BAPS Chhatralay & Premvati (East of Sahakar Nagar Main Rd) */}
          <polygon
            points="1350,372 1780,340 1780,640 1478,735"
            fill={isEvening ? "#221b26" : "#efe6d6"}
            stroke={isEvening ? "#8c4a2b" : "#b86b43"}
            strokeWidth="6"
            strokeLinejoin="round"
          />

          {/* Clean Central Courtyard Plaza Highlight */}
          <polygon
            points="600,350 1190,350 1300,725 730,870 615,655"
            fill={isEvening ? "#2b222f" : "#f6efe2"}
            stroke={isEvening ? "#4b3844" : "#d9c6ab"}
            strokeWidth="2"
          />

          {/* Sahakar Nagar Main Rd separating Main Campus & Chhatralay/Premvati */}
          <g transform="translate(1310, 445) rotate(71)">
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
            {/* Placed on the north stretch of the road so the Main Mandir plinth and glow never cover it */}
            <text
              x="-130"
              y="-14"
              textAnchor="middle"
              fontSize="13"
              fontWeight="700"
              letterSpacing={language === "gu" ? 0 : 2}
              fill="#fef3c7"
              opacity="0.9"
            >
              {language === "gu" ? "સહકાર નગર મેઈન રોડ" : "SAHAKAR NAGAR MAIN RD"}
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
            {/* Short name, repeated twice along the road, so one copy is always whole in the phone camera */}
            {[-90, 380].map((tx) => (
              <text
                key={tx}
                x={tx}
                y="26"
                textAnchor="middle"
                fontSize="14"
                fontWeight="700"
                letterSpacing={language === "gu" ? 0 : 1}
                fill="#fef3c7"
                opacity="0.9"
              >
                {language === "gu" ? "કાલાવડ રોડ (SH-23)" : "KALAWAD ROAD (SH-23)"}
              </text>
            ))}
          </g>

          {/* Real Campus Perimeter Trees & Palms along Roads & Courtyards */}
          <PalmTree x={620} y={950} scale={1.05} isEvening={isEvening} />
          <PalmTree x={790} y={955} scale={1.05} isEvening={isEvening} />
          <PalmTree x={1150} y={855} scale={1.05} isEvening={isEvening} />

          <BotanicalTree x={280} y={795} scale={1.05} isEvening={isEvening} />
          <BotanicalTree x={280} y={640} scale={1.05} isEvening={isEvening} />
          <BotanicalTree x={280} y={370} scale={1.05} isEvening={isEvening} />
          <BotanicalTree x={280} y={180} scale={1.05} isEvening={isEvening} />
          <BotanicalTree x={1000} y={310} scale={0.95} isEvening={isEvening} />
          <BotanicalTree x={1075} y={300} scale={0.95} isEvening={isEvening} />
          <BotanicalTree x={1520} y={705} scale={1.05} isEvening={isEvening} />
          <BotanicalTree x={1610} y={678} scale={1.05} isEvening={isEvening} />
          <BotanicalTree x={1700} y={650} scale={1.05} isEvening={isEvening} />
          <BotanicalTree x={1450} y={420} scale={1.05} isEvening={isEvening} />

          {/* Sandstone Deepstambh Lamp Posts */}
          {[
            [705, 845], [690, 625], [645, 420], [885, 365], [1450, 560],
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

          {/* Paved golf-car path: stone border, sandstone pavers with joints */}
          <path
            d={fullPathD}
            fill="none"
            stroke={isEvening ? "#1f181b" : "#8a7560"}
            strokeWidth="30"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={fullPathD}
            fill="none"
            stroke={isEvening ? "#7a6656" : "#e2cfae"}
            strokeWidth="24"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={fullPathD}
            fill="none"
            stroke={isEvening ? "#5f4f44" : "#c4ab88"}
            strokeWidth="24"
            strokeDasharray="1.2 9"
            strokeOpacity="0.8"
          />
          {/* Stop markers */}
          {venues.map((v, idx) => (
            <g key={`plat-${v.id}`} transform={`translate(${v.stationX}, ${v.stationY})`}>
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
                labelScale={labelScale}
                viewRect={cameraMode === "follow" ? viewRect : undefined}
                onClick={() => onSelectVenue(venue.id)}
              />
            );
          })}

          {/* Swamishri's decorated golf car with sants walking alongside */}
          <GolfCartSvg cart={cart} walkPhase={walkPhase} isMoving={isMoving} theme={theme} />
        </svg>
      </div>
    </div>
  );
}
