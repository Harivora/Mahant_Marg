import { Moon, Sun, Sunrise, Sunset } from "lucide-react";
import { formatDay, formatInstant } from "@/lib/schedule";
import { skyPhase } from "@/lib/sun";

const ICONS = { sunrise: Sunrise, day: Sun, sunset: Sunset, night: Moon };

interface SkyClockProps {
  nowMs: number;
  language: "en" | "gu";
  dark: boolean;
  /** Bigger, for the LED screen */
  large?: boolean;
}

/** The time in Rajkot with the sun or moon beside it. The light in the scene follows the same moment. */
export function SkyClock({ nowMs, language, dark, large = false }: SkyClockProps) {
  const Icon = ICONS[skyPhase(nowMs)];
  return (
    <time
      dateTime={new Date(nowMs).toISOString()}
      aria-label={`${formatDay(nowMs, language)} ${formatInstant(nowMs, language)}`}
      className={`inline-flex shrink-0 items-center whitespace-nowrap font-extrabold tabular-nums ${
        large ? "gap-1.5 text-[13px] sm:gap-3 sm:text-2xl 2xl:text-4xl" : "gap-1.5 text-[13px] sm:gap-2 sm:text-base"
      }`}
    >
      <Icon className={`${large ? "h-4 w-4 sm:h-7 sm:w-7 2xl:h-10 2xl:w-10" : "h-4 w-4 sm:h-5 sm:w-5"} ${dark ? "text-amber-300" : "text-orange-600"}`} />
      <span className={large ? "" : "sm:hidden"}>{formatInstant(nowMs, language)}</span>
      {!large && <span className="hidden sm:inline">{formatInstant(nowMs, language, true)}</span>}
      <span className={`font-semibold opacity-70 ${large ? "hidden text-base md:inline 2xl:text-2xl" : "hidden text-xs md:inline"}`}>{formatDay(nowMs, language)}</span>
    </time>
  );
}
