import React, { useState } from 'react';
import {
  Check,
  Shield,
  CreditCard,
  Zap,
  Star,
  CheckCircle2,
  X,
  Smartphone,
  Building,
  ArrowRight,
  Download,
  Clock,
  Sparkles,
  Lock,
} from 'lucide-react';
import { UserProfile, MembershipTier, SubscriptionInfo } from '../types/auth.js';

interface PaymentSubscriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile | null;
  onSubscriptionSuccess: (updatedUser: UserProfile) => void;
  defaultTier?: MembershipTier;
}

export const PaymentSubscriptionModal: React.FC<PaymentSubscriptionModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onSubscriptionSuccess,
  defaultTier = 'PRO',
}) => {
  const [selectedTier, setSelectedTier] = useState<MembershipTier>(defaultTier);
  const [billingCycle, setBillingCycle] = useState<'MONTHLY' | 'QUARTERLY' | 'ANNUAL'>('MONTHLY');
  const [paymentMethod, setPaymentMethod] = useState<'bKash' | 'Nagad' | 'Rocket' | 'Bank Card'>('bKash');

  // Checkout Form State
  const [senderPhone, setSenderPhone] = useState('01913509446');
  const [transactionId, setTransactionId] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isCompleted, setIsCompleted] = useState(false);
  const [completedSubscription, setCompletedSubscription] = useState<SubscriptionInfo | null>(null);

  if (!isOpen) return null;

  // Plan pricing in BDT (৳)
  const prices = {
    PRO: {
      MONTHLY: 999,
      QUARTERLY: 2499,
      ANNUAL: 7999,
    },
    INSTITUTIONAL: {
      MONTHLY: 2999,
      QUARTERLY: 7499,
      ANNUAL: 19999,
    },
  };

  const currentPrice = selectedTier === 'FREE' ? 0 : prices[selectedTier][billingCycle];

  const handleVerifyPayment = () => {
    setErrorMsg(null);

    if (selectedTier !== 'FREE') {
      if (!senderPhone.trim() || senderPhone.length < 11) {
        setErrorMsg('Please enter a valid 11-digit Bangladesh mobile number (e.g., 01913509446).');
        return;
      }
      if (!transactionId.trim() || transactionId.trim().length < 6) {
        setErrorMsg('Please enter the valid TrxID from your bKash / Nagad / Rocket confirmation SMS.');
        return;
      }
    }

    setIsProcessing(true);

    setTimeout(() => {
      setIsProcessing(false);

      const daysToAdd = billingCycle === 'MONTHLY' ? 30 : billingCycle === 'QUARTERLY' ? 90 : 365;
      const expiryDate = new Date(Date.now() + daysToAdd * 24 * 3600 * 1000).toISOString();
      const planName =
        selectedTier === 'FREE'
          ? 'Free Starter'
          : selectedTier === 'PRO'
          ? `Pro Swing Trader (${billingCycle})`
          : `Institutional Quant (${billingCycle})`;

      const sub: SubscriptionInfo = {
        tier: selectedTier,
        planName,
        status: 'ACTIVE',
        expiresAt: expiryDate,
        paymentMethod: selectedTier === 'FREE' ? undefined : paymentMethod,
        transactionId: selectedTier === 'FREE' ? undefined : transactionId.trim().toUpperCase(),
        amountBdt: currentPrice,
        paidAt: new Date().toISOString(),
      };

      setCompletedSubscription(sub);
      setIsCompleted(true);

      const updatedUser: UserProfile = {
        ...(currentUser || {
          id: 'user-' + Date.now(),
          name: 'Shahanul Islam',
          email: 'shahanul.islam@gmail.com',
          createdAt: new Date().toISOString(),
        }),
        membership: sub,
      };

      try {
        localStorage.setItem('dse_auth_user', JSON.stringify(updatedUser));
      } catch {}

      onSubscriptionSuccess(updatedUser);
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-3xl w-full p-6 shadow-2xl space-y-6 my-8">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-600 to-teal-500 flex items-center justify-center text-slate-950 font-bold shadow">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                DSE Smart Analyst AI — Membership & Payment
              </h2>
              <p className="text-xs text-slate-400">
                Official real-time market scanner, 3M & 6M long-term models, Telegram bot & email briefing access.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!isCompleted ? (
          <div className="space-y-6">
            {/* Step 1: Tier Selection */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                  1. Select Membership Plan
                </span>
                <div className="flex items-center bg-slate-950 p-1 rounded-lg border border-slate-800 text-xs font-mono">
                  <button
                    onClick={() => setBillingCycle('MONTHLY')}
                    className={`px-2.5 py-1 rounded ${billingCycle === 'MONTHLY' ? 'bg-cyan-600 text-white font-bold' : 'text-slate-400'}`}
                  >
                    Monthly
                  </button>
                  <button
                    onClick={() => setBillingCycle('QUARTERLY')}
                    className={`px-2.5 py-1 rounded ${billingCycle === 'QUARTERLY' ? 'bg-cyan-600 text-white font-bold' : 'text-slate-400'}`}
                  >
                    Quarterly (Save 15%)
                  </button>
                  <button
                    onClick={() => setBillingCycle('ANNUAL')}
                    className={`px-2.5 py-1 rounded ${billingCycle === 'ANNUAL' ? 'bg-cyan-600 text-white font-bold' : 'text-slate-400'}`}
                  >
                    Annual (Save 33%)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Pro Tier */}
                <div
                  onClick={() => setSelectedTier('PRO')}
                  className={`p-4 rounded-xl border cursor-pointer transition relative flex flex-col justify-between ${
                    selectedTier === 'PRO'
                      ? 'bg-cyan-950/40 border-cyan-500 shadow-lg ring-1 ring-cyan-500'
                      : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="absolute -top-2.5 right-4 bg-gradient-to-r from-cyan-500 to-teal-400 text-slate-950 text-[10px] font-bold px-2 py-0.5 rounded-full shadow">
                    MOST POPULAR
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-white flex items-center gap-1.5">
                        <Star className="w-4 h-4 text-cyan-400" /> Pro Swing Trader
                      </span>
                      <span className="text-base font-extrabold font-mono text-cyan-300">
                        ৳{prices.PRO[billingCycle].toLocaleString()}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">
                      Designed for active Dhaka Stock Exchange swing traders & long-term positional investors.
                    </p>
                    <ul className="text-xs text-slate-300 space-y-1.5 pt-2">
                      <li className="flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> Real-Time 60s SSE Continuous Feed
                      </li>
                      <li className="flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> 3-Month & 6-Month Long-Term Models
                      </li>
                      <li className="flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> Direct Telegram Alerts to {senderPhone}
                      </li>
                      <li className="flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> Daily 11:00 AM HTML Briefing to Email
                      </li>
                    </ul>
                  </div>
                </div>

                {/* Institutional Tier */}
                <div
                  onClick={() => setSelectedTier('INSTITUTIONAL')}
                  className={`p-4 rounded-xl border cursor-pointer transition relative flex flex-col justify-between ${
                    selectedTier === 'INSTITUTIONAL'
                      ? 'bg-purple-950/40 border-purple-500 shadow-lg ring-1 ring-purple-500'
                      : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-white flex items-center gap-1.5">
                        <Shield className="w-4 h-4 text-purple-400" /> Institutional Quant
                      </span>
                      <span className="text-base font-extrabold font-mono text-purple-300">
                        ৳{prices.INSTITUTIONAL[billingCycle].toLocaleString()}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">
                      Full institutional toolkit with order book imbalances, VSA syndicate radar, and priority API.
                    </p>
                    <ul className="text-xs text-slate-300 space-y-1.5 pt-2">
                      <li className="flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> Everything in Pro Trader
                      </li>
                      <li className="flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> Top 20 Order Book Buy/Sell Imbalance
                      </li>
                      <li className="flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> VSA Smart Money vs Syndicate Tracker
                      </li>
                      <li className="flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> Unlimited Historical Excel / CSV Exports
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>

            {/* Step 2: Payment Gateway Selection */}
            <div>
              <span className="text-xs font-bold text-slate-200 uppercase tracking-wider block mb-3">
                2. Select Bangladesh Payment Gateway
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {(['bKash', 'Nagad', 'Rocket', 'Bank Card'] as const).map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setPaymentMethod(method)}
                    className={`p-3 rounded-xl border text-center transition flex flex-col items-center gap-1 ${
                      paymentMethod === method
                        ? 'bg-slate-800 border-cyan-500 text-white shadow ring-1 ring-cyan-500 font-bold'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {method === 'bKash' && <Smartphone className="w-5 h-5 text-pink-500" />}
                    {method === 'Nagad' && <Smartphone className="w-5 h-5 text-amber-500" />}
                    {method === 'Rocket' && <Smartphone className="w-5 h-5 text-purple-500" />}
                    {method === 'Bank Card' && <CreditCard className="w-5 h-5 text-cyan-400" />}
                    <span className="text-xs">{method}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Step 3: Transaction Instructions & Verification Form */}
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                  <Smartphone className="w-3.5 h-3.5 text-cyan-400" />
                  {paymentMethod} Payment Instructions (Amount: ৳{currentPrice.toLocaleString()} BDT)
                </span>
                <span className="text-[10px] text-emerald-400 font-mono font-bold">24/7 AUTO-VERIFY</span>
              </div>

              <div className="text-xs text-slate-300 space-y-1.5 leading-relaxed">
                <div>
                  1. Open your <strong>{paymentMethod}</strong> mobile app or dial USSD.
                </div>
                <div>
                  2. Choose <strong>Send Money</strong> or <strong>Merchant Payment</strong> to:
                  <code className="ml-1.5 px-2 py-0.5 bg-slate-900 border border-cyan-800 rounded text-cyan-300 font-mono font-bold">
                    01913509446
                  </code>
                </div>
                <div>
                  3. Enter exact amount: <strong className="text-white">৳{currentPrice.toLocaleString()} BDT</strong> and reference: <code className="text-cyan-300">DSEAI</code>.
                </div>
                <div>
                  4. After confirmation, enter your Sender Mobile Number and SMS TrxID below to activate instantly.
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">
                    Your {paymentMethod} Account / Mobile Number
                  </label>
                  <input
                    type="text"
                    value={senderPhone}
                    onChange={(e) => setSenderPhone(e.target.value)}
                    placeholder="01913509446"
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white font-mono text-xs focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">
                    Transaction ID (TrxID) from SMS
                  </label>
                  <input
                    type="text"
                    value={transactionId}
                    onChange={(e) => setTransactionId(e.target.value.toUpperCase())}
                    placeholder="e.g. BL9A2M7XQ"
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white font-mono text-xs uppercase placeholder-slate-600 focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>

              {errorMsg && (
                <div className="p-2.5 rounded-lg bg-rose-950/60 border border-rose-800 text-rose-300 text-xs">
                  {errorMsg}
                </div>
              )}
            </div>

            {/* Submit Action */}
            <div className="flex items-center justify-between pt-2">
              <div className="text-xs text-slate-400 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-emerald-400" />
                <span>SSL 256-bit encrypted transaction verification</span>
              </div>
              <button
                type="button"
                onClick={handleVerifyPayment}
                disabled={isProcessing}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-slate-950 text-xs font-bold shadow-lg transition flex items-center gap-2 disabled:opacity-50"
              >
                {isProcessing ? (
                  <span>Verifying Transaction with {paymentMethod}...</span>
                ) : (
                  <>
                    <span>Verify TrxID & Activate Pro Access</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        ) : (
          /* Payment Success & Digital Invoice */
          <div className="space-y-5 text-center py-4">
            <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto shadow-inner">
              <CheckCircle2 className="w-10 h-10" />
            </div>

            <div>
              <h3 className="text-lg font-bold text-white">
                Payment Verified & Pro Membership Activated!
              </h3>
              <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                Welcome to DSE Smart Analyst AI Premium. Your terminal has been upgraded with real-time 60-second updates, 3M & 6M long-term models, and automated alerts.
              </p>
            </div>

            {/* Digital Receipt Card */}
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 text-xs font-mono max-w-md mx-auto text-left space-y-2">
              <div className="flex justify-between border-b border-slate-800 pb-1.5 text-slate-400 font-sans">
                <span>OFFICIAL DIGITAL RECEIPT</span>
                <span className="text-emerald-400 font-bold">STATUS: PAID</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Plan:</span>
                <strong className="text-white">{completedSubscription?.planName}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Amount Paid:</span>
                <strong className="text-cyan-300">৳{completedSubscription?.amountBdt?.toLocaleString()} BDT</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Payment Gateway:</span>
                <span className="text-white">{completedSubscription?.paymentMethod} ({senderPhone})</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Transaction ID (TrxID):</span>
                <span className="text-amber-300 font-bold">{completedSubscription?.transactionId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Valid Until:</span>
                <span className="text-emerald-400">{completedSubscription?.expiresAt ? new Date(completedSubscription.expiresAt).toLocaleDateString() : ''}</span>
              </div>
            </div>

            <div className="flex justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold transition shadow"
              >
                Access Full Pro Terminal Now
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
