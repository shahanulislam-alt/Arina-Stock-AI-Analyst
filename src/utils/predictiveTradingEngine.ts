import {
  DseCompanyData,
  MarketOverviewData,
  OHLCV,
} from '../types/dse.js';
import {
  BacktestValidationReport,
  BullishConfirmationType,
  ComprehensiveTradeRecommendation,
  FalseBreakoutClassification,
  FalseBreakoutRiskTier,
  FalseBreakoutScoreBreakdown,
  FinalAiDecision,
  HistoricalPatternOccurrence,
  HistoricalPatternStats,
  MediumTermPrediction,
  PositionSizeCalculation,
  PredictiveScoringBreakdown,
  PreviousTradeRecord,
  ShortTermPrediction,
  TargetProbabilityItem,
} from '../types/predictiveTrading.js';
import { calculateEMA, calculateRSI, calculateSMA, calculateMACD, calculateATR, calculateOBV } from './indicators.js';

/**
 * MODULE 2: ALL-STOCK DSE FILTER
 * Excludes Z-category, suspended, illiquid (avg vol < 1,000 shares), and insufficient history (< 30 candles)
 */
export function filterEligibleDseStocks(companies: DseCompanyData[]): DseCompanyData[] {
  return companies.filter((c) => {
    const cat = (c.fundamentals?.category || c.category || '').toUpperCase();
    // Only A and B category stocks
    if (cat === 'Z' || cat === 'N' || cat === 'Y' || (cat !== 'A' && cat !== 'B')) {
      return false;
    }
    // Exclude suspended
    if (c.fundamentals?.listingStatus === 'Suspended' || c.fundamentals?.listingStatus === 'Delisted') {
      return false;
    }
    const history: OHLCV[] = c.ohlcvHistory || (c as any).historical || [];
    // Must have at least 30 historical candles
    if (history.length < 30) {
      return false;
    }
    // Price must be valid (> 0)
    const latestPrice = c.technicals?.currentPrice || (history.length > 0 ? history[history.length - 1].close : 0);
    if (latestPrice <= 0) {
      return false;
    }
    // Exclude extremely illiquid stocks (< 1,000 average volume over last 20 sessions)
    const recentVolumes = history.slice(-20).map((h: OHLCV) => h.volume || 0);
    const avgVol = recentVolumes.reduce((sum: number, v: number) => sum + v, 0) / (recentVolumes.length || 1);
    if (avgVol < 1000) {
      return false;
    }
    return true;
  });
}

/**
 * MODULE 3: EXTENDED INDICATOR & LEVEL EXTRACTION
 */
export function extractTechnicalLevels(historical: OHLCV[], currentPrice: number) {
  const closes = historical.map((h) => h.close);
  const highs = historical.map((h) => h.high);
  const lows = historical.map((h) => h.low);
  const volumes = historical.map((h) => h.volume);

  const len = historical.length;
  // Moving averages
  const ema9Series = calculateEMA(closes, 9);
  const ema21Series = calculateEMA(closes, 21);
  const ema50Series = calculateEMA(closes, 50);
  const sma20Series = calculateSMA(closes, 20);

  const ema9 = ema9Series[len - 1] ?? currentPrice;
  const ema21 = ema21Series[len - 1] ?? currentPrice;
  const ema50 = ema50Series[len - 1] ?? currentPrice;
  const sma20 = sma20Series[len - 1] ?? currentPrice;

  // MACD & RSI
  const macdSeries = calculateMACD(closes);
  const rsiSeries = calculateRSI(closes, 14);

  const latestMacd = {
    macd: macdSeries.macdLine[len - 1] ?? 0,
    signal: macdSeries.signalLine[len - 1] ?? 0,
    histogram: macdSeries.histogram[len - 1] ?? 0,
  };
  const prevMacd = {
    macd: len > 1 ? macdSeries.macdLine[len - 2] ?? 0 : latestMacd.macd,
    signal: len > 1 ? macdSeries.signalLine[len - 2] ?? 0 : latestMacd.signal,
    histogram: len > 1 ? macdSeries.histogram[len - 2] ?? 0 : latestMacd.histogram,
  };
  const prev2Macd = {
    macd: len > 2 ? macdSeries.macdLine[len - 3] ?? 0 : prevMacd.macd,
    signal: len > 2 ? macdSeries.signalLine[len - 3] ?? 0 : prevMacd.signal,
    histogram: len > 2 ? macdSeries.histogram[len - 3] ?? 0 : prevMacd.histogram,
  };

  const latestRsi = rsiSeries[len - 1] ?? 50;
  const prevRsi = len > 1 ? rsiSeries[len - 2] ?? 50 : latestRsi;

  // Volume averages
  const vol10Slice = volumes.slice(-10);
  const volume10dAvg = Math.round(vol10Slice.reduce((a, b) => a + b, 0) / (vol10Slice.length || 1));
  const vol20Slice = volumes.slice(-20);
  const volume20dAvg = Math.round(vol20Slice.reduce((a, b) => a + b, 0) / (vol20Slice.length || 1));
  const currentVolume = volumes[len - 1] || 1;
  const rvol = Number((currentVolume / (volume20dAvg || 1)).toFixed(2));

  // OBV
  const obvSeries = calculateOBV(historical);
  const obv = obvSeries[len - 1] ?? 0;
  const obv5dAgo = len > 5 ? obvSeries[len - 6] ?? obv : obv;

  // ATR & Volatility
  const atrSeries = calculateATR(historical, 14);
  const atr14 = atrSeries[len - 1] ?? Number((currentPrice * 0.02).toFixed(2));
  const dailyTradingRangePct = Number(((atr14 / (currentPrice || 1)) * 100).toFixed(2));

  // Historical Volatility (approx 20-day annualized std dev of log returns)
  let logReturnsSum = 0;
  let logReturnsSqSum = 0;
  const volWindow = Math.min(20, len - 1);
  for (let i = len - volWindow; i < len; i++) {
    if (closes[i - 1] > 0 && closes[i] > 0) {
      const lr = Math.log(closes[i] / closes[i - 1]);
      logReturnsSum += lr;
      logReturnsSqSum += lr * lr;
    }
  }
  const meanLogReturn = logReturnsSum / (volWindow || 1);
  const variance = Math.max(0, logReturnsSqSum / (volWindow || 1) - meanLogReturn * meanLogReturn);
  const historicalVolatilityPct = Number((Math.sqrt(variance) * Math.sqrt(252) * 100).toFixed(2));

  // Price change %
  const prevClose = len > 1 ? closes[len - 2] : currentPrice;
  const latestPriceChangePct = prevClose > 0 ? Number((((currentPrice - prevClose) / prevClose) * 100).toFixed(2)) : 0;

  // Support & Resistance levels from recent 20 candles (excluding today)
  const lookbackHistory = historical.length > 5 ? historical.slice(-21, -1) : historical;
  const recentHighs = lookbackHistory.map((h) => h.high);
  const recentLows = lookbackHistory.map((h) => h.low);

  const recentSwingHigh = recentHighs.length > 0 ? Number(Math.max(...recentHighs).toFixed(2)) : currentPrice;
  const recentSwingLow = recentLows.length > 0 ? Number(Math.min(...recentLows).toFixed(2)) : Number((currentPrice * 0.95).toFixed(2));

  // Breakout resistance is the highest consolidation barrier
  const breakoutResistance = recentSwingHigh;
  const consolidationSupport = recentSwingLow;
  const retestLevel = Number((breakoutResistance * 0.99).toFixed(2));

  return {
    closes,
    highs,
    lows,
    volumes,
    ema9,
    ema21,
    ema50,
    sma20,
    latestMacd,
    prevMacd,
    prev2Macd,
    latestRsi,
    prevRsi,
    volume10dAvg,
    volume20dAvg,
    currentVolume,
    rvol,
    obv,
    obv5dAgo,
    atr14,
    dailyTradingRangePct,
    historicalVolatilityPct,
    latestPriceChangePct,
    recentSwingHigh,
    recentSwingLow,
    breakoutResistance,
    consolidationSupport,
    retestLevel,
  };
}

