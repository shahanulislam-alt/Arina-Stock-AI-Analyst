import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateSMA,
  calculateEMA,
  calculateRSI,
  calculateMACD,
  calculateATR,
  detectSupportResistance,
  calculate2WeekHighLow,
  calculateSuperTrend,
  calculateVWAP,
  calculateDonchianChannels,
  calculateCMF,
} from './indicators.js';
import { calculateScore } from './scoring.js';
import { generateSwingSetup } from './tradingEngine.js';
import { FundamentalData, OHLCV, TechnicalIndicators } from '../types/dse.js';

test('calculateSMA computes correct moving average with window', () => {
  const prices = [10, 20, 30, 40, 50];
  const sma3 = calculateSMA(prices, 3);
  assert.equal(sma3[0], null);
  assert.equal(sma3[1], null);
  assert.equal(sma3[2], 20); // (10+20+30)/3
  assert.equal(sma3[3], 30); // (20+30+40)/3
  assert.equal(sma3[4], 40); // (30+40+50)/3
});

test('calculateEMA handles initial SMA and exponential weighting', () => {
  const prices = [10, 11, 12, 13, 14, 15];
  const ema3 = calculateEMA(prices, 3);
  assert.equal(ema3[0], null);
  assert.equal(ema3[1], null);
  assert.equal(ema3[2], 11); // Initial SMA of first 3
  assert.ok(ema3[3] !== null && ema3[3] > 11);
});

test('calculateRSI returns null for insufficient length and bounded 0-100 values', () => {
  const shortCloses = [100, 102, 101];
  const rsiShort = calculateRSI(shortCloses, 14);
  assert.equal(rsiShort[0], null);
  assert.equal(rsiShort[1], null);

  // Generate 25 steadily rising closes
  const risingCloses: number[] = [];
  for (let i = 0; i < 25; i++) {
    risingCloses.push(100 + i * 2);
  }
  const rsiRising = calculateRSI(risingCloses, 14);
  const lastRSI = rsiRising[rsiRising.length - 1];
  assert.ok(lastRSI !== null);
  assert.ok(lastRSI >= 90 && lastRSI <= 100);
});

test('calculateMACD calculates line, signal, and histogram correctly', () => {
  const closes: number[] = [];
  for (let i = 0; i < 40; i++) {
    closes.push(100 + Math.sin(i / 5) * 10);
  }
  const macd = calculateMACD(closes);
  assert.equal(macd.macdLine.length, closes.length);
  assert.equal(macd.signalLine.length, closes.length);
  assert.equal(macd.histogram.length, closes.length);
});

test('calculateATR properly handles true range', () => {
  const ohlcv: OHLCV[] = [];
  for (let i = 0; i < 20; i++) {
    ohlcv.push({
      date: `2026-01-${String(i + 1).padStart(2, '0')}`,
      open: 100 + i,
      high: 105 + i,
      low: 98 + i,
      close: 102 + i,
      volume: 10000,
    });
  }
  const atr = calculateATR(ohlcv, 14);
  const lastAtr = atr[atr.length - 1];
  assert.ok(lastAtr !== null && lastAtr > 0);
});

