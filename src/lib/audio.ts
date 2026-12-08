let sharedCtx: AudioContext | null = null;
let currentVoiceAudio: HTMLAudioElement | null = null;
let activeSpeakToken = 0;

const clientAudioCache = new Map<string, { audioBase64: string; mimeType: string }>();

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedCtx) {
    sharedCtx = new Ctor();
  }
  return sharedCtx;
}

export async function unlockAudioContext(): Promise<boolean> {
  const ctx = getAudioContext();
  if (!ctx) return false;
  if (ctx.state === "suspended") {
    try {
      await ctx.resume();
    } catch {
      return false;
    }
  }
  return ctx.state === "running";
}

function playSingleBrassBell(ctx: AudioContext, startTime: number, baseFreq = 784, gainPeak = 0.2) {
  const partials = [
    { ratio: 1, amp: 1.0, decay: 1.35 },
    { ratio: 2.0, amp: 0.42, decay: 0.95 },
    { ratio: 2.98, amp: 0.2, decay: 0.65 },
  ];

  partials.forEach((p) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(baseFreq * p.ratio, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(gainPeak * p.amp, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + p.decay);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + p.decay + 0.04);
  });
}

/** Rings three auspicious brass bells when the journey starts */
export async function playOpeningThreeBells(enabled: boolean): Promise<void> {
  if (!enabled) return;
  const ok = await unlockAudioContext();
  const ctx = getAudioContext();
  if (!ok || !ctx) return;

  const now = ctx.currentTime + 0.04;
  playSingleBrassBell(ctx, now, 784, 0.2);
  playSingleBrassBell(ctx, now + 0.52, 784, 0.2);
  playSingleBrassBell(ctx, now + 1.04, 987.77, 0.22);
}

/** Gentle double arrival bell when the heritage train halts at a station */
export async function playArrivalBell(enabled: boolean): Promise<void> {
  if (!enabled) return;
  const ok = await unlockAudioContext();
  const ctx = getAudioContext();
  if (!ok || !ctx) return;

  const now = ctx.currentTime + 0.02;
  playSingleBrassBell(ctx, now, 880, 0.14);
  playSingleBrassBell(ctx, now + 0.26, 1174.66, 0.13);
}

/** Soft warm steam-whistle chord when departing */
export async function playDepartureWhistle(enabled: boolean): Promise<void> {
  if (!enabled) return;
  const ok = await unlockAudioContext();
  const ctx = getAudioContext();
  if (!ok || !ctx) return;

  const now = ctx.currentTime + 0.02;
  const notes = [440, 554.37, 659.25];
  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.04 / (idx + 1), now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.55);
  });
}

export function stopVoiceNarration(): void {
  activeSpeakToken += 1;
  if (currentVoiceAudio) {
    currentVoiceAudio.onended = null;
    currentVoiceAudio.onerror = null;
    currentVoiceAudio.pause();
    currentVoiceAudio.src = "";
    currentVoiceAudio = null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

async function fetchSarvamAudio(
  text: string,
  language: "en" | "gu"
): Promise<{ audioBase64: string; mimeType: string } | null> {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return null;
  const key = `${language}:${clean}`;
  const cached = clientAudioCache.get(key);
  if (cached) return cached;

  try {
    const res = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: clean, language }),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      audioBase64?: string;
      mimeType?: string;
    };
    if (data.ok && data.audioBase64) {
      const entry = {
        audioBase64: data.audioBase64,
        mimeType: data.mimeType || "audio/mpeg",
      };
      clientAudioCache.set(key, entry);
      return entry;
    }
  } catch {
    // Fall back below
  }
  return null;
}

/** Prefetch next stop audio silently while train is moving */
export function prefetchSarvamNarration(text: string, language: "en" | "gu"): void {
  void fetchSarvamAudio(text, language);
}

export async function speakWithSarvamOrFallback(options: {
  text: string;
  language: "en" | "gu";
  onStart?: (provider: "sarvam" | "browser") => void;
  onEnd?: () => void;
}): Promise<"sarvam" | "browser" | "error"> {
  stopVoiceNarration();
  const myToken = activeSpeakToken;
  const clean = options.text.replace(/\s+/g, " ").trim();
  if (!clean) {
    options.onEnd?.();
    return "error";
  }

  const sarvam = await fetchSarvamAudio(clean, options.language);
  if (myToken !== activeSpeakToken) return "error";

  if (sarvam) {
    try {
      const audio = new Audio(`data:${sarvam.mimeType};base64,${sarvam.audioBase64}`);
      currentVoiceAudio = audio;
      audio.onended = () => {
        if (currentVoiceAudio === audio) currentVoiceAudio = null;
        if (myToken === activeSpeakToken) options.onEnd?.();
      };
      audio.onerror = () => {
        if (currentVoiceAudio === audio) currentVoiceAudio = null;
        if (myToken === activeSpeakToken) options.onEnd?.();
      };
      options.onStart?.("sarvam");
      await audio.play();
      return "sarvam";
    } catch {
      // If autoplay was blocked or decoding failed, try browser fallback or end cleanly
    }
  }

  if (myToken !== activeSpeakToken) return "error";

  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    const utter = new SpeechSynthesisUtterance(clean);
    utter.lang = options.language === "gu" ? "gu-IN" : "en-IN";
    const voices = window.speechSynthesis.getVoices();
    const matched =
      voices.find((v) =>
        v.lang.toLowerCase().startsWith(options.language === "gu" ? "gu" : "en-in")
      ) ||
      voices.find((v) =>
        v.lang.toLowerCase().startsWith(options.language === "gu" ? "gu" : "en")
      );
    if (matched) utter.voice = matched;
    utter.rate = 0.96;
    utter.onend = () => {
      if (myToken === activeSpeakToken) options.onEnd?.();
    };
    utter.onerror = () => {
      if (myToken === activeSpeakToken) options.onEnd?.();
    };
    options.onStart?.("browser");
    window.speechSynthesis.speak(utter);
    return "browser";
  }

  options.onEnd?.();
  return "error";
}
