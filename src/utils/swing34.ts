import type {OHLCV as Bar, DseCompanyData as Company, MarketOverviewData as Market} from '../types/dse.js';

const mean=(x:number[])=>x.reduce((a,b)=>a+b,0)/x.length;
const last=(x:number[])=>x[x.length-1];
function smooth(x:number[],n:number,alpha=2/(n+1)){
  const y=[mean(x.slice(0,n))];
  for(const v of x.slice(n)) y.push(last(y)+alpha*(v-last(y)));
  return y;
}
export function valid(b:Bar){
  return b && !b.synthetic && !(b as any).isSynthetic && /^\d{4}-\d\d-\d\d$/.test(b.date)
    && Number.isFinite(Date.parse(b.date)) && new Date(b.date).toISOString().startsWith(b.date)
    && [b.high,b.low,b.close,b.volume,b.open].every(Number.isFinite)
    && b.low>0 && b.volume>0 && b.low<=Math.min(b.close,b.open) && b.high>=Math.max(b.close,b.open);
}
export function session(m:Market,now=Date.now()){
  const local=new Date(now+21600000);
  if(m.feedError || m.marketStatus==='OPEN' || m.freshnessStatus!=='END_OF_DAY' ||
    !['LIVE_DSE','END_OF_DAY'].includes(m.dataSource)) return '';
  // Conservative calendar. Pause on unverified holidays until a new close arrives.
  if(local.getUTCHours()*60+local.getUTCMinutes()<870) local.setUTCDate(local.getUTCDate()-1);
  while(local.getUTCDay()>4)local.setUTCDate(local.getUTCDate()-1);
  const day=local.toISOString().slice(0,10);
  return day===m.marketDate?day:'';
}
export function setup(history:Bar[],fee:number,market:boolean){
  const bars=history.slice(-100);
  if(bars.length<100 || !bars.every((b,i)=>valid(b)&&(!i||b.date>bars[i-1].date)) ||
    !Number.isFinite(fee)||fee<0||fee>=.05)return null;
  const p=bars.map(b=>b.close), b=bars[99], c=b.close;
  const delta=p.slice(1).map((v,i)=>v-p[i]);
  const gain=smooth(delta.map(v=>Math.max(v,0)),14,1/14);
  const loss=smooth(delta.map(v=>Math.max(-v,0)),14,1/14);
  const rs=gain.map((g,i)=>100*g/(g+loss[i]||1)), rsi=last(rs);
  const fast=smooth(p,12).slice(14), mac=smooth(p,26).map((v,i)=>fast[i]-v);
  const hist=smooth(mac,9).map((v,i)=>mac[i+8]-v);
  let age=0;
  while(age<mac.length-1 && mac[mac.length-1-age]>mac[mac.length-2-age])age++;
  const early=age>0&&age<=3 && last(hist)>hist.at(-2)! && hist.at(-2)!>hist.at(-3)!;
  const prev=bars.slice(-21,-1), recent=bars.slice(-20);
  const rv=b.volume/mean(prev.map(v=>v.volume));
  const liquid=mean(prev.map(v=>v.volume*v.close))>=1000000 && c*b.volume>=1000000;
  const cmf=recent.reduce((s,v)=>s+v.volume*(2*v.close-v.high-v.low)/(v.high-v.low||1),0)/recent.reduce((s,v)=>s+v.volume,0);
  let ob=0;
  const obv=recent.map((v,i)=>ob+=Math.sign(delta[i+79])*v.volume);
  const flow=cmf>.05&&ob>mean(obv)&&ob>obv[15];
  const ceiling=Math.max(...prev.map(v=>v.high));
  const breakout=c>ceiling && (c-b.low)/(b.high-b.low||1)>=.75;
  const tight=(x:Bar[])=>mean(x.map(v=>(v.high-v.low)/v.close));
  const contraction=tight(prev.slice(-5))<tight(prev.slice(0,15));
  const trend=last(smooth(p,9))>last(smooth(p,21))&&c>last(smooth(p,50));
  const flags:string[]=[];
  if(!liquid)flags.push('Thin turnover');
  if(rsi>75||c>p[97]*1.08)flags.push('Extended');
  if(b.high>ceiling&&c<=ceiling)flags.push('Failed breakout');
  if(b.high-c>(b.high-b.low)*.5)flags.push('Upper wick');
  if(c>ceiling&&rv<1.5)flags.push('Weak volume');
  if(cmf<0)flags.push('Outflow');
  const entry=c, stop=Math.floor(c*.98*10+1e-7)/10;
  const t1=Math.ceil(c*1.03*10-1e-7)/10,target=Math.ceil(c*1.05*10-1e-7)/10;
  const cost=entry*(1+fee), risk=cost-stop*(1-fee);
  const rr=(target*(1-fee)-cost)/risk;
  const room=!bars.slice(0,-21).some(v=>v.high>entry&&v.high<target);
  const score=(early?15:0)+(rv>=1.5?15:0)+(flow?15:0)+(breakout?15:0)+
    (rsi>=48&&rsi<=62&&rsi>rs.at(-2)!?10:0)+(rr>=2&&room?10:0)+
    (trend?5:0)+(contraction?5:0)+(market?5:0);
  const technical=!flags.length&&early&&breakout&&trend&&room&&rr>=2&&stop>0&&score-Number(market)*5>=75;
  return {score,flags,early,age:age-1,turn:age?bars[100-age].date:'',flow,watch:contraction&&c>=ceiling*.97&&c<=ceiling,
    breakout,entry,stop,t1,target,rr,rsi,rv,cmf,room,technical,qualified:technical&&market,day:b.date};
}
export function universe(companies:Company[],day:string){
  return companies.filter(c=>['A','B'].includes(c.category)&&['LIVE_DSE','END_OF_DAY'].includes(c.dataSource)
    && !['Suspended','Delisted'].includes(c.fundamentals?.listingStatus||''))
    .map(c=>({code:c.tradingCode,bars:c.ohlcvHistory||[]}))
    .filter(x=>day&&x.bars.at(-1)?.date===day);
}
export function replay(bars:Bar[],fee:number){
  const returns:number[]=[];
  for(let i=100;i+4<=bars.length;i++){
    const s=setup(bars.slice(i-100,i),fee,false);
    if(!s?.technical)continue;
    const future=bars.slice(i,i+4);
    if(!future.every((b,j)=>valid(b)&&b.date>bars[i+j-1].date))continue;
    // Next-session limit at signal close. Never credit a target before the fill.
    if(future[0].low>s.entry||future[0].open<=s.stop)continue;
    let exit=future[3].close;
    for(const [j,b] of future.entries()){
      if(b.low<=s.stop){exit=Math.min(b.open,s.stop);break;}
      if((j||b.open<=s.entry)&&b.high>=s.target){exit=s.target;break;}
    }
    returns.push(100*(exit*(1-fee)/(s.entry*(1+fee))-1));
    i+=3;
  }
  return returns;
}

