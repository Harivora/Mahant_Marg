"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { Box, ChevronLeft, ChevronRight, Compass, Maximize2, Minimize2, Moon, Pause, Play, QrCode, Sparkles, Sun, TrainFront, Volume2, VolumeX } from "lucide-react";
import type { FlattenedStop, UtsavDataset } from "@/types/utsav";
import { flattenUtsavStops } from "@/lib/flatten";
import { toGujaratiDigits } from "@/lib/seed-data";
import {
  playArrivalBell,
  playDepartureWhistle,
  playOpeningThreeBells,
  prefetchSarvamNarration,
  speakWithSarvamOrFallback,
  stopVoiceNarration,
  unlockAudioContext,
} from "@/lib/audio";
import { CampusMap2D } from "@/components/CampusMap2D";
import { MapErrorBoundary } from "@/components/MapErrorBoundary";
import { StationCardDrawer } from "@/components/StationCardDrawer";
import { ShareQrModal } from "@/components/ShareQrModal";

interface UtsavExperienceProps {
  initialDataset: UtsavDataset;
  /** YYYY-MM-DD in India time, decided on the server to avoid hydration mismatch */
  today: string;
}

function buildNarrationScript(stop: FlattenedStop, lang: "en" | "gu"): string {
  const { day, session, venue } = stop;
  if (lang === "gu") {
    const lessons = session.mainLessonsGu.slice(0, 2).join(" ");
    return `દિવસ ${day.dayNumber}, ${day.dateLabelGu}. સ્થળ: ${venue.nameGu}. સમય: ${session.timeSlotGu}. ${session.eventNameGu}. ${session.descriptionGu} ${lessons ? `મુખ્ય બોધપાઠ: ${lessons}` : ""}`;
  }
  const lessons = session.mainLessonsEn.slice(0, 2).join(" ");
  return `Day ${day.dayNumber}, ${day.dateLabelEn}. Arriving at ${venue.nameEn}. ${session.timeSlotEn}: ${session.eventNameEn}. ${session.descriptionEn} ${lessons ? `Main takeaways: ${lessons}` : ""}`;
}

/** First stop of today's (or the next upcoming) day */
function findTodayStopIndex(dataset: UtsavDataset, today: string): number {
  const stops = flattenUtsavStops(dataset);
  const upcoming = stops.findIndex((s) => s.day.dateISO >= today);
  if (upcoming >= 0) return upcoming;
  const lastDayId = stops[stops.length - 1]?.day.id;
  return Math.max(0, stops.findIndex((s) => s.day.id === lastDayId));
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
    <div className="h-full w-full flex items-center justify-center text-xs font-bold text-amber-300/80">
      Loading 3D campus...
    </div>
  );
}

// The 3D engine is large, so it loads only when the 3D view is actually shown.
const CampusMap3D = dynamic(() => import("@/components/CampusMap3D").then((m) => m.CampusMap3D), {
  ssr: false,
  loading: () => <MapLoading />,
});

