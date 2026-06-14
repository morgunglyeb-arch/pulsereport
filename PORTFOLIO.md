# PulseReport — Portfolio case study

Ready-to-paste blocks for Upwork, Fiverr, Freelancehunt, LinkedIn project section, personal portfolio site.

---

## 🇬🇧 EN — long form

**PulseReport — AI Daily Sales Report**

**Role:** Solo developer · TypeScript / Node.js · Agentic LLM systems

**Problem.** Founders and operators waste 10–15 minutes every morning digging through spreadsheets to understand yesterday. Existing AI-report templates in Zapier / Make / n8n let the LLM derive numbers, which produces wrong figures and destroys trust.

**Solution.** A small agentic pipeline written in TypeScript that separates concerns: **code computes the numbers, the LLM only writes the narrative.** The math lives in `metrics.ts`; the LLM receives finished metrics through a strict JSON schema and is forbidden from re-deriving anything. The report fans out to Telegram, Slack and Email in parallel and saves an idempotent audit snapshot.

**Stack.** TypeScript 5.6 (strict, ESM), Node.js 20, Anthropic SDK with tool-use + prompt caching, OpenAI SDK pointed at Groq's OpenAI-compatible endpoint, zod for runtime validation, googleapis for Sheets, Resend for email, native `fetch` for Telegram and Slack, GitHub Actions cron.

**Pipeline.** `fetchOrders → computeMetrics → writeSummary (Claude or Groq) → formatReport → Promise.all fan-out (Telegram + Slack + Email) → saveSnapshot`.

**Engineering highlights.**
- Deterministic KPI computation (revenue, orders, AOV, top product, %-change vs prev day and same day last week, 14-day series).
- Claude path uses `tools` + `tool_choice` + `input_schema`; Groq path uses `response_format: json_object`. Both validated through one zod schema.
- System prompt marked `cache_control: ephemeral` — re-runs reuse the prefix.
- Graceful fallback: if the LLM call fails or returns invalid JSON, a templated summary is emitted from the same metrics — pipeline never silently breaks.
- Multi-channel fan-out via `Promise.all` — success if any channel delivers.
- Idempotency: re-runs for the same date no-op; `--force` overrides.
- `OrdersSource` interface — adding Stripe / Shopify / Postgres is ~30 LOC, no downstream changes.
- Typed environment: zod parses `process.env` once at boot, invalid config fails fast.

**Outcome.** Production-ready open-source codebase. Demo instance runs daily on GitHub Actions and delivers a real report at 09:00 UTC.

**Links.**
- GitHub: `https://github.com/morgunglyeb-arch/pulsereport`
- Live site: `https://morgunglyeb-arch.github.io/pulsereport/`

---

## 🇬🇧 EN — short (Upwork bio / LinkedIn headline)

Built **PulseReport** — an agentic TypeScript pipeline that computes daily sales KPIs deterministically, lets Claude or Groq write a structured narrative, and delivers the report to Telegram, Slack and Email. Stack: TypeScript 5.6 strict, Node 20, Anthropic SDK with tool-use + prompt caching, OpenAI SDK (Groq), zod validation, Google Sheets, Resend. Demo runs on GitHub Actions cron.

---

## 🇬🇧 EN — one-liner (portfolio grid card)

**PulseReport** · Agentic TypeScript pipeline · KPIs computed by code, narrative by Claude/Groq, delivered to Telegram, Slack and Email · GitHub Actions cron · zod-validated structured output

---

## 🇺🇦 UK — long form

**PulseReport — щоденний AI-звіт продажів**

**Роль:** соло-розробник · TypeScript / Node.js · агентні LLM-системи

**Проблема.** Фаундери і операційники щоранку гають 10–15 хвилин у таблицях, щоб зрозуміти що було вчора. Готові AI-шаблони у Zapier / Make / n8n віддають обчислення LLM — це продукує вигадані цифри і вбиває довіру.

