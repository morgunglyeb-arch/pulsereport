import type { AppConfig } from "./config.js";

export interface EmailResult {
  ok: boolean;
  id?: string;
  error?: string;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function textToHtml(text: string): string {
  const escaped = escapeHtml(text);
  return `<!doctype html><html><body style="font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;line-height:1.55;color:#111;max-width:640px;margin:0 auto;padding:24px;">
<pre style="white-space:pre-wrap;font-family:inherit;font-size:15px;margin:0;">${escaped}</pre>
</body></html>`;
}

export async function sendEmail(cfg: AppConfig, subject: string, text: string): Promise<EmailResult> {
  if (!cfg.RESEND_API_KEY || !cfg.EMAIL_FROM || !cfg.EMAIL_TO) {
    return { ok: false, error: "email credentials not configured" };
  }

  const to = cfg.EMAIL_TO.split(",").map((s) => s.trim()).filter(Boolean);

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${cfg.RESEND_API_KEY}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        from: cfg.EMAIL_FROM,
        to,
        subject,
        text,
        html: textToHtml(text),
      }),
    });

    const json = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) {
      const msg = `resend ${res.status}: ${json.message ?? "unknown"}`;
      console.error(`[email] ${msg}`);
      return { ok: false, error: msg };
    }
    return { ok: true, id: json.id };
  } catch (err) {
    const msg = `email network: ${(err as Error).message}`;
    console.error(`[email] ${msg}`);
    return { ok: false, error: msg };
  }
}
