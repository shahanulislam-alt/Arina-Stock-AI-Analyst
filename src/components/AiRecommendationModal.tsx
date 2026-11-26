import React from 'react';
import {
  X,
  Target,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  TrendingUp,
  Award,
  Sparkles,
  BarChart2,
  Clock,
  ArrowUpRight,
  Info,
  CheckCircle2,
} from 'lucide-react';
import { AiStockRecommendation } from '../types/dse.js';

interface AiRecommendationModalProps {
  recommendation: AiStockRecommendation | null;
  onClose: () => void;
  onOpenAiDeepDive?: (code: string) => void;
  onAddToWatchlist?: (code: string) => void;
  isWatchlisted?: boolean;
}

export const AiRecommendationModal: React.FC<AiRecommendationModalProps> = ({
  recommendation,
  onClose,
  onOpenAiDeepDive,
  onAddToWatchlist,
  isWatchlisted = false,
}) => {
  if (!recommendation) return null;

  const rec = recommendation;
  const isPositive = rec.dailyChangePct >= 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="relative w-full max-w-3xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-4 px-6 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-600 via-teal-500 to-emerald-400 text-slate-950 flex items-center justify-center font-bold text-sm shadow">
              {rec.tradingSymbol.slice(0, 3)}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-white text-lg tracking-tight">{rec.tradingSymbol}</h3>
                <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-cyan-950 text-cyan-300 border border-cyan-800">
                  Category {rec.category}
                </span>
                <span className="px-2 py-0.5 rounded text-[11px] text-slate-400 bg-slate-800 border border-slate-700">
                  {rec.sector}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">{rec.companyName}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onAddToWatchlist && (
              <button
                type="button"
                onClick={() => onAddToWatchlist(rec.tradingSymbol)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                  isWatchlisted
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                }`}
              >
                {isWatchlisted ? '★ In Watchlist' : '☆ Watchlist'}
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5 overflow-y-auto text-xs text-slate-300">
          {/* Top Quick Status & Score Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
              <div className="text-[11px] text-slate-400 font-medium">Latest Verified Price</div>
              <div className="text-lg font-bold text-white font-mono mt-0.5">
                ৳{rec.latestPrice.toFixed(1)}
              </div>
              <span className={`text-[11px] font-semibold ${isPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
                {isPositive ? '+' : ''}{rec.dailyChangePct.toFixed(2)}%
              </span>
            </div>

            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
              <div className="text-[11px] text-slate-400 font-medium">AI Composite Score</div>
              <div className="text-lg font-bold text-cyan-400 font-mono mt-0.5">
                {rec.aiScore} / 100
              </div>
              <span className="text-[11px] text-cyan-300/80 font-medium">
                6-Factor Model
              </span>
            </div>

            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
              <div className="text-[11px] text-slate-400 font-medium">Entry Status</div>
              <div className="mt-1">
                {rec.entryStatus === 'WAIT_FOR_PULLBACK' ? (
                  <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 animate-pulse">
                    WAIT FOR PULLBACK
                  </span>
                ) : rec.entryStatus === 'IN_BUY_ZONE' ? (
                  <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                    IN BUY ZONE
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
                    IDEAL BUY
                  </span>
                )}
              </div>
              <div className="text-[10px] text-slate-400 mt-1 font-mono">
                Zone: ৳{rec.buyRangeMin} – ৳{rec.buyRangeMax}
              </div>
            </div>

            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
              <div className="text-[11px] text-slate-400 font-medium">Risk Level</div>
              <div className="mt-1">
                {rec.riskLevel === 'LOW RISK' ? (
                  <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1 w-fit">
                    <ShieldCheck className="w-3 h-3 text-emerald-400" />
                    LOW RISK
                  </span>
                ) : rec.riskLevel === 'MODERATE RISK' ? (
                  <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-1 w-fit">
                    <AlertTriangle className="w-3 h-3 text-amber-400" />
                    MODERATE RISK
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40 flex items-center gap-1 w-fit">
                    <ShieldAlert className="w-3 h-3 text-rose-400" />
                    HIGH RISK
                  </span>
                )}
              </div>
              <div className="text-[10px] text-slate-400 mt-1">
                Horizon: {rec.maxHoldingPeriod}
              </div>
            </div>
          </div>

          {/* Module 5 Buying & Selling Target Matrix */}
          <div className="bg-slate-950 rounded-xl border border-slate-800 p-4 space-y-3">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Target className="w-4 h-4 text-cyan-400" />
              <span>Buying & Selling Execution Strategy (Scenario-Based)</span>
            </h4>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-slate-400 text-[11px]">Ideal Entry Price</div>
                <div className="font-bold text-white font-mono text-sm mt-0.5">৳{rec.idealEntryPrice.toFixed(1)}</div>
                <div className="text-[10px] text-slate-400 font-mono">Range ৳{rec.buyRangeMin}–{rec.buyRangeMax}</div>
              </div>

              <div className="p-2.5 rounded-lg bg-rose-950/40 border border-rose-900/60">
                <div className="text-rose-300 text-[11px]">Stop-Loss Level</div>
                <div className="font-bold text-rose-400 font-mono text-sm mt-0.5">৳{rec.stopLossPrice.toFixed(1)}</div>
                <div className="text-[10px] text-rose-300/80 font-mono">Risk: -{rec.stopLossPct}%</div>
              </div>

              <div className="p-2.5 rounded-lg bg-emerald-950/40 border border-emerald-900/60">
                <div className="text-emerald-300 text-[11px]">Target 1 (Conservative)</div>
                <div className="font-bold text-emerald-400 font-mono text-sm mt-0.5">৳{rec.target1Price.toFixed(1)}</div>
                <div className="text-[10px] text-emerald-300/80 font-mono">+{rec.target1ReturnPct}% Return</div>
              </div>

              <div className="p-2.5 rounded-lg bg-teal-950/40 border border-teal-900/60">
                <div className="text-teal-300 text-[11px]">Target 2 (Standard Swing)</div>
                <div className="font-bold text-teal-400 font-mono text-sm mt-0.5">৳{rec.target2Price.toFixed(1)}</div>
                <div className="text-[10px] text-teal-300/80 font-mono">+{rec.target2ReturnPct}% Return</div>
              </div>
            </div>

            {rec.target3Price && (
              <div className="p-2.5 rounded-lg bg-indigo-950/40 border border-indigo-900/60 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-indigo-300">Target 3 (Stretch Target):</span>
                  <span className="font-mono font-bold text-white">৳{rec.target3Price.toFixed(1)}</span>
                  <span className="text-indigo-400 font-mono">(+{rec.target3ReturnPct}%)</span>
                </div>
                <span className="text-[11px] text-slate-400">Net Reward/Risk: {rec.rewardRiskRatio}:1</span>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[11px]">
              <div>
                <span className="text-slate-400">Technical Support: </span>
                <span className="font-mono text-white font-semibold">৳{rec.supportLevel.toFixed(1)}</span>
              </div>
              <div>
                <span className="text-slate-400">Technical Resistance: </span>
                <span className="font-mono text-white font-semibold">৳{rec.resistanceLevel.toFixed(1)}</span>
              </div>
              <div>
                <span className="text-slate-400">Breakout Trigger: </span>
                <span className="font-mono text-cyan-300 font-semibold">৳{rec.breakoutConfirmationPrice.toFixed(1)}</span>
              </div>
              <div>
                <span className="text-slate-400">Reward/Risk Ratio: </span>
                <span className="font-mono text-emerald-400 font-bold">{rec.rewardRiskRatio}:1</span>
              </div>
            </div>
          </div>

          {/* 6-Factor Weighted Scoring Model Breakdown */}
          <div className="bg-slate-950 rounded-xl border border-slate-800 p-4 space-y-3">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-400" />
              <span>Transparent 6-Factor Scoring Breakdown (Total: {rec.aiScore}/100)</span>
            </h4>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>Technical Momentum (25%)</span>
                  <span className="font-bold text-white font-mono">{rec.scoreBreakdown.technicalMomentum} / 25</span>
                </div>
                <div className="w-full bg-slate-800 h-1.5 rounded-full mt-1.5 overflow-hidden">
                  <div
                    className="bg-cyan-500 h-full rounded-full"
                    style={{ width: `${(rec.scoreBreakdown.technicalMomentum / 25) * 100}%` }}
                  />
                </div>
              </div>

              <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>Volume Confirmation (25%)</span>
                  <span className="font-bold text-white font-mono">{rec.scoreBreakdown.volumeConfirmation} / 25</span>
                </div>
                <div className="w-full bg-slate-800 h-1.5 rounded-full mt-1.5 overflow-hidden">
                  <div
                    className="bg-teal-500 h-full rounded-full"
                    style={{ width: `${(rec.scoreBreakdown.volumeConfirmation / 25) * 100}%` }}
                  />
                </div>
              </div>

              <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>Fundamental Quality (20%)</span>
                  <span className="font-bold text-white font-mono">{rec.scoreBreakdown.fundamentalQuality} / 20</span>
                </div>
                <div className="w-full bg-slate-800 h-1.5 rounded-full mt-1.5 overflow-hidden">
                  <div
                    className="bg-emerald-500 h-full rounded-full"
                    style={{ width: `${(rec.scoreBreakdown.fundamentalQuality / 20) * 100}%` }}
                  />
                </div>
              </div>

              <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>Price Breakout & Trend (15%)</span>
                  <span className="font-bold text-white font-mono">{rec.scoreBreakdown.priceBreakoutTrend} / 15</span>
                </div>
                <div className="w-full bg-slate-800 h-1.5 rounded-full mt-1.5 overflow-hidden">
                  <div
                    className="bg-indigo-500 h-full rounded-full"
                    style={{ width: `${(rec.scoreBreakdown.priceBreakoutTrend / 15) * 100}%` }}
                  />
                </div>
              </div>

              <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>Liquidity & Depth (10%)</span>
                  <span className="font-bold text-white font-mono">{rec.scoreBreakdown.liquidityTradingActivity} / 10</span>
                </div>
                <div className="w-full bg-slate-800 h-1.5 rounded-full mt-1.5 overflow-hidden">
                  <div
                    className="bg-amber-500 h-full rounded-full"
                    style={{ width: `${(rec.scoreBreakdown.liquidityTradingActivity / 10) * 100}%` }}
                  />
                </div>
              </div>

              <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>Sector & Market (5%)</span>
                  <span className="font-bold text-white font-mono">{rec.scoreBreakdown.sectorMarketConditions} / 5</span>
                </div>
                <div className="w-full bg-slate-800 h-1.5 rounded-full mt-1.5 overflow-hidden">
                  <div
                    className="bg-rose-500 h-full rounded-full"
                    style={{ width: `${(rec.scoreBreakdown.sectorMarketConditions / 5) * 100}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Rationale & Volume Metrics */}
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
            <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-cyan-400" />
              <span>Selection Thesis & Volume Architecture</span>
            </h4>
            <p className="text-xs text-slate-300 leading-relaxed">{rec.selectionRationale}</p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-850 text-[11px]">
              <div>
                <span className="text-slate-400">RSI (14): </span>
                <span className="font-mono text-cyan-300 font-bold">{rec.rsi?.toFixed(1) ?? 'N/A'}</span>
              </div>
              <div>
                <span className="text-slate-400">RVOL: </span>
                <span className="font-mono text-teal-300 font-bold">{rec.rvol.toFixed(2)}x</span>
              </div>
              <div>
                <span className="text-slate-400">Current Volume: </span>
                <span className="font-mono text-white">{rec.currentVolume.toLocaleString()}</span>
              </div>
              <div>
                <span className="text-slate-400">30-Day Peak Vol: </span>
                <span className="font-mono text-slate-300">{rec.highVolume30d.toLocaleString()}</span>
              </div>
            </div>
          </div>

          {/* Invalidation Rules */}
          <div className="p-4 rounded-xl bg-rose-950/30 border border-rose-900/50 space-y-2">
            <h4 className="text-xs font-bold text-rose-300 flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-rose-400" />
              <span>Mandatory Invalidation Conditions (Exit Trade Immediately If Triggered)</span>
            </h4>
            <ul className="space-y-1 text-slate-300 text-[11px]">
              {rec.invalidationConditions.map((cond, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <span className="text-rose-400 shrink-0 font-bold">•</span>
                  <span>{cond}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Cautionary Disclaimer */}
          <div className="p-3 rounded-lg bg-slate-950/80 border border-slate-800 text-[11px] text-slate-400 flex items-start gap-2">
            <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
            <span>{rec.cautionaryNotice}</span>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 px-6 bg-slate-950 border-t border-slate-800 flex items-center justify-between gap-3">
          <div className="text-[11px] text-slate-400">
            Suggested Holding Period: <strong className="text-white">{rec.maxHoldingPeriod}</strong>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-700 hover:bg-slate-800 text-slate-300 text-xs font-semibold transition"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                onOpenAiDeepDive?.(rec.tradingSymbol);
                onClose();
              }}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-teal-500 hover:from-cyan-500 hover:to-teal-400 text-slate-950 text-xs font-bold transition flex items-center gap-1.5 shadow"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Full AI Deep Dive</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
