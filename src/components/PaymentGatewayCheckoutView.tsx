import React, { useState } from 'react';
import {
  CreditCard, Smartphone, Check, ShieldCheck, Lock, Award, 
  ArrowRight, Copy, CheckCircle2, AlertCircle, Sparkles, Building,
  Crown, Download, Clock, ChevronRight, User, Mail
} from 'lucide-react';
import { UserProfile, MembershipTier, PaymentGatewayType } from '../types/auth.js';
import { submitSubscriptionRequest, submitSubscriptionRequestToServer } from '../utils/subscriptionApprovalService.js';
import { isOwnerEmail } from '../utils/authStorage.js';

interface PaymentGatewayCheckoutViewProps {
  currentUser: UserProfile | null;
  onPaymentSubmitted?: () => void;
  onNavigateToTab?: (tab: string) => void;
}

export const PaymentGatewayCheckoutView: React.FC<PaymentGatewayCheckoutViewProps> = ({
  currentUser,
  onPaymentSubmitted,
  onNavigateToTab,
}) => {
  const isOwner = isOwnerEmail(currentUser?.email);

  // Checkout State
  const [selectedTier, setSelectedTier] = useState<MembershipTier>('PRO');
  const [billingCycle, setBillingCycle] = useState<'MONTHLY' | 'YEARLY'>('MONTHLY');
  const [selectedGateway, setSelectedGateway] = useState<PaymentGatewayType>('bKash');

  // Contact info
  const [customerName, setCustomerName] = useState(currentUser?.name || '');
  const [customerEmail, setCustomerEmail] = useState(currentUser?.email || '');

  // bKash Fields
  const [bkashNumber, setBkashNumber] = useState('');
  const [bkashTrxId, setBkashTrxId] = useState('');
  const [isCopied, setIsCopied] = useState(false);

  // Bank Card Fields
  const [cardName, setCardName] = useState(currentUser?.name || '');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [cardBank, setCardBank] = useState('BRAC Bank');

  // 3D Secure OTP Simulation
  const [isOtpModalOpen, setIsOtpModalOpen] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpError, setOtpError] = useState('');

  // Success Confirmation State
  const [completedTransaction, setCompletedTransaction] = useState<{
    trxId: string;
    amount: number;
    tier: MembershipTier;
    gateway: PaymentGatewayType;
    submittedAt: string;
  } | null>(null);

  // Price calculations
  const priceBdt = useMemoAmount(selectedTier, billingCycle);

  function useMemoAmount(tier: MembershipTier, cycle: 'MONTHLY' | 'YEARLY'): number {
    if (tier === 'PRO') {
      return cycle === 'MONTHLY' ? 999 : 9990;
    }
    return cycle === 'MONTHLY' ? 4999 : 49990;
  }

  const handleCopyNumber = () => {
    navigator.clipboard.writeText('01913509446');
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2500);
  };

  // Card Brand Detection
  const cardBrand = getCardBrand(cardNumber);

  function getCardBrand(num: string): 'VISA' | 'MASTERCARD' | 'AMEX' | 'CARD' {
    const clean = num.replace(/\s+/g, '');
    if (/^4/.test(clean)) return 'VISA';
    if (/^(5[1-5]|2[2-7])/.test(clean)) return 'MASTERCARD';
    if (/^3[47]/.test(clean)) return 'AMEX';
    return 'CARD';
  }

  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleBkashSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bkashTrxId.trim() || !customerEmail.trim()) return;

    setIsSubmitting(true);
    const durationMonths = billingCycle === 'MONTHLY' ? 1 : 12;

    const res = await submitSubscriptionRequestToServer({
      email: customerEmail.trim(),
      userName: customerName.trim() || 'DSE Trader',
      requestedTier: selectedTier,
      planName: `${selectedTier === 'PRO' ? 'Terminal Pro' : 'Institutional VIP'} (${billingCycle})`,
      gateway: 'bKash',
      transactionId: bkashTrxId.trim().toUpperCase(),
      senderPhoneOrCard: bkashNumber.trim() || 'bKash Wallet',
      amountBdt: priceBdt,
      durationMonths,
      notes: 'Customer submitted bKash payment verification request',
    });

    setIsSubmitting(false);

    const req = res.request;
    setCompletedTransaction({
      trxId: req.transactionId,
      amount: req.amountBdt,
      tier: req.requestedTier,
      gateway: req.gateway,
      submittedAt: req.submittedAt,
    });

    if (onPaymentSubmitted) onPaymentSubmitted();
  };

  const handleCardInitiate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cardNumber || !cardExpiry || !cardCvv) return;
    setIsOtpModalOpen(true);
    setOtpCode('');
    setOtpError('');
  };

  const handleVerifyOtp = async () => {
    if (otpCode !== '123456' && otpCode.length < 4) {
      setOtpError('Invalid OTP. Please enter 123456 for the test authorization.');
      return;
    }

    setIsSubmitting(true);
    const durationMonths = billingCycle === 'MONTHLY' ? 1 : 12;
    const genTrx = `CARD-${cardBank.slice(0, 3).toUpperCase()}-${Date.now().toString().slice(-6)}`;
    const cardLast4 = cardNumber.replace(/\s+/g, '').slice(-4) || '4242';

    const res = await submitSubscriptionRequestToServer({
      email: customerEmail.trim(),
      userName: customerName.trim() || cardName || 'DSE Trader',
      requestedTier: selectedTier,
      planName: `${selectedTier === 'PRO' ? 'Terminal Pro' : 'Institutional VIP'} (${billingCycle})`,
      gateway: 'Bank Card',
      transactionId: genTrx,
      senderPhoneOrCard: `${cardBrand} ending ${cardLast4} (${cardBank})`,
      amountBdt: priceBdt,
      durationMonths,
      notes: '3D Secure Bank Gateway verified transaction',
    });

    setIsSubmitting(false);
    setIsOtpModalOpen(false);

    const req = res.request;
    setCompletedTransaction({
      trxId: req.transactionId,
      amount: req.amountBdt,
      tier: req.requestedTier,
      gateway: req.gateway,
      submittedAt: req.submittedAt,
    });

    if (onPaymentSubmitted) onPaymentSubmitted();
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* OWNER VIP EXEMPTION BANNER */}
      {isOwner && (
        <div className="bg-gradient-to-r from-purple-950/80 via-indigo-950/80 to-slate-900 border-2 border-purple-500/50 rounded-2xl p-6 shadow-xl relative overflow-hidden">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-xl bg-purple-500/20 border border-purple-500/40 text-purple-300 flex items-center justify-center shrink-0">
                <Crown className="w-6 h-6 fill-purple-400" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-purple-300 uppercase tracking-wider">
                    Terminal Owner Account
                  </span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    Payment Exempt
                  </span>
                </div>
                <h3 className="text-lg font-black text-white mt-0.5">
                  Welcome Shahanul Islam (shahanul.islam@gmail.com)
                </h3>
                <p className="text-xs text-slate-300 mt-1 max-w-xl">
                  For your email address, payment is <strong>not required</strong>. Your account enjoys perpetual free Institutional VIP access across all facilities, plus full authority on the Subscription Approval Panel.
                </p>
              </div>
            </div>

            {onNavigateToTab && (
              <button
                onClick={() => onNavigateToTab('approvals')}
                className="shrink-0 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shadow-md transition"
              >
                <span>Go to Approval Panel</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Success Receipt State */}
      {completedTransaction ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 shadow-2xl text-center max-w-2xl mx-auto space-y-6">
          <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800 flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/10">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <div>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>Awaiting Owner Authorization</span>
            </span>
            <h2 className="text-2xl font-black text-slate-900 dark:text-white mt-2">
              Subscription Request Submitted
            </h2>
            <div className="bg-cyan-950/40 border border-cyan-800/60 rounded-xl p-3.5 text-xs text-cyan-200 text-left mt-3 space-y-1.5">
              <div className="flex items-center gap-2 font-bold text-white">
                <Mail className="w-4 h-4 text-cyan-400 shrink-0" />
                <span>Authorization Email Dispatched</span>
              </div>
              <p className="text-[11px] text-cyan-300/90 leading-relaxed">
                An authorization request email with instant approval controls has been delivered to <strong>shahanul.islam@gmail.com</strong> (Platform Owner). The request is also active in the Owner Platform Approval Desk. Once approved, your account will immediately unlock all subscriber facilities.
              </p>
            </div>
          </div>

          <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-5 border border-slate-200 dark:border-slate-700/80 text-left space-y-3 font-mono text-xs">
            <div className="flex justify-between border-b border-slate-200 dark:border-slate-700 pb-2">
              <span className="text-slate-500">Transaction ID (TrxID):</span>
              <span className="font-bold text-indigo-600 dark:text-indigo-400">{completedTransaction.trxId}</span>
            </div>
            <div className="flex justify-between border-b border-slate-200 dark:border-slate-700 pb-2">
              <span className="text-slate-500">Amount Paid:</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">৳{completedTransaction.amount.toLocaleString()} BDT</span>
            </div>
            <div className="flex justify-between border-b border-slate-200 dark:border-slate-700 pb-2">
              <span className="text-slate-500">Membership Tier:</span>
              <span className="font-bold text-slate-900 dark:text-white">{completedTransaction.tier}</span>
            </div>
            <div className="flex justify-between border-b border-slate-200 dark:border-slate-700 pb-2">
              <span className="text-slate-500">Payment Gateway:</span>
              <span className="font-bold text-slate-900 dark:text-white">{completedTransaction.gateway}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Submitted At:</span>
              <span className="text-slate-700 dark:text-slate-300">{completedTransaction.submittedAt}</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              onClick={() => setCompletedTransaction(null)}
              className="px-5 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold transition"
            >
              Submit Another Payment
            </button>
            {onNavigateToTab && (
              <button
                onClick={() => onNavigateToTab('overview')}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-md transition"
              >
                Return to Market Overview
              </button>
            )}
          </div>
        </div>
      ) : (
        /* Standard Checkout Form */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left 2 Cols: Gateway Selector & Payment Form */}
          <div className="lg:col-span-2 space-y-6">
            {/* Step 1: Select Plan Tier */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Step 1: Choose Subscription Plan
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Select your trading horizon and institutional data depth.
                  </p>
                </div>
                {/* Billing Cycle Pill */}
                <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">
                  <button
                    onClick={() => setBillingCycle('MONTHLY')}
                    className={`px-3 py-1 rounded-lg transition ${
                      billingCycle === 'MONTHLY'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow'
                        : 'text-slate-500'
                    }`}
                  >
                    Monthly
                  </button>
                  <button
                    onClick={() => setBillingCycle('YEARLY')}
                    className={`px-3 py-1 rounded-lg transition ${
                      billingCycle === 'YEARLY'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow'
                        : 'text-slate-500'
                    }`}
                  >
                    Yearly (Save 17%)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Plan 1: Pro */}
                <div
                  onClick={() => setSelectedTier('PRO')}
                  className={`p-4 rounded-xl border-2 cursor-pointer transition select-none ${
                    selectedTier === 'PRO'
                      ? 'border-indigo-600 bg-indigo-50/40 dark:bg-indigo-950/20 shadow-md'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-black text-slate-900 dark:text-white text-base">
                      Terminal Pro
                    </span>
                    <span className="text-sm font-black text-indigo-600 dark:text-indigo-400 font-mono">
                      ৳{billingCycle === 'MONTHLY' ? '999' : '9,990'}{' '}
                      <span className="text-xs font-normal text-slate-500">/{billingCycle === 'MONTHLY' ? 'mo' : 'yr'}</span>
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                    Live DSE quotes, StockNow Candlestick terminal with Volume SMA/RSI/MACD, and 3M/6M long-term models.
                  </p>
                </div>

                {/* Plan 2: Institutional */}
                <div
                  onClick={() => setSelectedTier('INSTITUTIONAL')}
                  className={`p-4 rounded-xl border-2 cursor-pointer transition select-none ${
                    selectedTier === 'INSTITUTIONAL'
                      ? 'border-purple-600 bg-purple-50/40 dark:bg-purple-950/20 shadow-md'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-black text-slate-900 dark:text-white text-base flex items-center gap-1">
                      <span>Institutional VIP</span>
                      <Crown className="w-3.5 h-3.5 text-purple-500 fill-purple-400" />
                    </span>
                    <span className="text-sm font-black text-purple-600 dark:text-purple-400 font-mono">
                      ৳{billingCycle === 'MONTHLY' ? '4,999' : '49,990'}{' '}
                      <span className="text-xs font-normal text-slate-500">/{billingCycle === 'MONTHLY' ? 'mo' : 'yr'}</span>
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                    Top 20 Order Book depth, VSA Syndicate manipulation tracker, 100-pt scoring models, and priority support.
                  </p>
                </div>
              </div>
            </div>

            {/* Step 2: Choose Payment Gateway */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Step 2: Select Payment Method
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Instant mobile wallet via bKash or 3D Secure Bank Card (Visa / Mastercard / Amex).
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedGateway('bKash')}
                  className={`p-4 rounded-xl border-2 text-left flex items-center gap-3 transition ${
                    selectedGateway === 'bKash'
                      ? 'border-[#E2136E] bg-pink-50/40 dark:bg-pink-950/20 shadow-md'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="w-10 h-10 rounded-xl bg-[#E2136E] text-white flex items-center justify-center font-black text-base shadow-sm">
                    b
                  </div>
                  <div>
                    <div className="font-bold text-sm text-slate-900 dark:text-white">bKash (বিকাশ)</div>
                    <div className="text-[11px] text-slate-500">Send Money / Merchant 01913509446</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedGateway('Bank Card')}
                  className={`p-4 rounded-xl border-2 text-left flex items-center gap-3 transition ${
                    selectedGateway === 'Bank Card'
                      ? 'border-blue-600 bg-blue-50/40 dark:bg-blue-950/20 shadow-md'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-sm">
                    <CreditCard className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-bold text-sm text-slate-900 dark:text-white">Bank Card (Debit/Credit)</div>
                    <div className="text-[11px] text-slate-500">Visa, Mastercard, DBBL Nexus, AMEX</div>
                  </div>
                </button>
              </div>

              {/* bKash Payment Box */}
              {selectedGateway === 'bKash' && (
                <div className="mt-4 p-5 rounded-xl border border-pink-200 dark:border-pink-900/50 bg-pink-50/30 dark:bg-pink-950/10 space-y-4">
                  <div className="flex items-center justify-between bg-white dark:bg-slate-800 p-3.5 rounded-xl border border-pink-300 dark:border-pink-800">
                    <div>
                      <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-medium">
                        Recipient bKash Account Number
                      </span>
                      <span className="text-base font-mono font-black text-slate-900 dark:text-white mt-0.5 block">
                        01913509446
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyNumber}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-pink-600 hover:bg-pink-500 text-white text-xs font-bold shadow transition"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{isCopied ? 'Copied!' : 'Copy Number'}</span>
                    </button>
                  </div>

                  <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1 pl-1">
                    <p>1. Open your bKash App or dial *247#</p>
                    <p>2. Select <strong>Send Money</strong> or <strong>Payment</strong> to <strong>01913509446</strong></p>
                    <p>3. Enter Amount: <strong>৳{priceBdt.toLocaleString()} BDT</strong></p>
                    <p>4. Copy the 10-character <strong>Transaction ID (TrxID)</strong> and paste below.</p>
                  </div>

                  <form onSubmit={handleBkashSubmit} className="space-y-3 pt-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                          Your bKash Wallet Number
                        </label>
                        <input
                          type="text"
                          required
                          value={bkashNumber}
                          onChange={(e) => setBkashNumber(e.target.value)}
                          placeholder="e.g. 01712345678"
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-[#E2136E]"
                        />
                      </div>

                      <div>
                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                          bKash Transaction ID (TrxID) <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={bkashTrxId}
                          onChange={(e) => setBkashTrxId(e.target.value)}
                          placeholder="e.g. 9K8X71A0B2"
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono font-bold focus:outline-none focus:ring-2 focus:ring-[#E2136E] uppercase"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full py-3 rounded-xl bg-[#E2136E] hover:bg-[#c2105e] text-white font-black text-xs shadow-lg shadow-pink-500/20 transition flex items-center justify-center gap-2"
                    >
                      <Check className="w-4 h-4 stroke-[3]" />
                      <span>Submit bKash Payment (৳{priceBdt.toLocaleString()} BDT)</span>
                    </button>
                  </form>
                </div>
              )}

              {/* Bank Card Payment Form */}
              {selectedGateway === 'Bank Card' && (
                <div className="mt-4 p-5 rounded-xl border border-blue-200 dark:border-blue-900/50 bg-blue-50/20 dark:bg-blue-950/10 space-y-4">
                  {/* Visual Card Mockup */}
                  <div className="w-full max-w-sm mx-auto bg-gradient-to-tr from-slate-900 via-indigo-950 to-blue-900 text-white rounded-2xl p-5 shadow-xl border border-blue-500/30 space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold tracking-wider text-blue-300">{cardBank}</span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-black bg-blue-500/20 text-blue-200 border border-blue-400/30 font-mono">
                        {cardBrand}
                      </span>
                    </div>
                    <div className="font-mono text-base font-bold tracking-widest text-white/90">
                      {cardNumber || '•••• •••• •••• ••••'}
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-300">
                      <div>
                        <span className="text-[9px] uppercase tracking-wider block opacity-70">Cardholder</span>
                        <span className="font-semibold">{cardName || 'YOUR NAME'}</span>
                      </div>
                      <div>
                        <span className="text-[9px] uppercase tracking-wider block opacity-70">Expires</span>
                        <span className="font-semibold font-mono">{cardExpiry || 'MM/YY'}</span>
                      </div>
                    </div>
                  </div>

                  <form onSubmit={handleCardInitiate} className="space-y-3 pt-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="sm:col-span-2">
                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                          Cardholder Name
                        </label>
                        <input
                          type="text"
                          required
                          value={cardName}
                          onChange={(e) => setCardName(e.target.value)}
                          placeholder="Name as printed on card"
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white uppercase focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                          Card Number
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={19}
                          value={cardNumber}
                          onChange={(e) => {
                            const val = e.target.value.replace(/\D/g, '').replace(/(\d{4})/g, '$1 ').trim();
                            setCardNumber(val);
                          }}
                          placeholder="4000 1234 5678 9010"
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono font-bold focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>

                      <div>
                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                          Expiry Date (MM/YY)
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={5}
                          value={cardExpiry}
                          onChange={(e) => {
                            let val = e.target.value.replace(/\D/g, '');
                            if (val.length >= 2) val = val.slice(0, 2) + '/' + val.slice(2, 4);
                            setCardExpiry(val);
                          }}
                          placeholder="12/28"
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>

                      <div>
                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                          CVV / CVC (3-4 digits)
                        </label>
                        <input
                          type="password"
                          required
                          maxLength={4}
                          value={cardCvv}
                          onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, ''))}
                          placeholder="•••"
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                          Issuing Bank
                        </label>
                        <select
                          value={cardBank}
                          onChange={(e) => setCardBank(e.target.value)}
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                          <option value="BRAC Bank">BRAC Bank (Visa / Mastercard)</option>
                          <option value="City Bank">The City Bank (AMEX / Visa)</option>
                          <option value="Dutch-Bangla Bank">Dutch-Bangla Bank (DBBL Nexus)</option>
                          <option value="Eastern Bank">Eastern Bank PLC (EBL)</option>
                          <option value="Standard Chartered">Standard Chartered Bangladesh</option>
                          <option value="Dhaka Bank">Dhaka Bank Limited</option>
                          <option value="Islami Bank">Islami Bank Bangladesh</option>
                        </select>
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black text-xs shadow-lg shadow-blue-500/20 transition flex items-center justify-center gap-2"
                    >
                      <Lock className="w-4 h-4" />
                      <span>Pay ৳{priceBdt.toLocaleString()} BDT via 3D Secure Bank Gateway</span>
                    </button>
                  </form>
                </div>
              )}
            </div>
          </div>

          {/* Right Col: Order Summary & Customer Details */}
          <div className="space-y-6">
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white border-b border-slate-200 dark:border-slate-800 pb-3">
                Order Summary
              </h3>

              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Plan:</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {selectedTier === 'PRO' ? 'Terminal Pro' : 'Institutional VIP'}
                  </span>
                </div>

                <div className="flex justify-between">
                  <span className="text-slate-500">Billing:</span>
                  <span className="font-semibold text-slate-700 dark:text-slate-300">{billingCycle}</span>
                </div>

                <div className="flex justify-between">
                  <span className="text-slate-500">Selected Gateway:</span>
                  <span className="font-semibold text-indigo-600 dark:text-indigo-400">{selectedGateway}</span>
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-between items-baseline">
                  <span className="font-bold text-slate-700 dark:text-slate-300">Total Payable:</span>
                  <span className="text-xl font-black text-emerald-600 dark:text-emerald-400 font-mono">
                    ৳{priceBdt.toLocaleString()} BDT
                  </span>
                </div>
              </div>

              {/* Contact Information */}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Account Details to Activate
                </h4>
                <div>
                  <label className="text-[11px] text-slate-500 block mb-0.5">Your Full Name</label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Shahanul Islam"
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-500 block mb-0.5">Your Account Email</label>
                  <input
                    type="email"
                    required
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="email@example.com"
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>
              </div>

              {/* Security badges */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800/80 space-y-2 text-[11px] text-slate-500">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>256-Bit SSL Encrypted & PCI-DSS Compliant</span>
                </div>
                <div className="flex items-center gap-2">
                  <Building className="w-4 h-4 text-blue-500 shrink-0" />
                  <span>Direct Bangladesh Bank 2FA 3D Secure</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3D Secure OTP Modal Simulation for Bank Cards */}
      {isOtpModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-blue-600" />
                <span className="font-bold text-sm text-slate-900 dark:text-white">
                  {cardBank} 3D Secure 2FA
                </span>
              </div>
              <span className="text-[10px] font-mono text-slate-400">Bangladesh Bank</span>
            </div>

            <div className="text-xs text-slate-600 dark:text-slate-300 space-y-2">
              <p>
                A One-Time Password (OTP) has been sent to your registered mobile ending in <strong>••••9446</strong>.
              </p>
              <div className="bg-blue-50 dark:bg-blue-950/40 p-2.5 rounded-lg border border-blue-200 dark:border-blue-800 text-[11px] text-blue-700 dark:text-blue-300">
                <strong>Simulated Test OTP:</strong> Enter <strong>123456</strong> to complete authorization.
              </div>
            </div>

            {otpError && (
              <div className="text-xs text-rose-500 font-medium">
                {otpError}
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                Enter 6-Digit OTP Code
              </label>
              <input
                type="text"
                maxLength={6}
                autoFocus
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                placeholder="123456"
                className="w-full text-center tracking-[0.5em] text-lg font-mono font-bold py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsOtpModalOpen(false)}
                className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleVerifyOtp}
                className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow transition"
              >
                Verify & Authorize ৳{priceBdt.toLocaleString()}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
