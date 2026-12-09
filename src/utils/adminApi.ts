// Administrative credentials are verified by the server and kept in an HttpOnly session cookie.
export async function adminSessionActive(email?:string):Promise<boolean>{
  try{const res=await fetch('/api/admin/session',{cache:'no-store',credentials:'same-origin',redirect:'error'});if(!res.ok)return false;const data=await res.json();return Boolean(data.success&&(!email||data.email===email.trim().toLowerCase()));}catch{return false;}
}
export function lockAdminApi(){void fetch('/api/admin/logout',{method:'POST',cache:'no-store',credentials:'same-origin'}).catch(()=>{});}
export async function adminFetch(path:string,init:RequestInit={}):Promise<Response>{
  if(!path.startsWith('/api/')||path.startsWith('//'))throw new Error('Administrative API must be same-origin.');
  return fetch(path,{...init,credentials:'same-origin',cache:'no-store',redirect:'error'});
}
