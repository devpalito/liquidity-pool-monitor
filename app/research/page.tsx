"use client";
import {useEffect,useState} from "react";
type Candle={time:number;open:number;high:number;low:number;close:number;volume:number};
type Pool={network:string;networkId:string;dex:string;name:string;address:string;base:string;quote:string;tvlUsd:number;volume24hUsd:number;feePct:number|null;feeAprPct:number|null;buys24h:number;sells24h:number;candles:Candle[];atr14:number|null;rangeLow:number|null;rangeHigh:number|null;contractStatus:string;score:number;warnings:string[]};
type Research={generatedAt:string;provider:string;pools:Pool[];networkErrors:{network:string;error:string}[];stockWatchlist:{ticker:string;status:string}[];methodology:{selection:string;feeApr:string;range:string;verification:string;limitations:string}};
const usd=(n:number)=>n.toLocaleString("en-US",{style:"currency",currency:"USD",maximumFractionDigits:n<1?6:0});
function CandleChart({candles}:{candles:Candle[]}) {
 if(!candles.length)return <p className="empty">Candlestick history unavailable; no range recommendation.</p>;
 const data=candles.slice(-48),min=Math.min(...data.map(x=>x.low)),max=Math.max(...data.map(x=>x.high)),span=max-min||1;
 const y=(v:number)=>180-(v-min)/span*160;
 const step=760/data.length;
 return <svg viewBox="0 0 800 200" role="img" aria-label="Four-hour candlestick chart" style={{width:"100%",height:"auto",background:"#101b15",borderRadius:12}}>
  {data.map((c,i)=>{const x=20+i*step+step/2,up=c.close>=c.open,top=y(Math.max(c.open,c.close)),bottom=y(Math.min(c.open,c.close));return <g key={c.time}><line x1={x} x2={x} y1={y(c.high)} y2={y(c.low)} stroke={up?"#a8ed55":"#f07878"} strokeWidth="2"/><rect x={x-step*.28} y={top} width={Math.max(2,step*.56)} height={Math.max(1,bottom-top)} fill={up?"#a8ed55":"#f07878"}/></g>})}
  <text x="12" y="14" fill="#d7e1d4" fontSize="10">4-hour candles · latest 48 bars</text>
 </svg>;
}
export default function ResearchPage(){
 const [data,setData]=useState<Research|null>(null),[error,setError]=useState(""),[loading,setLoading]=useState(true);
 async function refresh(){try{setError("");const r=await fetch("/api/research",{cache:"no-store"});const j=await r.json();if(!r.ok||!j.ok)throw new Error(j.error||"Research feed unavailable");setData(j);}catch(e){setError(e instanceof Error?e.message:"Research feed unavailable");}finally{setLoading(false);}}
 useEffect(()=>{refresh();const id=setInterval(refresh,2*60*60*1000);return()=>clearInterval(id);},[]);
 return <main className="shell">
  <header className="topbar"><a className="brand" href="/"><span className="mark">LP</span><span>Liquidity Pool Monitor</span></a><span className="status"><i className="dot-live"/>Paper research · approval only</span></header>
  <section className="hero"><p className="eyebrow">MULTI-CHAIN RESEARCH</p><h1>Research positions.<br/><em>Keep control.</em></h1><p className="intro">DeFi pool ranking, fee estimates, candlestick-derived review bands and tokenized-stock watchlist. Paper positions only; no trades are submitted.</p></section>
  <section className="panel"><div className="panel-head"><div><p className="eyebrow">MARKET SCAN</p><h2>Best available pool candidates</h2></div><button className="wallet-button" onClick={refresh}>Refresh research</button></div>
  {loading?<p>Loading public market data across supported networks…</p>:null}{error?<p className="error">{error}</p>:null}
  {data?<><p className="table-note">Provider: {data.provider} · Snapshot: {new Date(data.generatedAt).toLocaleString("en-NG",{timeZone:"Africa/Lagos"})} WAT. Rankings are candidates for review, not endorsements.</p>
   {data.pools.map((p,i)=><article className="connection" key={p.networkId+p.address} style={{display:"block",padding:"18px 0"}}>
    <div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}><div><strong>{i+1}. {p.base}/{p.quote} · {p.dex}</strong><p>{p.network} · {p.name}</p></div><span className="tag">Research score {p.score}/100</span></div>
    <div className="metrics"><div className="metric"><p>TVL</p><strong>{usd(p.tvlUsd)}</strong></div><div className="metric"><p>24h volume</p><strong>{usd(p.volume24hUsd)}</strong></div><div className="metric"><p>Indicative fee APR</p><strong>{p.feeAprPct===null?"Not reported":p.feeAprPct.toFixed(2)+"%"}</strong></div><div className="metric"><p>Fee tier</p><strong>{p.feePct===null?"Unknown":p.feePct+"%"}</strong></div></div>
    <CandleChart candles={p.candles}/>
    <p><strong>Paper review band:</strong> {p.rangeLow!==null&&p.rangeHigh!==null?usd(p.rangeLow)+" – "+usd(p.rangeHigh):"Not available — insufficient candle data"}</p>
    <p><strong>ATR(14), 4h:</strong> {p.atr14===null?"Not available":usd(p.atr14)} · <strong>24h buys/sells:</strong> {p.buys24h}/{p.sells24h}</p>
    <p><strong>Pool contract:</strong> <code>{p.address||"Not supplied"}</code></p>
    <p><strong>Verification:</strong> {p.contractStatus}. Do not deposit until independently checked against the official DEX factory.</p>
    {p.warnings.length?<p className="table-note">Warnings: {p.warnings.join(" · ")}</p>:null}
   </article>)}
   <h2>Tokenized stocks and ETFs</h2><p className="table-note">Research universe includes NVDA, AAPL, MSFT, TSLA, GOOGL, SPY and QQQ. No token contract or liquidity pool is assumed authentic without issuer allowlisting.</p>
   {data.stockWatchlist.map(s=><div className="connection" key={s.ticker}><div><strong>{s.ticker}</strong><p>{s.status}</p></div><span className="muted">Watchlist only</span></div>)}
   <h2>Method and safeguards</h2><ul><li>{data.methodology.selection}</li><li>{data.methodology.feeApr}</li><li>{data.methodology.range}</li><li>{data.methodology.verification}</li><li>{data.methodology.limitations}</li></ul>
   {data.networkErrors.length?<p className="table-note">Networks temporarily unavailable: {data.networkErrors.map(x=>x.network).join(", ")}</p>:null}
  </>:null}</section>
  <section className="notice"><strong>Approval-only safety lock</strong><p>All outputs are hypothetical research bands, not deployed liquidity positions. The dashboard cannot guarantee avoidance of impermanent loss or permanent loss. No live transaction or repositioning occurs automatically.</p></section>
  <footer><a href="/">Back to monitor</a> · Approval-gated by design</footer>
 </main>;
}
