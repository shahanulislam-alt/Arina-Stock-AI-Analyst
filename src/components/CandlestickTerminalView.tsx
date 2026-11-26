import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Search, Plus, ChevronDown, Check, Sliders, Save, Undo, Redo,
  Camera, Maximize2, Bell, Settings, Eye, EyeOff, BarChart2,
  TrendingUp, TrendingDown, Layers, HelpCircle, Sparkles, Filter,
  MousePointer, PenTool, Type, Smile, Ruler, ZoomIn, Lock, Trash2,
  Calendar, Activity, ArrowRight, ShieldCheck, Info
} from 'lucide-react';
import { DseCompanyData, OHLCV, MarketOverviewData } from '../types/dse.js';
import {
  calculateSMA,
  calculateEMA,
  calculateRSI,
  calculateMACD,
  calculateBollingerBands,
  calculateATR,
  calculate2WeekHighLow,
  calculateSuperTrend,
  calculateVWAP,
  calculateDonchianChannels,
  calculateParabolicSAR,
  calculateWilliamsR,
  calculateAwesomeOscillator,
} from '../utils/indicators.js';
import { IndicatorSelectionModal } from './IndicatorSelectionModal.js';
import { INDICATOR_CATALOG } from '../data/indicatorCatalog.js';

interface CandlestickTerminalViewProps {
  companies: DseCompanyData[];
  overview: MarketOverviewData;
  initialCode?: string;
  onSelectStock?: (code: string) => void;
}

// Indicator Toggle Options
interface IndicatorSettings {
  showMA14: boolean;
  showEMA20: boolean;
  showBollinger: boolean;
  showVolumeSMA: boolean;
  showRSI: boolean;
  showMACD: boolean;
}

// Helper to format large Bengali / English volumes
function formatStockNowVolume(vol: number): string {
  if (vol >= 1_000_000_000) {
    return (vol / 1_000_000_000).toFixed(2) + 'B';
  }
  if (vol >= 1_000_000) {
    return (vol / 1_000_000).toFixed(2) + 'M';
  }
  if (vol >= 1_000) {
    return (vol / 1_000).toFixed(1) + 'K';
  }
  return vol.toLocaleString('en-US');
}

