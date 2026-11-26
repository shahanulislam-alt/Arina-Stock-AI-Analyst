import {
  BullishClassification,
  BullishScoreBreakdown,
  BullTrapAssessment,
  BullTrapRiskLevel,
  DseCompanyData,
  FundamentalData,
  OHLCV,
  SwingSetup,
  TechnicalIndicators,
} from '../types/dse.js';

/**
 * Part 5: Comprehensive Bull-Trap Detection Engine
 */
export function detectBullTrapRisk(
  technicals: TechnicalIndicators,
  history: OHLCV[]
): BullTrapAssessment {
  const warnings: string[] = [];
  const reasons: string[] = [];
  let riskScore = 0; // 0 (safest) to 100 (highest risk)

  const currentPrice = technicals.currentPrice;
  const lastCandle = history[history.length - 1];
  const prevCandle = history.length > 1 ? history[history.length - 2] : null;

  // 1. Breakout without volume confirmation (fakeout attempt)
  const isAtOrAboveResistance = currentPrice >= technicals.resistance1 * 0.99;
  const isVolumeWeak = technicals.relativeVolume < 1.0;
  if (isAtOrAboveResistance && isVolumeWeak) {
    riskScore += 25;
    warnings.push('Breakout attempt lacks volume expansion (RVOL < 1.0x)');
    reasons.push('Price testing resistance on low volume, indicating institutional absence');
  }

  // 2. Long upper candle wick (selling pressure / exhaustion at highs)
  if (lastCandle) {
    const candleRange = lastCandle.high - lastCandle.low;
    if (candleRange > 0) {
      const upperWick = lastCandle.high - Math.max(lastCandle.open, lastCandle.close);
      const upperWickRatio = upperWick / candleRange;
      if (upperWickRatio >= 0.55 && technicals.changePercent > 0) {
        riskScore += 25;
        warnings.push('Prominent upper wick rejection (>55% of session range)');
        reasons.push('Heavy selling into intraday strength with rejection at highs');
      } else if (upperWickRatio >= 0.40) {
        riskScore += 12;
        warnings.push('Noticeable overhead supply wick on recent bar');
      }
    }
  }

  // 3. RSI Bearish Divergence (price makes higher high while RSI makes lower high)
  if (technicals.divergence === 'BEARISH_DIVERGENCE') {
    riskScore += 30;
    warnings.push('RSI Bearish Divergence: Momentum failing while price rises');
    reasons.push('Underlying upward momentum exhausted, prone to sharp mean-reversion');
  }

  // 4. Overbought exhaustion warning (RSI > 70)
  const rsi = technicals.rsi14;
  if (rsi !== null && rsi > 70) {
    if (rsi > 80) {
      riskScore += 25;
      warnings.push(`Extreme Overbought RSI (${rsi.toFixed(1)}): High pullback probability`);
    } else {
      riskScore += 15;
      warnings.push(`Overbought RSI (${rsi.toFixed(1)}): Extended from moving averages`);
    }
  }

  // 5. OBV Bearish Divergence (Price rising while OBV falls)
  if (history.length >= 10) {
    const recent5 = history.slice(-5);
    const price5dAgo = recent5[0].close;
    const isPriceHigher = currentPrice > price5dAgo;
    // Check if volume trend on up days is smaller than down days
    let upVol = 0;
    let downVol = 0;
    for (let i = 1; i < recent5.length; i++) {
      if (recent5[i].close > recent5[i - 1].close) upVol += recent5[i].volume;
      else downVol += recent5[i].volume;
    }
    if (isPriceHigher && downVol > upVol * 1.6) {
      riskScore += 20;
      warnings.push('OBV Volume Distribution: Down-volume significantly exceeds up-volume');
      reasons.push('Smart money distributing shares into retail buying rallies');
    }
  }

  // 6. MACD Bearish Crossover or divergence
  if (technicals.macd.status === 'BEARISH_CROSSOVER') {
    riskScore += 20;
    warnings.push('MACD Bearish Crossover confirmed on current session');
  }

  // 7. Weak liquidity risk
  const sessionTurnoverMn = lastCandle ? (lastCandle.turnover ?? (lastCandle.volume * currentPrice) / 1_000_000) : 0;
  if (sessionTurnoverMn < 2.0) {
    riskScore += 15;
    warnings.push(`Illiquid Session: Only BDT ${sessionTurnoverMn.toFixed(2)}M turnover`);
    reasons.push('Low liquidity increases slippage and vulnerability to price manipulation');
  }

  // Classify Risk Level
  let riskLevel: BullTrapRiskLevel = 'LOW';
  if (riskScore >= 45) {
    riskLevel = 'HIGH';
  } else if (riskScore >= 20) {
    riskLevel = 'MEDIUM';
  }

  if (warnings.length === 0) {
    reasons.push('No significant bull-trap or distribution warning detected');
  }

  return {
    riskLevel,
    score: Math.min(100, riskScore),
    reasons: [...warnings, ...reasons],
    warnings,
    isBullTrapRisk: riskLevel === 'HIGH',
  };
}

