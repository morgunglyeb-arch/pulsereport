import type { Order } from "./sources.js";

export interface DailySeriesPoint {
  date: string;
  revenue: number;
}

export interface Metrics {
  date: string;                  // the "today" date we report on
  revenue: number;
  orders: number;
  aov: number;                   // average order value
  top_product: string;
  top_product_revenue: number;
  pct_vs_prev_day: number | null;
  pct_vs_last_week: number | null;
  last_14_days: DailySeriesPoint[];
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function pctChange(now: number, prev: number): number | null {
  if (prev <= 0) return null;
  return round2(((now - prev) / prev) * 100);
}

function bucketByDay(orders: Order[]): Map<string, Order[]> {
  const m = new Map<string, Order[]>();
  for (const o of orders) {
    if (!o.date) continue;
    const list = m.get(o.date);
    if (list) list.push(o);
    else m.set(o.date, [o]);
  }
  return m;
}

function addDays(iso: string, delta: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
  dt.setUTCDate(dt.getUTCDate() + delta);
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

function revenueOf(list: Order[] | undefined): number {
  if (!list) return 0;
  let s = 0;
  for (const o of list) s += o.amount;
  return s;
}

export function computeMetrics(orders: Order[], referenceDate?: string): Metrics {
  if (orders.length === 0) {
    const today = referenceDate ?? new Date().toISOString().slice(0, 10);
    return {
      date: today,
      revenue: 0,
      orders: 0,
      aov: 0,
      top_product: "n/a",
      top_product_revenue: 0,
      pct_vs_prev_day: null,
      pct_vs_last_week: null,
      last_14_days: Array.from({ length: 14 }, (_, i) => ({
        date: addDays(today, i - 13),
        revenue: 0,
      })),
    };
  }

  const byDay = bucketByDay(orders);
  const allDates = [...byDay.keys()].sort();
  const today = referenceDate ?? allDates[allDates.length - 1]!;

  const todayOrders = byDay.get(today) ?? [];
  const prevDay = addDays(today, -1);
  const lastWeek = addDays(today, -7);

  const revenue = round2(revenueOf(todayOrders));
  const ordersCount = todayOrders.length;
  const aov = ordersCount > 0 ? round2(revenue / ordersCount) : 0;

  // top product by revenue today
  const productAgg = new Map<string, number>();
  for (const o of todayOrders) {
    productAgg.set(o.product, (productAgg.get(o.product) ?? 0) + o.amount);
  }
  let topProduct = "n/a";
  let topRev = 0;
  for (const [p, r] of productAgg) {
    if (r > topRev) {
      topRev = r;
      topProduct = p;
    }
  }

  const series: DailySeriesPoint[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = addDays(today, -i);
    series.push({ date: d, revenue: round2(revenueOf(byDay.get(d))) });
  }

  return {
    date: today,
    revenue,
    orders: ordersCount,
    aov,
    top_product: topProduct,
    top_product_revenue: round2(topRev),
    pct_vs_prev_day: pctChange(revenue, revenueOf(byDay.get(prevDay))),
    pct_vs_last_week: pctChange(revenue, revenueOf(byDay.get(lastWeek))),
    last_14_days: series,
  };
}
