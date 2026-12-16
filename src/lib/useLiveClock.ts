"use client";

import { useCallback, useEffect, useRef, useState } from "react";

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
}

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

  const getNow = useCallback(() => {
    if (modeRef.current === "live") return Date.now();
    if (pausedRef.current) return anchorSimRef.current;
    return anchorSimRef.current + (Date.now() - anchorRealRef.current) * speedRef.current;
  }, []);

  const rebase = useCallback((simMs: number) => {
    anchorRealRef.current = Date.now();
    anchorSimRef.current = simMs;
  }, []);

  useEffect(() => {
    const tick = () => setNowMs(getNow());
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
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

  return { mode, speed, paused, nowMs, getNow, startDemo, seek, setSpeed, setPaused, backToLive };
}
