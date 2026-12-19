import React,{useMemo,useState} from 'react';
import type {DseCompanyData,MarketOverviewData} from '../types/dse.js';
import {analyzeDs30,DS30_SOURCE,DS30_EFFECTIVE,DS30_REVIEW_BY} from '../utils/ds30Netting.js';
export function Ds30NettingView({companies,overview,onSelectStock}:{companies:DseCompanyData[];overview:MarketOverviewData;onSelectStock:(code:string)=>void}){
 const result=useMemo(()=>analyzeDs30(companies,overview),[companies,overview]);
 const [window,setWindow]=useState<'one'|'five'|'ten'>('one');
 const [query,setQuery]=useState('');
 const [order,setOrder]=useState('positive');
 const rows=result.rows.filter(r=>(r.code+' '+r.name).toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>{
  if(!a[window]&&!b[window])return a.code.localeCompare(b.code);
  if(!a[window])return 1;if(!b[window])return -1;
  return order==='negative'?a[window]!.pct-b[window]!.pct:order==='volume'?b[window]!.volume-a[window]!.volume:b[window]!.pct-a[window]!.pct;
 });
 const fmt=(x:number|null|undefined,d=2)=>x==null||!Number.isFinite(x)?'N/A':x.toLocaleString('en-BD',{maximumFractionDigits:d,minimumFractionDigits:d});
 const qty=(x:number|undefined)=>x==null?'N/A':Math.round(x).toLocaleString('en-BD');
 const color=(x:number|null|undefined)=>x==null?'text-slate-400':x>=20?'text-emerald-300':x<=-20?'text-rose-300':'text-amber-300';
 const covered=result.rows.filter(r=>r[window]!==null);
 const volume=covered.reduce((s,r)=>s+r[window]!.volume,0),net=covered.reduce((s,r)=>s+r[window]!.net,0);
 return <section className="space-y-4 rounded-xl border border-slate-700 bg-slate-900 p-4 text-slate-100">
 <h2 className="text-xl font-bold text-cyan-300">DS30 Stock Netting Analysis — Estimated Volume Pressure</h2>
 <p className="text-sm text-slate-300">All 30 constituents from the dated DSE roster. Completed-session analysis; not actual net purchases, institutional flow or order-book depth. No paid AI calls.</p>
 <p className="text-xs text-slate-400">Roster effective {DS30_EFFECTIVE} · Review before {DS30_REVIEW_BY} · <a href={DS30_SOURCE} target="_blank" rel="noopener noreferrer" className="underline text-cyan-300">Official DSE July 2026 monthly review</a>. Subsequent changes require roster maintenance.</p>
 {!result.membershipValid&&<p role="alert" className="rounded border border-amber-700 p-3 text-amber-300">Roster outside its review window. Update the constituent list before calculating pressure.</p>}
 <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{[
 ['DS30 index (session verified)',overview.indicesAvailable===true&&overview.freshnessStatus==='END_OF_DAY'&&overview.indicesAsOf===overview.marketDate?fmt(overview.ds30):'N/A — date unverified'],
 ['Members matched',result.matched+'/30'],
 ['Selected window available',covered.length+'/30'],
 ['Volume-weighted pressure',volume>0?fmt(100*net/volume)+'% (covered only)':'N/A'],
 ['Positive pressure (1 bar)',String(result.positive)],['Negative pressure (1 bar)',String(result.negative)],['Balanced (1 bar)',String(result.balanced)],['Market session',overview.marketDate||'Unavailable']
 ].map(([label,value])=><div key={label} className="rounded border border-slate-700 p-3"><div className="text-xs text-slate-400">{label}</div><strong className="text-lg">{value}</strong></div>)}</div>
 <div className="flex flex-wrap items-center gap-3 text-sm">
 <label>Observations <select className="rounded bg-slate-800 p-2" value={window} onChange={e=>setWindow(e.target.value as typeof window)}><option value="one">1 completed bar</option><option value="five">5 completed bars</option><option value="ten">10 completed bars</option></select></label>
 <label>Sort <select className="rounded bg-slate-800 p-2" value={order} onChange={e=>setOrder(e.target.value)}><option value="positive">Highest positive pressure</option><option value="negative">Highest negative pressure</option><option value="volume">Highest volume</option></select></label>
 <input className="rounded border border-slate-600 bg-slate-800 p-2" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search DS30 stock" aria-label="Search DS30 stock"/>
 </div>
 {covered.length===0&&<p role="status" className="rounded border border-amber-700 p-3">No matching completed EOD observations. Live, stale, synthetic and mismatched-session data are not used for this calculation.</p>}
 <div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr>{['Stock','As of','Close (Tk)','Estimated buy pressure (shares)','Estimated sell pressure (shares)','Net pressure proxy (shares)','Pressure %','1-bar %','5-bar %','10-bar %','RSI 14','RVOL 20','CMF 20','MACD histogram','Selected window status'].map(h=><th className="p-2" key={h}>{h}</th>)}</tr></thead><tbody>{rows.map(r=>{const p=r[window];return <tr className="border-t border-slate-700" key={r.code}><td className="p-2">{r.actualCode?<button className="font-semibold text-cyan-300" onClick={()=>onSelectStock(r.actualCode!)}>{r.code}</button>:r.code}<div className="text-slate-400">{r.name}</div></td><td className="p-2">{r.date||'N/A'}</td><td className="p-2">{fmt(r.close)}</td><td className="p-2">{qty(p?.buyEstimate)}</td><td className="p-2">{qty(p?.sellEstimate)}</td><td className="p-2">{qty(p?.net)}</td><td className={'p-2 '+color(p?.pct)}>{fmt(p?.pct)}{p?'%':''}</td>{[r.one,r.five,r.ten].map((v,i)=><td key={i} className={'p-2 '+color(v?.pct)}>{fmt(v?.pct)}{v?'%':''}</td>)}<td className="p-2">{fmt(r.rsi,1)}</td><td className="p-2">{fmt(r.rvol)}{r.rvol!=null?'x':''}</td><td className="p-2">{fmt(r.cmf)}</td><td className="p-2">{r.macd}</td><td className={'p-2 '+color(p?.pct)}>{!p?(r.unavailableReason||(window==='one'?'Unavailable':'Insufficient completed observations')):p.pct>=20?'Positive pressure':p.pct<=-20?'Negative pressure':'Balanced'}</td></tr>;})}</tbody></table></div>
 <p className="text-xs text-slate-400">Method: close-location multiplier = (2 × close − high − low) / (high − low); zero when high equals low. Net proxy = multiplier × session volume; estimated positive/negative allocation = (volume ± net)/2. Windows use available completed observations, not necessarily consecutive exchange sessions. ±20% is a descriptive threshold, not a validated trade signal. Price-range and volume provenance is not independently verified; no recommendation or return guarantee.</p>
 </section>;
}
