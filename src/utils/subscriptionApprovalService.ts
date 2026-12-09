import { 
  SubscriptionPaymentRequest, 
  MembershipTier, 
  PaymentGatewayType, 
  UserProfile, 
  SubscriptionInfo 
} from '../types/auth.js';
import { getRegisteredAccounts, saveRegisteredAccounts, isOwnerEmail } from './authStorage.js';

const SUBSCRIPTION_REQUESTS_KEY = 'dse_subscription_requests';

// Memory fallback for Node.js / test environments where localStorage is not defined
const memoryStorage = new Map<string, string>();

function getStorageItem(key: string): string | null {
  try {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(key);
    }
  } catch (e) {
    // ignore
  }
  return memoryStorage.get(key) || null;
}

function setStorageItem(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value);
      return;
    }
  } catch (e) {
    // ignore
  }
  memoryStorage.set(key, value);
}

// Zero seed requests: user explicitly requested to remove all unapproved dummy records
const SEED_REQUESTS: SubscriptionPaymentRequest[] = [];

// Legacy dummy emails to sanitize out of any stored browser state
const DUMMY_EMAILS = new Set([
  'kamrul.hasan@yahoo.com',
  'nazmul.brokerage@gmail.com',
  'farhana.invest@gmail.com',
  'monir.hossain@gmail.com',
]);

export function getSubscriptionRequests(): SubscriptionPaymentRequest[] {
  try {
    const raw = getStorageItem(SUBSCRIPTION_REQUESTS_KEY);
    if (!raw) {
      setStorageItem(SUBSCRIPTION_REQUESTS_KEY, JSON.stringify([]));
      return [];
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      // Purge any legacy dummy seed entries
      const sanitized = parsed.filter(
        (r) => r && r.email && !DUMMY_EMAILS.has(r.email.toLowerCase())
      );
      if (sanitized.length !== parsed.length) {
        setStorageItem(SUBSCRIPTION_REQUESTS_KEY, JSON.stringify(sanitized));
      }
      return sanitized;
    }
    return [];
  } catch (e) {
    return [];
  }
}

export function saveSubscriptionRequests(requests: SubscriptionPaymentRequest[]): void {
  try {
    const sanitized = (requests || []).filter(
      (r) => r && r.email && !DUMMY_EMAILS.has(r.email.toLowerCase())
    );
    setStorageItem(SUBSCRIPTION_REQUESTS_KEY, JSON.stringify(sanitized));
  } catch (e) {
    console.warn('Failed to save subscription requests to storage:', e);
  }
}

/**
 * Fetch all subscription & sign-up requests from the backend server
 */
export async function fetchSubscriptionRequestsFromServer(): Promise<{
  requests: SubscriptionPaymentRequest[];
  pendingCount: number;
  approvedCount: number;
}> {
  try {
    const res = await fetch('/api/subscription/requests');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (data.success && Array.isArray(data.requests)) {
      saveSubscriptionRequests(data.requests);
      return {
        requests: data.requests,
        pendingCount: data.pendingCount ?? 0,
        approvedCount: data.approvedCount ?? 0,
      };
    }
  } catch (err) {
    console.warn('[Subscription] Fallback to local storage requests:', err);
  }

  const local = getSubscriptionRequests();
  return {
    requests: local,
    pendingCount: local.filter((r) => r.status === 'PENDING').length,
    approvedCount: local.filter((r) => r.status === 'APPROVED').length,
  };
}

/**
 * Submit a new payment transaction to the backend server and dispatch authorization email
 */
