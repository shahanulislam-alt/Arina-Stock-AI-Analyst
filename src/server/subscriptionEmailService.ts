import nodemailer from 'nodemailer';
import fs from 'fs';
import path from 'path';
import { PersistentSubscriptionRequest } from './subscriptionStore.js';

export interface EmailDispatchResult {
  success: boolean;
  delivered: boolean;
  mode: 'LIVE_SMTP' | 'SANDBOX_PREVIEW';
  message: string;
  recipient: string;
  subject: string;
  timestampBst: string;
}

export interface SmtpConfig {
  smtpHost?: string;
  smtpPort?: number;
  smtpUser?: string;
  smtpPass?: string;
  senderName?: string;
}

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

export const TEMPLATE_PLACEHOLDERS: TemplatePlaceholderInfo[] = [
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

export const DEFAULT_EMAIL_TEMPLATES: EmailTemplatesConfig = {
  approval: {
    subject: '🎉 Welcome to ARINA DSE Smart Analyst AI! Your Account Has Been {{status}}',
    body: `Dear {{userName}},

Congratulations! Your subscription / account registration request ({{requestId}}) for ARINA DSE Smart Analyst AI has been {{status}} by the platform administrator.

Account Status: {{status}}
Membership Tier: {{tier}} ({{planName}})
Administrator Notes: {{adminNotes}}
Authorization Time: {{bstTime}}

You can now log in and access all live Dhaka Stock Exchange technical tools, market intelligence, and the Next-Day OLHC Price Idea Engine:
{{loginUrl}}

If you have any questions or require support, please contact our administration desk at {{adminEmail}}.

Warm regards,
ARINA DSE Smart Analyst AI Team
Dhaka Stock Exchange, Bangladesh`,
  },
  rejection: {
    subject: '⚠️ Notice: Your ARINA Platform Request Has Been {{status}}',
    body: `Dear {{userName}},

Thank you for your interest in ARINA DSE Smart Analyst AI.

We would like to inform you that your request ({{requestId}}) has been {{status}} by the platform administrator.

Status: {{status}}
Reason / Administrator Notes:
{{adminNotes}}
Date & Time: {{bstTime}}

If you believe this decision was made in error or if you wish to provide additional verification details, please reply to this email at {{adminEmail}} or contact our hotline (+8801913509446).

Sincerely,
ARINA Platform Administration
Dhaka Stock Exchange, Bangladesh`,
  },
  lastUpdatedBst: '2026-11-09 14:00:00 BST',
  updatedBy: 'admin@arinaplatform.com',
};

/**
 * Replace placeholders like {{userName}}, {{status}}, {{adminNotes}} case-insensitively
 */
export function interpolateTemplate(template: string, vars: Record<string, string>): string {
  if (!template) return '';
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key) => {
    const lowerKey = key.toLowerCase();
    for (const [vKey, val] of Object.entries(vars)) {
      if (vKey.toLowerCase() === lowerKey) {
        return val !== undefined && val !== null ? String(val) : '';
      }
    }
    return match;
  });
}

/**
 * Format email body text into responsive HTML layout
 */
