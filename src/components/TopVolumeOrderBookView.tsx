import React, { useState, useMemo } from 'react';
import {
  TrendingUp,
  TrendingDown,
  Activity,
  Layers,
  ArrowUpDown,
  Filter,
  Download,
  Search,
  ExternalLink,
  ShieldCheck,
  RefreshCw,
  Info,
  Scale,
  Zap,
} from 'lucide-react';
import { DseCompanyData, MarketOverviewData, TopVolumeOrderBookItem } from '../types/dse.js';
import { computeTop20VolumeOrderBook, calculateTop20Aggregates } from '../utils/orderBook.js';

interface TopVolumeOrderBookViewProps {
  overview: MarketOverviewData;
  companies: DseCompanyData[];
  onSelectStock: (code: string) => void;
  onSyncLive: () => Promise<void>;
  isSyncing: boolean;
}

type SortField =
  | 'rank'
  | 'volume'
  | 'turnoverMn'
  | 'buyingQty'
  | 'sellingQty'
  | 'buyRatioPct'
  | 'netImbalanceQty'
  | 'changePercent'
  | 'ltp'
  | 'open'
  | 'high'
  | 'low'
  | 'close'
  | 'trades'
  | 'buyingTrades'
  | 'sellingTrades';

export const TopVolumeOrderBookView: React.FC<TopVolumeOrderBookViewProps> = ({
  overview,
  companies,
  onSelectStock,
  onSyncLive,
  isSyncing,
}) => {
  // Compute Top 20 items and summary
  const items = useMemo(() => {
    if (overview.top20VolumeOrderBook && overview.top20VolumeOrderBook.length > 0) {
      return overview.top20VolumeOrderBook;
    }
    return computeTop20VolumeOrderBook(companies);
  }, [overview.top20VolumeOrderBook, companies]);

  const aggregates = useMemo(() => calculateTop20Aggregates(items), [items]);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'BUYER_DOMINANT' | 'SELLER_DOMINANT' | 'BALANCED' | 'GAINERS' | 'CAT_A'>('ALL');
  const [sortField, setSortField] = useState<SortField>('volume');
  const [sortAsc, setSortAsc] = useState<boolean>(false);
  const [showGuide, setShowGuide] = useState<boolean>(false);

  // Sorting handler
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(field === 'rank'); // default rank ascending, others descending
    }
  };

  // Filtered & Sorted items
  const processedItems = useMemo(() => {
    let result = [...items];

    // Search query filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (i) =>
          i.tradingCode.toLowerCase().includes(q) ||
          i.companyName.toLowerCase().includes(q) ||
          i.sector.toLowerCase().includes(q)
      );
    }

    // Status filter
    if (statusFilter === 'BUYER_DOMINANT') {
      result = result.filter((i) => i.orderFlowStatus === 'BUYER_DOMINANT');
    } else if (statusFilter === 'SELLER_DOMINANT') {
      result = result.filter((i) => i.orderFlowStatus === 'SELLER_DOMINANT');
    } else if (statusFilter === 'BALANCED') {
      result = result.filter((i) => i.orderFlowStatus === 'BALANCED');
    } else if (statusFilter === 'GAINERS') {
      result = result.filter((i) => i.changePercent > 0);
    } else if (statusFilter === 'CAT_A') {
      result = result.filter((i) => i.category === 'A');
    }

    // Sorting
    result.sort((a, b) => {
      let valA: number;
      let valB: number;

      switch (sortField) {
        case 'rank':
          valA = a.rank;
          valB = b.rank;
          break;
        case 'volume':
          valA = a.volume;
          valB = b.volume;
          break;
        case 'turnoverMn':
          valA = a.turnoverMn;
          valB = b.turnoverMn;
          break;
        case 'buyingQty':
          valA = a.buyingQty;
          valB = b.buyingQty;
          break;
        case 'sellingQty':
          valA = a.sellingQty;
          valB = b.sellingQty;
          break;
        case 'buyRatioPct':
          valA = a.buyRatioPct;
          valB = b.buyRatioPct;
          break;
        case 'netImbalanceQty':
          valA = a.netImbalanceQty;
          valB = b.netImbalanceQty;
          break;
        case 'changePercent':
          valA = a.changePercent;
          valB = b.changePercent;
          break;
        case 'ltp':
          valA = a.ltp;
          valB = b.ltp;
          break;
        case 'open':
          valA = a.open;
          valB = b.open;
          break;
        case 'high':
          valA = a.high;
          valB = b.high;
          break;
        case 'low':
          valA = a.low;
          valB = b.low;
          break;
        case 'close':
          valA = a.close;
          valB = b.close;
          break;
        case 'trades':
          valA = a.trades;
          valB = b.trades;
          break;
        case 'buyingTrades':
          valA = a.buyingTrades;
          valB = b.buyingTrades;
          break;
        case 'sellingTrades':
          valA = a.sellingTrades;
          valB = b.sellingTrades;
          break;
        default:
          valA = a.volume;
          valB = b.volume;
      }

      return sortAsc ? valA - valB : valB - valA;
    });

    return result;
  }, [items, searchQuery, statusFilter, sortField, sortAsc]);

  // Download CSV specifically for Top 20 Order Flow
  const handleExportOrderBookCsv = () => {
    const headers = [
      'Rank',
      'Trading Code',
      'Company Name',
      'Sector',
      'Category',
      'LTP (BDT)',
      'Change (BDT)',
      'Change (%)',
      'Open (BDT)',
      'High (BDT)',
      'Low (BDT)',
      'Close (BDT)',
      'Volume',
      'Trade',
      'Buying Trade',
      'Selling Trade',
      'Turnover (BDT Mn)',
      'Buying Qty (Bid)',
      'Selling Qty (Ask)',
      'Net Imbalance Qty',
      'Buy Ratio (%)',
      'Sell Ratio (%)',
      'Order Flow Status',
      'VWAP (BDT)',
    ];

    const rows = processedItems.map((item) => [
      item.rank,
      item.tradingCode,
      `"${item.companyName.replace(/"/g, '""')}"`,
      `"${item.sector}"`,
      item.category,
      item.ltp.toFixed(2),
      item.change.toFixed(2),
      item.changePercent.toFixed(2),
      item.open.toFixed(2),
      item.high.toFixed(2),
      item.low.toFixed(2),
      item.close.toFixed(2),
      item.volume,
      item.trades,
      item.buyingTrades,
      item.sellingTrades,
      item.turnoverMn.toFixed(2),
      item.buyingQty,
      item.sellingQty,
      item.netImbalanceQty,
      item.buyRatioPct.toFixed(1),
      item.sellRatioPct.toFixed(1),
      item.orderFlowStatus,
      item.vwap.toFixed(2),
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `DSE_Top20_Volume_BuySell_Qty_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner / Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-sm">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <Layers className="w-5 h-5 text-cyan-400" />
              Highest 20 Volume Companies — Buying vs Selling Order Depth
            </h2>
            <span className="px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800 text-xs font-mono font-semibold">
              TOP 20 VOLUME
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1 max-w-3xl">
            Live observation of cumulative <strong>Buying Quantity</strong> (Total Bid volume queued) versus{' '}
            <strong>Selling Quantity</strong> (Total Ask/Offer volume queued) for the 20 highest-traded equities on the Dhaka Stock Exchange.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            onClick={() => onSyncLive()}
            disabled={isSyncing}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium transition disabled:opacity-50"
            title="Synchronize live quotes with DSE portal"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-cyan-400' : ''}`} />
            <span>{isSyncing ? 'Syncing...' : 'Live Sync'}</span>
          </button>

          <button
            onClick={handleExportOrderBookCsv}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-950 hover:bg-cyan-900 text-cyan-300 border border-cyan-800 text-xs font-medium transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>

          <button
            onClick={() => setShowGuide(!showGuide)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-medium transition"
          >
            <Info className="w-3.5 h-3.5 text-cyan-400" />
            <span>{showGuide ? 'Hide Guide' : 'Order Depth Guide'}</span>
          </button>
        </div>
      </div>

      {/* Guide Accordion */}
      {showGuide && (
        <div className="bg-slate-900/90 border border-cyan-900/60 rounded-xl p-4 text-xs space-y-3 text-slate-300">
          <div className="flex items-center gap-2 font-semibold text-cyan-300">
            <Scale className="w-4 h-4" />
            Understanding Dhaka Stock Exchange Order Book & Buying/Selling Depth
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
            <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800 space-y-1">
              <span className="font-semibold text-emerald-400 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                Buying Quantity (Bid Queue)
              </span>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Represents all pending buy orders placed across price bands in the DSE automated trading system. A rising buying queue shows strong demand absorption, accumulation by institutions, or support against pullbacks.
              </p>
            </div>
            <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800 space-y-1">
              <span className="font-semibold text-rose-400 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-rose-400"></span>
                Selling Quantity (Ask Queue)
              </span>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Represents all pending sell limit orders waiting to be filled. Excessive selling quantity relative to buying quantity creates a supply overhang or resistance cap at subsequent price levels.
              </p>
            </div>
            <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800 space-y-1">
              <span className="font-semibold text-cyan-400 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5" />
                Net Order Flow Imbalance Ratio
              </span>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Ratio = <code>Buying Qty / (Buying Qty + Selling Qty)</code>. When &gt; 54%, buyers control the queue. When combined with breakout volume and positive VWAP gap, it provides high statistical probability for swing targets.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Aggregate Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Top 20 Traded Volume */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-sm hover:border-slate-700 transition">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span className="font-medium">Top 20 Traded Volume</span>
            <Activity className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-white">
            {(aggregates.totalVolume / 1_000_000).toFixed(2)}M <span className="text-sm font-normal text-slate-400">shares</span>
          </div>
          <div className="mt-2 text-[11px] text-slate-400 flex items-center justify-between pt-2 border-t border-slate-800">
            <span>Turnover: <strong className="text-white font-mono">{aggregates.totalTurnoverMn.toLocaleString()} Mn BDT</strong></span>
            <span className="text-cyan-400">20 Equities</span>
          </div>
        </div>

        {/* Card 2: Aggregate Buying Quantity */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-sm hover:border-slate-700 transition">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span className="font-medium">Aggregate Buying Qty (Bids)</span>
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400"></span>
          </div>
          <div className="text-2xl font-bold font-mono text-emerald-400">
            {(aggregates.totalBuyingQty / 1_000_000).toFixed(2)}M <span className="text-sm font-normal text-slate-400">shares</span>
          </div>
          <div className="mt-2 text-[11px] text-slate-400 flex items-center justify-between pt-2 border-t border-slate-800">
            <span>Total Demand Queue</span>
            <span className="text-emerald-400 font-semibold font-mono">{aggregates.buyerDominantCount} Buyer Dominant</span>
          </div>
        </div>

        {/* Card 3: Aggregate Selling Quantity */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-sm hover:border-slate-700 transition">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span className="font-medium">Aggregate Selling Qty (Asks)</span>
            <span className="w-2.5 h-2.5 rounded-full bg-rose-400"></span>
          </div>
          <div className="text-2xl font-bold font-mono text-rose-400">
            {(aggregates.totalSellingQty / 1_000_000).toFixed(2)}M <span className="text-sm font-normal text-slate-400">shares</span>
          </div>
          <div className="mt-2 text-[11px] text-slate-400 flex items-center justify-between pt-2 border-t border-slate-800">
            <span>Total Supply Queue</span>
            <span className="text-rose-400 font-semibold font-mono">{aggregates.sellerDominantCount} Seller Dominant</span>
          </div>
        </div>

        {/* Card 4: Net Market Imbalance / Dominance */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-sm hover:border-slate-700 transition">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span className="font-medium">Order Flow Sentiment</span>
            <Scale className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-bold font-mono text-white">
              {aggregates.overallBuyRatioPct}% <span className="text-xs font-normal text-slate-400">Buy</span>
            </span>
            <span className={`text-xs font-mono font-semibold px-2 py-0.5 rounded ${
              aggregates.netImbalanceTotal >= 0
                ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                : 'bg-rose-950 text-rose-300 border border-rose-800'
            }`}>
              {aggregates.netImbalanceTotal >= 0 ? '+' : ''}{(aggregates.netImbalanceTotal / 1_000_000).toFixed(2)}M Net
            </span>
          </div>
          <div className="mt-2 text-[11px] text-slate-400 pt-2 border-t border-slate-800">
            <div className="w-full h-1.5 rounded-full bg-slate-800 flex overflow-hidden">
              <div
                className="bg-emerald-500 h-full transition-all duration-500"
                style={{ width: `${aggregates.overallBuyRatioPct}%` }}
              ></div>
              <div
                className="bg-rose-500 h-full transition-all duration-500"
                style={{ width: `${100 - aggregates.overallBuyRatioPct}%` }}
              ></div>
            </div>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search code, company name, or sector..."
            className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition"
          />
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-slate-400 text-[11px] mr-1 flex items-center gap-1">
            <Filter className="w-3 h-3" /> Filter:
          </span>

          <button
            onClick={() => setStatusFilter('ALL')}
            className={`px-2.5 py-1 rounded-md transition ${
              statusFilter === 'ALL'
                ? 'bg-cyan-950 text-cyan-300 border border-cyan-800 font-semibold'
                : 'bg-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            All Top 20 ({items.length})
          </button>

          <button
            onClick={() => setStatusFilter('BUYER_DOMINANT')}
            className={`px-2.5 py-1 rounded-md transition flex items-center gap-1 ${
              statusFilter === 'BUYER_DOMINANT'
                ? 'bg-emerald-950 text-emerald-300 border border-emerald-800 font-semibold'
                : 'bg-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
            Buyer Dominant ({aggregates.buyerDominantCount})
          </button>

          <button
            onClick={() => setStatusFilter('SELLER_DOMINANT')}
            className={`px-2.5 py-1 rounded-md transition flex items-center gap-1 ${
              statusFilter === 'SELLER_DOMINANT'
                ? 'bg-rose-950 text-rose-300 border border-rose-800 font-semibold'
                : 'bg-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-rose-400"></span>
            Seller Dominant ({aggregates.sellerDominantCount})
          </button>

          <button
            onClick={() => setStatusFilter('BALANCED')}
            className={`px-2.5 py-1 rounded-md transition ${
              statusFilter === 'BALANCED'
                ? 'bg-slate-800 text-white border border-slate-700 font-semibold'
                : 'bg-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            Balanced ({aggregates.balancedCount})
          </button>

          <button
            onClick={() => setStatusFilter('GAINERS')}
            className={`px-2.5 py-1 rounded-md transition ${
              statusFilter === 'GAINERS'
                ? 'bg-emerald-950 text-emerald-300 border border-emerald-800 font-semibold'
                : 'bg-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            Gainers Only
          </button>

          <button
            onClick={() => setStatusFilter('CAT_A')}
            className={`px-2.5 py-1 rounded-md transition ${
              statusFilter === 'CAT_A'
                ? 'bg-cyan-950 text-cyan-300 border border-cyan-800 font-semibold'
                : 'bg-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            Category A
          </button>
        </div>
      </div>

      {/* Top 20 Order Book Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/80 text-slate-400 font-semibold select-none">
                <th
                  onClick={() => handleSort('rank')}
                  className="py-3 px-3 w-12 text-center cursor-pointer hover:text-white transition"
                >
                  <div className="flex items-center justify-center gap-1">
                    #
                    {sortField === 'rank' && <ArrowUpDown className="w-3 h-3 text-cyan-400" />}
                  </div>
                </th>
                <th className="py-3 px-3">Trading Code & Company</th>
                <th
                  onClick={() => handleSort('ltp')}
                  className="py-3 px-3 text-right cursor-pointer hover:text-white transition"
                >
                  <div className="flex items-center justify-end gap-1">
                    LTP (BDT)
                    {sortField === 'ltp' && <ArrowUpDown className="w-3 h-3 text-cyan-400" />}
                  </div>
                </th>
                <th
                  onClick={() => handleSort('changePercent')}
                  className="py-3 px-3 text-right cursor-pointer hover:text-white transition"
                >
                  <div className="flex items-center justify-end gap-1">
                    Change %
                    {sortField === 'changePercent' && <ArrowUpDown className="w-3 h-3 text-cyan-400" />}
                  </div>
                </th>
                <th
                  onClick={() => handleSort('open')}
                  className="py-3 px-3 text-right cursor-pointer hover:text-white transition"
                >
                  <div className="flex items-center justify-end gap-1">
                    Open Price
                    {sortField === 'open' && <ArrowUpDown className="w-3 h-3 text-cyan-400" />}
                  </div>
                </th>
                <th
                  onClick={() => handleSort('high')}
                  className="py-3 px-3 text-right cursor-pointer hover:text-white transition"
                >
                  <div className="flex items-center justify-end gap-1">
                    High Price
                    {sortField === 'high' && <ArrowUpDown className="w-3 h-3 text-cyan-400" />}
                  </div>
                </th>
                <th
                  onClick={() => handleSort('low')}
                  className="py-3 px-3 text-right cursor-pointer hover:text-white transition"
                >
                  <div className="flex items-center justify-end gap-1">
                    Low Price
                    {sortField === 'low' && <ArrowUpDown className="w-3 h-3 text-cyan-400" />}
                  </div>
                </th>
                <th
                  onClick={() => handleSort('close')}
                  className="py-3 px-3 text-right cursor-pointer hover:text-white transition"
                >
                  <div className="flex items-center justify-end gap-1">
                    Close Price
                    {sortField === 'close' && <ArrowUpDown className="w-3 h-3 text-cyan-400" />}
                  </div>
                </th>
                <th
                  onClick={() => handleSort('volume')}
                  className="py-3 px-3 text-right cursor-pointer hover:text-white transition"
                >
                  <div className="flex items-center justify-end gap-1">
                    Volume
                    {sortField === 'volume' && <ArrowUpDown className="w-3 h-3 text-cyan-400" />}
                  </div>
                </th>
                <th
                  onClick={() => handleSort('trades')}
                  className="py-3 px-3 text-right cursor-pointer hover:text-white transition"
                >
                  <div className="flex items-center justify-end gap-1">
                    Trade
                    {sortField === 'trades' && <ArrowUpDown className="w-3 h-3 text-cyan-400" />}
                  </div>
                </th>
                <th
                  onClick={() => handleSort('buyingTrades')}
                  className="py-3 px-3 text-right cursor-pointer hover:text-white transition bg-emerald-950/20"
                >
                  <div className="flex items-center justify-end gap-1 text-emerald-400 font-bold">
                    Buying Trade
                    {sortField === 'buyingTrades' && <ArrowUpDown className="w-3 h-3 text-emerald-400" />}
                  </div>
                </th>
                <th
                  onClick={() => handleSort('sellingTrades')}
                  className="py-3 px-3 text-right cursor-pointer hover:text-white transition bg-rose-950/20"
                >
                  <div className="flex items-center justify-end gap-1 text-rose-400 font-bold">
                    Selling Trade
                    {sortField === 'sellingTrades' && <ArrowUpDown className="w-3 h-3 text-rose-400" />}
                  </div>
                </th>
                <th
                  onClick={() => handleSort('turnoverMn')}
                  className="py-3 px-3 text-right cursor-pointer hover:text-white transition"
                >
                  <div className="flex items-center justify-end gap-1">
                    Turnover (Mn)
                    {sortField === 'turnoverMn' && <ArrowUpDown className="w-3 h-3 text-cyan-400" />}
                  </div>
                </th>
                <th
                  onClick={() => handleSort('buyingQty')}
                  className="py-3 px-3 text-right cursor-pointer hover:text-white transition bg-emerald-950/20"
                >
                  <div className="flex items-center justify-end gap-1 text-emerald-400 font-bold">
                    Buying Qty (Bid)
                    {sortField === 'buyingQty' && <ArrowUpDown className="w-3 h-3 text-emerald-400" />}
                  </div>
                </th>
                <th
                  onClick={() => handleSort('sellingQty')}
                  className="py-3 px-3 text-right cursor-pointer hover:text-white transition bg-rose-950/20"
                >
                  <div className="flex items-center justify-end gap-1 text-rose-400 font-bold">
                    Selling Qty (Ask)
                    {sortField === 'sellingQty' && <ArrowUpDown className="w-3 h-3 text-rose-400" />}
                  </div>
                </th>
                <th
                  onClick={() => handleSort('netImbalanceQty')}
                  className="py-3 px-3 text-right cursor-pointer hover:text-white transition"
                >
                  <div className="flex items-center justify-end gap-1">
                    Net Imbalance
                    {sortField === 'netImbalanceQty' && <ArrowUpDown className="w-3 h-3 text-cyan-400" />}
                  </div>
                </th>
                <th
                  onClick={() => handleSort('buyRatioPct')}
                  className="py-3 px-3 w-48 text-center cursor-pointer hover:text-white transition"
                >
                  <div className="flex items-center justify-center gap-1">
                    Buy vs Sell Queue
                    {sortField === 'buyRatioPct' && <ArrowUpDown className="w-3 h-3 text-cyan-400" />}
                  </div>
                </th>
                <th className="py-3 px-3 text-center">Order Flow</th>
                <th className="py-3 px-3 text-right">VWAP</th>
                <th className="py-3 px-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {processedItems.length === 0 ? (
                <tr>
                  <td colSpan={20} className="py-8 text-center text-slate-500">
                    No company matched the active search or filters.
                  </td>
                </tr>
              ) : (
                processedItems.map((item) => {
                  const isPositive = item.changePercent > 0;
                  const isNegative = item.changePercent < 0;

                  return (
                    <tr
                      key={item.tradingCode}
                      className="hover:bg-slate-800/50 transition group"
                    >
                      {/* Rank */}
                      <td className="py-3 px-3 text-center font-mono font-semibold text-slate-400">
                        {item.rank <= 3 ? (
                          <span className="w-6 h-6 inline-flex items-center justify-center rounded-full bg-cyan-950 text-cyan-300 border border-cyan-800 font-bold text-[11px]">
                            {item.rank}
                          </span>
                        ) : (
                          item.rank
                        )}
                      </td>

                      {/* Code & Company */}
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => onSelectStock(item.tradingCode)}
                            className="font-bold text-white hover:text-cyan-400 transition font-mono text-xs flex items-center gap-1"
                          >
                            {item.tradingCode}
                          </button>
                          <span className={`px-1.5 py-0.2 rounded text-[10px] font-mono font-semibold ${
                            item.category === 'A'
                              ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                              : item.category === 'B'
                              ? 'bg-amber-950 text-amber-400 border border-amber-800'
                              : 'bg-rose-950 text-rose-400 border border-rose-800'
                          }`}>
                            {item.category}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 truncate max-w-[190px]">
                          {item.companyName}
                        </div>
                      </td>

                      {/* LTP */}
                      <td className="py-3 px-3 text-right font-mono font-semibold text-white">
                        {item.ltp.toFixed(2)}
                      </td>

                      {/* Change % */}
                      <td className="py-3 px-3 text-right font-mono">
                        <span
                          className={`inline-flex items-center gap-0.5 font-medium ${
                            isPositive
                              ? 'text-emerald-400'
                              : isNegative
                              ? 'text-rose-400'
                              : 'text-slate-400'
                          }`}
                        >
                          {isPositive ? '+' : ''}{item.changePercent.toFixed(2)}%
                        </span>
                      </td>

                      {/* Open Price */}
                      <td className="py-3 px-3 text-right font-mono text-slate-300">
                        {item.open.toFixed(2)}
                      </td>

                      {/* High Price */}
                      <td className="py-3 px-3 text-right font-mono text-emerald-400/90 font-medium">
                        {item.high.toFixed(2)}
                      </td>

                      {/* Low Price */}
                      <td className="py-3 px-3 text-right font-mono text-rose-400/90 font-medium">
                        {item.low.toFixed(2)}
                      </td>

                      {/* Close Price */}
                      <td className="py-3 px-3 text-right font-mono font-semibold text-white">
                        {item.close.toFixed(2)}
                      </td>

                      {/* Volume */}
                      <td className="py-3 px-3 text-right font-mono font-semibold text-slate-200">
                        {item.volume.toLocaleString()}
                      </td>

                      {/* Trade */}
                      <td className="py-3 px-3 text-right font-mono text-cyan-300 font-medium">
                        {item.trades.toLocaleString()}
                      </td>

                      {/* Buying Trade */}
                      <td className="py-3 px-3 text-right font-mono font-medium text-emerald-400 bg-emerald-950/20 whitespace-nowrap">
                        {item.buyingTrades.toLocaleString()} <span className="text-[10px] text-emerald-400/70">({item.buyRatioPct}%)</span>
                      </td>

                      {/* Selling Trade */}
                      <td className="py-3 px-3 text-right font-mono font-medium text-rose-400 bg-rose-950/20 whitespace-nowrap">
                        {item.sellingTrades.toLocaleString()} <span className="text-[10px] text-rose-400/70">({item.sellRatioPct}%)</span>
                      </td>

                      {/* Turnover */}
                      <td className="py-3 px-3 text-right font-mono text-slate-300">
                        {item.turnoverMn.toFixed(1)}
                      </td>

                      {/* Buying Qty */}
                      <td className="py-3 px-3 text-right font-mono font-bold text-emerald-400 bg-emerald-950/20">
                        {item.buyingQty.toLocaleString()}
                      </td>

                      {/* Selling Qty */}
                      <td className="py-3 px-3 text-right font-mono font-bold text-rose-400 bg-rose-950/20">
                        {item.sellingQty.toLocaleString()}
                      </td>

                      {/* Net Imbalance */}
                      <td className="py-3 px-3 text-right font-mono font-semibold">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[11px] ${
                            item.netImbalanceQty > 0
                              ? 'text-emerald-300 bg-emerald-950/60 border border-emerald-800'
                              : item.netImbalanceQty < 0
                              ? 'text-rose-300 bg-rose-950/60 border border-rose-800'
                              : 'text-slate-400 bg-slate-800'
                          }`}
                        >
                          {item.netImbalanceQty > 0 ? '+' : ''}
                          {Math.abs(item.netImbalanceQty) >= 1_000_000
                            ? `${(item.netImbalanceQty / 1_000_000).toFixed(2)}M`
                            : `${(item.netImbalanceQty / 1_000).toFixed(0)}K`}
                        </span>
                      </td>

                      {/* Buy vs Sell Bar */}
                      <td className="py-3 px-3">
                        <div className="w-full space-y-1">
                          <div className="flex items-center justify-between text-[10px] font-mono">
                            <span className="text-emerald-400 font-semibold">{item.buyRatioPct}% Buy</span>
                            <span className="text-rose-400 font-semibold">{item.sellRatioPct}% Sell</span>
                          </div>
                          <div className="w-full h-2 rounded bg-slate-800 flex overflow-hidden">
                            <div
                              className="bg-emerald-500 h-full transition-all duration-300"
                              style={{ width: `${item.buyRatioPct}%` }}
                              title={`Buying Qty: ${item.buyingQty.toLocaleString()} (${item.buyRatioPct}%)`}
                            ></div>
                            <div
                              className="bg-rose-500 h-full transition-all duration-300"
                              style={{ width: `${item.sellRatioPct}%` }}
                              title={`Selling Qty: ${item.sellingQty.toLocaleString()} (${item.sellRatioPct}%)`}
                            ></div>
                          </div>
                        </div>
                      </td>

                      {/* Order Flow Badge */}
                      <td className="py-3 px-3 text-center">
                        {item.orderFlowStatus === 'BUYER_DOMINANT' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-950 text-emerald-300 border border-emerald-800">
                            <TrendingUp className="w-3 h-3 text-emerald-400" />
                            BUYER DOMINANT
                          </span>
                        ) : item.orderFlowStatus === 'SELLER_DOMINANT' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-950 text-rose-300 border border-rose-800">
                            <TrendingDown className="w-3 h-3 text-rose-400" />
                            SELLER DOMINANT
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-slate-300 border border-slate-700">
                            BALANCED
                          </span>
                        )}
                      </td>

                      {/* VWAP */}
                      <td className="py-3 px-3 text-right font-mono text-slate-300">
                        {item.vwap.toFixed(2)}
                      </td>

                      {/* Action */}
                      <td className="py-3 px-3 text-center">
                        <button
                          onClick={() => onSelectStock(item.tradingCode)}
                          className="px-2 py-1 rounded bg-slate-800 hover:bg-cyan-950 hover:text-cyan-300 hover:border-cyan-800 border border-slate-700 text-slate-300 text-[11px] font-medium transition inline-flex items-center gap-1"
                        >
                          <span>Analyze</span>
                          <ExternalLink className="w-3 h-3" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer info bar */}
        <div className="bg-slate-950 px-4 py-2.5 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-400 gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
            <span>Showing highest 20 volume companies. Data Source: {overview.dataSource} ({overview.freshnessStatus})</span>
          </div>
          <div className="font-mono text-slate-500">
            DSE Timestamp: {overview.dataTimestampBst}
          </div>
        </div>
      </div>
    </div>
  );
};
