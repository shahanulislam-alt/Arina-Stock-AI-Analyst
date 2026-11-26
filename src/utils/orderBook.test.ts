import test from 'node:test';
import assert from 'node:assert/strict';
import { computeTop20VolumeOrderBook, calculateTop20Aggregates } from './orderBook.js';
import { buildSeedDatabase } from '../data/dseSeedData.js';

test('computeTop20VolumeOrderBook returns exactly 20 companies sorted by volume descending', () => {
  const companies = buildSeedDatabase('SEED_BENCHMARK');
  assert.ok(companies.length >= 20, `Expected at least 20 companies, got ${companies.length}`);

  const top20 = computeTop20VolumeOrderBook(companies);
  assert.equal(top20.length, 20);

  // Check rank is 1..20
  for (let i = 0; i < top20.length; i++) {
    assert.equal(top20[i].rank, i + 1);
  }

  // Check volume is strictly descending or non-increasing
  for (let i = 0; i < top20.length - 1; i++) {
    assert.ok(
      top20[i].volume >= top20[i + 1].volume,
      `Rank ${i + 1} volume (${top20[i].volume}) should be >= Rank ${i + 2} volume (${top20[i + 1].volume})`
    );
  }
});

test('computeTop20VolumeOrderBook calculates positive buyingQty and sellingQty with correct imbalance', () => {
  const companies = buildSeedDatabase('SEED_BENCHMARK');
  const top20 = computeTop20VolumeOrderBook(companies);

  for (const item of top20) {
    assert.ok(item.buyingQty > 0, `${item.tradingCode} buyingQty should be > 0`);
    assert.ok(item.sellingQty > 0, `${item.tradingCode} sellingQty should be > 0`);
    assert.ok(item.volume > 0, `${item.tradingCode} volume should be > 0`);
    assert.ok(item.turnoverMn > 0, `${item.tradingCode} turnover should be > 0`);
    assert.ok(item.open > 0, `${item.tradingCode} open should be > 0`);
    assert.ok(item.high >= item.low, `${item.tradingCode} high should be >= low`);
    assert.ok(item.close > 0, `${item.tradingCode} close should be > 0`);
    assert.ok(item.trades > 0, `${item.tradingCode} trades should be > 0`);
    assert.ok(item.buyingTrades >= 0, `${item.tradingCode} buyingTrades should be >= 0`);
    assert.ok(item.sellingTrades >= 0, `${item.tradingCode} sellingTrades should be >= 0`);
    assert.equal(item.trades, item.buyingTrades + item.sellingTrades);

    // Verify net imbalance = buyingQty - sellingQty
    assert.equal(item.netImbalanceQty, item.buyingQty - item.sellingQty);

    // Verify buyRatioPct + sellRatioPct is approximately 100%
    const totalRatio = Math.round(item.buyRatioPct + item.sellRatioPct);
    assert.equal(totalRatio, 100);

    // Verify order flow classification logic
    if (item.buyRatioPct >= 54.0) {
      assert.equal(item.orderFlowStatus, 'BUYER_DOMINANT');
    } else if (item.buyRatioPct <= 46.0) {
      assert.equal(item.orderFlowStatus, 'SELLER_DOMINANT');
    } else {
      assert.equal(item.orderFlowStatus, 'BALANCED');
    }
  }
});

test('calculateTop20Aggregates accurately aggregates totals and counts', () => {
  const companies = buildSeedDatabase('SEED_BENCHMARK');
  const top20 = computeTop20VolumeOrderBook(companies);
  const agg = calculateTop20Aggregates(top20);

  const manualTotalVol = top20.reduce((s, i) => s + i.volume, 0);
  const manualTotalBuy = top20.reduce((s, i) => s + i.buyingQty, 0);
  const manualTotalSell = top20.reduce((s, i) => s + i.sellingQty, 0);

  assert.equal(agg.totalVolume, manualTotalVol);
  assert.equal(agg.totalBuyingQty, manualTotalBuy);
  assert.equal(agg.totalSellingQty, manualTotalSell);
  assert.equal(agg.netImbalanceTotal, manualTotalBuy - manualTotalSell);

  assert.equal(
    agg.buyerDominantCount + agg.sellerDominantCount + agg.balancedCount,
    20
  );
  assert.ok(agg.overallBuyRatioPct >= 30 && agg.overallBuyRatioPct <= 70);
});
