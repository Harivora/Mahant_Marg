import fs from "fs/promises";
import path from "path";
import { createInitialDataset, DEFAULT_VENUES, GATE_WORDS, LAYOUT_VERSION, LEGACY_SITE_TITLES } from "@/lib/seed-data";
import { sessionClockTimes } from "@/lib/schedule";
import type { UtsavDataset } from "@/types/utsav";

/** Layout 9 brought the Mandir's own printed programme; before it the days were made up. */
const PROGRAMME_SINCE = 9;
/** From layout 10 everyone sees the golf car live, for the arrival rally; an admin can still limit it on /tracker. */
const LIVE_FOR_ALL_SINCE = 10;

/** Data that already has the current venue ids: take the venues as they are now, keep the schedule. */
function withCurrentGeometry(dataset: UtsavDataset): UtsavDataset {
  const known = new Set(DEFAULT_VENUES.map((v) => v.id));
  const reword = <T extends object>(o: T): T =>
    Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === "string" && Object.hasOwn(GATE_WORDS, v) ? GATE_WORDS[v] : v])) as T;
  return {
    ...dataset,
    layoutVersion: LAYOUT_VERSION,
    // The order of the venues is the order of the stops along the path
    venues: [...DEFAULT_VENUES, ...dataset.venues.filter((v) => !known.has(v.id))],
    days:
      (dataset.layoutVersion ?? 0) < PROGRAMME_SINCE
        ? createInitialDataset().days
        : dataset.days.map((d) => ({ ...reword(d), sessions: d.sessions.map(reword) })),
  };
}

/** Data from an older layout: new venues and schedule from the seed, site settings are kept. */
function rebuildFromSeed(old: UtsavDataset): UtsavDataset {
  const seeded = createInitialDataset();
  return { ...seeded, config: { ...seeded.config, ...old.config } };
}

/** Swap the old train-era default titles for the current ones; admin-edited titles are kept. */
function withCurrentTitles(dataset: UtsavDataset): UtsavDataset {
  const fresh = createInitialDataset().config;
  const c = dataset.config;
  return {
    ...dataset,
    config: {
      ...c,
      siteTitleEn: c.siteTitleEn === LEGACY_SITE_TITLES.en ? fresh.siteTitleEn : c.siteTitleEn,
      siteTitleGu: c.siteTitleGu === LEGACY_SITE_TITLES.gu ? fresh.siteTitleGu : c.siteTitleGu,
    },
  };
}

/**
 * Layout 4: sessions get explicit clock times, the site opens in daytime, and the live schedule
 * rests at Sant Ashram. Everything an admin typed (texts, photos, lessons) is kept.
 */
function withCurrentDefaults(dataset: UtsavDataset): UtsavDataset {
  const c = dataset.config;
  return {
    ...dataset,
    config: {
      ...c,
      defaultTheme: c.defaultTheme === "evening" ? "sandstone" : c.defaultTheme,
      domain: c.domain === "baphrajkot.org" ? "bapsrajkot.org" : c.domain,
      restVenueId: c.restVenueId || "sant-ashram",
    },
    days: dataset.days.map((d) => ({
      ...d,
      sessions: d.sessions.map((s) => {
        if (s.startTime && s.endTime) return s;
        const t = sessionClockTimes(s);
        return { ...s, startTime: t.start, endTime: t.end };
      }),
    })),
  };
}

export type StorageBackend = "upstash-redis" | "local-file" | "memory-fallback";

const DATA_DIR = path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIR, "utsav-data.json");
const REDIS_KEY = "baps_rajkot_utsav_dataset_v1";

let memoryCache: UtsavDataset | null = null;
let upgradeInFlight: Promise<UtsavDataset> | null = null;
let upgradeRetryAfter = 0;
let corruptCopied = false;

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
  // A failed read must never look like "no data", or the seed would overwrite the real dataset.
  if (!res.ok) throw new Error(`Upstash read failed (${res.status})`);
  const json = (await res.json()) as { result?: string | null };
  if (!json.result) return null;
  return JSON.parse(json.result) as UtsavDataset;
}

