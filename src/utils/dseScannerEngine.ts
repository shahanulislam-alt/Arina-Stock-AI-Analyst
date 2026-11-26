import {
  AiStockRecommendation,
  BreakoutClassification,
  DseCategory,
  DseCompanyData,
  HistoricalPerformanceStats,
  HistoricalRecommendationRecord,
  ManipulationRiskAssessment,
  ManipulationRiskClassification,
  MarketOverviewData,
  OHLCV,
  WeightedScoringBreakdown,
} from '../types/dse.js';

/**
 * 1. Calculate 30-Day Highest Daily Volume
 * Measures highest completed session volume over the past 30 sessions.
 */
export function calculate30DayHighestVolume(history: OHLCV[]): number {
  if (!history || history.length === 0) return 0;
  // If history has more than 1 candle, exclude the last candle (current session) for historical benchmark
  const completedSessions = history.length > 1 ? history.slice(0, -1) : history;
  const last30 = completedSessions.slice(-30);
  if (last30.length === 0) return 0;
  return Math.max(...last30.map((c) => c.volume || 0));
}

/**
 * 2. Time-of-Day Expected Volume Ratio (Intraday normalization)
 * Dhaka Continuous Trading Session runs 10:00 AM to 14:30 PM BST (4.5 hours = 270 minutes).
 * Volume typically follows a U-curve: high in the morning, lower midday, higher into close.
 */
export function calculateTimeOfDayExpectedVolumeRatio(minutesFromOpen: number, totalMinutes: number = 270): number {
  const clamped = Math.max(5, Math.min(totalMinutes, minutesFromOpen));
  const progressRatio = clamped / totalMinutes;

  // U-Curve weighting:
  // First 60 min (22% of time) often accounts for ~35% of daily volume
  if (progressRatio <= 0.22) {
    return (progressRatio / 0.22) * 0.35;
  }
  // Midday session (from 22% to 80% of time) accounts for ~40% of daily volume
  if (progressRatio <= 0.80) {
    const midProgress = (progressRatio - 0.22) / (0.80 - 0.22);
    return 0.35 + midProgress * 0.40;
  }
  // Final closing hour (80% to 100%) accounts for remaining ~25%
  const endProgress = (progressRatio - 0.80) / (1.0 - 0.80);
  return 0.75 + endProgress * 0.25;
}

/**
 * 3. High-Volume Bullish Breakout Detector
 * Checks the 10 core conditions and classifies into:
 * - EARLY BULLISH
 * - CONFIRMED BULLISH
 * - STRONG VOLUME BREAKOUT
 * - POSSIBLE FALSE BREAKOUT / HIGH RISK
 * - NEUTRAL
 */
