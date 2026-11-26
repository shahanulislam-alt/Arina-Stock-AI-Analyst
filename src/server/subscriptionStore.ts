import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { SubscriptionPaymentRequest, MembershipTier, PaymentGatewayType, SubscriptionRequestStatus } from '../types/auth.js';
import { isCloudflareWorker } from './runtime.js';

export interface PersistentSubscriptionRequest extends SubscriptionPaymentRequest {
  authApprovalToken: string;
}

export interface ApprovedUserRecord {
  email: string;
  name: string;
  tier: MembershipTier;
  planName: string;
  status: 'ACTIVE' | 'EXPIRED' | 'REVOKED' | 'UNAPPROVED';
  approvedAt: string;
  approvedBy: string;
  expiresAt: string;
  requestType?: 'SIGNUP' | 'SUBSCRIPTION';
  transactionId?: string;
  gateway?: PaymentGatewayType;
  amountBdt?: number;
  passwordHash?: string;
}

const DATA_DIR = path.join(process.cwd(), 'data');
const REQUESTS_FILE = path.join(DATA_DIR, 'subscription_requests.json');
const APPROVED_USERS_FILE = path.join(DATA_DIR, 'approved_users.json');

// Ensure directory exists
function ensureDataDir(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
  } catch (err) {
    console.warn('[SubscriptionStore] Could not create data directory:', err);
  }
}

class SubscriptionStore {
  private requests: PersistentSubscriptionRequest[] = [];
  private approvedUsers: Map<string, ApprovedUserRecord> = new Map();

  /**
   * Set whenever state changed and still has to be saved by someone other than this class.
   * On Cloudflare Workers there is no disk: the Worker entry stores exportState() in KV when this is true.
   */
  public dirty = false;

  constructor() {
    this.loadFromDisk();
  }

  /** Snapshot of everything this store holds (used for KV persistence on Cloudflare). */
  public exportState(): { requests: PersistentSubscriptionRequest[]; approved: ApprovedUserRecord[] } {
    return { requests: [...this.requests], approved: Array.from(this.approvedUsers.values()) };
  }

  /** Replace the in-memory state (used when restoring from KV). */
  public importState(state: { requests?: PersistentSubscriptionRequest[]; approved?: ApprovedUserRecord[] }): void {
    this.requests = Array.isArray(state.requests) ? state.requests : [];
    this.approvedUsers.clear();
    for (const u of Array.isArray(state.approved) ? state.approved : []) {
      if (u?.email) this.approvedUsers.set(u.email.toLowerCase(), u);
    }
    this.dirty = false;
  }

  private loadFromDisk(): void {
    if (isCloudflareWorker) return; // state is restored from KV by the Worker entry
    ensureDataDir();

    // Load Requests (starts clean, zero seed requests)
    try {
      if (fs.existsSync(REQUESTS_FILE)) {
        const raw = fs.readFileSync(REQUESTS_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          this.requests = parsed;
        } else {
          this.requests = [];
          this.saveRequestsToDisk();
        }
      } else {
        this.requests = [];
        this.saveRequestsToDisk();
      }
    } catch (e) {
      console.warn('[SubscriptionStore] Error reading requests file:', e);
      this.requests = [];
    }

    // Load Approved Users (starts clean, zero seed approvals)
    try {
      if (fs.existsSync(APPROVED_USERS_FILE)) {
        const raw = fs.readFileSync(APPROVED_USERS_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          this.approvedUsers.clear();
          for (const u of parsed) {
            this.approvedUsers.set(u.email.toLowerCase(), u);
          }
        }
      } else {
        this.approvedUsers.clear();
        this.saveApprovedUsersToDisk();
      }
    } catch (e) {
      console.warn('[SubscriptionStore] Error reading approved users file:', e);
    }
  }

  public saveRequestsToDisk(): void {
    if (isCloudflareWorker) {
      this.dirty = true;
      return;
    }
    try {
      ensureDataDir();
      fs.writeFileSync(REQUESTS_FILE, JSON.stringify(this.requests, null, 2), 'utf-8');
    } catch (err) {
      console.warn('[SubscriptionStore] Failed to save requests to disk:', err);
    }
  }

