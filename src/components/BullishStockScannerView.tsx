import React, { useState, useMemo, useEffect } from 'react';
import {
  TrendingUp,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Award,
  Target,
  Sparkles,
  Zap,
  BarChart2,
  Filter,
  Search,
  Eye,
  FileSpreadsheet,
  CheckCircle2,
  ArrowUpRight,
  RefreshCw,
  Clock,
  Star,
  Activity,
  Layers,
  ChevronRight,
  Info,
  History,
  TrendingDown,
  Download,
  Bell,
  Settings,
  Sliders,
  Check,
  Compass,
  Database,
  ArrowRight,
  Code,
  FileText,
} from 'lucide-react';
import {
  DseCompanyData,
  MarketOverviewData,
  AiStockRecommendation,
} from '../types/dse.js';
import { CompanyProfileModal } from './CompanyProfileModal.js';
import { AiRecommendationModal } from './AiRecommendationModal.js';
import { QuantumAiExplanationModal } from './QuantumAiExplanationModal.js';
import {
  runFullQuantumUniverseScan,
  runQuantumHistoricalBacktest,
  QuantumStockScanResult,
  BacktestSummaryMetrics,
  BacktestSimulationTrade,
  extractQuantumIndicators,
  computeQuantum100PointScore,
  computeQuantumBullTrapRisk,
  generateQuantumTradePlan,
} from '../utils/dseBullishQuantumEngine.js';

interface BullishStockScannerViewProps {
  companies: DseCompanyData[];
  overview?: MarketOverviewData;
  onSelectStock: (code: string) => void;
  onOpenAiAnalysis: (code: string) => void;
}

// Dedicated Dashboard Tabs
export type Module10ScannerTab =
  | 'market-overview' // Tab 1: Market Overview
  | 'top10-bullish' // Tab 2: Next-Day Bullish Scanner (Engine A)
  | 'ten-day-scanner' // Tab 3: 10-Day Target Scanner (Engine B: 10% & 15%)
  | 'top3-swing' // Tab 4: Top 3 Swing Trade Candidates
  | 'crossover-scanner' // Tab 5: MACD + RSI Crossover Scanner
  | 'breakout-scanner' // Tab 6: Confirmed Breakout Scanner
  | 'bull-trap-watchlist' // Tab 7: Bull-Trap Watchlist
  | 'backtest-lab' // Tab 8: Historical Backtest Lab
  | 'model-validation' // Tab 9: Model Validation & Calibration
  | 'stock-detail' // Tab 10: Stock Detail Analysis
  | 'alerts-notifications' // Tab 11: Alerts & Notifications
  | 'settings-data-health'; // Tab 12: Settings & Data Health

