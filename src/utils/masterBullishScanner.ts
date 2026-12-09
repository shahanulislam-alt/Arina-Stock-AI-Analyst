import type { DseCompanyData, MarketOverviewData, OHLCV } from '../types/dse.js';
import { calculateRSI, calculateATR } from './indicators.js';
import { computeMacd, ema } from './macdSignals.js';
import { scanSbm10Companies } from './sbm10Screener.js';

export const MASTER_MIN_SCORE = 85;
const avg = (a: number[]) => a.reduce((s,v)=>s+v,0)/a.length;
const up = (v:number) => Math.ceil((v-1e-9)*10)/10;
const down = (v:number) => Math.floor((v+1e-9)*10)/10;
const finite = (v:unknown): v is number => typeof v==='number' && Number.isFinite(v);
export function validSessionDate(value:unknown):value is string{
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
  const d=new Date(value+'T00:00:00Z');
  return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value&&d.getUTCDay()<=4;
}
export function completedBars(c:DseCompanyData, market:MarketOverviewData, now=Date.now()): OHLCV[] {
  const local=new Date(now+6*3600000), today=local.toISOString().slice(0,10);
  const cutoff=local.getUTCDay()>4 || local.getUTCHours()*60+local.getUTCMinutes()<870;
  if (!['LIVE_DSE','END_OF_DAY','DELAYED_FEED'].includes(c.dataSource) || !['LIVE_DSE','END_OF_DAY','DELAYED_FEED'].includes(market.dataSource)) return [];
  if (!['LIVE','END_OF_DAY'].includes(market.freshnessStatus) || market.feedError || !market.marketDate) return [];
  if (!validSessionDate(market.marketDate) || Date.parse(today)-Date.parse(market.marketDate)>4*86400000 || market.marketDate>today) return [];
  const rows=(c.ohlcvHistory||[]).filter(b=>b && !b.synthetic && !(b as OHLCV & {isSynthetic?:boolean}).isSynthetic && validSessionDate(b.date) && b.date<=market.marketDate! && b.date<=today && !(b.date===today && (cutoff||market.marketStatus==='OPEN'||market.marketStatus==='PRE_OPEN')) && [b.open,b.high,b.low,b.close,b.volume].every(finite) && b.low>0 && b.high>=Math.max(b.open,b.close,b.low) && b.low<=Math.min(b.open,b.close) && b.volume>0);
  const sorted=[...rows].sort((a,b)=>a.date.localeCompare(b.date));
  if(new Set(sorted.map(b=>b.date)).size!==sorted.length) return [];
  const last=sorted[sorted.length-1];
  if(!last || !Number.isFinite(Date.parse(last.date)) || Date.parse(market.marketDate)-Date.parse(last.date)>3*86400000) return [];
  // An EOD feed must include the actual advertised market session for this stock.
  if(market.freshnessStatus==='END_OF_DAY' && last.date!==market.marketDate) return [];
  return sorted;
}
export function evaluateMasterSetup(bars:OHLCV[], feePct=0.4, onReject?:(reason:string)=>void) {
  const reject=(reason:string)=>{onReject?.(reason);return null;};
  if(bars.length<60 || !finite(feePct)||feePct<0||feePct>=5) return reject('History or fee input insufficient');
  const closes=bars.map(b=>b.close), i=bars.length-1, b=bars[i], prev=bars[i-1];
  const m=computeMacd(closes), rsiSeries=calculateRSI(closes), rsi=rsiSeries[i], e9=ema(closes,9)[i],e21=ema(closes,21)[i],e50=ema(closes,50)[i],atr=calculateATR(bars)[i];
  const [m0,m1,m2,h0,h1]=[m.macd[i],m.macd[i-1],m.macd[i-2],m.hist[i],m.hist[i-1]];
  if(![m0,m1,m2,h0,h1,rsi,e9,e21,e50,atr].every(finite)) return reject('Indicator warm-up incomplete');
  if(!(m0!>m1!&&m1!>m2!&&h0!>0&&h0!>h1!&&rsi!>=50&&rsi!<=68&&b.close>e9!&&e9!>e21!&&b.close>e50!&&atr!>0)) return reject('MACD / RSI / EMA momentum not confirmed');
  const prior=bars.slice(-21,-1), rvol=b.volume/avg(prior.map(x=>x.volume)), high10=Math.max(...prior.slice(-10).map(x=>x.volume));
  if(rvol<2||b.volume<=high10||b.close<=b.open||b.close<=prev.close||b.close< b.low+0.7*(b.high-b.low)||b.close/prev.close>1.075) return reject('Volume breakout or bullish candle not confirmed');
  const priorHigh=Math.max(...prior.map(x=>x.high));
  if(b.close<priorHigh||b.close>priorHigh*1.035) return reject('20-session breakout absent or extended');
  const entry=up(b.high+0.1), stop=down(Math.min(b.low,priorHigh)-0.1);
  const risk=(entry-stop)/entry;
  if(stop<=0||risk<0.01||risk>0.03||entry>b.close*1.025) return reject('Entry / stop risk outside limits');
  const fee=feePct/100;
  const t10=up(entry*(1+fee)*1.10/(1-fee)),t15=up(entry*(1+fee)*1.15/(1-fee));
  const resistance=bars.slice(0,-21).map(x=>x.high).filter(h=>h>entry).sort((a,b)=>a-b)[0];
  if(resistance!==undefined&&resistance<t10) return reject('Prior resistance below 10% target');
  const reach15=(resistance===undefined||resistance>=t15)&&atr!*Math.sqrt(10)*2>=t15-entry;
  if(atr!*Math.sqrt(10)*2<t10-entry) return reject('Volatility insufficient for modeled target');
  const rr=(t10*(1-fee)-entry*(1+fee))/(entry*(1+fee)-stop*(1-fee));
  if(rr<3) return reject('Net reward/risk below 3');
  const flow=bars.slice(-20); const cmf=flow.reduce((s,x)=>s+(x.high===x.low?0:((2*x.close-x.high-x.low)/(x.high-x.low))*x.volume),0)/flow.reduce((s,x)=>s+x.volume,0);
  const obv=bars.slice(-6).reduce((s,x,j,a)=>j?s+Math.sign(x.close-a[j-1].close)*x.volume:s,0);
  if(cmf<=0||obv<=0) return reject('Money flow not positive');
  return {entry,stop,t10,t15:reach15?t15:null,rr,rvol,rsi:rsi!,cmf,obv,atrPct:atr!/b.close*100,closePosition:(b.close-b.low)/(b.high-b.low||1),rsiRising:rsiSeries[i-1]!==null&&rsi!>rsiSeries[i-1]!,asOf:b.date,price:b.close};
}
export function analyzeMasterUniverse(companies:DseCompanyData[], market:MarketOverviewData, feePct=0.4, now=Date.now()) {
  const rejectionCounts:Record<string,number>={};
  const rejected:{code:string;reason:string}[]=[];
  const reject=(code:string,reason:string)=>{rejectionCounts[reason]=(rejectionCounts[reason]||0)+1;rejected.push({code,reason});};
  const eligible:DseCompanyData[]=[];
  const seen=new Set<string>();
  for(const c of companies){
    if(seen.has(c.tradingCode)){reject(c.tradingCode,'Duplicate symbol');continue;}
    seen.add(c.tradingCode);
    if(!['A','B'].includes(c.category)||['Suspended','Delisted'].includes(c.fundamentals?.listingStatus||'')){reject(c.tradingCode,'Category or listing status excluded');continue;}
    const bars=completedBars(c,market,now);
    if(bars.length<60){reject(c.tradingCode,bars.length?'Fewer than 60 valid completed candles':'Unverified, stale or missing session/history');continue;}
    eligible.push({...c,ohlcvHistory:bars});
  }
  // Reuse the sustained momentum engine on each verified stock; its top-10 cap cannot exclude candidates here.
  const rows=eligible.flatMap(c=>{
    const setup=evaluateMasterSetup(c.ohlcvHistory,feePct,reason=>reject(c.tradingCode,reason));
    if(!setup) return [];
    // Require meaningful daily traded value, not just a large relative-volume ratio.
    if(avg(c.ohlcvHistory.slice(-20).map(b=>b.close*b.volume))<1000000){reject(c.tradingCode,'20-session turnover below BDT 1 million');return [];}
    const sbm=scanSbm10Companies([c])[0];
    if(!sbm||sbm.signal!=='GREEN'||sbm.adx<20||sbm.plusDi<=sbm.minusDi||sbm.bullishDays<2||c.bullTrap?.isBullTrapRisk||c.bullTrapAssessment?.isBullTrapRisk){reject(c.tradingCode,'Sustained momentum / ADX / bull-trap gate failed');return [];}
    const sector=market.sectorPerformance?.find(s=>s.sector===c.sector);
    const marketPoints=(market.indicesAvailable===true&&market.indicesAsOf===market.marketDate&&market.dsexChangePct>0?3:0)+(sector&&sector.avgChangePct>0?2:0);
    // Fundamental values are not scored: their provenance is not yet independently verified.
    const breakdown={momentum:17+(setup.rsiRising?3:0),volume:17+(setup.rvol>=2.5?3:0),priceAction:12+(setup.closePosition>=0.85?3:0),moneyFlow:12+(setup.cmf>=0.1?3:0),trend:8+(sbm.adx>=25?2:0),structure:8+(setup.t15!==null?2:0),market:marketPoints,fundamentals:0};
    const score=Object.values(breakdown).reduce((sum,n)=>sum+n,0);
    if(score<MASTER_MIN_SCORE){reject(c.tradingCode,'Master score below 85');return [];}
    const backtest = backtestMasterHistory(c.ohlcvHistory,feePct);
    return [{...setup,code:c.tradingCode,sector:c.sector,score,adx:sbm.adx,breakdown,backtest,reasons:sbm.reasons}];
  }).sort((a,b)=>b.score-a.score||b.rr-a.rr||b.rvol-a.rvol);
  const qualified=new Set(rows.map(r=>r.code));
  const watchEligible=eligible.filter(c=>avg(c.ohlcvHistory.slice(-20).map(b=>b.close*b.volume))>=1000000&&!c.bullTrap?.isBullTrapRisk&&!c.bullTrapAssessment?.isBullTrapRisk);
  const reasonByCode=new Map(rejected.map(r=>[r.code,r.reason]));
  // Separate SBM momentum score: not the master score and not a buy signal.
  const watchlist=scanSbm10Companies(watchEligible,watchEligible.length)
    .filter(r=>!qualified.has(r.tradingCode)&&r.score>=65&&(r.signal==='GREEN'||r.signal==='YELLOW'))
    .map(r=>({code:r.tradingCode,score:r.score,price:r.price,rsi:r.rsi,rvol:r.rvol,adx:r.adx,level:r.score>=75?'Potential Bullish':'Developing Momentum',reason:reasonByCode.get(r.tradingCode)||'Strict setup not confirmed'}));
  return {rows,watchlist,eligibleCount:eligible.length,rejectionCounts,rejected};
}
export function scanMasterBullish(companies:DseCompanyData[],market:MarketOverviewData,feePct=0.4,now=Date.now()){
  return analyzeMasterUniverse(companies,market,feePct,now).rows;
}

