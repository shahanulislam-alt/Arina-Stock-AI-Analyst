import test from 'node:test';
import assert from 'node:assert/strict';
import { scanMacdIndicator } from './macdIndicator.js';
import type { DseCompanyData, OHLCV } from '../types/dse.js';

function makeCompany(code: string, candles: OHLCV[], category = 'A'): DseCompanyData {
  return {
    tradingCode: code,
    companyName: `${code} Ltd`,
    sector: 'Pharmaceuticals & Chemicals',
    category,
    ohlcvHistory: candles,
  } as DseCompanyData;
}

function buildDailySeries(
  closes: number[],
  endDate: string,
  opts: {
    volume?: number | ((i: number, close: number, prevClose: number) => number);
    closePos?: number | ((i: number) => number); // 0 = at low, 1 = at high
  } = {},
): OHLCV[] {
  const endMs = Date.parse(`${endDate}T00:00:00Z`);
  const startMs = endMs - (closes.length - 1) * 86_400_000;
  return closes.map((close, i) => {
    const prev = i > 0 ? closes[i - 1] : close;
    const date = new Date(startMs + i * 86_400_000).toISOString().slice(0, 10);
    const open = i > 0 ? Number((prev * 0.999).toFixed(2)) : Number((close * 0.998).toFixed(2));
    const spread = Math.max(0.4, close * 0.015);
    const pos = typeof opts.closePos === 'function' ? opts.closePos(i) : (opts.closePos ?? 0.75);
    const low = Number((Math.min(open, close) - spread * (1 - pos)).toFixed(2));
    const high = Number((Math.max(open, close) + spread * pos).toFixed(2));
    const vol =
      typeof opts.volume === 'function'
        ? opts.volume(i, close, prev)
        : (opts.volume ?? 10_000);
    return {
      date,
      open,
      high,
      low,
      close,
      volume: vol,
      synthetic: false,
    };
  });
}

const now = new Date('2026-02-20T12:00:00Z'); // Dhaka date: 2026-02-20

test('excludes today incomplete candle, flags missing, stale, and insufficient history', () => {
  const validRecent = buildDailySeries(
    Array.from({ length: 50 }, (_, i) => 100 + i * 0.1),
    '2026-02-19',
  );
  const todayIncomplete: OHLCV = {
    date: '2026-02-20',
    open: 105,
    high: 120,
    low: 104,
    close: 118,
    volume: 999_999,
    synthetic: false,
  };
  const stale50 = buildDailySeries(
    Array.from({ length: 50 }, (_, i) => 100 + i * 0.1),
    '2026-01-31',
  );
  const short10 = buildDailySeries(
    Array.from({ length: 10 }, (_, i) => 100 + i * 0.1),
    '2026-02-19',
  );

  const result = scanMacdIndicator(
    [
      makeCompany('TODAY', [...validRecent, todayIncomplete]),
      makeCompany('MISSING', []),
      makeCompany('STALE', stale50),
      makeCompany('SHORT', short10),
    ],
    now,
  );

  assert.equal(result.total, 4);
  assert.equal(result.missing, 1);
  assert.equal(result.stale, 1);
  assert.equal(result.insufficient, 1);
  assert.equal(result.verifiedCount, 1);
  assert.equal(result.latestSessionDate, '2026-02-19');

  const todayRow = result.rows.find((r) => r.code === 'TODAY');
  assert.ok(todayRow);
  assert.equal(todayRow.dataDate, '2026-02-19');

  const staleRow = result.rows.find((r) => r.code === 'STALE');
  assert.equal(staleRow?.signal, 'INSUFFICIENT VERIFIED DATA');
  assert.equal(staleRow?.priceEstimates, null);

  const shortRow = result.rows.find((r) => r.code === 'SHORT');
  assert.equal(shortRow?.signal, 'INSUFFICIENT VERIFIED DATA');
  assert.equal(shortRow?.priceEstimates, null);
});

test('synthetic candles are never used as completed daily history', () => {
  const candles = buildDailySeries(
    Array.from({ length: 50 }, (_, i) => 100 + i * 0.5),
    '2026-02-19',
  );
  candles.forEach((c) => {
    c.synthetic = true;
  });
  const result = scanMacdIndicator([makeCompany('SYNTHETIC', candles)], now);
  assert.equal(result.missing, 1);
  assert.equal(result.verifiedCount, 0);
  assert.equal(result.rows[0].signal, 'INSUFFICIENT VERIFIED DATA');
  assert.equal(result.rows[0].priceEstimates, null);
});

