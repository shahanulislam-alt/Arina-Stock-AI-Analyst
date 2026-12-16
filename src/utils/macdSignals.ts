/**
 * MACD buy/sell signal engine.
 *
 *   BUY  (green): MACD is about to start going UP
 *     - BUY_CROSS : MACD line crosses ABOVE its signal line
 *     - BUY_TURN  : histogram stops falling and starts rising while still below zero (early warning)
 *   SELL (red): MACD is about to start going DOWN
 *     - SELL_CROSS: MACD line crosses BELOW its signal line
 *     - SELL_TURN : histogram stops rising and starts falling while still above zero (early warning)
 *
 * Only REAL daily candles are used. Generated padding candles (`synthetic`) are ignored, because a
 * signal calculated from invented prices would be meaningless. If a stock has fewer than
 * MIN_REAL_CANDLES real sessions it simply gets no signal.
 *
 * Standard MACD(12, 26, 9) at full precision (no rounding), EMA seeded with the SMA.
 */
import { DseCompanyData, OHLCV } from '../types/dse.js';

export type MacdSide = 'BUY' | 'SELL';
export type MacdSignalType = 'BUY_CROSS' | 'BUY_TURN' | 'SELL_CROSS' | 'SELL_TURN';

export interface MacdSignal {
  code: string;
  name: string;
  sector: string;
  category: string;
  side: MacdSide;
  type: MacdSignalType;
  label: string;
  price: number;
  changePct: number;
  macd: number;
  signal: number;
  hist: number;
  prevHist: number;
  /** Date (YYYY-MM-DD) of the candle on which the signal formed. */
  signalDate: string;
  /** 0 = formed on the latest candle, 1 = one session ago, ... */
  ageSessions: number;
}

export const FAST = 12;
export const SLOW = 26;
export const SIGNAL = 9;
/** Slow EMA + signal EMA + a few points to compare: below this the MACD is not reliable. */
export const MIN_REAL_CANDLES = SLOW + SIGNAL + 2;

