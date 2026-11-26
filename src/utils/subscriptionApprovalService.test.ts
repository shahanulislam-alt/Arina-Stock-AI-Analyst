import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  getSubscriptionRequests,
  submitSubscriptionRequest,
  approveSubscriptionRequest,
  rejectSubscriptionRequest,
  manualDirectApproveUser,
  isEmailApprovedSubscriber,
} from './subscriptionApprovalService.js';
import { isOwnerEmail, applyUserAccessRules } from './authStorage.js';
import { UserProfile } from '../types/auth.js';

describe('Subscription Approval & Payment Service', () => {
  it('identifies shahanul.islam@gmail.com as the exempt Owner VIP account', () => {
    assert.strictEqual(isOwnerEmail('shahanul.islam@gmail.com'), true);
    assert.strictEqual(isOwnerEmail('SHAHANUL.ISLAM@GMAIL.COM'), true);
    assert.strictEqual(isOwnerEmail('  shahanul.islam@gmail.com  '), true);
    assert.strictEqual(isOwnerEmail('regular.trader@dsebd.com'), false);
    assert.strictEqual(isOwnerEmail(undefined), false);
  });

  it('applyUserAccessRules automatically awards VIP privileges to the owner email without payment', () => {
    const rawOwnerUser: UserProfile = {
      id: 'usr-owner-01',
      name: 'Engr. Shahanul Islam',
      email: 'shahanul.islam@gmail.com',
      createdAt: '2026-01-01T00:00:00.000Z',
    };

    const securedOwner = applyUserAccessRules(rawOwnerUser);
    assert.strictEqual(securedOwner.isOwner, true);
    assert.strictEqual(securedOwner.role, 'SUPER_ADMIN');
    assert.strictEqual(securedOwner.membershipTier, 'INSTITUTIONAL');
    assert.strictEqual(securedOwner.membership?.status, 'ACTIVE');
    assert.strictEqual(securedOwner.membership?.amountBdt, 0); // No payment required
  });

  it('submits a new bKash payment subscription request', () => {
    const req = submitSubscriptionRequest({
      email: 'investor.dhaka@gmail.com',
      userName: 'Tariqul Islam',
      requestedTier: 'PRO',
      planName: 'Terminal Pro (Monthly)',
      gateway: 'bKash',
      amountBdt: 999,
      durationMonths: 1,
      senderPhoneOrCard: '01711223344',
      transactionId: 'BKTRX998877',
      notes: 'Sent 999 BDT via bKash personal send money',
    });

    assert.strictEqual(req.status, 'PENDING');
    assert.strictEqual(req.email, 'investor.dhaka@gmail.com');
    assert.strictEqual(req.gateway, 'bKash');
    assert.strictEqual(req.transactionId, 'BKTRX998877');

    const all = getSubscriptionRequests();
    assert.ok(all.some((r) => r.id === req.id));
  });

  it('submits a Bank Card subscription request', () => {
    const req = submitSubscriptionRequest({
      email: 'card.holder@citybank.com',
      userName: 'Rafiqul Hasan',
      requestedTier: 'INSTITUTIONAL',
      planName: 'Institutional VIP (Yearly)',
      gateway: 'Bank Card',
      amountBdt: 4999,
      durationMonths: 12,
      senderPhoneOrCard: 'Visa ending 4321 (City Bank Amex)',
      transactionId: 'CARD-AUTH-654321',
    });

    assert.strictEqual(req.status, 'PENDING');
    assert.strictEqual(req.gateway, 'Bank Card');
    assert.strictEqual(req.senderPhoneOrCard, 'Visa ending 4321 (City Bank Amex)');
  });

  it('approves a pending request and unlocks subscription for user email', () => {
    const req = submitSubscriptionRequest({
      email: 'pending.approval@test.com',
      userName: 'Kazi Farhan',
      requestedTier: 'PRO',
      planName: 'Terminal Pro',
      gateway: 'bKash',
      amountBdt: 999,
      durationMonths: 1,
      senderPhoneOrCard: '01912345678',
      transactionId: 'BK-TEST-12345',
    });

    assert.strictEqual(isEmailApprovedSubscriber('pending.approval@test.com'), false);

    const result = approveSubscriptionRequest(req.id, 'shahanul.islam@gmail.com');
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.request?.status, 'APPROVED');
    assert.strictEqual(result.request?.approvedBy, 'shahanul.islam@gmail.com');

    // Email is now recognized as active approved subscriber
    assert.strictEqual(isEmailApprovedSubscriber('pending.approval@test.com'), true);
  });

  it('allows owner to directly grant approval to any email ID with custom duration', () => {
    const directReq = manualDirectApproveUser({
      userEmail: 'colleague.analyst@brac.bd',
      userName: 'Mahbub Alam',
      tier: 'INSTITUTIONAL',
      durationMonths: 6,
      adminMemo: 'Granted 6-month trial by owner',
      approvedBy: 'shahanul.islam@gmail.com',
    });

    assert.strictEqual(directReq.status, 'APPROVED');
    assert.strictEqual(directReq.requestedTier, 'INSTITUTIONAL');
    assert.strictEqual(isEmailApprovedSubscriber('colleague.analyst@brac.bd'), true);
  });

  it('rejects a fraudulent or unmatched transaction ID', () => {
    const req = submitSubscriptionRequest({
      email: 'fake.trx@yahoo.com',
      userName: 'Unknown Sender',
      requestedTier: 'PRO',
      planName: 'Terminal Pro',
      gateway: 'bKash',
      amountBdt: 999,
      durationMonths: 1,
      senderPhoneOrCard: '01811223344',
      transactionId: 'INVALID_TRX_9999',
    });

    const res = rejectSubscriptionRequest(req.id, 'Transaction not found in bKash statement');
    assert.strictEqual(res.success, true);
    assert.strictEqual(res.request?.status, 'DECLINED');
    assert.strictEqual(res.request?.rejectionReason, 'Transaction not found in bKash statement');
    assert.strictEqual(isEmailApprovedSubscriber('fake.trx@yahoo.com'), false);
  });
});
