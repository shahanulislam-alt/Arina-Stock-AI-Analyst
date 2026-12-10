import React, { useState, useMemo } from 'react';
import { 
  TrendingUp, Calendar, ShieldCheck, Award, ArrowUpRight, 
  ChevronRight, ChevronDown, CheckCircle2, AlertTriangle, 
  Filter, Search, Download, Layers, DollarSign, Target, Sparkles, Lock
} from 'lucide-react';
import { DseCompanyData, LongTermStockAnalysis, LongTermHorizon } from '../types/dse.js';
import { generateLongTermInvestmentCandidates } from '../utils/longTermEngine.js';
import { UserProfile } from '../types/auth.js';

interface LongTermInvestmentViewProps {
  companies: DseCompanyData[];
  currentUser?: UserProfile | null;
  onOpenPaymentModal?: () => void;
  onSelectCompany?: (code: string) => void;
}

export const LongTermInvestmentView: React.FC<LongTermInvestmentViewProps> = ({
  companies,
  currentUser,
  onOpenPaymentModal,
  onSelectCompany
}) => {
  const [selectedHorizon, setSelectedHorizon] = useState<LongTermHorizon>('3M');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSector, setSelectedSector] = useState<string>('ALL');
  const [selectedRisk, setSelectedRisk] = useState<string>('ALL');
  const [expandedStock, setExpandedStock] = useState<string | null>(null);

  // Generate candidates for both horizons from the latest active companies
  const candidates3M = useMemo(() => {
    return generateLongTermInvestmentCandidates(companies, '3M');
  }, [companies]);

  const candidates6M = useMemo(() => {
    return generateLongTermInvestmentCandidates(companies, '6M');
  }, [companies]);

  const activeCandidates = selectedHorizon === '3M' ? candidates3M : candidates6M;

  // Distinct sectors from current candidates
  const availableSectors = useMemo(() => {
    const set = new Set<string>();
    activeCandidates.forEach(c => set.add(c.sector));
    return Array.from(set).sort();
  }, [activeCandidates]);

  // Filtered list
  const filteredCandidates = useMemo(() => {
    return activeCandidates.filter(item => {
      const matchesSearch = 
        item.tradingCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.companyName.toLowerCase().includes(searchQuery.toLowerCase());
      
      const matchesSector = selectedSector === 'ALL' || item.sector === selectedSector;
      const matchesRisk = selectedRisk === 'ALL' || item.riskRating === selectedRisk;

      return matchesSearch && matchesSector && matchesRisk;
    });
  }, [activeCandidates, searchQuery, selectedSector, selectedRisk]);

  // Aggregate metrics
  const avgProjectedReturn = useMemo(() => {
    if (activeCandidates.length === 0) return 0;
    const total = activeCandidates.reduce((acc, c) => acc + c.projectedReturnPct, 0);
    return (total / activeCandidates.length).toFixed(1);
  }, [activeCandidates]);

  const avgSafetyMargin = useMemo(() => {
    if (activeCandidates.length === 0) return 0;
    const total = activeCandidates.reduce((acc, c) => acc + c.safetyMarginPct, 0);
    return (total / activeCandidates.length).toFixed(1);
  }, [activeCandidates]);

  const toggleExpand = (code: string) => {
    setExpandedStock(prev => (prev === code ? null : code));
  };

  const isPro = 
    currentUser?.membershipTier === 'PRO' || 
    currentUser?.membershipTier === 'INSTITUTIONAL' ||
    currentUser?.membership?.tier === 'PRO' ||
    currentUser?.membership?.tier === 'INSTITUTIONAL';

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 py-6">
      {/* Top Header & Strategy Hero */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-2xl p-6 sm:p-8 text-white shadow-xl border border-indigo-900/40 relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-radial from-indigo-500/10 to-transparent pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                Fundamental Valuation Model
              </span>
              <span className="px-2.5 py-0.5 rounded text-xs font-medium bg-slate-800 text-slate-300 border border-slate-700">
                DSE BST Live Sync
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              Long-Term Investment Stock Analysis
            </h1>
            <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
              Institutional-grade fundamental screening for Dhaka Stock Exchange. Focuses on intrinsic discounted cash flow, 
              EPS acceleration, dividend safety, balance sheet health, and milestone targets mapped over 3-Month and 6-Month holding periods.
            </p>
          </div>

          {/* Horizon Selection Buttons */}
          <div className="flex flex-col sm:flex-row bg-slate-950/80 p-1.5 rounded-xl border border-indigo-800/50 backdrop-blur-md">
            <button
              onClick={() => setSelectedHorizon('3M')}
              className={`flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold transition-all duration-200 ${
                selectedHorizon === '3M'
                  ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-lg shadow-indigo-500/30 ring-1 ring-white/20'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <Calendar className="w-4 h-4" />
              <div className="text-left">
                <div className="font-bold">3 Months Horizon</div>
                <div className="text-[10px] opacity-80 font-normal">Quarterly Momentum & Earnings</div>
              </div>
            </button>
            <button
              onClick={() => setSelectedHorizon('6M')}
              className={`flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold transition-all duration-200 ${
                selectedHorizon === '6M'
                  ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-lg shadow-indigo-500/30 ring-1 ring-white/20'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <Target className="w-4 h-4" />
              <div className="text-left">
                <div className="font-bold">6 Months Horizon</div>
                <div className="text-[10px] opacity-80 font-normal">Semi-Annual Value Compounding</div>
              </div>
            </button>
          </div>
        </div>

        {/* Highlight Strategy Chips */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-indigo-900/60">
          <div className="bg-slate-800/40 rounded-xl p-3 border border-slate-700/50">
            <span className="text-xs text-slate-400 uppercase tracking-wider block font-medium">Selected Horizon</span>
            <span className="text-lg font-bold text-white mt-0.5 block">
              {selectedHorizon === '3M' ? '3 Months (Quarterly)' : '6 Months (Semi-Annual)'}
            </span>
            <span className="text-[11px] text-indigo-300">
              {selectedHorizon === '3M' ? '3 progressive monthly milestones' : '3 bi-monthly strategic targets'}
            </span>
          </div>

          <div className="bg-slate-800/40 rounded-xl p-3 border border-slate-700/50">
            <span className="text-xs text-slate-400 uppercase tracking-wider block font-medium">Avg Projected Upside</span>
            <span className="text-lg font-bold text-emerald-400 mt-0.5 block">
              +{avgProjectedReturn}%
            </span>
            <span className="text-[11px] text-slate-400">Target price vs Current price</span>
          </div>

          <div className="bg-slate-800/40 rounded-xl p-3 border border-slate-700/50">
            <span className="text-xs text-slate-400 uppercase tracking-wider block font-medium">Avg Safety Margin</span>
            <span className="text-lg font-bold text-blue-400 mt-0.5 block">
              {avgSafetyMargin}%
            </span>
            <span className="text-[11px] text-slate-400">Discount to intrinsic fair value</span>
          </div>

          <div className="bg-slate-800/40 rounded-xl p-3 border border-slate-700/50">
            <span className="text-xs text-slate-400 uppercase tracking-wider block font-medium">Screened Candidates</span>
            <span className="text-lg font-bold text-amber-300 mt-0.5 block">
              {filteredCandidates.length} of {activeCandidates.length}
            </span>
            <span className="text-[11px] text-slate-400">Passed strict balance criteria</span>
          </div>
        </div>
      </div>

      {/* Horizon Strategy Guidance Card */}
      <div className="bg-white dark:bg-slate-800 rounded-xl p-5 border border-slate-200 dark:border-slate-700/80 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="p-2.5 rounded-lg bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {selectedHorizon === '3M'
                ? '3-Month Horizon Strategy: Earnings Momentum & Quarterly Expansion'
                : '6-Month Horizon Strategy: Deep Fundamental Compounding & Dividend Capture'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 max-w-3xl leading-relaxed">
              {selectedHorizon === '3M'
                ? 'Targeted at blue chips and growth leaders with near-term earnings catalysts, PEG < 1.4, healthy quarterly EPS acceleration, and accumulation zones positioned near DSE floor/support.'
                : 'Designed for high ROE (>12%), low debt-to-equity (<0.6), resilient cash flow (NOCFPS > 0), and high institutional holdings where intrinsic valuation re-rating unfolds over two full quarters.'}
            </p>
          </div>
        </div>
        {!isPro && onOpenPaymentModal && (
          <button
            onClick={onOpenPaymentModal}
            className="shrink-0 flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-amber-500 hover:bg-amber-600 text-white shadow-sm transition-colors"
          >
            <Lock className="w-3.5 h-3.5" />
            Unlock Institutional Research
          </button>
        )}
      </div>

      {/* Filters & Search Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700/80 shadow-sm">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search code or company name (e.g. SQURPHARMA, BATBC)..."
            className="w-full pl-9 pr-4 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Sector Filter */}
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <Filter className="w-3.5 h-3.5" />
            <select
              value={selectedSector}
              onChange={(e) => setSelectedSector(e.target.value)}
              className="py-1.5 px-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-medium focus:outline-none focus:ring-1 focus:ring-indigo-500"
            >
              <option value="ALL">All Sectors ({activeCandidates.length})</option>
              {availableSectors.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          {/* Risk Rating Filter */}
          <select
            value={selectedRisk}
            onChange={(e) => setSelectedRisk(e.target.value)}
            className="py-1.5 px-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-medium focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
            <option value="ALL">All Risk Profiles</option>
            <option value="CONSERVATIVE_BLUE_CHIP">Conservative Blue Chip</option>
            <option value="MODERATE_GROWTH">Moderate Growth</option>
            <option value="HIGH_CONVICTION_TURNAROUND">Turnaround</option>
          </select>
        </div>
      </div>

      {/* Stock Cards List */}
      <div className="space-y-4">
        {filteredCandidates.length === 0 ? (
          <div className="text-center py-12 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700/80 p-8">
            <Layers className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
            <h3 className="text-base font-bold text-slate-700 dark:text-slate-200">{activeCandidates.length===0?'Verified fundamental coverage unavailable':'No matching stocks found'}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {activeCandidates.length===0?'Long-term valuation is withheld until verified financial inputs are available. See the Fundamental Quality tab for reported evidence.':'Try adjusting your search query, sector, or risk criteria.'}
            </p>
          </div>
        ) : (
          filteredCandidates.map((stock) => {
            const isExpanded = expandedStock === stock.tradingCode;

            return (
              <div 
                key={stock.tradingCode}
                className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700/80 shadow-sm overflow-hidden transition-all duration-200 hover:border-indigo-300 dark:hover:border-indigo-600/60"
              >
                {/* Header Summary Row */}
                <div 
                  onClick={() => toggleExpand(stock.tradingCode)}
                  className="p-5 cursor-pointer flex flex-col lg:flex-row lg:items-center justify-between gap-4 select-none hover:bg-slate-50/70 dark:hover:bg-slate-700/30 transition-colors"
                >
                  {/* Left: Code, Name, Category, Badges */}
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-500 to-blue-700 text-white flex flex-col items-center justify-center font-black shrink-0 shadow-sm">
                      <span className="text-sm leading-none">{stock.fundamentalGrade}</span>
                      <span className="text-[9px] font-normal opacity-80 uppercase tracking-tighter mt-0.5">GRADE</span>
                    </div>

                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-base font-black text-slate-900 dark:text-white tracking-tight">
                          {stock.tradingCode}
                        </span>
                        <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800">
                          Cat {stock.category}
                        </span>
                        <span className="px-2 py-0.5 text-[10px] font-semibold rounded bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                          {stock.sector}
                        </span>
                        <span className={`px-2 py-0.5 text-[10px] font-bold rounded border ${
                          stock.riskRating === 'CONSERVATIVE_BLUE_CHIP'
                            ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                            : stock.riskRating === 'MODERATE_GROWTH'
                            ? 'bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800'
                            : 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                        }`}>
                          {stock.riskRating.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                        {stock.companyName}
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-1 max-w-xl font-normal">
                        {stock.investmentThesis}
                      </div>
                    </div>
                  </div>

                  {/* Middle / Right: Financial Targets */}
                  <div className="flex items-center gap-6 lg:gap-8 justify-between lg:justify-end border-t lg:border-t-0 pt-3 lg:pt-0 border-slate-100 dark:border-slate-700">
                    <div className="text-left lg:text-right">
                      <div className="text-[11px] text-slate-400 font-medium uppercase tracking-wider">Current Price</div>
                      <div className="text-base font-bold text-slate-900 dark:text-white">
                        ৳{stock.currentPrice.toFixed(2)}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        Fair Value: <span className="font-semibold text-slate-700 dark:text-slate-300">৳{stock.fairValueEstimate.toFixed(1)}</span>
                      </div>
                    </div>

                    <div className="text-left lg:text-right">
                      <div className="text-[11px] text-slate-400 font-medium uppercase tracking-wider">Safety Margin</div>
                      <div className="text-base font-bold text-blue-600 dark:text-blue-400">
                        {stock.safetyMarginPct}%
                      </div>
                      <div className="text-[10px] text-slate-500">Discount to FV</div>
                    </div>

                    <div className="text-left lg:text-right">
                      <div className="text-[11px] text-slate-400 font-medium uppercase tracking-wider">
                        {selectedHorizon} Target
                      </div>
                      <div className="text-base font-extrabold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 justify-end">
                        <ArrowUpRight className="w-4 h-4" />
                        ৳{stock.projectedTargetMin.toFixed(1)} – ৳{stock.projectedTargetMax.toFixed(1)}
                      </div>
                      <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                        +{stock.projectedReturnPct}% Upside
                      </div>
                    </div>

                    <div className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-white">
                      {isExpanded ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
                    </div>
                  </div>
                </div>

                {/* Expanded Detailed Analysis */}
                {isExpanded && (
                  <div className="border-t border-slate-100 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-900/40 p-5 space-y-6">
                    {/* Execution & Accumulation Parameters */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="bg-white dark:bg-slate-800 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700">
                        <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider block">
                          Optimal Accumulation Zone
                        </span>
                        <div className="text-sm font-black text-slate-900 dark:text-white mt-1">
                          ৳{stock.accumulationZoneLow.toFixed(2)} – ৳{stock.accumulationZoneHigh.toFixed(2)}
                        </div>
                        <span className="text-[10px] text-slate-500 block mt-0.5">
                          Position during intraday consolidation
                        </span>
                      </div>

                      <div className="bg-white dark:bg-slate-800 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700">
                        <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider block">
                          Invalidation Stop-Loss
                        </span>
                        <div className="text-sm font-black text-rose-600 dark:text-rose-400 mt-1">
                          ৳{stock.invalidationStopLoss.toFixed(2)} (-{stock.invalidationStopLossPct}%)
                        </div>
                        <span className="text-[10px] text-slate-500 block mt-0.5">
                          Structural breakdown safeguard
                        </span>
                      </div>

                      <div className="bg-white dark:bg-slate-800 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700">
                        <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider block">
                          Institutional Float
                        </span>
                        <div className="text-sm font-black text-indigo-600 dark:text-indigo-400 mt-1">
                          {stock.institutionalFloatPct}%
                        </div>
                        <span className="text-[10px] text-slate-500 block mt-0.5">
                          Held by institutions & sponsor directors
                        </span>
                      </div>
                    </div>

                    {/* Milestones Road Map */}
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-indigo-500" />
                        {selectedHorizon} Milestone Pathway & Price Target Progression
                      </h4>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {stock.milestones.map((m, idx) => (
                          <div 
                            key={idx}
                            className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-indigo-100 dark:border-indigo-900/40 relative shadow-sm"
                          >
                            <div className="flex items-center justify-between">
                              <span className="px-2 py-0.5 text-[10px] font-extrabold rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
                                Month {m.month}
                              </span>
                              <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                                +{m.projectedReturnPct}%
                              </span>
                            </div>
                            <div className="text-sm font-bold text-slate-900 dark:text-white mt-2">
                              {m.label}
                            </div>
                            <div className="text-base font-black text-indigo-600 dark:text-indigo-400 mt-0.5">
                              ৳{m.targetPrice.toFixed(2)}
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                              {m.keyCatalyst}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Financial & Valuation Metric Grid */}
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-indigo-500" />
                        Fundamental Metrics & Multiples
                      </h4>
                      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-2">
                        <div className="bg-white dark:bg-slate-800 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-center">
                          <span className="text-[10px] text-slate-400 block font-medium">P/E</span>
                          <span className="text-xs font-bold text-slate-900 dark:text-white mt-0.5 block">
                            {stock.valuationMetrics.pe}x
                          </span>
                        </div>
                        <div className="bg-white dark:bg-slate-800 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-center">
                          <span className="text-[10px] text-slate-400 block font-medium">Sector P/E</span>
                          <span className="text-xs font-bold text-slate-900 dark:text-white mt-0.5 block">
                            {stock.valuationMetrics.sectorPe}x
                          </span>
                        </div>
                        <div className="bg-white dark:bg-slate-800 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-center">
                          <span className="text-[10px] text-slate-400 block font-medium">PEG Ratio</span>
                          <span className="text-xs font-bold text-slate-900 dark:text-white mt-0.5 block">
                            {stock.valuationMetrics.pegRatio}
                          </span>
                        </div>
                        <div className="bg-white dark:bg-slate-800 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-center">
                          <span className="text-[10px] text-slate-400 block font-medium">P/B Ratio</span>
                          <span className="text-xs font-bold text-slate-900 dark:text-white mt-0.5 block">
                            {stock.valuationMetrics.pb}x
                          </span>
                        </div>
                        <div className="bg-white dark:bg-slate-800 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-center">
                          <span className="text-[10px] text-slate-400 block font-medium">NAV</span>
                          <span className="text-xs font-bold text-slate-900 dark:text-white mt-0.5 block">
                            ৳{stock.valuationMetrics.nav.toFixed(1)}
                          </span>
                        </div>
                        <div className="bg-white dark:bg-slate-800 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-center">
                          <span className="text-[10px] text-slate-400 block font-medium">Div Yield</span>
                          <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 mt-0.5 block">
                            {stock.valuationMetrics.dividendYield}%
                          </span>
                        </div>
                        <div className="bg-white dark:bg-slate-800 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-center">
                          <span className="text-[10px] text-slate-400 block font-medium">ROE</span>
                          <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 mt-0.5 block">
                            {stock.valuationMetrics.roe}%
                          </span>
                        </div>
                        <div className="bg-white dark:bg-slate-800 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-center">
                          <span className="text-[10px] text-slate-400 block font-medium">Debt/Equity</span>
                          <span className="text-xs font-bold text-slate-900 dark:text-white mt-0.5 block">
                            {stock.valuationMetrics.debtToEquity}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Catalysts & Downside Risks */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="bg-emerald-50/50 dark:bg-emerald-950/20 p-4 rounded-xl border border-emerald-200 dark:border-emerald-900/40">
                        <h5 className="text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5 mb-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                          Key Growth Catalysts
                        </h5>
                        <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                          {stock.catalysts.map((cat, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <span className="text-emerald-500 font-bold">•</span>
                              <span>{cat}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="bg-rose-50/50 dark:bg-rose-950/20 p-4 rounded-xl border border-rose-200 dark:border-rose-900/40">
                        <h5 className="text-xs font-bold text-rose-800 dark:text-rose-300 flex items-center gap-1.5 mb-2">
                          <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                          Key Risks & Structural Headwinds
                        </h5>
                        <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                          {stock.risks.map((risk, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <span className="text-rose-500 font-bold">•</span>
                              <span>{risk}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div className="flex items-center justify-between pt-2">
                      <div className="text-[11px] text-slate-400">
                        Recommendation horizon: <span className="font-semibold text-slate-700 dark:text-slate-300">{stock.horizon} Holding Period</span>
                      </div>
                      {onSelectCompany && (
                        <button
                          onClick={() => onSelectCompany(stock.tradingCode)}
                          className="px-4 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition-colors"
                        >
                          View Full Intraday Technicals & Order Book
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
