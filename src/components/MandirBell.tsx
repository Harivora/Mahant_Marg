"use client";

import { useEffect, useRef, useState } from "react";
import { DoorClosed, Volume2, X } from "lucide-react";
import { aartiStart, mandirDoors } from "@/lib/mandir";
import { formatInstant } from "@/lib/schedule";

/** The Aarti recording. Until this file is added nothing is played or shown for Aarti. */
const AARTI_FILE = "/audio/aarti.mp3";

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

/** Plays the Aarti at Aarti time, joining it where it is by now, and tells when a closed Mandir opens. */
export function MandirBell({ nowMs, realPace, language, aartiOnly = false, onAarti }: MandirBellProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const pillRef = useRef<HTMLButtonElement | null>(null);
  const joinRef = useRef<() => void>(() => {});
  const [lengthMs, setLengthMs] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [stopped, setStopped] = useState<number | null>(null);
  const isGu = language === "gu";

  const start = realPace && lengthMs > 0 ? aartiStart(nowMs, lengthMs) : null;
  const wanted = start !== null && stopped !== start;

  const nowRef = useRef(nowMs);
  const onAartiRef = useRef(onAarti);
  useEffect(() => {
    nowRef.current = nowMs;
    onAartiRef.current = onAarti;
  });

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !wanted || start === null) return;
    const join = (e?: Event) => {
      if (!audio.paused || (e && pillRef.current?.contains(e.target as Node))) return; // the button does its own
      audio.currentTime = Math.max(0, (nowRef.current - start) / 1000);
      audio.play().then(
        () => onAartiRef.current(),
        () => {} // the browser wants a touch first: the listeners below try again
      );
    };
    joinRef.current = () => join();
    join();
    window.addEventListener("pointerup", join);
    window.addEventListener("keydown", join);
    return () => {
      window.removeEventListener("pointerup", join);
      window.removeEventListener("keydown", join);
      audio.pause();
    };
  }, [wanted, start]);

  // Read here as well: the file can be ready before the page listens for it
  const measure = (audio: HTMLAudioElement | null) => {
    if (audio && Number.isFinite(audio.duration)) setLengthMs(audio.duration * 1000);
  };
  useEffect(() => {
    const id = setTimeout(() => measure(audioRef.current), 0);
    return () => clearTimeout(id);
  }, []);

  const doors = mandirDoors(nowMs);
  const pill = "pointer-events-auto inline-flex items-center gap-1.5 self-start rounded-full px-3.5 py-2 text-xs font-extrabold shadow-xl";
  return (
    <>
      <audio
        ref={audioRef}
        src={AARTI_FILE}
        preload="metadata"
        onLoadedMetadata={(e) => measure(e.currentTarget)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      {wanted ? (
        <button
          type="button"
          ref={pillRef}
          onClick={() => (playing ? setStopped(start) : joinRef.current())}
          aria-label={playing ? (isGu ? "આરતી બંધ કરો" : "Stop Aarti") : isGu ? "આરતી સાંભળો" : "Play Aarti"}
          className={`${pill} cursor-pointer bg-orange-600 text-white hover:bg-orange-500`}
        >
          <Volume2 className={`h-3.5 w-3.5 ${playing ? "animate-pulse" : ""}`} />
          {isGu ? "આરતી" : "Aarti"}
          {playing && <X className="h-3.5 w-3.5" />}
        </button>
      ) : (
        !aartiOnly &&
        doors.opensAtMs !== null && (
          <span className={`${pill} bg-stone-950/82 text-amber-100`}>
            <DoorClosed className="h-3.5 w-3.5 text-amber-400" />
            {isGu ? `મંદિર ${formatInstant(doors.opensAtMs, "gu")} વાગ્યે ખુલશે` : `Mandir opens ${formatInstant(doors.opensAtMs, "en")}`}
          </span>
        )
      )}
    </>
  );
}
