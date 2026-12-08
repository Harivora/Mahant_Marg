import { NextRequest, NextResponse } from "next/server";

interface CachedAudio {
  audioBase64: string;
  mimeType: string;
  createdAt: number;
}

const ttsCache = new Map<string, CachedAudio>();
const MAX_CACHE_ENTRIES = 120;

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      text?: string;
      language?: "en" | "gu";
    };

    const rawText = (body.text || "").replace(/\s+/g, " ").trim();
    if (!rawText) {
      return NextResponse.json({ ok: false, error: "Empty narration text." }, { status: 400 });
    }

    const apiKey = process.env.SARVAM_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json({
        ok: false,
        fallback: "browser-speech",
        message: "SARVAM_API_KEY is not configured in environment variables yet.",
      });
    }

    const lang = body.language === "gu" ? "gu" : "en";
    const languageCode = lang === "gu" ? "gu-IN" : "en-IN";
    const model = process.env.SARVAM_TTS_MODEL?.trim() || "bulbul:v3";
    const speaker =
      lang === "gu"
        ? process.env.SARVAM_TTS_SPEAKER_GU?.trim() || "ratan"
        : process.env.SARVAM_TTS_SPEAKER_EN?.trim() || "ratan";

    const clipped = rawText.slice(0, 2400);
    const cacheKey = `${model}:${languageCode}:${speaker}:${clipped}`;
    const cached = ttsCache.get(cacheKey);
    if (cached) {
      return NextResponse.json({
        ok: true,
        provider: "sarvam",
        cached: true,
        mimeType: cached.mimeType,
        audioBase64: cached.audioBase64,
      });
    }

    const payload: Record<string, unknown> = {
      text: clipped,
      language_code: languageCode,
      model,
      speaker,
      pace: 0.94,
      output_audio_codec: "mp3",
      enable_preprocessing: true,
    };

    const upstream = await fetch("https://api.sarvam.ai/text-to-speech", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-subscription-key": apiKey,
      },
      body: JSON.stringify(payload),
    });

    if (!upstream.ok) {
      const errText = await upstream.text();
      return NextResponse.json({
        ok: false,
        fallback: "browser-speech",
        message: `Sarvam API returned ${upstream.status}: ${errText.slice(0, 200)}`,
      });
    }

    const data = (await upstream.json()) as { audios?: string[]; request_id?: string };
    const audioBase64 = data.audios?.[0];
    if (!audioBase64) {
      return NextResponse.json({
        ok: false,
        fallback: "browser-speech",
        message: "Sarvam API returned no audio frames.",
      });
    }

    if (ttsCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = ttsCache.keys().next().value;
      if (oldestKey) ttsCache.delete(oldestKey);
    }
    ttsCache.set(cacheKey, {
      audioBase64,
      mimeType: "audio/mpeg",
      createdAt: Date.now(),
    });

    return NextResponse.json({
      ok: true,
      provider: "sarvam",
      requestId: data.request_id,
      mimeType: "audio/mpeg",
      audioBase64,
    });
  } catch (err) {
    return NextResponse.json({
      ok: false,
      fallback: "browser-speech",
      message: err instanceof Error ? err.message : "TTS error",
    });
  }
}
