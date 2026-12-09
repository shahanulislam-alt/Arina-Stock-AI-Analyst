import { OHLCV, TechnicalIndicators } from '../types/dse.js';

/**
 * Calculates Simple Moving Average (SMA)
 */
export function calculateSMA(data: number[], period: number): (number | null)[] {
  const result: (number | null)[] = [];
  if (data.length < period) {
    return data.map(() => null);
  }

  let sum = 0;
  for (let i = 0; i < data.length; i++) {
    sum += data[i];
    if (i >= period) {
      sum -= data[i - period];
    }
    if (i >= period - 1) {
      result.push(Number((sum / period).toFixed(2)));
    } else {
      result.push(null);
    }
  }
  return result;
}

/**
 * Calculates Exponential Moving Average (EMA)
 */
export function calculateEMA(data: number[], period: number): (number | null)[] {
  const result: (number | null)[] = [];
  if (data.length < period) {
    return data.map(() => null);
  }

  const multiplier = 2 / (period + 1);
  let sum = 0;
  for (let i = 0; i < period; i++) {
    sum += data[i];
    result.push(null);
  }
  let prevEMA = sum / period;
  result[period - 1] = Number(prevEMA.toFixed(2));

  for (let i = period; i < data.length; i++) {
    const currentEMA = (data[i] - prevEMA) * multiplier + prevEMA;
    result.push(Number(currentEMA.toFixed(2)));
    prevEMA = currentEMA;
  }
  return result;
}

/**
 * Calculates Wilder's smoothed RSI (14)
 */
export function calculateRSI(closes: number[], period = 14): (number | null)[] {
  const result: (number | null)[] = [];
  if (closes.length <= period) {
    return closes.map(() => null);
  }

  const changes: number[] = [];
  for (let i = 1; i < closes.length; i++) {
    changes.push(closes[i] - closes[i - 1]);
  }

  let avgGain = 0;
  let avgLoss = 0;

  result.push(null); // for index 0 (no change)

  // First period
  for (let i = 0; i < period; i++) {
    const change = changes[i];
    if (change > 0) avgGain += change;
    else avgLoss += Math.abs(change);
    result.push(null);
  }

  avgGain /= period;
  avgLoss /= period;

  let rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
  let rsi = avgLoss === 0 ? 100 : 100 - 100 / (1 + rs);
  result[period] = Number(rsi.toFixed(2));

  // Wilder's smoothing for subsequent periods
  for (let i = period; i < changes.length; i++) {
    const change = changes[i];
    const gain = change > 0 ? change : 0;
    const loss = change < 0 ? Math.abs(change) : 0;

    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;

    rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
    rsi = avgLoss === 0 ? 100 : 100 - 100 / (1 + rs);
    result.push(Number(rsi.toFixed(2)));
  }

  return result;
}

/**
 * Calculates MACD (12, 26, 9)
 */
export function calculateMACD(
  closes: number[],
  fastPeriod = 12,
  slowPeriod = 26,
  signalPeriod = 9
): {
  macdLine: (number | null)[];
  signalLine: (number | null)[];
  histogram: (number | null)[];
} {
  const fastEMA = calculateEMA(closes, fastPeriod);
  const slowEMA = calculateEMA(closes, slowPeriod);

  const macdLine: (number | null)[] = [];
  const validMacdValues: number[] = [];
  const validMacdIndices: number[] = [];

  for (let i = 0; i < closes.length; i++) {
    if (fastEMA[i] !== null && slowEMA[i] !== null) {
      const val = Number(((fastEMA[i] as number) - (slowEMA[i] as number)).toFixed(2));
      macdLine.push(val);
      validMacdValues.push(val);
      validMacdIndices.push(i);
    } else {
      macdLine.push(null);
    }
  }

  const signalEMA = calculateEMA(validMacdValues, signalPeriod);
  const signalLine: (number | null)[] = closes.map(() => null);
  const histogram: (number | null)[] = closes.map(() => null);

  for (let k = 0; k < validMacdIndices.length; k++) {
    const origIndex = validMacdIndices[k];
    const sigVal = signalEMA[k];
    signalLine[origIndex] = sigVal;
    if (sigVal !== null && macdLine[origIndex] !== null) {
      histogram[origIndex] = Number(((macdLine[origIndex] as number) - sigVal).toFixed(2));
    }
  }

  return { macdLine, signalLine, histogram };
}

/**
 * Calculates Average True Range (ATR 14) with Wilder's smoothing
 */
