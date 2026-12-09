import type { DseCompanyData, MarketOverviewData, OHLCV } from '../types/dse.js';
import { calculateEMA, calculateMACD, calculateRSI, calculateATR } from './indicators.js';
import { scanSbm10Companies } from './sbm10Screener.js';

export const MASTER_MIN_SCORE = 85;
const avg = (a: number[]) => a.reduce((s,v)=>s+v,0)/a.length;
const up = (v:number) => Math.ceil((v-1e-9)*10)/10;
const down = (v:number) => Math.floor((v+1e-9)*10)/10;
const finite = (v:unknown): v is number => typeof v==='number' && Number.isFinite(v);
export function completedBars(c:DseCompanyData, market:MarketOverviewData, now=Date.now()): OHLCV[] {
  const local=new Date(now+6*3600000), today=local.toISOString().slice(0,10);
  const cutoff=local.getUTCHours()*60+local.getUTCMinutes()<870;
  if (!['LIVE_DSE','END_OF_DAY','DELAYED_FEED'].includes(c.dataSource) || !['LIVE_DSE','END_OF_DAY','DELAYED_FEED'].includes(market.dataSource)) return [];
  if (!['LIVE','END_OF_DAY'].includes(market.freshnessStatus) || market.feedError || !market.marketDate) return [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(market.marketDate) || !Number.isFinite(Date.parse(market.marketDate)) || Date.parse(today)-Date.parse(market.marketDate)>4*86400000 || market.marketDate>today) return [];
  const rows=(c.ohlcvHistory||[]).filter(b=>b && !b.synthetic && !(b as OHLCV & {isSynthetic?:boolean}).isSynthetic && /^\d{4}-\d{2}-\d{2}$/.test(b.date) && b.date<=market.marketDate! && b.date<=today && !(b.date===today && (cutoff||market.marketStatus==='OPEN'||market.marketStatus==='PRE_OPEN')) && [b.open,b.high,b.low,b.close,b.volume].every(finite) && b.low>0 && b.high>=Math.max(b.open,b.close,b.low) && b.low<=Math.min(b.open,b.close) && b.volume>0);
  const sorted=[...rows].sort((a,b)=>a.date.localeCompare(b.date));
  if(new Set(sorted.map(b=>b.date)).size!==sorted.length) return [];
  const last=sorted[sorted.length-1];
  if(!last || !Number.isFinite(Date.parse(last.date)) || Date.parse(market.marketDate)-Date.parse(last.date)>3*86400000) return [];
  return sorted;
}
export function evaluateMasterSetup(bars:OHLCV[], feePct=0.4) {
  if(bars.length<60 || !finite(feePct)||feePct<0||feePct>=5) return null;
  const closes=bars.map(b=>b.close), i=bars.length-1, b=bars[i], prev=bars[i-1];
  const m=calculateMACD(closes), rsi=calculateRSI(closes)[i], e9=calculateEMA(closes,9)[i],e21=calculateEMA(closes,21)[i],e50=calculateEMA(closes,50)[i],atr=calculateATR(bars)[i];
  const [m0,m1,m2,h0,h1]=[m.macdLine[i],m.macdLine[i-1],m.macdLine[i-2],m.histogram[i],m.histogram[i-1]];
  if(![m0,m1,m2,h0,h1,rsi,e9,e21,e50,atr].every(finite)) return null;
  if(!(m0!>m1!&&m1!>m2!&&h0!>0&&h0!>h1!&&rsi!>=50&&rsi!<=68&&b.close>e9!&&e9!>e21!&&b.close>e50!&&atr!>0)) return null;
  const prior=bars.slice(-21,-1), rvol=b.volume/avg(prior.map(x=>x.volume)), high10=Math.max(...prior.slice(-10).map(x=>x.volume));
  if(rvol<2||b.volume<=high10||b.close<=b.open||b.close<=prev.close||b.close< b.low+0.7*(b.high-b.low)||b.close/prev.close>1.075) return null;
  const priorHigh=Math.max(...prior.map(x=>x.high));
  if(b.close<priorHigh||b.close>priorHigh*1.035) return null;
  const entry=up(b.high+0.1), stop=down(Math.min(b.low,priorHigh)-0.1);
  const risk=(entry-stop)/entry;
  if(stop<=0||risk<0.01||risk>0.03||entry>b.close*1.025) return null;
  const fee=feePct/100;
  const t10=up(entry*(1+fee)*1.10/(1-fee)),t15=up(entry*(1+fee)*1.15/(1-fee));
  const resistance=bars.slice(0,-21).map(x=>x.high).filter(h=>h>entry).sort((a,b)=>a-b)[0];
  if(resistance!==undefined&&resistance<t10) return null;
  const reach15=(resistance===undefined||resistance>=t15)&&atr!*Math.sqrt(10)*2>=t15-entry;
  if(atr!*Math.sqrt(10)*2<t10-entry) return null;
  const rr=(t10*(1-fee)-entry*(1+fee))/(entry*(1+fee)-stop*(1-fee));
  if(rr<3) return null;
  const flow=bars.slice(-20); const cmf=flow.reduce((s,x)=>s+(x.high===x.low?0:((2*x.close-x.high-x.low)/(x.high-x.low))*x.volume),0)/flow.reduce((s,x)=>s+x.volume,0);
  const obv=bars.slice(-6).reduce((s,x,j,a)=>j?s+Math.sign(x.close-a[j-1].close)*x.volume:s,0);
  if(cmf<=0||obv<=0) return null;
  return {entry,stop,t10,t15:reach15?t15:null,rr,rvol,rsi:rsi!,cmf,obv,asOf:b.date,price:b.close};
}
export function scanMasterBullish(companies:DseCompanyData[], market:MarketOverviewData, feePct=0.4, now=Date.now()) {
  const eligible=companies.filter(c=>['A','B'].includes(c.category)&&c.fundamentals?.listingStatus!=='Suspended'&&c.fundamentals?.listingStatus!=='Delisted').map(c=>({...c,ohlcvHistory:completedBars(c,market,now)})).filter(c=>c.ohlcvHistory.length>=60);
  // Reuse the sustained momentum engine on each verified stock; its top-10 cap cannot exclude candidates here.
  return eligible.flatMap(c=>{
    const setup=evaluateMasterSetup(c.ohlcvHistory,feePct);
    if(!setup) return [];
    // Require meaningful daily traded value, not just a large relative-volume ratio.
    if(avg(c.ohlcvHistory.slice(-20).map(b=>b.close*b.volume))<1000000) return [];
    const sbm=scanSbm10Companies([c])[0];
    if(!sbm||sbm.signal!=='GREEN'||sbm.adx<20||sbm.plusDi<=sbm.minusDi||sbm.bullishDays<2||c.bullTrap?.isBullTrapRisk||c.bullTrapAssessment?.isBullTrapRisk) return [];
    const sector=market.sectorPerformance?.find(s=>s.sector===c.sector);
    const marketPoints=(market.indicesAvailable===true&&market.dsexChangePct>0?3:0)+(sector&&sector.avgChangePct>0?2:0);
    // Fundamental values are not scored: their provenance is not yet independently verified.
    const score=20+20+15+15+10+10+marketPoints;
    if(score<MASTER_MIN_SCORE) return [];
    let n=0,h10=0,h15=0;
    // Same price/volume setup, next-session trigger, stop-first on ambiguous bars; non-overlapping windows.
    const bars=c.ohlcvHistory;
    for(let i=59;i+10<bars.length;i++){
      const s=evaluateMasterSetup(bars.slice(0,i+1),feePct);
      if(!s) continue;
      const first=bars[i+1]; if(first.high<s.entry||first.open>s.entry) continue;
      n++; let hit10=false,hit15=false;
      for(const b of bars.slice(i+1,i+11)){if(b.low<=s.stop)break;if(b.high>=s.t10)hit10=true;if(s.t15!==null&&b.high>=s.t15)hit15=true;}
      if(hit10)h10++;if(hit15)h15++; i+=10;
    }
    return [{...setup,code:c.tradingCode,sector:c.sector,score,adx:sbm.adx,backtest:{n,h10,h15},reasons:sbm.reasons}];
  }).sort((a,b)=>b.score-a.score||b.rr-a.rr||b.rvol-a.rvol);
}
