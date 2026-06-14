import { writeFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";

const OUT = "data/orders.csv";
const DAYS = 14;
const TARGET_ROWS = 200;

const PRODUCTS = [
  { name: "Aurora Hoodie", base: 79 },
  { name: "Nimbus Sneakers", base: 119 },
  { name: "Pulse Watch", base: 199 },
  { name: "Echo Backpack", base: 89 },
  { name: "Halo Cap", base: 29 },
  { name: "Drift Tee", base: 39 },
  { name: "Vortex Jacket", base: 159 },
];
const CHANNELS = ["web", "ios", "android", "retail", "marketplace"];

function fmtDate(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

// Tiny seeded PRNG (mulberry32) for reproducible demo data
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(20260609);

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(rand() * arr.length)]!;
}

async function main(): Promise<void> {
  // anchor "today" to 2026-06-09 so demo numbers are stable
  const today = new Date(Date.UTC(2026, 5, 9));
  const start = new Date(today);
  start.setUTCDate(start.getUTCDate() - (DAYS - 1));

  // distribute rows across days with mild growth + weekly seasonality
  const dayWeights: number[] = [];
  for (let i = 0; i < DAYS; i++) {
    const d = new Date(start);
    d.setUTCDate(d.getUTCDate() + i);
    const dow = d.getUTCDay(); // 0 sun .. 6 sat
    const growth = 1 + i * 0.025;          // ~+2.5% per day
    const weekend = dow === 0 || dow === 6 ? 1.25 : 1;
    const noise = 0.85 + rand() * 0.3;
    dayWeights.push(growth * weekend * noise);
  }
  const totalWeight = dayWeights.reduce((a, b) => a + b, 0);
  const rowsPerDay = dayWeights.map((w) => Math.max(5, Math.round((w / totalWeight) * TARGET_ROWS)));

  const lines: string[] = ["date,order_id,product,amount,channel"];
  let orderSeq = 1000;

  for (let i = 0; i < DAYS; i++) {
    const d = new Date(start);
    d.setUTCDate(d.getUTCDate() + i);
    const dateStr = fmtDate(d);
    const n = rowsPerDay[i]!;
    for (let j = 0; j < n; j++) {
      const product = pick(PRODUCTS);
      // amount around base price ±15%, plus occasional bundle multipliers
      const variation = 0.85 + rand() * 0.3;
      const qty = rand() < 0.12 ? 2 : 1;
      const amount = +(product.base * variation * qty).toFixed(2);
      const channel = pick(CHANNELS);
      const orderId = `ORD-${orderSeq++}`;
      lines.push(`${dateStr},${orderId},${product.name},${amount},${channel}`);
    }
  }

  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, lines.join("\n") + "\n", "utf8");
  console.log(`Wrote ${lines.length - 1} rows to ${OUT}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