/** EMA seeded with the simple average of the first `period` values. */
export function ema(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = values.map(() => null);
  if (values.length < period || period < 1) return out;
  const k = 2 / (period + 1);
  let prev = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
  out[period - 1] = prev;
  for (let i = period; i < values.length; i++) {
    prev = values[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

export interface MacdSeries {
  macd: (number | null)[];
  signal: (number | null)[];
  hist: (number | null)[];
}

export function computeMacd(closes: number[], fast = FAST, slow = SLOW, signalPeriod = SIGNAL): MacdSeries {
  const fastEma = ema(closes, fast);
  const slowEma = ema(closes, slow);
  const macd: (number | null)[] = closes.map((_, i) =>
    fastEma[i] !== null && slowEma[i] !== null ? (fastEma[i] as number) - (slowEma[i] as number) : null,
  );
  const firstIdx = macd.findIndex((v) => v !== null);
  const signal: (number | null)[] = closes.map(() => null);
  if (firstIdx >= 0) {
    const compact = macd.slice(firstIdx) as number[];
    const sig = ema(compact, signalPeriod);
    sig.forEach((v, j) => {
      signal[firstIdx + j] = v;
    });
  }
  const hist = macd.map((m, i) => (m !== null && signal[i] !== null ? m - (signal[i] as number) : null));
  return { macd, signal, hist };
}

export function dhakaDate(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function isValidDailyCandle(candle: OHLCV): boolean {
  if (!candle || candle.synthetic) return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(candle.date)) return false;
  if (Number.isNaN(Date.parse(`${candle.date}T00:00:00Z`))) return false;
  if (![candle.open, candle.high, candle.low, candle.close, candle.volume].every(Number.isFinite)) {
    return false;
  }
  return (
    candle.open > 0 &&
    candle.high > 0 &&
    candle.low > 0 &&
    candle.close > 0 &&
    candle.volume >= 0 &&
    candle.high >= Math.max(candle.open, candle.close) &&
    candle.low <= Math.min(candle.open, candle.close) &&
    candle.high >= candle.low
  );
}

/**
 * First date (YYYY-MM-DD, Dhaka) that is NOT a completed session yet. Today is excluded until the 14:30 close
 * on a Sunday-Thursday session; from then on today's bar is complete and included.
 */
export function completedSessionCutoff(now: Date = new Date()): string {
  const today = dhakaDate(now);
  const dhaka = new Date(now.getTime() + 6 * 3600000);
  const afterClose = dhaka.getUTCDay() <= 4 && dhaka.getUTCHours() * 60 + dhaka.getUTCMinutes() >= 870;
  return afterClose ? new Date(Date.parse(today + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10) : today;
}

/** Real (non-generated), validated, deduplicated candles of a company, oldest first. */
export function realCandles(
  company: DseCompanyData,
  options: { excludeToday?: boolean; today?: string } = {},
): OHLCV[] {
  const cutoff = options.excludeToday ? options.today || dhakaDate() : null;
  const byDate = new Map<string, OHLCV>();
  for (const candle of company.ohlcvHistory || []) {
    if (!isValidDailyCandle(candle)) continue;
    if (cutoff && candle.date >= cutoff) continue;
    byDate.set(candle.date, candle);
  }
  return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
}

/** How many stocks have enough real history for MACD (used to explain an empty list in the UI). */
export function macdCoverage(companies: DseCompanyData[]): { ready: number; total: number; maxRealCandles: number } {
  let ready = 0;
  let maxReal = 0;
  for (const c of companies) {
    const n = realCandles(c).length;
    if (n >= MIN_REAL_CANDLES) ready++;
    if (n > maxReal) maxReal = n;
  }
  return { ready, total: companies.length, maxRealCandles: maxReal };
}

const LABELS: Record<MacdSignalType, string> = {
  BUY_CROSS: 'MACD crossed above signal: BUY',
  BUY_TURN: 'MACD turning up: early BUY',
  SELL_CROSS: 'MACD crossed below signal: SELL',
  SELL_TURN: 'MACD turning down: early SELL',
};

/**
 * Look for the most recent MACD event within the last `lookback` sessions.
 * Returns null when there is no event or not enough real history.
 */
export function detectMacdSignal(company: DseCompanyData, lookback = 3, now: Date = new Date()): MacdSignal | null {
  if (company.category === 'Z') return null; // junk / non-trading category
  // Same rule as the scanner: today's bar is only used after the 14:30 close, never while it is still trading.
  const candles = realCandles(company, { excludeToday: true, today: completedSessionCutoff(now) });
  if (candles.length < MIN_REAL_CANDLES) return null;

  const closes = candles.map((c) => c.close);
  const { macd, signal, hist } = computeMacd(closes);
  const n = closes.length;
  const price = closes[n - 1];
  // Ignore tiny wiggles: the histogram must move by at least 0.02% of the price.
  const eps = price * 0.0002;

  for (let age = 0; age < lookback; age++) {
    const i = n - 1 - age;
    if (i < 2) break;
    const m0 = macd[i], m1 = macd[i - 1];
    const s0 = signal[i], s1 = signal[i - 1];
    const h0 = hist[i], h1 = hist[i - 1], h2 = hist[i - 2];
    if (m0 === null || m1 === null || s0 === null || s1 === null || h0 === null || h1 === null || h2 === null) continue;

    let type: MacdSignalType | null = null;
    if (m1 <= s1 && m0 > s0) type = 'BUY_CROSS';
    else if (m1 >= s1 && m0 < s0) type = 'SELL_CROSS';
    else if (h0 < 0 && h1 <= h2 && h0 - h1 >= eps) type = 'BUY_TURN';
    else if (h0 > 0 && h1 >= h2 && h1 - h0 >= eps) type = 'SELL_TURN';
    if (!type) continue;

    return {
      code: company.tradingCode,
      name: company.companyName,
      sector: company.sector,
      category: company.category,
      side: type.startsWith('BUY') ? 'BUY' : 'SELL',
      type,
      label: LABELS[type],
      price: company.technicals?.currentPrice ?? price,
      changePct: company.technicals?.changePercent ?? 0,
      macd: m0,
      signal: s0,
      hist: h0,
      prevHist: h1,
      signalDate: candles[i].date,
      ageSessions: age,
    };
  }
  return null;
}

/** All current signals, strongest first (crosses before early turns, newest first, then by |histogram|). */
export function computeAllMacdSignals(companies: DseCompanyData[], lookback = 3, now: Date = new Date()): MacdSignal[] {
  const out: MacdSignal[] = [];
  for (const c of companies) {
    const s = detectMacdSignal(c, lookback, now);
    if (s) out.push(s);
  }
  const rank = (s: MacdSignal) => (s.type.endsWith('CROSS') ? 0 : 1);
  return out.sort(
    (a, b) => a.ageSessions - b.ageSessions || rank(a) - rank(b) || Math.abs(b.hist) - Math.abs(a.hist),
  );
}

/** Stable id used to avoid alerting twice for the same event. */
export const signalKey = (s: MacdSignal) => `${s.code}:${s.type}:${s.signalDate}`;