export function calculateATR(history: OHLCV[], period = 14): (number | null)[] {
  const result: (number | null)[] = [];
  if (history.length <= period) {
    return history.map(() => null);
  }

  const tr: number[] = [history[0].high - history[0].low];

  for (let i = 1; i < history.length; i++) {
    const h = history[i].high;
    const l = history[i].low;
    const prevC = history[i - 1].close;
    const trueRange = Math.max(h - l, Math.abs(h - prevC), Math.abs(l - prevC));
    tr.push(trueRange);
  }

  // Initial ATR
  let sumTR = 0;
  for (let i = 0; i < period; i++) {
    sumTR += tr[i];
    result.push(null);
  }

  let atr = sumTR / period;
  result[period - 1] = Number(atr.toFixed(2));

  for (let i = period; i < tr.length; i++) {
    atr = (atr * (period - 1) + tr[i]) / period;
    result.push(Number(atr.toFixed(2)));
  }

  return result;
}

/**
 * Calculates Bollinger Bands (20, 2)
 */
export function calculateBollingerBands(
  closes: number[],
  period = 20,
  stdDevMultiplier = 2
): {
  upper: (number | null)[];
  middle: (number | null)[];
  lower: (number | null)[];
  bandwidth: (number | null)[];
} {
  const middle = calculateSMA(closes, period);
  const upper: (number | null)[] = [];
  const lower: (number | null)[] = [];
  const bandwidth: (number | null)[] = [];

  for (let i = 0; i < closes.length; i++) {
    if (middle[i] === null || i < period - 1) {
      upper.push(null);
      lower.push(null);
      bandwidth.push(null);
      continue;
    }

    const mid = middle[i] as number;
    let varianceSum = 0;
    for (let j = i - period + 1; j <= i; j++) {
      varianceSum += Math.pow(closes[j] - mid, 2);
    }
    const stdDev = Math.sqrt(varianceSum / period);
    const up = Number((mid + stdDevMultiplier * stdDev).toFixed(2));
    const low = Number((mid - stdDevMultiplier * stdDev).toFixed(2));
    const bw = mid > 0 ? Number((((up - low) / mid) * 100).toFixed(2)) : 0;

    upper.push(up);
    lower.push(low);
    bandwidth.push(bw);
  }

  return { upper, middle, lower, bandwidth };
}

/**
 * Calculates Stochastic Oscillator (14, 3, 3)
 */
export function calculateStochastic(
  history: OHLCV[],
  kPeriod = 14,
  dPeriod = 3
): {
  k: (number | null)[];
  d: (number | null)[];
} {
  const kRaw: (number | null)[] = [];
  for (let i = 0; i < history.length; i++) {
    if (i < kPeriod - 1) {
      kRaw.push(null);
      continue;
    }
    let highestHigh = -Infinity;
    let lowestLow = Infinity;
    for (let j = i - kPeriod + 1; j <= i; j++) {
      if (history[j].high > highestHigh) highestHigh = history[j].high;
      if (history[j].low < lowestLow) lowestLow = history[j].low;
    }
    const currentClose = history[i].close;
    const range = highestHigh - lowestLow;
    const kVal = range === 0 ? 50 : ((currentClose - lowestLow) / range) * 100;
    kRaw.push(Number(kVal.toFixed(2)));
  }

  // Smooth %K with 3-period SMA to get slow %K, and 3-period of that for %D
  const kValues: number[] = [];
  const kIndices: number[] = [];
  for (let i = 0; i < kRaw.length; i++) {
    if (kRaw[i] !== null) {
      kValues.push(kRaw[i] as number);
      kIndices.push(i);
    }
  }

  const smoothedK = calculateSMA(kValues, 3);
  const kResult: (number | null)[] = history.map(() => null);
  for (let idx = 0; idx < kIndices.length; idx++) {
    kResult[kIndices[idx]] = smoothedK[idx];
  }

  const validKValues: number[] = [];
  const validKIndices: number[] = [];
  for (let i = 0; i < kResult.length; i++) {
    if (kResult[i] !== null) {
      validKValues.push(kResult[i] as number);
      validKIndices.push(i);
    }
  }

  const dValues = calculateSMA(validKValues, dPeriod);
  const dResult: (number | null)[] = history.map(() => null);
  for (let idx = 0; idx < validKIndices.length; idx++) {
    dResult[validKIndices[idx]] = dValues[idx];
  }

  return { k: kResult, d: dResult };
}

/**
 * Calculates On-Balance Volume (OBV)
 */
export function calculateOBV(history: OHLCV[]): number[] {
  if (history.length === 0) return [];
  const obv: number[] = [0];
  for (let i = 1; i < history.length; i++) {
    const prev = obv[i - 1];
    if (history[i].close > history[i - 1].close) {
      obv.push(prev + history[i].volume);
    } else if (history[i].close < history[i - 1].close) {
      obv.push(prev - history[i].volume);
    } else {
      obv.push(prev);
    }
  }
  return obv;
}

/**
 * Detects swing Support & Resistance levels from recent price structure
 */
