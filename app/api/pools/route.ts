import { NextResponse } from "next/server";

export const revalidate = 300;

export async function GET() {
  const endpoint =
    process.env.MARKET_DATA_API_URL || "https://yields.llama.fi/pools";

  try {
    const response = await fetch(endpoint, {
      headers: { Accept: "application/json" },
      next: { revalidate: 300 },
    });

    if (!response.ok) {
      return NextResponse.json(
        { ok: false, error: "Market data provider returned an error." },
        { status: 502 },
      );
    }

    const payload = await response.json();
    const pools = Array.isArray(payload?.data) ? payload.data : [];

    // Return only fields needed for read-only research; never expose provider secrets.
    const results = pools
      .filter((pool: Record<string, unknown>) =>
        typeof pool.tvlUsd === "number" &&
        typeof pool.apy === "number" &&
        Number.isFinite(pool.tvlUsd) &&
        Number.isFinite(pool.apy)
      )
      .sort(
        (a: Record<string, number>, b: Record<string, number>) =>
          b.tvlUsd - a.tvlUsd,
      )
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

    return NextResponse.json({
      ok: true,
      provider: "DefiLlama",
      updatedAt: new Date().toISOString(),
      count: results.length,
      pools: results,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Unable to retrieve market data right now." },
      { status: 502 },
    );
  }
}
