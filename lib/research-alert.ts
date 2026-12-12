import { buildResearch } from "@/lib/research";
async function telegram(token:string,method:string,body:BodyInit){
 const r=await fetch(`https://api.telegram.org/bot${token}/${method}`,{method:"POST",headers:typeof body==="string"?{"Content-Type":"application/json"}:undefined,body,signal:AbortSignal.timeout(30000)});
 const j=await r.json();if(!r.ok||!j.ok)throw new Error(`Telegram ${method} failed: ${j.description||r.status}`);return j.result;
}
async function chartPng(candles:{time:number;open:number;high:number;low:number;close:number}[],title:string){
 const chart={type:"candlestick",data:{datasets:[{label:title,data:candles.map(c=>({x:c.time*1000,o:c.open,h:c.high,l:c.low,c:c.close}))}]},options:{plugins:{title:{display:true,text:title,color:"#f4f7f2"},legend:{display:false}},scales:{x:{type:"timeseries",ticks:{color:"#d7e1d4"}},y:{ticks:{color:"#d7e1d4"}}}}};
 const r=await fetch("https://quickchart.io/chart",{method:"POST",headers:{"Content-Type":"application/json",Accept:"image/png"},body:JSON.stringify({chart,width:1200,height:700,format:"png",backgroundColor:"#101b15",version:"4"}),signal:AbortSignal.timeout(30000)});
 if(!r.ok||!(r.headers.get("content-type")||"").includes("image/png"))throw new Error("Candlestick chart renderer did not return PNG");
 const b=await r.arrayBuffer();const sig=new Uint8Array(b.slice(0,8));if(b.byteLength<1000||![137,80,78,71,13,10,26,10].every((v,i)=>sig[i]===v))throw new Error("Invalid candlestick PNG");return b;
}
export async function sendResearchTelegram(){
 const token=process.env.TELEGRAM_BOT_TOKEN,chat=process.env.TELEGRAM_CHAT_ID;
 if(!token||!chat)throw new Error("Telegram credentials are not configured");
 const research=await buildResearch();
 const withCandles=research.pools.filter(p=>p.candles.length>=15).slice(0,3);
 if(!withCandles.length)throw new Error("No pool has enough verified OHLCV candles; research alert withheld");
 const chartIds:number[]=[];
 for(const p of withCandles){
  const png=await chartPng(p.candles.slice(-48),`${p.base}/${p.quote} · ${p.network} · 4h`);
  const form=new FormData();form.append("chat_id",chat);form.append("photo",new Blob([png],{type:"image/png"}),`${p.network}-candles.png`);
  form.append("caption",`4-hour candlesticks · ${p.base}/${p.quote} · ${p.network}\nPaper review range: ${p.rangeLow??"n/a"} – ${p.rangeHigh??"n/a"}\nNot a live position or trade instruction.`);
  const sent=await telegram(token,"sendPhoto",form);chartIds.push(sent.message_id);
 }
 const rows=research.pools.map((p,i)=>[
  `${i+1}. ${p.base}/${p.quote} · ${p.network} · ${p.dex}`,
  `TVL $${Math.round(p.tvlUsd).toLocaleString("en-US")} | 24h volume $${Math.round(p.volume24hUsd).toLocaleString("en-US")}`,
  `Fee tier ${p.feePct===null?"not reported":p.feePct+"%"} | indicative fee APR ${p.feeAprPct===null?"not calculated":p.feeAprPct.toFixed(2)+"%"}`,
  `4h ATR14 ${p.atr14===null?"n/a":p.atr14.toPrecision(6)} | paper band ${p.rangeLow??"n/a"} – ${p.rangeHigh??"n/a"}`,
  `Pool address: ${p.address} | Factory verification: pending`
 ].join("\n")).join("\n\n");
 const now=new Date(),lagosHour=Number(new Intl.DateTimeFormat("en-GB",{timeZone:"Africa/Lagos",hour:"2-digit",hourCycle:"h23"}).format(now));
 const daily=lagosHour===7;
 const stock=research.stockWatchlist.map(s=>s.ticker+": issuer-allowlisted contract not configured; excluded from positions").join("\n");
 const text=[
  daily?"📊 DAILY DEFI + TOKENIZED STOCK RESEARCH":"📡 TWO-HOUR DEFI RESEARCH UPDATE",
  `Snapshot: ${now.toISOString()} · ${research.provider}`,
  `Networks scanned: ${research.networks.length} · qualified pools: ${research.pools.length}`,
  "",
  rows,
  "",
  "TOKENIZED STOCK WATCHLIST",
  stock,
  "",
  "RISK & VERIFICATION: Ranges are paper monitoring bands (latest 4h close ± 2×ATR14), not loss-prevention guarantees. Pool addresses are observed from market data and are NOT factory-verified. Do not deposit based on this alert.",
  "TRADING MODE: paper research only. No transaction or repositioning was executed. Every live transaction requires your explicit approval.",
  `Candlestick chart Telegram message IDs: ${chartIds.join(", ")}`
 ].join("\n");
 const msg=await telegram(token,"sendMessage",JSON.stringify({chat_id:chat,text,disable_web_page_preview:true}));
 return {pools:research.pools.length,candlestickCharts:chartIds.length,chartMessageIds:chartIds,textMessageId:msg.message_id,dailyReport:daily};
}