test('sorts and deduplicates out-of-order OHLCV history before MACD evaluation', () => {
  const closes = [
    ...Array.from({ length: 20 }, () => 120),
    ...Array.from({ length: 22 }, (_, i) => 120 - i * 0.8),
    105,
    108,
    112,
    116,
  ];
  const ordered = buildDailySeries(closes, '2026-02-19', {
    volume: (i) => (i >= closes.length - 3 ? 40_000 : 10_000),
    closePos: 0.9,
  });
  // Shuffle and duplicate the last entry with a corrupted earlier price followed by valid price
  const shuffled = [...ordered].reverse();
  shuffled.push({ ...ordered[ordered.length - 1] });

  const orderedRes = scanMacdIndicator([makeCompany('ORD', ordered)], now);
  const shuffledRes = scanMacdIndicator([makeCompany('ORD', shuffled)], now);
  assert.equal(shuffledRes.rows[0].macd, orderedRes.rows[0].macd);
  assert.equal(shuffledRes.rows[0].histogram, orderedRes.rows[0].histogram);
  assert.equal(shuffledRes.rows[0].signal, orderedRes.rows[0].signal);
});

test('classifies GREEN when MACD rises 2+ sessions, histogram confirms, and >=2 supporting indicators pass', () => {
  // Decline creates oversold MACD, followed by sharp multi-day rebound with RSI rising in 50-68, close > EMA20, high volume & positive CMF
  const closes = [
    ...Array.from({ length: 20 }, () => 110),
    ...Array.from({ length: 18 }, (_, i) => 110 - i * 0.7),
    99,
    100.5,
    102.5,
    105,
    108,
    110.5,
  ];
  const candles = buildDailySeries(closes, '2026-02-19', {
    volume: (i) =>
      i === closes.length - 1
        ? 40_000
        : i === closes.length - 2
          ? 45_000
          : i >= closes.length - 3
            ? 35_000
            : 10_000,
    closePos: 0.92,
  });
  // Ensure latest candles close firmly green
  for (let i = closes.length - 4; i < closes.length; i++) {
    candles[i].open = Number((candles[i].close - 1.5).toFixed(2));
    candles[i].low = Number((candles[i].open - 0.3).toFixed(2));
    candles[i].high = Number((candles[i].close + 0.1).toFixed(2));
  }

  const result = scanMacdIndicator([makeCompany('BULL', candles)], now);
  const row = result.rows[0];

  assert.equal(row.signal, 'GREEN');
  assert.equal(row.macdDirection, 'RISING');
  assert.ok(row.volume !== null && row.volumeHigh10 !== null && row.volume < row.volumeHigh10);
  assert.ok(row.confirmations.length >= 2);
  assert.ok(row.priceEstimates && row.priceEstimates.kind === 'GREEN');
  assert.ok(row.priceEstimates.buyRangeLow <= row.priceEstimates.buyRangeHigh);
  assert.ok(row.priceEstimates.stopLoss < row.priceEstimates.buyRangeLow);
  assert.ok(row.priceEstimates.target > row.priceEstimates.buyRangeHigh);
  assert.equal(result.greenCount, 1);
});

test('classifies RED (exit/reduce only) when MACD falls 2+ sessions, histogram confirms, and >=2 indicators weaken', () => {
  const closes = [
    ...Array.from({ length: 20 }, () => 100),
    ...Array.from({ length: 18 }, (_, i) => 100 + i * 0.8),
    114,
    112,
    109.5,
    106.5,
    103.5,
    100.5,
  ];
  const candles = buildDailySeries(closes, '2026-02-19', {
    volume: (i) => (i >= closes.length - 3 ? 40_000 : 10_000),
    closePos: 0.08,
  });
  // Make recent sessions negative-close bars with closes near lows (negative CMF + selling volume)
  for (let i = closes.length - 4; i < closes.length; i++) {
    candles[i].open = Number((candles[i].close + 1.8).toFixed(2));
    candles[i].high = Number((candles[i].open + 0.3).toFixed(2));
    candles[i].low = Number((candles[i].close - 0.1).toFixed(2));
  }

  const result = scanMacdIndicator([makeCompany('BEAR', candles)], now);
  const row = result.rows[0];

  assert.equal(row.signal, 'RED');
  assert.equal(row.macdDirection, 'FALLING');
  assert.ok(row.confirmations.length >= 2);
  assert.ok(row.priceEstimates && row.priceEstimates.kind === 'RED');
  assert.ok(row.priceEstimates.exitReduceLow <= row.priceEstimates.exitReduceHigh);
  assert.ok(row.priceEstimates.invalidationLevel > row.priceEstimates.exitReduceHigh);
  assert.match(row.priceEstimates.note, /existing holdings only/i);
  assert.doesNotMatch(row.explanation, /short sell/i);
  assert.equal(result.redCount, 1);
});

