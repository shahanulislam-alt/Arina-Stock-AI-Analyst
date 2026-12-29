import React,{useEffect,useMemo,useState} from 'react';
import type {DseCompanyData,MarketOverviewData} from '../types/dse.js';
import {momentumScan,type DailyArchive,watchFeed,type SwingFeed,session,universe,setup,replay} from '../utils/swing34.js';

const tabs=['Top 5','Early momentum','Accumulation','Breakout watch','Confirmed','Trap alerts','Backtest','Paper trades','Market watch'];
const fmt=(n:number)=>Number.isFinite(n)?n.toFixed(2):'—';
type Trade={code:string;day:string;entry:number;qty:number;fee:number;exit?:number};
const pnl=(t:Trade)=>t.qty*((t.exit??t.entry)*(1-t.fee)-t.entry*(1+t.fee));
export function SmartSwing({companies,overview,user,onSelectStock}:{companies:DseCompanyData[];overview:MarketOverviewData;user:string;onSelectStock:(s:string)=>void}){
 const [tab,setTab]=useState(8),[rate,setRate]=useState(''),[now,clock]=useState(Date.now);
 useEffect(()=>{const t=setInterval(()=>clock(Date.now()),30000);return ()=>clearInterval(t)},[]);
 const [snapshot,setSnapshot]=useState<SwingFeed|null>(null);
 const [message,setMessage]=useState('Checking DSE quotes…');
 const [query,search]=useState('');
 useEffect(()=>{
   const controller=new AbortController();
   let timer:ReturnType<typeof setTimeout>;
   async function refresh(){
     try{
       const res=await fetch('/api/dse/data?compact=1',{cache:'no-store',signal:controller.signal});
       if(!res.ok||res.headers.get('X-Arina-Failed'))throw Error();
       const data=await res.json();
       if(controller.signal.aborted)return;
       clock(Date.now());setSnapshot(data);setMessage('Stale or incomplete snapshot. Waiting for a fresh feed.');
     }catch{
       if(!controller.signal.aborted){setSnapshot(null);setMessage('DSE feed unavailable. Retrying automatically.')}
     }
     if(!controller.signal.aborted)timer=setTimeout(refresh,30000);
   }
   void refresh();
   return ()=>{controller.abort();clearTimeout(timer)};
 },[]);
 const watch=useMemo(()=>watchFeed(snapshot,now),[snapshot,now]);
 const listed=watch?.rows.filter(r=>r.code.toUpperCase().includes(query.trim().toUpperCase()))||[];
 const [source,setSource]=useState<{archive:DailyArchive;csv:string}|null>(null);
 const [problem,setProblem]=useState(false);
 const [retry,tryAgain]=useState(0);
 const [symbol,setSymbol]=useState('');
 const [clearOnly,setClearOnly]=useState(false);
 useEffect(()=>{
   if(tab!==1)return;
   const ctrl=new AbortController();
   setProblem(false);setSource(null);
   const options={signal:ctrl.signal,cache:'no-cache' as const};
   Promise.all([fetch('/data/dse-history.json',options).then(r=>r.json()),
     fetch('/assets/aistudio/AmarStock-DataDownload-20261030_acb2c8eb.csv',options).then(r=>r.text())])
     .then(([archive,csv])=>{
       if(!archive?.history||!csv.includes('TRADING CODE'))throw Error();
       if(!ctrl.signal.aborted)setSource({archive,csv});
     }).catch(()=>{if(!ctrl.signal.aborted)setProblem(true)});
   return ()=>ctrl.abort();
 },[tab,retry,snapshot?.summary?.marketDate]);
 const early=useMemo(()=>tab===1&&snapshot&&source?momentumScan(snapshot,now,source.archive,source.csv):null,[tab,snapshot,now,source]);
 const matches=early?.rows.filter(r=>(!clearOnly||!r.flags.length)&&r.code.includes(symbol.trim().toUpperCase()))||[];
 const key='arina.paper34.'+user;
 const [book,setBook]=useState<Trade[]>(()=>{try{const a=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(a)?a:[]}catch{return []}});
 const cash=100000+book.reduce((a,t)=>a+(t.exit?pnl(t):-t.entry*t.qty*(1+t.fee)),0);
 function save(a:Trade[]){
   try{localStorage.setItem(key,JSON.stringify(a));setBook(a)}catch{window.alert('Browser storage unavailable. Trade was not saved.')}
 }
 const fee=rate.trim()?Number(rate)/100:NaN;
 const day=watch?.open?'':session(overview,now);
 const market=overview.indicesAvailable!==false&&overview.dsex>0&&overview.dsexChange>0&&overview.advancing>overview.declining&&(!overview.indicesAsOf||overview.indicesAsOf===day||(overview.indicesAsOf==="LIVE"&&watch?.date===day&&!watch.open));
 const pool=useMemo(()=>universe(companies,day),[companies,day]);
 const rows=useMemo(()=>pool.flatMap(({code,bars})=>{
   const s=setup(bars,fee,market);
   return s?[{code,...s}]:[];
 }).sort((a,b)=>b.score-a.score||b.rr-a.rr),[pool,fee,market]);
 const picks=rows.filter(r=>r.qualified).slice(0,5);
 const shown=tab===0?picks:rows.filter(r=>tab===5?r.flags.length:!r.flags.length&&[false,r.early,r.flow,r.watch,r.qualified][tab]);
 const results=useMemo(()=>tab===6&&rows.length?pool.flatMap(x=>replay(x.bars,fee)):[],[tab,pool,fee,rows.length]);
 const total=results.reduce((a,v)=>a+v,0), wins=results.filter(v=>v>0), losses=total-wins.reduce((a,v)=>a+v,0);
 const btn='rounded-lg border border-slate-700 px-3 py-2 hover:border-cyan-400';
 return <section className="rounded-xl bg-slate-950 text-slate-200 p-5 space-y-4 text-sm">
 <h2 className="text-xl font-bold text-cyan-300">Smart Swing · 3–4 sessions</h2>
 {tab!==8&&tab!==1&&<> <p>End-of-day research · A/B shares · 100 real bars required · Rule score, not probability. Check news, corporate actions, liquidity and resale eligibility before trading.</p>
 <label>Estimated costs per side including slippage (%) <input className={btn+' bg-slate-900 w-28'} type="number" step="0.01" min="0" max="4.99" placeholder="Required" value={rate} onChange={e=>setRate(e.target.value)}/></label>
 <div role="status" className="rounded-lg p-3 bg-slate-900 text-amber-200">
 {!day?'Daily signals require a completed session. Select Market watch for trading-hour quotes.':
 !(fee>=0&&fee<.05)?'Enter costs from 0 to below 5% to scan.':
 day+' · '+rows.length+' of '+companies.length+' eligible · '+picks.length+' shortlisted · '+(market?'Positive DSEX and breadth':'Market confirmation missing or weak')}
 </div></>}
 <div className="flex flex-wrap gap-2">{[8,0,1,2,3,4,5,6,7].map(i=><button key={i} className={btn+(tab===i?' bg-cyan-800':'')} onClick={()=>setTab(i)}>{tabs[i]}</button>)}</div>
 {tab===8&&<>{!watch?<p role="status">{message}</p>:<>
 <p role="status" className="text-cyan-300">{watch.open?'Intraday':'Last session'} · {watch.date} · Fetched {new Date(watch.stamp).toLocaleTimeString('en-GB',{timeZone:'Asia/Dhaka'})} Dhaka · DSEX {fmt(watch.benchmark??NaN)}%</p>
 <p>{watch.rows.length} traded symbols · {watch.leaders} rising faster than DSEX with at least ৳1M turnover. All categories included. Sorted by strength group, then turnover. These are observations only.</p>
 <p className="text-amber-200">Top 5 and confirmed signals use completed daily candles and require your trading costs. Quotes refresh every 30 seconds.</p>
 <input aria-label="Search trading code" className={btn+' bg-slate-900'} value={query} onChange={e=>search(e.target.value)} placeholder="Search trading code"/>
 {!listed.length?<p>No matching traded symbols.</p>:<div className="overflow-auto max-h-[60vh]"><table className="w-full text-left whitespace-nowrap">
 <thead className="sticky top-0 bg-slate-900"><tr>{['Symbol','LTP ৳','Change %','vs DSEX (pp)','Volume','Turnover ৳M','Strength'].map(h=><th key={h} className="p-2">{h}</th>)}</tr></thead>
 <tbody>{listed.map(q=><tr key={q.code} className="border-t border-slate-800"><td className="p-2"><button className="text-cyan-300" onClick={()=>onSelectStock(q.code)}>{q.code}</button></td>
 <td>{fmt(q.ltp)}</td><td className={q.change>0?'text-emerald-300':q.change<0?'text-rose-300':''}>{fmt(q.change)}</td><td>{fmt(q.excess)}</td><td>{q.volume.toLocaleString()}</td><td>{fmt(q.turnover)}</td><td>{q.strong?'Leading':'—'}</td></tr>)}</tbody></table></div>}
 </>}</>}
 {tab===1&&<>
 <h3 className="font-bold text-cyan-300">Early momentum · A/B shares</h3>
 <p>MACD turned up within the last three sessions and its histogram rose twice in a row. Costs are optional here. These are watchlist candidates only.</p>
 {!watch?<p role="status">{message}</p>:problem?<p>History or categories unavailable. <button className={btn} onClick={()=>tryAgain(v=>v+1)}>Retry</button></p>:!early?<p>Loading daily history…</p>:<>
 <div role="status" className="rounded-lg bg-slate-900 p-3 space-y-1">
 <p className="text-amber-200">{watch.open?'Live · Provisional, may change before close':'Completed session'} · {watch.date} · {new Date(watch.stamp).toLocaleTimeString('en-GB',{timeZone:'Asia/Dhaka'})} Dhaka</p>
 <p>{early.evaluated} of {early.eligible} A/B symbols scanned · {early.rows.length} MACD turns · {early.clear} without flags · {early.rows.length-early.clear} with warnings</p>
 {early.eligible>early.evaluated&&<p>{early.eligible-early.evaluated} skipped due to incomplete or inconsistent prices or history. Archive through {source?.archive.asOf}.</p>}
 </div>
 <div className="flex gap-3 flex-wrap items-center"><input className={btn+' bg-slate-900'} placeholder="Search symbol" aria-label="Search momentum symbols" value={symbol} onChange={e=>setSymbol(e.target.value)}/>
 <label><input type="checkbox" checked={clearOnly} onChange={e=>setClearOnly(e.target.checked)}/> Hide flagged candidates</label></div>
 <p>Volume compares {watch.open?'trading so far':'session volume'} with the prior 20 full sessions. Volume warnings may change during trading.</p>
 {!early.evaluated?<p>Scan unavailable. Waiting for matching quotes and 99 valid prior candles.</p>:!matches.length?<p>{early.rows.length?'No rows match your search or filter.':'No qualifying MACD turns in the scanned symbols.'}</p>:
 <div className="overflow-auto max-h-[60vh]"><table className="w-full text-left whitespace-nowrap"><thead className="sticky top-0 bg-slate-900"><tr>{['Symbol','Price ৳','MACD turn','Sessions ago','RSI','RVOL','Risk flags'].map(h=><th className="p-2" key={h}>{h}</th>)}</tr></thead>
 <tbody>{matches.map(r=><tr className="border-t border-slate-800" key={r.code}><td className="p-2"><button className="text-cyan-300" onClick={()=>onSelectStock(r.code)}>{r.code}</button></td><td>{fmt(r.price)}</td><td>{r.turn}</td><td>{r.age}</td><td>{fmt(r.rsi)}</td><td>{fmt(r.rv)}×</td><td className={r.flags.length?'text-amber-300':'text-slate-300'}>{r.flags.join(' · ')||'None detected'}</td></tr>)}</tbody></table></div>}
 </>}</>}
 {tab<6&&tab!==1&&<>
 <p>Reference entry at close · Stop ≈ −2% · Targets +3% / +5% · Net reward/risk uses T2. Only confirmed setups with ≥2× qualify. Watchlists are exploratory.</p>
 {!shown.length?<p className="text-slate-400">No qualifying rows in this view.</p>:<div className="overflow-x-auto"><table className="w-full whitespace-nowrap text-left">
 <thead><tr>{['Symbol','Score','RSI','RVOL','MACD turn','Entry ৳','Stop','T1','T2','Net R/R','Review'].map(t=><th className="p-2" key={t}>{t}</th>)}</tr></thead>
 <tbody>{shown.map(r=><tr key={r.code} className="border-t border-slate-800">
 <td><button className="text-cyan-300" onClick={()=>onSelectStock(r.code)}>{r.code}</button></td>
 {[r.score,fmt(r.rsi),fmt(r.rv)+'×',r.turn?r.turn+' ('+r.age+' ago)':'—',fmt(r.entry),fmt(r.stop),fmt(r.t1),fmt(r.target),fmt(r.rr)].map((v,i)=><td key={i} className="p-2">{v}</td>)}
 <td>{r.flags.join(', ')||(!r.room?'Overhead resistance':r.rr<2?'Costs too high':r.qualified?'Confirmed':'Watch')}</td>
 <td>{r.qualified&&user&&<button className={btn} onClick={()=>{
 const qty=Number(prompt('Virtual shares at reference close','1'));
 if(!Number.isSafeInteger(qty)||qty<=0||qty*r.entry*(1+fee)>cash)return;
 save([{code:r.code,day:r.day,entry:r.entry,fee,qty},...book]);setTab(7);
 }}>Paper buy</button>}</td></tr>)}</tbody></table></div>}
 </>}
 {tab===6&&<><p>Technical replay · {results.length} closed trades · Win rate {fmt(100*wins.length/results.length)}% · Mean net {fmt(total/results.length)}% · Profit factor {losses<0?fmt((total-losses)/-losses):'—'}</p>
 <p>Current universe only. Next session limit at prior close, stop first on ambiguous bars, T2 or fourth close. No historical breadth, settlement constraints or corporate action verification. Opens may be proxies. Exploratory results only.</p></>}
 {tab===7&&<><p>Virtual account · Starting ৳100,000 · Available ৳{fmt(cash)} · Manual fills saved in this browser only.</p>
 {book.map((t,i)=><div key={i} className="flex gap-3 items-center">{t.day} · {t.code} · {t.qty} × ৳{fmt(t.entry)}
 {t.exit?'Exit ৳'+fmt(t.exit)+' · Net ৳'+fmt(pnl(t)):<button className={btn} onClick={()=>{
 const exit=Number(prompt('Virtual exit price in BDT'));
 if(Number.isFinite(exit)&&exit>0)save(book.map((v,j)=>i===j?{...v,exit}:v));
 }}>Record exit</button>}</div>)}</>}
 </section>
}
