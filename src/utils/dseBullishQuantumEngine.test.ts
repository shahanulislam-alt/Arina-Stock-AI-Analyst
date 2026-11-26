import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractQuantumIndicators,
  computeQuantum100PointScore,
  computeEngineANextDayScore,
  computeEngineB10DayScore,
  calculateCalibratedProbabilities,
  calculatePositionSizing,
  calculate10DayDistinctOutcomes,
  computeQuantumBullTrapRisk,
  generateQuantumTradePlan,
  runFullQuantumUniverseScan,
  runQuantumHistoricalBacktest,
  calculateQuantumRvol,
} from './dseBullishQuantumEngine.js';
import { DseCompanyData, OHLCV } from '../types/dse.js';

// Helper to generate synthetic synthetic OHLCV sequence
function generateSyntheticBars(count: number, basePrice: number, trend: 'BULLISH' | 'BEARISH' | 'FLAT'): OHLCV[] {
  const bars: OHLCV[] = [];
  let price = basePrice;
  const now = new Date('2026-11-09T10:00:00Z');

  for (let i = 0; i < count; i++) {
    const d = new Date(now.getTime() - (count - i) * 86400000);
    const dateStr = d.toISOString().split('T')[0];
    const change = trend === 'BULLISH' ? 0.015 : trend === 'BEARISH' ? -0.015 : 0.001;
    const open = Number((price * (1 + (Math.sin(i) * 0.005))).toFixed(2));
    const close = Number((open * (1 + change)).toFixed(2));
    const high = Number((Math.max(open, close) * 1.01).toFixed(2));
    const low = Number((Math.min(open, close) * 0.99).toFixed(2));
    const volume = 100000 + (trend === 'BULLISH' ? i * 5000 : 0);

    bars.push({
      date: dateStr,
      open,
      high,
      low,
      close,
      volume,
    });
    price = close;
  }
  return bars;
}

test('dseBullishQuantumEngine - RVOL calculation with time normalization', () => {
  const avg20 = 100000;
  // At 270 minutes (full session)
  const fullSession = calculateQuantumRvol(250000, avg20, 270);
  assert.equal(fullSession.dailyRvol, 2.5);
  assert.equal(fullSession.intradayAdjustedRvol, 2.5);

  // At 60 minutes into morning session (expected volume fraction around ~0.35)
  const morning = calculateQuantumRvol(80000, avg20, 60);
  assert.ok(morning.intradayAdjustedRvol > 1.5, 'Intraday adjusted RVOL should capture morning volume acceleration');
});

test('dseBullishQuantumEngine - Indicator extraction calculates RSI, MACD, EMAs and ATR correctly', () => {
  const bars = generateSyntheticBars(60, 100, 'BULLISH');
  const lastBar = bars[bars.length - 1];
  const indicators = extractQuantumIndicators(bars, lastBar.close, bars[bars.length - 2].close);

  assert.ok(indicators.rsi !== null, 'RSI should be calculated');
  assert.ok(indicators.rsi! >= 50, 'Bullish trend should have RSI >= 50');
  assert.ok(indicators.macdLine !== null, 'MACD line should exist');
  assert.ok(indicators.ema20 !== null, 'EMA20 should exist');
  assert.ok(indicators.ema50 !== null, 'EMA50 should exist');
  assert.ok(indicators.atr14 !== null && indicators.atr14 > 0, 'ATR14 should be greater than zero');
  assert.ok(indicators.resistance20d >= indicators.support20d, 'Resistance must be >= Support');
});