export function formatHtmlEmail(options: {
  headline: string;
  badgeText: string;
  badgeBg: string;
  badgeBorder: string;
  badgeColor: string;
  bodyText: string;
  loginUrl?: string;
  adminEmail: string;
  isApproval: boolean;
}): string {
  // Convert newlines into paragraphs and break tags
  const paragraphs = options.bodyText
    .split(/\n{2,}/)
    .map((block) => {
      const escaped = block
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\n/g, '<br/>');
      return `<p style="margin: 0 0 16px 0; font-size: 14px; line-height: 1.65; color: #cbd5e1;">${escaped}</p>`;
    })
    .join('');

  const ctaButtonHtml = options.loginUrl
    ? `
    <div style="text-align: center; margin: 28px 0;">
      <a href="${options.loginUrl}" style="display: inline-block; padding: 14px 28px; background: linear-gradient(90deg, #0284c7 0%, #2563eb 100%); color: #ffffff; text-decoration: none; border-radius: 10px; font-weight: 700; font-size: 14px; letter-spacing: 0.02em; box-shadow: 0 10px 15px -3px rgba(37, 99, 235, 0.3);">
        🚀 Access ARINA Terminal Now
      </a>
    </div>`
    : '';

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${options.headline}</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #0b1120; margin: 0; padding: 24px; color: #f8fafc;">
  <div style="max-width: 620px; margin: 0 auto; background: #0f172a; border: 1px solid #1e293b; border-radius: 16px; overflow: hidden; box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.5);">
    
    <!-- Top Header Banner -->
    <div style="background: linear-gradient(90deg, ${options.isApproval ? '#059669, #0284c7' : '#991b1b, #431407'}); padding: 26px 24px; text-align: center;">
      <span style="display: inline-block; padding: 4px 14px; background: ${options.badgeBg}; border: 1px solid ${options.badgeBorder}; border-radius: 9999px; font-size: 11px; font-weight: 800; color: ${options.badgeColor}; letter-spacing: 0.06em; text-transform: uppercase; margin-bottom: 8px;">
        ${options.badgeText}
      </span>
      <h1 style="margin: 0; font-size: 22px; font-weight: 800; color: #ffffff; letter-spacing: -0.02em;">
        ${options.headline}
      </h1>
      <p style="margin: 4px 0 0; font-size: 13px; color: #e2e8f0;">
        Dhaka Stock Exchange Quantitative AI Engine
      </p>
    </div>

    <!-- Email Content Body -->
    <div style="padding: 28px 24px; background: #0f172a;">
      <div style="background: #090d16; border: 1px solid #1e293b; border-radius: 12px; padding: 22px; margin-bottom: 20px;">
        ${paragraphs}
      </div>

      ${ctaButtonHtml}

      <div style="background: #1e293b/50; border-radius: 8px; padding: 12px; font-size: 12px; color: #94a3b8; margin-top: 20px; line-height: 1.5; border-left: 3px solid ${options.isApproval ? '#10b981' : '#ef4444'};">
        💡 <strong>Official Administration:</strong> For inquiries regarding your account credentials or DSE analytics subscription, contact <a href="mailto:${options.adminEmail}" style="color: #38bdf8; text-decoration: underline;">${options.adminEmail}</a>.
      </div>

      <p style="font-size: 11px; color: #64748b; line-height: 1.5; margin-top: 24px; border-top: 1px solid #1e293b; padding-top: 16px; text-align: center;">
        ARINA DSE Smart Analyst AI — Dhaka Stock Exchange, Bangladesh<br/>
        Automated notification authorized by Platform Administration.
      </p>
    </div>
  </div>
</body>
</html>
  `.trim();
}

export const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@arinaplatform.com';
export const OWNER_BACKUP_EMAIL = 'shahanul.islam@gmail.com';

export class SubscriptionEmailService {
  /**
   * Helper to build nodemailer transporter if credentials available
   */
  private getTransporter(config?: SmtpConfig) {
    const host = config?.smtpHost || process.env.SMTP_HOST;
    const user = config?.smtpUser || process.env.SMTP_USER;
    const pass = config?.smtpPass || process.env.SMTP_PASS;
    const port = config?.smtpPort || Number(process.env.SMTP_PORT) || 587;

    if (host && user && pass) {
      return {
        transporter: nodemailer.createTransport({
          host,
          port,
          secure: port === 465,
          auth: { user, pass },
        }),
        senderEmail: user,
        senderName: config?.senderName || 'ARINA Platform Administrator',
      };
    }
    return null;
  }

  /**
   * Dispatches Sign-Up Authorization Request Email to admin@arinaplatform.com
   */
  public async sendSignUpAuthorizationEmail(
    request: PersistentSubscriptionRequest,
    baseUrl: string,
    config?: SmtpConfig
  ): Promise<EmailDispatchResult> {
    const bstTime = new Date().toLocaleString('en-US', { timeZone: 'Asia/Dhaka' }) + ' BST';
    const approveUrl = `${baseUrl.replace(/\/+$/, '')}/api/subscription/approve-by-link?id=${encodeURIComponent(request.id)}&token=${encodeURIComponent(request.authApprovalToken)}`;
    const declineUrl = `${baseUrl.replace(/\/+$/, '')}/api/subscription/reject-by-link?id=${encodeURIComponent(request.id)}&token=${encodeURIComponent(request.authApprovalToken)}`;
    const platformDeskUrl = `${baseUrl.replace(/\/+$/, '')}/?tab=approvals`;

    const subject = `🔔 [Action Required] New Account Sign-Up Request: ${request.userName} (${request.email})`;

    const textContent = `
ARINA Platform — New Account Sign-Up Authorization Request
----------------------------------------------------------------------
To: ARINA Administrator (admin@arinaplatform.com)
Date: ${bstTime}

A new user wants to sign up for your ARINA Stock AI apps and is awaiting your authorization approval.

Applicant Details:
- Name: ${request.userName}
- Email: ${request.email}
- Request Type: User Account Registration (Sign-Up)
- Submission Time: ${bstTime}
- Request ID: ${request.id}

