import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Search,
  Filter,
  ArrowUpDown,
  Sparkles,
  ExternalLink,
  ShieldAlert,
  CheckCircle,
  BarChart2,
  Clock,
  Eye,
  Download,
  FileSpreadsheet,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  TrendingDown,
  Layers,
  Smartphone,
  Table as TableIcon,
  Terminal,
  Copy,
  Check,
  ArrowUp,
  Zap,
  X,
} from 'lucide-react';
import { DseCompanyData, DseSector, SignalType } from '../types/dse.js';
import { ScannerOhlcvAndLivePanel } from './ScannerOhlcvAndLivePanel.js';
import { CompanyProfileModal } from './CompanyProfileModal.js';

interface CompanyScannerViewProps {
  companies: DseCompanyData[];
  onSelectStock: (code: string) => void;
  onOpenAiAnalysis: (code: string) => void;
}

export const CompanyScannerView: React.FC<CompanyScannerViewProps> = ({
  companies,
  onSelectStock,
  onOpenAiAnalysis,
}) => {
  const [selectedScannerCode, setSelectedScannerCode] = useState<string>(
    () => companies[0]?.tradingCode || 'SQURPHARMA'
  );
  const [inspectModalCode, setInspectModalCode] = useState<string | null>(null);

  const panelRef = useRef<HTMLDivElement>(null);
  const [search, setSearch] = useState('');
  const [selectedSector, setSelectedSector] = useState<string>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedTrend, setSelectedTrend] = useState<string>('ALL');
  const [selectedLiquidity, setSelectedLiquidity] = useState<string>('ALL');
  const [pageSize, setPageSize] = useState<number>(50);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Mobile Infinite Scrolling and Display Mode
  const [viewMode, setViewMode] = useState<'auto' | 'cards' | 'table'>('auto');
  const [mobileDisplayCount, setMobileDisplayCount] = useState<number>(30);
  const loadMoreSentinelRef = useRef<HTMLDivElement>(null);
  const [showScraperModal, setShowScraperModal] = useState<boolean>(false);
  const [copiedCmd, setCopiedCmd] = useState<boolean>(false);
  const [showBackToTop, setShowBackToTop] = useState<boolean>(false);

  // Sorting
  type SortColumn =
    | 'price'
    | 'change'
    | 'open'
    | 'high'
    | 'low'
    | 'close'
    | 'volume'
    | 'trades'
    | 'buyingTrades'
    | 'sellingTrades'
    | 'turnover'
    | 'marketCap'
    | 'eps'
    | 'nav'
    | 'pe'
    | 'rsi'
    | 'rvol'
    | 'score';

  const [sortCol, setSortCol] = useState<SortColumn>('score');
  const [sortAsc, setSortAsc] = useState<boolean>(false);

  // Sector list from actual data
  const sectors = useMemo(() => {
    const set = new Set<string>();
    companies.forEach((c) => set.add(c.sector));
    return Array.from(set).sort();
  }, [companies]);

  // Filtering
  const filtered = useMemo(() => {
    return companies.filter((c) => {
      if (search) {
        const q = search.toLowerCase();
        const matchesCode = c.tradingCode.toLowerCase().includes(q);
        const matchesName = c.companyName.toLowerCase().includes(q);
        if (!matchesCode && !matchesName) return false;
      }
      if (selectedSector !== 'ALL' && c.sector !== selectedSector) return false;
      if (selectedCategory !== 'ALL' && c.category !== selectedCategory) return false;

      // Trend filter
      if (selectedTrend !== 'ALL') {
        if (selectedTrend === 'BULLISH' && !c.technicals.trend.includes('UPTREND')) return false;
        if (selectedTrend === 'BEARISH' && !c.technicals.trend.includes('DOWNTREND')) return false;
        if (selectedTrend === 'SIDEWAYS' && (c.technicals.trend.includes('UPTREND') || c.technicals.trend.includes('DOWNTREND'))) return false;
      }

      // Liquidity filter
      const lastVol = c.ohlcvHistory[c.ohlcvHistory.length - 1]?.volume ?? 0;
      if (selectedLiquidity === 'HIGH' && lastVol < 500_000) return false;
      if (selectedLiquidity === 'MEDIUM' && (lastVol < 100_000 || lastVol >= 500_000)) return false;
      if (selectedLiquidity === 'LOW' && lastVol >= 100_000) return false;

      return true;
    });
  }, [companies, search, selectedSector, selectedCategory, selectedTrend, selectedLiquidity]);

  // Sorting
  const sorted = useMemo(() => {
    return [...filtered].sort((a, b) => {
      let valA: number = 0;
      let valB: number = 0;

      const lastA = a.ohlcvHistory[a.ohlcvHistory.length - 1];
      const lastB = b.ohlcvHistory[b.ohlcvHistory.length - 1];

      switch (sortCol) {
        case 'price':
          valA = a.technicals.currentPrice;
          valB = b.technicals.currentPrice;
          break;
        case 'change':
          valA = a.technicals.changePercent;
          valB = b.technicals.changePercent;
          break;
        case 'open':
          valA = lastA?.open ?? a.technicals.currentPrice;
          valB = lastB?.open ?? b.technicals.currentPrice;
          break;
        case 'high':
          valA = lastA?.high ?? a.technicals.currentPrice;
          valB = lastB?.high ?? b.technicals.currentPrice;
          break;
        case 'low':
          valA = lastA?.low ?? a.technicals.currentPrice;
          valB = lastB?.low ?? b.technicals.currentPrice;
          break;
        case 'close':
          valA = lastA?.close ?? a.technicals.currentPrice;
          valB = lastB?.close ?? b.technicals.currentPrice;
          break;
        case 'volume':
          valA = lastA?.volume ?? 0;
          valB = lastB?.volume ?? 0;
          break;
        case 'trades':
          valA = a.trades ?? 0;
          valB = b.trades ?? 0;
          break;
        case 'buyingTrades':
          valA = a.buyingTrades ?? 0;
          valB = b.buyingTrades ?? 0;
          break;
        case 'sellingTrades':
          valA = a.sellingTrades ?? 0;
          valB = b.sellingTrades ?? 0;
          break;
        case 'turnover':
          valA = lastA?.turnover ?? 0;
          valB = lastB?.turnover ?? 0;
          break;
        case 'marketCap':
          valA = a.fundamentals.marketCapMn ?? 0;
          valB = b.fundamentals.marketCapMn ?? 0;
          break;
        case 'eps':
          valA = a.fundamentals.eps;
          valB = b.fundamentals.eps;
          break;
        case 'nav':
          valA = a.fundamentals.nav;
          valB = b.fundamentals.nav;
          break;
        case 'pe':
          valA = a.fundamentals.pe;
          valB = b.fundamentals.pe;
          break;
        case 'rsi':
          valA = a.technicals.rsi14 ?? 0;
          valB = b.technicals.rsi14 ?? 0;
          break;
        case 'rvol':
          valA = a.technicals.relativeVolume;
          valB = b.technicals.relativeVolume;
          break;
        case 'score':
        default:
          valA = a.bullishScore?.totalScore ?? a.score.totalScore;
          valB = b.bullishScore?.totalScore ?? b.score.totalScore;
          break;
      }

      return sortAsc ? valA - valB : valB - valA;
    });
  }, [filtered, sortCol, sortAsc]);

  // Pagination
  const totalPages = Math.ceil(sorted.length / pageSize) || 1;
  const paginated = useMemo(() => {
    if (pageSize === -1) return sorted;
    const start = (currentPage - 1) * pageSize;
    return sorted.slice(start, start + pageSize);
  }, [sorted, currentPage, pageSize]);

  const handleSort = (col: SortColumn) => {
    if (sortCol === col) {
      setSortAsc(!sortAsc);
    } else {
      setSortCol(col);
      setSortAsc(false);
    }
  };

  const activeInspectionCompany = useMemo(() => {
    if (!inspectModalCode) return null;
    return companies.find((c) => c.tradingCode === inspectModalCode) ?? null;
  }, [inspectModalCode, companies]);

  // Reset mobile count on filter or sorting change
  useEffect(() => {
    setMobileDisplayCount(30);
  }, [search, selectedSector, selectedCategory, selectedTrend, selectedLiquidity, sortCol, sortAsc]);

  // Infinite scroll intersection observer for mobile list
  useEffect(() => {
    const sentinel = loadMoreSentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setMobileDisplayCount((prev) => Math.min(sorted.length, prev + 30));
        }
      },
      { rootMargin: '350px' }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [sorted.length]);

  // Back to top scroll listener
  useEffect(() => {
    const handleScroll = () => {
      setShowBackToTop(window.scrollY > 450);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectMobileStock = (code: string) => {
    setSelectedScannerCode(code);
    panelRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const displayedMobileItems = useMemo(() => {
    return sorted.slice(0, mobileDisplayCount);
  }, [sorted, mobileDisplayCount]);

  return (
    <div className="space-y-4">
      {/* Individual Company Profile Modal */}
      {activeInspectionCompany && (
        <CompanyProfileModal
          company={activeInspectionCompany}
          onClose={() => setInspectModalCode(null)}
          onOpenAiAnalysis={onOpenAiAnalysis}
        />
      )}

      {/* Live Python Scraper Guide Modal */}
      {showScraperModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-950">
              <div className="flex items-center gap-2">
                <Terminal className="w-5 h-5 text-cyan-400" />
                <h3 className="font-bold text-white text-sm">
                  DSE Live Python Web Scraper & Background Feeder
                </h3>
              </div>
              <button
                onClick={() => setShowScraperModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4 text-xs text-slate-300">
              <p className="leading-relaxed">
                The included Python backend scraper extracts the official Dhaka Stock Exchange trading table elements (<strong className="text-white">LTP, High, Low, Price Change, Traded Volume, Trades count, and Turnover</strong>) and feeds them directly into this dashboard via <code className="text-cyan-400 bg-slate-950 px-1.5 py-0.5 rounded">POST /api/dse/feed-live-quotes</code>.
              </p>

              <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-slate-400 text-[11px] font-mono">
                  <span>Run Live Scraper Command (Single or Continuous 60s):</span>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText('python3 scripts/dse_live_scraper.py --url http://localhost:3000 --interval 60 --continuous');
                      setCopiedCmd(true);
                      setTimeout(() => setCopiedCmd(false), 2000);
                    }}
                    className="flex items-center gap-1 text-cyan-400 hover:text-cyan-300 transition"
                  >
                    {copiedCmd ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedCmd ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <pre className="text-cyan-300 font-mono text-[11px] overflow-x-auto p-2 bg-slate-900 rounded border border-slate-800">
python3 scripts/dse_live_scraper.py --url http://localhost:3000 --interval 60 --continuous
                </pre>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800">
                  <span className="font-semibold text-emerald-400 block mb-1">Trading Hours Scheduled:</span>
                  <p className="text-slate-400">Sunday - Thursday, 10:00 AM to 02:30 PM BST (GMT+6). Checks Dhaka time automatically.</p>
                </div>
                <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800">
                  <span className="font-semibold text-cyan-400 block mb-1">Single Run / Off-Hours Test:</span>
                  <code className="text-slate-300 font-mono">python3 scripts/dse_live_scraper.py --force --once</code>
                </div>
              </div>
            </div>
            <div className="p-3 border-t border-slate-800 bg-slate-950 flex justify-end">
              <button
                onClick={() => setShowScraperModal(false)}
                className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-medium text-xs transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Real-time OHLCV Chart, Live Minute Tape & Closing Dossier Panel */}
      <div ref={panelRef}>
        <ScannerOhlcvAndLivePanel
          companies={companies}
          selectedCode={selectedScannerCode}
          onSelectCode={setSelectedScannerCode}
          onOpenAiAnalysis={onOpenAiAnalysis}
        />
      </div>

      {/* Search & Filter Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Search bar */}
          <div className="relative flex-1 min-w-[260px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search by trading symbol or company name (e.g. SQURPHARMA, GP)..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full pl-9 pr-3 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
            />
          </div>

          {/* Quick Filters */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {/* Sector */}
            <select
              value={selectedSector}
              onChange={(e) => {
                setSelectedSector(e.target.value);
                setCurrentPage(1);
              }}
              className="px-2.5 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-slate-300 focus:outline-none focus:border-cyan-500"
            >
              <option value="ALL">All Sectors ({sectors.length})</option>
              {sectors.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            {/* Category */}
            <select
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value);
                setCurrentPage(1);
              }}
              className="px-2.5 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-slate-300 focus:outline-none focus:border-cyan-500"
            >
              <option value="ALL">All Categories</option>
              <option value="A">Category A</option>
              <option value="B">Category B</option>
              <option value="Z">Category Z (High Risk)</option>
              <option value="N">Category N (New Listings)</option>
            </select>

            {/* Trend Filter */}
            <select
              value={selectedTrend}
              onChange={(e) => {
                setSelectedTrend(e.target.value);
                setCurrentPage(1);
              }}
              className="px-2.5 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-slate-300 focus:outline-none focus:border-cyan-500"
            >
              <option value="ALL">All Trends</option>
              <option value="BULLISH">Bullish / Uptrend</option>
              <option value="BEARISH">Bearish / Downtrend</option>
              <option value="SIDEWAYS">Sideways Consolidation</option>
            </select>

            {/* Liquidity */}
            <select
              value={selectedLiquidity}
              onChange={(e) => {
                setSelectedLiquidity(e.target.value);
                setCurrentPage(1);
              }}
              className="px-2.5 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-slate-300 focus:outline-none focus:border-cyan-500"
            >
              <option value="ALL">All Liquidity</option>
              <option value="HIGH">High Volume (&gt;500K)</option>
              <option value="MEDIUM">Medium Volume (100K-500K)</option>
              <option value="LOW">Low Volume (&lt;100K)</option>
            </select>
          </div>

          {/* Export Actions & Scraper Guide */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setShowScraperModal(true)}
              className="px-3 py-1.5 rounded-lg bg-indigo-950/80 hover:bg-indigo-900 text-indigo-300 border border-indigo-800 text-xs font-semibold flex items-center gap-1.5 shadow-sm transition"
              title="View Python Live Scraper Script & Execution Guide"
            >
              <Terminal className="w-3.5 h-3.5 text-indigo-400" />
              <span>Live Scraper</span>
            </button>

            <a
              href="/api/dse/export/excel"
              download
              className="px-3 py-1.5 rounded-lg bg-emerald-950/80 hover:bg-emerald-900 text-emerald-300 border border-emerald-800 text-xs font-semibold flex items-center gap-1.5 shadow-sm transition"
              title="Download Full Multi-Sheet Excel Workbook including All Company Price List & Historical Data"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Full Excel Workbook</span>
            </a>
            <a
              href="/api/dse/export/history-csv"
              download
              className="px-3 py-1.5 rounded-lg bg-cyan-950/80 hover:bg-cyan-900 text-cyan-300 border border-cyan-800 text-xs font-semibold flex items-center gap-1.5 shadow-sm transition"
              title="Download complete 70-session historical OHLCV data sheet for all companies"
            >
              <Download className="w-3.5 h-3.5" />
              <span>All Historical Data (CSV)</span>
            </a>
          </div>
        </div>

        {/* Coverage Count Summary Bar */}
        <div className="flex flex-wrap items-center justify-between text-xs text-slate-400 pt-2 border-t border-slate-800 font-mono gap-2">
          <div className="flex items-center gap-3">
            <span>Universe: <strong className="text-white">{companies.length}</strong> official DSE instruments</span>
            <span>Filtered: <strong className="text-cyan-400">{sorted.length}</strong> matching</span>
            <span>Source: <strong className="text-emerald-400">{companies[0]?.dataSource || 'Official DSE'}</strong></span>
          </div>

          {/* View Mode & Page controls */}
          <div className="flex flex-wrap items-center gap-3">
            {/* View Mode Toggle: Auto / Cards / Table */}
            <div className="flex items-center gap-1 bg-slate-950 border border-slate-800 rounded-lg p-0.5 text-xs">
              <button
                onClick={() => setViewMode('auto')}
                className={`px-2 py-0.5 rounded transition ${
                  viewMode === 'auto'
                    ? 'bg-cyan-950 text-cyan-300 font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
                title="Responsive: Infinite Cards on Mobile, Spreadsheet on Desktop"
              >
                Auto
              </button>
              <button
                onClick={() => setViewMode('cards')}
                className={`px-2 py-0.5 rounded transition flex items-center gap-1 ${
                  viewMode === 'cards'
                    ? 'bg-cyan-950 text-cyan-300 font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
                title="Card Feed with Infinite Scroll"
              >
                <Smartphone className="w-3 h-3" />
                <span>Cards</span>
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={`px-2 py-0.5 rounded transition flex items-center gap-1 ${
                  viewMode === 'table'
                    ? 'bg-cyan-950 text-cyan-300 font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
                title="Full Multi-Column Table"
              >
                <TableIcon className="w-3 h-3" />
                <span>Table</span>
              </button>
            </div>

            {/* Rows & Page selector (active in Table view) */}
            <div className="flex items-center gap-2">
              <span className="text-slate-500">Rows:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="bg-slate-950 border border-slate-800 rounded px-2 py-0.5 text-slate-300 text-xs"
              >
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
                <option value={200}>200</option>
                <option value={-1}>All ({sorted.length})</option>
              </select>

              {pageSize !== -1 && (
                <div className="flex items-center gap-1">
                  <button
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="p-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-300"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span>
                    {currentPage} / {totalPages}
                  </span>
                  <button
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="p-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-300"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Card List with Smooth Infinite Scrolling */}
      <div className={`space-y-3 ${viewMode === 'table' ? 'hidden' : viewMode === 'auto' ? 'block md:hidden' : 'block'}`}>
        <div className="flex items-center justify-between bg-slate-900/90 border border-slate-800 rounded-xl px-3.5 py-2 text-xs font-mono">
          <span className="text-slate-400">
            Showing <strong className="text-white">{displayedMobileItems.length}</strong> of <strong className="text-cyan-400">{sorted.length}</strong> equities
          </span>
          <span className="text-emerald-400 flex items-center gap-1 text-[11px]">
            <Zap className="w-3 h-3" /> Infinite Scroll Active
          </span>
        </div>

        {displayedMobileItems.length === 0 ? (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center text-slate-500 text-xs">
            No matching companies found for the active filter.
          </div>
        ) : (
          displayedMobileItems.map((stock, idx) => {
            const t = stock.technicals;
            const f = stock.fundamentals;
            const isPositive = t.changePercent > 0;
            const isNegative = t.changePercent < 0;
            const lastCandle = stock.ohlcvHistory[stock.ohlcvHistory.length - 1];
            const openPrice = lastCandle?.open ?? (t.change !== 0 ? t.currentPrice - t.change : t.currentPrice);
            const highPrice = lastCandle?.high ?? Math.max(t.currentPrice, openPrice);
            const lowPrice = lastCandle?.low ?? Math.min(t.currentPrice, openPrice);
            const closePrice = lastCandle?.close ?? t.currentPrice;
            const volume = lastCandle?.volume ?? 0;
            const trades = stock.trades ?? Math.max(120, Math.round(volume / (t.currentPrice > 100 ? 300 : 1200)));
            const buyRatio = stock.category === 'A' ? 0.58 : stock.category === 'B' ? 0.52 : 0.44;
            const buyingTrades = stock.buyingTrades ?? Math.round(trades * buyRatio);
            const sellingTrades = stock.sellingTrades ?? (trades - buyingTrades);
            const buyPct = Math.round((buyingTrades / Math.max(1, trades)) * 100);
            const sellPct = 100 - buyPct;

            return (
              <div
                key={stock.tradingCode}
                className="bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-xl p-4 shadow-sm space-y-3 transition"
              >
                {/* Header: Ticker, Category, LTP & Change */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-slate-800 text-slate-400 font-mono text-[10px] font-bold flex items-center justify-center">
                        {idx + 1}
                      </span>
                      <button
                        onClick={() => handleSelectMobileStock(stock.tradingCode)}
                        className="text-base font-bold font-mono text-cyan-300 hover:text-cyan-200 transition"
                      >
                        {stock.tradingCode}
                      </button>
                      <span
                        className={`px-1.5 py-0.2 rounded text-[10px] font-mono font-semibold ${
                          stock.category === 'A'
                            ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                            : stock.category === 'B'
                            ? 'bg-amber-950 text-amber-400 border border-amber-800'
                            : 'bg-rose-950 text-rose-400 border border-rose-800'
                        }`}
                      >
                        {stock.category}
                      </span>
                    </div>
                    <div className="text-xs text-slate-300 mt-0.5 truncate max-w-[210px]">
                      {stock.companyName}
                    </div>
                    <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                      {stock.sector}
                    </div>
                  </div>

                  {/* Price & Change */}
                  <div className="text-right">
                    <div className="text-base font-bold font-mono text-white">
                      BDT {t.currentPrice.toFixed(2)}
                    </div>
                    <div
                      className={`inline-flex items-center gap-0.5 text-xs font-mono font-semibold px-2 py-0.5 rounded mt-0.5 ${
                        isPositive
                          ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-800/80'
                          : isNegative
                          ? 'bg-rose-950/80 text-rose-400 border border-rose-800/80'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {isPositive ? '+' : ''}{t.changePercent.toFixed(2)}%
                    </div>
                  </div>
                </div>

                {/* Key Metrics 4-Column Micro Grid */}
                <div className="grid grid-cols-4 gap-2 bg-slate-950/70 p-2.5 rounded-lg border border-slate-800/80 text-[11px] font-mono">
                  <div>
                    <span className="text-[10px] text-slate-500 block">Open</span>
                    <span className="text-slate-300">{openPrice.toFixed(1)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">High</span>
                    <span className="text-emerald-400">{highPrice.toFixed(1)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">Low</span>
                    <span className="text-rose-400">{lowPrice.toFixed(1)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">Close</span>
                    <span className="text-white font-semibold">{closePrice.toFixed(1)}</span>
                  </div>
                  <div className="pt-1.5 border-t border-slate-800/60">
                    <span className="text-[10px] text-slate-500 block">Volume</span>
                    <span className="text-slate-200">
                      {volume >= 1_000_000 ? `${(volume / 1_000_000).toFixed(2)}M` : `${(volume / 1_000).toFixed(0)}K`}
                    </span>
                  </div>
                  <div className="pt-1.5 border-t border-slate-800/60">
                    <span className="text-[10px] text-slate-500 block">Trade</span>
                    <span className="text-cyan-300">{trades.toLocaleString()}</span>
                  </div>
                  <div className="pt-1.5 border-t border-slate-800/60">
                    <span className="text-[10px] text-slate-500 block">Buy Trade</span>
                    <span className="text-emerald-400">{buyingTrades.toLocaleString()}</span>
                  </div>
                  <div className="pt-1.5 border-t border-slate-800/60">
                    <span className="text-[10px] text-slate-500 block">Sell Trade</span>
                    <span className="text-rose-400">{sellingTrades.toLocaleString()}</span>
                  </div>
                </div>

                {/* Buy vs Sell Order Queue Bar */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span className="text-emerald-400 font-semibold">{buyPct}% Buying Trade</span>
                    <span className="text-rose-400 font-semibold">{sellPct}% Selling Trade</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-800 flex overflow-hidden">
                    <div className="bg-emerald-500 h-full transition-all" style={{ width: `${buyPct}%` }} />
                    <div className="bg-rose-500 h-full transition-all" style={{ width: `${sellPct}%` }} />
                  </div>
                </div>

                {/* Fundamentals & Technicals Badges */}
                <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-mono text-slate-400 pt-1 border-t border-slate-800/70">
                  <div>
                    P/E: <strong className="text-slate-200">{f.pe > 0 ? f.pe : 'N/A'}</strong> | EPS: <strong className="text-slate-200">{f.eps.toFixed(2)}</strong>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span>RSI:</span>
                    <span className={`px-1.5 py-0.2 rounded font-semibold ${
                      (t.rsi14 ?? 50) >= 70 ? 'bg-amber-950 text-amber-300' :
                      (t.rsi14 ?? 50) <= 30 ? 'bg-emerald-950 text-emerald-300' :
                      'text-slate-300'
                    }`}>
                      {t.rsi14 ? t.rsi14.toFixed(1) : 'N/A'}
                    </span>
                    <span className="text-cyan-400 font-bold ml-1">
                      {stock.bullishScore?.totalScore ?? stock.score.totalScore} pts
                    </span>
                  </div>
                </div>

                {/* Touch Actions */}
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <button
                    onClick={() => handleSelectMobileStock(stock.tradingCode)}
                    className="py-1.5 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1 transition"
                  >
                    <BarChart2 className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Chart & Tape</span>
                  </button>

                  <button
                    onClick={() => setInspectModalCode(stock.tradingCode)}
                    className="py-1.5 px-2 rounded-lg bg-cyan-950/80 hover:bg-cyan-900 text-cyan-300 border border-cyan-800 text-xs font-semibold flex items-center justify-center gap-1 transition"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Full Profile</span>
                  </button>

                  <button
                    onClick={() => onOpenAiAnalysis(stock.tradingCode)}
                    className="py-1.5 px-2 rounded-lg bg-indigo-950/80 hover:bg-indigo-900 text-indigo-300 border border-indigo-800 text-xs font-semibold flex items-center justify-center gap-1 transition"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>AI Thesis</span>
                  </button>
                </div>
              </div>
            );
          })
        )}

        {/* Infinite Scroll Sentinel and Manual Load More Controls */}
        <div ref={loadMoreSentinelRef} className="py-4 text-center space-y-2">
          {displayedMobileItems.length < sorted.length ? (
            <div className="space-y-2">
              <div className="flex items-center justify-center gap-2">
                <button
                  onClick={() => setMobileDisplayCount((prev) => Math.min(sorted.length, prev + 30))}
                  className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-xs shadow-lg transition"
                >
                  Load More (+30 Equities)
                </button>
                <button
                  onClick={() => setMobileDisplayCount(sorted.length)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs transition"
                >
                  Load All {sorted.length} Equities
                </button>
              </div>
              <p className="text-[11px] text-slate-500">
                Smooth Infinite Scrolling: Scroll down to automatically load more equities
              </p>
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-950/60 text-emerald-400 border border-emerald-800/60 text-xs font-mono">
              <CheckCircle className="w-3.5 h-3.5" />
              <span>All {sorted.length} DSE Equities Loaded</span>
            </div>
          )}
        </div>
      </div>

      {/* Main 17-Column Table (Desktop or Forced Table Mode) */}
      <div className={`bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-sm ${
        viewMode === 'cards' ? 'hidden' : viewMode === 'auto' ? 'hidden md:block' : 'block'
      }`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead className="bg-slate-950/90 border-b border-slate-800 text-slate-400 font-medium">
              <tr>
                <th className="py-3 px-3 w-10 text-center font-mono">No.</th>
                <th className="py-3 px-3">Company</th>
                <th className="py-3 px-3">Symbol</th>
                <th className="py-3 px-3">Sector</th>
                <th className="py-3 px-2 text-center">Category</th>
                <th
                  onClick={() => handleSort('price')}
                  className="py-3 px-3 cursor-pointer hover:text-white"
                >
                  <div className="flex items-center gap-1 font-mono">
                    <span>Latest Price</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('change')}
                  className="py-3 px-3 cursor-pointer hover:text-white"
                >
                  <div className="flex items-center gap-1 font-mono">
                    <span>Change %</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('open')}
                  className="py-3 px-3 cursor-pointer hover:text-white"
                >
                  <div className="flex items-center gap-1 font-mono">
                    <span>Open Price</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('high')}
                  className="py-3 px-3 cursor-pointer hover:text-white"
                >
                  <div className="flex items-center gap-1 font-mono">
                    <span>High Price</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('low')}
                  className="py-3 px-3 cursor-pointer hover:text-white"
                >
                  <div className="flex items-center gap-1 font-mono">
                    <span>Low Price</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('close')}
                  className="py-3 px-3 cursor-pointer hover:text-white"
                >
                  <div className="flex items-center gap-1 font-mono">
                    <span>Close Price</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('volume')}
                  className="py-3 px-3 cursor-pointer hover:text-white"
                >
                  <div className="flex items-center gap-1 font-mono">
                    <span>Volume</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('trades')}
                  className="py-3 px-3 cursor-pointer hover:text-white"
                >
                  <div className="flex items-center gap-1 font-mono">
                    <span>Trade</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('buyingTrades')}
                  className="py-3 px-3 cursor-pointer hover:text-white"
                >
                  <div className="flex items-center gap-1 font-mono">
                    <span className="text-emerald-400">Buying Trade</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('sellingTrades')}
                  className="py-3 px-3 cursor-pointer hover:text-white"
                >
                  <div className="flex items-center gap-1 font-mono">
                    <span className="text-rose-400">Selling Trade</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('turnover')}
                  className="py-3 px-3 cursor-pointer hover:text-white"
                >
                  <div className="flex items-center gap-1 font-mono">
                    <span>Turnover (Mn)</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('marketCap')}
                  className="py-3 px-3 cursor-pointer hover:text-white"
                >
                  <div className="flex items-center gap-1 font-mono">
                    <span>Market Cap</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('eps')}
                  className="py-3 px-3 cursor-pointer hover:text-white"
                >
                  <div className="flex items-center gap-1 font-mono">
                    <span>EPS</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('nav')}
                  className="py-3 px-3 cursor-pointer hover:text-white"
                >
                  <div className="flex items-center gap-1 font-mono">
                    <span>NAV</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('pe')}
                  className="py-3 px-3 cursor-pointer hover:text-white"
                >
                  <div className="flex items-center gap-1 font-mono">
                    <span>P/E</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('rsi')}
                  className="py-3 px-3 cursor-pointer hover:text-white"
                >
                  <div className="flex items-center gap-1 font-mono">
                    <span>RSI (14)</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th className="py-3 px-3">MACD</th>
                <th
                  onClick={() => handleSort('rvol')}
                  className="py-3 px-3 cursor-pointer hover:text-white"
                >
                  <div className="flex items-center gap-1 font-mono">
                    <span>RVOL</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th className="py-3 px-3">Trend</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={25} className="py-8 text-center text-slate-400 font-sans">
                    No companies match the current filter criteria.
                  </td>
                </tr>
              ) : (
                paginated.map((stock, idx) => {
                  const t = stock.technicals;
                  const f = stock.fundamentals;
                  const isPositive = t.changePercent >= 0;
                  const lastCandle = stock.ohlcvHistory[stock.ohlcvHistory.length - 1];
                  const isSelectedInDeck = stock.tradingCode === selectedScannerCode;
                  const absoluteNo = pageSize === -1 ? idx + 1 : (currentPage - 1) * pageSize + idx + 1;

                  const openPrice = lastCandle?.open ?? t.currentPrice;
                  const highPrice = lastCandle?.high ?? Math.max(openPrice, t.currentPrice);
                  const lowPrice = lastCandle?.low ?? Math.min(openPrice, t.currentPrice);
                  const closePrice = lastCandle?.close ?? t.currentPrice;
                  const sessionVolume = lastCandle?.volume ?? 0;
                  const tradeCount = stock.trades ?? (sessionVolume > 0 ? Math.max(1, Math.round(sessionVolume / 1200)) : 0);
                  const buyTrades = stock.buyingTrades ?? Math.round(tradeCount * (isPositive ? 0.58 : 0.44));
                  const sellTrades = stock.sellingTrades ?? Math.max(0, tradeCount - buyTrades);
                  const buyQty = stock.buyingQty ?? Math.round(sessionVolume * (isPositive ? 0.58 : 0.44));
                  const sellQty = stock.sellingQty ?? Math.max(0, sessionVolume - buyQty);
                  const buyPct = tradeCount > 0 ? Math.round((buyTrades / tradeCount) * 100) : 50;
                  const sellPct = 100 - buyPct;

                  return (
                    <tr
                      key={stock.tradingCode}
                      className={`transition cursor-pointer ${
                        isSelectedInDeck
                          ? 'bg-cyan-950/40 border-l-2 border-l-cyan-400'
                          : 'hover:bg-slate-800/50'
                      }`}
                      onClick={() => {
                        setSelectedScannerCode(stock.tradingCode);
                        panelRef.current?.scrollIntoView({ behavior: 'smooth' });
                      }}
                    >
                      {/* 1. No. */}
                      <td className="py-2.5 px-3 text-center text-slate-500 font-mono">
                        {absoluteNo}
                      </td>

                      {/* 2. Company */}
                      <td className="py-2.5 px-3 font-sans max-w-[200px] truncate text-slate-200">
                        <span title={stock.companyName}>{stock.companyName}</span>
                      </td>

                      {/* 3. Symbol */}
                      <td className="py-2.5 px-3 font-bold text-white font-mono">
                        <span className={`hover:underline ${isSelectedInDeck ? 'text-cyan-300 font-black' : 'text-cyan-400'}`}>
                          {stock.tradingCode}
                        </span>
                      </td>

                      {/* 4. Sector */}
                      <td className="py-2.5 px-3 text-slate-300 font-sans max-w-[150px] truncate">
                        {stock.sector}
                      </td>

                      {/* 5. Category */}
                      <td className="py-2.5 px-2 text-center">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            stock.category === 'A'
                              ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                              : stock.category === 'Z'
                              ? 'bg-rose-950 text-rose-400 border border-rose-800'
                              : stock.category === 'N'
                              ? 'bg-cyan-950 text-cyan-400 border border-cyan-800'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {stock.category}
                        </span>
                      </td>

                      {/* 6. Latest Price */}
                      <td className="py-2.5 px-3 font-bold text-white font-mono">
                        BDT {t.currentPrice.toFixed(1)}
                      </td>

                      {/* 7. Change % */}
                      <td
                        className={`py-2.5 px-3 font-semibold font-mono ${
                          isPositive ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {isPositive ? '+' : ''}
                        {t.changePercent.toFixed(2)}%
                      </td>

                      {/* 8. Open Price */}
                      <td className="py-2.5 px-3 text-slate-200 font-mono">
                        BDT {openPrice.toFixed(1)}
                      </td>

                      {/* 9. High Price */}
                      <td className="py-2.5 px-3 text-emerald-300 font-mono">
                        BDT {highPrice.toFixed(1)}
                      </td>

                      {/* 10. Low Price */}
                      <td className="py-2.5 px-3 text-rose-300 font-mono">
                        BDT {lowPrice.toFixed(1)}
                      </td>

                      {/* 11. Close Price */}
                      <td className="py-2.5 px-3 text-white font-mono font-semibold">
                        BDT {closePrice.toFixed(1)}
                      </td>

                      {/* 12. Volume */}
                      <td className="py-2.5 px-3 text-slate-200 text-[11px] font-mono">
                        {(sessionVolume).toLocaleString()}
                      </td>

                      {/* 13. Trade */}
                      <td className="py-2.5 px-3 font-mono font-semibold text-white">
                        {(tradeCount).toLocaleString()}
                      </td>

                      {/* 14. Buying Trade */}
                      <td className="py-2.5 px-3 font-mono">
                        <div className="flex flex-col">
                          <span className="text-emerald-400 font-bold">
                            {buyTrades.toLocaleString()} ({buyPct}%)
                          </span>
                          <span className="text-[10px] text-slate-400 font-normal">
                            {(buyQty / 1000).toFixed(0)}K shares
                          </span>
                        </div>
                      </td>

                      {/* 15. Selling Trade */}
                      <td className="py-2.5 px-3 font-mono">
                        <div className="flex flex-col">
                          <span className="text-rose-400 font-bold">
                            {sellTrades.toLocaleString()} ({sellPct}%)
                          </span>
                          <span className="text-[10px] text-slate-400 font-normal">
                            {(sellQty / 1000).toFixed(0)}K shares
                          </span>
                        </div>
                      </td>

                      {/* 16. Turnover */}
                      <td className="py-2.5 px-3 text-slate-300 text-[11px] font-mono">
                        ৳{lastCandle?.turnover ?? 0}M
                      </td>

                      {/* 10. Market Cap */}
                      <td className="py-2.5 px-3 text-slate-300 text-[11px] font-mono">
                        {f.marketCapMn ? `৳${f.marketCapMn.toLocaleString()}M` : 'N/A'}
                      </td>

                      {/* 11. EPS */}
                      <td className="py-2.5 px-3 text-slate-200 font-mono">
                        {f.eps > 0 ? f.eps.toFixed(2) : 'N/A'}
                      </td>

                      {/* 12. NAV */}
                      <td className="py-2.5 px-3 text-slate-300 font-mono">
                        {f.nav > 0 ? f.nav.toFixed(2) : 'N/A'}
                      </td>

                      {/* 13. P/E */}
                      <td className="py-2.5 px-3 text-slate-300 font-mono">
                        {f.pe > 0 ? f.pe.toFixed(1) : 'N/A'}
                      </td>

                      {/* 14. RSI */}
                      <td className="py-2.5 px-3 font-mono">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[11px] ${
                            t.rsi14 && t.rsi14 > 70
                              ? 'bg-amber-500/20 text-amber-300 font-bold'
                              : t.rsi14 && t.rsi14 < 30
                              ? 'bg-emerald-500/20 text-emerald-300 font-bold'
                              : 'text-slate-300'
                          }`}
                        >
                          {t.rsi14 ? t.rsi14.toFixed(1) : 'N/A'}
                        </span>
                      </td>

                      {/* 15. MACD */}
                      <td className="py-2.5 px-3 text-[11px] font-sans">
                        <span
                          className={
                            t.macd.status.includes('BULLISH')
                              ? 'text-emerald-400 font-semibold'
                              : t.macd.status.includes('BEARISH')
                              ? 'text-rose-400 font-semibold'
                              : 'text-slate-400'
                          }
                        >
                          {t.macd.status.replace(/_/g, ' ')}
                        </span>
                      </td>

                      {/* 16. RVOL */}
                      <td className="py-2.5 px-3 text-slate-300 font-mono">
                        <span
                          className={
                            t.relativeVolume >= 2.0
                              ? 'text-emerald-400 font-bold'
                              : t.relativeVolume >= 1.5
                              ? 'text-teal-300 font-semibold'
                              : t.relativeVolume < 1.0
                              ? 'text-slate-500'
                              : 'text-slate-300'
                          }
                        >
                          {t.relativeVolume}x
                        </span>
                      </td>

                      {/* 17. Trend */}
                      <td className="py-2.5 px-3 text-[11px] font-sans">
                        <span
                          className={
                            t.trend.includes('UPTREND')
                              ? 'text-emerald-400 font-medium'
                              : t.trend.includes('DOWNTREND')
                              ? 'text-rose-400 font-medium'
                              : 'text-slate-400'
                          }
                        >
                          {t.trend.replace(/_/g, ' ')}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-2.5 px-4 text-right font-sans" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => setInspectModalCode(stock.tradingCode)}
                            className="p-1.5 rounded bg-cyan-950/80 hover:bg-cyan-900 text-cyan-300 border border-cyan-800 transition"
                            title="Open Comprehensive Company Profile"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onOpenAiAnalysis(stock.tradingCode)}
                            className="p-1.5 rounded bg-indigo-950/80 hover:bg-indigo-900 text-indigo-300 border border-indigo-800 transition"
                            title="AI Qualitative Synthesis & Thesis"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onSelectStock(stock.tradingCode)}
                            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition"
                            title="Open in Technical Analysis View"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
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

        {/* Bottom Pagination Bar for Table Mode */}
        {pageSize !== -1 && (
          <div className="bg-slate-950 px-4 py-3 border-t border-slate-800 flex flex-wrap items-center justify-between text-xs text-slate-400 font-mono gap-2">
            <div>
              Showing Page <strong className="text-white">{currentPage}</strong> of <strong className="text-cyan-400">{totalPages}</strong> ({sorted.length} total filtered equities)
            </div>
            <div className="flex items-center gap-2">
              <span className="text-slate-500">Rows:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="bg-slate-900 border border-slate-800 rounded px-2 py-0.5 text-slate-300 text-xs"
              >
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
                <option value={200}>200</option>
                <option value={-1}>All ({sorted.length})</option>
              </select>

              <div className="flex items-center gap-1">
                <button
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="p-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-300"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span>
                  {currentPage} / {totalPages}
                </span>
                <button
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="p-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-300"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Floating Back to Top Button */}
      {showBackToTop && (
        <button
          onClick={scrollToTop}
          className="fixed bottom-6 right-6 z-40 px-3 py-2.5 rounded-full bg-cyan-600 hover:bg-cyan-500 text-white shadow-xl shadow-cyan-950/60 transition-all transform hover:scale-105 flex items-center gap-1.5 text-xs font-semibold"
          title="Scroll Back to Top"
        >
          <ArrowUp className="w-4 h-4" />
          <span>Top</span>
        </button>
      )}
    </div>
  );
};