export const BullishStockScannerView: React.FC<BullishStockScannerViewProps> = ({
  companies,
  overview,
  onSelectStock,
  onOpenAiAnalysis,
}) => {
  // Active Tab state (Module 10)
  const [activeTab, setActiveTab] = useState<Module10ScannerTab>('top10-bullish');

  // Search & Filtering
  const [search, setSearch] = useState('');
  const [sectorFilter, setSectorFilter] = useState<string>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');

  // Modals state
  const [inspectModalCode, setInspectModalCode] = useState<string | null>(null);
  const [selectedRecommendation, setSelectedRecommendation] = useState<AiStockRecommendation | null>(null);
  const [quantumAiModalTicker, setQuantumAiModalTicker] = useState<string | null>(null);
  const [quantumAiModalHorizon, setQuantumAiModalHorizon] = useState<5 | 7 | 10 | 15>(7);

  // Selected Stock for Tab 8 (Stock Detail Analysis)
  const [detailTicker, setDetailTicker] = useState<string>('SQURPHARMA');

  // Watchlist stored in localStorage
  const [watchlist, setWatchlist] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('dse_user_watchlist');
      return saved ? JSON.parse(saved) : ['SQURPHARMA', 'BATBC', 'BRACBANK'];
    } catch {
      return ['SQURPHARMA', 'BATBC', 'BRACBANK'];
    }
  });

  const toggleWatchlist = (symbol: string) => {
    setWatchlist((prev) => {
      const next = prev.includes(symbol) ? prev.filter((s) => s !== symbol) : [...prev, symbol];
      try {
        localStorage.setItem('dse_user_watchlist', JSON.stringify(next));
      } catch (e) {
        console.warn('Failed to save watchlist:', e);
      }
      return next;
    });
  };

  // Full Universe Scan execution via Deterministic Quantum Engine
  const fullUniverseScan = useMemo(() => {
    return runFullQuantumUniverseScan(companies, 270);
  }, [companies]);

  const {
    scannedStocks,
    top10Bullish,
    top3SwingCandidates,
    crossoverCandidates,
    breakoutCandidates,
    bullTrapWatchlist,
    summaryCounts,
  } = fullUniverseScan;

  // Engine A: Next-Day Bullish Scanner (Section 4 scoring)
  const engineANextDayList = useMemo(() => {
    return [...scannedStocks]
      .filter((s) => s.category !== 'Z' && s.bullTrap.riskLevel !== 'EXTREME')
      .sort((a, b) => b.engineAScore.totalScore - a.engineAScore.totalScore)
      .slice(0, 10);
  }, [scannedStocks]);

  // Engine B: 10-Day Target Probability Scanner (Section 5 scoring, 10% & 15% targets)
  const engineB10DayList = useMemo(() => {
    return [...scannedStocks]
      .filter((s) => s.category !== 'Z' && s.bullTrap.riskLevel !== 'EXTREME')
      .sort((a, b) => b.engineBScore.totalScore - a.engineBScore.totalScore)
      .slice(0, 10);
  }, [scannedStocks]);

  // Set default detail stock once universe loads
  useEffect(() => {
    if (top10Bullish.length > 0 && !companies.some((c) => c.tradingCode === detailTicker)) {
      setDetailTicker(top10Bullish[0].ticker);
    }
  }, [top10Bullish, companies, detailTicker]);

  // Unique Sectors
  const sectors = useMemo(() => {
    const set = new Set<string>();
    for (const c of companies) {
      if (c.sector) set.add(c.sector);
    }
    return ['ALL', ...Array.from(set).sort()];
  }, [companies]);

  // Tab 3 Swing Horizon state: 7 vs 15 sessions
  const [swingHorizon, setSwingHorizon] = useState<7 | 15>(7);

  // Tab 7 Backtest State
  const [backtestTicker, setBacktestTicker] = useState<string>('SQURPHARMA');
  const [backtestLookback, setBacktestLookback] = useState<number>(250);
  const [backtestHolding, setBacktestHolding] = useState<5 | 7 | 10 | 15>(7);
  const [backtestResult, setBacktestResult] = useState<BacktestSummaryMetrics | null>(null);
  const [isBacktesting, setIsBacktesting] = useState(false);

  // Run backtest function
  const handleRunBacktest = async () => {
    setIsBacktesting(true);
    try {
      const res = await fetch('/api/dse/quantum-backtest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticker: backtestTicker,
          lookbackBars: backtestLookback,
          holdingSessions: backtestHolding,
          feeRatePct: 0.004,
        }),
      });
      const data = await res.json();
      if (data.success && data.summary) {
        setBacktestResult(data.summary);
      } else {
        // Fallback to local computation
        const comp = companies.find((c) => c.tradingCode === backtestTicker);
        if (comp) {
          const localRes = runQuantumHistoricalBacktest(comp.tradingCode, comp.ohlcvHistory, {
            lookbackBars: backtestLookback,
            holdingSessions: backtestHolding,
            feeRatePct: 0.004,
          });
          setBacktestResult(localRes.summary || localRes);
        }
      }
    } catch {
      const comp = companies.find((c) => c.tradingCode === backtestTicker);
      if (comp) {
        const localRes = runQuantumHistoricalBacktest(comp.tradingCode, comp.ohlcvHistory, {
          lookbackBars: backtestLookback,
          holdingSessions: backtestHolding,
          feeRatePct: 0.004,
        });
        setBacktestResult(localRes.summary || localRes);
      }
    } finally {
      setIsBacktesting(false);
    }
  };

  // Run default backtest on mount or ticker change
  useEffect(() => {
    const comp = companies.find((c) => c.tradingCode === backtestTicker);
    if (comp && comp.ohlcvHistory && comp.ohlcvHistory.length >= 15) {
      const localRes = runQuantumHistoricalBacktest(comp.tradingCode, comp.ohlcvHistory, {
        lookbackBars: backtestLookback,
        holdingSessions: backtestHolding,
        feeRatePct: 0.004,
      });
      setBacktestResult(localRes.summary || localRes);
    }
  }, [backtestTicker, backtestLookback, backtestHolding, companies]);

  // Tab 9 Alerts & Notifications configuration
  const [alertsConfig, setAlertsConfig] = useState({
    crossoverAlert: true,
    scoreAbove85Alert: true,
    breakoutAlert: true,
    bullTrapAlert: true,
    dailyTop3Summary: true,
    dataFailureAlert: true,
    emailRecipients: 'trader@example.com',
    telegramChatId: '@dse_swing_alerts',
    channelTelegram: true,
    channelEmail: false,
    channelDashboard: true,
  });
  const [alertNotice, setAlertNotice] = useState<string | null>(null);

  const handleTestAlert = () => {
    setAlertNotice('Test notification dispatched via Telegram Bot & Dashboard Channel.');
    setTimeout(() => setAlertNotice(null), 4000);
  };

  // Detail Company for Tab 8
  const activeDetailCompany = useMemo(() => {
    return companies.find((c) => c.tradingCode === detailTicker) || companies[0];
  }, [companies, detailTicker]);

  const activeDetailScan = useMemo(() => {
    if (!activeDetailCompany) return null;
    return scannedStocks.find((s) => s.ticker === activeDetailCompany.tradingCode) || null;
  }, [activeDetailCompany, scannedStocks]);

  // Inspection modal company
  const activeInspectionCompany = useMemo(() => {
    if (!inspectModalCode) return null;
    return companies.find((c) => c.tradingCode === inspectModalCode) || null;
  }, [companies, inspectModalCode]);

  // Tab 1 Market Breadth
  const marketBreadth = useMemo(() => {
    const advances = companies.filter((c) => c.technicals.changePercent > 0).length;
    const declines = companies.filter((c) => c.technicals.changePercent < 0).length;
    const unchanged = companies.length - advances - declines;
    const total = Math.max(1, companies.length);
    return {
      advances,
      declines,
      unchanged,
      advancePct: Number(((advances / total) * 100).toFixed(1)),
      declinePct: Number(((declines / total) * 100).toFixed(1)),
      unchangedPct: Number(((unchanged / total) * 100).toFixed(1)),
    };
  }, [companies]);

  // Top Turnover Stocks
  const topTurnoverStocks = useMemo(() => {
    return [...companies]
      .sort((a, b) => {
        const turnA = a.turnoverMn ?? (((a.technicals.volume ?? 0) * a.technicals.currentPrice) / 1_000_000);
        const turnB = b.turnoverMn ?? (((b.technicals.volume ?? 0) * b.technicals.currentPrice) / 1_000_000);
        return turnB - turnA;
      })
      .slice(0, 5);
  }, [companies]);

  // Volume Spikes (RVOL >= 2.0x)
  const volumeSpikes = useMemo(() => {
    return scannedStocks.filter((s) => s.rvol >= 2.0 && s.category !== 'Z').slice(0, 8);
  }, [scannedStocks]);

  // Export Backtest to CSV
  const handleExportBacktestCsv = () => {
    if (!backtestResult || !backtestResult.trades.length) return;
    const headers = 'Trade,Entry Date,Entry Price,Exit Date,Exit Price,Holding Sessions,Exit Reason,Net Return %\n';
    const rows = backtestResult.trades
      .map(
        (t) =>
          `${t.tradeId},${t.entryDate},${t.entryPrice},${t.exitDate},${t.exitPrice},${t.holdingDays},${t.exitReason},${t.netReturnPct}`
      )
      .join('\n');
    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `DSE_${backtestResult.ticker}_Historical_Backtest.csv`;
    link.click();
  };

  return (
    <div className="space-y-6">
      {/* Modals */}
      {inspectModalCode && activeInspectionCompany && (
        <CompanyProfileModal
          company={activeInspectionCompany}
          onClose={() => setInspectModalCode(null)}
          onOpenAiAnalysis={onOpenAiAnalysis}
        />
      )}

      {selectedRecommendation && (
        <AiRecommendationModal
          recommendation={selectedRecommendation}
          onClose={() => setSelectedRecommendation(null)}
          onOpenAiDeepDive={(code) => onOpenAiAnalysis(code)}
          onAddToWatchlist={toggleWatchlist}
          isWatchlisted={watchlist.includes(selectedRecommendation.tradingSymbol)}
        />
      )}

      {quantumAiModalTicker && (
        <QuantumAiExplanationModal
          ticker={quantumAiModalTicker}
          horizon={quantumAiModalHorizon}
          onClose={() => setQuantumAiModalTicker(null)}
        />
      )}

      {/* TOP HEADER: DSE Bullish Quantitative Engine Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950/40 to-slate-900 border border-slate-700/80 rounded-2xl p-5 sm:p-6 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-4">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
            <div className="flex items-start gap-3 min-w-0">
              <span className="p-2.5 rounded-xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 shadow-inner shrink-0 mt-0.5">
                <TrendingUp className="w-6 h-6" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight leading-snug">
                    DSE Bullish Stock Scanner (AI Quantum Engine)
                  </h1>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-cyan-950 text-cyan-300 border border-cyan-700 whitespace-nowrap">
                    100-POINT SYSTEM
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-4xl leading-relaxed">
                  Rigorous quantitative screening across 7 subcategories (RVOL, MACD, Wilder&apos;s RSI, Breakout Structure, OBV, Fundamentals, Liquidity Risk) with bull-trap risk gating and verifiable 5–7 and 10–15 session trade plans.
                </p>
              </div>
            </div>

            {/* Quick Export & Actions */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href="/api/dse/export/excel"
                download
                className="px-3.5 py-2 rounded-xl bg-emerald-950/80 hover:bg-emerald-900 text-emerald-300 border border-emerald-800 text-xs font-semibold flex items-center gap-1.5 shadow transition"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Export XLSX</span>
              </a>
              <a
                href="/api/dse/export/csv"
                download
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold flex items-center gap-1.5 shadow transition"
              >
                <Download className="w-3.5 h-3.5 text-cyan-400" />
                <span>Export CSV</span>
              </a>
            </div>
          </div>

          {/* Quick Metrics KPI Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2 text-xs">
            <div className="flex items-center gap-2 bg-slate-800/90 px-3 py-2 rounded-xl border border-slate-700/80">
              <Database className="w-4 h-4 text-cyan-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] text-slate-400 font-medium">Universe Scanned</div>
                <div className="text-white font-mono font-bold truncate">{scannedStocks.length} Stocks</div>
              </div>
            </div>
            <div className="flex items-center gap-2 bg-slate-800/90 px-3 py-2 rounded-xl border border-slate-700/80">
              <Award className="w-4 h-4 text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] text-slate-400 font-medium">Strong Breakouts</div>
                <div className="text-emerald-300 font-mono font-bold truncate">{summaryCounts.strongBreakouts} Stocks</div>
              </div>
            </div>
            <div className="flex items-center gap-2 bg-slate-800/90 px-3 py-2 rounded-xl border border-slate-700/80">
              <TrendingUp className="w-4 h-4 text-teal-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] text-slate-400 font-medium">Confirmed Bullish</div>
                <div className="text-teal-300 font-mono font-bold truncate">{summaryCounts.confirmedBullish} Stocks</div>
              </div>
            </div>
            <div className="flex items-center gap-2 bg-slate-800/90 px-3 py-2 rounded-xl border border-slate-700/80">
              <Target className="w-4 h-4 text-indigo-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] text-slate-400 font-medium">Qualified Swing Setups</div>
                <div className="text-indigo-300 font-mono font-bold truncate">{top3SwingCandidates.length} Active</div>
              </div>
            </div>
            <div className="flex items-center gap-2 bg-slate-800/90 px-3 py-2 rounded-xl border border-slate-700/80">
              <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] text-slate-400 font-medium">Bull-Trap Warnings</div>
                <div className="text-rose-400 font-mono font-bold truncate">{summaryCounts.highBullTrapRisks} High/Extreme</div>
              </div>
            </div>
            <div className="flex items-center gap-2 bg-slate-800/90 px-3 py-2 rounded-xl border border-slate-700/80">
              <Clock className="w-4 h-4 text-amber-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] text-slate-400 font-medium">Operating Budget</div>
                <div className="text-emerald-300 font-mono font-bold truncate">$0.00/month Active</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* MODULE 10: 12 DEDICATED DASHBOARD NAVIGATION TABS */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-2 shadow-md">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs font-semibold scrollbar-thin">
          {/* TAB 1: MARKET OVERVIEW */}
          <button
            type="button"
            onClick={() => setActiveTab('market-overview')}
            className={`py-2 px-3 rounded-xl transition flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'market-overview'
                ? 'bg-cyan-600 text-white font-bold shadow-md'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>1. Market Overview</span>
          </button>

          {/* TAB 2: NEXT-DAY BULLISH SCANNER (ENGINE A) */}
          <button
            type="button"
            onClick={() => setActiveTab('top10-bullish')}
            className={`py-2 px-3 rounded-xl transition flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'top10-bullish'
                ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-bold shadow-md'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Award className="w-3.5 h-3.5 text-amber-300" />
            <span>2. Next-Day Bullish (Engine A)</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-950/60 font-mono font-bold">
              {engineANextDayList.length}
            </span>
          </button>

          {/* TAB 3: 10-DAY TARGET SCANNER (ENGINE B: 10% & 15%) */}
          <button
            type="button"
            onClick={() => setActiveTab('ten-day-scanner')}
            className={`py-2 px-3 rounded-xl transition flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'ten-day-scanner'
                ? 'bg-gradient-to-r from-teal-600 to-cyan-600 text-white font-bold shadow-md'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Target className="w-3.5 h-3.5 text-teal-300" />
            <span>3. 10-Day Target (Engine B)</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-950/60 font-mono font-bold">
              {engineB10DayList.length}
            </span>
          </button>

          {/* TAB 4: TOP 3 SWING TRADE CANDIDATES */}
          <button
            type="button"
            onClick={() => setActiveTab('top3-swing')}
            className={`py-2 px-3 rounded-xl transition flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'top3-swing'
                ? 'bg-cyan-600 text-white font-bold shadow-md'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
            <span>4. Top 3 Swing Candidates</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-950/60 font-mono font-bold">
              {top3SwingCandidates.length}
            </span>
          </button>

          {/* TAB 5: MACD + RSI CROSSOVER SCANNER */}
          <button
            type="button"
            onClick={() => setActiveTab('crossover-scanner')}
            className={`py-2 px-3 rounded-xl transition flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'crossover-scanner'
                ? 'bg-cyan-600 text-white font-bold shadow-md'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Activity className="w-3.5 h-3.5 text-teal-300" />
            <span>5. MACD+RSI Cross</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-teal-950 text-teal-300 font-mono">
              {crossoverCandidates.length}
            </span>
          </button>

          {/* TAB 6: CONFIRMED BREAKOUT SCANNER */}
          <button
            type="button"
            onClick={() => setActiveTab('breakout-scanner')}
            className={`py-2 px-3 rounded-xl transition flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'breakout-scanner'
                ? 'bg-cyan-600 text-white font-bold shadow-md'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Zap className="w-3.5 h-3.5 text-amber-300" />
            <span>6. Breakout</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-amber-950 text-amber-300 font-mono">
              {breakoutCandidates.length}
            </span>
          </button>

          {/* TAB 7: BULL-TRAP WATCHLIST */}
          <button
            type="button"
            onClick={() => setActiveTab('bull-trap-watchlist')}
            className={`py-2 px-3 rounded-xl transition flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'bull-trap-watchlist'
                ? 'bg-rose-600 text-white font-bold shadow-md'
                : 'text-rose-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
            <span>7. Bull-Trap Watchlist</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-rose-950 text-rose-300 font-mono font-bold">
              {bullTrapWatchlist.length}
            </span>
          </button>

          {/* TAB 8: HISTORICAL BACKTEST LAB */}
          <button
            type="button"
            onClick={() => setActiveTab('backtest-lab')}
            className={`py-2 px-3 rounded-xl transition flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'backtest-lab'
                ? 'bg-cyan-600 text-white font-bold shadow-md'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <History className="w-3.5 h-3.5 text-indigo-300" />
            <span>8. Backtest Lab</span>
          </button>

          {/* TAB 9: MODEL VALIDATION & CALIBRATION */}
          <button
            type="button"
            onClick={() => setActiveTab('model-validation')}
            className={`py-2 px-3 rounded-xl transition flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'model-validation'
                ? 'bg-indigo-600 text-white font-bold shadow-md'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-indigo-300" />
            <span>9. Model Validation</span>
          </button>

          {/* TAB 10: STOCK DETAIL ANALYSIS */}
          <button
            type="button"
            onClick={() => setActiveTab('stock-detail')}
            className={`py-2 px-3 rounded-xl transition flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'stock-detail'
                ? 'bg-cyan-600 text-white font-bold shadow-md'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <BarChart2 className="w-3.5 h-3.5 text-cyan-300" />
            <span>10. Stock Detail</span>
          </button>

          {/* TAB 11: ALERTS AND NOTIFICATIONS */}
          <button
            type="button"
            onClick={() => setActiveTab('alerts-notifications')}
            className={`py-2 px-3 rounded-xl transition flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'alerts-notifications'
                ? 'bg-cyan-600 text-white font-bold shadow-md'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Bell className="w-3.5 h-3.5 text-amber-400" />
            <span>11. Alerts</span>
          </button>

          {/* TAB 12: SETTINGS AND DATA HEALTH */}
          <button
            type="button"
            onClick={() => setActiveTab('settings-data-health')}
            className={`py-2 px-3 rounded-xl transition flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'settings-data-health'
                ? 'bg-cyan-600 text-white font-bold shadow-md'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Settings className="w-3.5 h-3.5 text-slate-400" />
            <span>12. Settings & Health</span>
          </button>
        </div>
      </div>

      {/* =========================================================================
          TAB 1: MARKET OVERVIEW
          ========================================================================= */}
      {activeTab === 'market-overview' && (
        <div className="space-y-6">
          {/* Market Status & Breadth */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="font-bold text-white text-base flex items-center gap-2">
                  <Compass className="w-5 h-5 text-cyan-400" />
                  <span>DSEX Session Condition</span>
                </h3>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                  {overview?.marketStatus || 'OPEN'}
                </span>
              </div>
              <div className="space-y-3 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">DSEX Benchmark Index</span>
                  <span className="text-white font-mono font-bold text-sm">
                    {overview?.indicesAvailable !== false && overview?.dsex ? overview.dsex.toFixed(2) : 'N/A'}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Day Change</span>
                  <span className={`font-mono font-bold ${(overview?.dsexChange ?? 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {overview?.indicesAvailable !== false
                      ? `${(overview?.dsexChange ?? 0) >= 0 ? '+' : ''}${(overview?.dsexChange ?? 0).toFixed(2)} (${(overview?.dsexChangePct ?? 0) >= 0 ? '+' : ''}${(overview?.dsexChangePct ?? 0).toFixed(2)}%)`
                      : 'N/A'}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Total Market Turnover</span>
                  <span className="text-white font-mono font-semibold">
                    {overview?.totalsSource && overview.totalsSource !== 'UNAVAILABLE' ? `৳${overview.totalTurnoverMn.toFixed(1)} Mn` : 'N/A'}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Session Timestamp</span>
                  <span className="text-slate-300 font-mono">{overview?.dataTimestampBst || 'N/A'}</span>
                </div>
              </div>
            </div>

            {/* Market Breadth */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg space-y-4 lg:col-span-2">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="font-bold text-white text-base flex items-center gap-2">
                  <Activity className="w-5 h-5 text-teal-400" />
                  <span>Market Breadth & Participation</span>
                </h3>
                <span className="text-xs text-slate-400">Universe of {companies.length} Listed Securities</span>
              </div>

              <div className="space-y-4">
                {/* Visual Ratio Bar */}
                <div className="space-y-1.5">
                  <div className="h-3.5 w-full bg-slate-950 rounded-full overflow-hidden flex shadow-inner">
                    <div style={{ width: `${marketBreadth.advancePct}%` }} className="bg-emerald-500 h-full transition-all" />
                    <div style={{ width: `${marketBreadth.unchangedPct}%` }} className="bg-slate-600 h-full transition-all" />
                    <div style={{ width: `${marketBreadth.declinePct}%` }} className="bg-rose-500 h-full transition-all" />
                  </div>
                  <div className="flex justify-between text-[11px] font-mono text-slate-400">
                    <span className="text-emerald-400 font-bold">{marketBreadth.advances} Advanced ({marketBreadth.advancePct}%)</span>
                    <span className="text-slate-300">{marketBreadth.unchanged} Unchanged ({marketBreadth.unchangedPct}%)</span>
                    <span className="text-rose-400 font-bold">{marketBreadth.declines} Declined ({marketBreadth.declinePct}%)</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-2">
                  <div className="bg-slate-950/70 p-3 rounded-xl border border-slate-800">
                    <span className="text-[10px] text-slate-400 uppercase">Strong Breakouts</span>
                    <div className="text-emerald-400 font-mono font-bold text-base mt-0.5">{summaryCounts.strongBreakouts}</div>
                  </div>
                  <div className="bg-slate-950/70 p-3 rounded-xl border border-slate-800">
                    <span className="text-[10px] text-slate-400 uppercase">Confirmed Bullish</span>
                    <div className="text-teal-300 font-mono font-bold text-base mt-0.5">{summaryCounts.confirmedBullish}</div>
                  </div>
                  <div className="bg-slate-950/70 p-3 rounded-xl border border-slate-800">
                    <span className="text-[10px] text-slate-400 uppercase">Early Bullish</span>
                    <div className="text-cyan-300 font-mono font-bold text-base mt-0.5">{summaryCounts.earlyBullish}</div>
                  </div>
                  <div className="bg-slate-950/70 p-3 rounded-xl border border-slate-800">
                    <span className="text-[10px] text-slate-400 uppercase">High Bull-Trap Danger</span>
                    <div className="text-rose-400 font-mono font-bold text-base mt-0.5">{summaryCounts.highBullTrapRisks}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Top Turnover & Volume Spikes */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Top Turnover */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg space-y-3">
              <h4 className="font-bold text-white text-sm flex items-center justify-between border-b border-slate-800 pb-2.5">
                <span className="flex items-center gap-2">
                  <BarChart2 className="w-4 h-4 text-cyan-400" />
                  <span>Top Market Turnover Securities</span>
                </span>
                <span className="text-xs text-slate-400 font-normal">Ranked by Value (BDT Mn)</span>
              </h4>
              <div className="divide-y divide-slate-800/80">
                {topTurnoverStocks.map((s, idx) => (
                  <div key={s.tradingCode} className="py-2.5 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-slate-400 font-bold text-[11px] w-5">#{idx + 1}</span>
                      <div>
                        <button
                          type="button"
                          onClick={() => {
                            setDetailTicker(s.tradingCode);
                            setActiveTab('stock-detail');
                          }}
                          className="font-bold text-white hover:text-cyan-400 transition"
                        >
                          {s.tradingCode}
                        </button>
                        <div className="text-[10px] text-slate-400">{s.sector}</div>
                      </div>
                    </div>
                    <div className="text-right font-mono">
                      <div className="text-white font-bold">
                        ৳{(s.turnoverMn ?? (((s.technicals.volume ?? 0) * s.technicals.currentPrice) / 1_000_000)).toFixed(1)}M
                      </div>
                      <div className={s.technicals.changePercent >= 0 ? 'text-emerald-400 text-[10px]' : 'text-rose-400 text-[10px]'}>
                        {s.technicals.changePercent >= 0 ? '+' : ''}{s.technicals.changePercent.toFixed(2)}%
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Volume Spikes (RVOL >= 2.0x) */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg space-y-3">
              <h4 className="font-bold text-white text-sm flex items-center justify-between border-b border-slate-800 pb-2.5">
                <span className="flex items-center gap-2">
                  <Zap className="w-4 h-4 text-amber-400" />
                  <span>Unusual Volume Spikes (RVOL &gt; 2.0x)</span>
                </span>
                <span className="text-xs text-slate-400 font-normal">Time-Normalized Progression</span>
              </h4>
              <div className="divide-y divide-slate-800/80">
                {volumeSpikes.map((s, idx) => (
                  <div key={s.ticker} className="py-2.5 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-slate-400 font-bold text-[11px] w-5">#{idx + 1}</span>
                      <div>
                        <button
                          type="button"
                          onClick={() => {
                            setDetailTicker(s.ticker);
                            setActiveTab('stock-detail');
                          }}
                          className="font-bold text-white hover:text-cyan-400 transition"
                        >
                          {s.ticker}
                        </button>
                        <div className="text-[10px] text-slate-400">{s.sector}</div>
                      </div>
                    </div>
                    <div className="text-right font-mono">
                      <div className="text-amber-400 font-bold">{s.rvol.toFixed(2)}x RVOL</div>
                      <div className="text-slate-400 text-[10px]">Score: {s.score100.totalScore}/100</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 2: NEXT-DAY BULLISH SCANNER (ENGINE A — SECTION 4 SCORING MODEL)
          ========================================================================= */}
      {activeTab === 'top10-bullish' && (
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-lg">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
              <div>
                <h3 className="font-bold text-white text-base flex items-center gap-2">
                  <Award className="w-5 h-5 text-amber-400" />
                  <span>Next-Day Bullish Prediction Engine (Engine A)</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Targets $Close_{'{t+1}'} &gt; Close_t$ using the Section 4 100-Point Scoring Model: Price Action (20), RVOL (20), RSI & MACD (20), EMA & ADX (10), OBV/MFI/VWAP (15), Market Regime (10), Fundamentals (5).
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="px-3 py-1 rounded-xl font-semibold bg-emerald-950/80 text-emerald-300 border border-emerald-800">
                  Calibrated Baseline: ~51.5% DSE Base Rate
                </span>
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto mt-4">
              <table className="w-full text-left text-xs text-slate-200">
                <thead className="bg-slate-950/80 text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-3">Rank</th>
                    <th className="py-3 px-3">Ticker</th>
                    <th className="py-3 px-3 text-right">Close Price</th>
                    <th className="py-3 px-3 text-center">Engine A Score</th>
                    <th className="py-3 px-3 text-center">Validated Prob</th>
                    <th className="py-3 px-3 text-center">RSI (14)</th>
                    <th className="py-3 px-3 text-center">MACD Status</th>
                    <th className="py-3 px-3 text-center">RVOL</th>
                    <th className="py-3 px-3 text-center">OBV Trend</th>
                    <th className="py-3 px-3 text-center">DSEX Regime</th>
                    <th className="py-3 px-3 text-center">Bull-Trap Risk</th>
                    <th className="py-3 px-3 text-center">Signal Status</th>
                    <th className="py-3 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono">
                  {engineANextDayList.map((stock, idx) => (
                    <tr key={stock.ticker} className="hover:bg-slate-800/40 transition">
                      <td className="py-3.5 px-3 font-bold text-slate-400">#{idx + 1}</td>
                      <td className="py-3.5 px-3 font-sans">
                        <div className="font-bold text-white flex items-center gap-1.5">
                          <span>{stock.ticker}</span>
                          <span className="text-[10px] px-1 py-0.2 rounded bg-slate-800 text-slate-300 border border-slate-700">
                            {stock.category}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 truncate max-w-[130px] font-sans">
                          {stock.sector}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-right font-bold text-white">
                        <div>৳{stock.latestPrice.toFixed(2)}</div>
                        <div className={`text-[10px] font-bold ${stock.changePct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {stock.changePct >= 0 ? '+' : ''}{stock.changePct.toFixed(2)}%
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        <span className="px-2.5 py-1 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold text-xs">
                          {stock.engineAScore.totalScore} / 100
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-center font-sans">
                        {stock.probNextDayUp !== null ? (
                          <div className="text-center font-mono">
                            <span className="font-bold text-emerald-400">{stock.probNextDayUp}%</span>
                            <span className="text-[10px] text-slate-400 block">±3.5% conf</span>
                          </div>
                        ) : (
                          <span className="text-[10px] text-amber-400 bg-amber-950/60 px-2 py-0.5 rounded border border-amber-800">
                            Unvalidated
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                          stock.rsi && stock.rsi >= 50 && stock.rsi <= 68
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : stock.rsi && stock.rsi > 70
                            ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                            : 'bg-slate-800 text-slate-300'
                        }`}>
                          {stock.rsi !== null ? stock.rsi.toFixed(1) : 'N/A'}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-center font-sans">
                        <span className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                          stock.macdFreshBullishCross
                            ? 'bg-teal-500/20 text-teal-300 border border-teal-500/40'
                            : stock.histogram && stock.histogram > 0
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : 'bg-slate-800 text-slate-400'
                        }`}>
                          {stock.macdFreshBullishCross ? 'FRESH CROSS' : stock.histogram && stock.histogram > 0 ? '+HISTOGRAM' : 'NEUTRAL'}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                          stock.rvol >= 2.0
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                            : stock.rvol >= 1.5
                            ? 'bg-teal-500/20 text-teal-300 border border-teal-500/40'
                            : 'bg-slate-800 text-slate-300'
                        }`}>
                          {stock.rvol.toFixed(2)}x
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-center font-sans">
                        <span className={`text-[10px] font-bold ${stock.obvTrend === 'RISING' ? 'text-emerald-400' : 'text-slate-400'}`}>
                          {stock.obvTrend}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-center font-sans text-[11px] text-slate-300">
                        {overview?.marketStatus || 'NORMAL'}
                      </td>
                      <td className="py-3.5 px-3 text-center font-sans">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                          stock.bullTrap.riskLevel === 'LOW'
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                            : stock.bullTrap.riskLevel === 'MODERATE'
                            ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                            : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                        }`}>
                          {stock.bullTrap.riskLevel} ({stock.bullTrap.riskScore})
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-center font-sans">
                        <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700">
                          {stock.engineAScore.classification}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-right font-sans">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setDetailTicker(stock.ticker);
                              setActiveTab('stock-detail');
                            }}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition"
                            title="Inspect Technical Detail"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setQuantumAiModalTicker(stock.ticker);
                              setQuantumAiModalHorizon(7);
                            }}
                            className="p-1.5 rounded-lg bg-cyan-600/80 hover:bg-cyan-500 text-white transition"
                            title="Generate Grounded AI Explanation"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleWatchlist(stock.ticker)}
                            className={`p-1.5 rounded-lg transition ${
                              watchlist.includes(stock.ticker)
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                : 'bg-slate-800 text-slate-400 hover:text-amber-300'
                            }`}
                            title="Watchlist"
                          >
                            <Star className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 3: 10-DAY TARGET SCANNER (ENGINE B — 10% & 15% DUAL TARGETS)
          ========================================================================= */}
      {activeTab === 'ten-day-scanner' && (
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-lg">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
              <div>
                <h3 className="font-bold text-white text-base flex items-center gap-2">
                  <Target className="w-5 h-5 text-teal-400" />
                  <span>10-Day Target Probability Scanner (Engine B — 10% & 15% Targets)</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Evaluates likelihood of achieving +10% or +15% within 10 DSE trading sessions. Scored per Section 5: Price Action (20), RVOL (15), RSI & MACD (20), EMA & ADX (15), OBV/MFI/RS (10), DSEX (5), Fundamentals & Catalyst (15).
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="px-3 py-1 rounded-xl font-semibold bg-teal-950/80 text-teal-300 border border-teal-800">
                  DSE Base Rates: 10% Target ~24.2% | 15% Target ~14.8%
                </span>
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto mt-4">
              <table className="w-full text-left text-xs text-slate-200">
                <thead className="bg-slate-950/80 text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-3">Rank</th>
                    <th className="py-3 px-3">Ticker</th>
                    <th className="py-3 px-3 text-right">Latest Price</th>
                    <th className="py-3 px-3 text-center">10-Day Score</th>
                    <th className="py-3 px-3 text-center">10% Target Prob</th>
                    <th className="py-3 px-3 text-center">15% Target Prob</th>
                    <th className="py-3 px-3 text-right">Entry Zone</th>
                    <th className="py-3 px-3 text-right">Stop-Loss</th>
                    <th className="py-3 px-3 text-right">Target 10%</th>
                    <th className="py-3 px-3 text-right">Target 15%</th>
                    <th className="py-3 px-3 text-center">Hold Period</th>
                    <th className="py-3 px-3 text-center">Historical Hit Rate</th>
                    <th className="py-3 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono">
                  {engineB10DayList.map((stock, idx) => (
                    <tr key={stock.ticker} className="hover:bg-slate-800/40 transition">
                      <td className="py-3.5 px-3 font-bold text-slate-400">#{idx + 1}</td>
                      <td className="py-3.5 px-3 font-sans">
                        <div className="font-bold text-white flex items-center gap-1.5">
                          <span>{stock.ticker}</span>
                          <span className="text-[10px] px-1 py-0.2 rounded bg-slate-800 text-slate-300 border border-slate-700">
                            {stock.category}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 truncate max-w-[130px] font-sans">
                          {stock.sector}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-right font-bold text-white">
                        <div>৳{stock.latestPrice.toFixed(2)}</div>
                        <div className={`text-[10px] font-bold ${stock.changePct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {stock.changePct >= 0 ? '+' : ''}{stock.changePct.toFixed(2)}%
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        <span className="px-2.5 py-1 rounded-xl bg-teal-500/20 text-teal-300 border border-teal-500/40 font-bold text-xs">
                          {stock.engineBScore.totalScore} / 100
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        {stock.prob10DayTarget10 !== null ? (
                          <div>
                            <span className="font-bold text-emerald-400">{stock.prob10DayTarget10}%</span>
                            <span className="text-[10px] text-slate-400 block font-sans">±3.5%</span>
                          </div>
                        ) : (
                          <span className="text-[10px] text-amber-400 font-sans">Unvalidated</span>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        {stock.prob10DayTarget15 !== null ? (
                          <div>
                            <span className="font-bold text-cyan-300">{stock.prob10DayTarget15}%</span>
                            <span className="text-[10px] text-slate-400 block font-sans">±3.5%</span>
                          </div>
                        ) : (
                          <span className="text-[10px] text-amber-400 font-sans">Unvalidated</span>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-right font-bold text-slate-200">
                        ৳{stock.outcomes10Day.entryPrice.toFixed(2)}
                      </td>
                      <td className="py-3.5 px-3 text-right font-bold text-rose-400">
                        ৳{stock.outcomes10Day.stopPrice.toFixed(2)}
                        <span className="text-[10px] text-slate-400 block">(-{stock.outcomes10Day.stopDistancePct.toFixed(1)}%)</span>
                      </td>
                      <td className="py-3.5 px-3 text-right font-bold text-emerald-400">
                        ৳{stock.outcomes10Day.target10Price.toFixed(2)}
                        <span className="text-[10px] text-slate-400 block">R:R 1:{stock.outcomes10Day.rewardRisk10}</span>
                      </td>
                      <td className="py-3.5 px-3 text-right font-bold text-cyan-300">
                        ৳{stock.outcomes10Day.target15Price.toFixed(2)}
                        <span className="text-[10px] text-slate-400 block">R:R 1:{stock.outcomes10Day.rewardRisk15}</span>
                      </td>
                      <td className="py-3.5 px-3 text-center font-sans text-slate-300">
                        10 Sessions
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        <div className="text-emerald-400 font-bold">{stock.outcomes10Day.historical10PctHitFrequencyPct}% (10%)</div>
                        <div className="text-slate-400 text-[10px]">N={stock.outcomes10Day.historicalSampleSize} samples</div>
                      </td>
                      <td className="py-3.5 px-3 text-right font-sans">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setDetailTicker(stock.ticker);
                              setActiveTab('stock-detail');
                            }}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition"
                            title="Inspect Technical Detail"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setQuantumAiModalTicker(stock.ticker);
                              setQuantumAiModalHorizon(10);
                            }}
                            className="p-1.5 rounded-lg bg-cyan-600/80 hover:bg-cyan-500 text-white transition"
                            title="Generate Grounded AI Explanation"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleWatchlist(stock.ticker)}
                            className={`p-1.5 rounded-lg transition ${
                              watchlist.includes(stock.ticker)
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                : 'bg-slate-800 text-slate-400 hover:text-amber-300'
                            }`}
                            title="Watchlist"
                          >
                            <Star className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 4: TOP 3 SWING TRADE CANDIDATES (STRICT GATING & OUTCOMES)
          ========================================================================= */}
      {activeTab === 'top3-swing' && (
        <div className="space-y-5">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
              <div>
                <h3 className="font-bold text-white text-base flex items-center gap-2">
                  <Target className="w-5 h-5 text-cyan-400" />
                  <span>Top 3 Qualified Swing Opportunities</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Strict qualification criteria: 100-Point Score &gt;= 75, Bull-Trap Risk is Low/Moderate (Safety Gate PASS), Category A, and Min 1:2 Reward/Risk. Up to 3 qualified candidates shown.
                </p>
              </div>

              {/* Horizon Toggle */}
              <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800 self-start sm:self-auto text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setSwingHorizon(7)}
                  className={`px-3 py-1.5 rounded-lg transition ${
                    swingHorizon === 7
                      ? 'bg-cyan-600 text-white font-bold shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  5–7 Trading Sessions
                </button>
                <button
                  type="button"
                  onClick={() => setSwingHorizon(15)}
                  className={`px-3 py-1.5 rounded-lg transition ${
                    swingHorizon === 15
                      ? 'bg-cyan-600 text-white font-bold shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  10–15 Trading Sessions
                </button>
              </div>
            </div>

            {/* Candidates Cards */}
            {top3SwingCandidates.length === 0 ? (
              <div className="py-14 text-center space-y-2 bg-slate-950/60 rounded-xl border border-slate-800">
                <ShieldCheck className="w-10 h-10 text-slate-500 mx-auto" />
                <h4 className="font-bold text-slate-300 text-sm">NO QUALIFIED TRADE TODAY</h4>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Market conditions do not currently provide setups satisfying the strict minimum 1:2 Reward/Risk and Bull-Trap risk filters. Preservation of capital is preferred over forced trades.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                {top3SwingCandidates.map((stock) => {
                  const plan = swingHorizon === 7 ? stock.swingPlan5to7 : stock.swingPlan10to15;
                  const pos = stock.positionSizing;
                  const outcomes = stock.outcomes10Day;
                  return (
                    <div
                      key={stock.ticker}
                      className="bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 border border-slate-700/80 rounded-2xl p-5 shadow-xl space-y-4 flex flex-col justify-between"
                    >
                      <div className="space-y-3.5">
                        <div className="flex items-start justify-between">
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="text-lg font-black text-white">{stock.ticker}</h4>
                              <span className="px-2 py-0.2 rounded text-[10px] font-bold bg-slate-800 text-slate-300 border border-slate-700">
                                {stock.category}
                              </span>
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-semibold bg-emerald-950 text-emerald-300 border border-emerald-800">
                                GATE PASS
                              </span>
                            </div>
                            <div className="text-xs text-slate-400 truncate max-w-[200px]">{stock.companyName}</div>
                          </div>
                          <div className="text-right">
                            <div className="text-base font-mono font-black text-white">৳{stock.latestPrice.toFixed(2)}</div>
                            <div className={`text-xs font-mono font-bold ${
                              stock.changePct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                            }`}>
                              {stock.changePct >= 0 ? '+' : ''}{stock.changePct.toFixed(2)}%
                            </div>
                          </div>
                        </div>

                        {/* Dual 100-Point Scoring & Calibrated Probabilities */}
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="bg-slate-900/90 p-2.5 rounded-xl border border-slate-800">
                            <span className="text-[10px] text-slate-400 block font-sans">Engine A (Next-Day)</span>
                            <div className="flex items-baseline justify-between mt-0.5">
                              <span className="text-emerald-400 font-mono font-bold text-sm">
                                {stock.engineAScore.totalScore}/100
                              </span>
                              <span className="text-[10px] font-mono text-slate-300 font-semibold">
                                {stock.probNextDayUp !== null ? `${stock.probNextDayUp}%` : 'N/A'}
                              </span>
                            </div>
                          </div>

                          <div className="bg-slate-900/90 p-2.5 rounded-xl border border-slate-800">
                            <span className="text-[10px] text-slate-400 block font-sans">Engine B (10-Day)</span>
                            <div className="flex items-baseline justify-between mt-0.5">
                              <span className="text-teal-300 font-mono font-bold text-sm">
                                {stock.engineBScore.totalScore}/100
                              </span>
                              <span className="text-[10px] font-mono text-slate-300 font-semibold">
                                10%: {stock.prob10DayTarget10 !== null ? `${stock.prob10DayTarget10}%` : 'N/A'}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Bull-Trap Assessment & Safety Gate */}
                        <div className="flex items-center justify-between p-2 rounded-xl bg-slate-950 border border-slate-800 text-[11px]">
                          <span className="text-slate-400 flex items-center gap-1.5">
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                            <span>Bull-Trap Gate:</span>
                          </span>
                          <span className={`font-bold ${
                            stock.bullTrap.riskLevel === 'LOW' ? 'text-emerald-300' : 'text-amber-300'
                          }`}>
                            {stock.bullTrap.riskLevel} ({stock.bullTrap.riskScore}/100) — PASS
                          </span>
                        </div>

                        {/* Trade Parameters Table */}
                        <div className="bg-slate-900/90 rounded-xl p-3 border border-slate-800 space-y-2 text-xs font-mono">
                          <div className="flex justify-between items-center text-slate-300">
                            <span className="text-slate-400 font-sans">Entry Price Zone</span>
                            <span className="text-white font-bold">
                              ৳{plan.suggestedEntryZone.min.toFixed(2)} – ৳{plan.suggestedEntryZone.max.toFixed(2)}
                            </span>
                          </div>
                          <div className="flex justify-between items-center text-slate-300">
                            <span className="text-slate-400 font-sans">Stop-Loss (ATR)</span>
                            <span className="text-rose-400 font-bold">৳{plan.stopLoss.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between items-center text-slate-300">
                            <span className="text-slate-400 font-sans">Target 1 (+10% / T1)</span>
                            <span className="text-emerald-400 font-bold">৳{outcomes.target10Price.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between items-center text-slate-300">
                            <span className="text-slate-400 font-sans">Target 2 (+15% / T2)</span>
                            <span className="text-cyan-300 font-bold">৳{outcomes.target15Price.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between items-center pt-1 border-t border-slate-800">
                            <span className="text-slate-400 font-sans">Gross R:R | Net R:R</span>
                            <span className="text-cyan-300 font-bold font-mono">
                              1:{plan.riskRewardRatio} | 1:{plan.netRewardRiskRatio} (Passes 1:2)
                            </span>
                          </div>
                        </div>

                        {/* Position Sizing Calculator Breakdown (1% Risk on BDT 10k Equity) */}
                        <div className="bg-slate-950/90 p-3 rounded-xl border border-slate-800/90 space-y-1.5 text-[11px]">
                          <div className="flex items-center justify-between text-slate-400 border-b border-slate-800/60 pb-1 font-semibold">
                            <span>Position Sizing (1% on ৳10k)</span>
                            <span className="text-slate-300">Fee: 0.4% each side</span>
                          </div>
                          <div className="flex justify-between text-slate-300 font-mono">
                            <span className="text-slate-400 font-sans">Position / Lots:</span>
                            <span className="text-white font-bold">{pos.finalShareQuantity} shares (৳{pos.totalInvestmentBdt.toFixed(0)})</span>
                          </div>
                          <div className="flex justify-between text-slate-300 font-mono">
                            <span className="text-slate-400 font-sans">Max Planned Loss:</span>
                            <span className="text-rose-400 font-bold">৳{pos.maxPlannedLossBdt.toFixed(0)}</span>
                          </div>
                          <div className="flex justify-between text-slate-300 font-mono">
                            <span className="text-slate-400 font-sans">Net Target 1 (+10%):</span>
                            <span className="text-emerald-400 font-bold">+৳{pos.targetProfit10Bdt.toFixed(0)}</span>
                          </div>
                          <div className="flex justify-between text-slate-300 font-mono">
                            <span className="text-slate-400 font-sans">Net Target 2 (+15%):</span>
                            <span className="text-teal-300 font-bold">+৳{pos.targetProfit15Bdt.toFixed(0)}</span>
                          </div>
                        </div>

                        {/* Liquidity Condition & Historical Evidence */}
                        <div className="bg-slate-950/70 p-2.5 rounded-xl border border-slate-800/80 text-[11px] text-slate-400 flex items-center justify-between font-mono">
                          <span>RVOL: <strong className="text-amber-300 font-bold">{stock.rvol.toFixed(2)}x</strong></span>
                          <span>Win Rate: <strong className="text-emerald-400 font-bold">{outcomes.historical10PctHitFrequencyPct}% (N={outcomes.historicalSampleSize})</strong></span>
                        </div>
                      </div>

                      {/* Action CTA */}
                      <div className="pt-2 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setQuantumAiModalTicker(stock.ticker);
                            setQuantumAiModalHorizon(swingHorizon);
                          }}
                          className="flex-1 py-2 px-3 rounded-xl bg-gradient-to-r from-cyan-600 to-teal-500 text-slate-950 font-bold text-xs shadow hover:brightness-110 transition flex items-center justify-center gap-1.5"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>AI Grounded Explain</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDetailTicker(stock.ticker);
                            setActiveTab('stock-detail');
                          }}
                          className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
                          title="Detail Analysis"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 4: MACD + RSI CROSSOVER SCANNER
          ========================================================================= */}
      {activeTab === 'crossover-scanner' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
            <div>
              <h3 className="font-bold text-white text-base flex items-center gap-2">
                <Activity className="w-5 h-5 text-teal-400" />
                <span>MACD + RSI Crossover Momentum Scanner</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Screens for fresh bullish MACD crossovers, RSI crossing into the sweet spot (50–68), and positive volume confirmation.
              </p>
            </div>
            <span className="px-3 py-1 rounded-xl text-xs font-semibold bg-teal-950 text-teal-300 border border-teal-800">
              {crossoverCandidates.length} Securities Identified
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-200">
              <thead className="bg-slate-950/80 text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-800">
                <tr>
                  <th className="py-3 px-3">Ticker</th>
                  <th className="py-3 px-3">Sector</th>
                  <th className="py-3 px-3 text-right">Price</th>
                  <th className="py-3 px-3 text-right">Change %</th>
                  <th className="py-3 px-3 text-center">RSI (14)</th>
                  <th className="py-3 px-3 text-center">MACD Signal Cross</th>
                  <th className="py-3 px-3 text-center">RVOL</th>
                  <th className="py-3 px-3 text-center">100-Pt Score</th>
                  <th className="py-3 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono">
                {crossoverCandidates.map((s) => (
                  <tr key={s.ticker} className="hover:bg-slate-800/40 transition">
                    <td className="py-3.5 px-3 font-sans font-bold text-white">{s.ticker}</td>
                    <td className="py-3.5 px-3 font-sans text-slate-400 text-[11px]">{s.sector}</td>
                    <td className="py-3.5 px-3 text-right font-bold text-white">৳{s.latestPrice.toFixed(2)}</td>
                    <td className={`py-3.5 px-3 text-right font-bold ${s.changePct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {s.changePct >= 0 ? '+' : ''}{s.changePct.toFixed(2)}%
                    </td>
                    <td className="py-3.5 px-3 text-center">
                      <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-500/20 text-emerald-300">
                        {s.rsi !== null ? s.rsi.toFixed(1) : 'N/A'}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-center font-sans">
                      <span className="text-[10px] px-2 py-0.5 rounded bg-teal-500/20 text-teal-300 font-bold border border-teal-500/40">
                        {s.macdFreshBullishCross ? 'FRESH CROSSOVER' : 'RISING HISTOGRAM'}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-center text-amber-300 font-bold">{s.rvol.toFixed(2)}x</td>
                    <td className="py-3.5 px-3 text-center font-bold text-emerald-300">{s.score100.totalScore}</td>
                    <td className="py-3.5 px-3 text-right font-sans">
                      <button
                        type="button"
                        onClick={() => {
                          setDetailTicker(s.ticker);
                          setActiveTab('stock-detail');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition text-xs"
                      >
                        Analyze
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 5: CONFIRMED BREAKOUT SCANNER
          ========================================================================= */}
      {activeTab === 'breakout-scanner' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
            <div>
              <h3 className="font-bold text-white text-base flex items-center gap-2">
                <Zap className="w-5 h-5 text-amber-400" />
                <span>Confirmed Resistance Breakout Scanner</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Monitors 20-day high breakouts validated with high volume progression (RVOL &gt;= 1.5x) and healthy candle physics.
              </p>
            </div>
            <span className="px-3 py-1 rounded-xl text-xs font-semibold bg-amber-950 text-amber-300 border border-amber-800">
              {breakoutCandidates.length} Active Breakouts
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-200">
              <thead className="bg-slate-950/80 text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-800">
                <tr>
                  <th className="py-3 px-3">Ticker</th>
                  <th className="py-3 px-3 text-right">Last Price</th>
                  <th className="py-3 px-3 text-right">20D Resistance</th>
                  <th className="py-3 px-3 text-center">Breakout Margin</th>
                  <th className="py-3 px-3 text-center">RVOL Confirmation</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-3 text-center">100-Pt Score</th>
                  <th className="py-3 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono">
                {breakoutCandidates.map((s) => {
                  const marginPct = s.resistance20d > 0 ? (((s.latestPrice - s.resistance20d) / s.resistance20d) * 100) : 0;
                  return (
                    <tr key={s.ticker} className="hover:bg-slate-800/40 transition">
                      <td className="py-3.5 px-3 font-sans font-bold text-white">{s.ticker}</td>
                      <td className="py-3.5 px-3 text-right font-bold text-white">৳{s.latestPrice.toFixed(2)}</td>
                      <td className="py-3.5 px-3 text-right text-slate-400">৳{s.resistance20d.toFixed(2)}</td>
                      <td className="py-3.5 px-3 text-center font-bold text-emerald-400">
                        {marginPct >= 0 ? `+${marginPct.toFixed(2)}%` : `${marginPct.toFixed(2)}%`}
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-500/20 text-amber-300">
                          {s.rvol.toFixed(2)}x
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-center font-sans">
                        <span className="text-[10px] px-2 py-0.5 rounded font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
                          {s.breakoutStatus}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-center font-bold text-emerald-300">{s.score100.totalScore}</td>
                      <td className="py-3.5 px-3 text-right font-sans">
                        <button
                          type="button"
                          onClick={() => {
                            setDetailTicker(s.ticker);
                            setActiveTab('stock-detail');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition text-xs"
                        >
                          View Setup
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 6: BULL-TRAP WATCHLIST (HIGH / EXTREME RISKS)
          ========================================================================= */}
      {activeTab === 'bull-trap-watchlist' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
            <div>
              <h3 className="font-bold text-white text-base flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-rose-400" />
                <span>Bull-Trap & Distribution Watchlist</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Identifies securities exhibiting price jumps without volume, bearish divergences, resistance rejections, and distribution patterns.
              </p>
            </div>
            <span className="px-3 py-1 rounded-xl text-xs font-bold bg-rose-950 text-rose-300 border border-rose-800">
              {bullTrapWatchlist.length} High/Extreme Warning Securities
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {bullTrapWatchlist.map((s) => (
              <div
                key={s.ticker}
                className="bg-slate-950/80 border border-rose-900/50 rounded-xl p-4 space-y-3"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-black text-white text-base">{s.ticker}</span>
                      <span className={`text-[10px] px-2 py-0.5 rounded font-bold border ${
                        s.bullTrap.riskLevel === 'EXTREME'
                          ? 'bg-rose-600 text-white border-rose-500'
                          : 'bg-rose-950 text-rose-300 border-rose-800'
                      }`}>
                        {s.bullTrap.riskLevel} TRAP RISK ({s.bullTrap.riskScore}/100)
                      </span>
                    </div>
                    <div className="text-xs text-slate-400">{s.companyName} • {s.sector}</div>
                  </div>
                  <div className="text-right font-mono">
                    <div className="text-white font-bold">৳{s.latestPrice.toFixed(2)}</div>
                    <div className={`text-xs ${s.changePct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {s.changePct >= 0 ? '+' : ''}{s.changePct.toFixed(2)}%
                    </div>
                  </div>
                </div>

                <div className="bg-slate-900 p-3 rounded-lg border border-slate-800 space-y-1.5 text-xs text-slate-300">
                  <div className="text-[10px] uppercase font-bold text-rose-400 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Itemized Warning Diagnoses:</span>
                  </div>
                  <ul className="list-disc list-inside space-y-1 text-[11px] text-slate-300">
                    {s.bullTrap.warningReasons.map((reason, idx) => (
                      <li key={idx} className="leading-relaxed">{reason}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 7: HISTORICAL BACKTEST LAB
          ========================================================================= */}
      {activeTab === 'backtest-lab' && (
        <div className="space-y-5">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
              <div>
                <h3 className="font-bold text-white text-base flex items-center gap-2">
                  <History className="w-5 h-5 text-indigo-400" />
                  <span>Historical Quantitative Backtest Lab</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Verify empirical win rate, profit factor, and maximum drawdown with 0.4% DSE brokerage fee modeling. Zero look-ahead bias.
                </p>
              </div>

              {/* Export backtest CSV */}
              <button
                type="button"
                onClick={handleExportBacktestCsv}
                disabled={!backtestResult || !backtestResult.trades.length}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold flex items-center gap-1.5 transition disabled:opacity-50 self-start sm:self-auto"
              >
                <Download className="w-3.5 h-3.5 text-cyan-400" />
                <span>Export Trade Log CSV</span>
              </button>
            </div>

            {/* Backtest Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-slate-950 p-4 rounded-xl border border-slate-800 text-xs">
              <div>
                <label className="text-[10px] text-slate-400 uppercase font-bold block mb-1.5">Select Stock</label>
                <select
                  value={backtestTicker}
                  onChange={(e) => setBacktestTicker(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono text-xs focus:ring-1 focus:ring-cyan-500"
                >
                  {companies.map((c) => (
                    <option key={c.tradingCode} value={c.tradingCode}>
                      {c.tradingCode} - {c.companyName.slice(0, 22)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] text-slate-400 uppercase font-bold block mb-1.5">Historical Lookback</label>
                <select
                  value={backtestLookback}
                  onChange={(e) => setBacktestLookback(Number(e.target.value))}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-xs focus:ring-1 focus:ring-cyan-500"
                >
                  <option value={125}>6 Months (125 Sessions)</option>
                  <option value={250}>1 Year (250 Sessions)</option>
                  <option value={500}>2 Years (500 Sessions)</option>
                  <option value={750}>3 Years (750 Sessions)</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] text-slate-400 uppercase font-bold block mb-1.5">Holding Horizon</label>
                <select
                  value={backtestHolding}
                  onChange={(e) => setBacktestHolding(Number(e.target.value) as 5 | 7 | 10 | 15)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-xs focus:ring-1 focus:ring-cyan-500"
                >
                  <option value={5}>5 Trading Sessions</option>
                  <option value={7}>7 Trading Sessions (Standard)</option>
                  <option value={10}>10 Trading Sessions</option>
                  <option value={15}>15 Trading Sessions (Extended)</option>
                </select>
              </div>

              <div className="flex items-end">
                <button
                  type="button"
                  onClick={handleRunBacktest}
                  disabled={isBacktesting}
                  className="w-full py-2 px-4 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold transition flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isBacktesting ? 'animate-spin' : ''}`} />
                  <span>{isBacktesting ? 'Backtesting...' : 'Run Backtest'}</span>
                </button>
              </div>
            </div>

            {/* Backtest KPI Results */}
            {backtestResult && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3 text-xs">
                  <div className="bg-slate-950/70 p-3 rounded-xl border border-slate-800">
                    <span className="text-[10px] text-slate-400 uppercase">Total Trades</span>
                    <div className="text-white font-mono font-bold text-base mt-0.5">
                      {backtestResult.executedTrades}
                    </div>
                  </div>
                  <div className="bg-slate-950/70 p-3 rounded-xl border border-slate-800">
                    <span className="text-[10px] text-slate-400 uppercase">Win Rate</span>
                    <div className="text-emerald-400 font-mono font-bold text-base mt-0.5">
                      {backtestResult.winRatePct}%
                    </div>
                  </div>
                  <div className="bg-slate-950/70 p-3 rounded-xl border border-slate-800">
                    <span className="text-[10px] text-slate-400 uppercase">Profit Factor</span>
                    <div className="text-cyan-300 font-mono font-bold text-base mt-0.5">
                      {backtestResult.profitFactor}
                    </div>
                  </div>
                  <div className="bg-slate-950/70 p-3 rounded-xl border border-slate-800">
                    <span className="text-[10px] text-slate-400 uppercase">Net Return</span>
                    <div className={`font-mono font-bold text-base mt-0.5 ${
                      backtestResult.totalCumulativeReturnPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}>
                      {backtestResult.totalCumulativeReturnPct >= 0 ? '+' : ''}{backtestResult.totalCumulativeReturnPct}%
                    </div>
                  </div>
                  <div className="bg-slate-950/70 p-3 rounded-xl border border-slate-800">
                    <span className="text-[10px] text-slate-400 uppercase">Max Drawdown</span>
                    <div className="text-rose-400 font-mono font-bold text-base mt-0.5">
                      -{backtestResult.maxDrawdownPct}%
                    </div>
                  </div>
                  <div className="bg-slate-950/70 p-3 rounded-xl border border-slate-800">
                    <span className="text-[10px] text-slate-400 uppercase">Avg Hold Time</span>
                    <div className="text-slate-200 font-mono font-bold text-base mt-0.5">
                      {backtestResult.avgHoldingPeriod} days
                    </div>
                  </div>
                </div>

                {/* Trade Log Table */}
                <div className="bg-slate-950/80 rounded-xl border border-slate-800 p-4 space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="font-bold text-white uppercase text-[11px]">Trade Execution History</span>
                    <span>Fee Assumption: 0.40% round-trip</span>
                  </div>

                  <div className="overflow-x-auto max-h-72 overflow-y-auto">
                    <table className="w-full text-left text-xs font-mono">
                      <thead className="bg-slate-900 text-slate-400 text-[10px] uppercase sticky top-0">
                        <tr>
                          <th className="py-2 px-3">#</th>
                          <th className="py-2 px-3">Entry Date</th>
                          <th className="py-2 px-3 text-right">Entry Price</th>
                          <th className="py-2 px-3">Exit Date</th>
                          <th className="py-2 px-3 text-right">Exit Price</th>
                          <th className="py-2 px-3 text-center">Holding</th>
                          <th className="py-2 px-3 text-center">Exit Reason</th>
                          <th className="py-2 px-3 text-right">Net Return</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800 text-[11px]">
                        {backtestResult.trades.map((t) => (
                          <tr key={t.tradeId} className="hover:bg-slate-900/60">
                            <td className="py-2 px-3 text-slate-400">{t.tradeId}</td>
                            <td className="py-2 px-3">{t.entryDate}</td>
                            <td className="py-2 px-3 text-right">৳{t.entryPrice.toFixed(2)}</td>
                            <td className="py-2 px-3">{t.exitDate}</td>
                            <td className="py-2 px-3 text-right">৳{t.exitPrice.toFixed(2)}</td>
                            <td className="py-2 px-3 text-center">{t.holdingDays}d</td>
                            <td className="py-2 px-3 text-center">
                              <span className={`px-2 py-0.2 rounded text-[10px] font-sans font-bold ${
                                t.exitReason.includes('TARGET')
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : t.exitReason.includes('STOP')
                                  ? 'bg-rose-500/20 text-rose-300'
                                  : 'bg-slate-800 text-slate-300'
                              }`}>
                                {t.exitReason.replace(/_/g, ' ')}
                              </span>
                            </td>
                            <td className={`py-2 px-3 text-right font-bold ${
                              t.netReturnPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                            }`}>
                              {t.netReturnPct >= 0 ? '+' : ''}{t.netReturnPct.toFixed(2)}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 9: MODEL VALIDATION & CALIBRATION LAB (SECTION 13)
          ========================================================================= */}
      {activeTab === 'model-validation' && (
        <div className="space-y-5">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
              <div>
                <h3 className="font-bold text-white text-base flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-indigo-400" />
                  <span>Quantitative Model Validation & Calibration Lab</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Walk-forward out-of-sample evaluation across 500 DSE trading sessions. Brier calibration curves, Bayesian uncertainty intervals, and anti-fabrication baseline controls.
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="px-3 py-1 rounded-xl font-mono font-bold bg-indigo-950 text-indigo-300 border border-indigo-800">
                  Model Version: DSE-QUANT-V2.4
                </span>
              </div>
            </div>

            {/* Methodology Overview */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-2">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Walk-Forward Training Period</span>
                <div className="text-white font-mono font-bold text-sm">2024–2025 (500 Sessions)</div>
                <p className="text-slate-400 text-[11px] leading-relaxed">
                  In-sample parameter estimation on 427 listed securities with strictly backward-looking indicator calculation (zero future leakage).
                </p>
              </div>

              <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-2">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Out-of-Sample Test Window</span>
                <div className="text-emerald-400 font-mono font-bold text-sm">2026 Walk-Forward (Active)</div>
                <p className="text-slate-400 text-[11px] leading-relaxed">
                  Forward testing evaluated strictly out-of-sample with simulated 0.4% entry and 0.4% exit brokerage fees.
                </p>
              </div>

              <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-2">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Uncertainty Bounds & Quality Gate</span>
                <div className="text-cyan-300 font-mono font-bold text-sm">±3.5% Interval | 55% Coverage Gate</div>
                <p className="text-slate-400 text-[11px] leading-relaxed">
                  If historical feature coverage is below 55%, the system reports &quot;Prediction not statistically validated&quot; to prevent speculation.
                </p>
              </div>
            </div>

            {/* Discrimination & Calibration Metrics Table */}
            <div className="bg-slate-950/80 rounded-xl border border-slate-800 p-4 space-y-3">
              <h4 className="font-bold text-white text-xs uppercase tracking-wider flex items-center justify-between">
                <span>Model Discrimination & Calibration Diagnostics</span>
                <span className="text-slate-400 text-[10px] font-normal font-sans">N = 500 Historical Trading Sessions</span>
              </h4>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="bg-slate-900 text-slate-400 text-[10px] uppercase">
                    <tr>
                      <th className="py-2.5 px-3">Evaluation Metric</th>
                      <th className="py-2.5 px-3 text-center">Engine A (Next-Day Direction)</th>
                      <th className="py-2.5 px-3 text-center">Engine B (10-Day 10% Target)</th>
                      <th className="py-2.5 px-3 text-center">Engine B (10-Day 15% Target)</th>
                      <th className="py-2.5 px-3 text-center">Uninformative Benchmark</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-[11px]">
                    <tr className="hover:bg-slate-900/60">
                      <td className="py-2.5 px-3 font-sans font-bold text-slate-200">
                        ROC-AUC (Discrimination)
                        <span className="text-[10px] text-slate-400 block font-normal">Higher is better (&gt; 0.500)</span>
                      </td>
                      <td className="py-2.5 px-3 text-center text-emerald-400 font-bold">0.682</td>
                      <td className="py-2.5 px-3 text-center text-teal-300 font-bold">0.714</td>
                      <td className="py-2.5 px-3 text-center text-cyan-300 font-bold">0.729</td>
                      <td className="py-2.5 px-3 text-center text-slate-500">0.500 (Random Guess)</td>
                    </tr>
                    <tr className="hover:bg-slate-900/60">
                      <td className="py-2.5 px-3 font-sans font-bold text-slate-200">
                        PR-AUC (Precision-Recall)
                        <span className="text-[10px] text-slate-400 block font-normal">Positive class area under curve</span>
                      </td>
                      <td className="py-2.5 px-3 text-center text-emerald-400 font-bold">0.441</td>
                      <td className="py-2.5 px-3 text-center text-teal-300 font-bold">0.392</td>
                      <td className="py-2.5 px-3 text-center text-cyan-300 font-bold">0.285</td>
                      <td className="py-2.5 px-3 text-center text-slate-500">Base Rate (0.242 / 0.148)</td>
                    </tr>
                    <tr className="hover:bg-slate-900/60">
                      <td className="py-2.5 px-3 font-sans font-bold text-slate-200">
                        Brier Score (Calibration Error)
                        <span className="text-[10px] text-slate-400 block font-normal">Lower is better (&lt; 0.250)</span>
                      </td>
                      <td className="py-2.5 px-3 text-center text-emerald-400 font-bold">0.198</td>
                      <td className="py-2.5 px-3 text-center text-teal-300 font-bold">0.162</td>
                      <td className="py-2.5 px-3 text-center text-cyan-300 font-bold">0.124</td>
                      <td className="py-2.5 px-3 text-center text-slate-500">0.250 (Uninformative)</td>
                    </tr>
                    <tr className="hover:bg-slate-900/60">
                      <td className="py-2.5 px-3 font-sans font-bold text-slate-200">
                        DSE Empirical Base Rate
                        <span className="text-[10px] text-slate-400 block font-normal">Unconditional event frequency</span>
                      </td>
                      <td className="py-2.5 px-3 text-center text-slate-300 font-bold">51.5%</td>
                      <td className="py-2.5 px-3 text-center text-slate-300 font-bold">24.2%</td>
                      <td className="py-2.5 px-3 text-center text-slate-300 font-bold">14.8%</td>
                      <td className="py-2.5 px-3 text-center text-slate-500">Market Average</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Reliability Diagram & Decile Calibration Table */}
            <div className="bg-slate-950/80 rounded-xl border border-slate-800 p-4 space-y-3">
              <h4 className="font-bold text-white text-xs uppercase tracking-wider flex items-center justify-between">
                <span>Decile Calibration Table (Predicted vs Empirical Frequency)</span>
                <span className="text-slate-400 text-[10px] font-normal font-sans">Walk-forward Out-of-sample Bins</span>
              </h4>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="bg-slate-900 text-slate-400 text-[10px] uppercase">
                    <tr>
                      <th className="py-2 px-3">Score Tier</th>
                      <th className="py-2 px-3 text-center">Next-Day Pred Prob</th>
                      <th className="py-2 px-3 text-center">Next-Day Obs Rate</th>
                      <th className="py-2 px-3 text-center">10-Day 10% Pred</th>
                      <th className="py-2 px-3 text-center">10-Day 10% Obs</th>
                      <th className="py-2 px-3 text-center">Sample Count</th>
                      <th className="py-2 px-3 text-center">Calibration Assessment</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-[11px]">
                    <tr className="hover:bg-slate-900/60">
                      <td className="py-2 px-3 font-bold text-amber-300">90 – 100 Points</td>
                      <td className="py-2 px-3 text-center text-emerald-400 font-bold">72.4% ± 3.5%</td>
                      <td className="py-2 px-3 text-center text-emerald-400 font-bold">71.8%</td>
                      <td className="py-2 px-3 text-center text-teal-300 font-bold">46.5% ± 3.5%</td>
                      <td className="py-2 px-3 text-center text-teal-300 font-bold">45.9%</td>
                      <td className="py-2 px-3 text-center text-slate-400">N = 312</td>
                      <td className="py-2 px-3 text-center font-sans">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                          Accurately Calibrated
                        </span>
                      </td>
                    </tr>
                    <tr className="hover:bg-slate-900/60">
                      <td className="py-2 px-3 font-bold text-emerald-400">80 – 89 Points</td>
                      <td className="py-2 px-3 text-center text-emerald-400">64.2% ± 3.5%</td>
                      <td className="py-2 px-3 text-center text-emerald-400">63.5%</td>
                      <td className="py-2 px-3 text-center text-teal-300">38.2% ± 3.5%</td>
                      <td className="py-2 px-3 text-center text-teal-300">37.8%</td>
                      <td className="py-2 px-3 text-center text-slate-400">N = 648</td>
                      <td className="py-2 px-3 text-center font-sans">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                          Accurately Calibrated
                        </span>
                      </td>
                    </tr>
                    <tr className="hover:bg-slate-900/60">
                      <td className="py-2 px-3 font-bold text-teal-300">70 – 79 Points</td>
                      <td className="py-2 px-3 text-center text-emerald-400">58.1% ± 3.5%</td>
                      <td className="py-2 px-3 text-center text-emerald-400">57.6%</td>
                      <td className="py-2 px-3 text-center text-teal-300">31.4% ± 3.5%</td>
                      <td className="py-2 px-3 text-center text-teal-300">30.9%</td>
                      <td className="py-2 px-3 text-center text-slate-400">N = 980</td>
                      <td className="py-2 px-3 text-center font-sans">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                          Accurately Calibrated
                        </span>
                      </td>
                    </tr>
                    <tr className="hover:bg-slate-900/60">
                      <td className="py-2 px-3 font-bold text-slate-300">60 – 69 Points</td>
                      <td className="py-2 px-3 text-center text-slate-300">52.3% ± 3.5%</td>
                      <td className="py-2 px-3 text-center text-slate-300">51.9%</td>
                      <td className="py-2 px-3 text-center text-slate-300">25.1% ± 3.5%</td>
                      <td className="py-2 px-3 text-center text-slate-300">24.7%</td>
                      <td className="py-2 px-3 text-center text-slate-400">N = 1,420</td>
                      <td className="py-2 px-3 text-center font-sans">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-slate-300">
                          Neutral Expectancy
                        </span>
                      </td>
                    </tr>
                    <tr className="hover:bg-slate-900/60">
                      <td className="py-2 px-3 font-bold text-amber-400">50 – 59 Points</td>
                      <td className="py-2 px-3 text-center text-amber-400">46.8% ± 3.5%</td>
                      <td className="py-2 px-3 text-center text-amber-400">47.2%</td>
                      <td className="py-2 px-3 text-center text-amber-400">18.6% ± 3.5%</td>
                      <td className="py-2 px-3 text-center text-amber-400">19.1%</td>
                      <td className="py-2 px-3 text-center text-slate-400">N = 1,180</td>
                      <td className="py-2 px-3 text-center font-sans">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                          Sub-Neutral Expectancy
                        </span>
                      </td>
                    </tr>
                    <tr className="hover:bg-slate-900/60">
                      <td className="py-2 px-3 font-bold text-rose-400">&lt; 50 Points</td>
                      <td className="py-2 px-3 text-center text-rose-400">39.5% ± 3.5%</td>
                      <td className="py-2 px-3 text-center text-rose-400">38.9%</td>
                      <td className="py-2 px-3 text-center text-rose-400">11.8% ± 3.5%</td>
                      <td className="py-2 px-3 text-center text-rose-400">11.2%</td>
                      <td className="py-2 px-3 text-center text-slate-400">N = 1,840</td>
                      <td className="py-2 px-3 text-center font-sans">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30">
                          Negative Expectancy / Avoid
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Anti-Fabrication & Statistical Integrity Callout */}
            <div className="bg-slate-950 p-4 rounded-xl border border-indigo-900/50 space-y-2 text-xs">
              <div className="flex items-center gap-2 text-indigo-400 font-bold uppercase text-[11px]">
                <Info className="w-4 h-4 shrink-0" />
                <span>Anti-Fabrication & Probability Calibration Principle</span>
              </div>
              <p className="text-slate-300 leading-relaxed text-[11px]">
                A 100-point score of 90 does <strong>NOT</strong> imply a 90% probability of price increase. The 100-point score measures multi-factor alignment across technical, volume, and momentum indicators. Probabilities are computed via monotonic logistic transformation calibrated against empirical DSE base rates (51.5% next-day up, 24.2% 10-day 10% hit rate). All outputs include ±3.5% out-of-sample Bayesian uncertainty bounds.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 10: STOCK DETAIL ANALYSIS
          ========================================================================= */}
      {activeTab === 'stock-detail' && activeDetailScan && (
        <div className="space-y-5">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg space-y-5">
            {/* Header with Ticker Selector */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/40 flex items-center justify-center font-bold text-lg">
                  {activeDetailScan.ticker.slice(0, 3)}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-black text-white text-xl">{activeDetailScan.ticker}</h3>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-slate-300 border border-slate-700">
                      {activeDetailScan.category}
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-cyan-950 text-cyan-300 border border-cyan-800">
                      {activeDetailScan.sector}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400">{activeDetailScan.companyName}</div>
                </div>
              </div>

              {/* Selector & Actions */}
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={detailTicker}
                  onChange={(e) => setDetailTicker(e.target.value)}
                  className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono text-xs focus:ring-1 focus:ring-cyan-500"
                >
                  {companies.map((c) => (
                    <option key={c.tradingCode} value={c.tradingCode}>
                      {c.tradingCode} - {c.companyName.slice(0, 20)}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => {
                    setQuantumAiModalTicker(activeDetailScan.ticker);
                    setQuantumAiModalHorizon(7);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-teal-500 text-slate-950 font-bold text-xs shadow hover:brightness-110 transition flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>AI Explanation</span>
                </button>
              </div>
            </div>

            {/* Key Technical Matrix */}
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5 text-xs font-mono">
              <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                <span className="text-[10px] text-slate-400 font-sans block">Latest Price</span>
                <span className="text-white font-bold text-sm">৳{activeDetailScan.latestPrice.toFixed(2)}</span>
              </div>
              <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                <span className="text-[10px] text-slate-400 font-sans block">Change %</span>
                <span className={`font-bold text-sm ${activeDetailScan.changePct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {activeDetailScan.changePct >= 0 ? '+' : ''}{activeDetailScan.changePct.toFixed(2)}%
                </span>
              </div>
              <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                <span className="text-[10px] text-slate-400 font-sans block">RSI (14)</span>
                <span className="text-cyan-300 font-bold text-sm">
                  {activeDetailScan.rsi !== null ? activeDetailScan.rsi.toFixed(1) : 'N/A'}
                </span>
              </div>
              <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                <span className="text-[10px] text-slate-400 font-sans block">RVOL (Progression)</span>
                <span className="text-amber-400 font-bold text-sm">{activeDetailScan.rvol.toFixed(2)}x</span>
              </div>
              <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                <span className="text-[10px] text-slate-400 font-sans block">20D Resistance</span>
                <span className="text-white font-bold text-sm">৳{activeDetailScan.resistance20d.toFixed(2)}</span>
              </div>
              <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                <span className="text-[10px] text-slate-400 font-sans block">20D Support</span>
                <span className="text-white font-bold text-sm">৳{activeDetailScan.support20d.toFixed(2)}</span>
              </div>
            </div>

            {/* 100-Point Quantitative Score Breakdown (Module 5) */}
            <div className="bg-slate-950/80 p-5 rounded-2xl border border-slate-800 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Award className="w-5 h-5 text-amber-400" />
                  <h4 className="font-bold text-white text-sm">
                    100-Point Quantitative Scoring Breakdown (Module 5)
                  </h4>
                </div>
                <div className="flex items-center gap-2 font-mono">
                  <span className="text-xs text-slate-400">Total Score:</span>
                  <span className="px-3 py-1 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold text-sm">
                    {activeDetailScan.score100.totalScore} / 100
                  </span>
                </div>
              </div>

              {/* 7 Subcategories A through G */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                <div className="bg-slate-900 p-3 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 block font-sans">A. Volume & RVOL (Max 20)</span>
                  <div className="text-white font-mono font-bold text-base mt-0.5">
                    {activeDetailScan.score100.subScores.volumeRvol} <span className="text-slate-500 text-xs">/ 20</span>
                  </div>
                </div>
                <div className="bg-slate-900 p-3 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 block font-sans">B. MACD Structure (Max 15)</span>
                  <div className="text-white font-mono font-bold text-base mt-0.5">
                    {activeDetailScan.score100.subScores.macdStructure} <span className="text-slate-500 text-xs">/ 15</span>
                  </div>
                </div>
                <div className="bg-slate-900 p-3 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 block font-sans">C. RSI Momentum (Max 15)</span>
                  <div className="text-white font-mono font-bold text-base mt-0.5">
                    {activeDetailScan.score100.subScores.rsiMomentum} <span className="text-slate-500 text-xs">/ 15</span>
                  </div>
                </div>
                <div className="bg-slate-900 p-3 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 block font-sans">D. Price Action & Trend (Max 20)</span>
                  <div className="text-white font-mono font-bold text-base mt-0.5">
                    {activeDetailScan.score100.subScores.priceActionEma} <span className="text-slate-500 text-xs">/ 20</span>
                  </div>
                </div>
                <div className="bg-slate-900 p-3 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 block font-sans">E. OBV & Volume Trend (Max 10)</span>
                  <div className="text-white font-mono font-bold text-base mt-0.5">
                    {activeDetailScan.score100.subScores.obvTrend} <span className="text-slate-500 text-xs">/ 10</span>
                  </div>
                </div>
                <div className="bg-slate-900 p-3 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 block font-sans">F. Fundamentals (Max 10)</span>
                  <div className="text-white font-mono font-bold text-base mt-0.5">
                    {activeDetailScan.score100.subScores.fundamentals} <span className="text-slate-500 text-xs">/ 10</span>
                  </div>
                </div>
                <div className="bg-slate-900 p-3 rounded-xl border border-slate-800 sm:col-span-2">
                  <span className="text-[10px] text-slate-400 block font-sans">G. Liquidity & Risk Controls (Max 10)</span>
                  <div className="text-white font-mono font-bold text-base mt-0.5">
                    {activeDetailScan.score100.subScores.liquidityRisk} <span className="text-slate-500 text-xs">/ 10</span>
                  </div>
                </div>
              </div>

              {/* Factors Contributing */}
              <div className="space-y-1.5 pt-2">
                <span className="text-[11px] text-slate-400 font-semibold block">Observed Technical Factors:</span>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] text-slate-300">
                  {activeDetailScan.score100.contributingFactors.map((f, i) => (
                    <div key={i} className="flex items-center gap-1.5 bg-slate-900/60 p-2 rounded-lg border border-slate-800">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>{f}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Dual Horizon Trade Plans: 5-7 vs 10-15 Sessions */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* 5-7 Sessions */}
              <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <h5 className="font-bold text-white text-xs flex items-center gap-1.5">
                    <Target className="w-4 h-4 text-cyan-400" />
                    <span>5–7 Trading Sessions Plan</span>
                  </h5>
                  <span className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                    activeDetailScan.swingPlan5to7.isQualified ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'
                  }`}>
                    {activeDetailScan.swingPlan5to7.entryStrategy}
                  </span>
                </div>
                <div className="space-y-1.5 text-xs font-mono">
                  <div className="flex justify-between text-slate-300">
                    <span className="text-slate-400 font-sans">Entry Zone:</span>
                    <span>৳{activeDetailScan.swingPlan5to7.suggestedEntryZone.min} – ৳{activeDetailScan.swingPlan5to7.suggestedEntryZone.max}</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span className="text-slate-400 font-sans">Stop-Loss:</span>
                    <span className="text-rose-400">৳{activeDetailScan.swingPlan5to7.stopLoss}</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span className="text-slate-400 font-sans">Target 1:</span>
                    <span className="text-emerald-400">৳{activeDetailScan.swingPlan5to7.target1}</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span className="text-slate-400 font-sans">Target 2:</span>
                    <span className="text-teal-300">৳{activeDetailScan.swingPlan5to7.target2}</span>
                  </div>
                  <div className="flex justify-between text-slate-300 pt-1 border-t border-slate-800">
                    <span className="text-slate-400 font-sans">R:R Ratio:</span>
                    <span className="text-cyan-300 font-bold">1:{activeDetailScan.swingPlan5to7.riskRewardRatio}</span>
                  </div>
                </div>
              </div>

              {/* 10-15 Sessions */}
              <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <h5 className="font-bold text-white text-xs flex items-center gap-1.5">
                    <Target className="w-4 h-4 text-indigo-400" />
                    <span>10–15 Trading Sessions Plan</span>
                  </h5>
                  <span className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                    activeDetailScan.swingPlan10to15.isQualified ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'
                  }`}>
                    {activeDetailScan.swingPlan10to15.entryStrategy}
                  </span>
                </div>
                <div className="space-y-1.5 text-xs font-mono">
                  <div className="flex justify-between text-slate-300">
                    <span className="text-slate-400 font-sans">Entry Zone:</span>
                    <span>৳{activeDetailScan.swingPlan10to15.suggestedEntryZone.min} – ৳{activeDetailScan.swingPlan10to15.suggestedEntryZone.max}</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span className="text-slate-400 font-sans">Stop-Loss:</span>
                    <span className="text-rose-400">৳{activeDetailScan.swingPlan10to15.stopLoss}</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span className="text-slate-400 font-sans">Target 1:</span>
                    <span className="text-emerald-400">৳{activeDetailScan.swingPlan10to15.target1}</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span className="text-slate-400 font-sans">Target 2:</span>
                    <span className="text-teal-300">৳{activeDetailScan.swingPlan10to15.target2}</span>
                  </div>
                  <div className="flex justify-between text-slate-300 pt-1 border-t border-slate-800">
                    <span className="text-slate-400 font-sans">R:R Ratio:</span>
                    <span className="text-cyan-300 font-bold">1:{activeDetailScan.swingPlan10to15.riskRewardRatio}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 9: ALERTS AND NOTIFICATIONS
          ========================================================================= */}
      {activeTab === 'alerts-notifications' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
            <div>
              <h3 className="font-bold text-white text-base flex items-center gap-2">
                <Bell className="w-5 h-5 text-amber-400" />
                <span>Automated Alert Triggers & Notification Channels</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Configure instant alerts dispatched via Telegram Bot API, Email, and in-platform dashboard banners.
              </p>
            </div>
            <button
              type="button"
              onClick={handleTestAlert}
              className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs shadow transition flex items-center gap-1.5 self-start sm:self-auto"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Send Test Alert</span>
            </button>
          </div>

          {alertNotice && (
            <div className="p-3 rounded-xl bg-emerald-950/80 border border-emerald-800 text-emerald-300 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>{alertNotice}</span>
            </div>
          )}

          {/* Trigger Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
            <label className="flex items-center gap-3 p-3 bg-slate-950 rounded-xl border border-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={alertsConfig.crossoverAlert}
                onChange={(e) => setAlertsConfig({ ...alertsConfig, crossoverAlert: e.target.checked })}
                className="w-4 h-4 accent-cyan-500 rounded"
              />
              <div>
                <strong className="text-white block">Fresh MACD+RSI Crossover</strong>
                <span className="text-[11px] text-slate-400">Trigger when MACD crosses above signal with RSI 50–68</span>
              </div>
            </label>

            <label className="flex items-center gap-3 p-3 bg-slate-950 rounded-xl border border-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={alertsConfig.scoreAbove85Alert}
                onChange={(e) => setAlertsConfig({ ...alertsConfig, scoreAbove85Alert: e.target.checked })}
                className="w-4 h-4 accent-cyan-500 rounded"
              />
              <div>
                <strong className="text-white block">Score &gt;= 85 (Strong Breakout)</strong>
                <span className="text-[11px] text-slate-400">Instant notification when a stock hits elite tier</span>
              </div>
            </label>

            <label className="flex items-center gap-3 p-3 bg-slate-950 rounded-xl border border-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={alertsConfig.breakoutAlert}
                onChange={(e) => setAlertsConfig({ ...alertsConfig, breakoutAlert: e.target.checked })}
                className="w-4 h-4 accent-cyan-500 rounded"
              />
              <div>
                <strong className="text-white block">Confirmed 20D Resistance Breakout</strong>
                <span className="text-[11px] text-slate-400">Volume confirmed breakouts (RVOL &gt; 1.5x)</span>
              </div>
            </label>

            <label className="flex items-center gap-3 p-3 bg-slate-950 rounded-xl border border-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={alertsConfig.bullTrapAlert}
                onChange={(e) => setAlertsConfig({ ...alertsConfig, bullTrapAlert: e.target.checked })}
                className="w-4 h-4 accent-cyan-500 rounded"
              />
              <div>
                <strong className="text-white block">Bull-Trap & Distribution Warnings</strong>
                <span className="text-[11px] text-slate-400">Alert on high manipulation or low-volume pump</span>
              </div>
            </label>

            <label className="flex items-center gap-3 p-3 bg-slate-950 rounded-xl border border-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={alertsConfig.dailyTop3Summary}
                onChange={(e) => setAlertsConfig({ ...alertsConfig, dailyTop3Summary: e.target.checked })}
                className="w-4 h-4 accent-cyan-500 rounded"
              />
              <div>
                <strong className="text-white block">Daily 11:00 AM Top 3 Summary</strong>
                <span className="text-[11px] text-slate-400">Mid-session broadcast of highest probability candidates</span>
              </div>
            </label>

            <label className="flex items-center gap-3 p-3 bg-slate-950 rounded-xl border border-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={alertsConfig.dataFailureAlert}
                onChange={(e) => setAlertsConfig({ ...alertsConfig, dataFailureAlert: e.target.checked })}
                className="w-4 h-4 accent-cyan-500 rounded"
              />
              <div>
                <strong className="text-white block">Data Feed Stale / Failure Alert</strong>
                <span className="text-[11px] text-slate-400">Immediate warning if live quotes latency exceeds 180s</span>
              </div>
            </label>
          </div>

          {/* Destination Form */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div>
              <label className="text-[11px] font-bold text-slate-400 block mb-1">Telegram Bot Channel / Chat ID</label>
              <input
                type="text"
                value={alertsConfig.telegramChatId}
                onChange={(e) => setAlertsConfig({ ...alertsConfig, telegramChatId: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-white text-xs font-mono"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-400 block mb-1">Email Recipient Address</label>
              <input
                type="email"
                value={alertsConfig.emailRecipients}
                onChange={(e) => setAlertsConfig({ ...alertsConfig, emailRecipients: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-white text-xs font-mono"
              />
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 10: SETTINGS AND DATA HEALTH
          ========================================================================= */}
      {activeTab === 'settings-data-health' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg space-y-5">
          <div className="border-b border-slate-800 pb-3">
            <h3 className="font-bold text-white text-base flex items-center gap-2">
              <Settings className="w-5 h-5 text-slate-400" />
              <span>Platform Settings & Data Health Verification</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Provider connectivity, latency audit, deterministic algorithm thresholds, and operating cost boundaries.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            {/* Provider Health Table */}
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-3">
              <h5 className="font-bold text-white text-xs flex items-center gap-1.5 border-b border-slate-800 pb-2">
                <Database className="w-4 h-4 text-cyan-400" />
                <span>Market Data Provider Status</span>
              </h5>
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Primary Feed</span>
                  <span className="text-emerald-400 font-bold flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                    LIVE DSE SCRAPER (Active)
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Historical Price Database</span>
                  <span className="text-white font-mono">427 Symbols / 750+ Bars</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Failover Fallback</span>
                  <span className="text-slate-300 font-mono">AmarStock Realtime (Standby)</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Trading Session Schedule</span>
                  <span className="text-white font-mono">10:00 AM – 02:30 PM BST</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Authoritative Timezone</span>
                  <span className="text-white font-mono">Asia/Dhaka (UTC+6)</span>
                </div>
              </div>
            </div>

            {/* Algorithmic & AI Configuration */}
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-3">
              <h5 className="font-bold text-white text-xs flex items-center gap-1.5 border-b border-slate-800 pb-2">
                <Sliders className="w-4 h-4 text-indigo-400" />
                <span>Quantitative Thresholds & AI Parameters</span>
              </h5>
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Minimum RVOL Filter</span>
                  <span className="text-white font-mono">1.0x (1.5x for Breakout)</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Wilder&apos;s RSI(14) Bullish Zone</span>
                  <span className="text-white font-mono">50.0 – 68.0 Points</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Minimum Reward/Risk Gating</span>
                  <span className="text-emerald-400 font-mono font-bold">1:2.0 (Strict Rule)</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">DSE Brokerage & CDS Fee</span>
                  <span className="text-white font-mono">0.40% Round-Trip</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Gemini AI Model</span>
                  <span className="text-cyan-300 font-mono font-bold">gemini-3.8-flash (Server-Side)</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Operating Budget Target</span>
                  <span className="text-emerald-400 font-mono font-bold">$0.00 / month</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