export async function submitSubscriptionRequestToServer(
  request: Omit<SubscriptionPaymentRequest, 'id' | 'submittedAt' | 'status'>
): Promise<{ success: boolean; request: SubscriptionPaymentRequest; message: string }> {
  try {
    const res = await fetch('/api/subscription/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });

    const data = await res.json();
    if (data.success && data.request) {
      const acknowledged: SubscriptionPaymentRequest = {...request, ...data.request};
      const local = getSubscriptionRequests().filter((r) => r.id !== acknowledged.id);
      local.unshift(acknowledged);
      saveSubscriptionRequests(local);

      return {
        success: true,
        request: acknowledged,
        message: data.message || 'Subscription request submitted and admin authorization email dispatched.',
      };
    }
  } catch (err) {
    console.warn('[Subscription] Server submission failed, using local offline fallback:', err);
  }

  const localReq = submitSubscriptionRequest(request);
  return {
    success: true,
    request: localReq,
    message: 'Subscription request recorded locally. Administrator authorization is pending.',
  };
}

/**
 * Submit a new payment transaction for admin verification & approval (synchronous helper)
 */
export function submitSubscriptionRequest(
  request: Omit<SubscriptionPaymentRequest, 'id' | 'submittedAt' | 'status'>
): SubscriptionPaymentRequest {
  const requests = getSubscriptionRequests();
  
  const now = new Date();
  const dateStr = now.toISOString().replace('T', ' ').slice(0, 19) + ' BST';
  
  const newReq: SubscriptionPaymentRequest = {
    ...request,
    id: `REQ-${Date.now().toString().slice(-6)}`,
    submittedAt: dateStr,
    status: 'PENDING',
    requestType: request.requestType || 'SUBSCRIPTION',
  };

  requests.unshift(newReq);
  saveSubscriptionRequests(requests);

  fetch('/api/subscription/request', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  }).catch((err) => console.debug('Background server request notice:', err));

  return newReq;
}

/**
 * Approve a pending request by ID via the server API
 */
export async function approveSubscriptionRequestOnServer(
  requestId: string,
  approvedBy: string = 'admin@arinaplatform.com',
  adminNotes?: string
): Promise<{ success: boolean; request?: SubscriptionPaymentRequest; message: string }> {
  try {
    const res = await fetch('/api/subscription/approve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: requestId, approvedBy, adminNotes }),
    });

    const data = await res.json();
    if (data.success && data.request) {
      approveSubscriptionRequest(requestId, approvedBy);
      return {
        success: true,
        request: data.request,
        message: data.message || `Request approved for ${data.request.email}!`,
      };
    }
    return { success: false, message: data.message || 'Failed to approve request.' };
  } catch (err) {
    console.warn('[Subscription] Server approval error, falling back to local:', err);
    return approveSubscriptionRequest(requestId, approvedBy);
  }
}

/**
 * Approve a pending request by ID (local helper)
 */
export function approveSubscriptionRequest(
  requestId: string,
  approvedBy: string = 'admin@arinaplatform.com'
): { success: boolean; request?: SubscriptionPaymentRequest; message: string } {
  const requests = getSubscriptionRequests();
  const index = requests.findIndex((r) => r.id === requestId);

  if (index === -1) {
    return { success: false, message: 'Request not found.' };
  }

  const req = requests[index];
  const now = new Date();
  const approvedAt = now.toISOString().replace('T', ' ').slice(0, 19) + ' BST';

  const expiresDate = new Date();
  expiresDate.setMonth(expiresDate.getMonth() + (req.durationMonths || 1));

  req.status = 'APPROVED';
  req.approvedAt = approvedAt;
  req.approvedBy = approvedBy;
  requests[index] = req;
  saveSubscriptionRequests(requests);

  // Update registered accounts so this email has active access
  try {
    const registered = getRegisteredAccounts();
    const acct = registered.find((a) => a.email.toLowerCase() === req.email.toLowerCase());
    if (acct) {
      acct.isApproved = true;
      acct.approvalStatus = 'APPROVED';
      acct.membershipTier = req.requestedTier || 'PRO';
      acct.membership = {
        tier: req.requestedTier || 'PRO',
        planName: req.planName,
        status: 'ACTIVE',
        expiresAt: expiresDate.toISOString(),
        paymentMethod: req.gateway,
        transactionId: req.transactionId,
        amountBdt: req.amountBdt,
        paidAt: req.submittedAt,
      };
      saveRegisteredAccounts(registered);
    }
  } catch (err) {
    console.warn('Error updating account record on approval:', err);
  }

  return {
    success: true,
    request: req,
    message: `Account approved for ${req.email}! Platform access granted.`,
  };
}

/**
 * UNAPPROVE: At any time, admin can unapprove to immediately revoke access!
 */
export async function unapproveSubscriptionRequestOnServer(
  requestId: string,
  reason: string = 'Access revoked by administrator'
): Promise<{ success: boolean; request?: SubscriptionPaymentRequest; message: string }> {
  try {
    const res = await fetch('/api/subscription/unapprove', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: requestId, reason }),
    });

    const data = await res.json();
    if (data.success) {
      unapproveSubscriptionRequest(requestId, reason);
      return data;
    }
  } catch (err) {
    console.warn('[Subscription] Server unapprove error, falling back to local:', err);
  }

  return unapproveSubscriptionRequest(requestId, reason);
}

