import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";
import { z } from "zod";
import type { AppConfig } from "./config.js";
import type { Metrics } from "./metrics.js";

export const SummarySchema = z.object({
  headline: z.string().min(3).max(140),
  summary: z.string().min(10).max(600),
  highlights: z.array(z.string().min(2).max(160)).length(3),
  recommendation: z.string().min(5).max(280),
});
export type Summary = z.infer<typeof SummarySchema>;

const SYSTEM_PROMPT = `You are a senior sales analyst writing a daily pulse for the business owner.

The metrics object is ALREADY computed deterministically by code. You MUST:
- Never recalculate, estimate, or invent numbers.
- Use the provided figures exactly (revenue, orders, aov, pct_vs_prev_day, etc.).
- Reference numbers verbatim. If a value is null, do not invent a trend.
- Do NOT derive new figures from the metrics — no division, no implied prior-day totals, no shares of total, no projections. If a number is not literally present in the JSON, do not mention it.
- Be clear, confident, no fluff, no hedging.

Output a JSON object with:
- "headline": one punchy line (<=120 chars), present tense.
- "summary": 2-3 sentences naming the revenue number and the trend vs the previous day.
- "highlights": exactly 3 short bullets — concrete observations grounded in metrics.
- "recommendation": one actionable next step for tomorrow.`;

const TOOL_NAME = "emit_summary";
const TOOL_SCHEMA = {
  type: "object" as const,
  properties: {
    headline: { type: "string", maxLength: 140 },
    summary: { type: "string", maxLength: 600 },
    highlights: {
      type: "array",
      items: { type: "string", maxLength: 160 },
      minItems: 3,
      maxItems: 3,
    },
    recommendation: { type: "string", maxLength: 280 },
  },
  required: ["headline", "summary", "highlights", "recommendation"],
  additionalProperties: false,
};

export function fallbackSummary(m: Metrics): Summary {
  const trend =
    m.pct_vs_prev_day == null
      ? "no prior-day baseline"
      : `${m.pct_vs_prev_day >= 0 ? "+" : ""}${m.pct_vs_prev_day}% vs previous day`;
  return {
    headline: `Daily revenue: $${m.revenue.toLocaleString("en-US")} (${trend})`,
    summary: `Revenue today reached $${m.revenue.toLocaleString("en-US")} across ${m.orders} orders (${trend}). Average order value sat at $${m.aov.toLocaleString("en-US")}. Top product was ${m.top_product}.`,
    highlights: [
      `${m.orders} orders, AOV $${m.aov.toLocaleString("en-US")}`,
      `Top product: ${m.top_product} ($${m.top_product_revenue.toLocaleString("en-US")})`,
      m.pct_vs_last_week == null
        ? "No same-day baseline last week"
        : `${m.pct_vs_last_week >= 0 ? "+" : ""}${m.pct_vs_last_week}% vs same day last week`,
    ],
    recommendation:
      m.pct_vs_prev_day != null && m.pct_vs_prev_day < 0
        ? `Investigate the drop vs previous day; double down on ${m.top_product} which is still pulling weight.`
        : `Keep momentum on ${m.top_product}; consider promoting it across top channels tomorrow.`,
  };
}

async function callAnthropic(cfg: AppConfig, metrics: Metrics): Promise<Summary> {
  const client = new Anthropic({ apiKey: cfg.ANTHROPIC_API_KEY });

  const res = await client.messages.create({
    model: cfg.ANTHROPIC_MODEL,
    max_tokens: 1024,
    system: [
      {
        type: "text",
        text: SYSTEM_PROMPT,
        cache_control: { type: "ephemeral" },
      },
    ],
    tools: [
      {
        name: TOOL_NAME,
        description: "Emit the structured daily summary.",
        input_schema: TOOL_SCHEMA,
      },
    ],
    tool_choice: { type: "tool", name: TOOL_NAME },
    messages: [
      {
        role: "user",
        content: `Here are the metrics (use exactly): \n${JSON.stringify(metrics, null, 2)}`,
      },
    ],
  });

  const toolUse = res.content.find((b) => b.type === "tool_use");
  if (!toolUse || toolUse.type !== "tool_use") {
    throw new Error("Anthropic response did not contain tool_use block.");
  }
  return SummarySchema.parse(toolUse.input);
}

async function callGroq(cfg: AppConfig, metrics: Metrics): Promise<Summary> {
  const client = new OpenAI({
    apiKey: cfg.GROQ_API_KEY,
    baseURL: "https://api.groq.com/openai/v1",
  });

  const res = await client.chat.completions.create({
    model: cfg.GROQ_MODEL,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      {
        role: "user",
        content:
          "Return ONLY a JSON object with keys: headline, summary, highlights (array of exactly 3 strings), recommendation. Metrics:\n" +
          JSON.stringify(metrics, null, 2),
      },
    ],
  });

  const text = res.choices[0]?.message?.content ?? "";
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    throw new Error(`Groq response was not valid JSON: ${(err as Error).message}`);
  }
  return SummarySchema.parse(parsed);
}

export async function writeSummary(cfg: AppConfig, metrics: Metrics): Promise<Summary> {
  try {
    if (cfg.LLM_PROVIDER === "groq") return await callGroq(cfg, metrics);
    return await callAnthropic(cfg, metrics);
  } catch (err) {
    console.warn(`[ai] LLM call failed, using fallback summary: ${(err as Error).message}`);
    return fallbackSummary(metrics);
  }
}
