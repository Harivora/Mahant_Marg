"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import {
  Box,
  CarFront,
  EllipsisVertical,
  Maximize2,
  Minimize2,
  Play,
  QrCode,
  Timer,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { CampusVenue, FlattenedStop, UtsavDataset } from "@/types/utsav";
import { flattenUtsavStops } from "@/lib/flatten";
import { toGujaratiDigits } from "@/lib/gujarati";
import { buildSchedule, demoLimitAt, istDateISO, locate, loopShareBetween, type LiveSource } from "@/lib/schedule";
import { isAfterDark } from "@/lib/sun";
import { useLiveClock } from "@/lib/useLiveClock";
import { fitGpsToCanvas, OFF_PATH_VENUE, type LiveGps, type MapGps } from "@/lib/gps";
import {
  playArrivalBell,
  playDepartureChime,
  speakWithSarvamOrFallback,
  stopVoiceNarration,
  unlockAudioContext,
} from "@/lib/audio";
import { CampusMap2D } from "@/components/CampusMap2D";
import { MapErrorBoundary } from "@/components/MapErrorBoundary";
import { ShareQrModal } from "@/components/ShareQrModal";
import { LiveCard } from "@/components/LiveCard";
import { DemoClockPanel } from "@/components/DemoClockPanel";
import { DayStrip } from "@/components/DayStrip";
import { MandirBell } from "@/components/MandirBell";
import { SkyClock } from "@/components/SkyClock";
import { getUi, type ThemeName } from "@/components/uiTheme";

interface UtsavExperienceProps {
  initialDataset: UtsavDataset;
  /** YYYY-MM-DD in India time, decided on the server to avoid hydration mismatch */
  today: string;
  /** Server clock at render time, so the first paint matches between server and browser */
  serverNowMs: number;
}

const BROWSE_IDLE_MS = 120_000;

function buildNarrationScript(stop: FlattenedStop, lang: "en" | "gu"): string {
  const { day, session, venue } = stop;
  // Kept short: it reads what is on screen, and fewer characters cost less TTS.
  if (lang === "gu") {
    return `દિવસ ${day.dayNumber}, ${day.dateLabelGu}. ${venue.nameGu}. ${session.eventNameGu}. ${session.descriptionGu}`;
  }
  return `Day ${day.dayNumber}, ${day.dateLabelEn}. ${venue.nameEn}. ${session.eventNameEn}. ${session.descriptionEn}`;
}

function subscribeNever() {
  return () => {};
}

let cachedDeviceProfile: string | null = null;

/**
 * Decides 3D or 2D and the quality level once, from the browser.
 * Override in the address with ?view=2d and ?quality=low or ?quality=high.
 */
function readDeviceProfile(): string {
  if (cachedDeviceProfile !== null) return cachedDeviceProfile;
  const params = new URLSearchParams(window.location.search);
  const nav = navigator as Navigator & { deviceMemory?: number };
  const weakDevice = (nav.hardwareConcurrency ?? 8) <= 2 || (nav.deviceMemory ?? 8) <= 2;
  const quality = params.get("quality");
  const low = quality === "low" ? true : quality === "high" ? false : weakDevice;

  let webgl = false;
  try {
    const probe = document.createElement("canvas");
    const gl = probe.getContext("webgl2") || probe.getContext("webgl");
    webgl = Boolean(gl);
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    webgl = false;
  }
  cachedDeviceProfile = `${webgl ? 1 : 0}${low ? 1 : 0}${params.get("view") === "2d" ? 1 : 0}`;
  return cachedDeviceProfile;
}

function MapLoading() {
  return (
    <div className="h-full w-full flex items-center justify-center text-xs font-bold text-amber-700/80">
      Loading 3D campus...
    </div>
  );
}

// The 3D engine is large, so it loads only when the 3D view is actually shown.
const CampusMap3D = dynamic(() => import("@/components/CampusMap3D").then((m) => m.CampusMap3D), {
  ssr: false,
  loading: () => <MapLoading />,
});