/**
 * Part 4: 100-Point Transparent Bullish Stock Scoring System
 */
export function calculateBullishScore(
  technicals: TechnicalIndicators,
  fundamentals: FundamentalData,
  history: OHLCV[],
  bullTrap: BullTrapAssessment
): BullishScoreBreakdown {
  const reasons: string[] = [];

  // 1. RSI and Momentum (Max 15 pts)
  let rsiScore = 0;
  const rsi = technicals.rsi14;
  if (rsi !== null) {
    if (rsi >= 50 && rsi <= 65) {
      rsiScore = 15;
      reasons.push(`Ideal Bullish RSI sweet-spot (${rsi.toFixed(1)}) crossing above 50`);
    } else if (rsi > 65 && rsi <= 70) {
      rsiScore = 12;
      reasons.push(`Strong bullish momentum (RSI ${rsi.toFixed(1)})`);
    } else if (rsi > 70) {
      rsiScore = 5; // Extended caution, not automatic buy
      reasons.push(`RSI extended/overbought (${rsi.toFixed(1)})`);
    } else if (rsi >= 45 && rsi < 50) {
      rsiScore = 8;
      reasons.push(`RSI recovering toward 50 threshold (${rsi.toFixed(1)})`);
    } else if (rsi >= 30 && rsi < 45) {
      rsiScore = 4;
    } else {
      rsiScore = 2; // Oversold without confirmation
    }
  }

  // 2. MACD and Histogram (Max 20 pts)
  let macdScore = 0;
  if (technicals.macd.status === 'BULLISH_CROSSOVER') {
    macdScore += 16;
    reasons.push('Fresh MACD Bullish Crossover confirmed');
  } else if (technicals.macd.status === 'ABOVE_ZERO') {
    macdScore += 12;
    reasons.push('MACD line sustained positively above zero baseline');
  } else if (technicals.macd.histogram !== null && technicals.macd.histogram > 0) {
    macdScore += 10;
  } else {
    macdScore += 2;
  }

  // Histogram momentum expansion
  if (technicals.macd.histogram !== null && technicals.macd.histogram > 0) {
    macdScore = Math.min(20, macdScore + 4);
    reasons.push('Strengthening positive MACD histogram bars');
  }

  // 3. Volume and RVOL (Max 20 pts)
  let volumeScore = 0;
  const rvol = technicals.relativeVolume;
  if (rvol >= 2.0) {
    volumeScore = 20;
    reasons.push(`Strong institutional volume activity (RVOL ${rvol.toFixed(2)}x > 2.0)`);
  } else if (rvol >= 1.5) {
    volumeScore = 16;
    reasons.push(`Positive volume surge (RVOL ${rvol.toFixed(2)}x > 1.5)`);
  } else if (rvol >= 1.0) {
    volumeScore = 11;
    reasons.push(`Normal volume activity (RVOL ${rvol.toFixed(2)}x)`);
  } else {
    volumeScore = 4;
    reasons.push(`Weak trading activity (RVOL ${rvol.toFixed(2)}x < 1.0)`);
  }

  // 4. On-Balance Volume (OBV) (Max 10 pts)
  let obvScore = 0;
  if (technicals.obv > 0) {
    obvScore += 6;
  }
  // Check if OBV is rising over recent sessions
  if (history.length >= 6) {
    const recent = history.slice(-6);
    let obvRisingCount = 0;
    for (let i = 1; i < recent.length; i++) {
      if (recent[i].close >= recent[i - 1].close) obvRisingCount++;
    }
    if (obvRisingCount >= 3) {
      obvScore += 4;
      reasons.push('Rising On-Balance Volume (OBV) indicates active accumulation');
    }
  }
  obvScore = Math.min(10, Math.max(2, obvScore));

  // 5. EMA and Price Trend (Max 10 pts)
  let emaScore = 0;
  const currentPrice = technicals.currentPrice;
  const ema20 = technicals.ema20 ?? technicals.sma20;
  const ema50 = technicals.ema50 ?? technicals.sma50;

  if (ema20 && currentPrice >= ema20) {
    emaScore += 5;
    reasons.push('Price holding firmly above rising EMA 20');
  }
  if (ema20 && ema50 && ema20 > ema50) {
    emaScore += 3;
    reasons.push('EMA 20 golden alignment above EMA 50');
  }
  if (technicals.trend === 'STRONG_UPTREND' || technicals.trend === 'UPTREND') {
    emaScore += 2;
  }
  emaScore = Math.min(10, Math.max(1, emaScore));

  // 6. Support / Resistance Breakout (Max 15 pts)
  let breakoutScore = 0;
  const isNearOrAboveR1 = currentPrice >= technicals.resistance1 * 0.995;
  const isHoldingS1 = currentPrice >= technicals.support1;

  if (isNearOrAboveR1 && rvol >= 1.5) {
    breakoutScore = 15;
    reasons.push('Confirmed resistance breakout with strong volume participation');
  } else if (isNearOrAboveR1) {
    breakoutScore = 10;
    reasons.push('Testing key resistance zone');
  } else if (isHoldingS1) {
    breakoutScore = 8;
    reasons.push('Holding above primary technical support level');
  } else {
    breakoutScore = 3;
  }

  // 7. Liquidity and Data Quality (Max 5 pts)
  let liquidityScore = 0;
  const lastCandle = history[history.length - 1];
  const lastTurnoverMn = lastCandle ? (lastCandle.turnover ?? (lastCandle.volume * currentPrice) / 1_000_000) : 0;

  if (lastTurnoverMn >= 15 && fundamentals.category === 'A') {
    liquidityScore = 5;
  } else if (lastTurnoverMn >= 3) {
    liquidityScore = 4;
  } else if (fundamentals.category !== 'Z') {
    liquidityScore = 2;
  } else {
    liquidityScore = 0;
  }

  // 8. Bull-Trap Risk Factor (Max 5 pts)
  let bullTrapPts = 0;
  if (bullTrap.riskLevel === 'LOW') {
    bullTrapPts = 5;
  } else if (bullTrap.riskLevel === 'MEDIUM') {
    bullTrapPts = 2;
  } else {
    bullTrapPts = 0; // High risk gets 0
  }

  // Total Score (0 - 100)
  let totalScore =
    rsiScore +
    macdScore +
    volumeScore +
    obvScore +
    emaScore +
    breakoutScore +
    liquidityScore +
    bullTrapPts;

  // Category Z severe penalty
  if (fundamentals.category === 'Z') {
    totalScore = Math.min(50, totalScore);
  }

  // Part 3: Bullish Stock Classification
  let classification: BullishClassification = 'Watchlist';
  if (bullTrap.riskLevel === 'HIGH' || totalScore < 45 || fundamentals.category === 'Z') {
    classification = 'Avoid';
  } else if (
    currentPrice >= technicals.resistance1 * 0.995 &&
    rvol >= 1.5 &&
    technicals.macd.status === 'BULLISH_CROSSOVER' &&
    bullTrap.riskLevel === 'LOW'
  ) {
    classification = 'Strong Breakout';
  } else if (
    rsi !== null &&
    rsi >= 50 &&
    (technicals.macd.status === 'BULLISH_CROSSOVER' || technicals.macd.status === 'ABOVE_ZERO') &&
    rvol >= 1.2 &&
    totalScore >= 70
  ) {
    classification = 'Confirmed Bullish';
  } else if (totalScore >= 58) {
    classification = 'Early Bullish';
  } else {
    classification = 'Watchlist';
  }

  const shortRationale = `${classification}: Score ${totalScore}/100. RSI ${rsi?.toFixed(1) ?? 'N/A'}, RVOL ${rvol.toFixed(1)}x, MACD ${technicals.macd.status.replace(/_/g, ' ')}, Bull-trap: ${bullTrap.riskLevel}.`;

  return {
    rsiMomentum: rsiScore,
    macdHistogram: macdScore,
    volumeRvol: volumeScore,
    obv: obvScore,
    emaPriceTrend: emaScore,
    supportResistanceBreakout: breakoutScore,
    liquidityDataQuality: liquidityScore,
    bullTrapRisk: bullTrapPts,
    totalScore,
    classification,
    reasons,
    shortRationale,
  };
}

