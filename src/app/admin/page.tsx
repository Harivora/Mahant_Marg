"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarPlus,
  CheckCircle2,
  Download,
  LogOut,
  Plus,
  RotateCcw,
  Save,
  Settings,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { parseLiveVideo } from "@/lib/liveVideo";
import type {
  SessionStatus,
  UserRole,
  UtsavConfig,
  UtsavDataset,
  UtsavDay,
  VenueSession,
} from "@/types/utsav";
import { PortalAuthGate } from "@/components/PortalAuthGate";
import { formatTimeSlot, sessionClockTimes } from "@/lib/schedule";

export default function AdminPortalPage() {
  const [session, setSession] = useState<{ role: UserRole; name: string } | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [dataset, setDataset] = useState<UtsavDataset | null>(null);
  const [storageInfo, setStorageInfo] = useState<{ backend: string; persistent: boolean } | null>(
    null
  );
  const [sarvamConfigured, setSarvamConfigured] = useState(false);

  const [tab, setTab] = useState<"days" | "settings" | "backup">("days");
  const [draftDay, setDraftDay] = useState<UtsavDay | null>(null);
  const [draftConfig, setDraftConfig] = useState<UtsavConfig | null>(null);

  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const sortedDays = useMemo(
    () => [...(dataset?.days || [])].sort((a, b) => a.dayNumber - b.dayNumber),
    [dataset]
  );

  const selectDayById = useCallback(
    (dayId: string, sourceDays = sortedDays) => {
      const found = sourceDays.find((d) => d.id === dayId) || sourceDays[0] || null;
      setDraftDay(found ? structuredClone(found) : null);
    },
    [sortedDays]
  );

  const loadAll = useCallback(async () => {
    const res = await fetch("/api/timeline?includeDrafts=1&fresh=1");
    if (!res.ok) return;
    const json = (await res.json()) as {
      dataset: UtsavDataset;
      storage: { backend: string; persistent: boolean };
      sarvamConfigured: boolean;
    };
    setDataset(json.dataset);
    setDraftConfig(json.dataset.config);
    setStorageInfo(json.storage);
    setSarvamConfigured(json.sarvamConfigured);
    const ordered = [...json.dataset.days].sort((a, b) => a.dayNumber - b.dayNumber);
    const first = ordered[0] || null;
    if (first) {
      setDraftDay(structuredClone(first));
    }
  }, []);

  useEffect(() => {
    fetch("/api/auth")
      .then((r) => r.json())
      .then((d: { authenticated: boolean; session: { role: UserRole; name: string } | null }) => {
        if (d.authenticated && d.session?.role === "admin") {
          setSession(d.session);
          void loadAll();
        }
      })
      .finally(() => setAuthChecked(true));
  }, [loadAll]);

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-slate-950 text-amber-200 flex items-center justify-center text-sm">
        Checking admin session...
      </div>
    );
  }

  if (!session || session.role !== "admin") {
    return (
      <PortalAuthGate
        role="admin"
        onSuccess={(s) => {
          setSession(s);
          void loadAll();
        }}
      />
    );
  }

  const handleSaveDay = async () => {
    if (!draftDay) return;
    setSaving(true);
    setNotice(null);
    try {
      const normalized: UtsavDay = {
        ...draftDay,
        sessions: draftDay.sessions.map((s, idx) => ({ ...s, order: idx + 1 })),
      };
      const res = await fetch("/api/days", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "upsert-day", day: normalized }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        dataset?: UtsavDataset;
      };
      if (!res.ok || !json.ok) {
        setNotice({ type: "err", text: json.error || "Could not save day." });
        return;
      }
      if (json.dataset) setDataset(json.dataset);
      setNotice({ type: "ok", text: `Saved Day ${normalized.dayNumber} (${normalized.dateLabelEn})!` });
    } catch {
      setNotice({ type: "err", text: "Network error saving day." });
    } finally {
      setSaving(false);
    }
  };

  const handleAddDay = async () => {
    if (!dataset) return;
    const nextNum =
      sortedDays.length > 0 ? Math.max(...sortedDays.map((d) => d.dayNumber)) + 1 : 1;
    const lastDate = sortedDays[sortedDays.length - 1]?.dateISO;
    const nextDate = lastDate
      ? new Date(Date.parse(`${lastDate}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10)
      : "2026-12-31";
    const newDay: UtsavDay = {
      id: `day-${nextNum}-${Date.now()}`,
      dayNumber: nextNum,
      dateISO: nextDate,
      dateLabelEn: `Day ${nextNum}`,
      dateLabelGu: `દિવસ ${nextNum}`,
      titleEn: `Day ${nextNum} Satsang`,
      titleGu: `દિવસ ${nextNum} સત્સંગ`,
      subtitleEn: "Morning Darshan & Evening Sabha",
      subtitleGu: "પ્રાતઃ દર્શન અને સાંજની સભા",
      published: true,
      sessions: [
        {
          id: `s-${Date.now()}`,
          venueId: dataset.venues[0]?.id || "entry-gate",
          order: 1,
          startTime: "18:00",
          endTime: "20:00",
          timeSlotEn: "6:00 PM – 8:00 PM",
          timeSlotGu: "સાંજે ૬:૦૦ – ૮:૦૦",
          eventNameEn: "Evening Satsang Sabha",
          eventNameGu: "સાંજની સત્સંગ સભા",
          descriptionEn: "Update event description...",
          descriptionGu: "કાર્યક્રમની વિગત અપડેટ કરો...",
          darshanNotesEn: "",
          darshanNotesGu: "",
          quoteEn: "",
          quoteGu: "",
          photos: [],
          status: "upcoming",
          mainLessonsEn: [],
          mainLessonsGu: [],
          mainSourcesEn: [],
          mainSourcesGu: [],
        },
      ],
    };
    setDataset({ ...dataset, days: [...dataset.days, newDay] });
    setDraftDay(newDay);
  };

  const handleDeleteDay = async (dayId: string) => {
    if (!confirm("Delete this day from the timeline?")) return;
    const res = await fetch("/api/days", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "delete-day", dayId }),
    });
    const json = (await res.json()) as { ok?: boolean; dataset?: UtsavDataset };
    if (json.ok && json.dataset) {
      setDataset(json.dataset);
      const nextFirst = json.dataset.days[0] || null;
      setDraftDay(nextFirst ? structuredClone(nextFirst) : null);
    }
  };

  const handleAddSessionToDay = () => {
    if (!draftDay || !dataset) return;
    const newSession: VenueSession = {
      id: `s-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      venueId: dataset.venues[0]?.id || "entry-gate",
      order: draftDay.sessions.length + 1,
      startTime: "17:30",
      endTime: "19:30",
      timeSlotEn: "5:30 PM – 7:30 PM",
      timeSlotGu: "સાંજે ૫:૩૦ – ૭:૩૦",
      eventNameEn: "New Venue Session",
      eventNameGu: "નવું સ્થળ સત્ર",
      descriptionEn: "",
      descriptionGu: "",
      darshanNotesEn: "",
      darshanNotesGu: "",
      quoteEn: "",
      quoteGu: "",
      photos: [],
      status: "upcoming",
      mainLessonsEn: [],
      mainLessonsGu: [],
      mainSourcesEn: [],
      mainSourcesGu: [],
    };
    setDraftDay({ ...draftDay, sessions: [...draftDay.sessions, newSession] });
  };

  const updateSessionField = <K extends keyof VenueSession>(
    sessionIdx: number,
    key: K,
    value: VenueSession[K]
  ) => {
    if (!draftDay) return;
    const next = [...draftDay.sessions];
    next[sessionIdx] = { ...next[sessionIdx], [key]: value };
    setDraftDay({ ...draftDay, sessions: next });
  };

  /** Changing a time also rewrites the English and Gujarati labels, so they never disagree. */
  const updateSessionTime = (sessionIdx: number, which: "startTime" | "endTime", value: string) => {
    if (!draftDay || !value) return;
    const next = [...draftDay.sessions];
    const cur = sessionClockTimes(next[sessionIdx]);
    const start = which === "startTime" ? value : cur.start;
    const end = which === "endTime" ? value : cur.end;
    const label = formatTimeSlot(start, end);
    next[sessionIdx] = {
      ...next[sessionIdx],
      startTime: start,
      endTime: end,
      timeSlotEn: label.en,
      timeSlotGu: label.gu,
      timeTbd: undefined, // an exact time is now known
    };
    setDraftDay({ ...draftDay, sessions: next });
  };

  const handleSaveConfig = async () => {
    if (!draftConfig) return;
    setSaving(true);
    setNotice(null);
    const res = await fetch("/api/days", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "update-config", config: draftConfig }),
    });
    const json = (await res.json()) as { ok?: boolean; dataset?: UtsavDataset };
    setSaving(false);
    if (json.ok && json.dataset) {
      setDataset(json.dataset);
      setNotice({ type: "ok", text: "Global site & Kiosk settings updated!" });
    }
  };

  const handleResetSeed = async () => {
    if (!confirm("Reset all 19 days back to default BAPS Rajkot template?")) return;
    const res = await fetch("/api/timeline", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reset-seed" }),
    });
    const json = (await res.json()) as { ok?: boolean; dataset?: UtsavDataset };
    if (json.ok && json.dataset) {
      setDataset(json.dataset);
      setDraftConfig(json.dataset.config);
      setNotice({ type: "ok", text: "Reset to default 19-day schedule." });
    }
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as UtsavDataset;
      const res = await fetch("/api/timeline", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "replace", dataset: parsed }),
      });
      const json = (await res.json()) as { ok?: boolean; dataset?: UtsavDataset };
      if (json.ok && json.dataset) {
        setDataset(json.dataset);
        setDraftConfig(json.dataset.config);
        setNotice({ type: "ok", text: "Imported full JSON schedule successfully!" });
      }
    } catch {
      setNotice({ type: "err", text: "Invalid JSON backup file." });
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth", { method: "DELETE" });
    setSession(null);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-amber-50">
      <header className="border-b border-amber-400/20 bg-slate-900/90 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-500 text-stone-950 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-extrabold">BAPS Rajkot • Admin Control Center</h1>
            <p className="text-xs text-slate-300">
              Manage Days 1–19, multi-venue stops, kiosk defaults &amp; backups
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab("days")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
              tab === "days" ? "bg-amber-500 text-stone-950" : "bg-slate-800 text-amber-100"
            }`}
          >
            Days &amp; Venues
          </button>
          <button
            type="button"
            onClick={() => setTab("settings")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
              tab === "settings" ? "bg-amber-500 text-stone-950" : "bg-slate-800 text-amber-100"
            }`}
          >
            <Settings className="w-3.5 h-3.5 inline mr-1" />
            Site &amp; Kiosk
          </button>
          <button
            type="button"
            onClick={() => setTab("backup")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
              tab === "backup" ? "bg-amber-500 text-stone-950" : "bg-slate-800 text-amber-100"
            }`}
          >
            Cloud &amp; Backup
          </button>

          <Link
            href="/"
            className="inline-flex items-center gap-1 rounded-xl border border-amber-400/30 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-slate-800"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Live Map
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-4 sm:p-6 space-y-4">
        {notice && (
          <div
            className={`rounded-xl px-4 py-2.5 text-xs font-semibold flex items-center gap-2 ${
              notice.type === "ok"
                ? "bg-emerald-500/20 border border-emerald-400/40 text-emerald-200"
                : "bg-rose-500/20 border border-rose-400/40 text-rose-200"
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{notice.text}</span>
          </div>
        )}

        {tab === "days" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Days Sidebar */}
            <aside className="lg:col-span-4 xl:col-span-3 rounded-2xl border border-amber-400/20 bg-slate-900/75 p-3 space-y-2 max-h-[78vh] overflow-y-auto">
              <div className="flex items-center justify-between px-1 pb-2 border-b border-slate-800">
                <span className="text-xs font-bold text-amber-300">
                  Utsav Days ({sortedDays.length})
                </span>
                <button
                  type="button"
                  onClick={handleAddDay}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-stone-950 hover:bg-amber-400"
                >
                  <CalendarPlus className="w-3.5 h-3.5" />
                  Add Day
                </button>
              </div>

              {sortedDays.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => selectDayById(d.id)}
                  className={`w-full text-left rounded-xl p-2.5 border transition ${
                    draftDay?.id === d.id
                      ? "bg-amber-500/20 border-amber-400 text-amber-50"
                      : "bg-slate-950/60 border-slate-800 text-slate-300 hover:bg-slate-800"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span>
                      Day {d.dayNumber} • {d.dateLabelEn}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-amber-300">
                      {d.sessions.length} venues
                    </span>
                  </div>
                  <div className="text-[11px] opacity-80 truncate mt-0.5">{d.titleEn}</div>
                </button>
              ))}
            </aside>

            {/* Day & Multi-Venue Editor */}
            {draftDay && (
              <section className="lg:col-span-8 xl:col-span-9 rounded-2xl border border-amber-400/20 bg-slate-900/75 p-4 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                  <div>
                    <h2 className="text-lg font-extrabold text-amber-200">
                      Edit Day {draftDay.dayNumber} ({draftDay.dateLabelEn})
                    </h2>
                    <p className="text-xs text-slate-400">
                      Configure this day&apos;s header and its multi-venue stops.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDeleteDay(draftDay.id)}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-500/40 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/15"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete Day
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveDay}
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-stone-950 hover:bg-amber-400 disabled:opacity-60"
                    >
                      <Save className="w-4 h-4" />
                      {saving ? "Saving..." : "Save Day Changes"}
                    </button>
                  </div>
                </div>

                {/* Day Metadata */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">Day Number</label>
                    <input
                      type="number"
                      value={draftDay.dayNumber}
                      onChange={(e) =>
                        setDraftDay({ ...draftDay, dayNumber: Number(e.target.value) })
                      }
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">Date Label (EN)</label>
                    <input
                      type="text"
                      value={draftDay.dateLabelEn}
                      onChange={(e) => setDraftDay({ ...draftDay, dateLabelEn: e.target.value })}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">Date Label (GU)</label>
                    <input
                      type="text"
                      value={draftDay.dateLabelGu}
                      onChange={(e) => setDraftDay({ ...draftDay, dateLabelGu: e.target.value })}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">Day Title (EN)</label>
                    <input
                      type="text"
                      value={draftDay.titleEn}
                      onChange={(e) => setDraftDay({ ...draftDay, titleEn: e.target.value })}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">Day Title (GU)</label>
                    <input
                      type="text"
                      value={draftDay.titleGu}
                      onChange={(e) => setDraftDay({ ...draftDay, titleGu: e.target.value })}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5"
                    />
                  </div>
                  <div className="flex items-end gap-4 pb-2">
                    <label className="flex items-center gap-2 font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draftDay.published}
                        onChange={(e) => setDraftDay({ ...draftDay, published: e.target.checked })}
                      />
                      Published to Public
                    </label>
                  </div>
                </div>

                {/* Multi-Venue Sessions List */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-amber-300">
                      Multi-Venue Stops ({draftDay.sessions.length})
                    </h3>
                    <button
                      type="button"
                      onClick={handleAddSessionToDay}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-500/20 border border-emerald-400/40 px-3 py-1.5 text-xs font-bold text-emerald-200 hover:bg-emerald-500/30"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Venue Stop
                    </button>
                  </div>

                  {draftDay.sessions.map((sess, idx) => (
                    <div
                      key={sess.id}
                      className="rounded-2xl border border-slate-700 bg-slate-950/75 p-4 space-y-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
                        <span className="font-extrabold text-amber-300">
                          Stop #{idx + 1}
                        </span>
                        <div className="flex items-center gap-2">
                          <select
                            value={sess.status}
                            onChange={(e) =>
                              updateSessionField(idx, "status", e.target.value as SessionStatus)
                            }
                            className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1"
                          >
                            <option value="upcoming">Upcoming</option>
                            <option value="live">Live Now</option>
                            <option value="completed">Completed</option>
                          </select>
                          <button
                            type="button"
                            onClick={() =>
                              setDraftDay({
                                ...draftDay,
                                sessions: draftDay.sessions.filter((_, i) => i !== idx),
                              })
                            }
                            className="p-1.5 rounded-lg text-rose-300 hover:bg-rose-500/15"
                            title="Remove stop"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-slate-400 mb-1">Campus Venue</label>
                          <select
                            value={sess.venueId}
                            onChange={(e) => updateSessionField(idx, "venueId", e.target.value)}
                            className="w-full rounded-lg border border-slate-700 bg-slate-900 p-2"
                          >
                            {(dataset?.venues || []).map((v) => (
                              <option key={v.id} value={v.id}>
                                {v.nameEn}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-slate-400 mb-1">Start (India time)</label>
                          <input
                            type="time"
                            value={sessionClockTimes(sess).start}
                            onChange={(e) => updateSessionTime(idx, "startTime", e.target.value)}
                            className="w-full rounded-lg border border-slate-700 bg-slate-900 p-2"
                          />
                        </div>
                        <div>
                          <label className="block text-slate-400 mb-1">End (India time)</label>
                          <input
                            type="time"
                            value={sessionClockTimes(sess).end}
                            onChange={(e) => updateSessionTime(idx, "endTime", e.target.value)}
                            className="w-full rounded-lg border border-slate-700 bg-slate-900 p-2"
                          />
                        </div>
                        <div>
                          <label className="block text-slate-400 mb-1">Event Name (EN)</label>
                          <input
                            type="text"
                            value={sess.eventNameEn}
                            onChange={(e) => updateSessionField(idx, "eventNameEn", e.target.value)}
                            className="w-full rounded-lg border border-slate-700 bg-slate-900 p-2"
                          />
                        </div>
                        <div>
                          <label className="block text-slate-400 mb-1">Event Name (GU)</label>
                          <input
                            type="text"
                            value={sess.eventNameGu}
                            onChange={(e) => updateSessionField(idx, "eventNameGu", e.target.value)}
                            className="w-full rounded-lg border border-slate-700 bg-slate-900 p-2"
                          />
                        </div>
                        <div>
                          <label className="block text-slate-400 mb-1">Quote (EN)</label>
                          <input
                            type="text"
                            value={sess.quoteEn}
                            onChange={(e) => updateSessionField(idx, "quoteEn", e.target.value)}
                            className="w-full rounded-lg border border-slate-700 bg-slate-900 p-2"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-slate-400 mb-1">Description (EN)</label>
                          <textarea
                            rows={2}
                            value={sess.descriptionEn}
                            onChange={(e) =>
                              updateSessionField(idx, "descriptionEn", e.target.value)
                            }
                            className="w-full rounded-lg border border-slate-700 bg-slate-900 p-2"
                          />
                        </div>
                        <div>
                          <label className="block text-slate-400 mb-1">Description (GU)</label>
                          <textarea
                            rows={2}
                            value={sess.descriptionGu}
                            onChange={(e) =>
                              updateSessionField(idx, "descriptionGu", e.target.value)
                            }
                            className="w-full rounded-lg border border-slate-700 bg-slate-900 p-2"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        {tab === "settings" && draftConfig && (
          <section className="max-w-3xl rounded-2xl border border-amber-400/20 bg-slate-900/75 p-6 space-y-4 text-sm">
            <h2 className="text-lg font-extrabold text-amber-200">
              Site, Domain &amp; LED Kiosk Defaults
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Production Domain</label>
                <input
                  type="text"
                  value={draftConfig.domain}
                  onChange={(e) => setDraftConfig({ ...draftConfig, domain: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  Rest Venue (overnight and long breaks)
                </label>
                <select
                  value={draftConfig.restVenueId || "sant-ashram"}
                  onChange={(e) => setDraftConfig({ ...draftConfig, restVenueId: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5"
                >
                  {(dataset?.venues || []).map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.nameEn}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2 rounded-xl border border-amber-400/20 bg-slate-950/60 p-3">
                <label className="block text-amber-200 font-semibold mb-1">
                  Running late? Shift one whole day
                </label>
                <p className="mb-2 text-slate-400">
                  Moves every session of that day (and the golf car with it) by the minutes below. Set 0 to clear.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={draftConfig.delay?.dateISO || sortedDays[0]?.dateISO || ""}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        delay: { dateISO: e.target.value, minutes: draftConfig.delay?.minutes ?? 0 },
                      })
                    }
                    className="rounded-xl border border-slate-700 bg-slate-950 p-2.5"
                  >
                    {sortedDays.map((d) => (
                      <option key={d.id} value={d.dateISO}>
                        Day {d.dayNumber} · {d.dateLabelEn}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={-120}
                    max={240}
                    step={5}
                    value={draftConfig.delay?.minutes ?? 0}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        delay: {
                          dateISO: draftConfig.delay?.dateISO || sortedDays[0]?.dateISO || "",
                          minutes: Number(e.target.value),
                        },
                      })
                    }
                    className="w-28 rounded-xl border border-slate-700 bg-slate-950 p-2.5"
                  />
                  <span className="text-slate-400">minutes</span>
                </div>
              </div>
              <div className="md:col-span-2">
                <label htmlFor="live-video" className="block text-slate-300 font-semibold mb-1">Live video for the Sabhagruh stage screen</label>
                <input
                  id="live-video"
                  type="url"
                  placeholder="https://youtube.com/live/..."
                  value={draftConfig.liveVideoUrl ?? ""}
                  onChange={(e) => setDraftConfig({ ...draftConfig, liveVideoUrl: e.target.value.trim() || undefined })}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5"
                />
                <p className={`mt-1 ${draftConfig.liveVideoUrl && !parseLiveVideo(draftConfig.liveVideoUrl) ? "text-rose-400" : "text-slate-400"}`}>
                  {draftConfig.liveVideoUrl && !parseLiveVideo(draftConfig.liveVideoUrl)
                    ? "This link will not play. Use a YouTube video link, or a direct https link ending in .m3u8 or .mp4."
                    : "YouTube video link, or a direct https link ending in .m3u8 or .mp4. Leave empty when there is no live."}
                </p>
              </div>
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Site Title (EN)</label>
                <input
                  type="text"
                  value={draftConfig.siteTitleEn}
                  onChange={(e) => setDraftConfig({ ...draftConfig, siteTitleEn: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Site Title (GU)</label>
                <input
                  type="text"
                  value={draftConfig.siteTitleGu}
                  onChange={(e) => setDraftConfig({ ...draftConfig, siteTitleGu: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Default Language</label>
                <select
                  value={draftConfig.defaultLanguage}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      defaultLanguage: e.target.value as "en" | "gu",
                    })
                  }
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5"
                >
                  <option value="en">English</option>
                  <option value="gu">ગુજરાતી (Gujarati)</option>
                </select>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSaveConfig}
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-extrabold text-stone-950 hover:bg-amber-400"
            >
              <Save className="w-4 h-4" />
              Save Global Settings
            </button>
          </section>
        )}

        {tab === "backup" && dataset && (
          <section className="max-w-3xl rounded-2xl border border-amber-400/20 bg-slate-900/75 p-6 space-y-5 text-xs">
            <h2 className="text-lg font-extrabold text-amber-200">
              Infrastructure, Sarvam AI Voice &amp; Backups
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-3.5">
                <div className="font-bold text-amber-300">Storage Backend</div>
                <div className="mt-1 text-slate-200">
                  Mode: <code>{storageInfo?.backend}</code> (
                  {storageInfo?.persistent ? "Persistent" : "Temporary In-Memory"})
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-3.5">
                <div className="font-bold text-amber-300">Sarvam AI Voice API</div>
                <div className="mt-1 text-slate-200">
                  {sarvamConfigured
                    ? "SARVAM_API_KEY active (gu-IN & en-IN ready)"
                    : "Not set yet — add SARVAM_API_KEY in .env.local or Vercel/AWS"}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  const blob = new Blob([JSON.stringify(dataset, null, 2)], {
                    type: "application/json",
                  });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `baps-rajkot-utsav-backup.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 font-bold text-stone-950 hover:bg-amber-400"
              >
                <Download className="w-4 h-4" />
                Export JSON Backup
              </button>

              <label className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 px-4 py-2.5 font-bold text-amber-200 cursor-pointer hover:bg-slate-800">
                <Upload className="w-4 h-4" />
                Import JSON Backup
                <input type="file" accept="application/json" onChange={handleImportJson} className="hidden" />
              </label>

              <button
                type="button"
                onClick={handleResetSeed}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 px-4 py-2.5 font-bold text-rose-300 hover:bg-rose-500/15"
              >
                <RotateCcw className="w-4 h-4" />
                Reset to Default 19 Days
              </button>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
