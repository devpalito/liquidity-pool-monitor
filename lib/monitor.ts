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

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function withRetry<T>(label: string, operation: () => Promise<T>, attempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      console.error(`${label} attempt ${attempt}/${attempts} failed`, error);
      if (attempt < attempts) await sleep(700 * attempt);
    }
  }
  throw lastError instanceof Error ? lastError : new Error(`${label} failed after ${attempts} attempts`);
}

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

async function telegramRequest(token: string, method: string, body: BodyInit) {
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: typeof body === "string" ? { "Content-Type": "application/json" } : undefined,
    body,
    signal: AbortSignal.timeout(25000),
  });
  const result = await response.json();
  if (!response.ok || !result?.ok) {
    throw new Error(`Telegram ${method} failed: ${result?.description || response.status}`);
  }
  return result.result;
}

function money(value: number) {
  return `$${Math.round(value).toLocaleString("en-US")}`;
}

async function renderChart(chartConfig: object): Promise<ArrayBuffer> {
  return withRetry("Chart rendering", async () => {
    const response = await fetch("https://quickchart.io/chart", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "image/png" },
      body: JSON.stringify({ chart: chartConfig, width: 1200, height: 800, format: "png", backgroundColor: "#101b15", version: "4" }),
      signal: AbortSignal.timeout(25000),
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`Chart renderer returned HTTP ${response.status}`);
    const type = response.headers.get("content-type") || "";
    if (!type.includes("image/png")) {
      const detail = (await response.text()).slice(0, 240);
      throw new Error(`Chart renderer did not return PNG (content-type: ${type || "missing"}): ${detail}`);
    }
    const bytes = await response.arrayBuffer();
    const signature = new Uint8Array(bytes.slice(0, 8));
    const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];
    if (bytes.byteLength < 1000 || !pngSignature.every((byte, i) => signature[i] === byte)) {
      throw new Error("Chart renderer returned an invalid or empty PNG");
    }
    return bytes;
  });
}

export async function sendMonitorAlert(trigger: "scheduled" | "test") {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) throw new Error("Telegram bot token or chat ID is missing");

  const { pools, updatedAt, provider } = await loadPools();
  const shortlist = pools
    .filter((p) => p.tvlUsd >= 100000)
    .sort((a, b) => b.apy - a.apy)
    .slice(0, 10);
  if (!shortlist.length) throw new Error("No pools meet the $100,000 TVL threshold; refusing to send an incomplete chart report.");

  const chartConfig = {
    type: "bar",
    data: {
      labels: shortlist.map((p) => `${p.project || "Pool"} · ${p.symbol || "Asset"}`),
      datasets: [{
        label: "Reported APY (%)",
        data: shortlist.map((p) => Number(p.apy.toFixed(2))),
        backgroundColor: "#a8ed55",
        borderColor: "#70bd2f",
        borderWidth: 1,
      }],
    },
    options: {
      indexAxis: "y",
      plugins: {
        title: { display: true, text: "Top liquidity pool APY · live provider snapshot", color: "#f4f7f2", font: { size: 20 } },
        legend: { labels: { color: "#f4f7f2" } },
      },
      scales: {
        x: { beginAtZero: true, title: { display: true, text: "APY (%)", color: "#f4f7f2" }, ticks: { color: "#d7e1d4" }, grid: { color: "#314238" } },
        y: { ticks: { color: "#f4f7f2" }, grid: { display: false } },
      },
    },
  };

  const reportRows = shortlist.map((p, i) => {
    const base = typeof p.apyBase === "number" ? `${p.apyBase.toFixed(2)}%` : "not reported";
    const reward = typeof p.apyReward === "number" ? `${p.apyReward.toFixed(2)}%` : "not reported";
    return [
      `${i + 1}. ${p.project || "Unknown protocol"} / ${p.symbol || "Unknown asset"}`,
      `   Chain: ${p.chain || "Unknown"} · APY: ${p.apy.toFixed(2)}%`,
      `   Base APY: ${base} · Reward APY: ${reward}`,
      `   TVL: ${money(p.tvlUsd)} · Stablecoin pool: ${p.stablecoin === true ? "Yes" : p.stablecoin === false ? "No" : "Not reported"}`,
    ].join("\n");
  });

  const report = [
    trigger === "test" ? "🧪 LIQUIDITY POOL MONITOR — TEST REPORT" : "📊 LIQUIDITY POOL MONITOR — LIVE 2-HOUR REPORT",
    `Data provider: ${provider}`,
    `Pools scanned: ${pools.length}`,
    `Qualified pools (TVL ≥ $100,000): ${pools.filter((p) => p.tvlUsd >= 100000).length}`,
    `Snapshot time: ${updatedAt}`,
    "",
    reportRows.join("\n\n"),
    "",
    "DATA NOTES: APY and TVL are provider-reported snapshots, not guaranteed returns. The current feed does not provide verified 24h volume, price, ATR, fee APR, or 30-day APY history for every pool; those metrics are not fabricated.",
    "SAFETY: Research only. No trades executed. Every future transaction remains subject to your explicit approval.",
  ].join("\n");

  // Both deliveries are mandatory: fail the run if the chart cannot be sent.
  const chartBytes = await renderChart(chartConfig);
  const photoResult = await withRetry("Telegram sendPhoto", async () => {
    const form = new FormData();
    form.append("chat_id", chatId);
    form.append("photo", new Blob([chartBytes], { type: "image/png" }), "liquidity-pool-apy.png");
    form.append("caption", `📈 ${trigger === "test" ? "TEST" : "LIVE"} pool APY chart\n${provider} · ${shortlist.length} pools · ${updatedAt}`);
    return telegramRequest(token, "sendPhoto", form);
  });

  const messageResult = await withRetry("Telegram sendMessage", async () =>
    telegramRequest(token, "sendMessage", JSON.stringify({
      chat_id: chatId,
      text: report,
      disable_web_page_preview: true,
    }))
  );

  const result = {
    provider,
    poolsScanned: pools.length,
    shortlisted: shortlist.length,
    updatedAt,
    chartSent: true,
    telegramPhotoMessageId: photoResult?.message_id ?? null,
    telegramMessageId: messageResult?.message_id ?? null,
  };
  console.log("Liquidity pool chart and text report delivered", result);
  return result;
}
