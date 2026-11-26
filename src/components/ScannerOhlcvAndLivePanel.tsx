import React, { useState, useEffect, useMemo } from 'react';
import {
  Clock,
  TrendingUp,
  TrendingDown,
  Activity,
  Layers,
  ChevronDown,
  CheckCircle,
  AlertTriangle,
  ShieldAlert,
  ArrowUpRight,
  ArrowDownRight,
  Sparkles,
  BarChart2,
  Calendar,
  Minimize2,
  Maximize2,
  RefreshCw,
  Zap,
  Info,
} from 'lucide-react';
import { DseCompanyData, OHLCV } from '../types/dse.js';
import {
  generateMinuteTicks,
  generateMinuteAdvisory,
  generateClosingDossier,
  isDseMarketOpen,
  MinuteTick,
  MinuteAdvisory,
  ClosingDossier,
} from '../utils/marketSession.js';

interface ScannerOhlcvAndLivePanelProps {
  companies: DseCompanyData[];
  selectedCode: string;
  onSelectCode: (code: string) => void;
  onOpenAiAnalysis: (code: string) => void;
}

export const ScannerOhlcvAndLivePanel: React.FC<ScannerOhlcvAndLivePanelProps> = ({
  companies,
  selectedCode,
  onSelectCode,
  onOpenAiAnalysis,
}) => {
  const stock = companies.find((c) => c.tradingCode === selectedCode) || companies[0];

  // Market status detection & manual override toggle
  const initialSession = useMemo(() => isDseMarketOpen(), []);
  const [forceMarketMode, setForceMarketMode] = useState<'AUTO' | 'OPEN' | 'CLOSED'>('AUTO');
  const isMarketOpen =
    forceMarketMode === 'OPEN'
      ? true
      : forceMarketMode === 'CLOSED'
      ? false
      : initialSession.isOpen;

  // Timeframe for OHLCV Chart
  const [chartTimeframe, setChartTimeframe] = useState<'1M_INTRADAY' | '30D' | '60D' | 'ALL'>('1M_INTRADAY');
  const [activeTab, setActiveTab] = useState<'CHART' | 'MINUTE_TAPE' | 'CLOSING_INFO'>('CHART');
  const [isCollapsed, setIsCollapsed] = useState<boolean>(false);

  // Live minute tick generator & countdown timer
  const [tickSeconds, setTickSeconds] = useState(48);
  const [minuteTicks, setMinuteTicks] = useState<MinuteTick[]>(() =>
    stock ? generateMinuteTicks(stock, 35) : []
  );

  // Re-generate minute ticks when stock changes
  useEffect(() => {
    if (stock) {
      setMinuteTicks(generateMinuteTicks(stock, 35));
    }
  }, [stock?.tradingCode]);

  // Simulated live minute ticker countdown
  useEffect(() => {
    const timer = setInterval(() => {
      setTickSeconds((prev) => {
        if (prev <= 1) {
          // Add/refresh tick
          if (stock && isMarketOpen) {
            setMinuteTicks((current) => {
              const updated = generateMinuteTicks(stock, current.length);
              return updated;
            });
          }
          return 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [stock, isMarketOpen]);

  if (!stock) return null;

  const t = stock.technicals;
  const f = stock.fundamentals;
  const advisory = generateMinuteAdvisory(stock, minuteTicks);
  const closingDossier = generateClosingDossier(stock);

  // Determine chart dataset based on timeframe
  const ohlcvData: OHLCV[] = useMemo(() => {
    if (chartTimeframe === '1M_INTRADAY') {
      return minuteTicks.map((tick) => ({
        date: tick.timeBst,
        open: tick.open,
        high: tick.high,
        low: tick.low,
        close: tick.close,
        volume: tick.volume,
        turnover: tick.turnover,
      }));
    }
    if (chartTimeframe === '30D') return stock.ohlcvHistory.slice(-30);
    if (chartTimeframe === '60D') return stock.ohlcvHistory.slice(-60);
    return stock.ohlcvHistory;
  }, [chartTimeframe, minuteTicks, stock.ohlcvHistory]);

  // Chart coordinate calculations
  const svgWidth = 850;
  const svgHeight = 220;
  const padding = { top: 15, right: 55, bottom: 25, left: 10 };
  const usableWidth = svgWidth - padding.left - padding.right;
  const candleCount = ohlcvData.length;
  const slotWidth = candleCount > 0 ? usableWidth / candleCount : 15;
  const candleBodyWidth = Math.max(2, Math.min(14, slotWidth * 0.72));

  const { minPrice, maxPrice, maxVol } = useMemo(() => {
    let min = Infinity;
    let max = -Infinity;
    let maxV = 0;
    ohlcvData.forEach((d) => {
      if (d.low < min) min = d.low;
      if (d.high > max) max = d.high;
      if (d.volume > maxV) maxV = d.volume;
    });
    const range = max - min || 1;
    return {
      minPrice: Math.max(0, min - range * 0.05),
      maxPrice: max + range * 0.05,
      maxVol: maxV || 1,
    };
  }, [ohlcvData]);

  const priceToY = (price: number) => {
    const range = maxPrice - minPrice || 1;
    return (
      padding.top +
      (1 - (price - minPrice) / range) * (svgHeight - padding.top - padding.bottom)
    );
  };

  const volumeToHeight = (vol: number) => {
    const maxBarHeight = 40;
    return (vol / maxVol) * maxBarHeight;
  };

  const isStockPositive = t.changePercent >= 0;

  return (
    <div className="bg-slate-900 border border-cyan-900/40 rounded-xl overflow-hidden shadow-xl space-y-0 transition-all">
      {/* Control Header & Stock Switcher */}
      <div className="bg-slate-950 p-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Company Dropdown */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider hidden sm:inline">
              Company:
            </span>
            <select
              value={stock.tradingCode}
              onChange={(e) => onSelectCode(e.target.value)}
              className="px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-white font-bold text-sm focus:outline-none focus:border-cyan-500 cursor-pointer shadow-inner"
            >
              {companies.map((c) => (
                <option key={c.tradingCode} value={c.tradingCode}>
                  {c.tradingCode} — {c.companyName}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 font-mono text-xs">
            <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-semibold font-sans">
              {stock.sector}
            </span>
            <span
              className={`px-2 py-0.5 rounded font-bold ${
                stock.category === 'A'
                  ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                  : stock.category === 'Z'
                  ? 'bg-rose-950 text-rose-400 border border-rose-800'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              Cat {stock.category}
            </span>
            <span className="text-white font-bold text-sm">
              BDT {t.currentPrice.toFixed(1)}
            </span>
            <span
              className={`px-1.5 py-0.5 rounded text-[11px] font-bold ${
                isStockPositive
                  ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-800/60'
                  : 'bg-rose-950/80 text-rose-400 border border-rose-800/60'
              }`}
            >
              {isStockPositive ? '+' : ''}
              {t.changePercent.toFixed(2)}%
            </span>
          </div>
        </div>

        {/* Market Mode Toggle & Quick Actions */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Market Status Simulator Toggle */}
          <div className="flex items-center bg-slate-900 p-0.5 rounded-lg border border-slate-800 text-[11px]">
            <button
              onClick={() => setForceMarketMode('OPEN')}
              className={`px-2.5 py-1 rounded-md font-semibold transition flex items-center gap-1.5 ${
                isMarketOpen
                  ? 'bg-emerald-950 text-emerald-300 border border-emerald-600 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>Market Open (Live 1m)</span>
            </button>
            <button
              onClick={() => setForceMarketMode('CLOSED')}
              className={`px-2.5 py-1 rounded-md font-semibold transition flex items-center gap-1.5 ${
                !isMarketOpen
                  ? 'bg-rose-950 text-rose-300 border border-rose-600 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-rose-400"></span>
              <span>Market Closed (EOD Detail)</span>
            </button>
          </div>

          {/* AI Thesis */}
          <button
            onClick={() => onOpenAiAnalysis(stock.tradingCode)}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gradient-to-r from-teal-600 to-cyan-600 hover:from-teal-500 hover:to-cyan-500 text-white font-semibold shadow transition"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">AI Analysis</span>
          </button>

          {/* Collapse/Expand */}
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-800"
            title={isCollapsed ? 'Expand Panel' : 'Collapse Panel'}
          >
            {isCollapsed ? <Maximize2 className="w-3.5 h-3.5" /> : <Minimize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {!isCollapsed && (
        <div className="p-4 space-y-4">
          {/* Sub Navigation Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-2">
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setActiveTab('CHART')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                  activeTab === 'CHART'
                    ? 'bg-cyan-950 text-cyan-300 border border-cyan-700 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <BarChart2 className="w-3.5 h-3.5 text-cyan-400" />
                <span>Interactive OHLCV Chart</span>
              </button>

              <button
                onClick={() => setActiveTab('MINUTE_TAPE')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                  activeTab === 'MINUTE_TAPE'
                    ? 'bg-emerald-950 text-emerald-300 border border-emerald-700 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Clock className="w-3.5 h-3.5 text-emerald-400" />
                <span>1-Minute Live Tape & Advisory</span>
                {isMarketOpen && (
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping"></span>
                )}
              </button>

              <button
                onClick={() => setActiveTab('CLOSING_INFO')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                  activeTab === 'CLOSING_INFO'
                    ? 'bg-purple-950 text-purple-300 border border-purple-700 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Layers className="w-3.5 h-3.5 text-purple-400" />
                <span>Official Closing Information Dossier</span>
              </button>
            </div>

            {/* If Chart is active, show Timeframe Selectors */}
            {activeTab === 'CHART' && (
              <div className="flex items-center gap-1 bg-slate-950 p-0.5 rounded-lg border border-slate-800 text-[11px] font-mono">
                <button
                  onClick={() => setChartTimeframe('1M_INTRADAY')}
                  className={`px-2 py-0.5 rounded font-bold transition flex items-center gap-1 ${
                    chartTimeframe === '1M_INTRADAY'
                      ? 'bg-cyan-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Zap className="w-2.5 h-2.5 text-amber-300" />
                  <span>1-Min Intraday</span>
                </button>
                <button
                  onClick={() => setChartTimeframe('30D')}
                  className={`px-2 py-0.5 rounded font-bold transition ${
                    chartTimeframe === '30D'
                      ? 'bg-cyan-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  30D
                </button>
                <button
                  onClick={() => setChartTimeframe('60D')}
                  className={`px-2 py-0.5 rounded font-bold transition ${
                    chartTimeframe === '60D'
                      ? 'bg-cyan-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  60D
                </button>
                <button
                  onClick={() => setChartTimeframe('ALL')}
                  className={`px-2 py-0.5 rounded font-bold transition ${
                    chartTimeframe === 'ALL'
                      ? 'bg-cyan-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  All
                </button>
              </div>
            )}
          </div>

          {/* TAB 1: OHLCV CANDLESTICK CHART */}
          {activeTab === 'CHART' && (
            <div className="space-y-3">
              {/* Metric bar */}
              <div className="flex flex-wrap items-center justify-between text-xs font-mono bg-slate-950/70 p-2.5 rounded-lg border border-slate-800/80 gap-2">
                <div className="flex flex-wrap items-center gap-3">
                  <span>
                    Open: <strong className="text-white">{ohlcvData[ohlcvData.length - 1]?.open.toFixed(1) ?? '--'}</strong>
                  </span>
                  <span>
                    High: <strong className="text-emerald-400">{ohlcvData[ohlcvData.length - 1]?.high.toFixed(1) ?? '--'}</strong>
                  </span>
                  <span>
                    Low: <strong className="text-rose-400">{ohlcvData[ohlcvData.length - 1]?.low.toFixed(1) ?? '--'}</strong>
                  </span>
                  <span>
                    Close (LTP): <strong className="text-cyan-300">{ohlcvData[ohlcvData.length - 1]?.close.toFixed(1) ?? '--'}</strong>
                  </span>
                  <span>
                    Volume: <strong className="text-slate-200">{ohlcvData[ohlcvData.length - 1]?.volume.toLocaleString() ?? '--'}</strong>
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 font-sans">
                  Timeframe: <span className="text-cyan-400 font-bold">{chartTimeframe.replace(/_/g, ' ')}</span> ({ohlcvData.length} bars)
                </div>
              </div>

              {/* SVG Candlestick Canvas */}
              <div className="relative w-full overflow-x-auto bg-slate-950/90 rounded-lg border border-slate-800 p-2">
                <svg
                  viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                  className="w-full h-auto min-w-[650px] select-none"
                >
                  {/* Grid Lines */}
                  {[0, 0.25, 0.5, 0.75, 1].map((pct) => {
                    const price = minPrice + (maxPrice - minPrice) * (1 - pct);
                    const y = padding.top + pct * (svgHeight - padding.top - padding.bottom);
                    return (
                      <g key={pct}>
                        <line
                          x1={padding.left}
                          y1={y}
                          x2={svgWidth - padding.right}
                          y2={y}
                          stroke="#1e293b"
                          strokeDasharray="3 3"
                        />
                        <text
                          x={svgWidth - padding.right + 8}
                          y={y + 3}
                          fill="#64748b"
                          fontSize="9"
                          fontFamily="monospace"
                        >
                          {price.toFixed(1)}
                        </text>
                      </g>
                    );
                  })}

                  {/* Volume & Candlesticks */}
                  {ohlcvData.map((d, i) => {
                    const x = padding.left + i * slotWidth + slotWidth / 2;
                    const isBull = d.close >= d.open;
                    const candleColor = isBull ? '#10b981' : '#f43f5e';
                    const yHigh = priceToY(d.high);
                    const yLow = priceToY(d.low);
                    const yOpen = priceToY(d.open);
                    const yClose = priceToY(d.close);
                    const bodyTop = Math.min(yOpen, yClose);
                    const bodyHeight = Math.max(2, Math.abs(yClose - yOpen));

                    // Volume Bar
                    const volHeight = volumeToHeight(d.volume);
                    const volY = svgHeight - padding.bottom - volHeight;

                    return (
                      <g key={i}>
                        {/* Volume Bar at base */}
                        <rect
                          x={x - candleBodyWidth / 2}
                          y={volY}
                          width={candleBodyWidth}
                          height={volHeight}
                          fill={isBull ? '#065f46' : '#881337'}
                          opacity={0.4}
                        />

                        {/* Wick */}
                        <line
                          x1={x}
                          y1={yHigh}
                          x2={x}
                          y2={yLow}
                          stroke={candleColor}
                          strokeWidth="1.2"
                        />

                        {/* Candle Body */}
                        <rect
                          x={x - candleBodyWidth / 2}
                          y={bodyTop}
                          width={candleBodyWidth}
                          height={bodyHeight}
                          fill={candleColor}
                          rx={1}
                        />
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>
          )}

          {/* TAB 2: LIVE 1-MINUTE PRICE DETAIL & ADVISORY */}
          {activeTab === 'MINUTE_TAPE' && (
            <div className="space-y-4">
              {/* Live Minute Advisory Card */}
              <div className="bg-gradient-to-r from-emerald-950/40 via-slate-900 to-cyan-950/40 border border-emerald-500/40 rounded-xl p-4 shadow-lg space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400">
                      <Zap className="w-4 h-4" />
                    </span>
                    <div>
                      <h4 className="text-sm font-bold text-white flex items-center gap-2">
                        <span>Live Minute-by-Minute Telemetry Advisory</span>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-900/80 text-emerald-300 font-mono">
                          {isMarketOpen ? 'LIVE STREAMING' : 'SIMULATED TAPE'}
                        </span>
                      </h4>
                      <p className="text-xs text-slate-300 mt-0.5 font-mono">
                        {advisory.actionableNote}
                      </p>
                    </div>
                  </div>

                  {/* Real-time stats */}
                  <div className="flex items-center gap-3 font-mono text-xs">
                    <div className="bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800">
                      <span className="text-slate-400 block text-[10px]">Session VWAP:</span>
                      <strong className="text-cyan-300 text-sm">{advisory.vwap.toFixed(1)}</strong>
                      <span
                        className={`text-[10px] ml-1 ${
                          advisory.vwapDiffPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        ({advisory.vwapDiffPct >= 0 ? '+' : ''}{advisory.vwapDiffPct}%)
                      </span>
                    </div>

                    <div className="bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800">
                      <span className="text-slate-400 block text-[10px]">Next 1m Tick:</span>
                      <strong className="text-amber-400 text-sm">{tickSeconds}s</strong>
                      <span className="text-[10px] text-slate-500 ml-1">countdown</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-2 pt-2 border-t border-slate-800/70 text-xs font-mono">
                  <div className="text-slate-400">
                    Floor S1: <strong className="text-emerald-400">{advisory.keyIntradaySupport.toFixed(1)}</strong>
                  </div>
                  <div className="text-slate-400">
                    Ceiling R1: <strong className="text-amber-400">{advisory.keyIntradayResistance.toFixed(1)}</strong>
                  </div>
                  <div className="text-slate-400">
                    Latest Minute Change:{' '}
                    <strong className={advisory.latestMinuteChange >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                      {advisory.latestMinuteChange >= 0 ? '+' : ''}{advisory.latestMinuteChange.toFixed(1)} ({advisory.latestMinuteChangePct}%)
                    </strong>
                  </div>
                  <div className="text-slate-400">
                    Momentum Pace:{' '}
                    <span className="text-cyan-300 font-bold uppercase">{advisory.morningMomentum.replace(/_/g, ' ')}</span>
                  </div>
                </div>
              </div>

              {/* Minute Ticks Stream Table */}
              <div className="overflow-x-auto rounded-lg border border-slate-800">
                <table className="w-full text-left text-xs font-mono border-collapse">
                  <thead>
                    <tr className="bg-slate-950 text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-800">
                      <th className="py-2.5 px-3">Time (BST)</th>
                      <th className="py-2.5 px-3 text-right">Open</th>
                      <th className="py-2.5 px-3 text-right">High</th>
                      <th className="py-2.5 px-3 text-right">Low</th>
                      <th className="py-2.5 px-3 text-right">LTP (Close)</th>
                      <th className="py-2.5 px-3 text-right">1m Change</th>
                      <th className="py-2.5 px-3 text-right">1m Volume</th>
                      <th className="py-2.5 px-3 text-right">Cumulative Vol</th>
                      <th className="py-2.5 px-3 text-right">VWAP</th>
                      <th className="py-2.5 px-3 text-center">Pace / Flow</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 text-xs">
                    {[...minuteTicks].reverse().slice(0, 15).map((tick, i) => {
                      const isUp = tick.changeFromPrev >= 0;
                      return (
                        <tr key={i} className="hover:bg-slate-800/40 transition">
                          <td className="py-2 px-3 text-slate-300 font-sans font-semibold">
                            {tick.timeBst}
                          </td>
                          <td className="py-2 px-3 text-right text-slate-400">{tick.open.toFixed(1)}</td>
                          <td className="py-2 px-3 text-right text-emerald-400">{tick.high.toFixed(1)}</td>
                          <td className="py-2 px-3 text-right text-rose-400">{tick.low.toFixed(1)}</td>
                          <td className="py-2 px-3 text-right font-bold text-white">{tick.close.toFixed(1)}</td>
                          <td className="py-2 px-3 text-right">
                            <span
                              className={`px-1.5 py-0.2 rounded font-bold ${
                                isUp
                                  ? 'bg-emerald-950 text-emerald-400'
                                  : 'bg-rose-950 text-rose-400'
                              }`}
                            >
                              {isUp ? '+' : ''}{tick.changeFromPrev.toFixed(1)} ({tick.changePctFromPrev}%)
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right text-slate-300">{tick.volume.toLocaleString()}</td>
                          <td className="py-2 px-3 text-right text-slate-400">{tick.cumulativeVolume.toLocaleString()}</td>
                          <td className="py-2 px-3 text-right text-cyan-300 font-semibold">{tick.vwap.toFixed(1)}</td>
                          <td className="py-2 px-3 text-center">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                tick.paceTag === 'BULLISH_SURGE'
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                  : tick.paceTag === 'BUYING_PRESSURE'
                                  ? 'bg-teal-500/20 text-teal-300'
                                  : tick.paceTag === 'SELLING_PRESSURE'
                                  ? 'bg-amber-500/20 text-amber-300'
                                  : tick.paceTag === 'BEARISH_DUMP'
                                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                                  : 'bg-slate-800 text-slate-400'
                              }`}
                            >
                              {tick.paceTag.replace(/_/g, ' ')}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: OFFICIAL DSE CLOSING INFORMATION DOSSIER */}
          {activeTab === 'CLOSING_INFO' && (
            <div className="space-y-4">
              {/* Closing Header Dossier */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span>
                      <h4 className="text-sm font-bold text-white tracking-wide">
                        {closingDossier.tradingCode} — Official DSE End-Of-Day Closing Dossier
                      </h4>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                        {closingDossier.closingTimestampBst}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      {closingDossier.sessionCommentary} {closingDossier.nextSessionAdvisory}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 font-mono">
                    <span
                      className={`px-3 py-1 rounded-lg text-xs font-bold border uppercase tracking-wider ${
                        closingDossier.closingTone === 'STRONG_CLOSING'
                          ? 'bg-emerald-950/80 border-emerald-500 text-emerald-300'
                          : closingDossier.closingTone === 'WEAK_CLOSING'
                          ? 'bg-rose-950/80 border-rose-500 text-rose-300'
                          : 'bg-slate-800 border-slate-700 text-slate-300'
                      }`}
                    >
                      {closingDossier.closingTone.replace(/_/g, ' ')}
                    </span>
                  </div>
                </div>

                {/* Closing Metrics Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 pt-1">
                  <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-800">
                    <span className="text-[10px] text-slate-400 block font-medium">Final Closing Price:</span>
                    <span className="text-base font-bold text-white font-mono">
                      BDT {closingDossier.closingPrice.toFixed(1)}
                    </span>
                    <span className="text-[10px] text-slate-500 block font-mono">
                      YCP: BDT {closingDossier.yesterdayClosePrice.toFixed(1)}
                    </span>
                  </div>

                  <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-800">
                    <span className="text-[10px] text-slate-400 block font-medium">Net Change:</span>
                    <span
                      className={`text-base font-bold font-mono ${
                        closingDossier.netChange >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {closingDossier.netChange >= 0 ? '+' : ''}{closingDossier.netChange.toFixed(1)}
                    </span>
                    <span
                      className={`text-[10px] block font-mono font-bold ${
                        closingDossier.netChangePercent >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      ({closingDossier.netChangePercent >= 0 ? '+' : ''}{closingDossier.netChangePercent.toFixed(2)}%)
                    </span>
                  </div>

                  <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-800">
                    <span className="text-[10px] text-slate-400 block font-medium">Session Range (H/L):</span>
                    <span className="text-xs font-bold text-white font-mono block">
                      {closingDossier.sessionHigh.toFixed(1)} / {closingDossier.sessionLow.toFixed(1)}
                    </span>
                    <span className="text-[10px] text-slate-400 block font-mono">
                      Spread: {closingDossier.daySpread.toFixed(1)} ({closingDossier.daySpreadPct}%)
                    </span>
                  </div>

                  <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-800">
                    <span className="text-[10px] text-slate-400 block font-medium">Total Volume & Trades:</span>
                    <span className="text-sm font-bold text-cyan-300 font-mono block">
                      {closingDossier.totalVolume.toLocaleString()}
                    </span>
                    <span className="text-[10px] text-slate-400 block font-mono">
                      {closingDossier.totalTrades.toLocaleString()} trades
                    </span>
                  </div>

                  <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-800">
                    <span className="text-[10px] text-slate-400 block font-medium">Total Turnover:</span>
                    <span className="text-sm font-bold text-amber-300 font-mono block">
                      BDT {closingDossier.totalTurnoverMn.toFixed(2)}M
                    </span>
                    <span className="text-[10px] text-slate-400 block font-mono">
                      Avg: BDT {closingDossier.averageTradedPrice.toFixed(1)}
                    </span>
                  </div>

                  <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-800">
                    <span className="text-[10px] text-slate-400 block font-medium">Tomorrow's Circuit:</span>
                    <div className="text-[11px] font-mono font-semibold space-y-0.5">
                      <div className="text-emerald-400">Ceil: {closingDossier.circuitLimits.upperLimit.toFixed(1)}</div>
                      <div className="text-rose-400">Floor: {closingDossier.circuitLimits.lowerLimit.toFixed(1)}</div>
                    </div>
                    <span className="text-[9px] text-slate-500 block">
                      Band: &plusmn;{closingDossier.circuitLimits.circuitPercent}%
                    </span>
                  </div>
                </div>

                {/* 52-Week Range & Settlement Insight */}
                <div className="bg-slate-900/60 rounded-lg p-3 border border-slate-800 flex flex-wrap items-center justify-between gap-4 text-xs">
                  <div className="flex items-center gap-4 font-mono">
                    <div>
                      <span className="text-slate-400 block text-[10px]">52-Week High:</span>
                      <strong className="text-emerald-400">{closingDossier.week52High.toFixed(1)}</strong>
                      <span className="text-[10px] text-slate-500 ml-1">
                        ({closingDossier.distanceFrom52wHighPct}% below peak)
                      </span>
                    </div>

                    <div>
                      <span className="text-slate-400 block text-[10px]">52-Week Low:</span>
                      <strong className="text-cyan-400">{closingDossier.week52Low.toFixed(1)}</strong>
                      <span className="text-[10px] text-slate-500 ml-1">
                        ({closingDossier.distanceFrom52wLowPct}% above trough)
                      </span>
                    </div>
                  </div>

                  <div className="text-[11px] text-slate-400 max-w-md leading-relaxed">
                    <strong>Settlement Note:</strong> DSE trades settle in T+2 rolling settlement for Category A & B equities. Circuit limits recalculate based on official closing price for next session opening at 10:00 AM BST.
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