export function UtsavExperience({ initialDataset, serverNowMs }: UtsavExperienceProps) {
  const [dataset, setDataset] = useState<UtsavDataset>(initialDataset);
  const [language, setLanguage] = useState<"en" | "gu">(initialDataset.config.defaultLanguage || "en");
  // Sound and voice always start OFF. Narration only plays when "Listen" is pressed.
  const [soundOn, setSoundOn] = useState<boolean>(false);
  const [isKioskMode, setIsKioskMode] = useState<boolean>(false);
  const [viewChoice, setViewChoice] = useState<"3d" | "2d">("3d");
  const [failed3d, setFailed3d] = useState<boolean>(false);
  // "" on the server and before the browser is read, then "<webgl><low><force2d>" such as "110"
  const deviceProfile = useSyncExternalStore(subscribeNever, readDeviceProfile, () => "");
  const deviceChecked = deviceProfile !== "";
  const webglOk = !failed3d && (!deviceChecked || deviceProfile[0] === "1");
  const lowQuality = deviceProfile[1] === "1";
  const viewDimension: "3d" | "2d" = !webglOk || deviceProfile[2] === "1" ? "2d" : viewChoice;
  const [showQr, setShowQr] = useState<boolean>(false);
  const [showDemo, setShowDemo] = useState<boolean>(false);
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [detailsOpen, setDetailsOpen] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  // null = follow the clock. A number = the visitor is browsing another stop.
  const [browseIdx, setBrowseIdx] = useState<number | null>(null);

  const clock = useLiveClock(serverNowMs);
  // Day and night follow the real sun over Rajkot
  const theme: ThemeName = isAfterDark(clock.nowMs) ? "evening" : "sandstone";
  const containerRef = useRef<HTMLDivElement | null>(null);

  const ui = getUi(theme);
  const isGu = language === "gu";
  const isEvening = theme === "evening";
  const t = (en: string, gu: string) => (isGu ? gu : en);

  const venueById = useMemo(
    () => new Map<string, CampusVenue>(dataset.venues.map((v) => [v.id, v])),
    [dataset.venues]
  );
  const stops = useMemo(() => flattenUtsavStops(dataset), [dataset]);
  const schedule = useMemo(
    () =>
      buildSchedule(stops, {
        restVenueId: dataset.config.restVenueId,
        delay: dataset.config.delay,
        knownVenueIds: new Set(dataset.venues.map((v) => v.id)),
      }),
    [stops, dataset.config.restVenueId, dataset.config.delay, dataset.venues]
  );
  // The demo clock slows while the car drives, by the share of the loop between the two venues
  const setClockLimit = clock.setLimit;
  useEffect(() => {
    setClockLimit((ms) => demoLimitAt(schedule, ms, loopShareBetween));
  }, [schedule, setClockLimit]);
  // Live GPS from the phone in the golf car. Checked every 2 seconds while this tab is visible.
  const [liveGps, setLiveGps] = useState<LiveGps>({ mode: "off" });
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      if (document.visibilityState === "visible") {
        try {
          const res = await fetch("/api/location", { cache: "no-store" });
          if (res.ok && !stopped) setLiveGps((await res.json()) as LiveGps);
        } catch {
          // offline for a moment: keep the last answer; it goes stale on the server side
        }
      }
      if (!stopped) timer = setTimeout(poll, 2000);
    };
    void poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, []);
  const gpsToCanvas = useMemo(
    () =>
      fitGpsToCanvas(dataset.config.gpsAnchors ?? [], (id) => {
        const v = id === OFF_PATH_VENUE ? undefined : venueById.get(id);
        return v ? { x: v.stationX, y: v.stationY } : undefined;
      }),
    [dataset.config.gpsAnchors, venueById]
  );
  const mapGps = useMemo<MapGps | null>(() => {
    // The demo clock replays the timetable, so real GPS is not shown during a demo
    if (clock.mode === "demo") return null;
    if (liveGps.mode === "venue") return liveGps.venueId ? { kind: "venue", venueId: liveGps.venueId } : null;
    if (liveGps.mode === "exact" && gpsToCanvas) return { kind: "point", ...gpsToCanvas(liveGps.lat, liveGps.lng) };
    return null;
  }, [liveGps, gpsToCanvas, clock.mode]);

  const liveState = useMemo(() => locate(schedule, clock.nowMs), [schedule, clock.nowMs]);
  const liveSource = useMemo<LiveSource | null>(
    () => (stops.length > 0 ? { schedule, getNow: clock.getNow } : null),
    [schedule, clock.getNow, stops.length]
  );

  // Refresh live updates from the Volunteer / Admin portals every 30s
  useEffect(() => {
    const timer = setInterval(async () => {
      try {
        const res = await fetch("/api/timeline");
        if (!res.ok) return;
        const json = (await res.json()) as { dataset?: UtsavDataset };
        if (json.dataset && json.dataset.version !== dataset.version) {
          setDataset(json.dataset);
        }
      } catch {
        // Ignore transient offline errors
      }
    }, 30000);
    return () => clearInterval(timer);
  }, [dataset.version]);

  const browsing = browseIdx !== null && stops.length > 0;
  const safeBrowse = browseIdx !== null ? Math.min(browseIdx, Math.max(0, stops.length - 1)) : null;
  const focusIdx = browsing && safeBrowse !== null ? safeBrowse : liveState.focusStopIndex;
  const shownStop: FlattenedStop | null = focusIdx !== null ? stops[focusIdx] ?? null : stops[0] ?? null;
  const activeDay = shownStop?.day ?? null;

  // The map's "active stop": while following the clock it sits at the venue the car is at (or heading to)
  const liveVenueId = liveState.venueId ?? liveState.toVenueId;
  const mapStop = useMemo<FlattenedStop | null>(() => {
    if (!shownStop) return null;
    if (browsing) return shownStop;
    const v = venueById.get(liveVenueId);
    return v && v.id !== shownStop.venue.id ? { ...shownStop, venue: v } : shownStop;
  }, [shownStop, browsing, venueById, liveVenueId]);

  const daysSorted = useMemo(
    () => [...dataset.days].filter((d) => d.published).sort((a, b) => a.dayNumber - b.dayNumber),
    [dataset.days]
  );
  const nextStop = liveState.nextStopIndex !== null ? stops[liveState.nextStopIndex] ?? null : null;

  // Browsing is temporary: after a while without interaction the app returns to live
  useEffect(() => {
    if (browseIdx === null) return;
    const timer = setTimeout(() => setBrowseIdx(null), BROWSE_IDLE_MS);
    return () => clearTimeout(timer);
  }, [browseIdx]);

  const handleStopSpeaking = useCallback(() => {
    stopVoiceNarration();
    setIsSpeaking(false);
  }, []);

  const speakStopNow = useCallback(
    async (targetStop: FlattenedStop | null) => {
      if (!targetStop) return;
      await speakWithSarvamOrFallback({
        text: buildNarrationScript(targetStop, language),
        language,
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
      });
    },
    [language]
  );

  const goToStop = useCallback(
    (nextIndex: number) => {
      if (stops.length === 0) return;
      handleStopSpeaking();
      const wrapped = ((nextIndex % stops.length) + stops.length) % stops.length;
      if (soundOn) void playDepartureChime(true);
      setBrowseIdx(wrapped);
    },
    [stops.length, soundOn, handleStopSpeaking]
  );

  const baseIdx = focusIdx ?? 0;

  const handleSelectDay = (dayId: string) => {
    const idx = stops.findIndex((s) => s.day.id === dayId);
    if (idx >= 0) goToStop(idx);
  };

  const handleSelectVenue = (venueId: string) => {
    if (activeDay) {
      const sameDayIdx = stops.findIndex((s) => s.day.id === activeDay.id && s.venue.id === venueId);
      if (sameDayIdx >= 0) return goToStop(sameDayIdx);
    }
    const nextIdx = stops.findIndex((s, i) => i > baseIdx && s.venue.id === venueId);
    if (nextIdx >= 0) return goToStop(nextIdx);
    const anyIdx = stops.findIndex((s) => s.venue.id === venueId);
    if (anyIdx >= 0) goToStop(anyIdx);
  };

  const handleTrainArrived = useCallback(() => {
    void playArrivalBell(soundOn);
  }, [soundOn]);

  const toggleSound = async () => {
    const next = !soundOn;
    setSoundOn(next);
    if (next) {
      await unlockAudioContext();
      void playDepartureChime(true);
    }
  };

  const toggleKioskMode = async () => {
    const next = !isKioskMode;
    setIsKioskMode(next);
    if (next) setBrowseIdx(null);
    try {
      if (next && containerRef.current && !document.fullscreenElement) {
        await containerRef.current.requestFullscreen();
      } else if (!next && document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // CSS kiosk layout still activates
    }
  };

  const enterDemo = useCallback(() => {
    const real = Date.now();
    const first = schedule.firstStartMs;
    const last = schedule.lastEndMs;
    const eventIsNow = first !== null && last !== null && real >= first - 3_600_000 && real <= last + 3_600_000;
    const startAt = eventIsNow || first === null ? real : first - 8 * 60_000;
    clock.startDemo(startAt, 60);
    setShowDemo(true);
    setBrowseIdx(null);
  }, [schedule.firstStartMs, schedule.lastEndMs, clock]);

  // ?demo=1 in the address opens straight into the demo clock (handy for presentations)
  const enterDemoRef = useRef(enterDemo);
  useEffect(() => {
    enterDemoRef.current = enterDemo;
  });
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("demo") !== "1") return;
    const id = setTimeout(() => enterDemoRef.current(), 0);
    return () => clearTimeout(id);
  }, []);

  const todayISO = istDateISO(clock.nowMs);
  const showDemoPrompt = !browsing && liveState.phase === "before" && clock.mode === "live" && !showDemo;

  const iconBtn = `inline-flex items-center justify-center gap-1 rounded-xl border h-9 min-w-9 px-2 text-xs font-bold max-sm:h-14 max-sm:flex-col max-sm:text-[10px] transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${ui.chip}`;

  const liveBadge =
    clock.mode === "demo" ? (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-extrabold text-stone-950">
        <Timer className="w-3 h-3" />
        {t("DEMO", "ડેમો")} {clock.paused ? "⏸" : `${clock.speed}×`}
      </span>
    ) : liveState.phase === "session" ? (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
        <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
        {t("LIVE", "લાઈવ")}
      </span>
    ) : null;

  const mapCommon = {
    venues: dataset.venues,
    currentDay: activeDay,
    activeStop: mapStop,
    theme,
    language,
    isKioskMode,
    onSelectVenue: handleSelectVenue,
    onTrainArrivedAtTarget: handleTrainArrived,
    live: browsing ? null : liveSource,
    gps: mapGps,
    liveVideoUrl: dataset.config.liveVideoUrl,
  };

  const mandirBell = (
    <MandirBell
      nowMs={clock.nowMs}
      realPace={clock.mode === "live" || (clock.speed === 1 && !clock.paused)}
      language={language}
      aartiOnly={isKioskMode}
      onAarti={handleStopSpeaking}
    />
  );

  return (
    <div
      ref={containerRef}
      className={`touch-ui relative flex h-dvh w-full flex-col overflow-hidden pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] transition-colors duration-500 ${
        isEvening ? "bg-[#130d19] text-[#fdf6ea]" : "bg-[#fbf3e4] text-[#3b1814]"
      }`}
    >
      {/* Header */}
      {!isKioskMode ? (
        <header
          className={`relative z-40 flex shrink-0 items-center justify-between gap-2 border-b px-3 pb-1.5 pt-[max(0.4rem,env(safe-area-inset-top))] sm:px-4 [@media(max-height:500px)]:py-1 ${
            isEvening ? "bg-[#1a1222]/95 border-amber-500/20" : "bg-[#f6e4c8]/95 border-amber-800/20"
          }`}
        >
          <div className="flex min-w-0 items-center gap-2">
            <div className="hidden min-[420px]:flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-700 text-white shadow">
              <CarFront className="w-4 h-4" />
            </div>
            <h1 className="min-w-0 text-[13px] font-extrabold leading-tight tracking-tight truncate sm:text-base">
              {isGu ? dataset.config.siteTitleGu : dataset.config.siteTitleEn}
            </h1>
            {clock.mode === "demo" && !showDemo && liveBadge}
          </div>

          <SkyClock nowMs={clock.nowMs} language={language} dark={isEvening} />

          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={() => {
              handleStopSpeaking();
              setLanguage((l) => (l === "en" ? "gu" : "en"));
            }}
            className={`h-9 min-w-9 rounded-xl border px-2 text-xs font-bold cursor-pointer ${ui.chip}`}
            aria-label={language === "en" ? "ગુજરાતી" : "English"}
          >
            {language === "en" ? "ગુજ" : "EN"}
          </button>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className={`inline-flex h-9 min-w-9 items-center justify-center rounded-xl border cursor-pointer sm:hidden ${menuOpen ? ui.chipActive : ui.chip}`}
            aria-label={t("Menu", "મેનુ")}
            aria-expanded={menuOpen}
          >
            <EllipsisVertical className="h-4 w-4" />
          </button>
          {/* On phones these live in a small menu; from tablets up they sit in the header as icons */}
          <div
            onClick={() => setMenuOpen(false)}
            className={`flex items-center gap-1 sm:gap-1.5 max-sm:absolute max-sm:right-2 max-sm:top-[calc(100%+0.4rem)] max-sm:grid-cols-3 max-sm:gap-1.5 max-sm:rounded-2xl max-sm:border max-sm:p-2 max-sm:shadow-2xl ${
              menuOpen ? "max-sm:grid" : "max-sm:hidden"
            } ${isEvening ? "max-sm:border-amber-400/25 max-sm:bg-[#17111e]" : "max-sm:border-amber-800/20 max-sm:bg-[#fffaf0]"}`}
          >
            <button
              type="button"
              onClick={() => setShowDemo((v) => !v)}
              className={`${iconBtn} ${showDemo || clock.mode === "demo" ? ui.chipActive : ""}`}
              aria-label={t("Demo clock", "ડેમો ઘડિયાળ")}
              aria-pressed={showDemo}
              title={t("Demo clock", "ડેમો ઘડિયાળ")}
            >
              <Timer className="w-3.5 h-3.5" />
              <span className="sm:hidden">{t("Demo", "ડેમો")}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewChoice(viewDimension === "3d" ? "2d" : "3d")}
              className={`${iconBtn} ${viewDimension === "3d" ? ui.chipActive : ""}`}
              disabled={!webglOk}
              title={webglOk ? t("Switch 3D / 2D", "3D / 2D બદલો") : t("3D is not supported on this device", "આ ઉપકરણ પર 3D ઉપલબ્ધ નથી")}
            >
              <Box className="w-3.5 h-3.5" />
              <span>{viewDimension === "3d" ? "3D" : "2D"}</span>
            </button>
            {dataset.config.enableSound && (
              <button
                type="button"
                onClick={() => void toggleSound()}
                className={iconBtn}
                title={t("Chimes", "ઘંટનાદ")}
                aria-label={t("Chimes", "ઘંટનાદ")}
                aria-pressed={soundOn}
              >
                {soundOn ? <Volume2 className="w-3.5 h-3.5 text-emerald-500" /> : <VolumeX className="w-3.5 h-3.5 text-rose-500" />}
                <span className="sm:hidden">{t("Bells", "ઘંટ")}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowQr(true)}
              className={`${iconBtn} !bg-amber-500 !text-stone-950 !border-amber-300 hover:!bg-amber-400`}
              title={t("Share", "શેર")}
              aria-label={t("Share", "શેર")}
            >
              <QrCode className="w-3.5 h-3.5" />
              <span className="sm:hidden">{t("Share", "શેર")}</span>
            </button>
            <button
              type="button"
              onClick={toggleKioskMode}
              className={iconBtn}
              title={t("LED screen", "LED સ્ક્રીન")}
              aria-label={t("LED screen", "LED સ્ક્રીન")}
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span className="sm:hidden">{t("Full", "ફુલ")}</span>
            </button>
            {viewDimension === "3d" && (
              <a
                href="https://www.openstreetmap.org/copyright"
                target="_blank"
                rel="noreferrer"
                className="col-span-3 py-1 text-center text-[10px] leading-none opacity-70 sm:hidden"
              >
                {t("Map data © OpenStreetMap", "નકશા ડેટા © OpenStreetMap")}
              </a>
            )}
          </div>
          </div>
        </header>
      ) : (
        <div className="pointer-events-none absolute left-3 right-3 top-3 z-40 flex items-center justify-between gap-2 sm:gap-3">
          <div className="pointer-events-auto flex min-w-0 items-center gap-2 rounded-full border border-amber-400/40 bg-stone-950/85 px-3 py-2 sm:px-4 text-xs font-bold text-amber-200 shadow-xl backdrop-blur-md sm:text-sm 2xl:text-base">
            <span className="max-sm:hidden">{isGu ? dataset.config.siteTitleGu : dataset.config.siteTitleEn}</span>
            {liveBadge}
            {activeDay && (
              <span className="whitespace-nowrap rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-extrabold text-stone-950">
                {isGu
                  ? `દિવસ ${toGujaratiDigits(activeDay.dayNumber)}/${toGujaratiDigits(daysSorted.length)}`
                  : `Day ${activeDay.dayNumber}/${daysSorted.length}`}
              </span>
            )}
          </div>
          <div className="pointer-events-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
            <div className="rounded-full border border-amber-400/40 bg-stone-950/85 px-3 py-1.5 text-amber-100 shadow-xl sm:px-5">
              <SkyClock nowMs={clock.nowMs} language={language} dark large />
            </div>
            <button
              type="button"
              onClick={() => setLanguage((l) => (l === "en" ? "gu" : "en"))}
              className="rounded-full border border-amber-400/40 bg-stone-950/85 px-3 py-1.5 text-xs font-bold text-amber-200 cursor-pointer"
            >
              {language === "en" ? "ગુજરાતી" : "English"}
            </button>
            <button
              type="button"
              onClick={toggleKioskMode}
              className="rounded-full border border-amber-400/40 bg-stone-950/85 p-2 text-amber-200 cursor-pointer"
              title={t("Exit LED mode", "LED મોડ બંધ")}
            >
              <Minimize2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Map fills all remaining space */}
      <main className="relative min-h-0 flex-1 overflow-hidden">
        {viewDimension === "3d" && webglOk ? (
          deviceChecked ? (
            <MapErrorBoundary onError={() => setFailed3d(true)}>
              <CampusMap3D {...mapCommon} lowQuality={lowQuality} onUnavailable={() => setFailed3d(true)} />
            </MapErrorBoundary>
          ) : (
            <MapLoading />
          )
        ) : (
          <CampusMap2D {...mapCommon} />
        )}
      </main>

      {/* Kiosk lower third */}
      {isKioskMode && <div className="pointer-events-none absolute left-3 top-20 z-40 flex 2xl:top-28">{mandirBell}</div>}
      {isKioskMode && shownStop && (
        <div className="absolute inset-x-3 bottom-3 z-30 flex flex-col justify-between gap-3 rounded-2xl border border-amber-400/40 bg-[#17111e]/92 px-5 py-4 text-[#fdf6ea] shadow-2xl backdrop-blur-xl sm:flex-row sm:items-center 2xl:px-10 2xl:py-6">
          <div className="min-w-0 space-y-1">
            <div className={`text-xs font-extrabold text-amber-400 sm:text-sm 2xl:text-base ${isGu ? "" : "uppercase tracking-wider"}`}>
              {liveState.phase === "session"
                ? t("Now", "અત્યારે")
                : liveState.phase === "traveling"
                ? t("Heading to", "પધારી રહ્યા છે")
                : t("Up next", "હવે પછી")}
              {" · "}
              {isGu ? shownStop.venue.nameGu : shownStop.venue.nameEn}
            </div>
            <div className="text-xl font-extrabold leading-tight sm:text-3xl 2xl:text-5xl">
              {isGu ? shownStop.session.eventNameGu : shownStop.session.eventNameEn}
            </div>
          </div>
          <div className="shrink-0 text-right text-base font-extrabold text-amber-300 sm:text-xl 2xl:text-3xl">
            {isGu ? shownStop.session.timeSlotGu : shownStop.session.timeSlotEn}
          </div>
        </div>
      )}

      {menuOpen && (
        <button type="button" tabIndex={-1} aria-hidden onClick={() => setMenuOpen(false)} className="fixed inset-0 z-[35] sm:hidden" />
      )}

      {/* Bottom stack: demo clock, card and day strip, floating over a map that fills the screen */}
      {!isKioskMode && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex flex-col gap-2 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-3 sm:pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {/* Phones held sideways are too short to stack the demo clock on the card, so they sit side by side */}
          <div
            className={`pointer-events-none flex w-full max-w-md flex-col gap-2 landscape:max-w-[22rem] ${
              showDemo
                ? "[@media(max-height:500px)]:max-w-[46rem]! [@media(max-height:500px)]:flex-row-reverse [@media(max-height:500px)]:items-end [@media(max-height:500px)]:*:min-w-0 [@media(max-height:500px)]:*:flex-1"
                : ""
            }`}
          >
            <div className="flex flex-wrap items-center gap-2 empty:hidden">
            {showDemoPrompt && (
              <button
                type="button"
                onClick={enterDemo}
                className="pointer-events-auto inline-flex items-center justify-center gap-1.5 self-start rounded-full bg-amber-500 px-3.5 py-2 text-xs font-extrabold text-stone-950 shadow-xl cursor-pointer hover:bg-amber-400"
              >
                <Play className="w-3.5 h-3.5" />
                {t("Demo", "ડેમો")}
              </button>
            )}
            {mandirBell}
            </div>
            {showDemo && (
              <DemoClockPanel
                clock={clock}
                days={daysSorted}
                language={language}
                theme={theme}
                onClose={() => setShowDemo(false)}
              />
            )}
            <LiveCard
              stop={shownStop}
              live={liveState}
              browsing={browsing}
              nowMs={clock.nowMs}
              language={language}
              theme={theme}
              nextStop={nextStop}
              isSpeaking={isSpeaking}
              expanded={detailsOpen}
              onToggleExpanded={() => setDetailsOpen((v) => !v)}
              onSpeak={() => void speakStopNow(shownStop)}
              onStopSpeaking={handleStopSpeaking}
              onPrev={() => goToStop(baseIdx - 1)}
              onNext={() => goToStop(baseIdx + 1)}
              onBackToLive={() => setBrowseIdx(null)}
            />
          </div>
          <DayStrip
            days={daysSorted}
            activeDayId={activeDay?.id ?? null}
            todayISO={todayISO}
            language={language}
            theme={theme}
            onSelectDay={handleSelectDay}
          />
        </div>
      )}

      <ShareQrModal open={showQr} onClose={() => setShowQr(false)} domain={dataset.config.domain} language={language} />
    </div>
  );
}
