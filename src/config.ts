import "dotenv/config";
import { z } from "zod";

const schema = z.object({
  LLM_PROVIDER: z.enum(["anthropic", "groq"]).default("anthropic"),
  ANTHROPIC_API_KEY: z.string().optional(),
  ANTHROPIC_MODEL: z.string().default("claude-sonnet-4-6"),
  GROQ_API_KEY: z.string().optional(),
  GROQ_MODEL: z.string().default("openai/gpt-oss-120b"),

  TELEGRAM_BOT_TOKEN: z.string().optional(),
  TELEGRAM_CHAT_ID: z.string().optional(),

  // Optional extra delivery channels (Pro tier)
  SLACK_WEBHOOK_URL: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  EMAIL_TO: z.string().optional(),

  // Optional branding (Agency / White Label tier)
  BRAND_NAME: z.string().default("Daily Sales Pulse"),

  DATA_SOURCE: z.enum(["csv", "sheets"]).default("csv"),
  CSV_PATH: z.string().default("data/orders.csv"),
  GOOGLE_SHEETS_ID: z.string().optional(),
  GOOGLE_SERVICE_ACCOUNT_JSON: z.string().optional(),
  GOOGLE_SHEETS_RANGE: z.string().default("orders!A1:E"),

  SNAPSHOT_PATH: z.string().default("data/reports.json"),
});

export type AppConfig = z.infer<typeof schema>;

export function loadConfig(): AppConfig {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    console.error("Invalid environment configuration:", parsed.error.flatten().fieldErrors);
    process.exit(1);
  }
  return parsed.data;
}

export function assertLLMReady(cfg: AppConfig): void {
  if (cfg.LLM_PROVIDER === "anthropic" && !cfg.ANTHROPIC_API_KEY) {
    throw new Error("LLM_PROVIDER=anthropic but ANTHROPIC_API_KEY is not set.");
  }
  if (cfg.LLM_PROVIDER === "groq" && !cfg.GROQ_API_KEY) {
    throw new Error("LLM_PROVIDER=groq but GROQ_API_KEY is not set.");
  }
}

export function enabledChannels(cfg: AppConfig): { telegram: boolean; slack: boolean; email: boolean } {
  return {
    telegram: Boolean(cfg.TELEGRAM_BOT_TOKEN && cfg.TELEGRAM_CHAT_ID),
    slack: Boolean(cfg.SLACK_WEBHOOK_URL),
    email: Boolean(cfg.RESEND_API_KEY && cfg.EMAIL_FROM && cfg.EMAIL_TO),
  };
}

export function assertAnyChannelReady(cfg: AppConfig): void {
  const c = enabledChannels(cfg);
  if (!c.telegram && !c.slack && !c.email) {
    throw new Error("No delivery channel configured. Set TELEGRAM_*, SLACK_WEBHOOK_URL, or RESEND_API_KEY + EMAIL_*.");
  }
}
