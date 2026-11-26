import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeStockVsa, analyzeAllCompaniesVsa } from './vsaTracker.js';
import { buildSeedDatabase } from '../data/dseSeedData.js';

test('analyzeAllCompaniesVsa processes entire DSE universe and returns structured metrics', () => {
  const companies = buildSeedDatabase('SEED_BENCHMARK');
  assert.ok(companies.length >= 20, 'Seed should contain companies');

  const { items, summary } = analyzeAllCompaniesVsa(companies);

  assert.equal(items.length, companies.length);
  assert.equal(summary.totalAnalyzed, companies.length);
  assert.equal(summary.institutionalCount + summary.syndicateCount + summary.neutralCount, companies.length);

  // Check structure of each stock's analysis matching user prompt exactly
  for (const item of items) {
    assert.ok(item.ticker, 'ticker should be defined');
    assert.ok(['INSTITUTIONAL', 'GAMBLER_SYNDICATE', 'NEUTRAL'].includes(item.buyer_classification));
    assert.ok(item.confidence_score >= 0 && item.confidence_score <= 100);
    assert.ok(typeof item.volume_factor === 'number');
    assert.ok(typeof item.vsa_signal === 'string' && item.vsa_signal.length > 0);
    assert.ok(['LOW', 'MEDIUM', 'HIGH', 'EXTREME'].includes(item.risk_rating));
    assert.ok(Array.isArray(item.key_reasons) && item.key_reasons.length > 0);
    assert.ok(typeof item.actionable_alert === 'string' && item.actionable_alert.length > 0);
  }
});

test('analyzeStockVsa classifies low float loss-making circuit stock as GAMBLER_SYNDICATE', () => {
  const companies = buildSeedDatabase('SEED_BENCHMARK');
  const base = { ...companies[0] };
  base.category = 'Z';
  base.fundamentals = { ...base.fundamentals, pe: -15, eps: -2.4, paidUpCapitalMn: 150 };
  base.technicals = { ...base.technicals, changePercent: 9.8, relativeVolume: 5.2 };

  const analysis = analyzeStockVsa(base);
  assert.equal(analysis.buyer_classification, 'GAMBLER_SYNDICATE');
  assert.ok(analysis.risk_rating === 'HIGH' || analysis.risk_rating === 'EXTREME');
  assert.ok(analysis.confidence_score >= 75);
  assert.ok(analysis.vsa_signal.toLowerCase().includes('circuit') || analysis.vsa_signal.toLowerCase().includes('syndicate') || analysis.vsa_signal.toLowerCase().includes('distribution'));
});

test('analyzeStockVsa classifies solid Category A stock with controlled volume markup as INSTITUTIONAL', () => {
  const companies = buildSeedDatabase('SEED_BENCHMARK');
  const base = { ...companies[0] };
  base.category = 'A';
  base.fundamentals = { ...base.fundamentals, pe: 16.5, eps: 5.2, roe: 14.5, paidUpCapitalMn: 3500 };
  base.technicals = { ...base.technicals, changePercent: 2.5, relativeVolume: 2.2, obvSlope: 'Bullish' };

  const analysis = analyzeStockVsa(base);
  assert.equal(analysis.buyer_classification, 'INSTITUTIONAL');
  assert.ok(analysis.risk_rating === 'LOW' || analysis.risk_rating === 'MEDIUM');
  assert.ok(analysis.confidence_score >= 70);
});

test('exact prompt classification: Green Badge INSTITUTIONAL vs Red Badge SYNDICATE / GAMBLER PUMP', () => {
  const companies = buildSeedDatabase('SEED_BENCHMARK');

  // Case 1: VF >= 1.5, change within -1% to +3%, Category B, positive EPS -> INSTITUTIONAL
  const instCandidate = { ...companies[0] };
  instCandidate.category = 'B';
  instCandidate.fundamentals = { ...instCandidate.fundamentals, eps: 2.1, paidUpCapitalMn: 1200 };
  instCandidate.technicals = { ...instCandidate.technicals, changePercent: 1.5, relativeVolume: 1.8 };
  const instRes = analyzeStockVsa(instCandidate);
  assert.equal(instRes.buyer_classification, 'INSTITUTIONAL');

  // Case 2: VF >= 3.0, upper circuit (> 6%) -> GAMBLER_SYNDICATE
  const pumpCandidate1 = { ...companies[0] };
  pumpCandidate1.category = 'A';
  pumpCandidate1.technicals = { ...pumpCandidate1.technicals, changePercent: 7.5, relativeVolume: 3.5 };
  const pumpRes1 = analyzeStockVsa(pumpCandidate1);
  assert.equal(pumpRes1.buyer_classification, 'GAMBLER_SYNDICATE');

  // Case 3: VF >= 3.0, Category Z -> GAMBLER_SYNDICATE
  const pumpCandidate2 = { ...companies[0] };
  pumpCandidate2.category = 'Z';
  pumpCandidate2.technicals = { ...pumpCandidate2.technicals, changePercent: 1.0, relativeVolume: 3.2 };
  const pumpRes2 = analyzeStockVsa(pumpCandidate2);
  assert.equal(pumpRes2.buyer_classification, 'GAMBLER_SYNDICATE');
});