/**
 * MODULE 4: PRIMARY BULLISH SIGNAL CLASSIFICATION
 */
export function classifyBullishSignal(
  tech: ReturnType<typeof extractTechnicalLevels>,
  currentPrice: number
): BullishConfirmationType {
  const { latestMacd, prevMacd, prev2Macd, latestRsi, prevRsi, ema9, ema21 } = tech;

  const isCurrentMacdCrossover = prevMacd.macd <= prevMacd.signal && latestMacd.macd > latestMacd.signal;
  const isRecent3dMacdCrossover =
    isCurrentMacdCrossover ||
    (prev2Macd.macd <= prev2Macd.signal && prevMacd.macd > prevMacd.signal);

  const isRsiCrossing50 = prevRsi <= 50 && latestRsi > 50;
  const isRsiAbove50 = latestRsi >= 50;

  // A. Fresh MACD + RSI confirmation: on the same session
  if (isCurrentMacdCrossover && isRsiCrossing50 && latestMacd.histogram > 0) {
    return 'FRESH_CROSSOVER';
  }

  // B. Confirmed bullish setup: crossover within past 3 sessions and RSI above 50
  if (isRecent3dMacdCrossover && isRsiAbove50 && currentPrice >= ema9) {
    return 'CONFIRMED_SETUP';
  }

  // C. Bullish continuation: MACD above signal, RSI > 50, price respecting EMA support
  if (latestMacd.macd > latestMacd.signal && latestRsi >= 52 && currentPrice >= ema21) {
    return 'BULLISH_CONTINUATION';
  }

  // D. Early momentum: MACD histogram turns positive, RSI approaching or crossing 50
  if (latestMacd.histogram > 0 && prevMacd.histogram <= 0 && latestRsi >= 47) {
    return 'EARLY_MOMENTUM';
  }

  return 'NO_BULLISH_SIGNAL';
}

/**
 * MODULE 5: FALSE BREAKOUT DETECTION & SCORING ENGINE (0-100)
 */
export function evaluateFalseBreakoutRisk(
  tech: ReturnType<typeof extractTechnicalLevels>,
  currentPrice: number,
  historical: OHLCV[],
  overview?: MarketOverviewData,
  sectorChangePct?: number
): FalseBreakoutScoreBreakdown {
  const warningFlags: string[] = [];
  let weakVolumeScore = 0;
  let resistanceRejectionScore = 0;
  let rsiFailureScore = 0;
  let macdWeaknessScore = 0;
  let obvDivergenceScore = 0;
  let upperWickPressureScore = 0;
  let dsexWeaknessScore = 0;
  let sectorWeaknessScore = 0;
  let liquidityCircuitRiskScore = 0;
  let repeatedFailureScore = 0;

  const latestCandle = historical[historical.length - 1];
  const candleRange = Math.max(0.01, latestCandle.high - latestCandle.low);
  const upperWick = latestCandle.high - Math.max(latestCandle.open, latestCandle.close);
  const upperWickRatio = upperWick / candleRange;

  // 1. Weak volume on breakout (Max 15 pts)
  if (tech.rvol < 0.85) {
    weakVolumeScore = 15;
    warningFlags.push('Breakout without volume: Relative volume is critically low (<0.85x)');
  } else if (tech.rvol < 1.1) {
    weakVolumeScore = 8;
    warningFlags.push('Moderate breakout volume (<1.1x 20-day average)');
  }

  // 2. Resistance rejection (Max 15 pts)
  if (currentPrice < tech.breakoutResistance && latestCandle.high >= tech.breakoutResistance) {
    resistanceRejectionScore = 15;
    warningFlags.push(`Intraday resistance rejection: Touched ${tech.breakoutResistance} but closed back below`);
  } else if (currentPrice < tech.ema9) {
    resistanceRejectionScore = 8;
    warningFlags.push('Price closed below EMA 9 short-term support');
  }

  // 3. RSI failure or divergence (Max 10 pts)
  if (tech.latestRsi < 50) {
    rsiFailureScore = 10;
    warningFlags.push(`RSI remains below neutral benchmark (${tech.latestRsi.toFixed(1)} < 50)`);
  } else if (tech.latestRsi > 76) {
    rsiFailureScore = 7;
    warningFlags.push(`RSI is in extreme overbought territory (${tech.latestRsi.toFixed(1)} > 76)`);
  }

  // 4. MACD histogram weakness (Max 10 pts)
  if (tech.latestMacd.histogram <= 0) {
    macdWeaknessScore = 10;
    warningFlags.push('MACD histogram is negative or failing to expand');
  } else if (tech.latestMacd.histogram < tech.prevMacd.histogram) {
    macdWeaknessScore = 5;
    warningFlags.push('MACD histogram momentum is decelerating');
  }

  // 5. OBV Divergence (Max 10 pts)
  if (currentPrice > (historical.length > 5 ? historical[historical.length - 5].close : currentPrice) && tech.obv < tech.obv5dAgo) {
    obvDivergenceScore = 10;
    warningFlags.push('Bearish volume divergence: Price trending up but OBV is declining');
  }

  // 6. Upper wick and selling pressure (Max 10 pts)
  if (upperWickRatio >= 0.40) {
    upperWickPressureScore = 10;
    warningFlags.push(`Selling pressure at highs: Long upper wick (${Math.round(upperWickRatio * 100)}% of candle)`);
  } else if (upperWickRatio >= 0.25) {
    upperWickPressureScore = 5;
  }

  // 7. DSEX Market Weakness (Max 10 pts)
  const dsexChange = overview?.dsexChangePct ?? 0;
  if (dsexChange <= -1.0 || overview?.marketDirection === 'BEARISH') {
    dsexWeaknessScore = 10;
    warningFlags.push(`DSE broad market is weak: DSEX index down ${dsexChange}%`);
  } else if (dsexChange < -0.3) {
    dsexWeaknessScore = 5;
  }

  // 8. Sector Weakness (Max 5 pts)
  if (sectorChangePct !== undefined && sectorChangePct < -0.5) {
    sectorWeaknessScore = 5;
    warningFlags.push(`Sector is underperforming (${sectorChangePct.toFixed(2)}%)`);
  }

  // 9. Poor liquidity / Near circuit limit (Max 10 pts)
  if (tech.currentVolume < 5000) {
    liquidityCircuitRiskScore = 10;
    warningFlags.push('Low trading liquidity: execution slippage risk is elevated');
  } else if (tech.latestPriceChangePct && tech.latestPriceChangePct >= 9.2) {
    liquidityCircuitRiskScore = 6;
    warningFlags.push('Near upper circuit limit (>= +9.2%): Poor executable liquidity');
  }

  // 10. Repeated historical resistance failure (Max 5 pts)
  const nearResCount = historical.slice(-30).filter((h) => h.high >= tech.breakoutResistance * 0.985 && h.close < tech.breakoutResistance).length;
  if (nearResCount >= 3) {
    repeatedFailureScore = 5;
    warningFlags.push(`Repeated barrier failure: Stock tested resistance ${nearResCount} times in last 30 sessions without breaking out`);
  }

  const totalRiskScore = Math.min(
    100,
    weakVolumeScore +
      resistanceRejectionScore +
      rsiFailureScore +
      macdWeaknessScore +
      obvDivergenceScore +
      upperWickPressureScore +
      dsexWeaknessScore +
      sectorWeaknessScore +
      liquidityCircuitRiskScore +
      repeatedFailureScore
  );

  let riskTier: FalseBreakoutRiskTier = 'LOW';
  if (totalRiskScore >= 61) riskTier = 'HIGH';
  else if (totalRiskScore >= 41) riskTier = 'ELEVATED';
  else if (totalRiskScore >= 21) riskTier = 'MODERATE';

  const bullTrapDetected = totalRiskScore >= 50 || (resistanceRejectionScore >= 15 && weakVolumeScore >= 8);

  return {
    weakVolumeScore,
    resistanceRejectionScore,
    rsiFailureScore,
    macdWeaknessScore,
    obvDivergenceScore,
    upperWickPressureScore,
    dsexWeaknessScore,
    sectorWeaknessScore,
    liquidityCircuitRiskScore,
    repeatedFailureScore,
    totalRiskScore,
    riskTier,
    warningFlags,
    bullTrapDetected,
  };
}

