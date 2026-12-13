"use client";

import React from "react";
import { ChevronDown, ChevronUp, Clock, MapPin, Square, Volume2 } from "lucide-react";
import type { FlattenedStop } from "@/types/utsav";
import { toGujaratiDigits } from "@/lib/seed-data";

interface StationCardDrawerProps {
  stop: FlattenedStop;
  totalStopsInDay: number;
  language: "en" | "gu";
  theme: "evening" | "sandstone";
  isSpeaking: boolean;
  onSpeakStop: () => void;
  onStopSpeaking: () => void;
  mobileExpanded?: boolean;
  onToggleMobileExpand?: () => void;
}

export function StationCardDrawer({
  stop,
  totalStopsInDay,
  language,
  theme,
  isSpeaking,
  onSpeakStop,
  onStopSpeaking,
  mobileExpanded = false,
  onToggleMobileExpand,
}: StationCardDrawerProps) {
  const isGu = language === "gu";
  const isEvening = theme === "evening";
  const { day, session, venue, sessionIndex } = stop;
  const photo = session.photos[0];
  const isLive = session.status === "live";

  return (
    <aside
      className={`h-full flex flex-col border-t lg:border-t-0 lg:border-l transition-colors duration-300 ${
        isEvening
          ? "bg-[#17111e] border-amber-500/20 text-[#fdf6ea]"
          : "bg-[#fffaf0] border-amber-800/20 text-[#3b1814]"
      }`}
    >
      {/* Header: day, title, speak */}
      <div
        className={`px-3.5 py-2.5 sm:px-4 sm:py-3.5 2xl:px-5 2xl:py-4 border-b flex items-start justify-between gap-2 ${
          isEvening ? "border-amber-500/20" : "border-amber-800/15"
        }`}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] sm:text-xs 2xl:text-sm font-semibold">
            <span className="px-2 py-0.5 rounded-full bg-amber-500 text-stone-950 font-extrabold">
              {isGu ? `દિવસ ${toGujaratiDigits(day.dayNumber)}` : `Day ${day.dayNumber}`}
            </span>
            <span className={isEvening ? "text-amber-200/90" : "text-amber-950"}>
              {isGu ? day.dateLabelGu : day.dateLabelEn}
            </span>
            {isLive && (
              <span className="inline-flex items-center gap-1 text-rose-400 font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                {isGu ? "હાલ" : "Live"}
              </span>
            )}
          </div>
          <h2 className="mt-1.5 text-sm sm:text-base 2xl:text-xl font-extrabold leading-snug line-clamp-2">
            {isGu ? session.eventNameGu : session.eventNameEn}
          </h2>
        </div>

        <div className="shrink-0 flex items-center gap-1.5">
          {onToggleMobileExpand && (
            <button
              type="button"
              onClick={onToggleMobileExpand}
              aria-label={mobileExpanded ? "Show map" : "Show details"}
              className={`lg:hidden landscape:hidden inline-flex items-center p-1.5 rounded-xl border transition cursor-pointer ${
                isEvening
                  ? "bg-[#251a2e] text-amber-200 border-amber-400/35"
                  : "bg-white text-stone-800 border-amber-800/25"
              }`}
            >
              {mobileExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
            </button>
          )}

          <button
            type="button"
            onClick={isSpeaking ? onStopSpeaking : onSpeakStop}
            aria-label={isSpeaking ? "Stop" : "Speak"}
            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 2xl:px-3.5 2xl:py-2 rounded-xl text-xs 2xl:text-sm font-bold border transition cursor-pointer ${
              isSpeaking
                ? "bg-rose-600 text-white border-rose-300"
                : isEvening
                ? "bg-amber-500/20 text-amber-200 border-amber-400/40 hover:bg-amber-500/30"
                : "bg-amber-700 text-amber-50 border-amber-800 hover:bg-amber-800"
            }`}
          >
            {isSpeaking ? <Square className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            <span>{isSpeaking ? (isGu ? "બંધ" : "Stop") : isGu ? "સાંભળો" : "Speak"}</span>
          </button>
        </div>
      </div>

      {/* Body */}
      {/* Tablet portrait has the width for text and photo side by side */}
      <div className="flex-1 overflow-y-auto overscroll-contain p-3 sm:p-4 2xl:p-5 text-xs sm:text-sm 2xl:text-base flex flex-col gap-3 md:max-lg:portrait:grid md:max-lg:portrait:grid-cols-[minmax(0,1fr)_minmax(0,44%)] md:max-lg:portrait:gap-5">
        <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs 2xl:text-sm font-semibold">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            {isGu ? venue.nameGu : venue.nameEn}
            <span className="opacity-60 font-medium">
              {isGu
                ? `${toGujaratiDigits(sessionIndex + 1)}/${toGujaratiDigits(totalStopsInDay)}`
                : `${sessionIndex + 1}/${totalStopsInDay}`}
            </span>
          </span>
          <span className="inline-flex items-center gap-1 text-amber-500">
            <Clock className="w-3.5 h-3.5" />
            {isGu ? session.timeSlotGu : session.timeSlotEn}
          </span>
        </div>

        <p className={`leading-relaxed line-clamp-3 md:max-lg:portrait:line-clamp-5 ${isEvening ? "text-amber-50/85" : "text-stone-700"}`}>
          {isGu ? session.descriptionGu : session.descriptionEn}
        </p>
        </div>

        {photo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photo.url}
            alt={isGu ? photo.captionGu : photo.captionEn}
            loading="lazy"
            className={`w-full h-40 sm:h-48 md:max-lg:portrait:h-full md:max-lg:portrait:min-h-40 lg:h-44 2xl:h-56 object-cover rounded-xl border ${
              isEvening ? "border-amber-500/20" : "border-amber-800/20"
            }`}
          />
        )}
      </div>
    </aside>
  );
}