export function detectSupportResistance(
  history: OHLCV[],
  lookback = 40
): { support1: number; support2: number; resistance1: number; resistance2: number } {
  if (history.length < 5) {
    const last = history[history.length - 1];
    return {
      support1: Number((last.low * 0.97).toFixed(1)),
      support2: Number((last.low * 0.94).toFixed(1)),
      resistance1: Number((last.high * 1.03).toFixed(1)),
      resistance2: Number((last.high * 1.06).toFixed(1)),
    };
  }

  const recent = history.slice(-lookback);
  const currentPrice = recent[recent.length - 1].close;

  const swingLows: number[] = [];
  const swingHighs: number[] = [];

  for (let i = 2; i < recent.length - 2; i++) {
    const low = recent[i].low;
    const high = recent[i].high;
    if (
      low <= recent[i - 1].low &&
      low <= recent[i - 2].low &&
      low <= recent[i + 1].low &&
      low <= recent[i + 2].low
    ) {
      swingLows.push(low);
    }
    if (
      high >= recent[i - 1].high &&
      high >= recent[i - 2].high &&
      high >= recent[i + 1].high &&
      high >= recent[i + 2].high
    ) {
      swingHighs.push(high);
    }
  }

  // Filter supports below current price
  const validSupports = swingLows.filter((s) => s < currentPrice).sort((a, b) => b - a);
  // Filter resistances above current price
  const validResistances = swingHighs.filter((r) => r > currentPrice).sort((a, b) => a - b);

  const support1 = validSupports[0] ?? Number((currentPrice * 0.96).toFixed(1));
  const support2 = validSupports[1] ?? Number((support1 * 0.96).toFixed(1));
  const resistance1 = validResistances[0] ?? Number((currentPrice * 1.05).toFixed(1));
  const resistance2 = validResistances[1] ?? Number((resistance1 * 1.05).toFixed(1));

  return {
    support1: Number(support1.toFixed(1)),
    support2: Number(support2.toFixed(1)),
    resistance1: Number(resistance1.toFixed(1)),
    resistance2: Number(resistance2.toFixed(1)),
  };
}

/**
 * Detects common candlestick reversal and continuation patterns
 */
export function detectCandlestickPattern(history: OHLCV[]): string | null {
  if (history.length < 3) return null;
  const curr = history[history.length - 1];
  const prev = history[history.length - 2];
  const prev2 = history[history.length - 3];

  const body = Math.abs(curr.close - curr.open);
  const upperShadow = curr.high - Math.max(curr.close, curr.open);
  const lowerShadow = Math.min(curr.close, curr.open) - curr.low;
  const candleRange = curr.high - curr.low;

  if (candleRange === 0) return 'Doji';

  // Doji
  if (body / candleRange < 0.1) {
    return 'Doji (Indecision)';
  }

  // Hammer: Small body at upper end, long lower shadow (>= 2x body), tiny upper shadow
  if (lowerShadow >= 2 * body && upperShadow <= body * 0.3 && curr.close > curr.open) {
    return 'Bullish Hammer';
  }

  // Inverted Hammer
  if (upperShadow >= 2 * body && lowerShadow <= body * 0.3 && prev.close < prev.open) {
    return 'Inverted Hammer';
  }

  // Shooting star
  if (upperShadow >= 2 * body && lowerShadow <= body * 0.3 && prev.close > prev.open) {
    return 'Bearish Shooting Star';
  }

  // Bullish Engulfing: Prior red candle, current green candle fully engulfing prior body
  if (
    prev.close < prev.open &&
    curr.close > curr.open &&
    curr.open <= prev.close &&
    curr.close >= prev.open
  ) {
    return 'Bullish Engulfing';
  }

  // Bearish Engulfing
  if (
    prev.close > prev.open &&
    curr.close < curr.open &&
    curr.open >= prev.close &&
    curr.close <= prev.open
  ) {
    return 'Bearish Engulfing';
  }

  // Morning Star: 3-candle bullish reversal
  if (
    prev2.close < prev2.open &&
    Math.abs(prev.close - prev.open) < (prev2.open - prev2.close) * 0.5 &&
    curr.close > curr.open &&
    curr.close > (prev2.open + prev2.close) / 2
  ) {
    return 'Morning Star Reversal';
  }

  return null;
}

/**
 * Detects divergence between price swing and RSI
 */
export function detectDivergence(
  history: OHLCV[],
  rsiArray: (number | null)[]
): 'BULLISH_DIVERGENCE' | 'BEARISH_DIVERGENCE' | 'NONE' {
  if (history.length < 20 || rsiArray.length < 20) return 'NONE';

  const n = history.length;
  const p1 = history[n - 15].close;
  const p2 = history[n - 1].close;
  const r1 = rsiArray[n - 15];
  const r2 = rsiArray[n - 1];

  if (r1 === null || r2 === null) return 'NONE';

  // Bullish divergence: price made lower low, but RSI made higher low
  if (p2 < p1 && r2 > r1 && r2 < 45) {
    return 'BULLISH_DIVERGENCE';
  }

  // Bearish divergence: price made higher high, but RSI made lower high
  if (p2 > p1 && r2 < r1 && r2 > 65) {
    return 'BEARISH_DIVERGENCE';
  }

  return 'NONE';
}

