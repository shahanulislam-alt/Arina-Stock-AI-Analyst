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

export function getRegisteredAccounts(): StoredAccount[] {
  try {
    const raw = localStorage.getItem(USERS_DB_KEY);
    if (!raw) {
      localStorage.setItem(USERS_DB_KEY, JSON.stringify(DEFAULT_ACCOUNTS));
      return DEFAULT_ACCOUNTS;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      // Purge any unwanted demo accounts from older sessions
      const sanitized = parsed.filter(
        (a) => a && a.email && a.email.toLowerCase() !== 'trader@dse-smartanalyst.ai'
      ).map(a=>isOwnerEmail(a.email)?{...a,passwordHash:''}:a);
      localStorage.setItem(USERS_DB_KEY,JSON.stringify(sanitized));
      // Ensure default admin accounts exist
      for (const def of DEFAULT_ACCOUNTS) {
        if (!sanitized.some((a) => a.email.toLowerCase() === def.email.toLowerCase())) {
          sanitized.push(def);
        }
      }
      return sanitized;
    }
    return DEFAULT_ACCOUNTS;
  } catch (err) {
    return DEFAULT_ACCOUNTS;
  }
}

export function saveRegisteredAccounts(accounts: StoredAccount[]) {
  try {
    localStorage.setItem(USERS_DB_KEY, JSON.stringify(accounts));
  } catch (err) {
    console.warn('Failed to save accounts in localStorage:', err);
  }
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
    const raw = localStorage.getItem(AUTH_USER_KEY);
    if (raw) {
      const user = JSON.parse(raw) as UserProfile;
      if (user && user.email) {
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

  const accounts = getRegisteredAccounts();
  const found = accounts.find((a) => a.email.toLowerCase() === cleanEmail);

  if (!found) {
    return {
      success: false,
      error: 'No account found with this email address. Please sign up first.',
    };
  }

  if (found.passwordHash !== pass) {
    return {
      success: false,
      error: 'Incorrect password. Please verify your credentials and try again.',
    };
  }

  // Verify approval status with server
  try {
    const res = await fetch(`/api/subscription/status?email=${encodeURIComponent(cleanEmail)}`);
    const data = await res.json();
    if(!res.ok||!data.success)return {success:false,error:'Approval verification unavailable. Please retry when the server is reachable.'};

    if (data.status === 'UNAPPROVED') {
      found.isApproved = false;
      found.approvalStatus = 'UNAPPROVED';
      saveRegisteredAccounts(accounts);
      return {
        success: false,
        status: 'UNAPPROVED',
        error: 'Your account access has been unapproved by the administrator. Please contact admin@arinaplatform.com to restore access.',
      };
    }

    if (data.status === 'DECLINED' || data.status === 'REJECTED') {
      found.isApproved = false;
      found.approvalStatus = 'DECLINED';
      saveRegisteredAccounts(accounts);
      return {
        success: false,
        status: 'DECLINED',
        error: 'Your registration request was declined by the administrator. Contact admin@arinaplatform.com for assistance.',
      };
    }

    if (data.status !== 'ACTIVE' || data.isApproved !== true || data.isSubscribed !== true) {
      found.isApproved = false;
      found.approvalStatus = 'PENDING';
      saveRegisteredAccounts(accounts);
      return {
        success: false,
        status: 'PENDING',
        error: 'Your account is pending administrator approval by admin@arinaplatform.com. You will be able to log in once approved.',
      };
    }

    // User is approved by admin!
    found.isApproved = true;
    found.approvalStatus = 'APPROVED';
    if (data.tier) found.membershipTier = data.tier;
    saveRegisteredAccounts(accounts);
  } catch (err) {
    return {success:false,error:'Approval verification unavailable. Please retry when the server is reachable.'};
  }

  const userProfile: UserProfile = applyUserAccessRules({
    id: found.id,
    name: found.name,
    email: found.email,
    createdAt: found.createdAt,
    role: found.role,
    membershipTier: found.membershipTier || 'PRO',
  });

  saveCurrentUser(userProfile, rememberMe);
  return { success: true, user: userProfile };
}

/**
 * Registers a new user:
 * 1. Dispatches sign-up request to server backend (/api/auth/register-request)
 * 2. Backend adds request to Approval Desk and emails admin@arinaplatform.com
 * 3. User is stored with pending status (isApproved: false)
 * 4. User CANNOT log in until admin approves
 */
export async function registerNewUser(
  name: string,
  email: string,
  pass: string
): Promise<{ success: boolean; user?: UserProfile; pendingApproval?: boolean; error?: string; message?: string }> {
  const cleanName = name.trim();
  const cleanEmail = email.trim().toLowerCase();

  const accounts = getRegisteredAccounts();
  const exists = accounts.find((a) => a.email.toLowerCase() === cleanEmail);

  if (exists) {
    return {
      success: false,
      error: 'An account with this email address already exists. Please Sign In instead.',
    };
  }

  // 1. Submit sign-up request to server
  try {
    const res=await fetch('/api/auth/register-request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: cleanName,
        email: cleanEmail,
        notes: 'User registration submitted via platform Sign Up form awaiting admin authorization',
      }),
    });
    const result=await res.json().catch(()=>null);
    if(!res.ok||!result?.success)return {success:false,error:'Registration was not accepted by the server. Contact the administrator or retry.'};
  } catch (err) {
    return {success:false,error:'Registration could not reach the server. Please retry.'};
  }

  // 2. Save pending account locally
  const newAccount: StoredAccount = {
    id: `user-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    name: cleanName,
    email: cleanEmail,
    passwordHash: pass,
    createdAt: new Date().toISOString(),
    role: 'Quant Trader',
    isApproved: false,
    approvalStatus: 'PENDING',
  };

  accounts.push(newAccount);
  saveRegisteredAccounts(accounts);

  // Note: DO NOT call saveCurrentUser! Account must wait for admin approval
  return {
    success: true,
    pendingApproval: true,
    message: 'Registration submitted successfully! Your account is pending administrator approval. An authorization request has been dispatched to admin@arinaplatform.com. You can log in once the admin approves your account.',
  };
}

export function checkUserExists(email: string): boolean {
  const cleanEmail = email.trim().toLowerCase();
  const accounts = getRegisteredAccounts();
  return accounts.some((a) => a.email.toLowerCase() === cleanEmail);
}

export function resetUserPassword(
  email: string,
  newPassword: string
): { success: boolean; error?: string } {
  const cleanEmail = email.trim().toLowerCase();
  const accounts = getRegisteredAccounts();
  if(isOwnerEmail(cleanEmail))return {success:false,error:'Change the private administrator login password in Cloudflare runtime secrets.'};
  const idx = accounts.findIndex((a) => a.email.toLowerCase() === cleanEmail);

  if (idx === -1) {
    return {
      success: false,
      error: 'No registered account found with this email address.',
    };
  }

  accounts[idx].passwordHash = newPassword;
  saveRegisteredAccounts(accounts);
  return { success: true };
}