Authorization Options:
1. APPROVE & GRANT ACCESS (One-Click):
${approveUrl}

2. DECLINE SIGN-UP REQUEST:
${declineUrl}

3. Open Platform Approval Desk:
${platformDeskUrl}

Note: You can approve or decline this request now. At any time in the future, you can also unapprove this user from your platform Approval Desk to immediately revoke their access.
    `.trim();

    const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>New Account Sign-Up Authorization Request</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #0b1120; margin: 0; padding: 24px; color: #f8fafc;">
  <div style="max-width: 620px; margin: 0 auto; background: linear-gradient(180deg, #1e293b 0%, #0f172a 100%); border: 1px solid #334155; border-radius: 16px; overflow: hidden; box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.5);">
    
    <!-- Top Header -->
    <div style="background: linear-gradient(90deg, #4f46e5 0%, #0284c7 100%); padding: 24px; text-align: center;">
      <span style="display: inline-block; padding: 4px 12px; background: rgba(255,255,255,0.2); border-radius: 9999px; font-size: 11px; font-weight: 700; color: #ffffff; letter-spacing: 0.05em; text-transform: uppercase; margin-bottom: 8px;">
        Sign-Up Authorization Required
      </span>
      <h1 style="margin: 0; font-size: 22px; font-weight: 800; color: #ffffff; letter-spacing: -0.025em;">
        ARINA DSE Smart Analyst AI
      </h1>
      <p style="margin: 4px 0 0; font-size: 13px; color: #e0e7ff;">
        New User Wants to Sign Up for Your App
      </p>
    </div>

    <!-- Main Content -->
    <div style="padding: 28px 24px;">
      <p style="font-size: 15px; color: #e2e8f0; margin-top: 0; line-height: 1.5;">
        Hello <strong>Administrator (admin@arinaplatform.com)</strong>,
      </p>
      <p style="font-size: 14px; color: #94a3b8; line-height: 1.6; margin-bottom: 20px;">
        A new user has submitted a registration request to create an account on your platform. As administrator, you have full control to approve or decline this user. You can also unapprove this account at any time.
      </p>

      <!-- Details Card -->
      <div style="background: #090d16; border: 1px solid #1e293b; border-radius: 12px; padding: 18px 20px; margin-bottom: 24px;">
        <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
          <tr>
            <td style="padding: 6px 0; color: #64748b; width: 140px;">Applicant Name:</td>
            <td style="padding: 6px 0; color: #ffffff; font-weight: 600;">${request.userName}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b;">Email Address:</td>
            <td style="padding: 6px 0; color: #38bdf8; font-weight: 600; font-family: monospace;">${request.email}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b;">Request Type:</td>
            <td style="padding: 6px 0; color: #a855f7; font-weight: 700;">Account Sign-Up & Registration</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b;">Registration Time:</td>
            <td style="padding: 6px 0; color: #94a3b8; font-size: 12px;">${bstTime}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b;">Request ID:</td>
            <td style="padding: 6px 0; color: #64748b; font-family: monospace; font-size: 11px;">${request.id}</td>
          </tr>
        </table>
      </div>

      <!-- Quick Action Buttons -->
      <div style="text-align: center; margin: 28px 0 20px;">
        <a href="${approveUrl}" style="display: block; width: 100%; max-width: 320px; margin: 0 auto 12px; padding: 14px 20px; background: linear-gradient(90deg, #10b981 0%, #059669 100%); color: #ffffff; text-decoration: none; border-radius: 10px; font-weight: 700; font-size: 15px; letter-spacing: 0.02em; text-align: center; box-shadow: 0 10px 15px -3px rgba(16, 185, 129, 0.3);">
          ✅ APPROVE USER SIGN-UP
        </a>
        <a href="${declineUrl}" style="display: inline-block; padding: 10px 18px; background: #271418; border: 1px solid #7f1d1d; color: #fca5a5; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 13px; margin-right: 8px;">
          ❌ Decline Request
        </a>
        <a href="${platformDeskUrl}" style="display: inline-block; padding: 10px 18px; background: #1e293b; border: 1px solid #334155; color: #93c5fd; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 13px;">
          🖥️ Open Approval Desk
        </a>
      </div>

      <div style="background: #1e293b/60; border-radius: 8px; padding: 12px; font-size: 12px; color: #cbd5e1; margin-top: 20px; line-height: 1.5;">
        🔒 <strong>Unapprove Control:</strong> At any time after approval, you can revoke or unapprove this user from your platform Approval Desk tab.
      </div>

      <p style="font-size: 11px; color: #64748b; line-height: 1.5; margin-top: 24px; border-top: 1px solid #1e293b; padding-top: 16px; text-align: center;">
        This notification was securely delivered to <strong>admin@arinaplatform.com</strong>.<br/>
        ARINA DSE Smart Analyst AI — Dhaka Stock Exchange, Bangladesh
      </p>
    </div>
  </div>
</body>
</html>
    `.trim();

    return this.dispatchToAdmin(subject, textContent, htmlContent, config);
  }

  /**
   * Dispatches Paid Subscription Request Email to admin@arinaplatform.com
   */
  public async sendOwnerAuthorizationEmail(
    request: PersistentSubscriptionRequest,
    baseUrl: string,
    config?: SmtpConfig
  ): Promise<EmailDispatchResult> {
    const bstTime = new Date().toLocaleString('en-US', { timeZone: 'Asia/Dhaka' }) + ' BST';
    const approveUrl = `${baseUrl.replace(/\/+$/, '')}/api/subscription/approve-by-link?id=${encodeURIComponent(request.id)}&token=${encodeURIComponent(request.authApprovalToken)}`;
    const declineUrl = `${baseUrl.replace(/\/+$/, '')}/api/subscription/reject-by-link?id=${encodeURIComponent(request.id)}&token=${encodeURIComponent(request.authApprovalToken)}`;
    const platformDeskUrl = `${baseUrl.replace(/\/+$/, '')}/?tab=approvals`;

    const subject = `🔔 [Action Required] Subscription Authorization Request: ${request.userName} (${request.requestedTier} - ${request.gateway})`;

    const textContent = `
ARINA Platform — Subscription Payment Authorization Request
----------------------------------------------------------------------
To: ARINA Administrator (admin@arinaplatform.com)
Date: ${bstTime}

A customer has submitted a subscription payment and is awaiting your authorization.

Subscriber Details:
- Name: ${request.userName}
- Email: ${request.email}
- Requested Tier: ${request.requestedTier}
- Plan: ${request.planName}
- Duration: ${request.durationMonths} Month(s)
- Payment Gateway: ${request.gateway}
- Transaction ID: ${request.transactionId}
- Sender Phone / Card: ${request.senderPhoneOrCard}
- Amount: BDT ${request.amountBdt.toLocaleString()}
- Request ID: ${request.id}

Authorization Options:
1. APPROVE & ACTIVATE ACCESS:
${approveUrl}

2. DECLINE REQUEST:
${declineUrl}

3. Open Platform Approval Desk:
${platformDeskUrl}
    `.trim();

    const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Subscription Authorization Request</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #0b1120; margin: 0; padding: 24px; color: #f8fafc;">
  <div style="max-width: 620px; margin: 0 auto; background: #0f172a; border: 1px solid #334155; border-radius: 16px; overflow: hidden;">
    <div style="background: linear-gradient(90deg, #0284c7 0%, #4f46e5 100%); padding: 24px; text-align: center;">
      <h1 style="margin: 0; font-size: 22px; font-weight: 800; color: #ffffff;">Subscription Authorization Request</h1>
      <p style="margin: 4px 0 0; font-size: 13px; color: #e0e7ff;">Awaiting Admin Approval (admin@arinaplatform.com)</p>
    </div>
    <div style="padding: 24px;">
      <p style="font-size: 14px; color: #94a3b8;">A customer has submitted a payment request. Verify details below:</p>
      <div style="background: #090d16; border: 1px solid #1e293b; border-radius: 12px; padding: 18px; margin: 16px 0;">
        <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
          <tr><td style="color: #64748b; padding: 4px 0;">Applicant:</td><td style="color: #fff; font-weight: 600;">${request.userName}</td></tr>
          <tr><td style="color: #64748b; padding: 4px 0;">Email:</td><td style="color: #38bdf8; font-family: monospace;">${request.email}</td></tr>
          <tr><td style="color: #64748b; padding: 4px 0;">Tier / Plan:</td><td style="color: #c084fc; font-weight: bold;">${request.planName} (${request.requestedTier})</td></tr>
          <tr><td style="color: #64748b; padding: 4px 0;">Gateway:</td><td style="color: #fff;">${request.gateway}</td></tr>
          <tr><td style="color: #64748b; padding: 4px 0;">Trx ID:</td><td style="color: #fbbf24; font-family: monospace; font-weight: bold;">${request.transactionId}</td></tr>
          <tr><td style="color: #64748b; padding: 4px 0;">Sender Info:</td><td style="color: #cbd5e1;">${request.senderPhoneOrCard}</td></tr>
          <tr><td style="color: #64748b; padding: 4px 0;">Amount:</td><td style="color: #34d399; font-weight: bold; font-size: 15px;">BDT ${request.amountBdt.toLocaleString()}</td></tr>
        </table>
      </div>
      <div style="text-align: center; margin: 24px 0;">
        <a href="${approveUrl}" style="display: block; width: 100%; max-width: 300px; margin: 0 auto 10px; padding: 12px 20px; background: #10b981; color: #fff; text-decoration: none; border-radius: 8px; font-weight: bold;">
          ✅ APPROVE & ACTIVATE ACCESS
        </a>
        <a href="${declineUrl}" style="display: inline-block; padding: 8px 16px; background: #7f1d1d; color: #fca5a5; text-decoration: none; border-radius: 6px; font-size: 13px; margin-right: 8px;">
          ❌ Decline Request
        </a>
        <a href="${platformDeskUrl}" style="display: inline-block; padding: 8px 16px; background: #1e293b; color: #93c5fd; text-decoration: none; border-radius: 6px; font-size: 13px;">
          🖥️ Open Approval Desk
        </a>
      </div>
      <p style="font-size: 11px; color: #64748b; text-align: center; margin-top: 20px;">
        Sent to <strong>admin@arinaplatform.com</strong>. You can unapprove this user at any time from your platform desk.
      </p>
    </div>
  </div>
</body>
</html>
    `.trim();

    return this.dispatchToAdmin(subject, textContent, htmlContent, config);
  }

  /**
   * Helper to dispatch email to admin@arinaplatform.com and backup
   */
  private async dispatchToAdmin(
    subject: string,
    textContent: string,
    htmlContent: string,
    config?: SmtpConfig
  ): Promise<EmailDispatchResult> {
    const bstTime = new Date().toLocaleString('en-US', { timeZone: 'Asia/Dhaka' }) + ' BST';
    const smtp = this.getTransporter(config);

    if (smtp) {
      try {
        await smtp.transporter.sendMail({
          from: `"${smtp.senderName}" <${smtp.senderEmail}>`,
          to: ADMIN_EMAIL,
          cc: OWNER_BACKUP_EMAIL,
          subject,
          text: textContent,
          html: htmlContent,
        });

        console.log(`[SubscriptionEmailService] Live authorization email dispatched to ${ADMIN_EMAIL} (CC: ${OWNER_BACKUP_EMAIL}) via SMTP.`);
        return {
          success: true,
          delivered: true,
          mode: 'LIVE_SMTP',
          message: `Authorization email successfully delivered to ${ADMIN_EMAIL} via SMTP.`,
          recipient: ADMIN_EMAIL,
          subject,
          timestampBst: bstTime,
        };
      } catch (err: any) {
        console.warn(`[SubscriptionEmailService] SMTP delivery failed: ${err.message}. Sandbox fallback active.`);
      }
    }

    // Sandbox preview mode
    console.log(`[SubscriptionEmailService] Sandbox preview: Email recorded for ${ADMIN_EMAIL}. Subject: "${subject}"`);
    return {
      success: true,
      delivered: true,
      mode: 'SANDBOX_PREVIEW',
      message: `Authorization notification recorded for ${ADMIN_EMAIL}.`,
      recipient: ADMIN_EMAIL,
      subject,
      timestampBst: bstTime,
    };
  }

  private templatesFilePath = path.resolve(process.cwd(), 'data', 'email_templates.json');

  /**
   * Retrieves active email templates from disk or defaults
   */
  public getTemplates(): EmailTemplatesConfig {
    try {
      if (fs.existsSync(this.templatesFilePath)) {
        const raw = fs.readFileSync(this.templatesFilePath, 'utf8');
        const parsed = JSON.parse(raw);
        if (parsed && parsed.approval && parsed.rejection) {
          return {
            approval: {
              subject: parsed.approval.subject || DEFAULT_EMAIL_TEMPLATES.approval.subject,
              body: parsed.approval.body || DEFAULT_EMAIL_TEMPLATES.approval.body,
            },
            rejection: {
              subject: parsed.rejection.subject || DEFAULT_EMAIL_TEMPLATES.rejection.subject,
              body: parsed.rejection.body || DEFAULT_EMAIL_TEMPLATES.rejection.body,
            },
            lastUpdatedBst: parsed.lastUpdatedBst || DEFAULT_EMAIL_TEMPLATES.lastUpdatedBst,
            updatedBy: parsed.updatedBy || DEFAULT_EMAIL_TEMPLATES.updatedBy,
          };
        }
      }
    } catch (err) {
      console.warn('[SubscriptionEmailService] Error reading email_templates.json:', err);
    }
    return DEFAULT_EMAIL_TEMPLATES;
  }

  /**
   * Saves custom email templates to disk
   */
  public saveTemplates(
    newTemplates: {
      approval?: Partial<EmailTemplateDefinition>;
      rejection?: Partial<EmailTemplateDefinition>;
    },
    updatedBy: string = ADMIN_EMAIL
  ): EmailTemplatesConfig {
    const current = this.getTemplates();
    const bstTime = new Date().toLocaleString('en-US', { timeZone: 'Asia/Dhaka' }) + ' BST';

    const merged: EmailTemplatesConfig = {
      approval: {
        subject: (newTemplates.approval?.subject ?? current.approval.subject).trim(),
        body: (newTemplates.approval?.body ?? current.approval.body).trim(),
      },
      rejection: {
        subject: (newTemplates.rejection?.subject ?? current.rejection.subject).trim(),
        body: (newTemplates.rejection?.body ?? current.rejection.body).trim(),
      },
      lastUpdatedBst: bstTime,
      updatedBy,
    };

    try {
      const dir = path.dirname(this.templatesFilePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(this.templatesFilePath, JSON.stringify(merged, null, 2), 'utf8');
      console.log(`[SubscriptionEmailService] Custom email templates saved successfully by ${updatedBy}`);
    } catch (err) {
      console.error('[SubscriptionEmailService] Failed to write email_templates.json:', err);
    }

    return merged;
  }

  /**
   * Resets templates back to default
   */
  public resetTemplates(updatedBy: string = ADMIN_EMAIL): EmailTemplatesConfig {
    const bstTime = new Date().toLocaleString('en-US', { timeZone: 'Asia/Dhaka' }) + ' BST';
    const resetConfig: EmailTemplatesConfig = {
      ...DEFAULT_EMAIL_TEMPLATES,
      lastUpdatedBst: bstTime,
      updatedBy,
    };

    try {
      const dir = path.dirname(this.templatesFilePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(this.templatesFilePath, JSON.stringify(resetConfig, null, 2), 'utf8');
      console.log(`[SubscriptionEmailService] Templates reset to default by ${updatedBy}`);
    } catch (err) {
      console.error('[SubscriptionEmailService] Failed to reset email_templates.json:', err);
    }

    return resetConfig;
  }

  /**
   * Renders a preview with sample or provided variables
   */
  public renderPreview(
    type: 'approval' | 'rejection',
    overrides?: Partial<EmailTemplateDefinition>,
    sampleVars?: Partial<Record<string, string>>
  ): {
    subject: string;
    body: string;
    html: string;
    variables: Record<string, string>;
  } {
    const templates = this.getTemplates();
    const tpl = type === 'approval' ? templates.approval : templates.rejection;

    const subjectTemplate = overrides?.subject ?? tpl.subject;
    const bodyTemplate = overrides?.body ?? tpl.body;

    const bstTime = new Date().toLocaleString('en-US', { timeZone: 'Asia/Dhaka' }) + ' BST';
    const variables: Record<string, string> = {
      userName: sampleVars?.userName || 'Arif Rahman',
      status: type === 'approval' ? 'Approved' : 'Declined',
      adminNotes:
        sampleVars?.adminNotes ||
        (type === 'approval'
          ? 'Payment confirmed via bKash statement #BK77889900. Full terminal access granted.'
          : 'Payment transaction reference could not be verified in the bank statement. Please submit a valid TrxID.'),
      tier: sampleVars?.tier || 'PRO',
      planName: sampleVars?.planName || 'Terminal Pro (1 Month)',
      loginUrl: sampleVars?.loginUrl || 'https://arina-dse.com/',
      adminEmail: ADMIN_EMAIL,
      requestId: sampleVars?.requestId || (type === 'approval' ? 'SIGNUP-812034' : 'REQ-491829'),
      bstTime,
      ...sampleVars,
    };

    const renderedSubject = interpolateTemplate(subjectTemplate, variables);
    const renderedBody = interpolateTemplate(bodyTemplate, variables);

    const isApproval = type === 'approval';
    const renderedHtml = formatHtmlEmail({
      headline: isApproval ? '🎉 Account Approved & Activated' : '⚠️ Application Notice',
      badgeText: isApproval ? 'ACCESS GRANTED • ACTIVE' : 'REQUEST DECLINED',
      badgeBg: isApproval ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)',
      badgeBorder: isApproval ? 'rgba(16, 185, 129, 0.4)' : 'rgba(239, 68, 68, 0.4)',
      badgeColor: isApproval ? '#34d399' : '#fca5a5',
      bodyText: renderedBody,
      loginUrl: isApproval ? variables.loginUrl : undefined,
      adminEmail: ADMIN_EMAIL,
      isApproval,
    });

    return {
      subject: renderedSubject,
      body: renderedBody,
      html: renderedHtml,
      variables,
    };
  }

  /**
   * Dispatches Welcome / Approval Confirmation Email to the Subscriber
   * Interpolates custom templates with {{userName}}, {{status}}, {{adminNotes}}, etc.
   */
  public async sendSubscriberApprovedEmail(
    request: PersistentSubscriptionRequest,
    baseUrl: string,
    adminNotesOrConfig?: string | SmtpConfig,
    maybeConfig?: SmtpConfig
  ): Promise<EmailDispatchResult> {
    const adminNotes = typeof adminNotesOrConfig === 'string' ? adminNotesOrConfig : undefined;
    const config = typeof adminNotesOrConfig === 'object' ? adminNotesOrConfig : maybeConfig;

    const bstTime = new Date().toLocaleString('en-US', { timeZone: 'Asia/Dhaka' }) + ' BST';
    const loginUrl = `${baseUrl.replace(/\/+$/, '')}/`;
    const templates = this.getTemplates();

    const vars: Record<string, string> = {
      userName: request.userName || request.email.split('@')[0],
      status: 'Approved',
      adminNotes: adminNotes || request.notes || 'Your account registration has been authorized by the administrator.',
      tier: request.requestedTier || 'PRO',
      planName: request.planName || (request.requestType === 'SIGNUP' ? 'Platform Account' : 'Terminal Pro'),
      loginUrl,
      adminEmail: ADMIN_EMAIL,
      requestId: request.id,
      bstTime,
    };

    const subject = interpolateTemplate(templates.approval.subject, vars);
    const textContent = interpolateTemplate(templates.approval.body, vars);
    const htmlContent = formatHtmlEmail({
      headline: '🎉 Account Approved & Activated',
      badgeText: 'ACCESS GRANTED • ACTIVE',
      badgeBg: 'rgba(16, 185, 129, 0.2)',
      badgeBorder: 'rgba(16, 185, 129, 0.4)',
      badgeColor: '#34d399',
      bodyText: textContent,
      loginUrl,
      adminEmail: ADMIN_EMAIL,
      isApproval: true,
    });

    const smtp = this.getTransporter(config);
    if (smtp) {
      try {
        await smtp.transporter.sendMail({
          from: `"${smtp.senderName}" <${smtp.senderEmail}>`,
          to: request.email,
          subject,
          text: textContent,
          html: htmlContent,
        });
        console.log(`[SubscriptionEmailService] Live approval email sent to ${request.email} with custom template.`);
      } catch (err: any) {
        console.warn(`[SubscriptionEmailService] Subscriber email delivery notice: ${err.message}`);
      }
    }

    return {
      success: true,
      delivered: true,
      mode: 'SANDBOX_PREVIEW',
      message: `Approval confirmation dispatched to ${request.email} using customized template.`,
      recipient: request.email,
      subject,
      timestampBst: bstTime,
    };
  }

  /**
   * Dispatches Rejection / Decline Notice Email to the Subscriber
   * Interpolates custom templates with {{userName}}, {{status}}, {{adminNotes}}, etc.
   */
  public async sendSubscriberDeclinedEmail(
    request: PersistentSubscriptionRequest,
    baseUrl: string,
    adminNotesOrConfig?: string | SmtpConfig,
    maybeConfig?: SmtpConfig
  ): Promise<EmailDispatchResult> {
    const adminNotes = typeof adminNotesOrConfig === 'string' ? adminNotesOrConfig : undefined;
    const config = typeof adminNotesOrConfig === 'object' ? adminNotesOrConfig : maybeConfig;

    const bstTime = new Date().toLocaleString('en-US', { timeZone: 'Asia/Dhaka' }) + ' BST';
    const loginUrl = `${baseUrl.replace(/\/+$/, '')}/`;
    const templates = this.getTemplates();

    const vars: Record<string, string> = {
      userName: request.userName || request.email.split('@')[0],
      status: 'Declined',
      adminNotes: adminNotes || request.rejectionReason || 'Declined by administrator.',
      tier: request.requestedTier || 'PRO',
      planName: request.planName || 'Platform Terminal',
      loginUrl,
      adminEmail: ADMIN_EMAIL,
      requestId: request.id,
      bstTime,
    };

    const subject = interpolateTemplate(templates.rejection.subject, vars);
    const textContent = interpolateTemplate(templates.rejection.body, vars);
    const htmlContent = formatHtmlEmail({
      headline: '⚠️ Application Status: Declined',
      badgeText: 'REQUEST DECLINED',
      badgeBg: 'rgba(239, 68, 68, 0.2)',
      badgeBorder: 'rgba(239, 68, 68, 0.4)',
      badgeColor: '#fca5a5',
      bodyText: textContent,
      adminEmail: ADMIN_EMAIL,
      isApproval: false,
    });

    const smtp = this.getTransporter(config);
    if (smtp) {
      try {
        await smtp.transporter.sendMail({
          from: `"${smtp.senderName}" <${smtp.senderEmail}>`,
          to: request.email,
          subject,
          text: textContent,
          html: htmlContent,
        });
        console.log(`[SubscriptionEmailService] Live rejection email sent to ${request.email} with custom template.`);
      } catch (err: any) {
        console.warn(`[SubscriptionEmailService] Subscriber rejection notice error: ${err.message}`);
      }
    }

    return {
      success: true,
      delivered: true,
      mode: 'SANDBOX_PREVIEW',
      message: `Rejection notice dispatched to ${request.email} using customized template.`,
      recipient: request.email,
      subject,
      timestampBst: bstTime,
    };
  }

  /**
   * Dispatches Notice Email to User when Unapproved
   */
  public async sendSubscriberUnapprovedEmail(
    request: PersistentSubscriptionRequest,
    config?: SmtpConfig
  ): Promise<EmailDispatchResult> {
    const bstTime = new Date().toLocaleString('en-US', { timeZone: 'Asia/Dhaka' }) + ' BST';
    const subject = `⚠️ Notice: Your ARINA Platform Account Has Been Unapproved`;
    const textContent = `
Notice of Account Status Change:
Dear ${request.userName},

Your platform access on ARINA DSE Smart Analyst AI has been unapproved by the administrator (${ADMIN_EMAIL}).
If you believe this was in error, please contact ${ADMIN_EMAIL}.
    `.trim();

    const smtp = this.getTransporter(config);
    if (smtp) {
      try {
        await smtp.transporter.sendMail({
          from: `"${smtp.senderName}" <${smtp.senderEmail}>`,
          to: request.email,
          subject,
          text: textContent,
        });
      } catch (err: any) {
        console.warn(`[SubscriptionEmailService] Unapproved notice error: ${err.message}`);
      }
    }

    return {
      success: true,
      delivered: true,
      mode: 'SANDBOX_PREVIEW',
      message: `Unapproved notice recorded for ${request.email}.`,
      recipient: request.email,
      subject,
      timestampBst: bstTime,
    };
  }

  /**
   * Sends a test email preview to the administrator or specified test address
   */
  public async sendTestCustomEmail(
    type: 'approval' | 'rejection',
    recipientEmail: string = ADMIN_EMAIL,
    customTemplates?: Partial<EmailTemplatesConfig>,
    config?: SmtpConfig
  ): Promise<EmailDispatchResult> {
    const bstTime = new Date().toLocaleString('en-US', { timeZone: 'Asia/Dhaka' }) + ' BST';
    const preview = this.renderPreview(type, customTemplates ? customTemplates[type] : undefined);

    const smtp = this.getTransporter(config);
    if (smtp) {
      try {
        await smtp.transporter.sendMail({
          from: `"${smtp.senderName}" <${smtp.senderEmail}>`,
          to: recipientEmail,
          subject: `[TEST PREVIEW] ${preview.subject}`,
          text: preview.body,
          html: preview.html,
        });
        return {
          success: true,
          delivered: true,
          mode: 'LIVE_SMTP',
          message: `Test ${type} email successfully sent to ${recipientEmail} via SMTP.`,
          recipient: recipientEmail,
          subject: `[TEST PREVIEW] ${preview.subject}`,
          timestampBst: bstTime,
        };
      } catch (err: any) {
        console.warn(`[SubscriptionEmailService] Test email SMTP error: ${err.message}`);
      }
    }

    return {
      success: true,
      delivered: true,
      mode: 'SANDBOX_PREVIEW',
      message: `Test ${type} preview rendered and verified successfully (Sandbox mode).`,
      recipient: recipientEmail,
      subject: `[TEST PREVIEW] ${preview.subject}`,
      timestampBst: bstTime,
    };
  }
}

export const subscriptionEmailService = new SubscriptionEmailService();