/**
 * Evaluates comprehensive technical indicators for an equity given OHLCV history
 */
export function evaluateTechnicals(history: OHLCV[]): TechnicalIndicators {
  if (history.length === 0) {
    throw new Error('Cannot evaluate technicals on empty OHLCV history');
  }

  const closes = history.map((c) => c.close);
  const volumes = history.map((c) => c.volume);
  const lastIndex = history.length - 1;
  const currentPrice = history[lastIndex].close;
  const prevClose = history.length > 1 ? history[lastIndex - 1].close : currentPrice;
  const change = Number((currentPrice - prevClose).toFixed(2));
  const changePercent = prevClose > 0 ? Number(((change / prevClose) * 100).toFixed(2)) : 0;

  const sma20Arr = calculateSMA(closes, 20);
  const sma50Arr = calculateSMA(closes, 50);
  const sma100Arr = calculateSMA(closes, 100);
  const sma200Arr = calculateSMA(closes, 200);

  const ema9Arr = calculateEMA(closes, 9);
  const ema20Arr = calculateEMA(closes, 20);
  const ema50Arr = calculateEMA(closes, 50);
  const ema200Arr = calculateEMA(closes, 200);

  const rsiArr = calculateRSI(closes, 14);
  const macdData = calculateMACD(closes, 12, 26, 9);
  const atrArr = calculateATR(history, 14);
  const bbData = calculateBollingerBands(closes, 20, 2);
  const stochData = calculateStochastic(history, 14, 3);
  const obvArr = calculateOBV(history);

  // Relative Volume vs 20-day average
  const recentVolumes = volumes.slice(-21, -1);
  const avgVol20 =
    recentVolumes.length > 0
      ? recentVolumes.reduce((acc, v) => acc + v, 0) / recentVolumes.length
      : volumes[lastIndex];
  const relativeVolume =
    avgVol20 > 0 ? Number((volumes[lastIndex] / avgVol20).toFixed(2)) : 1.0;

  // MACD status
  const currMacd = macdData.macdLine[lastIndex];
  const currSig = macdData.signalLine[lastIndex];
  const prevMacd = lastIndex > 0 ? macdData.macdLine[lastIndex - 1] : null;
  const prevSig = lastIndex > 0 ? macdData.signalLine[lastIndex - 1] : null;

  let macdStatus: TechnicalIndicators['macd']['status'] = 'NEUTRAL';
  if (currMacd !== null && currSig !== null) {
    if (
      prevMacd !== null &&
      prevSig !== null &&
      prevMacd <= prevSig &&
      currMacd > currSig
    ) {
      macdStatus = 'BULLISH_CROSSOVER';
    } else if (
      prevMacd !== null &&
      prevSig !== null &&
      prevMacd >= prevSig &&
      currMacd < currSig
    ) {
      macdStatus = 'BEARISH_CROSSOVER';
    } else if (currMacd > 0) {
      macdStatus = 'ABOVE_ZERO';
    } else {
      macdStatus = 'BELOW_ZERO';
    }
  }

  // Trend detection
  const sma20Val = sma20Arr[lastIndex];
  const sma50Val = sma50Arr[lastIndex];
  let trend: TechnicalIndicators['trend'] = 'SIDEWAYS';
  if (sma20Val !== null && sma50Val !== null) {
    if (currentPrice > sma20Val && sma20Val > sma50Val) {
      trend = currentPrice > sma20Val * 1.05 ? 'STRONG_UPTREND' : 'UPTREND';
    } else if (currentPrice < sma20Val && sma20Val < sma50Val) {
      trend = currentPrice < sma20Val * 0.95 ? 'STRONG_DOWNTREND' : 'DOWNTREND';
    }
  }

  const srLevels = detectSupportResistance(history, 40);
  const candlestickPattern = detectCandlestickPattern(history);
  const divergence = detectDivergence(history, rsiArr);

  return {
    currentPrice,
    prevClose,
    change,
    changePercent,
    sma20: sma20Arr[lastIndex],
    sma50: sma50Arr[lastIndex],
    sma100: sma100Arr[lastIndex],
    sma200: sma200Arr[lastIndex],
    ema9: ema9Arr[lastIndex],
    ema20: ema20Arr[lastIndex],
    ema50: ema50Arr[lastIndex],
    ema200: ema200Arr[lastIndex],
    rsi14: rsiArr[lastIndex],
    macd: {
      macdLine: currMacd,
      signalLine: currSig,
      histogram: macdData.histogram[lastIndex],
      status: macdStatus,
    },
    atr14: atrArr[lastIndex],
    bollinger: {
      upper: bbData.upper[lastIndex],
      middle: bbData.middle[lastIndex],
      lower: bbData.lower[lastIndex],
      bandwidth: bbData.bandwidth[lastIndex],
    },
    stochastic: {
      k: stochData.k[lastIndex],
      d: stochData.d[lastIndex],
    },
    obv: obvArr[lastIndex] ?? 0,
    relativeVolume,
    support1: srLevels.support1,
    support2: srLevels.support2,
    resistance1: srLevels.resistance1,
    resistance2: srLevels.resistance2,
    candlestickPattern,
    divergence,
    trend,
  };
}

