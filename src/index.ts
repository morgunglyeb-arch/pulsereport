import { loadConfig, assertLLMReady, assertAnyChannelReady, enabledChannels } from "./config.js";
import { fetchOrders } from "./sources.js";
import { computeMetrics } from "./metrics.js";
import { writeSummary, fallbackSummary } from "./ai.js";
import { formatReport } from "./report.js";
import { sendTelegram } from "./telegram.js";
import { sendSlack } from "./slack.js";
import { sendEmail } from "./email.js";
import { hasReportFor, saveSnapshot } from "./store.js";

interface CliFlags {
  dry: boolean;
  force: boolean;
  date?: string;
}

function parseFlags(argv: string[]): CliFlags {
  const flags: CliFlags = { dry: false, force: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--dry") flags.dry = true;
    else if (a === "--force") flags.force = true;
    else if (a === "--date") flags.date = argv[++i];
    else if (a?.startsWith("--date=")) flags.date = a.slice("--date=".length);
  }
  return flags;
}

export async function runDailyReport(flags: CliFlags = { dry: false, force: false }): Promise<void> {
  const cfg = loadConfig();

  console.log(`[pulse] starting (provider=${cfg.LLM_PROVIDER}, source=${cfg.DATA_SOURCE}, dry=${flags.dry}, force=${flags.force})`);

  // 1. fetch orders
  const orders = await fetchOrders(cfg);
  console.log(`[pulse] fetched ${orders.length} orders`);

  // 2. compute metrics (deterministic)
  const metrics = computeMetrics(orders, flags.date);
  console.log(`[pulse] metrics for ${metrics.date}: revenue=$${metrics.revenue}, orders=${metrics.orders}`);

  // 3. idempotency check
  if (!flags.force && !flags.dry) {
    if (await hasReportFor(cfg.SNAPSHOT_PATH, metrics.date)) {
      console.log(`[pulse] report for ${metrics.date} already exists — skipping. Use --force to override.`);
      return;
    }
  }

  // 4. AI summary (with fallback baked in)
  let summary;
  try {
    assertLLMReady(cfg);
    summary = await writeSummary(cfg, metrics);
  } catch (err) {
    console.warn(`[pulse] ${(err as Error).message} — using fallback summary.`);
    summary = fallbackSummary(metrics);
  }

  // 5. format report
  const text = formatReport(metrics, summary, cfg.BRAND_NAME);

  if (flags.dry) {
    console.log("\n--- DRY RUN OUTPUT ---\n");
    console.log(text);
    console.log("\n--- END ---\n");
    return;
  }

  // 6. fan out to all configured delivery channels
  assertAnyChannelReady(cfg);
  const ch = enabledChannels(cfg);
  const subject = `${cfg.BRAND_NAME} — ${metrics.date}`;

  const [tg, slack, email] = await Promise.all([
    ch.telegram ? sendTelegram(cfg, text) : Promise.resolve(null),
    ch.slack ? sendSlack(cfg, text) : Promise.resolve(null),
    ch.email ? sendEmail(cfg, subject, text) : Promise.resolve(null),
  ]);

  if (tg) console.log(`[pulse] telegram: ${tg.ok ? `ok (message_id=${tg.message_id})` : `FAIL — ${tg.error}`}`);
  if (slack) console.log(`[pulse] slack:    ${slack.ok ? "ok" : `FAIL — ${slack.error}`}`);
  if (email) console.log(`[pulse] email:    ${email.ok ? `ok (id=${email.id})` : `FAIL — ${email.error}`}`);

  const anyOk = [tg, slack, email].some((r) => r?.ok);
  if (!anyOk) {
    throw new Error("All configured channels failed to deliver.");
  }

  // 7. save snapshot
  await saveSnapshot(cfg.SNAPSHOT_PATH, {
    date: metrics.date,
    sent_at: new Date().toISOString(),
    metrics,
    summary,
    message_id: tg?.message_id,
  });
  console.log(`[pulse] snapshot saved to ${cfg.SNAPSHOT_PATH}`);
}

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  const flags = parseFlags(process.argv.slice(2));
  runDailyReport(flags).catch((err) => {
    console.error("[pulse] fatal:", err);
    process.exit(1);
  });
}
