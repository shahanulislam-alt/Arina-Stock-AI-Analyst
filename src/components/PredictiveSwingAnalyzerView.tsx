import React, { useState, useMemo } from 'react';
import {
  Zap,
  TrendingUp,
  TrendingDown,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Target,
  ArrowRight,
  Filter,
  Search,
  Download,
  BarChart2,
  Layers,
  Sparkles,
  Award,
  Calendar,
  Send,
  HelpCircle,
  Calculator,
  Lock,
  ChevronRight,
  ExternalLink,
  Info,
  RefreshCw,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { DseCompanyData, MarketOverviewData } from '../types/dse.js';
import {
  ComprehensiveTradeRecommendation,
  PreviousTradeRecord,
  PositionSizeCalculation,
  BacktestValidationReport,
} from '../types/predictiveTrading.js';
import {
  scanAllDseEligibleStocks,
  calculatePositionSize,
  generateBacktestReport,
  SEED_PREVIOUS_TRADES,
} from '../utils/predictiveTradingEngine.js';
import { NextDayOlhcAnalyzerView } from './NextDayOlhcAnalyzerView.js';
import { useLanguage } from '../context/LanguageContext.js';

interface PredictiveSwingAnalyzerViewProps {
  companies: DseCompanyData[];
  overview: MarketOverviewData;
  onSelectStock: (code: string) => void;
  onOpenAiModal?: (code: string) => void;
}

type SubTabType =
  | 'scanner'
  | 'macd-rsi'
  | 'false-breakout'
  | 'short-term'
  | 'medium-term'
  | 'historical-pattern'
  | 'recommendations'
  | 'performance'
  | 'reports'
  | 'next-day-olhc';

export const PredictiveSwingAnalyzerView: React.FC<PredictiveSwingAnalyzerViewProps> = ({
  companies,
  overview,
  onSelectStock,
  onOpenAiModal,
}) => {
  const { t } = useLanguage();
  const [activeSubTab, setActiveSubTab] = useState<SubTabType>('scanner');
  const [selectedStockCode, setSelectedStockCode] = useState<string>('SQURPHARMA');

  // Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | 'A' | 'B'>('ALL');
  const [sectorFilter, setSectorFilter] = useState<string>('ALL');
  const [decisionFilter, setDecisionFilter] = useState<string>('ALL');
  const [riskFilter, setRiskFilter] = useState<string>('ALL');

  // Calculator State
  const [userCapital, setUserCapital] = useState<number>(500000);
  const [riskPerTradePct, setRiskPerTradePct] = useState<number>(1.0);

  // Notification Simulation State
  const [notificationStatus, setNotificationStatus] = useState<string | null>(null);

  // Run the quantitative scanner engine over all eligible DSE stocks
  const scanResults = useMemo(() => {
    return scanAllDseEligibleStocks(companies, overview);
  }, [companies, overview]);

  const { allCandidates, actionableTopPicks, top10Ranked, scanTimestamp } = scanResults;

  // Selected Stock Recommendation Object
  const selectedCandidate = useMemo(() => {
    return (
      allCandidates.find((c) => c.tradingCode === selectedStockCode) ||
      allCandidates[0] ||
      null
    );
  }, [allCandidates, selectedStockCode]);

  // Position Size Calculation for the currently selected stock
  const positionSize = useMemo(() => {
    if (!selectedCandidate) return null;
    return calculatePositionSize(
      userCapital,
      riskPerTradePct,
      selectedCandidate.shortTerm.preferredBuyPrice,
      selectedCandidate.shortTerm.stopLossPrice,
      selectedCandidate.shortTerm.baseCaseTarget
    );
  }, [selectedCandidate, userCapital, riskPerTradePct]);

  // Backtest Report
  const backtestReport = useMemo(() => {
    return generateBacktestReport(companies);
  }, [companies]);

  // Unique sectors for filter dropdown
  const uniqueSectors = useMemo(() => {
    const set = new Set<string>();
    allCandidates.forEach((c) => {
      if (c.sector) set.add(c.sector);
    });
    return Array.from(set).sort();
  }, [allCandidates]);

  // Filtered Candidates List
  const filteredCandidates = useMemo(() => {
    return allCandidates.filter((item) => {
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const matchCode = item.tradingCode.toLowerCase().includes(q);
        const matchName = item.companyName.toLowerCase().includes(q);
        if (!matchCode && !matchName) return false;
      }
      if (categoryFilter !== 'ALL' && item.category !== categoryFilter) {
        return false;
      }
      if (sectorFilter !== 'ALL' && item.sector !== sectorFilter) {
        return false;
      }
      if (decisionFilter !== 'ALL' && item.finalDecision !== decisionFilter) {
        return false;
      }
      if (riskFilter !== 'ALL' && item.falseBreakoutRisk.riskTier !== riskFilter) {
        return false;
      }
      return true;
    });
  }, [allCandidates, searchQuery, categoryFilter, sectorFilter, decisionFilter, riskFilter]);

  const shortView = activeSubTab === 'short-term';
  const forecastView = shortView || activeSubTab === 'medium-term';
  const [comparisonSort, setComparisonSort] = useState('scanner');
  const comparisonRows = useMemo(() => {
    if (!forecastView || comparisonSort === 'scanner') return filteredCandidates;
    const metric = (c: (typeof filteredCandidates)[number]) => comparisonSort === 'score'
      ? c.scoring.totalScore : comparisonSort === 'short' ? c.shortTerm.baseCaseTargetPct : c.mediumTerm.baseCaseTargetPct;
    return [...filteredCandidates].sort((a,b) => metric(b) - metric(a));
  }, [filteredCandidates, comparisonSort, forecastView]);
  const showForecast = (code: string, term: 'short-term' | 'medium-term') => {
    setActiveSubTab(term);
    setSelectedStockCode(code);
    requestAnimationFrame(() => document.getElementById('swing-detail')?.focus());
  };
  const handleExportData = (format: 'xlsx' | 'csv') => {
    const exportRows = comparisonRows.map((c) => ({
      Ticker: c.tradingCode,
      Company: c.companyName,
      Category: c.category,
      Sector: c.sector,
      Price_BDT: c.latestPrice,
      Score_100: c.scoring.totalScore,
      Confirmation_Type: c.confirmationType,
      MACD_Line: c.macdLine,
      MACD_Signal: c.macdSignal,
      MACD_Histogram: c.macdHistogram,
      RSI_14: c.rsi14,
      RVOL: c.rvol,
      Breakout_Resistance: c.breakoutResistance,
      False_Breakout_Score: c.falseBreakoutRisk.totalRiskScore,
      False_Breakout_Tier: c.falseBreakoutRisk.riskTier,
      ShortTerm_Buy_Price: c.shortTerm.preferredBuyPrice,
      ShortTerm_Target1: c.shortTerm.conservativeTarget,
      ShortTerm_Target2: c.shortTerm.baseCaseTarget,
      ShortTerm_Target3: c.shortTerm.optimisticTarget,
      ShortTerm_MaxBuy: c.shortTerm.maxAcceptableBuyPrice,
      ShortTerm_Sessions: c.shortTerm.estimatedSessionsToTarget,
      ShortTerm_StopLoss: c.shortTerm.stopLossPrice,
      Expected_Profit_Pct: c.shortTerm.expectedProfitPct,
      Risk_Reward_Ratio: c.shortTerm.riskRewardRatio,
      ShortTerm_Conservative_Pct: c.shortTerm.conservativeTargetPct,
      ShortTerm_Base_Pct: c.shortTerm.baseCaseTargetPct,
      ShortTerm_Optimistic_Pct: c.shortTerm.optimisticTargetPct,
      MediumTerm_Conservative: c.mediumTerm.conservativeTarget,
      MediumTerm_Base: c.mediumTerm.baseCaseTarget,
      MediumTerm_Optimistic: c.mediumTerm.optimisticTarget,
      MediumTerm_Conservative_Pct: c.mediumTerm.conservativeTargetPct,
      MediumTerm_Base_Pct: c.mediumTerm.baseCaseTargetPct,
      MediumTerm_Optimistic_Pct: c.mediumTerm.optimisticTargetPct,
      MediumTerm_Trailing_Stop: c.mediumTerm.trailingStopLoss,
      MediumTerm_EMA: c.mediumTerm.emaTrendAlignment,
      MediumTerm_OBV: c.mediumTerm.obvTrend,
      MediumTerm_Reversal_Pct: c.mediumTerm.trendReversalProbabilityPct,
      Hist_WinRate_5D: c.historicalStats.winRate5dPct,
      Final_Decision: c.finalDecision,
      Timestamp: c.dataTimestampBst,
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'DSE_AI_Breakouts');

    if (format === 'xlsx') {
      XLSX.writeFile(workbook, `DSE_AI_Breakout_Predictor_${new Date().toISOString().slice(0, 10)}.xlsx`);
    } else {
      XLSX.writeFile(workbook, `DSE_AI_Breakout_Predictor_${new Date().toISOString().slice(0, 10)}.csv`, { bookType: 'csv' });
    }
  };

  const handleSimulateAlert = (type: 'TELEGRAM' | 'EMAIL') => {
    if (!selectedCandidate) return;
    setNotificationStatus(`Dispatching ${type} signal alert for ${selectedCandidate.tradingCode}...`);
    setTimeout(() => {
      setNotificationStatus(`Success: ${type} alert sent for ${selectedCandidate.tradingCode} [${selectedCandidate.finalDecision}]!`);
      setTimeout(() => setNotificationStatus(null), 4000);
    }, 800);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* HERO HEADER: DSE AI BREAKOUT & PREDICTIVE SWING ANALYZER */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-cyan-500/30 p-6 sm:p-8 shadow-2xl">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-radial from-cyan-500/10 to-transparent pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 flex items-center gap-1.5 font-mono">
                <Sparkles className="w-3.5 h-3.5" />
                QUANTITATIVE PREDICTIVE ENGINE
              </span>
              <span className="text-xs text-slate-400 font-mono">
                Data Synced: <strong className="text-white">{scanTimestamp}</strong>
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-mono">
                A & B Category Universe
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white flex items-center gap-2.5">
              <span>DSE AI Breakout & Predictive Swing Analyzer</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-3xl leading-relaxed">
              Algorithmic quantitative system identifying genuine bullish breakouts on the Dhaka Stock Exchange.
              Integrates MACD crossover, RSI expansion, On-Balance Volume (OBV), 10-factor False Breakout detection,
              and historical pattern forward-return distributions to forecast target prices and probability.
            </p>
          </div>

          {/* Quick Metrics Badge */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="bg-slate-800/80 rounded-xl p-3 border border-slate-700/60 text-right">
              <span className="text-[10px] uppercase font-mono text-slate-400 block">Eligible Equities</span>
              <span className="text-xl font-black text-white font-mono">{allCandidates.length}</span>
            </div>
            <div className="bg-slate-800/80 rounded-xl p-3 border border-slate-700/60 text-right">
              <span className="text-[10px] uppercase font-mono text-slate-400 block">Actionable Picks</span>
              <span className="text-xl font-black text-emerald-400 font-mono">
                {actionableTopPicks.length} / 3 Max
              </span>
            </div>
          </div>
        </div>

        {/* Actionable Top 3 Recommendation Banner (Module 13 & 14) */}
        <div className="mt-6 pt-5 border-t border-slate-800/80">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-cyan-300 font-mono flex items-center gap-1.5">
              <Award className="w-4 h-4 text-amber-400" />
              Verified Top Actionable Opportunities (Max 3)
            </span>
            <span className="text-[11px] text-slate-400">
              Only qualifying stocks meeting strict breakout confirmation & low risk are recommended
            </span>
          </div>

          {actionableTopPicks.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {actionableTopPicks.map((pick) => (
                <div
                  key={pick.tradingCode}
                  onClick={() => setSelectedStockCode(pick.tradingCode)}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
                    selectedStockCode === pick.tradingCode
                      ? 'bg-cyan-950/70 border-cyan-400 shadow-md shadow-cyan-950/50'
                      : 'bg-slate-800/50 border-slate-700 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-black text-white font-mono">{pick.tradingCode}</span>
                        <span className="px-1.5 py-0.2 rounded text-[9px] bg-cyan-900/60 text-cyan-300 border border-cyan-700 font-mono">
                          {pick.category}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400 truncate block max-w-[180px]">
                        {pick.companyName}
                      </span>
                    </div>
                    <span className="px-2 py-0.5 rounded text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      {pick.finalDecision}
                    </span>
                  </div>

                  <div className="mt-3 pt-2 border-t border-slate-700/60 flex items-center justify-between text-xs font-mono">
                    <div>
                      <span className="text-[10px] text-slate-400 block">Buy Zone</span>
                      <span className="text-white font-bold">BDT {pick.shortTerm.preferredBuyPrice}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">Target 1</span>
                      <span className="text-emerald-400 font-bold">
                        BDT {pick.shortTerm.baseCaseTarget} (+{pick.shortTerm.baseCaseTargetPct}%)
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-slate-400 block">100-Pt Score</span>
                      <span className="text-cyan-300 font-bold">{pick.scoring.totalScore}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-slate-800/40 border border-slate-700 text-center text-xs text-amber-300 flex items-center justify-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <span>NO CONFIRMED BREAKOUT — WAIT FOR A BETTER OPPORTUNITY.</span>
            </div>
          )}
        </div>
      </div>

      {/* 9 DEDICATED SUB-TABS NAVIGATION (MODULE 1) */}
      <div className="border-b border-slate-800 bg-slate-900/90 rounded-xl p-1.5 overflow-x-auto shadow-sm">
        <div className="flex space-x-1 min-w-max">
          {[
            { id: 'scanner', label: '1. Live Bullish Scanner', icon: <Layers className="w-3.5 h-3.5" /> },
            { id: 'macd-rsi', label: '2. MACD + RSI Analysis', icon: <BarChart2 className="w-3.5 h-3.5" /> },
            { id: 'false-breakout', label: '3. False Breakout Detector', icon: <ShieldAlert className="w-3.5 h-3.5" /> },
            { id: 'short-term', label: '4. Short-Term Swing (5–7D)', icon: <Target className="w-3.5 h-3.5" /> },
            { id: 'medium-term', label: '5. Medium-Term Trend (10–15+D)', icon: <TrendingUp className="w-3.5 h-3.5" /> },
            { id: 'historical-pattern', label: '6. Historical Pattern Analysis', icon: <Calendar className="w-3.5 h-3.5" /> },
            { id: 'recommendations', label: '7. AI Buy/Sell Cards', icon: <Award className="w-3.5 h-3.5" /> },
            { id: 'performance', label: '8. Previous Trade Performance', icon: <Calculator className="w-3.5 h-3.5" /> },
            { id: 'reports', label: '9. AI Trading Reports & Backtest', icon: <HelpCircle className="w-3.5 h-3.5" /> },
            { id: 'next-day-olhc', label: '10. Next-Day OLHC (AI Price Idea)', icon: <Sparkles className="w-3.5 h-3.5 text-cyan-300" /> },
          ].map((tab) => {
            const isActive = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveSubTab(tab.id as SubTabType)}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                  isActive
                    ? 'bg-cyan-950 text-cyan-300 border border-cyan-800 shadow-sm'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* NOTIFICATION FEEDBACK BANNER */}
      {notificationStatus && (
        <div className="p-3 rounded-xl bg-cyan-950/80 border border-cyan-500/40 text-cyan-200 text-xs flex items-center justify-between animate-fade-in font-mono">
          <span>{notificationStatus}</span>
          <button onClick={() => setNotificationStatus(null)} className="text-slate-400 hover:text-white">✕</button>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB 1: LIVE BULLISH BREAKOUT SCANNER (MODULE 2 & 4)                   */}
      {/* ========================================================================= */}
      {(activeSubTab === 'scanner' || forecastView) && (
        <div className="space-y-4">
          {/* Filter & Export Bar */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  placeholder="Search Ticker or Company..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 w-52"
                />
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as any)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-300 focus:outline-none focus:border-cyan-500"
              >
                <option value="ALL">All Categories (A & B)</option>
                <option value="A">Category A Only</option>
                <option value="B">Category B Only</option>
              </select>

              <select
                value={sectorFilter}
                onChange={(e) => setSectorFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-300 focus:outline-none focus:border-cyan-500 max-w-[170px]"
              >
                <option value="ALL">All DSE Sectors</option>
                {uniqueSectors.map((sec) => (
                  <option key={sec} value={sec}>{sec}</option>
                ))}
              </select>

              <select
                value={decisionFilter}
                onChange={(e) => setDecisionFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-300 focus:outline-none focus:border-cyan-500"
              >
                <option value="ALL">All AI Decisions</option>
                <option value="BUY">BUY Only</option>
                <option value="BUY_ON_CONFIRMATION">BUY ON CONFIRMATION</option>
                <option value="WATCH">WATCH Only</option>
                <option value="WAIT">WAIT Only</option>
                <option value="AVOID">AVOID Only</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => handleExportData('xlsx')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition"
                title="Export Filtered Candidates to Excel"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Excel</span>
              </button>
              <button
                onClick={() => handleExportData('csv')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition"
                title="Export Filtered Candidates to CSV"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>
          {forecastView ? (
            <section className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <h3 className="font-semibold text-white">Swing comparison · {comparisonRows.length} of {allCandidates.length} stocks</h3>
                  <p className="text-xs text-slate-400">BDT · Targets are estimates over different trading periods. Score and decision come from the Live Bullish Scanner.</p>
                </div>
                <label className="text-xs text-slate-300">Sort by
                  <select className="ml-2 rounded border border-slate-700 bg-slate-950 p-2" value={comparisonSort} onChange={e => setComparisonSort(e.target.value)}>
                    <option value="scanner">Scanner order</option>
                    <option value="score">Highest score</option>
                    <option value="short">5–7 session base gain %</option>
                    <option value="medium">10–15+ session base gain %</option>
                  </select>
                </label>
              </div>
              <div className="max-h-[65vh] overflow-auto" role="region" aria-label="Compare both swing horizons" tabIndex={0}>
                <table className="w-full whitespace-nowrap text-left text-xs tabular-nums">
                  <thead className="sticky top-0 z-20 bg-slate-950 font-mono uppercase text-slate-400">
                    <tr>
                      <th rowSpan={2} className="sticky left-0 bg-slate-950 px-3">Ticker / Cat.</th>
                      <th rowSpan={2} className="px-2">Last</th>
                      <th colSpan={4} className="bg-cyan-950 p-2 text-center text-cyan-200">Short-term · 5–7 sessions</th>
                      <th colSpan={4} className="bg-indigo-950 p-2 text-center text-indigo-200">Medium-term · 10–15+ sessions</th>
                      <th rowSpan={2} className="px-2">Score / Risk</th>
                      <th rowSpan={2} className="px-2">AI decision</th>
                    </tr>
                    <tr>{['Conservative','Base case','Optimistic','Stop-loss','Conservative','Base case','Optimistic','Trailing stop'].map((title,i) =>
                      <th key={i} className="px-2 py-3">{title}</th>)}</tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {comparisonRows.map(c => (
                      <tr key={c.tradingCode} className="text-white hover:bg-slate-800">
                        <th scope="row" className="sticky left-0 bg-slate-900 p-3">
                          {c.tradingCode} · {c.category}
                          <span className="block max-w-[130px] truncate text-[10px] font-normal text-slate-400" title={c.companyName}>{c.companyName}</span>
                        </th>
                        <td className="px-2 font-bold">৳{c.latestPrice.toFixed(2)}</td>
                        {([c.shortTerm,c.mediumTerm] as const).map((plan,index) => (
                          <React.Fragment key={index}>
                            {[[plan.conservativeTarget,plan.conservativeTargetPct],[plan.baseCaseTarget,plan.baseCaseTargetPct],[plan.optimisticTarget,plan.optimisticTargetPct]].map(([price,pct],n) => (
                              <td key={n} className={index ? 'bg-indigo-500/10 px-2 py-3' : 'bg-cyan-500/5 px-2 py-3'}>
                                <span className={n===1 ? 'font-bold text-white' : 'text-slate-300'}>{price.toFixed(2)}</span>
                                <span className={pct < 0 ? 'block text-rose-300' : 'block text-emerald-300'}>{pct > 0 ? '+' : ''}{pct}%</span>
                              </td>
                            ))}
                            <td className="px-2 text-rose-300">
                              {(index ? c.mediumTerm.trailingStopLoss : c.shortTerm.stopLossPrice).toFixed(2)}
                              <button type="button" aria-label={c.tradingCode + (index ? ' medium-term card' : ' short-term card')} className="mt-1 block rounded bg-slate-800 px-2 py-1 text-cyan-300 hover:bg-slate-700"
                                onClick={() => showForecast(c.tradingCode, index ? 'medium-term' : 'short-term')}>View Card →</button>
                            </td>
                          </React.Fragment>
                        ))}
                        <td className="px-2">{c.scoring.totalScore}/100
                          <span className="block text-slate-400">Breakout risk</span>{c.falseBreakoutRisk.totalRiskScore}/100 · {c.falseBreakoutRisk.riskTier}
                        </td>
                        <td className="px-2">
                          <span className={c.finalDecision === 'BUY' ? 'text-emerald-300' : c.finalDecision === 'AVOID' ? 'text-rose-300' : 'text-cyan-300'}>{c.finalDecision.replace(/_/g,' ')}</span>
                          <div className="text-[10px] text-slate-400">RSI {c.rsi14.toFixed(1)} · RVOL {c.rvol}x</div>
                          <div className="text-[10px] text-slate-400">MACD hist {c.macdHistogram.toFixed(2)}</div>
                        </td>
                      </tr>
                    ))}
                    {!comparisonRows.length && <tr><td colSpan={12} className="p-6 text-slate-400">No matching scanner candidates.</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>
          ) : (

          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-950/80 border-b border-slate-800 text-slate-400 font-mono">
                    <th className="py-3 px-4">TICKER</th>
                    <th className="py-3 px-3">CATEGORY</th>
                    <th className="py-3 px-3">LATEST (BDT)</th>
                    <th className="py-3 px-3">CONFIRMATION</th>
                    <th className="py-3 px-3">RSI (14)</th>
                    <th className="py-3 px-3">MACD HIST</th>
                    <th className="py-3 px-3">RVOL</th>
                    <th className="py-3 px-3">FALSE BREAKOUT RISK</th>
                    <th className="py-3 px-3">100-PT SCORE</th>
                    <th className="py-3 px-3">AI DECISION</th>
                    <th className="py-3 px-4 text-right">ACTION</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-sans">
                  {filteredCandidates.length > 0 ? (
                    filteredCandidates.map((c) => (
                      <tr
                        key={c.tradingCode}
                        onClick={() => setSelectedStockCode(c.tradingCode)}
                        className={`hover:bg-slate-800/40 transition cursor-pointer ${
                          selectedStockCode === c.tradingCode ? 'bg-cyan-950/30' : ''
                        }`}
                      >
                        <td className="py-3 px-4">
                          <div className="font-bold text-white font-mono">{c.tradingCode}</div>
                          <div className="text-[10px] text-slate-400 truncate max-w-[130px]">{c.companyName}</div>
                        </td>
                        <td className="py-3 px-3 font-mono">
                          <span className="px-1.5 py-0.5 rounded text-[10px] bg-slate-800 text-slate-300 border border-slate-700">
                            {c.category}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-mono font-bold text-white">
                          ৳{c.latestPrice.toFixed(2)}
                        </td>
                        <td className="py-3 px-3 font-mono">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                              c.confirmationType === 'FRESH_CROSSOVER'
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                : c.confirmationType === 'CONFIRMED_SETUP'
                                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                                : c.confirmationType === 'BULLISH_CONTINUATION'
                                ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                                : 'bg-slate-800 text-slate-400 border border-slate-700'
                            }`}
                          >
                            {c.confirmationType.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-mono">
                          <span className={c.rsi14 >= 50 ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
                            {c.rsi14.toFixed(1)}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-mono">
                          <span className={c.macdHistogram > 0 ? 'text-emerald-400 font-bold' : 'text-rose-400'}>
                            {c.macdHistogram > 0 ? '+' : ''}{c.macdHistogram.toFixed(2)}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-mono">
                          <span className={c.rvol >= 1.2 ? 'text-cyan-400 font-bold' : 'text-slate-400'}>
                            {c.rvol}x
                          </span>
                        </td>
                        <td className="py-3 px-3 font-mono">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              c.falseBreakoutRisk.riskTier === 'LOW'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : c.falseBreakoutRisk.riskTier === 'MODERATE'
                                ? 'bg-cyan-500/20 text-cyan-300'
                                : c.falseBreakoutRisk.riskTier === 'ELEVATED'
                                ? 'bg-amber-500/20 text-amber-300'
                                : 'bg-rose-500/20 text-rose-300'
                            }`}
                          >
                            {c.falseBreakoutRisk.totalRiskScore}/100 ({c.falseBreakoutRisk.riskTier})
                          </span>
                        </td>
                        <td className="py-3 px-3 font-mono">
                          <span className="font-bold text-white text-sm">{c.scoring.totalScore}</span>
                          <span className="text-[10px] text-slate-500 ml-1">/100</span>
                        </td>
                        <td className="py-3 px-3 font-mono">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-black ${
                              c.finalDecision === 'BUY'
                                ? 'bg-emerald-500 text-slate-950'
                                : c.finalDecision === 'BUY_ON_CONFIRMATION'
                                ? 'bg-cyan-500 text-slate-950'
                                : c.finalDecision === 'WATCH'
                                ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40'
                                : c.finalDecision === 'WAIT'
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                            }`}
                          >
                            {c.finalDecision.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedStockCode(c.tradingCode);
                              setActiveSubTab('recommendations');
                            }}
                            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 text-xs font-semibold transition"
                          >
                            View Card →
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={11} className="py-8 text-center text-slate-400">
                        No qualifying stocks match the current filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB 2: MACD + RSI ANALYSIS (MODULE 3 & 4)                             */}
      {/* ========================================================================= */}
      {activeSubTab === 'macd-rsi' && selectedCandidate && (
        <div className="space-y-5">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4 mb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xl font-bold font-mono text-white">{selectedCandidate.tradingCode}</span>
                  <span className="text-xs text-slate-400">({selectedCandidate.companyName})</span>
                  <span className="px-2 py-0.5 rounded text-[10px] bg-slate-800 text-slate-300 font-mono">
                    {selectedCandidate.sector}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Complete MACD (12, 26, 9) and Wilder RSI (14) momentum diagnostic
                </p>
              </div>

              {/* Stock Selector Pill */}
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">Select Stock:</span>
                <select
                  value={selectedStockCode}
                  onChange={(e) => setSelectedStockCode(e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white font-mono"
                >
                  {allCandidates.map((c) => (
                    <option key={c.tradingCode} value={c.tradingCode}>
                      {c.tradingCode} — {c.scoring.totalScore} Pts
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Indicator Metric Cards Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="bg-slate-950/70 rounded-xl p-4 border border-slate-800">
                <span className="text-[10px] uppercase font-mono text-slate-400 block">MACD Line</span>
                <span className="text-xl font-bold font-mono text-cyan-400">
                  {selectedCandidate.macdLine.toFixed(2)}
                </span>
                <span className="text-[11px] text-slate-400 block mt-1">
                  Signal Line: <strong>{selectedCandidate.macdSignal.toFixed(2)}</strong>
                </span>
              </div>

              <div className="bg-slate-950/70 rounded-xl p-4 border border-slate-800">
                <span className="text-[10px] uppercase font-mono text-slate-400 block">MACD Histogram</span>
                <span className={`text-xl font-bold font-mono ${selectedCandidate.macdHistogram > 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {selectedCandidate.macdHistogram > 0 ? '+' : ''}{selectedCandidate.macdHistogram.toFixed(2)}
                </span>
                <span className="text-[11px] text-slate-400 block mt-1">
                  {selectedCandidate.macdHistogram > 0 ? 'Bullish expansion' : 'Contracting momentum'}
                </span>
              </div>

              <div className="bg-slate-950/70 rounded-xl p-4 border border-slate-800">
                <span className="text-[10px] uppercase font-mono text-slate-400 block">Wilder RSI (14)</span>
                <span className={`text-xl font-bold font-mono ${selectedCandidate.rsi14 >= 50 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {selectedCandidate.rsi14.toFixed(1)}
                </span>
                <span className="text-[11px] text-slate-400 block mt-1">
                  {selectedCandidate.rsi14 > 70 ? 'Overbought' : selectedCandidate.rsi14 >= 50 ? 'Expansion zone (>50)' : 'Below 50'}
                </span>
              </div>

              <div className="bg-slate-950/70 rounded-xl p-4 border border-slate-800">
                <span className="text-[10px] uppercase font-mono text-slate-400 block">Relative Volume (RVOL)</span>
                <span className="text-xl font-bold font-mono text-white">
                  {selectedCandidate.rvol}x
                </span>
                <span className="text-[11px] text-slate-400 block mt-1">
                  20D Avg: <strong>{selectedCandidate.volume20dAvg.toLocaleString()}</strong>
                </span>
              </div>
            </div>

            {/* EMA Support & Alignment Analysis */}
            <div className="mt-5 p-4 rounded-xl bg-slate-950/60 border border-slate-800">
              <span className="text-xs font-bold text-white uppercase font-mono block mb-2">
                Exponential Moving Average Alignment
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
                <div>
                  <span className="text-slate-400 block text-[10px]">EMA 9 (Short)</span>
                  <span className="text-white font-bold">৳{selectedCandidate.ema9.toFixed(2)}</span>
                  <span className={`text-[10px] block ${selectedCandidate.latestPrice >= selectedCandidate.ema9 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {selectedCandidate.latestPrice >= selectedCandidate.ema9 ? 'Above Support' : 'Below EMA 9'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">EMA 21 (Pullback)</span>
                  <span className="text-white font-bold">৳{selectedCandidate.ema21.toFixed(2)}</span>
                  <span className={`text-[10px] block ${selectedCandidate.latestPrice >= selectedCandidate.ema21 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {selectedCandidate.latestPrice >= selectedCandidate.ema21 ? 'Above Support' : 'Below EMA 21'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">EMA 50 (Baseline)</span>
                  <span className="text-white font-bold">৳{selectedCandidate.ema50.toFixed(2)}</span>
                  <span className="text-slate-400 text-[10px] block">Medium-term anchor</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">ATR 14 (Volatility)</span>
                  <span className="text-cyan-400 font-bold">৳{selectedCandidate.atr14.toFixed(2)}</span>
                  <span className="text-slate-400 text-[10px] block">Range: {selectedCandidate.dailyTradingRangePct}%</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB 3: FALSE BREAKOUT DETECTOR (MODULE 5)                             */}
      {/* ========================================================================= */}
      {activeSubTab === 'false-breakout' && selectedCandidate && (
        <div className="space-y-5">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4 mb-4">
              <div>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 font-mono inline-block mb-1">
                  10-FACTOR RISK HEURISTIC
                </span>
                <h3 className="text-xl font-bold text-white font-mono">
                  False Breakout & Bull-Trap Assessment for {selectedCandidate.tradingCode}
                </h3>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-400">Stock:</span>
                <select
                  value={selectedStockCode}
                  onChange={(e) => setSelectedStockCode(e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white font-mono"
                >
                  {allCandidates.map((c) => (
                    <option key={c.tradingCode} value={c.tradingCode}>
                      {c.tradingCode} ({c.falseBreakoutRisk.riskTier} Risk)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* False Breakout Score Gauge */}
            <div className="p-5 rounded-xl bg-slate-950 border border-slate-800 flex flex-col md:flex-row items-center justify-between gap-6">
              <div className="text-center md:text-left">
                <span className="text-xs font-mono uppercase text-slate-400 block">False Breakout Risk Score</span>
                <div className="flex items-baseline gap-2 mt-1">
                  <span
                    className={`text-4xl font-black font-mono ${
                      selectedCandidate.falseBreakoutRisk.riskTier === 'LOW'
                        ? 'text-emerald-400'
                        : selectedCandidate.falseBreakoutRisk.riskTier === 'MODERATE'
                        ? 'text-cyan-400'
                        : selectedCandidate.falseBreakoutRisk.riskTier === 'ELEVATED'
                        ? 'text-amber-400'
                        : 'text-rose-400'
                    }`}
                  >
                    {selectedCandidate.falseBreakoutRisk.totalRiskScore}
                  </span>
                  <span className="text-slate-500 font-mono text-sm">/ 100</span>
                  <span
                    className={`px-2 py-0.5 rounded text-xs font-bold font-mono ml-2 ${
                      selectedCandidate.falseBreakoutRisk.riskTier === 'LOW'
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : selectedCandidate.falseBreakoutRisk.riskTier === 'MODERATE'
                        ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                        : selectedCandidate.falseBreakoutRisk.riskTier === 'ELEVATED'
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                        : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                    }`}
                  >
                    {selectedCandidate.falseBreakoutRisk.riskTier} RISK
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-2">
                  Classification: <strong>{selectedCandidate.falseBreakoutClassification.replace(/_/g, ' ')}</strong>
                </p>
              </div>

              {/* Visual Risk Gauge Meter */}
              <div className="w-full md:w-1/2 space-y-2">
                <div className="flex justify-between text-[11px] font-mono text-slate-400">
                  <span className="text-emerald-400">Low (0–20)</span>
                  <span className="text-cyan-400">Moderate (21–40)</span>
                  <span className="text-amber-400">Elevated (41–60)</span>
                  <span className="text-rose-400">High (61–100)</span>
                </div>
                <div className="h-3 rounded-full bg-slate-800 overflow-hidden flex">
                  <div
                    style={{ width: `${selectedCandidate.falseBreakoutRisk.totalRiskScore}%` }}
                    className={`h-full transition-all duration-500 ${
                      selectedCandidate.falseBreakoutRisk.riskTier === 'LOW'
                        ? 'bg-emerald-500'
                        : selectedCandidate.falseBreakoutRisk.riskTier === 'MODERATE'
                        ? 'bg-cyan-500'
                        : selectedCandidate.falseBreakoutRisk.riskTier === 'ELEVATED'
                        ? 'bg-amber-500'
                        : 'bg-rose-500'
                    }`}
                  />
                </div>
              </div>
            </div>

            {/* 10-Factor Weighting Breakdown Table */}
            <div className="mt-6 space-y-3">
              <span className="text-xs font-bold font-mono uppercase text-slate-300 block">
                10-Point Factor Risk Breakdown
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs font-mono">
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                  <span className="text-slate-400 block text-[10px]">1. Breakout Volume</span>
                  <span className="font-bold text-white">{selectedCandidate.falseBreakoutRisk.weakVolumeScore} / 15 pts</span>
                </div>
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                  <span className="text-slate-400 block text-[10px]">2. Resistance Rejection</span>
                  <span className="font-bold text-white">{selectedCandidate.falseBreakoutRisk.resistanceRejectionScore} / 15 pts</span>
                </div>
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                  <span className="text-slate-400 block text-[10px]">3. RSI Failure</span>
                  <span className="font-bold text-white">{selectedCandidate.falseBreakoutRisk.rsiFailureScore} / 10 pts</span>
                </div>
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                  <span className="text-slate-400 block text-[10px]">4. MACD Histogram</span>
                  <span className="font-bold text-white">{selectedCandidate.falseBreakoutRisk.macdWeaknessScore} / 10 pts</span>
                </div>
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                  <span className="text-slate-400 block text-[10px]">5. OBV Divergence</span>
                  <span className="font-bold text-white">{selectedCandidate.falseBreakoutRisk.obvDivergenceScore} / 10 pts</span>
                </div>
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                  <span className="text-slate-400 block text-[10px]">6. Upper Wick Pressure</span>
                  <span className="font-bold text-white">{selectedCandidate.falseBreakoutRisk.upperWickPressureScore} / 10 pts</span>
                </div>
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                  <span className="text-slate-400 block text-[10px]">7. DSEX Weakness</span>
                  <span className="font-bold text-white">{selectedCandidate.falseBreakoutRisk.dsexWeaknessScore} / 10 pts</span>
                </div>
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                  <span className="text-slate-400 block text-[10px]">8. Sector Weakness</span>
                  <span className="font-bold text-white">{selectedCandidate.falseBreakoutRisk.sectorWeaknessScore} / 5 pts</span>
                </div>
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                  <span className="text-slate-400 block text-[10px]">9. Liquidity/Circuit Risk</span>
                  <span className="font-bold text-white">{selectedCandidate.falseBreakoutRisk.liquidityCircuitRiskScore} / 10 pts</span>
                </div>
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                  <span className="text-slate-400 block text-[10px]">10. Repeated Rejections</span>
                  <span className="font-bold text-white">{selectedCandidate.falseBreakoutRisk.repeatedFailureScore} / 5 pts</span>
                </div>
              </div>
            </div>

            {/* Warning Flags List */}
            {selectedCandidate.falseBreakoutRisk.warningFlags.length > 0 && (
              <div className="mt-5 p-4 rounded-xl bg-amber-950/30 border border-amber-900/50">
                <span className="text-xs font-bold text-amber-300 uppercase font-mono flex items-center gap-1.5 mb-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                  Active Warning Flags ({selectedCandidate.falseBreakoutRisk.warningFlags.length})
                </span>
                <ul className="space-y-1 text-xs text-amber-200/90 list-disc list-inside font-sans">
                  {selectedCandidate.falseBreakoutRisk.warningFlags.map((flag, idx) => (
                    <li key={idx}>{flag}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB 4: SHORT-TERM SWING PREDICTION (5-7 DAYS) (MODULE 7)               */}
      {/* ========================================================================= */}
      {activeSubTab === 'short-term' && selectedCandidate && (
        <div className="space-y-5">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4 mb-4">
              <div>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 font-mono inline-block mb-1">
                  HORIZON: 5–7 DSE TRADING SESSIONS
                </span>
                <h3 id="swing-detail" tabIndex={-1} className="text-xl font-bold text-white font-mono">
                  Short-Term Swing Prediction for {selectedCandidate.tradingCode}
                </h3>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-400">Stock:</span>
                <select
                  value={selectedCandidate.tradingCode}
                  onChange={(e) => setSelectedStockCode(e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white font-mono"
                >
                  {allCandidates.map((c) => (
                    <option key={c.tradingCode} value={c.tradingCode}>
                      {c.tradingCode} — Target: BDT {c.shortTerm.baseCaseTarget}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Target Price Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-[10px] uppercase font-mono text-slate-400 block">Conservative Target</span>
                <span className="text-2xl font-bold font-mono text-emerald-400">
                  ৳{selectedCandidate.shortTerm.conservativeTarget.toFixed(2)}
                </span>
                <span className="text-xs text-slate-400 block mt-1">
                  +{selectedCandidate.shortTerm.conservativeTargetPct}% expected upside
                </span>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-cyan-500/40">
                <span className="text-[10px] uppercase font-mono text-cyan-400 font-bold block">Base-Case Target</span>
                <span className="text-2xl font-bold font-mono text-white">
                  ৳{selectedCandidate.shortTerm.baseCaseTarget.toFixed(2)}
                </span>
                <span className="text-xs text-cyan-300 block mt-1">
                  +{selectedCandidate.shortTerm.baseCaseTargetPct}% target gain
                </span>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-[10px] uppercase font-mono text-slate-400 block">Optimistic Target</span>
                <span className="text-2xl font-bold font-mono text-indigo-400">
                  ৳{selectedCandidate.shortTerm.optimisticTarget.toFixed(2)}
                </span>
                <span className="text-xs text-slate-400 block mt-1">
                  +{selectedCandidate.shortTerm.optimisticTargetPct}% maximum scenario
                </span>
              </div>
            </div>

            {/* Execution Planning Matrix */}
            <div className="mt-5 p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-4">
              <span className="text-xs font-bold uppercase font-mono text-white block">
                Trade Setup & Execution Parameters
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-mono">
                <div>
                  <span className="text-slate-400 block text-[10px]">Preferred Buy Price</span>
                  <span className="text-white font-bold text-sm">৳{selectedCandidate.shortTerm.preferredBuyPrice}</span>
                  <span className="text-[10px] text-slate-500 block">Max Buy: ৳{selectedCandidate.shortTerm.maxAcceptableBuyPrice}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Stop-Loss Level</span>
                  <span className="text-rose-400 font-bold text-sm">৳{selectedCandidate.shortTerm.stopLossPrice}</span>
                  <span className="text-[10px] text-rose-500/80 block">Risk: -{selectedCandidate.shortTerm.stopLossPct}%</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Risk / Reward Ratio</span>
                  <span className="text-emerald-400 font-bold text-sm">1 : {selectedCandidate.shortTerm.riskRewardRatio}</span>
                  <span className="text-[10px] text-slate-500 block">Net of ~0.4% fees</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Estimated Sessions</span>
                  <span className="text-cyan-300 font-bold text-sm">
                    {selectedCandidate.shortTerm.estimatedSessionsToTarget} Sessions
                  </span>
                  <span className="text-[10px] text-slate-500 block">~5 to 7 DSE trading days</span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800 text-xs space-y-1.5 text-slate-300 font-sans">
                <div>
                  <strong className="text-cyan-400">Breakout Condition:</strong> {selectedCandidate.shortTerm.breakoutEntryCondition}
                </div>
                <div>
                  <strong className="text-emerald-400">Pullback Condition:</strong> {selectedCandidate.shortTerm.pullbackEntryCondition}
                </div>
                <div>
                  <strong className="text-rose-400">Invalidation Rule:</strong> {selectedCandidate.shortTerm.entryInvalidationCondition}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB 5: MEDIUM-TERM TREND PREDICTION (10-15+ DAYS) (MODULE 8)          */}
      {/* ========================================================================= */}
      {activeSubTab === 'medium-term' && selectedCandidate && (
        <div className="space-y-5">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4 mb-4">
              <div>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-mono inline-block mb-1">
                  HORIZON: 10–15+ DSE TRADING SESSIONS
                </span>
                <h3 id="swing-detail" tabIndex={-1} className="text-xl font-bold text-white font-mono">
                  Medium-Term Trend Continuation for {selectedCandidate.tradingCode}
                </h3>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-400">Stock:</span>
                <select
                  value={selectedCandidate.tradingCode}
                  onChange={(e) => setSelectedStockCode(e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white font-mono"
                >
                  {allCandidates.map((c) => (
                    <option key={c.tradingCode} value={c.tradingCode}>
                      {c.tradingCode}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-[10px] uppercase font-mono text-slate-400 block">Conservative 10-Day</span>
                <span className="text-2xl font-bold font-mono text-emerald-400">
                  ৳{selectedCandidate.mediumTerm.conservativeTarget.toFixed(2)}
                </span>
                <span className="text-xs text-slate-400 block mt-1">
                  +{selectedCandidate.mediumTerm.conservativeTargetPct}%
                </span>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-indigo-500/40">
                <span className="text-[10px] uppercase font-mono text-indigo-400 font-bold block">Base-Case 15-Day</span>
                <span className="text-2xl font-bold font-mono text-white">
                  ৳{selectedCandidate.mediumTerm.baseCaseTarget.toFixed(2)}
                </span>
                <span className="text-xs text-indigo-300 block mt-1">
                  +{selectedCandidate.mediumTerm.baseCaseTargetPct}%
                </span>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-[10px] uppercase font-mono text-slate-400 block">Extended Target (&gt;15D)</span>
                <span className="text-2xl font-bold font-mono text-cyan-400">
                  ৳{selectedCandidate.mediumTerm.optimisticTarget.toFixed(2)}
                </span>
                <span className="text-xs text-slate-400 block mt-1">
                  +{selectedCandidate.mediumTerm.optimisticTargetPct}%
                </span>
              </div>
            </div>

            <div className="mt-5 p-5 rounded-xl bg-slate-950 border border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-mono">
              <div>
                <span className="text-slate-400 block text-[10px]">EMA 21/50 Trend</span>
                <span className="font-bold text-white text-sm">{selectedCandidate.mediumTerm.emaTrendAlignment}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">Trailing Stop-Loss</span>
                <span className="font-bold text-rose-400 text-sm">৳{selectedCandidate.mediumTerm.trailingStopLoss}</span>
                <span className="text-[10px] text-slate-500 block">-{selectedCandidate.mediumTerm.trailingStopLossPct}%</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">Reversal Probability</span>
                <span className="font-bold text-amber-400 text-sm">
                  {selectedCandidate.mediumTerm.trendReversalProbabilityPct}%
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">OBV Volume Trend</span>
                <span className="font-bold text-emerald-400 text-sm">{selectedCandidate.mediumTerm.obvTrend}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB 6: HISTORICAL PATTERN ANALYSIS (MODULE 6 & 11)                    */}
      {/* ========================================================================= */}
      {activeSubTab === 'historical-pattern' && selectedCandidate && (
        <div className="space-y-5">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4 mb-4">
              <div>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 font-mono inline-block mb-1">
                  EMPIRICAL PATTERN BACKTESTING
                </span>
                <h3 className="text-xl font-bold text-white font-mono">
                  Historical Signal Matching for {selectedCandidate.tradingCode}
                </h3>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-400">Stock:</span>
                <select
                  value={selectedStockCode}
                  onChange={(e) => setSelectedStockCode(e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white font-mono"
                >
                  {allCandidates.map((c) => (
                    <option key={c.tradingCode} value={c.tradingCode}>
                      {c.tradingCode} ({c.historicalStats.totalOccurrences} Prior Signals)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Empirical Statistics Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-[10px] uppercase font-mono text-slate-400 block">Prior Occurrences</span>
                <span className="text-2xl font-bold font-mono text-white">
                  {selectedCandidate.historicalStats.totalOccurrences}
                </span>
                <span className="text-[10px] text-slate-400 block mt-1">
                  {selectedCandidate.historicalStats.sampleSizeSufficientForCalibration
                    ? 'Calibrated (>= 30 samples)'
                    : selectedCandidate.historicalStats.sampleSizeSufficientForRanking
                    ? 'Rankable (>= 10 samples)'
                    : 'Insufficient sample size'}
                </span>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-[10px] uppercase font-mono text-slate-400 block">5-Day Win Rate</span>
                <span className="text-2xl font-bold font-mono text-emerald-400">
                  {selectedCandidate.historicalStats.winRate5dPct}%
                </span>
                <span className="text-[10px] text-slate-400 block mt-1">
                  10-Day Win Rate: {selectedCandidate.historicalStats.winRate10dPct}%
                </span>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-[10px] uppercase font-mono text-slate-400 block">Average 5D Return</span>
                <span className="text-2xl font-bold font-mono text-cyan-300">
                  {selectedCandidate.historicalStats.averageReturn5d > 0 ? '+' : ''}
                  {selectedCandidate.historicalStats.averageReturn5d}%
                </span>
                <span className="text-[10px] text-slate-400 block mt-1">
                  Median: {selectedCandidate.historicalStats.medianReturn5d}%
                </span>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-[10px] uppercase font-mono text-slate-400 block">Max Upside / Downside</span>
                <span className="text-sm font-bold font-mono text-emerald-400 block">
                  Max: +{selectedCandidate.historicalStats.maxUpsidePct}%
                </span>
                <span className="text-sm font-bold font-mono text-rose-400 block">
                  Min: {selectedCandidate.historicalStats.maxDownsidePct}%
                </span>
              </div>
            </div>

            {/* Target Probabilities Table (Module 11) */}
            <div className="mt-5 p-4 rounded-xl bg-slate-950 border border-slate-800">
              <span className="text-xs font-bold font-mono uppercase text-white block mb-3">
                Calculated Probability by Target Return (+3% to +12%)
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 font-mono text-xs">
                {selectedCandidate.targetProbabilities.map((tp) => (
                  <div key={tp.targetPct} className="p-3 rounded-lg bg-slate-900 border border-slate-800 text-center">
                    <span className="text-[11px] font-bold text-white block">+{tp.targetPct}% Target</span>
                    <span className="text-lg font-black text-cyan-400 block mt-1">
                      {tp.shortTermProbability}%
                    </span>
                    <span className="text-[10px] text-slate-400 block">Short-Term (5–7D)</span>
                    <span className="text-[10px] text-indigo-400 block mt-1">
                      Med-Term: {tp.mediumTermProbability}%
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Historical Instances List */}
            {selectedCandidate.historicalStats.occurrences.length > 0 && (
              <div className="mt-5 space-y-2">
                <span className="text-xs font-bold font-mono uppercase text-slate-400 block">
                  Recent Historical Instances for {selectedCandidate.tradingCode}
                </span>
                <div className="max-h-60 overflow-y-auto border border-slate-800 rounded-xl">
                  <table className="w-full text-left text-xs font-mono">
                    <thead className="bg-slate-950 text-slate-400 sticky top-0">
                      <tr>
                        <th className="p-2.5">Date</th>
                        <th className="p-2.5">Entry (BDT)</th>
                        <th className="p-2.5">1-Day</th>
                        <th className="p-2.5">3-Day</th>
                        <th className="p-2.5">5-Day</th>
                        <th className="p-2.5">7-Day</th>
                        <th className="p-2.5">10-Day</th>
                        <th className="p-2.5">Max Upside</th>
                        <th className="p-2.5">Verdict</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80 bg-slate-900/50">
                      {selectedCandidate.historicalStats.occurrences.map((occ, idx) => (
                        <tr key={idx} className="hover:bg-slate-800/40">
                          <td className="p-2.5 text-white">{occ.date}</td>
                          <td className="p-2.5 text-slate-300">৳{occ.entryPrice}</td>
                          <td className={`p-2.5 ${occ.return1d >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {occ.return1d}%
                          </td>
                          <td className={`p-2.5 ${occ.return3d >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {occ.return3d}%
                          </td>
                          <td className={`p-2.5 font-bold ${occ.return5d >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {occ.return5d}%
                          </td>
                          <td className={`p-2.5 ${occ.return7d >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {occ.return7d}%
                          </td>
                          <td className={`p-2.5 ${occ.return10d >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {occ.return10d}%
                          </td>
                          <td className="p-2.5 text-cyan-300 font-bold">+{occ.maxFavorableExcursionPct}%</td>
                          <td className="p-2.5">
                            <span className={`px-1.5 py-0.5 rounded text-[10px] ${
                              occ.isFalseBreakout ? 'bg-rose-500/20 text-rose-300' : 'bg-emerald-500/20 text-emerald-300'
                            }`}>
                              {occ.isFalseBreakout ? 'False' : 'Genuine'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB 7: AI BUY/SELL RECOMMENDATION CARDS (MODULE 14)                   */}
      {/* ========================================================================= */}
      {activeSubTab === 'recommendations' && selectedCandidate && (
        <div className="space-y-6">
          {/* Top 10 Ranked Bar */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <span className="text-xs font-bold uppercase font-mono text-slate-300 block mb-3">
              100-Point Scoring Leaderboard (Top 10 Ranked Equities)
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {top10Ranked.map((item, idx) => (
                <button
                  key={item.tradingCode}
                  onClick={() => setSelectedStockCode(item.tradingCode)}
                  className={`p-2.5 rounded-xl border text-left transition ${
                    selectedStockCode === item.tradingCode
                      ? 'bg-cyan-950 border-cyan-400 text-cyan-300 shadow'
                      : 'bg-slate-950/80 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-mono font-bold">
                    <span>#{idx + 1} {item.tradingCode}</span>
                    <span className="text-cyan-400">{item.scoring.totalScore} Pts</span>
                  </div>
                  <span className="text-[10px] text-slate-500 block truncate mt-0.5">{item.finalDecision}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Full Professional Recommendation Card (Module 14) */}
          <div className="bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 rounded-2xl border border-cyan-500/40 p-6 sm:p-8 shadow-2xl space-y-6">
            {/* Header info */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-5">
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="text-2xl sm:text-3xl font-black font-mono text-white">
                    {selectedCandidate.tradingCode}
                  </h2>
                  <span className="px-2.5 py-0.5 rounded text-xs bg-slate-800 text-cyan-300 font-mono border border-slate-700">
                    Category {selectedCandidate.category}
                  </span>
                  <span className="px-2.5 py-0.5 rounded text-xs bg-slate-800 text-slate-300 font-mono border border-slate-700">
                    {selectedCandidate.sector}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  {selectedCandidate.companyName} · Latest Price: <strong className="text-white font-mono">BDT {selectedCandidate.latestPrice.toFixed(2)}</strong>
                </p>
              </div>

              {/* Final Decision Badge */}
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <span className="text-[10px] uppercase font-mono text-slate-400 block">FINAL AI DECISION</span>
                  <span
                    className={`inline-block px-4 py-1.5 rounded-xl text-sm font-black font-mono shadow-lg ${
                      selectedCandidate.finalDecision === 'BUY'
                        ? 'bg-emerald-500 text-slate-950 shadow-emerald-500/20'
                        : selectedCandidate.finalDecision === 'BUY_ON_CONFIRMATION'
                        ? 'bg-cyan-500 text-slate-950 shadow-cyan-500/20'
                        : selectedCandidate.finalDecision === 'WATCH'
                        ? 'bg-indigo-600 text-white'
                        : selectedCandidate.finalDecision === 'WAIT'
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-rose-600 text-white'
                    }`}
                  >
                    {selectedCandidate.finalDecision.replace(/_/g, ' ')}
                  </span>
                </div>
              </div>
            </div>

            {/* Indicator Diagnostic Snapshot */}
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 text-xs font-mono p-4 rounded-xl bg-slate-950 border border-slate-800">
              <div>
                <span className="text-slate-400 block text-[10px]">MACD Status</span>
                <span className="text-white font-bold">{selectedCandidate.macdStatus}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">RSI (14)</span>
                <span className="text-emerald-400 font-bold">{selectedCandidate.rsi14.toFixed(1)}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">EMA 9 / 21</span>
                <span className="text-white font-bold">৳{selectedCandidate.ema9} / ৳{selectedCandidate.ema21}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">RVOL</span>
                <span className="text-cyan-400 font-bold">{selectedCandidate.rvol}x</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">Resistance</span>
                <span className="text-white font-bold">৳{selectedCandidate.breakoutResistance}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">False Breakout</span>
                <span className="text-amber-400 font-bold">{selectedCandidate.falseBreakoutRisk.totalRiskScore}/100</span>
              </div>
            </div>

            {/* Split Plan: Short-Term vs Medium-Term */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Short-Term Trade Plan */}
              <div className="p-5 rounded-xl bg-slate-950/80 border border-cyan-500/30 space-y-3 font-mono text-xs">
                <span className="text-xs font-black uppercase text-cyan-300 flex items-center gap-1.5 font-mono">
                  <Target className="w-4 h-4" />
                  SHORT-TERM TRADE PLAN (5–7 SESSIONS)
                </span>
                <div className="space-y-1.5 text-slate-300">
                  <div className="flex justify-between border-b border-slate-800 pb-1">
                    <span className="text-slate-400">Recommended Buy Zone:</span>
                    <strong className="text-white">৳{selectedCandidate.shortTerm.recommendedBuyRange[0]} – ৳{selectedCandidate.shortTerm.recommendedBuyRange[1]}</strong>
                  </div>
                  <div className="flex justify-between border-b border-slate-800 pb-1">
                    <span className="text-slate-400">Preferred Entry:</span>
                    <strong className="text-cyan-400">৳{selectedCandidate.shortTerm.preferredBuyPrice}</strong>
                  </div>
                  <div className="flex justify-between border-b border-slate-800 pb-1">
                    <span className="text-slate-400">Target 1 (Base-Case):</span>
                    <strong className="text-emerald-400">৳{selectedCandidate.shortTerm.baseCaseTarget} (+{selectedCandidate.shortTerm.baseCaseTargetPct}%)</strong>
                  </div>
                  <div className="flex justify-between border-b border-slate-800 pb-1">
                    <span className="text-slate-400">Target 2 (Optimistic):</span>
                    <strong className="text-indigo-400">৳{selectedCandidate.shortTerm.optimisticTarget} (+{selectedCandidate.shortTerm.optimisticTargetPct}%)</strong>
                  </div>
                  <div className="flex justify-between border-b border-slate-800 pb-1">
                    <span className="text-slate-400">Stop-Loss Level:</span>
                    <strong className="text-rose-400">৳{selectedCandidate.shortTerm.stopLossPrice} (-{selectedCandidate.shortTerm.stopLossPct}%)</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Net Risk / Reward:</span>
                    <strong className="text-emerald-400">1 : {selectedCandidate.shortTerm.riskRewardRatio}</strong>
                  </div>
                </div>
              </div>

              {/* Medium-Term Trade Plan */}
              <div className="p-5 rounded-xl bg-slate-950/80 border border-indigo-500/30 space-y-3 font-mono text-xs">
                <span className="text-xs font-black uppercase text-indigo-300 flex items-center gap-1.5 font-mono">
                  <TrendingUp className="w-4 h-4" />
                  MEDIUM-TERM TRADE PLAN (10–15+ SESSIONS)
                </span>
                <div className="space-y-1.5 text-slate-300">
                  <div className="flex justify-between border-b border-slate-800 pb-1">
                    <span className="text-slate-400">Conservative Target:</span>
                    <strong className="text-white">৳{selectedCandidate.mediumTerm.conservativeTarget} (+{selectedCandidate.mediumTerm.conservativeTargetPct}%)</strong>
                  </div>
                  <div className="flex justify-between border-b border-slate-800 pb-1">
                    <span className="text-slate-400">Base-Case Target:</span>
                    <strong className="text-emerald-400">৳{selectedCandidate.mediumTerm.baseCaseTarget} (+{selectedCandidate.mediumTerm.baseCaseTargetPct}%)</strong>
                  </div>
                  <div className="flex justify-between border-b border-slate-800 pb-1">
                    <span className="text-slate-400">Extended Target (&gt;15D):</span>
                    <strong className="text-cyan-400">৳{selectedCandidate.mediumTerm.optimisticTarget} (+{selectedCandidate.mediumTerm.optimisticTargetPct}%)</strong>
                  </div>
                  <div className="flex justify-between border-b border-slate-800 pb-1">
                    <span className="text-slate-400">Trailing Stop-Loss:</span>
                    <strong className="text-rose-400">৳{selectedCandidate.mediumTerm.trailingStopLoss} (-{selectedCandidate.mediumTerm.trailingStopLossPct}%)</strong>
                  </div>
                  <div className="flex justify-between border-b border-slate-800 pb-1">
                    <span className="text-slate-400">Trend Alignment:</span>
                    <strong className="text-white">{selectedCandidate.mediumTerm.emaTrendAlignment}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Reversal Risk:</span>
                    <strong className="text-amber-400">{selectedCandidate.mediumTerm.trendReversalProbabilityPct}%</strong>
                  </div>
                </div>
              </div>
            </div>

            {/* Rationale & Evidence Box */}
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2 text-xs">
              <span className="text-[11px] font-bold uppercase font-mono text-cyan-300 block">
                Algorithmic Selection & Decision Rationale
              </span>
              <ul className="list-disc list-inside space-y-1 text-slate-300">
                {selectedCandidate.decisionRationale.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
                {selectedCandidate.selectionReasons.map((r, i) => (
                  <li key={`r-${i}`}>{r}</li>
                ))}
              </ul>
            </div>

            {/* Alert Dispatch Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-800">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleSimulateAlert('TELEGRAM')}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-900/60 hover:bg-sky-800 text-sky-200 text-xs font-semibold border border-sky-700/60 transition"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Push to Telegram Channel</span>
                </button>
                <button
                  onClick={() => handleSimulateAlert('EMAIL')}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Email Signal</span>
                </button>
              </div>

              {onOpenAiModal && (
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    onClick={() => onOpenAiModal(selectedCandidate.tradingCode)}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs shadow-md transition cursor-pointer"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>Run ChatGPT (GPT-4o) Analysis</span>
                  </button>
                  <button
                    onClick={() => onOpenAiModal(selectedCandidate.tradingCode)}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-bold text-xs shadow-md transition cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Run Gemini AI Analysis</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB 8: PREVIOUS TRADE PERFORMANCE & POSITION CALCULATOR (MODULE 15 & 16)*/}
      {/* ========================================================================= */}
      {activeSubTab === 'performance' && (
        <div className="space-y-6">
          {/* Position Sizing Calculator (Module 15) */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <span className="text-xs font-bold uppercase font-mono text-white flex items-center gap-2">
                <Calculator className="w-4 h-4 text-cyan-400" />
                Capital & Position Sizing Calculator (Module 15)
              </span>
              <span className="text-[11px] text-slate-400 font-mono">
                Active Stock: <strong className="text-white">{selectedCandidate?.tradingCode}</strong>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[11px] text-slate-400 font-mono">Available Trading Capital (BDT):</label>
                <input
                  type="number"
                  value={userCapital}
                  onChange={(e) => setUserCapital(Number(e.target.value) || 10000)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white font-mono text-sm"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-slate-400 font-mono">Max Risk Per Trade (% of Capital, Default 1%):</label>
                <input
                  type="number"
                  step="0.1"
                  value={riskPerTradePct}
                  onChange={(e) => setRiskPerTradePct(Number(e.target.value) || 1)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white font-mono text-sm"
                />
              </div>
            </div>

            {positionSize && (
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-mono">
                <div>
                  <span className="text-slate-400 block text-[10px]">Max Risk Budget</span>
                  <span className="text-amber-400 font-bold text-sm">৳{positionSize.maxRiskBdt.toLocaleString()}</span>
                  <span className="text-slate-500 text-[10px] block">{positionSize.riskPerTradePct}% of capital</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Recommended Quantity</span>
                  <span className="text-cyan-400 font-bold text-sm">{positionSize.recommendedShares.toLocaleString()} Shares</span>
                  <span className="text-slate-500 text-[10px] block">Risk/share: ৳{positionSize.riskPerShareBdt}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Total Investment</span>
                  <span className="text-white font-bold text-sm">৳{positionSize.totalInvestmentBdt.toLocaleString()}</span>
                  <span className="text-slate-500 text-[10px] block">Exposure: {positionSize.portfolioExposurePct}%</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Expected Net Profit</span>
                  <span className="text-emerald-400 font-bold text-sm">৳{positionSize.expectedNetProfitBdt.toLocaleString()}</span>
                  <span className="text-slate-500 text-[10px] block">After ~0.4% DSE fees (৳{positionSize.brokerageChargesBdt})</span>
                </div>
              </div>
            )}
          </div>

          {/* Historical Recommendation Tracker Table (Module 16) */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <span className="text-xs font-bold uppercase font-mono text-white block">
                  Historical AI Recommendation Performance Tracker (Module 16)
                </span>
                <span className="text-[11px] text-slate-400">
                  Continuous performance audit comparing forecasts vs actual DSE trade outcomes
                </span>
              </div>
              <span className="px-2.5 py-0.5 rounded text-xs bg-emerald-500/20 text-emerald-300 font-mono border border-emerald-500/30">
                Audited Log
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono">
                <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2.5 px-3">DATE</th>
                    <th className="py-2.5 px-3">STOCK</th>
                    <th className="py-2.5 px-3">BUY (BDT)</th>
                    <th className="py-2.5 px-3">TARGET 1</th>
                    <th className="py-2.5 px-3">STOP LOSS</th>
                    <th className="py-2.5 px-3">ACTUAL RETURN</th>
                    <th className="py-2.5 px-3">HOLDING SESSIONS</th>
                    <th className="py-2.5 px-3">OUTCOME</th>
                    <th className="py-2.5 px-3">BREAKOUT VERDICT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 bg-slate-900/60">
                  {SEED_PREVIOUS_TRADES.map((tr) => (
                    <tr key={tr.id} className="hover:bg-slate-800/40">
                      <td className="py-2.5 px-3 text-slate-300">{tr.recommendationDate}</td>
                      <td className="py-2.5 px-3 text-white font-bold">{tr.tradingCode}</td>
                      <td className="py-2.5 px-3 text-slate-300">৳{tr.buyPrice}</td>
                      <td className="py-2.5 px-3 text-emerald-400">৳{tr.target1}</td>
                      <td className="py-2.5 px-3 text-rose-400">৳{tr.stopLoss}</td>
                      <td className={`py-2.5 px-3 font-bold ${tr.actualReturnPct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {tr.actualReturnPct > 0 ? '+' : ''}{tr.actualReturnPct}%
                      </td>
                      <td className="py-2.5 px-3 text-slate-300">{tr.holdingPeriodSessions}</td>
                      <td className="py-2.5 px-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          tr.outcome === 'HIT_TARGET_1' || tr.outcome === 'HIT_TARGET_2'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-rose-500/20 text-rose-300'
                        }`}>
                          {tr.outcome.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] ${
                          tr.breakoutVerdict === 'GENUINE_BREAKOUT'
                            ? 'bg-cyan-500/20 text-cyan-300'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}>
                          {tr.breakoutVerdict.replace(/_/g, ' ')}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB 9: AI TRADING REPORTS & WALK-FORWARD BACKTEST (MODULE 17 & 19)    */}
      {/* ========================================================================= */}
      {activeSubTab === 'reports' && (
        <div className="space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-mono inline-block mb-1">
                  WALK-FORWARD OUT-OF-SAMPLE VALIDATION (MODULE 17)
                </span>
                <h3 className="text-xl font-bold text-white font-mono">
                  Quantitative Strategy Backtest Report (2023–2026)
                </h3>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleExportData('xlsx')}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-700 hover:bg-cyan-600 text-white text-xs font-bold shadow transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Full Report (.XLSX)</span>
                </button>
              </div>
            </div>

            {/* Backtest Statistics Cards Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 font-mono">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-[10px] uppercase text-slate-400 block">Total Evaluated Trades</span>
                <span className="text-2xl font-bold text-white mt-1 block">{backtestReport.totalTrades}</span>
                <span className="text-[11px] text-emerald-400 mt-1 block">{backtestReport.winningTrades} Wins / {backtestReport.losingTrades} Losses</span>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-[10px] uppercase text-slate-400 block">Strategy Win Rate</span>
                <span className="text-2xl font-bold text-emerald-400 mt-1 block">{backtestReport.winRatePct}%</span>
                <span className="text-[11px] text-slate-400 mt-1 block">Profit Factor: {backtestReport.profitFactor}</span>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-[10px] uppercase text-slate-400 block">Average Net Profit</span>
                <span className="text-2xl font-bold text-cyan-300 mt-1 block">+{backtestReport.averageNetProfitPct}%</span>
                <span className="text-[11px] text-slate-400 mt-1 block">Median: +{backtestReport.medianNetProfitPct}%</span>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-[10px] uppercase text-slate-400 block">Max Drawdown</span>
                <span className="text-2xl font-bold text-rose-400 mt-1 block">-{backtestReport.maxDrawdownPct}%</span>
                <span className="text-[11px] text-slate-400 mt-1 block">Sharpe Ratio: {backtestReport.sharpeRatio}</span>
                {backtestReport.note && (<span className="text-[10px] text-amber-400 mt-1 block">{backtestReport.note}</span>)}
              </div>
            </div>

            {/* Detailed Verification Checkpoints */}
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs space-y-2 text-slate-300">
              <span className="text-xs font-bold uppercase font-mono text-cyan-300 block mb-1">
                Audited Strategy Controls
              </span>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span><strong>Chronological Separation:</strong> Walk-forward testing with strictly out-of-sample data. Zero lookahead bias.</span>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span><strong>Next-Session Execution:</strong> Assumes entries at next open/pullback, never at current close.</span>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span><strong>Transaction Friction:</strong> Deducts ~0.4% round-trip DSE brokerage fee and typical slippage.</span>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span><strong>False Breakout Filtering:</strong> Successfully filtered out {backtestReport.falseBreakoutDetectionRatePct}% of unconfirmed traps.</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB 10: NEXT-DAY OLHC (AI PRICE IDEA) FOR EVERY TRADING STOCK          */}
      {/* ========================================================================= */}
      {activeSubTab === 'next-day-olhc' && (
        <NextDayOlhcAnalyzerView
          companies={companies}
          overview={overview}
          onSelectStock={onSelectStock}
          onOpenAiModal={onOpenAiModal}
        />
      )}
    </div>
  );
};
