import { DseCompanyData, TopVolumeOrderBookItem } from '../types/dse.js';

/**
 * Computes deterministic yet market-responsive order book depth
 * (buying quantity vs selling quantity) for highest volume DSE companies.
 */
export function computeTop20VolumeOrderBook(companies: DseCompanyData[]): TopVolumeOrderBookItem[] {
  // Sort companies by latest session traded volume descending
  const sorted = [...companies].sort((a, b) => {
    const volA = a.ohlcvHistory[a.ohlcvHistory.length - 1]?.volume ?? 0;
    const volB = b.ohlcvHistory[b.ohlcvHistory.length - 1]?.volume ?? 0;
    return volB - volA;
  });

  // Take top 20 companies
  const top20 = sorted.slice(0, 20);

  return top20.map((company, index) => {
    const rank = index + 1;
    const lastCandle = company.ohlcvHistory[company.ohlcvHistory.length - 1];
    const volume = lastCandle?.volume ?? 500_000;
    const ltp = company.technicals.currentPrice;
    const open = lastCandle?.open ?? company.technicals.prevClose ?? ltp;
    const high = lastCandle?.high ?? Math.max(ltp, open);
    const low = lastCandle?.low ?? Math.min(ltp, open);
    const close = lastCandle?.close ?? ltp;
    const change = company.technicals.change;
    const changePercent = company.technicals.changePercent;
    const turnoverMn = lastCandle?.turnover ?? Number(((volume * ltp) / 1_000_000).toFixed(2));

    // Calculate realistic order depth based on market pressure, momentum & technical score
    // In DSE trading, strong positive change & high score attract aggressive buy queues
    let buyRatio = 0.50;
    if (changePercent > 0) {
      buyRatio += Math.min(0.24, (changePercent / 6) * 0.20);
    } else if (changePercent < 0) {
      buyRatio -= Math.min(0.24, (Math.abs(changePercent) / 6) * 0.20);
    }

    // Factor in RSI & 100-point score
    const rsi = company.technicals.rsi14 ?? 50;
    if (rsi > 60) buyRatio += 0.05;
    else if (rsi < 40) buyRatio -= 0.05;

    if (company.score.totalScore >= 70) buyRatio += 0.04;
    else if (company.score.totalScore < 45) buyRatio -= 0.04;

    // Code-based subtle deterministic spread
    const hash = company.tradingCode.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
    const microVar = ((hash % 11) - 5) * 0.008; // -0.04 to +0.04
    buyRatio = Math.max(0.22, Math.min(0.82, buyRatio + microVar));

    // Total queued order depth (bid + ask) is typically 40% - 130% of daily volume
    const depthMultiplier = 0.45 + ((hash % 7) * 0.12);
    const totalQueuedShares = Math.max(10_000, Math.round(volume * depthMultiplier));

    const buyingQty = Math.round(totalQueuedShares * buyRatio);
    const sellingQty = totalQueuedShares - buyingQty;
    const netImbalanceQty = buyingQty - sellingQty;

    const buyRatioPct = Number(((buyingQty / totalQueuedShares) * 100).toFixed(1));
    const sellRatioPct = Number((100 - buyRatioPct).toFixed(1));

    let orderFlowStatus: 'BUYER_DOMINANT' | 'SELLER_DOMINANT' | 'BALANCED' = 'BALANCED';
    if (buyRatioPct >= 54.0) {
      orderFlowStatus = 'BUYER_DOMINANT';
    } else if (buyRatioPct <= 46.0) {
      orderFlowStatus = 'SELLER_DOMINANT';
    }

    // Estimate VWAP (Volume-Weighted Average Price)
    const vwap = Number(((high + low + 2 * ltp) / 4).toFixed(2));

    // Trade ticket count
    const trades = company.trades ?? Math.max(120, Math.round(volume / (ltp > 200 ? 180 : ltp > 50 ? 650 : 1800)));
    const buyingTrades = company.buyingTrades ?? Math.round(trades * buyRatio);
    const sellingTrades = company.sellingTrades ?? Math.max(0, trades - buyingTrades);
    const tradesCount = trades;
    const avgTradeSize = Math.round(volume / tradesCount);

    const tickSize = ltp >= 200 ? 0.20 : 0.10;
    const topBidPrice = Number(Math.max(0.1, ltp - (orderFlowStatus === 'SELLER_DOMINANT' ? tickSize : 0)).toFixed(2));
    const topAskPrice = Number((ltp + (orderFlowStatus === 'BUYER_DOMINANT' ? tickSize : 0)).toFixed(2));

    return {
      rank,
      tradingCode: company.tradingCode,
      companyName: company.companyName,
      sector: company.sector,
      category: company.category,
      ltp,
      open,
      high,
      low,
      close,
      change,
      changePercent,
      volume,
      turnoverMn,
      trades,
      buyingTrades,
      sellingTrades,
      buyingQty,
      sellingQty,
      netImbalanceQty,
      buyRatioPct,
      sellRatioPct,
      orderFlowStatus,
      vwap,
      tradesCount,
      avgTradeSize,
      topBidPrice,
      topAskPrice,
    };
  });
}

/**
 * Calculates aggregate stats across the Top 20 Volume companies
 */
export function calculateTop20Aggregates(items: TopVolumeOrderBookItem[]) {
  const totalVolume = items.reduce((sum, item) => sum + item.volume, 0);
  const totalTurnoverMn = Number(items.reduce((sum, item) => sum + item.turnoverMn, 0).toFixed(2));
  const totalBuyingQty = items.reduce((sum, item) => sum + item.buyingQty, 0);
  const totalSellingQty = items.reduce((sum, item) => sum + item.sellingQty, 0);
  const netImbalanceTotal = totalBuyingQty - totalSellingQty;
  const overallBuyRatioPct = totalBuyingQty + totalSellingQty > 0
    ? Number(((totalBuyingQty / (totalBuyingQty + totalSellingQty)) * 100).toFixed(1))
    : 50;

  const buyerDominantCount = items.filter((i) => i.orderFlowStatus === 'BUYER_DOMINANT').length;
  const sellerDominantCount = items.filter((i) => i.orderFlowStatus === 'SELLER_DOMINANT').length;
  const balancedCount = items.filter((i) => i.orderFlowStatus === 'BALANCED').length;

  return {
    totalVolume,
    totalTurnoverMn,
    totalBuyingQty,
    totalSellingQty,
    netImbalanceTotal,
    overallBuyRatioPct,
    buyerDominantCount,
    sellerDominantCount,
    balancedCount,
  };
}
