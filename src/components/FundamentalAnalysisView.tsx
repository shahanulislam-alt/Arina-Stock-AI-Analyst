import React from 'react';
import type {DseCompanyData} from '../types/dse.js';
import {findAnnualEvidence,fundamentalEvidence} from '../data/fundamentalEvidence.js';
interface FundamentalAnalysisViewProps {
 companies:DseCompanyData[];selectedCode:string;onSelectCode:(code:string)=>void;
}
export const FundamentalAnalysisView:React.FC<FundamentalAnalysisViewProps>=({companies,selectedCode,onSelectCode})=>{
 const stock=companies.find(c=>c.tradingCode===selectedCode)||companies[0];
 if(!stock)return null;
 const f=findAnnualEvidence(stock.tradingCode);
 const rows=f?[
 ['Annual EPS (BDT)',f.eps.toFixed(2)],['Prior annual EPS (BDT)',f.priorEps.toFixed(2)],
 ['EPS change (calculated)',((f.eps/f.priorEps-1)*100).toFixed(2)+'%'],
 ['NAV per share (BDT)',f.nav.toFixed(2)],['Operating cash flow per share (BDT)',f.nocfps.toFixed(2)],
 ['Revenue (BDT million)',f.revenueMn.toLocaleString()],['Net profit (BDT million)',f.profitMn.toLocaleString()],
 ['Reported ROE',f.roe+'%'],['Reported debt/equity',f.debtEquity.toFixed(2)+'x']
 ]:[];
 return <section className="rounded-xl border border-slate-700 bg-slate-900 p-4 space-y-4 text-slate-100">
 <h2 className="text-xl font-bold text-cyan-300">Fundamental Quality — reported financial evidence</h2>
 <p className="text-sm text-amber-300">Source-backed annual-report pilot. {fundamentalEvidence.length} company covered. Legacy generated estimates are not shown as audited financials. No fundamental investment rating until coverage and comparable periods are verified.</p>
 <select aria-label="Select company" className="rounded bg-slate-800 p-2" value={stock.tradingCode} onChange={e=>onSelectCode(e.target.value)}>{companies.map(c=><option key={c.tradingCode} value={c.tradingCode}>{c.tradingCode} — {c.companyName}</option>)}</select>
 {f?<><p className="text-sm">Reporting period: {f.periodEnd} (annual; not necessarily the latest interim period)</p><p className="text-sm"><a className="text-cyan-300 underline" href={f.sourceUrl} target="_blank" rel="noopener noreferrer">{f.sourceLabel}</a></p><div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">{rows.map(([label,value])=><div key={label} className="rounded border border-slate-700 p-3"><p className="text-xs text-slate-400">{label}</p><strong className="text-lg">{value}</strong></div>)}</div></>:<p role="status" className="rounded border border-amber-700 p-3">No source-backed financial record loaded for {stock.tradingCode}. Missing data is unavailable, not zero.</p>}
 <p className="text-xs text-slate-400">Coverage will require additional official reports and field-level review. No paid AI calls.</p>
 </section>;
};
