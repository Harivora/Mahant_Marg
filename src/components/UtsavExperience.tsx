"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { CampusMap3D } from "@/components/CampusMap3D";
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
  const [viewDimension, setViewDimension] = useState<"3d" | "2d">("3d");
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
          className={`z-30 flex flex-wrap items-center justify-between gap-2 px-3 sm:px-5 py-2.5 [@media(max-height:500px)]:py-1 border-b ${
            isEvening
              ? "bg-[#1a1222]/95 border-amber-500/20"
              : "bg-[#f6e4c8]/95 border-amber-800/20"
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500 to-orange-700 flex items-center justify-center text-white shadow-md shrink-0">
              <TrainFront className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-extrabold tracking-tight truncate">
                {isGu ? dataset.config.siteTitleGu : dataset.config.siteTitleEn}
              </h1>
              <p className="text-[11px] opacity-80 line-clamp-2 sm:line-clamp-1 [@media(max-height:500px)]:hidden">
                {isGu ? dataset.config.subtitleGu : dataset.config.subtitleEn}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setViewDimension((v) => (v === "3d" ? "2d" : "3d"))}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                viewDimension === "3d"
                  ? "bg-amber-500 text-stone-950 border-amber-300"
                  : isEvening
                  ? "border-amber-500/30 bg-[#251a2e] text-amber-200"
                  : "border-amber-800/25 bg-white text-stone-800"
              }`}
              title="Toggle 3D Diorama / 2D Map"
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
              className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                isEvening
                  ? "border-amber-500/35 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
                  : "border-amber-800/30 bg-white text-amber-950 hover:bg-amber-100"
              }`}
            >
              {language === "en" ? "ગુજરાતી" : "English"}
            </button>

            <button
              type="button"
              onClick={() => setTheme((t) => (t === "evening" ? "sandstone" : "evening"))}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                isEvening
                  ? "border-amber-500/30 bg-[#251a2e] text-amber-200 hover:bg-[#31223d]"
                  : "border-amber-800/25 bg-white text-stone-800 hover:bg-amber-100"
              }`}
            >
              {isEvening ? (
                <Sun className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-indigo-800" />
              )}
              <span className="hidden sm:inline">
                {isEvening
                  ? isGu
                    ? "દિવસનું રૂપ"
                    : "Sandstone"
                  : isGu
                  ? "રાત્રિ રોશની"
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
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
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
              <span className="hidden md:inline">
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
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-amber-500 text-stone-950 hover:bg-amber-400 transition cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{isGu ? "શેર / QR" : "Share QR"}</span>
            </button>

            <button
              type="button"
              onClick={toggleKioskMode}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                isEvening
                  ? "border-amber-500/30 bg-[#251a2e] text-amber-100"
                  : "border-amber-800/25 bg-white text-stone-800"
              }`}
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">{isGu ? "LED મોડ" : "LED Kiosk"}</span>
            </button>
          </div>
        </header>
      ) : (
        <div className="absolute top-3 left-3 z-40 flex items-center gap-2">
          <div className="px-3.5 py-2 rounded-full bg-stone-950/80 border border-amber-400/35 backdrop-blur-md text-xs font-bold text-amber-200 flex items-center gap-2 shadow-lg">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>{isGu ? dataset.config.siteTitleGu : dataset.config.siteTitleEn}</span>
          </div>
          <button
            type="button"
            onClick={toggleKioskMode}
            className="p-2 rounded-full bg-stone-950/80 border border-amber-400/35 text-amber-100 hover:bg-stone-900 backdrop-blur-md"
            title="Exit LED Kiosk Mode"
          >
            <Minimize2 className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Unobstructed Split Stage: 3D/2D Campus Map + Dedicated Chronicle Panel */}
      <div className="flex-1 min-h-0 flex flex-col landscape:flex-row lg:flex-row overflow-hidden">
        <main className="flex-1 min-h-0 min-w-0 flex flex-col overflow-hidden">
          <div className="relative flex-1 min-h-0">
          {viewDimension === "3d" ? (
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
            />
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

          {/* Broadcast Lower-Third Banner in LED Kiosk Mode */}
          {isKioskMode && activeStop && (
            <div className="m-3 shrink-0 z-30 rounded-2xl border border-amber-400/35 bg-[#17111e]/90 px-6 py-4 backdrop-blur-xl text-[#fdf6ea] shadow-2xl flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs font-extrabold uppercase tracking-wider text-amber-400">
                  {isGu
                    ? `દિવસ ${toGujaratiDigits(activeStop.day.dayNumber)} • ${activeStop.day.dateLabelGu} • ${activeStop.venue.nameGu}`
                    : `Day ${activeStop.day.dayNumber} • ${activeStop.day.dateLabelEn} • ${activeStop.venue.nameEn}`}
                </div>
                <div className="text-xl font-extrabold mt-0.5">
                  {isGu ? activeStop.session.eventNameGu : activeStop.session.eventNameEn}
                </div>
                <div className="text-sm opacity-85 mt-0.5">
                  {isGu ? activeStop.session.descriptionGu : activeStop.session.descriptionEn}
                </div>
              </div>
              <div className="text-right text-sm font-bold text-amber-300">
                {isGu ? activeStop.session.timeSlotGu : activeStop.session.timeSlotEn}
              </div>
            </div>
          )}
        </main>

        {/* Dedicated Right Chronicle Panel (Never covers the Entry Gate!) */}
        {!isKioskMode && activeStop && (
          <div className="w-full max-lg:portrait:h-[52%] landscape:h-full max-lg:landscape:w-[45%] lg:h-full lg:w-[390px] xl:w-[420px] shrink-0 overflow-hidden">
            <StationCardDrawer
              stop={activeStop}
              totalStopsInDay={stopsInCurrentDay.length}
              language={language}
              theme={theme}
              isSpeaking={isSpeaking}
              voiceProvider={voiceProvider}
              onSpeakStop={() => void speakStopNow(activeStop)}
              onStopSpeaking={handleStopSpeaking}
            />
          </div>
        )}
      </div>

      {/* Bottom Multi-Venue & 19-Day Timeline Footer */}
      {!isKioskMode && (
        <footer
          className={`z-30 border-t px-3 sm:px-5 py-2 space-y-2 [@media(max-height:500px)]:py-1 [@media(max-height:500px)]:space-y-1 ${
            isEvening
              ? "bg-[#1a1222]/95 border-amber-500/20"
              : "bg-[#f6e4c8]/95 border-amber-800/20"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => goToStop(safeIdx - 1)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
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
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition shadow cursor-pointer ${
                  autoTour
                    ? "bg-emerald-500 text-stone-950 hover:bg-emerald-400"
                    : "bg-amber-500 text-stone-950 hover:bg-amber-400"
                }`}
              >
                {autoTour ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>
                  {autoTour
                    ? isGu
                      ? "ઓટો-ટૂર થોભાવો"
                      : "Pause Tour"
                    : isGu
                    ? "ઓટો-ટૂર ચલાવો"
                    : "Auto-Tour"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => goToStop(safeIdx + 1)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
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
                className={`ml-1 rounded-xl px-2 py-1.5 text-[11px] font-semibold border ${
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
                <span className="text-[11px] font-bold opacity-75 shrink-0 flex items-center gap-1">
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
                  ? "૩૧ ડિસેમ્બર થી ૧૮ જાન્યુઆરી • ૯-શિખરબદ્ધ રાજકોટ મંદિર ૨D ઉત્સવ ટ્રેન યાત્રા"
                  : "31 December – 18 January • 9-Shikhar Rajkot Mandir 2D Utsav Express Journey"}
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