/**
 * 2-Week High / Low Indicator (DSE Standard 10 Trading Sessions = 2 Calendar Weeks)
 */
export interface TwoWeekHighLowResult {
  highs: (number | null)[];
  lows: (number | null)[];
  mids: (number | null)[];
  current2WHigh: number | null;
  current2WLow: number | null;
  currentMid: number | null;
  isAt2WHigh: boolean;
  isAt2WLow: boolean;
  distanceToHighPct: number;
  distanceToLowPct: number;
}

export function calculate2WeekHighLow(
  history: OHLCV[],
  period: number = 10
): TwoWeekHighLowResult {
  const highs: (number | null)[] = [];
  const lows: (number | null)[] = [];
  const mids: (number | null)[] = [];

  if (history.length === 0) {
    return {
      highs: [],
      lows: [],
      mids: [],
      current2WHigh: null,
      current2WLow: null,
      currentMid: null,
      isAt2WHigh: false,
      isAt2WLow: false,
      distanceToHighPct: 0,
      distanceToLowPct: 0,
    };
  }

  for (let i = 0; i < history.length; i++) {
    if (i < period - 1) {
      highs.push(null);
      lows.push(null);
      mids.push(null);
    } else {
      let maxH = -Infinity;
      let minL = Infinity;
      for (let j = i - period + 1; j <= i; j++) {
        if (history[j].high > maxH) maxH = history[j].high;
        if (history[j].low < minL) minL = history[j].low;
      }
      const mid = Number(((maxH + minL) / 2).toFixed(2));
      highs.push(maxH);
      lows.push(minL);
      mids.push(mid);
    }
  }

  const lastBar = history[history.length - 1];
  const lastHigh = highs[highs.length - 1];
  const lastLow = lows[lows.length - 1];
  const lastMid = mids[mids.length - 1];

  const currentPrice = lastBar.close;
  const isAt2WHigh = lastHigh !== null && currentPrice >= lastHigh;
  const isAt2WLow = lastLow !== null && currentPrice <= lastLow;

  const distanceToHighPct =
    lastHigh !== null && lastHigh > 0
      ? Number((((currentPrice - lastHigh) / lastHigh) * 100).toFixed(2))
      : 0;

  const distanceToLowPct =
    lastLow !== null && lastLow > 0
      ? Number((((currentPrice - lastLow) / lastLow) * 100).toFixed(2))
      : 0;

  return {
    highs,
    lows,
    mids,
    current2WHigh: lastHigh,
    current2WLow: lastLow,
    currentMid: lastMid,
    isAt2WHigh,
    isAt2WLow,
    distanceToHighPct,
    distanceToLowPct,
  };
}

/**
 * SuperTrend Indicator (ATR trailing stop reversal)
 */
export function calculateSuperTrend(
  history: OHLCV[],
  period: number = 10,
  multiplier: number = 3
): {
  supertrend: (number | null)[];
  direction: ('BUY' | 'SELL' | null)[];
} {
  const atr = calculateATR(history, period);
  const st: (number | null)[] = [];
  const dir: ('BUY' | 'SELL' | null)[] = [];

  let prevUpper = 0;
  let prevLower = 0;
  let prevST = 0;
  let prevDir: 'BUY' | 'SELL' = 'BUY';

  for (let i = 0; i < history.length; i++) {
    const bar = history[i];
    const currAtr = atr[i];

    if (currAtr === null || i < period) {
      st.push(null);
      dir.push(null);
      continue;
    }

    const hl2 = (bar.high + bar.low) / 2;
    let basicUpper = hl2 + multiplier * currAtr;
    let basicLower = hl2 - multiplier * currAtr;

    let upperBand = basicUpper;
    let lowerBand = basicLower;

    if (i > period) {
      const prevClose = history[i - 1].close;
      upperBand = basicUpper < prevUpper || prevClose > prevUpper ? basicUpper : prevUpper;
      lowerBand = basicLower > prevLower || prevClose < prevLower ? basicLower : prevLower;
    }

    let currentDir: 'BUY' | 'SELL' = prevDir;
    let currentST = prevST;

    if (prevST === prevUpper) {
      currentDir = bar.close > upperBand ? 'BUY' : 'SELL';
    } else {
      currentDir = bar.close < lowerBand ? 'SELL' : 'BUY';
    }

    currentST = currentDir === 'BUY' ? lowerBand : upperBand;

    st.push(Number(currentST.toFixed(2)));
    dir.push(currentDir);

    prevUpper = upperBand;
    prevLower = lowerBand;
    prevST = currentST;
    prevDir = currentDir;
  }

  return { supertrend: st, direction: dir };
}