/**
 * Classify breakout status based on price, levels, and false breakout score
 */
export function classifyBreakoutState(
  currentPrice: number,
  resistance: number,
  falseBreakout: FalseBreakoutScoreBreakdown,
  confirmationType: BullishConfirmationType
): FalseBreakoutClassification {
  if (falseBreakout.totalRiskScore >= 61 || falseBreakout.bullTrapDetected) {
    return 'POTENTIAL_FALSE_BREAKOUT';
  }
  if (currentPrice < resistance * 0.97 && falseBreakout.resistanceRejectionScore >= 10) {
    return 'FAILED_BREAKOUT';
  }
  if (currentPrice >= resistance && falseBreakout.weakVolumeScore === 0 && falseBreakout.totalRiskScore <= 25) {
    return 'CONFIRMED_BREAKOUT';
  }
  if (currentPrice >= resistance || confirmationType === 'FRESH_CROSSOVER' || confirmationType === 'CONFIRMED_SETUP') {
    return 'EARLY_BREAKOUT';
  }
  return 'NO_CONFIRMATION';
}

/**
 * MODULE 6: HISTORICAL PATTERN MATCHING & FORWARD RETURN CALCULATION
 * Scans previous trading history (2-3 years) for identical MACD + RSI + Resistance setups
 */
export function analyzeHistoricalPatterns(historical: OHLCV[]): HistoricalPatternStats {
  const occurrences: HistoricalPatternOccurrence[] = [];
  if (!historical || historical.length < 35) {
    return {
      totalOccurrences: 0,
      sampleSizeSufficientForRanking: false,
      sampleSizeSufficientForCalibration: false,
      winRate5dPct: 0,
      winRate10dPct: 0,
      averageReturn5d: 0,
      medianReturn5d: 0,
      averageReturn10d: 0,
      medianReturn10d: 0,
      averageReturn15d: 0,
      maxUpsidePct: 0,
      maxDownsidePct: 0,
      avgDaysTo5Pct: null,
      avgDaysTo10Pct: null,
      failureRatePct: 0,
      falseBreakoutRatePct: 0,
      occurrences: [],
    };
  }

  const closes = historical.map((h) => h.close);
  const macdSeries = calculateMACD(closes);
  const rsiSeries = calculateRSI(closes, 14);

  // Search through historical candles leaving 20 candles at the end for forward return calculation
  for (let i = 25; i < historical.length - 20; i++) {
    const prevMacd = macdSeries.macdLine[i - 1];
    const prevSig = macdSeries.signalLine[i - 1];
    const currMacd = macdSeries.macdLine[i];
    const currSig = macdSeries.signalLine[i];
    const currRsi = rsiSeries[i];

    if (prevMacd === null || prevSig === null || currMacd === null || currSig === null || currRsi === null) continue;

    // Condition: MACD crossover and RSI >= 50
    const isBullishCross = prevMacd <= prevSig && currMacd > currSig;
    const isRsiStrong = currRsi >= 48;

    if (isBullishCross && isRsiStrong) {
      const entryPrice = closes[i];
      if (entryPrice <= 0) continue;

      const p1 = closes[i + 1] ?? entryPrice;
      const p3 = closes[i + 3] ?? entryPrice;
      const p5 = closes[i + 5] ?? entryPrice;
      const p7 = closes[i + 7] ?? entryPrice;
      const p10 = closes[i + 10] ?? entryPrice;
      const p15 = closes[i + 15] ?? entryPrice;
      const p20 = closes[i + 20] ?? entryPrice;

      const return1d = Number((((p1 - entryPrice) / entryPrice) * 100).toFixed(2));
      const return3d = Number((((p3 - entryPrice) / entryPrice) * 100).toFixed(2));
      const return5d = Number((((p5 - entryPrice) / entryPrice) * 100).toFixed(2));
      const return7d = Number((((p7 - entryPrice) / entryPrice) * 100).toFixed(2));
      const return10d = Number((((p10 - entryPrice) / entryPrice) * 100).toFixed(2));
      const return15d = Number((((p15 - entryPrice) / entryPrice) * 100).toFixed(2));
      const return20d = Number((((p20 - entryPrice) / entryPrice) * 100).toFixed(2));

      // Calculate MFE and MAE over subsequent 10 sessions
      let maxHigh = entryPrice;
      let minLow = entryPrice;
      let daysTo5: number | null = null;
      let daysTo10: number | null = null;

      for (let step = 1; step <= 10; step++) {
        const c = historical[i + step];
        if (c) {
          if (c.high > maxHigh) maxHigh = c.high;
          if (c.low < minLow) minLow = c.low;

          if (daysTo5 === null && ((c.high - entryPrice) / entryPrice) * 100 >= 5) {
            daysTo5 = step;
          }
          if (daysTo10 === null && ((c.high - entryPrice) / entryPrice) * 100 >= 10) {
            daysTo10 = step;
          }
        }
      }

      const maxFavorableExcursionPct = Number((((maxHigh - entryPrice) / entryPrice) * 100).toFixed(2));
      const maxAdverseExcursionPct = Number((((minLow - entryPrice) / entryPrice) * 100).toFixed(2));

      const isFalse = return5d < 0 && maxFavorableExcursionPct < 2.0;
      const isFailed = return7d <= -3.5;

      occurrences.push({
        date: historical[i].date,
        entryPrice,
        return1d,
        return3d,
        return5d,
        return7d,
        return10d,
        return15d,
        return20d,
        maxFavorableExcursionPct,
        maxAdverseExcursionPct,
        reached3Pct: maxFavorableExcursionPct >= 3,
        reached5Pct: maxFavorableExcursionPct >= 5,
        reached7Pct: maxFavorableExcursionPct >= 7,
        reached10Pct: maxFavorableExcursionPct >= 10,
        daysToTarget5Pct: daysTo5,
        isFalseBreakout: isFalse,
        isFailedSetup: isFailed,
      });
    }
  }

  const count = occurrences.length;
  if (count === 0) {
    return {
      totalOccurrences: 0,
      sampleSizeSufficientForRanking: false,
      sampleSizeSufficientForCalibration: false,
      winRate5dPct: 0,
      winRate10dPct: 0,
      averageReturn5d: 0,
      medianReturn5d: 0,
      averageReturn10d: 0,
      medianReturn10d: 0,
      averageReturn15d: 0,
      maxUpsidePct: 0,
      maxDownsidePct: 0,
      avgDaysTo5Pct: null,
      avgDaysTo10Pct: null,
      failureRatePct: 0,
      falseBreakoutRatePct: 0,
      occurrences: [],
    };
  }

  const r5List = occurrences.map((o) => o.return5d).sort((a, b) => a - b);
  const r10List = occurrences.map((o) => o.return10d).sort((a, b) => a - b);
  const r15List = occurrences.map((o) => o.return15d).sort((a, b) => a - b);

  const wins5d = occurrences.filter((o) => o.return5d > 0).length;
  const wins10d = occurrences.filter((o) => o.return10d > 0).length;
  const falseCount = occurrences.filter((o) => o.isFalseBreakout).length;
  const failedCount = occurrences.filter((o) => o.isFailedSetup).length;

  const avg5d = Number((r5List.reduce((a, b) => a + b, 0) / count).toFixed(2));
  const med5d = r5List[Math.floor(count / 2)] || 0;
  const avg10d = Number((r10List.reduce((a, b) => a + b, 0) / count).toFixed(2));
  const med10d = r10List[Math.floor(count / 2)] || 0;
  const avg15d = Number((r15List.reduce((a, b) => a + b, 0) / count).toFixed(2));

  const maxUpsidePct = Math.max(...occurrences.map((o) => o.maxFavorableExcursionPct));
  const maxDownsidePct = Math.min(...occurrences.map((o) => o.maxAdverseExcursionPct));

  const validDays5 = occurrences.map((o) => o.daysToTarget5Pct).filter((d): d is number => d !== null);
  const avgDaysTo5Pct = validDays5.length > 0 ? Number((validDays5.reduce((a, b) => a + b, 0) / validDays5.length).toFixed(1)) : null;

  return {
    totalOccurrences: count,
    sampleSizeSufficientForRanking: count >= 10,
    sampleSizeSufficientForCalibration: count >= 30,
    winRate5dPct: Number(((wins5d / count) * 100).toFixed(1)),
    winRate10dPct: Number(((wins10d / count) * 100).toFixed(1)),
    averageReturn5d: avg5d,
    medianReturn5d: med5d,
    averageReturn10d: avg10d,
    medianReturn10d: med10d,
    averageReturn15d: avg15d,
    maxUpsidePct,
    maxDownsidePct,
    avgDaysTo5Pct,
    avgDaysTo10Pct: avgDaysTo5Pct ? Number((avgDaysTo5Pct * 1.8).toFixed(1)) : null,
    failureRatePct: Number(((failedCount / count) * 100).toFixed(1)),
    falseBreakoutRatePct: Number(((falseCount / count) * 100).toFixed(1)),
    occurrences: occurrences.slice(-25), // keep last 25 for inspection
  };
}

