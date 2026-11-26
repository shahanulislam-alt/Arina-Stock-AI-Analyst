import React, { useState, useMemo } from 'react';
import {
  Bell,
  Sparkles,
  TrendingUp,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  ArrowUpRight,
  BarChart2,
  DollarSign,
  Layers,
  ChevronRight,
  ExternalLink,
  Zap,
  Clock,
  Filter
} from 'lucide-react';
import { DseCompanyData } from '../types/dse.js';
import { analyzeRsiMacdStockStrict } from '../utils/rsiMacdScannerEngine.js';

interface AiPriceProfitNotificationsViewProps {
  companies: DseCompanyData[];
  onSelectStock: (code: string) => void;
  isSubscribed: boolean;
  onOpenPayment: () => void;
}

export const AiPriceProfitNotificationsView: React.FC<AiPriceProfitNotificationsViewProps> = ({
  companies,
  onSelectStock,
  isSubscribed,
  onOpenPayment,
}) => {
  const [filterEngine, setFilterEngine] = useState<'ALL' | 'POTENTIAL_BULLISH' | 'BUYER_DOMINANT' | 'BREAKOUT'>('ALL');
  const [pushTestSent, setPushTestSent] = useState(false);

  // Aggregate signals from ALL analysis engines in the app
  const unifiedNotifications = useMemo(() => {
    return companies.map((c) => {
      const scan = analyzeRsiMacdStockStrict(c);
      const isRising = c.technicals.changePercent >= 0 || scan.rvol20 >= 1.2;
      const isPotential = scan.candidateClassification === 'POTENTIAL BULLISH STOCK CANDIDATE';
      const isBuyerDom = scan.tradeDominance.includes('BUYER');

      // Determine source engines flagging this stock as rising
      const engineTags: string[] = [];
      if (isPotential) engineTags.push('RSI 50-60 + MACD Crossover');
      if (scan.rvol20 >= 1.2) engineTags.push('Volume Expansion (RVOL)');
      if (isBuyerDom) engineTags.push('VSA Accumulation (Buyer Dominant)');
      if (c.technicals.changePercent > 0.5) engineTags.push('Momentum Breakout');
      if (engineTags.length === 0) engineTags.push('Technical Watchlist');

      return {
        ...scan,
        isRising,
        isPotential,
        isBuyerDom,
        engineTags,
        priorityScore: scan.bullishScore + (isPotential ? 25 : 0) + (isBuyerDom ? 15 : 0),
      };
    })
    .filter((item) => item.isRising || item.isPotential || item.rvol20 >= 1.1)
    .sort((a, b) => b.priorityScore - a.priorityScore);
  }, [companies]);

  const filteredNotifications = useMemo(() => {
    if (filterEngine === 'POTENTIAL_BULLISH') {
      return unifiedNotifications.filter((i) => i.isPotential);
    }
    if (filterEngine === 'BUYER_DOMINANT') {
      return unifiedNotifications.filter((i) => i.isBuyerDom);
    }
    if (filterEngine === 'BREAKOUT') {
      return unifiedNotifications.filter((i) => i.rvol20 >= 1.5);
    }
    return unifiedNotifications;
  }, [unifiedNotifications, filterEngine]);

  const handleTestPushNotification = () => {
    setPushTestSent(true);
    setTimeout(() => setPushTestSent(false), 4000);
  };

  return (
    <div className="space-y-6 pb-12 animate-fadeIn">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-950 via-[#0B132B] to-slate-950 border border-cyan-900/60 rounded-2xl p-5 sm:p-6 shadow-2xl relative overflow-hidden">
        <div className="absolute right-0 top-0 w-80 h-80 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="px-2.5 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 uppercase tracking-widest flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-emerald-400" />
                UNIFIED AI ANALYSIS NOTIFICATION FEED
              </span>
              <span className="px-2.5 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                {unifiedNotifications.length} STOCKS RISING
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2.5 tracking-tight font-sans">
              <Bell className="w-6 h-6 text-cyan-400 animate-bounce" />
              AI Price & Profit Notifications (All Engines)
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-3xl">
              Real-time notification hub synthesizing signals from all app engines (RSI 50-60 + MACD scanner, Potential Bullish Candidates, VSA volume trackers, and momentum indicators) for stocks starting to increase in price.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={handleTestPushNotification}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-teal-600 hover:from-cyan-500 hover:to-teal-500 text-white font-semibold text-xs flex items-center gap-2 shadow-lg shadow-cyan-950/50 transition"
            >
              <Zap className="w-4 h-4 text-amber-300" />
              <span>Test AI Push Notification</span>
            </button>
          </div>
        </div>
      </div>

      {/* Success Notification Toast */}
      {pushTestSent && (
        <div className="bg-emerald-950/90 border border-emerald-500/50 rounded-2xl p-4 shadow-xl flex items-center justify-between gap-3 text-xs text-emerald-200 animate-slideDown">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <div>
              <span className="font-bold text-white">AI Notification Dispatched Successfully!</span>
              <p className="text-[11px] text-emerald-300">Simulated Telegram & Email alert pushed to admin@arinaplatform.com and subscribers.</p>
            </div>
          </div>
          <span className="text-[10px] font-mono bg-emerald-900/80 px-2 py-1 rounded text-emerald-200">Just Now</span>
        </div>
      )}

      {/* Filter Tabs Bar */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setFilterEngine('ALL')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
              filterEngine === 'ALL'
                ? 'bg-cyan-600 text-white shadow-md'
                : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300'
            }`}
          >
            All Rising Stocks ({unifiedNotifications.length})
          </button>
          <button
            onClick={() => setFilterEngine('POTENTIAL_BULLISH')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
              filterEngine === 'POTENTIAL_BULLISH'
                ? 'bg-cyan-600 text-white shadow-md'
                : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300'
            }`}
          >
            Potential Bullish Candidates
          </button>
          <button
            onClick={() => setFilterEngine('BUYER_DOMINANT')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
              filterEngine === 'BUYER_DOMINANT'
                ? 'bg-cyan-600 text-white shadow-md'
                : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300'
            }`}
          >
            Buyer Accumulation Dominance
          </button>
          <button
            onClick={() => setFilterEngine('BREAKOUT')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
              filterEngine === 'BREAKOUT'
                ? 'bg-cyan-600 text-white shadow-md'
                : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300'
            }`}
          >
            High Volume Breakout (RVOL ≥ 1.5)
          </button>
        </div>
        <div className="text-xs text-slate-400 font-mono flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-cyan-400" />
          <span>Multi-Engine Synthesis Active</span>
        </div>
      </div>

      {/* Notifications Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredNotifications.map((item) => {
          const isBuyerDom = item.tradeDominance.includes('BUYER');
          return (
            <div
              key={item.tradingCode}
              className={`bg-slate-900/95 border rounded-2xl p-5 shadow-xl transition-all flex flex-col justify-between space-y-4 ${
                item.isPotential ? 'border-cyan-500/60 bg-gradient-to-br from-slate-900 via-slate-900 to-cyan-950/30' : 'border-slate-800'
              }`}
            >
              {/* Card Top: Code & Score */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-gradient-to-br from-cyan-950 to-slate-900 border border-cyan-800/50 text-cyan-300 font-mono font-bold text-sm shadow">
                    {item.tradingCode}
                  </div>
                  <div>
                    <h3 className="font-bold text-white text-sm flex items-center gap-2">
                      <span>{item.companyName}</span>
                      {item.isPotential && (
                        <span className="px-1.5 py-0.2 rounded text-[9px] bg-emerald-500/20 text-emerald-300 font-mono font-bold border border-emerald-500/30">
                          POTENTIAL BULLISH
                        </span>
                      )}
                    </h3>
                    <p className="text-[11px] text-slate-400 font-mono">
                      {item.sector} | Cat: {item.category}
                    </p>
                  </div>
                </div>
                <div className="text-right font-mono">
                  <span className="text-sm font-bold text-white">৳{item.lastClose.toFixed(2)}</span>
                  <div className={`text-[11px] font-semibold ${item.changePercent >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {item.changePercent >= 0 ? '+' : ''}{item.changePercent.toFixed(2)}%
                  </div>
                </div>
              </div>

              {/* Source Analysis Engines Tags */}
              <div className="flex flex-wrap gap-1.5">
                {item.engineTags.map((tag, idx) => (
                  <span key={idx} className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-800 text-cyan-300 border border-slate-700">
                    ⚙️ {tag}
                  </span>
                ))}
              </div>

              {/* Price & Target Grid */}
              <div className="grid grid-cols-3 gap-2 py-2 border-y border-slate-800/80 font-mono text-xs">
                <div className="bg-slate-950/60 p-2.5 rounded-xl">
                  <span className="text-[10px] text-slate-400 block">Buy Zone</span>
                  <span className="font-bold text-white">৳{item.buyZoneMin.toFixed(1)}–{item.buyZoneMax.toFixed(1)}</span>
                </div>
                <div className="bg-slate-950/60 p-2.5 rounded-xl">
                  <span className="text-[10px] text-emerald-400 block">Target (+15%)</span>
                  <span className="font-bold text-emerald-300">৳{item.target15Pct.toFixed(1)}</span>
                </div>
                <div className="bg-slate-950/60 p-2.5 rounded-xl">
                  <span className="text-[10px] text-cyan-400 block">Volume (RVOL)</span>
                  <span className="font-bold text-cyan-300">{item.rvol20}x Avg</span>
                </div>
              </div>

              {/* Trade Dominance Analysis */}
              <div className="flex items-center justify-between text-xs bg-slate-950/80 px-3 py-2 rounded-xl border border-slate-800">
                <span className="text-slate-400">Trade Dominance (Buyer / Seller):</span>
                <span className={`font-mono font-bold px-2 py-0.5 rounded text-[10px] ${
                  isBuyerDom
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'bg-slate-800 text-slate-400'
                }`}>
                  {item.tradeDominance}
                </span>
              </div>

              {/* Rationale & Action */}
              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-slate-400 italic font-mono">
                  Score: {item.bullishScore}/100 | Target Return: +10% to +15%
                </span>
                <button
                  onClick={() => onSelectStock(item.tradingCode)}
                  className="px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-medium text-xs flex items-center gap-1.5 transition shadow"
                >
                  <span>View Chart</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