/**
 * Unapprove a request (local helper)
 */
export function unapproveSubscriptionRequest(
  requestId: string,
  reason: string = 'Access revoked by administrator'
): { success: boolean; request?: SubscriptionPaymentRequest; message: string } {
  const requests = getSubscriptionRequests();
  const index = requests.findIndex((r) => r.id === requestId);

  if (index === -1) {
    return { success: false, message: 'Request not found.' };
  }

  const req = requests[index];
  req.status = 'UNAPPROVED';
  req.rejectionReason = reason;
  requests[index] = req;
  saveSubscriptionRequests(requests);

  // Revoke from registered accounts
  try {
    const registered = getRegisteredAccounts();
    const acct = registered.find((a) => a.email.toLowerCase() === req.email.toLowerCase());
    if (acct) {
      acct.isApproved = false;
      acct.approvalStatus = 'UNAPPROVED';
      if (acct.membership) {
        acct.membership.status = 'EXPIRED';
      }
      saveRegisteredAccounts(registered);
    }
  } catch (err) {
    console.warn('Error updating account record on unapprove:', err);
  }

  return {
    success: true,
    request: req,
    message: `User ${req.userName} (${req.email}) has been UNAPPROVED. Access is revoked.`,
  };
}

/**
 * Reject / Decline a pending request via the server API
 */
export async function rejectSubscriptionRequestOnServer(
  requestId: string,
  reason: string = 'Declined by administrator',
  adminNotes?: string
): Promise<{ success: boolean; request?: SubscriptionPaymentRequest; message: string }> {
  try {
    const res = await fetch('/api/subscription/reject', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: requestId, reason, adminNotes: adminNotes || reason }),
    });

    const data = await res.json();
    if (data.success) {
      rejectSubscriptionRequest(requestId, adminNotes || reason);
      return data;
    }
  } catch (err) {
    console.warn('[Subscription] Server rejection fallback:', err);
  }

  return rejectSubscriptionRequest(requestId, adminNotes || reason);
}

/**
 * Reject a request (local helper)
 */
export function rejectSubscriptionRequest(
  requestId: string,
  reason: string = 'Declined by administrator'
): { success: boolean; request?: SubscriptionPaymentRequest; message: string } {
  const requests = getSubscriptionRequests();
  const index = requests.findIndex((r) => r.id === requestId);

  if (index === -1) {
    return { success: false, message: 'Request not found.' };
  }

  const req = requests[index];
  req.status = 'DECLINED';
  req.rejectionReason = reason;
  requests[index] = req;
  saveSubscriptionRequests(requests);

  try {
    const registered = getRegisteredAccounts();
    const acct = registered.find((a) => a.email.toLowerCase() === req.email.toLowerCase());
    if (acct) {
      acct.isApproved = false;
      acct.approvalStatus = 'DECLINED';
      saveRegisteredAccounts(registered);
    }
  } catch (err) {
    console.warn('Error updating account record on decline:', err);
  }

  return {
    success: true,
    request: req,
    message: `Request ${requestId} declined: ${reason}`,
  };
}

/**
 * Delete a single request permanently
 */
export async function deleteSubscriptionRequestOnServer(
  requestId: string
): Promise<{ success: boolean; message: string }> {
  try {
    const res = await fetch(`/api/subscription/request/${encodeURIComponent(requestId)}`, {
      method: 'DELETE',
    });
    const data = await res.json();
    if (data.success) {
      const requests = getSubscriptionRequests().filter((r) => r.id !== requestId);
      saveSubscriptionRequests(requests);
      return data;
    }
  } catch (err) {
    console.warn('[Subscription] Server delete error:', err);
  }

  const requests = getSubscriptionRequests().filter((r) => r.id !== requestId);
  saveSubscriptionRequests(requests);
  return { success: true, message: `Request ${requestId} deleted.` };
}

/**
 * Clear all requests permanently
 */