/** Hypothetical one-session entry order, ten-session exit horizon. No fill on gaps above entry.
 * Stops are evaluated before targets when OHLC ordering is ambiguous; gap-down stops fill at open.
 * A target is never booked on a session without a triggered entry. No overlapping trades per symbol.
 */
export type MasterExit = { kind:'TARGET'|'STOP'|'TIME'; price:number; netPct:number };
export function simulateMasterExit(setup:{entry:number;stop:number;target:number}, future:OHLCV[], feePct:number): MasterExit|null {
  if(future.length!==10 || !Number.isFinite(feePct)||feePct<0||feePct>=5) return null;
  const {entry,stop,target}=setup, first=future[0];
  if(![entry,stop,target].every(Number.isFinite)||stop<=0||stop>=entry||target<=entry) return null;
  if(first.open>entry||first.high<entry||first.open<=stop) return null;
  const fee=feePct/100;
  const exit=(kind:MasterExit['kind'],price:number):MasterExit=>({kind,price,netPct:(price*(1-fee)/(entry*(1+fee))-1)*100});
  for(let i=0;i<future.length;i++){
    const b=future[i];
    if(i>0&&b.open<=stop) return exit('STOP',b.open);
    if(b.low<=stop) return exit('STOP',stop);
    if(b.high>=target) return exit('TARGET',target);
  }
  return exit('TIME',future[9].close);
}
export function backtestMasterHistory(bars:OHLCV[],feePct=0.4,fromDate?:string){
  let n=0,n15=0,h10=0,h15=0,stops10=0,expired10=0,sumNet10=0,sumNet15=0,signals=0;
  for(let i=Math.max(59,bars.length-260);i+10<bars.length;i++){
    const b=bars[i], prior=bars.slice(i-20,i);
    if(fromDate&&b.date<fromDate)continue;
    // Cheap prefilter before full indicator calculation.
    if(b.volume<2*avg(prior.map(x=>x.volume))||b.close<Math.max(...prior.map(x=>x.high)))continue;
    const s=evaluateMasterSetup(bars.slice(0,i+1),feePct);
    if(!s||avg(bars.slice(i-19,i+1).map(x=>x.close*x.volume))<1000000)continue;
    signals++;
    const future=bars.slice(i+1,i+11), a=simulateMasterExit({entry:s.entry,stop:s.stop,target:s.t10},future,feePct);
    if(!a)continue;
    n++; sumNet10+=a.netPct; if(a.kind==='TARGET')h10++; else if(a.kind==='STOP')stops10++; else expired10++;
    if(s.t15!==null){const b=simulateMasterExit({entry:s.entry,stop:s.stop,target:s.t15},future,feePct);if(b){n15++;sumNet15+=b.netPct;if(b.kind==='TARGET')h15++;}}
    i+=10;
  }
  return {n,n15,h10,h15,stops10,expired10,sumNet10,sumNet15,signals};
}
export function backtestMasterUniverse(companies:DseCompanyData[],feePct=0.4,now=Date.now(),fromDate?:string){
  const total={symbols:0,signals:0,n:0,n15:0,h10:0,h15:0,stops10:0,expired10:0,sumNet10:0,sumNet15:0};
  const local=new Date(now+6*3600000),today=local.toISOString().slice(0,10);
  const seen=new Set<string>();
  for(const c of companies){
    if(seen.has(c.tradingCode)||!['A','B'].includes(c.category)||c.fundamentals?.listingStatus==='Suspended'||c.fundamentals?.listingStatus==='Delisted'||!['LIVE_DSE','END_OF_DAY','DELAYED_FEED','HISTORICAL_IMPORT'].includes(c.dataSource))continue;
    seen.add(c.tradingCode);
    // Exclude today's bar even after close: history-only research does not depend on the current feed.
    const bars=(c.ohlcvHistory||[]).filter(b=>b&&!b.synthetic&&!(b as OHLCV & {isSynthetic?:boolean}).isSynthetic&&validSessionDate(b.date)&&Number.isFinite(Date.parse(b.date))&&b.date<today&&[b.open,b.high,b.low,b.close,b.volume].every(finite)&&b.low>0&&b.low<=Math.min(b.open,b.close)&&b.high>=Math.max(b.open,b.close,b.low)&&b.volume>0).sort((a,b)=>a.date.localeCompare(b.date));
    if(bars.length<70||new Set(bars.map(b=>b.date)).size!==bars.length)continue;
    total.symbols++;
    const s=backtestMasterHistory(bars,feePct,fromDate);
    total.signals+=s.signals;total.n+=s.n;total.n15+=s.n15;total.h10+=s.h10;total.h15+=s.h15;total.stops10+=s.stops10;total.expired10+=s.expired10;total.sumNet10+=s.sumNet10;total.sumNet15+=s.sumNet15;
  }
  return total;
}
