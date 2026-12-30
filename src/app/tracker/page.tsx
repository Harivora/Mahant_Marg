"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Copy, Crosshair, LogOut, MapPin, Play, Share2, Square, Trash2 } from "lucide-react";
import type { CampusVenue, UserRole, UtsavDataset } from "@/types/utsav";
import { PortalAuthGate } from "@/components/PortalAuthGate";
import { OFF_PATH_VENUE } from "@/lib/gps";

const SEND_EVERY_MS = 2000;

type Anchor = { venueId: string; lat: number; lng: number };
type WakeLock = { release: () => Promise<void> };

/**
 * Golf-car tracker. The phone link (/tracker#key) starts sharing by itself, with no passcode; the
 * phone only has to allow location once. It then sends its GPS every two seconds and the map follows.
 * Admins sign in here to get that link, to calibrate, and to choose who sees the position.
 */
export default function TrackerPage() {
  const [session, setSession] = useState<{ role: UserRole; name: string } | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  /** The key from the phone link; with it nobody is asked to sign in */
  const [linkKey, setLinkKey] = useState<string | null>(null);
  const linkKeyRef = useRef<string | null>(null);
  /** The key an admin may hand out */
  const [shareKey, setShareKey] = useState("");
  const [copied, setCopied] = useState(false);
  const [venues, setVenues] = useState<CampusVenue[]>([]);
  const [anchors, setAnchors] = useState<Anchor[]>([]);
  const [gpsPublic, setGpsPublic] = useState<"exact" | "venue">("exact");
  const [running, setRunning] = useState(false);
  const [fix, setFix] = useState<GeolocationPosition | null>(null);
  const [lastSent, setLastSent] = useState<number | null>(null);
  const [error, setError] = useState("");
  // Set by the one-second timer below, never during render (the page is pre-built)
  const [now, setNow] = useState(0);

  const watchRef = useRef<number | null>(null);
  const wakeRef = useRef<WakeLock | null>(null);
  const latestRef = useRef<GeolocationPosition | null>(null);
  const sendingRef = useRef(false);

  useEffect(() => {
    if (!session) return;
    let off = false;
    fetch("/api/timeline?fresh=1")
      .then((r) => r.json())
      .then((json: { dataset: UtsavDataset }) => {
        if (off) return;
        setVenues(json.dataset.venues);
        setAnchors(json.dataset.config.gpsAnchors ?? []);
        setGpsPublic(json.dataset.config.gpsPublic ?? "exact");
      })
      .catch(() => setError("Could not load the stops."));
    return () => {
      off = true;
    };
  }, [session]);

  const signedInAs = session?.role;
  useEffect(() => {
    const key = window.location.hash.slice(1);
    fetch("/api/auth")
      .then((r) => r.json())
      .then((d: { authenticated: boolean; session: { role: UserRole; name: string } | null; trackerKey?: string }) => {
        if (d.authenticated && d.session && !key) setSession(d.session);
        if (d.trackerKey) setShareKey(d.trackerKey);
      })
      .catch(() => {})
      .finally(() => setAuthChecked(true));
  }, [signedInAs]);


  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const send = useCallback(async () => {
    const p = latestRef.current;
    if (!p || sendingRef.current) return;
    sendingRef.current = true;
    try {
      const res = await fetch("/api/location", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(linkKeyRef.current ? { "x-tracker-key": linkKeyRef.current } : {}) },
        body: JSON.stringify({
          lat: p.coords.latitude,
          lng: p.coords.longitude,
          accuracy: p.coords.accuracy,
          takenAt: p.timestamp,
        }),
      });
      if (res.status === 401 && linkKeyRef.current) {
        setError("This link is old. Ask the admin for a new one.");
        return;
      }
      if (res.status === 401) {
        setError("Signed out. Please sign in again.");
        setSession(null);
        return;
      }
      if (!res.ok) throw new Error();
      setLastSent(Date.now());
      setError("");
    } catch {
      setError("No internet. Still trying…");
    } finally {
      sendingRef.current = false;
    }
  }, []);

  // Send on a steady beat, even when the phone reports the same spot
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => void send(), SEND_EVERY_MS);
    return () => clearInterval(id);
  }, [running, send]);

  const keepAwake = async () => {
    try {
      const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<WakeLock> } };
      wakeRef.current = (await nav.wakeLock?.request("screen")) ?? null;
    } catch {
      // Not supported: the screen must be kept on by hand
    }
  };

  // The screen lock is dropped when the page is hidden; take it again on return
  useEffect(() => {
    const onVisible = () => {
      if (running && document.visibilityState === "visible") void keepAwake();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [running]);

  const start = () => {
    if (!("geolocation" in navigator)) {
      setError("This phone or browser has no GPS access.");
      return;
    }
    setError("");
    if (watchRef.current !== null) navigator.geolocation.clearWatch(watchRef.current);
    watchRef.current = navigator.geolocation.watchPosition(
      (p) => {
        const first = latestRef.current === null;
        latestRef.current = p;
        setFix(p);
        if (first) void send();
      },
      (e) =>
        setError(
          e.code === e.PERMISSION_DENIED
            ? "Location permission is off. Allow location for this site in the browser settings."
            : "Waiting for GPS… go outside or near a window."
        ),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 }
    );
    void keepAwake();
    setRunning(true);
  };

  // Opened from the phone link: start at once
  const startRef = useRef(start);
  useEffect(() => {
    startRef.current = start;
  });
  useEffect(() => {
    const id = setTimeout(() => {
      const key = window.location.hash.slice(1);
      if (!key) return;
      linkKeyRef.current = key;
      setLinkKey(key);
      startRef.current();
    }, 0);
    return () => clearTimeout(id);
  }, []);

  const stop = async () => {
    if (watchRef.current !== null) navigator.geolocation.clearWatch(watchRef.current);
    watchRef.current = null;
    await wakeRef.current?.release().catch(() => {});
    wakeRef.current = null;
    setRunning(false);
  };

  useEffect(
    () => () => {
      if (watchRef.current !== null) navigator.geolocation.clearWatch(watchRef.current);
      void wakeRef.current?.release().catch(() => {});
    },
    []
  );

  const adminPut = async (body: object) => {
    const res = await fetch("/api/location", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = (await res.json()) as { ok?: boolean; error?: string; gpsAnchors?: Anchor[]; gpsPublic?: "exact" | "venue" };
    if (!res.ok || !json.ok) {
      setError(json.error || "Could not save.");
      return;
    }
    if (json.gpsAnchors) setAnchors(json.gpsAnchors);
    if (json.gpsPublic) setGpsPublic(json.gpsPublic);
  };

  const markHere = (venueId: string) => {
    const p = latestRef.current;
    if (!p) return setError("Press Start and wait for GPS first.");
    if (p.coords.accuracy > 20) return setError(`GPS is ±${Math.round(p.coords.accuracy)} m. Wait until it is under 20 m.`);
    void adminPut({ action: "anchor", venueId, lat: p.coords.latitude, lng: p.coords.longitude });
  };

  const logout = async () => {
    await stop();
    await fetch("/api/auth", { method: "DELETE" });
    setSession(null);
  };

  if (!authChecked && !linkKey) return <div className="min-h-dvh bg-slate-950" />;
  if (!session && !linkKey) return <PortalAuthGate role="volunteer" onSuccess={setSession} />;

  const isAdmin = !linkKey && session?.role === "admin";
  const phoneLink = shareKey ? `${window.location.origin}/tracker#${shareKey}` : "";
  const shareLink = async () => {
    try {
      if (navigator.share) return await navigator.share({ url: phoneLink });
      await navigator.clipboard.writeText(phoneLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // closed without choosing
    }
  };
  const accuracy = fix ? Math.round(fix.coords.accuracy) : null;
  const sentAgo = lastSent ? Math.max(0, Math.round((now - lastSent) / 1000)) : null;
  const live = running && sentAgo !== null && sentAgo < 10;

  return (
    <main className="min-h-dvh bg-slate-950 px-4 pb-10 pt-[max(1rem,env(safe-area-inset-top))] text-amber-50">
      <div className="mx-auto max-w-md space-y-4">
        <div className="flex items-center justify-between">
          <Link href="/" className="inline-flex h-10 items-center gap-1.5 text-sm font-semibold text-amber-300">
            <ArrowLeft className="h-4 w-4" /> Map
          </Link>
          {!linkKey && (
            <button type="button" onClick={() => void logout()} className="inline-flex h-10 items-center gap-1.5 text-sm text-slate-300">
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          )}
        </div>

        <section className="space-y-4 rounded-3xl border border-amber-400/30 bg-slate-900 p-5 text-center">
          <h1 className="text-xl font-extrabold">Golf car tracker</h1>
          <div
            className={`mx-auto flex h-28 w-28 items-center justify-center rounded-full border-4 ${
              live ? "border-emerald-400 bg-emerald-500/15" : running ? "border-amber-400 bg-amber-500/10" : "border-slate-600"
            }`}
          >
            <Crosshair className={`h-12 w-12 ${live ? "text-emerald-300" : "text-slate-400"}`} />
          </div>
          <div className="text-sm text-slate-300">
            {!running
              ? "Not sharing"
              : live
              ? `Live · ±${accuracy ?? "?"} m · sent ${sentAgo}s ago`
              : fix
              ? `GPS ±${accuracy} m · connecting…`
              : "Finding GPS…"}
          </div>
          {error && <div className="rounded-xl bg-rose-500/15 px-3 py-2 text-sm text-rose-200">{error}</div>}
          {running ? (
            <button
              type="button"
              onClick={() => void stop()}
              className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-rose-600 text-base font-extrabold text-white"
            >
              <Square className="h-5 w-5" /> Stop
            </button>
          ) : (
            <button
              type="button"
              onClick={start}
              className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 text-base font-extrabold text-stone-950"
            >
              <Play className="h-5 w-5" /> Start sharing
            </button>
          )}
          <p className="text-xs text-slate-400">Keep this page open and the screen on while the car is moving.</p>
        </section>

        {isAdmin && (
          <>
            {phoneLink && (
              <section className="space-y-3 rounded-3xl border border-amber-400/20 bg-slate-900 p-5">
                <div>
                  <h2 className="font-extrabold">Phone link</h2>
                  <p className="text-xs text-slate-400">
                    Send this to the phone in the golf car. Opening it starts tracking, with no passcode. Share it only with that person.
                  </p>
                </div>
                <div className="break-all rounded-xl bg-slate-950 px-3 py-2 text-xs text-slate-300">{phoneLink}</div>
                <button
                  type="button"
                  onClick={() => void shareLink()}
                  className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-amber-500 text-sm font-extrabold text-stone-950"
                >
                  {copied ? <Check className="h-4 w-4" /> : typeof navigator.share === "function" ? <Share2 className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied ? "Copied" : "Send link"}
                </button>
              </section>
            )}
            <section className="space-y-3 rounded-3xl border border-amber-400/20 bg-slate-900 p-5">
              <h2 className="font-extrabold">Who sees the exact spot</h2>
              <div className="grid grid-cols-2 gap-2">
                {(["venue", "exact"] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => void adminPut({ action: "visibility", gpsPublic: v })}
                    className={`min-h-12 rounded-xl border px-2 text-sm font-bold ${
                      gpsPublic === v ? "border-amber-300 bg-amber-500 text-stone-950" : "border-slate-700 bg-slate-950"
                    }`}
                  >
                    {v === "venue" ? "Staff only (public: stop name)" : "Everyone"}
                  </button>
                ))}
              </div>
            </section>

            <section className="space-y-3 rounded-3xl border border-amber-400/20 bg-slate-900 p-5">
              <div>
                <h2 className="font-extrabold">Calibrate</h2>
                <p className="text-xs text-slate-400">
                  Stand on the path at a stop, wait for GPS under 20 m, then tap that stop. Do at least 3 stops spread
                  around the campus; all 7 is best.
                </p>
              </div>
              <ul className="space-y-2">
                {venues.filter((v) => v.id !== OFF_PATH_VENUE).map((v) => {
                  const done = anchors.some((a) => a.venueId === v.id);
                  return (
                    <li key={v.id} className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => markHere(v.id)}
                        className={`flex min-h-12 flex-1 items-center gap-2 rounded-xl border px-3 text-left text-sm font-semibold ${
                          done ? "border-emerald-400/50 bg-emerald-500/10" : "border-slate-700 bg-slate-950"
                        }`}
                      >
                        {done ? <Check className="h-4 w-4 text-emerald-300" /> : <MapPin className="h-4 w-4 text-amber-400" />}
                        {v.shortEn}
                      </button>
                      {done && (
                        <button
                          type="button"
                          onClick={() => void adminPut({ action: "remove-anchor", venueId: v.id })}
                          aria-label={`Remove ${v.shortEn}`}
                          className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-700 text-slate-300"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
              <button
                type="button"
                onClick={() => void adminPut({ action: "stop" })}
                className="min-h-12 w-full rounded-xl border border-slate-700 text-sm font-semibold text-slate-300"
              >
                Clear live position now
              </button>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
