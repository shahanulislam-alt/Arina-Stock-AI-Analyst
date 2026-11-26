import {
  BacktestResult,
  BacktestTrade,
  DseCompanyData,
  DseSector,
  OHLCV,
} from '../types/dse.js';
import { calculateATR, calculateRSI, calculateSMA } from './indicators.js';

export interface BacktestOptions {
  brokerageFeePct: number; // e.g. 0.4%
  slippagePct: number; // e.g. 0.2%
  target1Pct: number; // e.g. 5.0%
  target2Pct: number; // e.g. 10.0%
  stopLossAtrMultiplier: number; // e.g. 1.5
  maxHoldingSessions: number; // 10
  minRsi: number; // 45
  maxRsi: number; // 70
}

const defaultOptions: BacktestOptions = {
  brokerageFeePct: 0.4,
  slippagePct: 0.2,
  target1Pct: 5.0,
  target2Pct: 10.0,
  stopLossAtrMultiplier: 1.5,
  maxHoldingSessions: 10,
  minRsi: 45,
  maxRsi: 72,
};

/**
 * Runs deterministic historical backtest across company OHLCV datasets
 */
export function runHistoricalBacktest(
  companies: DseCompanyData[],
  options: Partial<BacktestOptions> = {}
): BacktestResult {
  const opts: BacktestOptions = { ...defaultOptions, ...options };
  const allTrades: BacktestTrade[] = [];
  const sectorTradeMap = new Map<DseSector, BacktestTrade[]>();

  const totalCostPct = opts.brokerageFeePct + opts.slippagePct;

  for (const company of companies) {
    const history = company.ohlcvHistory;
    if (history.length < 50) continue;

    const closes = history.map((c) => c.close);
    const rsiArr = calculateRSI(closes, 14);
    const sma20Arr = calculateSMA(closes, 20);
    const sma50Arr = calculateSMA(closes, 50);
    const atrArr = calculateATR(history, 14);

    let activeTrade: {
      entryIndex: number;
      entryDate: string;
      entryPrice: number;
      stopLoss: number;
      target1Price: number;
      target2Price: number;
    } | null = null;

    // Scan day by day avoiding look-ahead bias
    for (let i = 40; i < history.length - 1; i++) {
      const currentCandle = history[i];
      const rsi = rsiArr[i];
      const sma20 = sma20Arr[i];
      const sma50 = sma50Arr[i];
      const atr = atrArr[i] ?? currentCandle.close * 0.03;

      // If in a trade, evaluate next sessions
      if (activeTrade) {
        const holdingDays = i - activeTrade.entryIndex;
        const currentHigh = currentCandle.high;
        const currentLow = currentCandle.low;

        let exitPrice: number | null = null;
        let exitReason: BacktestTrade['exitReason'] | null = null;
        let hitTarget1 = false;
        let hitTarget2 = false;
        let hitStopLoss = false;

        // Check if Stop Loss breached
        if (currentLow <= activeTrade.stopLoss) {
          exitPrice = activeTrade.stopLoss;
          exitReason = 'STOP_LOSS';
          hitStopLoss = true;
        } else if (currentHigh >= activeTrade.target2Price) {
          exitPrice = activeTrade.target2Price;
          exitReason = 'TARGET_2';
          hitTarget1 = true;
          hitTarget2 = true;
        } else if (currentHigh >= activeTrade.target1Price && holdingDays >= 7) {
          exitPrice = activeTrade.target1Price;
          exitReason = 'TARGET_1';
          hitTarget1 = true;
        } else if (holdingDays >= opts.maxHoldingSessions) {
          exitPrice = currentCandle.close;
          exitReason = 'TIME_EXPIRY_10D';
          if (currentHigh >= activeTrade.target1Price) hitTarget1 = true;
        }

        if (exitPrice !== null && exitReason !== null) {
          const grossReturn = ((exitPrice - activeTrade.entryPrice) / activeTrade.entryPrice) * 100;
          const netReturn = grossReturn - totalCostPct;

          const trade: BacktestTrade = {
            tradingCode: company.tradingCode,
            entryDate: activeTrade.entryDate,
            entryPrice: activeTrade.entryPrice,
            exitDate: currentCandle.date,
            exitPrice,
            holdingDays,
            returnPct: Number(grossReturn.toFixed(2)),
            netReturnPct: Number(netReturn.toFixed(2)),
            hitTarget1,
            hitTarget2,
            hitStopLoss,
            exitReason,
          };

          allTrades.push(trade);

          const sectorList = sectorTradeMap.get(company.sector) ?? [];
          sectorList.push(trade);
          sectorTradeMap.set(company.sector, sectorList);

          activeTrade = null;
        }
        continue;
      }

      // Check buy trigger setup:
      // 1. Trend: Close > SMA20 and SMA20 > SMA50
      // 2. Momentum: RSI between minRsi and maxRsi
      // 3. Volume: Volume > 20-day average volume
      const recentVolumes = history.slice(i - 20, i).map((h) => h.volume);
      const avgVol = recentVolumes.reduce((a, b) => a + b, 0) / recentVolumes.length;
      const isVolConfirmed = currentCandle.volume >= avgVol * 1.1;

      if (
        sma20 !== null &&
        sma50 !== null &&
        currentCandle.close > sma20 &&
        sma20 > sma50 &&
        rsi !== null &&
        rsi >= opts.minRsi &&
        rsi <= opts.maxRsi &&
        isVolConfirmed
      ) {
        // Enter next day open with slippage
        const nextCandle = history[i + 1];
        const entryPrice = Number((nextCandle.open * (1 + opts.slippagePct / 100)).toFixed(1));
        const stopLoss = Number((entryPrice - atr * opts.stopLossAtrMultiplier).toFixed(1));
        const target1Price = Number((entryPrice * (1 + opts.target1Pct / 100)).toFixed(1));
        const target2Price = Number((entryPrice * (1 + opts.target2Pct / 100)).toFixed(1));

        activeTrade = {
          entryIndex: i + 1,
          entryDate: nextCandle.date,
          entryPrice,
          stopLoss,
          target1Price,
          target2Price,
        };
      }
    }
  }

  // Calculate Summary Statistics
  const totalTrades = allTrades.length;
  const winningTradesList = allTrades.filter((t) => t.netReturnPct > 0);
  const losingTradesList = allTrades.filter((t) => t.netReturnPct <= 0);

  const winningTrades = winningTradesList.length;
  const losingTrades = losingTradesList.length;

  const winRatePct = totalTrades > 0 ? Number(((winningTrades / totalTrades) * 100).toFixed(1)) : 0;

  const sumWins = winningTradesList.reduce((acc, t) => acc + t.netReturnPct, 0);
  const sumLosses = losingTradesList.reduce((acc, t) => acc + Math.abs(t.netReturnPct), 0);

  const avgWinningReturnPct = winningTrades > 0 ? Number((sumWins / winningTrades).toFixed(2)) : 0;
  const avgLosingReturnPct = losingTrades > 0 ? Number((sumLosses / losingTrades).toFixed(2)) : 0;

  const profitFactor = sumLosses > 0 ? Number((sumWins / sumLosses).toFixed(2)) : sumWins > 0 ? 99 : 0;
  const netReturnsSum = allTrades.reduce((acc, t) => acc + t.netReturnPct, 0);
  const expectedReturnPerTradePct = totalTrades > 0 ? Number((netReturnsSum / totalTrades).toFixed(2)) : 0;

  const hitT1Count = allTrades.filter((t) => t.hitTarget1).length;
  const hitT2Count = allTrades.filter((t) => t.hitTarget2).length;

  const target1HitRatePct = totalTrades > 0 ? Number(((hitT1Count / totalTrades) * 100).toFixed(1)) : 0;
  const target2HitRatePct = totalTrades > 0 ? Number(((hitT2Count / totalTrades) * 100).toFixed(1)) : 0;

  // Calculate Cumulative Drawdown
  let peak = 100;
  let equity = 100;
  let maxDrawdownPct = 0;

  for (const trade of allTrades) {
    equity = equity * (1 + trade.netReturnPct / 100);
    if (equity > peak) peak = equity;
    const dd = ((peak - equity) / peak) * 100;
    if (dd > maxDrawdownPct) maxDrawdownPct = dd;
  }

  // Sector breakdown
  const sectorBreakdown: BacktestResult['sectorBreakdown'] = [];
  for (const [sec, trades] of sectorTradeMap.entries()) {
    const secTotal = trades.length;
    const secWins = trades.filter((t) => t.netReturnPct > 0).length;
    const secAvg = trades.reduce((a, b) => a + b.netReturnPct, 0) / (secTotal || 1);
    sectorBreakdown.push({
      sector: sec,
      tradesCount: secTotal,
      winRatePct: Number(((secWins / secTotal) * 100).toFixed(1)),
      avgReturnPct: Number(secAvg.toFixed(2)),
    });
  }

  return {
    totalTrades,
    winningTrades,
    losingTrades,
    winRatePct,
    avgWinningReturnPct,
    avgLosingReturnPct,
    profitFactor,
    expectedReturnPerTradePct,
    maxDrawdownPct: Number(maxDrawdownPct.toFixed(1)),
    target1HitRatePct,
    target2HitRatePct,
    trades: allTrades,
    sectorBreakdown: sectorBreakdown.sort((a, b) => b.winRatePct - a.winRatePct),
    assumptions: {
      brokerageFeePct: opts.brokerageFeePct,
      slippagePct: opts.slippagePct,
      holdingMaxSessions: opts.maxHoldingSessions,
    },
  };
}