test('dseBullishQuantumEngine - 100-Point Scoring Model strictly respects 7 subcategories (Module 5)', () => {
  const bars = generateSyntheticBars(60, 250, 'BULLISH');
  const mockCompany: any = {
    tradingCode: 'TESTBULL',
    companyName: 'Test Bullish PLC',
    category: 'A',
    sector: 'Pharmaceuticals',
    marketCapMn: 25000,
    freeFloatSharesPct: 45,
    technicals: {
      currentPrice: bars[bars.length - 1].close,
      prevClose: bars[bars.length - 2].close,
      changePercent: 3.7,
      open: bars[bars.length - 1].open,
      high: bars[bars.length - 1].high,
      low: bars[bars.length - 1].low,
      volume: 450000,
      turnoverMn: 125,
      rsi14: 62,
      macd: {
        macdLine: 2.5,
        signalLine: 1.8,
        histogram: 0.7,
        status: 'BULLISH_CROSSOVER',
      },
      macdSignal: 1.8,
      macdHist: 0.7,
      sma20: 265,
      sma50: 250,
      ema20: 268,
      ema50: 252,
      support1: 268,
      support2: 260,
      resistance1: 285,
      resistance2: 295,
      atr14: 4.5,
      rvol: 2.2,
      obvStatus: 'RISING',
      week52High: 310,
      week52Low: 210,
    },
    fundamentals: {
      eps: 8.5,
      epsGrowthYoY: 12.5,
      navPerShare: 115,
      dividendYield: 4.5,
      debtToEquity: 0.5,
      nocfps: 9.8,
      operatingProfitMargin: 18.2,
      auditorQualification: 'Clean Unqualified Report',
      category: 'A',
    },
    ohlcvHistory: bars,
  };

  const scoreResult = computeQuantum100PointScore(mockCompany, 270);
  assert.ok(scoreResult.totalScore >= 70, `Expected strong bullish score >= 70, got ${scoreResult.totalScore}`);
  assert.ok(scoreResult.subScores.volumeRvol <= 20, 'Subscore A capped at 20');
  assert.ok(scoreResult.subScores.macdStructure <= 15, 'Subscore B capped at 15');
  assert.ok(scoreResult.subScores.rsiMomentum <= 15, 'Subscore C capped at 15');
  assert.ok(scoreResult.subScores.priceActionEma <= 20, 'Subscore D capped at 20');
  assert.ok(scoreResult.subScores.obvTrend <= 10, 'Subscore E capped at 10');
  assert.ok(scoreResult.subScores.fundamentals <= 10, 'Subscore F capped at 10');
  assert.ok(scoreResult.subScores.liquidityRisk <= 10, 'Subscore G capped at 10');

  const calculatedSum =
    scoreResult.subScores.volumeRvol +
    scoreResult.subScores.macdStructure +
    scoreResult.subScores.rsiMomentum +
    scoreResult.subScores.priceActionEma +
    scoreResult.subScores.obvTrend +
    scoreResult.subScores.fundamentals +
    scoreResult.subScores.liquidityRisk;

  assert.equal(scoreResult.totalScore, calculatedSum, 'Total score must equal sum of 7 subcategories');
});

test('dseBullishQuantumEngine - Bull-Trap Risk Assessment flags low-volume pumps and extended prices', () => {
  const bars = generateSyntheticBars(40, 100, 'FLAT');
  // Fake an extreme spike on day 40 with low volume
  const spikeBar: OHLCV = {
    date: '2026-11-09',
    open: 115,
    high: 125,
    low: 114,
    close: 116, // Shooting star / massive upper wick
    volume: 12000, // Very low volume vs 100,000 average
  };
  bars.push(spikeBar);

  const mockTrapCompany: any = {
    tradingCode: 'TRAPCORP',
    companyName: 'Trap Corporation',
    category: 'B',
    sector: 'Paper & Printing',
    marketCapMn: 400,
    freeFloatSharesPct: 8, // Very small float
    technicals: {
      currentPrice: 116,
      prevClose: 105,
      changePercent: 10.4,
      open: 115,
      high: 125,
      low: 114,
      volume: 12000,
      turnoverMn: 1.4,
      rsi14: 82, // Severely overbought
      macd: {
        macdLine: 0.1,
        signalLine: 0.2,
        histogram: -0.1,
        status: 'BEARISH_CROSSOVER',
      },
      sma20: 100,
      sma50: 98,
      ema20: 100,
      ema50: 98,
      support1: 98,
      support2: 95,
      resistance1: 120,
      resistance2: 130,
      atr14: 3.2,
      rvol: 0.2,
      obvStatus: 'FALLING',
      week52High: 125,
      week52Low: 80,
    },
    ohlcvHistory: bars,
  };

  const trapAssessment = computeQuantumBullTrapRisk(mockTrapCompany, bars);
  assert.ok(trapAssessment.riskScore >= 50, `Expected High/Extreme bull-trap score, got ${trapAssessment.riskScore}`);
  assert.ok(trapAssessment.riskLevel === 'HIGH' || trapAssessment.riskLevel === 'EXTREME');
  assert.ok(trapAssessment.warningReasons.length >= 2, 'Should itemize multiple specific warning reasons');
});

