import React,{useState} from 'react';
import {isAdminApiUnlocked,lockAdminApi,unlockAdminApi} from '../utils/adminApi.js';
export function AdminApiUnlock({onChange}:{onChange?:(ok:boolean)=>void}){
 const [value,setValue]=useState('');
 const [unlocked,setUnlocked]=useState(isAdminApiUnlocked);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 const submit=async(e:React.FormEvent)=>{e.preventDefault();setBusy(true);setMessage('');const ok=await unlockAdminApi(value);setValue('');setUnlocked(ok);setBusy(false);setMessage(ok?'Administrative API unlocked for this tab.':'Authorization failed. Verify the private runtime ADMIN_API_TOKEN in Cloudflare.');onChange?.(ok);};
 return <div className="rounded-xl border border-amber-700/60 bg-slate-900 p-3 text-slate-200 space-y-2">
 <div className="font-semibold">Administrative API access</div>
 <p className="text-xs text-slate-400">A separate server-side secret protects privileged requests. It is not saved in local storage. Never share it in chat or commit it to GitHub.</p>
 {unlocked?<button type="button" className="rounded bg-slate-700 px-3 py-2 text-xs" onClick={()=>{lockAdminApi();setUnlocked(false);setMessage('Locked');onChange?.(false);}}>Lock administrative API</button>:<form className="flex flex-wrap gap-2" onSubmit={submit}><input type="password" autoComplete="off" aria-label="Private administrator token" value={value} onChange={e=>setValue(e.target.value)} className="min-w-0 flex-1 rounded border border-slate-600 bg-slate-950 px-3 py-2" placeholder="Private administrator token"/><button disabled={busy||value.trim().length<32} className="rounded bg-cyan-800 px-3 py-2 text-xs disabled:opacity-50">{busy?'Checking…':'Unlock'}</button></form>}
 {message&&<p role="status" className="text-xs">{message}</p>}
 </div>;
}
