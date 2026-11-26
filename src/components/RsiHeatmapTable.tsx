import React, { useState, useMemo } from 'react';
import {
  Flame,
  Search,
  Filter,
  ArrowUpDown,
  TrendingUp,
  TrendingDown,
  AlertCircle,
  Eye,
  CheckCircle,
  BarChart2,
  Sparkles,
  Layers,
  Bell,
} from 'lucide-react';
import { DseCompanyData } from '../types/dse.js';
import {
  buildRsiCompanyItems,
  calculateRsiSummary,
  filterAndSortRsiItems,
  RsiFilterTab,
  RsiSortField,
  RsiCompanyItem,
} from '../utils/rsiHeatmap.js';

interface RsiHeatmapTableProps {
  companies: DseCompanyData[];
  selectedCode: string;
  onSelectCode: (code: string) => void;
  onOpenAlertModal?: (code: string) => void;
}

export const RsiHeatmapTable: React.FC<RsiHeatmapTableProps> = ({
  companies,
  selectedCode,
  onSelectCode,
  onOpenAlertModal,
}) => {
  const [filterTab, setFilterTab] = useState<RsiFilterTab>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<RsiSortField>('RSI_ASC');
  const [displayMode, setDisplayMode] = useState<'TABLE' | 'TILES'>('TABLE');

  // Enriched items and summary statistics
  const allItems = useMemo(() => buildRsiCompanyItems(companies), [companies]);
  const summary = useMemo(() => calculateRsiSummary(allItems), [allItems]);

  // Filtered and sorted items
  const filteredItems = useMemo(
    () => filterAndSortRsiItems(allItems, filterTab, searchQuery, sortField),
    [allItems, filterTab, searchQuery, sortField]
  );

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-6 shadow-xl">
      {/* Title & Introduction */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <Flame className="w-5 h-5" />
            </span>
            <h2 className="text-lg font-bold text-white tracking-wide">
              Market-Wide RSI Heatmap & Momentum Universe
            </h2>
          </div>
          <p className="text-xs text-slate-400 mt-1 max-w-3xl leading-relaxed">
            Wilder's 14-period Relative Strength Index across all{' '}
            <span className="text-cyan-400 font-semibold">{allItems.length}</span> DSE-listed equities.
            Highlighted for immediate identification of <span className="text-emerald-400 font-semibold">Oversold (&lt;30)</span> reversal setups and{' '}
            <span className="text-rose-400 font-semibold">Overbought (&gt;70)</span> exhaustion zones.
          </p>
        </div>

        {/* Display mode toggle */}
        <div className="flex items-center gap-1 bg-slate-950 p-1 border border-slate-800 rounded-lg self-start">
          <button
            onClick={() => setDisplayMode('TABLE')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition ${
              displayMode === 'TABLE'
                ? 'bg-slate-800 text-cyan-400 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Detailed Table
          </button>
          <button
            onClick={() => setDisplayMode('TILES')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition ${
              displayMode === 'TILES'
                ? 'bg-slate-800 text-cyan-400 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Heat Tiles Grid
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {/* Oversold */}
        <div
          onClick={() => setFilterTab('OVERSOLD')}
          className={`cursor-pointer rounded-xl p-3.5 border transition-all ${
            filterTab === 'OVERSOLD'
              ? 'bg-emerald-950/60 border-emerald-500 shadow-lg shadow-emerald-950/50'
              : 'bg-emerald-950/20 border-emerald-900/40 hover:border-emerald-700/60'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-emerald-400 font-medium">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              Oversold (&lt;30)
            </span>
            <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-emerald-900/60 border border-emerald-700 text-emerald-300">
              Reversal Zone
            </span>
          </div>
          <div className="text-2xl font-black text-emerald-300 font-mono mt-2">
            {summary.oversoldCount}
          </div>
          <div className="text-[11px] text-emerald-400/80 mt-1">
            {summary.totalCompanies > 0
              ? `${((summary.oversoldCount / summary.totalCompanies) * 100).toFixed(1)}% of market`
              : '0%'}
            {summary.lowestRsiItem && (
              <span className="ml-1 text-slate-400">
                (Lowest: <strong className="text-emerald-300">{summary.lowestRsiItem.code}</strong> @ {summary.lowestRsiItem.rsi})
              </span>
            )}
          </div>
        </div>

        {/* Overbought */}
        <div
          onClick={() => setFilterTab('OVERBOUGHT')}
          className={`cursor-pointer rounded-xl p-3.5 border transition-all ${
            filterTab === 'OVERBOUGHT'
              ? 'bg-rose-950/60 border-rose-500 shadow-lg shadow-rose-950/50'
              : 'bg-rose-950/20 border-rose-900/40 hover:border-rose-700/60'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-rose-400 font-medium">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-rose-400"></span>
              Overbought (&gt;70)
            </span>
            <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-rose-900/60 border border-rose-700 text-rose-300">
              Pullback Risk
            </span>
          </div>
          <div className="text-2xl font-black text-rose-300 font-mono mt-2">
            {summary.overboughtCount}
          </div>
          <div className="text-[11px] text-rose-400/80 mt-1">
            {summary.totalCompanies > 0
              ? `${((summary.overboughtCount / summary.totalCompanies) * 100).toFixed(1)}% of market`
              : '0%'}
            {summary.highestRsiItem && (
              <span className="ml-1 text-slate-400">
                (Highest: <strong className="text-rose-300">{summary.highestRsiItem.code}</strong> @ {summary.highestRsiItem.rsi})
              </span>
            )}
          </div>
        </div>

        {/* Neutral */}
        <div
          onClick={() => setFilterTab('NEUTRAL')}
          className={`cursor-pointer rounded-xl p-3.5 border transition-all ${
            filterTab === 'NEUTRAL'
              ? 'bg-slate-800/80 border-cyan-500 shadow-lg'
              : 'bg-slate-950/40 border-slate-800 hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-slate-400 font-medium">
            <span>Neutral (30–70)</span>
            <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
              Range
            </span>
          </div>
          <div className="text-2xl font-black text-slate-200 font-mono mt-2">
            {summary.neutralCount}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {summary.totalCompanies > 0
              ? `${((summary.neutralCount / summary.totalCompanies) * 100).toFixed(1)}% of market`
              : '0%'}
          </div>
        </div>

        {/* Market Median & Avg */}
        <div className="rounded-xl p-3.5 bg-slate-950/40 border border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-400 font-medium">
            <span>Market Avg RSI</span>
            <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-slate-800 text-cyan-400">
              14-Day Wilder
            </span>
          </div>
          <div className="text-2xl font-black text-cyan-400 font-mono mt-2">
            {summary.averageRsi ?? 'N/A'}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Median RSI: <strong className="text-slate-200">{summary.medianRsi ?? 'N/A'}</strong>
          </div>
        </div>
      </div>

      {/* Visual Spectrum Color Legend */}
      <div className="bg-slate-950 border border-slate-800/80 rounded-lg p-3 text-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 text-slate-400 font-semibold uppercase tracking-wider text-[11px]">
          <BarChart2 className="w-3.5 h-3.5 text-cyan-400" />
          <span>RSI Zones Legend:</span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-emerald-500 shadow shadow-emerald-500/50"></span>
            <span className="text-emerald-400 font-bold">&lt; 30 Oversold</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-cyan-600"></span>
            <span className="text-cyan-400">30 - 45 Weak/Pullback</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-slate-500"></span>
            <span className="text-slate-300">45 - 55 Equilibrium</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-amber-500"></span>
            <span className="text-amber-400">55 - 70 Momentum</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-rose-500 shadow shadow-rose-500/50"></span>
            <span className="text-rose-400 font-bold">&gt; 70 Overbought</span>
          </div>
        </div>
      </div>

      {/* Filter and Search Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1">
        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setFilterTab('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
              filterTab === 'ALL'
                ? 'bg-slate-800 text-white border-slate-600 shadow'
                : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
            }`}
          >
            All Stocks ({allItems.length})
          </button>
          <button
            onClick={() => setFilterTab('OVERSOLD')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition flex items-center gap-1.5 ${
              filterTab === 'OVERSOLD'
                ? 'bg-emerald-950 text-emerald-300 border-emerald-500 shadow-md'
                : 'bg-slate-950 text-emerald-400/90 border-slate-800 hover:border-emerald-800'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
            Oversold &lt;30 ({summary.oversoldCount})
          </button>
          <button
            onClick={() => setFilterTab('OVERBOUGHT')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition flex items-center gap-1.5 ${
              filterTab === 'OVERBOUGHT'
                ? 'bg-rose-950 text-rose-300 border-rose-500 shadow-md'
                : 'bg-slate-950 text-rose-400/90 border-slate-800 hover:border-rose-800'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-rose-400"></span>
            Overbought &gt;70 ({summary.overboughtCount})
          </button>
          <button
            onClick={() => setFilterTab('NEUTRAL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
              filterTab === 'NEUTRAL'
                ? 'bg-slate-800 text-cyan-300 border-cyan-600 shadow'
                : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
            }`}
          >
            Neutral 30–70 ({summary.neutralCount})
          </button>
        </div>

        {/* Search & Sort Dropdowns */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Search Input */}
          <div className="relative min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search code, name, sector..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
            />
          </div>

          {/* Sort Selector */}
          <div className="flex items-center gap-1 bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs">
            <ArrowUpDown className="w-3 h-3 text-slate-400 mr-1" />
            <span className="text-slate-400 hidden sm:inline">Sort:</span>
            <select
              value={sortField}
              onChange={(e) => setSortField(e.target.value as RsiSortField)}
              className="bg-transparent text-white font-medium focus:outline-none cursor-pointer"
            >
              <option value="RSI_ASC" className="bg-slate-900 text-white">
                RSI: Lowest First (Oversold)
              </option>
              <option value="RSI_DESC" className="bg-slate-900 text-white">
                RSI: Highest First (Overbought)
              </option>
              <option value="CHANGE_DESC" className="bg-slate-900 text-white">
                % Change: Highest First
              </option>
              <option value="VOLUME_DESC" className="bg-slate-900 text-white">
                Volume: Highest First
              </option>
              <option value="SYMBOL_ASC" className="bg-slate-900 text-white">
                Symbol: A to Z
              </option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Content: TABLE VIEW */}
      {displayMode === 'TABLE' && (
        <div className="overflow-x-auto rounded-lg border border-slate-800">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-950/80 text-[11px] uppercase tracking-wider text-slate-400 font-semibold border-b border-slate-800">
                <th className="py-3 px-3">Company / Sector</th>
                <th className="py-3 px-3 text-right">LTP (BDT)</th>
                <th className="py-3 px-3 text-right">Change %</th>
                <th className="py-3 px-3 text-right">Volume / RV</th>
                <th className="py-3 px-4 text-center">RSI (14) Indicator</th>
                <th className="py-3 px-4">Relative Strength Gauge (0 - 100)</th>
                <th className="py-3 px-3 text-center">Zone / Status</th>
                <th className="py-3 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-xs">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    No companies match the selected RSI filter or search criteria.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const isSelected = item.tradingCode === selectedCode;
                  const isOversold = item.rsi !== null && item.rsi < 30;
                  const isOverbought = item.rsi !== null && item.rsi > 70;
                  const rsiVal = item.rsi ?? 50;

                  return (
                    <tr
                      key={item.tradingCode}
                      onClick={() => onSelectCode(item.tradingCode)}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-cyan-950/40 border-l-2 border-l-cyan-400'
                          : isOversold
                          ? 'hover:bg-emerald-950/20 bg-emerald-950/5'
                          : isOverbought
                          ? 'hover:bg-rose-950/20 bg-rose-950/5'
                          : 'hover:bg-slate-800/40'
                      }`}
                    >
                      {/* Company Info */}
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white tracking-wide group-hover:text-cyan-400">
                            {item.tradingCode}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 font-semibold">
                            Cat {item.category}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 truncate max-w-[180px]">
                          {item.companyName}
                        </div>
                        <div className="text-[10px] text-slate-500">{item.sector}</div>
                      </td>

                      {/* LTP */}
                      <td className="py-3 px-3 text-right font-mono font-semibold text-white">
                        {item.ltp.toFixed(2)}
                      </td>

                      {/* Change % */}
                      <td className="py-3 px-3 text-right font-mono">
                        <span
                          className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded font-bold text-xs ${
                            item.changePercent > 0
                              ? 'bg-emerald-950 text-emerald-400 border border-emerald-800/60'
                              : item.changePercent < 0
                              ? 'bg-rose-950 text-rose-400 border border-rose-800/60'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {item.changePercent > 0 ? '+' : ''}
                          {item.changePercent.toFixed(2)}%
                        </span>
                      </td>

                      {/* Volume & Relative Volume */}
                      <td className="py-3 px-3 text-right font-mono text-slate-300">
                        <div>{item.volume.toLocaleString()}</div>
                        <div className="text-[10px] text-slate-400 font-sans">
                          RV: <span className="text-cyan-300">{item.relativeVolume}x</span>
                        </div>
                      </td>

                      {/* RSI Numeric Cell with Heat Highlighting */}
                      <td className="py-3 px-4 text-center">
                        <div
                          className={`inline-block px-3 py-1 rounded-lg border font-mono font-bold text-sm tracking-wide ${
                            isOversold
                              ? 'bg-emerald-950/80 border-emerald-500 text-emerald-300 shadow-md shadow-emerald-950/40'
                              : isOverbought
                              ? 'bg-rose-950/80 border-rose-500 text-rose-300 shadow-md shadow-rose-950/40'
                              : item.zone.category === 'BULLISH'
                              ? 'bg-amber-950/40 border-amber-600/60 text-amber-300'
                              : item.zone.category === 'BEARISH'
                              ? 'bg-cyan-950/30 border-cyan-800/50 text-cyan-300'
                              : 'bg-slate-800/60 border-slate-700 text-slate-200'
                          }`}
                        >
                          {item.rsi !== null ? item.rsi.toFixed(1) : 'N/A'}
                        </div>
                      </td>

                      {/* Visual Gauge Bar (0 - 100) */}
                      <td className="py-3 px-4">
                        <div className="w-full min-w-[140px] max-w-[200px]">
                          {/* Scale with 30 & 70 threshold markers */}
                          <div className="relative h-2.5 bg-slate-800 rounded-full overflow-hidden border border-slate-700">
                            {/* Threshold Guides: 30% and 70% lines */}
                            <div
                              className="absolute top-0 bottom-0 left-[30%] w-0.5 bg-emerald-500/60 z-10"
                              title="Oversold Line (30)"
                            />
                            <div
                              className="absolute top-0 bottom-0 left-[70%] w-0.5 bg-rose-500/60 z-10"
                              title="Overbought Line (70)"
                            />

                            {/* Active Fill Bar */}
                            <div
                              className={`h-full transition-all duration-300 ${item.zone.barColor}`}
                              style={{ width: `${Math.min(100, Math.max(0, rsiVal))}%` }}
                            />
                          </div>

                          {/* Gauge helper labels */}
                          <div className="flex justify-between text-[9px] text-slate-500 font-mono mt-1 px-0.5">
                            <span className="text-emerald-400 font-semibold">0 (OS: &lt;30)</span>
                            <span className="text-slate-400">50</span>
                            <span className="text-rose-400 font-semibold">100 (OB: &gt;70)</span>
                          </div>
                        </div>
                      </td>

                      {/* Zone Status Badge */}
                      <td className="py-3 px-3 text-center">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-md text-[11px] font-bold border uppercase tracking-wider ${item.zone.badgeBg} ${item.zone.badgeBorder} ${item.zone.badgeTextClass}`}
                        >
                          {item.zone.badgeText}
                        </span>
                      </td>

                      {/* Action */}
                      <td className="py-3 px-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {onOpenAlertModal && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenAlertModal(item.tradingCode);
                              }}
                              className="inline-flex items-center justify-center p-1.5 rounded bg-slate-800 hover:bg-cyan-900/60 text-cyan-400 hover:text-cyan-200 border border-slate-700 transition"
                              title={`Set custom RSI threshold alert for ${item.tradingCode}`}
                            >
                              <Bell className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectCode(item.tradingCode);
                              // Smooth scroll to top of technical chart
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold transition ${
                              isSelected
                                ? 'bg-cyan-600 text-white'
                                : 'bg-slate-800 hover:bg-cyan-600/30 text-slate-300 hover:text-cyan-300 border border-slate-700'
                            }`}
                          >
                            <Eye className="w-3 h-3" />
                            <span>{isSelected ? 'Active' : 'Inspect'}</span>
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
      )}

      {/* Alternate Content: HEAT TILES GRID VIEW */}
      {displayMode === 'TILES' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
          {filteredItems.map((item) => {
            const isSelected = item.tradingCode === selectedCode;
            const isOversold = item.rsi !== null && item.rsi < 30;
            const isOverbought = item.rsi !== null && item.rsi > 70;

            let tileBorder = 'border-slate-800';
            let tileBg = 'bg-slate-950';

            if (isOversold) {
              tileBorder = 'border-emerald-500/80 ring-1 ring-emerald-500/30';
              tileBg = 'bg-gradient-to-br from-emerald-950/70 to-slate-950';
            } else if (isOverbought) {
              tileBorder = 'border-rose-500/80 ring-1 ring-rose-500/30';
              tileBg = 'bg-gradient-to-br from-rose-950/70 to-slate-950';
            } else if (item.zone.category === 'BULLISH') {
              tileBorder = 'border-amber-600/50';
              tileBg = 'bg-gradient-to-br from-amber-950/30 to-slate-950';
            }

            return (
              <div
                key={item.tradingCode}
                onClick={() => {
                  onSelectCode(item.tradingCode);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`p-2.5 rounded-lg border cursor-pointer transition-all hover:scale-[1.02] ${tileBg} ${tileBorder} ${
                  isSelected ? 'ring-2 ring-cyan-400' : ''
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <span className="font-bold text-white text-xs">{item.tradingCode}</span>
                    {onOpenAlertModal && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenAlertModal(item.tradingCode);
                        }}
                        className="text-slate-500 hover:text-cyan-400 transition p-0.5 rounded hover:bg-slate-800"
                        title={`Set RSI threshold alert for ${item.tradingCode}`}
                      >
                        <Bell className="w-2.5 h-2.5" />
                      </button>
                    )}
                  </div>
                  <span
                    className={`text-[10px] font-mono px-1 py-0.2 rounded font-bold ${
                      isOversold
                        ? 'text-emerald-400 bg-emerald-950 border border-emerald-800'
                        : isOverbought
                        ? 'text-rose-400 bg-rose-950 border border-rose-800'
                        : 'text-slate-400'
                    }`}
                  >
                    {item.rsi !== null ? item.rsi.toFixed(1) : '--'}
                  </span>
                </div>

                <div className="text-[10px] text-slate-400 truncate mt-0.5">{item.sector}</div>

                <div className="flex items-center justify-between mt-2 pt-1 border-t border-slate-800/50 text-[11px] font-mono">
                  <span className="text-slate-300">{item.ltp.toFixed(1)}</span>
                  <span
                    className={`font-semibold ${
                      item.changePercent >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {item.changePercent > 0 ? '+' : ''}
                    {item.changePercent.toFixed(1)}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Heatmap Insights & Methodology Footer */}
      <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 text-xs text-slate-400 space-y-2">
        <div className="flex items-center gap-1.5 text-cyan-400 font-bold uppercase tracking-wider text-[11px]">
          <Sparkles className="w-3.5 h-3.5" />
          <span>DSE Quantitative Trading Note on RSI Signals:</span>
        </div>
        <p className="leading-relaxed">
          • <strong className="text-emerald-300">Oversold Signals (&lt; 30):</strong> In the Dhaka Stock Exchange market structure, extreme oversold levels often represent capitulation selling or circuit-floor pressure. Combine with <strong>Relative Volume (RV &gt; 1.5x)</strong> and bullish divergences for swing reversal confirmation.
        </p>
        <p className="leading-relaxed">
          • <strong className="text-rose-300">Overbought Signals (&gt; 70):</strong> In strong sector momentum rallies, stocks may remain overbought for extended sessions before mean-reversion. Tighten trailing stops or consider scaling out into liquidity.
        </p>
      </div>
    </div>
  );
};