type Quote={open?:number;close?:number;code:string;ltp:number;ycp:number;volume:number;high:number;low:number;turnoverMn:number};
export type SwingFeed={priorCloses?:Record<string,unknown>;marketPhase:string;fetchedAtIso:string;summary:{marketDate:string;dsex?:{changePct:number}};quotes:Quote[]};
export function watchFeed(x:SwingFeed|null,now:number){
 if(!x?.summary||!Array.isArray(x.quotes))return null;
 const date=x.summary.marketDate, stamp=Date.parse(x.fetchedAtIso);
 const local=(t:number)=>new Date(t+21600000).toISOString().slice(0,10);
 const open=x.marketPhase==='open';
 if(!Number.isFinite(stamp)||!/^\d{4}-\d\d-\d\d$/.test(date)||stamp>now+60000||
    date>local(now)||Date.parse(local(now))-Date.parse(date)>4*86400000||
    (open&&(local(now)!==date||now-stamp>300000))||(!open&&x.marketPhase!=='closed'))return null;
 const benchmark=x.summary.dsex?.changePct;
 const rows=x.quotes.filter(q=>q&&q.code&&[q.ltp,q.ycp,q.volume].every(v=>Number.isFinite(v)&&v>0))
 .map(q=>{
   const change=100*(q.ltp/q.ycp-1);
   const excess=Number.isFinite(benchmark)?change-benchmark!:NaN;
   const turnover=Number.isFinite(q.turnoverMn)?q.turnoverMn:0;
   return {...q,turnover,change,excess,strong:turnover>=1&&change>0&&excess>0};
 }).sort((a,b)=>Number(b.strong)-Number(a.strong)||b.turnover-a.turnover||b.change-a.change);
 return {date,open,rows,benchmark,stamp,leaders:rows.filter(r=>r.strong).length};
}

export type DailyArchive={asOf:string;history:Record<string,[string,number,number,number,number,number,...number[]][]>};
export function momentumScan(feed:SwingFeed,now:number,archive:DailyArchive,csv:string){
 const watch=watchFeed(feed,now);
 if(!watch)return null;
 const categories=new Map(csv.split(/\r?\n/).map(line=>{
   const fields=line.replaceAll('"','').split(',');
   return [fields[0],fields[12]] as const;
 }));
 const previous=Object.keys(feed.priorCloses||{}).filter(d=>d<watch.date).sort().at(-1);
 let eligible=0, evaluated=0;
 const rows=watch.rows.flatMap(q=>{
   const category=categories.get(q.code);
   if(category!=='A'&&category!=='B')return [];
   eligible++;
   const series=archive.history[q.code];
   if(!Array.isArray(series))return [];
   const bars=series.filter(v=>v[0]<watch.date).slice(-99)
     .map(([date,open,high,low,close,volume])=>({date,open,high,low,close,volume}));
   const prior=bars.at(-1);
   if(!prior||prior.close!==q.ycp||(previous&&prior.date!==previous)||
      Date.parse(watch.date)-Date.parse(prior.date)>7*86400000)return [];
   const finalBar=series.at(-1);
   if(!watch.open&&finalBar?.[0]===watch.date){
     const [date,open,high,low,close,volume]=finalBar;
     bars.push({date,open,high,low,close,volume});
   }else{
     const close=watch.open?q.ltp:q.close;
     if(!close||!q.open)return [];
     bars.push({date:watch.date,open:q.open,high:q.high,low:q.low,close,volume:q.volume});
   }
   // Only price/volume indicators are consumed here. No fee-based qualification or targets.
   const result=setup(bars,0,false);
   if(!result)return [];
   evaluated++;
   if(!result.early)return [];
   const {flags,rsi,rv,turn,age}=result;
   return [{code:q.code,price:bars[99].close,flags,rsi,rv,turn,age}];
 }).sort((a,b)=>a.flags.length-b.flags.length||b.rv-a.rv||a.code.localeCompare(b.code));
 return {rows,eligible,evaluated,clear:rows.filter(r=>!r.flags.length).length};
}
