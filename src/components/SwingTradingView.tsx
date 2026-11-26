import React, { useState } from 'react';
import {
  TrendingUp,
  Target,
  ShieldAlert,
  ShieldCheck,
  Calculator,
  AlertCircle,
  HelpCircle,
  Sparkles,
  ChevronRight,
} from 'lucide-react';
import { DseCompanyData } from '../types/dse.js';
import { generateSwingSetup } from '../utils/tradingEngine.js';

interface SwingTradingViewProps {
  companies: DseCompanyData[];
  onSelectStock: (code: string) => void;
  onOpenAiAnalysis: (code: string) => void;
}

export const SwingTradingView: React.FC<SwingTradingViewProps> = ({
  companies,
  onSelectStock,
  onOpenAiAnalysis,
}) => {
  // Sizing Calculator State
  const [capitalBdt, setCapitalBdt] = useState<number>(200_000);
  const [riskPct, setRiskPct] = useState<number>(2.0);
  const [feeRatePct, setFeeRatePct] = useState<number>(0.4);
  const [minRewardRisk, setMinRewardRisk] = useState<number>(1.2);

  // Filter qualified swing setups
  const setupsWithSizing = companies.map((c) => {
    const customSetup = generateSwingSetup(
      c.tradingCode,
      c.companyName,
      c.technicals,
      c.fundamentals,
      c.score,
      c.ohlcvHistory,
      {
        totalCapitalBdt: capitalBdt,
        maxRiskPerTradePct: riskPct,
        brokerageFeeRatePct: feeRatePct,
        minNetRewardRisk: minRewardRisk,
      }
    );
    return {
      company: c,
      setup: customSetup,
    };
  });

  const qualifiedSetups = setupsWithSizing
    .filter((s) => s.setup.qualified)
    .sort((a, b) => b.company.score.totalScore - a.company.score.totalScore);

  const unqualifiedSetups = setupsWithSizing.filter((s) => !s.setup.qualified);

  return (
    <div className="space-y-6">
      {/* Overview & Objective Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Target className="w-5 h-5 text-cyan-400" />
              <h2 className="text-base font-bold text-white">
                DSE Swing Trading Opportunities (7–10 Trading Sessions Holding)
              </h2>
            </div>
            <p className="text-xs text-slate-400 mt-1 max-w-3xl">
              Engine scans available DSE equities for disciplined multi-day setups with Target 1 (+5%) and Target 2 (+10% or key resistance). All setups require structural support, risk/reward &ge; 1.4:1 net of estimated DSE brokerage fees (~0.4%), and Category A classification.
            </p>
          </div>

          <div className="flex items-center gap-2 font-mono text-xs">
            <span className="px-3 py-1.5 rounded-lg bg-emerald-950 text-emerald-300 border border-emerald-800 font-bold">
              {qualifiedSetups.length} Qualified Candidates
            </span>
          </div>
        </div>

        {/* Capital & Position Risk Budget Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-800 bg-slate-950/70 p-3 rounded-lg border border-slate-800/80">
          <div>
            <label className="text-[11px] font-semibold text-slate-400 uppercase block mb-1">
              Available Trading Capital (BDT)
            </label>
            <input
              type="number"
              min="10000"
              step="10000"
              value={capitalBdt}
              onChange={(e) => setCapitalBdt(Number(e.target.value) || 10000)}
              className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded text-xs text-white font-mono focus:outline-none focus:border-cyan-500"
            />
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-400 uppercase block mb-1">
              Max Risk Per Trade (%)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min="0.5"
                max="5.0"
                step="0.5"
                value={riskPct}
                onChange={(e) => setRiskPct(Number(e.target.value) || 1.0)}
                className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded text-xs text-white font-mono focus:outline-none focus:border-cyan-500"
              />
              <span className="text-xs font-mono text-slate-400">
                (BDT {(capitalBdt * (riskPct / 100)).toLocaleString()})
              </span>
            </div>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-400 uppercase block mb-1">
              Brokerage Fee (%)
            </label>
            <input
              type="number"
              min="0.2"
              max="1.0"
              step="0.1"
              value={feeRatePct}
              onChange={(e) => setFeeRatePct(Number(e.target.value) || 0.4)}
              className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded text-xs text-white font-mono focus:outline-none focus:border-cyan-500"
            />
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-400 uppercase block mb-1">
              Min Net R:R Hurdle
            </label>
            <input
              type="number"
              min="1.0"
              max="3.0"
              step="0.1"
              value={minRewardRisk}
              onChange={(e) => setMinRewardRisk(Number(e.target.value) || 1.0)}
              className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded text-xs text-white font-mono focus:outline-none focus:border-cyan-500"
            />
          </div>
        </div>
      </div>

      {/* Qualified Candidates Section */}
      {qualifiedSetups.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-amber-400 mx-auto" />
          <h3 className="text-base font-bold text-white">NO QUALIFIED TRADE</h3>
          <p className="text-xs text-slate-400 max-w-lg mx-auto">
            Currently no DSE stock satisfies all qualification rules (Reward/Risk &ge; 1.4:1 net of fees, Category A rating, Score &ge; 60, and structural support buffer). The system never forces low-probability trades.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {qualifiedSetups.map(({ company, setup }) => (
            <div
              key={setup.tradingCode}
              className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-sm hover:border-slate-700 transition space-y-4"
            >
              {/* Card Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                <div className="flex items-center gap-3">
                  <div className="bg-emerald-950/80 border border-emerald-800 px-3 py-1.5 rounded-lg text-emerald-400 font-bold font-mono text-xs flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" />
                    <span>QUALIFIED SWING SETUP</span>
                  </div>
                  <div>
                    <h3
                      onClick={() => onSelectStock(setup.tradingCode)}
                      className="text-base font-bold text-white hover:text-cyan-400 cursor-pointer transition flex items-center gap-2"
                    >
                      <span>{setup.tradingCode}</span>
                      <span className="text-xs font-normal text-slate-400">({setup.companyName})</span>
                    </h3>
                    <div className="text-xs text-slate-400 font-mono flex items-center gap-3 mt-0.5">
                      <span>Verified Price: <strong className="text-white">BDT {setup.currentPrice}</strong></span>
                      <span>Score: <strong className="text-cyan-300">{setup.score}/100</strong></span>
                      <span>Holding: <strong className="text-slate-200">{setup.holdingPeriodDays}</strong></span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => onOpenAiAnalysis(setup.tradingCode)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-950 hover:bg-cyan-900 text-cyan-300 border border-cyan-800 text-xs font-semibold transition"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>AI Thesis</span>
                  </button>
                  <button
                    onClick={() => onSelectStock(setup.tradingCode)}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium transition"
                  >
                    <span>Inspect Chart</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Targets, Entry & Stop-Loss Level Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs font-mono">
                {/* Entry Zone */}
                <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
                  <span className="text-[10px] text-slate-400 uppercase font-sans block mb-1">Buy Entry Zone</span>
                  <strong className="text-white text-sm block">BDT {setup.entryZoneMin} - {setup.entryZoneMax}</strong>
                  <span className="text-[10px] text-slate-500 font-sans">Trigger: &gt; {setup.breakoutTrigger}</span>
                </div>

                {/* Target 1 */}
                <div className="bg-emerald-950/30 p-3 rounded-lg border border-emerald-800/80">
                  <div className="flex justify-between items-center text-[10px] text-emerald-400 font-sans uppercase mb-1">
                    <span>Target 1 (+5%)</span>
                    <span className="font-mono font-bold">+{setup.target1ReturnPct}%</span>
                  </div>
                  <strong className="text-emerald-300 text-sm block">BDT {setup.target1}</strong>
                  <span className="text-[10px] text-slate-400 font-sans">Gross R:R: {setup.rewardRiskRatioT1}:1</span>
                </div>

                {/* Target 2 */}
                <div className="bg-teal-950/30 p-3 rounded-lg border border-teal-800/80">
                  <div className="flex justify-between items-center text-[10px] text-teal-400 font-sans uppercase mb-1">
                    <span>Target 2 (+10%)</span>
                    <span className="font-mono font-bold">+{setup.target2ReturnPct}%</span>
                  </div>
                  <strong className="text-teal-300 text-sm block">BDT {setup.target2}</strong>
                  <span className="text-[10px] text-slate-400 font-sans">Gross R:R: {setup.rewardRiskRatioT2}:1</span>
                </div>

                {/* Stop-Loss */}
                <div className="bg-rose-950/30 p-3 rounded-lg border border-rose-800/80">
                  <div className="flex justify-between items-center text-[10px] text-rose-400 font-sans uppercase mb-1">
                    <span>Stop-Loss</span>
                    <span className="font-mono font-bold">-{setup.stopLossPct}%</span>
                  </div>
                  <strong className="text-rose-300 text-sm block">BDT {setup.stopLoss}</strong>
                  <span className="text-[10px] text-slate-400 font-sans">Support: BDT {setup.support}</span>
                </div>

                {/* Net Reward/Risk */}
                <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
                  <span className="text-[10px] text-slate-400 uppercase font-sans block mb-1">Net R:R Ratio</span>
                  <strong className="text-cyan-300 text-sm block">{setup.netRewardRiskRatio} : 1</strong>
                  <span className="text-[10px] text-slate-500 font-sans">After {feeRatePct}% Fee</span>
                </div>

                {/* Sizing Recommendation */}
                <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
                  <span className="text-[10px] text-slate-400 uppercase font-sans block mb-1">Suggested Size</span>
                  <strong className="text-amber-300 text-sm block">{(setup.suggestedPositionShares ?? 0).toLocaleString()} Shares</strong>
                  <span className="text-[10px] text-slate-500 font-sans">Val: BDT {(setup.suggestedPositionValue ?? 0).toLocaleString()}</span>
                </div>
              </div>

              {/* Conditions & Invalidation Rules */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs pt-2">
                <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800/80">
                  <span className="font-semibold text-rose-400 uppercase text-[11px] block mb-1">
                    Setup Invalidation Rules
                  </span>
                  <ul className="space-y-1 text-slate-300 list-disc list-inside">
                    {setup.invalidationConditions.map((cond, i) => (
                      <li key={i}>{cond}</li>
                    ))}
                  </ul>
                </div>

                <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800/80">
                  <span className="font-semibold text-amber-400 uppercase text-[11px] block mb-1">
                    Primary Downside & Liquidity Risks
                  </span>
                  <ul className="space-y-1 text-slate-300 list-disc list-inside">
                    {setup.downsideRisks.map((risk, i) => (
                      <li key={i}>{risk}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Disqualified or Watchlist Table Section */}
      {unqualifiedSetups.length > 0 && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-300">
              Unqualified Equities / Watchlist ({unqualifiedSetups.length} Stocks)
            </h3>
            <span className="text-xs text-slate-500 font-mono">Disqualified from Active Swing Entry</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2.5 px-3">Ticker</th>
                  <th className="py-2.5 px-3">Price</th>
                  <th className="py-2.5 px-3">Score</th>
                  <th className="py-2.5 px-3">Cat</th>
                  <th className="py-2.5 px-3">Net R:R</th>
                  <th className="py-2.5 px-3 font-sans">Primary Disqualification Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {unqualifiedSetups.map(({ company, setup }) => (
                  <tr key={setup.tradingCode} className="hover:bg-slate-800/40 text-slate-400">
                    <td className="py-2 px-3 font-bold text-slate-300 font-sans">{setup.tradingCode}</td>
                    <td className="py-2 px-3">BDT {setup.currentPrice}</td>
                    <td className="py-2 px-3">{setup.score}/100</td>
                    <td className="py-2 px-3">{company.category}</td>
                    <td className="py-2 px-3">{setup.netRewardRiskRatio}:1</td>
                    <td className="py-2 px-3 font-sans text-rose-400/90">
                      {company.category === 'Z'
                        ? 'Disqualified: Category Z listing status'
                        : setup.netRewardRiskRatio < 1.4
                        ? `Poor Reward/Risk ratio (${setup.netRewardRiskRatio}:1 < 1.4 target)`
                        : setup.score < 60
                        ? `Insufficient algorithmic score (${setup.score} < 60)`
                        : 'Technical breakdown below support'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
