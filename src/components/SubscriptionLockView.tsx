import React from 'react';
import { 
  Lock, Crown, Sparkles, CheckCircle2, Shield, Smartphone, 
  ArrowRight, LogIn, TrendingUp, Zap, BarChart2, Layers 
} from 'lucide-react';
import { UserProfile } from '../types/auth.js';

interface SubscriptionLockViewProps {
  featureName: string;
  featureDescription?: string;
  currentUser: UserProfile | null;
  onOpenAuth: () => void;
  onOpenPayment: () => void;
  onActivateDemoPro?: () => void;
  onLoginAsOwner?: () => void;
}

export const SubscriptionLockView: React.FC<SubscriptionLockViewProps> = ({
  featureName,
  featureDescription,
  currentUser,
  onOpenAuth,
  onOpenPayment,
  onActivateDemoPro,
  onLoginAsOwner,
}) => {
  return (
    <div className="max-w-4xl mx-auto my-8 px-4">
      <div className="bg-gradient-to-b from-slate-900 via-slate-900 to-indigo-950 border border-indigo-900/50 rounded-2xl p-8 sm:p-10 shadow-2xl relative overflow-hidden text-center">
        {/* Subtle background glow */}
        <div className="absolute inset-0 bg-radial from-indigo-500/10 via-transparent to-transparent pointer-events-none" />
        
        {/* Lock Icon */}
        <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mx-auto mb-6 text-amber-400 shadow-lg shadow-amber-500/10">
          <Lock className="w-8 h-8" />
        </div>

        {/* Title & Badge */}
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30 mb-4">
          <Crown className="w-3.5 h-3.5 fill-amber-400" />
          <span>Exclusive Subscriber Facility</span>
        </div>

        <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
          Unlock {featureName}
        </h2>

        <p className="text-sm text-slate-300 max-w-xl mx-auto mt-3 leading-relaxed">
          {featureDescription || 
            `Access to ${featureName} and institutional analytical tools is reserved for verified DSE Terminal Pro & Institutional subscribers. Free visitors have full access to the Market Overview.`}
        </p>

        {/* User status alert */}
        <div className="mt-6 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800/80 border border-slate-700 text-xs text-slate-300">
          {currentUser ? (
            <>
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              <span>Signed in as <strong>{currentUser.email}</strong> (Free Tier — Subscription Required)</span>
            </>
          ) : (
            <>
              <span className="w-2 h-2 rounded-full bg-rose-400 animate-pulse" />
              <span>Visitor Mode (No account or active subscription detected)</span>
            </>
          )}
        </div>

        {/* What You Unlock Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-left my-8">
          <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-3.5">
            <div className="p-2 rounded-lg bg-indigo-500/20 text-indigo-400 w-fit mb-2">
              <BarChart2 className="w-4 h-4" />
            </div>
            <h4 className="text-xs font-bold text-white">Candlestick Pro Terminal</h4>
            <p className="text-[11px] text-slate-400 mt-1">
              StockNow-style charts with Volume 20 SMA, RSI 14, MACD, and patterns.
            </p>
          </div>

          <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-3.5">
            <div className="p-2 rounded-lg bg-emerald-500/20 text-emerald-400 w-fit mb-2">
              <TrendingUp className="w-4 h-4" />
            </div>
            <h4 className="text-xs font-bold text-white">3M & 6M Investment Engine</h4>
            <p className="text-[11px] text-slate-400 mt-1">
              Target projections (+15% to +50%), margin of safety, and quarterly catalysts.
            </p>
          </div>

          <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-3.5">
            <div className="p-2 rounded-lg bg-cyan-500/20 text-cyan-400 w-fit mb-2">
              <Layers className="w-4 h-4" />
            </div>
            <h4 className="text-xs font-bold text-white">Order Book & VSA Tracker</h4>
            <p className="text-[11px] text-slate-400 mt-1">
              Top 20 Volume Level-2 buy/sell queues and Syndicate vs Smart Money alerts.
            </p>
          </div>

          <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-3.5">
            <div className="p-2 rounded-lg bg-amber-500/20 text-amber-400 w-fit mb-2">
              <Zap className="w-4 h-4" />
            </div>
            <h4 className="text-xs font-bold text-white">Instant Telegram Signals</h4>
            <p className="text-[11px] text-slate-400 mt-1">
              11:00 AM First-Hour breakout alerts dispatched directly to your mobile.
            </p>
          </div>
        </div>

        {/* CTA Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            onClick={onOpenPayment}
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-sm shadow-xl shadow-amber-500/20 transition-all transform hover:-translate-y-0.5"
          >
            <Smartphone className="w-4 h-4" />
            <span>Subscribe Now (bKash / Nagad / Rocket)</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          {!currentUser && (
            <button
              onClick={onOpenAuth}
              className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm border border-slate-700 transition"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In with ID</span>
            </button>
          )}

          {onLoginAsOwner && (
            <button
              onClick={onLoginAsOwner}
              className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-3.5 rounded-xl bg-purple-950/90 hover:bg-purple-900 text-purple-200 font-bold text-xs border border-purple-700 shadow-md transition"
              title="1-Click Owner VIP Unlock"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300 fill-amber-300 animate-pulse" />
              <span>Owner Unlock</span>
            </button>
          )}

          {onActivateDemoPro && (
            <button
              onClick={onActivateDemoPro}
              className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-3.5 rounded-xl bg-indigo-950/80 hover:bg-indigo-900 text-indigo-300 font-semibold text-xs border border-indigo-800 transition"
              title="Instant Pro Demo Evaluation"
            >
              <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
              <span>1-Click Test Pro Pass</span>
            </button>
          )}
        </div>

        {/* Trust Badges */}
        <div className="mt-8 pt-6 border-t border-slate-800/80 flex flex-wrap items-center justify-center gap-6 text-xs text-slate-400">
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            Instant Activation via TrxID
          </span>
          <span className="flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5 text-cyan-400" />
            Official DSE Bangladesh Data
          </span>
          <span className="flex items-center gap-1.5">
            <Smartphone className="w-3.5 h-3.5 text-amber-400" />
            Personal Agent 01913509446
          </span>
        </div>
      </div>
    </div>
  );
};
