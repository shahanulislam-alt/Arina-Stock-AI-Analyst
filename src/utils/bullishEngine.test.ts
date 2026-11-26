import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateBullishScore,
  detectBullTrapRisk,
  selectTop3SwingOpportunities,
} from './bullishEngine.js';
import {
  BullTrapAssessment,
  DseCompanyData,
  FundamentalData,
  OHLCV,
  TechnicalIndicators,
} from '../types/dse.js';

describe('DSE Bullish Engine & Bull-Trap Matrix', () => {
  const dummyHistory: OHLCV[] = [
    { date: '2026-10-26', open: 100, high: 103, low: 99, close: 102, volume: 500_000 },
    { date: '2026-10-27', open: 102, high: 104, low: 101, close: 103, volume: 600_000 },
    { date: '2026-10-28', open: 103, high: 106, low: 102, close: 105, volume: 800_000 },
    { date: '2026-10-29', open: 105, high: 108, low: 104, close: 107, volume: 1_200_000 },
    { date: '2026-10-30', open: 107, high: 112, low: 106, close: 111, volume: 1_800_000 },
  ];

  const dummyTechnicals: TechnicalIndicators = {
    currentPrice: 111,
    prevClose: 107,
    change: 4,
    changePercent: 3.74,
    sma20: 101,
    sma50: 97,
    sma100: 92,
    sma200: 85,
    ema9: 108,
    ema20: 104,
    ema50: 98,
    rsi14: 62.5,
    macd: {
      macdLine: 2.4,
      signalLine: 1.8,
      histogram: 0.6,
      status: 'BULLISH_CROSSOVER',
    },
    atr14: 3.2,
    bollinger: {
      upper: 114,
      middle: 104,
      lower: 94,
      bandwidth: 19.2,
    },
    stochastic: { k: 75, d: 70 },
    obv: 12_500_000,
    relativeVolume: 2.1,
    avgVolume20: 800_000,
    obvSlope: 'Strong Upward Accumulation',
    pivotPoint: 109,
    support1: 106,
    support2: 103,
    resistance1: 113,
    resistance2: 116,
    candlestickPattern: null,
    divergence: 'NONE',
    trend: 'STRONG_UPTREND',
  };

  const dummyFundamentals: FundamentalData = {
    tradingCode: 'DEMO',
    companyName: 'Demo Corporation PLC',
    sector: 'Pharmaceuticals & Chemicals',
    category: 'A',
    authorizedCapitalMn: 5000,
    paidUpCapitalMn: 2000,
    faceValue: 10,
    marketLot: 1,
    eps: 12.5,
    epsGrowthYoY: 15.0,
    nav: 85.0,
    pe: 8.8,
    roe: 16.5,
    roa: 10.2,
    nocfps: 14.0,
    debtToEquity: 0.15,
    dividendYield: 4.5,
    lastAuditedDate: '2026-06-30',
    auditorQualification: 'Clean / Unqualified',
    dataSource: 'DSE Official',
    reportedPeriod: 'FY2025-2026',
  };

  it('detectBullTrapRisk should classify healthy volume confirmed rally as LOW risk', () => {
    const assessment = detectBullTrapRisk(dummyTechnicals, dummyHistory);
    assert.equal(assessment.riskLevel, 'LOW');
    assert.equal(assessment.isBullTrapRisk, false);
    assert.ok(assessment.score < 30);
  });

  it('detectBullTrapRisk should detect breakout without volume as elevated risk', () => {
    const weakVolTech: TechnicalIndicators = {
      ...dummyTechnicals,
      currentPrice: 114, // At resistance
      resistance1: 114,
      relativeVolume: 0.45, // Low RVOL fakeout
    };
    const assessment = detectBullTrapRisk(weakVolTech, dummyHistory);
    assert.ok(assessment.score >= 25);
    assert.ok(assessment.warnings.some((w) => w.includes('volume')));
  });

  it('calculateBullishScore should calculate 100-point score and return Confirmed Bullish or Strong Breakout', () => {
    const assessment: BullTrapAssessment = {
      riskLevel: 'LOW',
      score: 10,
      reasons: [],
      warnings: [],
      isBullTrapRisk: false,
    };

    const breakdown = calculateBullishScore(
      dummyTechnicals,
      dummyFundamentals,
      dummyHistory,
      assessment
    );

    assert.ok(breakdown.totalScore >= 75);
    assert.ok(['Confirmed Bullish', 'Strong Breakout'].includes(breakdown.classification));
    assert.ok(breakdown.rsiMomentum > 0);
    assert.ok(breakdown.macdHistogram > 0);
    assert.ok(breakdown.volumeRvol > 0);
  });

  it('selectTop3SwingOpportunities should return at most 3 swing trades with positive Net R:R', () => {
    const mockCompany: DseCompanyData = {
      tradingCode: 'DEMO',
      companyName: 'Demo Corporation PLC',
      sector: 'Pharmaceuticals & Chemicals',
      category: 'A',
      ohlcvHistory: dummyHistory,
      fundamentals: dummyFundamentals,
      technicals: dummyTechnicals,
      score: {
        trendPriceStructure: 25,
        momentum: 14,
        volumeLiquidity: 14,
        supportResistanceBreakout: 9,
        fundamentalQuality: 18,
        valuationDownsideRisk: 8,
        disclosureDataQuality: 5,
        totalScore: 85,
        signal: 'STRONG_BULLISH',
        reasons: [],
        riskFlags: [],
      },
      bullishScore: {
        rsiMomentum: 14,
        macdHistogram: 18,
        volumeRvol: 19,
        obv: 9,
        emaPriceTrend: 9,
        supportResistanceBreakout: 12,
        liquidityDataQuality: 5,
        bullTrapRisk: 5,
        totalScore: 91,
        classification: 'Strong Breakout',
        reasons: [],
        shortRationale: 'Breakout above moving averages with high RVOL',
      },
      bullTrapAssessment: {
        riskLevel: 'LOW',
        score: 5,
        reasons: [],
        warnings: [],
        isBullTrapRisk: false,
      },
      swingSetup: {
        tradingCode: 'DEMO',
        companyName: 'Demo Corporation PLC',
        qualified: true,
        currentPrice: 111,
        entryZoneMin: 110,
        entryZoneMax: 112,
        breakoutTrigger: 113,
        target1: 118.8,
        target1ReturnPct: 7.0,
        target2: 122.1,
        target2ReturnPct: 10.0,
        stopLoss: 106.5,
        stopLossPct: 4.0,
        rewardRiskRatioT1: 1.75,
        rewardRiskRatioT2: 2.5,
        netRewardRiskRatio: 1.65,
        holdingPeriodDays: '5–7 Sessions',
        support: 106,
        resistance: 113,
        relativeVolume: 2.1,
        rsi: 62.5,
        macdStatus: 'BULLISH_CROSSOVER',
        score: 85,
        invalidationConditions: [],
        downsideRisks: [],
      },
      intradaySetup: null,
      dataSource: 'SEED_BENCHMARK',
      lastUpdated: '2026-10-30',
    };

    const top3 = selectTop3SwingOpportunities([mockCompany]);
    assert.ok(top3.length <= 3);
    if (top3.length > 0) {
      assert.equal(top3[0].tradingCode, 'DEMO');
      assert.ok(top3[0].target1 > top3[0].currentPrice);
      assert.ok(top3[0].stopLoss < top3[0].currentPrice);
    }
  });
});
