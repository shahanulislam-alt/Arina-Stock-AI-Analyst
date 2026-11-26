import React, { useState, useMemo } from 'react';
import {
  Search, X, Check, Star, Sparkles, Sliders, Layers, TrendingUp,
  Activity, BarChart2, Eye, EyeOff, RotateCcw, Info
} from 'lucide-react';
import { INDICATOR_CATALOG, IndicatorDefinition } from '../data/indicatorCatalog.js';

interface IndicatorSelectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeIndicatorIds: string[];
  onToggleIndicator: (indicatorId: string) => void;
  onResetDefaults: () => void;
}

export const IndicatorSelectionModal: React.FC<IndicatorSelectionModalProps> = ({
  isOpen,
  onClose,
  activeIndicatorIds,
  onToggleIndicator,
  onResetDefaults,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGroup, setSelectedGroup] = useState<string>('ALL');
  const [selectedType, setSelectedType] = useState<'ALL' | 'OVERLAY' | 'OSCILLATOR' | 'VOLUME'>('ALL');
  const [favorites, setFavorites] = useState<string[]>(['2w-high-low', 'bollinger-bands', 'relative-strength-index', 'macd', 'supertrend', 'vwap']);

  const toggleFavorite = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const alphabetGroups = useMemo(() => {
    const groups = new Set<string>();
    INDICATOR_CATALOG.forEach((ind) => groups.add(ind.group));
    return ['ALL', 'Featured', ...Array.from(groups).filter((g) => g !== 'Featured').sort()];
  }, []);

  const filteredIndicators = useMemo(() => {
    return INDICATOR_CATALOG.filter((ind) => {
      // Search
      const matchesSearch =
        ind.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        ind.shortName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        ind.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        ind.category.toLowerCase().includes(searchQuery.toLowerCase());

      // Group
      const matchesGroup =
        selectedGroup === 'ALL' ||
        (selectedGroup === 'FAVORITES' && favorites.includes(ind.id)) ||
        ind.group === selectedGroup;

      // Type
      const matchesType = selectedType === 'ALL' || ind.type === selectedType;

      return matchesSearch && matchesGroup && matchesType;
    });
  }, [searchQuery, selectedGroup, selectedType, favorites]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-150">
      <div
        className="w-full max-w-4xl bg-[#1e222d] border border-slate-700 rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700/80 bg-[#161a25]">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 flex items-center justify-center font-bold">
              fx
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <span>Indicators, Metrics & Strategies</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-cyan-950 text-cyan-400 border border-cyan-800">
                  {INDICATOR_CATALOG.length} Available
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Official StockNow & TradingView technical indicator library for DSE
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onResetDefaults}
              className="flex items-center gap-1 px-2.5 py-1 text-xs text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg border border-slate-700 transition"
              title="Reset to default 6 indicators (MA14, BB, Vol, RSI, MACD)"
            >
              <RotateCcw className="w-3 h-3" />
              <span className="hidden sm:inline">Reset Defaults</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Search Bar */}
        <div className="p-4 border-b border-slate-800 bg-[#131722]/50 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search 2 Week High/Low, SuperTrend, RSI, Bollinger, Ichimoku, Volume..."
              className="w-full bg-[#1e222d] border border-slate-700 text-white rounded-xl pl-10 pr-4 py-2 text-xs sm:text-sm focus:outline-none focus:border-cyan-500 transition placeholder:text-slate-500"
              autoFocus
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Type Filters */}
          <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0">
            {(['ALL', 'OVERLAY', 'OSCILLATOR', 'VOLUME'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setSelectedType(t)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                  selectedType === t
                    ? 'bg-cyan-600 text-white shadow-sm'
                    : 'bg-slate-800/80 text-slate-400 hover:text-white hover:bg-slate-700'
                }`}
              >
                {t === 'ALL' ? 'All Types' : t === 'OVERLAY' ? 'Price Overlays' : t === 'OSCILLATOR' ? 'Sub-Panes' : 'Volume'}
              </button>
            ))}
          </div>
        </div>

        {/* Alphabetical Quick-Jump Tabs */}
        <div className="px-4 py-2 border-b border-slate-800 bg-[#161a25]/90 flex items-center gap-1.5 overflow-x-auto text-xs scrollbar-thin">
          <button
            onClick={() => setSelectedGroup('ALL')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition whitespace-nowrap ${
              selectedGroup === 'ALL'
                ? 'bg-cyan-500 text-slate-950 font-black'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            ALL ({INDICATOR_CATALOG.length})
          </button>

          <button
            onClick={() => setSelectedGroup('FAVORITES')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold transition whitespace-nowrap ${
              selectedGroup === 'FAVORITES'
                ? 'bg-amber-500 text-slate-950 font-black'
                : 'text-amber-400 hover:bg-slate-800'
            }`}
          >
            <Star className="w-3 h-3 fill-amber-400" />
            <span>Favorites ({favorites.length})</span>
          </button>

          <button
            onClick={() => setSelectedGroup('Featured')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold transition whitespace-nowrap ${
              selectedGroup === 'Featured'
                ? 'bg-emerald-500 text-slate-950 font-black'
                : 'text-emerald-400 hover:bg-slate-800'
            }`}
          >
            <Sparkles className="w-3 h-3" />
            <span>2 Week High/Low (Featured)</span>
          </button>

          <div className="h-4 w-px bg-slate-700 mx-1 flex-shrink-0" />

          {alphabetGroups
            .filter((g) => g !== 'ALL' && g !== 'Featured')
            .map((letter) => {
              const count = INDICATOR_CATALOG.filter((i) => i.group === letter).length;
              return (
                <button
                  key={letter}
                  onClick={() => setSelectedGroup(letter)}
                  className={`px-2 py-0.5 rounded text-[11px] font-mono transition ${
                    selectedGroup === letter
                      ? 'bg-cyan-500 text-slate-950 font-bold'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800'
                  }`}
                  title={`${count} indicators starting with ${letter}`}
                >
                  {letter}
                </button>
              );
            })}
        </div>

        {/* Active Indicators Bar */}
        <div className="px-6 py-2.5 bg-slate-900/60 border-b border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-300">
              Active on chart ({activeIndicatorIds.length}):
            </span>
            <div className="flex flex-wrap items-center gap-1.5 max-w-xl">
              {activeIndicatorIds.map((id) => {
                const ind = INDICATOR_CATALOG.find((i) => i.id === id);
                return (
                  <span
                    key={id}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800 text-[11px] font-medium"
                  >
                    <span>{ind?.shortName || id}</span>
                    <button
                      onClick={() => onToggleIndicator(id)}
                      className="hover:text-rose-400 text-cyan-500"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                );
              })}
            </div>
          </div>

          <span className="text-[11px] text-slate-500">
            Showing {filteredIndicators.length} indicators
          </span>
        </div>

        {/* Indicator List (Scrollable) */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-800/60 p-2 sm:p-4 space-y-1">
          {filteredIndicators.length === 0 ? (
            <div className="py-16 text-center text-slate-500">
              <Info className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm font-medium">No indicators match &ldquo;{searchQuery}&rdquo;</p>
              <p className="text-xs mt-1">Try another search keyword or switch group category filter</p>
            </div>
          ) : (
            filteredIndicators.map((ind) => {
              const isActive = activeIndicatorIds.includes(ind.id);
              const isFav = favorites.includes(ind.id);
              const isFeatured = ind.id === '2w-high-low';

              return (
                <div
                  key={ind.id}
                  onClick={() => onToggleIndicator(ind.id)}
                  className={`flex items-start sm:items-center justify-between gap-3 p-3 rounded-xl cursor-pointer transition border ${
                    isActive
                      ? 'bg-cyan-950/40 border-cyan-500/50 text-white'
                      : isFeatured
                      ? 'bg-emerald-950/20 border-emerald-500/40 hover:bg-emerald-950/30'
                      : 'hover:bg-slate-800/60 border-transparent hover:border-slate-700/60'
                  }`}
                >
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <button
                      onClick={(e) => toggleFavorite(e, ind.id)}
                      className="p-1 text-slate-500 hover:text-amber-400 transition mt-0.5 sm:mt-0"
                      title={isFav ? 'Remove from favorites' : 'Add to favorites'}
                    >
                      <Star
                        className={`w-4 h-4 ${isFav ? 'text-amber-400 fill-amber-400' : ''}`}
                      />
                    </button>

                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-white leading-tight">
                          {ind.name}
                        </span>

                        {isFeatured && (
                          <span className="px-2 py-0.2 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                            ★ REQUESTED FEATURE
                          </span>
                        )}

                        <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-slate-800 text-slate-300 border border-slate-700">
                          {ind.shortName}
                        </span>

                        <span
                          className={`px-1.5 py-0.2 rounded text-[9px] font-bold ${
                            ind.type === 'OVERLAY'
                              ? 'bg-purple-900/40 text-purple-300 border border-purple-700/50'
                              : ind.type === 'OSCILLATOR'
                              ? 'bg-blue-900/40 text-blue-300 border border-blue-700/50'
                              : 'bg-emerald-900/40 text-emerald-300 border border-emerald-700/50'
                          }`}
                        >
                          {ind.type}
                        </span>

                        <span className="px-1.5 py-0.2 rounded text-[9px] bg-slate-800/80 text-slate-400">
                          {ind.category}
                        </span>

                        {ind.isEngineCalculated && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-cyan-900/30 text-cyan-300 border border-cyan-800/40">
                            LIVE MATH
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-400 mt-1 line-clamp-2">
                        {ind.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleIndicator(ind.id);
                      }}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                        isActive
                          ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30'
                          : 'bg-cyan-600 hover:bg-cyan-500 text-slate-950'
                      }`}
                    >
                      {isActive ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Active (Remove)</span>
                        </>
                      ) : (
                        <>
                          <span>Add to Chart</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3 border-t border-slate-700/80 bg-[#161a25] flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Select any indicator to overlay onto the DSE candlestick chart</span>
          </div>

          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold transition"
          >
            Apply & Close
          </button>
        </div>
      </div>
    </div>
  );
};
