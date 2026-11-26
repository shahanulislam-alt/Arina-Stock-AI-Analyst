import {
  FundamentalData,
  OHLCV,
  ScoreBreakdown,
  SignalType,
  TechnicalIndicators,
} from '../types/dse.js';

export function calculateScore(
  technicals: TechnicalIndicators,
  fundamentals: FundamentalData,
  history: OHLCV[]
): ScoreBreakdown {
  const reasons: string[] = [];
  const riskFlags: string[] = [];

  // 1. Trend and Price Structure (Max 25 pts)
  let trendScore = 0;
  if (technicals.trend === 'STRONG_UPTREND') {
    trendScore += 25;
    reasons.push('Robust structural uptrend above Key SMAs (20 & 50)');
  } else if (technicals.trend === 'UPTREND') {
    trendScore += 18;
    reasons.push('Positive price trend trading above SMA 20');
  } else if (technicals.trend === 'SIDEWAYS') {
    trendScore += 10;
    reasons.push('Consolidating in base/accumulation range');
  } else if (technicals.trend === 'DOWNTREND') {
    trendScore += 3;
    riskFlags.push('Price is below SMA 20 in short-term downtrend');
  } else {
    trendScore += 0;
    riskFlags.push('Severe downtrend below key moving averages');
  }

  // Bonus/penalty for moving average alignment
  if (technicals.ema9 && technicals.ema20 && technicals.ema9 > technicals.ema20) {
    trendScore = Math.min(25, trendScore + 2);
  }

  // 2. Momentum (Max 15 pts)
  let momentumScore = 0;
  const rsi = technicals.rsi14;
  if (rsi !== null) {
    if (rsi >= 50 && rsi <= 65) {
      momentumScore += 8;
      reasons.push(`Bullish RSI sweet-spot (${rsi.toFixed(1)}) with headroom before overbought`);
    } else if (rsi > 65 && rsi <= 75) {
      momentumScore += 6;
      reasons.push(`Strong momentum (RSI ${rsi.toFixed(1)}), monitor for extension`);
    } else if (rsi > 75) {
      momentumScore += 2;
      riskFlags.push(`RSI severely overbought (${rsi.toFixed(1)}), risk of pull-back`);
    } else if (rsi >= 40 && rsi < 50) {
      momentumScore += 4;
    } else if (rsi < 30) {
      momentumScore += 3;
      riskFlags.push(`RSI oversold (${rsi.toFixed(1)}), awaiting reversal confirmation`);
    }
  }

  // MACD momentum
  if (technicals.macd.status === 'BULLISH_CROSSOVER') {
    momentumScore += 7;
    reasons.push('Fresh Bullish MACD Signal crossover confirmed');
  } else if (technicals.macd.status === 'ABOVE_ZERO') {
    momentumScore += 5;
    reasons.push('MACD line sustained above zero baseline');
  } else if (technicals.macd.histogram !== null && technicals.macd.histogram > 0) {
    momentumScore += 4;
  } else if (technicals.macd.status === 'BEARISH_CROSSOVER') {
    momentumScore += 0;
    riskFlags.push('Bearish MACD crossover in effect');
  }

  momentumScore = Math.min(15, momentumScore);

  // 3. Volume and Liquidity (Max 15 pts)
  let volumeScore = 0;
  const rv = technicals.relativeVolume;
  if (rv >= 2.0) {
    volumeScore += 9;
    reasons.push(`Institutional volume surge: Relative Volume ${rv.toFixed(2)}x 20-day avg`);
  } else if (rv >= 1.2) {
    volumeScore += 7;
    reasons.push(`Above average volume expansion (${rv.toFixed(2)}x)`);
  } else if (rv >= 0.8) {
    volumeScore += 4;
  } else {
    volumeScore += 1;
    riskFlags.push(`Low volume (${rv.toFixed(2)}x) indicates lack of institutional accumulation`);
  }

  // Absolute liquidity check based on recent turnover / volume
  const lastCandle = history[history.length - 1];
  const lastTurnover = lastCandle.turnover ?? (lastCandle.volume * technicals.currentPrice) / 1_000_000;
  if (lastTurnover >= 20) { // >= 20 Million BDT turnover
    volumeScore += 6;
    reasons.push(`High market liquidity (BDT ${(lastTurnover).toFixed(1)}M daily turnover)`);
  } else if (lastTurnover >= 5) {
    volumeScore += 4;
  } else if (lastTurnover < 1) {
    riskFlags.push(`Extremely thin liquidity (< BDT 1M turnover) poses high exit risk`);
  }
  volumeScore = Math.min(15, volumeScore);

  // 4. Support/Resistance & Breakout Quality (Max 10 pts)
  let srScore = 0;
  const cp = technicals.currentPrice;
  const r1 = technicals.resistance1;
  const s1 = technicals.support1;

  // Check if near support (bounce) or breaking above resistance
  if (cp >= r1 * 0.99 && cp <= r1 * 1.03) {
    srScore += 7;
    reasons.push(`Testing immediate breakout level (${r1} BDT)`);
  } else if (cp >= s1 && cp <= s1 * 1.04) {
    srScore += 6;
    reasons.push(`Holding key support level (${s1} BDT) with low risk per share`);
  } else {
    srScore += 4;
  }

  if (technicals.candlestickPattern) {
    if (technicals.candlestickPattern.includes('Bullish') || technicals.candlestickPattern.includes('Morning Star')) {
      srScore += 3;
      reasons.push(`Constructive candlestick: ${technicals.candlestickPattern}`);
    } else if (technicals.candlestickPattern.includes('Bearish') || technicals.candlestickPattern.includes('Shooting Star')) {
      riskFlags.push(`Bearish reversal candlestick: ${technicals.candlestickPattern}`);
    }
  }

  if (technicals.divergence === 'BULLISH_DIVERGENCE') {
    srScore += 3;
    reasons.push('Confirmed Bullish Divergence on daily time-frame');
  } else if (technicals.divergence === 'BEARISH_DIVERGENCE') {
    riskFlags.push('Bearish Divergence detected: price highs not supported by momentum');
  }

  srScore = Math.min(10, srScore);

  // 5. Fundamental Quality (Max 20 pts)
  let fundamentalScore = 0;
  // Category rating
  if (fundamentals.category === 'A') {
    fundamentalScore += 6;
    reasons.push('Category A listing with regular dividend distributions');
  } else if (fundamentals.category === 'B') {
    fundamentalScore += 3;
    riskFlags.push('Category B stock (lower dividend history)');
  } else if (fundamentals.category === 'Z') {
    fundamentalScore += 0;
    riskFlags.push('Category Z company: Severe governance/dividend non-compliance');
  }

  // EPS & Growth
  if (fundamentals.eps > 0) {
    if (fundamentals.epsGrowthYoY > 15) {
      fundamentalScore += 6;
      reasons.push(`Solid YoY earnings growth (+${fundamentals.epsGrowthYoY.toFixed(1)}%)`);
    } else if (fundamentals.epsGrowthYoY > 0) {
      fundamentalScore += 4;
    } else {
      fundamentalScore += 2;
      riskFlags.push(`Contracting YoY earnings (${fundamentals.epsGrowthYoY.toFixed(1)}%)`);
    }
  } else {
    riskFlags.push(`Negative EPS (BDT ${fundamentals.eps.toFixed(2)}) indicates net losses`);
  }

  // NAV per share & Cash flow
  if (fundamentals.nav > 0 && cp <= fundamentals.nav * 2.5) {
    fundamentalScore += 4;
    reasons.push(`Reasonable price-to-book backing (NAV BDT ${fundamentals.nav.toFixed(1)})`);
  } else {
    fundamentalScore += 1;
  }

  // Cash flow per share
  if (fundamentals.nocfps > 0) {
    fundamentalScore += 4;
  } else {
    riskFlags.push(`Negative operating cash flow per share (BDT ${fundamentals.nocfps.toFixed(2)})`);
  }

  fundamentalScore = Math.min(20, fundamentalScore);

  // 6. Valuation & Downside Risk (Max 10 pts)
  let valuationScore = 0;
  if (fundamentals.pe > 0 && fundamentals.pe <= 18) {
    valuationScore += 6;
    reasons.push(`Attractive valuation: P/E ratio is ${fundamentals.pe.toFixed(1)}x`);
  } else if (fundamentals.pe > 18 && fundamentals.pe <= 30) {
    valuationScore += 4;
  } else if (fundamentals.pe > 30) {
    valuationScore += 1;
    riskFlags.push(`Elevated P/E ratio (${fundamentals.pe.toFixed(1)}x) limits valuation safety margin`);
  } else {
    valuationScore += 0;
    riskFlags.push('P/E is negative or not applicable due to losses');
  }

  // Debt to equity / financial cushion
  if (fundamentals.debtToEquity >= 0 && fundamentals.debtToEquity <= 1.0) {
    valuationScore += 4;
    reasons.push('Prudent leverage (Debt-to-Equity <= 1.0)');
  } else if (fundamentals.debtToEquity > 2.5) {
    riskFlags.push(`High debt leverage (${fundamentals.debtToEquity.toFixed(2)} D/E ratio)`);
  } else {
    valuationScore += 2;
  }
  valuationScore = Math.min(10, valuationScore);

  // 7. Disclosure & Data Quality (Max 5 pts)
  let dataScore = 0;
  if (fundamentals.auditorQualification.toLowerCase().includes('clean') || fundamentals.auditorQualification.toLowerCase().includes('unqualified')) {
    dataScore += 3;
  } else {
    riskFlags.push(`Auditor remark noted: ${fundamentals.auditorQualification}`);
  }

  if (history.length >= 60) {
    dataScore += 2;
  } else if (history.length < 30) {
    dataScore += 0;
    riskFlags.push(`Short trading history (${history.length} sessions observed)`);
  } else {
    dataScore += 1;
  }
  dataScore = Math.min(5, dataScore);

  const totalScore = trendScore + momentumScore + volumeScore + srScore + fundamentalScore + valuationScore + dataScore;

  // Signal Classification
  let signal: SignalType = 'NEUTRAL';
  if (fundamentals.category === 'Z' || lastTurnover < 0.5) {
    // Override: Severe risk / junk status
    signal = 'NO_QUALIFIED_TRADE';
    riskFlags.push('Disqualified from active setups due to Category Z or severe illiquidity');
  } else if (totalScore >= 80) {
    signal = 'STRONG_BULLISH';
  } else if (totalScore >= 70) {
    signal = 'BULLISH';
  } else if (totalScore >= 55) {
    signal = 'WATCHLIST';
  } else if (totalScore < 40) {
    signal = 'BEARISH';
  } else {
    signal = 'NEUTRAL';
  }

  return {
    trendPriceStructure: trendScore,
    momentum: momentumScore,
    volumeLiquidity: volumeScore,
    supportResistanceBreakout: srScore,
    fundamentalQuality: fundamentalScore,
    valuationDownsideRisk: valuationScore,
    disclosureDataQuality: dataScore,
    totalScore,
    signal,
    reasons,
    riskFlags,
  };
}