test('classifies NEUTRAL — WAIT when MACD lacks 2 consecutive directional moves or <2 confirmations pass', () => {
  // Steady flat market: MACD is 0, no 2 consecutive moves, no confirmations
  const flatCandles = buildDailySeries(
    Array.from({ length: 50 }, () => 100),
    '2026-02-19',
  );
  // Single-day tick up at end (only 1 MACD increase, not 2)
  const singleTickCloses = [...Array.from({ length: 49 }, () => 100), 103];
  const singleTick = buildDailySeries(singleTickCloses, '2026-02-19', { volume: 30_000 });

  const result = scanMacdIndicator(
    [
      makeCompany('FLAT', flatCandles),
      makeCompany('ONE_TICK', singleTick),
    ],
    now,
  );

  assert.equal(result.verifiedCount, 2);
  assert.equal(result.greenCount, 0);
  assert.equal(result.redCount, 0);
  assert.equal(result.neutralCount, 2);
  assert.ok(result.rows.every((r) => r.signal === 'NEUTRAL — WAIT'));
  assert.ok(result.rows.every((r) => r.priceEstimates === null));
});

test('withholds price estimates when history is insufficient, flat (ATR 0), or lacking confirmation', () => {
  // 25 candles: enough for ATR/EMA20/RSI14/CMF20, insufficient for MACD(12,26,9)
  const shortRising = buildDailySeries(
    Array.from({ length: 25 }, (_, i) => 100 + i),
    '2026-02-19',
    { volume: 30_000 },
  );
  // Zero volume across prior 20 days makes CMF20 null and 20D volume avg 0; steady climb puts RSI > 68 so only EMA20 passes -> NEUTRAL — WAIT
  const noVolCloses = Array.from({ length: 45 }, (_, i) => 100 + i * 1.5);
  const zeroVol = buildDailySeries(noVolCloses, '2026-02-19', { volume: 0 });

  const result = scanMacdIndicator(
    [
      makeCompany('SHORT_25', shortRising),
      makeCompany('ZERO_VOL', zeroVol),
    ],
    now,
  );
  assert.equal(result.greenCount, 0);
  assert.equal(result.redCount, 0);
  assert.equal(result.rows[0].priceEstimates, null);
  assert.equal(result.rows[1].priceEstimates, null);
  const zeroVolRow = result.rows.find((r) => r.code === 'ZERO_VOL');
  assert.equal(zeroVolRow?.cmf20, null);
  assert.equal(zeroVolRow?.signal, 'NEUTRAL — WAIT');
});


test('includes completed same-day candle after DSE close, not before', () => {
  const candles = buildDailySeries(Array.from({length:50},(_,i)=>100+i*0.1),'2026-02-19');
  const last = {date:'2026-02-22',open:105,high:107,low:104,close:106,volume:50000};
  const company = makeCompany('CLOSED-DAY', [...candles,last]);
  assert.equal(scanMacdIndicator([company],new Date('2026-02-22T08:00:00Z')).rows[0].dataDate,'2026-02-19');
  assert.equal(scanMacdIndicator([company],new Date('2026-02-22T09:00:00Z')).rows[0].dataDate,'2026-02-22');
});
test('rejects benchmark source even when candles are unmarked', () => {
  const c = makeCompany('DEMO',buildDailySeries(Array(50).fill(100),'2026-02-19'));
  c.dataSource='SEED_BENCHMARK';
  assert.equal(scanMacdIndicator([c],now).rows[0].signal,'INSUFFICIENT VERIFIED DATA');
});
