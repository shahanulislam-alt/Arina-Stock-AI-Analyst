import React from 'react';
import {
  Zap,
  Clock,
  TrendingUp,
  AlertTriangle,
  ShieldAlert,
  ShieldCheck,
  Activity,
  CheckCircle2,
} from 'lucide-react';
import { DseCompanyData } from '../types/dse.js';

interface IntradayTradingViewProps {
  companies: DseCompanyData[];
  onSelectStock: (code: string) => void;
  onOpenAiAnalysis: (code: string) => void;
}

export const IntradayTradingView: React.FC<IntradayTradingViewProps> = ({
  companies,
  onSelectStock,
  onOpenAiAnalysis,
}) => {
  const intradayCandidates = companies
    .filter((c) => c.intradaySetup)
    .map((c) => ({
      company: c,
      setup: c.intradaySetup!,
    }));

  const qualifiedIntraday = intradayCandidates.filter((item) => item.setup.qualified);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Zap className="w-5 h-5 text-amber-400" />
              <h2 className="text-base font-bold text-white">
                DSE First-Hour Intraday Momentum Scanner (10:00 AM – 11:00 AM BST)
              </h2>
            </div>
            <p className="text-xs text-slate-400 mt-1 max-w-3xl">
              Evaluates opening price action, Opening Range Breakout (ORB) levels, morning volume surges vs historical averages, and estimated intraday VWAP for quick session scalps. Targets range between +1.5% and +2.5% with strict session-low stop losses.
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs font-mono">
            <span className="px-3 py-1.5 rounded-lg bg-slate-950 text-cyan-300 border border-slate-800 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-cyan-400" />
              <span>Session Window: 10:00 - 11:00 AM BST</span>
            </span>
          </div>
        </div>

        {/* Intraday Operational Rules */}
        <div className="pt-3 border-t border-slate-800 text-[11px] text-slate-400 grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="bg-slate-950 p-2.5 rounded border border-slate-800/80">
            <strong className="text-white block font-sans">1. ORB Entry Trigger:</strong>
            <span>Buy only if price prints and confirms above the 60-minute session high with volume expansion.</span>
          </div>
          <div className="bg-slate-950 p-2.5 rounded border border-slate-800/80">
            <strong className="text-white block font-sans">2. VWAP Discipline:</strong>
            <span>Never buy long setups trading below intraday estimated VWAP. Exit if price breaks VWAP from above.</span>
          </div>
          <div className="bg-slate-950 p-2.5 rounded border border-slate-800/80">
            <strong className="text-white block font-sans">3. Strict EOD Cutoff:</strong>
            <span>Close all intraday positions before continuous market close at 2:30 PM BST. Never carry over.</span>
          </div>
        </div>
      </div>

      {/* Qualified Intraday Opportunities */}
      {qualifiedIntraday.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center space-y-3">
          <ShieldAlert className="w-8 h-8 text-slate-500 mx-auto" />
          <h3 className="text-base font-bold text-white">NO QUALIFIED INTRADAY TRADE</h3>
          <p className="text-xs text-slate-400 max-w-lg mx-auto">
            No stock currently meets the first-hour momentum criteria (Volume surge &ge; 1.5x, positive VWAP spread, R:R &ge; 1.5:1, and Category A status).
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {qualifiedIntraday.map(({ company, setup }) => (
            <div
              key={setup.tradingCode}
              className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-sm hover:border-slate-700 transition space-y-4"
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-white hover:text-cyan-400 cursor-pointer" onClick={() => onSelectStock(setup.tradingCode)}>
                    {setup.tradingCode}
                  </span>
                  <span className="text-xs text-slate-400">({company.companyName})</span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-950 text-emerald-400 border border-emerald-800">
                    Cat {company.category}
                  </span>
                </div>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono ${
                  setup.confidence === 'HIGH' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                }`}>
                  {setup.confidence} CONFIDENCE
                </span>
              </div>

              {/* Price & Level Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
                <div className="bg-slate-950 p-2.5 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-sans block">Latest / Open</span>
                  <strong className="text-white text-xs block">BDT {setup.currentPrice}</strong>
                  <span className="text-[10px] text-slate-500 font-sans">Open: BDT {setup.openingPrice}</span>
                </div>

                <div className="bg-slate-950 p-2.5 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-sans block">Session High / Low</span>
                  <strong className="text-emerald-400 text-xs block">H: {setup.sessionHigh}</strong>
                  <span className="text-rose-400 text-[10px] font-sans">L: {setup.sessionLow}</span>
                </div>

                <div className="bg-slate-950 p-2.5 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-sans block">Est. VWAP</span>
                  <strong className="text-cyan-300 text-xs block">BDT {setup.vwapEstimate ?? 'N/A'}</strong>
                  <span className="text-[10px] text-slate-500 font-sans">Spread: {(((setup.currentPrice - (setup.vwapEstimate ?? setup.currentPrice)) / setup.currentPrice) * 100).toFixed(1)}%</span>
                </div>

                <div className="bg-slate-950 p-2.5 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-sans block">Morning Volume</span>
                  <strong className="text-amber-300 text-xs block">{setup.relativeVolumeMorning}x</strong>
                  <span className="text-[10px] text-slate-500 font-sans">{setup.sessionVolume.toLocaleString()} shs</span>
                </div>
              </div>

              {/* Trigger, Target, Stop-Loss Box */}
              <div className="bg-slate-950/80 p-3 rounded-lg border border-slate-800/80 space-y-2 text-xs font-mono">
                <div className="flex justify-between items-center">
                  <span className="text-slate-400 font-sans">ORB Buy Trigger:</span>
                  <strong className="text-cyan-400">Above BDT {setup.openingRangeBreakoutTrigger}</strong>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-emerald-400 font-sans">Profit Target (+{setup.intradayTargetPct}%):</span>
                  <strong className="text-emerald-300">BDT {setup.intradayTarget}</strong>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-rose-400 font-sans">Intraday Stop-Loss (-{setup.intradayStopLossPct}%):</span>
                  <strong className="text-rose-300">BDT {setup.intradayStopLoss}</strong>
                </div>
                <div className="flex justify-between items-center pt-1 border-t border-slate-800">
                  <span className="text-slate-400 font-sans">Reward-to-Risk Ratio:</span>
                  <strong className="text-white">{setup.rewardRiskRatio}:1</strong>
                </div>
              </div>

              {/* Invalidation Rules */}
              <div className="text-[11px] text-slate-400 bg-slate-950/40 p-2.5 rounded border border-slate-800/60 space-y-1">
                <span className="text-rose-400 font-semibold block uppercase text-[10px]">Invalidation:</span>
                {setup.invalidationRules.map((rule, idx) => (
                  <p key={idx}>• {rule}</p>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Intraday Methodology and Circuit Breaker Disclaimer */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 text-xs text-slate-400 space-y-1">
        <span className="font-semibold text-slate-300 block">DSE Circuit Breakers & Intraday Price Limits</span>
        <p>
          Continuous trading on the DSE is governed by circuit breaker price limits (standard daily max change bands). Always ensure your target price is within the official upper circuit limit published before market open. Intraday price scenarios are quantitative models, not forward commitments.
        </p>
      </div>
    </div>
  );
};
