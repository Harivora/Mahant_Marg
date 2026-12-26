"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { advanceDemo, type ClockLimit } from "@/lib/schedule";

export type ClockMode = "live" | "demo";

export interface LiveClock {
  mode: ClockMode;
  speed: number;
  paused: boolean;
  /** Simulated time in ms, refreshed a few times a second for rendering */
  nowMs: number;
  /** Exact simulated time right now. Safe to call every animation frame. */
  getNow: () => number;
  startDemo: (atMs: number, speed?: number) => void;
  seek: (ms: number) => void;
  setSpeed: (speed: number) => void;
  setPaused: (paused: boolean) => void;
  backToLive: () => void;
  /** Lets the schedule slow the demo clock, so the golf car never races between stops */
  setLimit: (limitAt: (ms: number) => ClockLimit) => void;
}

const noLimit = (): ClockLimit => ({ maxSpeed: Infinity, untilMs: Infinity });

/**
 * The app's clock. In live mode it is the real clock; in demo mode it starts at a chosen moment
 * and runs at 1x to 1800x, so the whole day can be shown at any time.
 * `serverNowMs` makes the first render identical on server and browser.
 */
export function useLiveClock(serverNowMs: number): LiveClock {
  const [mode, setModeState] = useState<ClockMode>("live");
  const [speed, setSpeedState] = useState(60);
  const [paused, setPausedState] = useState(false);
  const [nowMs, setNowMs] = useState(serverNowMs);

  const modeRef = useRef<ClockMode>("live");
  const speedRef = useRef(60);
  const pausedRef = useRef(false);
  const anchorRealRef = useRef(0);
  const anchorSimRef = useRef(0);

  const limitRef = useRef<(ms: number) => ClockLimit>(noLimit);
  const setLimit = useCallback((limitAt: (ms: number) => ClockLimit) => {
    limitRef.current = limitAt;
  }, []);

  const getNow = useCallback(() => {
    if (modeRef.current === "live") return Date.now();
    if (pausedRef.current) return anchorSimRef.current;
    const real = Date.now();
    anchorSimRef.current = advanceDemo(anchorSimRef.current, real - anchorRealRef.current, speedRef.current, limitRef.current);
    anchorRealRef.current = real;
    return anchorSimRef.current;
  }, []);

  const rebase = useCallback((simMs: number) => {
    anchorRealRef.current = Date.now();
    anchorSimRef.current = simMs;
  }, []);

  useEffect(() => {
    // The clock on screen shows seconds; the map keeps its own time through getNow()
    let id: ReturnType<typeof setTimeout>;
    const tick = () => {
      const now = getNow();
      setNowMs(now);
      id = setTimeout(tick, modeRef.current === "live" ? 1000 - (now % 1000) + 5 : 500);
    };
    tick();
    return () => clearTimeout(id);
  }, [getNow]);

  const startDemo = useCallback(
    (atMs: number, sp = speedRef.current) => {
      modeRef.current = "demo";
      speedRef.current = sp;
      pausedRef.current = false;
      rebase(atMs);
      setModeState("demo");
      setSpeedState(sp);
      setPausedState(false);
      setNowMs(atMs);
    },
    [rebase]
  );

  const seek = useCallback(
    (ms: number) => {
      rebase(ms);
      setNowMs(ms);
    },
    [rebase]
  );

  const setSpeed = useCallback(
    (sp: number) => {
      rebase(getNow());
      speedRef.current = sp;
      setSpeedState(sp);
    },
    [getNow, rebase]
  );

  const setPaused = useCallback(
    (p: boolean) => {
      rebase(getNow());
      pausedRef.current = p;
      setPausedState(p);
    },
    [getNow, rebase]
  );

  const backToLive = useCallback(() => {
    modeRef.current = "live";
    pausedRef.current = false;
    setModeState("live");
    setPausedState(false);
    setNowMs(Date.now());
  }, []);

  return { mode, speed, paused, nowMs, getNow, startDemo, seek, setSpeed, setPaused, backToLive, setLimit };
}
