// Administrative credentials are held only in the current browser tab's memory.
let token = '';
export function isAdminApiUnlocked(){return token.length>0;}
export function lockAdminApi(){token='';}
export async function unlockAdminApi(candidate:string):Promise<boolean>{
  token='';
  const value=candidate.trim();
  if(value.length<32||value.length>1024)return false;
  try {
    const res=await fetch('/api/admin/session',{headers:{'x-arina-admin-token':value},cache:'no-store',redirect:'error'});
    if(!res.ok||!(await res.json()).success)return false;
    token=value;return true;
  }catch{return false;}
}
export async function adminFetch(path:string,init:RequestInit={}):Promise<Response>{
  if(!path.startsWith('/api/')||path.startsWith('//'))throw new Error('Administrative API must be same-origin.');
  const headers=new Headers(init.headers);
  if(token)headers.set('x-arina-admin-token',token);
  const res=await fetch(path,{...init,headers,cache:'no-store',redirect:'error'});
  if(res.status===401)lockAdminApi();
  return res;
}