test('calculateScore produces valid breakdown and respects Category Z risk flag', () => {
  const mockHistory: OHLCV[] = [
    { date: '2026-01-01', open: 100, high: 105, low: 95, close: 102, volume: 50000 },
    { date: '2026-01-02', open: 102, high: 108, low: 100, close: 106, volume: 80000 },
  ];

  const mockTechnicals: TechnicalIndicators = {
    currentPrice: 106,
    prevClose: 102,
    change: 4,
    changePercent: 3.92,
    sma20: 100,
    sma50: 95,
    sma100: 90,
    sma200: 85,
    ema9: 104,
    ema20: 101,
    ema50: 96,
    rsi14: 62,
    macd: {
      macdLine: 2.1,
      signalLine: 1.5,
      histogram: 0.6,
      status: 'BULLISH_CROSSOVER',
    },
    atr14: 3.5,
    bollinger: { upper: 110, middle: 100, lower: 90, bandwidth: 20 },
    stochastic: { k: 70, d: 65 },
    obv: 130000,
    relativeVolume: 1.6,
    support1: 101,
    support2: 96,
    resistance1: 112,
    resistance2: 118,
    candlestickPattern: 'Bullish Engulfing',
    divergence: 'BULLISH_DIVERGENCE',
    trend: 'UPTREND',
  };

  const mockFundamentalsA: FundamentalData = {
    tradingCode: 'TESTA',
    companyName: 'Test Company A',
    sector: 'Pharmaceuticals & Chemicals',
    category: 'A',
    authorizedCapitalMn: 5000,
    paidUpCapitalMn: 2000,
    faceValue: 10,
    marketLot: 1,
    eps: 8.5,
    epsGrowthYoY: 18.2,
    nav: 92.0,
    pe: 12.5,
    roe: 16.4,
    roa: 9.2,
    nocfps: 10.2,
    debtToEquity: 0.35,
    dividendYield: 4.5,
    lastAuditedDate: '2026-06-30',
    auditorQualification: 'Clean / Unqualified opinion',
    dataSource: 'DSE Official Financial Disclosures',
    reportedPeriod: 'Q3 FY2026',
  };

  const scoreA = calculateScore(mockTechnicals, mockFundamentalsA, mockHistory);
  assert.ok(scoreA.totalScore >= 70, `Expected score >= 70 but got ${scoreA.totalScore}`);
  assert.notEqual(scoreA.signal, 'NO_QUALIFIED_TRADE');

  // Test Category Z should be disqualified
  const mockFundamentalsZ: FundamentalData = {
    ...mockFundamentalsA,
    tradingCode: 'TESTZ',
    category: 'Z',
  };
  const scoreZ = calculateScore(mockTechnicals, mockFundamentalsZ, mockHistory);
  assert.equal(scoreZ.signal, 'NO_QUALIFIED_TRADE');
  assert.ok(scoreZ.riskFlags.some((f) => f.includes('Category Z')));
});

test('generateSwingSetup enforces Target 1 (+5%), Stop-Loss, and Net Reward/Risk', () => {
  const mockHistory: OHLCV[] = [
    { date: '2026-01-01', open: 200, high: 205, low: 195, close: 200, volume: 50000 },
  ];
  const mockTechnicals: TechnicalIndicators = {
    currentPrice: 200,
    prevClose: 195,
    change: 5,
    changePercent: 2.56,
    sma20: 190,
    sma50: 180,
    sma100: null,
    sma200: null,
    ema9: 198,
    ema20: 192,
    ema50: 185,
    rsi14: 58,
    macd: { macdLine: 1.5, signalLine: 1.0, histogram: 0.5, status: 'BULLISH_CROSSOVER' },
    atr14: 4.0,
    bollinger: { upper: 215, middle: 195, lower: 175, bandwidth: 20 },
    stochastic: { k: 60, d: 55 },
    obv: 50000,
    relativeVolume: 1.5,
    support1: 194,
    support2: 188,
    resistance1: 212,
    resistance2: 224,
    candlestickPattern: null,
    divergence: 'NONE',
    trend: 'UPTREND',
  };

  const mockFundamentals: FundamentalData = {
    tradingCode: 'GP',
    companyName: 'Grameenphone Ltd.',
    sector: 'Telecommunication',
    category: 'A',
    authorizedCapitalMn: 40000,
    paidUpCapitalMn: 13503,
    faceValue: 10,
    marketLot: 1,
    eps: 25.4,
    epsGrowthYoY: 12.0,
    nav: 48.0,
    pe: 11.2,
    roe: 42.0,
    roa: 18.0,
    nocfps: 32.5,
    debtToEquity: 0.2,
    dividendYield: 7.2,
    lastAuditedDate: '2026-06-30',
    auditorQualification: 'Clean',
    dataSource: 'DSE Official',
    reportedPeriod: 'FY2026',
  };

  const score = calculateScore(mockTechnicals, mockFundamentals, mockHistory);
  const setupLowRR = generateSwingSetup('GP', 'Grameenphone Ltd.', mockTechnicals, mockFundamentals, score, mockHistory);

  assert.equal(setupLowRR.tradingCode, 'GP');
  assert.ok(setupLowRR.target1 >= setupLowRR.currentPrice * 1.04);
  assert.ok(setupLowRR.stopLoss < setupLowRR.currentPrice);
  // When reward-to-risk is below 1.4, it is marked as unqualified (NO QUALIFIED TRADE)
  assert.equal(setupLowRR.qualified, false);

  // Now test with tight support giving favorable Reward/Risk >= 1.4
  const mockTechnicalsTight: TechnicalIndicators = {
    ...mockTechnicals,
    support1: 198,
    atr14: 2.0,
  };
  const setupHighRR = generateSwingSetup('GP', 'Grameenphone Ltd.', mockTechnicalsTight, mockFundamentals, score, mockHistory);
  assert.ok(setupHighRR.netRewardRiskRatio >= 1.4);
  assert.equal(setupHighRR.qualified, true);
});

