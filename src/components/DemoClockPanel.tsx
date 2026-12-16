"use client";

import React from "react";
import { Pause, Play, Radio, X } from "lucide-react";
import type { UtsavDay } from "@/types/utsav";
import type { LiveClock } from "@/lib/useLiveClock";
import { formatInstant, istDateISO, istMinutesOfDay, istToMs } from "@/lib/schedule";
import { getUi, type ThemeName } from "@/components/uiTheme";

const SPEEDS = [1, 30, 60, 120, 300, 900];

interface DemoClockPanelProps {
  clock: LiveClock;
  days: UtsavDay[];
  language: "en" | "gu";
  theme: ThemeName;
  onClose: () => void;
}

/** Runs the schedule at any moment: pick a day, drag the time, tap the speed to change it. */
export function DemoClockPanel({ clock, days, language, theme, onClose }: DemoClockPanelProps) {
  const ui = getUi(theme);
  const isGu = language === "gu";
  const t = (en: string, gu: string) => (isGu ? gu : en);
  const isDemo = clock.mode === "demo";
  const dateISO = istDateISO(clock.nowMs);
  const minutes = Math.floor(istMinutesOfDay(clock.nowMs));
  const dayValue = days.some((d) => d.dateISO === dateISO) ? dateISO : days[0]?.dateISO ?? dateISO;

  const seekTo = (ms: number) => {
    if (!isDemo) clock.startDemo(ms, 60);
    else clock.seek(ms);
  };
  const nextSpeed = () => {
    const sp = SPEEDS[(SPEEDS.indexOf(clock.speed) + 1) % SPEEDS.length];
    if (isDemo) clock.setSpeed(sp);
    else clock.startDemo(clock.nowMs, sp);
  };
  const iconBtn = `inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border cursor-pointer ${ui.chip}`;

  return (
    <section
      aria-label={t("Demo clock", "ડેમો ઘડિયાળ")}
      className={`pointer-events-auto w-full rounded-2xl border px-3 py-2 shadow-2xl backdrop-blur-xl ${ui.panel}`}
    >
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => (isDemo ? clock.setPaused(!clock.paused) : clock.startDemo(clock.nowMs, 60))}
          aria-label={clock.paused || !isDemo ? t("Play", "ચલાવો") : t("Pause", "થોભો")}
          className={`${iconBtn} !border-amber-300 !bg-amber-500 !text-stone-950`}
        >
          {isDemo && !clock.paused ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        </button>
        <span className="min-w-0 flex-1 truncate text-base font-extrabold tabular-nums">{formatInstant(clock.nowMs, language)}</span>
        <button
          type="button"
          onClick={nextSpeed}
          aria-label={t(`Speed ${clock.speed} times, tap to change`, `ઝડપ ${clock.speed} ગણી, બદલવા દબાવો`)}
          className={`h-8 shrink-0 rounded-full border px-2.5 text-xs font-extrabold tabular-nums cursor-pointer ${ui.chip}`}
        >
          {clock.speed}×
        </button>
        {isDemo && (
          <button
            type="button"
            onClick={clock.backToLive}
            aria-label={t("Real time", "વાસ્તવિક સમય")}
            title={t("Real time", "વાસ્તવિક સમય")}
            className={iconBtn}
          >
            <Radio className="h-4 w-4" />
          </button>
        )}
        <button type="button" onClick={onClose} aria-label={t("Close", "બંધ")} className={iconBtn}>
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-1.5 flex items-center gap-2">
        <select
          value={dayValue}
          onChange={(e) => seekTo(istToMs(e.target.value, Math.max(5 * 60, minutes)))}
          aria-label={t("Day", "દિવસ")}
          className={`shrink-0 rounded-lg border px-1.5 py-1 text-xs font-bold cursor-pointer ${ui.chip}`}
        >
          {days.map((d) => (
            <option key={d.id} value={d.dateISO}>
              {t(d.dateLabelEn.replace(/ 20\d\d/, ""), d.dateLabelGu.replace(/ ૨૦૨./, ""))}
            </option>
          ))}
        </select>
        <input
          type="range"
          min={0}
          max={1439}
          step={1}
          value={minutes}
          onChange={(e) => seekTo(istToMs(dayValue, Number(e.target.value)))}
          aria-label={t("Time of day", "સમય")}
          className="h-8 min-w-0 flex-1 accent-amber-500"
        />
      </div>
    </section>
  );
}
