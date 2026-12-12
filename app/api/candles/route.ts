import { NextResponse } from "next/server";
export const dynamic = "force-dynamic";
const NETWORKS = new Set(["eth","base","solana","bsc","arbitrum","optimism","polygon_pos","avax"]);
export async function GET(request: Request) {
 const u=new URL(request.url), network=u.searchParams.get("network")||"", pool=u.searchParams.get("pool")||"", timeframe=u.searchParams.get("timeframe")||"hour", aggregate=u.searchParams.get("aggregate")||"1";
 if(!NETWORKS.has(network)||!/^0x[a-fA-F0-9]{40}$|^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(pool)) return NextResponse.json({ok:false,error:"Supported network and valid pool address required."},{status:400});
 if(!["minute","hour","day"].includes(timeframe)||!["1","4","24"].includes(aggregate)) return NextResponse.json({ok:false,error:"Unsupported candle interval."},{status:400});
 try {
  const url=`https://api.geckoterminal.com/api/v2/networks/${network}/pools/${pool}/ohlcv/${timeframe}?aggregate=${aggregate}&limit=100&currency=usd`;
  const r=await fetch(url,{headers:{accept:"application/json"},cache:"no-store",signal:AbortSignal.timeout(15000)});
  if(!r.ok) return NextResponse.json({ok:false,error:"Candle provider unavailable.",providerStatus:r.status},{status:502});
  const p=await r.json(), rows=p?.data?.attributes?.ohlcv_list||[];
  const candles=rows.map((v:number[])=>({time:v[0],open:v[1],high:v[2],low:v[3],close:v[4],volume:v[5]})).reverse();
  if(candles.length<20) return NextResponse.json({ok:false,error:"Insufficient candles for range calculation.",candles},{status:422});
  const tr=candles.slice(1).map((c:any,i:number)=>Math.max(c.high-c.low,Math.abs(c.high-candles[i].close),Math.abs(c.low-candles[i].close)));
  const atr=tr.slice(-14).reduce((s:number,n:number)=>s+n,0)/Math.min(14,tr.length), last=candles[candles.length-1], recent=candles.slice(-20);
  const support=Math.min(...recent.map((c:any)=>c.low)), resistance=Math.max(...recent.map((c:any)=>c.high));
  return NextResponse.json({ok:true,network,pool,timeframe,aggregate,candles,indicators:{atrUsd:atr,atrPct:last.close>0?atr/last.close*100:null,supportUsd:support,resistanceUsd:resistance},paperRange:{lowerUsd:Math.max(0,support-atr),upperUsd:resistance+atr,method:"20-candle support/resistance expanded by 14-period ATR",status:"research_only"},generatedAt:new Date().toISOString()});
 } catch { return NextResponse.json({ok:false,error:"Unable to retrieve candle data."},{status:502}); }
}