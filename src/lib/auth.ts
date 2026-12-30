import crypto from "crypto";
import { cookies } from "next/headers";
import type { UserRole } from "@/types/utsav";

export const SESSION_COOKIE_NAME = "baps_rajkot_session";

interface SessionPayload {
  role: UserRole;
  name: string;
  exp: number;
}

function getSecret(): string {
  return process.env.AUTH_SECRET || "baps-rajkot-dev-secret-change-in-prod-2026";
}

export function verifyPin(pin: string, role: UserRole): boolean {
  const expected =
    role === "admin"
      ? process.env.ADMIN_PIN || "baps-admin-2026"
      : process.env.VOLUNTEER_PIN || "seva-2026";
  const a = Buffer.from(pin.trim());
  const b = Buffer.from(expected.trim());
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function signSessionToken(payload: SessionPayload): string {
  const data = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", getSecret()).update(data).digest("base64url");
  return `${data}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token || !token.includes(".")) return null;
  const [data, sig] = token.split(".");
  if (!data || !sig) return null;
  const expectedSig = crypto.createHmac("sha256", getSecret()).update(data).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as SessionPayload;
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    if (parsed.role !== "admin" && parsed.role !== "volunteer") return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * The secret part of the tracker link. Whoever opens the link may send the golf car's position and
 * nothing else. It follows from AUTH_SECRET, so changing that secret stops every old link.
 */
export function trackerKey(): string {
  return crypto.createHmac("sha256", getSecret()).update("golf-car-tracker-link").digest("base64url").slice(0, 22);
}

export function isTrackerKey(key: string | null): boolean {
  const a = Buffer.from(key ?? "");
  const b = Buffer.from(trackerKey());
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function getCurrentSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  const raw = store.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(raw);
}
