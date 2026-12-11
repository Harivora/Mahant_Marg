"use client";

import React from "react";
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Lightbulb,
  MapPin,
  Quote,
  Sparkles,
  Square,
  Volume2,
} from "lucide-react";
import type { FlattenedStop } from "@/types/utsav";
import { toGujaratiDigits } from "@/lib/seed-data";

interface StationCardDrawerProps {
  stop: FlattenedStop;
  totalStopsInDay: number;
  language: "en" | "gu";
  theme: "evening" | "sandstone";
  isSpeaking: boolean;
  voiceProvider: "sarvam" | "browser" | null;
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
  voiceProvider,
  onSpeakStop,
  onStopSpeaking,
  mobileExpanded = false,
  onToggleMobileExpand,
}: StationCardDrawerProps) {
  const isGu = language === "gu";
  const isEvening = theme === "evening";

  const { day, session, venue, sessionIndex } = stop;

  const statusBadge = {
    completed: {
      en: "Completed",
      gu: "પૂર્ણ",
      ev: "bg-emerald-500/15 text-emerald-300 border-emerald-400/35",
      day: "bg-emerald-100 text-emerald-800 border-emerald-300",
    },
    live: {
      en: "Live Now",
      gu: "હાલ ચાલુ",
      ev: "bg-rose-500/20 text-rose-200 border-rose-400/45 animate-pulse",
      day: "bg-rose-100 text-rose-800 border-rose-300 animate-pulse",
    },
    upcoming: {
      en: "Upcoming",
      gu: "આગામી",
      ev: "bg-amber-500/15 text-amber-200 border-amber-400/35",
      day: "bg-amber-100 text-amber-900 border-amber-300",
    },
  }[session.status];

  const lessons = isGu ? session.mainLessonsGu : session.mainLessonsEn;
  const sources = isGu ? session.mainSourcesGu : session.mainSourcesEn;
  const fallbackLessons =
    lessons.length > 0 ? lessons : isGu ? session.mainLessonsEn : session.mainLessonsGu;
  const fallbackSources =
    sources.length > 0 ? sources : isGu ? session.mainSourcesEn : session.mainSourcesGu;

  return (
    <aside
      className={`h-full flex flex-col border-t lg:border-t-0 lg:border-l transition-colors duration-300 ${
        isEvening
          ? "bg-[#17111e] border-amber-500/20 text-[#fdf6ea]"
          : "bg-[#fffaf0] border-amber-800/20 text-[#3b1814]"
      }`}
    >
      {/* Chronicle Header */}
      <div
        className={`px-3.5 py-2.5 sm:px-4 sm:py-3.5 2xl:px-5 2xl:py-4 border-b flex items-start justify-between gap-2 ${
          isEvening
            ? "bg-gradient-to-r from-[#2c1926] via-[#221420] to-[#17111e] border-amber-500/20"
            : "bg-gradient-to-r from-[#f8e3c4] via-[#fcecd4] to-[#fffaf0] border-amber-800/15"
        }`}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] sm:text-xs 2xl:text-sm font-semibold">
            <span className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 rounded-full bg-amber-500 text-stone-950 font-extrabold">
              <Calendar className="w-3 h-3" />
              {isGu ? `દિવસ ${toGujaratiDigits(day.dayNumber)}` : `Day ${day.dayNumber}`}
            </span>
            <span className={isEvening ? "text-amber-200" : "text-amber-950 font-semibold"}>
              {isGu ? day.dateLabelGu : day.dateLabelEn}
            </span>
            <span
              className={`px-2 py-0.5 rounded-full border text-[10px] sm:text-[11px] ${
                isEvening ? statusBadge.ev : statusBadge.day
              }`}
            >
              {isGu ? statusBadge.gu : statusBadge.en}
            </span>
          </div>

          <h2 className="mt-1 sm:mt-1.5 text-sm sm:text-base 2xl:text-xl font-extrabold leading-snug line-clamp-2 sm:line-clamp-none">
            {isGu ? session.eventNameGu : session.eventNameEn}
          </h2>
        </div>

        <div className="shrink-0 flex items-center gap-1.5">
          {onToggleMobileExpand && (
            <button
              type="button"
              onClick={onToggleMobileExpand}
              className={`lg:hidden landscape:hidden inline-flex items-center gap-1 px-2 py-1.5 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                isEvening
                  ? "bg-[#251a2e] text-amber-200 border-amber-400/35"
                  : "bg-white text-stone-800 border-amber-800/25"
              }`}
              title={mobileExpanded ? "Compact view" : "Expand details"}
            >
              {mobileExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
              <span>{mobileExpanded ? (isGu ? "નકશો" : "Map") : isGu ? "વિગત" : "More"}</span>
            </button>
          )}

          <button
            type="button"
            onClick={isSpeaking ? onStopSpeaking : onSpeakStop}
            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 2xl:px-3.5 2xl:py-2 rounded-xl text-xs 2xl:text-sm font-bold border transition cursor-pointer ${
              isSpeaking
                ? "bg-rose-600 text-white border-rose-300"
                : isEvening
                ? "bg-amber-500/20 text-amber-200 border-amber-400/40 hover:bg-amber-500/30"
                : "bg-amber-700 text-amber-50 border-amber-800 hover:bg-amber-800"
            }`}
            title={isGu ? "Sarvam AI અવાજમાં સાંભળો" : "Listen with Sarvam AI Voice"}
          >
            {isSpeaking ? <Square className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            <span>{isSpeaking ? (isGu ? "બંધ કરો" : "Stop") : isGu ? "સાંભળો" : "Speak"}</span>
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-4 2xl:p-5 space-y-3 sm:space-y-3.5 text-xs sm:text-sm 2xl:text-base">
        {/* Venue & Time Bar */}
        <div
          className={`rounded-xl p-2.5 border flex flex-wrap items-center justify-between gap-2 text-xs ${
            isEvening
              ? "bg-[#22192b] border-amber-500/20"
              : "bg-[#f8ebd5] border-amber-800/15"
          }`}
        >
          <span className="inline-flex items-center gap-1.5 font-bold">
            <MapPin className="w-4 h-4 text-amber-500 shrink-0" />
            <span>{isGu ? venue.nameGu : venue.nameEn}</span>
            <span className="opacity-70">
              ({isGu
                ? `સ્થળ ${toGujaratiDigits(sessionIndex + 1)}/${toGujaratiDigits(totalStopsInDay)}`
                : `Stop ${sessionIndex + 1}/${totalStopsInDay}`}
              )
            </span>
          </span>

          <span className="inline-flex items-center gap-1 font-semibold text-amber-500">
            <Clock className="w-3.5 h-3.5" />
            {isGu ? session.timeSlotGu : session.timeSlotEn}
          </span>
        </div>

        {/* Live Voice Status Banner */}
        {isSpeaking && (
          <div className="rounded-xl px-3 py-2 text-xs font-semibold flex items-center justify-between gap-2 bg-emerald-500/15 border border-emerald-500/35 text-emerald-400">
            <span className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              {voiceProvider === "sarvam"
                ? isGu
                  ? "Sarvam AI અવાજ પ્રસારણ ચાલુ છે..."
                  : "Narrating with Sarvam AI Voice..."
                : isGu
                ? "બ્રાઉઝર અવાજ ચાલુ છે..."
                : "Narrating with browser voice..."}
            </span>
          </div>
        )}

        {/* Description */}
        <p className={`leading-relaxed text-[13.5px] ${isEvening ? "text-amber-50/90" : "text-stone-700"}`}>
          {isGu ? session.descriptionGu : session.descriptionEn}
        </p>

        {/* Special Darshan Notes */}
        {(session.darshanNotesEn || session.darshanNotesGu) && (
          <div
            className={`rounded-xl p-3 border ${
              isEvening
                ? "bg-[#281b25] border-amber-500/25 text-amber-100"
                : "bg-[#fef0dc] border-amber-700/20 text-stone-800"
            }`}
          >
            <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-500 mb-1">
              <Sparkles className="w-3.5 h-3.5" />
              {isGu ? "ખાસ દર્શન નોંધ" : "Special Darshan Notes"}
            </div>
            <p className="text-xs leading-relaxed">
              {isGu ? session.darshanNotesGu : session.darshanNotesEn}
            </p>
          </div>
        )}

        {/* Quote */}
        {(session.quoteEn || session.quoteGu) && (
          <blockquote
            className={`rounded-xl p-3 border-l-4 border-amber-500 italic text-xs leading-relaxed ${
              isEvening ? "bg-[#211829] text-amber-100" : "bg-white text-stone-800 shadow-sm"
            }`}
          >
            <div className="flex items-start gap-2">
              <Quote className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <span>{isGu ? session.quoteGu : session.quoteEn}</span>
            </div>
          </blockquote>
        )}

        {/* Photos */}
        {session.photos.length > 0 && (
          <div className="space-y-2">
            {session.photos.map((photo, idx) => (
              <div
                key={idx}
                className={`rounded-xl overflow-hidden border ${
                  isEvening ? "border-amber-500/20 bg-[#201729]" : "border-amber-800/20 bg-white"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.url}
                  alt={isGu ? photo.captionGu : photo.captionEn}
                  className="w-full h-36 object-cover"
                />
                <div className="px-3 py-1.5 text-[11px] font-medium opacity-85">
                  {isGu ? photo.captionGu : photo.captionEn}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Post-Session Lessons & Sources */}
        <div
          className={`rounded-xl p-3.5 border space-y-2.5 ${
            isEvening
              ? "bg-[#122620] border-emerald-500/30"
              : "bg-emerald-50 border-emerald-700/25"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-500">
              <Lightbulb className="w-4 h-4" />
              {isGu ? "સત્ર પછીના મુખ્ય બોધપાઠ અને સંદર્ભો" : "Post-Session Lessons & Sources"}
            </div>
            {session.volunteerName && (
              <span className="text-[10px] opacity-75">
                {isGu ? `સેવા: ${session.volunteerName}` : `By ${session.volunteerName}`}
              </span>
            )}
          </div>

          {fallbackLessons.length > 0 || fallbackSources.length > 0 ? (
            <>
              {fallbackLessons.length > 0 && (
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wide opacity-75 mb-1">
                    {isGu ? "મુખ્ય બોધપાઠ" : "Main Lessons"}
                  </div>
                  <ul className="space-y-1 text-xs">
                    {fallbackLessons.map((item, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {fallbackSources.length > 0 && (
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wide opacity-75 mb-1">
                    {isGu ? "મુખ્ય સંદર્ભો / પ્રસંગો" : "Main Sources & References"}
                  </div>
                  <ul className="space-y-1 text-xs">
                    {fallbackSources.map((src, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <BookOpen className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                        <span>{src}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          ) : (
            <p className="text-xs opacity-80">
              {isGu
                ? "આ સત્ર પૂર્ણ થયા પછી સ્વયંસેવક ટીમ દ્વારા મુખ્ય બોધપાઠ અને સંદર્ભો અહીં ઉમેરવામાં આવશે."
                : "Main lessons and scripture sources will be published here by the volunteer team after the session."}
            </p>
          )}
        </div>
      </div>
    </aside>
  );
}