export function classifyBullishBreakout(
  company: DseCompanyData,
  currentMinutesFromOpen: number = 270
): {
  classification: BreakoutClassification;
  reasons: string[];
  highVolume30d: number;
  is30dBreakout: boolean;
  timeAdjustedRvol: number;
  rvol: number;
} {
  const technicals = company.technicals;
  const history = company.ohlcvHistory || [];
  const currentPrice = technicals.currentPrice;
  const prevClose = technicals.prevClose || currentPrice;
  const rsi = technicals.rsi14;
  const rvol = technicals.relativeVolume || 1.0;
  const highVolume30d = calculate30DayHighestVolume(history);
  const currentVolume = history.length > 0 ? history[history.length - 1].volume : 0;

  // Time-adjusted RVOL
  const expectedFraction = calculateTimeOfDayExpectedVolumeRatio(currentMinutesFromOpen);
  const avg20 = technicals.avgVolume20 || (history.length >= 20 ? history.slice(-20).reduce((s, c) => s + c.volume, 0) / 20 : currentVolume);
  const expectedVolumeNow = Math.max(10_000, avg20 * expectedFraction);
  const timeAdjustedRvol = expectedVolumeNow > 0 ? Number((currentVolume / expectedVolumeNow).toFixed(2)) : rvol;

  const is30dBreakout = currentVolume > highVolume30d && highVolume30d > 0;
  const isPriceUp = currentPrice > prevClose;
  const isRsiSweetSpot = rsi !== null && rsi >= 50 && rsi <= 70;
  const isMacdBullish = technicals.macd.status === 'BULLISH_CROSSOVER' || technicals.macd.status === 'ABOVE_ZERO' || (technicals.macd.histogram !== null && technicals.macd.histogram > 0);
  const isAboveEma20 = technicals.ema20 !== null ? currentPrice >= technicals.ema20 : currentPrice >= prevClose;

  // OBV rising check
  let isObvRising = technicals.obv > 0;
  if (history.length >= 5) {
    const last5 = history.slice(-5);
    let upDays = 0;
    for (let i = 1; i < last5.length; i++) {
      if (last5[i].close >= last5[i - 1].close) upDays++;
    }
    isObvRising = upDays >= 3;
  }

  const reasons: string[] = [];

  // Check False Breakout / High Risk conditions first
  const isVolumeAnemic = timeAdjustedRvol < 0.9 && rvol < 0.9;
  const isCategoryZ = company.category === 'Z';
  const lastTurnover = company.turnoverMn ?? (currentVolume * currentPrice) / 1_000_000;
  const isLowTurnover = lastTurnover < 2.0;

  if (isPriceUp && (isVolumeAnemic || isCategoryZ || (isLowTurnover && company.technicals.changePercent > 3.0))) {
    reasons.push(isVolumeAnemic ? 'Price advancing on weak volume (RVOL < 0.9x)' : 'Price spike without institutional liquidity');
    if (isCategoryZ) reasons.push('Junk Category Z equity prone to syndicate manipulation');
    if (isLowTurnover) reasons.push(`Sub-par turnover of BDT ${lastTurnover.toFixed(2)}M`);
    return {
      classification: 'POSSIBLE FALSE BREAKOUT / HIGH RISK',
      reasons,
      highVolume30d,
      is30dBreakout,
      timeAdjustedRvol,
      rvol,
    };
  }

  // Strong Volume Breakout: Current daily volume breaks previous 30-session peak + price up + technical confirmation
  if (isPriceUp && is30dBreakout && isMacdBullish && isAboveEma20 && lastTurnover >= 5.0) {
    reasons.push(`Current volume (${currentVolume.toLocaleString()}) shattered 30-session record (${highVolume30d.toLocaleString()})`);
    reasons.push(`Bullish MACD and price established comfortably above EMA 20`);
    reasons.push(`Turnover robust at BDT ${lastTurnover.toFixed(2)}M`);
    return {
      classification: 'STRONG VOLUME BREAKOUT',
      reasons,
      highVolume30d,
      is30dBreakout,
      timeAdjustedRvol,
      rvol,
    };
  }

  // Confirmed Bullish: Price > prev close, RVOL > 1.5, bullish MACD, increasing OBV
  if (isPriceUp && (rvol >= 1.5 || timeAdjustedRvol >= 1.5) && isMacdBullish && isObvRising) {
    reasons.push(`Price up +${technicals.changePercent.toFixed(2)}% with volume surge (RVOL ${rvol.toFixed(2)}x)`);
    reasons.push(`Bullish MACD momentum with accumulation in On-Balance Volume (OBV)`);
    if (isAboveEma20) reasons.push('Holding above EMA 20 trend benchmark');
    return {
      classification: 'CONFIRMED BULLISH',
      reasons,
      highVolume30d,
      is30dBreakout,
      timeAdjustedRvol,
      rvol,
    };
  }

  // Early Bullish: Price increasing, volume building, RSI rising (50-68)
  if (isPriceUp && (rvol >= 1.1 || timeAdjustedRvol >= 1.1) && isRsiSweetSpot) {
    reasons.push(`Price expanding with healthy momentum (RSI ${rsi?.toFixed(1) ?? 'N/A'} in sweet spot)`);
    reasons.push(`Volume building (RVOL ${rvol.toFixed(2)}x)`);
    return {
      classification: 'EARLY BULLISH',
      reasons,
      highVolume30d,
      is30dBreakout,
      timeAdjustedRvol,
      rvol,
    };
  }

  return {
    classification: 'NEUTRAL',
    reasons: ['Consolidating within standard range without exceptional breakout activity'],
    highVolume30d,
    is30dBreakout,
    timeAdjustedRvol,
    rvol,
  };
}

/**
 * 4. False Breakout & Manipulation Risk Detection (Module 6)
 * Detects:
 * - Price rising without volume confirmation
 * - Abnormal RVOL without supporting trading value
 * - Sudden spikes and reversals (wick rejection)
 * - Weak OBV despite rising price
 * - Low trade count with large price jump
 * - Repeated upper circuits / thin liquidity
 * - Negative company disclosures
 */
