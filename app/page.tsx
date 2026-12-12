const metrics = [
  { label: "Research capital", value: "₦500", note: "Configured budget" },
  { label: "Risk profile", value: "Moderate", note: "Research preference" },
  { label: "Trading mode", value: "Approval only", note: "No automatic execution" },
  { label: "Monitoring cadence", value: "Pending", note: "Two-hour checks not yet scheduled" },
];

export default function Home() {
  return (
    <main className="shell">
      <header className="topbar"><div className="brand"><span className="mark">LP</span><span>Liquidity Pool Monitor</span></div><span className="status"><i /> Setup in progress</span></header>
      <section className="hero"><p className="eyebrow">RESEARCH CONSOLE</p><h1>Monitor liquidity.<br/><em>Keep control.</em></h1><p className="intro">A research dashboard for tracking pool opportunities, risk signals and proposed position changes. Live transactions remain locked until you explicitly approve each one.</p></section>
      <section className="metrics" aria-label="Monitoring configuration">{metrics.map((item) => <article className="metric" key={item.label}><p>{item.label}</p><strong>{item.value}</strong><small>{item.note}</small></article>)}</section>
      <section className="panel"><div className="panel-head"><div><p className="eyebrow">SYSTEM STATUS</p><h2>Data connections</h2></div><span className="tag">Not configured</span></div><div className="connection"><div><strong>Market data / chain RPC</strong><p>Connect a read-only data provider before pool rankings and live metrics can appear.</p></div><span className="muted">Awaiting setup</span></div><div className="connection"><div><strong>Telegram alerts</strong><p>Bot credentials must be stored as private Vercel environment variables. No token is included in source code.</p></div><span className="muted">Awaiting credentials</span></div><div className="connection"><div><strong>Scheduled checks</strong><p>The two-hour schedule is not active. Hosting plan limits and a supported scheduler must be confirmed first.</p></div><span className="muted">Not scheduled</span></div></section>
      <section className="notice"><strong>Safety lock enabled</strong><p>This initial deployment is a monitoring scaffold only. It does not connect a wallet, sign transactions, or submit trades. Any future live transaction must be presented for your explicit approval.</p></section>
      <footer>Liquidity Pool Monitor <span>·</span> Approval-gated by design</footer>
    </main>
  );
}
