import React, { useState } from 'react';
import {
  X,
  TrendingUp,
  TrendingDown,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  BarChart3,
  DollarSign,
  Calendar,
  Layers,
  Activity,
  ArrowUpRight,
  ArrowDownRight,
  Download,
} from 'lucide-react';
import { DseCompanyData } from '../types/dse.js';
import { CandlestickChart } from './CandlestickChart.js';

interface CompanyProfileModalProps {
  company: DseCompanyData;
  onClose: () => void;
  onOpenAiAnalysis: (code: string) => void;
}

export const CompanyProfileModal: React.FC<CompanyProfileModalProps> = ({
  company,
  onClose,
  onOpenAiAnalysis,
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'chart' | 'technical' | 'fundamental' | 'financials' | 'bulltrap'>('overview');

  const t = company.technicals;
  const f = company.fundamentals;
  const b = company.bullishScore;
  const bt = company.bullTrapAssessment;
  const lastCandle = company.ohlcvHistory[company.ohlcvHistory.length - 1];

  const isBullish = t.changePercent >= 0;
  const rsi = t.rsi14 ?? 50;

  // Bull-trap badge styling
  const btLevel = bt?.riskLevel ?? 'LOW';
  const btBadgeColor =
    btLevel === 'HIGH'
      ? 'bg-rose-950/80 text-rose-300 border-rose-700'
      : btLevel === 'MEDIUM'
      ? 'bg-amber-950/80 text-amber-300 border-amber-700'
      : 'bg-emerald-950/80 text-emerald-300 border-emerald-700';

  // Download stock history as CSV
  const handleDownloadStockHistory = () => {
    const headers = ['Date', 'Open', 'High', 'Low', 'Close', 'Volume', 'Turnover_Mn'];
    const rows = company.ohlcvHistory.map((c) => [
      c.date,
      c.open,
      c.high,
      c.low,
      c.close,
      c.volume,
      c.turnover ?? ((c.close * c.volume) / 1_000_000).toFixed(2),
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${company.tradingCode}_DSE_History_2026-10-30.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-md overflow-y-auto">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-5xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200">
        
        {/* Modal Header */}
        <div className="px-6 py-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-950 border border-cyan-800/60 flex items-center justify-center font-bold text-cyan-300 text-lg">
              {company.tradingCode.slice(0, 2)}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold text-white tracking-wide">{company.tradingCode}</h2>
                <span className="px-2 py-0.5 rounded text-xs font-semibold bg-slate-800 text-slate-300 border border-slate-700">
                  Cat {company.category}
                </span>
                <span className="px-2 py-0.5 rounded text-xs font-medium bg-cyan-950 text-cyan-300 border border-cyan-800">
                  {company.sector}
                </span>
                <span className={`px-2 py-0.5 rounded text-xs font-bold border ${btBadgeColor} flex items-center gap-1`}>
                  {btLevel === 'HIGH' ? <ShieldAlert className="w-3 h-3" /> : btLevel === 'MEDIUM' ? <AlertTriangle className="w-3 h-3" /> : <ShieldCheck className="w-3 h-3" />}
                  Bull-Trap: {btLevel}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">{company.companyName}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => onOpenAiAnalysis(company.tradingCode)}
              className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 shadow-md transition-all"
            >
              <Sparkles className="w-3.5 h-3.5" />
              AI Analysis
            </button>
            <button
              onClick={handleDownloadStockHistory}
              title="Download OHLCV history CSV"
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs flex items-center gap-1 transition-colors"
            >
              <Download className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Quick Market Bar */}
        <div className="px-6 py-3 bg-slate-900/90 border-b border-slate-800 grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3 text-xs">
          <div>
            <div className="text-slate-400">LTP / Price</div>
            <div className="text-base font-bold text-white mt-0.5">BDT {t.currentPrice.toFixed(2)}</div>
          </div>
          <div>
            <div className="text-slate-400">Change</div>
            <div className={`text-base font-bold flex items-center gap-0.5 mt-0.5 ${isBullish ? 'text-emerald-400' : 'text-rose-400'}`}>
              {isBullish ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
              {t.change >= 0 ? `+${t.change.toFixed(2)}` : t.change.toFixed(2)} ({t.changePercent >= 0 ? `+${t.changePercent.toFixed(2)}%` : `${t.changePercent.toFixed(2)}%`})
            </div>
          </div>
          <div>
            <div className="text-slate-400">Day Range</div>
            <div className="font-semibold text-slate-200 mt-0.5">
              {lastCandle ? `${lastCandle.low} - ${lastCandle.high}` : 'N/A'}
            </div>
          </div>
          <div>
            <div className="text-slate-400">Volume / Turnover</div>
            <div className="font-semibold text-slate-200 mt-0.5">
              {lastCandle ? `${(lastCandle.volume / 1000).toFixed(0)}K / ৳${lastCandle.turnover ?? 0}M` : 'N/A'}
            </div>
          </div>
          <div>
            <div className="text-slate-400">RSI (14)</div>
            <div className={`font-semibold mt-0.5 ${rsi > 70 ? 'text-amber-400 font-bold' : rsi < 30 ? 'text-teal-400 font-bold' : 'text-slate-200'}`}>
              {rsi.toFixed(1)} {rsi > 70 ? '(Overbought)' : rsi < 30 ? '(Oversold)' : ''}
            </div>
          </div>
          <div>
            <div className="text-slate-400">Bullish Score</div>
            <div className="font-bold text-cyan-400 mt-0.5">
              {b?.totalScore ?? company.score.totalScore}/100 ({b?.classification ?? 'Watchlist'})
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-800 px-6 bg-slate-950/50 overflow-x-auto gap-2">
          {[
            { id: 'overview', label: '1. Overview & Setup' },
            { id: 'chart', label: '2. OHLCV Candle Chart' },
            { id: 'technical', label: '3. Technical Indicators' },
            { id: 'fundamental', label: '4. Fundamental Ratios' },
            { id: 'financials', label: '5. 5-Year Financials' },
            { id: 'bulltrap', label: '6. Bull-Trap Matrix' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`py-3 px-3.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-all ${
                activeTab === tab.id
                  ? 'border-cyan-400 text-cyan-300 bg-cyan-950/20'
                  : 'border-transparent text-slate-400 hover:text-slate-200 hover:border-slate-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5 text-slate-300">
          
          {/* TAB 1: OVERVIEW & SETUP */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* Bullish & Swing Setup Banner */}
              <div className="p-4 rounded-xl bg-slate-800/70 border border-slate-700 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs uppercase tracking-wider font-bold text-cyan-400">DSE Swing Opportunity Status</span>
                    {company.swingSetup?.qualified ? (
                      <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                        QUALIFIED SWING SETUP
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40">
                        NO QUALIFIED TRADE ({company.swingSetup?.disqualificationReason || 'Sub-optimal R:R'})
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-300 mt-1 max-w-2xl">
                    {company.bullishScore?.shortRationale || 'Evaluated against DSE 100-point multi-indicator institutional momentum criteria.'}
                  </p>
                </div>

                {company.swingSetup && (
                  <div className="flex items-center gap-4 text-xs bg-slate-900/90 p-2.5 rounded-lg border border-slate-800">
                    <div>
                      <div className="text-slate-400">Target 1 (+7%)</div>
                      <div className="font-bold text-emerald-400">BDT {company.swingSetup.target1}</div>
                    </div>
                    <div>
                      <div className="text-slate-400">Target 2 (+10%)</div>
                      <div className="font-bold text-teal-300">BDT {company.swingSetup.target2}</div>
                    </div>
                    <div>
                      <div className="text-slate-400">Stop Loss</div>
                      <div className="font-bold text-rose-400">BDT {company.swingSetup.stopLoss}</div>
                    </div>
                    <div>
                      <div className="text-slate-400">Net R:R</div>
                      <div className="font-bold text-cyan-300">{company.swingSetup.netRewardRiskRatio}:1</div>
                    </div>
                  </div>
                )}
              </div>

              {/* Company Profile Details Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-800 space-y-3">
                  <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-cyan-400" />
                    Company Identification & Capital Structure
                  </h4>
                  <div className="space-y-2 text-xs divide-y divide-slate-800/80">
                    <div className="flex justify-between pt-1"><span className="text-slate-400">Trading Code</span><span className="font-bold text-white">{company.tradingCode}</span></div>
                    <div className="flex justify-between pt-1"><span className="text-slate-400">Company Name</span><span className="font-semibold text-slate-200">{company.companyName}</span></div>
                    <div className="flex justify-between pt-1"><span className="text-slate-400">Sector</span><span className="text-slate-300">{company.sector}</span></div>
                    <div className="flex justify-between pt-1"><span className="text-slate-400">Listing Category</span><span className="font-bold text-cyan-400">Category {company.category}</span></div>
                    <div className="flex justify-between pt-1"><span className="text-slate-400">Face Value</span><span className="text-slate-300">BDT {f.faceValue}</span></div>
                    <div className="flex justify-between pt-1"><span className="text-slate-400">Paid-up Capital</span><span className="text-slate-300">BDT {f.paidUpCapitalMn} Mn</span></div>
                    <div className="flex justify-between pt-1"><span className="text-slate-400">Total Shares</span><span className="text-slate-300">{f.totalSharesMn ?? 'N/A'} Mn</span></div>
                    <div className="flex justify-between pt-1"><span className="text-slate-400">Free-Float Shares</span><span className="text-slate-300">{f.freeFloatSharesMn ?? 'N/A'} Mn ({f.freeFloatPct ?? 'N/A'}%)</span></div>
                    <div className="flex justify-between pt-1"><span className="text-slate-400">Market Capitalisation</span><span className="font-bold text-white">BDT {f.marketCapMn ?? 'N/A'} Mn</span></div>
                  </div>
                </div>

                <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-800 space-y-3">
                  <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-emerald-400" />
                    Market Session & Trading Depth
                  </h4>
                  <div className="space-y-2 text-xs divide-y divide-slate-800/80">
                    <div className="flex justify-between pt-1"><span className="text-slate-400">Latest Traded Price (LTP)</span><span className="font-bold text-emerald-400">BDT {t.currentPrice.toFixed(2)}</span></div>
                    <div className="flex justify-between pt-1"><span className="text-slate-400">Previous Close (YCP)</span><span className="text-slate-300">BDT {t.prevClose.toFixed(2)}</span></div>
                    <div className="flex justify-between pt-1"><span className="text-slate-400">Opening Price</span><span className="text-slate-300">BDT {lastCandle?.open.toFixed(2) ?? 'N/A'}</span></div>
                    <div className="flex justify-between pt-1"><span className="text-slate-400">Day High / Day Low</span><span className="text-slate-300">BDT {lastCandle?.high} / {lastCandle?.low}</span></div>
                    <div className="flex justify-between pt-1"><span className="text-slate-400">Trading Volume</span><span className="font-semibold text-white">{(lastCandle?.volume ?? 0).toLocaleString()} shares</span></div>
                    <div className="flex justify-between pt-1"><span className="text-slate-400">Turnover</span><span className="text-slate-300">BDT {lastCandle?.turnover ?? 0} Mn</span></div>
                    <div className="flex justify-between pt-1"><span className="text-slate-400">Relative Volume (RVOL 20D)</span><span className="font-bold text-cyan-400">{t.relativeVolume}x</span></div>
                    <div className="flex justify-between pt-1"><span className="text-slate-400">20-Day Average Volume</span><span className="text-slate-300">{t.avgVolume20 ? (t.avgVolume20 / 1000).toFixed(0) + 'K' : 'N/A'}</span></div>
                    <div className="flex justify-between pt-1"><span className="text-slate-400">Reporting Date & Source</span><span className="text-slate-400 text-[11px]">{company.dataSource} ({company.lastUpdated})</span></div>
                  </div>
                </div>
              </div>

              {/* Support & Resistance Levels */}
              <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-3">
                <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                  Support & Resistance Framework
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center text-xs">
                  <div className="p-2.5 rounded-lg bg-rose-950/30 border border-rose-900/50">
                    <div className="text-rose-400 text-[11px] font-semibold">Resistance 2 (R2)</div>
                    <div className="text-sm font-bold text-white mt-1">BDT {t.resistance2}</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-rose-950/20 border border-rose-800/40">
                    <div className="text-rose-300 text-[11px] font-semibold">Resistance 1 (R1)</div>
                    <div className="text-sm font-bold text-white mt-1">BDT {t.resistance1}</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-cyan-950/40 border border-cyan-800/50">
                    <div className="text-cyan-400 text-[11px] font-semibold">Pivot Point</div>
                    <div className="text-sm font-bold text-white mt-1">BDT {t.pivotPoint ?? ((t.resistance1 + t.support1 + t.currentPrice) / 3).toFixed(1)}</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-emerald-950/20 border border-emerald-800/40">
                    <div className="text-emerald-300 text-[11px] font-semibold">Support 1 (S1)</div>
                    <div className="text-sm font-bold text-white mt-1">BDT {t.support1}</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-emerald-950/30 border border-emerald-900/50">
                    <div className="text-emerald-400 text-[11px] font-semibold">Support 2 (S2)</div>
                    <div className="text-sm font-bold text-white mt-1">BDT {t.support2}</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: OHLCV CANDLESTICK CHART */}
          {activeTab === 'chart' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-white">Interactive 70-Session OHLCV Candlestick Chart</h4>
                  <p className="text-xs text-slate-400">Includes SMA 20, SMA 50 overlays, Volume sub-panel, and DSE circuit indicators.</p>
                </div>
                <button
                  onClick={handleDownloadStockHistory}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export History CSV
                </button>
              </div>

              <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
                <CandlestickChart
                  history={company.ohlcvHistory}
                  technicals={company.technicals}
                  tradingCode={company.tradingCode}
                />
              </div>
            </div>
          )}

          {/* TAB 3: TECHNICAL INDICATORS */}
          {activeTab === 'technical' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Moving Averages */}
                <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-800 space-y-3">
                  <h4 className="text-xs font-bold text-cyan-400 uppercase tracking-wider">
                    Simple Moving Averages (SMA)
                  </h4>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between"><span className="text-slate-400">SMA 20 (Short-term)</span><span className="font-semibold text-white">BDT {t.sma20 ?? 'N/A'}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">SMA 50 (Medium-term)</span><span className="font-semibold text-white">BDT {t.sma50 ?? 'N/A'}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">SMA 100</span><span className="font-semibold text-white">BDT {t.sma100 ?? 'N/A'}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">SMA 200 (Long-term)</span><span className="font-semibold text-white">BDT {t.sma200 ?? 'N/A'}</span></div>
                    <div className="pt-2 border-t border-slate-800 flex justify-between">
                      <span className="text-slate-400">Overall Trend Direction</span>
                      <span className={`font-bold ${t.trend === 'UPTREND' ? 'text-emerald-400' : t.trend === 'DOWNTREND' ? 'text-rose-400' : 'text-amber-400'}`}>
                        {t.trend}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Exponential Moving Averages */}
                <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-800 space-y-3">
                  <h4 className="text-xs font-bold text-teal-400 uppercase tracking-wider">
                    Exponential Moving Averages (EMA)
                  </h4>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between"><span className="text-slate-400">EMA 9 (Momentum)</span><span className="font-semibold text-white">BDT {t.ema9 ?? 'N/A'}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">EMA 20 (Fast Trend)</span><span className="font-semibold text-white">BDT {t.ema20 ?? 'N/A'}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">EMA 50 (Base Trend)</span><span className="font-semibold text-white">BDT {t.ema50 ?? 'N/A'}</span></div>
                    <div className="pt-2 border-t border-slate-800 flex justify-between">
                      <span className="text-slate-400">Price vs EMA 20</span>
                      <span className={`font-bold ${t.ema20 && t.currentPrice >= t.ema20 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {t.ema20 && t.currentPrice >= t.ema20 ? 'Trading Above EMA 20' : 'Trading Below EMA 20'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* MACD & Momentum */}
                <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-800 space-y-3">
                  <h4 className="text-xs font-bold text-indigo-400 uppercase tracking-wider">
                    MACD (12, 26, 9) & Momentum
                  </h4>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between"><span className="text-slate-400">MACD Line</span><span className="font-semibold text-white">{t.macd.macdLine ?? 'N/A'}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">Signal Line</span><span className="font-semibold text-white">{t.macd.signalLine ?? 'N/A'}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">Histogram</span><span className={`font-semibold ${(t.macd.histogram ?? 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{t.macd.histogram ?? 'N/A'}</span></div>
                    <div className="pt-2 border-t border-slate-800 flex justify-between">
                      <span className="text-slate-400">MACD Signal</span>
                      <span className="font-bold text-cyan-300">{t.macd.status}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* RSI & Volatility Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-800 space-y-3">
                  <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                    RSI (14) & Momentum Divergence
                  </h4>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between"><span className="text-slate-400">RSI (14-period)</span><span className="font-bold text-white">{rsi.toFixed(2)}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">RSI Condition</span><span className="font-semibold text-slate-200">{rsi > 70 ? 'Overbought (>70)' : rsi < 30 ? 'Oversold (<30)' : 'Neutral (30-70)'}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">Divergence Status</span><span className={`font-bold ${t.divergence === 'BULLISH_DIVERGENCE' ? 'text-emerald-400' : t.divergence === 'BEARISH_DIVERGENCE' ? 'text-rose-400' : 'text-slate-400'}`}>{t.divergence ?? 'None Detected'}</span></div>
                  </div>
                </div>

                <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-800 space-y-3">
                  <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                    Volume & Volatility (ATR / Bollinger)
                  </h4>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between"><span className="text-slate-400">Average True Range (ATR 14)</span><span className="font-semibold text-white">BDT {t.atr14 ?? 'N/A'}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">Bollinger Upper Band</span><span className="font-semibold text-white">BDT {t.bollinger.upper ?? 'N/A'}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">Bollinger Lower Band</span><span className="font-semibold text-white">BDT {t.bollinger.lower ?? 'N/A'}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">OBV Trend Direction</span><span className="font-semibold text-cyan-300">{t.obvSlope ?? 'Neutral'}</span></div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: FUNDAMENTAL RATIOS */}
          {activeTab === 'fundamental' && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="bg-slate-950/60 p-3.5 rounded-xl border border-slate-800">
                  <div className="text-slate-400">P/E Ratio</div>
                  <div className="text-lg font-bold text-white mt-1">{f.pe > 0 ? f.pe.toFixed(2) : 'N/A'}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Audited FY25-26</div>
                </div>
                <div className="bg-slate-950/60 p-3.5 rounded-xl border border-slate-800">
                  <div className="text-slate-400">EPS (Earnings / Share)</div>
                  <div className="text-lg font-bold text-emerald-400 mt-1">BDT {f.eps.toFixed(2)}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">YoY: +{f.epsGrowthYoY}%</div>
                </div>
                <div className="bg-slate-950/60 p-3.5 rounded-xl border border-slate-800">
                  <div className="text-slate-400">NAV (Net Asset Value)</div>
                  <div className="text-lg font-bold text-cyan-400 mt-1">BDT {f.nav.toFixed(2)}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Price/NAV: {(t.currentPrice / (f.nav || 1)).toFixed(2)}x</div>
                </div>
                <div className="bg-slate-950/60 p-3.5 rounded-xl border border-slate-800">
                  <div className="text-slate-400">Dividend Yield</div>
                  <div className="text-lg font-bold text-teal-400 mt-1">{f.dividendYield}%</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Annualized cash</div>
                </div>
              </div>

              <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-800 space-y-3 text-xs">
                <h4 className="font-bold text-slate-200 uppercase tracking-wider">
                  Profitability, Cash Flow & Financial Health
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <div className="flex justify-between"><span className="text-slate-400">Return on Equity (ROE)</span><span className="font-semibold text-white">{f.roe}%</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">Return on Assets (ROA)</span><span className="font-semibold text-white">{f.roa}%</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">Gross Profit Margin</span><span className="font-semibold text-white">{f.grossProfitMargin ?? 'N/A'}%</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">Operating Profit Margin</span><span className="font-semibold text-white">{f.operatingProfitMargin ?? 'N/A'}%</span></div>
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between"><span className="text-slate-400">NOCFPS (Operating Cash Flow)</span><span className="font-semibold text-white">BDT {f.nocfps}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">Debt to Equity Ratio</span><span className="font-semibold text-white">{f.debtToEquity}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">Auditor Qualification</span><span className={`font-semibold ${f.auditorQualification.includes('Clean') ? 'text-emerald-400' : 'text-amber-400'}`}>{f.auditorQualification}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">Latest Audited Date</span><span className="text-slate-300">{f.lastAuditedDate}</span></div>
                  </div>
                </div>
              </div>

              {/* Dividend History */}
              {f.dividendHistory && f.dividendHistory.length > 0 && (
                <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2 text-xs">
                  <h4 className="font-bold text-slate-200 uppercase tracking-wider">Historical Dividends Declared</h4>
                  <div className="flex flex-wrap gap-2">
                    {f.dividendHistory.map((d, idx) => (
                      <span key={idx} className="px-2.5 py-1 rounded-md bg-slate-800 text-slate-300 border border-slate-700 font-medium">
                        {d}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: 5-YEAR FINANCIALS */}
          {activeTab === 'financials' && (
            <div className="space-y-4">
              <div>
                <h4 className="text-sm font-bold text-white">5-Year Audited Financial History</h4>
                <p className="text-xs text-slate-400">Historical performance metrics from registered DSE disclosures.</p>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-800">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-950 text-slate-400 uppercase font-bold tracking-wider">
                    <tr>
                      <th className="py-2.5 px-3">Fiscal Year</th>
                      <th className="py-2.5 px-3">Revenue (BDT Mn)</th>
                      <th className="py-2.5 px-3">Net Profit (BDT Mn)</th>
                      <th className="py-2.5 px-3">Gross Margin</th>
                      <th className="py-2.5 px-3">Operating Margin</th>
                      <th className="py-2.5 px-3">EPS (BDT)</th>
                      <th className="py-2.5 px-3">NAV (BDT)</th>
                      <th className="py-2.5 px-3">Dividend %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 bg-slate-900/50">
                    {(f.fiveYearHistory ?? []).map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-800/50">
                        <td className="py-2.5 px-3 font-bold text-white">{row.year}</td>
                        <td className="py-2.5 px-3 font-semibold text-slate-200">{row.revenueMn.toLocaleString()}</td>
                        <td className="py-2.5 px-3 font-semibold text-emerald-400">{row.netProfitMn.toLocaleString()}</td>
                        <td className="py-2.5 px-3 text-slate-300">{row.grossMarginPct}%</td>
                        <td className="py-2.5 px-3 text-slate-300">{row.operatingMarginPct}%</td>
                        <td className="py-2.5 px-3 font-bold text-cyan-300">BDT {row.eps}</td>
                        <td className="py-2.5 px-3 text-slate-300">BDT {row.nav}</td>
                        <td className="py-2.5 px-3 font-semibold text-teal-400">{row.dividendPct}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 6: BULL-TRAP DETECTION MATRIX */}
          {activeTab === 'bulltrap' && (
            <div className="space-y-4">
              <div className={`p-4 rounded-xl border ${btBadgeColor} space-y-2`}>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm tracking-wide flex items-center gap-2">
                    {btLevel === 'HIGH' ? <ShieldAlert className="w-5 h-5 text-rose-400" /> : btLevel === 'MEDIUM' ? <AlertTriangle className="w-5 h-5 text-amber-400" /> : <ShieldCheck className="w-5 h-5 text-emerald-400" />}
                    Bull-Trap Risk Level: {btLevel} (Risk Score: {bt?.score ?? 0}/100)
                  </span>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded bg-slate-900/60 border border-slate-700">
                    {btLevel === 'HIGH' ? 'High False-Breakout Vulnerability' : btLevel === 'MEDIUM' ? 'Proceed With Tight Stop-Loss' : 'Volume Confirmed Setup'}
                  </span>
                </div>
                <p className="text-xs opacity-90 leading-relaxed">
                  The Bull-Trap detector cross-examines price breakouts against volume anomalies, upper wick rejection ratios, bearish momentum divergences, and overhead resistance distribution to prevent capital destruction.
                </p>
              </div>

              {/* Warning List */}
              <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-800 space-y-3 text-xs">
                <h4 className="font-bold text-slate-200 uppercase tracking-wider">
                  Diagnostic Checklist & Trigger Warnings
                </h4>
                {bt && bt.warnings && bt.warnings.length > 0 ? (
                  <ul className="space-y-2">
                    {bt.warnings.map((w: string, i: number) => (
                      <li key={i} className="flex items-start gap-2 text-rose-300 bg-rose-950/20 p-2 rounded-lg border border-rose-900/40">
                        <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                        <span>{w}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="flex items-center gap-2 text-emerald-400 bg-emerald-950/20 p-3 rounded-lg border border-emerald-900/40">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Clean structural confirmation. No major fakeout or bull-trap patterns flagged.</span>
                  </div>
                )}
              </div>

              {/* 100-Point Scoring Breakdown */}
              {b && (
                <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-800 space-y-3 text-xs">
                  <h4 className="font-bold text-slate-200 uppercase tracking-wider">
                    Institutional 100-Point Bullish Scoring Decomposition
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                      <div className="text-slate-400">RSI Momentum</div>
                      <div className="text-sm font-bold text-white mt-1">{b.rsiMomentum} / 15 pts</div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                      <div className="text-slate-400">MACD Histogram</div>
                      <div className="text-sm font-bold text-white mt-1">{b.macdHistogram} / 20 pts</div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                      <div className="text-slate-400">Volume & RVOL</div>
                      <div className="text-sm font-bold text-white mt-1">{b.volumeRvol} / 20 pts</div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                      <div className="text-slate-400">OBV Trend</div>
                      <div className="text-sm font-bold text-white mt-1">{b.obv} / 10 pts</div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                      <div className="text-slate-400">EMA Trend Alignment</div>
                      <div className="text-sm font-bold text-white mt-1">{b.emaPriceTrend} / 10 pts</div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                      <div className="text-slate-400">S/R Breakout</div>
                      <div className="text-sm font-bold text-white mt-1">{b.supportResistanceBreakout} / 15 pts</div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                      <div className="text-slate-400">Liquidity & Quality</div>
                      <div className="text-sm font-bold text-white mt-1">{b.liquidityDataQuality} / 5 pts</div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                      <div className="text-slate-400">Bull-Trap Penalty</div>
                      <div className="text-sm font-bold text-white mt-1">{b.bullTrapRisk} / 5 pts</div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3 bg-slate-950 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <div>
            Data Source: <span className="text-slate-300 font-semibold">{company.dataSource}</span> • Date: <span className="text-slate-300">{company.lastUpdated}</span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold transition-colors"
          >
            Close Profile
          </button>
        </div>

      </div>
    </div>
  );
};
