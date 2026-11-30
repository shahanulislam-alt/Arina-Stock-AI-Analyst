import test from 'node:test';
import assert from 'node:assert/strict';
import { scanMacdIndicator } from './macdIndicator.js';
import type { DseCompanyData, OHLCV } from '../types/dse.js';

function makeCompany(code: string, candles: OHLCV[]): DseCompanyData {
  return { tradingCode: code, companyName: code, category: 'A', ohlcvHistory: candles } as DseCompanyData;
}

function dailyCandles(count: number, startDate = '2026-01-01'): OHLCV[] {
  const start = Date.parse(`${startDate}T00:00:00Z`);
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(start + index * 86_400_000).toISOString().slice(0, 10);
    const close = 100 + index * 0.1;
    return { date, open: close - 0.2, high: close + 0.5, low: close - 0.5, close, volume: 1000, synthetic: false };
  });
}

const now = new Date('2026-02-20T12:00:00Z'); // Dhaka date: 2026-02-20

test('requires only completed valid daily bars and flags missing, stale, and insufficient history', () => {
  const enough = dailyCandles(50);
  enough[49].date = '2026-02-19';
  const today = { ...enough[49], date: '2026-02-20', volume: 99_999 };
  const stale = dailyCandles(50, '2025-12-01');
  const result = scanMacdIndicator([
    makeCompany('TODAY', [...enough, today]),
    makeCompany('MISSING', []),
    makeCompany('STALE', stale),
    makeCompany('SHORT', dailyCandles(10, '2026-02-10')),
  ], now);

  assert.equal(result.missing, 1);
  assert.equal(result.stale, 1);
  assert.equal(result.insufficient, 1);
  assert.ok(result.rows.every((row) => row.dataDate < '2026-02-20'));
});

test('synthetic candles are never used as completed daily history', () => {
  const candles = dailyCandles(50);
  candles.forEach((candle) => { candle.synthetic = true; });
  const result = scanMacdIndicator([makeCompany('SYNTHETIC', candles)], now);
  assert.equal(result.missing, 1);
  assert.equal(result.rows.length, 0);
});

test('does not confirm a candidate without strict 10-session volume expansion', () => {
  const candles = dailyCandles(50);
  candles[49].date = '2026-02-19';
  candles[49].volume = 1000;
  const result = scanMacdIndicator([makeCompany('NO-VOLUME', candles)], now);
  assert.equal(result.rows.length, 0);
});
test('includes a verified signal from today after the DSE close, but not during the session', () => {
  const closes = [...Array(45).fill(100), 99, 99.2, 99.5, 100];
  const candles = dailyCandles(closes.length).map((candle, index) => {
    const close = closes[index];
    return { ...candle, open: close - 0.2, high: close + 0.5, low: close - 0.5, close, volume: 1000 };
  });
  candles[candles.length - 1].date = '2026-02-19';
  const today = { date: '2026-02-22', open: 100.5, high: 101.5, low: 100.1, close: 101, volume: 2000, synthetic: false };
  const company = makeCompany('CLOSED-DAY-CROSS', [...candles, today]);

  const beforeClose = scanMacdIndicator([company], new Date('2026-02-22T08:00:00Z')); // 14:00 BST
  const afterClose = scanMacdIndicator([company], new Date('2026-02-22T09:00:00Z')); // 15:00 BST

  assert.equal(beforeClose.rows.length, 0);
  assert.equal(afterClose.rows.length, 1);
  assert.equal(afterClose.rows[0].dataDate, '2026-02-22');
  assert.equal(afterClose.rows[0].status, 'Confirmed Crossover');
});
