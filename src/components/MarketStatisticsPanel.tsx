import React from 'react';
import { MarketOverviewData } from '../types/dse.js';
import { getDhakaTime } from '../utils/marketSession.js';
import { useLanguage } from '../context/LanguageContext.js';
import { TrendingDown, TrendingUp, Sparkles, Activity } from 'lucide-react';

interface MarketStatisticsPanelProps {
  overview?: MarketOverviewData;
  className?: string;
}

export const MarketStatisticsPanel: React.FC<MarketStatisticsPanelProps> = ({
  overview,
  className = '',
}) => {
  const { t } = useLanguage();
  const dhaka = getDhakaTime();

  // Everything shown here comes from the market overview, which is built from real DSE data.
  // There are NO fallback numbers: when DSE data is missing the card shows N/A.
  const indicesOk = !!overview && overview.indicesAvailable !== false;
  const totalsOk = !!overview && overview.totalsSource !== 'UNAVAILABLE';
  const fmt2 = (n: number) =>
    n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const dsexVal = overview?.dsex ?? 0;
  const dsexPct = overview?.dsexChangePct ?? 0;
  const ds30Val = overview?.ds30 ?? 0;
  const ds30Pct = overview?.ds30ChangePct ?? 0;
  const dsesVal = overview?.dses ?? 0;
  const dsesPct = overview?.dsesChangePct ?? 0;

  const sessionValueMn = totalsOk && overview ? fmt2(overview.totalTurnoverMn) : 'N/A';
  const volumeShares = totalsOk && overview?.totalVolumeShares != null ? overview.totalVolumeShares.toLocaleString('en-US') : 'N/A';
  const totalTrades = totalsOk && overview ? overview.totalTrades.toLocaleString('en-US') : 'N/A';
  // Market cap is in BDT million; above 1,000,000 mn show it in trillions so it always fits.
  const marketCapMn =
    overview?.marketCapMn != null
      ? overview.marketCapMn >= 1_000_000
        ? `${(overview.marketCapMn / 1_000_000).toFixed(2)} Tn`
        : `${fmt2(overview.marketCapMn)} mn`
      : 'N/A';

  const adv = overview?.advancing ?? 0;
  const dec = overview?.declining ?? 0;
  const unc = overview?.unchanged ?? 0;

  const eodDate = overview?.marketDate ? `Data for ${overview.marketDate}` : 'Date unavailable';

  /** Arrow + colour follow the real sign of the change (green up, red down, grey flat). */
  const IndexChange = ({ pct, small }: { pct: number; small?: boolean }) => {
    if (!indicesOk) return <div className="text-xs font-mono text-slate-500 mt-0.5">unavailable</div>;
    const up = pct > 0;
    const down = pct < 0;
    const colour = up ? 'text-[#22C55E]' : down ? 'text-[#EF4444]' : 'text-slate-400';
    return (
      <div className={`${small ? 'text-xs' : 'text-xs sm:text-sm'} font-bold font-mono ${colour} flex items-center gap-1 mt-0.5`}>
        <span>{up ? '↑' : down ? '↓' : '→'}</span>
        <span>{Math.abs(pct).toFixed(2)}%</span>
      </div>
    );
  };

  return (
    <div
      className={`relative w-full rounded-2xl bg-[#0F1216] border border-cyan-500/20 shadow-[0_12px_40px_rgba(0,0,0,0.8),0_0_25px_rgba(6,182,212,0.06)] overflow-hidden p-5 sm:p-7 ${className}`}
    >
      {/* Background Subtle Glowing Neural Network Connections */}
      <div className="absolute inset-0 pointer-events-none opacity-25">
        <svg
          className="w-full h-full"
          xmlns="http://www.w3.org/2000/svg"
          width="100%"
          height="100%"
        >
          <defs>
            <radialGradient id="neural-glow" cx="15%" cy="20%" r="50%">
              <stop offset="0%" stopColor="#06B6D4" stopOpacity="0.18" />
              <stop offset="50%" stopColor="#10B981" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#0F1216" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="right-glow" cx="85%" cy="30%" r="50%">
              <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#0F1216" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="100%" height="100%" fill="url(#neural-glow)" />
          <rect width="100%" height="100%" fill="url(#right-glow)" />

          {/* Neural grid lines */}
          <g stroke="rgba(6,182,212,0.14)" strokeWidth="0.75" strokeDasharray="3 6">
            <line x1="80" y1="30" x2="260" y2="70" />
            <line x1="260" y1="70" x2="480" y2="40" />
            <line x1="480" y1="40" x2="720" y2="85" />
            <line x1="720" y1="85" x2="980" y2="35" />
            <line x1="980" y1="35" x2="1200" y2="75" />
            <line x1="160" y1="120" x2="380" y2="160" />
            <line x1="380" y1="160" x2="620" y2="130" />
            <line x1="620" y1="130" x2="900" y2="170" />
            <line x1="260" y1="70" x2="380" y2="160" />
            <line x1="480" y1="40" x2="620" y2="130" />
            <line x1="720" y1="85" x2="900" y2="170" />
          </g>

          {/* Neural nodes */}
          <g fill="#06B6D4">
            <circle cx="80" cy="30" r="2" opacity="0.6" />
            <circle cx="260" cy="70" r="2.5" opacity="0.9" />
            <circle cx="480" cy="40" r="2" opacity="0.7" />
            <circle cx="720" cy="85" r="3" opacity="0.9" />
            <circle cx="980" cy="35" r="2" opacity="0.6" />
            <circle cx="1200" cy="75" r="2.5" opacity="0.8" />
            <circle cx="380" cy="160" r="2" opacity="0.5" />
            <circle cx="620" cy="130" r="2.5" opacity="0.8" />
            <circle cx="900" cy="170" r="2" opacity="0.6" />
          </g>
        </svg>
      </div>

      {/* TOP ROW: BRANDING (Left) + STREAMLINED HEADER DATA (Right) */}
      <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 pb-6 border-b border-slate-800/80">
        {/* BRANDING: Official Logo + "ARINA" + "STOCK AI ANALYSIS" */}
        <div className="flex items-center gap-4">
          <div className="relative group shrink-0">
            {/* Subtle glowing halo */}
            <div className="absolute -inset-1 bg-gradient-to-r from-cyan-500 via-teal-400 to-emerald-400 rounded-2xl blur-md opacity-60 group-hover:opacity-90 transition duration-500 animate-pulse"></div>
            <img
              src="/assets/aistudio/Gemini_Generated_Image_zdy8fizdy8fizdy8_5237aa74.jfif"
              alt="ARINA Stock AI Analysis Logo"
              className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-xl object-cover border border-cyan-400/50 shadow-[0_0_20px_rgba(6,182,212,0.4)]"
            />
          </div>

          <div className="flex flex-col">
            <div className="flex items-center gap-2.5">
              <span className="text-2xl sm:text-3xl font-extrabold text-white tracking-wider font-sans leading-none">
                {t('arinaBrand', 'ARINA')}
              </span>
              <span className="px-2 py-0.5 text-[9px] font-black uppercase tracking-wider rounded bg-gradient-to-r from-cyan-500/20 to-emerald-500/20 text-cyan-300 border border-cyan-500/40">
                PRO AI
              </span>
            </div>
            <span className="text-[11px] sm:text-xs font-semibold text-slate-200 tracking-[0.2em] uppercase mt-1 leading-tight">
              {t('arinaSubtitle', 'STOCK AI ANALYSIS')}
            </span>
            <span className="text-[10px] text-cyan-400/80 font-mono mt-0.5">
              Dhaka Stock Exchange · Bangladesh (BDT ৳)
            </span>
          </div>
        </div>

        {/* STREAMLINED HEADER DATA ROW: DSEi, Index Changes, and TOTAL SESSION VALUE */}
        <div className="flex flex-wrap items-center gap-6 sm:gap-8 lg:gap-10">
          {/* DSEi Benchmark */}
          <div className="flex flex-col">
            <span className="text-xs font-bold font-mono uppercase tracking-wider text-white">
              DSEX
            </span>
            <div className="text-2xl sm:text-3xl font-extrabold font-mono text-white tracking-tight mt-0.5">
              {indicesOk ? fmt2(dsexVal) : 'N/A'}
            </div>
            <IndexChange pct={dsexPct} />
          </div>

          {/* Secondary Indices (DS30 & DSES) */}
          <div className="flex items-center gap-6 sm:border-l sm:border-slate-800/80 sm:pl-6">
            <div className="flex flex-col">
              <span className="text-xs font-bold font-mono uppercase tracking-wider text-slate-400">
                DS30
              </span>
              <div className="text-xl sm:text-2xl font-bold font-mono text-white tracking-tight mt-0.5">
                {indicesOk ? fmt2(ds30Val) : 'N/A'}
              </div>
              <IndexChange pct={ds30Pct} small />
            </div>

            <div className="flex flex-col">
              <span className="text-xs font-bold font-mono uppercase tracking-wider text-slate-400">
                DSES
              </span>
              <div className="text-xl sm:text-2xl font-bold font-mono text-white tracking-tight mt-0.5">
                {indicesOk ? fmt2(dsesVal) : 'N/A'}
              </div>
              <IndexChange pct={dsesPct} small />
            </div>
          </div>

          {/* TOTAL SESSION VALUE */}
          <div className="flex flex-col border-l border-slate-800/80 pl-6 sm:pl-8">
            <span className="text-xs font-bold uppercase tracking-wider text-white">
              {t('totalSessionValue', 'TOTAL SESSION VALUE')}
            </span>
            <div className="text-2xl sm:text-3xl font-extrabold font-mono text-white tracking-tight mt-0.5">
              {sessionValueMn === 'N/A' ? 'N/A' : `BDT ${sessionValueMn} mn`}
            </div>
            <span className="text-xs text-slate-400 mt-0.5">
              Total traded value{overview?.totalsSource === 'SUM_OF_ROWS' ? ' (sum of live rows)' : ''}
            </span>
          </div>
        </div>
      </div>

      {/* MAIN DATA GRID: 4-Column Glassmorphism Cards with Neon-Blue/Green Glowing Borders */}
      <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-4 gap-4 sm:gap-5 mt-6">
        {/* CARD 1: VOLUME */}
        <div className="relative rounded-2xl bg-[#131720]/80 backdrop-blur-md border border-cyan-500/30 hover:border-cyan-400/60 p-5 sm:p-6 shadow-[0_8px_30px_rgba(0,0,0,0.5),0_0_15px_rgba(6,182,212,0.06)] hover:shadow-[0_8px_35px_rgba(0,0,0,0.6),0_0_25px_rgba(6,182,212,0.18)] transition-all duration-300 group flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-white">
              {t('volumeLabel', 'VOLUME')}
            </span>
            <span className="w-2 h-2 rounded-full bg-cyan-400/80 group-hover:scale-125 transition-transform"></span>
          </div>
          <div className="text-2xl sm:text-3xl font-black font-mono text-white tracking-tight my-1 break-words min-w-0">
            {volumeShares}
          </div>
          <div className="text-xs font-medium text-slate-300 mt-2 flex items-center justify-between">
            <span>{t('shares', 'shares')}</span>
            <span className="text-[10px] text-cyan-400/70 font-mono">DSE Main Board</span>
          </div>
        </div>

        {/* CARD 2: TRADES */}
        <div className="relative rounded-2xl bg-[#131720]/80 backdrop-blur-md border border-cyan-500/30 hover:border-emerald-400/60 p-5 sm:p-6 shadow-[0_8px_30px_rgba(0,0,0,0.5),0_0_15px_rgba(16,185,129,0.06)] hover:shadow-[0_8px_35px_rgba(0,0,0,0.6),0_0_25px_rgba(16,185,129,0.18)] transition-all duration-300 group flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-white">
              {t('tradesLabel', 'TRADES')}
            </span>
            <span className="w-2 h-2 rounded-full bg-emerald-400/80 group-hover:scale-125 transition-transform"></span>
          </div>
          <div className="text-2xl sm:text-3xl font-black font-mono text-white tracking-tight my-1 break-words min-w-0">
            {totalTrades}
          </div>
          <div className="text-xs font-medium text-slate-300 mt-2 flex items-center justify-between">
            <span>{t('executions', 'executions')}</span>
            <span className="text-[10px] text-emerald-400/70 font-mono">Completed Orders</span>
          </div>
        </div>

        {/* CARD 3: MARKET CAP */}
        <div className="relative rounded-2xl bg-[#131720]/80 backdrop-blur-md border border-cyan-500/30 hover:border-cyan-400/60 p-5 sm:p-6 shadow-[0_8px_30px_rgba(0,0,0,0.5),0_0_15px_rgba(6,182,212,0.06)] hover:shadow-[0_8px_35px_rgba(0,0,0,0.6),0_0_25px_rgba(6,182,212,0.18)] transition-all duration-300 group flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-white">
              {t('marketCapLabel', 'MARKET CAP')}
            </span>
            <span className="w-2 h-2 rounded-full bg-teal-400/80 group-hover:scale-125 transition-transform"></span>
          </div>
          <div className="text-2xl sm:text-3xl font-black font-mono text-white tracking-tight my-1 break-words min-w-0">
            {marketCapMn === 'N/A' ? 'N/A' : `BDT ${marketCapMn}`}
          </div>
          <div className="text-xs font-medium text-slate-300 mt-2 font-mono flex items-center justify-between">
            <span>{eodDate}</span>
            <span className="text-[10px] text-teal-400/70">Aggregate Equities</span>
          </div>
        </div>

        {/* CARD 4: BREADTH */}
        <div className="relative rounded-2xl bg-[#131720]/80 backdrop-blur-md border border-cyan-500/30 hover:border-emerald-400/60 p-5 sm:p-6 shadow-[0_8px_30px_rgba(0,0,0,0.5),0_0_15px_rgba(16,185,129,0.06)] hover:shadow-[0_8px_35px_rgba(0,0,0,0.6),0_0_25px_rgba(16,185,129,0.18)] transition-all duration-300 group flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-white">
              {t('breadthLabel', 'BREADTH')}
            </span>
            <div className="flex items-center gap-1 text-[10px] text-slate-400 font-mono">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
              <span className="w-1.5 h-1.5 rounded-full bg-white"></span>
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black font-mono tracking-tight my-1 flex flex-wrap items-baseline min-w-0">
            <span className="text-[#22C55E]">{adv}</span>
            <span className="text-slate-400 mx-2 text-xl font-bold">/</span>
            <span className="text-[#EF4444]">{dec}</span>
            <span className="text-slate-400 mx-2 text-xl font-bold">/</span>
            <span className="text-white">{unc}</span>
          </div>
          <div className="text-xs font-medium text-slate-300 mt-2 font-mono flex items-center justify-between">
            <span>advancing / declining / unchanged</span>
            <span className="text-[10px] text-emerald-400/70 font-mono">
              {((adv / (adv + dec + unc || 1)) * 100).toFixed(0)}% Adv
            </span>
          </div>
        </div>
      </div>

      {/* DATA PROVENANCE: where the numbers come from and how fresh they are (no fake ticker) */}
      <div className="relative z-10 mt-6 pt-3">
        <div className="relative w-full h-[2px] bg-slate-800 overflow-hidden mb-3">
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-cyan-400 via-emerald-400 to-transparent opacity-80 animate-pulse"></div>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] font-mono text-slate-400">
          <span className="flex items-center gap-1.5 text-cyan-400 font-bold uppercase tracking-wider">
            <Activity className="w-3.5 h-3.5" />
            DATA SOURCE
          </span>
          <span>
            Indices: {overview?.indicesAvailable === false ? 'unavailable' : overview?.indicesAsOf === 'LIVE' ? 'DSE live' : `DSE official (${overview?.indicesAsOf ?? 'n/a'})`}
          </span>
          <span>
            Totals: {overview?.totalsSource === 'DSE_OFFICIAL' ? 'DSE official' : overview?.totalsSource === 'SUM_OF_ROWS' ? 'sum of live rows' : 'unavailable'}
          </span>
          <span>Last DSE fetch: {overview?.lastSuccessfulFetchBst ?? 'never'}</span>
          {overview?.freshnessStatus === 'STALE' && (
            <span className="text-amber-400 font-bold">STALE: DSE feed unavailable{overview.feedError ? ` (${overview.feedError.slice(0, 80)})` : ''}</span>
          )}
          {overview?.historyHasSyntheticCandles && (
            <span className="text-amber-400">History for indicators contains estimated candles</span>
          )}
        </div>
      </div>
    </div>
  );
};