/**
 * Volume Weighted Average Price (VWAP)
 */
export function calculateVWAP(history: OHLCV[]): (number | null)[] {
  const vwap: (number | null)[] = [];
  let cumTypicalVolume = 0;
  let cumVolume = 0;

  for (let i = 0; i < history.length; i++) {
    const bar = history[i];
    const typicalPrice = (bar.high + bar.low + bar.close) / 3;
    cumTypicalVolume += typicalPrice * (bar.volume || 1);
    cumVolume += bar.volume || 1;

    if (cumVolume === 0) {
      vwap.push(bar.close);
    } else {
      vwap.push(Number((cumTypicalVolume / cumVolume).toFixed(2)));
    }
  }

  return vwap;
}

/**
 * Donchian Channels (20)
 */
export function calculateDonchianChannels(
  history: OHLCV[],
  period: number = 20
): {
  upper: (number | null)[];
  lower: (number | null)[];
  middle: (number | null)[];
} {
  const upper: (number | null)[] = [];
  const lower: (number | null)[] = [];
  const middle: (number | null)[] = [];

  for (let i = 0; i < history.length; i++) {
    if (i < period - 1) {
      upper.push(null);
      lower.push(null);
      middle.push(null);
    } else {
      let maxH = -Infinity;
      let minL = Infinity;
      for (let j = i - period + 1; j <= i; j++) {
        if (history[j].high > maxH) maxH = history[j].high;
        if (history[j].low < minL) minL = history[j].low;
      }
      upper.push(maxH);
      lower.push(minL);
      middle.push(Number(((maxH + minL) / 2).toFixed(2)));
    }
  }

  return { upper, lower, middle };
}

/**
 * Parabolic SAR (Stop and Reverse)
 */
export function calculateParabolicSAR(
  history: OHLCV[],
  step: number = 0.02,
  maxStep: number = 0.2
): (number | null)[] {
  if (history.length < 2) return history.map(() => null);

  const sar: (number | null)[] = [null];
  let isUp = history[1].close >= history[0].close;
  let ep = isUp ? history[1].high : history[1].low;
  let af = step;
  let currSar = isUp ? history[0].low : history[0].high;

  sar.push(Number(currSar.toFixed(2)));

  for (let i = 2; i < history.length; i++) {
    const prevBar = history[i - 1];
    const prevPrevBar = history[i - 2];

    currSar = currSar + af * (ep - currSar);

    if (isUp) {
      if (currSar > prevBar.low) currSar = prevBar.low;
      if (currSar > prevPrevBar.low) currSar = prevPrevBar.low;

      if (history[i].low < currSar) {
        isUp = false;
        currSar = ep;
        ep = history[i].low;
        af = step;
      } else {
        if (history[i].high > ep) {
          ep = history[i].high;
          af = Math.min(af + step, maxStep);
        }
      }
    } else {
      if (currSar < prevBar.high) currSar = prevBar.high;
      if (currSar < prevPrevBar.high) currSar = prevPrevBar.high;

      if (history[i].high > currSar) {
        isUp = true;
        currSar = ep;
        ep = history[i].high;
        af = step;
      } else {
        if (history[i].low < ep) {
          ep = history[i].low;
          af = Math.min(af + step, maxStep);
        }
      }
    }

    sar.push(Number(currSar.toFixed(2)));
  }

  return sar;
}

/**
 * Williams %R (14)
 */
export function calculateWilliamsR(
  history: OHLCV[],
  period: number = 14
): (number | null)[] {
  const res: (number | null)[] = [];

  for (let i = 0; i < history.length; i++) {
    if (i < period - 1) {
      res.push(null);
    } else {
      let maxH = -Infinity;
      let minL = Infinity;
      for (let j = i - period + 1; j <= i; j++) {
        if (history[j].high > maxH) maxH = history[j].high;
        if (history[j].low < minL) minL = history[j].low;
      }
      const close = history[i].close;
      const diff = maxH - minL;
      if (diff === 0) {
        res.push(-50);
      } else {
        const wr = ((maxH - close) / diff) * -100;
        res.push(Number(wr.toFixed(2)));
      }
    }
  }

  return res;
}

/**
 * Awesome Oscillator (AO)
 */
export function calculateAwesomeOscillator(history: OHLCV[]): (number | null)[] {
  const medianPrices = history.map((b) => (b.high + b.low) / 2);
  const sma5 = calculateSMA(medianPrices, 5);
  const sma34 = calculateSMA(medianPrices, 34);

  return history.map((_, i) => {
    if (sma5[i] === null || sma34[i] === null) return null;
    return Number((sma5[i]! - sma34[i]!).toFixed(2));
  });
}

