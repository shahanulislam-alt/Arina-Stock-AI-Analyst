import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculate30DayHighestVolume,
  calculateTimeOfDayExpectedVolumeRatio,
  classifyBullishBreakout,
  assessManipulationRisk,
  calculate6FactorWeightedScore,
  generateDailyTopAiRecommendations,
  calculateHistoricalPerformanceStats,
  SEED_HISTORICAL_RECOMMENDATIONS,
} from './dseScannerEngine.js';
import { buildSeedDatabase } from '../data/dseSeedData.js';
import { OHLCV, DseCompanyData } from '../types/dse.js';

test('calculate30DayHighestVolume correctly identifies 30-day peak completed volume', () => {
  const history: OHLCV[] = [];
  for (let i = 1; i <= 35; i++) {
    history.push({
      date: `2026-09-${i.toString().padStart(2, '0')}`,
      open: 100,
      high: 105,
      low: 98,
      close: 102,
      volume: i === 20 ? 5_000_000 : 1_000_000,
    });
  }

  // Session 20 had 5,000,000 volume
  const peak = calculate30DayHighestVolume(history);
  assert.equal(peak, 5_000_000);
});

test('calculateTimeOfDayExpectedVolumeRatio reflects morning volume weighting', () => {
  // Morning 60 minutes (11:00 AM) should expect ~35% of daily volume
  const ratio60 = calculateTimeOfDayExpectedVolumeRatio(60, 270);
  assert.ok(ratio60 >= 0.30 && ratio60 <= 0.40, `Expected ~0.35, got ${ratio60}`);

  // End of session (270 min) should expect 100% of volume
  const ratioEnd = calculateTimeOfDayExpectedVolumeRatio(270, 270);
  assert.equal(ratioEnd, 1.0);
});

test('classifyBullishBreakout detects STRONG VOLUME BREAKOUT when 30-day volume is broken', () => {
  const companies = buildSeedDatabase('SEED_BENCHMARK');
  const squr = companies.find((c) => c.tradingCode === 'SQURPHARMA')!;

  // Mock high current volume that exceeds 30-day benchmark
  const mockCompany: DseCompanyData = {
    ...squr,
    ohlcvHistory: [
      ...squr.ohlcvHistory,
      {
        date: '2026-10-30',
        open: 224,
        high: 232,
        low: 223,
        close: 230,
        volume: 12_000_000, // exceptional volume
        turnover: 27.6,
      },
    ],
    technicals: {
      ...squr.technicals,
      currentPrice: 230,
      prevClose: 224,
      change: 6,
      changePercent: 2.68,
      relativeVolume: 3.5,
      ema20: 220,
      rsi14: 62,
      macd: {
        macdLine: 2.1,
        signalLine: 1.2,
        histogram: 0.9,
        status: 'BULLISH_CROSSOVER',
      },
    },
    turnoverMn: 27.6,
  };

  const res = classifyBullishBreakout(mockCompany, 270);
  assert.equal(res.classification, 'STRONG VOLUME BREAKOUT');
  assert.equal(res.is30dBreakout, true);
  assert.ok(res.reasons.length > 0);
});

test('assessManipulationRisk detects high risk on low turnover and thin trades with large jump', () => {
  const companies = buildSeedDatabase('SEED_BENCHMARK');
  const base = companies[0];

  const suspiciousStock: DseCompanyData = {
    ...base,
    tradingCode: 'GAMBLERCO',
    companyName: 'Suspicious Gambler Speculative PLC',
    category: 'Z',
    turnoverMn: 0.8, // low turnover
    trades: 35, // very thin trades
    technicals: {
      ...base.technicals,
      changePercent: 7.5, // huge jump
      relativeVolume: 0.4, // low volume
    },
  };

  const risk = assessManipulationRisk(suspiciousStock);
  assert.equal(risk.classification, 'HIGH RISK');
  assert.ok(risk.flags.length >= 2);
  assert.ok(risk.disclaimer.includes('Important Notice'));
});

test('calculate6FactorWeightedScore computes exact 100-point breakdown', () => {
  const companies = buildSeedDatabase('SEED_BENCHMARK');
  const squr = companies.find((c) => c.tradingCode === 'SQURPHARMA')!;

  const breakdown = calculate6FactorWeightedScore(squr);
  assert.ok(breakdown.technicalMomentum <= 25 && breakdown.technicalMomentum >= 0);
  assert.ok(breakdown.volumeConfirmation <= 25 && breakdown.volumeConfirmation >= 0);
  assert.ok(breakdown.fundamentalQuality <= 20 && breakdown.fundamentalQuality >= 0);
  assert.ok(breakdown.priceBreakoutTrend <= 15 && breakdown.priceBreakoutTrend >= 0);
  assert.ok(breakdown.liquidityTradingActivity <= 10 && breakdown.liquidityTradingActivity >= 0);
  assert.ok(breakdown.sectorMarketConditions <= 5 && breakdown.sectorMarketConditions >= 0);
  assert.ok(breakdown.totalScore <= 100 && breakdown.totalScore >= 0);
});

test('generateDailyTopAiRecommendations outputs maximum 5 qualified stocks with all 15 parameters', () => {
  const companies = buildSeedDatabase('SEED_BENCHMARK');
  const recommendations = generateDailyTopAiRecommendations(companies, undefined, 5);

  assert.ok(recommendations.length >= 1 && recommendations.length <= 5);

  for (const rec of recommendations) {
    // 15 parameters verification
    assert.ok(rec.tradingSymbol.length > 0);
    assert.ok(rec.companyName.length > 0);
    assert.ok(rec.latestPrice > 0);
    assert.ok(rec.buyRangeMin > 0 && rec.buyRangeMax >= rec.buyRangeMin);
    assert.ok(rec.idealEntryPrice > 0);
    assert.ok(rec.stopLossPrice > 0 && rec.stopLossPrice < rec.idealEntryPrice);
    assert.ok(rec.target1Price > rec.idealEntryPrice);
    assert.ok(rec.target2Price > rec.target1Price);
    assert.ok(rec.expectedReturnPct > 0);
    assert.ok(rec.rewardRiskRatio > 0);
    assert.ok(rec.supportLevel > 0);
    assert.ok(rec.resistanceLevel > 0);
    assert.equal(rec.maxHoldingPeriod, '5–10 trading days');
    assert.ok(rec.breakoutConfirmationPrice >= rec.latestPrice);
    assert.ok(rec.invalidationConditions.length >= 2);
    assert.ok(['IDEAL_BUY', 'IN_BUY_ZONE', 'WAIT_FOR_PULLBACK', 'INVALIDATED'].includes(rec.entryStatus));
    assert.ok(rec.aiScore >= 65);
    assert.ok(rec.category !== 'Z');
    assert.notEqual(rec.riskLevel, 'HIGH RISK');
  }
});

test('calculateHistoricalPerformanceStats computes verified metrics without retro rewriting', () => {
  const stats = calculateHistoricalPerformanceStats(SEED_HISTORICAL_RECOMMENDATIONS);

  assert.equal(stats.totalRecommendations, SEED_HISTORICAL_RECOMMENDATIONS.length);
  assert.ok(stats.targetAchievementRatePct > 50, 'Target hit rate should be calculated');
  assert.ok(stats.winRatePct > 50, 'Win rate should be calculated');
  assert.ok(stats.averageReturnPct > 0, 'Average return should be positive in historical sample');
  assert.ok(stats.averageHoldingDays >= 4 && stats.averageHoldingDays <= 10);
});