export function UtsavExperience({ initialDataset, today }: UtsavExperienceProps) {
  const [dataset, setDataset] = useState<UtsavDataset>(initialDataset);
  const [language, setLanguage] = useState<"en" | "gu">(
    initialDataset.config.defaultLanguage || "en"
  );
  const [theme, setTheme] = useState<"evening" | "sandstone">(
    initialDataset.config.defaultTheme || "evening"
  );
  const [soundEnabled, setSoundEnabled] = useState<boolean>(initialDataset.config.enableSound);
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(initialDataset.config.enableVoice);
  const [autoTour, setAutoTour] = useState<boolean>(false);
  const [autoSeconds, setAutoSeconds] = useState<number>(
    initialDataset.config.autoTourSeconds || 12
  );
  const [isKioskMode, setIsKioskMode] = useState<boolean>(false);
  const [viewChoice, setViewChoice] = useState<"3d" | "2d">("3d");
  const [failed3d, setFailed3d] = useState<boolean>(false);
  // "" on the server and before the browser is read, then "<webgl><low><force2d>" such as "110"
  const deviceProfile = useSyncExternalStore(subscribeNever, readDeviceProfile, () => "");
  const deviceChecked = deviceProfile !== "";
  const webglOk = !failed3d && (!deviceChecked || deviceProfile[0] === "1");
  const lowQuality = deviceProfile[1] === "1";
  const viewDimension: "3d" | "2d" =
    !webglOk || deviceProfile[2] === "1" ? "2d" : viewChoice;
  const [mobilePanelExpanded, setMobilePanelExpanded] = useState<boolean>(false);
  const [showSplash, setShowSplash] = useState<boolean>(true);
  const [showQr, setShowQr] = useState<boolean>(false);
  const [isTrainMoving, setIsTrainMoving] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [voiceProvider, setVoiceProvider] = useState<"sarvam" | "browser" | null>(null);

  const stops = useMemo(() => flattenUtsavStops(dataset), [dataset]);
  const [activeStopIdx, setActiveStopIdx] = useState<number>(() => findTodayStopIndex(initialDataset, today));

  const containerRef = useRef<HTMLDivElement | null>(null);
  const dayBarRef = useRef<HTMLDivElement | null>(null);
  const arrivalSpeechTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const safeIdx = stops.length > 0 ? Math.min(activeStopIdx, stops.length - 1) : 0;
  const activeStop: FlattenedStop | null = stops[safeIdx] || null;
  const activeDay = activeStop?.day || null;

  const isGu = language === "gu";
  const isEvening = theme === "evening";

  // Refresh live updates from Volunteer / Admin portals every 30s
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

  // Center selected day pill
  useEffect(() => {
    if (!activeDay || !dayBarRef.current) return;
    const btn = dayBarRef.current.querySelector<HTMLButtonElement>(`[data-day-id="${activeDay.id}"]`);
    btn?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }, [activeDay]);

  // Prefetch next station's Sarvam AI MP3 while viewing current stop
  useEffect(() => {
    if (!voiceEnabled || stops.length <= 1 || showSplash) return;
    const nextStop = stops[(safeIdx + 1) % stops.length];
    if (nextStop) {
      prefetchSarvamNarration(buildNarrationScript(nextStop, language), language);
    }
  }, [safeIdx, stops, language, voiceEnabled, showSplash]);

  const speakStopNow = useCallback(
    async (targetStop: FlattenedStop | null) => {
      if (!targetStop) return;
      await speakWithSarvamOrFallback({
        text: buildNarrationScript(targetStop, language),
        language,
        onStart: (prov) => {
          setVoiceProvider(prov);
          setIsSpeaking(true);
        },
        onEnd: () => {
          setIsSpeaking(false);
        },
      });
    },
    [language]
  );

  const handle3dUnavailable = useCallback(() => setFailed3d(true), []);

  const handleStopSpeaking = useCallback(() => {
    if (arrivalSpeechTimerRef.current) {
      clearTimeout(arrivalSpeechTimerRef.current);
      arrivalSpeechTimerRef.current = null;
    }
    stopVoiceNarration();
    setIsSpeaking(false);
  }, []);

  const goToStop = useCallback(
    (nextIndex: number) => {
      if (stops.length === 0) return;
      handleStopSpeaking();
      const wrapped = ((nextIndex % stops.length) + stops.length) % stops.length;
      if (soundEnabled && wrapped !== safeIdx) {
        void playDepartureWhistle(soundEnabled);
      }
      setActiveStopIdx(wrapped);
    },
    [stops.length, safeIdx, soundEnabled, handleStopSpeaking]
  );

  const handleStartJourney = async (startAutoTour: boolean) => {
    await unlockAudioContext();
    setShowSplash(false);
    setAutoTour(startAutoTour);
    await playOpeningThreeBells(soundEnabled);
    if (voiceEnabled && activeStop) {
      if (arrivalSpeechTimerRef.current) clearTimeout(arrivalSpeechTimerRef.current);
      arrivalSpeechTimerRef.current = setTimeout(() => {
        void speakStopNow(activeStop);
      }, 1550);
    }
  };

  const handleTrainArrived = useCallback(
    (arrivedStop: FlattenedStop) => {
      void playArrivalBell(soundEnabled);
      if (voiceEnabled && !showSplash) {
        if (arrivalSpeechTimerRef.current) clearTimeout(arrivalSpeechTimerRef.current);
        arrivalSpeechTimerRef.current = setTimeout(() => {
          void speakStopNow(arrivedStop);
        }, 650);
      }
    },
    [soundEnabled, voiceEnabled, showSplash, speakStopNow]
  );

  // Auto-Tour timer: waits until train stops AND Sarvam narration completes!
  useEffect(() => {
    if (!autoTour || showSplash || isTrainMoving || isSpeaking || stops.length <= 1) return;
    const timer = setTimeout(() => {
      goToStop(safeIdx + 1);
    }, autoSeconds * 1000);
    return () => clearTimeout(timer);
  }, [autoTour, showSplash, isTrainMoving, isSpeaking, stops.length, safeIdx, autoSeconds, goToStop]);

  const handleSelectDay = (dayId: string) => {
    const idx = stops.findIndex((s) => s.day.id === dayId);
    if (idx >= 0) goToStop(idx);
  };

  const handleSelectVenue = (venueId: string) => {
    if (activeDay) {
      const sameDayIdx = stops.findIndex(
        (s) => s.day.id === activeDay.id && s.venue.id === venueId
      );
      if (sameDayIdx >= 0) {
        goToStop(sameDayIdx);
        return;
      }
    }
    const nextIdx = stops.findIndex((s, i) => i > safeIdx && s.venue.id === venueId);
    if (nextIdx >= 0) {
      goToStop(nextIdx);
      return;
    }
    const anyIdx = stops.findIndex((s) => s.venue.id === venueId);
    if (anyIdx >= 0) goToStop(anyIdx);
  };

  const toggleKioskMode = async () => {
    const next = !isKioskMode;
    setIsKioskMode(next);
    if (next && !autoTour) {
      setAutoTour(true);
    }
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

  const daysSorted = useMemo(
    () => [...dataset.days].filter((d) => d.published).sort((a, b) => a.dayNumber - b.dayNumber),
    [dataset.days]
  );

  const stopsInCurrentDay = useMemo(
    () => (activeDay ? stops.filter((s) => s.day.id === activeDay.id) : []),
    [stops, activeDay]
  );

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-dvh flex flex-col overflow-hidden transition-colors duration-500 ${
        isEvening ? "bg-[#130d19] text-[#fdf6ea]" : "bg-[#fbf3e4] text-[#3b1814]"
      }`}
    >
      {/* Top Heritage Header */}
      {!isKioskMode ? (
        <header
          className={`z-30 flex flex-nowrap items-center justify-between gap-2 px-2.5 sm:px-5 2xl:px-7 py-2 sm:py-2.5 2xl:py-3.5 [@media(max-height:500px)]:py-1 border-b ${
            isEvening
              ? "bg-[#1a1222]/95 border-amber-500/20"
              : "bg-[#f6e4c8]/95 border-amber-800/20"
          }`}
        >
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 2xl:w-11 2xl:h-11 rounded-xl bg-gradient-to-br from-amber-500 to-orange-700 flex items-center justify-center text-white shadow-md shrink-0">
              <TrainFront className="w-4 h-4 sm:w-5 sm:h-5 2xl:w-6 2xl:h-6" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xs sm:text-base 2xl:text-xl font-extrabold tracking-tight truncate">
                {isGu ? dataset.config.siteTitleGu : dataset.config.siteTitleEn}
              </h1>
              <p className="hidden sm:block text-[11px] 2xl:text-xs opacity-80 truncate [@media(max-height:500px)]:hidden">
                {isGu ? dataset.config.subtitleGu : dataset.config.subtitleEn}
              </p>
            </div>
          </div>

          <div className="shrink-0 flex flex-nowrap items-center gap-1 sm:gap-1.5 2xl:gap-2">
            <button
              type="button"
              onClick={() => setViewChoice(viewDimension === "3d" ? "2d" : "3d")}
              className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 2xl:px-3 2xl:py-2 rounded-xl text-[11px] sm:text-xs 2xl:text-sm font-extrabold border transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                viewDimension === "3d"
                  ? "bg-amber-500 text-stone-950 border-amber-300"
                  : isEvening
                  ? "border-amber-500/30 bg-[#251a2e] text-amber-200"
                  : "border-amber-800/25 bg-white text-stone-800"
              }`}
              disabled={!webglOk}
              title={webglOk ? "Toggle 3D Diorama / 2D Map" : "3D is not supported on this device"}
            >
              <Box className="w-3.5 h-3.5" />
              <span>{viewDimension === "3d" ? "3D" : "2D"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                handleStopSpeaking();
                setLanguage((l) => (l === "en" ? "gu" : "en"));
              }}
              className={`px-2 sm:px-2.5 py-1.5 2xl:px-3 2xl:py-2 rounded-xl text-[11px] sm:text-xs 2xl:text-sm font-bold border transition cursor-pointer ${
                isEvening
                  ? "border-amber-500/35 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
                  : "border-amber-800/30 bg-white text-amber-950 hover:bg-amber-100"
              }`}
            >
              {language === "en" ? "ગુજ" : "EN"}
            </button>

            <button
              type="button"
              onClick={() => setTheme((t) => (t === "evening" ? "sandstone" : "evening"))}
              className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 2xl:px-3 2xl:py-2 rounded-xl text-[11px] sm:text-xs 2xl:text-sm font-semibold border transition cursor-pointer ${
                isEvening
                  ? "border-amber-500/30 bg-[#251a2e] text-amber-200 hover:bg-[#31223d]"
                  : "border-amber-800/25 bg-white text-stone-800 hover:bg-amber-100"
              }`}
              title={isEvening ? "Switch to Sandstone Day" : "Switch to Evening Illumination"}
            >
              {isEvening ? (
                <Sun className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-indigo-800" />
              )}
              <span className="hidden md:inline">
                {isEvening
                  ? isGu
                    ? "દિવસ"
                    : "Day"
                  : isGu
                  ? "રાત્રિ"
                  : "Evening"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !(soundEnabled && voiceEnabled);
                setSoundEnabled(next);
                setVoiceEnabled(next);
                if (!next) handleStopSpeaking();
              }}
              className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 2xl:px-3 2xl:py-2 rounded-xl text-[11px] sm:text-xs 2xl:text-sm font-semibold border transition cursor-pointer ${
                isEvening
                  ? "border-amber-500/30 bg-[#251a2e] text-amber-100"
                  : "border-amber-800/25 bg-white text-stone-800"
              }`}
              title="Toggle Bells & Sarvam AI Voice"
            >
              {soundEnabled || voiceEnabled ? (
                <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-rose-400" />
              )}
              <span className="hidden lg:inline">
                {soundEnabled || voiceEnabled
                  ? isGu
                    ? "અવાજ ચાલુ"
                    : "Voice On"
                  : isGu
                  ? "મ્યૂટ"
                  : "Muted"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowQr(true)}
              className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 2xl:px-3 2xl:py-2 rounded-xl text-[11px] sm:text-xs 2xl:text-sm font-bold bg-amber-500 text-stone-950 hover:bg-amber-400 transition cursor-pointer"
              title="Share QR & WhatsApp Link"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{isGu ? "શેર / QR" : "Share QR"}</span>
            </button>

            <button
              type="button"
              onClick={toggleKioskMode}
              className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 2xl:px-3 2xl:py-2 rounded-xl text-[11px] sm:text-xs 2xl:text-sm font-semibold border transition cursor-pointer ${
                isEvening
                  ? "border-amber-500/30 bg-[#251a2e] text-amber-100"
                  : "border-amber-800/25 bg-white text-stone-800"
              }`}
              title="Full Big LED Screen Mode"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">{isGu ? "LED મોડ" : "LED Kiosk"}</span>
            </button>
          </div>
        </header>
      ) : (
        <div className="absolute top-3 left-3 right-3 z-40 flex items-center justify-between gap-3 pointer-events-none">
          <div className="pointer-events-auto px-4 py-2 2xl:px-5 2xl:py-2.5 rounded-full bg-stone-950/85 border border-amber-400/40 backdrop-blur-md text-xs sm:text-sm 2xl:text-base font-bold text-amber-200 flex items-center gap-2 shadow-xl">
            <Sparkles className="w-4 h-4 2xl:w-5 2xl:h-5 text-amber-400" />
            <span>{isGu ? dataset.config.siteTitleGu : dataset.config.siteTitleEn}</span>
            {activeDay && (
              <span className="ml-1 px-2 py-0.5 rounded-full bg-amber-500 text-stone-950 text-[11px] 2xl:text-xs font-extrabold">
                {isGu
                  ? `દિવસ ${toGujaratiDigits(activeDay.dayNumber)}/૧૯`
                  : `Day ${activeDay.dayNumber}/19`}
              </span>
            )}
          </div>
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                handleStopSpeaking();
                setLanguage((l) => (l === "en" ? "gu" : "en"));
              }}
              className="px-3 py-2 rounded-full bg-stone-950/85 border border-amber-400/35 text-xs 2xl:text-sm font-bold text-amber-200 hover:bg-stone-900 backdrop-blur-md cursor-pointer"
            >
              {language === "en" ? "ગુજરાતી" : "English"}
            </button>
            <button
              type="button"
              onClick={() => setAutoTour((a) => !a)}
              className={`px-3 py-2 rounded-full text-xs 2xl:text-sm font-bold flex items-center gap-1.5 backdrop-blur-md cursor-pointer ${
                autoTour
                  ? "bg-emerald-500 text-stone-950"
                  : "bg-amber-500 text-stone-950"
              }`}
            >
              {autoTour ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{autoTour ? (isGu ? "થોભાવો" : "Pause") : isGu ? "ઓટો-ટૂર" : "Auto"}</span>
            </button>
            <button
              type="button"
              onClick={toggleKioskMode}
              className="p-2 rounded-full bg-stone-950/85 border border-amber-400/35 text-amber-100 hover:bg-stone-900 backdrop-blur-md cursor-pointer"
              title="Exit LED Kiosk Mode"
            >
              <Minimize2 className="w-4 h-4 2xl:w-5 2xl:h-5" />
            </button>
          </div>
        </div>
      )}

      {/* Unobstructed Split Stage: 3D/2D Campus Map + Dedicated Chronicle Panel */}
      <div className="flex-1 min-h-0 flex flex-col landscape:flex-row lg:flex-row overflow-hidden">
        <main className="flex-1 min-h-0 min-w-0 flex flex-col overflow-hidden">
          <div className="relative flex-1 min-h-0">
          {viewDimension === "3d" && webglOk ? (
            deviceChecked ? (
              <MapErrorBoundary onError={handle3dUnavailable}>
                <CampusMap3D
                  venues={dataset.venues}
                  currentDay={activeDay}
                  activeStop={activeStop}
                  theme={theme}
                  language={language}
                  isKioskMode={isKioskMode}
                  onSelectVenue={handleSelectVenue}
                  onTrainMoveStateChange={setIsTrainMoving}
                  onTrainArrivedAtTarget={handleTrainArrived}
                  lowQuality={lowQuality}
                  onUnavailable={handle3dUnavailable}
                />
              </MapErrorBoundary>
            ) : (
              <MapLoading />
            )
          ) : (
            <CampusMap2D
              venues={dataset.venues}
              currentDay={activeDay}
              activeStop={activeStop}
              theme={theme}
              language={language}
              isKioskMode={isKioskMode}
              onSelectVenue={handleSelectVenue}
              onTrainMoveStateChange={setIsTrainMoving}
              onTrainArrivedAtTarget={handleTrainArrived}
            />
          )}

          {isTrainMoving && activeStop && (
            <div className="pointer-events-none absolute top-3 left-3 max-w-[calc(100%-10rem)] sm:left-1/2 sm:-translate-x-1/2 z-20 px-4 py-1.5 rounded-full bg-amber-500 text-stone-950 text-xs font-extrabold shadow-xl flex items-center gap-2">
              <TrainFront className="w-4 h-4" />
              <span>
                {isGu
                  ? `ઉત્સવ ટ્રેન જઈ રહી છે: ${activeStop.venue.shortGu}...`
                  : `Utsav Express heading to ${activeStop.venue.shortEn}...`}
              </span>
            </div>
          )}

          </div>

          {/* Broadcast Lower-Third Banner in Big LED Kiosk Mode */}
          {isKioskMode && activeStop && (
            <div className="m-3 sm:m-4 2xl:m-6 shrink-0 z-30 rounded-2xl 2xl:rounded-3xl border border-amber-400/40 bg-[#17111e]/92 px-4 py-3 sm:px-7 sm:py-5 2xl:px-10 2xl:py-6 backdrop-blur-xl text-[#fdf6ea] shadow-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm 2xl:text-base font-extrabold uppercase tracking-wider text-amber-400">
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-500 text-stone-950">
                    {isGu
                      ? `દિવસ ${toGujaratiDigits(activeStop.day.dayNumber)}`
                      : `Day ${activeStop.day.dayNumber}`}
                  </span>
                  <span>{isGu ? activeStop.day.dateLabelGu : activeStop.day.dateLabelEn}</span>
                  <span>•</span>
                  <span className="text-amber-200">
                    {isGu ? activeStop.venue.nameGu : activeStop.venue.nameEn}
                  </span>
                </div>
                <div className="text-lg sm:text-2xl xl:text-3xl 2xl:text-4xl font-extrabold leading-tight">
                  {isGu ? activeStop.session.eventNameGu : activeStop.session.eventNameEn}
                </div>
                <div className="text-xs sm:text-sm xl:text-base 2xl:text-lg opacity-90 line-clamp-2">
                  {isGu ? activeStop.session.descriptionGu : activeStop.session.descriptionEn}
                </div>
                {(isGu ? activeStop.session.mainLessonsGu[0] : activeStop.session.mainLessonsEn[0]) && (
                  <div className="text-xs sm:text-sm 2xl:text-base font-semibold text-emerald-300 pt-0.5">
                    ✦ {isGu ? activeStop.session.mainLessonsGu[0] : activeStop.session.mainLessonsEn[0]}
                  </div>
                )}
              </div>
              <div className="shrink-0 flex sm:flex-col items-center sm:items-end justify-between gap-2 text-right">
                <div className="text-xs sm:text-base 2xl:text-xl font-extrabold text-amber-300">
                  {isGu ? activeStop.session.timeSlotGu : activeStop.session.timeSlotEn}
                </div>
                <div className="flex items-center gap-1.5">
                  {stopsInCurrentDay.map((st) => (
                    <span
                      key={st.session.id}
                      className={`h-2.5 rounded-full transition-all ${
                        st.globalIndex === safeIdx
                          ? "w-7 bg-amber-400"
                          : "w-2.5 bg-amber-400/30"
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}
        </main>

        {/* Dedicated Right Chronicle Panel (Compact Peeking Sheet on Mobile Portrait, Big Panel on Desktop & LED) */}
        {!isKioskMode && activeStop && (
          <div
            className={`w-full transition-[height] duration-300 ${
              mobilePanelExpanded ? "max-lg:portrait:h-[60dvh]" : "max-lg:portrait:h-[36dvh]"
            } landscape:h-full max-lg:landscape:w-[44%] lg:h-full lg:w-[400px] xl:w-[440px] 2xl:w-[500px] min-[1900px]:w-[560px] shrink-0 overflow-hidden`}
          >
            <StationCardDrawer
              stop={activeStop}
              totalStopsInDay={stopsInCurrentDay.length}
              language={language}
              theme={theme}
              isSpeaking={isSpeaking}
              voiceProvider={voiceProvider}
              onSpeakStop={() => void speakStopNow(activeStop)}
              onStopSpeaking={handleStopSpeaking}
              mobileExpanded={mobilePanelExpanded}
              onToggleMobileExpand={() => setMobilePanelExpanded((e) => !e)}
            />
          </div>
        )}
      </div>

      {/* Bottom Multi-Venue & 19-Day Timeline Footer */}
      {!isKioskMode && (
        <footer
          className={`z-30 border-t px-2.5 sm:px-5 2xl:px-8 py-1.5 sm:py-2 2xl:py-3 space-y-1.5 sm:space-y-2 [@media(max-height:500px)]:py-1 [@media(max-height:500px)]:space-y-1 ${
            isEvening
              ? "bg-[#1a1222]/95 border-amber-500/20"
              : "bg-[#f6e4c8]/95 border-amber-800/20"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto max-w-full">
              <button
                type="button"
                onClick={() => goToStop(safeIdx - 1)}
                className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 2xl:px-3.5 2xl:py-2 rounded-xl text-xs 2xl:text-sm font-semibold border transition cursor-pointer ${
                  isEvening
                    ? "border-amber-500/30 bg-[#251a2e] hover:bg-[#31223d]"
                    : "border-amber-800/25 bg-white hover:bg-amber-100"
                }`}
              >
                <ChevronLeft className="w-4 h-4" />
                <span>{isGu ? "પાછળ" : "Prev"}</span>
              </button>

              <button
                type="button"
                onClick={() => setAutoTour((a) => !a)}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 2xl:px-4 2xl:py-2 rounded-xl text-xs 2xl:text-sm font-bold transition shadow cursor-pointer ${
                  autoTour
                    ? "bg-emerald-500 text-stone-950 hover:bg-emerald-400"
                    : "bg-amber-500 text-stone-950 hover:bg-amber-400"
                }`}
              >
                {autoTour ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>
                  {autoTour
                    ? isGu
                      ? "થોભાવો"
                      : "Pause"
                    : isGu
                    ? "ઓટો-ટૂર ચલાવો"
                    : "Auto-Tour"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => goToStop(safeIdx + 1)}
                className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 2xl:px-3.5 2xl:py-2 rounded-xl text-xs 2xl:text-sm font-semibold border transition cursor-pointer ${
                  isEvening
                    ? "border-amber-500/30 bg-[#251a2e] hover:bg-[#31223d]"
                    : "border-amber-800/25 bg-white hover:bg-amber-100"
                }`}
              >
                <span>{isGu ? "આગળ" : "Next"}</span>
                <ChevronRight className="w-4 h-4" />
              </button>

              <select
                value={autoSeconds}
                onChange={(e) => setAutoSeconds(Number(e.target.value))}
                className={`shrink-0 ml-0.5 rounded-xl px-2 py-1.5 2xl:px-2.5 2xl:py-2 text-[11px] 2xl:text-xs font-semibold border ${
                  isEvening
                    ? "bg-[#251a2e] border-amber-500/30 text-amber-100"
                    : "bg-white border-amber-800/25 text-stone-800"
                }`}
              >
                <option value={8}>8s / stop</option>
                <option value={12}>12s / stop</option>
                <option value={20}>20s / stop</option>
              </select>
            </div>

            {activeDay && (
              <div className="flex items-center gap-1.5 overflow-x-auto max-w-full py-0.5 [@media(max-height:500px)]:hidden">
                <span className="hidden sm:flex text-[11px] 2xl:text-xs font-bold opacity-75 shrink-0 items-center gap-1">
                  <Compass className="w-3.5 h-3.5 text-amber-500" />
                  {isGu
                    ? `દિવસ ${toGujaratiDigits(activeDay.dayNumber)} ના સ્થળો:`
                    : `Day ${activeDay.dayNumber} Venues:`}
                </span>
                {stopsInCurrentDay.map((st, idx) => {
                  const isCurrent = st.globalIndex === safeIdx;
                  return (
                    <button
                      key={st.session.id}
                      type="button"
                      onClick={() => goToStop(st.globalIndex)}
                      className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                        isCurrent
                          ? "bg-amber-500 text-stone-950 border-amber-300 shadow"
                          : isEvening
                          ? "bg-[#251a2e] border-amber-500/25 text-amber-200 hover:bg-[#31223d]"
                          : "bg-white border-amber-800/20 text-stone-800 hover:bg-amber-100"
                      }`}
                    >
                      {idx + 1}. {isGu ? st.venue.shortGu : st.venue.shortEn}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div ref={dayBarRef} className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {daysSorted.map((day) => {
              const selected = activeDay?.id === day.id;
              return (
                <button
                  key={day.id}
                  data-day-id={day.id}
                  type="button"
                  onClick={() => handleSelectDay(day.id)}
                  className={`shrink-0 px-3 py-1.5 rounded-xl border text-left transition cursor-pointer ${
                    selected
                      ? "bg-gradient-to-br from-amber-400 to-orange-500 text-stone-950 border-amber-200 shadow-md"
                      : isEvening
                      ? "bg-[#23192b] border-amber-500/20 text-amber-100 hover:bg-[#2f213a]"
                      : "bg-white border-amber-800/20 text-stone-800 hover:bg-amber-100"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold">
                      {isGu ? `દિવસ ${toGujaratiDigits(day.dayNumber)}` : `Day ${day.dayNumber}`}
                    </span>
                    <span className="flex items-center gap-0.5">
                      {day.sessions.map((s) => (
                        <span
                          key={s.id}
                          className={`w-1.5 h-1.5 rounded-full ${
                            selected
                              ? "bg-stone-950"
                              : s.status === "completed"
                              ? "bg-emerald-400"
                              : s.status === "live"
                              ? "bg-rose-400"
                              : "bg-amber-400"
                          }`}
                        />
                      ))}
                    </span>
                  </div>
                  <div className="text-[10px] opacity-80 whitespace-nowrap [@media(max-height:500px)]:hidden">
                    {isGu
                      ? day.dateLabelGu.replace(" ૨૦૨૬", "").replace(" ૨૦૨૭", "")
                      : day.dateLabelEn.replace(" 2026", "").replace(" 2027", "")}
                  </div>
                </button>
              );
            })}
          </div>
        </footer>
      )}

      {/* Welcome Splash */}
      {showSplash && (
        <div className="fixed inset-0 z-50 flex overflow-y-auto bg-[#120c18]/88 p-4 backdrop-blur-md">
          <div className="m-auto w-full max-w-xl rounded-3xl border border-amber-400/40 bg-gradient-to-b from-[#251829] via-[#19111f] to-[#2c191a] p-6 sm:p-8 text-center text-[#fdf6ea] shadow-2xl space-y-5">
            <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-600 flex items-center justify-center text-stone-950 shadow-xl">
              <TrainFront className="w-9 h-9" />
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-bold uppercase tracking-[0.25em] text-amber-400">
                {isGu ? "જય સ્વામિનારાયણ • બી.એ.પી.એસ. રાજકોટ" : "JAY SWAMINARAYAN • BAPS RAJKOT"}
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold leading-tight">
                {isGu
                  ? "પરમ પૂજ્ય મહંત સ્વામી મહારાજ રાજકોટ વિચરણ"
                  : "Mahant Swami Maharaj Rajkot Vicharan"}
              </h2>
              <p className="text-sm text-amber-100/85">
                {isGu
                  ? "૩૧ ડિસેમ્બર થી ૧૮ જાન્યુઆરી • ૫-શિખરબદ્ધ રાજકોટ મંદિર ૩D ઉત્સવ ટ્રેન યાત્રા"
                  : "31 December – 18 January • 5-Shikhar Rajkot Mandir 3D Utsav Express Journey"}
              </p>
            </div>

            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setLanguage("en")}
                className={`px-3 py-1 rounded-full text-xs font-bold border cursor-pointer ${
                  language === "en"
                    ? "bg-amber-400 text-stone-950 border-amber-300"
                    : "border-amber-400/30 text-amber-200"
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLanguage("gu")}
                className={`px-3 py-1 rounded-full text-xs font-bold border cursor-pointer ${
                  language === "gu"
                    ? "bg-amber-400 text-stone-950 border-amber-300"
                    : "border-amber-400/30 text-amber-200"
                }`}
              >
                ગુજરાતી
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => handleStartJourney(true)}
                className="flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 px-5 py-3.5 text-sm font-extrabold text-stone-950 shadow-lg hover:brightness-105 transition cursor-pointer"
              >
                <Play className="w-4 h-4" />
                {isGu ? "ઓટો-ટૂર પ્રારંભ (૩ ઘંટડી)" : "Start Auto-Tour (3 Bells)"}
              </button>

              <button
                type="button"
                onClick={() => handleStartJourney(false)}
                className="flex items-center justify-center gap-2 rounded-2xl border border-amber-400/40 bg-[#1e1526] px-5 py-3.5 text-sm font-bold text-amber-100 hover:bg-[#2a1d36] transition cursor-pointer"
              >
                <Compass className="w-4 h-4 text-amber-400" />
                {isGu ? "જાતે નિહાળો" : "Explore Manually"}
              </button>
            </div>

            <p className="text-[11px] text-amber-200/75">
              {isGu
                ? "પ્રારંભમાં ૩ મંગળ ઘંટડી વાગશે અને દરેક સ્થળ પર Sarvam AI અવાજ આપોઆપ વર્ણન કરશે."
                : "Rings 3 auspicious bells at start and auto-narrates each stop with Sarvam AI Voice."}
            </p>
          </div>
        </div>
      )}

      <ShareQrModal
        open={showQr}
        onClose={() => setShowQr(false)}
        domain={dataset.config.domain}
        language={language}
      />
    </div>
  );
}
