import React, { useState, useMemo } from 'react';
import {
  ShieldAlert,
  TrendingUp,
  AlertTriangle,
  Zap,
  Activity,
  Search,
  Filter,
  Copy,
  Check,
  Code,
  Info,
  Download,
  BarChart2,
  Layers,
  ArrowUpDown,
  X,
  PieChart,
  DollarSign,
  AlertOctagon,
  ChevronRight,
  ExternalLink,
  ShieldCheck,
  Sliders,
} from 'lucide-react';
import { DseCompanyData } from '../types/dse.js';
import { VsaStockAnalysis, BuyerClassification, VsaRiskRating } from '../types/vsa.js';
import { analyzeAllCompaniesVsa } from '../utils/vsaTracker.js';

interface VsaSyndicateTrackerViewProps {
  companies: DseCompanyData[];
  onSelectStock: (code: string) => void;
  onOpenAiAnalysis: (code: string) => void;
}

type SortField =
  | 'volume_factor'
  | 'confidence_score'
  | 'changePercent'
  | 'currentPrice'
  | 'ticker'
  | 'freeFloatPct'
  | 'volume'
  | 'blockMarketTurnoverMn'
  | 'risk_rating';

export const VsaSyndicateTrackerView: React.FC<VsaSyndicateTrackerViewProps> = ({
  companies,
  onSelectStock,
  onOpenAiAnalysis,
}) => {
  // Run quantitative VSA classification engine across entire universe
  const { items, summary } = useMemo(() => analyzeAllCompaniesVsa(companies), [companies]);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [classFilter, setClassFilter] = useState<'ALL' | BuyerClassification>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | 'A' | 'B' | 'Z'>('ALL');
  const [sortField, setSortField] = useState<SortField>('volume_factor');
  const [sortAsc, setSortAsc] = useState<boolean>(false);
  const [showGuide, setShowGuide] = useState<boolean>(false);

  // Interactive Drawer State
  const [selectedDrawerStock, setSelectedDrawerStock] = useState<VsaStockAnalysis | null>(null);

  // JSON Modal state
  const [jsonModalItem, setJsonModalItem] = useState<VsaStockAnalysis | null>(null);
  const [copiedJson, setCopiedJson] = useState<boolean>(false);
  const [copiedAllJson, setCopiedAllJson] = useState<boolean>(false);

  // Sorting handler
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(field === 'ticker');
    }
  };

  // Filtered and sorted list
  const processedItems = useMemo(() => {
    let result = [...items];

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (i) =>
          i.ticker.toLowerCase().includes(q) ||
          i.companyName.toLowerCase().includes(q) ||
          i.sector.toLowerCase().includes(q)
      );
    }

    // Classification filter
    if (classFilter !== 'ALL') {
      result = result.filter((i) => i.buyer_classification === classFilter);
    }

    // Category filter
    if (categoryFilter !== 'ALL') {
      result = result.filter((i) => i.category === categoryFilter);
    }

    // Sorting
    result.sort((a, b) => {
      let valA: number | string = 0;
      let valB: number | string = 0;

      switch (sortField) {
        case 'volume_factor':
          valA = a.volume_factor;
          valB = b.volume_factor;
          break;
        case 'confidence_score':
          valA = a.confidence_score;
          valB = b.confidence_score;
          break;
        case 'changePercent':
          valA = a.changePercent;
          valB = b.changePercent;
          break;
        case 'currentPrice':
          valA = a.currentPrice;
          valB = b.currentPrice;
          break;
        case 'freeFloatPct':
          valA = a.freeFloatPct;
          valB = b.freeFloatPct;
          break;
        case 'volume':
          valA = a.volume;
          valB = b.volume;
          break;
        case 'blockMarketTurnoverMn':
          valA = a.blockMarketTurnoverMn;
          valB = b.blockMarketTurnoverMn;
          break;
        case 'risk_rating': {
          const rankMap: Record<VsaRiskRating, number> = {
            EXTREME: 4,
            HIGH: 3,
            MEDIUM: 2,
            LOW: 1,
          };
          valA = rankMap[a.risk_rating];
          valB = rankMap[b.risk_rating];
          break;
        }
        case 'ticker':
        default:
          return sortAsc ? a.ticker.localeCompare(b.ticker) : b.ticker.localeCompare(a.ticker);
      }

      if (typeof valA === 'number' && typeof valB === 'number') {
        return sortAsc ? valA - valB : valB - valA;
      }
      return 0;
    });

    return result;
  }, [items, searchQuery, classFilter, categoryFilter, sortField, sortAsc]);

  // Export exact JSON format
  const formatStockJson = (item: VsaStockAnalysis) => {
    return JSON.stringify(
      {
        ticker: item.ticker,
        buyer_classification: item.buyer_classification,
        confidence_score: item.confidence_score,
        volume_factor: item.volume_factor,
        vsa_signal: item.vsa_signal,
        risk_rating: item.risk_rating,
        key_reasons: item.key_reasons,
        actionable_alert: item.actionable_alert,
      },
      null,
      2
    );
  };

  const handleCopySingleJson = (item: VsaStockAnalysis) => {
    navigator.clipboard.writeText(formatStockJson(item));
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 2000);
  };

  const handleCopyAllJson = () => {
    const allFormatted = processedItems.map((item) => ({
      ticker: item.ticker,
      buyer_classification: item.buyer_classification,
      confidence_score: item.confidence_score,
      volume_factor: item.volume_factor,
      vsa_signal: item.vsa_signal,
      risk_rating: item.risk_rating,
      key_reasons: item.key_reasons,
      actionable_alert: item.actionable_alert,
    }));
    navigator.clipboard.writeText(JSON.stringify(allFormatted, null, 2));
    setCopiedAllJson(true);
    setTimeout(() => setCopiedAllJson(false), 2500);
  };

  const handleExportCsv = () => {
    const headers = [
      'Ticker',
      'Company Name',
      'Category',
      'Sector',
      'LTP (BDT)',
      'Price Change %',
      'Today Volume',
      '20D Avg Volume',
      'Volume Factor (VF)',
      'Free Float %',
      'Block Market Turnover (Mn)',
      'Buyer Classification',
      'Confidence Score',
      'VSA Signal',
      'Risk Rating',
      'Key Reasons',
      'Actionable Alert',
      'Paid Up Capital (Mn)',
      'P/E',
      'EPS',
    ];

    const rows = processedItems.map((i) => [
      i.ticker,
      `"${i.companyName.replace(/"/g, '""')}"`,
      i.category,
      `"${i.sector}"`,
      i.currentPrice.toFixed(2),
      i.changePercent.toFixed(2),
      i.volume,
      i.avgVolume20,
      i.volume_factor,
      i.freeFloatPct,
      i.blockMarketTurnoverMn,
      i.buyer_classification,
      i.confidence_score,
      `"${i.vsa_signal.replace(/"/g, '""')}"`,
      i.risk_rating,
      `"${i.key_reasons.join('; ').replace(/"/g, '""')}"`,
      `"${i.actionable_alert.replace(/"/g, '""')}"`,
      i.paidUpCapitalMn,
      i.pe,
      i.eps,
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `DSE_VSA_Syndicate_Tracker_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const topSpike = summary.topVolumeSpike;

  return (
    <div className="space-y-5">
      {/* 1. INTERACTIVE AI RISK & VSA SUMMARY DRAWER */}
      {selectedDrawerStock && (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm transition-opacity"
            onClick={() => setSelectedDrawerStock(null)}
          />

          {/* Drawer Body */}
          <div className="relative w-full max-w-xl bg-slate-900 border-l border-slate-800 shadow-2xl flex flex-col h-full z-10 overflow-hidden animate-slide-left">
            {/* Drawer Header */}
            <div className="p-4 sm:p-5 border-b border-slate-800 bg-slate-950 flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-bold text-white font-mono flex items-center gap-2">
                    {selectedDrawerStock.ticker}
                  </h3>
                  <span
                    className={`px-2 py-0.5 rounded text-xs font-mono font-bold ${
                      selectedDrawerStock.category === 'A'
                        ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                        : selectedDrawerStock.category === 'B'
                        ? 'bg-amber-950 text-amber-400 border border-amber-800'
                        : 'bg-rose-950 text-rose-400 border border-rose-800'
                    }`}
                  >
                    Category {selectedDrawerStock.category}
                  </span>
                  <span className="text-xs text-slate-400">| {selectedDrawerStock.sector}</span>
                </div>
                <div className="text-xs text-slate-400 mt-0.5 truncate max-w-sm">
                  {selectedDrawerStock.companyName}
                </div>
                <div className="flex items-center gap-3 mt-2 text-xs font-mono">
                  <span className="text-white font-semibold">
                    LTP: BDT {selectedDrawerStock.currentPrice.toFixed(2)}
                  </span>
                  <span
                    className={`font-semibold ${
                      selectedDrawerStock.changePercent > 0
                        ? 'text-emerald-400'
                        : selectedDrawerStock.changePercent < 0
                        ? 'text-rose-400'
                        : 'text-slate-400'
                    }`}
                  >
                    {selectedDrawerStock.changePercent > 0 ? '+' : ''}
                    {selectedDrawerStock.changePercent.toFixed(2)}%
                  </span>
                </div>
              </div>

              <button
                onClick={() => setSelectedDrawerStock(null)}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition"
                title="Close Drawer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Drawer Content */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 text-xs text-slate-300">
              {/* Classification & Confidence Banner */}
              <div
                className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  selectedDrawerStock.buyer_classification === 'INSTITUTIONAL'
                    ? 'bg-emerald-950/40 border-emerald-800/80 text-emerald-300'
                    : selectedDrawerStock.buyer_classification === 'GAMBLER_SYNDICATE'
                    ? 'bg-rose-950/40 border-rose-800/80 text-rose-300'
                    : 'bg-slate-800/50 border-slate-700 text-slate-300'
                }`}
              >
                <div>
                  <div className="text-[10px] uppercase font-mono tracking-wider opacity-80 mb-0.5">
                    Quantitative VSA Classification
                  </div>
                  <div className="text-sm sm:text-base font-bold flex items-center gap-2">
                    {selectedDrawerStock.buyer_classification === 'INSTITUTIONAL' && (
                      <TrendingUp className="w-5 h-5 text-emerald-400" />
                    )}
                    {selectedDrawerStock.buyer_classification === 'GAMBLER_SYNDICATE' && (
                      <AlertTriangle className="w-5 h-5 text-rose-400" />
                    )}
                    {selectedDrawerStock.buyer_classification === 'NEUTRAL' && (
                      <Activity className="w-5 h-5 text-slate-400" />
                    )}
                    {selectedDrawerStock.buyer_classification === 'INSTITUTIONAL'
                      ? 'INSTITUTIONAL ACCUMULATION'
                      : selectedDrawerStock.buyer_classification === 'GAMBLER_SYNDICATE'
                      ? 'GAMBLER / SYNDICATE PUMP'
                      : 'NEUTRAL / ROUTINE'}
                  </div>
                  <div className="text-[11px] mt-1 opacity-90 font-mono">
                    Signal: {selectedDrawerStock.vsa_signal}
                  </div>
                </div>

                <div className="flex sm:flex-col items-center sm:items-end justify-between border-t sm:border-t-0 pt-2 sm:pt-0 border-current/20">
                  <div className="text-right">
                    <div className="text-[10px] opacity-75">Confidence Score</div>
                    <div className="text-base font-bold font-mono text-white">
                      {selectedDrawerStock.confidence_score}%
                    </div>
                  </div>
                  <div className="text-right sm:mt-1">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono ${
                        selectedDrawerStock.risk_rating === 'EXTREME'
                          ? 'bg-rose-900 text-rose-200 border border-rose-600'
                          : selectedDrawerStock.risk_rating === 'HIGH'
                          ? 'bg-amber-900 text-amber-200 border border-amber-600'
                          : selectedDrawerStock.risk_rating === 'MEDIUM'
                          ? 'bg-blue-900 text-blue-200 border border-blue-600'
                          : 'bg-emerald-900 text-emerald-200 border border-emerald-600'
                      }`}
                    >
                      {selectedDrawerStock.risk_rating} RISK
                    </span>
                  </div>
                </div>
              </div>

              {/* SECTION 1: FLOAT MECHANICS */}
              <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
                  <div className="flex items-center gap-2 font-bold text-white text-xs uppercase tracking-wide">
                    <PieChart className="w-4 h-4 text-cyan-400" />
                    1. Float Mechanics & Capital Structure
                  </div>
                  <span className="text-[10px] font-mono text-slate-400">
                    Category: {selectedDrawerStock.category}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 font-mono">
                  <div className="bg-slate-900/90 p-2.5 rounded-lg border border-slate-800">
                    <div className="text-[10px] text-slate-400 font-sans">Free Float %</div>
                    <div className="text-sm font-bold text-white mt-0.5">
                      {selectedDrawerStock.freeFloatPct.toFixed(1)}%
                    </div>
                    <div className="text-[9px] text-slate-500 font-sans mt-0.5">
                      {selectedDrawerStock.freeFloatPct < 20
                        ? 'Low Float (Cornering Risk)'
                        : selectedDrawerStock.freeFloatPct >= 35
                        ? 'Deep Institutional Float'
                        : 'Balanced Float'}
                    </div>
                  </div>

                  <div className="bg-slate-900/90 p-2.5 rounded-lg border border-slate-800">
                    <div className="text-[10px] text-slate-400 font-sans">Paid-Up Capital</div>
                    <div className="text-sm font-bold text-white mt-0.5">
                      BDT {selectedDrawerStock.paidUpCapitalMn}M
                    </div>
                    <div className="text-[9px] text-slate-500 font-sans mt-0.5">
                      {selectedDrawerStock.paidUpCapitalMn < 400 ? 'Micro Cap' : 'Mid / Large Cap'}
                    </div>
                  </div>

                  <div className="bg-slate-900/90 p-2.5 rounded-lg border border-slate-800 col-span-2 sm:col-span-1">
                    <div className="text-[10px] text-slate-400 font-sans">Institutional Stake</div>
                    <div className="text-sm font-bold text-white mt-0.5">
                      {selectedDrawerStock.institutionalHoldingPct}%
                    </div>
                    <div
                      className={`text-[9px] font-sans font-semibold mt-0.5 ${
                        selectedDrawerStock.institutionalHoldingTrend === 'RISING'
                          ? 'text-emerald-400'
                          : selectedDrawerStock.institutionalHoldingTrend === 'DECLINING'
                          ? 'text-rose-400'
                          : 'text-slate-400'
                      }`}
                    >
                      Trend: {selectedDrawerStock.institutionalHoldingTrend}
                    </div>
                  </div>
                </div>

                {/* Progress bar visual for float */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] text-slate-400">
                    <span>Public Free Float Liquidity Meter</span>
                    <span className="font-mono text-cyan-400">{selectedDrawerStock.freeFloatPct}%</span>
                  </div>
                  <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-800 flex">
                    <div
                      className={`h-full transition-all duration-500 ${
                        selectedDrawerStock.freeFloatPct < 20
                          ? 'bg-rose-500'
                          : selectedDrawerStock.freeFloatPct <= 35
                          ? 'bg-amber-400'
                          : 'bg-emerald-500'
                      }`}
                      style={{ width: `${Math.min(100, selectedDrawerStock.freeFloatPct * 1.5)}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[9px] text-slate-500 font-mono">
                    <span>0% (Illiquid / Syndicate Target)</span>
                    <span>20% Threshold</span>
                    <span>50%+ (Smart Money Grade)</span>
                  </div>
                </div>

                <p className="text-[11px] text-slate-400 leading-relaxed bg-slate-900/50 p-2 rounded-lg border border-slate-800/60">
                  {selectedDrawerStock.freeFloatPct < 20
                    ? `⚠️ Low public float (${selectedDrawerStock.freeFloatPct}%) allows syndicate operators to corner available supply and trigger artificial circuit jumps with low capital.`
                    : `✅ Solid float (${selectedDrawerStock.freeFloatPct}%) and paid-up capital of BDT ${selectedDrawerStock.paidUpCapitalMn}M require significant institutional liquidity for price discovery.`}
                </p>
              </div>

              {/* SECTION 2: VOLUME ANOMALY */}
              <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
                  <div className="flex items-center gap-2 font-bold text-white text-xs uppercase tracking-wide">
                    <Zap className="w-4 h-4 text-cyan-400" />
                    2. Volume Anomaly & Order Flow Dynamics
                  </div>
                  <span className="text-[10px] font-mono font-bold text-cyan-300">
                    VF: {selectedDrawerStock.volume_factor}x
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono">
                  <div className="bg-slate-900/90 p-2.5 rounded-lg border border-slate-800">
                    <div className="text-[10px] text-slate-400 font-sans">Today's Volume</div>
                    <div className="text-xs sm:text-sm font-bold text-white mt-0.5">
                      {selectedDrawerStock.volume.toLocaleString()}
                    </div>
                  </div>

                  <div className="bg-slate-900/90 p-2.5 rounded-lg border border-slate-800">
                    <div className="text-[10px] text-slate-400 font-sans">20D SMA Volume</div>
                    <div className="text-xs sm:text-sm font-bold text-slate-300 mt-0.5">
                      {selectedDrawerStock.avgVolume20.toLocaleString()}
                    </div>
                  </div>

                  <div className="bg-slate-900/90 p-2.5 rounded-lg border border-slate-800">
                    <div className="text-[10px] text-slate-400 font-sans">Volume Factor</div>
                    <div
                      className={`text-xs sm:text-sm font-bold mt-0.5 ${
                        selectedDrawerStock.volume_factor >= 3.0
                          ? 'text-rose-400'
                          : selectedDrawerStock.volume_factor >= 1.5
                          ? 'text-emerald-400'
                          : 'text-slate-300'
                      }`}
                    >
                      {selectedDrawerStock.volume_factor}x
                    </div>
                  </div>

                  <div className="bg-slate-900/90 p-2.5 rounded-lg border border-slate-800">
                    <div className="text-[10px] text-slate-400 font-sans">Block Turnover</div>
                    <div className="text-xs sm:text-sm font-bold text-amber-400 mt-0.5">
                      BDT {selectedDrawerStock.blockMarketTurnoverMn.toFixed(2)}M
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] p-2.5 rounded-lg bg-slate-900/60 border border-slate-800">
                  <span className="text-slate-400">On-Balance Volume (OBV) Trend:</span>
                  <span
                    className={`font-semibold font-mono ${
                      selectedDrawerStock.obvSlope === 'Rising'
                        ? 'text-emerald-400'
                        : selectedDrawerStock.obvSlope === 'Falling'
                        ? 'text-rose-400'
                        : 'text-slate-300'
                    }`}
                  >
                    {selectedDrawerStock.obvSlope} Accumulation Line
                  </span>
                </div>
              </div>

              {/* SECTION 3: ACTIONABLE CAUTION / ALERT */}
              <div
                className={`p-4 rounded-xl border space-y-2.5 ${
                  selectedDrawerStock.buyer_classification === 'GAMBLER_SYNDICATE'
                    ? 'bg-rose-950/30 border-rose-800 text-rose-200'
                    : selectedDrawerStock.buyer_classification === 'INSTITUTIONAL'
                    ? 'bg-emerald-950/30 border-emerald-800 text-emerald-200'
                    : 'bg-slate-800/40 border-slate-700 text-slate-200'
                }`}
              >
                <div className="flex items-center gap-2 font-bold text-xs uppercase tracking-wide">
                  <AlertOctagon className="w-4 h-4 text-amber-400" />
                  3. Actionable Caution & Trader Advisory
                </div>

                <div className="text-sm font-semibold leading-relaxed">
                  {selectedDrawerStock.actionable_alert}
                </div>

                <div className="text-[11px] opacity-85 leading-relaxed pt-1 border-t border-current/20">
                  {selectedDrawerStock.buyer_classification === 'GAMBLER_SYNDICATE' && (
                    <p>
                      <strong>Risk Management Directive:</strong> Do not place market orders into locked upper circuits. Syndicates typically initiate distribution into high turnover sessions when public FOMO peaks.
                    </p>
                  )}
                  {selectedDrawerStock.buyer_classification === 'INSTITUTIONAL' && (
                    <p>
                      <strong>Execution Directive:</strong> Favorable risk/reward profile. Position sizing can be scaled on shallow intraday pullbacks toward VWAP with stop-loss set below recent 20-day swing lows.
                    </p>
                  )}
                  {selectedDrawerStock.buyer_classification === 'NEUTRAL' && (
                    <p>
                      <strong>Standard Directive:</strong> No statistical anomaly detected in order flow. Utilize classic price action, support/resistance, and sector momentum for positioning.
                    </p>
                  )}
                </div>
              </div>

              {/* SECTION 4: COMPLETE KEY BREAKDOWN REASONS */}
              <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center gap-2 font-bold text-white text-xs uppercase tracking-wide border-b border-slate-800/80 pb-2">
                  <ShieldCheck className="w-4 h-4 text-cyan-400" />
                  4. Algorithmic Breakdown Reasons
                </div>
                <ul className="space-y-2 list-none">
                  {selectedDrawerStock.key_reasons.map((reason, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-[11px] text-slate-300">
                      <ChevronRight className="w-3.5 h-3.5 text-cyan-400 mt-0.5 shrink-0" />
                      <span>{reason}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Drawer Footer Actions */}
            <div className="p-4 border-t border-slate-800 bg-slate-950 flex flex-wrap items-center justify-between gap-2">
              <button
                onClick={() => handleCopySingleJson(selectedDrawerStock)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 border border-slate-700 transition"
              >
                {copiedJson ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Copied JSON!</span>
                  </>
                ) : (
                  <>
                    <Code className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Copy JSON</span>
                  </>
                )}
              </button>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    onSelectStock(selectedDrawerStock.ticker);
                    setSelectedDrawerStock(null);
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-xs flex items-center gap-1.5 transition shadow"
                >
                  <BarChart2 className="w-3.5 h-3.5" />
                  <span>Open OHLCV Chart</span>
                </button>

                <button
                  onClick={() => setSelectedDrawerStock(null)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* JSON Inspection Modal */}
      {jsonModalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-950">
              <div className="flex items-center gap-2">
                <Code className="w-5 h-5 text-cyan-400" />
                <h3 className="font-bold text-white text-sm font-mono">
                  {jsonModalItem.ticker} — Structured VSA JSON Object
                </h3>
              </div>
              <button
                onClick={() => setJsonModalItem(null)}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 overflow-y-auto flex-1 font-mono text-xs">
              <pre className="bg-slate-950 p-4 rounded-xl border border-slate-800 text-cyan-300 overflow-x-auto leading-relaxed">
                {formatStockJson(jsonModalItem)}
              </pre>
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-800 bg-slate-950 flex items-center justify-between">
              <div className="text-[11px] text-slate-400 font-mono">
                Classification:{' '}
                <span
                  className={
                    jsonModalItem.buyer_classification === 'INSTITUTIONAL'
                      ? 'text-emerald-400 font-bold'
                      : jsonModalItem.buyer_classification === 'GAMBLER_SYNDICATE'
                      ? 'text-rose-400 font-bold'
                      : 'text-slate-300'
                  }
                >
                  {jsonModalItem.buyer_classification}
                </span>{' '}
                | Risk: <span className="font-bold text-white">{jsonModalItem.risk_rating}</span>
              </div>
              <button
                onClick={() => handleCopySingleJson(jsonModalItem)}
                className="px-3.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-xs flex items-center gap-1.5 transition shadow"
              >
                {copiedJson ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-white" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy JSON</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top Banner / Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <ShieldAlert className="w-6 h-6 text-cyan-400" />
              Volume Spread Analysis (VSA) & Syndicate Tracker
            </h2>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-950 text-cyan-300 border border-cyan-800">
              SMART MONEY VS SYNDICATE
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1 max-w-3xl">
            Real-time classification of heavy buying volume into <strong>Institutional Accumulation (Smart Money)</strong> versus <strong>Gambler / Syndicate Pump</strong> based on 20D Volume Factor (VF), Free-Float mechanics, price spread base, and earnings health.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowGuide(!showGuide)}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium flex items-center gap-1.5 border border-slate-700 transition"
          >
            <Info className="w-3.5 h-3.5 text-cyan-400" />
            <span>{showGuide ? 'Hide Rules' : 'Classification Rules'}</span>
          </button>

          <button
            onClick={handleCopyAllJson}
            className="px-3 py-1.5 rounded-lg bg-indigo-950 hover:bg-indigo-900 text-indigo-300 text-xs font-semibold flex items-center gap-1.5 border border-indigo-800 transition shadow-sm"
            title="Copy structured JSON for all filtered equities"
          >
            {copiedAllJson ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>Copied All JSON!</span>
              </>
            ) : (
              <>
                <Code className="w-3.5 h-3.5" />
                <span>Copy All JSON</span>
              </>
            )}
          </button>

          <button
            onClick={handleExportCsv}
            className="px-3 py-1.5 rounded-lg bg-emerald-950 hover:bg-emerald-900 text-emerald-300 text-xs font-semibold flex items-center gap-1.5 border border-emerald-800 transition shadow-sm"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Guide Accordion */}
      {showGuide && (
        <div className="bg-slate-900/90 border border-cyan-900/60 rounded-xl p-4 text-xs space-y-3 text-slate-300 animate-fade-in">
          <div className="flex items-center gap-2 font-semibold text-cyan-300 text-sm">
            <Layers className="w-4 h-4 text-cyan-400" />
            VSA Quantitative Classification Rules & Footprints
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            {/* Class A Box */}
            <div className="bg-slate-950/70 p-3.5 rounded-xl border border-emerald-900/40 space-y-2">
              <span className="font-bold text-emerald-400 flex items-center gap-1.5 text-xs">
                <TrendingUp className="w-4 h-4" />
                INSTITUTIONAL ACCUMULATION (Smart Money)
              </span>
              <ul className="text-[11px] text-slate-300 space-y-1 list-disc pl-4 leading-relaxed">
                <li><strong>Criteria:</strong> Volume Factor (VF) &ge; 1.5x with tight price base (&lt; 3% change), fundamentally sound (A/B category, positive EPS), or large block market trades.</li>
                <li><strong>Float & Capital:</strong> Mid to Large Paid-up Capital and healthy Free-Float (&ge; 22%).</li>
                <li><strong>Price Action:</strong> Steady low volatility accumulation without daily upper circuit locking.</li>
                <li><strong>Supporting Proof:</strong> Rising OBV slope, block market activity near spot price, rising institutional shareholding.</li>
              </ul>
            </div>

            {/* Class B Box */}
            <div className="bg-slate-950/70 p-3.5 rounded-xl border border-rose-900/40 space-y-2">
              <span className="font-bold text-rose-400 flex items-center gap-1.5 text-xs">
                <AlertTriangle className="w-4 h-4" />
                GAMBLER / SYNDICATE PUMP (Pump-and-Dump Trap)
              </span>
              <ul className="text-[11px] text-slate-300 space-y-1 list-disc pl-4 leading-relaxed">
                <li><strong>Criteria:</strong> Volume Factor (VF) &ge; 3.0x, Low Free Float (&lt; 20%), price near upper circuit (&gt; 6%), or Z/weak category.</li>
                <li><strong>Market Profile:</strong> Low Paid-up capital, weak/negative EPS, high P/E (&gt; 75), Category Z.</li>
                <li><strong>Price Action:</strong> Circuit-to-circuit moves, high volatility, artificial bid stacking.</li>
                <li><strong>Risk:</strong> Distribution signals near peaks with long upper wicks into retail FOMO.</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* 2. SUMMARY CARDS AT THE TOP */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Summary Card 1: Institutional Inflow Detected */}
        <div
          onClick={() => setClassFilter(classFilter === 'INSTITUTIONAL' ? 'ALL' : 'INSTITUTIONAL')}
          className={`cursor-pointer bg-slate-900 border rounded-2xl p-5 shadow-sm transition hover:shadow-md ${
            classFilter === 'INSTITUTIONAL'
              ? 'border-emerald-500 bg-emerald-950/20'
              : 'border-slate-800 hover:border-emerald-800/60'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
            <span className="font-medium flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-emerald-400" />
              Institutional Inflow Detected
            </span>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-950 text-emerald-300 border border-emerald-800">
              SMART MONEY
            </span>
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-3xl font-extrabold font-mono text-emerald-400">
              {summary.institutionalCount}
            </span>
            <span className="text-xs text-slate-400">qualifying equities</span>
          </div>
          <div className="mt-3 text-[11px] text-slate-400 flex items-center justify-between pt-2.5 border-t border-slate-800">
            <span>VF &ge; 1.5x &amp; Tight Price Base</span>
            <span className="text-emerald-400 font-semibold font-mono">
              {((summary.institutionalCount / summary.totalAnalyzed) * 100).toFixed(1)}% of Universe
            </span>
          </div>
        </div>

        {/* Summary Card 2: High-Risk Syndicate Pumps */}
        <div
          onClick={() => setClassFilter(classFilter === 'GAMBLER_SYNDICATE' ? 'ALL' : 'GAMBLER_SYNDICATE')}
          className={`cursor-pointer bg-slate-900 border rounded-2xl p-5 shadow-sm transition hover:shadow-md ${
            classFilter === 'GAMBLER_SYNDICATE'
              ? 'border-rose-500 bg-rose-950/20'
              : 'border-slate-800 hover:border-rose-800/60'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
            <span className="font-medium flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-rose-400" />
              High-Risk Syndicate Pumps
            </span>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-rose-950 text-rose-300 border border-rose-800">
              PUMP &amp; DUMP
            </span>
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-3xl font-extrabold font-mono text-rose-400">
              {summary.syndicateCount}
            </span>
            <span className="text-xs text-slate-400">flagged circuit/pump stocks</span>
          </div>
          <div className="mt-3 text-[11px] text-slate-400 flex items-center justify-between pt-2.5 border-t border-slate-800">
            <span>VF &ge; 3.0x, Low Float or Circuit Spike</span>
            <span className="text-rose-400 font-semibold font-mono">
              {summary.extremeRiskCount} Extreme Traps
            </span>
          </div>
        </div>

        {/* Summary Card 3: Top Volume Spike of the Day */}
        <div
          onClick={() => {
            if (topSpike) setSelectedDrawerStock(topSpike);
          }}
          className="cursor-pointer bg-slate-900 border border-slate-800 hover:border-cyan-700/60 rounded-2xl p-5 shadow-sm transition hover:shadow-md"
        >
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
            <span className="font-medium flex items-center gap-1.5">
              <Zap className="w-4 h-4 text-cyan-400" />
              Top Volume Spike of the Day
            </span>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-950 text-cyan-300 border border-cyan-800">
              HIGHEST VF
            </span>
          </div>
          {topSpike ? (
            <div>
              <div className="flex items-baseline justify-between mt-2">
                <div className="flex items-center gap-2">
                  <span className="text-2xl font-extrabold font-mono text-cyan-300">
                    {topSpike.ticker}
                  </span>
                  <span
                    className={`px-1.5 py-0.2 rounded text-[10px] font-mono font-bold ${
                      topSpike.category === 'A'
                        ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                        : topSpike.category === 'B'
                        ? 'bg-amber-950 text-amber-400 border border-amber-800'
                        : 'bg-rose-950 text-rose-400 border border-rose-800'
                    }`}
                  >
                    Cat {topSpike.category}
                  </span>
                </div>
                <div className="text-xl font-bold font-mono text-white">
                  {topSpike.volume_factor}x <span className="text-xs text-slate-400">VF</span>
                </div>
              </div>
              <div className="mt-3 text-[11px] text-slate-400 flex items-center justify-between pt-2.5 border-t border-slate-800 font-mono">
                <span className="truncate max-w-[170px]" title={topSpike.companyName}>
                  {topSpike.companyName}
                </span>
                <span
                  className={
                    topSpike.changePercent > 0
                      ? 'text-emerald-400 font-semibold'
                      : topSpike.changePercent < 0
                      ? 'text-rose-400 font-semibold'
                      : 'text-slate-400'
                  }
                >
                  {topSpike.changePercent > 0 ? '+' : ''}
                  {topSpike.changePercent.toFixed(2)}% | Click to Inspect
                </span>
              </div>
            </div>
          ) : (
            <div className="text-sm text-slate-500 mt-2">No volume spikes recorded</div>
          )}
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search ticker, company name, or sector..."
            className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition"
          />
        </div>

        {/* Filter Buttons */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-slate-400 text-[11px] mr-1 flex items-center gap-1">
            <Filter className="w-3 h-3" /> Class:
          </span>

          <button
            onClick={() => setClassFilter('ALL')}
            className={`px-2.5 py-1 rounded-md transition ${
              classFilter === 'ALL'
                ? 'bg-cyan-950 text-cyan-300 border border-cyan-800 font-semibold'
                : 'bg-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            All ({items.length})
          </button>

          <button
            onClick={() => setClassFilter('INSTITUTIONAL')}
            className={`px-2.5 py-1 rounded-md transition flex items-center gap-1 ${
              classFilter === 'INSTITUTIONAL'
                ? 'bg-emerald-950 text-emerald-300 border border-emerald-800 font-semibold'
                : 'bg-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
            Institutional ({summary.institutionalCount})
          </button>

          <button
            onClick={() => setClassFilter('GAMBLER_SYNDICATE')}
            className={`px-2.5 py-1 rounded-md transition flex items-center gap-1 ${
              classFilter === 'GAMBLER_SYNDICATE'
                ? 'bg-rose-950 text-rose-300 border border-rose-800 font-semibold'
                : 'bg-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
            Syndicate Pump ({summary.syndicateCount})
          </button>

          <button
            onClick={() => setClassFilter('NEUTRAL')}
            className={`px-2.5 py-1 rounded-md transition ${
              classFilter === 'NEUTRAL'
                ? 'bg-slate-700 text-white font-semibold'
                : 'bg-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            Neutral ({summary.neutralCount})
          </button>

          <div className="h-4 w-px bg-slate-700 mx-1 hidden sm:block" />

          {/* Category Quick Filter */}
          <span className="text-slate-400 text-[11px] ml-1 mr-0.5">Cat:</span>
          {(['ALL', 'A', 'B', 'Z'] as const).map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`px-2 py-0.5 rounded text-[11px] font-mono transition ${
                categoryFilter === cat
                  ? 'bg-cyan-900 text-cyan-200 border border-cyan-700 font-bold'
                  : 'bg-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Row Click Hint */}
      <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
        <span className="flex items-center gap-1.5">
          <Info className="w-3.5 h-3.5 text-cyan-400" />
          Click any stock row to open the detailed <strong>AI Risk &amp; VSA Summary Drawer</strong>.
        </span>
        <span className="font-mono text-slate-500">
          Showing {processedItems.length} of {items.length} instruments
        </span>
      </div>

      {/* 1. DATA TABLE & INDICATORS */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/80 text-slate-400 font-semibold select-none">
                {/* 1. Ticker */}
                <th
                  onClick={() => handleSort('ticker')}
                  className="py-3 px-3 cursor-pointer hover:text-white transition"
                >
                  <div className="flex items-center gap-1">
                    Ticker
                    {sortField === 'ticker' && <ArrowUpDown className="w-3 h-3 text-cyan-400" />}
                  </div>
                </th>

                {/* 2. Category */}
                <th className="py-3 px-2 text-center">Category</th>

                {/* 3. Close Price */}
                <th
                  onClick={() => handleSort('currentPrice')}
                  className="py-3 px-3 text-right cursor-pointer hover:text-white transition"
                >
                  <div className="flex items-center justify-end gap-1">
                    Close Price (BDT)
                    {sortField === 'currentPrice' && <ArrowUpDown className="w-3 h-3 text-cyan-400" />}
                  </div>
                </th>

                {/* 4. % Change */}
                <th
                  onClick={() => handleSort('changePercent')}
                  className="py-3 px-3 text-right cursor-pointer hover:text-white transition"
                >
                  <div className="flex items-center justify-end gap-1">
                    % Change
                    {sortField === 'changePercent' && <ArrowUpDown className="w-3 h-3 text-cyan-400" />}
                  </div>
                </th>

                {/* 5. Volume */}
                <th
                  onClick={() => handleSort('volume')}
                  className="py-3 px-3 text-right cursor-pointer hover:text-white transition"
                >
                  <div className="flex items-center justify-end gap-1">
                    Volume
                    {sortField === 'volume' && <ArrowUpDown className="w-3 h-3 text-cyan-400" />}
                  </div>
                </th>

                {/* 6. VF (Volume Factor) */}
                <th
                  onClick={() => handleSort('volume_factor')}
                  className="py-3 px-3 text-right cursor-pointer hover:text-white transition bg-slate-950/40"
                >
                  <div className="flex items-center justify-end gap-1 font-bold text-white">
                    VF (x 20D)
                    {sortField === 'volume_factor' && <ArrowUpDown className="w-3 h-3 text-cyan-400" />}
                  </div>
                </th>

                {/* 7. Free-Float % */}
                <th
                  onClick={() => handleSort('freeFloatPct')}
                  className="py-3 px-3 text-right cursor-pointer hover:text-white transition"
                >
                  <div className="flex items-center justify-end gap-1">
                    Free-Float %
                    {sortField === 'freeFloatPct' && <ArrowUpDown className="w-3 h-3 text-cyan-400" />}
                  </div>
                </th>

                {/* 8. Classification Badge */}
                <th className="py-3 px-3 text-center">Classification Badge</th>

                {/* 9. Analyze Action */}
                <th className="py-3 px-3 text-center">Analyze</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {processedItems.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500">
                    No equities matched the active filter or search query.
                  </td>
                </tr>
              ) : (
                processedItems.map((item) => {
                  const isPositive = item.changePercent > 0;
                  const isNegative = item.changePercent < 0;

                  return (
                    <tr
                      key={item.ticker}
                      onClick={() => setSelectedDrawerStock(item)}
                      className="hover:bg-slate-800/60 cursor-pointer transition group"
                    >
                      {/* 1. Ticker & Company */}
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-white group-hover:text-cyan-400 transition font-mono text-xs">
                            {item.ticker}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 truncate max-w-[170px]">
                          {item.companyName}
                        </div>
                        <div className="text-[10px] text-slate-500">{item.sector}</div>
                      </td>

                      {/* 2. Category (A/B/Z) */}
                      <td className="py-3 px-2 text-center font-mono">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            item.category === 'A'
                              ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                              : item.category === 'B'
                              ? 'bg-amber-950 text-amber-400 border border-amber-800'
                              : 'bg-rose-950 text-rose-400 border border-rose-800'
                          }`}
                        >
                          Cat {item.category}
                        </span>
                      </td>

                      {/* 3. Close Price */}
                      <td className="py-3 px-3 text-right font-mono font-semibold text-white">
                        {item.currentPrice.toFixed(2)}
                      </td>

                      {/* 4. % Change */}
                      <td className="py-3 px-3 text-right font-mono">
                        <span
                          className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded font-bold text-xs ${
                            isPositive
                              ? 'bg-emerald-950 text-emerald-400 border border-emerald-800/60'
                              : isNegative
                              ? 'bg-rose-950 text-rose-400 border border-rose-800/60'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {isPositive ? '+' : ''}
                          {item.changePercent.toFixed(2)}%
                        </span>
                      </td>

                      {/* 5. Volume */}
                      <td className="py-3 px-3 text-right font-mono">
                        <div className="text-white font-semibold">
                          {item.volume.toLocaleString()}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          20D: {item.avgVolume20.toLocaleString()}
                        </div>
                      </td>

                      {/* 6. Volume Factor (VF = Current Volume / 20-Day SMA Volume) */}
                      <td className="py-3 px-3 text-right font-mono bg-slate-950/30">
                        <span
                          className={`font-bold px-2 py-0.5 rounded text-xs ${
                            item.volume_factor >= 3.0
                              ? 'text-rose-300 bg-rose-950/80 border border-rose-700 font-extrabold shadow-sm'
                              : item.volume_factor >= 1.5
                              ? 'text-emerald-300 bg-emerald-950/80 border border-emerald-700 font-bold shadow-sm'
                              : 'text-slate-400'
                          }`}
                        >
                          {item.volume_factor.toFixed(2)}x
                        </span>
                      </td>

                      {/* 7. Free-Float % */}
                      <td className="py-3 px-3 text-right font-mono">
                        <span
                          className={`font-semibold ${
                            item.freeFloatPct < 20
                              ? 'text-rose-400'
                              : item.freeFloatPct >= 35
                              ? 'text-emerald-400'
                              : 'text-slate-300'
                          }`}
                        >
                          {item.freeFloatPct.toFixed(1)}%
                        </span>
                      </td>

                      {/* 8. Classification Badges */}
                      <td className="py-3 px-3 text-center">
                        {item.buyer_classification === 'INSTITUTIONAL' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold bg-emerald-950 text-emerald-300 border border-emerald-800 shadow-sm">
                            <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                            INSTITUTIONAL ACCUMULATION
                          </span>
                        ) : item.buyer_classification === 'GAMBLER_SYNDICATE' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold bg-rose-950 text-rose-300 border border-rose-800 shadow-sm">
                            <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                            SYNDICATE / GAMBLER PUMP
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-slate-800 text-slate-300 border border-slate-700">
                            NEUTRAL / ROUTINE
                          </span>
                        )}
                      </td>

                      {/* 9. Action: "Analyze" button */}
                      <td
                        className="py-3 px-3 text-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => setSelectedDrawerStock(item)}
                            className="px-3 py-1 rounded-lg bg-gradient-to-r from-cyan-600 to-teal-500 hover:from-cyan-500 hover:to-teal-400 text-slate-950 font-bold text-xs flex items-center gap-1 shadow-md transition"
                            title="Open AI Risk & VSA Summary Drawer"
                          >
                            <Zap className="w-3 h-3 stroke-[2.5]" />
                            <span>Analyze</span>
                          </button>

                          <button
                            onClick={() => setJsonModalItem(item)}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-mono transition"
                            title="View Structured JSON"
                          >
                            <Code className="w-3.5 h-3.5 text-cyan-400" />
                          </button>

                          <button
                            onClick={() => onSelectStock(item.ticker)}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition"
                            title="Analyze Technical Chart"
                          >
                            <BarChart2 className="w-3.5 h-3.5" />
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

        {/* Footer info bar */}
        <div className="bg-slate-950 px-4 py-2.5 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-400 gap-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-3.5 h-3.5 text-cyan-400" />
            <span>
              Classified {processedItems.length} DSE instruments. Formula: VF = Today's Volume / 20-Day SMA Volume.
            </span>
          </div>
          <div className="font-mono text-slate-500">
            DSE Smart Money &amp; VSA Tracker
          </div>
        </div>
      </div>
    </div>
  );
};