async function writeToUpstash(dataset: UtsavDataset, key: string = REDIS_KEY): Promise<void> {
  const url = process.env.UPSTASH_REDIS_REST_URL!;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN!;
  const res = await fetch(`${url}/set/${key}`, {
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

type DataSource = "redis" | "file";

async function writeRaw(dataset: UtsavDataset, target: DataSource): Promise<void> {
  if (target === "redis") {
    await writeToUpstash(dataset);
    return;
  }
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${DATA_FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(dataset, null, 2), "utf8");
  await fs.rename(tmp, DATA_FILE);
}

async function writeBackup(dataset: UtsavDataset, target: DataSource): Promise<void> {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  if (target === "redis") {
    await writeToUpstash(dataset, `${REDIS_KEY}_backup_${stamp}`);
    return;
  }
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(
    path.join(DATA_DIR, `utsav-data.backup-${stamp}.json`),
    JSON.stringify(dataset, null, 2),
    "utf8"
  );
}

/**
 * One-time upgrade of stored data to the current layout.
 * The old data is backed up first. If the backup or the save fails, the stored data is left
 * untouched and the upgraded copy is only served from memory.
 */
async function upgradeLayout(stored: UtsavDataset, target: DataSource): Promise<UtsavDataset> {
  if (stored.layoutVersion === LAYOUT_VERSION) return stored;
  if (upgradeInFlight) return upgradeInFlight;

  upgradeInFlight = (async () => {
    const ids = new Set(stored.venues.map((v) => v.id));
    const hasCurrentVenues = DEFAULT_VENUES.every((v) => ids.has(v.id));
    const current = withCurrentDefaults(withCurrentTitles(hasCurrentVenues ? withCurrentGeometry(stored) : rebuildFromSeed(stored)));
    const upgraded: UtsavDataset = {
      ...current,
      config: { ...current.config, gpsPublic: (stored.layoutVersion ?? 0) < LIVE_FOR_ALL_SINCE ? "exact" : current.config.gpsPublic },
      version: (stored.version || 0) + 1,
      updatedAt: new Date().toISOString(),
    };
    if (Date.now() >= upgradeRetryAfter) {
      try {
        await writeBackup(stored, target);
        await writeRaw(upgraded, target);
      } catch (err) {
        upgradeRetryAfter = Date.now() + 60_000;
        console.error("[store] layout upgrade could not be saved, serving it from memory", err);
      }
    }
    return upgraded;
  })().finally(() => {
    upgradeInFlight = null;
  });
  return upgradeInFlight;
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
        const upgraded = await upgradeLayout(remote, "redis");
        memoryCache = upgraded;
        return upgraded;
      }
      const seeded = createInitialDataset();
      await writeToUpstash(seeded);
      memoryCache = seeded;
      return seeded;
    } catch (err) {
      console.error("[store] Redis unavailable", err);
      // Prefer the last good copy over a fresh seed during a short outage
      if (memoryCache) return memoryCache;
      // Fall through to local/memory
    }
  }

  let raw: string | null = null;
  let missing = false;
  try {
    raw = await fs.readFile(DATA_FILE, "utf8");
  } catch (err) {
    missing = (err as NodeJS.ErrnoException).code === "ENOENT";
  }

  if (raw !== null) {
    try {
      const upgraded = await upgradeLayout(JSON.parse(raw) as UtsavDataset, "file");
      memoryCache = upgraded;
      return upgraded;
    } catch (err) {
      // Never overwrite a file that exists but cannot be read: keep it for inspection.
      console.error("[store] data file is unreadable and was left untouched", err);
      if (!corruptCopied) {
        corruptCopied = true;
        const stamp = new Date().toISOString().replace(/[:.]/g, "-");
        await fs.copyFile(DATA_FILE, `${DATA_FILE}.corrupt-${stamp}`).catch(() => {});
      }
      return memoryCache ?? createInitialDataset();
    }
  }

  if (memoryCache) return memoryCache;
  if (!missing) return createInitialDataset();

  // First run: no data file yet
  const seeded = createInitialDataset();
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(DATA_FILE, JSON.stringify(seeded, null, 2), "utf8");
  } catch {
    // Read-only filesystem (e.g. serverless without Redis): serve the seed from memory
  }
  memoryCache = seeded;
  return seeded;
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