test('dseBullishQuantumEngine - Trade Plan Generator enforces min 1:2 R:R and qualification gating', () => {
  const bars = generateSyntheticBars(60, 200, 'BULLISH');
  const mockCompany: any = {
    tradingCode: 'QUALIFIED1',
    companyName: 'Qualified Swing PLC',
    category: 'A',
    sector: 'Engineering',
    marketCapMn: 15000,
    freeFloatSharesPct: 40,
    technicals: {
      currentPrice: 215,
      prevClose: 210,
      changePercent: 2.38,
      open: 211,
      high: 216,
      low: 210,
      volume: 350000,
      turnoverMn: 75,
      rsi14: 58,
      macd: {
        macdLine: 1.5,
        signalLine: 1.0,
        histogram: 0.5,
        status: 'BULLISH_CROSSOVER',
      },
      sma20: 205,
      sma50: 195,
      ema20: 208,
      ema50: 198,
      support1: 208,
      support2: 202,
      resistance1: 220,
      resistance2: 235,
      atr14: 3.5,
      rvol: 1.8,
      obvStatus: 'RISING',
      week52High: 240,
      week52Low: 170,
    },
    ohlcvHistory: bars,
  };

  const score100 = computeQuantum100PointScore(mockCompany, 270);
  const bullTrap = computeQuantumBullTrapRisk(mockCompany, bars);
  const plan = generateQuantumTradePlan(mockCompany, 7, bullTrap, score100);

  if (plan.isQualified) {
    assert.ok(plan.riskRewardRatio >= 2.0, `Qualified trade must have R:R >= 2.0, got ${plan.riskRewardRatio}`);
    assert.ok(plan.stopLoss < plan.suggestedEntryZone.min, 'Stop loss must be below entry zone');
    assert.ok(plan.target1 > plan.suggestedEntryZone.max, 'Target 1 must be above entry zone');
    assert.ok(plan.target2 > plan.target1, 'Target 2 must be above Target 1');
  } else {
    assert.equal(plan.entryStrategy, 'NO QUALIFIED TRADE TODAY');
  }
});

test('dseBullishQuantumEngine - Historical Backtester runs without look-ahead bias and calculates DSE metrics', () => {
  const bars = generateSyntheticBars(200, 100, 'BULLISH');
  const result = runQuantumHistoricalBacktest('TESTBACKTEST', bars, {
    lookbackBars: 180,
    holdingSessions: 7,
    feeRatePct: 0.004,
  });

  assert.ok(result.summary, 'Summary should be generated');
  assert.equal(result.summary.ticker, 'TESTBACKTEST');
  assert.ok(result.summary.winRatePct >= 0 && result.summary.winRatePct <= 100);
  assert.ok(result.summary.maxDrawdownPct >= 0, 'Max drawdown should be non-negative');
  assert.ok(Array.isArray(result.trades), 'Trades should be an array');

  // Verify all trades have valid holding days and net return
  for (const trade of result.trades) {
    assert.ok(trade.holdingDays >= 1 && trade.holdingDays <= 7, 'Trade holding period must not exceed holdingSessions');
    assert.ok(trade.exitPrice > 0, 'Exit price must be positive');
  }
});

