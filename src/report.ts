import type { Metrics } from "./metrics.js";
import type { Summary } from "./ai.js";

function fmtMoney(n: number): string {
  return n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

function fmtPct(n: number | null): string {
  if (n == null) return "n/a";
  const sign = n >= 0 ? "+" : "";
  return `${sign}${n}%`;
}

function fmtDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
  return dt.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function formatReport(metrics: Metrics, summary: Summary, brand = "Daily Sales Pulse"): string {
  const prevDayPct = fmtPct(metrics.pct_vs_prev_day);
  const weekPct = fmtPct(metrics.pct_vs_last_week);

  const lines = [
    `📊 ${brand} (${fmtDate(metrics.date)})`,
    ``,
    summary.headline,
    ``,
    `💰 Revenue: ${fmtMoney(metrics.revenue)} (${prevDayPct} vs prev day, ${weekPct} vs last week)`,
    `🛍️ Orders: ${metrics.orders}`,
    `🧾 Avg order: ${fmtMoney(metrics.aov)}`,
    `🔝 Top product: ${metrics.top_product} (${fmtMoney(metrics.top_product_revenue)})`,
    ``,
    summary.summary,
    ``,
    `Highlights:`,
    ...summary.highlights.map((h) => `• ${h}`),
    ``,
    `👉 ${summary.recommendation}`,
  ];

  return lines.join("\n");
}
