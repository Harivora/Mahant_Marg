import { NextRequest, NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { loadDataset, saveDataset } from "@/lib/store";
import type { UtsavConfig, UtsavDay } from "@/types/utsav";

export async function POST(request: NextRequest) {
  const session = await getCurrentSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ ok: false, error: "Admin access required." }, { status: 403 });
  }

  try {
    const body = (await request.json()) as {
      type: "upsert-day" | "delete-day" | "update-config";
      day?: UtsavDay;
      dayId?: string;
      config?: UtsavConfig;
    };

    const current = await loadDataset();

    if (body.type === "update-config" && body.config) {
      const next = { ...current, config: body.config };
      const saved = await saveDataset(next);
      return NextResponse.json({ ok: true, ...saved });
    }

    if (body.type === "delete-day" && body.dayId) {
      const nextDays = current.days.filter((d) => d.id !== body.dayId);
      const saved = await saveDataset({ ...current, days: nextDays });
      return NextResponse.json({ ok: true, ...saved });
    }

    if (body.type === "upsert-day" && body.day) {
      const incoming = body.day;
      let nextDays = current.days.map((d) => {
        if (incoming.isFeaturedToday && d.id !== incoming.id) {
          return { ...d, isFeaturedToday: false };
        }
        return d;
      });

      const exists = nextDays.some((d) => d.id === incoming.id);
      if (exists) {
        nextDays = nextDays.map((d) => (d.id === incoming.id ? incoming : d));
      } else {
        nextDays.push(incoming);
      }
      nextDays.sort((a, b) => a.dayNumber - b.dayNumber);

      const saved = await saveDataset({ ...current, days: nextDays });
      return NextResponse.json({ ok: true, ...saved });
    }

    return NextResponse.json({ ok: false, error: "Unsupported operation." }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to update." },
      { status: 500 }
    );
  }
}