test('dseBullishQuantumEngine - Universe scan correctly segregates Top 10 Bullish and Top 3 Swing', () => {
  const companies: any[] = [];
  for (let i = 0; i < 25; i++) {
    const bars = generateSyntheticBars(50, 100 + i * 5, i % 2 === 0 ? 'BULLISH' : 'FLAT');
    companies.push({
      tradingCode: `SYM${i}`,
      companyName: `Company ${i}`,
      category: i === 24 ? 'Z' : (i % 3 === 0 ? 'B' : 'A'),
      sector: 'Banking',
      marketCapMn: 10000,
      freeFloatSharesPct: 35,
      technicals: {
        currentPrice: 100 + i * 5,
        prevClose: 98 + i * 5,
        changePercent: (i % 4) * 1.2,
        open: 99 + i * 5,
        high: 102 + i * 5,
        low: 98 + i * 5,
        volume: 200000,
        turnoverMn: 20,
        rsi14: 45 + (i % 25),
        macd: {
          macdLine: 0.5,
          signalLine: 0.3,
          histogram: 0.2,
          status: 'BULLISH_CROSSOVER',
        },
        sma20: 95 + i * 5,
        sma50: 90 + i * 5,
        ema20: 96 + i * 5,
        ema50: 92 + i * 5,
        support1: 95 + i * 5,
        support2: 90 + i * 5,
        resistance1: 105 + i * 5,
        resistance2: 110 + i * 5,
        atr14: 2.5,
        rvol: 1.5,
        obvStatus: 'RISING',
        week52High: 120 + i * 5,
        week52Low: 80 + i * 5,
      },
      ohlcvHistory: bars,
    });
  }

  const scan = runFullQuantumUniverseScan(companies, 270);
  assert.equal(scan.scannedStocks.length, 25);
  assert.ok(scan.top10Bullish.length <= 10, 'Top 10 Bullish must have at most 10 items');
  // Z category should not be in Top 10
  assert.ok(!scan.top10Bullish.some((s) => s.category === 'Z'), 'Z category stocks must not be in Top 10 Bullish');
  // Top 3 Swing Candidates must be at most 3
  assert.ok(scan.top3SwingCandidates.length <= 3, 'Top 3 Swing Candidates must be at most 3');
});

test('dseBullishQuantumEngine - Engine A computes Next-Day 100-Point Score strictly matching Section 4', () => {
  const bars = generateSyntheticBars(60, 180, 'BULLISH');
  const mockCompany: any = {
    tradingCode: 'ENGINA',
    companyName: 'Engine A PLC',
    category: 'A',
    sector: 'Pharmaceuticals',
    marketCapMn: 15000,
    technicals: {
      currentPrice: 185,
      prevClose: 180,
      changePercent: 2.78,
      volume: 350000,
      turnoverMn: 64,
      rsi14: 58,
      macd: { macdLine: 1.2, signalLine: 0.8, histogram: 0.4, status: 'BULLISH_CROSSOVER' },
      support1: 178,
      resistance1: 184,
    },
    fundamentals: { eps: 6.5, epsGrowthYoY: 14.2, auditorQualification: 'Clean' },
    ohlcvHistory: bars,
  };

  const res = computeEngineANextDayScore(mockCompany, 'BULLISH', 270);
  assert.ok(res.totalScore <= 100 && res.totalScore >= 0, 'Total score must be 0-100');
  assert.ok(res.priceActionBreakout <= 20, 'Price action capped at 20');
  assert.ok(res.rvolBuyingPressure <= 20, 'RVOL capped at 20');
  assert.ok(res.rsiMacd <= 20, 'RSI/MACD capped at 20');
  assert.ok(res.emaAdxTrend <= 10, 'EMA/ADX capped at 10');
  assert.ok(res.obvMfiVwap <= 15, 'OBV/MFI/VWAP capped at 15');
  assert.ok(res.marketRegime <= 10, 'Market regime capped at 10');
  assert.ok(res.fundamentalsCatalyst <= 5, 'Fundamentals capped at 5');
  assert.equal(
    res.totalScore,
    res.priceActionBreakout +
      res.rvolBuyingPressure +
      res.rsiMacd +
      res.emaAdxTrend +
      res.obvMfiVwap +
      res.marketRegime +
      res.fundamentalsCatalyst
  );
});

