import { AdminApiUnlock } from './AdminApiUnlock.js';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  CheckCircle2, XCircle, Clock, ShieldCheck, UserCheck, AlertTriangle,
  Search, RefreshCw, Mail, Check, Sparkles, UserX, Crown,
  Phone, ShieldAlert, Trash2, UserPlus, CreditCard, Shield, AlertOctagon,
  FileText, Send, RotateCcw, Copy, Info, CheckCheck, Sliders, ExternalLink
} from 'lucide-react';
import { 
  SubscriptionPaymentRequest, 
  MembershipTier, 
  SubscriptionRequestStatus,
  UserProfile 
} from '../types/auth.js';
import {
  getSubscriptionRequests,
  fetchSubscriptionRequestsFromServer,
  approveSubscriptionRequestOnServer,
  unapproveSubscriptionRequestOnServer,
  rejectSubscriptionRequestOnServer,
  deleteSubscriptionRequestOnServer,
  clearAllSubscriptionRequestsOnServer,
  manualDirectApproveUserOnServer,
  EmailTemplatesConfig,
  TemplatePlaceholderInfo,
  fetchEmailTemplates,
  saveEmailTemplatesOnServer,
  resetEmailTemplatesOnServer,
  testDispatchEmailTemplate,
  FALLBACK_PLACEHOLDERS,
} from '../utils/subscriptionApprovalService.js';
import { isOwnerEmail, ADMIN_EMAIL, OWNER_EMAIL } from '../utils/authStorage.js';

interface SubscriptionApprovalPanelProps {
  currentUser: UserProfile | null;
  onRefreshUser?: () => void;
}

