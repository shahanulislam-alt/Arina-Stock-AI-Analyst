import React, { useState, useMemo } from 'react';
import {
  Award,
  TrendingUp,
  Search,
  Filter,
  Download,
  BarChart2,
  CheckCircle2,
  AlertTriangle,
  Target,
  ExternalLink,
  Info,
  ShieldCheck,
  Settings,
  Bell
} from 'lucide-react';
import { DseCompanyData } from '../types/dse.js';
import { analyzeRsiMacdStockStrict, RsiMacdScanResult } from '../utils/rsiMacdScannerEngine.js';

interface PotentialBullishCandidateViewProps {
  companies: DseCompanyData[];
  onSelectStock: (code: string) => void;
  isSubscribed: boolean;
  onOpenPayment: () => void;
}

export const PotentialBullishCandidateView: React.FC<PotentialBullishCandidateViewProps> = ({
  companies,
  onSelectStock,
  isSubscribed,
  onOpenPayment,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [crossoverAgeFilter, setCrossoverAgeFilter] = useState<string>('ONE-DAY CONFIRMED');
  const [minRsi, setMinRsi] = useState<number>(45);
  const [maxRsi, setMaxRsi] = useState<number>(60);
  const [minRvol, setMinRvol] = useState<number>(1.0);
  const [categoryAOnly, setCategoryAOnly] = useState<boolean>(false);
  const [excludeMutualFunds, setExcludeMutualFunds] = useState<boolean>(false);
  const [excludeZCategory, setExcludeZCategory] = useState<boolean>(false);
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [selectedStockForModal, setSelectedStockForModal] = useState<RsiMacdScanResult | null>(null);

  // Scan all companies using strict engine
  const scanResults = useMemo(() => {
    return companies.map((c) => analyzeRsiMacdStockStrict(c));
  }, [companies]);

  const filteredCandidates = useMemo(() => {
    return scanResults.filter((c) => {
      const matchSearch =
        c.tradingCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.companyName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.sector.toLowerCase().includes(searchTerm.toLowerCase());

      if (!matchSearch) return false;

      if (c.rsi < minRsi || c.rsi > maxRsi) return false;
      if (c.rvol20 < minRvol) return false;

      if (categoryAOnly && c.category !== 'A') return false;
      if (excludeMutualFunds && c.sector.toLowerCase().includes('mutual fund')) return false;
      if (excludeZCategory && c.category === 'Z') return false;

      if (crossoverAgeFilter !== 'ALL' && c.crossoverAge !== crossoverAgeFilter) {
        return false;
      }

      return true;
    }).sort((a, b) => {
      // Prioritize Potential Bullish Candidates, then Bullish Score
      if (a.candidateClassification === 'POTENTIAL BULLISH STOCK CANDIDATE' && b.candidateClassification !== 'POTENTIAL BULLISH STOCK CANDIDATE') return -1;
      if (b.candidateClassification === 'POTENTIAL BULLISH STOCK CANDIDATE' && a.candidateClassification !== 'POTENTIAL BULLISH STOCK CANDIDATE') return 1;
      return b.bullishScore - a.bullishScore;
    });
  }, [scanResults, searchTerm, crossoverAgeFilter, minRsi, maxRsi, minRvol, categoryAOnly, excludeMutualFunds, excludeZCategory]);

  const potentialCount = scanResults.filter((c) => c.candidateClassification === 'POTENTIAL BULLISH STOCK CANDIDATE').length;

  return (
    <div className="space-y-6 pb-12 animate-fadeIn">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-950 via-[#0B132B] to-slate-950 border border-cyan-900/60 rounded-2xl p-5 sm:p-6 shadow-2xl relative overflow-hidden">
        <div className="absolute right-0 top-0 w-80 h-80 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="px-2.5 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 uppercase tracking-widest flex items-center gap-1">
                <Award className="w-3 h-3 text-cyan-400" />
                DSE DAILY TIMEFRAME (1D) SCANNER
              </span>
              <span className="px-2.5 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                {potentialCount} QUALIFIED CANDIDATES
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2.5 tracking-tight font-sans">
              <TrendingUp className="w-6 h-6 text-cyan-400" />
              Potential Bullish Stock Candidate
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-3xl">
              Strict quantitative screener evaluating RSI(14) 45–60, one-day confirmed MACD bullish crossover, volume exceeding the previous 20-day average, and candlestick/price confirmation.
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => setShowSettings(!showSettings)}
              className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-2 border border-slate-700 shadow transition"
            >
              <Settings className="w-4 h-4 text-cyan-400" />
              <span>{showSettings ? 'Hide Filters' : 'Configurable Filters'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Configurable Filters Drawer */}
      {showSettings && (
        <div className="bg-slate-900/95 border border-cyan-500/40 rounded-2xl p-5 shadow-2xl space-y-4 animate-slideDown">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-white font-mono flex items-center gap-2">
              <Filter className="w-4 h-4 text-cyan-400" />
              Scanner Parameters & Filter Settings
            </h3>
            <button
              onClick={() => {
                setMinRsi(45);
                setMaxRsi(60);
                setMinRvol(1.0);
                setCrossoverAgeFilter('ONE-DAY CONFIRMED');
                setCategoryAOnly(false);
                setExcludeMutualFunds(false);
                setExcludeZCategory(false);
              }}
              className="text-[11px] text-cyan-400 hover:underline"
            >
              Reset to Defaults
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="space-y-1.5">
              <label className="text-slate-300 font-medium">RSI Range: [{minRsi} – {maxRsi}]</label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  value={minRsi}
                  onChange={(e) => setMinRsi(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white font-mono text-xs"
                />
                <span className="text-slate-500">to</span>
                <input
                  type="number"
                  value={maxRsi}
                  onChange={(e) => setMaxRsi(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white font-mono text-xs"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-slate-300 font-medium">Minimum RVOL20</label>
              <select
                value={minRvol}
                onChange={(e) => setMinRvol(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white font-mono text-xs"
              >
                <option value="1.0">RVOL &gt; 1.00 (Above Avg)</option>
                <option value="1.2">RVOL &gt; 1.20</option>
                <option value="1.5">RVOL &gt; 1.50 (Preferred)</option>
                <option value="2.0">RVOL &gt; 2.00 (Strong)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-slate-300 font-medium">MACD Crossover Age</label>
              <select
                value={crossoverAgeFilter}
                onChange={(e) => setCrossoverAgeFilter(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white font-mono text-xs"
              >
                <option value="ONE-DAY CONFIRMED">One-Day Confirmed (Default)</option>
                <option value="FRESH CROSS">Fresh Cross (Latest)</option>
                <option value="TWO-DAY CONFIRMED">Two-Day Confirmed</option>
                <option value="ALL">All Confirmed Signals</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-2 border-t border-slate-800 text-xs">
            <label className="flex items-center gap-2 cursor-pointer text-slate-300">
              <input
                type="checkbox"
                checked={categoryAOnly}
                onChange={(e) => setCategoryAOnly(e.target.checked)}
                className="rounded bg-slate-950 border-slate-800 text-cyan-500 w-4 h-4"
              />
              <span>A-Category Only</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer text-slate-300">
              <input
                type="checkbox"
                checked={excludeMutualFunds}
                onChange={(e) => setExcludeMutualFunds(e.target.checked)}
                className="rounded bg-slate-950 border-slate-800 text-cyan-500 w-4 h-4"
              />
              <span>Exclude Mutual Funds</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer text-slate-300">
              <input
                type="checkbox"
                checked={excludeZCategory}
                onChange={(e) => setExcludeZCategory(e.target.checked)}
                className="rounded bg-slate-950 border-slate-800 text-cyan-500 w-4 h-4"
              />
              <span>Exclude Z-Category</span>
            </label>
          </div>
        </div>
      )}

      {/* Control Bar */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div className="relative min-w-[285px] flex-1">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search by Ticker, Company Name or Sector..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
          />
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-300">
          <span className="font-mono">Timeframe: <strong className="text-cyan-400">Daily (1D)</strong></span>
          <span className="font-mono">Filter: <strong className="text-cyan-400">{crossoverAgeFilter}</strong></span>
        </div>
      </div>

      {/* Results Dashboard Table */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl shadow-xl overflow-hidden">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart2 className="w-4 h-4 text-cyan-400" />
            <span className="text-xs font-bold text-white uppercase tracking-wider font-mono">
              Potential Bullish Stock Candidate Table ({filteredCandidates.length} Securities)
            </span>
          </div>
          <span className="text-[11px] text-slate-400 font-mono">
            Prioritizing One-Day Confirmed Setups sorted by Bullish Score
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-950/80 text-slate-400 uppercase font-mono text-[10px] border-b border-slate-800 tracking-wider">
                <th className="py-3 px-3">Ticker</th>
                <th className="py-3 px-3">Company Name</th>
                <th className="py-3 px-3 text-right">Last Price</th>
                <th className="py-3 px-3 text-right">Change %</th>
                <th className="py-3 px-3 text-center">RSI(14)</th>
                <th className="py-3 px-3 text-center">Prev RSI</th>
                <th className="py-3 px-3 text-right">MACD</th>
                <th className="py-3 px-3 text-right">Signal</th>
                <th className="py-3 px-3 text-right">Histogram</th>
                <th className="py-3 px-3 text-center">Cross Date</th>
                <th className="py-3 px-3 text-center">Age (Candles)</th>
                <th className="py-3 px-3 text-right">Volume</th>
                <th className="py-3 px-3 text-right">Avg Vol 20</th>
                <th className="py-3 px-3 text-center">RVOL20</th>
                <th className="py-3 px-3 text-right">MA14</th>
                <th className="py-3 px-3">Candle Pattern</th>
                <th className="py-3 px-3 text-center">Score</th>
                <th className="py-3 px-3">Classification</th>
                <th className="py-3 px-3">Risk Warning</th>
                <th className="py-3 px-3 text-center">Analyze</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-sans">
              {filteredCandidates.map((c) => {
                const isPotential = c.candidateClassification === 'POTENTIAL BULLISH STOCK CANDIDATE';
                return (
                  <tr
                    key={c.tradingCode}
                    className={`hover:bg-slate-800/50 transition ${
                      isPotential ? 'bg-cyan-950/20' : ''
                    }`}
                  >
                    <td className="py-3 px-3 font-mono font-bold text-cyan-300">{c.tradingCode}</td>
                    <td className="py-3 px-3 font-medium text-white truncate max-w-[130px]">{c.companyName}</td>
                    <td className="py-3 px-3 text-right font-mono font-semibold text-white">৳{c.lastClose.toFixed(2)}</td>
                    <td className={`py-3 px-3 text-right font-mono ${c.changePercent >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {c.changePercent >= 0 ? '+' : ''}{c.changePercent.toFixed(2)}%
                    </td>
                    <td className="py-3 px-3 text-center font-mono font-bold text-cyan-300">{c.rsi.toFixed(1)}</td>
                    <td className="py-3 px-3 text-center font-mono text-slate-400">{c.previousRsi.toFixed(1)}</td>
                    <td className="py-3 px-3 text-right font-mono text-slate-200">{c.macdValue}</td>
                    <td className="py-3 px-3 text-right font-mono text-slate-200">{c.macdSignal}</td>
                    <td className="py-3 px-3 text-right font-mono font-semibold text-emerald-400">+{c.histogram}</td>
                    <td className="py-3 px-3 text-center font-mono text-slate-300">{c.crossoverDate}</td>
                    <td className="py-3 px-3 text-center font-mono font-bold text-amber-400">{c.crossoverAgeCandles}</td>
                    <td className="py-3 px-3 text-right font-mono text-slate-200">{(c.volume / 1000).toFixed(1)}K</td>
                    <td className="py-3 px-3 text-right font-mono text-slate-400">{(c.avgVolume20 / 1000).toFixed(1)}K</td>
                    <td className="py-3 px-3 text-center font-mono font-bold text-cyan-400">{c.rvol20}x</td>
                    <td className="py-3 px-3 text-right font-mono text-slate-200">৳{c.ma14}</td>
                    <td className="py-3 px-3 text-slate-300 truncate max-w-[120px]">{c.candlePattern}</td>
                    <td className="py-3 px-3 text-center font-mono font-bold text-emerald-300">{c.bullishScore}</td>
                    <td className="py-3 px-3">
                      <span className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                        isPotential
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : 'bg-slate-800 text-slate-400'
                      }`}>
                        {c.candidateClassification}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-slate-400 text-[11px] truncate max-w-[150px]" title={c.riskWarning}>
                      {c.riskWarning}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <button
                        onClick={() => setSelectedStockForModal(c)}
                        className="px-2.5 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-medium text-xs flex items-center gap-1 mx-auto transition shadow"
                      >
                        <span>Analyze</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Analysis Modal */}
      {selectedStockForModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden">
            <div className="p-4 border-b border-slate-800 bg-slate-950 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-cyan-500/25 text-cyan-300 border border-cyan-500/40 font-mono font-bold text-sm">
                  {selectedStockForModal.tradingCode}
                </div>
                <div>
                  <h3 className="font-bold text-white text-sm">{selectedStockForModal.companyName}</h3>
                  <p className="text-[11px] text-slate-400 font-mono">Classification: {selectedStockForModal.candidateClassification}</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedStockForModal(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg bg-slate-800"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs text-slate-300">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 block font-mono">Buy Zone</span>
                  <span className="font-bold text-white font-mono text-sm">৳{selectedStockForModal.buyZoneMin.toFixed(1)}–{selectedStockForModal.buyZoneMax.toFixed(1)}</span>
                </div>
                <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-emerald-400 block font-mono">Target (+15%)</span>
                  <span className="font-bold text-emerald-300 font-mono text-sm">৳{selectedStockForModal.target15Pct.toFixed(1)}</span>
                </div>
                <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-rose-400 block font-mono">Stop Loss</span>
                  <span className="font-bold text-rose-300 font-mono text-sm">৳{selectedStockForModal.stopLoss.toFixed(1)}</span>
                </div>
                <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-cyan-400 block font-mono">RVOL20</span>
                  <span className="font-bold text-cyan-300 font-mono text-sm">{selectedStockForModal.rvol20}x</span>
                </div>
              </div>

              <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 space-y-2">
                <div className="font-bold text-white uppercase tracking-wider font-mono text-[11px] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-cyan-400" />
                  <span>Quantitative Validation Summary</span>
                </div>
                <ul className="space-y-1 text-slate-300">
                  {selectedStockForModal.successReasons.map((s, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <span className="text-emerald-400">•</span>
                      <span>{s}</span>
                    </li>
                  ))}
                  {selectedStockForModal.failReasons.map((f, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <span className="text-rose-400">•</span>
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="p-4 border-t border-slate-800 bg-slate-950 flex items-center justify-between">
              <button
                onClick={() => {
                  onSelectStock(selectedStockForModal.tradingCode);
                  setSelectedStockForModal(null);
                }}
                className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold transition flex items-center gap-1.5"
              >
                <span>View Full Candlestick Chart</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setSelectedStockForModal(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
