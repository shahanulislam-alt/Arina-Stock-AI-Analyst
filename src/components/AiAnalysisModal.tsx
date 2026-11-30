import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  X,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  ShieldAlert,
  BarChart2,
  Bot,
  Zap,
  Scale,
  Copy,
  Check,
  TrendingUp,
  Target,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { DseCompanyData } from '../types/dse.js';
import { AiCandlestickChart } from './AiCandlestickChart.js';
import { AiProvider, ChatGptStockAnalysisResponse, DualAiComparison } from '../types/aiProvider.js';

interface AiAnalysisModalProps {
  isOpen: boolean;
  onClose: () => void;
  tradingCode: string | null;
  companies: DseCompanyData[];
  initialProvider?: AiProvider;
}

export const AiAnalysisModal: React.FC<AiAnalysisModalProps> = ({
  isOpen,
  onClose,
  tradingCode,
  companies,
  initialProvider = 'chatgpt',
}) => {
  const [selectedProvider, setSelectedProvider] = useState<AiProvider>(initialProvider);
  const [loading, setLoading] = useState(false);
  const [geminiText, setGeminiText] = useState<string | null>(null);
  const [chatGptData, setChatGptData] = useState<ChatGptStockAnalysisResponse | null>(null);
  const [dualAiData, setDualAiData] = useState<DualAiComparison | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const stock = companies.find((c) => c.tradingCode === tradingCode);

  // Fetch Gemini analysis
  const fetchGeminiAnalysis = async (code: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/gemini/analyze-stock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tradingCode: code }),
      });
      const data = await res.json();
      if (!data.success) {
        setError(data.message || 'Failed to generate Gemini analysis.');
      } else if (data.analysisText) {
        setGeminiText(data.analysisText);
      } else if (data.analysis) {
        const synth = `### 1. Quantitative Thesis & Summary\n${data.analysis.summary}\n\n### 2. Catalysts & Structural Drivers\n${data.analysis.catalysts.map((c: string) => `• ${c}`).join('\n')}\n\n### 3. Downside & Liquidity Risks\n${data.analysis.risks.map((r: string) => `• ${r}`).join('\n')}\n\n### 4. Recommendation\n${data.analysis.recommendation}`;
        setGeminiText(synth);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Network failure contacting Gemini engine.');
    } finally {
      setLoading(false);
    }
  };

  // Fetch ChatGPT analysis
  const fetchChatGptAnalysis = async (code: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/chatgpt/analyze-stock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tradingCode: code }),
      });
      const data = await res.json();
      if (!data.success) {
        setError(data.message || 'Failed to generate ChatGPT analysis.');
      } else {
        setChatGptData(data);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Network failure contacting ChatGPT engine.');
    } finally {
      setLoading(false);
    }
  };

  // Fetch Dual-AI Comparison
  const fetchDualAiComparison = async (code: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/ai/compare-stock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tradingCode: code }),
      });
      const data = await res.json();
      if (!data.success || !data.comparison) {
        setError(data.message || 'Failed to generate Dual-AI comparison.');
      } else {
        setDualAiData(data.comparison);
        if (data.chatGptAnalysis) setChatGptData(data.chatGptAnalysis);
        if (data.geminiAnalysis?.text) setGeminiText(data.geminiAnalysis.text);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Network failure contacting Dual-AI engine.');
    } finally {
      setLoading(false);
    }
  };

  const handleFetchCurrent = (provider: any, code: string, force = false) => {
    if (provider === 'chatgpt') {
      fetchChatGptAnalysis(code);
    } else if (provider === 'gemini') {
      fetchGeminiAnalysis(code);
    } else {
      fetchDualAiComparison(code);
    }
  };

  useEffect(() => {
    if (isOpen && tradingCode) {
      setSelectedProvider(initialProvider);
      handleFetchCurrent(initialProvider, tradingCode);
    }
  }, [isOpen, tradingCode, initialProvider]);

  const handleProviderChange = (provider: AiProvider, force = false) => {
    setSelectedProvider(provider);
    if (!stock) return;
    if (provider === 'chatgpt' && (!chatGptData || force)) {
      fetchChatGptAnalysis(stock.tradingCode);
    } else if (provider === 'gemini' && (!geminiText || force)) {
      fetchGeminiAnalysis(stock.tradingCode);
    } else if (provider === 'dual_consensus' && (!dualAiData || force)) {
      fetchDualAiComparison(stock.tradingCode);
    }
  };

  const handleCopy = () => {
    let textToCopy = '';
    if (selectedProvider === 'chatgpt' && chatGptData) {
      textToCopy = chatGptData.analysisText;
    } else if (selectedProvider === 'gemini' && geminiText) {
      textToCopy = geminiText;
    } else if (selectedProvider === 'dual_consensus' && dualAiData) {
      textToCopy = `=== DSE DUAL-AI ANALYSIS: ${stock?.tradingCode} ===\nConsensus: ${dualAiData.consensusRating} (${dualAiData.consensusScore}% conviction)\nBlended Target: ৳${dualAiData.blendedTargetPrice} (+${dualAiData.blendedExpectedReturnPct}%)\nStop Loss: ৳${dualAiData.blendedStopLoss}\n\n${dualAiData.consensusVerdict}`;
    }
    if (textToCopy) {
      navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (!isOpen || !stock) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-4xl w-full p-5 sm:p-6 shadow-2xl space-y-4 max-h-[92vh] flex flex-col">
        {/* Header with Title and Close */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-gradient-to-br from-emerald-950 via-slate-900 to-cyan-950 text-emerald-400 border border-emerald-800/80 shadow-inner">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-lg font-bold text-white font-mono tracking-tight">
                  {stock.tradingCode}
                </h3>
                <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-950/80 text-emerald-400 border border-emerald-800/80 font-mono font-medium">
                  ChatGPT + Gemini AI
                </span>
                <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                  Score: {stock.score.totalScore}/100
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {stock.companyName} | Sector: {stock.sector} | Cat: {stock.category}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition flex items-center gap-1 text-xs px-2.5 border border-slate-800"
              title="Copy analysis to clipboard"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-400">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* AI Provider Switcher Bar */}
        <div className="flex items-center justify-between gap-2 p-1.5 bg-slate-950 rounded-xl border border-slate-800">
          <div className="grid grid-cols-3 gap-1.5 w-full">
            <button
              onClick={() => handleProviderChange('chatgpt')}
              className={`flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                selectedProvider === 'chatgpt'
                  ? 'bg-gradient-to-r from-purple-600 via-indigo-600 to-teal-600 text-white shadow-md shadow-purple-950/50'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
              }`}
            >
              <Zap className="w-3.5 h-3.5 text-amber-300" />
              <span>GPT-6.1 Sol</span>
              <span className="hidden sm:inline-block text-[9px] uppercase font-mono px-1.5 py-0.2 rounded bg-purple-950 text-purple-200 border border-purple-700/80 font-bold">
                HIGH REASONING
              </span>
            </button>

            <button
              onClick={() => handleProviderChange('gemini')}
              className={`flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                selectedProvider === 'gemini'
                  ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-md shadow-cyan-950/50'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Gemini 3.8 Flash</span>
              <span className="hidden sm:inline-block text-[10px] uppercase font-mono px-1.5 py-0.2 rounded bg-black/30">
                Google
              </span>
            </button>

            <button
              onClick={() => handleProviderChange('dual_consensus')}
              className={`flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                selectedProvider === 'dual_consensus'
                  ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md shadow-purple-950/50'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
              }`}
            >
              <Scale className="w-3.5 h-3.5" />
              <span>Dual-AI Consensus</span>
              <span className="hidden sm:inline-block text-[10px] uppercase font-mono px-1.5 py-0.2 rounded bg-black/30">
                Compare
              </span>
            </button>
          </div>
        </div>

        {/* Content Area */}
        <div className="overflow-y-auto flex-1 space-y-4 pr-1 text-xs">
          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-950 p-2.5 rounded-lg border border-slate-800 text-slate-300 font-mono text-[11px]">
            <div>Price: <strong className="text-white">BDT {stock.technicals.currentPrice}</strong></div>
            <div>RSI(14): <strong className="text-cyan-300">{stock.technicals.rsi14 ?? 'N/A'}</strong></div>
            <div>Target 1 (+5%): <strong className="text-emerald-400">BDT {stock.swingSetup?.target1 ?? (stock.technicals.currentPrice * 1.05).toFixed(1)}</strong></div>
            <div>Stop Loss: <strong className="text-rose-400">BDT {stock.swingSetup?.stopLoss ?? (stock.technicals.currentPrice * 0.965).toFixed(1)}</strong></div>
          </div>

          {/* AI-Annotated Candlestick Chart */}
          <AiCandlestickChart
            history={stock.ohlcvHistory}
            technicals={stock.technicals}
            swingSetup={stock.swingSetup}
            tradingCode={stock.tradingCode}
          />

          {loading && (
            <div className="py-12 text-center space-y-3 bg-slate-950/40 rounded-xl border border-slate-800/60">
              <RefreshCw className="w-7 h-7 animate-spin text-purple-400 mx-auto" />
              <p className="text-slate-200 text-xs font-semibold">
                {selectedProvider === 'chatgpt'
                  ? 'Engaging GPT-6.1 Sol High-Reasoning Engine (Deep Multi-Step Deliberation)...'
                  : selectedProvider === 'gemini'
                  ? 'Generating Gemini 3.8 Flash quantitative analysis...'
                  : 'Synthesizing Dual-AI consensus & comparing model targets...'}
              </p>
              <p className="text-[11px] text-slate-400">
                Executing false breakout diagnostics, MACD & RSI confirmations, target probability forward-distributions, and DSE circuit safeguards.
              </p>
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-xl bg-rose-950/60 border border-rose-800 text-rose-300 text-xs flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-rose-400" />
              <div className="space-y-1">
                <span className="font-semibold">Analysis Notice:</span>
                <p>{error}</p>
              </div>
            </div>
          )}

          {/* CHATGPT / GPT-6.1 SOL VIEW */}
          {!loading && selectedProvider === 'chatgpt' && chatGptData && (
            <div className="space-y-3">
              {/* Top Highlight Banner with High Reasoning Telemetry */}
              <div className="bg-gradient-to-r from-purple-950/80 via-slate-950 to-indigo-950/80 p-4 rounded-xl border border-purple-800/70 shadow-lg space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-purple-900/50 pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
                    <span className="text-xs font-mono font-bold text-white uppercase">
                      GPT-6.1 Sol High-Reasoning Model
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-purple-900 text-purple-200 border border-purple-700/60 font-mono font-bold">
                      {chatGptData.model}
                    </span>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800 font-mono font-bold">
                      REASONING: HIGH
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-400">Actionable Verdict:</span>
                    <span
                      className={`text-xs px-2.5 py-0.5 rounded-md font-bold font-mono tracking-wide ${
                        chatGptData.structuredThesis.rating === 'STRONG_BUY'
                          ? 'bg-emerald-500 text-slate-950'
                          : chatGptData.structuredThesis.rating === 'ACCUMULATE'
                          ? 'bg-teal-500 text-slate-950'
                          : chatGptData.structuredThesis.rating === 'AVOID'
                          ? 'bg-rose-500 text-white'
                          : 'bg-amber-500 text-slate-950'
                      }`}
                    >
                      {chatGptData.structuredThesis.rating.replace(/_/g, ' ')}
                    </span>
                  </div>
                </div>

                {/* Profit Target Deck (Financial System for Gaining Profit) */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs font-mono">
                  <div className="bg-slate-900/90 p-2.5 rounded-lg border border-slate-800">
                    <div className="text-[10px] text-cyan-400 uppercase font-bold">Recommended Entry</div>
                    <div className="text-white font-bold mt-0.5 text-xs">
                      ৳{chatGptData.structuredThesis.preferredBuyPrice || chatGptData.structuredThesis.entryZoneMin}
                    </div>
                    <div className="text-[9px] text-slate-400 mt-0.5">
                      Zone: ৳{chatGptData.structuredThesis.entryZoneMin}–{chatGptData.structuredThesis.entryZoneMax}
                    </div>
                  </div>

                  <div className="bg-slate-900/90 p-2.5 rounded-lg border border-slate-800">
                    <div className="text-[10px] text-emerald-400 uppercase font-bold">Target 1 (Base Profit)</div>
                    <div className="text-emerald-300 font-bold mt-0.5 text-xs">
                      ৳{chatGptData.structuredThesis.targetPrice1}
                    </div>
                    <div className="text-[9px] text-emerald-400 mt-0.5">
                      +{chatGptData.structuredThesis.expectedProfitPct}% expected
                    </div>
                  </div>

                  <div className="bg-slate-900/90 p-2.5 rounded-lg border border-slate-800">
                    <div className="text-[10px] text-teal-400 uppercase font-bold">Target 2 (Stretch)</div>
                    <div className="text-teal-300 font-bold mt-0.5 text-xs">
                      ৳{chatGptData.structuredThesis.targetPrice2}
                    </div>
                    <div className="text-[9px] text-teal-400 mt-0.5">
                      Horizon: {chatGptData.structuredThesis.estimatedTradingSessions || 6} sessions
                    </div>
                  </div>

                  <div className="bg-slate-900/90 p-2.5 rounded-lg border border-slate-800">
                    <div className="text-[10px] text-rose-400 uppercase font-bold">Protective Stop-Loss</div>
                    <div className="text-rose-400 font-bold mt-0.5 text-xs">
                      ৳{chatGptData.structuredThesis.stopLossPrice}
                    </div>
                    <div className="text-[9px] text-slate-400 mt-0.5">
                      R:R {chatGptData.structuredThesis.riskRewardRatio}
                    </div>
                  </div>
                </div>

                {/* Probability & False Breakout Diagnostic Banner */}
                <div className="flex flex-wrap items-center justify-between gap-3 p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 text-[11px] font-mono">
                  <div className="flex items-center gap-2">
                    <span className="text-slate-400">Target Probability:</span>
                    <strong className="text-emerald-400 text-xs">
                      {chatGptData.structuredThesis.targetProbabilityPct || chatGptData.structuredThesis.confidencePct}%
                    </strong>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-slate-400">Breakout Diagnostic:</span>
                    <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                      chatGptData.structuredThesis.falseBreakoutStatus === 'CONFIRMED_BREAKOUT'
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : chatGptData.structuredThesis.falseBreakoutStatus === 'EARLY_SETUP'
                        ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                        : chatGptData.structuredThesis.falseBreakoutStatus === 'BULL_TRAP_RISK'
                        ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                        : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    }`}>
                      {chatGptData.structuredThesis.falseBreakoutStatus.replace(/_/g, ' ')}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      (Risk: {chatGptData.structuredThesis.falseBreakoutRiskScore}/100)
                    </span>
                  </div>
                </div>
              </div>

              {/* Research Text Body */}
              <div className="bg-slate-950/80 p-4 rounded-xl border border-slate-800 text-slate-200 leading-relaxed whitespace-pre-line font-sans text-xs shadow-inner">
                {chatGptData.analysisText}
              </div>
            </div>
          )}

          {/* GEMINI VIEW */}
          {!loading && selectedProvider === 'gemini' && geminiText && (
            <div className="space-y-3">
              <div className="bg-gradient-to-r from-cyan-950/70 via-slate-950 to-blue-950/70 p-3.5 rounded-xl border border-cyan-800/70 shadow-lg flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-cyan-400" />
                  <span className="text-xs font-mono font-bold text-cyan-300">
                    Google Gemini 3.8 Flash Architecture
                  </span>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-900/80 text-cyan-200 border border-cyan-700/60 font-mono">
                  gemini-3.8-flash
                </span>
              </div>

              <div className="bg-slate-950/80 p-4 rounded-xl border border-slate-800 text-slate-200 leading-relaxed whitespace-pre-line font-sans text-xs shadow-inner">
                {geminiText}
              </div>
            </div>
          )}

          {/* DUAL-AI COMPARISON VIEW */}
          {!loading && selectedProvider === 'dual_consensus' && dualAiData && (
            <div className="space-y-4">
              {/* Consensus Summary Banner */}
              <div className="bg-gradient-to-br from-indigo-950/80 via-slate-950 to-purple-950/80 p-4 rounded-xl border border-indigo-800/80 shadow-xl space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-900/60 pb-2.5">
                  <div className="flex items-center gap-2">
                    <Scale className="w-4 h-4 text-indigo-400" />
                    <span className="text-xs font-mono font-bold text-white">
                      Dual-AI Consensus Engine (Gemini 3.8 Flash + ChatGPT GPT-4o)
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-300">Agreement:</span>
                    <span
                      className={`text-xs px-2.5 py-0.5 rounded-md font-mono font-bold ${
                        dualAiData.agreementLevel === 'HIGH_CONSENSUS'
                          ? 'bg-emerald-500 text-slate-950'
                          : dualAiData.agreementLevel === 'MODERATE_ALIGNMENT'
                          ? 'bg-cyan-500 text-slate-950'
                          : 'bg-amber-500 text-slate-950'
                      }`}
                    >
                      {dualAiData.agreementLevel.replace(/_/g, ' ')}
                    </span>
                  </div>
                </div>

                {/* Blended Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs font-mono">
                  <div className="bg-slate-900/90 p-2.5 rounded-lg border border-slate-800">
                    <div className="text-[10px] text-slate-400 uppercase">Consensus Verdict</div>
                    <div className="text-indigo-300 font-bold mt-0.5">
                      {dualAiData.consensusRating.replace(/_/g, ' ')}
                    </div>
                  </div>
                  <div className="bg-slate-900/90 p-2.5 rounded-lg border border-slate-800">
                    <div className="text-[10px] text-emerald-400 uppercase">Blended Target</div>
                    <div className="text-emerald-300 font-bold mt-0.5">
                      ৳{dualAiData.blendedTargetPrice} (+{dualAiData.blendedExpectedReturnPct}%)
                    </div>
                  </div>
                  <div className="bg-slate-900/90 p-2.5 rounded-lg border border-slate-800">
                    <div className="text-[10px] text-rose-400 uppercase">Blended Stop</div>
                    <div className="text-rose-400 font-bold mt-0.5">
                      ৳{dualAiData.blendedStopLoss}
                    </div>
                  </div>
                  <div className="bg-slate-900/90 p-2.5 rounded-lg border border-slate-800">
                    <div className="text-[10px] text-cyan-400 uppercase">Joint Conviction</div>
                    <div className="text-cyan-300 font-bold mt-0.5">
                      {dualAiData.consensusScore}%
                    </div>
                  </div>
                </div>

                <p className="text-xs text-slate-200 leading-relaxed bg-black/40 p-3 rounded-lg border border-indigo-900/40">
                  {dualAiData.consensusVerdict}
                </p>
              </div>

              {/* Side-by-Side Model Comparison Deck */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Gemini Model Card */}
                <div className="bg-slate-950 p-4 rounded-xl border border-cyan-900/60 space-y-2.5">
                  <div className="flex items-center justify-between border-b border-cyan-950 pb-2">
                    <div className="flex items-center gap-1.5 text-cyan-400 font-bold text-xs">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Gemini 3.8 Flash</span>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800 font-mono">
                      Rating: {dualAiData.gemini.rating}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px] font-mono text-slate-300">
                    <div>Target: <strong className="text-emerald-400">৳{dualAiData.gemini.targetPrice}</strong></div>
                    <div>Stop: <strong className="text-rose-400">৳{dualAiData.gemini.stopLoss}</strong></div>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-normal line-clamp-4">
                    {dualAiData.gemini.summary}
                  </p>
                </div>

                {/* ChatGPT Model Card */}
                <div className="bg-slate-950 p-4 rounded-xl border border-emerald-900/60 space-y-2.5">
                  <div className="flex items-center justify-between border-b border-emerald-950 pb-2">
                    <div className="flex items-center gap-1.5 text-emerald-400 font-bold text-xs">
                      <Zap className="w-3.5 h-3.5" />
                      <span>ChatGPT (GPT-4o)</span>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800 font-mono">
                      Rating: {dualAiData.chatgpt.rating.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px] font-mono text-slate-300">
                    <div>Target: <strong className="text-emerald-400">৳{dualAiData.chatgpt.targetPrice}</strong></div>
                    <div>Stop: <strong className="text-rose-400">৳{dualAiData.chatgpt.stopLoss}</strong></div>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-normal line-clamp-4">
                    {dualAiData.chatgpt.summary}
                  </p>
                </div>
              </div>

              {/* Comparative Alignment Notes */}
              <div className="bg-slate-950/70 p-3 rounded-lg border border-slate-800 space-y-1 text-slate-300">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">
                  Model Calibration Notes:
                </span>
                <ul className="list-disc list-inside space-y-0.5 text-[11px] text-slate-400">
                  {dualAiData.divergenceNotes.map((note, idx) => (
                    <li key={idx}>{note}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* Risk Disclaimer */}
          <div className="bg-slate-950 p-3 rounded-lg border border-slate-800/80 text-[11px] text-slate-400 flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <p>
              <strong>Decision Support Notice:</strong> Quantitative analysis combining Gemini 3.8 Flash and OpenAI ChatGPT (GPT-4o) engines. Not an invitation to trade or a guarantee of returns. Dhaka Stock Exchange equities are subject to market risks, volatility, and statutory circuit bands.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-800 text-xs">
          <button
            onClick={() => handleFetchCurrent(selectedProvider, stock.tradingCode, true)}
            disabled={loading}
            className="flex items-center gap-1.5 text-emerald-400 hover:text-emerald-300 font-medium transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Regenerate {selectedProvider === 'chatgpt' ? 'ChatGPT' : selectedProvider === 'gemini' ? 'Gemini' : 'Dual-AI'} Analysis</span>
          </button>

          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium transition cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
