import React from 'react';
import {ApiExpenseTracker} from './ApiExpenseTracker.js';
import {
  Settings,
  X,
  Globe,
  DollarSign,
  Shield,
  Percent,
  CheckCircle2,
} from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  capital: number;
  setCapital: (val: number) => void;
  riskPct: number;
  setRiskPct: (val: number) => void;
  feeRatePct: number;
  setFeeRatePct: (val: number) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  capital,
  setCapital,
  riskPct,
  setRiskPct,
  feeRatePct,
  setFeeRatePct,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-cyan-400" />
            <h3 className="text-base font-bold text-white">Platform Settings & Trading Parameters</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4 text-xs">
          {/* Time Zone */}
          <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-cyan-400" /> Official Market Time Zone
              </span>
              <span className="font-mono text-cyan-300 font-bold">Asia/Dhaka (BST, GMT+6)</span>
            </div>
            <p className="text-[11px] text-slate-400">
              Synchronized with Dhaka Stock Exchange continuous trading schedule (10:00 AM – 2:30 PM BST, Sunday through Thursday).
            </p>
          </div>

          {/* Portfolio Capital */}
          <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 space-y-2">
            <label className="font-semibold text-slate-200 flex items-center gap-1.5">
              <DollarSign className="w-3.5 h-3.5 text-emerald-400" /> Trading Capital Allocation (BDT)
            </label>
            <input
              type="number"
              min="10000"
              step="10000"
              value={capital}
              onChange={(e) => setCapital(Number(e.target.value) || 10000)}
              className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-white font-mono focus:outline-none focus:border-cyan-500"
            />
            <p className="text-[11px] text-slate-400">
              Used by the Swing Trading engine to calculate suggested lot shares without exceeding your specified risk budget.
            </p>
          </div>

          {/* Risk Budget per Trade */}
          <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 space-y-2">
            <div className="flex justify-between items-center">
              <label className="font-semibold text-slate-200 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-amber-400" /> Maximum Risk Per Trade (%)
              </label>
              <span className="font-mono text-amber-300 font-bold">{riskPct}% of Capital</span>
            </div>
            <input
              type="range"
              min="0.5"
              max="5.0"
              step="0.5"
              value={riskPct}
              onChange={(e) => setRiskPct(Number(e.target.value))}
              className="w-full accent-cyan-500"
            />
            <p className="text-[11px] text-slate-400">
              Calculates stop-loss cash budget (Max loss: BDT {(capital * (riskPct / 100)).toLocaleString()}). Default 2.0% adheres to institutional capital preservation standards.
            </p>
          </div>

          {/* Brokerage Fee Rate */}
          <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 space-y-2">
            <label className="font-semibold text-slate-200 flex items-center gap-1.5">
              <Percent className="w-3.5 h-3.5 text-purple-400" /> Round-Trip Brokerage Transaction Cost (%)
            </label>
            <input
              type="number"
              min="0.1"
              max="1.5"
              step="0.05"
              value={feeRatePct}
              onChange={(e) => setFeeRatePct(Number(e.target.value) || 0.4)}
              className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-white font-mono focus:outline-none focus:border-cyan-500"
            />
            <p className="text-[11px] text-slate-400">
              DSE standard round-trip fee is typically ~0.4% (0.2% on buy + 0.2% on sell + CDBL / AIT fees). All Net R:R values deduct this cost.
            </p>
          </div>

          {/* Multichannel Notification Delivery */}
          <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400" /> Automated Multichannel Notifications
              </span>
              <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950 px-2 py-0.5 rounded border border-emerald-800 font-bold">
                ACTIVE
              </span>
            </div>
            <div className="text-[11px] text-slate-300 space-y-1 font-mono">
              <div>• Email: <span className="text-cyan-300">shahanul.islam@gmail.com</span></div>
              <div>• Telegram Account: <span className="text-cyan-300">+8801913509446</span></div>
              <div>• Schedule: <span className="text-emerald-400">11:00 AM BST</span> (Sunday–Thursday)</div>
            </div>
          </div>

          {/* Vercel Deployment & API Keys Information Guide */}
          <div className="bg-slate-950 p-4 rounded-xl border border-indigo-900/50 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="font-bold text-white flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-indigo-400" /> Vercel Deployment & API Keys Configuration
              </span>
              <span className="text-[10px] font-mono text-indigo-300 bg-indigo-950 px-2 py-0.5 rounded border border-indigo-800 font-bold">
                VERCEL GUIDE
              </span>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              When deploying this project to <strong>Vercel</strong>, add these Environment Variables in your Vercel Dashboard under <em>Settings &gt; Environment Variables</em>:
            </p>
            <div className="space-y-2 font-mono text-[11px]">
              <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-emerald-400 font-bold">1. GEMINI_API_KEY (Required)</div>
                <div className="text-slate-400 text-[10px] mt-0.5 font-sans">
                  Powers Gemini 2.5 Flash quantitative thesis, next-day OLHC price predictions, and technical signal reviews.
                </div>
              </div>
              <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-cyan-400 font-bold">2. OPENAI_API_KEY (Optional / Recommended)</div>
                <div className="text-slate-400 text-[10px] mt-0.5 font-sans">
                  Enables GPT-6.1 Sol High-Reasoning architecture & Dual-AI consensus targets. If omitted, built-in institutional quantitative emulation runs seamlessly.
                </div>
              </div>
              <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-amber-400 font-bold">3. APP_URL (Optional)</div>
                <div className="text-slate-400 text-[10px] mt-0.5 font-sans">
                  Your Vercel deployment URL (e.g. <code className="text-slate-200">https://your-app.vercel.app</code>).
                </div>
              </div>
            </div>
            <div className="text-[10px] text-slate-400 border-t border-slate-800 pt-2 flex items-center justify-between">
              <span>Admin contact for deployment support:</span>
              <span className="text-cyan-400 font-mono">shahanul.islam@gmail.com (+8801913509446)</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <ApiExpenseTracker />
        <div className="flex justify-end pt-3 border-t border-slate-800">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold shadow transition"
          >
            Save Parameters & Close
          </button>
        </div>
      </div>
    </div>
  );
};
