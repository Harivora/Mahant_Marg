import fs from "fs/promises";
import path from "path";
import { createInitialDataset, DEFAULT_VENUES } from "@/lib/seed-data";
import type { UtsavDataset } from "@/types/utsav";

function syncVenueGeometry(dataset: UtsavDataset): UtsavDataset {
  const byId = new Map(DEFAULT_VENUES.map((v) => [v.id, v]));
  return {
    ...dataset,
    venues: dataset.venues.map((v) => {
      const def = byId.get(v.id);
      if (!def) return v;
      return {
        ...v,
        x: def.x,
        y: def.y,
        stationX: def.stationX,
        stationY: def.stationY,
        trackFraction: def.trackFraction,
      };
    }),
  };
}

export type StorageBackend = "upstash-redis" | "local-file" | "memory-fallback";

const DATA_DIR = path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIR, "utsav-data.json");
const REDIS_KEY = "baps_rajkot_utsav_dataset_v1";

let memoryCache: UtsavDataset | null = null;

function hasUpstash(): boolean {
  return Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);
}

async function readFromUpstash(): Promise<UtsavDataset | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL!;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN!;
  const res = await fetch(`${url}/get/${REDIS_KEY}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { result?: string | null };
  if (!json.result) return null;
  return JSON.parse(json.result) as UtsavDataset;
}

async function writeToUpstash(dataset: UtsavDataset): Promise<void> {
  const url = process.env.UPSTASH_REDIS_REST_URL!;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN!;
  const res = await fetch(`${url}/set/${REDIS_KEY}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(JSON.stringify(dataset)),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Upstash write failed (${res.status})`);
  }
}

export async function getStorageInfo(): Promise<{ backend: StorageBackend; persistent: boolean }> {
  if (hasUpstash()) {
    return { backend: "upstash-redis", persistent: true };
  }
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const probe = path.join(DATA_DIR, ".write-probe");
    await fs.writeFile(probe, "ok", "utf8");
    await fs.unlink(probe);
    return { backend: "local-file", persistent: true };
  } catch {
    return { backend: "memory-fallback", persistent: false };
  }
}

export async function loadDataset(): Promise<UtsavDataset> {
  if (hasUpstash()) {
    try {
      const remote = await readFromUpstash();
      if (remote) {
        const synced = syncVenueGeometry(remote);
        memoryCache = synced;
        return synced;
      }
      const seeded = createInitialDataset();
      await writeToUpstash(seeded);
      memoryCache = seeded;
      return seeded;
    } catch {
      // Fall through to local/memory
    }
  }

  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    const parsed = syncVenueGeometry(JSON.parse(raw) as UtsavDataset);
    memoryCache = parsed;
    return parsed;
  } catch {
    const seeded = createInitialDataset();
    try {
      await fs.mkdir(DATA_DIR, { recursive: true });
      await fs.writeFile(DATA_FILE, JSON.stringify(seeded, null, 2), "utf8");
    } catch {
      // Read-only filesystem (e.g. serverless without Redis): return in-memory fallback if present
      if (memoryCache) return syncVenueGeometry(memoryCache);
    }
    memoryCache = seeded;
    return seeded;
  }
}

export async function saveDataset(next: UtsavDataset): Promise<{
  dataset: UtsavDataset;
  backend: StorageBackend;
  persistent: boolean;
}> {
  const stamped: UtsavDataset = {
    ...next,
    version: (next.version || 0) + 1,
    updatedAt: new Date().toISOString(),
  };

  if (hasUpstash()) {
    await writeToUpstash(stamped);
    memoryCache = stamped;
    return { dataset: stamped, backend: "upstash-redis", persistent: true };
  }

  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const tmp = `${DATA_FILE}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(stamped, null, 2), "utf8");
    await fs.rename(tmp, DATA_FILE);
    memoryCache = stamped;
    return { dataset: stamped, backend: "local-file", persistent: true };
  } catch {
    memoryCache = stamped;
    return { dataset: stamped, backend: "memory-fallback", persistent: false };
  }
}
