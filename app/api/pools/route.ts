import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const endpoint = process.env.MARKET_DATA_API_URL || "https://yields.llama.fi/pools";

  try {
    const response = await fetch(endpoint, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      console.error("Pool provider error", response.status);
      return NextResponse.json(
        { ok: false, error: "Market data provider returned an error.", providerStatus: response.status },
        { status: 502 },
      );
    }

    const payload = await response.json();
    const pools = Array.isArray(payload?.data) ? payload.data : [];
    const results = pools
      .filter((pool: Record<string, unknown>) =>
        typeof pool.tvlUsd === "number" &&
        typeof pool.apy === "number" &&
        Number.isFinite(pool.tvlUsd) &&
        Number.isFinite(pool.apy)
      )
      .sort((a: Record<string, number>, b: Record<string, number>) => b.tvlUsd - a.tvlUsd)
      .slice(0, 100)
      .map((pool: Record<string, unknown>) => ({
        pool: pool.pool,
        chain: pool.chain,
        project: pool.project,
        symbol: pool.symbol,
        tvlUsd: pool.tvlUsd,
        apy: pool.apy,
        apyBase: pool.apyBase,
        apyReward: pool.apyReward,
        stablecoin: pool.stablecoin,
        exposure: pool.exposure,
        poolMeta: pool.poolMeta,
      }));

    if (results.length === 0) {
      console.error("Pool provider returned no valid pool records");
      return NextResponse.json({ ok: false, error: "Provider returned no valid pool records." }, { status: 502 });
    }

    return NextResponse.json({
      ok: true,
      provider: "DefiLlama",
      updatedAt: new Date().toISOString(),
      count: results.length,
      pools: results,
      note: "Read-only market research. APY is variable and is not a guarantee of returns.",
    });
  } catch (error) {
    console.error("Pool data fetch failed", error);
    return NextResponse.json(
      { ok: false, error: "Unable to retrieve market data right now." },
      { status: 502 },
    );
  }
}