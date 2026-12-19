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

  const fee = opts.brokerageFeePct / 100;
  const slip = opts.slippagePct / 100;
  if (![fee,slip,opts.target1Pct,opts.target2Pct,opts.maxHoldingSessions,opts.stopLossAtrMultiplier,opts.minRsi,opts.maxRsi].every(Number.isFinite)||fee<0||fee>=0.05||slip<0||slip>=0.05||opts.target1Pct<=0||opts.target2Pct<opts.target1Pct||!Number.isInteger(opts.maxHoldingSessions)||opts.maxHoldingSessions<1||opts.maxHoldingSessions>60||opts.stopLossAtrMultiplier<=0||opts.minRsi<0||opts.maxRsi>100||opts.minRsi>opts.maxRsi) return runHistoricalBacktest([],defaultOptions);
  const today=new Date(Date.now()+6*3600000).toISOString().slice(0,10);
  const seen=new Set<string>();

  for (const company of companies) {
    if(seen.has(company.tradingCode)||!['LIVE_DSE','END_OF_DAY','DELAYED_FEED','HISTORICAL_IMPORT'].includes(company.dataSource))continue;
    seen.add(company.tradingCode);
    const history=(company.ohlcvHistory||[]).filter(b=>b&&!b.synthetic&&!(b as OHLCV & {isSynthetic?:boolean}).isSynthetic&&/^\d{4}-\d{2}-\d{2}$/.test(b.date)&&Number.isFinite(Date.parse(b.date))&&b.date<today&&[b.open,b.high,b.low,b.close,b.volume].every(Number.isFinite)&&b.low>0&&b.high>=Math.max(b.open,b.close)&&b.low<=Math.min(b.open,b.close)&&b.volume>0).sort((a,b)=>a.date.localeCompare(b.date));
    if (history.length < 50 || new Set(history.map(b=>b.date)).size!==history.length) continue;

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
    for (let i = 40; i < history.length; i++) {
      const currentCandle = history[i];
      const rsi = rsiArr[i];
      const sma20 = sma20Arr[i];
      const sma50 = sma50Arr[i];
      const atr = atrArr[i] ?? currentCandle.close * 0.03;

      // If in a trade, evaluate next sessions
      if (activeTrade) {
        const holdingDays = i - activeTrade.entryIndex + 1;
        const currentHigh = currentCandle.high;
        const currentLow = currentCandle.low;

        let exitPrice: number | null = null;
        let exitReason: BacktestTrade['exitReason'] | null = null;
        let hitTarget1 = false;
        let hitTarget2 = false;
        let hitStopLoss = false;

        // Check if Stop Loss breached
        if (currentLow <= activeTrade.stopLoss) {
          exitPrice = Math.min(currentCandle.open, activeTrade.stopLoss);
          exitReason = 'STOP_LOSS';
          hitStopLoss = true;
        } else if (currentHigh >= activeTrade.target2Price) {
          exitPrice = activeTrade.target2Price;
          exitReason = 'TARGET_2';
          hitTarget1 = true;
          hitTarget2 = true;
        } else if (currentHigh >= activeTrade.target1Price) {
          exitPrice = activeTrade.target1Price;
          exitReason = 'TARGET_1';
          hitTarget1 = true;
        } else if (holdingDays >= opts.maxHoldingSessions) {
          exitPrice = currentCandle.close;
          exitReason = 'TIME_EXPIRY_10D';

        }

        if (exitPrice !== null && exitReason !== null) {
          // Entry price already includes entry slippage; apply exit slippage once.
          exitPrice = exitPrice * (1-slip);
          const grossReturn = ((exitPrice - activeTrade.entryPrice) / activeTrade.entryPrice) * 100;
          const netReturn = (exitPrice*(1-fee)/(activeTrade.entryPrice*(1+fee))-1)*100;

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
        i + opts.maxHoldingSessions < history.length &&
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
        const entryPrice = Math.ceil(nextCandle.open * (1 + slip)*10-1e-9)/10;
        const stopLoss = Number((entryPrice - atr * opts.stopLossAtrMultiplier).toFixed(1));
        const target1Price = Number((entryPrice * (1 + opts.target1Pct / 100)).toFixed(1));
        const target2Price = Number((entryPrice * (1 + opts.target2Pct / 100)).toFixed(1));

        if(entryPrice>nextCandle.high||stopLoss<=0||stopLoss>=entryPrice||target1Price<=entryPrice||target2Price<target1Price)continue;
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

  // Realized-equity drawdown for a single capital slot; no overlapping positions.
  // This is not mark-to-market drawdown or a multi-position portfolio.
  const {maxDrawdownPct,drawdownSampleTrades}=singleSlotDrawdown(allTrades);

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
    drawdownSampleTrades,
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

export function singleSlotDrawdown(trades:Pick<BacktestTrade,'entryDate'|'exitDate'|'tradingCode'|'netReturnPct'>[]){
  let peak=100,equity=100,maxDrawdownPct=0,drawdownSampleTrades=0,lastExit='';
  for(const trade of [...trades].sort((a,b)=>a.entryDate.localeCompare(b.entryDate)||a.tradingCode.localeCompare(b.tradingCode)||a.exitDate.localeCompare(b.exitDate))){
    if(trade.entryDate<=lastExit||trade.exitDate<trade.entryDate||!Number.isFinite(trade.netReturnPct)||trade.netReturnPct<=-100)continue;
    equity*=1+trade.netReturnPct/100;peak=Math.max(peak,equity);maxDrawdownPct=Math.max(maxDrawdownPct,(peak-equity)/peak*100);
    lastExit=trade.exitDate;drawdownSampleTrades++;
  }
  return {maxDrawdownPct,drawdownSampleTrades};
}
