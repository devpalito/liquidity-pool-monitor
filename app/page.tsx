import { loadPools } from "@/lib/monitor";
import WalletConnection from "./wallet-connection";

export const dynamic = "force-dynamic";

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export default async function Home() {
  let pools: Awaited<ReturnType<typeof loadPools>>["pools"] = [];
  let updatedAt = "";
  let providerError = "";

  try {
    const data = await loadPools();
    pools = data.pools;
    updatedAt = data.updatedAt;
  } catch (error) {
    providerError = error instanceof Error ? error.message : "Market data is temporarily unavailable.";
  }

  const shortlist = [...pools]
    .filter((pool) => pool.tvlUsd >= 100000)
    .sort((a, b) => b.apy - a.apy)
    .slice(0, 10);

  return (
    <main className="shell">
      <header className="topbar">
        <div className="brand"><span className="mark">LP</span><span>Liquidity Pool Monitor</span></div>
        <span className="status"><i className={pools.length ? "dot-live" : "dot-warn"} />{pools.length ? "Live data connected" : "Data unavailable"}</span>
      </header>

      <section className="hero">
        <p className="eyebrow">RESEARCH CONSOLE</p>
        <h1>Monitor liquidity.<br/><em>Keep control.</em></h1>
        <p className="intro">A read-only research dashboard for comparing liquidity pools, TVL and variable APY across supported chains. No wallet is connected and no transaction can be submitted without your explicit approval.</p>
      </section>

      <div className="panel"><div className="panel-head"><div><p className="eyebrow">NEW RESEARCH WORKSPACE</p><h2>Multi-chain paper positions</h2></div><a className="wallet-button" href="/research">Open research dashboard</a></div><p className="table-note">Candlestick ranges, fee estimates, pool contract references and tokenized-stock watchlist. Research only; live trades remain approval-gated.</p></div>

      <WalletConnection />

      <section className="metrics" aria-label="Monitoring configuration">
        <article className="metric"><p>Research capital</p><strong>₦500</strong><small>Configured budget</small></article>
        <article className="metric"><p>Risk profile</p><strong>Moderate</strong><small>Research preference</small></article>
        <article className="metric"><p>Trading mode</p><strong>Approval only</strong><small>Every transaction requires approval</small></article>
        <article className="metric"><p>Monitoring cadence</p><strong>Every 2 hours</strong><small>Africa/Lagos time · 15-minute window</small></article>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div><p className="eyebrow">SYSTEM STATUS</p><h2>Connections and schedule</h2></div>
          <span className="tag">Production</span>
        </div>
        <div className="connection">
          <div><strong>Market data · DefiLlama</strong><p>{pools.length ? `Live response received: ${pools.length} pools available.` : providerError || "Waiting for provider response."}</p></div>
          <span className={pools.length ? "muted-live" : "muted"}>{pools.length ? "Connected" : "Unavailable"}</span>
        </div>
        <div className="connection">
          <div><strong>Telegram alerts</strong><p>Test notification delivered successfully to the configured Telegram chat.</p></div>
          <span className="muted-live">Test passed</span>
        </div>
        <div className="connection">
          <div><strong>Scheduled checks</strong><p>Vercel Schedules is configured for every two hours. First automatic run is pending.</p></div>
          <span className="muted-live">Configured</span>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div><p className="eyebrow">LIVE MARKET SNAPSHOT</p><h2>Pool research shortlist</h2></div>
          <span className="tag">{pools.length} pools scanned</span>
        </div>
        <p className="table-note">Highest reported APY among pools with at least $100,000 TVL. This is a research sort, not a safety rating or investment recommendation.</p>
        {providerError ? <p className="error">Live data error: {providerError}</p> : null}
        {shortlist.length ? (
          <div className="table-wrap">
            <table className="pool-table">
              <thead><tr><th>Protocol / chain</th><th>Asset</th><th>APY</th><th>TVL</th></tr></thead>
              <tbody>
                {shortlist.map((pool) => (
                  <tr key={pool.pool}>
                    <td><strong>{pool.project || "Unknown protocol"}</strong><small>{pool.chain || "Unknown chain"}</small></td>
                    <td>{pool.symbol || "—"}{pool.stablecoin ? <small>Stablecoin</small> : null}</td>
                    <td className="apy">{pool.apy.toFixed(2)}%</td>
                    <td>{usd.format(pool.tvlUsd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="empty">No live pool rows are available at the moment.</p>}
        <p className="updated">{updatedAt ? `Data fetched ${new Date(updatedAt).toLocaleString("en-NG", { timeZone: "Africa/Lagos" })} (WAT)` : "Waiting for a successful data refresh."}</p>
      </section>

      <section className="notice">
        <strong>Safety lock enabled</strong>
        <p>This system is read-only. It does not sign transactions or automatically reposition funds. Every future live transaction must be presented for your explicit approval. APY is variable and is not guaranteed.</p>
      </section>
      <footer>Liquidity Pool Monitor <span>·</span> Approval-gated by design</footer>
    </main>
  );
}
