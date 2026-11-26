import React, { useState, useMemo } from 'react';
import {
  TrendingUp,
  Search,
  Filter,
  Download,
  Bell,
  RefreshCw,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  Award,
  Zap,
  BarChart2,
  ChevronRight,
  Info,
  ExternalLink,
  Target,
  ArrowUpRight
} from 'lucide-react';
import { DseCompanyData } from '../types/dse.js';
import { analyzeRsiMacdStock, RsiMacdScanResult } from '../utils/rsiMacdScannerEngine.js';

interface RsiMacdBullishScannerViewProps {
  companies: DseCompanyData[];
  onSelectStock: (code: string) => void;
  isSubscribed: boolean;
  onOpenPayment: () => void;
}

export const RsiMacdBullishScannerView: React.FC<RsiMacdBullishScannerViewProps> = ({
  companies,
  onSelectStock,
  isSubscribed,
  onOpenPayment,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [strictRsiMode, setStrictRsiMode] = useState(true);
  const [minRvol, setMinRvol] = useState(1.3);
  const [selectedStockForModal, setSelectedStockForModal] = useState<RsiMacdScanResult | null>(null);
  const [alertActive, setAlertActive] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  // Run scanner across all companies
  const scannedResults = useMemo(() => {
    return companies.map((c) => analyzeRsiMacdStock(c));
  }, [companies]);

  // Filter results based on user controls
  const filteredResults = useMemo(() => {
    return scannedResults.filter((res) => {
      const matchSearch =
        res.tradingCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
        res.companyName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        res.sector.toLowerCase().includes(searchTerm.toLowerCase());

      const matchCategory = selectedCategory === 'ALL' || res.category === selectedCategory;

      const matchRsi = strictRsiMode ? res.rsi >= 50 && res.rsi <= 60 : res.rsi >= 45 && res.rsi <= 68;
      const matchRvol = res.rvol >= minRvol;

      return matchSearch && matchCategory && matchRsi && matchRvol;
    }).sort((a, b) => b.bullishScore - a.bullishScore);
  }, [scannedResults, searchTerm, selectedCategory, strictRsiMode, minRvol]);

  const strictMatchCount = scannedResults.filter((r) => r.rsi >= 50 && r.rsi <= 60 && (r.crossoverStatus === 'FRESH BULLISH CROSS' || r.crossoverStatus === 'RECENT BULLISH CROSS') && r.rvol >= 1.5).length;

  const handleExportCsv = () => {
    setIsExporting(true);
    try {
      const headers = ['Code', 'Company', 'Sector', 'Category', 'Close', 'Change%', 'RSI', 'MACD Status', 'RVOL', 'Bullish Score', 'Bull-Trap Risk', 'Dominance', 'Buy Min', 'Buy Max', 'Target +10%', 'Target +15%', 'Stop Loss'];
      const rows = filteredResults.map((r) => [
        r.tradingCode,
        `"${r.companyName}"`,
        `"${r.sector}"`,
        r.category,
        r.lastClose,
        r.changePercent,
        r.rsi,
        `"${r.crossoverStatus}"`,
        r.rvol,
        r.bullishScore,
        r.bullTrapRisk,
        `"${r.tradeDominance}"`,
        r.buyZoneMin,
        r.buyZoneMax,
        r.target10Pct,
        r.target15Pct,
        r.stopLoss,
      ]);

      const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement('a');
      link.setAttribute('href', encodedUri);
      link.setAttribute('download', `RSI_50_60_MACD_Scanner_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6 pb-12 animate-fadeIn">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-950 to-slate-900 border border-cyan-900/50 rounded-2xl p-5 shadow-2xl relative overflow-hidden">
        <div className="absolute -right-10 -bottom-10 w-60 h-60 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="px-2.5 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 uppercase tracking-widest">
                QUANTITATIVE STRATEGY
              </span>
              <span className="px-2.5 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                {strictMatchCount} PRIME SETUP CANDIDATES
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2.5 tracking-tight font-sans">
              <TrendingUp className="w-6 h-6 text-cyan-400" />
              RSI 50–60 + MACD Bullish Scanner
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-3xl">
              Identifies DSE stocks entering early bullish momentum (RSI 50–60) with confirmed MACD bullish crossovers, volume confirmation (RVOL ≥ 1.5), and 10%–15% short-term swing targets.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={handleExportCsv}
              disabled={isExporting}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-2 border border-slate-700 shadow transition"
            >
              <Download className="w-3.5 h-3.5 text-cyan-400" />
              <span>Export CSV</span>
            </button>
            <button
              onClick={() => setAlertActive(!alertActive)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 border shadow transition ${
                alertActive
                  ? 'bg-emerald-600 text-white border-emerald-500'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
              }`}
            >
              <Bell className={`w-3.5 h-3.5 ${alertActive ? 'text-white' : 'text-cyan-400'}`} />
              <span>{alertActive ? 'Alerts Active' : 'Enable Alerts'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Control Filters Bar */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[280px]">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search ticker, company or sector..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
            />
          </div>

          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
          >
            <option value="ALL">All Categories</option>
            <option value="A">A-Category Only</option>
            <option value="B">B-Category</option>
            <option value="Z">Z-Category</option>
          </select>

          <select
            value={minRvol}
            onChange={(e) => setMinRvol(Number(e.target.value))}
            className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
          >
            <option value="1.0">RVOL ≥ 1.0 (Normal)</option>
            <option value="1.3">RVOL ≥ 1.3 (Strong)</option>
            <option value="1.5">RVOL ≥ 1.5 (Default High)</option>
            <option value="2.0">RVOL ≥ 2.0 (Exceptional)</option>
          </select>
        </div>

        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-300">
            <input
              type="checkbox"
              checked={strictRsiMode}
              onChange={(e) => setStrictRsiMode(e.target.checked)}
              className="rounded bg-slate-950 border-slate-800 text-cyan-500 focus:ring-cyan-500 w-4 h-4"
            />
            <span>Strict RSI 50–60 Filter</span>
          </label>
        </div>
      </div>

      {/* Scanned Results Table */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl shadow-xl overflow-hidden">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart2 className="w-4 h-4 text-cyan-400" />
            <span className="text-xs font-bold text-white uppercase tracking-wider font-mono">
              Scanner Results ({filteredResults.length} securities matched)
            </span>
          </div>
          <span className="text-[11px] text-slate-400 font-mono">
            Sorted by 100-Point Bullish Algorithm Score
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-950/80 text-slate-400 uppercase font-mono text-[10px] border-b border-slate-800 tracking-wider">
                <th className="py-3 px-4">Trading Code</th>
                <th className="py-3 px-4">Sector / Cat</th>
                <th className="py-3 px-4 text-right">Last Close</th>
                <th className="py-3 px-4 text-center">RSI(14)</th>
                <th className="py-3 px-4">MACD Status</th>
                <th className="py-3 px-4 text-center">RVOL</th>
                <th className="py-3 px-4 text-center">Trade Dominance</th>
                <th className="py-3 px-4 text-center">Score / 100</th>
                <th className="py-3 px-4 text-center">Risk</th>
                <th className="py-3 px-4 text-right">Buy Zone</th>
                <th className="py-3 px-4 text-right">Target (+15%)</th>
                <th className="py-3 px-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-sans">
              {filteredResults.map((r) => {
                const isPrime = r.rsi >= 50 && r.rsi <= 60 && (r.crossoverStatus === 'FRESH BULLISH CROSS' || r.crossoverStatus === 'RECENT BULLISH CROSS') && r.rvol >= 1.5;

                return (
                  <tr
                    key={r.tradingCode}
                    className={`hover:bg-slate-800/50 transition-colors ${
                      isPrime ? 'bg-cyan-950/20' : ''
                    }`}
                  >
                    <td className="py-3 px-4 font-bold text-white">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-cyan-300">{r.tradingCode}</span>
                        {isPrime && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] bg-cyan-500/20 text-cyan-300 font-mono font-bold border border-cyan-500/30">
                            PRIME
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400 font-normal truncate max-w-[140px]">
                        {r.companyName}
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <div className="text-slate-200 font-medium truncate max-w-[120px]">{r.sector}</div>
                      <div className="text-[10px] font-mono text-slate-400">Cat: {r.category}</div>
                    </td>

                    <td className="py-3 px-4 text-right font-mono font-semibold text-white">
                      ৳{r.lastClose.toFixed(2)}
                      <div className={`text-[10px] ${r.changePercent >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {r.changePercent >= 0 ? '+' : ''}{r.changePercent.toFixed(2)}%
                      </div>
                    </td>

                    <td className="py-3 px-4 text-center">
                      <span className={`px-2 py-0.5 rounded font-mono font-bold text-xs ${
                        r.rsi >= 50 && r.rsi <= 60
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : 'bg-slate-800 text-slate-300'
                      }`}>
                        {r.rsi.toFixed(1)}
                      </span>
                    </td>

                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                        r.crossoverStatus === 'FRESH BULLISH CROSS'
                          ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 animate-pulse'
                          : r.crossoverStatus === 'RECENT BULLISH CROSS'
                          ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                          : 'bg-slate-800 text-slate-400'
                      }`}>
                        {r.crossoverStatus}
                      </span>
                      <div className="text-[10px] font-mono text-slate-400 mt-0.5">Hist: {r.histogram > 0 ? '+' : ''}{r.histogram}</div>
                    </td>

                    <td className="py-3 px-4 text-center font-mono">
                      <span className={r.rvol >= 1.5 ? 'text-cyan-300 font-bold' : 'text-slate-300'}>
                        {r.rvol}x
                      </span>
                    </td>

                    <td className="py-3 px-4 text-center">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                        r.tradeDominance.includes('BUYER')
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : r.tradeDominance.includes('SELLER')
                          ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                          : 'bg-slate-800 text-slate-400'
                      }`}>
                        {r.tradeDominance.includes('BUYER') ? 'BUYER DOMINANT' : r.tradeDominance.includes('SELLER') ? 'SELLER DOMINANT' : 'NEUTRAL'}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-center font-mono font-bold text-cyan-400">
                      {r.bullishScore}
                    </td>

                    <td className="py-3 px-4 text-center">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                        r.bullTrapRisk === 'LOW'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : r.bullTrapRisk === 'MODERATE'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-rose-500/20 text-rose-300'
                      }`}>
                        {r.bullTrapRisk}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-right font-mono text-slate-200">
                      ৳{r.buyZoneMin.toFixed(1)} – ৳{r.buyZoneMax.toFixed(1)}
                    </td>

                    <td className="py-3 px-4 text-right font-mono font-semibold text-emerald-400">
                      ৳{r.target15Pct.toFixed(1)}
                      <div className="text-[10px] text-slate-400 font-normal">Stop: ৳{r.stopLoss}</div>
                    </td>

                    <td className="py-3 px-4 text-center">
                      <button
                        onClick={() => setSelectedStockForModal(r)}
                        className="px-2.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-medium text-xs flex items-center gap-1 mx-auto transition shadow"
                      >
                        <span>Analyze</span>
                        <ChevronRight className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detailed Stock Analysis Modal */}
      {selectedStockForModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 w-full max-w-3xl rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-950">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-cyan-500/25 text-cyan-300 border border-cyan-500/40 font-mono font-bold text-sm">
                  {selectedStockForModal.tradingCode}
                </div>
                <div>
                  <h3 className="font-bold text-white text-sm">{selectedStockForModal.companyName}</h3>
                  <p className="text-[11px] text-slate-400 font-mono">Sector: {selectedStockForModal.sector} | Category: {selectedStockForModal.category}</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedStockForModal(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg bg-slate-800"
              >
                ✕
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5 text-xs text-slate-300 flex-1">
              {/* Summary Metrics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3">
                  <div className="text-[10px] text-slate-400 uppercase font-mono">Last Traded Price</div>
                  <div className="text-base font-bold text-white font-mono mt-0.5">৳{selectedStockForModal.lastClose.toFixed(2)}</div>
                  <div className={`text-[10px] mt-0.5 ${selectedStockForModal.changePercent >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {selectedStockForModal.changePercent >= 0 ? '+' : ''}{selectedStockForModal.changePercent.toFixed(2)}% session change
                  </div>
                </div>

                <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3">
                  <div className="text-[10px] text-slate-400 uppercase font-mono">RSI (14) Momentum</div>
                  <div className="text-base font-bold text-cyan-300 font-mono mt-0.5">{selectedStockForModal.rsi.toFixed(1)}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">Target Zone: 50.0 – 60.0</div>
                </div>

                <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3">
                  <div className="text-[10px] text-slate-400 uppercase font-mono">MACD Crossover</div>
                  <div className="text-sm font-bold text-emerald-400 font-mono mt-0.5 truncate">{selectedStockForModal.crossoverStatus}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">Hist: {selectedStockForModal.histogram}</div>
                </div>

                <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3">
                  <div className="text-[10px] text-slate-400 uppercase font-mono">Volume (RVOL)</div>
                  <div className="text-base font-bold text-cyan-400 font-mono mt-0.5">{selectedStockForModal.rvol}x</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">Dominance: {selectedStockForModal.tradeDominance}</div>
                </div>
              </div>

              {/* Trade Plan & Targets */}
              <div className="bg-gradient-to-r from-cyan-950/40 via-slate-950 to-slate-950 border border-cyan-800/50 rounded-xl p-4 space-y-3">
                <div className="flex items-center gap-2 text-cyan-300 font-bold uppercase tracking-wider text-[11px]">
                  <Target className="w-4 h-4 text-cyan-400" />
                  <span>AI Swing Trade Plan (3–10 Trading Sessions)</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3">
                    <div className="text-[10px] text-slate-400 font-mono">Recommended Buy Zone</div>
                    <div className="text-sm font-bold text-white font-mono mt-1">৳{selectedStockForModal.buyZoneMin.toFixed(2)} – ৳{selectedStockForModal.buyZoneMax.toFixed(2)}</div>
                  </div>
                  <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3">
                    <div className="text-[10px] text-emerald-400 font-mono">Profit Target (+15%)</div>
                    <div className="text-sm font-bold text-emerald-300 font-mono mt-1">৳{selectedStockForModal.target15Pct.toFixed(2)}</div>
                  </div>
                  <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3">
                    <div className="text-[10px] text-rose-400 font-mono">Invalidation / Stop Loss</div>
                    <div className="text-sm font-bold text-rose-300 font-mono mt-1">৳{selectedStockForModal.stopLoss.toFixed(2)}</div>
                  </div>
                </div>
              </div>

              {/* Technical Rationale & Reasons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3.5 space-y-2">
                  <div className="font-bold text-emerald-400 flex items-center gap-1.5 text-xs">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Bullish Confirmation Factors</span>
                  </div>
                  <ul className="space-y-1 text-slate-300">
                    {selectedStockForModal.successReasons.map((s, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span className="text-emerald-400">•</span>
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3.5 space-y-2">
                  <div className="font-bold text-amber-400 flex items-center gap-1.5 text-xs">
                    <AlertTriangle className="w-4 h-4" />
                    <span>Risk & Bull-Trap Warnings</span>
                  </div>
                  <ul className="space-y-1 text-slate-300">
                    {selectedStockForModal.failReasons.length > 0 ? (
                      selectedStockForModal.failReasons.map((f, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <span className="text-amber-400">•</span>
                          <span>{f}</span>
                        </li>
                      ))
                    ) : (
                      <li className="text-slate-400 italic">No major risk flags detected. Setup meets optimal criteria.</li>
                    )}
                  </ul>
                </div>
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
                <span>Open in StockNow Chart & Terminal</span>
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
