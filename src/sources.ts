import { readFile } from "node:fs/promises";
import { google } from "googleapis";
import type { AppConfig } from "./config.js";

export interface Order {
  date: string;       // YYYY-MM-DD
  order_id: string;
  product: string;
  amount: number;     // in major currency units (e.g. dollars)
  channel: string;
}

export interface OrdersSource {
  fetchOrders(): Promise<Order[]>;
}

function parseAmount(raw: string): number {
  // strip everything except digits, dot, minus
  const cleaned = raw.replace(/[^0-9.\-]/g, "");
  const n = Number.parseFloat(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function normalizeDate(raw: string): string {
  const trimmed = raw.trim();
  // already YYYY-MM-DD?
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  // attempt Date parsing as a fallback (e.g. MM/DD/YYYY, ISO)
  const d = new Date(trimmed);
  if (Number.isNaN(d.getTime())) return trimmed;
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function parseCsv(text: string): Order[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];

  const header = lines[0]!.split(",").map((h) => h.trim().toLowerCase());
  const idx = {
    date: header.indexOf("date"),
    order_id: header.indexOf("order_id"),
    product: header.indexOf("product"),
    amount: header.indexOf("amount"),
    channel: header.indexOf("channel"),
  };
  if (idx.date < 0 || idx.amount < 0) {
    throw new Error("CSV must contain at least 'date' and 'amount' columns.");
  }

  const rows: Order[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]!);
    if (cols.length < header.length) continue;
    rows.push({
      date: normalizeDate(cols[idx.date] ?? ""),
      order_id: (cols[idx.order_id] ?? "").trim() || `row-${i}`,
      product: (cols[idx.product] ?? "").trim() || "unknown",
      amount: parseAmount(cols[idx.amount] ?? "0"),
      channel: (cols[idx.channel] ?? "").trim() || "unknown",
    });
  }
  return rows;
}

function splitCsvLine(line: string): string[] {
  // simple CSV splitter that tolerates quoted fields
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      out.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

class CsvSource implements OrdersSource {
  constructor(private readonly path: string) {}
  async fetchOrders(): Promise<Order[]> {
    const text = await readFile(this.path, "utf8");
    return parseCsv(text);
  }
}

class SheetsSource implements OrdersSource {
  constructor(
    private readonly sheetId: string,
    private readonly serviceAccountJson: string,
    private readonly range: string,
  ) {}

  async fetchOrders(): Promise<Order[]> {
    let creds: { client_email?: string; private_key?: string };
    try {
      creds = JSON.parse(this.serviceAccountJson);
    } catch (err) {
      throw new Error(`GOOGLE_SERVICE_ACCOUNT_JSON is not valid JSON: ${(err as Error).message}`);
    }
    if (!creds.client_email || !creds.private_key) {
      throw new Error("Service account JSON missing client_email/private_key.");
    }

    const auth = new google.auth.JWT({
      email: creds.client_email,
      key: creds.private_key,
      scopes: ["https://www.googleapis.com/auth/spreadsheets.readonly"],
    });

    const sheets = google.sheets({ version: "v4", auth });
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId: this.sheetId,
      range: this.range,
    });

    const values = res.data.values ?? [];
    if (values.length === 0) return [];

    // Convert rows to CSV-style text so we reuse parser
    const csv = values.map((row) => row.map((c) => String(c ?? "")).join(",")).join("\n");
    return parseCsv(csv);
  }
}

export function buildSource(cfg: AppConfig): OrdersSource {
  if (cfg.DATA_SOURCE === "sheets") {
    if (!cfg.GOOGLE_SHEETS_ID || !cfg.GOOGLE_SERVICE_ACCOUNT_JSON) {
      throw new Error("DATA_SOURCE=sheets requires GOOGLE_SHEETS_ID and GOOGLE_SERVICE_ACCOUNT_JSON.");
    }
    return new SheetsSource(cfg.GOOGLE_SHEETS_ID, cfg.GOOGLE_SERVICE_ACCOUNT_JSON, cfg.GOOGLE_SHEETS_RANGE);
  }
  return new CsvSource(cfg.CSV_PATH);
}

export async function fetchOrders(cfg: AppConfig): Promise<Order[]> {
  return buildSource(cfg).fetchOrders();
}
