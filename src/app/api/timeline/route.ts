import { NextRequest, NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { createInitialDataset } from "@/lib/seed-data";
import { getStorageInfo, loadDataset, saveDataset } from "@/lib/store";
import type { UtsavDataset } from "@/types/utsav";

export async function GET(request: NextRequest) {
  const includeDrafts = request.nextUrl.searchParams.get("includeDrafts") === "1";
  const fresh = request.nextUrl.searchParams.get("fresh") === "1";

  let allowDrafts = false;
  if (includeDrafts) {
    const session = await getCurrentSession();
    allowDrafts = session?.role === "admin" || session?.role === "volunteer";
  }

  const dataset = await loadDataset();
  const storage = await getStorageInfo();

  const payload: UtsavDataset = allowDrafts
    ? dataset
    : {
        ...dataset,
        days: dataset.days.filter((d) => d.published),
      };

  const headers: HeadersInit = fresh || allowDrafts
    ? { "Cache-Control": "no-store" }
    : { "Cache-Control": "public, s-maxage=10, stale-while-revalidate=30" };

  return NextResponse.json(
    {
      dataset: payload,
      storage,
      sarvamConfigured: Boolean(process.env.SARVAM_API_KEY),
    },
    { headers }
  );
}

export async function PUT(request: NextRequest) {
  const session = await getCurrentSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ ok: false, error: "Admin login required." }, { status: 403 });
  }

  try {
    const body = (await request.json()) as {
      action?: "replace" | "reset-seed";
      dataset?: UtsavDataset;
    };

    if (body.action === "reset-seed") {
      const seeded = createInitialDataset();
      const result = await saveDataset(seeded);
      return NextResponse.json({ ok: true, ...result });
    }

    if (!body.dataset || !Array.isArray(body.dataset.days) || !Array.isArray(body.dataset.venues)) {
      return NextResponse.json({ ok: false, error: "Invalid dataset payload." }, { status: 400 });
    }

    const result = await saveDataset(body.dataset);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Save failed." },
      { status: 500 }
    );
  }
}
