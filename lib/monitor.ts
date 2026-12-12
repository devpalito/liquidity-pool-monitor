export type PoolRecord = {
  pool?: string;
  chain?: string;
  project?: string;
  symbol?: string;
  tvlUsd: number;
  apy: number;
  apyBase?: number | null;
  apyReward?: number | null;
  stablecoin?: boolean;
};

export async function loadPools() {
  const endpoint = process.env.MARKET_DATA_API_URL || "https://yields.llama.fi/pools";
  const response = await fetch(endpoint, {
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`Pool provider returned HTTP ${response.status}`);
  const payload = await response.json();
  const data = Array.isArray(payload?.data) ? payload.data : [];
  const pools = data
    .filter((p: Record<string, unknown>) =>
      typeof p.tvlUsd === "number" && Number.isFinite(p.tvlUsd) &&
      typeof p.apy === "number" && Number.isFinite(p.apy)
    )
    .sort((a: PoolRecord, b: PoolRecord) => b.tvlUsd - a.tvlUsd)
    .slice(0, 100) as PoolRecord[];
  if (!pools.length) throw new Error("Pool provider returned no valid pool records");
  return { pools, updatedAt: new Date().toISOString(), provider: "DefiLlama" };
}

export async function sendMonitorAlert(trigger: "scheduled" | "test") {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) throw new Error("Telegram bot token or chat ID is missing");

  const { pools, updatedAt, provider } = await loadPools();
  const shortlist = [...pools]
    .filter((p) => p.tvlUsd >= 100000)
    .sort((a, b) => b.apy - a.apy)
    .slice(0, 3);

  const lines = shortlist.map((p, i) =>
    `${i + 1}. ${p.project || "Unknown protocol"} / ${p.symbol || "Unknown asset"} (${p.chain || "Unknown chain"}) — APY ${p.apy.toFixed(2)}%, TVL $${Math.round(p.tvlUsd).toLocaleString("en-US")}`
  );
  const message = [
    trigger === "test" ? "🧪 Liquidity Pool Monitor — TEST ALERT" : "📊 Liquidity Pool Monitor — 2-hour update",
    `Data source: ${provider}`,
    `Pools scanned: ${pools.length}`,
    `Updated: ${updatedAt}`,
    "",
    lines.length ? lines.join("\n") : "No pools met the current TVL filter.",
    "",
    "Research only — APY is variable, not guaranteed. No trades were executed; all transactions remain approval-only.",
  ].join("\n");

  const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text: message, disable_web_page_preview: true }),
    signal: AbortSignal.timeout(15000),
  });
  const result = await response.json();
  if (!response.ok || !result?.ok) {
    console.error("Telegram delivery failed", { status: response.status, description: result?.description });
    throw new Error(`Telegram delivery failed: ${result?.description || response.status}`);
  }
  return {
    provider,
    poolsScanned: pools.length,
    shortlisted: shortlist.length,
    updatedAt,
    telegramMessageId: result?.result?.message_id ?? null,
  };
}