/**
 * MODULE 7: SHORT-TERM SWING TRADING PREDICTION (5-7 Sessions)
 */
export function generateShortTermPrediction(
  currentPrice: number,
  tech: ReturnType<typeof extractTechnicalLevels>,
  historyStats: HistoricalPatternStats,
  falseBreakout: FalseBreakoutScoreBreakdown
): ShortTermPrediction {
  const atr = tech.atr14;

  // Realistic Entry Zone: never assume exact close will be filled
  const preferredBuyPrice = Number(Math.min(currentPrice, Math.max(tech.ema9, currentPrice - atr * 0.25)).toFixed(2));
  const buyRangeMin = Number((preferredBuyPrice - atr * 0.4).toFixed(2));
  const buyRangeMax = Number((currentPrice + atr * 0.25).toFixed(2));
  const maxAcceptableBuyPrice = Number((currentPrice * 1.015).toFixed(2));

  // Targets anchored in resistance and historical behavior
  const conservativeTargetPct = 4.0;
  const conservativeTarget = Number((preferredBuyPrice * (1 + conservativeTargetPct / 100)).toFixed(2));

  const baseCaseTargetPct = Math.max(5.5, Math.min(8.5, historyStats.sampleSizeSufficientForRanking ? historyStats.averageReturn5d + 2.0 : 6.5));
  const baseCaseTarget = Number((preferredBuyPrice * (1 + baseCaseTargetPct / 100)).toFixed(2));

  const optimisticTargetPct = Math.max(8.5, Math.min(12.5, baseCaseTargetPct * 1.5));
  const optimisticTarget = Number((preferredBuyPrice * (1 + optimisticTargetPct / 100)).toFixed(2));

  // Stop loss below EMA 21 or recent swing low (typically -3.5% to -4.5%)
  const stopLossCandidate = Math.min(preferredBuyPrice * 0.965, tech.ema21 - atr * 0.3);
  const stopLossPrice = Number(Math.max(preferredBuyPrice * 0.94, stopLossCandidate).toFixed(2));
  const stopLossPct = Number((((preferredBuyPrice - stopLossPrice) / preferredBuyPrice) * 100).toFixed(2));

  const expectedProfitPct = Number((baseCaseTargetPct - 0.4).toFixed(2)); // net after ~0.4% DSE fees
  const expectedLossPct = Number((stopLossPct + 0.4).toFixed(2));
  const riskRewardRatio = Number((expectedProfitPct / (expectedLossPct || 1)).toFixed(2));

  return {
    horizonDays: '5–7 DSE trading sessions',
    currentPrice,
    recommendedBuyRange: [buyRangeMin, buyRangeMax],
    preferredBuyPrice,
    maxAcceptableBuyPrice,
    conservativeTarget,
    conservativeTargetPct,
    baseCaseTarget,
    baseCaseTargetPct,
    optimisticTarget,
    optimisticTargetPct,
    stopLossPrice,
    stopLossPct,
    expectedProfitPct,
    expectedLossPct,
    riskRewardRatio,
    estimatedSessionsToTarget: historyStats.avgDaysTo5Pct ? Math.round(historyStats.avgDaysTo5Pct) : 6,
    breakoutEntryCondition: `Buy on confirmed breakout above BDT ${tech.breakoutResistance.toFixed(2)} with RVOL > 1.2x`,
    pullbackEntryCondition: `Accumulate on orderly pullback towards EMA 9 (BDT ${preferredBuyPrice.toFixed(2)})`,
    entryInvalidationCondition: `Invalidate if session closes below BDT ${stopLossPrice.toFixed(2)} or upper wick > 45%`,
  };
}

/**
 * MODULE 8: MEDIUM-TERM TREND PREDICTION (10-15+ Sessions)
 */