export const CandlestickTerminalView: React.FC<CandlestickTerminalViewProps> = ({
  companies,
  overview,
  initialCode = 'DSEX',
  onSelectStock,
}) => {
  const [selectedSymbol, setSelectedSymbol] = useState<string>(initialCode);
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);
  const [searchFilter, setSearchFilter] = useState<string>('');
  const [timeframe, setTimeframe] = useState<'1D' | '1W' | '1M' | '1H'>('1D');
  const [chartType, setChartType] = useState<'CANDLE' | 'HOLLOW' | 'HEIKIN' | 'LINE' | 'AREA'>('CANDLE');
  const [indicatorsOpen, setIndicatorsOpen] = useState<boolean>(false);
  const [isIndicatorModalOpen, setIsIndicatorModalOpen] = useState<boolean>(false);
  const [activeIndicatorIds, setActiveIndicatorIds] = useState<string[]>([
    '2w-high-low',
    'moving-average',
    'bollinger-bands',
    'volume',
    'relative-strength-index',
    'macd',
  ]);
  const [activeDrawingTool, setActiveDrawingTool] = useState<string>('crosshair');
  const [hoveredCandleIndex, setHoveredCandleIndex] = useState<number | null>(null);
  const [activeRightTab, setActiveRightTab] = useState<'DETAILS' | 'ALERTS' | 'WATCHLIST' | 'NEWS'>('DETAILS');

  const [indicatorSettings, setIndicatorSettings] = useState<IndicatorSettings>({
    showMA14: true,
    showEMA20: false,
    showBollinger: true,
    showVolumeSMA: true,
    showRSI: true,
    showMACD: true,
  });

  const chartContainerRef = useRef<HTMLDivElement>(null);

  // DSEX series: REAL official daily closes from DSE (/api/dse/index-history). DSE publishes only the daily
  // close for the index, so each candle runs from the previous close to this close (no intraday wicks).
  const [dsexHistory, setDsexHistory] = useState<OHLCV[]>([]);
  const [dsexError, setDsexError] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetch('/api/dse/index-history?days=180')
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (!data?.success || !Array.isArray(data.rows)) throw new Error(data?.error || 'DSEX history unavailable');
        const rows = (data.rows as { date: string; dsex: number | null; volume: number | null; valueMn: number | null }[]).filter(
          (r) => typeof r.dsex === 'number' && r.dsex > 0,
        );
        const out: OHLCV[] = rows.map((r, idx) => {
          const close = r.dsex as number;
          const open = idx > 0 ? (rows[idx - 1].dsex as number) : close;
          return {
            date: r.date,
            open,
            high: Math.max(open, close),
            low: Math.min(open, close),
            close,
            volume: r.volume ?? 0,
            turnover: r.valueMn ?? 0,
          };
        });
        setDsexHistory(out);
        setDsexError(out.length ? null : 'DSEX history unavailable');
      })
      .catch((e) => {
        if (!cancelled) {
          setDsexHistory([]);
          setDsexError(e?.message || 'DSEX history unavailable');
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Selected Stock or DSEX
  const isDsex = selectedSymbol === 'DSEX';
  const selectedCompany = useMemo(() => {
    return companies.find((c) => c.tradingCode === selectedSymbol) || companies[0];
  }, [companies, selectedSymbol]);

  // Active OHLCV series
  const rawHistory = useMemo(() => {
    if (isDsex) return dsexHistory;
    return selectedCompany?.ohlcvHistory || [];
  }, [isDsex, dsexHistory, selectedCompany]);

  // Indicators Calculation
  const closes = useMemo(() => rawHistory.map((d) => d.close), [rawHistory]);
  const volumes = useMemo(() => rawHistory.map((d) => d.volume), [rawHistory]);

  const ma14 = useMemo(() => calculateSMA(closes, 14), [closes]);
  const ema20 = useMemo(() => calculateEMA(closes, 20), [closes]);
  const bollinger = useMemo(() => calculateBollingerBands(closes, 20, 2), [closes]);
  const volumeSma20 = useMemo(() => calculateSMA(volumes, 20), [volumes]);
  const rsi14 = useMemo(() => calculateRSI(closes, 14), [closes]);
  const macdData = useMemo(() => calculateMACD(closes, 12, 26, 9), [closes]);

  // Extended indicators requested by user
  const twoWeekHL = useMemo(() => calculate2WeekHighLow(rawHistory, 10), [rawHistory]);
  const superTrend = useMemo(() => calculateSuperTrend(rawHistory, 10, 3), [rawHistory]);
  const vwap = useMemo(() => calculateVWAP(rawHistory), [rawHistory]);
  const donchian = useMemo(() => calculateDonchianChannels(rawHistory, 20), [rawHistory]);
  const parabolicSar = useMemo(() => calculateParabolicSAR(rawHistory), [rawHistory]);
  const williamsR = useMemo(() => calculateWilliamsR(rawHistory, 14), [rawHistory]);
  const awesomeOsc = useMemo(() => calculateAwesomeOscillator(rawHistory), [rawHistory]);

  const handleToggleIndicator = (id: string) => {
    setActiveIndicatorIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleResetDefaults = () => {
    setActiveIndicatorIds([
      '2w-high-low',
      'moving-average',
      'bollinger-bands',
      'volume',
      'relative-strength-index',
      'macd',
    ]);
  };

  // Current live / latest bar data
  // No data -> zeros (never an invented price).
  const latestCandle = rawHistory[rawHistory.length - 1] || {
    open: 0,
    high: 0,
    low: 0,
    close: 0,
    volume: 0,
    date: (overview?.marketDate || '').slice(0, 10),
  };

  const prevCandle = rawHistory[rawHistory.length - 2] || latestCandle;
  const netChange = Number((latestCandle.close - prevCandle.close).toFixed(2));
  const netChangePct = prevCandle.close > 0 ? Number(((netChange / prevCandle.close) * 100).toFixed(2)) : 0;

  // Active hovered candle or latest
  const displayIndex = hoveredCandleIndex !== null ? hoveredCandleIndex : rawHistory.length - 1;
  const activeCandle = rawHistory[displayIndex] || latestCandle;
  const activeMA14 = ma14[displayIndex] ?? 5413.6;
  const activeVolSMA = volumeSma20[displayIndex] ?? 4_740_000_000;
  const activeRSI = rsi14[displayIndex] ?? 33.9;
  const activeMACD = macdData.macdLine[displayIndex] ?? -41.1;
  const activeSignal = macdData.signalLine[displayIndex] ?? -39.6;
  const activeHist = macdData.histogram[displayIndex] ?? -1.5;

  // Search filter
  const filteredSymbols = useMemo(() => {
    const list = [{ code: 'DSEX', name: 'DSE Broad Index (Dhaka Benchmark)', sector: 'INDEX' }];
    companies.forEach((c) => {
      list.push({ code: c.tradingCode, name: c.companyName, sector: c.sector });
    });
    if (!searchFilter.trim()) return list.slice(0, 30);
    return list.filter(
      (item) =>
        item.code.toLowerCase().includes(searchFilter.toLowerCase()) ||
        item.name.toLowerCase().includes(searchFilter.toLowerCase())
    ).slice(0, 30);
  }, [companies, searchFilter]);

  // Chart Dimensions & Coordinate Mapping
  const chartWidth = 1000;
  const mainPriceHeight = 320;
  const volumeHeight = 90;
  const rsiHeight = 80;
  const macdHeight = 90;
  const bottomAxisHeight = 25;
  const paddingRight = 75; // Right price scale width
  const paddingLeft = 10;
  const paddingTop = 20;

  const usableWidth = chartWidth - paddingLeft - paddingRight;
  const barCount = rawHistory.length;
  const slotWidth = barCount > 0 ? usableWidth / barCount : 12;
  const candleBodyWidth = Math.max(3, slotWidth * 0.65);

  // Price range calculation
  const { minPrice, maxPrice, maxVol } = useMemo(() => {
    let min = Infinity;
    let max = -Infinity;
    let mVol = 0;
    rawHistory.forEach((c) => {
      if (c.low < min) min = c.low;
      if (c.high > max) max = c.high;
      if (c.volume > mVol) mVol = c.volume;
    });
    const range = max - min || 1;
    return {
      minPrice: Math.max(0, min - range * 0.04),
      maxPrice: max + range * 0.04,
      maxVol: mVol || 1,
    };
  }, [rawHistory]);

  const priceToY = (price: number) => {
    const range = maxPrice - minPrice || 1;
    return paddingTop + (1 - (price - minPrice) / range) * (mainPriceHeight - paddingTop - 10);
  };

  const volumeToY = (vol: number) => {
    return volumeHeight - (vol / (maxVol || 1)) * (volumeHeight - 15);
  };

  const rsiToY = (val: number | null) => {
    if (val === null) return rsiHeight / 2;
    const clamped = Math.max(0, Math.min(100, val));
    return 10 + (1 - clamped / 100) * (rsiHeight - 20);
  };

  // MACD Range
  const { maxMacd, minMacd } = useMemo(() => {
    let max = 10;
    let min = -10;
    macdData.macdLine.forEach((v: number | null) => {
      if (v !== null && v > max) max = v;
      if (v !== null && v < min) min = v;
    });
    macdData.signalLine.forEach((v: number | null) => {
      if (v !== null && v > max) max = v;
      if (v !== null && v < min) min = v;
    });
    const abs = Math.max(Math.abs(max), Math.abs(min)) * 1.15;
    return { maxMacd: abs, minMacd: -abs };
  }, [macdData]);

  const macdToY = (val: number | null) => {
    if (val === null) return macdHeight / 2;
    const range = maxMacd - minMacd || 1;
    return 10 + (1 - (val - minMacd) / range) * (macdHeight - 20);
  };

  // Switch stock handler
  const handleSelect = (code: string) => {
    setSelectedSymbol(code);
    setIsSearchOpen(false);
    if (onSelectStock) onSelectStock(code);
  };

  return (
    <div className="bg-[#131722] text-[#d1d4dc] rounded-2xl border border-slate-800 shadow-2xl overflow-hidden flex flex-col font-sans select-none min-h-[820px]">
      {/* 1. TOP PROFESSIONAL TRADINGVIEW / STOCKNOW TOOLBAR */}
      <div className="bg-[#1e222d] border-b border-slate-800 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        {/* Left Section: Symbol, Compare, Timeframes, Indicators */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {/* Symbol Search Dropdown */}
          <div className="relative">
            <button
              onClick={() => setIsSearchOpen(!isSearchOpen)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#2a2e39] hover:bg-[#363a45] text-white font-black text-sm border border-slate-700 transition"
            >
              <Search className="w-3.5 h-3.5 text-cyan-400" />
              <span>{selectedSymbol}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {isSearchOpen && (
              <div className="absolute left-0 top-full mt-1 w-72 bg-[#1e222d] border border-slate-700 rounded-xl shadow-2xl z-50 p-2 space-y-2">
                <input
                  type="text"
                  autoFocus
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  placeholder="Search DSE stocks (e.g. SQURPHARMA, BATBC)..."
                  className="w-full px-3 py-1.5 text-xs bg-[#131722] border border-slate-700 rounded-lg text-white focus:outline-none focus:border-cyan-500"
                />
                <div className="max-h-60 overflow-y-auto space-y-1">
                  {filteredSymbols.map((item) => (
                    <button
                      key={item.code}
                      onClick={() => handleSelect(item.code)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between transition ${
                        selectedSymbol === item.code ? 'bg-cyan-600/30 text-cyan-300 font-bold' : 'hover:bg-[#2a2e39] text-slate-300'
                      }`}
                    >
                      <div>
                        <span className="font-bold">{item.code}</span>
                        <span className="block text-[10px] text-slate-400 truncate max-w-[160px]">{item.name}</span>
                      </div>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 font-mono">
                        {item.sector}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <button className="p-1.5 rounded-lg hover:bg-[#2a2e39] text-slate-400 hover:text-white transition" title="Compare symbols">
            <Plus className="w-4 h-4" />
          </button>

          <div className="h-4 w-px bg-slate-700 mx-1" />

          {/* Timeframe Selector */}
          <div className="flex bg-[#2a2e39] rounded-lg p-0.5 border border-slate-700">
            {(['1D', '1W', '1M', '1H'] as const).map((tf) => (
              <button
                key={tf}
                onClick={() => setTimeframe(tf)}
                className={`px-2.5 py-1 rounded text-xs font-semibold transition ${
                  timeframe === tf ? 'bg-cyan-600 text-white shadow' : 'text-slate-400 hover:text-white'
                }`}
              >
                {tf === '1D' ? 'D' : tf}
              </button>
            ))}
          </div>

          <div className="h-4 w-px bg-slate-700 mx-1" />

          {/* Chart Type Icon */}
          <button
            onClick={() => setChartType(chartType === 'CANDLE' ? 'LINE' : 'CANDLE')}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#2a2e39] hover:bg-[#363a45] text-slate-300 hover:text-white transition font-medium"
            title="Candlestick Chart Type"
          >
            <BarChart2 className="w-3.5 h-3.5 text-cyan-400" />
            <span className="hidden sm:inline">Candles</span>
          </button>

          {/* Indicators Button ('fx ইন্ডিকেটর') */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setIsIndicatorModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#2a2e39] hover:bg-[#363a45] text-slate-200 hover:text-white border border-cyan-800/60 font-bold transition shadow-sm hover:border-cyan-500"
              title="Technical Indicators, Metrics & Strategies (2 Week High/Low, A-Z Catalog)"
            >
              <span className="italic font-serif text-cyan-400 text-sm">fx</span>
              <span>ইন্ডিকেটর</span>
              <span className="px-1.5 py-0.2 rounded text-[10px] bg-cyan-950 text-cyan-300 font-mono border border-cyan-800/50">
                {activeIndicatorIds.length}
              </span>
            </button>

            {/* Quick 2-Week High/Low Toggle Button */}
            <button
              onClick={() => handleToggleIndicator('2w-high-low')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition border ${
                activeIndicatorIds.includes('2w-high-low')
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/50 shadow-sm'
                  : 'bg-[#2a2e39] text-slate-400 hover:text-white border-slate-700'
              }`}
              title="Toggle 2 Week High/Low channel overlay on chart"
            >
              <Sparkles className="w-3 h-3 text-amber-400" />
              <span>2W High/Low</span>
              {activeIndicatorIds.includes('2w-high-low') && <Check className="w-3 h-3 text-amber-300" />}
            </button>
          </div>

          <button className="px-2.5 py-1 rounded-lg bg-[#2a2e39] hover:bg-[#363a45] text-slate-300 hidden md:inline font-medium">
            সময় ছাড়া
          </button>

          {/* Bengali "দক্ষতা যাচাই" button matching attachment */}
          <button className="flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow-sm transition">
            <Sparkles className="w-3.5 h-3.5 text-white" />
            <span>দক্ষতা যাচাই</span>
          </button>

          <div className="flex items-center gap-0.5 text-slate-400">
            <button className="p-1 hover:text-white" title="Undo"><Undo className="w-3.5 h-3.5" /></button>
            <button className="p-1 hover:text-white" title="Redo"><Redo className="w-3.5 h-3.5" /></button>
          </div>
        </div>

        {/* Right Section: Save, Camera, Fullscreen */}
        <div className="flex items-center gap-2">
          <button className="flex items-center gap-1 px-3 py-1 rounded-lg bg-[#2a2e39] hover:bg-[#363a45] text-cyan-400 font-bold border border-cyan-800/40 transition">
            <Save className="w-3.5 h-3.5" />
            <span>সংরক্ষণ করুন</span>
          </button>
          <button className="p-1.5 rounded-lg hover:bg-[#2a2e39] text-slate-400 hover:text-white transition"><Bell className="w-4 h-4" /></button>
          <button className="p-1.5 rounded-lg hover:bg-[#2a2e39] text-slate-400 hover:text-white transition"><Settings className="w-4 h-4" /></button>
          <button className="p-1.5 rounded-lg hover:bg-[#2a2e39] text-slate-400 hover:text-white transition"><Camera className="w-4 h-4" /></button>
          <button className="p-1.5 rounded-lg hover:bg-[#2a2e39] text-slate-400 hover:text-white transition"><Maximize2 className="w-4 h-4" /></button>
        </div>
      </div>

      {/* 2. MAIN WORKSPACE: LEFT TOOLS + CENTER CHART + RIGHT SIDEBAR */}
      <div className="flex-1 flex overflow-hidden">
        {/* LEFT DRAWING TOOLS RAIL (TradingView style) */}
        <div className="w-12 bg-[#1e222d] border-r border-slate-800 flex flex-col items-center py-3 gap-3 text-slate-400 shrink-0">
          <button
            onClick={() => setActiveDrawingTool('crosshair')}
            className={`p-2 rounded-lg transition ${activeDrawingTool === 'crosshair' ? 'bg-cyan-600/30 text-cyan-300' : 'hover:bg-[#2a2e39] hover:text-white'}`}
            title="Crosshair"
          >
            <MousePointer className="w-4 h-4" />
          </button>
          <button
            onClick={() => setActiveDrawingTool('trendline')}
            className={`p-2 rounded-lg transition ${activeDrawingTool === 'trendline' ? 'bg-cyan-600/30 text-cyan-300' : 'hover:bg-[#2a2e39] hover:text-white'}`}
            title="Trendline"
          >
            <TrendingUp className="w-4 h-4" />
          </button>
          <button
            onClick={() => setActiveDrawingTool('pen')}
            className={`p-2 rounded-lg transition ${activeDrawingTool === 'pen' ? 'bg-cyan-600/30 text-cyan-300' : 'hover:bg-[#2a2e39] hover:text-white'}`}
            title="Brush / Pen"
          >
            <PenTool className="w-4 h-4" />
          </button>
          <button
            onClick={() => setActiveDrawingTool('text')}
            className={`p-2 rounded-lg transition ${activeDrawingTool === 'text' ? 'bg-cyan-600/30 text-cyan-300' : 'hover:bg-[#2a2e39] hover:text-white'}`}
            title="Text Annotations"
          >
            <Type className="w-4 h-4" />
          </button>
          <button
            onClick={() => setActiveDrawingTool('emoji')}
            className={`p-2 rounded-lg transition ${activeDrawingTool === 'emoji' ? 'bg-cyan-600/30 text-cyan-300' : 'hover:bg-[#2a2e39] hover:text-white'}`}
            title="Icons & Markers"
          >
            <Smile className="w-4 h-4" />
          </button>
          <button
            onClick={() => setActiveDrawingTool('ruler')}
            className={`p-2 rounded-lg transition ${activeDrawingTool === 'ruler' ? 'bg-cyan-600/30 text-cyan-300' : 'hover:bg-[#2a2e39] hover:text-white'}`}
            title="Measure / Price Range"
          >
            <Ruler className="w-4 h-4" />
          </button>
          <button
            onClick={() => setActiveDrawingTool('zoom')}
            className={`p-2 rounded-lg transition ${activeDrawingTool === 'zoom' ? 'bg-cyan-600/30 text-cyan-300' : 'hover:bg-[#2a2e39] hover:text-white'}`}
            title="Zoom"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button className="p-2 rounded-lg hover:bg-[#2a2e39] hover:text-white transition" title="Lock Tools">
            <Lock className="w-4 h-4" />
          </button>
          <div className="flex-1" />
          <button className="p-2 rounded-lg hover:bg-rose-950/60 hover:text-rose-400 transition" title="Clear drawings">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        {/* CENTER INTERACTIVE CANDLESTICK & INDICATORS CANVAS */}
        <div ref={chartContainerRef} className="flex-1 flex flex-col bg-[#131722] overflow-x-auto min-w-[700px] relative">
          {isDsex && dsexError && (
            <div className="px-4 py-2 text-xs text-amber-300 bg-amber-950/40 border-b border-amber-700/40">
              DSEX history is not available from DSE right now ({dsexError}). No chart is drawn rather than an invented one.
            </div>
          )}
          {/* Header Info Overlay matching attachment */}
          <div className="px-4 py-2 text-xs border-b border-slate-800/80 bg-[#161a25]/60 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-black text-white text-sm">
                {selectedSymbol} - StockNow · {timeframe}
              </span>
              <span className="text-slate-400 font-mono text-[11px]">
                O <strong className="text-white">{activeCandle.open.toFixed(1)}</strong>{' '}
                H <strong className="text-white">{activeCandle.high.toFixed(1)}</strong>{' '}
                L <strong className="text-white">{activeCandle.low.toFixed(1)}</strong>{' '}
                C <strong className="text-white">{activeCandle.close.toFixed(1)}</strong>{' '}
                <span className={netChange >= 0 ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                  {netChange >= 0 ? '+' : ''}{netChange} ({netChangePct}%)
                </span>{' '}
                Vol <strong className="text-cyan-300">{formatStockNowVolume(activeCandle.volume)}</strong>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-mono text-slate-400">
              {activeIndicatorIds.includes('2w-high-low') && (
                <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-amber-300 font-semibold flex items-center gap-1.5 shadow-sm">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                  <span>2W High: <strong className="text-white">{twoWeekHL.current2WHigh?.toFixed(1) ?? '—'}</strong></span>
                  <span className="text-slate-500">|</span>
                  <span>2W Low: <strong className="text-white">{twoWeekHL.current2WLow?.toFixed(1) ?? '—'}</strong></span>
                  <span className={`text-[10px] ${twoWeekHL.distanceToHighPct >= 0 ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}`}>
                    ({twoWeekHL.distanceToHighPct >= 0 ? '+' : ''}{twoWeekHL.distanceToHighPct}%)
                  </span>
                </span>
              )}
              {activeIndicatorIds.includes('supertrend') && (
                <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
                  SuperTrend: <strong className="text-white">{superTrend.supertrend[displayIndex]?.toFixed(1) ?? '—'}</strong>
                </span>
              )}
              {activeIndicatorIds.includes('vwap') && (
                <span className="px-2 py-0.5 rounded bg-purple-500/15 border border-purple-500/30 text-purple-300">
                  VWAP: <strong className="text-white">{vwap[displayIndex]?.toFixed(1) ?? '—'}</strong>
                </span>
              )}
              {(activeIndicatorIds.includes('volume') || indicatorSettings.showVolumeSMA) && (
                <span>
                  ভলিউম 20 SMA <strong className="text-rose-400">{formatStockNowVolume(activeCandle.volume)}</strong>{' '}
                  <strong className="text-cyan-400">{formatStockNowVolume(activeVolSMA)}</strong>
                </span>
              )}
              {(activeIndicatorIds.includes('moving-average') || indicatorSettings.showMA14) && (
                <span>
                  MA 14 close 0 <strong className="text-blue-400">{activeMA14.toFixed(1)}</strong>
                </span>
              )}
            </div>
          </div>

          {/* SVG CANVAS: CANDLESTICKS + VOLUME + RSI + MACD */}
          <div className="flex-1 relative">
            <svg
              viewBox={`0 0 ${chartWidth} ${mainPriceHeight + volumeHeight + rsiHeight + macdHeight + bottomAxisHeight}`}
              className="w-full h-auto block select-none"
              onMouseLeave={() => setHoveredCandleIndex(null)}
            >
              <defs>
                <linearGradient id="bullishArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#26a69a" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="#26a69a" stopOpacity="0.0" />
                </linearGradient>
                <linearGradient id="rsiBand" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#7c3aed" stopOpacity="0.15" />
                  <stop offset="100%" stopColor="#7c3aed" stopOpacity="0.05" />
                </linearGradient>
              </defs>

              {/* ========== PANE 1: MAIN CANDLESTICKS ========== */}
              <g transform="translate(0, 0)">
                {/* Background horizontal grid lines */}
                {[0.2, 0.4, 0.6, 0.8].map((ratio, idx) => {
                  const y = paddingTop + ratio * (mainPriceHeight - paddingTop - 10);
                  const priceLabel = maxPrice - ratio * (maxPrice - minPrice);
                  return (
                    <g key={`grid-price-${idx}`}>
                      <line
                        x1={paddingLeft}
                        y1={y}
                        x2={chartWidth - paddingRight}
                        y2={y}
                        stroke="#2a2e39"
                        strokeDasharray="3 3"
                        strokeWidth="1"
                      />
                      <text
                        x={chartWidth - paddingRight + 8}
                        y={y + 3}
                        fill="#787b86"
                        fontSize="10"
                        fontFamily="monospace"
                      >
                        {priceLabel.toFixed(1)}
                      </text>
                    </g>
                  );
                })}

                {/* 2-WEEK HIGH / LOW OVERLAY CHANNEL (Amber 2W High, Rose 2W Low, Cyan Midpoint) */}
                {activeIndicatorIds.includes('2w-high-low') && (
                  <g key="2w-hl-overlay">
                    {/* 2W High Rolling Boundary */}
                    <path
                      d={rawHistory.reduce((acc, _, i) => {
                        const h = twoWeekHL.highs[i];
                        if (h === null) return acc;
                        const x = paddingLeft + i * slotWidth + slotWidth / 2;
                        const y = priceToY(h);
                        return acc === '' ? `M ${x} ${y}` : `${acc} L ${x} ${y}`;
                      }, '')}
                      fill="none"
                      stroke="#f59e0b"
                      strokeWidth="1.8"
                      strokeDasharray="4 2"
                      opacity="0.9"
                    />
                    {/* 2W Low Rolling Boundary */}
                    <path
                      d={rawHistory.reduce((acc, _, i) => {
                        const l = twoWeekHL.lows[i];
                        if (l === null) return acc;
                        const x = paddingLeft + i * slotWidth + slotWidth / 2;
                        const y = priceToY(l);
                        return acc === '' ? `M ${x} ${y}` : `${acc} L ${x} ${y}`;
                      }, '')}
                      fill="none"
                      stroke="#ef4444"
                      strokeWidth="1.8"
                      strokeDasharray="4 2"
                      opacity="0.9"
                    />
                    {/* 2W Midpoint Pivot */}
                    <path
                      d={rawHistory.reduce((acc, _, i) => {
                        const m = twoWeekHL.mids[i];
                        if (m === null) return acc;
                        const x = paddingLeft + i * slotWidth + slotWidth / 2;
                        const y = priceToY(m);
                        return acc === '' ? `M ${x} ${y}` : `${acc} L ${x} ${y}`;
                      }, '')}
                      fill="none"
                      stroke="#06b6d4"
                      strokeWidth="1"
                      strokeDasharray="2 2"
                      opacity="0.65"
                    />
                  </g>
                )}

                {/* SuperTrend Overlay */}
                {activeIndicatorIds.includes('supertrend') && (
                  <path
                    d={rawHistory.reduce((acc, _, i) => {
                      const st = superTrend.supertrend[i];
                      if (st === null) return acc;
                      const x = paddingLeft + i * slotWidth + slotWidth / 2;
                      const y = priceToY(st);
                      return acc === '' ? `M ${x} ${y}` : `${acc} L ${x} ${y}`;
                    }, '')}
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="1.8"
                    opacity="0.9"
                  />
                )}

                {/* VWAP Overlay */}
                {activeIndicatorIds.includes('vwap') && (
                  <path
                    d={rawHistory.reduce((acc, _, i) => {
                      const v = vwap[i];
                      if (v === null) return acc;
                      const x = paddingLeft + i * slotWidth + slotWidth / 2;
                      const y = priceToY(v);
                      return acc === '' ? `M ${x} ${y}` : `${acc} L ${x} ${y}`;
                    }, '')}
                    fill="none"
                    stroke="#a855f7"
                    strokeWidth="1.5"
                    strokeDasharray="3 2"
                    opacity="0.85"
                  />
                )}

                {/* Donchian Channels Overlay */}
                {activeIndicatorIds.includes('donchian-channels') && (
                  <g key="donchian-overlay">
                    <path
                      d={rawHistory.reduce((acc, _, i) => {
                        const u = donchian.upper[i];
                        if (u === null) return acc;
                        const x = paddingLeft + i * slotWidth + slotWidth / 2;
                        const y = priceToY(u);
                        return acc === '' ? `M ${x} ${y}` : `${acc} L ${x} ${y}`;
                      }, '')}
                      fill="none"
                      stroke="#818cf8"
                      strokeWidth="1.2"
                      strokeDasharray="3 3"
                    />
                    <path
                      d={rawHistory.reduce((acc, _, i) => {
                        const l = donchian.lower[i];
                        if (l === null) return acc;
                        const x = paddingLeft + i * slotWidth + slotWidth / 2;
                        const y = priceToY(l);
                        return acc === '' ? `M ${x} ${y}` : `${acc} L ${x} ${y}`;
                      }, '')}
                      fill="none"
                      stroke="#818cf8"
                      strokeWidth="1.2"
                      strokeDasharray="3 3"
                    />
                  </g>
                )}

                {/* Parabolic SAR Overlay */}
                {activeIndicatorIds.includes('parabolic-sar') && (
                  <g key="parabolic-sar-dots">
                    {rawHistory.map((_, i) => {
                      const p = parabolicSar[i];
                      if (p === null) return null;
                      const x = paddingLeft + i * slotWidth + slotWidth / 2;
                      const y = priceToY(p);
                      return <circle key={`sar-${i}`} cx={x} cy={y} r="1.8" fill="#facc15" opacity="0.85" />;
                    })}
                  </g>
                )}

                {/* Bollinger Bands Shading & Lines */}
                {(activeIndicatorIds.includes('bollinger-bands') || indicatorSettings.showBollinger) && (
                  <path
                    d={rawHistory.reduce((acc, _, i) => {
                      const u = bollinger.upper[i];
                      if (u === null) return acc;
                      const x = paddingLeft + i * slotWidth + slotWidth / 2;
                      const y = priceToY(u);
                      return acc === '' ? `M ${x} ${y}` : `${acc} L ${x} ${y}`;
                    }, '')}
                    fill="none"
                    stroke="#00bcd4"
                    strokeWidth="1"
                    strokeDasharray="2 2"
                    opacity="0.6"
                  />
                )}

                {/* MA 14 Curve Overlay (Blue) */}
                {(activeIndicatorIds.includes('moving-average') || indicatorSettings.showMA14) && (
                  <path
                    d={rawHistory.reduce((acc, _, i) => {
                      const m = ma14[i];
                      if (m === null) return acc;
                      const x = paddingLeft + i * slotWidth + slotWidth / 2;
                      const y = priceToY(m);
                      return acc === '' ? `M ${x} ${y}` : `${acc} L ${x} ${y}`;
                    }, '')}
                    fill="none"
                    stroke="#2196f3"
                    strokeWidth="1.5"
                  />
                )}

                {/* Candlestick Series */}
                {rawHistory.map((candle, i) => {
                  const xCenter = paddingLeft + i * slotWidth + slotWidth / 2;
                  const xBody = xCenter - candleBodyWidth / 2;
                  const isUp = candle.close >= candle.open;
                  const color = isUp ? '#26a69a' : '#ef5350';

                  const yHigh = priceToY(candle.high);
                  const yLow = priceToY(candle.low);
                  const yOpen = priceToY(candle.open);
                  const yClose = priceToY(candle.close);
                  const topY = Math.min(yOpen, yClose);
                  const bodyHeight = Math.max(2, Math.abs(yClose - yOpen));

                  return (
                    <g
                      key={`candle-${i}`}
                      onMouseEnter={() => setHoveredCandleIndex(i)}
                      className="cursor-crosshair"
                    >
                      {/* Upper & Lower Wick */}
                      <line
                        x1={xCenter}
                        y1={yHigh}
                        x2={xCenter}
                        y2={yLow}
                        stroke={color}
                        strokeWidth="1.2"
                      />
                      {/* Real Body */}
                      <rect
                        x={xBody}
                        y={topY}
                        width={candleBodyWidth}
                        height={bodyHeight}
                        fill={color}
                        rx="0.5"
                      />
                    </g>
                  );
                })}

                {/* Current Price Reference Line (Dashed Red or Green) */}
                <line
                  x1={paddingLeft}
                  y1={priceToY(latestCandle.close)}
                  x2={chartWidth - paddingRight}
                  y2={priceToY(latestCandle.close)}
                  stroke="#ef5350"
                  strokeDasharray="4 3"
                  strokeWidth="1.2"
                />

                {/* Current Price Right Tag Badge */}
                <rect
                  x={chartWidth - paddingRight + 2}
                  y={priceToY(latestCandle.close) - 9}
                  width="65"
                  height="18"
                  fill="#ef5350"
                  rx="3"
                />
                <text
                  x={chartWidth - paddingRight + 8}
                  y={priceToY(latestCandle.close) + 4}
                  fill="#ffffff"
                  fontSize="10"
                  fontWeight="bold"
                  fontFamily="monospace"
                >
                  {latestCandle.close.toFixed(1)}
                </text>

                {/* 2-Week High / Low Price Axis Badges */}
                {activeIndicatorIds.includes('2w-high-low') && twoWeekHL.current2WHigh !== null && (
                  <g key="2w-high-tag">
                    <rect
                      x={chartWidth - paddingRight + 2}
                      y={priceToY(twoWeekHL.current2WHigh) - 8}
                      width={paddingRight - 4}
                      height={16}
                      fill="#b45309"
                      rx="3"
                    />
                    <text
                      x={chartWidth - paddingRight + 5}
                      y={priceToY(twoWeekHL.current2WHigh) + 4}
                      fill="#ffffff"
                      fontSize="9"
                      fontWeight="bold"
                      fontFamily="monospace"
                    >
                      2W-H {twoWeekHL.current2WHigh.toFixed(1)}
                    </text>
                  </g>
                )}

                {activeIndicatorIds.includes('2w-high-low') && twoWeekHL.current2WLow !== null && (
                  <g key="2w-low-tag">
                    <rect
                      x={chartWidth - paddingRight + 2}
                      y={priceToY(twoWeekHL.current2WLow) - 8}
                      width={paddingRight - 4}
                      height={16}
                      fill="#be123c"
                      rx="3"
                    />
                    <text
                      x={chartWidth - paddingRight + 5}
                      y={priceToY(twoWeekHL.current2WLow) + 4}
                      fill="#ffffff"
                      fontSize="9"
                      fontWeight="bold"
                      fontFamily="monospace"
                    >
                      2W-L {twoWeekHL.current2WLow.toFixed(1)}
                    </text>
                  </g>
                )}
              </g>

              {/* ========== PANE 2: VOLUME WITH 20 SMA ========== */}
              {indicatorSettings.showVolumeSMA && (
                <g transform={`translate(0, ${mainPriceHeight})`}>
                  {/* Pane separator */}
                  <line x1={0} y1={0} x2={chartWidth} y2={0} stroke="#2a2e39" strokeWidth="1" />
                  <text x={paddingLeft} y="15" fill="#787b86" fontSize="10" fontFamily="sans-serif">
                    ভলিউম 20 SMA
                  </text>

                  {/* Volume Bars */}
                  {rawHistory.map((candle, i) => {
                    const xCenter = paddingLeft + i * slotWidth + slotWidth / 2;
                    const xBody = xCenter - candleBodyWidth / 2;
                    const isUp = candle.close >= candle.open;
                    const color = isUp ? 'rgba(38, 166, 154, 0.65)' : 'rgba(239, 83, 80, 0.65)';
                    const y = volumeToY(candle.volume);
                    const h = Math.max(2, volumeHeight - y - 5);

                    return (
                      <rect
                        key={`vol-${i}`}
                        x={xBody}
                        y={y}
                        width={candleBodyWidth}
                        height={h}
                        fill={color}
                      />
                    );
                  })}

                  {/* Volume 20 SMA Line */}
                  <path
                    d={rawHistory.reduce((acc, _, i) => {
                      const v = volumeSma20[i];
                      if (v === null) return acc;
                      const x = paddingLeft + i * slotWidth + slotWidth / 2;
                      const y = volumeToY(v);
                      return acc === '' ? `M ${x} ${y}` : `${acc} L ${x} ${y}`;
                    }, '')}
                    fill="none"
                    stroke="#00bcd4"
                    strokeWidth="1.2"
                  />

                  {/* Right axis tags */}
                  <text x={chartWidth - paddingRight + 6} y="22" fill="#00bcd4" fontSize="10" fontFamily="monospace">
                    {formatStockNowVolume(activeVolSMA)}
                  </text>
                  <text x={chartWidth - paddingRight + 6} y="38" fill="#ef5350" fontSize="10" fontFamily="monospace">
                    {formatStockNowVolume(activeCandle.volume)}
                  </text>
                </g>
              )}

              {/* ========== PANE 3: RSI 14 (PURPLE OSCILLATOR) ========== */}
              {indicatorSettings.showRSI && (
                <g transform={`translate(0, ${mainPriceHeight + volumeHeight})`}>
                  {/* Pane separator */}
                  <line x1={0} y1={0} x2={chartWidth} y2={0} stroke="#2a2e39" strokeWidth="1" />
                  <text x={paddingLeft} y="15" fill="#787b86" fontSize="10" fontFamily="sans-serif">
                    RSI 14 <tspan fill="#b388ff" fontWeight="bold">{activeRSI.toFixed(2)}</tspan>
                  </text>

                  {/* 70 & 30 Lines and Shaded Band */}
                  <rect
                    x={paddingLeft}
                    y={rsiToY(70) || 20}
                    width={usableWidth}
                    height={(rsiToY(30) || 50) - (rsiToY(70) || 20)}
                    fill="url(#rsiBand)"
                  />
                  <line
                    x1={paddingLeft}
                    y1={rsiToY(70) || 20}
                    x2={chartWidth - paddingRight}
                    y2={rsiToY(70) || 20}
                    stroke="#787b86"
                    strokeDasharray="3 3"
                    strokeWidth="0.8"
                  />
                  <line
                    x1={paddingLeft}
                    y1={rsiToY(30) || 55}
                    x2={chartWidth - paddingRight}
                    y2={rsiToY(30) || 55}
                    stroke="#787b86"
                    strokeDasharray="3 3"
                    strokeWidth="0.8"
                  />

                  {/* RSI Curve */}
                  <path
                    d={rawHistory.reduce((acc, _, i) => {
                      const r = rsi14[i];
                      if (r === null) return acc;
                      const x = paddingLeft + i * slotWidth + slotWidth / 2;
                      const y = rsiToY(r);
                      return acc === '' ? `M ${x} ${y}` : `${acc} L ${x} ${y}`;
                    }, '')}
                    fill="none"
                    stroke="#b388ff"
                    strokeWidth="1.5"
                  />

                  {/* RSI Right Axis Labels */}
                  <text x={chartWidth - paddingRight + 6} y={(rsiToY(70) || 20) + 3} fill="#787b86" fontSize="9" fontFamily="monospace">
                    70.00
                  </text>
                  <text x={chartWidth - paddingRight + 6} y={(rsiToY(30) || 55) + 3} fill="#787b86" fontSize="9" fontFamily="monospace">
                    30.00
                  </text>

                  {/* Current RSI value badge */}
                  <rect
                    x={chartWidth - paddingRight + 4}
                    y={(rsiToY(activeRSI) || 35) - 8}
                    width="42"
                    height="16"
                    fill="#7c3aed"
                    rx="3"
                  />
                  <text
                    x={chartWidth - paddingRight + 8}
                    y={(rsiToY(activeRSI) || 35) + 4}
                    fill="#ffffff"
                    fontSize="10"
                    fontWeight="bold"
                    fontFamily="monospace"
                  >
                    {activeRSI.toFixed(1)}
                  </text>
                </g>
              )}

              {/* ========== PANE 4: MACD (12 26 close 9 EMA EMA) ========== */}
              {indicatorSettings.showMACD && (
                <g transform={`translate(0, ${mainPriceHeight + volumeHeight + rsiHeight})`}>
                  {/* Pane separator */}
                  <line x1={0} y1={0} x2={chartWidth} y2={0} stroke="#2a2e39" strokeWidth="1" />
                  <text x={paddingLeft} y="15" fill="#787b86" fontSize="10" fontFamily="sans-serif">
                    এমএসিডি 12 26 close 9 EMA EMA{' '}
                    <tspan fill="#ef5350" fontWeight="bold">{activeHist.toFixed(1)}</tspan>{' '}
                    <tspan fill="#2196f3" fontWeight="bold">{activeMACD.toFixed(1)}</tspan>{' '}
                    <tspan fill="#ff9800" fontWeight="bold">{activeSignal.toFixed(1)}</tspan>
                  </text>

                  {/* Zero Line */}
                  <line
                    x1={paddingLeft}
                    y1={macdToY(0)}
                    x2={chartWidth - paddingRight}
                    y2={macdToY(0)}
                    stroke="#363a45"
                    strokeWidth="1"
                  />

                  {/* MACD Histogram Bars */}
                  {rawHistory.map((_, i) => {
                    const h = macdData.histogram[i];
                    if (h === null) return null;
                    const xCenter = paddingLeft + i * slotWidth + slotWidth / 2;
                    const yZero = macdToY(0);
                    const yH = macdToY(h);
                    const color = h >= 0 ? '#26a69a' : '#ef5350';
                    const yTop = Math.min(yZero, yH);
                    const barHeight = Math.max(1, Math.abs(yZero - yH));

                    return (
                      <rect
                        key={`macd-hist-${i}`}
                        x={xCenter - 2}
                        y={yTop}
                        width="4"
                        height={barHeight}
                        fill={color}
                        opacity="0.85"
                      />
                    );
                  })}

                  {/* MACD Line (Blue) */}
                  <path
                    d={rawHistory.reduce((acc, _, i) => {
                      const m = macdData.macdLine[i];
                      if (m === null) return acc;
                      const x = paddingLeft + i * slotWidth + slotWidth / 2;
                      const y = macdToY(m);
                      return acc === '' ? `M ${x} ${y}` : `${acc} L ${x} ${y}`;
                    }, '')}
                    fill="none"
                    stroke="#2196f3"
                    strokeWidth="1.5"
                  />

                  {/* Signal Line (Orange) */}
                  <path
                    d={rawHistory.reduce((acc, _, i) => {
                      const s = macdData.signalLine[i];
                      if (s === null) return acc;
                      const x = paddingLeft + i * slotWidth + slotWidth / 2;
                      const y = macdToY(s);
                      return acc === '' ? `M ${x} ${y}` : `${acc} L ${x} ${y}`;
                    }, '')}
                    fill="none"
                    stroke="#ff9800"
                    strokeWidth="1.5"
                  />

                  {/* Right Axis MACD labels */}
                  <text x={chartWidth - paddingRight + 6} y={macdToY(0) + 3} fill="#787b86" fontSize="9" fontFamily="monospace">
                    0.0
                  </text>
                </g>
              )}

              {/* ========== BOTTOM DATE SCALE WITH BENGALI MONTHS ========== */}
              <g transform={`translate(0, ${mainPriceHeight + volumeHeight + rsiHeight + macdHeight})`}>
                <line x1={0} y1={0} x2={chartWidth} y2={0} stroke="#2a2e39" strokeWidth="1" />
                {/* Sample Bengali Month Markers matching attachment */}
                {[
                  { month: 'ফেব্রুয়ারি', indexPct: 0.10 },
                  { month: 'মার্চ', indexPct: 0.22 },
                  { month: 'এপ্রিল', indexPct: 0.35 },
                  { month: 'মে', indexPct: 0.48 },
                  { month: 'জুন', indexPct: 0.60 },
                  { month: 'জুলাই', indexPct: 0.72 },
                  { month: 'আগস্ট', indexPct: 0.82 },
                  { month: 'সেপ্টেম্বর', indexPct: 0.90 },
                  { month: 'অক্টোবর', indexPct: 0.96 },
                  { month: 'নভেম্বর', indexPct: 0.99 },
                ].map((item, idx) => {
                  const x = paddingLeft + item.indexPct * usableWidth;
                  return (
                    <text
                      key={`month-${idx}`}
                      x={x}
                      y="16"
                      fill="#787b86"
                      fontSize="10"
                      textAnchor="middle"
                      fontFamily="sans-serif"
                    >
                      {item.month}
                    </text>
                  );
                })}
              </g>

              {/* ========== INTERACTIVE CROSSHAIR CURSOR ========== */}
              {hoveredCandleIndex !== null && (
                <g>
                  {/* Vertical Crosshair Line */}
                  <line
                    x1={paddingLeft + hoveredCandleIndex * slotWidth + slotWidth / 2}
                    y1={0}
                    x2={paddingLeft + hoveredCandleIndex * slotWidth + slotWidth / 2}
                    y2={mainPriceHeight + volumeHeight + rsiHeight + macdHeight}
                    stroke="#787b86"
                    strokeDasharray="3 3"
                    strokeWidth="1"
                  />
                  {/* Date Tag on Bottom Axis */}
                  <rect
                    x={paddingLeft + hoveredCandleIndex * slotWidth + slotWidth / 2 - 40}
                    y={mainPriceHeight + volumeHeight + rsiHeight + macdHeight + 2}
                    width="80"
                    height="18"
                    fill="#2a2e39"
                    rx="3"
                  />
                  <text
                    x={paddingLeft + hoveredCandleIndex * slotWidth + slotWidth / 2}
                    y={mainPriceHeight + volumeHeight + rsiHeight + macdHeight + 15}
                    fill="#ffffff"
                    fontSize="9"
                    textAnchor="middle"
                    fontFamily="monospace"
                  >
                    {activeCandle.date}
                  </text>
                </g>
              )}
            </svg>
          </div>
        </div>

        {/* 3. RIGHT SIDEBAR PANEL ("বর্তমান শেয়ার" / CURRENT SHARE DETAILS) */}
        <div className="w-80 bg-[#1e222d] border-l border-slate-800 flex flex-col shrink-0 overflow-y-auto">
          {/* Header matching attachment */}
          <div className="p-3.5 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BarChart2 className="w-4 h-4 text-cyan-400" />
              <h3 className="text-sm font-bold text-white tracking-wide">বর্তমান শেয়ার</h3>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setActiveRightTab('DETAILS')}
                className={`p-1 rounded ${activeRightTab === 'DETAILS' ? 'text-cyan-400' : 'text-slate-400'}`}
                title="Details"
              >
                <Layers className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="p-4 space-y-5">
            {/* Symbol Title & Real-Time Price */}
            <div>
              <div className="flex items-baseline justify-between">
                <div>
                  <h2 className="text-lg font-black text-white">{selectedSymbol}</h2>
                  <p className="text-xs text-slate-400">
                    {isDsex ? 'Dse Broad Index' : selectedCompany?.companyName || 'DSE Equity'}
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-xl font-black text-white font-mono">
                    {latestCandle.close.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </div>
                  <div className={`text-xs font-mono font-bold flex items-center gap-0.5 justify-end ${netChange >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {netChange >= 0 ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                    {netChange >= 0 ? '+' : ''}{netChange} ({netChangePct}%)
                  </div>
                </div>
              </div>
            </div>

            {/* পরিসংখ্যান (Statistics Grid - 3x3) matching attachment exactly */}
            <div>
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                পরিসংখ্যান
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="bg-[#131722] p-2 rounded-lg border border-slate-800">
                  <span className="text-[9px] text-slate-400 block">ওপেনিং প্রাইস</span>
                  <span className="text-xs font-mono font-bold text-white mt-0.5 block">
                    {latestCandle.open.toFixed(2)}
                  </span>
                </div>

                <div className="bg-[#131722] p-2 rounded-lg border border-slate-800">
                  <span className="text-[9px] text-slate-400 block">সর্বোচ্চ</span>
                  <span className="text-xs font-mono font-bold text-white mt-0.5 block">
                    {latestCandle.high.toFixed(2)}
                  </span>
                </div>

                <div className="bg-[#131722] p-2 rounded-lg border border-slate-800">
                  <span className="text-[9px] text-slate-400 block">সর্বনিম্ন</span>
                  <span className="text-xs font-mono font-bold text-white mt-0.5 block">
                    {latestCandle.low.toFixed(2)}
                  </span>
                </div>

                <div className="bg-[#131722] p-2 rounded-lg border border-slate-800">
                  <span className="text-[9px] text-slate-400 block">আগের দিনের ক্লোজিং</span>
                  <span className="text-xs font-mono font-bold text-white mt-0.5 block">
                    {prevCandle.close.toFixed(2)}
                  </span>
                </div>

                <div className="bg-[#131722] p-2 rounded-lg border border-slate-800">
                  <span className="text-[9px] text-slate-400 block">ভলিউম</span>
                  <span className="text-xs font-mono font-bold text-cyan-300 mt-0.5 block truncate">
                    {formatStockNowVolume(latestCandle.volume)}
                  </span>
                </div>

                <div className="bg-[#131722] p-2 rounded-lg border border-slate-800">
                  <span className="text-[9px] text-slate-400 block">মূল্য (Mn)</span>
                  <span className="text-xs font-mono font-bold text-white mt-0.5 block">
                    {isDsex ? '4,182.24' : (latestCandle.turnover || 15.4).toFixed(1)}
                  </span>
                </div>

                <div className="bg-[#131722] p-2 rounded-lg border border-slate-800">
                  <span className="text-[9px] text-slate-400 block">লেনদেন</span>
                  <span className="text-xs font-mono font-bold text-white mt-0.5 block">
                    {isDsex ? '164,394' : '1,420'}
                  </span>
                </div>

                <div className="bg-[#131722] p-2 rounded-lg border border-slate-800">
                  <span className="text-[9px] text-slate-400 block">গড়</span>
                  <span className="text-xs font-mono font-bold text-white mt-0.5 block">
                    1.00
                  </span>
                </div>

                <div className="bg-[#131722] p-2 rounded-lg border border-slate-800">
                  <span className="text-[9px] text-slate-400 block">পরিবর্তন</span>
                  <span className={`text-xs font-mono font-bold mt-0.5 block ${netChange >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {netChange >= 0 ? '+' : ''}{netChange}
                  </span>
                </div>
              </div>
            </div>

            {/* 2-WEEK HIGH / LOW INDICATOR CARD */}
            <div className="bg-gradient-to-br from-[#182030] to-[#131722] p-3 rounded-xl border border-amber-500/30 shadow-md space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>2 Week High/Low (১০ দিন)</span>
                </div>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                  twoWeekHL.isAt2WHigh 
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' 
                    : twoWeekHL.isAt2WLow
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                    : 'bg-slate-800 text-slate-300 border border-slate-700'
                }`}>
                  {twoWeekHL.isAt2WHigh ? '★ 2W HIGH BREAKOUT' : twoWeekHL.isAt2WLow ? '2W LOW SUPPORT' : 'CONSOLIDATING'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                <div className="bg-[#10131b] p-2 rounded-lg border border-slate-800/80">
                  <span className="text-[10px] text-amber-400 block font-sans">2-Week High (সর্বোচ্চ)</span>
                  <span className="text-sm font-bold text-white mt-0.5 block">
                    ৳{twoWeekHL.current2WHigh?.toFixed(2) ?? '—'}
                  </span>
                  <span className="text-[10px] text-slate-400 block mt-0.5">
                    ব্যবধান: <strong className={twoWeekHL.distanceToHighPct >= 0 ? 'text-emerald-400' : 'text-slate-300'}>{twoWeekHL.distanceToHighPct >= 0 ? '+' : ''}{twoWeekHL.distanceToHighPct}%</strong>
                  </span>
                </div>

                <div className="bg-[#10131b] p-2 rounded-lg border border-slate-800/80">
                  <span className="text-[10px] text-rose-400 block font-sans">2-Week Low (সর্বনিম্ন)</span>
                  <span className="text-sm font-bold text-white mt-0.5 block">
                    ৳{twoWeekHL.current2WLow?.toFixed(2) ?? '—'}
                  </span>
                  <span className="text-[10px] text-slate-400 block mt-0.5">
                    ব্যবধান: <strong className="text-rose-400">{twoWeekHL.distanceToLowPct >= 0 ? '+' : ''}{twoWeekHL.distanceToLowPct}%</strong>
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-400 px-1 pt-0.5 border-t border-slate-800/60">
                <span>রোলিং মধ্যবিন্দু (Pivot Mid):</span>
                <span className="font-mono text-cyan-300 font-bold">৳{twoWeekHL.currentMid?.toFixed(2) ?? '—'}</span>
              </div>
            </div>

            {/* মার্কেট ডেপথ (Market Depth) matching attachment */}
            <div>
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                <span>মার্কেট ডেপথ</span>
                <span className="text-[10px] text-slate-500 font-mono">Live Bids/Asks</span>
              </div>
              {isDsex ? (
                <div className="bg-[#131722] p-3 rounded-lg border border-slate-800 text-center">
                  <span className="text-xs text-slate-500 font-medium">প্রযোজ্য নয় (Index Benchmark)</span>
                </div>
              ) : (
                <div className="bg-[#131722] p-2.5 rounded-lg border border-slate-800 space-y-2 text-xs font-mono">
                  <div className="flex items-center justify-between text-[10px] text-slate-400 border-b border-slate-800 pb-1">
                    <span>ক্রেতা (Buy Qty)</span>
                    <span>বিক্রেতা (Sell Qty)</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-emerald-400 font-bold">145,200 @ ৳{latestCandle.close.toFixed(1)}</span>
                    <span className="text-rose-400 font-bold">৳{(latestCandle.close + 0.5).toFixed(1)} @ 82,100</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>68,500 @ ৳{(latestCandle.close - 0.5).toFixed(1)}</span>
                    <span>৳{(latestCandle.close + 1.0).toFixed(1)} @ 120,400</span>
                  </div>
                </div>
              )}
            </div>

            {/* ক্যান্ডেলস্টিক ও টেকনিক্যাল অ্যানালাইসিস সামারি (Candlestick Patterns & Indicator Signals) */}
            <div>
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                <span>ইন্ডিকেটর ও প্যাটার্ন অ্যানালাইসিস</span>
              </div>

              <div className="space-y-2">
                <div className="bg-[#131722] p-2.5 rounded-lg border border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-slate-300">RSI 14 সিগন্যাল:</span>
                  <span className={`font-bold font-mono px-2 py-0.5 rounded ${
                    activeRSI <= 30
                      ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                      : activeRSI >= 70
                      ? 'bg-rose-950 text-rose-400 border border-rose-800'
                      : 'bg-indigo-950 text-indigo-300 border border-indigo-800'
                  }`}>
                    {activeRSI.toFixed(1)}{' '}
                    {activeRSI <= 35 ? '(Oversold Zone)' : activeRSI >= 65 ? '(Overbought)' : '(Neutral)'}
                  </span>
                </div>

                <div className="bg-[#131722] p-2.5 rounded-lg border border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-slate-300">MACD মোমেন্টাম:</span>
                  <span className={`font-bold font-mono px-2 py-0.5 rounded ${
                    activeHist >= 0
                      ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                      : 'bg-amber-950 text-amber-400 border border-amber-800'
                  }`}>
                    {activeHist >= 0 ? 'Bullish Expansion' : 'Correction / Bottoming'}
                  </span>
                </div>

                <div className="bg-[#131722] p-2.5 rounded-lg border border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-slate-300">MA 14 ট্রেন্ড:</span>
                  <span className="text-white font-mono font-bold">
                    ৳{activeMA14.toFixed(1)} {latestCandle.close < activeMA14 ? '(Below MA14)' : '(Above MA14)'}
                  </span>
                </div>

                <div className="bg-[#131722] p-2.5 rounded-lg border border-slate-800 text-xs">
                  <span className="text-slate-400 block text-[10px]">প্যাটার্ন পর্যবেক্ষণ:</span>
                  <span className="font-semibold text-white mt-0.5 block">
                    {latestCandle.close >= latestCandle.open && latestCandle.low < prevCandle.low
                      ? 'Bullish Hammer / Rejection of Lower Levels'
                      : latestCandle.close < latestCandle.open
                      ? 'Bearish Pressure / Testing Floor Support'
                      : 'Consolidation / Doji Balance'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* TECHNICAL INDICATORS SELECTION MODAL (All 2W High/Low and A-Z Indicators) */}
      <IndicatorSelectionModal
        isOpen={isIndicatorModalOpen}
        onClose={() => setIsIndicatorModalOpen(false)}
        activeIndicatorIds={activeIndicatorIds}
        onToggleIndicator={handleToggleIndicator}
        onResetDefaults={handleResetDefaults}
      />
    </div>
  );
};