export async function clearAllSubscriptionRequestsOnServer(): Promise<{
  success: boolean;
  removedCount: number;
  message: string;
}> {
  try {
    const res = await fetch('/api/subscription/clear-all', {
      method: 'POST',
    });
    const data = await res.json();
    if (data.success) {
      saveSubscriptionRequests([]);
      return data;
    }
  } catch (err) {
    console.warn('[Subscription] Server clear-all error:', err);
  }

  saveSubscriptionRequests([]);
  return { success: true, removedCount: 0, message: 'All requests cleared.' };
}

export interface ManualDirectApproveOptions {
  email?: string;
  userEmail?: string;
  userName?: string;
  tier?: MembershipTier;
  requestedTier?: MembershipTier;
  durationMonths?: number;
  approvedBy?: string;
  adminMemo?: string;
  notes?: string;
}

/**
 * Direct Manual Subscription Grant by Admin on Server
 */
export async function manualDirectApproveUserOnServer(
  email: string,
  userName: string,
  tier: MembershipTier,
  durationMonths: number,
  approvedBy: string = 'admin@arinaplatform.com',
  notes: string = 'Direct administrative authorization'
): Promise<SubscriptionPaymentRequest> {
  try {
    const res = await fetch('/api/subscription/manual-approve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        name: userName,
        tier,
        durationMonths,
        approvedBy,
        notes,
      }),
    });
    const data = await res.json();
    if (data.success && data.request) {
      manualDirectApproveUser(email, userName, tier, durationMonths, approvedBy, notes);
      return data.request;
    }
  } catch (err) {
    console.warn('[Subscription] Direct approve server fallback:', err);
  }

  return manualDirectApproveUser(email, userName, tier, durationMonths, approvedBy, notes);
}

/**
 * Direct Manual Subscription Grant by Admin (no checkout needed)
 */
export function manualDirectApproveUser(
  emailOrOptions: string | ManualDirectApproveOptions,
  userNameArg?: string,
  tierArg?: MembershipTier,
  durationMonthsArg?: number,
  approvedByArg: string = 'admin@arinaplatform.com',
  notesArg: string = 'Direct approval granted by terminal administrator'
): SubscriptionPaymentRequest {
  let email = '';
  let userName = '';
  let tier: MembershipTier = 'PRO';
  let durationMonths = 1;
  let approvedBy = approvedByArg;
  let notes = notesArg;

  if (typeof emailOrOptions === 'object' && emailOrOptions !== null) {
    email = emailOrOptions.email || emailOrOptions.userEmail || '';
    userName = emailOrOptions.userName || email.split('@')[0];
    tier = emailOrOptions.tier || emailOrOptions.requestedTier || 'PRO';
    durationMonths = emailOrOptions.durationMonths || 1;
    approvedBy = emailOrOptions.approvedBy || approvedByArg;
    notes = emailOrOptions.adminMemo || emailOrOptions.notes || notesArg;
  } else {
    email = emailOrOptions;
    userName = userNameArg || email.split('@')[0];
    tier = tierArg || 'PRO';
    durationMonths = durationMonthsArg || 1;
    approvedBy = approvedByArg;
    notes = notesArg;
  }

  const requests = getSubscriptionRequests();
  const now = new Date();
  const dateStr = now.toISOString().replace('T', ' ').slice(0, 19) + ' BST';

  const newReq: SubscriptionPaymentRequest = {
    id: `MANUAL-${Date.now().toString().slice(-6)}`,
    email: email.trim().toLowerCase(),
    userName: userName || email.split('@')[0],
    requestedTier: tier,
    planName: `${tier === 'PRO' ? 'Terminal Pro' : 'Institutional VIP'} (${durationMonths} Mo Direct)`,
    gateway: 'Bank Card',
    transactionId: `ADM-DIR-${Date.now().toString().slice(-6)}`,
    senderPhoneOrCard: 'Admin Direct Authorization',
    amountBdt: tier === 'PRO' ? 999 * durationMonths : 4999 * (durationMonths / 12 || 1),
    durationMonths,
    submittedAt: dateStr,
    status: 'APPROVED',
    approvedAt: dateStr,
    approvedBy,
    notes,
  };

  requests.unshift(newReq);
  saveSubscriptionRequests(requests);
  return newReq;
}

/**
 * Checks with the server if a given email has an active approved subscription
 */