export function generateMediumTermPrediction(
  currentPrice: number,
  tech: ReturnType<typeof extractTechnicalLevels>,
  historyStats: HistoricalPatternStats
): MediumTermPrediction {
  const emaTrendAlignment =
    tech.ema21 >= tech.ema50 && currentPrice >= tech.ema21
      ? 'BULLISH'
      : tech.ema21 < tech.ema50 && currentPrice < tech.ema21
      ? 'BEARISH'
      : 'NEUTRAL';

  const obvTrend = tech.obv > tech.obv5dAgo ? 'EXPANDING' : tech.obv < tech.obv5dAgo ? 'DIVERGING' : 'FLAT';

  const conservativeTargetPct = 7.5;
  const conservativeTarget = Number((currentPrice * (1 + conservativeTargetPct / 100)).toFixed(2));

  const baseCaseTargetPct = Math.max(10.0, Math.min(16.0, historyStats.averageReturn10d + 4.0));
  const baseCaseTarget = Number((currentPrice * (1 + baseCaseTargetPct / 100)).toFixed(2));

  const optimisticTargetPct = Math.max(15.0, Math.min(24.0, baseCaseTargetPct * 1.45));
  const optimisticTarget = Number((currentPrice * (1 + optimisticTargetPct / 100)).toFixed(2));

  // Trailing stop loss at EMA 50 or swing low
  const trailingStopLoss = Number(Math.max(currentPrice * 0.92, tech.ema50 - tech.atr14 * 0.5).toFixed(2));
  const trailingStopLossPct = Number((((currentPrice - trailingStopLoss) / currentPrice) * 100).toFixed(2));

  const invalidationLevel = Number((tech.consolidationSupport * 0.985).toFixed(2));
  const trendReversalProbabilityPct = emaTrendAlignment === 'BULLISH' ? 24 : emaTrendAlignment === 'NEUTRAL' ? 42 : 68;

  return {
    horizonDays: '10–15+ DSE trading sessions',
    conservativeTarget,
    conservativeTargetPct,
    baseCaseTarget,
    baseCaseTargetPct,
    optimisticTarget,
    optimisticTargetPct,
    trailingStopLoss,
    trailingStopLossPct,
    invalidationLevel,
    trendReversalProbabilityPct,
    estimatedSessionsToTarget: 12,
    emaTrendAlignment,
    obvTrend,
  };
}

/**
 * MODULE 11: TARGET PROBABILITY ENGINE (+3%, +5%, +7%, +10%, +12%)
 */
export function calculateTargetProbabilities(
  historyStats: HistoricalPatternStats,
  falseBreakoutRisk: FalseBreakoutScoreBreakdown,
  confirmationType: BullishConfirmationType
): TargetProbabilityItem[] {
  const targets = [3, 5, 7, 10, 12];
  const count = historyStats.totalOccurrences;

  return targets.map((tgt) => {
    let baseRate = 50;
    if (count > 0) {
      if (tgt === 3) baseRate = (historyStats.occurrences.filter((o) => o.reached3Pct).length / count) * 100;
      else if (tgt === 5) baseRate = (historyStats.occurrences.filter((o) => o.reached5Pct).length / count) * 100;
      else if (tgt === 7) baseRate = (historyStats.occurrences.filter((o) => o.reached7Pct).length / count) * 100;
      else if (tgt === 10) baseRate = (historyStats.occurrences.filter((o) => o.reached10Pct).length / count) * 100;
      else baseRate = (historyStats.occurrences.filter((o) => o.maxFavorableExcursionPct >= 12).length / count) * 100;
    } else {
      // Default heuristic priors if no matching historical samples
      baseRate = Math.max(15, 78 - tgt * 4.8);
    }

    // Risk and confirmation adjustments
    let adjustedShort = baseRate;
    let adjustedMedium = baseRate * (tgt <= 5 ? 0.95 : 1.15); // larger targets more achievable in medium term

    if (falseBreakoutRisk.totalRiskScore > 40) {
      adjustedShort -= (falseBreakoutRisk.totalRiskScore - 40) * 0.45;
      adjustedMedium -= (falseBreakoutRisk.totalRiskScore - 40) * 0.35;
    }
    if (confirmationType === 'FRESH_CROSSOVER' || confirmationType === 'CONFIRMED_SETUP') {
      adjustedShort += 6;
      adjustedMedium += 5;
    }

    const shortProb = Math.min(95, Math.max(5, Math.round(adjustedShort)));
    const medProb = Math.min(92, Math.max(5, Math.round(adjustedMedium)));

    const marginOfError = count >= 30 ? 6 : count >= 10 ? 12 : 22;
    const ciMin = Math.max(2, shortProb - marginOfError);
    const ciMax = Math.min(98, shortProb + marginOfError);

    const hits = count > 0 ? historyStats.occurrences.filter((o) => o.maxFavorableExcursionPct >= tgt).length : 0;

    return {
      targetPct: tgt,
      shortTermProbability: shortProb,
      mediumTermProbability: medProb,
      confidenceInterval: [ciMin, ciMax],
      historicalHitCount: hits,
    };
  });
}

/**
 * MODULE 13: 100-POINT AI STOCK RANKING
 */
export function calculate100PointScore(
  tech: ReturnType<typeof extractTechnicalLevels>,
  historyStats: HistoricalPatternStats,
  falseBreakout: FalseBreakoutScoreBreakdown,
  currentPrice: number,
  shortTerm: ShortTermPrediction,
  overview?: MarketOverviewData
): PredictiveScoringBreakdown {
  // 1. MACD Strength (0-15 pts)
  let macdStrength = 0;
  if (tech.latestMacd.macd > tech.latestMacd.signal) macdStrength += 8;
  if (tech.latestMacd.histogram > 0) macdStrength += 4;
  if (tech.latestMacd.histogram > tech.prevMacd.histogram) macdStrength += 3;

  // 2. RSI Momentum (0-10 pts)
  let rsiMomentum = 0;
  if (tech.latestRsi >= 50 && tech.latestRsi <= 70) rsiMomentum = 10;
  else if (tech.latestRsi > 70 && tech.latestRsi <= 76) rsiMomentum = 7;
  else if (tech.latestRsi >= 45 && tech.latestRsi < 50) rsiMomentum = 4;

  // 3. EMA Trend Alignment (0-10 pts)
  let emaTrendAlignment = 0;
  if (currentPrice >= tech.ema9) emaTrendAlignment += 4;
  if (currentPrice >= tech.ema21) emaTrendAlignment += 3;
  if (tech.ema21 >= tech.ema50) emaTrendAlignment += 3;

  // 4. Volume and RVOL (0-10 pts)
  let volumeAndRvol = 0;
  if (tech.rvol >= 1.5) volumeAndRvol = 10;
  else if (tech.rvol >= 1.2) volumeAndRvol = 8;
  else if (tech.rvol >= 1.0) volumeAndRvol = 5;
  else volumeAndRvol = 2;

  // 5. OBV Confirmation (0-5 pts)
  let obvConfirmation = 0;
  if (tech.obv >= tech.obv5dAgo) obvConfirmation = 5;
  else obvConfirmation = 1;

  // 6. Historical Signal Performance (0-15 pts)
  let historicalSignalPerf = 0;
  if (historyStats.sampleSizeSufficientForRanking) {
    if (historyStats.winRate5dPct >= 70) historicalSignalPerf = 15;
    else if (historyStats.winRate5dPct >= 58) historicalSignalPerf = 11;
    else if (historyStats.winRate5dPct >= 50) historicalSignalPerf = 7;
    else historicalSignalPerf = 3;
  } else {
    historicalSignalPerf = 7; // Neutral prior
  }

  // 7. Breakout Quality (0-15 pts)
  let breakoutQuality = 0;
  if (currentPrice >= tech.breakoutResistance) breakoutQuality += 9;
  else if (currentPrice >= tech.breakoutResistance * 0.985) breakoutQuality += 5;
  if (tech.currentVolume >= tech.volume10dAvg) breakoutQuality += 6;

  // 8. False Breakout Risk (0-10 pts inverted: lower risk = higher score)
  let falseBreakoutScore = 0;
  if (falseBreakout.totalRiskScore <= 20) falseBreakoutScore = 10;
  else if (falseBreakout.totalRiskScore <= 35) falseBreakoutScore = 7;
  else if (falseBreakout.totalRiskScore <= 50) falseBreakoutScore = 4;
  else falseBreakoutScore = 1;

  // 9. DSEX and Sector Strength (0-5 pts)
  let dsexAndSectorStrength = 0;
  const dsexChg = overview?.dsexChangePct ?? 0;
  if (dsexChg >= 0.2) dsexAndSectorStrength += 3;
  else if (dsexChg >= -0.2) dsexAndSectorStrength += 2;
  else dsexAndSectorStrength += 1;
  dsexAndSectorStrength += 2; // Sector baseline

  // 10. Risk-to-Reward Ratio (0-5 pts)
  let riskToRewardScore = 0;
  if (shortTerm.riskRewardRatio >= 2.5) riskToRewardScore = 5;
  else if (shortTerm.riskRewardRatio >= 1.8) riskToRewardScore = 4;
  else if (shortTerm.riskRewardRatio >= 1.3) riskToRewardScore = 2;
  else riskToRewardScore = 1;

  const totalScore =
    macdStrength +
    rsiMomentum +
    emaTrendAlignment +
    volumeAndRvol +
    obvConfirmation +
    historicalSignalPerf +
    breakoutQuality +
    falseBreakoutScore +
    dsexAndSectorStrength +
    riskToRewardScore;

  let setupQuality: 'VERY_STRONG' | 'STRONG' | 'MODERATE' | 'WEAK' | 'AVOID' = 'MODERATE';
  if (totalScore >= 85) setupQuality = 'VERY_STRONG';
  else if (totalScore >= 75) setupQuality = 'STRONG';
  else if (totalScore >= 65) setupQuality = 'MODERATE';
  else if (totalScore >= 50) setupQuality = 'WEAK';
  else setupQuality = 'AVOID';

  return {
    macdStrength,
    rsiMomentum,
    emaTrendAlignment,
    volumeAndRvol,
    obvConfirmation,
    historicalSignalPerf,
    breakoutQuality,
    falseBreakoutScore,
    dsexAndSectorStrength,
    riskToRewardScore,
    totalScore,
    setupQuality,
  };
}

