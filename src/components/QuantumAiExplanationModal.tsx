import React, { useState, useEffect } from 'react';
import {
  X,
  Sparkles,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  Target,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Copy,
  Check,
  Code,
  FileText,
  Activity,
  Layers,
} from 'lucide-react';

export interface Module9GroundedAnalysis {
  ticker: string;
  analysis_date: string;
  data_timestamp: string;
  market_status: string;
  data_source: string;
  data_quality: string;
  latest_verified_price: number;
  RSI: number | null;
  MACD: number | null;
  signal_line: number | null;
  histogram: number | null;
  RVOL: number;
  OBV_trend: string;
  EMA20: number | null;
  EMA50: number | null;
  ATR14: number | null;
  breakout_level: number;
  breakout_status: string;
  bullish_score: number;
  bull_trap_risk_score: number;
  score_explanation: string;
  trade_eligibility: string;
  suggested_entry_zone: { min: number; max: number };
  stop_loss: number;
  target_1: number;
  target_2: number;
  risk_reward_ratio: number;
  historical_win_rate_if_validated: number | null;
  historical_sample_size: number;
  expected_holding_period: string;
  forecast_scenarios: {
    bullish_scenario: string;
    base_scenario: string;
    invalidation_scenario: string;
  };
  warnings: string[];
}

interface QuantumAiExplanationModalProps {
  ticker: string;
  horizon?: 5 | 7 | 10 | 15;
  onClose: () => void;
}

