import React, { useState } from 'react';
import {
  FileText,
  DollarSign,
  TrendingUp,
  ShieldCheck,
  ShieldAlert,
  Calendar,
  Layers,
  Info,
} from 'lucide-react';
import { DseCompanyData } from '../types/dse.js';

interface FundamentalAnalysisViewProps {
  companies: DseCompanyData[];
  selectedCode: string;
  onSelectCode: (code: string) => void;
}

export const FundamentalAnalysisView: React.FC<FundamentalAnalysisViewProps> = ({
  companies,
  selectedCode,
  onSelectCode,
}) => {
  const stock = companies.find((c) => c.tradingCode === selectedCode) || companies[0];
  if (!stock) return null;

  const f = stock.fundamentals;
  const t = stock.technicals;

  // Sector peer comparisons
  const sectorPeers = companies.filter((c) => c.sector === stock.sector);

  const isAuditorClean = f.auditorQualification.toLowerCase().includes('clean') || f.auditorQualification.toLowerCase().includes('unqualified');

  return (
    <div className="space-y-6">
      {/* Top Header & Stock Selector */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <select
            value={stock.tradingCode}
            onChange={(e) => onSelectCode(e.target.value)}
            className="px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-white font-bold text-sm focus:outline-none focus:border-cyan-500"
          >
            {companies.map((c) => (
              <option key={c.tradingCode} value={c.tradingCode}>
                {c.tradingCode} — {c.companyName}
              </option>
            ))}
          </select>
          <span className="text-xs px-2.5 py-1 rounded bg-slate-800 text-slate-300 font-medium">
            {stock.sector}
          </span>
          <span className="text-xs px-2.5 py-1 rounded bg-emerald-950 text-emerald-400 border border-emerald-800 font-bold">
            Listing Category {stock.category}
          </span>
        </div>

        <div className="text-xs text-slate-400 flex items-center gap-1.5 font-mono">
          <Calendar className="w-3.5 h-3.5 text-cyan-400" />
          <span>Reporting Period: <strong className="text-white">{f.reportedPeriod}</strong></span>
        </div>
      </div>

      {/* Fundamental Quality Rating Overview */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <span>{stock.companyName}</span>
              <span className="text-xs font-mono font-normal text-slate-400">({stock.tradingCode})</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Source: <span className="text-slate-300">{f.dataSource}</span> | Last Audited: <span className="text-slate-300">{f.lastAuditedDate}</span>
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <span className="text-xs text-slate-400 block">Fundamental Score</span>
              <span className="text-xl font-bold font-mono text-cyan-400">{stock.score.fundamentalQuality}/20 pts</span>
            </div>
            <div className={`p-2.5 rounded-lg border flex items-center gap-1.5 text-xs font-semibold ${
              isAuditorClean ? 'bg-emerald-950/60 text-emerald-300 border-emerald-800' : 'bg-rose-950/60 text-rose-300 border-rose-800'
            }`}>
              {isAuditorClean ? <ShieldCheck className="w-4 h-4 text-emerald-400" /> : <ShieldAlert className="w-4 h-4 text-rose-400" />}
              <span>{f.auditorQualification}</span>
            </div>
          </div>
        </div>

        {/* 4 Core Financial Blocks */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-4">
          {/* Earnings & EPS */}
          <div className="bg-slate-950/70 border border-slate-800/80 rounded-lg p-3.5 space-y-1">
            <span className="text-[11px] text-slate-400 uppercase font-semibold">Earnings Per Share (EPS)</span>
            <div className="flex items-baseline justify-between font-mono">
              <span className="text-xl font-bold text-white">BDT {f.eps.toFixed(2)}</span>
              <span className={`text-xs font-semibold ${f.epsGrowthYoY >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {f.epsGrowthYoY >= 0 ? '+' : ''}{f.epsGrowthYoY}% YoY
              </span>
            </div>
            <p className="text-[10px] text-slate-500 pt-1 border-t border-slate-800/60">
              Reported Unaudited / Audited Financials
            </p>
          </div>

          {/* Book Value & NAV */}
          <div className="bg-slate-950/70 border border-slate-800/80 rounded-lg p-3.5 space-y-1">
            <span className="text-[11px] text-slate-400 uppercase font-semibold">Net Asset Value (NAV)</span>
            <div className="flex items-baseline justify-between font-mono">
              <span className="text-xl font-bold text-white">BDT {f.nav.toFixed(2)}</span>
              <span className="text-xs text-slate-400">P/NAV: {(t.currentPrice / (f.nav || 1)).toFixed(2)}x</span>
            </div>
            <p className="text-[10px] text-slate-500 pt-1 border-t border-slate-800/60">
              Net balance sheet backing per share
            </p>
          </div>

          {/* Valuation (P/E) */}
          <div className="bg-slate-950/70 border border-slate-800/80 rounded-lg p-3.5 space-y-1">
            <span className="text-[11px] text-slate-400 uppercase font-semibold">Valuation Multiplier</span>
            <div className="flex items-baseline justify-between font-mono">
              <span className="text-xl font-bold text-cyan-300">{f.pe > 0 ? `${f.pe.toFixed(1)}x` : 'N/A'}</span>
              <span className="text-xs text-slate-400">Yield: {f.dividendYield}%</span>
            </div>
            <p className="text-[10px] text-slate-500 pt-1 border-t border-slate-800/60">
              Price to Trailing Earnings Multiple
            </p>
          </div>

          {/* Operating Cash Flow (NOCFPS) */}
          <div className="bg-slate-950/70 border border-slate-800/80 rounded-lg p-3.5 space-y-1">
            <span className="text-[11px] text-slate-400 uppercase font-semibold">Operating Cash Flow (NOCFPS)</span>
            <div className="flex items-baseline justify-between font-mono">
              <span className={`text-xl font-bold ${f.nocfps >= 0 ? 'text-white' : 'text-rose-400'}`}>
                BDT {f.nocfps.toFixed(2)}
              </span>
              <span className="text-xs text-slate-400">D/E: {f.debtToEquity.toFixed(2)}</span>
            </div>
            <p className="text-[10px] text-slate-500 pt-1 border-t border-slate-800/60">
              Core cash conversion capability
            </p>
          </div>
        </div>
      </div>

      {/* Comprehensive Metric Matrix & Sector Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Metric Details Table */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h4 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
            <Info className="w-4 h-4 text-cyan-400" />
            <span>Reported vs Calculated Financial Indicators</span>
          </h4>

          <div className="divide-y divide-slate-800 text-xs font-mono">
            <div className="py-2.5 flex justify-between">
              <span className="text-slate-400 font-sans">Authorized Capital:</span>
              <span className="text-white">BDT {f.authorizedCapitalMn.toLocaleString()} Million</span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-slate-400 font-sans">Paid-up Capital:</span>
              <span className="text-white">BDT {f.paidUpCapitalMn.toLocaleString()} Million</span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-slate-400 font-sans">Face Value / Market Lot:</span>
              <span className="text-white">BDT {f.faceValue} / {f.marketLot} Share</span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-slate-400 font-sans">Return on Equity (ROE):</span>
              <span className="text-emerald-400 font-semibold">{f.roe.toFixed(1)}%</span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-slate-400 font-sans">Return on Assets (ROA):</span>
              <span className="text-cyan-400 font-semibold">{f.roa.toFixed(1)}%</span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-slate-400 font-sans">Debt-to-Equity Ratio:</span>
              <span className={f.debtToEquity > 1.5 ? 'text-amber-400' : 'text-slate-200'}>
                {f.debtToEquity.toFixed(2)}x
              </span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-slate-400 font-sans">Dividend Yield:</span>
              <span className="text-emerald-400 font-semibold">{f.dividendYield.toFixed(1)}%</span>
            </div>
          </div>
        </div>

        {/* Sector Peer Valuation Context */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h4 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
            <Layers className="w-4 h-4 text-cyan-400" />
            <span>Sector Peer Valuation Context ({stock.sector})</span>
          </h4>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2 px-2">Ticker</th>
                  <th className="py-2 px-2">Price</th>
                  <th className="py-2 px-2">P/E</th>
                  <th className="py-2 px-2">EPS</th>
                  <th className="py-2 px-2">NAV</th>
                  <th className="py-2 px-2">ROE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {sectorPeers.map((peer) => (
                  <tr
                    key={peer.tradingCode}
                    onClick={() => onSelectCode(peer.tradingCode)}
                    className={`cursor-pointer transition ${
                      peer.tradingCode === stock.tradingCode ? 'bg-cyan-950/40 font-bold text-cyan-300' : 'hover:bg-slate-800/60 text-slate-300'
                    }`}
                  >
                    <td className="py-2 px-2 font-sans">{peer.tradingCode}</td>
                    <td className="py-2 px-2">BDT {peer.technicals.currentPrice}</td>
                    <td className="py-2 px-2">{peer.fundamentals.pe > 0 ? `${peer.fundamentals.pe}x` : 'N/A'}</td>
                    <td className="py-2 px-2">{peer.fundamentals.eps}</td>
                    <td className="py-2 px-2">{peer.fundamentals.nav}</td>
                    <td className="py-2 px-2 text-emerald-400">{peer.fundamentals.roe}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