test('calculate2WeekHighLow accurately calculates rolling 10-day extreme boundaries and midpoint', () => {
  // 15 bars with known highs and lows
  const mockBars: OHLCV[] = [];
  for (let i = 0; i < 15; i++) {
    mockBars.push({
      date: `2026-10-${(i + 1).toString().padStart(2, '0')}`,
      open: 100 + i,
      high: 105 + i, // High goes from 105 to 119
      low: 95 + i,   // Low goes from 95 to 109
      close: 102 + i,
      volume: 100000,
    });
  }

  const result = calculate2WeekHighLow(mockBars, 10);
  assert.equal(result.highs.length, 15);
  assert.equal(result.highs[0], null);
  assert.equal(result.highs[8], null); // Below 10 periods
  assert.ok(result.highs[9] !== null);  // 10th period has high

  // At index 14 (bar 15), 10 bars back (index 5 to 14):
  // Highs: 110 to 119 -> max is 119
  // Lows: 100 to 109 -> min is 100
  assert.equal(result.current2WHigh, 119);
  assert.equal(result.current2WLow, 100);
  assert.equal(result.currentMid, (119 + 100) / 2);
  assert.equal(result.isAt2WHigh, false);
});

test('calculateSuperTrend, calculateVWAP, and calculateDonchianChannels compute without errors', () => {
  const mockBars: OHLCV[] = [];
  for (let i = 0; i < 30; i++) {
    mockBars.push({
      date: `2026-10-${(i + 1).toString().padStart(2, '0')}`,
      open: 200 + Math.sin(i) * 10,
      high: 215 + Math.sin(i) * 10,
      low: 190 + Math.sin(i) * 10,
      close: 205 + Math.sin(i) * 10,
      volume: 500000 + i * 10000,
    });
  }

  const vwap = calculateVWAP(mockBars);
  assert.equal(vwap.length, 30);
  assert.ok(vwap[29] !== null && vwap[29] > 150);

  const donchian = calculateDonchianChannels(mockBars, 20);
  assert.equal(donchian.upper.length, 30);
  assert.ok(donchian.upper[25] !== null);

  const st = calculateSuperTrend(mockBars, 10, 3);
  assert.equal(st.supertrend.length, 30);
  assert.equal(st.direction.length, 30);
});

test('calculateCMF computes bounded positive/negative flow and null when insufficient or zero volume', () => {
  const shortBars: OHLCV[] = Array.from({ length: 10 }, (_, i) => ({
    date: `2026-01-${String(i + 1).padStart(2, '0')}`,
    open: 100,
    high: 105,
    low: 95,
    close: 104,
    volume: 1000,
  }));
  const cmfShort = calculateCMF(shortBars, 20);
  assert.ok(cmfShort.every((v) => v === null));

  const bullishBars: OHLCV[] = Array.from({ length: 22 }, (_, i) => ({
    date: `2026-01-${String(i + 1).padStart(2, '0')}`,
    open: 100,
    high: 110,
    low: 95,
    close: 108,
    volume: 5000,
  }));
  const cmfBull = calculateCMF(bullishBars, 20);
  assert.equal(cmfBull[18], null);
  assert.ok(cmfBull[19] !== null && cmfBull[19] > 0.5 && cmfBull[19] <= 1);

  const bearishBars: OHLCV[] = Array.from({ length: 22 }, (_, i) => ({
    date: `2026-01-${String(i + 1).padStart(2, '0')}`,
    open: 108,
    high: 110,
    low: 95,
    close: 96,
    volume: 5000,
  }));
  const cmfBear = calculateCMF(bearishBars, 20);
  assert.ok(cmfBear[21] !== null && cmfBear[21] < -0.5 && cmfBear[21] >= -1);

  const zeroVolBars = bullishBars.map((b) => ({ ...b, volume: 0 }));
  assert.equal(calculateCMF(zeroVolBars, 20)[20], null);
});

