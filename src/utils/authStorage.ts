import { UserProfile, MembershipTier, SubscriptionInfo, SubscriptionRequestStatus } from '../types/auth.js';

const AUTH_USER_KEY = 'dse_analyst_auth_user';
const USERS_DB_KEY = 'dse_analyst_registered_users';
const REMEMBER_ME_KEY = 'dse_analyst_remember_me';
const EXPLICIT_LOGOUT_KEY = 'dse_analyst_explicit_logout';

export interface StoredAccount {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: string;
  role: string;
  membershipTier?: MembershipTier;
  membership?: SubscriptionInfo;
  isApproved?: boolean;
  approvalStatus?: SubscriptionRequestStatus;
}

export const OWNER_EMAIL = 'shahanul.islam@gmail.com';
export const ADMIN_EMAIL = 'admin@arinaplatform.com';

// Authorized administrators with lifetime VIP access and approval powers
export const DEFAULT_ACCOUNTS: StoredAccount[] = [
  {
    id: 'user-shahanul-01',
    name: 'Shahanul Islam',
    email: 'shahanul.islam@gmail.com',
    passwordHash: '',
    createdAt: '2026-10-01T00:00:00.000Z',
    role: 'SUPER_ADMIN',
    isApproved: true,
    approvalStatus: 'APPROVED',
  },
  {
    id: 'user-admin-02',
    name: 'Platform Administrator',
    email: 'admin@arinaplatform.com',
    passwordHash: '',
    createdAt: '2026-10-01T00:00:00.000Z',
    role: 'SUPER_ADMIN',
    isApproved: true,
    approvalStatus: 'APPROVED',
  },
];

export function isOwnerEmail(email?: string | null): boolean {
  if (!email) return false;
  const clean = email.trim().toLowerCase();
  return clean === OWNER_EMAIL.toLowerCase() || clean === ADMIN_EMAIL.toLowerCase();
}

// Private research release: never retain legacy subscriber passwords on this device.
export function getRegisteredAccounts(): StoredAccount[] {
  try {localStorage.removeItem(USERS_DB_KEY);} catch {}
  return DEFAULT_ACCOUNTS.map(a=>({...a,passwordHash:''}));
}
export function saveRegisteredAccounts(_accounts:StoredAccount[]) {
  try {localStorage.removeItem(USERS_DB_KEY);} catch {}
}

export function applyUserAccessRules(user: UserProfile): UserProfile {
  // Designated administrators: lifetime Institutional VIP access, payment exempt
  if (isOwnerEmail(user.email)) {
    return {
      ...user,
      isOwner: true,
      role: 'SUPER_ADMIN',
      membershipTier: 'INSTITUTIONAL',
      membership: {
        tier: 'INSTITUTIONAL',
        planName: 'Platform Administrator Lifetime VIP Pass',
        status: 'ACTIVE',
        expiresAt: '2099-12-31T23:59:59.000Z',
        amountBdt: 0,
        paymentMethod: 'Bank Card',
        paidAt: '2026-10-01T00:00:00.000Z',
        transactionId: 'ADMIN-PERPETUAL-ACCESS',
      },
    };
  }
  return user;
}

export function getOwnerProfile(): UserProfile {
  return applyUserAccessRules({
    id: DEFAULT_ACCOUNTS[0].id,
    name: DEFAULT_ACCOUNTS[0].name,
    email: DEFAULT_ACCOUNTS[0].email,
    createdAt: DEFAULT_ACCOUNTS[0].createdAt,
    role: 'SUPER_ADMIN',
  });
}

export function getAdminProfile(): UserProfile {
  return applyUserAccessRules({
    id: DEFAULT_ACCOUNTS[1].id,
    name: DEFAULT_ACCOUNTS[1].name,
    email: DEFAULT_ACCOUNTS[1].email,
    createdAt: DEFAULT_ACCOUNTS[1].createdAt,
    role: 'SUPER_ADMIN',
  });
}

