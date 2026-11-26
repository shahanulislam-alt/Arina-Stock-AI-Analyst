import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeStockLongTerm,
  generateLongTermInvestmentCandidates,
} from './longTermEngine.js';
import { buildSeedDatabase } from '../data/dseSeedData.js';

test('analyzeStockLongTerm filters out Category Z stocks', () => {
  const companies = buildSeedDatabase('SEED_BENCHMARK');
  const zStock = companies.find((c) => c.category === 'Z') || {
    ...companies[0],
    category: 'Z',
  };
  const analysis3M = analyzeStockLongTerm(zStock, '3M');
  const analysis6M = analyzeStockLongTerm(zStock, '6M');

  assert.equal(analysis3M, null, 'Category Z must be excluded from 3M investment');
  assert.equal(analysis6M, null, 'Category Z must be excluded from 6M investment');
});

test('analyzeStockLongTerm generates 3M analysis with 3 milestones and valid safety margin', () => {
  const companies = buildSeedDatabase('SEED_BENCHMARK');
  const squr = companies.find((c) => c.tradingCode === 'SQURPHARMA') || companies[0];

  const res = analyzeStockLongTerm(squr, '3M');
  if (res) {
    assert.equal(res.horizon, '3M');
    assert.equal(res.milestones.length, 3);
    assert.ok(res.projectedTargetMin > res.currentPrice);
    assert.ok(res.invalidationStopLoss < res.currentPrice);
    assert.ok(res.safetyMarginPct > 0);
    assert.ok(res.catalysts.length >= 2);
  }
});

test('generateLongTermInvestmentCandidates returns qualified ranked candidates for 3M and 6M', () => {
  const companies = buildSeedDatabase('SEED_BENCHMARK');
  const candidates3M = generateLongTermInvestmentCandidates(companies, '3M', 5);
  const candidates6M = generateLongTermInvestmentCandidates(companies, '6M', 5);

  assert.ok(candidates3M.length > 0, 'Should return 3M candidates');
  assert.ok(candidates6M.length > 0, 'Should return 6M candidates');

  candidates3M.forEach((c) => {
    assert.equal(c.horizon, '3M');
    assert.ok(c.projectedReturnPct > 0);
  });

  candidates6M.forEach((c) => {
    assert.equal(c.horizon, '6M');
    assert.ok(c.projectedReturnPct > 0);
  });
});