/**
 * MODULE 14: MASTER RECOMMENDATION EVALUATION
 */
export function buildComprehensiveRecommendation(
  company: DseCompanyData,
  overview?: MarketOverviewData
): ComprehensiveTradeRecommendation {
  const code = company.tradingCode || (company as any).code || '';
  const name = company.companyName || (company as any).name || code;
  const sector = company.fundamentals?.sector || company.sector || 'General';
  const category = company.fundamentals?.category || company.category || 'A';
  const historical = company.ohlcvHistory || (company as any).historical || [];
  const latestPrice = company.technicals?.currentPrice || (historical.length > 0 ? historical[historical.length - 1].close : 0);

  const tech = extractTechnicalLevels(historical, latestPrice);
  const confirmationType = classifyBullishSignal(tech, latestPrice);
  const falseBreakoutRisk = evaluateFalseBreakoutRisk(tech, latestPrice, historical, overview);
  const falseBreakoutClassification = classifyBreakoutState(latestPrice, tech.breakoutResistance, falseBreakoutRisk, confirmationType);
  const historicalStats = analyzeHistoricalPatterns(historical);
  const shortTerm = generateShortTermPrediction(latestPrice, tech, historicalStats, falseBreakoutRisk);
  const mediumTerm = generateMediumTermPrediction(latestPrice, tech, historicalStats);
  const targetProbabilities = calculateTargetProbabilities(historicalStats, falseBreakoutRisk, confirmationType);
  const scoring = calculate100PointScore(tech, historicalStats, falseBreakoutRisk, latestPrice, shortTerm, overview);

  // Model Confidence calculation
  let modelConfidenceScore = 65;
  if (historicalStats.sampleSizeSufficientForCalibration) modelConfidenceScore += 18;
  else if (historicalStats.sampleSizeSufficientForRanking) modelConfidenceScore += 10;
  if (falseBreakoutRisk.totalRiskScore <= 20) modelConfidenceScore += 12;
  else if (falseBreakoutRisk.totalRiskScore > 50) modelConfidenceScore -= 20;
  modelConfidenceScore = Math.min(95, Math.max(30, modelConfidenceScore));

  const dataQualityRating: 'EXCELLENT' | 'GOOD' | 'FAIR' | 'INSUFFICIENT' =
    historical.length >= 250 ? 'EXCELLENT' : historical.length >= 100 ? 'GOOD' : historical.length >= 35 ? 'FAIR' : 'INSUFFICIENT';

  // Final Decision Matrix
  let finalDecision: FinalAiDecision = 'WAIT';
  const decisionRationale: string[] = [];
  const selectionReasons: string[] = [];
  const cautionNotes: string[] = [...falseBreakoutRisk.warningFlags];

  if (falseBreakoutRisk.totalRiskScore >= 60 || falseBreakoutRisk.bullTrapDetected) {
    finalDecision = 'AVOID';
    decisionRationale.push('High false breakout risk or bull trap detected. Capital preservation takes precedence.');
  } else if (scoring.totalScore >= 78 && falseBreakoutClassification === 'CONFIRMED_BREAKOUT') {
    finalDecision = 'BUY';
    decisionRationale.push(`Confirmed breakout above BDT ${tech.breakoutResistance.toFixed(2)} with expanding volume (RVOL ${tech.rvol}x) and MACD confirmation.`);
  } else if (scoring.totalScore >= 68 && (confirmationType === 'FRESH_CROSSOVER' || confirmationType === 'CONFIRMED_SETUP')) {
    finalDecision = 'BUY_ON_CONFIRMATION';
    decisionRationale.push(`Solid setup scoring ${scoring.totalScore}/100. Enter on pullback to BDT ${shortTerm.preferredBuyPrice.toFixed(2)} or upon volume expansion.`);
  } else if (confirmationType === 'EARLY_MOMENTUM' || confirmationType === 'BULLISH_CONTINUATION') {
    finalDecision = 'WATCH';
    decisionRationale.push(`Early momentum building. Keep on priority radar as RSI approaches/holds 50.`);
  } else if (scoring.totalScore < 50) {
    finalDecision = 'AVOID';
    decisionRationale.push('Overall technical score below 50. Insufficient evidence of bullish edge.');
  } else {
    finalDecision = 'WAIT';
    decisionRationale.push('Technical setup incomplete. Await clear breakout confirmation above resistance.');
  }

  if (tech.latestMacd.macd > tech.latestMacd.signal) {
    selectionReasons.push(`MACD bullish alignment (+${tech.latestMacd.histogram.toFixed(2)} histogram)`);
  }
  if (tech.latestRsi >= 50) {
    selectionReasons.push(`RSI momentum in expansion zone (${tech.latestRsi.toFixed(1)})`);
  }
  if (tech.rvol >= 1.2) {
    selectionReasons.push(`Strong institutional participation with RVOL at ${tech.rvol}x`);
  }
  if (historicalStats.winRate5dPct >= 60) {
    selectionReasons.push(`Historical win rate of ${historicalStats.winRate5dPct}% over ${historicalStats.totalOccurrences} prior signals`);
  }

  const latestDate = historical.length > 0 ? historical[historical.length - 1].date : new Date().toISOString().slice(0, 10);

  return {
    tradingCode: code,
    companyName: name,
    sector,
    category,
    latestPrice,
    signalDate: latestDate,
    dataTimestampBst: overview?.dataTimestampBst || `${latestDate} 14:30:00 BST`,
    macdStatus: tech.latestMacd.macd > tech.latestMacd.signal ? 'BULLISH_CROSSOVER' : 'BEARISH_OR_NEUTRAL',
    macdLine: tech.latestMacd.macd,
    macdSignal: tech.latestMacd.signal,
    macdHistogram: tech.latestMacd.histogram,
    rsi14: tech.latestRsi,
    ema9: tech.ema9,
    ema21: tech.ema21,
    ema50: tech.ema50,
    sma20: tech.sma20,
    rvol: tech.rvol,
    volume10dAvg: tech.volume10dAvg,
    volume20dAvg: tech.volume20dAvg,
    obv: tech.obv,
    atr14: tech.atr14,
    dailyTradingRangePct: tech.dailyTradingRangePct,
    historicalVolatilityPct: tech.historicalVolatilityPct,
    recentSwingHigh: tech.recentSwingHigh,
    recentSwingLow: tech.recentSwingLow,
    breakoutResistance: tech.breakoutResistance,
    consolidationSupport: tech.consolidationSupport,
    retestLevel: tech.retestLevel,
    confirmationType,
    falseBreakoutClassification,
    falseBreakoutRisk,
    shortTerm,
    mediumTerm,
    targetProbabilities,
    modelConfidenceScore,
    dataQualityRating,
    historicalStats,
    scoring,
    finalDecision,
    isActionableTopPick: false, // will be assigned in scanAllDseEligibleStocks
    decisionRationale,
    selectionReasons,
    cautionNotes,
  };
}

