import React from 'react';
import {
  TrendingUp,
  TrendingDown,
  Activity,
  Layers,
  FileText,
  AlertCircle,
  Clock,
  Compass,
} from 'lucide-react';
import { MarketOverviewData, DseCompanyData } from '../types/dse.js';
import { MarketStatisticsPanel } from './MarketStatisticsPanel.js';
import { useLanguage } from '../context/LanguageContext.js';

interface MarketOverviewViewProps {
  overview: MarketOverviewData;
  companies: DseCompanyData[];
  onSelectStock: (code: string) => void;
  onNavigateTab: (tab: string) => void;
}

export const MarketOverviewView: React.FC<MarketOverviewViewProps> = ({
  overview,
  companies,
  onSelectStock,
  onNavigateTab,
}) => {
  const { t } = useLanguage();
  const topGainers = [...companies]
    .sort((a, b) => b.technicals.changePercent - a.technicals.changePercent)
    .slice(0, 5);

  const topTurnover = [...companies]
    .sort((a, b) => {
      const volA = a.ohlcvHistory[a.ohlcvHistory.length - 1]?.turnover ?? 0;
      const volB = b.ohlcvHistory[b.ohlcvHistory.length - 1]?.turnover ?? 0;
      return volB - volA;
    })
    .slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Official DSE Front Dashboard Statistics Panel matching user design attachment */}
      <MarketStatisticsPanel overview={overview} />
      {/* Market Open Live Observation Banner */}
      {overview.marketStatus === 'OPEN' && (
        <div className="bg-emerald-950/40 border border-emerald-800/80 rounded-xl p-3.5 flex items-start gap-3 text-xs text-emerald-200">
          <div className="relative flex items-center justify-center mt-1 shrink-0">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400"></span>
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 absolute animate-ping opacity-75"></span>
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-emerald-300">Live DSE Market Open Session Active</span>
              <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-mono border border-emerald-500/30">
                CONTINUOUS TRADING (10:00 AM – 2:30 PM BST)
              </span>
              <span className="text-slate-400 text-[11px] font-mono">
                {overview.dataTimestampBst}
              </span>
            </div>
            <p className="text-emerald-200/80">
              Live quotes synchronized from the official Dhaka Stock Exchange portal. Candlestick prices, RSI momentum, moving average breakouts, 100-point bullish scoring, and intraday trigger setups are actively updating.
            </p>
          </div>
        </div>
      )}

      {/* Transparency / Stale Data Banner if benchmark fallback */}
      {overview.dataSource === 'SEED_BENCHMARK' && overview.marketStatus !== 'OPEN' && (
        <div className="bg-amber-950/40 border border-amber-800/80 rounded-xl p-3.5 flex items-start gap-3 text-xs text-amber-200">
          <AlertCircle className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
          <div className="space-y-1">
            <span className="font-semibold text-amber-300">Data Integrity Notice: Connected to DSE Benchmark Historical Feed</span>
            <p className="text-amber-200/80">
              Trading session closed. You can sync live DSE feed or import verified official DSE daily quotes via the <strong>Import CSV</strong> button anytime.
            </p>
          </div>
        </div>
      )}

      {/* Market Intelligence & Algorithmic Quick Action Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Market Sentiment & Regime */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-sm hover:border-slate-700 transition flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span className="font-semibold text-slate-300">Market Regime</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-mono">
              DSE Broad
            </span>
          </div>
          <div>
            <div className="text-xl font-bold text-white flex items-center gap-2">
              <span className="text-cyan-400">{overview.marketDirection}</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              Advance/Decline Ratio: <strong className="text-white">{(overview.advancing / (overview.declining || 1)).toFixed(2)}</strong>
            </p>
          </div>
          <div className="mt-3 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
            <span className="text-slate-400">Status: <strong className="text-white">{overview.marketStatus}</strong></span>
            <span className="text-emerald-400 font-semibold">{overview.advancing} Advancing</span>
          </div>
        </div>

        {/* Candlestick & Indicator Terminal */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-sm hover:border-cyan-700/60 transition flex flex-col justify-between group">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span className="font-semibold text-slate-300">Candlestick Terminal</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-mono">
              StockNow Format
            </span>
          </div>
          <div>
            <div className="text-base font-bold text-white group-hover:text-cyan-300 transition">
              Full Indicator Suite
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              2-Week High/Low, Vol 20 SMA, RSI 14, MACD, SuperTrend & Donchian.
            </p>
          </div>
          <div className="mt-3 pt-2 border-t border-slate-800/80">
            <button
              onClick={() => onNavigateTab('candlestick')}
              className="text-xs font-bold text-cyan-400 hover:text-cyan-300 flex items-center gap-1 w-full justify-between"
            >
              <span>Launch Charting Terminal</span>
              <span>→</span>
            </button>
          </div>
        </div>

        {/* Long-Term Models (3M & 6M) */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-sm hover:border-emerald-700/60 transition flex flex-col justify-between group">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span className="font-semibold text-slate-300">Long-Term Investment</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono">
              3M & 6M Models
            </span>
          </div>
          <div>
            <div className="text-base font-bold text-white group-hover:text-emerald-300 transition">
              Fundamental Growth Equities
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              Quarterly balance sheets, P/E multiples, and margin of safety projections.
            </p>
          </div>
          <div className="mt-3 pt-2 border-t border-slate-800/80">
            <button
              onClick={() => onNavigateTab('long-term')}
              className="text-xs font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 w-full justify-between"
            >
              <span>View Investment Rankings</span>
              <span>→</span>
            </button>
          </div>
        </div>

        {/* Algorithmic Setups & Bull-Trap Signals */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-sm hover:border-amber-700/60 transition flex flex-col justify-between group">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span className="font-semibold text-slate-300">Algorithmic Signals</span>
            <Compass className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <div className="flex items-baseline justify-between my-0.5">
            <div>
              <span className="text-2xl font-bold font-mono text-emerald-400">{overview.bullishCandidatesCount}</span>
              <span className="text-xs text-slate-400 ml-1">Bullish</span>
            </div>
            <div>
              <span className="text-2xl font-bold font-mono text-rose-400">{overview.bearishCandidatesCount}</span>
              <span className="text-xs text-slate-400 ml-1">Bearish</span>
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
            <button
              onClick={() => onNavigateTab('swing')}
              className="text-cyan-400 hover:text-cyan-300 font-medium"
            >
              View Swing Setups →
            </button>
            <span className="text-slate-400 font-mono">100-Pt Engine</span>
          </div>
        </div>
      </div>

      {/* Sector Performance and Top Equities Split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sector Performance Bar Matrix (2 Cols) */}
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-cyan-400" />
              <h3 className="text-sm font-semibold text-white">DSE Sector Performance Breakdown</h3>
            </div>
            <span className="text-xs text-slate-400 font-mono">Weighted Daily Change %</span>
          </div>

          <div className="space-y-3">
            {overview.sectorPerformance.map((sec) => (
              <div key={sec.sector} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-200 font-medium">{sec.sector}</span>
                  <div className="flex items-center gap-3 font-mono">
                    <span className="text-slate-400 text-[11px]">Leader: <strong className="text-white">{sec.leadingStock}</strong></span>
                    <span className="text-slate-400 text-[11px]">BDT {sec.turnoverMn}M</span>
                    <span className={`w-14 text-right font-semibold ${sec.avgChangePct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {sec.avgChangePct >= 0 ? '+' : ''}{sec.avgChangePct}%
                    </span>
                  </div>
                </div>
                {/* Visual Bar */}
                <div className="w-full h-2 rounded bg-slate-800 overflow-hidden flex">
                  {sec.avgChangePct >= 0 ? (
                    <div
                      style={{ width: `${Math.min(100, Math.max(5, sec.avgChangePct * 25))}%` }}
                      className="bg-emerald-500 rounded h-full"
                    ></div>
                  ) : (
                    <div
                      style={{ width: `${Math.min(100, Math.max(5, Math.abs(sec.avgChangePct) * 25))}%` }}
                      className="bg-rose-500 rounded h-full ml-auto"
                    ></div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Top Active Stocks by Turnover / Gainers (1 Col) */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-white">Top DSE Movers & Liquidity</h3>
              <span className="text-xs text-slate-400">Click to Analyze</span>
            </div>

            {/* Top Gainers */}
            <div className="space-y-2 mb-4">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Top Gainers</span>
              {topGainers.map((stock) => (
                <div
                  key={stock.tradingCode}
                  onClick={() => onSelectStock(stock.tradingCode)}
                  className="p-2 rounded-lg bg-slate-800/60 hover:bg-slate-800 border border-slate-800 flex items-center justify-between cursor-pointer transition text-xs"
                >
                  <div>
                    <span className="font-bold text-white">{stock.tradingCode}</span>
                    <span className="text-[10px] text-slate-400 ml-2">{stock.sector}</span>
                  </div>
                  <div className="text-right font-mono">
                    <span className="text-white block">BDT {stock.technicals.currentPrice}</span>
                    <span className="text-emerald-400 font-semibold text-[11px]">+{stock.technicals.changePercent}%</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Top Turnover */}
            <div className="space-y-2">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Top Value Traded</span>
              {topTurnover.map((stock) => (
                <div
                  key={stock.tradingCode}
                  onClick={() => onSelectStock(stock.tradingCode)}
                  className="p-2 rounded-lg bg-slate-800/60 hover:bg-slate-800 border border-slate-800 flex items-center justify-between cursor-pointer transition text-xs"
                >
                  <div>
                    <span className="font-bold text-white">{stock.tradingCode}</span>
                    <span className="text-[10px] text-slate-400 ml-2">Score: {stock.score.totalScore}</span>
                  </div>
                  <div className="text-right font-mono">
                    <span className="text-cyan-300 font-semibold text-[11px]">
                      BDT {stock.ohlcvHistory[stock.ohlcvHistory.length - 1]?.turnover ?? 0}M
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800 mt-4 flex flex-col gap-2 text-center">
            <button
              onClick={() => onNavigateTab('orderbook')}
              className="px-3 py-2 rounded-lg bg-cyan-950 hover:bg-cyan-900 border border-cyan-800 text-xs text-cyan-300 font-semibold transition flex items-center justify-center gap-1.5"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>View Highest 20 Volume (Buy & Sell Qty) →</span>
            </button>
            <button
              onClick={() => onNavigateTab('scanner')}
              className="text-xs text-slate-400 hover:text-cyan-300 font-medium transition"
            >
              Open Full Company Scanner ({companies.length} Listed Equities) →
            </button>
          </div>
        </div>
      </div>

      {/* Official Corporate Filings & Disclosures Section */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-cyan-400" />
            <h3 className="text-sm font-semibold text-white">DSE Corporate Disclosures</h3>
          </div>
          <span className="text-xs text-slate-400">Material filings</span>
        </div>

        {overview.recentDisclosures.length === 0 && (
          <div className="p-4 rounded-lg bg-slate-800/40 border border-slate-800 text-xs text-slate-400">
            No disclosures feed is connected yet, so nothing is shown here. See the company pages on dse.com.bd for official filings.
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {overview.recentDisclosures.map((disc, idx) => (
            <div key={idx} className="p-3 rounded-lg bg-slate-800/50 border border-slate-800 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-bold text-white bg-slate-800 px-1.5 py-0.5 rounded border border-slate-700">
                    {disc.tradingCode}
                  </span>
                  <span className="text-slate-400 text-[11px] font-mono">{disc.date}</span>
                </div>
                <h4 className="text-xs font-semibold text-cyan-300 mt-1">{disc.title}</h4>
                <p className="text-xs text-slate-300 mt-1 line-clamp-2">{disc.summary}</p>
              </div>
              <div className="mt-2 text-right">
                <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-400 font-mono">
                  {disc.type}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
