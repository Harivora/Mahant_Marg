import { NextRequest, NextResponse } from "next/server";
import { getCurrentSession, isTrackerKey } from "@/lib/auth";
import { GPS_STALE_MS, isValidFix, venueAt, type LiveGps } from "@/lib/gps";
import { clearFix, readFix, saveFix } from "@/lib/locationStore";
import { loadDataset, saveDataset } from "@/lib/store";
import type { UtsavConfig } from "@/types/utsav";

const noStore = { "Cache-Control": "no-store" };

/**
 * Where Swamishri's golf car is. Signed-in admins and volunteers (and the LED wall when it is
 * signed in) always get the exact position. So does the public, unless an admin limits it to the stop
 * the car is at.
 */
export async function GET() {
  const [fix, session, dataset] = await Promise.all([readFix(), getCurrentSession(), loadDataset()]);
  const ageMs = fix ? Math.max(0, Date.now() - fix.receivedAt) : Infinity;
  let body: LiveGps;
  if (!fix || ageMs > GPS_STALE_MS) {
    body = { mode: "off" };
  } else if (session || (dataset.config.gpsPublic ?? "exact") === "exact") {
    body = { mode: "exact", lat: fix.lat, lng: fix.lng, accuracy: fix.accuracy, ageMs };
  } else {
    body = { mode: "venue", venueId: venueAt(fix, dataset.config.gpsAnchors ?? []), ageMs };
  }
  return NextResponse.json(body, { headers: noStore });
}

/** The tracker phone sends a fix here: with the key of its link, or signed in as volunteer or admin. */
export async function POST(request: NextRequest) {
  const byLink = isTrackerKey(request.headers.get("x-tracker-key"));
  const session = byLink ? null : await getCurrentSession();
  if (!byLink && !session) {
    return NextResponse.json({ ok: false, error: "Login required." }, { status: 401, headers: noStore });
  }
  let fix: unknown;
  try {
    fix = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Malformed request." }, { status: 400, headers: noStore });
  }
  if (!isValidFix(fix)) {
    return NextResponse.json({ ok: false, error: "Invalid position." }, { status: 400, headers: noStore });
  }
  try {
    await saveFix({
      lat: fix.lat,
      lng: fix.lng,
      accuracy: Math.min(fix.accuracy, 9999),
      takenAt: fix.takenAt,
      receivedAt: Date.now(),
      by: session?.name ?? "Tracker link",
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not save the position." }, { status: 503, headers: noStore });
  }
  return NextResponse.json({ ok: true }, { headers: noStore });
}

/**
 * Admin settings for live tracking:
 *  - { action: "anchor", venueId, lat, lng }  records the GPS at a stop (calibration)
 *  - { action: "remove-anchor", venueId }
 *  - { action: "visibility", gpsPublic: "exact" | "venue" }
 *  - { action: "stop" }  clears the live position at once
 */
export async function PUT(request: NextRequest) {
  const session = await getCurrentSession();
  if (session?.role !== "admin") {
    return NextResponse.json({ ok: false, error: "Admin login required." }, { status: 403, headers: noStore });
  }
  let body: { action?: string; venueId?: string; lat?: number; lng?: number; gpsPublic?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Malformed request." }, { status: 400, headers: noStore });
  }

  if (body.action === "stop") {
    await clearFix();
    return NextResponse.json({ ok: true }, { headers: noStore });
  }

  const dataset = await loadDataset();
  const config: UtsavConfig = { ...dataset.config };
  const anchors = (config.gpsAnchors ?? []).filter((a) => a.venueId !== body.venueId);

  if (body.action === "anchor") {
    const known = dataset.venues.some((v) => v.id === body.venueId);
    if (!known || !isValidFix({ lat: body.lat, lng: body.lng, accuracy: 0, takenAt: 0 })) {
      return NextResponse.json({ ok: false, error: "Unknown stop or invalid position." }, { status: 400, headers: noStore });
    }
    config.gpsAnchors = [...anchors, { venueId: body.venueId!, lat: body.lat!, lng: body.lng! }];
  } else if (body.action === "remove-anchor") {
    config.gpsAnchors = anchors;
  } else if (body.action === "visibility" && (body.gpsPublic === "exact" || body.gpsPublic === "venue")) {
    config.gpsPublic = body.gpsPublic;
  } else {
    return NextResponse.json({ ok: false, error: "Unknown action." }, { status: 400, headers: noStore });
  }

  const saved = await saveDataset({ ...dataset, config });
  return NextResponse.json(
    { ok: true, gpsAnchors: saved.dataset.config.gpsAnchors ?? [], gpsPublic: saved.dataset.config.gpsPublic ?? "exact" },
    { headers: noStore }
  );
}
