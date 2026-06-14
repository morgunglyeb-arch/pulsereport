<div align="center">

# 📊 PulseReport

**Agentic TypeScript pipeline that computes daily sales KPIs deterministically, lets Claude or Groq write a narrative, and fans the report out to Telegram, Slack and Email.**

[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Node](https://img.shields.io/badge/Node-20+-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Claude](https://img.shields.io/badge/Anthropic-Claude_Sonnet_4.6-d97757)](https://www.anthropic.com/)
[![Groq](https://img.shields.io/badge/Groq-gpt--oss--120b-f55036)](https://groq.com/)
[![License](https://img.shields.io/badge/license-MIT-22c55e)](#license)

[Live demo](https://morgunglyeb-arch.github.io/pulsereport/) · [Case study](./PORTFOLIO.md) · [Architecture](#architecture)

</div>

---

## What it does

Every morning the pipeline:

1. **Fetches orders** from Google Sheets or CSV (adapter interface — Stripe, Shopify, Postgres take ~30 LOC).
2. **Computes KPIs in code** — revenue, orders, AOV, top product, % vs prev day and same day last week, 14-day series.
3. **Writes the narrative** with Claude (tool-use + JSON schema + `cache_control`) or Groq (`response_format: json_object`). Strictly forbidden from re-deriving numbers.
4. **Validates** the AI output with zod; falls back to a deterministic template if the call fails.
5. **Fans out** to Telegram + Slack + Email via `Promise.all` — any subset configurable.
6. **Saves an audit snapshot** to `data/reports.json`. Re-runs are idempotent per date.

The system **never lets the LLM compute numbers** — math lives in `metrics.ts`, the LLM only writes prose.

## Architecture

```mermaid
flowchart LR
    A[Orders source<br/>Sheets / CSV] --> B[fetchOrders]
    B --> C[computeMetrics<br/>deterministic math]
    C --> D{LLM provider}
    D -->|Claude| E[tool-use<br/>+ cache_control]
    D -->|Groq| F[json_object<br/>response_format]
    E --> G[zod validation]
    F --> G
    G --> H[formatReport<br/>en-US locale]
    H --> I[Promise.all fan-out]
    I --> J[Telegram]
    I --> K[Slack]
    I --> L[Email · Resend]
    G -. on failure .-> M[fallbackSummary]
    M --> H
    H --> N[saveSnapshot<br/>idempotency]
```

## Stack

- **Language:** TypeScript 5.6, ESM, strict mode, `noUncheckedIndexedAccess`
- **Runtime:** Node.js 20+, `tsx` for dev
- **LLM:** [`@anthropic-ai/sdk`](https://github.com/anthropics/anthropic-sdk-typescript) (tool-use, prompt caching) and [`openai`](https://github.com/openai/openai-node) pointing at Groq's OpenAI-compatible endpoint
- **Validation:** [`zod`](https://zod.dev/) — typed runtime guards on every LLM response
- **Sources:** [`googleapis`](https://github.com/googleapis/google-api-nodejs-client) with JWT service-account auth, custom CSV parser
- **Delivery:** native `fetch` to Telegram Bot API, Slack incoming webhooks, [Resend](https://resend.com/) REST API
- **Schedule:** GitHub Actions cron (free) or `node-cron` on a VPS
- **Tooling:** zero bundler — direct `tsx` execution; `tsc --noEmit` for type checking

## Quick start

```bash
git clone https://github.com/morgunglyeb-arch/pulsereport
cd pulsereport
npm install
cp .env.example .env             # fill keys (or skip and use --dry)
npm run gen:demo                 # generates 198-row seeded CSV
npm run report -- --dry          # prints the formatted report
npm run report                   # sends to Telegram / Slack / Email
npm run report -- --force        # overrides idempotency for today
npm run report -- --date=2026-06-08 --dry
```

## Project layout

```
src/
  index.ts        CLI + runDailyReport orchestrator
  config.ts       zod-validated env config + channel detection
  sources.ts      OrdersSource interface, CSV + Google Sheets adapters
  metrics.ts      deterministic KPI computation
  ai.ts           Claude / Groq adapter with structured output + fallback
  report.ts       Telegram-friendly text formatter
  telegram.ts     Bot API client
  slack.ts        webhook client
  email.ts        Resend REST client (text + auto-HTML)
  store.ts        JSON snapshot + idempotency check
scripts/
  gen-demo-csv.ts seeded generator: 14 days × growth × seasonality
data/
  orders.csv      generated demo dataset
  reports.json    audit trail (gitignored)
docs/             live demo site (GitHub Pages)
.github/workflows/daily.yml  cron schedule
```

## Engineering highlights

- **Deterministic by design.** All math in [`src/metrics.ts`](src/metrics.ts). The LLM receives finished metrics and is instructed not to derive anything new — verified with a regression in production.
- **Strict structured output.** Claude path uses `tools` + `tool_choice` + `input_schema`; Groq path uses `response_format: json_object`. Both validated through one zod schema.
- **Prompt caching.** Anthropic system prompt is marked `cache_control: { type: "ephemeral" }` — typical re-run reuses the prefix, cutting input tokens significantly.
- **Graceful degradation.** If the LLM call fails or returns invalid JSON, [`fallbackSummary`](src/ai.ts) emits a templated readout from the same metrics so the pipeline never silently breaks.
- **Multi-channel fan-out** via `Promise.all`. Any subset of Telegram + Slack + Email; pipeline succeeds if at least one channel delivers.
- **Idempotent.** [`hasReportFor`](src/store.ts) checks the snapshot store before sending; `--force` bypasses.
- **Extensible source adapters.** Adding Stripe/Shopify/Postgres is ~30 LOC behind [`OrdersSource`](src/sources.ts) — no downstream changes.
- **Typed env.** [`zod`](src/config.ts) parses `process.env` once at boot; invalid configuration fails fast with a clear error.

## Live demo

A demo instance runs daily on GitHub Actions and pings the project owner's Telegram with a synthetic dataset. Snapshot:

> 📊 Daily Sales Pulse (Tue, Jun 9, 2026)
>
> Revenue at $1,606.76 drops 20.47% from yesterday but stays 24.42% above last week
>
> 💰 Revenue: $1,606.76 (-20.47% vs prev day, +24.42% vs last week)
> 🛍️ Orders: 17 · 🧾 Avg order: $94.52
> 🔝 Top product: Nimbus Sneakers ($493.19)
>
> Today's revenue is $1,606.76, a 20.47% decline versus the previous day, while still 24.42% higher than the same day last week.
>
> Highlights:
> • Orders fell to 17, pulling the average order value to $94.52
> • Nimbus Sneakers generated $493.19, the largest single-product contribution
> • Weekly momentum is positive, with revenue up 24.42% compared to last week
>
> 👉 Launch a limited-time discount on Nimbus Sneakers tomorrow to capitalize on its strong performance.

## Schedule

GitHub Actions cron at `0 9 * * *` UTC — see [`.github/workflows/daily.yml`](.github/workflows/daily.yml). Add `ANTHROPIC_API_KEY` / `GROQ_API_KEY`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` (and optional Slack / Resend / Sheets) to repo secrets.

For sub-minute timing, swap to `node-cron` on a small VPS — same `runDailyReport()` entry point.

## What this project demonstrates

- Agentic pipeline design with a single strict LLM call (instead of a tool-use loop) for predictable, debuggable behavior
- Production patterns for LLM apps: structured output, schema validation, prompt caching, graceful fallback
- Clean source-adapter interface for plug-and-play data integration
- Multi-channel delivery with partial-failure tolerance
- Idempotency + audit-trail design for one-shot scheduled jobs
- Zero-runtime-dependency type safety end-to-end (env → AI response → file IO)

## Roadmap

- Stripe / Shopify / Postgres adapters
- Anomaly detector that emits a separate alert when revenue moves > σ
- Weekly / monthly digest mode
- Per-segment splits (channel, product group, location)
- Static HTML dashboard snapshot (14-day chart) generated alongside the message
- Bot commands: `/report`, `/digest week`, `/metric revenue`

## Contact

Glyeb Morgun · [morgunglyeb@gmail.com](mailto:morgunglyeb@gmail.com) · [github.com/morgunglyeb-arch](https://github.com/morgunglyeb-arch)

Open to TypeScript / Node.js / agentic LLM contracts.

## License

MIT © Glyeb Morgun
