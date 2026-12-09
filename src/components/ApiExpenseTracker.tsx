import React,{useEffect,useState} from 'react';
const providers=['Cloudflare','OpenAI','Gemini / Google Cloud','Groq','Other'] as const;
const blank=()=>({budget:'',costs:providers.map(()=> '')});
export function ApiExpenseTracker(){
 const month=new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',timeZone:'Asia/Dhaka'}).format(new Date());
 const key='arina-api-cost-ledger-'+month;
 const [ledger,setLedger]=useState(()=>{try{const x=JSON.parse(localStorage.getItem(key)||'null');if(x&&typeof x.budget==='string'&&Array.isArray(x.costs)&&x.costs.length===providers.length&&x.costs.every((c:unknown)=>typeof c==='string'))return x as ReturnType<typeof blank>;}catch{}return blank();});
 useEffect(()=>{try{localStorage.setItem(key,JSON.stringify(ledger));}catch{}},[key,ledger]);
 const numeric=(x:string)=>x.trim()!==''&&Number.isFinite(Number(x))&&Number(x)>=0;
 const complete=ledger.costs.every(numeric),total=ledger.costs.filter(numeric).reduce((s,v)=>s+Number(v),0);
 return <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 space-y-2">
 <h4 className="font-bold text-cyan-300">Monthly service expense tracker (USD)</h4>
 <p className="text-slate-400">Month: {month}. Enter actual month-to-date amounts from billing dashboards, including zero where confirmed. Stored only on this browser; not a live provider integration.</p>
 <label className="block">Monthly budget <input aria-label="Monthly budget USD" className="ml-2 w-28 bg-slate-900 border border-slate-700 rounded p-1" type="number" min="0" step="0.01" value={ledger.budget} onChange={e=>setLedger({...ledger,budget:e.target.value})}/></label>
 {providers.map((p,i)=><label className="flex justify-between items-center" key={p}>{p}<input aria-label={p+' USD'} className="w-28 bg-slate-900 border border-slate-700 rounded p-1" type="number" min="0" step="0.01" value={ledger.costs[i]} onChange={e=>setLedger({...ledger,costs:ledger.costs.map((v,j)=>j===i?e.target.value:v)})}/></label>)}
 <p>Recorded subtotal: ${total.toFixed(2)} USD {complete?'':'(incomplete)'}</p>
 <p className={numeric(ledger.budget)&&total>Number(ledger.budget)?'text-rose-300':'text-amber-300'}>{numeric(ledger.budget)?total>Number(ledger.budget)?'Recorded expenses exceed budget.':complete?'Recorded expenses within budget.':'Remaining budget not confirmed until all costs entered.':'Set a monthly budget.'}</p>
 <p className="text-xs text-slate-400">This ledger does not enforce a monetary cap. External AI is disabled by default in the release candidate. Provider billing remains authoritative.</p>
 </div>;
}