export const QuantumAiExplanationModal: React.FC<QuantumAiExplanationModalProps> = ({
  ticker,
  horizon = 7,
  onClose,
}) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<Module9GroundedAnalysis | null>(null);
  const [isAiGenerated, setIsAiGenerated] = useState(false);
  const [showJsonRaw, setShowJsonRaw] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    setError(null);

    fetch('/api/ai/quantum-explain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ticker, horizon }),
    })
      .then((res) => res.json())
      .then((json) => {
        if (!isMounted) return;
        if (json.success && json.data) {
          setData(json.data);
          setIsAiGenerated(Boolean(json.aiGenerated));
        } else {
          setError(json.message || 'Failed to generate grounded analysis');
        }
      })
      .catch((err) => {
        if (!isMounted) return;
        setError(err instanceof Error ? err.message : 'Network error fetching explanation');
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [ticker, horizon]);

  const handleCopyJson = () => {
    if (!data) return;
    navigator.clipboard.writeText(JSON.stringify(data, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-150">
      <div className="relative w-full max-w-4xl bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-slate-900 via-indigo-950/40 to-slate-900 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="p-2.5 rounded-xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
              <Sparkles className="w-5 h-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-black text-white text-lg tracking-tight">{ticker}</h3>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-950 text-cyan-300 border border-cyan-800">
                  MODULE 9 GROUNDED AI
                </span>
                {isAiGenerated ? (
                  <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                    Gemini 3.8 Flash Synthesized
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/40">
                    Deterministic Engine Grounded
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Strict quantitative verification with zero hallucinated prices, volumes, or probabilities
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowJsonRaw(!showJsonRaw)}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-semibold flex items-center gap-1.5 transition"
              title="Toggle Module 9 JSON Schema"
            >
              {showJsonRaw ? <FileText className="w-3.5 h-3.5" /> : <Code className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{showJsonRaw ? 'Visual View' : 'JSON Schema'}</span>
            </button>
            <button
              onClick={handleCopyJson}
              disabled={!data}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-semibold flex items-center gap-1.5 transition disabled:opacity-50"
              title="Copy JSON Payload"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{copied ? 'Copied' : 'Copy'}</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {loading ? (
            <div className="py-16 text-center space-y-3">
              <div className="w-8 h-8 mx-auto border-2 border-cyan-500 border-t-transparent rounded-full animate-spin" />
              <p className="text-sm text-slate-300 font-medium">
                Evaluating {ticker} technical indicators and trade parameters...
              </p>
              <p className="text-xs text-slate-500">
                Grounding against 20-day resistance, Wilder&apos;s RSI, MACD histogram, and bull-trap matrix
              </p>
            </div>
          ) : error ? (
            <div className="py-12 text-center space-y-3 bg-rose-950/20 border border-rose-800/40 rounded-xl p-6">
              <AlertTriangle className="w-8 h-8 text-rose-400 mx-auto" />
              <p className="text-sm font-semibold text-rose-300">{error}</p>
              <p className="text-xs text-slate-400">Ensure the stock has sufficient historical bars in the DSE database.</p>
            </div>
          ) : data ? (
            showJsonRaw ? (
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 overflow-x-auto font-mono text-xs text-cyan-300 leading-relaxed max-h-[60vh]">
                <pre>{JSON.stringify(data, null, 2)}</pre>
              </div>
            ) : (
              <div className="space-y-5">
                {/* Meta Banner */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800/80">
                    <span className="text-[10px] text-slate-400 block">Analysis Date</span>
                    <strong className="text-white font-mono">{data.analysis_date}</strong>
                  </div>
                  <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800/80">
                    <span className="text-[10px] text-slate-400 block">Market Status</span>
                    <strong className="text-emerald-400 font-mono uppercase">{data.market_status}</strong>
                  </div>
                  <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800/80">
                    <span className="text-[10px] text-slate-400 block">Data Quality</span>
                    <strong className="text-cyan-300 font-mono">{data.data_quality} ({data.historical_sample_size} bars)</strong>
                  </div>
                  <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800/80">
                    <span className="text-[10px] text-slate-400 block">Latest Verified Price</span>
                    <strong className="text-white font-mono text-sm">৳{data.latest_verified_price.toFixed(2)}</strong>
                  </div>
                </div>

                {/* Quantitative Score & Bull Trap Risk */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-slate-950/70 p-4 rounded-xl border border-slate-800 flex items-center justify-between">
                    <div>
                      <span className="text-xs text-slate-400 font-medium block">100-Point Bullish Score</span>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="text-3xl font-black text-white">{data.bullish_score}</span>
                        <span className="text-xs text-slate-400">/ 100</span>
                      </div>
                      <p className="text-xs text-slate-300 mt-2 leading-relaxed">{data.score_explanation}</p>
                    </div>
                    <div className={`w-14 h-14 rounded-2xl flex items-center justify-center font-bold text-lg border ${
                      data.bullish_score >= 85
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                        : data.bullish_score >= 75
                        ? 'bg-teal-500/20 text-teal-300 border-teal-500/40'
                        : data.bullish_score >= 60
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                        : 'bg-slate-800 text-slate-400 border-slate-700'
                    }`}>
                      {data.bullish_score}
                    </div>
                  </div>

                  <div className="bg-slate-950/70 p-4 rounded-xl border border-slate-800 flex items-center justify-between">
                    <div>
                      <span className="text-xs text-slate-400 font-medium block">Bull-Trap Risk Assessment</span>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="text-3xl font-black text-white">{data.bull_trap_risk_score}</span>
                        <span className="text-xs text-slate-400">/ 100 Risk Index</span>
                      </div>
                      <span className={`inline-block mt-2 px-2.5 py-0.5 rounded text-[11px] font-bold border ${
                        data.bull_trap_risk_score >= 75
                          ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                          : data.bull_trap_risk_score >= 50
                          ? 'bg-orange-500/20 text-orange-300 border-orange-500/40'
                          : data.bull_trap_risk_score >= 25
                          ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                          : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                      }`}>
                        {data.bull_trap_risk_score >= 75
                          ? 'EXTREME DANGER'
                          : data.bull_trap_risk_score >= 50
                          ? 'HIGH RISK (BLOCKED)'
                          : data.bull_trap_risk_score >= 25
                          ? 'MODERATE CAUTION'
                          : 'LOW RISK'}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                      {data.bull_trap_risk_score >= 50 ? (
                        <ShieldAlert className="w-8 h-8 text-rose-400" />
                      ) : (
                        <ShieldCheck className="w-8 h-8 text-emerald-400" />
                      )}
                    </div>
                  </div>
                </div>

                {/* Trade Plan Box */}
                <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 p-4 sm:p-5 rounded-xl border border-slate-800 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                    <div className="flex items-center gap-2">
                      <Target className="w-4 h-4 text-cyan-400" />
                      <h4 className="font-bold text-white text-sm">
                        Verified Trade Plan ({data.expected_holding_period})
                      </h4>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                      data.trade_eligibility === 'QUALIFIED'
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                        : 'bg-slate-800 text-slate-400 border-slate-700'
                    }`}>
                      {data.trade_eligibility === 'QUALIFIED' ? 'QUALIFIED SWING TRADE' : 'NO QUALIFIED TRADE TODAY'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="bg-slate-900/90 p-3 rounded-lg border border-slate-800">
                      <span className="text-[10px] text-slate-400 font-semibold uppercase">Suggested Entry Zone</span>
                      <div className="text-white font-mono font-bold text-sm mt-0.5">
                        ৳{data.suggested_entry_zone.min.toFixed(2)} – ৳{data.suggested_entry_zone.max.toFixed(2)}
                      </div>
                    </div>
                    <div className="bg-slate-900/90 p-3 rounded-lg border border-slate-800">
                      <span className="text-[10px] text-slate-400 font-semibold uppercase">Stop-Loss (ATR Protected)</span>
                      <div className="text-rose-400 font-mono font-bold text-sm mt-0.5">
                        ৳{data.stop_loss.toFixed(2)}
                      </div>
                    </div>
                    <div className="bg-slate-900/90 p-3 rounded-lg border border-slate-800">
                      <span className="text-[10px] text-slate-400 font-semibold uppercase">Target 1 (Conservative)</span>
                      <div className="text-emerald-400 font-mono font-bold text-sm mt-0.5">
                        ৳{data.target_1.toFixed(2)}
                      </div>
                    </div>
                    <div className="bg-slate-900/90 p-3 rounded-lg border border-slate-800">
                      <span className="text-[10px] text-slate-400 font-semibold uppercase">Target 2 (Extended)</span>
                      <div className="text-teal-300 font-mono font-bold text-sm mt-0.5">
                        ৳{data.target_2.toFixed(2)}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300 pt-1">
                    <div>
                      Risk/Reward Ratio: <strong className="text-white font-mono">{data.risk_reward_ratio >= 2 ? `1:${data.risk_reward_ratio}` : `${data.risk_reward_ratio}`}</strong>
                      {data.risk_reward_ratio >= 2 && <span className="text-emerald-400 ml-1 font-semibold">(Meets 1:2 Minimum Rule)</span>}
                    </div>
                    <div>
                      Breakout Level: <strong className="text-cyan-300 font-mono">৳{data.breakout_level.toFixed(2)}</strong> ({data.breakout_status})
                    </div>
                  </div>
                </div>

                {/* Technical Indicators Strip */}
                <div className="bg-slate-950/60 p-3.5 rounded-xl border border-slate-800/80">
                  <div className="text-xs font-semibold text-slate-400 mb-2">Deterministic Technical Metrics</div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2 text-xs font-mono">
                    <div className="bg-slate-900/80 p-2 rounded border border-slate-800">
                      <span className="text-[10px] text-slate-400 block font-sans">RSI(14)</span>
                      <span className="text-white font-bold">{data.RSI !== null ? data.RSI.toFixed(1) : 'N/A'}</span>
                    </div>
                    <div className="bg-slate-900/80 p-2 rounded border border-slate-800">
                      <span className="text-[10px] text-slate-400 block font-sans">MACD Hist</span>
                      <span className={`font-bold ${data.histogram && data.histogram > 0 ? 'text-emerald-400' : 'text-slate-400'}`}>
                        {data.histogram !== null ? data.histogram.toFixed(2) : 'N/A'}
                      </span>
                    </div>
                    <div className="bg-slate-900/80 p-2 rounded border border-slate-800">
                      <span className="text-[10px] text-slate-400 block font-sans">RVOL</span>
                      <span className="text-cyan-300 font-bold">{data.RVOL.toFixed(2)}x</span>
                    </div>
                    <div className="bg-slate-900/80 p-2 rounded border border-slate-800">
                      <span className="text-[10px] text-slate-400 block font-sans">OBV Trend</span>
                      <span className={`font-bold ${data.OBV_trend === 'RISING' ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {data.OBV_trend}
                      </span>
                    </div>
                    <div className="bg-slate-900/80 p-2 rounded border border-slate-800">
                      <span className="text-[10px] text-slate-400 block font-sans">20 EMA</span>
                      <span className="text-white">{data.EMA20 !== null ? `৳${data.EMA20.toFixed(2)}` : 'N/A'}</span>
                    </div>
                    <div className="bg-slate-900/80 p-2 rounded border border-slate-800">
                      <span className="text-[10px] text-slate-400 block font-sans">ATR(14)</span>
                      <span className="text-amber-400">{data.ATR14 !== null ? `৳${data.ATR14.toFixed(2)}` : 'N/A'}</span>
                    </div>
                  </div>
                </div>

                {/* 3 Forecast Scenarios (Module 9 Requirement) */}
                <div className="space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Forward 3-Path Technical Scenarios
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                    <div className="bg-emerald-950/20 border border-emerald-900/40 p-3 rounded-xl space-y-1">
                      <div className="flex items-center gap-1.5 font-bold text-emerald-400">
                        <TrendingUp className="w-3.5 h-3.5" />
                        <span>Bullish Continuation</span>
                      </div>
                      <p className="text-slate-300 leading-relaxed text-[11px]">
                        {data.forecast_scenarios.bullish_scenario}
                      </p>
                    </div>

                    <div className="bg-slate-950/60 border border-slate-800 p-3 rounded-xl space-y-1">
                      <div className="flex items-center gap-1.5 font-bold text-cyan-300">
                        <Activity className="w-3.5 h-3.5" />
                        <span>Base Consolidation</span>
                      </div>
                      <p className="text-slate-300 leading-relaxed text-[11px]">
                        {data.forecast_scenarios.base_scenario}
                      </p>
                    </div>

                    <div className="bg-rose-950/20 border border-rose-900/40 p-3 rounded-xl space-y-1">
                      <div className="flex items-center gap-1.5 font-bold text-rose-400">
                        <ShieldAlert className="w-3.5 h-3.5" />
                        <span>Invalidation Condition</span>
                      </div>
                      <p className="text-slate-300 leading-relaxed text-[11px]">
                        {data.forecast_scenarios.invalidation_scenario}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Itemized Warnings */}
                {data.warnings && data.warnings.length > 0 && (
                  <div className="bg-slate-950/70 border border-slate-800 p-3.5 rounded-xl space-y-1.5">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-amber-400">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Itemized Technical & Risk Warnings</span>
                    </div>
                    <ul className="list-disc list-inside space-y-1 text-[11px] text-slate-300">
                      {data.warnings.map((w, idx) => (
                        <li key={idx} className="leading-relaxed">{w}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )
          ) : null}
        </div>

        {/* Footer */}
        <div className="p-3 sm:p-4 bg-slate-900/90 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <span>Operating budget target: $0/month • Zero invented prices or probabilities</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
