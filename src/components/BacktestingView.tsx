import React, { useState, useMemo } from 'react';
import {
  History,
  TrendingUp,
  Sliders,
  Play,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { DseCompanyData } from '../types/dse.js';
import { BacktestOptions, runHistoricalBacktest } from '../utils/backtest.js';

interface BacktestingViewProps {
  companies: DseCompanyData[];
  onOpenUpload: () => void;
}

export const BacktestingView: React.FC<BacktestingViewProps> = ({
  companies,
  onOpenUpload,
}) => {
  const [brokerageFeePct, setBrokerageFeePct] = useState<number>(0.4);
  const [slippagePct, setSlippagePct] = useState<number>(0.2);
  const [target1Pct, setTarget1Pct] = useState<number>(5.0);
  const [target2Pct, setTarget2Pct] = useState<number>(10.0);
  const [maxHoldingSessions, setMaxHoldingSessions] = useState<number>(10);
  const [minRsi, setMinRsi] = useState<number>(45);
  const [maxRsi, setMaxRsi] = useState<number>(70);

  const backtestResult = useMemo(() => {
    return runHistoricalBacktest(companies, {
      brokerageFeePct,
      slippagePct,
      target1Pct,
      target2Pct,
      maxHoldingSessions,
      minRsi,
      maxRsi,
    });
  }, [companies, brokerageFeePct, slippagePct, target1Pct, target2Pct, maxHoldingSessions, minRsi, maxRsi]);

  return (
    <div className="space-y-6">
      {/* Configuration & Controls Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <History className="w-5 h-5 text-cyan-400" />
              <h2 className="text-base font-bold text-white">
                Historical Strategy Backtesting Engine (7–10 Sessions Holding)
              </h2>
            </div>
            <p className="text-xs text-slate-400 mt-1 max-w-3xl">
              Legacy SMA/RSI/volume strategy, separate from the Master Scanner. Research on structurally valid, non-synthetic historical observations. Models next-session entry, conservative stop-first exits, gap stops, and fees/slippage per side. Actual fills and data provenance are not independently verified.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onOpenUpload}
              className="px-3 py-1.5 rounded-lg bg-cyan-950 hover:bg-cyan-900 text-cyan-300 border border-cyan-800 text-xs font-semibold transition"
            >
              Upload Additional History
            </button>
          </div>
        </div>

        {/* Parameter Sliders & Inputs */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-3 border-t border-slate-800 text-xs font-mono">
          <div className="bg-slate-950 p-2.5 rounded border border-slate-800">
            <label className="text-[10px] text-slate-400 uppercase font-sans block mb-1">Target 1 Upside %</label>
            <input
              type="number"
              step="0.5"
              value={target1Pct}
              onChange={(e) => setTarget1Pct(Number(e.target.value) || 5.0)}
              className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white"
            />
          </div>

          <div className="bg-slate-950 p-2.5 rounded border border-slate-800">
            <label className="text-[10px] text-slate-400 uppercase font-sans block mb-1">Target 2 Upside %</label>
            <input
              type="number"
              step="0.5"
              value={target2Pct}
              onChange={(e) => setTarget2Pct(Number(e.target.value) || 10.0)}
              className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white"
            />
          </div>

          <div className="bg-slate-950 p-2.5 rounded border border-slate-800">
            <label className="text-[10px] text-slate-400 uppercase font-sans block mb-1">Max Holding Days</label>
            <input
              type="number"
              min="3"
              max="20"
              value={maxHoldingSessions}
              onChange={(e) => setMaxHoldingSessions(Number(e.target.value) || 10)}
              className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white"
            />
          </div>

          <div className="bg-slate-950 p-2.5 rounded border border-slate-800">
            <label className="text-[10px] text-slate-400 uppercase font-sans block mb-1">Brokerage Fee % / side</label>
            <input
              type="number"
              step="0.1"
              value={brokerageFeePct}
              onChange={(e) => setBrokerageFeePct(Number(e.target.value))}
              className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white"
            />
          </div>

          <div className="bg-slate-950 p-2.5 rounded border border-slate-800">
            <label className="text-[10px] text-slate-400 uppercase font-sans block mb-1">Slippage % / side</label>
            <input
              type="number"
              step="0.1"
              value={slippagePct}
              onChange={(e) => setSlippagePct(Number(e.target.value))}
              className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white"
            />
          </div>

          <div className="bg-slate-950 p-2.5 rounded border border-slate-800">
            <label className="text-[10px] text-slate-400 uppercase font-sans block mb-1">RSI Thresholds</label>
            <div className="flex items-center gap-1">
              <input
                type="number"
                value={minRsi}
                onChange={(e) => setMinRsi(Number(e.target.value) || 45)}
                className="w-1/2 bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-white"
                placeholder="Min"
              />
              <span className="text-slate-500">-</span>
              <input
                type="number"
                value={maxRsi}
                onChange={(e) => setMaxRsi(Number(e.target.value) || 70)}
                className="w-1/2 bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-white"
                placeholder="Max"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Quantitative Performance Metrics Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 font-mono">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-[11px] text-slate-400 uppercase font-sans block mb-1">Total Signals</span>
          <span className="text-2xl font-bold text-white block">{backtestResult.totalTrades}</span>
          <span className="text-[10px] text-slate-400 font-sans">
            {backtestResult.winningTrades}W / {backtestResult.losingTrades}L
          </span>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-[11px] text-slate-400 uppercase font-sans block mb-1">Win Rate %</span>
          <span className={`text-2xl font-bold block ${backtestResult.winRatePct >= 50 ? 'text-emerald-400' : 'text-amber-400'}`}>
            {backtestResult.winRatePct}%
          </span>
          <span className="text-[10px] text-slate-400 font-sans">Net after fees</span>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-[11px] text-slate-400 uppercase font-sans block mb-1">+{target1Pct}% Hit Rate (T1)</span>
          <span className="text-2xl font-bold text-cyan-300 block">{backtestResult.target1HitRatePct}%</span>
          <span className="text-[10px] text-slate-400 font-sans">Within {maxHoldingSessions} observations</span>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-[11px] text-slate-400 uppercase font-sans block mb-1">+{target2Pct}% Hit Rate (T2)</span>
          <span className="text-2xl font-bold text-teal-300 block">{backtestResult.target2HitRatePct}%</span>
          <span className="text-[10px] text-slate-400 font-sans">T2 before exit</span>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-[11px] text-slate-400 uppercase font-sans block mb-1">Profit Factor</span>
          <span className="text-2xl font-bold text-amber-300 block">{backtestResult.profitFactor}</span>
          <span className="text-[10px] text-slate-400 font-sans">Winning / losing net returns (equal trade size)</span>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-[11px] text-slate-400 uppercase font-sans block mb-1">Realized single-slot drawdown</span>
          <span className="text-2xl font-bold text-rose-400 block">{backtestResult.drawdownSampleTrades?'-'+backtestResult.maxDrawdownPct+'%':'N/A'}</span>
          <span className="text-[10px] text-slate-400 font-sans">{backtestResult.drawdownSampleTrades??0} non-overlapping trades; not mark-to-market</span>
        </div>
      </div>

      {/* Sector Breakdown and Trade Log Split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sector Performance Table */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
            <span>Backtest Results by DSE Sector</span>
          </h3>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2 px-2 font-sans">Sector</th>
                  <th className="py-2 px-2">Trades</th>
                  <th className="py-2 px-2">Win %</th>
                  <th className="py-2 px-2">Avg Return</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {backtestResult.sectorBreakdown.map((sec) => (
                  <tr key={sec.sector} className="hover:bg-slate-800/50">
                    <td className="py-2 px-2 text-slate-300 font-sans">{sec.sector}</td>
                    <td className="py-2 px-2 text-white">{sec.tradesCount}</td>
                    <td className={`py-2 px-2 font-bold ${sec.winRatePct >= 50 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {sec.winRatePct}%
                    </td>
                    <td className={`py-2 px-2 ${sec.avgReturnPct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {sec.avgReturnPct > 0 ? '+' : ''}{sec.avgReturnPct}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Detailed Trade History Log */}
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-white">Historical Trade Log (Sample Window)</h3>
            <span className="text-xs text-slate-400 font-mono">
              Avg Win: <strong className="text-emerald-400">+{backtestResult.avgWinningReturnPct}%</strong> | Avg Loss: <strong className="text-rose-400">-{backtestResult.avgLosingReturnPct}%</strong>
            </span>
          </div>

          <div className="overflow-x-auto max-h-96">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-slate-950 text-slate-400 sticky top-0 border-b border-slate-800">
                <tr>
                  <th className="py-2 px-3">Ticker</th>
                  <th className="py-2 px-3">Entry</th>
                  <th className="py-2 px-3">Price</th>
                  <th className="py-2 px-3">Exit</th>
                  <th className="py-2 px-3">Price</th>
                  <th className="py-2 px-2">Days</th>
                  <th className="py-2 px-3">Net Return</th>
                  <th className="py-2 px-3">Exit Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {backtestResult.trades.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-6 text-center text-slate-500 font-sans">
                      No trades triggered with the selected RSI / volume criteria in the current dataset.
                    </td>
                  </tr>
                ) : (
                  backtestResult.trades.slice(0, 30).map((t, idx) => (
                    <tr key={idx} className="hover:bg-slate-800/40">
                      <td className="py-2 px-3 font-bold text-white font-sans">{t.tradingCode}</td>
                      <td className="py-2 px-3 text-slate-400">{t.entryDate}</td>
                      <td className="py-2 px-3 text-slate-200">BDT {t.entryPrice}</td>
                      <td className="py-2 px-3 text-slate-400">{t.exitDate}</td>
                      <td className="py-2 px-3 text-slate-200">BDT {t.exitPrice}</td>
                      <td className="py-2 px-2 text-slate-300">{t.holdingDays}d</td>
                      <td className={`py-2 px-3 font-bold ${t.netReturnPct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {t.netReturnPct > 0 ? '+' : ''}{t.netReturnPct}%
                      </td>
                      <td className="py-2 px-3 font-sans">
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          t.exitReason === 'TARGET_1' || t.exitReason === 'TARGET_2' ? 'bg-emerald-950 text-emerald-300 border border-emerald-800' : t.exitReason === 'STOP_LOSS' ? 'bg-rose-950 text-rose-300 border border-rose-800' : 'bg-slate-800 text-slate-400'
                        }`}>
                          {t.exitReason.replace(/_/g, ' ')}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