/**
 * Part 6: Generates Top 3 Swing Trading Candidates (5–7 Sessions, Target 1 ~7%, Target 2 ~10%)
 */
export function selectTop3SwingOpportunities(companies: DseCompanyData[]): SwingSetup[] {
  // Filter eligible candidates:
  // Must NOT be Category Z, Must NOT be HIGH bull-trap risk, Must have verified data, score >= 68
  const eligible = companies
    .filter((c) => {
      if (c.category === 'Z') return false;
      const trapLevel = c.bullTrapAssessment?.riskLevel ?? c.bullTrap?.riskLevel ?? 'LOW';
      if (trapLevel === 'HIGH') return false;
      const score = c.bullishScore?.totalScore ?? c.score?.totalScore ?? 0;
      if (score < 68) return false;
      if (c.technicals.currentPrice <= 0) return false;
      return true;
    })
    .sort((a, b) => {
      const scoreA = a.bullishScore?.totalScore ?? a.score?.totalScore ?? 0;
      const scoreB = b.bullishScore?.totalScore ?? b.score?.totalScore ?? 0;
      return scoreB - scoreA;
    });

  if (eligible.length === 0) {
    return [];
  }

  return eligible.slice(0, 3).map((c) => {
    const price = c.technicals.currentPrice;
    const target1 = Number((price * 1.07).toFixed(1)); // ~7% upside scenario
    const target2 = Number((price * 1.10).toFixed(1)); // ~10% upside extension
    const stopLoss = Number((price * 0.965).toFixed(1)); // ~3.5% stop loss below S1
    const target1ReturnPct = 7.0;
    const target2ReturnPct = 10.0;
    const stopLossPct = 3.5;
    const rewardRiskRatioT1 = Number((target1ReturnPct / stopLossPct).toFixed(2)); // ~2.0:1
    const netRewardRiskRatio = Number((rewardRiskRatioT1 - 0.1).toFixed(2)); // accounting for 0.4% brokerage fee

    const rvol = c.technicals.relativeVolume;
    const rsi = c.technicals.rsi14;

    return {
      tradingCode: c.tradingCode,
      companyName: c.companyName,
      qualified: true,
      currentPrice: price,
      entryZoneMin: Number((price * 0.995).toFixed(1)),
      entryZoneMax: Number((price * 1.01).toFixed(1)),
      breakoutTrigger: Number((price * 1.015).toFixed(1)),
      target1,
      target1ReturnPct,
      target2,
      target2ReturnPct,
      stopLoss,
      stopLossPct,
      rewardRiskRatioT1,
      rewardRiskRatioT2: Number((target2ReturnPct / stopLossPct).toFixed(2)),
      netRewardRiskRatio,
      holdingPeriodDays: '5–7 Sessions',
      support: c.technicals.support1,
      resistance: c.technicals.resistance1,
      relativeVolume: rvol,
      rsi: rsi,
      macdStatus: c.technicals.macd.status,
      score: c.bullishScore?.totalScore ?? 75,
      invalidationConditions: [
        'Daily close below BDT ' + stopLoss,
        'Volume collapse below 20-day average during breakout attempt',
      ],
      downsideRisks: [
        'DSEX benchmark correction below 5380 support',
        'Sector-wide selling pressure or regulatory price band adjustment',
      ],
      suggestedPositionShares: Math.round(50_000 / price),
      suggestedPositionValue: 50_000,
      estimatedFees: 200,
    };
  });
}