export async function checkUserSubscriptionStatusOnServer(email?: string): Promise<{
  isApproved: boolean;
  isSubscribed: boolean;
  tier: MembershipTier;
  status: string;
  expiresAt?: string;
  planName?: string;
}> {
  if (!email) return { isApproved: false, isSubscribed: false, tier: 'FREE', status: 'UNAUTHENTICATED' };
  const clean = email.trim().toLowerCase();

  // Platform Admins
  if (isOwnerEmail(clean)) {
    return {
      isApproved: true,
      isSubscribed: true,
      tier: 'INSTITUTIONAL',
      status: 'ACTIVE',
      expiresAt: '2099-12-31T23:59:59.000Z',
      planName: 'Platform Administrator VIP Pass',
    };
  }

  try {
    const res = await fetch(`/api/subscription/status?email=${encodeURIComponent(clean)}`);
    const data = await res.json();
    if (data.success) {
      return {
        isApproved: Boolean(data.isApproved),
        isSubscribed: Boolean(data.isSubscribed),
        tier: data.tier || 'FREE',
        status: data.status || 'INACTIVE',
        expiresAt: data.expiresAt,
        planName: data.planName,
      };
    }
  } catch (err) {
    console.debug('[Subscription] Status check fallback to local cache');
  }

  return getApprovedSubscriberDetails(email);
}

/**
 * Checks if a given email has an active approved account/subscription (local check)
 */
export function isEmailApprovedSubscriber(email?: string): boolean {
  if (!email) return false;
  const clean = email.trim().toLowerCase();

  if (isOwnerEmail(clean)) {
    return true;
  }

  const requests = getSubscriptionRequests();
  return requests.some(
    (r) => r && r.email && r.email.trim().toLowerCase() === clean && r.status === 'APPROVED'
  );
}

/**
 * Returns full subscriber approval details for an email (local check)
 */
export function getApprovedSubscriberDetails(email?: string): {
  isApproved: boolean;
  isSubscribed: boolean;
  tier: MembershipTier;
  status: string;
  expiresAt?: string;
  planName?: string;
} {
  if (!email) return { isApproved: false, isSubscribed: false, tier: 'FREE', status: 'UNAUTHENTICATED' };
  const clean = email.trim().toLowerCase();

  if (isOwnerEmail(clean)) {
    return {
      isApproved: true,
      isSubscribed: true,
      tier: 'INSTITUTIONAL',
      status: 'ACTIVE',
      expiresAt: '2099-12-31T23:59:59.000Z',
      planName: 'Platform Administrator VIP Pass',
    };
  }

  const requests = getSubscriptionRequests();
  const approved = requests.find(
    (r) => r && r.email && r.email.trim().toLowerCase() === clean && r.status === 'APPROVED'
  );

  if (approved) {
    return {
      isApproved: true,
      isSubscribed: true,
      tier: approved.requestedTier,
      status: 'ACTIVE',
      expiresAt: '2027-11-02T23:59:59.000Z',
      planName: approved.planName,
    };
  }

  return { isApproved: false, isSubscribed: false, tier: 'FREE', status: 'INACTIVE' };
}

// ================= EMAIL TEMPLATES MANAGEMENT API =================

export interface EmailTemplateDefinition {
  subject: string;
  body: string;
}

export interface EmailTemplatesConfig {
  approval: EmailTemplateDefinition;
  rejection: EmailTemplateDefinition;
  lastUpdatedBst?: string;
  updatedBy?: string;
}

export interface TemplatePlaceholderInfo {
  tag: string;
  label: string;
  description: string;
  example: string;
}

export const FALLBACK_PLACEHOLDERS: TemplatePlaceholderInfo[] = [
  { tag: '{{userName}}', label: 'User Name', description: "Subscriber's full name or trading username", example: 'Arif Rahman' },
  { tag: '{{status}}', label: 'Status', description: 'Application state (e.g. Approved or Declined)', example: 'Approved' },
  { tag: '{{adminNotes}}', label: 'Admin Notes', description: 'Personalized message or reason entered by admin', example: 'Verified via bKash statement #BK77889900' },
  { tag: '{{tier}}', label: 'Plan Tier', description: 'Membership tier assigned to account', example: 'PRO' },
  { tag: '{{planName}}', label: 'Plan Name', description: 'Full description of the chosen package', example: 'Terminal Pro (1 Month)' },
  { tag: '{{loginUrl}}', label: 'Login URL', description: 'Direct link to the ARINA platform terminal', example: 'https://arina-dse.com/' },
  { tag: '{{adminEmail}}', label: 'Admin Email', description: 'Official administrator contact email', example: 'admin@arinaplatform.com' },
  { tag: '{{requestId}}', label: 'Request ID', description: 'Unique identification code of the submission', example: 'SIGNUP-928120' },
  { tag: '{{bstTime}}', label: 'BST Timestamp', description: 'Current Bangladesh Standard Time of authorization', example: '2026-11-09 14:00:00 BST' },
];

