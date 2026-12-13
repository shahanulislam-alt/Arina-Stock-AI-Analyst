import React, { useRef, useState, useMemo } from 'react';
import {
  Compass,
  TrendingUp,
  AlertTriangle,
  Layers,
  Sparkles,
  BarChart2,
  CheckCircle,
  Flame,
  Bell,
  BellRing,
  ArrowRight,
} from 'lucide-react';
import { DseCompanyData } from '../types/dse.js';
import { CandlestickChart } from './CandlestickChart.js';
import { RsiHeatmapTable } from './RsiHeatmapTable.js';
import { RsiAlertModal } from './RsiAlertModal.js';
import { RsiAlertConfig, RsiTriggeredAlert } from '../types/rsiAlert.js';
import { loadRsiAlerts, evaluateAllRsiAlerts } from '../utils/rsiAlertStorage.js';

interface TechnicalAnalysisViewProps {
  companies: DseCompanyData[];
  selectedCode: string;
  onSelectCode: (code: string) => void;
  onOpenAiAnalysis: (code: string) => void;
  onNavigateTab?: (tab: string) => void;
}

export const TechnicalAnalysisView: React.FC<TechnicalAnalysisViewProps> = ({
  companies,
  selectedCode,
  onSelectCode,
  onOpenAiAnalysis,
  onNavigateTab,
}) => {
  const heatmapRef = useRef<HTMLDivElement>(null);
  const stock = companies.find((c) => c.tradingCode === selectedCode) || companies[0];

  // Custom RSI Alerts State
  const [isAlertModalOpen, setIsAlertModalOpen] = useState<boolean>(false);
  const [alertTargetCode, setAlertTargetCode] = useState<string>(selectedCode || 'SQURPHARMA');
  const [alerts, setAlerts] = useState<RsiAlertConfig[]>(() => loadRsiAlerts());
  const [activeAlertToast, setActiveAlertToast] = useState<string | null>(null);

  // Re-sync alerts whenever modal closes or data changes
  const handleAlertModalClose = () => {
    setIsAlertModalOpen(false);
    setAlerts(loadRsiAlerts());
  };

  const handleOpenAlertForStock = (code: string) => {
    setAlertTargetCode(code);
    setIsAlertModalOpen(true);
  };

  // Evaluate active alerts against universe
  const triggeredAlerts: RsiTriggeredAlert[] = useMemo(() => {
    return evaluateAllRsiAlerts(alerts, companies);
  }, [alerts, companies]);

  // Specific alerts armed for the currently selected stock
  const currentStockAlerts = useMemo(() => {
    if (!stock) return [];
    return alerts.filter(
      (a) => a.enabled && (a.tradingCode === stock.tradingCode || a.tradingCode === 'ALL')
    );
  }, [alerts, stock?.tradingCode]);

  if (!stock) {
    return <div className="text-slate-400 p-8 text-center">No company data available.</div>;
  }

  const t = stock.technicals;
  const f = stock.fundamentals;

  const scrollToHeatmap = () => {
    heatmapRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="space-y-6">
      {/* Triggered RSI Alerts Notification Banner */}
      {triggeredAlerts.length > 0 && (
        <div className="p-4 rounded-xl bg-gradient-to-r from-rose-950/80 via-slate-900 to-amber-950/80 border border-rose-500/60 shadow-xl flex flex-wrap items-center justify-between gap-4 animate-fade-in">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-rose-500/20 text-rose-400 border border-rose-500/30 animate-pulse">
              <BellRing className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div>
              <div className="text-xs font-bold text-white flex items-center gap-2">
                <span>RSI Threshold Boundary Triggered</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-rose-500 text-slate-950">
                  {triggeredAlerts.length} Stock{triggeredAlerts.length > 1 ? 's' : ''} Hit
                </span>
              </div>
              <div className="text-[11px] text-slate-300 mt-0.5 flex flex-wrap gap-x-2 gap-y-1">
                {triggeredAlerts.slice(0, 4).map((trig, i) => (
                  <span
                    key={`${trig.alert.id}-${trig.company.tradingCode}-${i}`}
                    onClick={() => onSelectCode(trig.company.tradingCode)}
                    className="cursor-pointer hover:underline text-cyan-300 font-mono"
                  >
                    {trig.company.tradingCode}: RSI {trig.currentRsi.toFixed(1)} ({trig.alert.type === 'OVERSOLD' ? '≤' : '≥'} {trig.alert.threshold})
                    {i < Math.min(triggeredAlerts.length - 1, 3) && ' •'}
                  </span>
                ))}
                {triggeredAlerts.length > 4 && (
                  <span className="text-slate-400">+{triggeredAlerts.length - 4} more</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setAlertTargetCode(stock.tradingCode);
                setIsAlertModalOpen(true);
              }}
              className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs shadow transition flex items-center gap-1.5"
            >
              <span>Review Alerts</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Floating In-View Toast */}
      {activeAlertToast && (
        <div className="p-3 bg-cyan-950/90 border border-cyan-800 text-cyan-200 text-xs rounded-xl shadow-lg flex items-center justify-between animate-fade-in">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-cyan-400" />
            <span>{activeAlertToast}</span>
          </div>
          <button
            onClick={() => setActiveAlertToast(null)}
            className="text-cyan-400 hover:text-white text-xs font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* Top Header & Stock Selector */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 w-full xl:w-auto">
          <select aria-label="Choose stock"
            value={stock.tradingCode}
            onChange={(e) => onSelectCode(e.target.value)}
            className="px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-white font-bold text-sm focus:outline-none focus:border-cyan-500"
          >
            {companies.map((c) => (
              <option key={c.tradingCode} value={c.tradingCode}>
                {c.tradingCode} — {c.companyName}
              </option>
            ))}
          </select>

          <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-medium">
            {stock.sector}
          </span>
          <span className="text-xs px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800 font-bold">
            Cat {stock.category}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-stretch gap-2 w-full xl:w-auto">
          {/* Custom RSI Threshold Alerts Trigger Button */}
          <button
            onClick={() => handleOpenAlertForStock(stock.tradingCode)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition ${
              triggeredAlerts.length > 0
                ? 'bg-rose-950/70 text-rose-300 border-rose-500/80 shadow animate-pulse'
                : 'bg-slate-800 hover:bg-slate-700 text-cyan-300 border-cyan-500/30'
            }`}
            title="Set and manage custom RSI threshold alerts"
          >
            <BellRing className="w-3.5 h-3.5 text-cyan-400" />
            <span>RSI Alerts ({alerts.filter((a) => a.enabled).length})</span>
            {triggeredAlerts.length > 0 && (
              <span className="px-1.5 py-0.2 bg-rose-500 text-slate-950 font-black rounded-full text-[10px]">
                {triggeredAlerts.length}
              </span>
            )}
          </button>

          <button
            onClick={scrollToHeatmap}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-500/30 text-xs font-semibold transition"
          >
            <Flame className="w-3.5 h-3.5 text-emerald-400" />
            <span>RSI Heatmap ({companies.length})</span>
          </button>

          {onNavigateTab && (
            <button
              onClick={() => onNavigateTab('candlestick')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-950/80 hover:bg-indigo-900 text-indigo-300 border border-indigo-700/60 text-xs font-semibold shadow transition"
              title="Open full interactive Candlestick chart"
            >
              <BarChart2 className="w-3.5 h-3.5 text-indigo-400" />
              <span>Candlestick chart</span>
            </button>
          )}

          <button
            onClick={() => onOpenAiAnalysis(stock.tradingCode)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-teal-600 to-cyan-600 hover:from-teal-500 hover:to-cyan-500 text-white text-xs font-semibold shadow transition"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI summary</span>
          </button>
        </div>
      </div>

      {/* Candlestick & Indicator Chart */}
      <CandlestickChart
        history={stock.ohlcvHistory}
        technicals={t}
        tradingCode={stock.tradingCode}
      />

      {/* Technical Indicators Matrix */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Trend & Moving Averages */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-semibold uppercase tracking-wider">Trend & Averages</span>
            <TrendingUp className="w-3.5 h-3.5 text-cyan-400" />
          </div>
          <div className="text-base font-bold text-white font-mono">
            {t.trend.replace(/_/g, ' ')}
          </div>
          <div className="space-y-1 text-xs font-mono pt-2 border-t border-slate-800 text-slate-300">
            <div className="flex justify-between">
              <span className="text-slate-400 font-sans">SMA 20:</span>
              <span className="text-amber-400">{t.sma20 ?? 'N/A'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400 font-sans">SMA 50:</span>
              <span className="text-blue-400">{t.sma50 ?? 'N/A'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400 font-sans">EMA 9 / 20:</span>
              <span>{t.ema9 ?? 'N/A'} / {t.ema20 ?? 'N/A'}</span>
            </div>
          </div>
        </div>

        {/* Momentum & Oscillators */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-semibold uppercase tracking-wider">Momentum (RSI/MACD)</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleOpenAlertForStock(stock.tradingCode)}
                className="flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-cyan-950 text-cyan-300 border border-cyan-800 hover:bg-cyan-900 transition"
                title={`Set custom RSI threshold alert for ${stock.tradingCode}`}
              >
                <Bell className="w-3 h-3 text-cyan-400" />
                <span>Alert</span>
              </button>
              <Compass className="w-3.5 h-3.5 text-emerald-400" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <span className={`text-base font-bold font-mono ${
              t.rsi14 !== null && t.rsi14 < 30
                ? 'text-emerald-400'
                : t.rsi14 !== null && t.rsi14 > 70
                ? 'text-rose-400'
                : 'text-white'
            }`}>
              RSI: {t.rsi14 ?? 'N/A'}
            </span>
            <span className="text-[11px] text-slate-400">Wilder's 14</span>
          </div>

          {/* Active RSI threshold indicators for this stock */}
          {currentStockAlerts.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-1">
              {currentStockAlerts.map((a) => {
                const isTriggered =
                  t.rsi14 !== null &&
                  (a.type === 'OVERSOLD' ? t.rsi14 <= a.threshold : t.rsi14 >= a.threshold);

                return (
                  <span
                    key={a.id}
                    onClick={() => handleOpenAlertForStock(stock.tradingCode)}
                    className={`cursor-pointer px-1.5 py-0.5 rounded text-[10px] font-mono font-bold flex items-center gap-1 border transition ${
                      isTriggered
                        ? a.type === 'OVERSOLD'
                          ? 'bg-emerald-950 text-emerald-300 border-emerald-500 animate-pulse'
                          : 'bg-rose-950 text-rose-300 border-rose-500 animate-pulse'
                        : 'bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-700'
                    }`}
                    title={`Click to edit: RSI ${a.type} threshold ${a.threshold}`}
                  >
                    <Bell className="w-2.5 h-2.5" />
                    <span>
                      {a.type === 'OVERSOLD' ? '≤' : '≥'}{a.threshold}
                    </span>
                    {isTriggered && <span>(HIT!)</span>}
                  </span>
                );
              })}
            </div>
          )}

          <div className="space-y-1 text-xs font-mono pt-2 border-t border-slate-800 text-slate-300">
            <div className="flex justify-between">
              <span className="text-slate-400 font-sans">MACD Status:</span>
              <span className="text-emerald-400">{t.macd.status.replace(/_/g, ' ')}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400 font-sans">Stochastic (%K / %D):</span>
              <span>{t.stochastic.k ?? 'N/A'} / {t.stochastic.d ?? 'N/A'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400 font-sans">Divergence:</span>
              <span className={t.divergence === 'BULLISH_DIVERGENCE' ? 'text-emerald-400 font-bold' : t.divergence === 'BEARISH_DIVERGENCE' ? 'text-rose-400 font-bold' : 'text-slate-400'}>
                {t.divergence.replace(/_/g, ' ')}
              </span>
            </div>
          </div>
        </div>

        {/* Volatility & Range (ATR / Bollinger) */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-semibold uppercase tracking-wider">Volatility (ATR / Bands)</span>
            <Layers className="w-3.5 h-3.5 text-purple-400" />
          </div>
          <div className="text-base font-bold text-white font-mono">
            ATR(14): BDT {t.atr14?.toFixed(2) ?? 'N/A'}
          </div>
          <div className="space-y-1 text-xs font-mono pt-2 border-t border-slate-800 text-slate-300">
            <div className="flex justify-between">
              <span className="text-slate-400 font-sans">BB Upper (20,2):</span>
              <span>{t.bollinger.upper ?? 'N/A'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400 font-sans">BB Lower (20,2):</span>
              <span>{t.bollinger.lower ?? 'N/A'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400 font-sans">Bandwidth %:</span>
              <span>{t.bollinger.bandwidth ?? 'N/A'}%</span>
            </div>
          </div>
        </div>

        {/* Volume & Support/Resistance */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-semibold uppercase tracking-wider">Pivots & Liquidity</span>
            <BarChart2 className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <div className="text-base font-bold text-cyan-300 font-mono">
            RV: {t.relativeVolume}x (20D Avg)
          </div>
          <div className="space-y-1 text-xs font-mono pt-2 border-t border-slate-800 text-slate-300">
            <div className="flex justify-between">
              <span className="text-slate-400 font-sans">Support S1 / S2:</span>
              <span className="text-cyan-400 font-semibold">{t.support1} / {t.support2}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400 font-sans">Resistance R1 / R2:</span>
              <span className="text-amber-400 font-semibold">{t.resistance1} / {t.resistance2}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400 font-sans">Pattern:</span>
              <span className="text-white font-sans text-[11px]">{t.candlestickPattern ?? 'Standard Session'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Visual RSI Heatmap Table across Universe */}
      <div ref={heatmapRef}>
        <RsiHeatmapTable
          companies={companies}
          selectedCode={selectedCode}
          onSelectCode={onSelectCode}
          onOpenAlertModal={handleOpenAlertForStock}
        />
      </div>

      {/* Custom RSI Threshold Alerts Modal */}
      <RsiAlertModal
        isOpen={isAlertModalOpen}
        onClose={handleAlertModalClose}
        companies={companies}
        selectedCode={alertTargetCode}
        onSelectCode={(code) => {
          onSelectCode(code);
          setAlertTargetCode(code);
        }}
        triggeredAlerts={triggeredAlerts}
        onAlertSaved={(msg) => {
          setActiveAlertToast(msg);
          setTimeout(() => setActiveAlertToast(null), 4000);
        }}
      />
    </div>
  );
};

