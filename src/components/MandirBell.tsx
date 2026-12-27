"use client";

import { useEffect, useRef, useState } from "react";
import { DoorClosed, X } from "lucide-react";
import { AARTI_MS, aartiStart, aartiVideo, mandirDoors } from "@/lib/mandir";
import { formatInstant } from "@/lib/schedule";

interface MandirBellProps {
  nowMs: number;
  /** False while a fast demo clock runs, when an Aarti would pass in a moment */
  realPace: boolean;
  language: "en" | "gu";
  /** On the LED screen only the Aarti is shown */
  aartiOnly?: boolean;
  /** Called when the Aarti begins, so other voices can stop */
  onAarti: () => void;
}

/** The video, joined where the Aarti is by now. YouTube asks that its player is at least 200 by 200 dots. */
function AartiVideo({ fromSec }: { fromSec: number }) {
  const [src] = useState(() => aartiVideo(fromSec));
  return (
    <iframe
      src={src}
      title="Shri Swaminarayan Arti"
      allow="autoplay; encrypted-media; picture-in-picture"
      referrerPolicy="strict-origin-when-cross-origin"
      className="block h-[200px] w-[min(18rem,calc(100vw-2rem))] border-0 bg-black 2xl:h-[270px] 2xl:w-[30rem]"
    />
  );
}

/** Plays the Aarti at Aarti time, and tells when a closed Mandir opens. */
export function MandirBell({ nowMs, realPace, language, aartiOnly = false, onAarti }: MandirBellProps) {
  const [closed, setClosed] = useState<number | null>(null);
  const [tries, setTries] = useState(0);
  const isGu = language === "gu";

  const start = realPace ? aartiStart(nowMs, AARTI_MS) : null;
  const playing = start !== null && closed !== start;

  const onAartiRef = useRef(onAarti);
  useEffect(() => {
    onAartiRef.current = onAarti;
  });

  useEffect(() => {
    if (!playing) return;
    onAartiRef.current();
    // Browsers allow sound only after the page was touched once: on the first touch the video starts again
    if (navigator.userActivation?.hasBeenActive !== false) return;
    const again = () => setTries((n) => n + 1);
    window.addEventListener("pointerup", again, { once: true });
    window.addEventListener("keydown", again, { once: true });
    return () => {
      window.removeEventListener("pointerup", again);
      window.removeEventListener("keydown", again);
    };
  }, [playing, start]);

  if (playing) {
    return (
      <section
        aria-label={isGu ? "આરતી" : "Aarti"}
        className="pointer-events-auto self-start overflow-hidden rounded-2xl border border-amber-400/50 bg-stone-950 shadow-2xl"
      >
        <div className="flex items-center justify-between pl-3.5 text-sm font-extrabold text-amber-100">
          {isGu ? "આરતી" : "Aarti"}
          <button
            type="button"
            onClick={() => setClosed(start)}
            aria-label={isGu ? "આરતી બંધ કરો" : "Stop Aarti"}
            className="flex h-10 w-10 cursor-pointer items-center justify-center hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <AartiVideo key={`${start}-${tries}`} fromSec={(nowMs - start) / 1000} />
      </section>
    );
  }

  const { opensAtMs } = mandirDoors(nowMs);
  if (aartiOnly || opensAtMs === null) return null;
  return (
    <span className="pointer-events-auto inline-flex items-center gap-1.5 self-start rounded-full bg-stone-950/82 px-3.5 py-2 text-xs font-extrabold text-amber-100 shadow-xl">
      <DoorClosed className="h-3.5 w-3.5 text-amber-400" />
      {isGu ? `મંદિર ${formatInstant(opensAtMs, "gu")} વાગ્યે ખુલશે` : `Mandir opens ${formatInstant(opensAtMs, "en")}`}
    </span>
  );
}
