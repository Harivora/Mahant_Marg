"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, KeyRound, Lock, ShieldCheck, Users } from "lucide-react";
import type { UserRole } from "@/types/utsav";

interface PortalAuthGateProps {
  role: UserRole;
  onSuccess: (session: { role: UserRole; name: string }) => void;
}

export function PortalAuthGate({ role, onSuccess }: PortalAuthGateProps) {
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const isAdmin = role === "admin";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role, pin, name }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        session?: { role: UserRole; name: string };
      };
      if (!res.ok || !json.ok || !json.session) {
        setError(json.error || "Invalid passcode.");
        return;
      }
      onSuccess(json.session);
    } catch {
      setError("Network error while verifying passcode.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-amber-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl border border-amber-400/30 bg-slate-900/90 p-6 sm:p-8 shadow-2xl space-y-5">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 hover:text-amber-200"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Map
          </Link>
          <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-400/30 font-semibold">
            BAPS Rajkot
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-600 flex items-center justify-center text-stone-950 shadow-lg">
            {isAdmin ? <ShieldCheck className="w-6 h-6" /> : <Users className="w-6 h-6" />}
          </div>
          <div>
            <h1 className="text-xl font-extrabold">
              {isAdmin ? "Admin Control Center" : "Volunteer Seva Portal"}
            </h1>
            <p className="text-xs text-slate-300">
              {isAdmin
                ? "Manage Days 1–19, multi-venue stops, kiosk settings & backups."
                : "Submit post-session main lessons, scripture sources, notes & photos."}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-amber-200 mb-1">
              Your Name / Mandal (Optional)
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isAdmin ? "e.g. Rajkot Coordinator" : "e.g. Yuva Media Seva"}
              className="w-full rounded-xl border border-amber-400/25 bg-slate-950 px-3.5 py-2.5 text-sm text-amber-50 outline-none focus:border-amber-400"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-amber-200 mb-1">
              {isAdmin ? "Admin Passcode" : "Volunteer Passcode"}
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-amber-400 absolute left-3.5 top-3" />
              <input
                type="password"
                required
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="Enter passcode..."
                className="w-full rounded-xl border border-amber-400/25 bg-slate-950 pl-10 pr-3.5 py-2.5 text-sm text-amber-50 outline-none focus:border-amber-400"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 py-3 text-sm font-extrabold text-stone-950 hover:brightness-105 transition disabled:opacity-60"
          >
            <Lock className="w-4 h-4" />
            {loading ? "Verifying..." : "Unlock Portal"}
          </button>
        </form>

        {/* Never print passcodes on the live site; this hint is for local development only */}
        {process.env.NODE_ENV !== "production" && (
          <div className="rounded-xl bg-slate-950/80 border border-slate-800 p-3 text-[11px] text-slate-400 leading-relaxed">
            <strong className="text-amber-300">Default local passcodes:</strong> Admin{" "}
            <code className="text-amber-200">baps-admin-2026</code> • Volunteer{" "}
            <code className="text-amber-200">seva-2026</code>. Set{" "}
            <code>ADMIN_PIN</code> &amp; <code>VOLUNTEER_PIN</code> in your Vercel/AWS environment
            variables before going live on <code>bapsrajkot.org</code>.
          </div>
        )}
      </div>
    </div>
  );
}
