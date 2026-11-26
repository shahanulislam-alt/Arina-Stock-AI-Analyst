import {
  roundToDseTick,
  getDseCircuitLimitPct,
  calculateCircuitLimits,
  calculatePivotPoints,
  predictNextDayOlhc,
  generateAllStocksOlhcPredictions,
} from './olhcPredictorEngine.js';
import { DseCompanyData } from '../types/dse.js';

function runTests() {
  console.log('Testing Next-Day OLHC Engine...');

  // Test 1: Tick rounding
  if (roundToDseTick(105.23) !== 105.2) throw new Error('Tick round failed for 105.23');
  if (roundToDseTick(105.28) !== 105.3) throw new Error('Tick round failed for 105.28');
  console.log('✓ Test 1: Tick rounding verified.');

  // Test 2: Circuit Limits
  if (getDseCircuitLimitPct(150) !== 10.0) throw new Error('Circuit pct failed for <=200');
  if (getDseCircuitLimitPct(300) !== 8.75) throw new Error('Circuit pct failed for 200-500');
  const limits = calculateCircuitLimits(100);
  if (limits.upperLimit !== 110.0 || limits.lowerLimit !== 90.0) {
    throw new Error(`Circuit limits unexpected: ${JSON.stringify(limits)}`);
  }
  console.log('✓ Test 2: Circuit limits verified.');

  // Test 3: Pivot Points
  const pivots = calculatePivotPoints(110, 100, 108);
  if (pivots.pivot !== 106) throw new Error(`Pivot expected 106, got ${pivots.pivot}`);
  if (pivots.r1 <= pivots.pivot || pivots.s1 >= pivots.pivot) {
    throw new Error('Pivots R1/S1 ordering incorrect');
  }
  console.log('✓ Test 3: Pivot points verified.');

  // Test 4: Single Stock Prediction Invariants
  const mockCompany: DseCompanyData = {
    tradingCode: 'TESTSTOCK',
    companyName: 'Test Corporation Ltd',
    sector: 'Pharmaceuticals & Chemicals',
    category: 'A',
    trades: 1200,
    buyingTrades: 700,
    sellingTrades: 500,
    technicals: {
      currentPrice: 215.5,
      prevClose: 212.0,
      change: 3.5,
      changePercent: 1.65,
      sma20: 208,
      sma50: 202,
      sma100: 195,
      sma200: 180,
      ema9: 213,
      ema20: 209,
      ema50: 202,
      rsi14: 62.5,
      macd: {
        macdLine: 2.1,
        signalLine: 1.4,
        histogram: 0.7,
        status: 'BULLISH_CROSSOVER',
      },
      atr14: 4.5,
      bollinger: { upper: 220, middle: 210, lower: 200, bandwidth: 9.5 },
      stochastic: { k: 75, d: 70 },
      obv: 12500000,
      relativeVolume: 1.6,
      support1: 212.3,
      support2: 209.2,
      resistance1: 217.3,
      resistance2: 219.2,
      candlestickPattern: 'Bullish Engulfing',
      divergence: 'NONE',
      trend: 'UPTREND',
    },
    fundamentals: {
      tradingCode: 'TESTSTOCK',
      companyName: 'Test Corporation Ltd',
      sector: 'Pharmaceuticals & Chemicals',
      category: 'A',
      authorizedCapitalMn: 2000,
      paidUpCapitalMn: 850,
      faceValue: 10,
      marketLot: 1,
      pe: 14.5,
      eps: 15.2,
      epsGrowthYoY: 12.5,
      nav: 92.0,
      roe: 16.5,
      roa: 11.2,
      nocfps: 14.2,
      debtToEquity: 0.35,
      dividendYield: 4.5,
      lastAuditedDate: '2026-06-30',
      auditorQualification: 'Clean / Unqualified',
      dataSource: 'DSE_OFFICIAL',
      reportedPeriod: 'Q3 2026',
    },
    score: {
      trendPriceStructure: 22,
      momentum: 14,
      volumeLiquidity: 13,
      supportResistanceBreakout: 9,
      fundamentalQuality: 16,
      valuationDownsideRisk: 8,
      disclosureDataQuality: 5,
      totalScore: 87,
      signal: 'BULLISH',
      reasons: ['Strong momentum'],
      riskFlags: [],
    },
    dataSource: 'LIVE_DSE',
    lastUpdated: '2026-11-03 14:30:00 BST',
    ohlcvHistory: [
      { date: '2026-10-30', open: 210, high: 213, low: 209, close: 212, volume: 600000, turnover: 126 },
      { date: '2026-11-01', open: 212, high: 216, low: 211, close: 215.5, volume: 850000, turnover: 182.5 },
    ],
    swingSetup: {} as any,
    intradaySetup: {} as any,
  };

  const pred = predictNextDayOlhc(mockCompany);
  console.log('Prediction for TESTSTOCK:', {
    previousDay: pred.previousDay,
    predictedNextDay: pred.predictedNextDay,
    bias: pred.bias,
    openingType: pred.openingType,
    strategy: pred.strategy,
  });

  // Verify Invariants: Low <= min(Open, Close) && max(Open, Close) <= High
  const minOC = Math.min(pred.predictedNextDay.open, pred.predictedNextDay.close);
  const maxOC = Math.max(pred.predictedNextDay.open, pred.predictedNextDay.close);
  if (pred.predictedNextDay.low > minOC) {
    throw new Error(`Invariant failed: Low (${pred.predictedNextDay.low}) > min(Open, Close) (${minOC})`);
  }
  if (pred.predictedNextDay.high < maxOC) {
    throw new Error(`Invariant failed: High (${pred.predictedNextDay.high}) < max(Open, Close) (${maxOC})`);
  }
  if (pred.predictedNextDay.high > pred.circuitLimits.upperLimit) {
    throw new Error('Circuit upper limit breached');
  }
  if (pred.predictedNextDay.low < pred.circuitLimits.lowerLimit) {
    throw new Error('Circuit lower limit breached');
  }
  console.log('✓ Test 4: Stock OLHC invariants and circuit boundaries verified.');

  // Test 5: All Stocks Generation & Summary
  const { predictions, summary } = generateAllStocksOlhcPredictions([mockCompany]);
  if (predictions.length !== 1) throw new Error('Predictions length should be 1');
  if (summary.totalAnalyzed !== 1) throw new Error('Summary totalAnalyzed mismatch');
  if (summary.bullishCount !== 1) throw new Error('Expected bullish count 1');
  console.log('✓ Test 5: Batch predictions and market summary verified.');

  console.log('ALL OLHC TESTS PASSED SUCCESSFULLY! 🚀');
}

runTests();