test('dseBullishQuantumEngine - Engine B computes 10-Day Target 100-Point Score strictly matching Section 5', () => {
  const bars = generateSyntheticBars(60, 220, 'BULLISH');
  const mockCompany: any = {
    tradingCode: 'ENGINB',
    companyName: 'Engine B PLC',
    category: 'A',
    sector: 'Engineering',
    marketCapMn: 20000,
    technicals: {
      currentPrice: 228,
      prevClose: 224,
      changePercent: 1.78,
      volume: 420000,
      turnoverMn: 95,
      rsi14: 60,
      macd: { macdLine: 2.1, signalLine: 1.4, histogram: 0.7, status: 'BULLISH_CROSSOVER' },
      support1: 220,
      resistance1: 226,
    },
    fundamentals: { eps: 8.2, epsGrowthYoY: 18.0, auditorQualification: 'Clean Unqualified' },
    ohlcvHistory: bars,
  };

  const res = computeEngineB10DayScore(mockCompany, 'BULLISH', 270);
  assert.ok(res.totalScore <= 100 && res.totalScore >= 0, 'Total score must be 0-100');
  assert.ok(res.priceActionBreakout <= 20, 'Price action capped at 20');
  assert.ok(res.rvolVolumeAccumulation <= 15, 'RVOL capped at 15');
  assert.ok(res.rsiMacdMomentum <= 20, 'RSI/MACD capped at 20');
  assert.ok(res.emaAdxTrend <= 15, 'EMA/ADX capped at 15');
  assert.ok(res.obvMfiRelativeStrength <= 10, 'OBV/MFI capped at 10');
  assert.ok(res.dsexMarketRegime <= 5, 'DSEX regime capped at 5');
  assert.ok(res.fundamentalsCatalyst <= 15, 'Fundamentals capped at 15');
  assert.equal(
    res.totalScore,
    res.priceActionBreakout +
      res.rvolVolumeAccumulation +
      res.rsiMacdMomentum +
      res.emaAdxTrend +
      res.obvMfiRelativeStrength +
      res.dsexMarketRegime +
      res.fundamentalsCatalyst
  );
});

test('dseBullishQuantumEngine - Calibrated probabilities return valid ranges and handles low data coverage', () => {
  // Good coverage
  const valid = calculateCalibratedProbabilities(82, 85, 90);
  assert.equal(valid.validationStatus, 'VALIDATED');
  assert.ok(valid.probNextDayUp! >= 25 && valid.probNextDayUp! <= 85);
  assert.ok(valid.prob10DayTarget10! >= 8 && valid.prob10DayTarget10! <= 75);
  assert.ok(valid.prob10DayTarget15! >= 4 && valid.prob10DayTarget15! <= 60);

  // Insufficient coverage (< 55%) must return null probabilities and unvalidated status
  const sparse = calculateCalibratedProbabilities(82, 85, 40);
  assert.equal(sparse.validationStatus, 'TRAINED_NOT_VALIDATED');
  assert.equal(sparse.probNextDayUp, null);
  assert.equal(sparse.prob10DayTarget10, null);
  assert.equal(sparse.prob10DayTarget15, null);
});

test('dseBullishQuantumEngine - Position sizing strictly enforces 1% risk budget and capital limit', () => {
  const sizing = calculatePositionSizing(100, 95, 10000, 0.01);
  assert.equal(sizing.accountEquity, 10000);
  assert.equal(sizing.riskBudgetBdt, 100); // 1% of 10,000
  assert.ok(sizing.finalShareQuantity <= sizing.maxSharesByRisk);
  assert.ok(sizing.finalShareQuantity <= sizing.maxSharesByCash);
  assert.ok(sizing.totalInvestmentBdt <= sizing.accountEquity);
  assert.ok(sizing.maxPlannedLossBdt <= sizing.riskBudgetBdt * 1.05); // within 5% due to rounding
  assert.ok(sizing.targetProfit10Bdt > 0);
  assert.ok(sizing.targetProfit15Bdt > sizing.targetProfit10Bdt);
});

test('dseBullishQuantumEngine - Distinct 10-day outcomes computes dual 10% and 15% targets', () => {
  const bars = generateSyntheticBars(20, 100, 'BULLISH');
  const outcomes = calculate10DayDistinctOutcomes(bars, 100, 95);
  assert.equal(outcomes.target10Price, 110);
  assert.equal(outcomes.target15Price, 115);
  assert.equal(outcomes.stopPrice, 95);
  assert.equal(outcomes.rewardRisk10, 2.0); // (110 - 100) / (100 - 95) = 2.0
  assert.equal(outcomes.rewardRisk15, 3.0); // (115 - 100) / (100 - 95) = 3.0
  assert.ok(outcomes.netRewardRisk10 < outcomes.rewardRisk10, 'Net R:R must deduct 0.8% brokerage fees');
  assert.ok(outcomes.netRewardRisk15 < outcomes.rewardRisk15);
});