export const SubscriptionApprovalPanel: React.FC<SubscriptionApprovalPanelProps> = ({
  currentUser,
  onRefreshUser,
}) => {
  const isOwner = isOwnerEmail(currentUser?.email) || currentUser?.role === 'SUPER_ADMIN';

  // Navigation tabs: Queue desk vs Email Template Customizer
  const [activeDeskTab, setActiveDeskTab] = useState<'QUEUE' | 'TEMPLATES'>('QUEUE');

  const [requests, setRequests] = useState<SubscriptionPaymentRequest[]>([]);
  const [filterStatus, setFilterStatus] = useState<'ALL' | SubscriptionRequestStatus>('ALL');
  const [filterType, setFilterType] = useState<'ALL' | 'SIGNUP' | 'SUBSCRIPTION'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Direct approval form state
  const [directEmail, setDirectEmail] = useState('');
  const [directName, setDirectName] = useState('');
  const [directTier, setDirectTier] = useState<MembershipTier>('PRO');
  const [directDuration, setDirectDuration] = useState<number>(1);
  const [directNotes, setDirectNotes] = useState('');
  const [formSuccessMessage, setFormSuccessMessage] = useState<string | null>(null);

  // Approve with custom notes modal state
  const [approvingTarget, setApprovingTarget] = useState<SubscriptionPaymentRequest | null>(null);
  const [customApprovalNotes, setCustomApprovalNotes] = useState('');

  // Reject / Decline modal state
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('Declined by administrator');

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // ================= EMAIL TEMPLATES STATE =================
  const [templateType, setTemplateType] = useState<'approval' | 'rejection'>('approval');
  const [templates, setTemplates] = useState<EmailTemplatesConfig>({
    approval: {
      subject: '🎉 Welcome to ARINA DSE Smart Analyst AI! Your Account Has Been {{status}}',
      body: `Dear {{userName}},\n\nCongratulations! Your subscription / account registration request ({{requestId}}) for ARINA DSE Smart Analyst AI has been {{status}} by the platform administrator.\n\nAccount Status: {{status}}\nMembership Tier: {{tier}} ({{planName}})\nAdministrator Notes: {{adminNotes}}\nAuthorization Time: {{bstTime}}\n\nYou can now log in and access all live Dhaka Stock Exchange technical tools, market intelligence, and the Next-Day OLHC Price Idea Engine:\n{{loginUrl}}\n\nIf you have any questions or require support, please contact our administration desk at {{adminEmail}}.\n\nWarm regards,\nARINA DSE Smart Analyst AI Team\nDhaka Stock Exchange, Bangladesh`,
    },
    rejection: {
      subject: '⚠️ Notice: Your ARINA Platform Request Has Been {{status}}',
      body: `Dear {{userName}},\n\nThank you for your interest in ARINA DSE Smart Analyst AI.\n\nWe would like to inform you that your request ({{requestId}}) has been {{status}} by the platform administrator.\n\nStatus: {{status}}\nReason / Administrator Notes:\n{{adminNotes}}\nDate & Time: {{bstTime}}\n\nIf you believe this decision was made in error or if you wish to provide additional verification details, please reply to this email at {{adminEmail}} or contact our hotline (+8801913509446).\n\nSincerely,\nARINA Platform Administration\nDhaka Stock Exchange, Bangladesh`,
    },
    lastUpdatedBst: '2026-11-09 14:00:00 BST',
    updatedBy: 'admin@arinaplatform.com',
  });

  const [placeholders, setPlaceholders] = useState<TemplatePlaceholderInfo[]>(FALLBACK_PLACEHOLDERS);
  const [isSavingTemplates, setIsSavingTemplates] = useState(false);
  const [templateNotice, setTemplateNotice] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Test Email dispatch state
  const [testRecipientEmail, setTestRecipientEmail] = useState(ADMIN_EMAIL);
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [testNotice, setTestNotice] = useState<string | null>(null);

  // Interactive Live Preview Mock Variables
  const [previewUser, setPreviewUser] = useState('Arif Rahman');
  const [previewAdminNotes, setPreviewAdminNotes] = useState('Payment verified via bKash statement #BK77889900');
  const [previewTier, setPreviewTier] = useState<MembershipTier>('PRO');
  const [copiedTag, setCopiedTag] = useState<string | null>(null);

  // Field focus ref tracking for inserting placeholders at cursor
  const [focusedField, setFocusedField] = useState<'subject' | 'body'>('body');
  const subjectInputRef = useRef<HTMLInputElement | null>(null);
  const bodyTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const reloadRequests = async () => {
    setIsRefreshing(true);
    const data = await fetchSubscriptionRequestsFromServer();
    setRequests(data.requests);
    setIsRefreshing(false);
  };

  const loadTemplates = async () => {
    const data = await fetchEmailTemplates();
    if (data.templates) {
      setTemplates(data.templates);
    }
    if (data.placeholders && data.placeholders.length > 0) {
      setPlaceholders(data.placeholders);
    }
  };

  useEffect(() => {
    reloadRequests();
    loadTemplates();

    // Poll every 6 seconds for new incoming sign-up and subscription requests
    const interval = setInterval(() => {
      fetchSubscriptionRequestsFromServer().then((data) => {
        setRequests(data.requests);
      });
    }, 6000);
    return () => clearInterval(interval);
  }, []);

  // Placeholder interpolation helper for live client-side preview
  const interpolateLive = (text: string): string => {
    if (!text) return '';
    const vars: Record<string, string> = {
      username: previewUser || 'Arif Rahman',
      status: templateType === 'approval' ? 'Approved' : 'Declined',
      adminnotes: previewAdminNotes || (templateType === 'approval' ? 'Payment confirmed via bKash statement #BK77889900' : 'Transaction reference not found in bank statement.'),
      tier: previewTier,
      planname: previewTier === 'PRO' ? 'Terminal Pro (1 Month)' : 'Institutional VIP (12 Months)',
      loginurl: typeof window !== 'undefined' ? `${window.location.origin}/` : 'https://arina-dse.com/',
      adminemail: ADMIN_EMAIL,
      requestid: templateType === 'approval' ? 'SIGNUP-812034' : 'REQ-491829',
      bsttime: '2026-11-09 14:00:00 BST',
    };

    return text.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key) => {
      const lower = key.toLowerCase();
      if (vars[lower] !== undefined) {
        return vars[lower];
      }
      return match;
    });
  };

  // Cursor-sensitive placeholder insertion
  const handleInsertPlaceholder = (tag: string) => {
    if (focusedField === 'subject') {
      const el = subjectInputRef.current;
      const cur = templates[templateType].subject;
      if (el) {
        const start = el.selectionStart || 0;
        const end = el.selectionEnd || 0;
        const updated = cur.substring(0, start) + tag + cur.substring(end);
        setTemplates((prev) => ({
          ...prev,
          [templateType]: { ...prev[templateType], subject: updated },
        }));
        setTimeout(() => {
          el.focus();
          el.setSelectionRange(start + tag.length, start + tag.length);
        }, 10);
      } else {
        setTemplates((prev) => ({
          ...prev,
          [templateType]: { ...prev[templateType], subject: cur + ' ' + tag },
        }));
      }
    } else {
      const el = bodyTextareaRef.current;
      const cur = templates[templateType].body;
      if (el) {
        const start = el.selectionStart || 0;
        const end = el.selectionEnd || 0;
        const updated = cur.substring(0, start) + tag + cur.substring(end);
        setTemplates((prev) => ({
          ...prev,
          [templateType]: { ...prev[templateType], body: updated },
        }));
        setTimeout(() => {
          el.focus();
          el.setSelectionRange(start + tag.length, start + tag.length);
        }, 10);
      } else {
        setTemplates((prev) => ({
          ...prev,
          [templateType]: { ...prev[templateType], body: cur + '\n' + tag },
        }));
      }
    }

    setCopiedTag(tag);
    setTimeout(() => setCopiedTag(null), 2000);
  };

  // Save templates handler
  const handleSaveTemplates = async () => {
    setIsSavingTemplates(true);
    setTemplateNotice(null);

    const res = await saveEmailTemplatesOnServer(templates, currentUser?.email || ADMIN_EMAIL);
    setIsSavingTemplates(false);

    if (res.success) {
      if (res.templates) setTemplates(res.templates);
      setTemplateNotice({ text: '✅ Email templates successfully saved and updated on platform server!', type: 'success' });
      setTimeout(() => setTemplateNotice(null), 5000);
    } else {
      setTemplateNotice({ text: res.message || 'Failed to save email templates.', type: 'error' });
    }
  };

  // Reset templates handler
  const handleResetTemplates = async () => {
    const ok = window.confirm('Are you sure you want to reset both Approval and Rejection email templates to system default?');
    if (!ok) return;

    setIsSavingTemplates(true);
    const res = await resetEmailTemplatesOnServer(currentUser?.email || ADMIN_EMAIL);
    setIsSavingTemplates(false);

    if (res.success && res.templates) {
      setTemplates(res.templates);
      setTemplateNotice({ text: '↺ Templates restored to system default settings.', type: 'success' });
      setTimeout(() => setTemplateNotice(null), 5000);
    }
  };

  // Send test preview email handler
  const handleSendTestEmail = async () => {
    if (!testRecipientEmail.trim()) return;
    setIsSendingTest(true);
    setTestNotice(null);

    const res = await testDispatchEmailTemplate(templateType, testRecipientEmail.trim(), templates);
    setIsSendingTest(false);
    setTestNotice(res.message);
    setTimeout(() => setTestNotice(null), 6000);
  };

  // If user is not the designated admin, restrict access completely
  if (!isOwner) {
    return (
      <div className="max-w-xl mx-auto my-12 p-8 bg-slate-900 border border-slate-800 rounded-2xl text-center space-y-5 shadow-2xl">
        <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mx-auto text-amber-400 shadow-lg">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <div>
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 inline-block mb-2">
            Administrator Access Restricted
          </span>
          <h2 className="text-2xl font-black text-white">Owner Approval Panel Only</h2>
          <p className="text-xs text-slate-300 max-w-md mx-auto mt-2 leading-relaxed">
            This panel can only be accessed and operated by the platform administrator who authorizes user sign-ups and subscription permissions.
          </p>
        </div>

        <div className="p-5 rounded-xl bg-slate-950 border border-slate-800 text-left max-w-md mx-auto space-y-3 font-mono text-xs">
          <div className="text-[11px] text-slate-400 font-sans font-semibold uppercase tracking-wider">
            Authorized Approval Authorities:
          </div>
          <div className="flex items-center gap-2">
            <Mail className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span className="text-slate-400 font-sans">Admin Desk:</span>
            <a href={`mailto:${ADMIN_EMAIL}`} className="text-cyan-400 hover:underline font-bold">
              {ADMIN_EMAIL}
            </a>
          </div>
          <div className="flex items-center gap-2">
            <Mail className="w-3.5 h-3.5 text-purple-400 shrink-0" />
            <span className="text-slate-400 font-sans">Super Admin:</span>
            <a href={`mailto:${OWNER_EMAIL}`} className="text-purple-300 hover:underline font-bold">
              {OWNER_EMAIL}
            </a>
          </div>
          <div className="flex items-center gap-2">
            <Phone className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="text-slate-400 font-sans">Contact Hotline:</span>
            <a href="tel:+8801913509446" className="text-emerald-400 hover:underline font-bold">
              +8801913509446
            </a>
          </div>
        </div>

        <p className="text-[11px] text-slate-400">
          If you submitted a sign-up or subscription payment, please contact the administrator above to activate your account.
        </p>
      </div>
    );
  }

  const handleApprove = async (id: string, email: string, customNote?: string) => {
    const res = await approveSubscriptionRequestOnServer(
      id,
      currentUser?.email || ADMIN_EMAIL,
      customNote || 'Authorized and approved by platform administrator.'
    );
    if (res.success) {
      setActionNotice(`✅ Approved ${email}! Access is now active and customized confirmation email dispatched.`);
      reloadRequests();
      setApprovingTarget(null);
      if (onRefreshUser) onRefreshUser();
      setTimeout(() => setActionNotice(null), 5000);
    }
  };

  const handleUnapprove = async (id: string, email: string) => {
    const res = await unapproveSubscriptionRequestOnServer(id, 'Access revoked by administrator');
    if (res.success) {
      setActionNotice(`⛔ User ${email} has been UNAPPROVED. Platform access is revoked immediately.`);
      reloadRequests();
      if (onRefreshUser) onRefreshUser();
      setTimeout(() => setActionNotice(null), 5000);
    }
  };

  const handleConfirmDecline = async () => {
    if (!rejectingId) return;
    const result = await rejectSubscriptionRequestOnServer(rejectingId, rejectReason, rejectReason);
    if(!result.success){setActionNotice(result.message);return;}
    setRejectingId(null);
    setActionNotice(`Request declined: ${rejectReason}. Rejection notice dispatched to applicant.`);
    reloadRequests();
    setTimeout(() => setActionNotice(null), 5000);
  };

  const handleDelete = async (id: string, email: string) => {
    const res = await deleteSubscriptionRequestOnServer(id);
    if (res.success) {
      setActionNotice(`🗑️ Permanently removed request for ${email}.`);
      reloadRequests();
      setTimeout(() => setActionNotice(null), 5000);
    }
  };

  const handleClearAll = async () => {
    const ok = window.confirm('Are you sure you want to remove ALL requests from the Approval Desk? This will purge all unapproved and historical entries.');
    if (!ok) return;

    const res = await clearAllSubscriptionRequestsOnServer();
    if (res.success) {
      setActionNotice(`🧹 All requests permanently cleared from the Approval Desk.`);
      reloadRequests();
      setTimeout(() => setActionNotice(null), 5000);
    }
  };

  const handleDirectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!directEmail.trim()) return;

    try { await manualDirectApproveUserOnServer(
      directEmail.trim(),
      directName.trim(),
      directTier,
      directDuration,
      currentUser?.email || ADMIN_EMAIL,
      directNotes.trim() || 'Direct manual approval granted by admin'
    ); } catch(err){setActionNotice(err instanceof Error?err.message:'Approval failed');return;}

    setFormSuccessMessage(`Account successfully approved and access activated for ${directEmail}!`);
    setDirectEmail('');
    setDirectName('');
    setDirectNotes('');
    reloadRequests();
    if (onRefreshUser) onRefreshUser();

    setTimeout(() => {
      setFormSuccessMessage(null);
    }, 5000);
  };

  const handleCreateTestSignUp = async () => {
    const testNum = Math.floor(1000 + Math.random() * 9000);
    const testEmail = `applicant.${testNum}@example.invalid`;
    const testName = `Applicant ${testNum}`;

    try {
      const res = await fetch('/api/auth/register-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: testName,
          email: testEmail,
          notes: 'Test applicant to verify admin@arinaplatform.com email authorization flow',
        }),
      });
      const data = await res.json();
      if (data.success) {
        setActionNotice(`🔔 Test sign-up request created for ${testEmail}! Authorization email dispatched to admin@arinaplatform.com.`);
        reloadRequests();
        setTimeout(() => setActionNotice(null), 6000);
      }
    } catch (err) {
      console.warn('Test signup error:', err);
    }
  };

  const filteredRequests = useMemo(() => {
    return requests.filter((r) => {
      const matchesStatus = filterStatus === 'ALL' || r.status === filterStatus;
      const isSignup = r.requestType === 'SIGNUP';
      const matchesType =
        filterType === 'ALL' ||
        (filterType === 'SIGNUP' && isSignup) ||
        (filterType === 'SUBSCRIPTION' && !isSignup);

      const matchesSearch =
        r.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.userName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (r.transactionId && r.transactionId.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (r.senderPhoneOrCard && r.senderPhoneOrCard.toLowerCase().includes(searchQuery.toLowerCase()));

      return matchesStatus && matchesType && matchesSearch;
    });
  }, [requests, filterStatus, filterType, searchQuery]);

  // Aggregate stats
  const pendingCount = requests.filter((r) => r.status === 'PENDING').length;
  const approvedCount = requests.filter((r) => r.status === 'APPROVED').length;
  const unapprovedCount = requests.filter((r) => r.status === 'UNAPPROVED' || r.status === 'DECLINED' || r.status === 'REJECTED').length;
  const totalBdtRevenue = requests
    .filter((r) => r.status === 'APPROVED')
    .reduce((sum, r) => sum + (r.amountBdt || 0), 0);

  const activeTemplate = templates[templateType];
  const renderedSubject = interpolateLive(activeTemplate?.subject || '');
  const renderedBody = interpolateLive(activeTemplate?.body || '');

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 py-6">
      <AdminApiUnlock onChange={ok=>{if(ok){void reloadRequests();void loadTemplates();}else setRequests([]);}} />
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-2xl p-6 sm:p-8 text-white border border-indigo-900/50 shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-radial from-indigo-500/10 to-transparent pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center gap-1.5">
                <Crown className="w-3.5 h-3.5 fill-amber-300" />
                Sole Approval Authority
              </span>
              <span className="text-xs text-slate-300 font-mono flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-cyan-400" />
                <span>Admin: <strong className="text-white font-bold">{ADMIN_EMAIL}</strong></span>
              </span>
              <span className="text-xs text-slate-300 font-mono flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-emerald-400" />
                <span>Hotline: <strong className="text-white">+8801913509446</strong></span>
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              User Sign-Up & Subscription Approval Desk
            </h1>
            <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
              When anyone wants to sign up for your apps, their request arrives here and triggers an authorization email to <strong className="text-cyan-300 font-mono">{ADMIN_EMAIL}</strong>. You can approve or decline each request, customize templates with <strong className="text-indigo-300">{'{{userName}}'}</strong>, <strong className="text-indigo-300">{'{{status}}'}</strong>, and <strong className="text-indigo-300">{'{{adminNotes}}'}</strong>, and <strong className="text-amber-300">unapprove at any time</strong>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={handleCreateTestSignUp}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold shadow-md transition"
              title="Submit a test sign-up request to verify the authorization email sent to admin@arinaplatform.com"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Test Sign-Up</span>
            </button>
            <button
              onClick={reloadRequests}
              disabled={isRefreshing}
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-cyan-400' : ''}`} />
              <span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
            </button>
            {requests.length > 0 && (
              <button
                onClick={handleClearAll}
                className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-rose-950/80 hover:bg-rose-900 text-rose-300 text-xs font-bold border border-rose-800/80 transition"
                title="Remove all requests from the Approval Desk"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear All</span>
              </button>
            )}
          </div>
        </div>

        {/* Action Notice Alert */}
        {actionNotice && (
          <div className="mt-4 p-3 rounded-xl bg-emerald-950/90 border border-emerald-700 text-emerald-200 text-xs font-medium flex items-center justify-between gap-3 animate-fadeIn shadow-lg">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{actionNotice}</span>
            </div>
            <button onClick={() => setActionNotice(null)} className="text-emerald-400 hover:text-white font-bold text-xs">
              ✕
            </button>
          </div>
        )}

        {/* KPI Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-indigo-900/60">
          <div className="bg-slate-800/40 rounded-xl p-3 border border-slate-700/50">
            <span className="text-xs text-slate-400 uppercase tracking-wider block font-medium">Pending Approvals</span>
            <span className="text-2xl font-black text-amber-400 mt-0.5 block">{pendingCount}</span>
            <span className="text-[11px] text-slate-400">Awaiting authorization</span>
          </div>

          <div className="bg-slate-800/40 rounded-xl p-3 border border-slate-700/50">
            <span className="text-xs text-slate-400 uppercase tracking-wider block font-medium">Approved Users</span>
            <span className="text-2xl font-black text-emerald-400 mt-0.5 block">{approvedCount}</span>
            <span className="text-[11px] text-slate-400">Active terminal access</span>
          </div>

          <div className="bg-slate-800/40 rounded-xl p-3 border border-slate-700/50">
            <span className="text-xs text-slate-400 uppercase tracking-wider block font-medium">Unapproved / Declined</span>
            <span className="text-2xl font-black text-rose-400 mt-0.5 block">{unapprovedCount}</span>
            <span className="text-[11px] text-slate-400">Access revoked</span>
          </div>

          <div className="bg-slate-800/40 rounded-xl p-3 border border-slate-700/50">
            <span className="text-xs text-slate-400 uppercase tracking-wider block font-medium">Total Paid Revenue</span>
            <span className="text-2xl font-black text-cyan-300 mt-0.5 block">৳{totalBdtRevenue.toLocaleString()}</span>
            <span className="text-[11px] text-slate-400">bKash & Bank Cards</span>
          </div>
        </div>
      </div>

      {/* Main Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveDeskTab('QUEUE')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition ${
              activeDeskTab === 'QUEUE'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Authorization Queue & Table</span>
            {pendingCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 font-black text-[10px]">
                {pendingCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveDeskTab('TEMPLATES')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition ${
              activeDeskTab === 'TEMPLATES'
                ? 'bg-cyan-600 text-white shadow-md'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700'
            }`}
          >
            <Mail className="w-4 h-4 text-cyan-400" />
            <span>Customize Email Templates</span>
            <span className="px-1.5 py-0.5 rounded text-[10px] bg-cyan-100 dark:bg-cyan-950/80 text-cyan-700 dark:text-cyan-300 font-semibold border border-cyan-300 dark:border-cyan-800">
              {'{{userName}}'} & {'{{adminNotes}}'}
            </span>
          </button>
        </div>

        <div className="text-xs text-slate-500 font-mono hidden md:block">
          Approval Desk Authority: <strong className="text-slate-700 dark:text-slate-300">{ADMIN_EMAIL}</strong>
        </div>
      </div>

      {/* ================= VIEW 1: EMAIL TEMPLATE CUSTOMIZER ================= */}
      {activeDeskTab === 'TEMPLATES' && (
        <div className="space-y-6 animate-fadeIn">
          {/* Status / Alert Bar */}
          {templateNotice && (
            <div
              className={`p-4 rounded-xl text-xs font-semibold flex items-center justify-between gap-3 shadow-md ${
                templateNotice.type === 'success'
                  ? 'bg-emerald-950/90 border border-emerald-600 text-emerald-200'
                  : 'bg-rose-950/90 border border-rose-600 text-rose-200'
              }`}
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                <span>{templateNotice.text}</span>
              </div>
              <button
                onClick={() => setTemplateNotice(null)}
                className="text-slate-400 hover:text-white font-bold"
              >
                ✕
              </button>
            </div>
          )}

          {/* Top Customizer Header & Mode Switcher */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-cyan-500/10 text-cyan-500 border border-cyan-500/20 uppercase tracking-wider">
                    Template Designer
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Last updated: <span className="font-mono text-slate-700 dark:text-slate-300">{templates.lastUpdatedBst || 'Active'}</span>
                  </span>
                </div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-1">
                  Subscriber Notification Email Templates
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
                  Configure the exact emails sent to subscribers when their account or payment is approved or declined. Insert tags like <strong className="text-cyan-400 font-mono">{'{{userName}}'}</strong>, <strong className="text-emerald-400 font-mono">{'{{status}}'}</strong>, and <strong className="text-amber-400 font-mono">{'{{adminNotes}}'}</strong> to dynamically inject details.
                </p>
              </div>

              {/* Template Toggle Tabs */}
              <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl shrink-0 border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setTemplateType('approval')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition ${
                    templateType === 'approval'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Approval Template</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTemplateType('rejection')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition ${
                    templateType === 'rejection'
                      ? 'bg-rose-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Rejection Template</span>
                </button>
              </div>
            </div>

            {/* Click-to-Insert Placeholders Bar */}
            <div className="space-y-2 bg-slate-50 dark:bg-slate-950/60 p-4 rounded-xl border border-slate-200 dark:border-slate-800/80">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>Click any placeholder below to insert into the active field ({focusedField === 'subject' ? 'Subject' : 'Body'}):</span>
                </div>
                {copiedTag && (
                  <span className="text-[11px] font-semibold text-emerald-400 flex items-center gap-1 animate-fadeIn">
                    <CheckCheck className="w-3.5 h-3.5" /> Inserted {copiedTag}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                {placeholders.map((p) => {
                  const isPrimary = p.tag === '{{userName}}' || p.tag === '{{status}}' || p.tag === '{{adminNotes}}';
                  return (
                    <button
                      key={p.tag}
                      type="button"
                      onClick={() => handleInsertPlaceholder(p.tag)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold transition flex items-center gap-1.5 border ${
                        isPrimary
                          ? 'bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 border-indigo-500/30 hover:border-indigo-500/50 ring-1 ring-indigo-500/20'
                          : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                      }`}
                      title={`${p.label}: ${p.description} (Example: "${p.example}")`}
                    >
                      <span className="text-[11px] font-bold text-cyan-400">+</span>
                      <span>{p.tag}</span>
                      <span className="text-[10px] font-sans text-slate-500 font-normal">({p.label})</span>
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-slate-500">
                💡 <strong>Tip:</strong> Placeholders automatically format according to each subscriber's profile. You can place <strong className="text-cyan-400">{'{{userName}}'}</strong>, <strong className="text-emerald-400">{'{{status}}'}</strong>, and <strong className="text-amber-400">{'{{adminNotes}}'}</strong> in either the Subject line or Body text.
              </p>
            </div>

            {/* Split Screen: Template Editor (Left) & Real-Time Preview (Right) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              
              {/* ============ LEFT COLUMN: EDITOR ============ */}
              <div className="lg:col-span-7 space-y-4">
                {/* Subject Input */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <span>Email Subject Line</span>
                      <span className="text-[10px] text-slate-400 font-normal font-mono">
                        ({templates[templateType].subject.length} chars)
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() => handleInsertPlaceholder('{{status}}')}
                      className="text-[10px] font-mono text-cyan-400 hover:underline"
                    >
                      + Insert {'{{status}}'}
                    </button>
                  </div>
                  <input
                    ref={subjectInputRef}
                    type="text"
                    value={templates[templateType].subject}
                    onFocus={() => setFocusedField('subject')}
                    onChange={(e) => {
                      const val = e.target.value;
                      setTemplates((prev) => ({
                        ...prev,
                        [templateType]: { ...prev[templateType], subject: val },
                      }));
                    }}
                    placeholder="Enter email subject with placeholders..."
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/90 text-slate-900 dark:text-white font-medium focus:outline-none focus:ring-2 focus:ring-cyan-500 shadow-sm"
                  />
                </div>

                {/* Body Textarea */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <span>Email Body Template (Plain Text & Formatting)</span>
                      <span className="text-[10px] text-slate-400 font-normal font-mono">
                        ({templates[templateType].body.split('\n').length} lines)
                      </span>
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleInsertPlaceholder('{{adminNotes}}')}
                        className="text-[10px] font-mono text-amber-400 hover:underline"
                      >
                        + Insert {'{{adminNotes}}'}
                      </button>
                    </div>
                  </div>
                  <textarea
                    ref={bodyTextareaRef}
                    rows={16}
                    value={templates[templateType].body}
                    onFocus={() => setFocusedField('body')}
                    onChange={(e) => {
                      const val = e.target.value;
                      setTemplates((prev) => ({
                        ...prev,
                        [templateType]: { ...prev[templateType], body: val },
                      }));
                    }}
                    placeholder="Enter email body template here..."
                    className="w-full p-4 text-xs font-mono leading-relaxed rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500 shadow-inner"
                  />
                </div>

                {/* Editor Action Buttons */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSaveTemplates}
                      disabled={isSavingTemplates}
                      className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md transition flex items-center gap-2 disabled:opacity-50"
                    >
                      <Check className="w-4 h-4 stroke-[3]" />
                      <span>{isSavingTemplates ? 'Saving Templates...' : 'Save Email Templates'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleResetTemplates}
                      disabled={isSavingTemplates}
                      className="px-3.5 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-xs border border-slate-300 dark:border-slate-700 transition flex items-center gap-1.5"
                      title="Reset both templates back to system defaults"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset to Default</span>
                    </button>
                  </div>

                  <span className="text-[11px] text-slate-500 font-mono">
                    Changes apply immediately upon saving.
                  </span>
                </div>

                {/* Send Live Test Email Card */}
                <div className="mt-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-white">
                      <Send className="w-3.5 h-3.5 text-cyan-400" />
                      <span>Send Test Preview Email</span>
                    </div>
                    <span className="text-[10px] text-slate-400 font-mono">
                      Target: {templateType.toUpperCase()}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="email"
                      value={testRecipientEmail}
                      onChange={(e) => setTestRecipientEmail(e.target.value)}
                      placeholder="e.g. admin@arinaplatform.com"
                      className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    />
                    <button
                      type="button"
                      onClick={handleSendTestEmail}
                      disabled={isSendingTest}
                      className="px-3.5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs transition flex items-center gap-1.5 disabled:opacity-50 shrink-0"
                    >
                      <Send className={`w-3.5 h-3.5 ${isSendingTest ? 'animate-pulse' : ''}`} />
                      <span>{isSendingTest ? 'Sending...' : 'Send Test'}</span>
                    </button>
                  </div>

                  {testNotice && (
                    <div className="text-[11px] text-cyan-400 font-medium animate-fadeIn">
                      {testNotice}
                    </div>
                  )}
                </div>
              </div>

              {/* ============ RIGHT COLUMN: LIVE PREVIEW ============ */}
              <div className="lg:col-span-5 space-y-4">
                <div className="bg-slate-100 dark:bg-slate-950 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-white">
                      <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                      <span>Interactive Preview Controls:</span>
                    </div>
                    <span className="text-[10px] text-slate-500 font-mono">Real-Time Simulation</span>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div>
                      <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block mb-0.5">
                        Test User Name ({'{{userName}}'}):
                      </label>
                      <input
                        type="text"
                        value={previewUser}
                        onChange={(e) => setPreviewUser(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs rounded bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block mb-0.5">
                        Test Admin Notes ({'{{adminNotes}}'}):
                      </label>
                      <input
                        type="text"
                        value={previewAdminNotes}
                        onChange={(e) => setPreviewAdminNotes(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs rounded bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="flex-1">
                        <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block mb-0.5">
                          Membership Tier ({'{{tier}}'}):
                        </label>
                        <select
                          value={previewTier}
                          onChange={(e) => setPreviewTier(e.target.value as MembershipTier)}
                          className="w-full px-2.5 py-1.5 text-xs rounded bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-medium"
                        >
                          <option value="PRO">PRO (Terminal Pro)</option>
                          <option value="INSTITUTIONAL">INSTITUTIONAL (VIP)</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Rendered Live Email Mockup Card */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
                    <span className="flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Live Subscriber Inbox View:</span>
                    </span>
                    <span className="text-[10px] font-mono text-cyan-400">
                      {templateType === 'approval' ? 'Approved View' : 'Declined View'}
                    </span>
                  </div>

                  {/* Email Container Frame */}
                  <div className="rounded-2xl border border-slate-300 dark:border-slate-800 bg-[#090d16] text-slate-100 shadow-2xl overflow-hidden text-xs">
                    
                    {/* Fake Email Client Metadata Header */}
                    <div className="bg-slate-900/90 px-4 py-3 border-b border-slate-800 space-y-1 font-mono text-[11px]">
                      <div className="text-slate-400 truncate">
                        <strong className="text-slate-500">From:</strong> ARINA Administrator &lt;{ADMIN_EMAIL}&gt;
                      </div>
                      <div className="text-slate-400 truncate">
                        <strong className="text-slate-500">To:</strong> {previewUser} &lt;subscriber@gmail.com&gt;
                      </div>
                      <div className="text-white font-sans font-bold text-xs truncate pt-1 border-t border-slate-800/80">
                        {renderedSubject}
                      </div>
                    </div>

                    {/* Email Inner Body */}
                    <div className="p-4 space-y-4">
                      {/* Top Gradient Banner */}
                      <div className={`p-4 rounded-xl text-center text-white ${
                        templateType === 'approval'
                          ? 'bg-gradient-to-r from-emerald-600 to-cyan-700'
                          : 'bg-gradient-to-r from-rose-700 to-amber-900'
                      }`}>
                        <span className={`inline-block px-3 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider mb-1 ${
                          templateType === 'approval'
                            ? 'bg-emerald-900/60 text-emerald-200 border border-emerald-400/40'
                            : 'bg-rose-950/80 text-rose-200 border border-rose-400/40'
                        }`}>
                          {templateType === 'approval' ? 'ACCESS GRANTED • ACTIVE' : 'REQUEST DECLINED'}
                        </span>
                        <h4 className="font-extrabold text-sm sm:text-base">
                          ARINA DSE Smart Analyst AI
                        </h4>
                        <p className="text-[11px] text-slate-200">
                          Dhaka Stock Exchange Quantitative Terminal
                        </p>
                      </div>

                      {/* Content Box */}
                      <div className="bg-slate-900/90 p-4 rounded-xl border border-slate-800 space-y-2.5">
                        {renderedBody.split(/\n{2,}/).map((paragraph, idx) => (
                          <p key={idx} className="text-slate-300 leading-relaxed text-xs">
                            {paragraph.split('\n').map((line, lIdx) => (
                              <React.Fragment key={lIdx}>
                                {line}
                                {lIdx < paragraph.split('\n').length - 1 && <br />}
                              </React.Fragment>
                            ))}
                          </p>
                        ))}
                      </div>

                      {/* If approval, show CTA button */}
                      {templateType === 'approval' && (
                        <div className="text-center pt-1 pb-2">
                          <div className="inline-block px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 text-white font-bold text-xs shadow-lg">
                            🚀 Access ARINA Terminal Now
                          </div>
                        </div>
                      )}

                      {/* Footer notice */}
                      <div className="pt-3 border-t border-slate-800/80 text-center text-[10px] text-slate-500 space-y-1">
                        <div>Authorized Notification • ARINA Platform Administration</div>
                        <div>Official Desk: <span className="text-cyan-400 font-mono">{ADMIN_EMAIL}</span></div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= VIEW 2: AUTHORIZATION QUEUE & DESK ================= */}
      {activeDeskTab === 'QUEUE' && (
        <div className="space-y-6 animate-fadeIn">
          {/* Direct Approval Card */}
          <div className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="p-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                <UserCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Direct / Manual Email User Authorization
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Manually authorize any email address to grant immediate terminal access without waiting for a web request.
                </p>
              </div>
            </div>

            {formSuccessMessage && (
              <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>{formSuccessMessage}</span>
              </div>
            )}

            <form onSubmit={handleDirectSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
              <div className="lg:col-span-2 space-y-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  User Email Address <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={directEmail}
                    onChange={(e) => setDirectEmail(e.target.value)}
                    placeholder="e.g. investor@gmail.com"
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  User Name (Optional)
                </label>
                <input
                  type="text"
                  value={directName}
                  onChange={(e) => setDirectName(e.target.value)}
                  placeholder="e.g. Arif Rahman"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Membership Tier
                </label>
                <select
                  value={directTier}
                  onChange={(e) => setDirectTier(e.target.value as MembershipTier)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="PRO">Terminal Pro (৳999/mo)</option>
                  <option value="INSTITUTIONAL">Institutional VIP (৳4,999/mo)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Duration
                </label>
                <select
                  value={directDuration}
                  onChange={(e) => setDirectDuration(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value={1}>1 Month (30 Days)</option>
                  <option value={3}>3 Months</option>
                  <option value={6}>6 Months</option>
                  <option value={12}>1 Year (365 Days)</option>
                  <option value={60}>5 Years (VIP)</option>
                </select>
              </div>

              <div className="lg:col-span-4 space-y-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Admin Memo / Authorization Reference ({'{{adminNotes}}'})
                </label>
                <input
                  type="text"
                  value={directNotes}
                  onChange={(e) => setDirectNotes(e.target.value)}
                  placeholder="e.g. Directly authorized by admin or cash payment received"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <button
                  type="submit"
                  className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md transition flex items-center justify-center gap-1.5"
                >
                  <Check className="w-4 h-4 stroke-[3]" />
                  <span>Approve Email</span>
                </button>
              </div>
            </form>
          </div>

          {/* Verification Queue & Table */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden space-y-4 p-5">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <span>Approval Desk Queue ({filteredRequests.length})</span>
                  {requests.length === 0 && (
                    <span className="text-[10px] font-semibold bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full border border-emerald-500/30">
                      Clean Desk
                    </span>
                  )}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Review applicant details. You can Approve or Decline new requests, or Unapprove any user at any time.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search email, name or TrxID..."
                    className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value as any)}
                  className="py-1.5 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none"
                >
                  <option value="ALL">All Types</option>
                  <option value="SIGNUP">Sign-Up Requests</option>
                  <option value="SUBSCRIPTION">Paid Subscriptions</option>
                </select>

                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value as any)}
                  className="py-1.5 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="PENDING">Pending Only ({pendingCount})</option>
                  <option value="APPROVED">Approved Only ({approvedCount})</option>
                  <option value="UNAPPROVED">Unapproved Only</option>
                  <option value="DECLINED">Declined Only</option>
                </select>
              </div>
            </div>

            {/* Requests Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 uppercase tracking-wider text-[10px]">
                    <th className="py-3 px-3">Type</th>
                    <th className="py-3 px-3">Applicant / User</th>
                    <th className="py-3 px-3">Plan / Tier</th>
                    <th className="py-3 px-3">Channel / Reference</th>
                    <th className="py-3 px-3">Amount</th>
                    <th className="py-3 px-3">Submitted At</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-right">Admin Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredRequests.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        <div className="space-y-2 max-w-md mx-auto">
                          <div className="w-12 h-12 rounded-xl bg-slate-800/60 border border-slate-700/60 flex items-center justify-center mx-auto text-slate-500">
                            <Shield className="w-6 h-6" />
                          </div>
                          <p className="font-bold text-slate-300">Approval Desk is Clean</p>
                          <p className="text-[11px] text-slate-500 leading-relaxed">
                            No pending or unapproved requests currently match your view. When an investor signs up or submits a subscription, their authorization request will appear here and in <strong className="text-cyan-400">{ADMIN_EMAIL}</strong>.
                          </p>
                          <div className="pt-2 flex items-center justify-center gap-2">
                            <button
                              onClick={handleCreateTestSignUp}
                              className="px-3 py-1.5 rounded-lg bg-indigo-600/30 hover:bg-indigo-600/50 text-indigo-300 border border-indigo-500/40 text-xs font-semibold transition"
                            >
                              Generate Test Sign-Up
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredRequests.map((req) => {
                      const isSignUp = req.requestType === 'SIGNUP';
                      return (
                        <tr key={req.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition">
                          {/* Request Type */}
                          <td className="py-3 px-3">
                            {isSignUp ? (
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-300 dark:border-indigo-800 flex items-center gap-1 w-fit">
                                <UserPlus className="w-3 h-3" />
                                <span>Sign-Up</span>
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-100 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 border border-cyan-300 dark:border-cyan-800 flex items-center gap-1 w-fit">
                                <CreditCard className="w-3 h-3" />
                                <span>Payment</span>
                              </span>
                            )}
                          </td>

                          {/* User */}
                          <td className="py-3 px-3">
                            <div className="font-bold text-slate-900 dark:text-white">{req.userName}</div>
                            <div className="text-[11px] text-slate-500 font-mono">{req.email}</div>
                            {req.notes && (
                              <div className="text-[10px] text-slate-400 italic max-w-xs truncate" title={req.notes}>
                                Note: {req.notes}
                              </div>
                            )}
                          </td>

                          {/* Tier */}
                          <td className="py-3 px-3">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              req.requestedTier === 'INSTITUTIONAL'
                                ? 'bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-300 dark:border-purple-800'
                                : 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
                            }`}>
                              {req.requestedTier}
                            </span>
                            <div className="text-[10px] text-slate-400 mt-0.5">{req.durationMonths || 1} Month(s)</div>
                          </td>

                          {/* Gateway & TrxID */}
                          <td className="py-3 px-3">
                            {isSignUp ? (
                              <div className="text-slate-400 font-mono text-[11px]">
                                Platform Registration
                              </div>
                            ) : (
                              <div className="space-y-0.5">
                                <div className="flex items-center gap-1.5">
                                  {req.gateway === 'bKash' ? (
                                    <div className="w-4 h-4 rounded bg-[#E2136E] text-white flex items-center justify-center font-bold text-[8px]">
                                      b
                                    </div>
                                  ) : (
                                    <CreditCard className="w-3.5 h-3.5 text-blue-400" />
                                  )}
                                  <span className="font-semibold text-slate-700 dark:text-slate-300">{req.gateway}</span>
                                </div>
                                <div className="font-mono text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                                  {req.transactionId}
                                </div>
                                {req.senderPhoneOrCard && (
                                  <div className="text-[10px] text-slate-500 font-mono">
                                    {req.senderPhoneOrCard}
                                  </div>
                                )}
                              </div>
                            )}
                          </td>

                          {/* Amount */}
                          <td className="py-3 px-3 font-mono font-bold text-slate-800 dark:text-slate-200">
                            {isSignUp ? (
                              <span className="text-slate-400 font-normal text-[11px]">Free Account</span>
                            ) : (
                              <span className="text-emerald-500 font-bold">৳{(req.amountBdt || 0).toLocaleString()}</span>
                            )}
                          </td>

                          {/* Submitted At */}
                          <td className="py-3 px-3 text-slate-500 text-[11px] whitespace-nowrap">
                            {req.submittedAt}
                          </td>

                          {/* Status */}
                          <td className="py-3 px-3">
                            {req.status === 'PENDING' && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-300 dark:border-amber-800 flex items-center gap-1 w-fit">
                                <Clock className="w-3 h-3 animate-pulse" />
                                <span>Pending</span>
                              </span>
                            )}
                            {req.status === 'APPROVED' && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800 flex items-center gap-1 w-fit">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>Approved</span>
                              </span>
                            )}
                            {req.status === 'UNAPPROVED' && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-100 dark:bg-orange-950/60 text-orange-700 dark:text-orange-400 border border-orange-300 dark:border-orange-800 flex items-center gap-1 w-fit" title={req.rejectionReason}>
                                <AlertOctagon className="w-3 h-3" />
                                <span>Unapproved</span>
                              </span>
                            )}
                            {(req.status === 'DECLINED' || req.status === 'REJECTED') && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border border-rose-300 dark:border-rose-800 flex items-center gap-1 w-fit" title={req.rejectionReason}>
                                <XCircle className="w-3 h-3" />
                                <span>Declined</span>
                              </span>
                            )}
                          </td>

                          {/* Actions */}
                          <td className="py-3 px-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {req.status === 'PENDING' ? (
                                <>
                                  <button
                                    onClick={() => handleApprove(req.id, req.email)}
                                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-sm transition flex items-center gap-1"
                                    title="Quick approve user and dispatch customized confirmation email"
                                  >
                                    <Check className="w-3 h-3 stroke-[3]" />
                                    <span>Approve</span>
                                  </button>
                                  <button
                                    onClick={() => {
                                      setApprovingTarget(req);
                                      setCustomApprovalNotes(req.notes || 'Verified payment transaction and authorized platform access.');
                                    }}
                                    className="px-2 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 font-semibold text-xs border border-indigo-200 dark:border-indigo-800 transition"
                                    title="Approve with custom admin note sent to user in {{adminNotes}}"
                                  >
                                    Note & Approve
                                  </button>
                                  <button
                                    onClick={() => {
                                      setRejectingId(req.id);
                                      setRejectReason('Payment transaction could not be verified in statement.');
                                    }}
                                    className="px-2 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-rose-600 hover:text-white text-slate-700 dark:text-slate-300 font-semibold text-xs transition"
                                    title="Decline request and send customized rejection notice"
                                  >
                                    Decline
                                  </button>
                                </>
                              ) : req.status === 'APPROVED' ? (
                                <>
                                  <button
                                    onClick={() => handleUnapprove(req.id, req.email)}
                                    className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-slate-950 font-bold text-xs border border-amber-500/40 transition flex items-center gap-1"
                                    title="Revoke access immediately at any time"
                                  >
                                    <UserX className="w-3 h-3" />
                                    <span>Unapprove</span>
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    onClick={() => handleApprove(req.id, req.email)}
                                    className="px-2.5 py-1 rounded-lg bg-emerald-600/30 hover:bg-emerald-600 text-emerald-300 hover:text-white font-bold text-xs border border-emerald-500/40 transition flex items-center gap-1"
                                    title="Reinstate / Re-approve access"
                                  >
                                    <Check className="w-3 h-3" />
                                    <span>Re-Approve</span>
                                  </button>
                                </>
                              )}

                              {/* Delete individual record */}
                              <button
                                onClick={() => handleDelete(req.id, req.email)}
                                className="p-1.5 rounded-lg hover:bg-rose-950/80 text-slate-400 hover:text-rose-400 transition"
                                title="Permanently remove this request from the desk"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Administrator & Authority Details */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-purple-500/20 text-purple-400 flex items-center justify-center border border-purple-500/30">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white">
                    Platform Administrator & Official Approval Authority
                  </h4>
                  <p className="text-xs text-slate-400">
                    Incoming sign-up authorization requests and subscription confirmations are sent to the official desk below.
                  </p>
                </div>
              </div>
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-purple-500/20 text-purple-300 border border-purple-500/40 w-fit">
                Exclusive Approval Authority
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div className="bg-slate-950 p-4 rounded-xl border border-slate-800/80">
                <span className="text-[11px] text-slate-400 block font-medium">Administrator Name</span>
                <strong className="text-white text-sm block mt-1">Shahanul Islam</strong>
                <span className="text-[10px] text-slate-500 font-mono">DSE Smart Analyst AI Super Admin</span>
              </div>

              <div className="bg-slate-950 p-4 rounded-xl border border-slate-800/80">
                <span className="text-[11px] text-slate-400 block font-medium flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-cyan-400" /> Approval Desk Email
                </span>
                <a
                  href={`mailto:${ADMIN_EMAIL}`}
                  className="text-cyan-400 hover:text-cyan-300 font-mono font-bold text-sm block mt-1 underline truncate"
                >
                  {ADMIN_EMAIL}
                </a>
                <span className="text-[10px] text-slate-500">Destination for all sign-up authorization emails</span>
              </div>

              <div className="bg-slate-950 p-4 rounded-xl border border-slate-800/80">
                <span className="text-[11px] text-slate-400 block font-medium flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-emerald-400" /> Contact Hotline
                </span>
                <a
                  href="tel:+8801913509446"
                  className="text-emerald-400 hover:text-emerald-300 font-mono font-bold text-sm block mt-1 underline"
                >
                  +8801913509446
                </a>
                <span className="text-[10px] text-slate-500">Direct hotline for transaction & account approval</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: APPROVE WITH CUSTOM NOTE ================= */}
      {approvingTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              <span>Approve & Customize Note for {approvingTarget.userName}</span>
            </h3>
            <p className="text-xs text-slate-300">
              This customized note will be injected into the subscriber's welcome email in place of <strong className="text-amber-400 font-mono">{'{{adminNotes}}'}</strong>.
            </p>

            <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 space-y-1 text-xs">
              <div className="text-slate-400 font-mono">Email: <span className="text-white font-bold">{approvingTarget.email}</span></div>
              <div className="text-slate-400 font-mono">Tier: <span className="text-cyan-400 font-bold">{approvingTarget.requestedTier}</span> ({approvingTarget.durationMonths} Month)</div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Admin Notes to Subscriber ({'{{adminNotes}}'})
              </label>
              <textarea
                value={customApprovalNotes}
                onChange={(e) => setCustomApprovalNotes(e.target.value)}
                rows={3}
                placeholder="e.g. bKash payment TrxID BK77889900 verified against merchant account. Full access unlocked."
                className="w-full p-3 text-xs bg-slate-800 border border-slate-700 rounded-lg text-white focus:outline-none focus:ring-1 focus:ring-emerald-500 font-sans"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setApprovingTarget(null)}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleApprove(approvingTarget.id, approvingTarget.email, customApprovalNotes)}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition flex items-center gap-1.5"
              >
                <Check className="w-4 h-4 stroke-[3]" />
                <span>Confirm & Dispatch Approval Email</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: DECLINE REQUEST ================= */}
      {rejectingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-rose-400" />
              <span>Decline Request</span>
            </h3>
            <p className="text-xs text-slate-300">
              Provide the decline reason. This reason will replace <strong className="text-amber-400 font-mono">{'{{adminNotes}}'}</strong> in the rejection email sent to the applicant.
            </p>
            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">
                Decline Reason / Admin Notes ({'{{adminNotes}}'})
              </label>
              <textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                rows={3}
                className="w-full p-2.5 text-xs bg-slate-800 border border-slate-700 rounded-lg text-white focus:outline-none focus:ring-1 focus:ring-rose-500"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setRejectingId(null)}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDecline}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition"
              >
                Confirm Decline & Send Notice
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