/**
 * Average Directional Index (ADX 14) with Wilder's smoothing
 */
export function calculateADX(
  history: OHLCV[],
  period = 14
): {
  adx: (number | null)[];
  plusDI: (number | null)[];
  minusDI: (number | null)[];
} {
  const len = history.length;
  const adxArr: (number | null)[] = history.map(() => null);
  const plusDIArr: (number | null)[] = history.map(() => null);
  const minusDIArr: (number | null)[] = history.map(() => null);

  if (len < period + 1) {
    return { adx: adxArr, plusDI: plusDIArr, minusDI: minusDIArr };
  }

  const trs: number[] = [0];
  const plusDMs: number[] = [0];
  const minusDMs: number[] = [0];

  for (let i = 1; i < len; i++) {
    const cur = history[i];
    const prev = history[i - 1];

    const tr = Math.max(
      cur.high - cur.low,
      Math.abs(cur.high - prev.close),
      Math.abs(cur.low - prev.close)
    );
    trs.push(tr);

    const upMove = cur.high - prev.high;
    const downMove = prev.low - cur.low;

    if (upMove > downMove && upMove > 0) {
      plusDMs.push(upMove);
    } else {
      plusDMs.push(0);
    }

    if (downMove > upMove && downMove > 0) {
      minusDMs.push(downMove);
    } else {
      minusDMs.push(0);
    }
  }

  // Initial sum for first Wilder smoothing at period
  let trSmooth = 0;
  let plusDMSmooth = 0;
  let minusDMSmooth = 0;

  for (let i = 1; i <= period; i++) {
    trSmooth += trs[i];
    plusDMSmooth += plusDMs[i];
    minusDMSmooth += minusDMs[i];
  }

  const dxs: (number | null)[] = history.map(() => null);

  const calcDI = (pDM: number, mDM: number, trVal: number) => {
    if (trVal === 0) return { pDI: 0, mDI: 0, dx: 0 };
    const pDI = (pDM / trVal) * 100;
    const mDI = (mDM / trVal) * 100;
    const diSum = pDI + mDI;
    const dx = diSum === 0 ? 0 : (Math.abs(pDI - mDI) / diSum) * 100;
    return { pDI, mDI, dx };
  };

  const firstDI = calcDI(plusDMSmooth, minusDMSmooth, trSmooth);
  plusDIArr[period] = Number(firstDI.pDI.toFixed(2));
  minusDIArr[period] = Number(firstDI.mDI.toFixed(2));
  dxs[period] = firstDI.dx;

  for (let i = period + 1; i < len; i++) {
    trSmooth = trSmooth - trSmooth / period + trs[i];
    plusDMSmooth = plusDMSmooth - plusDMSmooth / period + plusDMs[i];
    minusDMSmooth = minusDMSmooth - minusDMSmooth / period + minusDMs[i];

    const di = calcDI(plusDMSmooth, minusDMSmooth, trSmooth);
    plusDIArr[i] = Number(di.pDI.toFixed(2));
    minusDIArr[i] = Number(di.mDI.toFixed(2));
    dxs[i] = di.dx;
  }

  // Smooth DX over period to get ADX
  let dxSum = 0;
  let count = 0;
  const startIdx = period * 2 - 1;

  if (len > startIdx) {
    for (let i = period; i < period * 2; i++) {
      if (dxs[i] !== null) {
        dxSum += dxs[i]!;
        count++;
      }
    }
    let prevADX = count > 0 ? dxSum / count : 0;
    adxArr[period * 2 - 1] = Number(prevADX.toFixed(2));

    for (let i = period * 2; i < len; i++) {
      if (dxs[i] !== null) {
        prevADX = (prevADX * (period - 1) + dxs[i]!) / period;
        adxArr[i] = Number(prevADX.toFixed(2));
      }
    }
  }

  return { adx: adxArr, plusDI: plusDIArr, minusDI: minusDIArr };
}

/**
 * Money Flow Index (MFI 14)
 */
export function calculateMFI(history: OHLCV[], period = 14): (number | null)[] {
  const len = history.length;
  const result: (number | null)[] = history.map(() => null);
  if (len < period + 1) return result;

  const typicalPrices = history.map((b) => (b.high + b.low + b.close) / 3);
  const rawMoneyFlow = typicalPrices.map((tp, i) => tp * history[i].volume);

  for (let i = period; i < len; i++) {
    let posFlow = 0;
    let negFlow = 0;

    for (let j = i - period + 1; j <= i; j++) {
      if (typicalPrices[j] > typicalPrices[j - 1]) {
        posFlow += rawMoneyFlow[j];
      } else if (typicalPrices[j] < typicalPrices[j - 1]) {
        negFlow += rawMoneyFlow[j];
      }
    }

    if (negFlow === 0) {
      result[i] = 100;
    } else {
      const moneyRatio = posFlow / negFlow;
      const mfi = 100 - 100 / (1 + moneyRatio);
      result[i] = Number(mfi.toFixed(2));
    }
  }

  return result;
}

