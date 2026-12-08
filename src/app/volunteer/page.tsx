"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  ImagePlus,
  LogOut,
  Save,
  Trash2,
  Users,
} from "lucide-react";
import type { SessionPhoto, SessionStatus, UserRole, UtsavDataset } from "@/types/utsav";
import { PortalAuthGate } from "@/components/PortalAuthGate";

function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 960;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas unavailable"));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function VolunteerPortalPage() {
  const [session, setSession] = useState<{ role: UserRole; name: string } | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [dataset, setDataset] = useState<UtsavDataset | null>(null);
  const [storageInfo, setStorageInfo] = useState<{ backend: string; persistent: boolean } | null>(
    null
  );

  const [selectedDayId, setSelectedDayId] = useState<string>("day-1");
  const [selectedSessionId, setSelectedSessionId] = useState<string>("");

  const [status, setStatus] = useState<SessionStatus>("completed");
  const [lessonsEnText, setLessonsEnText] = useState("");
  const [lessonsGuText, setLessonsGuText] = useState("");
  const [sourcesEnText, setSourcesEnText] = useState("");
  const [sourcesGuText, setSourcesGuText] = useState("");
  const [darshanNotesEn, setDarshanNotesEn] = useState("");
  const [darshanNotesGu, setDarshanNotesGu] = useState("");
  const [quoteEn, setQuoteEn] = useState("");
  const [quoteGu, setQuoteGu] = useState("");
  const [photos, setPhotos] = useState<SessionPhoto[]>([]);
  const [newPhotoUrl, setNewPhotoUrl] = useState("");
  const [newPhotoCapEn, setNewPhotoCapEn] = useState("");
  const [newPhotoCapGu, setNewPhotoCapGu] = useState("");

  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const hydrateSessionForm = useCallback((sess: UtsavDataset["days"][number]["sessions"][number] | null) => {
    if (!sess) return;
    setSelectedSessionId(sess.id);
    setStatus(sess.status);
    setLessonsEnText(sess.mainLessonsEn.join("\n"));
    setLessonsGuText(sess.mainLessonsGu.join("\n"));
    setSourcesEnText(sess.mainSourcesEn.join("\n"));
    setSourcesGuText(sess.mainSourcesGu.join("\n"));
    setDarshanNotesEn(sess.darshanNotesEn);
    setDarshanNotesGu(sess.darshanNotesGu);
    setQuoteEn(sess.quoteEn);
    setQuoteGu(sess.quoteGu);
    setPhotos(sess.photos || []);
  }, []);

  const loadAll = useCallback(async () => {
    const res = await fetch("/api/timeline?includeDrafts=1&fresh=1");
    if (!res.ok) return;
    const json = (await res.json()) as {
      dataset: UtsavDataset;
      storage: { backend: string; persistent: boolean };
    };
    setDataset(json.dataset);
    setStorageInfo(json.storage);
    const ordered = [...json.dataset.days].sort((a, b) => a.dayNumber - b.dayNumber);
    const day = ordered[0] || null;
    if (day) {
      setSelectedDayId(day.id);
      hydrateSessionForm(day.sessions[0] || null);
    }
  }, [hydrateSessionForm]);

  useEffect(() => {
    fetch("/api/auth")
      .then((r) => r.json())
      .then((d: { authenticated: boolean; session: { role: UserRole; name: string } | null }) => {
        if (d.authenticated && d.session) {
          setSession(d.session);
          void loadAll();
        }
      })
      .finally(() => setAuthChecked(true));
  }, [loadAll]);

  const selectedDay = useMemo(
    () => dataset?.days.find((d) => d.id === selectedDayId) || dataset?.days[0] || null,
    [dataset, selectedDayId]
  );

  const currentSession = useMemo(
    () =>
      selectedDay?.sessions.find((s) => s.id === selectedSessionId) ||
      selectedDay?.sessions[0] ||
      null,
    [selectedDay, selectedSessionId]
  );

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-slate-950 text-amber-200 flex items-center justify-center text-sm">
        Checking session...
      </div>
    );
  }

  if (!session) {
    return (
      <PortalAuthGate
        role="volunteer"
        onSuccess={(s) => {
          setSession(s);
          void loadAll();
        }}
      />
    );
  }

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setPhotos((prev) => [
        ...prev,
        {
          url: dataUrl,
          captionEn: newPhotoCapEn || "Mandir Session Photo",
          captionGu: newPhotoCapGu || "મંદિર સત્ર ફોટો",
        },
      ]);
      setNewPhotoCapEn("");
      setNewPhotoCapGu("");
    } catch {
      setNotice({ type: "err", text: "Could not process selected image." });
    }
  };

  const handleAddPhotoUrl = () => {
    if (!newPhotoUrl.trim()) return;
    setPhotos((prev) => [
      ...prev,
      {
        url: newPhotoUrl.trim(),
        captionEn: newPhotoCapEn || "Session Highlight",
        captionGu: newPhotoCapGu || "સત્ર ઝલક",
      },
    ]);
    setNewPhotoUrl("");
    setNewPhotoCapEn("");
    setNewPhotoCapGu("");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDay || !currentSession) return;
    setSaving(true);
    setNotice(null);

    const splitLines = (txt: string) =>
      txt
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean);

    try {
      const res = await fetch("/api/volunteer/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dayId: selectedDay.id,
          sessionId: currentSession.id,
          status,
          mainLessonsEn: splitLines(lessonsEnText),
          mainLessonsGu: splitLines(lessonsGuText),
          mainSourcesEn: splitLines(sourcesEnText),
          mainSourcesGu: splitLines(sourcesGuText),
          darshanNotesEn,
          darshanNotesGu,
          quoteEn,
          quoteGu,
          photos,
          volunteerName: session.name,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        dataset?: UtsavDataset;
        persistent?: boolean;
        backend?: string;
      };
      if (!res.ok || !json.ok) {
        setNotice({ type: "err", text: json.error || "Save failed." });
        return;
      }
      if (json.dataset) setDataset(json.dataset);
      if (json.backend) setStorageInfo({ backend: json.backend, persistent: Boolean(json.persistent) });
      setNotice({
        type: "ok",
        text: "Saved! Post-session lessons, sources & notes are now live on the 2D Train Map.",
      });
    } catch {
      setNotice({ type: "err", text: "Network error while saving." });
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth", { method: "DELETE" });
    setSession(null);
  };

  const venueMap = new Map((dataset?.venues || []).map((v) => [v.id, v]));

  return (
    <div className="min-h-screen bg-slate-950 text-amber-50">
      <header className="border-b border-amber-400/20 bg-slate-900/80 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-500 text-stone-950 flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-extrabold">Volunteer Seva Reporting Portal</h1>
            <p className="text-xs text-slate-300">
              Signed in as <strong className="text-emerald-300">{session.name}</strong> ({session.role})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/30 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-slate-800"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            View Live Train Map
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800"
          >
            <LogOut className="w-3.5 h-3.5" />
            Logout
          </button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto p-4 sm:p-6 space-y-5">
        {storageInfo && !storageInfo.persistent && (
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-2.5 text-xs text-amber-100">
            Running in temporary memory mode ({storageInfo.backend}). Configure{" "}
            <code>UPSTASH_REDIS_REST_URL</code> + <code>UPSTASH_REDIS_REST_TOKEN</code> (free on
            Vercel) or AWS DB so volunteer edits persist across serverless restarts.
          </div>
        )}

        {/* Day & Multi-Venue Session Picker */}
        <section className="rounded-2xl border border-amber-400/25 bg-slate-900/75 p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-amber-300 mb-1.5">
              1. Select Utsav Day (31 Dec – 18 Jan)
            </label>
            <select
              value={selectedDay?.id || ""}
              onChange={(e) => {
                const nextDayId = e.target.value;
                setSelectedDayId(nextDayId);
                const nextDay = dataset?.days.find((d) => d.id === nextDayId);
                hydrateSessionForm(nextDay?.sessions[0] || null);
              }}
              className="w-full rounded-xl border border-amber-400/30 bg-slate-950 px-3 py-2.5 text-sm"
            >
              {(dataset?.days || [])
                .slice()
                .sort((a, b) => a.dayNumber - b.dayNumber)
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    Day {d.dayNumber} ({d.dateLabelEn}) — {d.titleEn}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-amber-300 mb-1.5">
              2. Select Venue Session inside Day
            </label>
            <select
              value={currentSession?.id || ""}
              onChange={(e) => {
                const sess = selectedDay?.sessions.find((s) => s.id === e.target.value) || null;
                hydrateSessionForm(sess);
              }}
              className="w-full rounded-xl border border-amber-400/30 bg-slate-950 px-3 py-2.5 text-sm"
            >
              {(selectedDay?.sessions || []).map((s, idx) => {
                const v = venueMap.get(s.venueId);
                return (
                  <option key={s.id} value={s.id}>
                    Stop {idx + 1}: {v?.shortEn || s.venueId} ({s.timeSlotEn}) — {s.eventNameEn}
                  </option>
                );
              })}
            </select>
          </div>
        </section>

        {/* Post-Session Reporting Form */}
        {currentSession && (
          <form
            onSubmit={handleSave}
            className="rounded-2xl border border-amber-400/25 bg-slate-900/75 p-4 sm:p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-base font-bold text-amber-200">{currentSession.eventNameEn}</h2>
                <p className="text-xs text-slate-400">
                  {venueMap.get(currentSession.venueId)?.nameEn} • {currentSession.timeSlotEn}
                </p>
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-300 mr-2">Session Status:</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as SessionStatus)}
                  className="rounded-xl border border-amber-400/30 bg-slate-950 px-3 py-1.5 text-xs font-bold"
                >
                  <option value="upcoming">Upcoming</option>
                  <option value="live">Live Now</option>
                  <option value="completed">Completed</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-emerald-300 mb-1">
                  Main Lessons / Takeaways (English — one per line)
                </label>
                <textarea
                  rows={4}
                  value={lessonsEnText}
                  onChange={(e) => setLessonsEnText(e.target.value)}
                  placeholder="Enter key takeaways from Mahant Swami Maharaj's ashirvad..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-emerald-300 mb-1">
                  મુખ્ય બોધપાઠ (Gujarati — એક લાઈનમાં એક)
                </label>
                <textarea
                  rows={4}
                  value={lessonsGuText}
                  onChange={(e) => setLessonsGuText(e.target.value)}
                  placeholder="સભામાંથી મળેલ મુખ્ય બોધપાઠ ગુજરાતીમાં લખો..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-amber-300 mb-1">
                  Main Sources / Prasangs / Scriptures (English — one per line)
                </label>
                <textarea
                  rows={3}
                  value={sourcesEnText}
                  onChange={(e) => setSourcesEnText(e.target.value)}
                  placeholder="e.g. Vachanamrut Gadhada I-71&#10;Swamini Vato 5/188"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-amber-300 mb-1">
                  મુખ્ય સંદર્ભો / પ્રસંગો (Gujarati — એક લાઈનમાં એક)
                </label>
                <textarea
                  rows={3}
                  value={sourcesGuText}
                  onChange={(e) => setSourcesGuText(e.target.value)}
                  placeholder="દા.ત. વચનામૃત ગઢડા પ્રથમ ૭૧"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Special Darshan Notes (English)
                </label>
                <textarea
                  rows={2}
                  value={darshanNotesEn}
                  onChange={(e) => setDarshanNotesEn(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  ખાસ દર્શન નોંધ (Gujarati)
                </label>
                <textarea
                  rows={2}
                  value={darshanNotesGu}
                  onChange={(e) => setDarshanNotesGu(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Session Quote (English)
                </label>
                <input
                  type="text"
                  value={quoteEn}
                  onChange={(e) => setQuoteEn(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  સુવાક્ય (Gujarati)
                </label>
                <input
                  type="text"
                  value={quoteGu}
                  onChange={(e) => setQuoteGu(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-sm"
                />
              </div>
            </div>

            {/* Photos Section */}
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-3">
              <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                <ImagePlus className="w-4 h-4" />
                Session Photos (Upload from Phone or Paste URL)
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={newPhotoCapEn}
                  onChange={(e) => setNewPhotoCapEn(e.target.value)}
                  placeholder="Photo caption (English)"
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={newPhotoCapGu}
                  onChange={(e) => setNewPhotoCapGu(e.target.value)}
                  placeholder="ફોટો કેપ્શન (Gujarati)"
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs"
                />
                <label className="flex items-center justify-center gap-1.5 rounded-lg bg-amber-500/20 border border-amber-400/40 px-3 py-2 text-xs font-bold text-amber-200 cursor-pointer hover:bg-amber-500/30">
                  <ImagePlus className="w-4 h-4" />
                  Upload Image
                  <input type="file" accept="image/*" onChange={handleUploadFile} className="hidden" />
                </label>
              </div>

              <div className="flex gap-2">
                <input
                  type="url"
                  value={newPhotoUrl}
                  onChange={(e) => setNewPhotoUrl(e.target.value)}
                  placeholder="Or paste official BAPS image URL (https://...)"
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={handleAddPhotoUrl}
                  className="rounded-lg bg-slate-800 px-3 py-2 text-xs font-semibold hover:bg-slate-700"
                >
                  Add URL
                </button>
              </div>

              {photos.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
                  {photos.map((p, idx) => (
                    <div key={idx} className="relative rounded-xl overflow-hidden border border-slate-700">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.url} alt={p.captionEn} className="w-full h-24 object-cover" />
                      <button
                        type="button"
                        onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                        className="absolute top-1.5 right-1.5 p-1 rounded-full bg-black/75 text-rose-300 hover:text-rose-200"
                        title="Remove photo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <div className="p-1.5 text-[10px] truncate bg-slate-900">{p.captionEn}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {notice && (
              <div
                className={`rounded-xl px-4 py-3 text-xs font-semibold flex items-center gap-2 ${
                  notice.type === "ok"
                    ? "bg-emerald-500/20 border border-emerald-400/40 text-emerald-200"
                    : "bg-rose-500/20 border border-rose-400/40 text-rose-200"
                }`}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{notice.text}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 px-6 py-3 text-sm font-extrabold text-stone-950 hover:brightness-105 transition disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {saving ? "Publishing..." : "Publish Volunteer Update"}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
