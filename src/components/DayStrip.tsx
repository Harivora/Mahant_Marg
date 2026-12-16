"use client";

import React, { useEffect, useRef } from "react";
import type { UtsavDay } from "@/types/utsav";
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
      className={`swipe-strip pointer-events-auto flex items-center gap-1.5 overflow-x-auto w-fit max-w-full rounded-2xl border px-1.5 py-1.5 shadow-xl backdrop-blur-xl ${ui.panel}`}
    >
      {days.map((day) => {
        const selected = day.id === activeDayId;
        const isToday = day.dateISO === todayISO;
        const label = isGu ? day.dateLabelGu : day.dateLabelEn;
        const [num, month = ""] = label.split(" ");
        return (
          <button
            key={day.id}
            data-day-id={day.id}
            type="button"
            aria-label={label}
            aria-current={isToday ? "date" : undefined}
            onClick={() => onSelectDay(day.id)}
            className={`relative shrink-0 min-w-10 rounded-xl border px-2 py-1 text-center leading-none cursor-pointer transition ${
              selected ? ui.chipActive : ui.chip
            }`}
          >
            <div className="text-sm font-extrabold">{num}</div>
            <div className="text-[10px] font-semibold opacity-75">{month.slice(0, 3)}</div>
            {isToday && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-rose-500" />}
          </button>
        );
      })}
    </div>
  );
}