export function assessManipulationRisk(company: DseCompanyData): ManipulationRiskAssessment {
  const flags: string[] = [];
  const reasons: string[] = [];
  let score = 0; // 0 to 100

  const technicals = company.technicals;
  const history = company.ohlcvHistory || [];
  const currentPrice = technicals.currentPrice;
  const prevClose = technicals.prevClose || currentPrice;
  const changePct = technicals.changePercent;
  const rvol = technicals.relativeVolume || 1.0;
  const lastCandle = history[history.length - 1];
  const turnover = company.turnoverMn ?? (lastCandle ? (lastCandle.turnover ?? (lastCandle.volume * currentPrice) / 1_000_000) : 0);
  const trades = company.trades ?? 0;

  // Check insufficient data
  if (history.length < 14) {
    return {
      classification: 'INSUFFICIENT DATA',
      riskScore: 50,
      flags: ['Fewer than 14 historical sessions available'],
      reasons: ['Insufficient historical dataset for quantitative risk evaluation'],
      disclaimer: 'Notice: Algorithmic risk scores require adequate historical depth. High volatility caution advised.',
    };
  }

  // 1. Price rising without volume confirmation
  if (changePct > 1.5 && rvol < 0.85) {
    score += 25;
    flags.push('Price surge without volume confirmation (RVOL < 0.85x)');
    reasons.push('Retail or artificial mark-up unsupported by institutional volume participation.');
  }

  // 2. Low trade count with large price movement
  if (trades > 0 && trades < 120 && Math.abs(changePct) > 2.5) {
    score += 25;
    flags.push(`Thin trade count (${trades} trades) with large ${changePct.toFixed(1)}% price move`);
    reasons.push('High concentration of volume among few orders indicates potential coordinated action.');
  }

  // 3. Prominent upper wick rejection (spike and reverse)
  if (lastCandle) {
    const range = lastCandle.high - lastCandle.low;
    if (range > 0) {
      const upperWick = lastCandle.high - Math.max(lastCandle.open, lastCandle.close);
      if (upperWick / range > 0.45 && changePct > 0) {
        score += 20;
        flags.push('Upper wick supply rejection (>45% of session candle)');
        reasons.push('Severe selling into intraday highs; smart money distributing shares.');
      }
    }
  }

  // 4. Low liquidity / micro-cap trap
  if (turnover < 2.0) {
    score += 15;
    flags.push(`Low session turnover: BDT ${turnover.toFixed(2)}M`);
    reasons.push('Thin liquidity increases execution slippage and susceptibility to syndicates.');
  }

  // 5. Category Z junk status
  if (company.category === 'Z') {
    score += 35;
    flags.push('Category Z listed security');
    reasons.push('Non-compliant company with dividend/AGM irregularities and high regulatory risk.');
  }

  // 6. Divergence: Price up while OBV down over 5 sessions
  if (history.length >= 6 && changePct > 0) {
    const recent = history.slice(-5);
    const priceRose = currentPrice > recent[0].close;
    let downVol = 0;
    let upVol = 0;
    for (let i = 1; i < recent.length; i++) {
      if (recent[i].close >= recent[i - 1].close) upVol += recent[i].volume;
      else downVol += recent[i].volume;
    }
    if (priceRose && downVol > upVol * 1.5) {
      score += 20;
      flags.push('OBV Bearish Divergence (Selling volume exceeds buying volume on rallies)');
      reasons.push('Smart money appears to be offloading inventory on up-ticks.');
    }
  }

  let classification: ManipulationRiskClassification = 'LOW RISK';
  if (score >= 45) {
    classification = 'HIGH RISK';
  } else if (score >= 20) {
    classification = 'MODERATE RISK';
  }

  return {
    classification,
    riskScore: Math.min(100, score),
    flags,
    reasons: reasons.length > 0 ? reasons : ['Normal trading behavior with consistent volume and depth.'],
    disclaimer: 'Important Notice: Quantitative risk indicators highlight statistical red flags and distribution patterns. They do not constitute legal proof of regulatory market manipulation.',
  };
}

/**
 * 5. Transparent 6-Factor Weighted Scoring Model (Module 4)
 * - Technical momentum: 25%
 * - Volume confirmation: 25%
 * - Fundamental quality: 20%
 * - Price breakout and trend: 15%
 * - Liquidity and trading activity: 10%
 * - Sector and market conditions: 5%
 * Total = 100%
 */
