import type {DseCompanyData,OHLCV} from '../types/dse.js';
import {calculateRSI,calculateATR,calculateADX,calculateCMF} from './indicators.js';
import {computeMacd,ema} from './macdSignals.js';
import {evaluateMasterSetup,simulateMasterExit} from './masterBullishScanner.js';

export const STRATEGIES=['Confirmed breakout','Early bullish momentum','Bullish pullback'] as const;
export type Strategy=typeof STRATEGIES[number];
type Setup={entry:number;stop:number;t10:number;t15:number};
const avg=(xs:number[])=>xs.reduce((s,x)=>s+x,0)/xs.length;
const finite=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x);
const up=(x:number)=>Math.ceil((x-1e-9)*10)/10;
const down=(x:number)=>Math.floor((x+1e-9)*10)/10;
export function validResearchBar(b:OHLCV):boolean{
 if(!b||b.synthetic||(b as OHLCV&{isSynthetic?:boolean}).isSynthetic||!/^\d{4}-\d{2}-\d{2}$/.test(b.date))return false;
 const d=new Date(b.date+'T00:00:00Z');
 return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===b.date&&d.getUTCDay()<=4&&[b.open,b.high,b.low,b.close,b.volume].every(finite)&&b.low>0&&b.high>=Math.max(b.open,b.close,b.low)&&b.low<=Math.min(b.open,b.close)&&b.volume>0;
}
const validCosts=(fee:number,slip:number)=>finite(fee)&&finite(slip)&&fee>=0&&fee<5&&slip>=0&&slip<5;
export function researchTargets(entry:number,feePct:number,slipPct:number){
 const fee=feePct/100,slip=slipPct/100;
 const cost=entry*(1+slip)*(1+fee)/((1-slip)*(1-fee));
 return {t10:up(cost*1.10),t15:up(cost*1.15)};
}
export function strategySetup(bars:OHLCV[],strategy:Strategy,feePct=0.4,slipPct=0.2):Setup|null{
 if(bars.length<60||!validCosts(feePct,slipPct))return null;
 const i=bars.length-1,b=bars[i],prev=bars[i-1],prior=bars.slice(-21,-1);
 if(avg(bars.slice(-20).map(x=>x.close*x.volume))<1000000)return null;
 const closes=bars.map(x=>x.close),m=computeMacd(closes),rsi=calculateRSI(closes)[i],e9=ema(closes,9)[i],e21=ema(closes,21)[i],e50=ema(closes,50)[i],atr=calculateATR(bars)[i],adx=calculateADX(bars),cmf=calculateCMF(bars)[i];
 const m0=m.macd[i],m1=m.macd[i-1],m2=m.macd[i-2],h0=m.hist[i],h1=m.hist[i-1],d=adx.adx[i],p=adx.plusDI[i],n=adx.minusDI[i];
 if(![rsi,e9,e21,e50,atr,m0,m1,m2,h0,h1,d,p,n,cmf].every(finite))return null;
 const rv=b.volume/avg(prior.map(x=>x.volume)),pos=(b.close-b.low)/(b.high-b.low||1),obv=bars.slice(-6).reduce((s,x,j,a)=>j?s+Math.sign(x.close-a[j-1].close)*x.volume:s,0);
 // Common liquidity, trend, candle-quality and money-flow proxies. No historical market/sector or fundamental claim.
 if(!(rsi!>=50&&rsi!<=68&&e9!>e21!&&b.close>e50!&&d!>18&&p!>n!&&cmf!>0&&obv>0&&atr!>0&&b.close>b.open&&b.close>prev.close&&pos>=0.65&&b.close/prev.close<=1.075))return null;
 let entry=up(b.high+0.1),stop=0;
 if(strategy==='Confirmed breakout'){
   const strict=evaluateMasterSetup(bars,feePct);if(!strict)return null;
   entry=strict.entry;stop=strict.stop;
 }else if(strategy==='Early bullish momentum'){
   if(!(m0!>m1!&&m1!>m2!&&h0!>h1!&&b.close>e9!&&rv>=1.5&&b.volume>Math.max(...prior.slice(-10).map(x=>x.volume))))return null;
   stop=down(b.low-0.1);
 }else{
   const recent=bars.slice(-6,-1),support=ema(closes,21)[i-1];
   if(!finite(support)||!(m0!>m1!&&h0!>h1!&&rv>=1.5&&b.close>e9!&&recent.some(x=>x.low<=support*1.015&&x.close>=support*0.97)&&b.close>Math.max(...bars.slice(-3,-1).map(x=>x.high))))return null;
   stop=down(Math.min(b.low,...bars.slice(-3,-1).map(x=>x.low))-0.1);
 }
 const risk=(entry-stop)/entry;
 if(stop<=0||risk<0.01||risk>0.03||entry>b.close*1.025)return null;
 const {t10,t15}=researchTargets(entry,feePct,slipPct);
 const resistance=bars.slice(0,-21).map(x=>x.high).filter(h=>h>entry).sort((a,b)=>a-b)[0];
 if((resistance!==undefined&&resistance<t10)||atr!*Math.sqrt(10)*2<t10-entry)return null;
 // Both target plans use the same entry, stop, fees and slippage.
 const fee=feePct/100,slip=slipPct/100,paid=entry*(1+slip)*(1+fee);
 const netStop=stop*(1-slip)*(1-fee);
 if((t10*(1-slip)*(1-fee)-paid)/(paid-netStop)<2.5)return null;
 return {entry,stop,t10,t15};
}
type Stats={signals:number;fills:number;unfilled:number;hits10:number;hits15:number;stops10:number;stops15:number;sum10:number;sum15:number;wins10:number;loss10:number;grossWin10:number;grossLoss10:number};
const stats=():Stats=>({signals:0,fills:0,unfilled:0,hits10:0,hits15:0,stops10:0,stops15:0,sum10:0,sum15:0,wins10:0,loss10:0,grossWin10:0,grossLoss10:0});
export function researchOutcome(setup:Setup,future:OHLCV[],feePct:number,slipPct:number){
 if(!validCosts(feePct,slipPct)||future.length!==10||future.some(b=>!validResearchBar(b)))return null;
 const a=simulateMasterExit({entry:setup.entry,stop:setup.stop,target:setup.t10},future,feePct);
 const b=simulateMasterExit({entry:setup.entry,stop:setup.stop,target:setup.t15},future,feePct);
 if(!a||!b)return null;
 const f=feePct/100,s=slipPct/100;
 const net=(price:number)=>(price*(1-s)*(1-f)/(setup.entry*(1+s)*(1+f))-1)*100;
 return {a,b,net10:net(a.price),net15:net(b.price)};
}
export function compareMasterStrategies(companies:DseCompanyData[],feePct=0.4,slipPct=0.2,now=Date.now()){
 const today=new Date(now+6*3600000).toISOString().slice(0,10),split=new Date(now+6*3600000-90*86400000).toISOString().slice(0,10);
 const rows=STRATEGIES.map(strategy=>({strategy,earlier:stats(),recent:stats()}));
 const series:OHLCV[][]=[],seen=new Set<string>();
 if(validCosts(feePct,slipPct))for(const c of companies){
   if(seen.has(c.tradingCode)||!['A','B'].includes(c.category)||['Suspended','Delisted'].includes(c.fundamentals?.listingStatus||'')||!['LIVE_DSE','END_OF_DAY','DELAYED_FEED','HISTORICAL_IMPORT'].includes(c.dataSource))continue;
   seen.add(c.tradingCode);
   const bars=(c.ohlcvHistory||[]).filter(b=>validResearchBar(b)&&b.date<today).sort((a,b)=>a.date.localeCompare(b.date));
   if(bars.length<70||new Set(bars.map(b=>b.date)).size!==bars.length)continue;
   series.push(bars);
 }
 const calendar=[...new Set(series.flatMap(bars=>bars.map(b=>b.date)))].sort(),index=new Map(calendar.map((d,i)=>[d,i]));
 for(const bars of series){
   const freeAfter=STRATEGIES.map(()=>-1);
   for(let i=Math.max(59,bars.length-260);i+10<bars.length;i++){
     const b=bars[i],future=bars.slice(i+1,i+11),start=index.get(b.date)!;
     // Exclude missing observations in the modeled holding window and split-crossing outcomes.
     if(future.some((x,j)=>index.get(x.date)!==start+j+1)||b.date<split&&future[9].date>=split)continue;
     if(b.close<=b.open||b.close<=bars[i-1].close||b.volume<1.5*avg(bars.slice(i-20,i).map(x=>x.volume)))continue;
     for(let k=0;k<rows.length;k++){
       if(i<=freeAfter[k])continue;
       const row=rows[k],s=strategySetup(bars.slice(0,i+1),row.strategy,feePct,slipPct);
       if(!s)continue;
       const st=b.date<split?row.earlier:row.recent;
       st.signals++;
       const out=researchOutcome(s,future,feePct,slipPct);
       if(!out){st.unfilled++;continue;}
       freeAfter[k]=i+10;
       st.fills++;st.sum10+=out.net10;st.sum15+=out.net15;
       if(out.a.kind==='TARGET')st.hits10++;if(out.b.kind==='TARGET')st.hits15++;
       if(out.a.kind==='STOP')st.stops10++;if(out.b.kind==='STOP')st.stops15++;
       if(out.net10>0){st.wins10++;st.grossWin10+=out.net10;}
       else if(out.net10<0){st.loss10++;st.grossLoss10-=out.net10;}
     }
   }
 }
 return {rows,split,symbols:series.length,observedSessions:calendar.length,feePct,slipPct};
}
