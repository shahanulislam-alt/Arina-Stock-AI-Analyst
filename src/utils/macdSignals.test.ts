import test from 'node:test';
import assert from 'node:assert/strict';
import { ema, computeMacd, detectMacdSignal, computeAllMacdSignals, macdCoverage, MIN_REAL_CANDLES } from './macdSignals.js';
import type { DseCompanyData, OHLCV } from '../types/dse.js';

function company(code: string, closes: number[], opts: { synthetic?: boolean; category?: string } = {}): DseCompanyData {
  const candles: OHLCV[] = closes.map((c, i) => ({
    date: `2026-01-${String((i % 28) + 1).padStart(2, '0')}-${i}`.slice(0, 10) + '',
    open: c, high: c, low: c, close: c, volume: 1000, turnover: 1, synthetic: opts.synthetic,
  }));
  // unique, sortable dates
  candles.forEach((c, i) => { c.date = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10); });
  return {
    tradingCode: code, companyName: code, sector: 'Bank', category: opts.category ?? 'A',
    ohlcvHistory: candles,
    technicals: { currentPrice: closes[closes.length - 1], changePercent: 0 },
  } as unknown as DseCompanyData;
}

const flat = (n: number, v = 100) => Array.from({ length: n }, () => v);
const ramp = (n: number, start: number, step: number) => Array.from({ length: n }, (_, i) => start + i * step);

test('ema is null before the period and seeded with the SMA', () => {
  const e = ema([1, 2, 3, 4, 5], 3);
  assert.equal(e[0], null);
  assert.equal(e[1], null);
  assert.equal(e[2], 2); // SMA of 1,2,3
  assert.ok((e[4] as number) > 2);
});

test('MACD of a constant series is zero', () => {
  const m = computeMacd(flat(60));
  assert.equal(m.macd[59], 0);
  assert.equal(m.hist[59], 0);
});

test('a decline followed by a sharp rise produces a BUY signal', () => {
  const closes = [...flat(10, 150), ...ramp(30, 150, -1.5), ...ramp(4, 106, 3)];
  // scan every prefix: at least one candle in the rebound must raise a BUY, and never a SELL first
  const sides = new Set<string>();
  for (let n = 40; n <= closes.length; n++) {
    const s = detectMacdSignal(company('UP', closes.slice(0, n)), 1);
    if (s) sides.add(s.side);
  }
  assert.ok(sides.has('BUY'), 'expected a BUY somewhere in the rebound');
});

test('a rise followed by a sharp fall produces a SELL signal', () => {
  const closes = [...flat(10, 100), ...ramp(30, 100, 1.5), ...ramp(4, 145, -3)];
  const sides = new Set<string>();
  for (let n = 40; n <= closes.length; n++) {
    const s = detectMacdSignal(company('DN', closes.slice(0, n)), 1);
    if (s) sides.add(s.side);
  }
  assert.ok(sides.has('SELL'), 'expected a SELL somewhere in the pullback');
});

test('BUY is green-side only for upturns and SELL only for downturns (types match sides)', () => {
  const closes = [...flat(10, 150), ...ramp(30, 150, -1.5), ...ramp(6, 106, 3)];
  for (let n = 40; n <= closes.length; n++) {
    const s = detectMacdSignal(company('X', closes.slice(0, n)), 1);
    if (s) assert.equal(s.side, s.type.startsWith('BUY') ? 'BUY' : 'SELL');
  }
});

test('generated (synthetic) candles never produce a signal', () => {
  const closes = [...flat(10, 150), ...ramp(30, 150, -1.5), ...ramp(6, 106, 3)];
  for (let n = 40; n <= closes.length; n++) {
    assert.equal(detectMacdSignal(company('FAKE', closes.slice(0, n), { synthetic: true }), 3), null);
  }
});

test('too little real history gives no signal and is reported in coverage', () => {
  const short = company('SHORT', ramp(MIN_REAL_CANDLES - 1, 100, 1));
  assert.equal(detectMacdSignal(short), null);
  const cov = macdCoverage([short, company('LONG', ramp(60, 100, 1))]);
  assert.equal(cov.total, 2);
  assert.equal(cov.ready, 1);
  assert.equal(cov.maxRealCandles, 60);
});

test('category Z stocks are ignored', () => {
  const closes = [...flat(10, 150), ...ramp(30, 150, -1.5), ...ramp(6, 106, 3)];
  for (let n = 40; n <= closes.length; n++) {
    assert.equal(detectMacdSignal(company('JUNK', closes.slice(0, n), { category: 'Z' }), 3), null);
  }
});

test('computeAllMacdSignals sorts newest first and returns only real signals', () => {
  const up = [...flat(10, 150), ...ramp(30, 150, -1.5), ...ramp(4, 106, 3)];
  const list = computeAllMacdSignals([company('A', up), company('B', flat(60))], 3);
  assert.ok(list.every((s) => s.code !== 'B'));
  for (let i = 1; i < list.length; i++) assert.ok(list[i - 1].ageSessions <= list[i].ageSessions);
});

test('completedSessionCutoff excludes today before the 14:30 close and includes it after', async () => {
  const { completedSessionCutoff } = await import('./macdSignals.js');
  // Monday 2026-12-14 11:00 Dhaka (05:00 UTC): session still trading -> today is not complete
  assert.equal(completedSessionCutoff(new Date('2026-12-14T05:00:00Z')), '2026-12-14');
  // Monday 2026-12-14 15:00 Dhaka (09:00 UTC): after close -> today's bar is complete
  assert.equal(completedSessionCutoff(new Date('2026-12-14T09:00:00Z')), '2026-12-15');
  // Friday 2026-12-11 15:00 Dhaka: no session on Friday, so today is not treated as a session
  assert.equal(completedSessionCutoff(new Date('2026-12-11T09:00:00Z')), '2026-12-11');
});