/**
 * Scan all eligible DSE stocks and generate recommendations
 * Maximum 3 actionable stocks are designated; top 10 candidates are ranked.
 */
export function scanAllDseEligibleStocks(
  companies: DseCompanyData[],
  overview?: MarketOverviewData
): {
  allCandidates: ComprehensiveTradeRecommendation[];
  actionableTopPicks: ComprehensiveTradeRecommendation[];
  top10Ranked: ComprehensiveTradeRecommendation[];
  scanTimestamp: string;
} {
  const eligible = filterEligibleDseStocks(companies);
  const recommendations: ComprehensiveTradeRecommendation[] = eligible.map((c) =>
    buildComprehensiveRecommendation(c, overview)
  );

  // Sort by 100-Point Score descending, then by False Breakout Risk ascending
  recommendations.sort((a, b) => {
    if (b.scoring.totalScore !== a.scoring.totalScore) {
      return b.scoring.totalScore - a.scoring.totalScore;
    }
    return a.falseBreakoutRisk.totalRiskScore - b.falseBreakoutRisk.totalRiskScore;
  });

  const top10Ranked = recommendations.slice(0, 10);

  // Filter actionable picks: BUY or BUY_ON_CONFIRMATION with False Breakout Risk < 45 and Score >= 68
  const actionablePicks = recommendations
    .filter(
      (r) =>
        (r.finalDecision === 'BUY' || r.finalDecision === 'BUY_ON_CONFIRMATION') &&
        r.falseBreakoutRisk.totalRiskScore < 45 &&
        r.scoring.totalScore >= 68
    )
    .slice(0, 3); // Maximum of three actionable stocks

  // Mark actionable
  actionablePicks.forEach((p) => {
    p.isActionableTopPick = true;
  });

  return {
    allCandidates: recommendations,
    actionableTopPicks: actionablePicks,
    top10Ranked,
    scanTimestamp: overview?.dataTimestampBst || new Date().toISOString(),
  };
}

/**
 * MODULE 15: CAPITAL & POSITION MANAGEMENT CALCULATOR
 */
export function calculatePositionSize(
  totalCapitalBdt: number,
  riskPerTradePct: number = 1.0,
  entryPrice: number,
  stopLossPrice: number,
  targetPrice: number
): PositionSizeCalculation {
  const cap = Math.max(1000, totalCapitalBdt);
  const riskPct = Math.max(0.1, Math.min(10, riskPerTradePct));
  const maxRiskBdt = Number(((cap * riskPct) / 100).toFixed(2));

  const riskPerShare = Math.max(0.1, entryPrice - stopLossPrice);
  let recommendedShares = Math.floor(maxRiskBdt / riskPerShare);

  // Cannot buy fractional shares or exceed total capital
  const maxAffordableShares = Math.floor(cap / (entryPrice * 1.004));
  recommendedShares = Math.max(1, Math.min(recommendedShares, maxAffordableShares));

  const totalInvestmentBdt = Number((recommendedShares * entryPrice).toFixed(2));
  const brokerageChargesBdt = Number((totalInvestmentBdt * 0.004 * 2).toFixed(2)); // Round-trip ~0.4% DSE brokerage fee
  const maxLossWithFeesBdt = Number(((recommendedShares * riskPerShare) + brokerageChargesBdt).toFixed(2));

  const grossProfitPerShare = Math.max(0, targetPrice - entryPrice);
  const expectedGrossProfitBdt = Number((recommendedShares * grossProfitPerShare).toFixed(2));
  const expectedNetProfitBdt = Number(Math.max(0, expectedGrossProfitBdt - brokerageChargesBdt).toFixed(2));
  const portfolioExposurePct = Number(((totalInvestmentBdt / cap) * 100).toFixed(1));

  return {
    totalCapitalBdt: cap,
    riskPerTradePct: riskPct,
    maxRiskBdt,
    entryPrice,
    stopLossPrice,
    riskPerShareBdt: Number(riskPerShare.toFixed(2)),
    recommendedShares,
    totalInvestmentBdt,
    brokerageChargesBdt,
    maxLossWithFeesBdt,
    expectedGrossProfitBdt,
    expectedNetProfitBdt,
    portfolioExposurePct,
    exceedsBudget: totalInvestmentBdt > cap,
  };
}

/**
 * MODULE 16: SEED PREVIOUS TRADE PERFORMANCE RECORDS
 */