  public saveApprovedUsersToDisk(): void {
    if (isCloudflareWorker) {
      this.dirty = true;
      return;
    }
    try {
      ensureDataDir();
      const list = Array.from(this.approvedUsers.values());
      fs.writeFileSync(APPROVED_USERS_FILE, JSON.stringify(list, null, 2), 'utf-8');
    } catch (err) {
      console.warn('[SubscriptionStore] Failed to save approved users to disk:', err);
    }
  }

  public getAllRequests(): PersistentSubscriptionRequest[] {
    return [...this.requests];
  }

  public getPendingCount(): number {
    return this.requests.filter((r) => r.status === 'PENDING').length;
  }

  public getRequestById(id: string): PersistentSubscriptionRequest | undefined {
    return this.requests.find((r) => r.id === id);
  }

  public getRequestByToken(token: string): PersistentSubscriptionRequest | undefined {
    return this.requests.find((r) => r.authApprovalToken === token);
  }

  /**
   * Create account sign-up request awaiting admin approval
   */
  public createSignUpRequest(data: {
    email: string;
    userName: string;
    passwordHash: string;
    notes?: string;
  }): PersistentSubscriptionRequest {
    const now = new Date();
    const dateStr = now.toISOString().replace('T', ' ').slice(0, 19) + ' BST';
    const id = `SIGNUP-${Date.now().toString().slice(-6)}`;
    const authApprovalToken = crypto.randomBytes(32).toString('hex');

    // Remove any previous pending request for this same email to avoid duplicates
    this.requests = this.requests.filter((r) => r.email.toLowerCase() !== data.email.toLowerCase());

    const newReq: PersistentSubscriptionRequest = {
      id,
      email: data.email.trim().toLowerCase(),
      userName: data.userName.trim() || data.email.split('@')[0],
      requestedTier: 'PRO',
      planName: 'Platform Account Registration',
      gateway: 'bKash',
      transactionId: `SIGNUP-${Date.now().toString().slice(-6)}`,
      senderPhoneOrCard: 'Account Sign-Up',
      amountBdt: 0,
      durationMonths: 1,
      submittedAt: dateStr,
      status: 'PENDING',
      requestType: 'SIGNUP',
      passwordHash: data.passwordHash,
      notes: data.notes || 'User registration sign-up awaiting admin approval',
      authApprovalToken,
    };

    this.requests.unshift(newReq);
    this.saveRequestsToDisk();
    return newReq;
  }

  /**
   * Create paid subscription payment request awaiting admin approval
   */
  public createRequest(data: {
    email: string;
    userName: string;
    requestedTier: MembershipTier;
    planName?: string;
    gateway: PaymentGatewayType;
    transactionId: string;
    senderPhoneOrCard: string;
    amountBdt: number;
    durationMonths: number;
    notes?: string;
  }): PersistentSubscriptionRequest {
    const now = new Date();
    const dateStr = now.toISOString().replace('T', ' ').slice(0, 19) + ' BST';
    const id = `REQ-${Date.now().toString().slice(-6)}`;
    const authApprovalToken = crypto.randomBytes(32).toString('hex');

    const newReq: PersistentSubscriptionRequest = {
      id,
      email: data.email.trim().toLowerCase(),
      userName: data.userName.trim() || data.email.split('@')[0],
      requestedTier: data.requestedTier,
      planName: data.planName || `${data.requestedTier === 'PRO' ? 'Terminal Pro' : 'Institutional VIP'} (${data.durationMonths}M)`,
      gateway: data.gateway,
      transactionId: data.transactionId.trim().toUpperCase(),
      senderPhoneOrCard: data.senderPhoneOrCard.trim(),
      amountBdt: data.amountBdt,
      durationMonths: data.durationMonths || 1,
      submittedAt: dateStr,
      status: 'PENDING',
      requestType: 'SUBSCRIPTION',
      notes: data.notes || 'Submitted via platform checkout',
      authApprovalToken,
    };

    this.requests.unshift(newReq);
    this.saveRequestsToDisk();
    return newReq;
  }

