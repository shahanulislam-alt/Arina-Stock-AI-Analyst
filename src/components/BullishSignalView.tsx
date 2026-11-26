import React, { useState } from 'react';
import {
  Compass,
  CheckCircle2,
  AlertTriangle,
  Award,
  ChevronRight,
  TrendingUp,
  ShieldCheck,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { DseCompanyData } from '../types/dse.js';

interface BullishSignalViewProps {
  companies: DseCompanyData[];
  onSelectStock: (code: string) => void;
  onOpenAiAnalysis: (code: string) => void;
}

export const BullishSignalView: React.FC<BullishSignalViewProps> = ({
  companies,
  onSelectStock,
  onOpenAiAnalysis,
}) => {
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<'ALL' | 'A' | 'Z'>('ALL');

  // Sort by score descending
  const ranked = [...companies]
    .filter((c) => selectedCategoryFilter === 'ALL' || c.category === selectedCategoryFilter)
    .sort((a, b) => b.score.totalScore - a.score.totalScore);

  const strongCandidates = ranked.filter((c) => c.score.totalScore >= 80);
  const potentialCandidates = ranked.filter((c) => c.score.totalScore >= 70 && c.score.totalScore < 80);
  const watchlist = ranked.filter((c) => c.score.totalScore >= 55 && c.score.totalScore < 70);
  const lowPriority = ranked.filter((c) => c.score.totalScore < 55);

  return (
    <div className="space-y-6">
      {/* Scoring Model Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-400" />
              <span>100-Point Algorithmic Scoring & Qualification Engine</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Deterministic multi-factor model combining technical structure (65 pts), fundamental quality (20 pts), valuation safety (10 pts), and disclosure provenance (5 pts).
            </p>
          </div>

          <div className="flex items-center gap-2">
            {(['ALL', 'A', 'Z'] as const).map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategoryFilter(cat)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                  selectedCategoryFilter === cat ? 'bg-cyan-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {cat === 'ALL' ? 'All Classes' : `Category ${cat}`}
              </button>
            ))}
          </div>
        </div>

        {/* 7 Factor Weighting Pill Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 pt-2 border-t border-slate-800 text-center font-mono text-[11px]">
          <div className="bg-slate-950 p-2 rounded border border-slate-800">
            <span className="text-slate-400 block font-sans text-[10px]">Trend Structure</span>
            <strong className="text-cyan-300">25 Pts</strong>
          </div>
          <div className="bg-slate-950 p-2 rounded border border-slate-800">
            <span className="text-slate-400 block font-sans text-[10px]">Momentum RSI/MACD</span>
            <strong className="text-cyan-300">15 Pts</strong>
          </div>
          <div className="bg-slate-950 p-2 rounded border border-slate-800">
            <span className="text-slate-400 block font-sans text-[10px]">Volume & Liquidity</span>
            <strong className="text-cyan-300">15 Pts</strong>
          </div>
          <div className="bg-slate-950 p-2 rounded border border-slate-800">
            <span className="text-slate-400 block font-sans text-[10px]">S/R & Breakout</span>
            <strong className="text-cyan-300">10 Pts</strong>
          </div>
          <div className="bg-slate-950 p-2 rounded border border-slate-800">
            <span className="text-slate-400 block font-sans text-[10px]">Fundamentals Quality</span>
            <strong className="text-emerald-300">20 Pts</strong>
          </div>
          <div className="bg-slate-950 p-2 rounded border border-slate-800">
            <span className="text-slate-400 block font-sans text-[10px]">Valuation (P/E & D/E)</span>
            <strong className="text-amber-300">10 Pts</strong>
          </div>
          <div className="bg-slate-950 p-2 rounded border border-slate-800">
            <span className="text-slate-400 block font-sans text-[10px]">Audit & Data Clean</span>
            <strong className="text-purple-300">5 Pts</strong>
          </div>
        </div>
      </div>

      {/* Scoring Tiers Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        <div className="bg-emerald-950/30 border border-emerald-800/80 rounded-xl p-3 text-emerald-300">
          <span className="font-bold text-sm block">Strong Candidates (80–100)</span>
          <span className="text-slate-400">Total: {strongCandidates.length} companies</span>
        </div>
        <div className="bg-teal-950/30 border border-teal-800/80 rounded-xl p-3 text-teal-300">
          <span className="font-bold text-sm block">Potential Candidates (70–79)</span>
          <span className="text-slate-400">Total: {potentialCandidates.length} companies</span>
        </div>
        <div className="bg-amber-950/30 border border-amber-800/80 rounded-xl p-3 text-amber-300">
          <span className="font-bold text-sm block">Watchlist (55–69)</span>
          <span className="text-slate-400">Total: {watchlist.length} companies</span>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 text-slate-400">
          <span className="font-bold text-sm block text-slate-300">Low Priority / Disqualified (&lt;55)</span>
          <span>Total: {lowPriority.length} companies</span>
        </div>
      </div>

      {/* Detailed Stock Score Breakdown Cards */}
      <div className="space-y-4">
        {ranked.map((stock) => {
          const s = stock.score;
          const t = stock.technicals;
          const f = stock.fundamentals;

          return (
            <div
              key={stock.tradingCode}
              className={`bg-slate-900 border rounded-xl p-5 shadow-sm transition hover:border-slate-700 ${
                s.totalScore >= 80 ? 'border-emerald-800/80' : s.totalScore >= 70 ? 'border-teal-800/80' : stock.category === 'Z' ? 'border-rose-900/60' : 'border-slate-800'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-3">
                <div className="flex items-center gap-3">
                  <div className="text-center bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800">
                    <span className="text-[10px] text-slate-500 block uppercase font-sans">Total Score</span>
                    <strong className="text-xl font-bold font-mono text-cyan-300">{s.totalScore}</strong>
                    <span className="text-[10px] text-slate-500">/100</span>
                  </div>

                  <div>
                    <div className="flex items-center gap-2">
                      <h3
                        onClick={() => onSelectStock(stock.tradingCode)}
                        className="text-base font-bold text-white hover:text-cyan-400 cursor-pointer transition"
                      >
                        {stock.tradingCode}
                      </h3>
                      <span className="text-xs text-slate-400">{stock.companyName}</span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        stock.category === 'A' ? 'bg-emerald-950 text-emerald-400 border border-emerald-800' : 'bg-rose-950 text-rose-400 border border-rose-800'
                      }`}>
                        Cat {stock.category}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-slate-400 mt-1 font-mono">
                      <span>Price: <strong className="text-white">BDT {t.currentPrice}</strong></span>
                      <span>Change: <strong className={t.changePercent >= 0 ? 'text-emerald-400' : 'text-rose-400'}>{t.changePercent > 0 ? '+' : ''}{t.changePercent}%</strong></span>
                      <span>RSI: <strong className="text-cyan-300">{t.rsi14 ?? 'N/A'}</strong></span>
                      <span>RV: <strong className="text-amber-300">{t.relativeVolume}x</strong></span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => onOpenAiAnalysis(stock.tradingCode)}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-cyan-950 hover:bg-cyan-900 text-cyan-300 border border-cyan-800 text-xs font-semibold transition"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>AI Thesis</span>
                  </button>
                  <button
                    onClick={() => onSelectStock(stock.tradingCode)}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium transition"
                  >
                    <span>Analyze Chart</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Sub-Score Bars */}
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 mt-4 text-xs font-mono">
                <div className="bg-slate-950/60 p-2 rounded border border-slate-800/80">
                  <div className="flex justify-between text-[11px] text-slate-400 font-sans mb-1">
                    <span>Trend:</span>
                    <strong className="text-white">{s.trendPriceStructure}/25</strong>
                  </div>
                  <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                    <div style={{ width: `${(s.trendPriceStructure / 25) * 100}%` }} className="bg-cyan-500 h-full"></div>
                  </div>
                </div>

                <div className="bg-slate-950/60 p-2 rounded border border-slate-800/80">
                  <div className="flex justify-between text-[11px] text-slate-400 font-sans mb-1">
                    <span>Momentum:</span>
                    <strong className="text-white">{s.momentum}/15</strong>
                  </div>
                  <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                    <div style={{ width: `${(s.momentum / 15) * 100}%` }} className="bg-cyan-500 h-full"></div>
                  </div>
                </div>

                <div className="bg-slate-950/60 p-2 rounded border border-slate-800/80">
                  <div className="flex justify-between text-[11px] text-slate-400 font-sans mb-1">
                    <span>Volume:</span>
                    <strong className="text-white">{s.volumeLiquidity}/15</strong>
                  </div>
                  <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                    <div style={{ width: `${(s.volumeLiquidity / 15) * 100}%` }} className="bg-cyan-500 h-full"></div>
                  </div>
                </div>

                <div className="bg-slate-950/60 p-2 rounded border border-slate-800/80">
                  <div className="flex justify-between text-[11px] text-slate-400 font-sans mb-1">
                    <span>S/R Pivot:</span>
                    <strong className="text-white">{s.supportResistanceBreakout}/10</strong>
                  </div>
                  <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                    <div style={{ width: `${(s.supportResistanceBreakout / 10) * 100}%` }} className="bg-cyan-500 h-full"></div>
                  </div>
                </div>

                <div className="bg-slate-950/60 p-2 rounded border border-slate-800/80">
                  <div className="flex justify-between text-[11px] text-slate-400 font-sans mb-1">
                    <span>Fund. Qlty:</span>
                    <strong className="text-emerald-400">{s.fundamentalQuality}/20</strong>
                  </div>
                  <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                    <div style={{ width: `${(s.fundamentalQuality / 20) * 100}%` }} className="bg-emerald-500 h-full"></div>
                  </div>
                </div>

                <div className="bg-slate-950/60 p-2 rounded border border-slate-800/80">
                  <div className="flex justify-between text-[11px] text-slate-400 font-sans mb-1">
                    <span>Valuation:</span>
                    <strong className="text-amber-400">{s.valuationDownsideRisk}/10</strong>
                  </div>
                  <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                    <div style={{ width: `${(s.valuationDownsideRisk / 10) * 100}%` }} className="bg-amber-500 h-full"></div>
                  </div>
                </div>

                <div className="bg-slate-950/60 p-2 rounded border border-slate-800/80">
                  <div className="flex justify-between text-[11px] text-slate-400 font-sans mb-1">
                    <span>Data Audit:</span>
                    <strong className="text-purple-400">{s.disclosureDataQuality}/5</strong>
                  </div>
                  <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                    <div style={{ width: `${(s.disclosureDataQuality / 5) * 100}%` }} className="bg-purple-500 h-full"></div>
                  </div>
                </div>
              </div>

              {/* Reasons & Risk Flags */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4 pt-3 border-t border-slate-800 text-xs">
                {/* Supporting Factors */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-emerald-400 uppercase tracking-wider flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Supporting Algorithmic Factors
                  </span>
                  <ul className="space-y-1 text-slate-300">
                    {s.reasons.slice(0, 3).map((r, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="text-emerald-500 mt-0.5">•</span>
                        <span>{r}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Risk Flags */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-rose-400 uppercase tracking-wider flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" /> Risk Flags & Invalidation Triggers
                  </span>
                  {s.riskFlags.length === 0 ? (
                    <p className="text-slate-400 italic">No critical risk flags triggered for this equity.</p>
                  ) : (
                    <ul className="space-y-1 text-slate-300">
                      {s.riskFlags.slice(0, 3).map((rf, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <span className="text-rose-500 mt-0.5">•</span>
                          <span>{rf}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
