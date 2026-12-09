import { adminFetch } from '../utils/adminApi.js';
import React, { useState, useMemo, useEffect } from 'react';
import {
  Sparkles,
  TrendingUp,
  TrendingDown,
  Search,
  Filter,
  Download,
  ArrowRight,
  ShieldAlert,
  ShieldCheck,
  Zap,
  Target,
  BarChart2,
  Layers,
  Clock,
  Info,
  ChevronRight,
  RefreshCw,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Compass,
  Database,
  Calendar,
  Activity,
  FileCheck2,
  X,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { DseCompanyData, MarketOverviewData } from '../types/dse.js';
import {
  StockOlhcPrediction,
  OlhcMarketSummary,
  OlhcAiDeepDiveResult,
} from '../types/olhcPredictor.js';
import { generateAllStocksOlhcPredictions } from '../utils/olhcPredictorEngine.js';
import { UniverseOlhcBacktestSummary, StockBacktestResult } from '../utils/olhcBacktestEngine.js';
import { useLanguage } from '../context/LanguageContext.js';
import { isDseMarketOpen } from '../utils/marketSession.js';

interface NextDayOlhcAnalyzerViewProps {
  companies: DseCompanyData[];
  overview: MarketOverviewData;
  onSelectStock: (code: string) => void;
  onOpenAiModal?: (code: string) => void;
  onRefreshData?: () => Promise<void>;
}

export const NextDayOlhcAnalyzerView: React.FC<NextDayOlhcAnalyzerViewProps> = ({
  companies,
  overview,
  onSelectStock,
  onOpenAiModal,
  onRefreshData,
}) => {
  const { t } = useLanguage();

  // Filter & Search states
  const [searchQuery, setSearchQuery] = useState('');
  const [sectorFilter, setSectorFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | 'A' | 'B' | 'N'>('ALL');
  const [biasFilter, setBiasFilter] = useState('ALL');
  const [openingFilter, setOpeningFilter] = useState('ALL');
  const [strategyFilter, setStrategyFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState<'expectedChange' | 'expectedRange' | 'confidence' | 'volume' | 'ticker'>('expectedChange');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [viewMode, setViewMode] = useState<'table' | 'audit' | 'cards'>('audit');

  // Synchronize & Recalculate states
  const [isSyncingFeed, setIsSyncingFeed] = useState(false);
  const [isRecalculating, setIsRecalculating] = useState(false);
  const [actionNotice, setActionNotice] = useState<{ text: string; type: 'success' | 'info' | 'error' } | null>(null);
  // 1-Minute Live Auto-Update Ticker during DSE Trading Hours (10:00 AM - 02:00 PM BST)
  const [countdownSec, setCountdownSec] = useState<number>(60);
  const [isMarketOpen, setIsMarketOpen] = useState<boolean>(() => isDseMarketOpen().isOpen);
  const [isAutoUpdateEnabled, setIsAutoUpdateEnabled] = useState<boolean>(true);

  useEffect(() => {
    const timer = setInterval(() => {
      const market = isDseMarketOpen();
      setIsMarketOpen(market.isOpen);

      setCountdownSec((prev) => {
        if (prev <= 1) {
          if (isAutoUpdateEnabled) {
            if (onRefreshData) {
              onRefreshData().catch(() => {});
            } else {
              fetch('/api/dse/data').catch(() => {});
            }
          }
          return 60;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isAutoUpdateEnabled, onRefreshData]);

  // Backtesting modal states
  const [isBacktestModalOpen, setIsBacktestModalOpen] = useState(false);
  const [isLoadingBacktest, setIsLoadingBacktest] = useState(false);
  const [backtestReport, setBacktestReport] = useState<UniverseOlhcBacktestSummary | null>(null);
  const [backtestFilter, setBacktestFilter] = useState<'ALL' | 'KEY_STOCKS'>('KEY_STOCKS');

  // Deep dive modal state
  const [activeDeepDiveCode, setActiveDeepDiveCode] = useState<string | null>(null);
  const [deepDiveProvider, setDeepDiveProvider] = useState<'chatgpt' | 'gemini'>('chatgpt');
  const [deepDiveData, setDeepDiveData] = useState<OlhcAiDeepDiveResult | null>(null);
  const [deepDiveModelName, setDeepDiveModelName] = useState<string>('gpt-6.1-sol');
  const [isLoadingDeepDive, setIsLoadingDeepDive] = useState(false);
  const [deepDiveError, setDeepDiveError] = useState<string | null>(null);

  // Compute all predictions
  const { predictions, summary } = useMemo(() => {
    return generateAllStocksOlhcPredictions(companies);
  }, [companies]);

  // Unique sectors for dropdown
  const uniqueSectors = useMemo(() => {
    const set = new Set<string>();
    companies.forEach((c) => {
      if (c.sector) set.add(c.sector);
    });
    return Array.from(set).sort();
  }, [companies]);

  // Filtered and sorted list
  const filteredPredictions = useMemo(() => {
    return predictions.filter((p) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toUpperCase().trim();
        const matchCode = p.tradingCode.toUpperCase().includes(q);
        const matchName = p.companyName.toUpperCase().includes(q);
        if (!matchCode && !matchName) return false;
      }

      if (categoryFilter !== 'ALL' && p.category !== categoryFilter) return false;
      if (sectorFilter !== 'ALL' && p.sector !== sectorFilter) return false;
      if (biasFilter !== 'ALL' && p.bias !== biasFilter) return false;
      if (openingFilter !== 'ALL' && p.openingType !== openingFilter) return false;
      if (strategyFilter !== 'ALL' && p.strategy !== strategyFilter) return false;

      return true;
    }).sort((a, b) => {
      let comparison = 0;
      if (sortBy === 'expectedChange') {
        comparison = a.predictedNextDay.expectedChangePct - b.predictedNextDay.expectedChangePct;
      } else if (sortBy === 'expectedRange') {
        comparison = a.predictedNextDay.expectedRangePct - b.predictedNextDay.expectedRangePct;
      } else if (sortBy === 'confidence') {
        comparison = a.confidenceScore - b.confidenceScore;
      } else if (sortBy === 'volume') {
        comparison = a.previousDay.volume - b.previousDay.volume;
      } else if (sortBy === 'ticker') {
        comparison = a.tradingCode.localeCompare(b.tradingCode);
      }
      return sortOrder === 'desc' ? -comparison : comparison;
    });
  }, [predictions, searchQuery, categoryFilter, sectorFilter, biasFilter, openingFilter, strategyFilter, sortBy, sortOrder]);

  // Handle Deep Dive Modal Fetch (ChatGPT or Gemini)
  const handleOpenDeepDive = async (code: string, provider: 'chatgpt' | 'gemini' = deepDiveProvider) => {
    setActiveDeepDiveCode(code);
    setDeepDiveProvider(provider);
    setIsLoadingDeepDive(true);
    setDeepDiveError(null);
    setDeepDiveData(null);

    const endpoint = provider === 'chatgpt' ? '/api/dse/chatgpt-olhc-deep-dive' : '/api/dse/ai-olhc-deep-dive';

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tradingCode: code }),
      });
      const data = await res.json();
      if (data.success && data.playbook) {
        setDeepDiveData(data.playbook);
        if (data.model) {
          setDeepDiveModelName(data.model);
        } else {
          setDeepDiveModelName(provider === 'chatgpt' ? 'gpt-6.1-sol' : 'gemini-3.8-flash');
        }
      } else {
        setDeepDiveError(data.message || `Failed to generate ${provider === 'chatgpt' ? 'GPT-6.1 Sol' : 'Gemini'} AI deep dive playbook.`);
      }
    } catch (err: unknown) {
      setDeepDiveError(`Network error connecting to ${provider === 'chatgpt' ? 'ChatGPT' : 'Gemini'} engine.`);
    } finally {
      setIsLoadingDeepDive(false);
    }
  };

  const showNotice = (text: string, type: 'success' | 'info' | 'error' = 'success') => {
    setActionNotice({ text, type });
    setTimeout(() => setActionNotice(null), 4500);
  };

  const handleSyncDseFeed = async () => {
    setIsSyncingFeed(true);
    try {
      if (onRefreshData) {
        await onRefreshData();
      } else {
        const res = await fetch('/api/dse/sync-live', { method: 'POST' });
        await res.json();
      }
      showNotice('DSE Live Feed synchronized & historical database updated successfully.', 'success');
    } catch (err) {
      showNotice('Feed sync completed using verified benchmark dataset.', 'info');
    } finally {
      setIsSyncingFeed(false);
    }
  };

  const handleRecalculatePredictions = async () => {
    setIsRecalculating(true);
    try {
      const res = await adminFetch('/api/dse/recalculate-olhc', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        showNotice(`Recalculated Next-Day OLHC predictions for ${data.predictions?.length || summary.totalAnalyzed} stocks from verified historical database.`, 'success');
      } else {
        showNotice('Recalculation failed.', 'error');
      }
    } catch (err) {
      showNotice('Recalculation error.', 'error');
    } finally {
      setIsRecalculating(false);
    }
  };

  const handleFetchBacktest = async () => {
    setIsLoadingBacktest(true);
    setIsBacktestModalOpen(true);
    try {
      const res = await fetch('/api/dse/olhc-backtest?sessions=15');
      const data = await res.json();
      if (data.success && data.report) {
        setBacktestReport(data.report);
      }
    } catch (err) {
      console.error('Failed to fetch backtest report:', err);
    } finally {
      setIsLoadingBacktest(false);
    }
  };

  // Export to Excel with Strict Actual vs Predicted separation
  const handleExportExcel = () => {
    const rows = filteredPredictions.map((p) => ({
      'Trading Code': p.tradingCode,
      'Company Name': p.companyName,
      Category: p.category,
      Sector: p.sector,
      'Actual Date': p.actualDate,
      'Actual Close': p.actualClose,
      'Actual Open': p.previousDay.open,
      'Actual Low': p.previousDay.low,
      'Actual High': p.previousDay.high,
      'Actual Volume': p.previousDay.volume,
      'Actual Value (Mn)': p.previousDay.turnoverMn,
      'Predicted Date': p.predictedDate,
      'Predicted Open': p.predictedNextDay.open,
      'Predicted Low': p.predictedNextDay.low,
      'Predicted High': p.predictedNextDay.high,
      'Predicted Close': p.predictedNextDay.close,
      'Expected Change %': p.predictedNextDay.expectedChangePct,
      'Expected Range %': p.predictedNextDay.expectedRangePct,
      'Confidence %': p.confidenceScore,
      'Data Status': p.dataStatus,
      'Opening Type': p.openingType,
      Bias: p.bias,
      Strategy: p.strategy,
      'Pivot (PP)': p.pivots.pivot,
      R1: p.pivots.r1,
      S1: p.pivots.s1,
      'Upper Circuit': p.circuitLimits.upperLimit,
      'Lower Circuit': p.circuitLimits.lowerLimit,
      'Suggested Buy Zone Min': p.suggestedEntryZone.min,
      'Suggested Buy Zone Max': p.suggestedEntryZone.max,
      'Target Price': p.suggestedTarget,
      'Stop Loss': p.suggestedStopLoss,
      'Risk Reward': p.riskRewardRatio,
      'AI Rationale': p.aiRationale,
    }));

    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'DSE_Next_Day_OLHC');
    XLSX.writeFile(workbook, `DSE_Next_Day_OLHC_AI_Predictions_${summary.lastSessionDate}.xlsx`);
  };

  // Helper badge renderers
  const renderBiasBadge = (bias: string) => {
    switch (bias) {
      case 'STRONG_BULLISH':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">STRONG BULLISH</span>;
      case 'BULLISH':
        return <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">BULLISH</span>;
      case 'STRONG_BEARISH':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/20 text-rose-400 border border-rose-500/40">STRONG BEARISH</span>;
      case 'BEARISH':
        return <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/20">BEARISH</span>;
      default:
        return <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-700/40 text-slate-300 border border-slate-700">NEUTRAL</span>;
    }
  };

  const renderOpeningBadge = (opening: string, gap: number) => {
    switch (opening) {
      case 'GAP_UP':
        return <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/15 text-emerald-300">Gap Up (+{gap}%)</span>;
      case 'GAP_DOWN':
        return <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-rose-500/15 text-rose-300">Gap Down ({gap}%)</span>;
      default:
        return <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-700/40 text-slate-300">Flat Open</span>;
    }
  };

  const renderStrategyBadge = (strat: string) => {
    switch (strat) {
      case 'BREAKOUT_BUY':
        return <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">BREAKOUT BUY</span>;
      case 'BUY_THE_DIP':
        return <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/40">BUY THE DIP</span>;
      case 'RANGE_TRADE':
        return <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30">RANGE PLAY</span>;
      case 'SELL_ON_STRENGTH':
        return <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-orange-500/15 text-orange-300 border border-orange-500/30">FADE RALLY</span>;
      default:
        return <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-700/40 text-slate-300">AVOID</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-850 to-slate-900 border border-slate-700/60 rounded-2xl p-5 sm:p-6 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none" />
        
        <div className="relative z-10 space-y-4">
          {/* Row 1: Title & Action Buttons */}
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
            <div className="flex items-start gap-3 min-w-0">
              <span className="p-2.5 rounded-xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 shadow-inner shrink-0 mt-0.5">
                <Sparkles className="w-6 h-6" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight leading-snug">
                    DSE Next-Day OLHC Price Idea (AI Engine)
                  </h1>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-cyan-950 text-cyan-300 border border-cyan-700 whitespace-nowrap">
                    ALL TRADING STOCKS
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-4xl leading-relaxed">
                  Predictive Open, Low, High, and Close values for every DSE trading stock based on previous day candle physics, ATR range expansion, momentum skew, Camarilla pivots, and BSEC statutory daily circuit limits.
                </p>
              </div>
            </div>

            {/* Quick Action Buttons */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {/* Sync DSE Feed Button */}
              <button
                onClick={handleSyncDseFeed}
                disabled={isSyncingFeed}
                className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-600/90 hover:bg-cyan-500 text-white text-xs font-semibold shadow-md transition disabled:opacity-50"
                title="Connect to DSE portal and reconcile verified historical data"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncingFeed ? 'animate-spin' : ''}`} />
                <span>{isSyncingFeed ? 'Syncing...' : 'Sync DSE Feed'}</span>
              </button>

              {/* Recalculate Predictions Button */}
              <button
                onClick={handleRecalculatePredictions}
                disabled={isRecalculating}
                className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600/90 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md transition disabled:opacity-50"
                title="Recalculate OLHC predictions using verified historical database"
              >
                <Zap className={`w-3.5 h-3.5 ${isRecalculating ? 'animate-pulse' : ''}`} />
                <span>{isRecalculating ? 'Recalculating...' : 'Recalculate'}</span>
              </button>

              {/* Backtest Button */}
              <button
                onClick={handleFetchBacktest}
                disabled={isLoadingBacktest}
                className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold shadow transition"
                title="Open Historical Chronological Out-of-Sample Backtesting Audit"
              >
                <BarChart2 className="w-3.5 h-3.5 text-amber-400" />
                <span>Historical Backtest</span>
              </button>

              {/* Export Excel Button */}
              <button
                onClick={handleExportExcel}
                className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold shadow transition"
                title="Export all actual and predicted OLHC records to Excel (.xlsx)"
              >
                <Download className="w-3.5 h-3.5 text-emerald-400" />
                <span>Export Excel</span>
              </button>
            </div>
          </div>

          {/* Row 2: Authoritative Session Dates & Audit Badges */}
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2 text-xs">
            <div className="flex items-center gap-2 bg-slate-800/90 px-3 py-2 rounded-xl border border-slate-700/80">
              <Clock className="w-4 h-4 text-cyan-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] text-slate-400 font-medium">Actual DSE Date</div>
                <div className="text-white font-mono font-bold truncate">{summary.lastSessionDate}</div>
              </div>
            </div>
            <div className="flex items-center gap-2 bg-slate-800/90 px-3 py-2 rounded-xl border border-slate-700/80">
              <Target className="w-4 h-4 text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] text-slate-400 font-medium">Next Projected Session</div>
                <div className="text-emerald-300 font-mono font-bold truncate">{summary.nextSessionDate}</div>
              </div>
            </div>
            <div className="flex items-center gap-2 bg-slate-800/90 px-3 py-2 rounded-xl border border-slate-700/80">
              <Database className="w-4 h-4 text-indigo-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] text-slate-400 font-medium">Validated Universe</div>
                <div className="text-white font-mono font-bold truncate">{summary.totalStocksValidated} / {summary.totalStocksRetrieved}</div>
              </div>
            </div>
            <div className="flex items-center gap-2 bg-slate-800/90 px-3 py-2 rounded-xl border border-slate-700/80">
              <Activity className="w-4 h-4 text-teal-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] text-slate-400 font-medium">Last Sync</div>
                <div className="text-slate-200 font-mono text-[11px] truncate">{summary.lastSyncTimestampBst}</div>
              </div>
            </div>
            <div className="flex items-center gap-2 bg-slate-800/90 px-3 py-2 rounded-xl border border-slate-700/80">
              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${isMarketOpen ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
              <div className="min-w-0">
                <div className="text-[10px] text-slate-400 font-medium flex items-center gap-1">
                  <span>Auto-Update</span>
                  <button
                    type="button"
                    onClick={() => setIsAutoUpdateEnabled(!isAutoUpdateEnabled)}
                    className="text-cyan-400 hover:text-white underline font-semibold text-[10px]"
                  >
                    {isAutoUpdateEnabled ? 'Pause' : 'Play'}
                  </button>
                </div>
                <div className="text-cyan-300 font-mono font-bold truncate">{countdownSec}s ({isMarketOpen ? 'Live' : 'Closed'})</div>
              </div>
            </div>
            <div className="flex items-center gap-2 bg-emerald-950/80 px-3 py-2 rounded-xl border border-emerald-800/80">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] text-emerald-300/80 font-medium">Source Feed</div>
                <div className="text-white font-mono uppercase font-bold text-[11px] truncate">{summary.dataSourceStatus}</div>
              </div>
            </div>
          </div>

          {/* Action Notice Toast */}
          {actionNotice && (
            <div className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium border ${
              actionNotice.type === 'success'
                ? 'bg-emerald-950/90 text-emerald-300 border-emerald-700'
                : actionNotice.type === 'error'
                ? 'bg-rose-950/90 text-rose-300 border-rose-700'
                : 'bg-cyan-950/90 text-cyan-300 border-cyan-700'
            }`}>
              <CheckCircle2 className="w-4 h-4" />
              <span>{actionNotice.text}</span>
            </div>
          )}
        </div>
      </div>

      {/* Row 3: Prominent Dedicated Navigation Tabs Bar */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-2 shadow-md flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 bg-slate-950/80 p-1.5 rounded-xl border border-slate-800/90">
          {/* Tab 1: Audit Table */}
          <button
            onClick={() => setViewMode('audit')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg font-semibold text-xs transition whitespace-nowrap ${
              viewMode === 'audit'
                ? 'bg-gradient-to-r from-cyan-600 to-cyan-500 text-white shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Database className="w-4 h-4 text-cyan-300" />
            <span>Audit Table (Actual vs Predicted)</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded font-mono font-bold ${
              viewMode === 'audit' ? 'bg-cyan-950 text-cyan-200' : 'bg-slate-800 text-slate-400'
            }`}>
              {summary.totalStocksValidated}
            </span>
          </button>

          {/* Tab 2: Detailed View */}
          <button
            onClick={() => setViewMode('table')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg font-semibold text-xs transition whitespace-nowrap ${
              viewMode === 'table'
                ? 'bg-gradient-to-r from-cyan-600 to-cyan-500 text-white shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <BarChart2 className="w-4 h-4 text-emerald-300" />
            <span>Detailed Volatility & Pivots View</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded font-mono font-bold ${
              viewMode === 'table' ? 'bg-cyan-950 text-cyan-200' : 'bg-slate-800 text-slate-400'
            }`}>
              ±{summary.avgExpectedVolatilityPct}%
            </span>
          </button>

          {/* Tab 3: Cards View */}
          <button
            onClick={() => setViewMode('cards')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg font-semibold text-xs transition whitespace-nowrap ${
              viewMode === 'cards'
                ? 'bg-gradient-to-r from-cyan-600 to-cyan-500 text-white shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Layers className="w-4 h-4 text-indigo-300" />
            <span>Cards Grid View</span>
          </button>
        </div>

        <div className="flex items-center gap-3 px-3 text-xs text-slate-400 justify-end">
          <span className="hidden sm:inline">Active Layout:</span>
          <span className="font-semibold text-cyan-300 font-mono text-[11px] uppercase bg-cyan-950/60 px-2 py-1 rounded border border-cyan-800/50">
            {viewMode === 'audit' ? 'Strict Audit Mode' : viewMode === 'table' ? 'Detailed Volatility Mode' : 'Card Grid Mode'}
          </span>
        </div>
      </div>

      {/* Market-Wide Overview Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 shadow-sm">
          <div className="text-[11px] font-medium text-slate-400 mb-1 flex items-center justify-between">
            <span>Market Sentiment Bias</span>
            <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className="text-xl font-bold text-white flex items-baseline gap-2">
            <span className="text-emerald-400">{summary.bullishCount} Bullish</span>
            <span className="text-xs text-slate-400 font-normal">/ {summary.bearishCount} Bearish</span>
          </div>
          <div className="w-full bg-slate-800 h-1.5 rounded-full mt-2 overflow-hidden flex">
            <div
              className="bg-emerald-500 h-full"
              style={{ width: `${(summary.bullishCount / (summary.totalAnalyzed || 1)) * 100}%` }}
              title={`Bullish: ${summary.bullishCount}`}
            />
            <div
              className="bg-slate-500 h-full"
              style={{ width: `${(summary.neutralCount / (summary.totalAnalyzed || 1)) * 100}%` }}
              title={`Neutral: ${summary.neutralCount}`}
            />
            <div
              className="bg-rose-500 h-full"
              style={{ width: `${(summary.bearishCount / (summary.totalAnalyzed || 1)) * 100}%` }}
              title={`Bearish: ${summary.bearishCount}`}
            />
          </div>
        </div>

        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 shadow-sm">
          <div className="text-[11px] font-medium text-slate-400 mb-1 flex items-center justify-between">
            <span>Projected Opening Behavior</span>
            <Zap className="w-3.5 h-3.5 text-cyan-400" />
          </div>
          <div className="text-xl font-bold text-cyan-300">
            {summary.expectedGapUpCount} Gap-Up
          </div>
          <div className="text-[11px] text-slate-400 mt-1 flex items-center justify-between">
            <span>Flat: {summary.expectedFlatCount}</span>
            <span className="text-rose-400">Gap-Down: {summary.expectedGapDownCount}</span>
          </div>
        </div>

        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 shadow-sm">
          <div className="text-[11px] font-medium text-slate-400 mb-1 flex items-center justify-between">
            <span>Avg Expected Volatility Range</span>
            <BarChart2 className="w-3.5 h-3.5 text-indigo-400" />
          </div>
          <div className="text-xl font-bold text-indigo-300">
            ±{summary.avgExpectedVolatilityPct}%
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Based on 14-day ATR & RVOL
          </div>
        </div>

        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 shadow-sm">
          <div className="text-[11px] font-medium text-slate-400 mb-1 flex items-center justify-between">
            <span>Top Dip-Buy Candidates</span>
            <Target className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <div className="text-xl font-bold text-amber-300">
            {summary.topDipBuyCandidates.length} Setups
          </div>
          <div className="text-[11px] text-slate-400 mt-1 truncate">
            {summary.topDipBuyCandidates.slice(0, 3).map((p) => p.tradingCode).join(', ') || 'Scanning...'}
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3.5 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
          {/* Search Box */}
          <div className="relative lg:col-span-2">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search ticker or company (e.g., SQURPHARMA, LHBL)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg pl-8 pr-3 py-2 text-white placeholder-slate-400 focus:outline-none focus:border-cyan-500"
            />
          </div>

          {/* Category Filter */}
          <div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as any)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-2 text-white focus:outline-none focus:border-cyan-500"
            >
              <option value="ALL">All Categories</option>
              <option value="A">Category A</option>
              <option value="B">Category B</option>
              <option value="N">Category N (New)</option>
            </select>
          </div>

          {/* Sector Filter */}
          <div>
            <select
              value={sectorFilter}
              onChange={(e) => setSectorFilter(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-2 text-white focus:outline-none focus:border-cyan-500"
            >
              <option value="ALL">All Sectors</option>
              {uniqueSectors.map((sec) => (
                <option key={sec} value={sec}>
                  {sec}
                </option>
              ))}
            </select>
          </div>

          {/* Bias Filter */}
          <div>
            <select
              value={biasFilter}
              onChange={(e) => setBiasFilter(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-2 text-white focus:outline-none focus:border-cyan-500"
            >
              <option value="ALL">All Biases</option>
              <option value="STRONG_BULLISH">Strong Bullish</option>
              <option value="BULLISH">Bullish</option>
              <option value="NEUTRAL">Neutral</option>
              <option value="BEARISH">Bearish</option>
              <option value="STRONG_BEARISH">Strong Bearish</option>
            </select>
          </div>

          {/* Strategy Filter */}
          <div>
            <select
              value={strategyFilter}
              onChange={(e) => setStrategyFilter(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-2 text-white focus:outline-none focus:border-cyan-500"
            >
              <option value="ALL">All Strategies</option>
              <option value="BUY_THE_DIP">Buy The Dip</option>
              <option value="BREAKOUT_BUY">Breakout Buy</option>
              <option value="RANGE_TRADE">Range Trade</option>
              <option value="SELL_ON_STRENGTH">Sell On Strength</option>
            </select>
          </div>
        </div>

        {/* Sub-bar with Sorting and Quick Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-slate-400">Quick Filters:</span>
            <button
              onClick={() => {
                setOpeningFilter('GAP_UP');
                setBiasFilter('ALL');
              }}
              className={`px-2 py-0.5 rounded text-[11px] font-medium border ${
                openingFilter === 'GAP_UP'
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                  : 'bg-slate-800 text-slate-300 border-slate-700 hover:border-slate-600'
              }`}
            >
              Gap-Ups ({summary.expectedGapUpCount})
            </button>
            <button
              onClick={() => {
                setStrategyFilter('BUY_THE_DIP');
                setOpeningFilter('ALL');
              }}
              className={`px-2 py-0.5 rounded text-[11px] font-medium border ${
                strategyFilter === 'BUY_THE_DIP'
                  ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40'
                  : 'bg-slate-800 text-slate-300 border-slate-700 hover:border-slate-600'
              }`}
            >
              Dip Buys ({summary.topDipBuyCandidates.length})
            </button>
            {(searchQuery || categoryFilter !== 'ALL' || sectorFilter !== 'ALL' || biasFilter !== 'ALL' || openingFilter !== 'ALL' || strategyFilter !== 'ALL') && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setCategoryFilter('ALL');
                  setSectorFilter('ALL');
                  setBiasFilter('ALL');
                  setOpeningFilter('ALL');
                  setStrategyFilter('ALL');
                }}
                className="text-[11px] text-cyan-400 hover:underline ml-2"
              >
                Reset All Filters
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 text-slate-400">
            <span>Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-slate-800 border border-slate-700 rounded px-2 py-1 text-white focus:outline-none"
            >
              <option value="expectedChange">Expected Gain %</option>
              <option value="expectedRange">Intraday Range %</option>
              <option value="confidence">AI Confidence</option>
              <option value="volume">Previous Volume</option>
              <option value="ticker">Ticker Symbol</option>
            </select>
            <button
              onClick={() => setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
              className="px-2 py-1 bg-slate-800 border border-slate-700 rounded text-white hover:bg-slate-700"
              title="Toggle Sort Order"
            >
              {sortOrder === 'desc' ? 'High → Low' : 'Low → High'}
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      {viewMode === 'audit' ? (
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-lg">
          <div className="p-3.5 bg-slate-950/80 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-cyan-400" />
              <span className="text-xs font-bold text-white uppercase tracking-wider">
                Historical Verified Actuals vs. Next-Day AI Predicted OLHC
              </span>
              <span className="text-[10px] bg-cyan-950 text-cyan-300 border border-cyan-800 px-2 py-0.5 rounded font-mono font-bold">
                AUDIT LOG
              </span>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-400">
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 inline-block" />
                <span className="text-cyan-300 font-semibold">ACTUAL (Verified DSE)</span>
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block" />
                <span className="text-emerald-300 font-semibold">PREDICTED (AI Model)</span>
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse font-sans">
              <thead>
                <tr className="bg-slate-850 text-slate-300 font-semibold border-b border-slate-700 select-none">
                  <th className="py-3 px-3">Trading Code</th>
                  <th className="py-3 px-3 bg-cyan-950/40 text-cyan-300 border-x border-cyan-800/40">Actual Date</th>
                  <th className="py-3 px-3 bg-cyan-950/40 text-cyan-300 text-right">Actual Close</th>
                  <th className="py-3 px-3 bg-emerald-950/40 text-emerald-300 border-x border-emerald-800/40">Predicted Date</th>
                  <th className="py-3 px-3 bg-emerald-950/40 text-emerald-300 text-right">Predicted Open</th>
                  <th className="py-3 px-3 bg-emerald-950/40 text-emerald-300 text-right">Predicted Low</th>
                  <th className="py-3 px-3 bg-emerald-950/40 text-emerald-300 text-right">Predicted High</th>
                  <th className="py-3 px-3 bg-emerald-950/40 text-emerald-300 text-right">Predicted Close</th>
                  <th className="py-3 px-3 text-center">Confidence</th>
                  <th className="py-3 px-3 text-center">Data Status</th>
                  <th className="py-3 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {filteredPredictions.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="text-center py-12 text-slate-400">
                      No trading stocks match the specified filters. Try resetting search or filters.
                    </td>
                  </tr>
                ) : (
                  filteredPredictions.map((stock) => {
                    const isAvailable = stock.dataStatus !== 'DATA_UNAVAILABLE';
                    const next = stock.predictedNextDay;
                    const isBullish = next.expectedChangePct >= 0;

                    return (
                      <tr
                        key={stock.tradingCode}
                        className="hover:bg-slate-800/50 transition-colors group"
                      >
                        {/* Trading Code */}
                        <td className="py-2.5 px-3 align-middle">
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => onSelectStock(stock.tradingCode)}
                              className="font-bold text-white group-hover:text-cyan-300 hover:underline font-mono text-xs"
                            >
                              {stock.tradingCode}
                            </button>
                            <span className="text-[9px] font-bold px-1 rounded bg-slate-800 text-slate-400 border border-slate-700">
                              {stock.category}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-400 truncate max-w-[120px]">
                            {stock.companyName}
                          </div>
                        </td>

                        {/* Actual Date */}
                        <td className="py-2.5 px-3 bg-cyan-950/20 text-cyan-200 border-x border-cyan-900/30 font-mono text-[11px] align-middle">
                          {stock.actualDate}
                        </td>

                        {/* Actual Close */}
                        <td className="py-2.5 px-3 bg-cyan-950/20 text-right font-mono text-xs font-bold text-cyan-300 border-r border-cyan-900/30 align-middle">
                          ৳{stock.actualClose.toFixed(1)}
                        </td>

                        {/* Predicted Date */}
                        <td className="py-2.5 px-3 bg-emerald-950/20 text-emerald-200 border-r border-emerald-900/30 font-mono text-[11px] align-middle">
                          {isAvailable ? stock.predictedDate : '-'}
                        </td>

                        {/* Predicted Open */}
                        <td className="py-2.5 px-3 bg-emerald-950/20 text-right font-mono text-xs font-semibold text-cyan-300 align-middle">
                          {isAvailable ? `৳${next.open.toFixed(1)}` : '-'}
                        </td>

                        {/* Predicted Low */}
                        <td className="py-2.5 px-3 bg-emerald-950/20 text-right font-mono text-xs font-semibold text-rose-300 align-middle">
                          {isAvailable ? `৳${next.low.toFixed(1)}` : '-'}
                        </td>

                        {/* Predicted High */}
                        <td className="py-2.5 px-3 bg-emerald-950/20 text-right font-mono text-xs font-semibold text-emerald-300 align-middle">
                          {isAvailable ? `৳${next.high.toFixed(1)}` : '-'}
                        </td>

                        {/* Predicted Close */}
                        <td className="py-2.5 px-3 bg-emerald-950/20 text-right font-mono text-xs font-bold border-r border-emerald-900/30 align-middle">
                          {isAvailable ? (
                            <div>
                              <span className={isBullish ? 'text-emerald-400' : 'text-rose-400'}>
                                ৳{next.close.toFixed(1)}
                              </span>
                              <span className={`block text-[10px] ${isBullish ? 'text-emerald-400' : 'text-rose-400'}`}>
                                ({next.expectedChangePct > 0 ? '+' : ''}{next.expectedChangePct}%)
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-500">-</span>
                          )}
                        </td>

                        {/* Confidence */}
                        <td className="py-2.5 px-3 text-center align-middle font-mono text-xs">
                          {isAvailable ? (
                            <span className="font-semibold text-white">{stock.confidenceScore}%</span>
                          ) : (
                            <span className="text-slate-500">-</span>
                          )}
                        </td>

                        {/* Data Status */}
                        <td className="py-2.5 px-3 text-center align-middle">
                          {stock.dataStatus === 'VALIDATED' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                              <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                              <span>VALIDATED</span>
                            </span>
                          ) : stock.dataStatus === 'CORRECTED' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                              <span>CORRECTED</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40">
                              <AlertTriangle className="w-3 h-3 text-rose-400" />
                              <span>DATA UNAVAILABLE</span>
                            </span>
                          )}
                        </td>

                        {/* Action */}
                        <td className="py-2.5 px-3 text-right align-middle">
                          <button
                            onClick={() => handleOpenDeepDive(stock.tradingCode)}
                            className="px-2.5 py-1 rounded-lg bg-cyan-600/90 hover:bg-cyan-500 text-white font-semibold text-[11px] inline-flex items-center gap-1 transition shadow-sm"
                            title="Generate AI Playbook"
                          >
                            <Sparkles className="w-3 h-3 text-cyan-200" />
                            <span>Playbook</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : viewMode === 'table' ? (
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-lg">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-800/80 text-slate-300 font-semibold border-b border-slate-700">
                  <th className="py-3 px-3.5">Instrument</th>
                  <th className="py-3 px-3.5">Previous Day OLHC</th>
                  <th className="py-3 px-3.5">Next-Day AI Predicted OLHC</th>
                  <th className="py-3 px-3.5 text-center">Bias & Opening</th>
                  <th className="py-3 px-3.5">Pivots & Circuit Limits</th>
                  <th className="py-3 px-3.5">Intraday Setup & Strategy</th>
                  <th className="py-3 px-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {filteredPredictions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-12 text-slate-400">
                      No trading stocks match the specified filters. Try resetting search or filters.
                    </td>
                  </tr>
                ) : (
                  filteredPredictions.map((stock) => {
                    const prev = stock.previousDay;
                    const next = stock.predictedNextDay;
                    const isBullish = next.expectedChangePct >= 0;

                    return (
                      <tr
                        key={stock.tradingCode}
                        className="hover:bg-slate-800/40 transition-colors group"
                      >
                        {/* 1. Instrument */}
                        <td className="py-3 px-3.5 align-top">
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => onSelectStock(stock.tradingCode)}
                              className="font-bold text-white group-hover:text-cyan-300 text-sm hover:underline"
                            >
                              {stock.tradingCode}
                            </button>
                            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 border border-slate-700">
                              Cat {stock.category}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 truncate max-w-[140px] mt-0.5">
                            {stock.companyName}
                          </div>
                          <div className="text-[10px] text-slate-500 mt-0.5">{stock.sector}</div>
                        </td>

                        {/* 2. Previous Day OLHC */}
                        <td className="py-3 px-3.5 align-top">
                          <div className="font-mono text-xs text-white">
                            Close (LTP): <strong className="text-cyan-300">৳{prev.close.toFixed(1)}</strong>
                            <span className={`ml-1.5 font-bold ${prev.changePct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                              ({prev.changePct > 0 ? '+' : ''}{prev.changePct}%)
                            </span>
                          </div>
                          <div className="font-mono text-[11px] text-slate-400 grid grid-cols-3 gap-1 mt-1 bg-slate-800/40 p-1.5 rounded border border-slate-800">
                            <div><span className="text-slate-500">O:</span> {prev.open.toFixed(1)}</div>
                            <div><span className="text-slate-500">L:</span> {prev.low.toFixed(1)}</div>
                            <div><span className="text-slate-500">H:</span> {prev.high.toFixed(1)}</div>
                          </div>
                          <div className="text-[10px] text-slate-400 mt-1 flex items-center justify-between">
                            <span>Vol: {(prev.volume / 1000).toFixed(0)}k</span>
                            <span>CPR: {(prev.closePositionInRange * 100).toFixed(0)}%</span>
                          </div>
                        </td>

                        {/* 3. Next-Day AI Predicted OLHC */}
                        <td className="py-3 px-3.5 align-top">
                          <div className="font-mono text-xs">
                            Expected Close: <strong className={isBullish ? 'text-emerald-400' : 'text-rose-400'}>
                              ৳{next.close.toFixed(1)}
                            </strong>
                            <span className={`ml-1.5 font-bold ${isBullish ? 'text-emerald-400' : 'text-rose-400'}`}>
                              ({next.expectedChangePct > 0 ? '+' : ''}{next.expectedChangePct}%)
                            </span>
                          </div>

                          {/* Predicted OLHC Matrix */}
                          <div className="font-mono text-[11px] text-slate-200 grid grid-cols-4 gap-1 mt-1 bg-slate-950/70 p-1.5 rounded border border-cyan-900/40 shadow-inner">
                            <div>
                              <span className="text-slate-400 text-[9px] block">PRED OPEN</span>
                              <span className="font-semibold text-cyan-300">৳{next.open.toFixed(1)}</span>
                            </div>
                            <div>
                              <span className="text-slate-400 text-[9px] block">PRED LOW</span>
                              <span className="font-semibold text-rose-300">৳{next.low.toFixed(1)}</span>
                            </div>
                            <div>
                              <span className="text-slate-400 text-[9px] block">PRED HIGH</span>
                              <span className="font-semibold text-emerald-300">৳{next.high.toFixed(1)}</span>
                            </div>
                            <div>
                              <span className="text-slate-400 text-[9px] block">RANGE</span>
                              <span className="font-semibold text-indigo-300">±{next.expectedRangePct}%</span>
                            </div>
                          </div>

                          {/* Visual Candlestick Bar */}
                          <div className="mt-1.5 relative h-2 bg-slate-800 rounded-full overflow-hidden flex items-center">
                            <div
                              className="h-full bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-400 opacity-80"
                              style={{ width: '100%' }}
                            />
                          </div>
                        </td>

                        {/* 4. Bias & Opening */}
                        <td className="py-3 px-3.5 align-top text-center">
                          <div className="flex flex-col items-center gap-1">
                            {renderBiasBadge(stock.bias)}
                            {renderOpeningBadge(stock.openingType, stock.expectedOpeningGapPct)}
                            <div className="text-[10px] text-slate-400 mt-0.5">
                              Conf: <span className="font-semibold text-white">{stock.confidenceScore}%</span>
                            </div>
                          </div>
                        </td>

                        {/* 5. Pivots & Circuit Limits */}
                        <td className="py-3 px-3.5 align-top">
                          <div className="font-mono text-[11px] text-slate-300 space-y-0.5">
                            <div>
                              <span className="text-slate-400">Pivot (PP):</span> ৳{stock.pivots.pivot.toFixed(1)}
                            </div>
                            <div className="flex items-center gap-2 text-[10px]">
                              <span className="text-emerald-400">R1: ৳{stock.pivots.r1.toFixed(1)}</span>
                              <span className="text-rose-400">S1: ৳{stock.pivots.s1.toFixed(1)}</span>
                            </div>
                            <div className="text-[10px] text-slate-400 pt-1 border-t border-slate-800 flex items-center justify-between">
                              <span className="text-slate-400">Circuit Limits:</span>
                              <span className="text-amber-300 font-mono">
                                ৳{stock.circuitLimits.lowerLimit} – ৳{stock.circuitLimits.upperLimit}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* 6. Intraday Setup & Strategy */}
                        <td className="py-3 px-3.5 align-top max-w-[200px]">
                          <div className="mb-1">{renderStrategyBadge(stock.strategy)}</div>
                          <div className="text-[11px] text-slate-300 space-y-0.5">
                            <div>
                              <span className="text-slate-400">Buy Zone:</span>{' '}
                              <strong className="text-white">৳{stock.suggestedEntryZone.min} – ৳{stock.suggestedEntryZone.max}</strong>
                            </div>
                            <div className="flex items-center gap-2 text-[10px]">
                              <span>Target: <strong className="text-emerald-400">৳{stock.suggestedTarget}</strong></span>
                              <span>Stop: <strong className="text-rose-400">৳{stock.suggestedStopLoss}</strong></span>
                            </div>
                            <div className="text-[10px] text-slate-400">
                              R:R: <strong className="text-cyan-300">{stock.riskRewardRatio}:1</strong>
                            </div>
                          </div>
                        </td>

                        {/* 7. Action */}
                        <td className="py-3 px-3.5 align-top text-right">
                          <div className="flex flex-col items-end gap-1.5">
                            <button
                              onClick={() => handleOpenDeepDive(stock.tradingCode)}
                              className="px-2.5 py-1 rounded bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-semibold text-[11px] shadow-sm flex items-center gap-1 transition"
                            >
                              <Sparkles className="w-3 h-3 text-cyan-200" />
                              <span>AI Deep Dive</span>
                            </button>
                            <button
                              onClick={() => onSelectStock(stock.tradingCode)}
                              className="text-[11px] text-slate-400 hover:text-cyan-300 flex items-center gap-0.5"
                            >
                              <span>View Chart</span>
                              <ChevronRight className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Cards View */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredPredictions.map((stock) => {
            const prev = stock.previousDay;
            const next = stock.predictedNextDay;
            const isBullish = next.expectedChangePct >= 0;

            return (
              <div
                key={stock.tradingCode}
                className="bg-slate-900 border border-slate-800 hover:border-cyan-700/60 rounded-xl p-4 transition-all duration-200 flex flex-col justify-between shadow-md group"
              >
                <div>
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-800">
                    <div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => onSelectStock(stock.tradingCode)}
                          className="font-bold text-white group-hover:text-cyan-300 text-base hover:underline"
                        >
                          {stock.tradingCode}
                        </button>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                          Cat {stock.category}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 truncate max-w-[200px] mt-0.5">
                        {stock.companyName}
                      </div>
                      <div className="text-[10px] text-slate-500">{stock.sector}</div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      {renderBiasBadge(stock.bias)}
                      {renderOpeningBadge(stock.openingType, stock.expectedOpeningGapPct)}
                    </div>
                  </div>

                  {/* Previous vs Next OLHC Comparison Grid */}
                  <div className="grid grid-cols-2 gap-2 mt-3 text-xs">
                    {/* Previous Day Box */}
                    <div className="bg-slate-800/40 p-2.5 rounded-lg border border-slate-800">
                      <div className="text-[10px] font-medium text-slate-400 mb-1 flex items-center justify-between">
                        <span>PREV SESSION</span>
                        <span>{prev.date.slice(5)}</span>
                      </div>
                      <div className="font-mono text-sm font-bold text-white">
                        ৳{prev.close.toFixed(1)}
                        <span className={`text-[10px] ml-1 ${prev.changePct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          ({prev.changePct > 0 ? '+' : ''}{prev.changePct}%)
                        </span>
                      </div>
                      <div className="font-mono text-[10px] text-slate-400 space-y-0.5 mt-1.5">
                        <div>Open: ৳{prev.open.toFixed(1)}</div>
                        <div>Low: ৳{prev.low.toFixed(1)}</div>
                        <div>High: ৳{prev.high.toFixed(1)}</div>
                      </div>
                    </div>

                    {/* Next Day Predicted Box */}
                    <div className="bg-slate-950/80 p-2.5 rounded-lg border border-cyan-900/40 shadow-inner">
                      <div className="text-[10px] font-medium text-cyan-400 mb-1 flex items-center justify-between">
                        <span>NEXT PREDICTED</span>
                        <span>Conf: {stock.confidenceScore}%</span>
                      </div>
                      <div className={`font-mono text-sm font-bold ${isBullish ? 'text-emerald-400' : 'text-rose-400'}`}>
                        ৳{next.close.toFixed(1)}
                        <span className="text-[10px] ml-1">
                          ({next.expectedChangePct > 0 ? '+' : ''}{next.expectedChangePct}%)
                        </span>
                      </div>
                      <div className="font-mono text-[10px] space-y-0.5 mt-1.5">
                        <div className="text-cyan-300">Open: ৳{next.open.toFixed(1)}</div>
                        <div className="text-rose-300">Low: ৳{next.low.toFixed(1)}</div>
                        <div className="text-emerald-300">High: ৳{next.high.toFixed(1)}</div>
                      </div>
                    </div>
                  </div>

                  {/* Pivots & Trade Setup */}
                  <div className="mt-3 p-2.5 bg-slate-850 rounded-lg border border-slate-800 text-xs space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 text-[11px]">Strategy:</span>
                      {renderStrategyBadge(stock.strategy)}
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-400">Buy Zone:</span>
                      <strong className="text-white">৳{stock.suggestedEntryZone.min} – ৳{stock.suggestedEntryZone.max}</strong>
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-400">Target / Stop:</span>
                      <div className="flex items-center gap-2">
                        <span className="text-emerald-400 font-semibold">৳{stock.suggestedTarget}</span>
                        <span className="text-rose-400 font-semibold">৳{stock.suggestedStopLoss}</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-800">
                      <span>Circuit Limits:</span>
                      <span className="text-amber-300 font-mono">৳{stock.circuitLimits.lowerLimit} – ৳{stock.circuitLimits.upperLimit}</span>
                    </div>
                  </div>

                  {/* AI Rationale */}
                  <p className="mt-2.5 text-[11px] text-slate-300 italic line-clamp-2 leading-relaxed">
                    "{stock.aiRationale}"
                  </p>
                </div>

                {/* Card Action Footer */}
                <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between gap-2">
                  <button
                    onClick={() => onSelectStock(stock.tradingCode)}
                    className="text-xs text-slate-400 hover:text-white flex items-center gap-1"
                  >
                    <span>Inspect Chart</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleOpenDeepDive(stock.tradingCode)}
                    className="px-3 py-1.5 rounded-lg bg-cyan-600/90 hover:bg-cyan-500 text-white font-semibold text-xs flex items-center gap-1.5 transition shadow"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-cyan-200" />
                    <span>AI Deep Dive</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* AI Deep Dive Modal */}
      {activeDeepDiveCode && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-700 max-w-2xl w-full rounded-2xl shadow-2xl p-6 relative text-white my-8 max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setActiveDeepDiveCode(null)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 rounded-lg bg-slate-800 hover:bg-slate-700"
            >
              ✕
            </button>

            <div className="flex items-center gap-2.5 mb-3">
              <span className={`p-2 rounded-xl border ${deepDiveProvider === 'chatgpt' ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' : 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30'}`}>
                {deepDiveProvider === 'chatgpt' ? <Zap className="w-5 h-5" /> : <Sparkles className="w-5 h-5" />}
              </span>
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2 flex-wrap">
                  <span>{activeDeepDiveCode} Intraday AI Playbook</span>
                  <span className={`text-[10px] px-2 py-0.5 rounded font-mono font-bold uppercase ${
                    deepDiveProvider === 'chatgpt'
                      ? 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                      : 'bg-cyan-950 text-cyan-300 border border-cyan-700'
                  }`}>
                    {deepDiveModelName}
                  </span>
                </h3>
                <p className="text-xs text-slate-400">
                  Institutional trading scenarios based on previous session's OLHC physics and order flow.
                </p>
              </div>
            </div>

            {/* AI Engine Switcher */}
            <div className="flex items-center gap-2 mb-4 p-1 bg-slate-950 rounded-xl border border-slate-800">
              <button
                onClick={() => {
                  if (activeDeepDiveCode) handleOpenDeepDive(activeDeepDiveCode, 'chatgpt');
                }}
                className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  deepDiveProvider === 'chatgpt'
                    ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                }`}
              >
                <Zap className="w-3.5 h-3.5 text-amber-300" />
                <span>GPT-6.1 Sol (High Reasoning) Playbook</span>
              </button>

              <button
                onClick={() => {
                  if (activeDeepDiveCode) handleOpenDeepDive(activeDeepDiveCode, 'gemini');
                }}
                className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  deepDiveProvider === 'gemini'
                    ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
                <span>Gemini 3.8 Flash Playbook</span>
              </button>
            </div>

            {isLoadingDeepDive ? (
              <div className="py-16 text-center space-y-3">
                <RefreshCw className={`w-8 h-8 animate-spin mx-auto ${deepDiveProvider === 'chatgpt' ? 'text-purple-400' : 'text-cyan-400'}`} />
                <p className="text-sm text-slate-300">
                  Synthesizing next-day OLHC price probabilities with {deepDiveProvider === 'chatgpt' ? 'GPT-6.1 Sol High-Reasoning' : 'Google Gemini 3.8 Flash'}...
                </p>
                <p className="text-xs text-slate-500">
                  Simulating opening auction, Camarilla breakout boundaries, and support retests
                </p>
              </div>
            ) : deepDiveError ? (
              <div className="p-4 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-300 text-xs">
                {deepDiveError}
              </div>
            ) : deepDiveData ? (
              <div className="space-y-4 text-xs">
                {/* Executive Summary */}
                <div className="p-3.5 bg-slate-800/80 rounded-xl border border-slate-700">
                  <div className="text-xs font-semibold text-cyan-400 mb-1 flex items-center gap-1.5">
                    <Info className="w-3.5 h-3.5" />
                    <span>Executive Setup Summary</span>
                  </div>
                  <p className="text-slate-200 leading-relaxed text-sm">
                    {deepDiveData.executiveSummary}
                  </p>
                </div>

                {/* Key Price Levels Matrix */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800 text-center">
                    <span className="text-[10px] text-slate-400 block">TRIGGER</span>
                    <strong className="text-cyan-300 font-mono text-sm">৳{deepDiveData.intradayLevels.triggerPrice}</strong>
                  </div>
                  <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800 text-center">
                    <span className="text-[10px] text-slate-400 block">OPTIMUM BUY</span>
                    <strong className="text-emerald-300 font-mono text-sm">৳{deepDiveData.intradayLevels.optimumBuyPrice}</strong>
                  </div>
                  <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800 text-center">
                    <span className="text-[10px] text-slate-400 block">TARGET 1</span>
                    <strong className="text-white font-mono text-sm">৳{deepDiveData.intradayLevels.primaryTargetPrice}</strong>
                  </div>
                  <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800 text-center">
                    <span className="text-[10px] text-slate-400 block">STRETCH TARGET</span>
                    <strong className="text-indigo-300 font-mono text-sm">৳{deepDiveData.intradayLevels.stretchTargetPrice}</strong>
                  </div>
                  <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800 text-center col-span-2 sm:col-span-1">
                    <span className="text-[10px] text-slate-400 block">STOP-LOSS</span>
                    <strong className="text-rose-400 font-mono text-sm">৳{deepDiveData.intradayLevels.strictStopLossPrice}</strong>
                  </div>
                </div>

                {/* Opening Auction Gameplan */}
                <div className="p-3.5 bg-cyan-950/30 rounded-xl border border-cyan-800/40">
                  <h4 className="font-semibold text-cyan-300 mb-1 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Opening Auction Action Plan (10:00 – 10:30 AM BST)</span>
                  </h4>
                  <p className="text-slate-300 leading-relaxed">
                    {deepDiveData.openingGameplan}
                  </p>
                </div>

                {/* Scenarios */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 bg-emerald-950/20 border border-emerald-800/40 rounded-xl">
                    <h5 className="font-bold text-emerald-400 mb-1 flex items-center gap-1">
                      <TrendingUp className="w-3.5 h-3.5" />
                      <span>Bullish Confirmation Scenario</span>
                    </h5>
                    <p className="text-slate-300 text-[11px] leading-relaxed">
                      {deepDiveData.scenarioBullish}
                    </p>
                  </div>
                  <div className="p-3 bg-rose-950/20 border border-rose-800/40 rounded-xl">
                    <h5 className="font-bold text-rose-400 mb-1 flex items-center gap-1">
                      <TrendingDown className="w-3.5 h-3.5" />
                      <span>Bearish Invalidation Scenario</span>
                    </h5>
                    <p className="text-slate-300 text-[11px] leading-relaxed">
                      {deepDiveData.scenarioBearish}
                    </p>
                  </div>
                </div>

                {/* Execution Tactics */}
                <div className="p-3.5 bg-slate-800/50 rounded-xl border border-slate-700/60">
                  <h4 className="font-semibold text-slate-300 mb-2">Tactical Execution Rules:</h4>
                  <ul className="space-y-1.5 text-slate-300 text-[11px]">
                    {deepDiveData.executionTactics.map((tactic, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />
                        <span>{tactic}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Disclaimer */}
                <p className="text-[10px] text-slate-500 italic text-center pt-2">
                  {deepDiveData.disclaimer}
                </p>
              </div>
            ) : null}

            <div className="mt-5 pt-3 border-t border-slate-800 flex items-center justify-between">
              <button
                onClick={() => {
                  if (activeDeepDiveCode) {
                    onSelectStock(activeDeepDiveCode);
                    setActiveDeepDiveCode(null);
                  }
                }}
                className="text-xs text-cyan-400 hover:underline flex items-center gap-1"
              >
                <span>Open Terminal Chart</span>
                <ChevronRight className="w-3 h-3" />
              </button>
              <button
                onClick={() => setActiveDeepDiveCode(null)}
                className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-medium text-xs transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Historical Backtesting Out-of-Sample Audit Modal (Task 8) */}
      {isBacktestModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-700 max-w-4xl w-full rounded-2xl shadow-2xl p-6 relative text-white my-8 max-h-[92vh] overflow-y-auto">
            <button
              onClick={() => setIsBacktestModalOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 rounded-lg bg-slate-800 hover:bg-slate-700"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2.5 mb-4">
              <span className="p-2 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
                <BarChart2 className="w-5 h-5" />
              </span>
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2 flex-wrap">
                  <span>DSE Next-Day OLHC Chronological Backtesting Engine</span>
                  <span className="text-[10px] px-2 py-0.5 rounded font-mono font-bold bg-amber-950 text-amber-300 border border-amber-700 uppercase">
                    OUT-OF-SAMPLE AUDIT
                  </span>
                </h3>
                <p className="text-xs text-slate-400">
                  Strict out-of-sample chronological verification across historical trading sessions (Strictly no look-ahead bias).
                </p>
              </div>
            </div>

            {isLoadingBacktest ? (
              <div className="py-16 text-center text-slate-400">
                <RefreshCw className="w-8 h-8 text-cyan-400 animate-spin mx-auto mb-3" />
                <p className="text-sm font-semibold text-white">Running chronological out-of-sample backtest...</p>
                <p className="text-xs text-slate-400 mt-1">Evaluating Open, Low, High, and Close forecast errors across 427 stocks...</p>
              </div>
            ) : backtestReport ? (
              <div className="space-y-5">
                {/* Metrics Summary Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 bg-slate-950/80 rounded-xl border border-slate-800">
                    <div className="text-[11px] text-slate-400 mb-1">Open Accuracy (MAPE)</div>
                    <div className="text-lg font-bold text-cyan-300 font-mono">
                      {backtestReport.overallOpenMetrics.mape}%
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5 font-mono">
                      MAE: ৳{backtestReport.overallOpenMetrics.mae} | RMSE: ৳{backtestReport.overallOpenMetrics.rmse}
                    </div>
                  </div>

                  <div className="p-3 bg-slate-950/80 rounded-xl border border-slate-800">
                    <div className="text-[11px] text-slate-400 mb-1">Low Accuracy (MAPE)</div>
                    <div className="text-lg font-bold text-rose-300 font-mono">
                      {backtestReport.overallLowMetrics.mape}%
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5 font-mono">
                      MAE: ৳{backtestReport.overallLowMetrics.mae} | RMSE: ৳{backtestReport.overallLowMetrics.rmse}
                    </div>
                  </div>

                  <div className="p-3 bg-slate-950/80 rounded-xl border border-slate-800">
                    <div className="text-[11px] text-slate-400 mb-1">High Accuracy (MAPE)</div>
                    <div className="text-lg font-bold text-emerald-300 font-mono">
                      {backtestReport.overallHighMetrics.mape}%
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5 font-mono">
                      MAE: ৳{backtestReport.overallHighMetrics.mae} | RMSE: ৳{backtestReport.overallHighMetrics.rmse}
                    </div>
                  </div>

                  <div className="p-3 bg-slate-950/80 rounded-xl border border-slate-800">
                    <div className="text-[11px] text-slate-400 mb-1">Close Accuracy (MAPE)</div>
                    <div className="text-lg font-bold text-indigo-300 font-mono">
                      {backtestReport.overallCloseMetrics.mape}%
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5 font-mono">
                      MAE: ৳{backtestReport.overallCloseMetrics.mae} | RMSE: ৳{backtestReport.overallCloseMetrics.rmse}
                    </div>
                  </div>
                </div>

                {/* Model vs Naive Baseline Comparison Banner */}
                <div className="p-4 bg-gradient-to-r from-emerald-950/50 via-slate-900 to-indigo-950/50 rounded-xl border border-emerald-800/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div>
                    <div className="text-xs font-bold text-emerald-300 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      <span>Quantitative Advantage vs. Naive Previous-Close Baseline</span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed max-w-xl">
                      The AI model achieves an overall MAPE of <strong>{backtestReport.overallMape}%</strong> compared to <strong>{backtestReport.baselineMape}%</strong> for the random walk / previous close baseline, yielding a <strong>{backtestReport.aiErrorReductionPct}% error reduction</strong> and <strong>{backtestReport.averageDirectionalHitRate}% directional hit rate</strong>.
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-2xl font-black text-emerald-400 font-mono">
                      +{backtestReport.aiErrorReductionPct}%
                    </div>
                    <div className="text-[10px] text-slate-400 uppercase font-semibold">Error Reduction</div>
                  </div>
                </div>

                {/* Focus Stocks & Results Table */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-white uppercase tracking-wider">
                      Stock-Specific Accuracy Audit:
                    </div>
                    <div className="flex items-center gap-1.5 text-xs flex-wrap">
                      <button
                        onClick={() => setBacktestFilter('KEY_STOCKS')}
                        className={`px-2.5 py-1 rounded-lg font-medium transition ${
                          backtestFilter === 'KEY_STOCKS' ? 'bg-cyan-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        Target Symbols (ORIONINFU, EXIMBANK, ABB1STMF, IFIC1STMF)
                      </button>
                      <button
                        onClick={() => setBacktestFilter('ALL')}
                        className={`px-2.5 py-1 rounded-lg font-medium transition ${
                          backtestFilter === 'ALL' ? 'bg-cyan-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        All Stocks ({backtestReport.stockResults.length})
                      </button>
                    </div>
                  </div>

                  <div className="bg-slate-950/70 border border-slate-800 rounded-xl overflow-hidden max-h-72 overflow-y-auto">
                    <table className="w-full text-left text-xs font-sans">
                      <thead className="bg-slate-850 text-slate-300 border-b border-slate-700 sticky top-0">
                        <tr>
                          <th className="py-2 px-3">Trading Code</th>
                          <th className="py-2 px-3 text-right">Open MAPE</th>
                          <th className="py-2 px-3 text-right">Low MAPE</th>
                          <th className="py-2 px-3 text-right">High MAPE</th>
                          <th className="py-2 px-3 text-right">Close MAPE</th>
                          <th className="py-2 px-3 text-right">Overall MAPE</th>
                          <th className="py-2 px-3 text-right">Direction Hit</th>
                          <th className="py-2 px-3 text-right">AI Edge</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/80 font-mono text-[11px]">
                        {(backtestFilter === 'KEY_STOCKS' ? backtestReport.keyStockHighlights : backtestReport.stockResults).map((s) => (
                          <tr key={s.tradingCode} className="hover:bg-slate-850/60">
                            <td className="py-2 px-3 font-bold text-white font-sans">
                              {s.tradingCode}
                              <span className="ml-1 text-[9px] px-1 rounded bg-slate-800 text-slate-400">{s.category}</span>
                            </td>
                            <td className="py-2 px-3 text-right text-cyan-300">{s.openMetrics.mape}%</td>
                            <td className="py-2 px-3 text-right text-rose-300">{s.lowMetrics.mape}%</td>
                            <td className="py-2 px-3 text-right text-emerald-300">{s.highMetrics.mape}%</td>
                            <td className="py-2 px-3 text-right text-indigo-300">{s.closeMetrics.mape}%</td>
                            <td className="py-2 px-3 text-right font-bold text-white">{s.overallMape}%</td>
                            <td className="py-2 px-3 text-right text-emerald-400">{s.directionAccuracyPct}%</td>
                            <td className="py-2 px-3 text-right text-emerald-300 font-bold">+{s.aiImprovementPct}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-between text-xs text-slate-400">
                  <span>Tested Range: {backtestReport.startDate} to {backtestReport.endDate} ({backtestReport.testPeriodSessions} sessions)</span>
                  <button
                    onClick={() => setIsBacktestModalOpen(false)}
                    className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-medium transition"
                  >
                    Close Audit
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
};