/**
 * Fetch active approval and rejection email templates from the server
 */
export async function fetchEmailTemplates(): Promise<{
  success: boolean;
  templates: EmailTemplatesConfig;
  placeholders: TemplatePlaceholderInfo[];
}> {
  try {
    const res = await fetch('/api/subscription/email-templates');
    if (res.ok) {
      const data = await res.json();
      if (data.success && data.templates) {
        return {
          success: true,
          templates: data.templates,
          placeholders: data.placeholders || FALLBACK_PLACEHOLDERS,
        };
      }
    }
  } catch (err) {
    console.warn('[EmailTemplates] Failed to fetch templates from server:', err);
  }

  return {
    success: false,
    templates: {
      approval: {
        subject: '🎉 Welcome to ARINA DSE Smart Analyst AI! Your Account Has Been {{status}}',
        body: 'Dear {{userName}},\n\nYour account has been {{status}}.\nAdmin Notes: {{adminNotes}}\nLogin: {{loginUrl}}',
      },
      rejection: {
        subject: '⚠️ Notice: Your ARINA Platform Request Has Been {{status}}',
        body: 'Dear {{userName}},\n\nYour request has been {{status}}.\nReason: {{adminNotes}}',
      },
      lastUpdatedBst: '2026-11-09 14:00:00 BST',
      updatedBy: 'admin@arinaplatform.com',
    },
    placeholders: FALLBACK_PLACEHOLDERS,
  };
}

/**
 * Save customized approval/rejection templates to the server
 */
export async function saveEmailTemplatesOnServer(
  templates: EmailTemplatesConfig,
  updatedBy: string = 'admin@arinaplatform.com'
): Promise<{ success: boolean; message: string; templates?: EmailTemplatesConfig }> {
  try {
    const res = await fetch('/api/subscription/email-templates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        approval: templates.approval,
        rejection: templates.rejection,
        updatedBy,
      }),
    });

    const data = await res.json();
    return data;
  } catch (err: any) {
    return {
      success: false,
      message: err?.message || 'Failed to connect to server to save templates.',
    };
  }
}

/**
 * Reset templates back to default system templates
 */
export async function resetEmailTemplatesOnServer(
  updatedBy: string = 'admin@arinaplatform.com'
): Promise<{ success: boolean; message: string; templates?: EmailTemplatesConfig }> {
  try {
    const res = await fetch('/api/subscription/email-templates/reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ updatedBy }),
    });

    const data = await res.json();
    return data;
  } catch (err: any) {
    return {
      success: false,
      message: err?.message || 'Failed to connect to server to reset templates.',
    };
  }
}

/**
 * Generate a rendered preview with simulated placeholder data
 */
export async function previewEmailTemplateOnServer(
  type: 'approval' | 'rejection',
  overrides?: Partial<EmailTemplateDefinition>,
  sampleVars?: Partial<Record<string, string>>
): Promise<{
  success: boolean;
  preview?: {
    subject: string;
    body: string;
    html: string;
    variables: Record<string, string>;
  };
}> {
  try {
    const res = await fetch('/api/subscription/email-templates/preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, overrides, sampleVars }),
    });

    return await res.json();
  } catch (err) {
    return { success: false };
  }
}

/**
 * Send a test email with the custom template to an email address
 */
export async function testDispatchEmailTemplate(
  type: 'approval' | 'rejection',
  recipientEmail: string = 'admin@arinaplatform.com',
  customTemplates?: Partial<EmailTemplatesConfig>
): Promise<{ success: boolean; message: string; mode?: string }> {
  try {
    const res = await fetch('/api/subscription/email-templates/test-dispatch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, recipientEmail, customTemplates }),
    });

    return await res.json();
  } catch (err: any) {
    return { success: false, message: err?.message || 'Failed to dispatch test email.' };
  }
}