  /**
   * Approve a request (both Sign-Up or Subscription)
   */
  public approveRequest(
    id: string,
    approvedBy: string = 'admin@arinaplatform.com',
    token?: string
  ): { success: boolean; request?: PersistentSubscriptionRequest; message: string; alreadyApproved?: boolean } {
    const req = this.requests.find((r) => r.id === id);

    if (!req) {
      return { success: false, message: `Request ID ${id} not found.` };
    }

    if (token && req.authApprovalToken !== token) {
      return { success: false, message: 'Invalid or expired authorization token.' };
    }

    const now = new Date();
    const approvedAt = now.toISOString().replace('T', ' ').slice(0, 19) + ' BST';

    // Calculate expiration date (default 30 days or based on duration)
    const expiresDate = new Date();
    expiresDate.setMonth(expiresDate.getMonth() + (req.durationMonths || 1));

    req.status = 'APPROVED';
    req.approvedAt = approvedAt;
    req.approvedBy = approvedBy;
    this.saveRequestsToDisk();

    // Register into approvedUsers map
    const userRecord: ApprovedUserRecord = {
      email: req.email.toLowerCase(),
      name: req.userName,
      tier: req.requestedTier || 'PRO',
      planName: req.planName,
      status: 'ACTIVE',
      approvedAt,
      approvedBy,
      expiresAt: expiresDate.toISOString(),
      requestType: req.requestType,
      transactionId: req.transactionId,
      gateway: req.gateway,
      amountBdt: req.amountBdt,
      passwordHash: req.passwordHash,
    };

    this.approvedUsers.set(req.email.toLowerCase(), userRecord);
    this.saveApprovedUsersToDisk();

    return {
      success: true,
      request: req,
      message: `Successfully authorized and approved ${req.userName} (${req.email})! Access is now active.`,
    };
  }

  /**
   * UNAPPROVE: At any time, admin can unapprove to immediately revoke access!
   */
  public unapproveRequest(
    id: string,
    reason: string = 'Access revoked by administrator'
  ): { success: boolean; request?: PersistentSubscriptionRequest; message: string } {
    const req = this.requests.find((r) => r.id === id);

    if (!req) {
      return { success: false, message: `Request ID ${id} not found.` };
    }

    req.status = 'UNAPPROVED';
    req.rejectionReason = reason;
    this.saveRequestsToDisk();

    // Remove from approvedUsers map to cut off access immediately
    this.approvedUsers.delete(req.email.toLowerCase());
    this.saveApprovedUsersToDisk();

    return {
      success: true,
      request: req,
      message: `User ${req.userName} (${req.email}) has been UNAPPROVED. Platform access is immediately revoked.`,
    };
  }

  /**
   * DECLINE / REJECT: Decline request
   */
  public rejectRequest(
    id: string,
    reason: string = 'Declined by administrator',
    token?: string
  ): { success: boolean; request?: PersistentSubscriptionRequest; message: string } {
    const req = this.requests.find((r) => r.id === id);

    if (!req) {
      return { success: false, message: `Request ID ${id} not found.` };
    }

    if (token && req.authApprovalToken !== token) {
      return { success: false, message: 'Invalid or expired authorization token.' };
    }

    req.status = 'DECLINED';
    req.rejectionReason = reason;
    this.saveRequestsToDisk();

    // Remove from active approved users if previously added
    this.approvedUsers.delete(req.email.toLowerCase());
    this.saveApprovedUsersToDisk();

    return {
      success: true,
      request: req,
      message: `Request for ${req.userName} (${req.email}) was DECLINED: ${reason}`,
    };
  }

