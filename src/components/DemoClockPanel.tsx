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

/** Lets anyone run the schedule at any moment: pick a day, drag the time, speed it up. */
export function DemoClockPanel({ clock, days, language, theme, onClose }: DemoClockPanelProps) {
  const ui = getUi(theme);
  const isGu = language === "gu";
  const t = (en: string, gu: string) => (isGu ? gu : en);
  const isDemo = clock.mode === "demo";
  const dateISO = istDateISO(clock.nowMs);
  const minutes = Math.floor(istMinutesOfDay(clock.nowMs));
  const dayValue = days.some((d) => d.dateISO === dateISO) ? dateISO : days[0]?.dateISO ?? dateISO;

  const seekMinutes = (min: number) => {
    const ms = istToMs(dayValue, min);
    if (!isDemo) clock.startDemo(ms, 60);
    else clock.seek(ms);
  };
  const seekDay = (iso: string) => {
    const ms = istToMs(iso, Math.max(5 * 60, minutes));
    if (!isDemo) clock.startDemo(ms, 60);
    else clock.seek(ms);
  };

  return (
    <section className={`pointer-events-auto w-full rounded-2xl border px-3.5 py-3 shadow-2xl backdrop-blur-xl ${ui.panel}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className={`text-[11px] font-bold uppercase tracking-wider ${ui.accent}`}>
            {isDemo ? t("Demo clock", "ડેમો ઘડિયાળ") : t("Live clock", "લાઈવ ઘડિયાળ")}
          </div>
          <div className="text-lg font-extrabold leading-tight tabular-nums">
            {formatInstant(clock.nowMs, language)}
            <span className={`ml-2 text-xs font-semibold ${ui.muted}`}>{dateISO}</span>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {isDemo && (
            <button
              type="button"
              onClick={clock.backToLive}
              className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-1.5 text-[11px] font-extrabold text-stone-950 cursor-pointer hover:bg-amber-400"
            >
              <Radio className="w-3 h-3" />
              {t("Real time", "વાસ્તવિક સમય")}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Close", "બંધ")}
            className={`inline-flex h-7 w-7 items-center justify-center rounded-full border cursor-pointer ${ui.chip}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="mt-2.5 flex items-center gap-2">
        <select
          value={dayValue}
          onChange={(e) => seekDay(e.target.value)}
          aria-label={t("Day", "દિવસ")}
          className={`rounded-lg border px-2 py-1.5 text-xs font-bold cursor-pointer ${ui.chip}`}
        >
          {days.map((d) => (
            <option key={d.id} value={d.dateISO}>
              {t(`Day ${d.dayNumber} · ${d.dateLabelEn.replace(/ 20\d\d/, "")}`, `દિવસ ${d.dayNumber} · ${d.dateLabelGu.replace(/ ૨૦૨\d/, "")}`)}
            </option>
          ))}
        </select>
        <input
          type="range"
          min={0}
          max={1439}
          step={1}
          value={minutes}
          onChange={(e) => seekMinutes(Number(e.target.value))}
          aria-label={t("Time of day", "સમય")}
          className="min-w-0 flex-1 accent-amber-500"
        />
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => (isDemo ? clock.setPaused(!clock.paused) : clock.startDemo(clock.nowMs, 60))}
          aria-label={clock.paused || !isDemo ? t("Play", "ચલાવો") : t("Pause", "થોભો")}
          className={`inline-flex h-7 w-7 items-center justify-center rounded-full border cursor-pointer ${ui.chipActive}`}
        >
          {isDemo && !clock.paused ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
        </button>
        {SPEEDS.map((sp) => (
          <button
            key={sp}
            type="button"
            onClick={() => (isDemo ? clock.setSpeed(sp) : clock.startDemo(clock.nowMs, sp))}
            className={`rounded-full border px-2 py-1 text-[11px] font-bold cursor-pointer transition ${
              isDemo && clock.speed === sp ? ui.chipActive : ui.chip
            }`}
          >
            {sp}×
          </button>
        ))}
      </div>
    </section>
  );
}
