import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getRsiZone,
  buildRsiCompanyItems,
  calculateRsiSummary,
  filterAndSortRsiItems,
} from './rsiHeatmap.js';
import { buildSeedDatabase } from '../data/dseSeedData.js';

test('getRsiZone correctly classifies RSI thresholds', () => {
  // Oversold < 30
  const os = getRsiZone(25.5);
  assert.equal(os.category, 'OVERSOLD');
  assert.equal(os.badgeText, 'OVERSOLD');
  assert.ok(os.badgeTextClass.includes('emerald'));

  // Extreme oversold
  const extremeOs = getRsiZone(15.2);
  assert.equal(extremeOs.category, 'OVERSOLD');

  // Weak/Pullback 30 to <45
  const weak = getRsiZone(38.0);
  assert.equal(weak.category, 'BEARISH');
  assert.equal(weak.badgeText, 'WEAK');

  // Neutral 45 to 55
  const neutral = getRsiZone(50.0);
  assert.equal(neutral.category, 'NEUTRAL');
  assert.equal(neutral.badgeText, 'EQUILIBRIUM');

  // Bullish momentum 55 to 70
  const bullish = getRsiZone(64.5);
  assert.equal(bullish.category, 'BULLISH');
  assert.equal(bullish.badgeText, 'BULLISH');

  // Overbought > 70
  const ob = getRsiZone(74.2);
  assert.equal(ob.category, 'OVERBOUGHT');
  assert.equal(ob.badgeText, 'OVERBOUGHT');
  assert.ok(ob.badgeTextClass.includes('rose'));

  // Null/NaN
  const unknown = getRsiZone(null);
  assert.equal(unknown.category, 'UNKNOWN');
});

test('buildRsiCompanyItems processes all companies from seed dataset', () => {
  const companies = buildSeedDatabase('SEED_BENCHMARK');
  const items = buildRsiCompanyItems(companies);

  assert.equal(items.length, companies.length);
  for (const item of items) {
    assert.ok(item.tradingCode.length > 0);
    assert.ok(item.companyName.length > 0);
    assert.ok(item.zone !== undefined);
  }
});

test('calculateRsiSummary correctly calculates distribution and averages', () => {
  const companies = buildSeedDatabase('SEED_BENCHMARK');
  const items = buildRsiCompanyItems(companies);
  const summary = calculateRsiSummary(items);

  assert.equal(summary.totalCompanies, items.length);
  assert.equal(
    summary.oversoldCount + summary.overboughtCount + summary.neutralCount,
    items.filter((i) => i.rsi !== null).length
  );
  assert.ok(summary.averageRsi !== null && summary.averageRsi > 0 && summary.averageRsi < 100);
  assert.ok(summary.medianRsi !== null && summary.medianRsi > 0 && summary.medianRsi < 100);
});

test('filterAndSortRsiItems filters by Oversold and Overbought tabs correctly', () => {
  const companies = buildSeedDatabase('SEED_BENCHMARK');
  const items = buildRsiCompanyItems(companies);

  // Test Oversold tab
  const oversoldItems = filterAndSortRsiItems(items, 'OVERSOLD', '', 'RSI_ASC');
  for (const item of oversoldItems) {
    assert.ok(item.rsi !== null && item.rsi < 30);
  }

  // Test Overbought tab
  const overboughtItems = filterAndSortRsiItems(items, 'OVERBOUGHT', '', 'RSI_DESC');
  for (const item of overboughtItems) {
    assert.ok(item.rsi !== null && item.rsi > 70);
  }

  // Test sorting by RSI Ascending (lowest RSI first)
  const sortedAsc = filterAndSortRsiItems(items, 'ALL', '', 'RSI_ASC');
  for (let i = 0; i < sortedAsc.length - 1; i++) {
    const rsiA = sortedAsc[i].rsi ?? 999;
    const rsiB = sortedAsc[i + 1].rsi ?? 999;
    assert.ok(rsiA <= rsiB, `Item ${i} RSI (${rsiA}) should be <= Item ${i + 1} RSI (${rsiB})`);
  }

  // Test search query
  const searched = filterAndSortRsiItems(items, 'ALL', 'SQURPHARMA', 'SYMBOL_ASC');
  assert.ok(searched.some((i) => i.tradingCode === 'SQURPHARMA'));
});