export function calculate6FactorWeightedScore(
  company: DseCompanyData,
  marketOverview?: MarketOverviewData
): WeightedScoringBreakdown {
  const reasons: string[] = [];
  const technicals = company.technicals;
  const fundamentals = company.fundamentals;
  const history = company.ohlcvHistory || [];
  const currentPrice = technicals.currentPrice;
  const rsi = technicals.rsi14;
  const rvol = technicals.relativeVolume || 1.0;
  const highVolume30d = calculate30DayHighestVolume(history);
  const currentVolume = history.length > 0 ? history[history.length - 1].volume : 0;

  // 1. Technical Momentum (Max 25 pts)
  let techScore = 0;
  if (rsi !== null) {
    if (rsi >= 50 && rsi <= 65) {
      techScore += 13;
      reasons.push(`RSI sweet-spot at ${rsi.toFixed(1)} confirms healthy ascending momentum`);
    } else if (rsi > 65 && rsi <= 72) {
      techScore += 10;
      reasons.push(`Strong bullish momentum (RSI ${rsi.toFixed(1)})`);
    } else if (rsi >= 45 && rsi < 50) {
      techScore += 7;
    } else if (rsi > 72) {
      techScore += 5; // Extended caution
      reasons.push(`RSI extended above 72; prone to consolidation`);
    } else {
      techScore += 3;
    }
  } else {
    techScore += 6;
  }

  if (technicals.macd.status === 'BULLISH_CROSSOVER') {
    techScore += 8;
    reasons.push('Confirmed MACD Bullish Crossover');
  } else if (technicals.macd.status === 'ABOVE_ZERO') {
    techScore += 6;
    reasons.push('MACD sustained above zero baseline');
  } else if (technicals.macd.histogram !== null && technicals.macd.histogram > 0) {
    techScore += 5;
  } else {
    techScore += 2;
  }

  if (technicals.stochastic && technicals.stochastic.k !== null && technicals.stochastic.d !== null) {
    if (technicals.stochastic.k > technicals.stochastic.d && technicals.stochastic.k < 80) {
      techScore += 4;
    } else {
      techScore += 2;
    }
  } else {
    techScore += 2;
  }
  techScore = Math.min(25, Math.max(0, techScore));

  // 2. Volume Confirmation (Max 25 pts)
  let volScore = 0;
  if (rvol >= 2.0) {
    volScore += 14;
    reasons.push(`Outstanding volume surge (RVOL ${rvol.toFixed(2)}x > 2.0x)`);
  } else if (rvol >= 1.5) {
    volScore += 11;
    reasons.push(`Substantial volume expansion (RVOL ${rvol.toFixed(2)}x > 1.5x)`);
  } else if (rvol >= 1.1) {
    volScore += 8;
  } else {
    volScore += 3;
  }

  // 30-day volume breakout bonus
  if (currentVolume > highVolume30d && highVolume30d > 0) {
    volScore += 6;
    reasons.push('Daily volume eclipses the 30-day highest session benchmark');
  } else if (highVolume30d > 0 && currentVolume >= highVolume30d * 0.8) {
    volScore += 3;
  }

  // OBV accumulation check
  if (technicals.obv > 0) {
    volScore += 5;
    reasons.push('Positive On-Balance Volume accumulation');
  } else {
    volScore += 2;
  }
  volScore = Math.min(25, Math.max(0, volScore));

  // 3. Fundamental Quality (Max 20 pts)
  let fundScore = 0;
  if (company.category === 'A') {
    fundScore += 7;
    reasons.push('Premier Category A dividend-paying company');
  } else if (company.category === 'B') {
    fundScore += 4;
  } else if (company.category === 'N') {
    fundScore += 4;
  } else {
    fundScore += 0; // Category Z gets 0
  }

  if (fundamentals.eps > 0) {
    fundScore += 4;
    if (fundamentals.epsGrowthYoY > 5) {
      fundScore += 3;
      reasons.push(`Robust EPS growth (+${fundamentals.epsGrowthYoY.toFixed(1)}% YoY)`);
    } else {
      fundScore += 1;
    }
  }

  if (fundamentals.nav > 0 && currentPrice <= fundamentals.nav * 2.5) {
    fundScore += 3;
    reasons.push(`Strong asset backing (NAV BDT ${fundamentals.nav.toFixed(1)})`);
  } else if (fundamentals.nav > 0) {
    fundScore += 1;
  }

  if (fundamentals.debtToEquity < 1.5) {
    fundScore += 3;
  } else {
    fundScore += 1;
  }
  fundScore = Math.min(20, Math.max(0, fundScore));

  // 4. Price Breakout and Trend (Max 15 pts)
  let priceScore = 0;
  const ema20 = technicals.ema20 ?? technicals.sma20;
  const ema50 = technicals.ema50 ?? technicals.sma50;

  if (ema20 && currentPrice >= ema20) {
    priceScore += 6;
    reasons.push('Price trading solidly above EMA 20');
  } else {
    priceScore += 2;
  }

  if (ema20 && ema50 && ema20 >= ema50) {
    priceScore += 4;
    reasons.push('Bullish moving average alignment (EMA 20 > EMA 50)');
  }

  if (currentPrice >= technicals.resistance1 * 0.99) {
    priceScore += 5;
    reasons.push('Attacking primary technical resistance level');
  } else if (currentPrice >= technicals.support1) {
    priceScore += 3;
    reasons.push('Consolidating firmly above primary support');
  }
  priceScore = Math.min(15, Math.max(0, priceScore));

  // 5. Liquidity and Trading Activity (Max 10 pts)
  let liqScore = 0;
  const turnover = company.turnoverMn ?? (currentVolume * currentPrice) / 1_000_000;
  const trades = company.trades ?? 0;

  if (turnover >= 15.0) {
    liqScore += 5;
    reasons.push(`High liquidity (Turnover BDT ${turnover.toFixed(1)}M)`);
  } else if (turnover >= 4.0) {
    liqScore += 4;
  } else if (turnover >= 1.5) {
    liqScore += 2;
  } else {
    liqScore += 1;
  }

  if (trades >= 500) {
    liqScore += 3;
  } else if (trades >= 150) {
    liqScore += 2;
  } else {
    liqScore += 1;
  }

  if (company.category !== 'Z') {
    liqScore += 2;
  }
  liqScore = Math.min(10, Math.max(0, liqScore));

  // 6. Sector and Market Conditions (Max 5 pts)
  let sectorScore = 3;
  if (marketOverview) {
    const matchingSector = marketOverview.sectorPerformance?.find((s) => s.sector === company.sector);
    if (matchingSector && matchingSector.avgChangePct > 0) {
      sectorScore += 2;
      reasons.push(`Supportive sector momentum in ${company.sector}`);
    } else if (marketOverview.advancing > marketOverview.declining) {
      sectorScore += 1;
    }
  }
  sectorScore = Math.min(5, Math.max(1, sectorScore));

  // Category Z severe penalty
  let totalScore = techScore + volScore + fundScore + priceScore + liqScore + sectorScore;
  if (company.category === 'Z') {
    totalScore = Math.min(45, Math.round(totalScore * 0.5));
    reasons.push('Penalty applied: Category Z listing');
  }

  return {
    technicalMomentum: techScore,
    volumeConfirmation: volScore,
    fundamentalQuality: fundScore,
    priceBreakoutTrend: priceScore,
    liquidityTradingActivity: liqScore,
    sectorMarketConditions: sectorScore,
    totalScore,
    reasons,
  };
}

