"use client";

import React, { useEffect, useRef } from "react";
import type { UtsavDay } from "@/types/utsav";
import { toGujaratiDigits } from "@/lib/gujarati";
import { getUi, type ThemeName } from "@/components/uiTheme";

interface DayStripProps {
  days: UtsavDay[];
  activeDayId: string | null;
  todayISO: string;
  language: "en" | "gu";
  theme: ThemeName;
  onSelectDay: (dayId: string) => void;
}

export function DayStrip({ days, activeDayId, todayISO, language, theme, onSelectDay }: DayStripProps) {
  const ui = getUi(theme);
  const isGu = language === "gu";
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const btn = ref.current?.querySelector<HTMLButtonElement>(`[data-day-id="${activeDayId}"]`);
    btn?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }, [activeDayId]);

  return (
    <div
      ref={ref}
      className={`swipe-strip pointer-events-auto flex items-center gap-1.5 overflow-x-auto rounded-2xl border px-2 py-1.5 shadow-xl backdrop-blur-xl ${ui.panel}`}
    >
      {days.map((day) => {
        const selected = day.id === activeDayId;
        const isToday = day.dateISO === todayISO;
        return (
          <button
            key={day.id}
            data-day-id={day.id}
            type="button"
            onClick={() => onSelectDay(day.id)}
            className={`relative shrink-0 rounded-xl border px-2.5 py-1 text-center leading-tight cursor-pointer transition ${
              selected ? ui.chipActive : ui.chip
            }`}
          >
            <div className="text-[11px] font-extrabold">
              {isGu ? `દિવસ ${toGujaratiDigits(day.dayNumber)}` : `Day ${day.dayNumber}`}
            </div>
            <div className="whitespace-nowrap text-[10px] opacity-80">
              {isGu
                ? day.dateLabelGu.replace(/ ૨૦૨\d/, "")
                : day.dateLabelEn.replace(/ 20\d\d/, "")}
            </div>
            {isToday && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-rose-500" />}
          </button>
        );
      })}
    </div>
  );
}