  /**
   * DELETE / REMOVE: Permanently delete a single request
   */
  public deleteRequest(id: string): { success: boolean; message: string } {
    const index = this.requests.findIndex((r) => r.id === id);
    if (index === -1) {
      return { success: false, message: `Request ID ${id} not found.` };
    }

    const removed = this.requests[index];
    this.requests.splice(index, 1);
    this.saveRequestsToDisk();

    // If approved, also remove from approved users
    this.approvedUsers.delete(removed.email.toLowerCase());
    this.saveApprovedUsersToDisk();

    return {
      success: true,
      message: `Request ${id} (${removed.email}) permanently removed.`,
    };
  }

  /**
   * CLEAR ALL: Wipe all requests completely (as requested by user)
   */
  public clearAllRequests(): { success: boolean; removedCount: number; message: string } {
    const count = this.requests.length;
    this.requests = [];
    this.approvedUsers.clear();
    this.saveRequestsToDisk();
    this.saveApprovedUsersToDisk();

    return {
      success: true,
      removedCount: count,
      message: `Successfully removed all ${count} requests. The Approval Desk queue is now completely clean.`,
    };
  }

  public manualDirectApprove(
    email: string,
    name: string,
    tier: MembershipTier,
    durationMonths: number,
    approvedBy: string = 'admin@arinaplatform.com',
    notes: string = 'Direct administrative authorization'
  ): PersistentSubscriptionRequest {
    const now = new Date();
    const dateStr = now.toISOString().replace('T', ' ').slice(0, 19) + ' BST';
    const id = `REQ-ADM-${Date.now().toString().slice(-6)}`;
    const authApprovalToken = crypto.randomBytes(32).toString('hex');

    const expiresDate = new Date();
    expiresDate.setMonth(expiresDate.getMonth() + (durationMonths || 1));

    const newReq: PersistentSubscriptionRequest = {
      id,
      email: email.trim().toLowerCase(),
      userName: name.trim() || 'VIP Client',
      requestedTier: tier,
      planName: `${tier === 'PRO' ? 'Terminal Pro' : 'Institutional VIP'} (${durationMonths}M Direct)`,
      gateway: 'bKash',
      transactionId: `ADM-AUTH-${Date.now().toString().slice(-6)}`,
      senderPhoneOrCard: 'Admin Direct Authorization',
      amountBdt: tier === 'PRO' ? 999 * durationMonths : 49990,
      durationMonths,
      submittedAt: dateStr,
      status: 'APPROVED',
      approvedAt: dateStr,
      approvedBy,
      notes,
      authApprovalToken,
    };

    this.requests.unshift(newReq);
    this.saveRequestsToDisk();

    const userRecord: ApprovedUserRecord = {
      email: email.trim().toLowerCase(),
      name: name.trim() || 'VIP Client',
      tier,
      planName: newReq.planName,
      status: 'ACTIVE',
      approvedAt: dateStr,
      approvedBy,
      expiresAt: expiresDate.toISOString(),
      transactionId: newReq.transactionId,
      gateway: newReq.gateway,
      amountBdt: newReq.amountBdt,
    };

    this.approvedUsers.set(email.trim().toLowerCase(), userRecord);
    this.saveApprovedUsersToDisk();

    return newReq;
  }

  public getApprovedUser(email: string): ApprovedUserRecord | undefined {
    if (!email) return undefined;
    const record = this.approvedUsers.get(email.trim().toLowerCase());
    if (!record) return undefined;

    // Check expiry
    const now = new Date();
    const expiry = new Date(record.expiresAt);
    if (now > expiry) {
      record.status = 'EXPIRED';
      this.saveApprovedUsersToDisk();
      return undefined;
    }

    if (record.status !== 'ACTIVE') {
      return undefined;
    }

    return record;
  }

  public isUserApproved(email: string): boolean {
    if (!email) return false;
    const clean = email.trim().toLowerCase();
    // Admin / Owner accounts always approved
    if (clean === 'admin@arinaplatform.com' || clean === 'shahanul.islam@gmail.com') {
      return true;
    }
    const record = this.getApprovedUser(clean);
    return Boolean(record && record.status === 'ACTIVE');
  }

  public getAllApprovedUsers(): ApprovedUserRecord[] {
    return Array.from(this.approvedUsers.values());
  }
}

export const subscriptionStore = new SubscriptionStore();
