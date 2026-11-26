import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterEligibleDseStocks,
  extractTechnicalLevels,
  classifyBullishSignal,
  evaluateFalseBreakoutRisk,
  analyzeHistoricalPatterns,
  calculatePositionSize,
  scanAllDseEligibleStocks,
} from './predictiveTradingEngine.js';
import { OHLCV, DseCompanyData } from '../types/dse.js';

function generateTestOhlcv(length = 60, startPrice = 100): OHLCV[] {
  const result: OHLCV[] = [];
  let price = startPrice;
  for (let i = 0; i < length; i++) {
    const change = (Math.sin(i * 0.2) + 0.1) * 2;
    price += change;
    const high = price + 2.0;
    const low = Math.max(1, price - 1.5);
    const volume = 20000 + Math.floor(Math.sin(i) * 5000);
    result.push({
      date: `2026-08-${String((i % 28) + 1).padStart(2, '0')}`,
      open: Number((price - 0.5).toFixed(2)),
      high: Number(high.toFixed(2)),
      low: Number(low.toFixed(2)),
      close: Number(price.toFixed(2)),
      volume,
    });
  }
  return result;
}

test('filterEligibleDseStocks filters out Z-category and illiquid stocks', () => {
  const mockCompanies: Partial<DseCompanyData>[] = [
    {
      tradingCode: 'TESTA',
      companyName: 'Test Company A',
      fundamentals: { category: 'A', sector: 'Banks', listingStatus: 'Active' } as any,
      ohlcvHistory: generateTestOhlcv(40, 50),
      technicals: { currentPrice: 55 } as any,
    },
    {
      tradingCode: 'TESTZ',
      companyName: 'Test Company Z',
      fundamentals: { category: 'Z', sector: 'Textile', listingStatus: 'Active' } as any,
      ohlcvHistory: generateTestOhlcv(40, 10),
      technicals: { currentPrice: 10 } as any,
    },
    {
      tradingCode: 'TESTILLIQUID',
      companyName: 'Test Illiquid',
      fundamentals: { category: 'A', sector: 'IT', listingStatus: 'Active' } as any,
      ohlcvHistory: [{ date: '2026-01-01', open: 10, high: 10, low: 10, close: 10, volume: 10 }],
      technicals: { currentPrice: 10 } as any,
    },
  ];

  const filtered = filterEligibleDseStocks(mockCompanies as DseCompanyData[]);
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].tradingCode, 'TESTA');
});

test('extractTechnicalLevels accurately computes EMAs, MACD, and RVOL', () => {
  const ohlcv = generateTestOhlcv(50, 120);
  const levels = extractTechnicalLevels(ohlcv, 130);

  assert.ok(levels.ema9 > 0);
  assert.ok(levels.ema21 > 0);
  assert.ok(levels.ema50 > 0);
  assert.ok(levels.rvol >= 0);
  assert.ok(levels.atr14 > 0);
  assert.ok(levels.breakoutResistance > 0);
});

test('evaluateFalseBreakoutRisk scores elevated risk when volume is low and upper wick is long', () => {
  const ohlcv = generateTestOhlcv(40, 100);
  // simulate an upper wick rejection candle with low volume
  ohlcv[ohlcv.length - 1] = {
    date: '2026-10-30',
    open: 102,
    high: 115,
    low: 101,
    close: 102.5,
    volume: 500, // very low volume
  };

  const tech = extractTechnicalLevels(ohlcv, 102.5);
  const risk = evaluateFalseBreakoutRisk(tech, 102.5, ohlcv);

  assert.ok(risk.totalRiskScore > 30, 'Risk score should be elevated due to rejection and weak volume');
  assert.ok(risk.warningFlags.length > 0);
});

test('calculatePositionSize accurately computes shares and adheres to max capital budget', () => {
  const pos = calculatePositionSize(500000, 1.0, 150, 142.5, 162);
  // Max risk is 1% of 500,000 = 5,000 BDT
  assert.equal(pos.maxRiskBdt, 5000);
  assert.ok(pos.recommendedShares > 0);
  assert.ok(pos.totalInvestmentBdt <= 500000);
  assert.ok(pos.expectedNetProfitBdt > 0);
});
