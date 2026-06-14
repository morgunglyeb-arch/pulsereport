import type { AppConfig } from "./config.js";

export interface SendResult {
  ok: boolean;
  message_id?: number;
  error?: string;
}

export async function sendTelegram(cfg: AppConfig, text: string): Promise<SendResult> {
  if (!cfg.TELEGRAM_BOT_TOKEN || !cfg.TELEGRAM_CHAT_ID) {
    return { ok: false, error: "telegram credentials not configured" };
  }

  const url = `https://api.telegram.org/bot${cfg.TELEGRAM_BOT_TOKEN}/sendMessage`;
  const body = {
    chat_id: cfg.TELEGRAM_CHAT_ID,
    text,
    disable_web_page_preview: true,
  };

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch (err) {
    const msg = `network error: ${(err as Error).message}`;
    console.error(`[telegram] ${msg}`);
    return { ok: false, error: msg };
  }

  const json = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    description?: string;
    result?: { message_id?: number };
  };

  if (!res.ok || !json.ok) {
    const msg = `telegram api ${res.status}: ${json.description ?? "unknown"}`;
    console.error(`[telegram] ${msg}`);
    return { ok: false, error: msg };
  }

  return { ok: true, message_id: json.result?.message_id };
}
