import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import type { Metrics } from "./metrics.js";
import type { Summary } from "./ai.js";

export interface Snapshot {
  date: string;        // metrics.date
  sent_at: string;     // ISO timestamp
  metrics: Metrics;
  summary: Summary;
  message_id?: number;
}

interface StoreShape {
  reports: Snapshot[];
}

async function readStore(path: string): Promise<StoreShape> {
  try {
    const text = await readFile(path, "utf8");
    const parsed = JSON.parse(text) as Partial<StoreShape>;
    return { reports: parsed.reports ?? [] };
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return { reports: [] };
    throw err;
  }
}

async function writeStore(path: string, store: StoreShape): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, JSON.stringify(store, null, 2), "utf8");
}

export async function hasReportFor(path: string, date: string): Promise<boolean> {
  const store = await readStore(path);
  return store.reports.some((r) => r.date === date);
}

export async function saveSnapshot(path: string, snap: Snapshot): Promise<void> {
  const store = await readStore(path);
  // replace existing entry for the same date if present (force re-runs)
  const filtered = store.reports.filter((r) => r.date !== snap.date);
  filtered.push(snap);
  filtered.sort((a, b) => a.date.localeCompare(b.date));
  await writeStore(path, { reports: filtered });
}
