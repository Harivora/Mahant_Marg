"use client";

import React, { useRef } from "react";
import { CarFront, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Clock, MapPin, Square, Undo2, Volume2 } from "lucide-react";
import type { CampusVenue, FlattenedStop, UtsavDay } from "@/types/utsav";
import { formatCountdown, formatInstant, type LiveState } from "@/lib/schedule";
import { getUi, type ThemeName } from "@/components/uiTheme";

interface LiveCardProps {
  /** The stop to show: the live one, or the one being browsed */
  stop: FlattenedStop | null;
  live: LiveState;
  browsing: boolean;
  nowMs: number;
  language: "en" | "gu";
  theme: ThemeName;
  nextStop: FlattenedStop | null;
  isSpeaking: boolean;
  expanded: boolean;
  onToggleExpanded: () => void;
  onSpeak: () => void;
  onStopSpeaking: () => void;
  onPrev: () => void;
  onNext: () => void;
  onBackToLive: () => void;
  /** A day without a programme, shown in place of a stop */
  restDay?: UtsavDay | null;
  /** A building that is not on the programme, shown in place of a stop */
  place?: CampusVenue | null;
}

/** One small card: status, event, start time and place. Everything else waits behind the arrow. */
export function LiveCard({
  stop,
  live,
  browsing,
  nowMs,
  language,
  theme,
  nextStop,
  isSpeaking,
  expanded,
  onToggleExpanded,
  onSpeak,
  onStopSpeaking,
  onPrev,
  onNext,
  onBackToLive,
  restDay = null,
  place = null,
}: LiveCardProps) {
  const ui = getUi(theme);
  const isGu = language === "gu";
  const t = (en: string, gu: string) => (isGu ? gu : en);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  if (!stop) {
    return (
      <div className={`pointer-events-auto rounded-2xl border px-4 py-3 text-sm shadow-xl backdrop-blur-xl ${ui.panel}`}>
        {t("No sessions yet", "હજી કાર્યક્રમ નથી")}
      </div>
    );
  }

  const { session, venue } = stop;
  const photo = session.photos[0];
  const lessons = isGu ? session.mainLessonsGu : session.mainLessonsEn;
  const startTime = (isGu ? session.timeSlotGu : session.timeSlotEn).split("–")[0].trim();
  // While the hour is not announced, only the date is counted on
  const awaited = nextStop ?? stop;
  const shortDate = (d: UtsavDay) => (isGu ? d.dateLabelGu : d.dateLabelEn).replace(/ \S+$/, "");
  const countdown =
    live.msToNext === null ? null : awaited.session.timeTbd ? shortDate(awaited.day) : formatCountdown(live.msToNext, language);
  const title = place ? (isGu ? place.nameGu : place.nameEn) : restDay ? t("Rest day", "વિરામ દિન") : isGu ? session.eventNameGu : session.eventNameEn;
  const text = place ? (isGu ? place.descriptionGu : place.descriptionEn) : isGu ? session.descriptionGu : session.descriptionEn;
  const plain = !!place || !!restDay;

  const pillBase = "inline-flex min-w-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-extrabold";
  let pill: React.ReactNode;
  if (browsing) {
    pill = (
      <button
        type="button"
        onClick={onBackToLive}
        aria-label={t("Back to live", "લાઈવ પર જાઓ")}
        className={`${pillBase} cursor-pointer bg-amber-500 text-stone-950 hover:bg-amber-400`}
      >
        <Undo2 className="h-3.5 w-3.5" />
        {t("Live", "લાઈવ")}
      </button>
    );
  } else if (live.phase === "session") {
    pill = (
      <span className={`${pillBase} bg-rose-600 text-white`}>
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
        {t("LIVE", "લાઈવ")}
      </span>
    );
  } else if (live.phase === "traveling") {
    pill = (
      <span className={`${pillBase} bg-amber-500 text-stone-950`}>
        <CarFront className="h-3.5 w-3.5" />
        {countdown ?? t("On the way", "માર્ગમાં")}
      </span>
    );
  } else {
    pill = (
      <span className={`${pillBase} border ${ui.chip}`}>
        {live.phase === "finished" || !countdown ? t("Complete", "સંપન્ન") : t(`Next · ${countdown}`, `હવે પછી · ${countdown}`)}
      </span>
    );
  }

  const iconBtn = `inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border cursor-pointer transition ${ui.chip}`;

  return (
    <section
      className={`pointer-events-auto flex max-h-[min(70dvh,calc(100dvh-14.5rem))] w-full flex-col overflow-hidden rounded-2xl border shadow-2xl backdrop-blur-xl landscape:max-h-[calc(100dvh-8rem)] short:max-sm:max-h-[calc(100dvh-11.5rem)] ${ui.panel}`}
      onTouchStart={(e) => {
        touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }}
      onTouchEnd={(e) => {
        // Swipe the card sideways to see the next or previous stop
        const from = touchStart.current;
        touchStart.current = null;
        if (!from) return;
        const dx = e.changedTouches[0].clientX - from.x;
        const dy = e.changedTouches[0].clientY - from.y;
        if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
        if (dx < 0) onNext();
        else onPrev();
      }}
    >
      <div className="flex items-center justify-between gap-2 px-3 pt-2.5">
        {pill}
        <div className="flex shrink-0 items-center gap-1">
          <button type="button" onClick={onPrev} aria-label={t("Previous", "પાછળ")} className={iconBtn}>
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button type="button" onClick={onNext} aria-label={t("Next", "આગળ")} className={iconBtn}>
            <ChevronRight className="h-4 w-4" />
          </button>
          {!plain && <button
            type="button"
            onClick={isSpeaking ? onStopSpeaking : onSpeak}
            aria-label={isSpeaking ? t("Stop", "બંધ") : t("Listen", "સાંભળો")}
            title={isSpeaking ? t("Stop", "બંધ") : t("Listen", "સાંભળો")}
            className={isSpeaking ? `${iconBtn} !border-rose-300 !bg-rose-600 !text-white` : iconBtn}
          >
            {isSpeaking ? <Square className="h-3.5 w-3.5" /> : <Volume2 className="h-4 w-4" />}
          </button>}
          <button
            type="button"
            onClick={onToggleExpanded}
            aria-label={expanded ? t("Hide details", "વિગત છુપાવો") : t("Show details", "વિગત જુઓ")}
            aria-expanded={expanded}
            className={iconBtn}
          >
            {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3 pt-1.5">
        <h2 aria-live="polite" className={`text-[15px] font-extrabold leading-snug sm:text-base ${expanded ? "" : "line-clamp-2 short:max-sm:line-clamp-1"}`}>
          {title}
        </h2>
        {restDay && (
          <div className={`mt-1 text-xs font-semibold ${ui.soft}`}>
            {shortDate(restDay)} · {isGu ? restDay.subtitleGu : restDay.subtitleEn}
          </div>
        )}
        {!plain && (
        <div className={`mt-1 flex items-center gap-3 text-xs font-semibold ${ui.soft}`}>
          <span className="inline-flex shrink-0 items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-amber-500" />
            {startTime}
          </span>
          <span className="inline-flex min-w-0 items-center gap-1">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-500" />
            <span className="truncate">{isGu ? venue.shortGu : venue.shortEn}</span>
          </span>
        </div>
        )}

        {expanded && !restDay && (
          <div className="mt-3 space-y-3 text-sm">
            {photo && !place && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={photo.url}
                alt={isGu ? photo.captionGu : photo.captionEn}
                loading="lazy"
                className={`h-40 w-full rounded-xl border object-cover ${ui.divider}`}
              />
            )}
            <p className={`leading-relaxed ${ui.soft}`}>{text}</p>
            {!place && session.status === "completed" && lessons.length > 0 && (
              <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed">
                {lessons.map((l, i) => (
                  <li key={i}>{l}</li>
                ))}
              </ul>
            )}
            {live.phase === "session" && !browsing && nextStop && (
              <div className={`border-t pt-2 text-xs font-semibold ${ui.divider} ${ui.muted}`}>
                {nextStop.session.timeTbd
                  ? isGu ? nextStop.session.timeSlotGu : nextStop.session.timeSlotEn
                  : formatInstant(live.nextStartMs ?? nowMs, language)}{" "}
                ·{" "}
                {isGu ? nextStop.session.eventNameGu : nextStop.session.eventNameEn}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