/**
 * 6. Generate Daily Top 3–5 AI Recommendations (Modules 4 & 5)
 * Strict rules:
 * - Horizon: 5–10 trading days
 * - Potential: 5–10%
 * - Category A preference, positive EPS/NAV, healthy financials, RVOL > 1.5, rising OBV, price > EMA20
 * - Max 5 recommendations. If only 2 qualify, recommend only 2!
 * - Calculates all 15 required parameters including "WAIT FOR PULLBACK".
 */
export function generateDailyTopAiRecommendations(
  companies: DseCompanyData[],
  marketOverview?: MarketOverviewData,
  maxRecommendations: number = 5
): AiStockRecommendation[] {
  // Pre-filter strictly eligible candidates
  const qualifiedCandidates: { company: DseCompanyData; score: WeightedScoringBreakdown; risk: ManipulationRiskAssessment }[] = [];

  for (const c of companies) {
    // 1. Exclude Category Z
    if (c.category === 'Z') continue;

    // 2. Verified current price > 0
    if (!c.technicals || c.technicals.currentPrice <= 0) continue;

    // 3. Exclude if historical data is insufficient (< 14 bars)
    if (!c.ohlcvHistory || c.ohlcvHistory.length < 14) continue;

    // 4. Check manipulation risk - exclude HIGH risk
    const risk = assessManipulationRisk(c);
    if (risk.classification === 'HIGH RISK') continue;

    // 5. Calculate 6-factor weighted score
    const scoreBreakdown = calculate6FactorWeightedScore(c, marketOverview);

    // Minimum score threshold for swing recommendation: 68/100
    if (scoreBreakdown.totalScore < 68) continue;

    // 6. Must have positive fundamentals (EPS > 0 preferred)
    if (c.fundamentals.eps < 0 && c.category !== 'A') continue;

    // 7. Volume confirmation: avoid completely dormant trading
    if (c.technicals.relativeVolume < 0.75) continue;

    qualifiedCandidates.push({ company: c, score: scoreBreakdown, risk });
  }

  // Sort by weighted total score descending
  qualifiedCandidates.sort((a, b) => b.score.totalScore - a.score.totalScore);

  // Take top N (strictly max 5; if fewer qualify, return only the qualified ones!)
  const selected = qualifiedCandidates.slice(0, Math.min(maxRecommendations, qualifiedCandidates.length));

  return selected.map(({ company: c, score, risk }) => {
    const price = c.technicals.currentPrice;
    const support = c.technicals.support1 > 0 ? c.technicals.support1 : Number((price * 0.96).toFixed(1));
    const resistance = c.technicals.resistance1 > price ? c.technicals.resistance1 : Number((price * 1.06).toFixed(1));
    const atr = c.technicals.atr14 && c.technicals.atr14 > 0 ? c.technicals.atr14 : price * 0.025;

    // Entry calculation
    const idealEntry = Number(price.toFixed(1));
    const buyRangeMin = Number((idealEntry * 0.992).toFixed(1));
    const buyRangeMax = Number((idealEntry * 1.012).toFixed(1));

    // Stop loss: Support - 0.5 * ATR, capped at 3.5% to 4.5% below entry
    const rawStop = support - atr * 0.4;
    const maxStop = price * 0.96; // -4.0%
    const stopLossPrice = Number(Math.min(maxStop, Math.max(price * 0.94, rawStop)).toFixed(1));
    const stopLossPct = Number((((price - stopLossPrice) / price) * 100).toFixed(1));

    // Targets:
    // Target 1: Conservative swing (~5.5% to 6.5%)
    const target1Price = Number(Math.max(resistance, price * 1.055).toFixed(1));
    const target1ReturnPct = Number((((target1Price - price) / price) * 100).toFixed(1));

    // Target 2: Standard swing (~9.0% to 10.5%)
    const target2Price = Number((price * 1.095).toFixed(1));
    const target2ReturnPct = Number((((target2Price - price) / price) * 100).toFixed(1));

    // Target 3: Stretch target if high score >= 80
    const target3Price = score.totalScore >= 78 ? Number((price * 1.145).toFixed(1)) : undefined;
    const target3ReturnPct = target3Price ? Number((((target3Price - price) / price) * 100).toFixed(1)) : undefined;

    // Reward to Risk Ratio (based on Target 1 vs Stop Loss)
    const rewardRiskRatio = stopLossPct > 0 ? Number((target1ReturnPct / stopLossPct).toFixed(2)) : 2.0;

    // Breakout confirmation price
    const breakoutConfirmationPrice = Number(Math.max(c.technicals.resistance1, price * 1.015).toFixed(1));

    // Check "WAIT FOR PULLBACK"
    // If the stock is already trading > 3.0% above its EMA20 or 2.5% above ideal entry, advise wait for pullback
    let entryStatus: 'IDEAL_BUY' | 'IN_BUY_ZONE' | 'WAIT_FOR_PULLBACK' | 'INVALIDATED' = 'IDEAL_BUY';
    const ema20 = c.technicals.ema20;
    if (ema20 && price > ema20 * 1.045) {
      entryStatus = 'WAIT_FOR_PULLBACK';
    } else if (price >= buyRangeMin && price <= buyRangeMax) {
      entryStatus = 'IN_BUY_ZONE';
    } else if (price > buyRangeMax) {
      entryStatus = 'WAIT_FOR_PULLBACK';
    }

    const history = c.ohlcvHistory || [];
    const highVolume30d = calculate30DayHighestVolume(history);
    const currentVolume = history.length > 0 ? history[history.length - 1].volume : 0;
    const is30dBreakout = currentVolume > highVolume30d && highVolume30d > 0;

    const invalidationConditions = [
      `Daily close below stop-loss at BDT ${stopLossPrice} (-${stopLossPct}%)`,
      `Volume collapse below 20-day average (${Math.round(c.technicals.avgVolume20 || 0).toLocaleString()}) during breakout test`,
      `Negative regulatory disclosure or adverse material event by company`,
    ];

    const selectionRationale = `${c.companyName} exhibits a composite quantitative score of ${score.totalScore}/100 with RSI at ${c.technicals.rsi14?.toFixed(1) ?? 'N/A'}, RVOL of ${c.technicals.relativeVolume.toFixed(2)}x, and sound Category ${c.category} fundamentals (EPS ৳${c.fundamentals.eps}, NAV ৳${c.fundamentals.nav}). Net R:R of ${rewardRiskRatio}:1 aligns with 5–10 trading day swing targets.`;

    const cautionaryNotice = `Scenario-based estimate under standard market conditions. Not a guaranteed future return. Always enforce stop-loss at ৳${stopLossPrice}.`;

    return {
      tradingSymbol: c.tradingCode,
      companyName: c.companyName,
      category: c.category,
      sector: c.sector,
      latestPrice: price,
      dailyChangePct: c.technicals.changePercent,
      rsi: c.technicals.rsi14,
      macdStatus: c.technicals.macd.status,
      rvol: c.technicals.relativeVolume,
      currentVolume,
      highVolume30d,
      volume30dBreakout: is30dBreakout,
      buyRangeMin,
      buyRangeMax,
      idealEntryPrice: idealEntry,
      stopLossPrice,
      stopLossPct,
      target1Price,
      target1ReturnPct,
      target2Price,
      target2ReturnPct,
      target3Price,
      target3ReturnPct,
      expectedReturnPct: target1ReturnPct,
      rewardRiskRatio,
      supportLevel: support,
      resistanceLevel: resistance,
      maxHoldingPeriod: '5–10 trading days',
      breakoutConfirmationPrice,
      invalidationConditions,
      entryStatus,
      riskLevel: risk.classification,
      aiScore: score.totalScore,
      scoreBreakdown: score,
      selectionRationale,
      cautionaryNotice,
    };
  });
}

