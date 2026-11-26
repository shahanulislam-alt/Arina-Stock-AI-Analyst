import React from 'react';
import {
  TrendingUp,
  TrendingDown,
  Activity,
  Layers,
  DollarSign,
  ChevronRight,
  Flame,
  Award,
} from 'lucide-react';
import { DseCompanyData, MarketOverviewData } from '../types/dse.js';
import { UserProfile } from '../types/auth.js';

interface MarketLeaderboardProps {
  overview: MarketOverviewData;
  companies: DseCompanyData[];
  user: UserProfile;
  onSelectStock: (code: string) => void;
}

export const MarketLeaderboard: React.FC<MarketLeaderboardProps> = ({
  overview,
  companies,
  user,
  onSelectStock,
}) => {
  const isPositiveDsex = overview.dsexChange >= 0;

  // Top gainers/losers: only instruments that actually traded in the latest session.
  const tradedCompanies = companies.filter((c) => {
    const last = c.ohlcvHistory[c.ohlcvHistory.length - 1];
    return !!last && !last.synthetic && last.volume > 0;
  });
  const advancingList = tradedCompanies.filter((c) => c.technicals.changePercent > 0);
  const decliningList = tradedCompanies.filter((c) => c.technicals.changePercent < 0);

  // Breadth numbers come from ONE place (the market overview) so every widget shows the same figures.
  const advancingCount = overview.advancing;
  const decliningCount = overview.declining;
  const unchangedCount = overview.unchanged;
  const totalActiveTraded = overview.advancing + overview.declining + overview.unchanged;
  const indicesOk = overview.indicesAvailable !== false;
  const totalsOk = overview.totalsSource !== 'UNAVAILABLE';

  const top3Gainers = [...advancingList]
    .sort((a, b) => b.technicals.changePercent - a.technicals.changePercent)
    .slice(0, 3);

  const top3Losers = [...decliningList]
    .sort((a, b) => a.technicals.changePercent - b.technicals.changePercent)
    .slice(0, 3);

  // 1 Crore = 10 Million BDT in Bangladesh
  const turnoverCr = (overview.totalTurnoverMn / 10).toFixed(2);

  return (
    <div className="bg-gradient-to-r from-slate-950 via-[#0B132B] to-slate-950 border-b border-cyan-900/40 shadow-lg px-4 py-3">
      <div className="max-w-7xl mx-auto flex flex-col gap-2.5">
        {/* Top Mini Header with User Welcome */}
        <div className="flex items-center justify-between text-xs pb-1.5 border-b border-slate-800/80">
          <div className="flex items-center gap-2">
            <span className="flex h-2 w-2 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <span className="font-mono text-[11px] font-bold tracking-wider text-cyan-300 uppercase flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-cyan-400" />
              Authenticated Real-Time Market Leaderboard
            </span>
          </div>
          <div className="text-[11px] text-slate-400 font-mono hidden sm:flex items-center gap-2">
            <span>Terminal Analyst:</span>
            <span className="text-white font-semibold bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
              {user.name} ({user.role || 'Quant Analyst'})
            </span>
          </div>
        </div>

        {/* Real-Time DSE Market Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 font-mono">
          {/* 1. DSEX Benchmark Index */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-2.5 flex flex-col justify-between hover:border-slate-700 transition shadow-sm">
            <div className="text-[10px] text-slate-400 font-sans font-medium flex items-center justify-between">
              <span>DSEX Benchmark</span>
              <Activity className="w-3 h-3 text-cyan-400" />
            </div>
            <div className="mt-1">
              <div className="text-sm sm:text-base font-bold text-white tracking-tight">
                {indicesOk ? overview.dsex.toFixed(2) : 'N/A'}
              </div>
              <div
                className={`text-[11px] font-bold flex items-center gap-0.5 mt-0.5 ${
                  isPositiveDsex ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {indicesOk ? (
                  <>
                    {isPositiveDsex ? '▲ +' : '▼ '}
                    {overview.dsexChange.toFixed(2)} ({isPositiveDsex ? '+' : ''}
                    {overview.dsexChangePct.toFixed(2)}%)
                  </>
                ) : (
                  'Index unavailable'
                )}
              </div>
            </div>
          </div>

          {/* 2. Top Gainers & Advancing Count */}
          <div className="bg-slate-900/90 border border-emerald-950/60 rounded-xl p-2.5 flex flex-col justify-between hover:border-emerald-800/80 transition shadow-sm">
            <div className="text-[10px] text-emerald-400 font-sans font-medium flex items-center justify-between">
              <span className="flex items-center gap-1">
                <TrendingUp className="w-3 h-3 text-emerald-400" />
                Top Gainers (+{advancingCount})
              </span>
              <span className="text-[9px] px-1 py-0.2 rounded bg-emerald-950 text-emerald-300 border border-emerald-800 font-mono">
                Advancing
              </span>
            </div>
            <div className="mt-1 space-y-0.5 text-[10px]">
              {top3Gainers.length > 0 ? (
                top3Gainers.map((g) => (
                  <div
                    key={g.tradingCode}
                    onClick={() => onSelectStock(g.tradingCode)}
                    className="flex items-center justify-between cursor-pointer hover:text-cyan-300 text-slate-300 transition"
                  >
                    <span className="font-bold truncate max-w-[65px]">{g.tradingCode}</span>
                    <span className="text-emerald-400 font-semibold">
                      +{g.technicals.changePercent.toFixed(2)}%
                    </span>
                  </div>
                ))
              ) : (
                <div className="text-slate-500">None Advancing</div>
              )}
            </div>
          </div>

          {/* 3. Top Losers & Declining Count */}
          <div className="bg-slate-900/90 border border-rose-950/60 rounded-xl p-2.5 flex flex-col justify-between hover:border-rose-800/80 transition shadow-sm">
            <div className="text-[10px] text-rose-400 font-sans font-medium flex items-center justify-between">
              <span className="flex items-center gap-1">
                <TrendingDown className="w-3 h-3 text-rose-400" />
                Top Losers (-{decliningCount})
              </span>
              <span className="text-[9px] px-1 py-0.2 rounded bg-rose-950 text-rose-300 border border-rose-800 font-mono">
                Declining
              </span>
            </div>
            <div className="mt-1 space-y-0.5 text-[10px]">
              {top3Losers.length > 0 ? (
                top3Losers.map((l) => (
                  <div
                    key={l.tradingCode}
                    onClick={() => onSelectStock(l.tradingCode)}
                    className="flex items-center justify-between cursor-pointer hover:text-cyan-300 text-slate-300 transition"
                  >
                    <span className="font-bold truncate max-w-[65px]">{l.tradingCode}</span>
                    <span className="text-rose-400 font-semibold">
                      {l.technicals.changePercent.toFixed(2)}%
                    </span>
                  </div>
                ))
              ) : (
                <div className="text-slate-500">None Declining</div>
              )}
            </div>
          </div>

          {/* 4. Unchanged / Neutral Companies */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-2.5 flex flex-col justify-between hover:border-slate-700 transition shadow-sm">
            <div className="text-[10px] text-slate-400 font-sans font-medium flex items-center justify-between">
              <span>Unchanged Counters</span>
              <span className="w-2 h-2 rounded bg-slate-500"></span>
            </div>
            <div className="mt-1">
              <div className="text-sm sm:text-base font-bold text-slate-200">
                {unchangedCount} <span className="text-xs font-normal text-slate-500 font-sans">equities</span>
              </div>
              <div className="text-[10px] text-slate-400 font-sans mt-0.5">
                {((unchangedCount / Math.max(1, totalActiveTraded)) * 100).toFixed(1)}% of traded issues
              </div>
            </div>
          </div>

          {/* 5. Total Active Companies Traded */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-2.5 flex flex-col justify-between hover:border-slate-700 transition shadow-sm">
            <div className="text-[10px] text-slate-400 font-sans font-medium flex items-center justify-between">
              <span>Active Companies</span>
              <Layers className="w-3 h-3 text-cyan-400" />
            </div>
            <div className="mt-1">
              <div className="text-sm sm:text-base font-bold text-cyan-300">
                {totalActiveTraded} <span className="text-xs font-normal text-slate-500 font-sans">counters</span>
              </div>
              <div className="text-[10px] text-emerald-400 font-sans mt-0.5">
                issues traded in the session
              </div>
            </div>
          </div>

          {/* 6. Total Market Turnover */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-2.5 flex flex-col justify-between hover:border-slate-700 transition shadow-sm">
            <div className="text-[10px] text-slate-400 font-sans font-medium flex items-center justify-between">
              <span>Market Turnover</span>
              <DollarSign className="w-3 h-3 text-amber-400" />
            </div>
            <div className="mt-1">
              <div className="text-sm sm:text-base font-bold text-amber-300">
                {totalsOk ? `BDT ${turnoverCr} Cr` : 'N/A'}
              </div>
              <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                {totalsOk ? `${overview.totalTurnoverMn.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Mn BDT` : 'Totals unavailable'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