export function getCurrentUser(): UserProfile | null {
  try {
    getRegisteredAccounts();
    const raw = localStorage.getItem(AUTH_USER_KEY);
    if (raw) {
      const user = JSON.parse(raw) as UserProfile;
      if (user && isOwnerEmail(user.email)) {
        return applyUserAccessRules(user);
      }
    }
    return null;
  } catch (err) {
    return null;
  }
}

export function saveCurrentUser(user: UserProfile, rememberMe: boolean = true) {
  try {
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
    localStorage.setItem(REMEMBER_ME_KEY, rememberMe ? 'true' : 'false');
    localStorage.removeItem(EXPLICIT_LOGOUT_KEY);
  } catch (err) {
    console.warn('Failed to save current user:', err);
  }
}

export function clearCurrentUser() {
  try {
    localStorage.removeItem(AUTH_USER_KEY);
    localStorage.setItem(EXPLICIT_LOGOUT_KEY, 'true');
  } catch (err) {
    console.warn('Failed to clear current user:', err);
  }
}

export function getRememberMeSetting(): boolean {
  try {
    return localStorage.getItem(REMEMBER_ME_KEY) === 'true';
  } catch {
    return true;
  }
}

/**
 * Authenticates user credentials with admin gatekeeping:
 * - Admin emails log in immediately with full access
 * - Non-admin users are checked against server approval records
 * - Pending, Declined, or Unapproved accounts cannot sign in
 */
export async function authenticateUser(
  email: string,
  pass: string,
  rememberMe: boolean = true
): Promise<{ success: boolean; user?: UserProfile; error?: string; status?: string }> {
  const cleanEmail = email.trim().toLowerCase();
  if(isOwnerEmail(cleanEmail)){
    try{
      const res=await fetch('/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:cleanEmail,password:pass}),cache:'no-store',credentials:'same-origin'});
      const data=await res.json().catch(()=>null);
      if(!res.ok||!data?.success){
        const error=data?.code==='ADMIN_CONFIG_REQUIRED'?'Administrator runtime configuration is missing or invalid. Verify the preview runtime secrets in Cloudflare.':data?.code==='ORIGIN_REJECTED'?'The server rejected the browser origin. Open the correct application URL and retry.':res.status>=500?'Administrator login service is unavailable. Check the Worker logs.':res.status===401?'Administrator sign-in failed. Check your configured password.':'Unexpected sign-in response (HTTP '+res.status+'). Check the Worker logs.';
        return {success:false,error};
      }
      getRegisteredAccounts(); // purge legacy browser-stored admin passwords
      const user=cleanEmail===OWNER_EMAIL?getOwnerProfile():getAdminProfile();
      saveCurrentUser(user,rememberMe);return {success:true,user};
    }catch{return {success:false,error:'Administrator sign-in requires a connection to the server.'};}
  }

  return memberRequest('login',{email:cleanEmail,password:pass,remember:rememberMe});
}

async function memberRequest(action:string,body:object):Promise<{success:boolean;user?:UserProfile;error?:string;pendingApproval?:boolean}>{
 try{
 const response=await fetch('/api/member/'+action,{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const data=await response.json();
 if(response.ok&&data.success&&data.user&&!isOwnerEmail(data.user.email))return {success:true,user:data.user};
 return {success:false,error:data.error||'Account service unavailable. Please try again later.'};
 }catch{return {success:false,error:'Could not reach the account service. Check your connection and retry.'}}
}
export function registerNewUser(name:string,email:string,password:string){
 return memberRequest('signup',{name,email,password});
}
export function checkUserExists(email:string):boolean{return isOwnerEmail(email);}
export function resetUserPassword(_email:string,_newPassword:string):{success:boolean;error?:string}{
 return {success:false,error:'Password reset is unavailable. Administrators may rotate their private runtime password in Cloudflare.'};
}