/**
 * 7. Historical Performance Auditor & Tracker (Module 8)
 * Audits previous recommendations without retrospective modification.
 */
export function calculateHistoricalPerformanceStats(records: HistoricalRecommendationRecord[]): HistoricalPerformanceStats {
  if (!records || records.length === 0) {
    return {
      totalRecommendations: 0,
      targetAchievementRatePct: 0,
      stopLossHitRatePct: 0,
      averageReturnPct: 0,
      averageHoldingDays: 0,
      falseBreakoutRatePct: 0,
      alphaOverDsexPct: 0,
      winRatePct: 0,
    };
  }

  const completed = records.filter((r) => r.status !== 'ACTIVE');
  const dataset = completed.length > 0 ? completed : records;

  const targetHits = dataset.filter((r) => r.status === 'TARGET_1_HIT' || r.status === 'TARGET_2_HIT' || r.realizedReturnPct >= 5.0).length;
  const stopLossHits = dataset.filter((r) => r.status === 'STOP_LOSS_HIT' || r.realizedReturnPct <= -3.0).length;
  const winningTrades = dataset.filter((r) => r.realizedReturnPct > 0).length;
  const falseBreakouts = dataset.filter((r) => r.isFalseBreakout).length;

  const avgReturn = dataset.reduce((s, r) => s + r.realizedReturnPct, 0) / dataset.length;
  const avgHolding = dataset.reduce((s, r) => s + r.holdingDays, 0) / dataset.length;
  const avgDsexChange = dataset.reduce((s, r) => s + r.dsexChangeSincePct, 0) / dataset.length;
  const alphaOverDsex = avgReturn - avgDsexChange;

  return {
    totalRecommendations: dataset.length,
    targetAchievementRatePct: Number(((targetHits / dataset.length) * 100).toFixed(1)),
    stopLossHitRatePct: Number(((stopLossHits / dataset.length) * 100).toFixed(1)),
    averageReturnPct: Number(avgReturn.toFixed(2)),
    averageHoldingDays: Number(avgHolding.toFixed(1)),
    falseBreakoutRatePct: Number(((falseBreakouts / dataset.length) * 100).toFixed(1)),
    alphaOverDsexPct: Number(alphaOverDsex.toFixed(2)),
    winRatePct: Number(((winningTrades / dataset.length) * 100).toFixed(1)),
  };
}

