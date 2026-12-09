import { createHash, timingSafeEqual } from 'node:crypto';
export function requiresAdmin(method:string,path:string):boolean {
  const p=path.toLowerCase().replace(/\/+$/,'');
  const m=method.toUpperCase();
  if(p==='/api/admin/session')return true;
  if(p.startsWith('/api/subscription/'))return !(m==='GET'&&p==='/api/subscription/status')&&!(m==='POST'&&p==='/api/subscription/request');
  if(['/api/telegram/','/api/email/','/api/notifications/'].some(prefix=>p.startsWith(prefix)))return true;
  return m!=='GET'&&['/api/schedule/run','/api/dse/schedule-config','/api/dse/historical-performance/add','/api/dse/upload-csv','/api/dse/recalculate-olhc'].includes(p);
}
export function validAdminToken(expected:string|undefined,provided:string|undefined):boolean {
  if(!expected||expected.length<32||!provided||provided.length>1024)return false;
  const hash=(s:string)=>createHash('sha256').update(s).digest();
  return timingSafeEqual(hash(expected),hash(provided));
}
