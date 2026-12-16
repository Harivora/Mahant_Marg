"use client";

import React from "react";
import {
  CarFront,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  MapPin,
  Moon,
  Radio,
  Square,
  Volume2,
} from "lucide-react";
import type { CampusVenue, FlattenedStop } from "@/types/utsav";
import { formatCountdown, formatInstant, type LiveState } from "@/lib/schedule";
import { toGujaratiDigits } from "@/lib/gujarati";
import { getUi, type ThemeName } from "@/components/uiTheme";

interface LiveCardProps {
  /** The stop to show: the live one, or the one being browsed */
  stop: FlattenedStop | null;
  live: LiveState;
  browsing: boolean;
  nowMs: number;
  language: "en" | "gu";
  theme: ThemeName;
  venueById: Map<string, CampusVenue>;
  /** Stops of the shown stop's day, for the step dots */
  dayStops: FlattenedStop[];
  nextStop: FlattenedStop | null;
  isSpeaking: boolean;
  expanded: boolean;
  onToggleExpanded: () => void;
  onSpeak: () => void;
  onStopSpeaking: () => void;
  onPrev: () => void;
  onNext: () => void;
  onBackToLive: () => void;
  onSelectStop: (globalIndex: number) => void;
}

export function LiveCard({
  stop,
  live,
  browsing,
  nowMs,
  language,
  theme,
  venueById,
  dayStops,
  nextStop,
  isSpeaking,
  expanded,
  onToggleExpanded,
  onSpeak,
  onStopSpeaking,
  onPrev,
  onNext,
  onBackToLive,
  onSelectStop,
}: LiveCardProps) {
  const ui = getUi(theme);
  const isGu = language === "gu";
  const t = (en: string, gu: string) => (isGu ? gu : en);
  if (!stop) {
    return (
      <div className={`rounded-2xl border px-4 py-3 text-sm backdrop-blur-xl shadow-xl ${ui.panel}`}>
        {t("No sessions are published yet.", "હજી કોઈ કાર્યક્રમ પ્રકાશિત થયો નથી.")}
      </div>
    );
  }

  const { session, venue, day } = stop;
  const venueName = (v: CampusVenue | undefined) => (v ? (isGu ? v.shortGu : v.shortEn) : "");
  const photo = session.photos[0];

  // Status line and heading
  let pill: React.ReactNode;
  let kicker: string;
  if (browsing) {
    kicker = t(`Day ${day.dayNumber}`, `દિવસ ${toGujaratiDigits(day.dayNumber)}`);
    pill = (
      <button
        type="button"
        onClick={onBackToLive}
        className="inline-flex items-center gap-1.5 rounded-full bg-amber-500 px-2.5 py-1 text-[11px] font-extrabold text-stone-950 shadow cursor-pointer hover:bg-amber-400"
      >
        <Radio className="w-3 h-3" />
        {t("Back to live", "લાઈવ પર જાઓ")}
      </button>
    );
  } else if (live.phase === "session") {
    kicker = t("Now", "અત્યારે");
    pill = (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-2.5 py-1 text-[11px] font-extrabold text-white">
        <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
        {t("LIVE", "લાઈવ")}
      </span>
    );
  } else if (live.phase === "traveling") {
    kicker = t("Heading to", "પધારી રહ્યા છે");
    pill = (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500 px-2.5 py-1 text-[11px] font-extrabold text-stone-950">
        <CarFront className="w-3 h-3" />
        {t(`Driving to ${venueName(venueById.get(live.toVenueId))}`, `${venueName(venueById.get(live.toVenueId))} તરફ`)}
      </span>
    );
  } else if (live.phase === "resting" || live.phase === "before") {
    kicker = t("Up next", "હવે પછી");
    pill = (
      <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${ui.chip}`}>
        <Moon className="w-3 h-3" />
        {t(`Resting at ${venueName(venueById.get(live.toVenueId))}`, `${venueName(venueById.get(live.toVenueId))} માં વિશ્રામ`)}
      </span>
    );
  } else if (live.phase === "waiting") {
    kicker = t("Up next", "હવે પછી");
    pill = (
      <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${ui.chip}`}>
        <MapPin className="w-3 h-3" />
        {t(`At ${venueName(venueById.get(live.toVenueId))}`, `${venueName(venueById.get(live.toVenueId))} ખાતે`)}
      </span>
    );
  } else {
    kicker = t("Complete", "સમાપન");
    pill = (
      <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-bold ${ui.chip}`}>
        {t("Vicharan complete", "વિચરણ સંપન્ન")}
      </span>
    );
  }

  const countdown =
    !browsing && live.phase !== "session" && live.msToNext !== null
      ? t(`starts in ${formatCountdown(live.msToNext, "en")}`, `${formatCountdown(live.msToNext, "gu")} પછી`)
      : null;

  const hasLessons = session.mainLessonsEn.length > 0 || session.mainLessonsGu.length > 0;
  const lessons = isGu ? session.mainLessonsGu : session.mainLessonsEn;
  const sources = isGu ? session.mainSourcesGu : session.mainSourcesEn;
  const notes = isGu ? session.darshanNotesGu : session.darshanNotesEn;
  const quote = isGu ? session.quoteGu : session.quoteEn;
  const idxInDay = dayStops.findIndex((s) => s.globalIndex === stop.globalIndex);

  return (
    <section
      className={`pointer-events-auto flex max-h-[62dvh] landscape:max-h-[calc(100dvh-4.5rem)] w-full flex-col overflow-hidden rounded-2xl border shadow-2xl backdrop-blur-xl ${ui.panel}`}
      aria-live="polite"
    >
      <div className="flex items-center justify-between gap-2 px-3.5 pt-3">
        {pill}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={isSpeaking ? onStopSpeaking : onSpeak}
            aria-label={isSpeaking ? t("Stop", "બંધ") : t("Listen", "સાંભળો")}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold cursor-pointer transition ${
              isSpeaking ? "bg-rose-600 text-white border-rose-300" : ui.chip
            }`}
          >
            {isSpeaking ? <Square className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
            {isSpeaking ? t("Stop", "બંધ") : t("Listen", "સાંભળો")}
          </button>
          <button
            type="button"
            onClick={onToggleExpanded}
            aria-label={expanded ? t("Hide details", "વિગત છુપાવો") : t("Show details", "વિગત જુઓ")}
            aria-expanded={expanded}
            className={`inline-flex h-7 w-7 items-center justify-center rounded-full border cursor-pointer transition ${ui.chip}`}
          >
            {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3.5 pb-3 pt-2">
        <div className={`text-[11px] font-bold uppercase tracking-wider ${ui.accent}`}>
          {kicker}
          {countdown && <span className={`ml-1.5 normal-case tracking-normal font-semibold ${ui.muted}`}>· {countdown}</span>}
        </div>
        <h2 className="mt-0.5 text-base sm:text-lg font-extrabold leading-snug">
          {isGu ? session.eventNameGu : session.eventNameEn}
        </h2>
        <div className={`mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs font-semibold ${ui.soft}`}>
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-amber-500" />
            {isGu ? session.timeSlotGu : session.timeSlotEn}
          </span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-amber-500" />
            {isGu ? venue.nameGu : venue.nameEn}
          </span>
        </div>

        {live.phase === "session" && !browsing && nextStop && (
          <div className={`mt-2 text-xs ${ui.muted}`}>
            {t("Then", "ત્યારબાદ")} {formatInstant(live.nextStartMs ?? nowMs, language)} ·{" "}
            {isGu ? nextStop.session.eventNameGu : nextStop.session.eventNameEn}
          </div>
        )}

        {expanded && (
          <div className="mt-3 space-y-3 text-sm">
            <p className={`leading-relaxed ${ui.soft}`}>{isGu ? session.descriptionGu : session.descriptionEn}</p>
            {photo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={photo.url}
                alt={isGu ? photo.captionGu : photo.captionEn}
                loading="lazy"
                className={`h-40 w-full rounded-xl border object-cover ${ui.divider}`}
              />
            )}
            {notes && <p className={`text-xs italic ${ui.muted}`}>{notes}</p>}
            {quote && <blockquote className={`border-l-2 border-amber-500 pl-3 text-sm italic ${ui.soft}`}>{quote}</blockquote>}
            {hasLessons && lessons.length > 0 && (
              <div>
                <div className={`mb-1 text-[11px] font-bold uppercase tracking-wider ${ui.accent}`}>
                  {t("Main lessons", "મુખ્ય બોધ")}
                </div>
                <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed">
                  {lessons.map((l, i) => (
                    <li key={i}>{l}</li>
                  ))}
                </ul>
              </div>
            )}
            {sources.length > 0 && (
              <div>
                <div className={`mb-1 text-[11px] font-bold uppercase tracking-wider ${ui.accent}`}>
                  {t("Sources", "સંદર્ભ")}
                </div>
                <ul className={`space-y-0.5 text-xs ${ui.muted}`}>
                  {sources.map((l, i) => (
                    <li key={i}>{l}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      <div className={`flex items-center justify-between gap-2 border-t px-3 py-2 ${ui.divider}`}>
        <button
          type="button"
          onClick={onPrev}
          aria-label={t("Previous", "પાછળ")}
          className={`inline-flex h-8 w-8 items-center justify-center rounded-full border cursor-pointer transition ${ui.chip}`}
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <div className="flex min-w-0 items-center justify-center gap-1.5 overflow-x-auto">
          {dayStops.map((s, i) => {
            const current = s.globalIndex === stop.globalIndex;
            return (
              <button
                key={s.session.id}
                type="button"
                onClick={() => onSelectStop(s.globalIndex)}
                aria-label={`${i + 1}. ${isGu ? s.venue.shortGu : s.venue.shortEn}`}
                title={`${isGu ? s.session.timeSlotGu : s.session.timeSlotEn} · ${isGu ? s.venue.shortGu : s.venue.shortEn}`}
                className="flex h-6 w-6 items-center justify-center cursor-pointer"
              >
                <span
                  className={`block rounded-full transition-all ${
                    current ? "h-2.5 w-6 bg-amber-500" : "h-2 w-2 bg-amber-500/40 hover:bg-amber-500/70"
                  }`}
                />
              </button>
            );
          })}
          {idxInDay >= 0 && (
            <span className={`ml-1 whitespace-nowrap text-[11px] font-semibold ${ui.muted}`}>
              {isGu
                ? `${toGujaratiDigits(idxInDay + 1)}/${toGujaratiDigits(dayStops.length)}`
                : `${idxInDay + 1}/${dayStops.length}`}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onNext}
          aria-label={t("Next", "આગળ")}
          className={`inline-flex h-8 w-8 items-center justify-center rounded-full border cursor-pointer transition ${ui.chip}`}
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </section>
  );
}
