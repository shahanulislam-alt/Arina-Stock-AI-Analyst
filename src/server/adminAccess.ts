import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
export function requiresAdmin(method:string,path:string):boolean {
  const p=path.toLowerCase().replace(/\/+$/,'');
  const m=method.toUpperCase();
  if(p==='/api/admin/session')return true;
  // Preview safety: billable AI and heavy manual refresh remain administrator-only until
  // server-authenticated subscriber entitlements and quotas are implemented.
  if(m==='POST'&&(['/api/dse/sync-live','/api/dse/ai-market-summary','/api/dse/ai-olhc-deep-dive','/api/dse/chatgpt-olhc-deep-dive','/api/dse/quantum-backtest'].includes(p)||p.startsWith('/api/ai/')||p.startsWith('/api/gemini/')||p.startsWith('/api/chatgpt/')))return true;
  if(p.startsWith('/api/subscription/'))return !(m==='GET'&&p==='/api/subscription/status')&&!(m==='POST'&&p==='/api/subscription/request');
  if(['/api/telegram/','/api/email/','/api/notifications/'].some(prefix=>p.startsWith(prefix)))return true;
  return m!=='GET'&&['/api/schedule/run','/api/dse/schedule-config','/api/dse/historical-performance/add','/api/dse/upload-csv','/api/dse/recalculate-olhc'].includes(p);
}
export function validAdminToken(expected:string|undefined,provided:string|undefined):boolean {
  if(!expected||expected.length<32||!provided||provided.length>1024)return false;
  const hash=(s:string)=>createHash('sha256').update(s).digest();
  return timingSafeEqual(hash(expected),hash(provided));
}

export const ADMIN_COOKIE = '__Host-arina_admin';
export const ADMIN_SESSION_SECONDS = 8*60*60;
export function isAdminEmail(email:unknown):email is string{
  return typeof email==='string' && ['admin@arinaplatform.com','shahanul.islam@gmail.com'].includes(email.trim().toLowerCase());
}
export const MIN_ADMIN_PASSWORD_LENGTH = 10;
export function validAdminPassword(expected:string|undefined,provided:unknown):boolean{
  if(!expected||expected.length<MIN_ADMIN_PASSWORD_LENGTH||typeof provided!=='string'||provided.length>1024)return false;
  const digest=(s:string)=>createHash('sha256').update(s).digest();
  return timingSafeEqual(digest(expected),digest(provided));
}
function sessionSignature(payload:string,secret:string,password:string){
  return createHmac('sha256',secret).update('arina-admin-v1:').update(createHash('sha256').update(password).digest()).update(payload).digest('hex');
}
export function issueAdminSession(email:string,secret:string|undefined,password:string|undefined,now=Date.now()):string|null{
  if(!isAdminEmail(email)||!secret||secret.length<32||!password||password.length<MIN_ADMIN_PASSWORD_LENGTH)return null;
  const payload=Buffer.from(JSON.stringify({email:email.trim().toLowerCase(),exp:Math.floor(now/1000)+ADMIN_SESSION_SECONDS})).toString('base64url');
  return payload+'.'+sessionSignature(payload,secret,password);
}
export function verifyAdminSession(value:string|undefined,secret:string|undefined,password:string|undefined,now=Date.now()):string|null{
  if(!value||value.length>2048||!secret||secret.length<32||!password||password.length<MIN_ADMIN_PASSWORD_LENGTH)return null;
  const parts=value.split('.');
  if(parts.length!==2||!/^[-_a-zA-Z0-9]+$/.test(parts[0])||! /^[a-f0-9]{64}$/.test(parts[1]))return null;
  const expected=sessionSignature(parts[0],secret,password);
  if(!timingSafeEqual(Buffer.from(expected,'hex'),Buffer.from(parts[1],'hex')))return null;
  try{const data=JSON.parse(Buffer.from(parts[0],'base64url').toString('utf8'));
    return isAdminEmail(data.email)&&Number.isInteger(data.exp)&&data.exp>Math.floor(now/1000)?data.email:null;
  }catch{return null;}
}
export function readAdminCookie(header:string|undefined):string|undefined{
  return header?.split(';').map(x=>x.trim()).find(x=>x.startsWith(ADMIN_COOKIE+'='))?.slice(ADMIN_COOKIE.length+1);
}
