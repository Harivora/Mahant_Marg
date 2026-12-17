import type { GpsFix } from "@/lib/gps";

/**
 * The golf car's latest GPS fix. Kept apart from the main dataset: it changes every couple of
 * seconds and must never bump the dataset version or touch its backups.
 * Uses Upstash Redis when configured (needed on Vercel, where each request may hit another
 * instance), otherwise this server's memory.
 */

export interface StoredFix extends GpsFix {
  /** Server time when it arrived; the age is measured from this, not the phone's clock */
  receivedAt: number;
  by: string;
}

const KEY = "baps_rajkot_golf_car_gps_v1";
let memory: StoredFix | null = null;

function upstash(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url, token } : null;
}

export async function saveFix(fix: StoredFix): Promise<void> {
  memory = fix;
  const r = upstash();
  if (!r) return;
  // Expires on its own, so a phone that stops sending never leaves a stale car on the map
  const res = await fetch(`${r.url}/set/${KEY}?EX=600`, {
    method: "POST",
    headers: { Authorization: `Bearer ${r.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(JSON.stringify(fix)),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Upstash write failed (${res.status})`);
}

export async function readFix(): Promise<StoredFix | null> {
  const r = upstash();
  if (!r) return memory;
  try {
    const res = await fetch(`${r.url}/get/${KEY}`, {
      headers: { Authorization: `Bearer ${r.token}` },
      cache: "no-store",
    });
    if (!res.ok) return memory;
    const json = (await res.json()) as { result?: string | null };
    return json.result ? (JSON.parse(json.result) as StoredFix) : null;
  } catch {
    return memory;
  }
}

export async function clearFix(): Promise<void> {
  memory = null;
  const r = upstash();
  if (!r) return;
  await fetch(`${r.url}/del/${KEY}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${r.token}` },
    cache: "no-store",
  }).catch(() => {});
}