/**
 * Stochastic RSI (14, 3, 3)
 */
export function calculateStochasticRSI(
  closes: number[],
  period = 14,
  kPeriod = 3,
  dPeriod = 3
): {
  k: (number | null)[];
  d: (number | null)[];
} {
  const rsiValues = calculateRSI(closes, period);
  const len = closes.length;
  const stochRsi: (number | null)[] = closes.map(() => null);

  for (let i = period * 2 - 1; i < len; i++) {
    const slice = rsiValues.slice(i - period + 1, i + 1).filter((v): v is number => v !== null);
    if (slice.length === period) {
      const minRsi = Math.min(...slice);
      const maxRsi = Math.max(...slice);
      const curRsi = rsiValues[i];
      if (curRsi !== null && maxRsi !== minRsi) {
        stochRsi[i] = ((curRsi - minRsi) / (maxRsi - minRsi)) * 100;
      } else if (curRsi !== null) {
        stochRsi[i] = 50;
      }
    }
  }

  // Smooth %K
  const kValues: (number | null)[] = closes.map(() => null);
  for (let i = 0; i < len; i++) {
    const validSlice = stochRsi.slice(Math.max(0, i - kPeriod + 1), i + 1).filter((v): v is number => v !== null);
    if (validSlice.length === kPeriod) {
      const sum = validSlice.reduce((a, b) => a + b, 0);
      kValues[i] = Number((sum / kPeriod).toFixed(2));
    }
  }

  // Smooth %D
  const dValues: (number | null)[] = closes.map(() => null);
  for (let i = 0; i < len; i++) {
    const validSlice = kValues.slice(Math.max(0, i - dPeriod + 1), i + 1).filter((v): v is number => v !== null);
    if (validSlice.length === dPeriod) {
      const sum = validSlice.reduce((a, b) => a + b, 0);
      dValues[i] = Number((sum / dPeriod).toFixed(2));
    }
  }

  return { k: kValues, d: dValues };
}

/**
 * Candlestick metrics and Closing Location Value (CLV)
 */
export function calculateCandleMetrics(bar: OHLCV): {
  range: number;
  closingLocationValue: number | null;
  upperWickRatio: number;
  lowerWickRatio: number;
  bodyRatio: number;
  isBullishEngulfing?: boolean;
} {
  const range = bar.high - bar.low;
  if (range <= 0) {
    return {
      range: 0,
      closingLocationValue: null,
      upperWickRatio: 0,
      lowerWickRatio: 0,
      bodyRatio: 0,
    };
  }

  const clv = Number(((bar.close - bar.low) / range).toFixed(3));
  const upperWick = bar.high - Math.max(bar.open, bar.close);
  const lowerWick = Math.min(bar.open, bar.close) - bar.low;
  const body = Math.abs(bar.close - bar.open);

  return {
    range,
    closingLocationValue: clv,
    upperWickRatio: Number((upperWick / range).toFixed(3)),
    lowerWickRatio: Number((lowerWick / range).toFixed(3)),
    bodyRatio: Number((body / range).toFixed(3)),
  };
}

/**
 * Calculates Chaikin Money Flow (CMF) over `period` sessions (default 20).
 * Returns null when history is shorter than `period` or 20-session volume sum is zero.
 */
export function calculateCMF(history: OHLCV[], period = 20): (number | null)[] {
  if (period < 1 || history.length === 0) {
    return history.map(() => null);
  }

  const mfVolumes: number[] = [];
  const volumes: number[] = [];
  for (const bar of history) {
    const valid =
      [bar.high, bar.low, bar.close, bar.volume].every(Number.isFinite) &&
      bar.high >= bar.low &&
      bar.volume >= 0;
    if (!valid) {
      mfVolumes.push(NaN);
      volumes.push(NaN);
      continue;
    }
    const range = bar.high - bar.low;
    const multiplier = range > 0 ? ((bar.close - bar.low) - (bar.high - bar.close)) / range : 0;
    mfVolumes.push(multiplier * bar.volume);
    volumes.push(bar.volume);
  }

  return history.map((_, i) => {
    if (i < period - 1) return null;
    let sumMfv = 0;
    let sumVol = 0;
    for (let j = i - period + 1; j <= i; j++) {
      if (!Number.isFinite(mfVolumes[j]) || !Number.isFinite(volumes[j])) {
        return null;
      }
      sumMfv += mfVolumes[j];
      sumVol += volumes[j];
    }
    if (sumVol <= 0) return null;
    return Number((sumMfv / sumVol).toFixed(6));
  });
}