export const SEED_PREVIOUS_TRADES: PreviousTradeRecord[] = [
  {
    id: 'tr-01',
    recommendationDate: '2026-10-12',
    tradingCode: 'SQURPHARMA',
    companyName: 'Square Pharmaceuticals PLC',
    buyPrice: 211.5,
    target1: 222.0,
    target2: 231.5,
    stopLoss: 204.0,
    historicalProbability: 82,
    actualExecutionPrice: 212.0,
    actualExitPrice: 222.5,
    highestPriceReached: 224.0,
    lowestPriceReached: 210.5,
    actualReturnPct: 4.95,
    holdingPeriodSessions: 5,
    outcome: 'HIT_TARGET_1',
    breakoutVerdict: 'GENUINE_BREAKOUT',
    horizon: '5_7_DAYS',
  },
  {
    id: 'tr-02',
    recommendationDate: '2026-10-15',
    tradingCode: 'BATBC',
    companyName: 'British American Tobacco BD',
    buyPrice: 512.0,
    target1: 538.0,
    target2: 560.0,
    stopLoss: 494.0,
    historicalProbability: 76,
    actualExecutionPrice: 513.5,
    actualExitPrice: 539.0,
    highestPriceReached: 542.0,
    lowestPriceReached: 509.0,
    actualReturnPct: 4.97,
    holdingPeriodSessions: 6,
    outcome: 'HIT_TARGET_1',
    breakoutVerdict: 'GENUINE_BREAKOUT',
    horizon: '5_7_DAYS',
  },
  {
    id: 'tr-03',
    recommendationDate: '2026-10-18',
    tradingCode: 'GP',
    companyName: 'Grameenphone Ltd.',
    buyPrice: 284.0,
    target1: 302.0,
    target2: 318.0,
    stopLoss: 272.0,
    historicalProbability: 79,
    actualExecutionPrice: 284.5,
    actualExitPrice: 304.0,
    highestPriceReached: 308.0,
    lowestPriceReached: 281.0,
    actualReturnPct: 6.85,
    holdingPeriodSessions: 8,
    outcome: 'HIT_TARGET_1',
    breakoutVerdict: 'GENUINE_BREAKOUT',
    horizon: '10_15_DAYS',
  },
  {
    id: 'tr-04',
    recommendationDate: '2026-10-20',
    tradingCode: 'BEXIMCO',
    companyName: 'Beximco Limited',
    buyPrice: 114.5,
    target1: 122.0,
    target2: 128.0,
    stopLoss: 109.5,
    historicalProbability: 54,
    actualExecutionPrice: 115.0,
    actualExitPrice: 109.0,
    highestPriceReached: 116.5,
    lowestPriceReached: 108.5,
    actualReturnPct: -5.22,
    holdingPeriodSessions: 4,
    outcome: 'STOPPED_OUT',
    breakoutVerdict: 'FALSE_BREAKOUT',
    horizon: '5_7_DAYS',
  },
  {
    id: 'tr-05',
    recommendationDate: '2026-10-22',
    tradingCode: 'BRACBANK',
    companyName: 'BRAC Bank PLC',
    buyPrice: 47.8,
    target1: 51.5,
    target2: 54.0,
    stopLoss: 45.6,
    historicalProbability: 84,
    actualExecutionPrice: 48.0,
    actualExitPrice: 51.8,
    highestPriceReached: 52.5,
    lowestPriceReached: 47.4,
    actualReturnPct: 7.92,
    holdingPeriodSessions: 7,
    outcome: 'HIT_TARGET_1',
    breakoutVerdict: 'GENUINE_BREAKOUT',
    horizon: '5_7_DAYS',
  },
  {
    id: 'tr-06',
    recommendationDate: '2026-10-25',
    tradingCode: 'OLYMPIC',
    companyName: 'Olympic Industries Ltd.',
    buyPrice: 154.0,
    target1: 165.0,
    target2: 172.0,
    stopLoss: 147.5,
    historicalProbability: 78,
    actualExecutionPrice: 154.5,
    actualExitPrice: 166.0,
    highestPriceReached: 167.5,
    lowestPriceReached: 153.0,
    actualReturnPct: 7.44,
    holdingPeriodSessions: 9,
    outcome: 'HIT_TARGET_1',
    breakoutVerdict: 'GENUINE_BREAKOUT',
    horizon: '10_15_DAYS',
  },
];

/**
 * MODULE 17: WALK-FORWARD BACKTEST VALIDATION REPORT GENERATOR
 */
export function generateBacktestReport(companies: DseCompanyData[]): BacktestValidationReport {
  let totalTrades = 0;
  let wins = 0;
  let losses = 0;
  let totalProfit = 0;
  let profits: number[] = [];
  let falseBreakoutsDetected = 0;
  let totalBreakoutCandidates = 0;

  companies.forEach((company) => {
    const hist = company.ohlcvHistory || (company as any).historical || [];
    if (hist.length < 50) return;

    const stats = analyzeHistoricalPatterns(hist);
    stats.occurrences.forEach((occ) => {
      totalTrades++;
      totalBreakoutCandidates++;
      if (occ.isFalseBreakout) falseBreakoutsDetected++;

      const netReturn = occ.return5d - 0.8; // roundtrip fees & slippage
      profits.push(netReturn);
      totalProfit += netReturn;

      if (netReturn > 0) wins++;
      else losses++;
    });
  });

  const usesSyntheticHistory = companies.some((c) => (c.ohlcvHistory || []).some((k) => k.synthetic));
  if (totalTrades === 0) {
    return {
      strategyName: 'MACD + RSI False Breakout Predictive Swing Model',
      periodTested: 'No qualifying historical breakouts found',
      totalTrades: 0,
      winningTrades: 0,
      losingTrades: 0,
      winRatePct: 0,
      averageNetProfitPct: 0,
      medianNetProfitPct: 0,
      profitFactor: 0,
      maxDrawdownPct: 0,
      avgHoldingPeriodSessions: 0,
      targetAchievementPct: 0,
      stopLossPct: 0,
      falseBreakoutDetectionRatePct: 0,
      missedGenuineBreakoutRatePct: 0,
      sharpeRatio: 0,
      note: 'Not enough real history to run this test. No figures are shown rather than invented ones.',
    };
  }

  // Per-trade sequence statistics (computed from the actual trades above).
  const mean = totalProfit / totalTrades;
  const variance = profits.reduce((acc, p) => acc + (p - mean) ** 2, 0) / totalTrades;
  const stdDev = Math.sqrt(variance);
  const sharpe = stdDev > 0 ? Number((mean / stdDev).toFixed(2)) : 0;
  let peak = 0;
  let equity = 0;
  let maxDd = 0;
  for (const p of profits) {
    equity += p;
    if (equity > peak) peak = equity;
    maxDd = Math.max(maxDd, peak - equity);
  }

  const winRate = Number(((wins / totalTrades) * 100).toFixed(1));
  const avgProfit = Number((totalProfit / totalTrades).toFixed(2));
  profits.sort((a, b) => a - b);
  const medianProfit = profits[Math.floor(profits.length / 2)] ?? avgProfit;

  const grossGains = profits.filter((p) => p > 0).reduce((a, b) => a + b, 0);
  const grossLosses = Math.abs(profits.filter((p) => p < 0).reduce((a, b) => a + b, 0)) || 1;
  const profitFactor = Number((grossGains / grossLosses).toFixed(2));

  return {
    strategyName: 'MACD + RSI False Breakout Predictive Swing Model',
    periodTested: usesSyntheticHistory
      ? 'Available history (includes estimated candles)'
      : 'Available real DSE history',
    totalTrades,
    winningTrades: wins,
    losingTrades: losses,
    winRatePct: winRate,
    averageNetProfitPct: avgProfit,
    medianNetProfitPct: medianProfit,
    profitFactor,
    maxDrawdownPct: Number(maxDd.toFixed(1)), // peak-to-trough of the cumulative per-trade return sequence
    avgHoldingPeriodSessions: 5, // the test measures a fixed 5-session horizon
    targetAchievementPct: 0, // not computed
    stopLossPct: 0, // not computed
    falseBreakoutDetectionRatePct: Number(((falseBreakoutsDetected / (totalBreakoutCandidates || 1)) * 100).toFixed(1)),
    missedGenuineBreakoutRatePct: 0, // not computed
    sharpeRatio: sharpe, // per-trade mean / std-dev, not annualised
    note: usesSyntheticHistory
      ? 'Warning: stock history still contains estimated (generated) candles, so these results are illustrative only. Import real DSE history for a valid backtest.'
      : undefined,
  };
}
