import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCircuitLimits,
  isDseMarketOpen,
  generateMinuteTicks,
  generateMinuteAdvisory,
  generateClosingDossier,
} from './marketSession.js';
import { buildSeedDatabase } from '../data/dseSeedData.js';

test('calculateCircuitLimits follows DSE circuit breaker brackets', () => {
  // Price <= 200 => 10%
  const band100 = calculateCircuitLimits(100);
  assert.equal(band100.circuitPercent, 10.0);
  assert.equal(band100.upperLimit, 110.0);
  assert.equal(band100.lowerLimit, 90.0);

  // Price 200 - 500 => 8.75%
  const band300 = calculateCircuitLimits(300);
  assert.equal(band300.circuitPercent, 8.75);
  assert.ok(band300.upperLimit > 300);
  assert.ok(band300.lowerLimit < 300);

  // Price 500 - 1000 => 7.5%
  const band700 = calculateCircuitLimits(700);
  assert.equal(band700.circuitPercent, 7.5);

  // Price > 5000 => 3.75%
  const band6000 = calculateCircuitLimits(6000);
  assert.equal(band6000.circuitPercent, 3.75);
});

test('generateMinuteTicks creates valid chronological ticks with VWAP and volume', () => {
  const companies = buildSeedDatabase('SEED_BENCHMARK');
  const squr = companies.find((c) => c.tradingCode === 'SQURPHARMA') || companies[0];

  const ticks = generateMinuteTicks(squr, 20);
  assert.equal(ticks.length, 20);

  for (let i = 0; i < ticks.length; i++) {
    const t = ticks[i];
    assert.ok(t.timeBst.length > 0);
    assert.ok(t.close > 0);
    assert.ok(t.high >= Math.max(t.open, t.close) - 0.1);
    assert.ok(t.low <= Math.min(t.open, t.close) + 0.1);
    assert.ok(t.volume > 0);
    assert.ok(t.turnover > 0);
    assert.ok(t.vwap > 0);
    assert.ok(t.cumulativeVolume > 0);

    if (i > 0) {
      assert.ok(
        t.cumulativeVolume >= ticks[i - 1].cumulativeVolume,
        'Cumulative volume must be monotonically increasing'
      );
    }
  }
});

test('generateMinuteAdvisory provides actionable VWAP and momentum insights', () => {
  const companies = buildSeedDatabase('SEED_BENCHMARK');
  const stock = companies[0];
  const ticks = generateMinuteTicks(stock, 25);
  const adv = generateMinuteAdvisory(stock, ticks);

  assert.equal(adv.tradingCode, stock.tradingCode);
  assert.ok(adv.currentPrice > 0);
  assert.ok(adv.vwap > 0);
  assert.ok(adv.actionableNote.length > 0);
  assert.ok(adv.keyIntradaySupport > 0);
  assert.ok(adv.keyIntradayResistance > adv.keyIntradaySupport);
});

test('generateClosingDossier compiles comprehensive official EOD closing information', () => {
  const companies = buildSeedDatabase('SEED_BENCHMARK');
  const stock = companies.find((c) => c.tradingCode === 'BATBC') || companies[0];
  const dossier = generateClosingDossier(stock);

  assert.equal(dossier.tradingCode, stock.tradingCode);
  assert.ok(dossier.closingPrice > 0);
  assert.ok(dossier.yesterdayClosePrice > 0);
  assert.ok(dossier.sessionHigh >= dossier.sessionLow);
  assert.ok(dossier.totalVolume > 0);
  assert.ok(dossier.totalTurnoverMn > 0);
  assert.ok(dossier.totalTrades > 0);
  assert.ok(dossier.circuitLimits.upperLimit > dossier.closingPrice);
  assert.ok(dossier.circuitLimits.lowerLimit < dossier.closingPrice);
  assert.ok(dossier.week52High >= dossier.week52Low);
  assert.ok(['STRONG_CLOSING', 'NEUTRAL_CLOSING', 'WEAK_CLOSING'].includes(dossier.closingTone));
  assert.ok(dossier.closingTimestampBst.includes('BST'));
});

test('isDseMarketOpen returns expected object structure with BST time', () => {
  const session = isDseMarketOpen();
  assert.ok(typeof session.isOpen === 'boolean');
  assert.ok(['OPEN', 'CLOSED'].includes(session.status));
  assert.ok(session.message.length > 0);
  assert.ok(session.currentBstString.includes('BST'));
});