**Рішення.** Невеликий агентний пайплайн на TypeScript, в якому розділені відповідальності: **числа рахує код, LLM лише пише текст.** Математика живе у `metrics.ts`; LLM отримує готові метрики через сувору JSON-схему і не має права нічого перераховувати. Звіт паралельно йде у Telegram, Slack та Email і зберігає ідемпотентний снапшот для аудиту.

**Стек.** TypeScript 5.6 (strict, ESM), Node.js 20, Anthropic SDK з tool-use і prompt caching, OpenAI SDK націлений на Groq (OpenAI-сумісний endpoint), zod для рантайм-валідації, googleapis для Sheets, Resend для пошти, native `fetch` для Telegram і Slack, GitHub Actions cron.

**Пайплайн.** `fetchOrders → computeMetrics → writeSummary (Claude або Groq) → formatReport → Promise.all fan-out (Telegram + Slack + Email) → saveSnapshot`.

**Інженерні рішення.**
- Детермінований розрахунок KPI (виручка, замовлення, AOV, топ-товар, % до вчора і до того ж дня тиждень тому, 14-денний ряд).
- Claude — `tools` + `tool_choice` + `input_schema`; Groq — `response_format: json_object`. Обидва валідовано однією zod-схемою.
- Системний промпт із `cache_control: ephemeral` — повторні запуски перевикористовують префікс.
- Graceful fallback: якщо LLM впав або повернув битий JSON, шаблонний summary будується з тих самих метрик — пайплайн не падає тихо.
- Мультиканальна доставка через `Promise.all` — успіх якщо хоч один канал доставив.
- Ідемпотентність: повтор за ту ж дату — no-op; `--force` перевизначає.
- Інтерфейс `OrdersSource` — додавання Stripe / Shopify / Postgres це ~30 рядків, нічого далі по пайплайну змінювати не треба.
- Типізоване середовище: zod парсить `process.env` один раз на старті, невалідна конфігурація падає одразу з чіткою помилкою.

**Результат.** Production-ready open-source кодова база. Демо-інстанс щодня крутиться на GitHub Actions і доставляє реальний звіт о 09:00 UTC.

**Посилання.**
- GitHub: `https://github.com/morgunglyeb-arch/pulsereport`
- Live site: `https://morgunglyeb-arch.github.io/pulsereport/`

---

## 🇺🇦 UK — коротко

Зробив **PulseReport** — агентний TypeScript-пайплайн, який детерміновано рахує щоденні KPI продажів, дає Claude чи Groq написати структурований висновок і доставляє звіт у Telegram, Slack та Email. Стек: TypeScript 5.6 strict, Node 20, Anthropic SDK з tool-use та prompt caching, OpenAI SDK (Groq), zod-валідація, Google Sheets, Resend. Демо працює на GitHub Actions cron.

---

## Suggested GitHub `About` and topics

**Description:**
> Agentic TypeScript pipeline · daily sales KPIs computed deterministically, narrative by Claude or Groq, delivered to Telegram, Slack and Email.

**Topics:**
`typescript` `nodejs` `agentic` `claude` `anthropic` `groq` `llm` `prompt-caching` `tool-use` `zod` `telegram-bot` `slack` `resend` `google-sheets` `daily-report` `kpi` `sales-analytics` `multi-channel` `idempotent` `github-actions`

## What to highlight in Upwork / Fiverr / Freelancehunt profile

- "Built an agentic LLM pipeline in TypeScript — production patterns: tool-use, prompt caching, zod-validated structured output, graceful LLM fallback, idempotent runs, multi-channel fan-out."
- "Multi-provider abstraction over Anthropic and Groq with one env-var switch."
- "Plug-in adapter pattern for data sources (Sheets, CSV, easily Stripe / Shopify / Postgres)."
- "Production deployment patterns: GitHub Actions cron, secret management, audit JSON snapshots."

---

## Contact

**Glyeb Morgun**
📧 [morgunglyeb@gmail.com](mailto:morgunglyeb@gmail.com)
🔗 [github.com/morgunglyeb-arch](https://github.com/morgunglyeb-arch)

Open to TypeScript / Node.js / agentic LLM contracts.
