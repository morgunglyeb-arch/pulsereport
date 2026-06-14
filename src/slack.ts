import type { AppConfig } from "./config.js";

export interface SlackResult {
  ok: boolean;
  error?: string;
}

export async function sendSlack(cfg: AppConfig, text: string): Promise<SlackResult> {
  if (!cfg.SLACK_WEBHOOK_URL) return { ok: false, error: "slack webhook not configured" };

  try {
    const res = await fetch(cfg.SLACK_WEBHOOK_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      const msg = `slack ${res.status}: ${body.slice(0, 200)}`;
      console.error(`[slack] ${msg}`);
      return { ok: false, error: msg };
    }
    return { ok: true };
  } catch (err) {
    const msg = `slack network: ${(err as Error).message}`;
    console.error(`[slack] ${msg}`);
    return { ok: false, error: msg };
  }
}