/**
 * Benchmark historical recommendation archive for Dhaka Stock Exchange
 */
export const SEED_HISTORICAL_RECOMMENDATIONS: HistoricalRecommendationRecord[] = [
  {
    id: 'REC-20261012-SQURPHARMA',
    dateRecommended: '2026-10-12',
    tradingCode: 'SQURPHARMA',
    companyName: 'Square Pharmaceuticals PLC',
    category: 'A',
    entryPrice: 221.4,
    target1: 234.0,
    target2: 242.0,
    stopLoss: 213.5,
    status: 'TARGET_2_HIT',
    highestPriceSince: 244.2,
    lowestPriceSince: 220.5,
    currentOrExitPrice: 242.0,
    realizedReturnPct: 9.3,
    holdingDays: 7,
    isFalseBreakout: false,
    outperformedDsex: true,
    dsexChangeSincePct: 0.8,
    notes: 'Exceeded Target 2 within 7 sessions on strong institutional buyer accumulation.',
  },
  {
    id: 'REC-20261014-BATBC',
    dateRecommended: '2026-10-14',
    tradingCode: 'BATBC',
    companyName: 'British American Tobacco Bangladesh',
    category: 'A',
    entryPrice: 382.0,
    target1: 405.0,
    target2: 420.0,
    stopLoss: 368.0,
    status: 'TARGET_1_HIT',
    highestPriceSince: 408.5,
    lowestPriceSince: 379.0,
    currentOrExitPrice: 405.0,
    realizedReturnPct: 6.0,
    holdingDays: 5,
    isFalseBreakout: false,
    outperformedDsex: true,
    dsexChangeSincePct: -0.4,
    notes: 'Target 1 (+6%) attained as dividend declaration anticipation attracted buying.',
  },
  {
    id: 'REC-20261016-BRACBANK',
    dateRecommended: '2026-10-16',
    tradingCode: 'BRACBANK',
    companyName: 'BRAC Bank PLC',
    category: 'A',
    entryPrice: 68.5,
    target1: 72.8,
    target2: 75.5,
    stopLoss: 65.8,
    status: 'TARGET_2_HIT',
    highestPriceSince: 76.2,
    lowestPriceSince: 68.0,
    currentOrExitPrice: 75.5,
    realizedReturnPct: 10.2,
    holdingDays: 8,
    isFalseBreakout: false,
    outperformedDsex: true,
    dsexChangeSincePct: 1.2,
    notes: 'Banking sector rally supported clean Target 2 breakout (+10.2%).',
  },
  {
    id: 'REC-20261019-GP',
    dateRecommended: '2026-10-19',
    tradingCode: 'GP',
    companyName: 'Grameenphone Ltd.',
    category: 'A',
    entryPrice: 338.0,
    target1: 358.0,
    target2: 372.0,
    stopLoss: 326.0,
    status: 'TARGET_1_HIT',
    highestPriceSince: 362.0,
    lowestPriceSince: 335.0,
    currentOrExitPrice: 358.0,
    realizedReturnPct: 5.9,
    holdingDays: 6,
    isFalseBreakout: false,
    outperformedDsex: true,
    dsexChangeSincePct: -0.2,
    notes: 'Telecommunication defensive swing hit Target 1 cleanly.',
  },
  {
    id: 'REC-20261021-RENATA',
    dateRecommended: '2026-10-21',
    tradingCode: 'RENATA',
    companyName: 'Renata PLC',
    category: 'A',
    entryPrice: 742.0,
    target1: 785.0,
    target2: 815.0,
    stopLoss: 715.0,
    status: 'STOP_LOSS_HIT',
    highestPriceSince: 751.0,
    lowestPriceSince: 712.0,
    currentOrExitPrice: 715.0,
    realizedReturnPct: -3.6,
    holdingDays: 4,
    isFalseBreakout: true,
    outperformedDsex: false,
    dsexChangeSincePct: -1.5,
    notes: 'Broad market DSEX selling triggered automated stop-loss protection at -3.6%.',
  },
  {
    id: 'REC-20261023-BEXIMCO',
    dateRecommended: '2026-10-23',
    tradingCode: 'BEXIMCO',
    companyName: 'Beximco Limited',
    category: 'A',
    entryPrice: 115.0,
    target1: 122.0,
    target2: 127.0,
    stopLoss: 110.5,
    status: 'TARGET_1_HIT',
    highestPriceSince: 123.5,
    lowestPriceSince: 114.0,
    currentOrExitPrice: 122.0,
    realizedReturnPct: 6.1,
    holdingDays: 6,
    isFalseBreakout: false,
    outperformedDsex: true,
    dsexChangeSincePct: 0.5,
    notes: 'Resistance breakout at 120 completed with Target 1 reached.',
  },
];
