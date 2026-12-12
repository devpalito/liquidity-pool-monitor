export type Candle = { time: number; open: number; high: number; low: number; close: number; volume: number };
export type ResearchPool = {
  network: string; networkId: string; dex: string; name: string; address: string;
  base: string; quote: string; baseAddress: string; quoteAddress: string;
  priceUsd: number; tvlUsd: number; volume24hUsd: number; feePct: number | null;
  feeAprPct: number | null; buys24h: number; sells24h: number; createdAt: string | null;
  candles: Candle[]; atr14: number | null; rangeLow: number | null; rangeHigh: number | null;
  contractStatus: "DEX pool address observed; factory verification pending";
  score: number; warnings: string[];
};
const NETWORKS = [
  ["eth","Ethereum"],["base","Base"],["solana","Solana"],["bsc","BNB Chain"],
  ["arbitrum","Arbitrum"],["optimism","Optimism"],["polygon_pos","Polygon"],
  ["avalanche","Avalanche"],["blast","Blast"],["linea","Linea"],["zksync","zkSync"],
  ["mantle","Mantle"],["sonic","Sonic"]
] as const;
const BASE = "https://api.geckoterminal.com/api/v2";
async function getJson(url: string) {
  const r = await fetch(url,{headers:{Accept:"application/json;version=20230302"},cache:"no-store",signal:AbortSignal.timeout(18000)});
  if(!r.ok) throw new Error(`Market provider HTTP ${r.status}`);
  return r.json();
}
function num(v: unknown): number | null { const n=Number(v); return Number.isFinite(n)?n:null; }
function calcAtr(c: Candle[]) {
  if(c.length<15) return null;
  const tr=c.slice(1).map((x,i)=>Math.max(x.high-x.low,Math.abs(x.high-c[i].close),Math.abs(x.low-c[i].close)));
  return tr.slice(-14).reduce((a,b)=>a+b,0)/14;
}
async function candlesFor(network: string,address: string): Promise<Candle[]> {
  const url=`${BASE}/networks/${network}/pools/${encodeURIComponent(address)}/ohlcv/hour?aggregate=4&limit=100&currency=usd&token=base`;
  const json=await getJson(url);
  const rows=json?.data?.attributes?.ohlcv_list;
  if(!Array.isArray(rows)) return [];
  return rows.map((r: unknown[])=>({time:Number(r[0]),open:Number(r[1]),high:Number(r[2]),low:Number(r[3]),close:Number(r[4]),volume:Number(r[5])}))
    .filter((x:Candle)=>[x.time,x.open,x.high,x.low,x.close,x.volume].every(Number.isFinite)).reverse();
}
export async function buildResearch() {
  // Public API rate limits require rotating network batches.
  const batch = Math.floor(Date.now() / (2 * 60 * 60 * 1000)) % 2;
  const selected = batch === 0 ? NETWORKS.slice(0,7) : NETWORKS.slice(7);
  const outcomes:any[] = [];
  for (const [id,label] of selected) {
    try {
      const json=await getJson(`${BASE}/networks/${id}/pools?sort=h24_volume_usd_desc&page=1`);
      const rows=Array.isArray(json?.data)?json.data:[];
      outcomes.push(rows.slice(0,12).map((row: any)=>{
        const a=row.attributes||{};
        const fee=num(a.pool_fee_percentage);
        const tvl=num(a.reserve_in_usd)||0;
        const volume=num(a.volume_usd?.h24)||0;
        const feeApr=fee!==null&&tvl>0?volume*(fee/100)*365/tvl*100:null;
        const buys=num(a.transactions?.h24?.buys)||0;
        const sells=num(a.transactions?.h24?.sells)||0;
        const address=String(a.address||a.pool_address||``);
        const warnings:string[]=[];
        if(tvl<100000) warnings.push(`TVL below $100k research threshold`);
        if(fee===null) warnings.push(`Pool fee not reported; fee APR omitted`);
        if(!a.pool_created_at) warnings.push(`Pool age unavailable`);
        return {network:label,networkId:id,dex:String(a.dex_id||`Unknown DEX`),name:String(a.name||`Unknown pool`),address,
          base:String(a.base_token_symbol||`BASE`),quote:String(a.quote_token_symbol||`QUOTE`),
          baseAddress:String(a.base_token_address||``),quoteAddress:String(a.quote_token_address||``),
          priceUsd:num(a.base_token_price_usd)||0,tvlUsd:tvl,volume24hUsd:volume,feePct:fee,feeAprPct:feeApr,buys24h:buys,sells24h:sells,createdAt:a.pool_created_at||null,
          candles:[] as Candle[],atr14:null as number|null,rangeLow:null as number|null,rangeHigh:null as number|null,
          contractStatus:`DEX pool address observed; factory verification pending` as const,score:0,warnings};
      }));
    } catch(e) { outcomes.push({network:label,networkId:id,error:e instanceof Error?e.message:`Provider unavailable`}); }
  }

  const all=outcomes.flat().filter((x:any)=>!x.error) as ResearchPool[];
  const qualified=all.filter(p=>p.address&&p.tvlUsd>=100000&&p.volume24hUsd>0)
    .sort((a,b)=>(b.feeAprPct??0)-(a.feeAprPct??0)||b.volume24hUsd-a.volume24hUsd)
    .slice(0,12);
  // Respect GeckoTerminal's public rate limit: request candles only for the top five candidates.
  for(const p of qualified.slice(0,2)) {
    try {
      p.candles=await candlesFor(p.networkId,p.address);
      p.atr14=calcAtr(p.candles);
      const last=p.candles.at(-1)?.close||p.priceUsd;
      if(last>0&&p.atr14!==null) {
        p.rangeLow=Math.max(0,last-2*p.atr14);
        p.rangeHigh=last+2*p.atr14;
      }
      if(p.candles.length<20) p.warnings.push("Insufficient 4-hour candles for robust range estimate");
    } catch { p.warnings.push("Candlestick feed unavailable; no range calculated"); }
    p.score=Math.round(Math.min(100,(Math.log10(Math.max(p.tvlUsd,1))-4)*12 + Math.min(p.volume24hUsd/Math.max(p.tvlUsd,1),5)*10 + Math.min(p.feeAprPct??0,100)*0.25));
  }
  const stockWatchlist=["NVDA","AAPL","MSFT","TSLA","GOOGL","SPY","QQQ"].map(ticker=>({
    ticker,category:"Tokenized equity / ETF watchlist",
    status:"No issuer-allowlisted contract configured; excluded from positions",
    contractAddress:null,poolAddress:null,rangeLow:null,rangeHigh:null
  }));
  return {
    generatedAt:new Date().toISOString(),
    provider:"GeckoTerminal public API (no API key required)",
    networks:NETWORKS.map(x=>({id:x[0],name:x[1]})),
    networkBatch:batch+1,
    networkBatchCount:2,
    pools:qualified,
    networkErrors:outcomes.flat().filter((x:any)=>x.error),
    stockWatchlist,
    methodology:{
      selection:"TVL >= $100,000 and positive reported 24-hour volume; ranked by fee APR where pool fee is reported, then volume.",
      feeApr:"volume_24h_usd × pool_fee_percentage × 365 ÷ TVL × 100; indicative annualisation, not realised LP earnings.",
      range:"Paper review band = latest 4-hour close ± 2 × 14-period ATR. This is a monitoring band, not a guaranteed impermanent-loss hedge.",
      verification:"Pool addresses are provider-observed only. A trusted factory/issuer registry and on-chain verification are required before a contract can be labelled verified.",
      limitations:"Public API rate limits require rotating network batches: all configured networks are covered across alternating two-hour batches (full sweep every four hours). Stock-token contracts are intentionally withheld until matched against an official issuer registry."
    }
  };
}
