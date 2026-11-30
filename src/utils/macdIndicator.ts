import type { DseCompanyData, OHLCV } from '../types/dse.js';
import { computeMacd, MIN_REAL_CANDLES } from './macdSignals.js';

export interface MacdIndicatorRow {
  code: string;
  name: string;
  close: number;
  macd: number;
  signal: number;
  histogram: number;
  volume: number;
  volumeHigh10: number;
  status: 'Confirmed Crossover' | 'Early Setup';
  breakoutConfirmed: boolean;
  dataDate: string;
}

export interface MacdIndicatorScan {
  rows: MacdIndicatorRow[];
  missing: number;
  stale: number;
  insufficient: number;
  total: number;
}

const MAX_DATA_AGE_DAYS = 7;

function dhakaDate(now: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now);
}

function includeTodayAfterDseClose(now: Date): boolean {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Dhaka', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now);
  const part = (type: string) => parts.find((item) => item.type === type)?.value;
  const weekday = part('weekday');
  const minutes = Number(part('hour')) * 60 + Number(part('minute'));
  const isDseTradingDay = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu'].includes(weekday || '');
  return isDseTradingDay && minutes >= 14 * 60 + 30;
}

function isValidDailyCandle(candle: OHLCV): boolean {
  return !candle.synthetic && /^\d{4}-\d{2}-\d{2}$/.test(candle.date) &&
    [candle.open, candle.high, candle.low, candle.close, candle.volume].every(Number.isFinite) &&
    candle.open > 0 && candle.high > 0 && candle.low > 0 && candle.close > 0 && candle.volume >= 0 &&
    candle.high >= Math.max(candle.open, candle.close) && candle.low <= Math.min(candle.open, candle.close) &&
    candle.high >= candle.low;
}

function completedDailyCandles(company: DseCompanyData, today: string, includeToday: boolean): OHLCV[] {
  const byDate = new Map<string, OHLCV>();
  for (const candle of company.ohlcvHistory || []) {
    // Before the DSE close, today's bar may still be changing. After 14:30 BST on trading days,
    // a verified real daily bar for today is complete and should be eligible for the scan.
    const isCompletedDate = candle.date < today || (includeToday && candle.date === today);
    if (isCompletedDate && isValidDailyCandle(candle)) byDate.set(candle.date, candle);
  }
  return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
}

/** Scan only verified, completed daily OHLCV bars; never substitute live quote fields or synthetic candles. */
export function scanMacdIndicator(
  companies: DseCompanyData[],
  now: Date = new Date(),
): MacdIndicatorScan {
  const today = dhakaDate(now);
  const includeToday = includeTodayAfterDseClose(now);
  const rows: MacdIndicatorRow[] = [];
  let missing = 0;
  let stale = 0;
  let insufficient = 0;

  for (const company of companies) {
    if (company.category === 'Z') continue;
    const candles = completedDailyCandles(company, today, includeToday);
    if (candles.length === 0) {
      missing++;
      continue;
    }

    const latest = candles[candles.length - 1];
    const ageDays = (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${latest.date}T00:00:00Z`)) / 86_400_000;
    if (ageDays > MAX_DATA_AGE_DAYS) {
      stale++;
      continue;
    }
    if (candles.length < MIN_REAL_CANDLES) {
      insufficient++;
      continue;
    }

    const index = candles.length - 1;
    const previous = candles[index - 1];
    const { macd, signal, hist } = computeMacd(candles.map((candle) => candle.close));
    const macdNow = macd[index];
    const macdPrev = macd[index - 1];
    const signalNow = signal[index];
    const signalPrev = signal[index - 1];
    const histNow = hist[index];
    const histPrev = hist[index - 1];
    const histPrev2 = hist[index - 2];

    if ([macdNow, macdPrev, signalNow, signalPrev, histNow, histPrev, histPrev2].some((value) => value === null)) {
      insufficient++;
      continue;
    }

    const risingMacd = (macdNow as number) > (macdPrev as number);
    const risingHistogramTwoSessions = (histNow as number) > (histPrev as number) && (histPrev as number) > (histPrev2 as number);
    const priorTen = candles.slice(index - 10, index);
    if (priorTen.length !== 10 || candles.length < 6) {
      insufficient++;
      continue;
    }
    const volumeHigh10 = Math.max(...priorTen.map((candle) => candle.volume));
    const volumeBreakout = latest.volume > volumeHigh10;
    const priceConfirmation = latest.close > previous.close && latest.close > latest.open;

    if (!risingMacd || !risingHistogramTwoSessions || !volumeBreakout || !priceConfirmation) continue;

    const crossedAboveSignal = (macdPrev as number) <= (signalPrev as number) && (macdNow as number) > (signalNow as number);
    const previousFive = candles.slice(index - 5, index);
    const breakoutConfirmed = previousFive.length === 5 && latest.close > Math.max(...previousFive.map((candle) => candle.high));

    rows.push({
      code: company.tradingCode,
      name: company.companyName,
      close: latest.close,
      macd: macdNow as number,
      signal: signalNow as number,
      histogram: histNow as number,
      volume: latest.volume,
      volumeHigh10,
      status: crossedAboveSignal ? 'Confirmed Crossover' : 'Early Setup',
      breakoutConfirmed,
      dataDate: latest.date,
    });
  }

  rows.sort((a, b) => Number(b.breakoutConfirmed) - Number(a.breakoutConfirmed) || b.volume / b.volumeHigh10 - a.volume / a.volumeHigh10 || a.code.localeCompare(b.code));
  return { rows, missing, stale, insufficient, total: companies.filter((company) => company.category !== 'Z').length };
}
