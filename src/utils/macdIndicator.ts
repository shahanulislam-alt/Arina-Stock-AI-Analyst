import type { DseCompanyData, OHLCV } from '../types/dse.js';
import {
  calculateATR,
  calculateCMF,
  calculateRSI,
  detectSupportResistance,
} from './indicators.js';
import {
  completedSessionCutoff,
  computeMacd,
  dhakaDate,
  ema,
  MIN_REAL_CANDLES,
  realCandles,
} from './macdSignals.js';

export type MacdSignalClassification =
  | 'GREEN'
  | 'RED'
  | 'NEUTRAL — WAIT'
  | 'INSUFFICIENT VERIFIED DATA';

export type MacdDataQuality = 'verified' | 'missing' | 'stale' | 'insufficient';
export type MacdTrendDirection = 'RISING' | 'FALLING' | 'MIXED';
export type HistogramDirection = 'INCREASING' | 'DECREASING' | 'MIXED';

export interface GreenPriceEstimate {
  kind: 'GREEN';
  buyRangeLow: number;
  buyRangeHigh: number;
  target: number;
  stopLoss: number;
  note: string;
}

export interface RedPriceEstimate {
  kind: 'RED';
  exitReduceLow: number;
  exitReduceHigh: number;
  invalidationLevel: number;
  note: string;
}

export type MacdPriceEstimate = GreenPriceEstimate | RedPriceEstimate;

export interface MacdIndicatorRow {
  run?: { direction: 'UP' | 'DOWN'; age: number; start: string; priceChange: number };
  turn?: 'UP' | 'DOWN';
  sma14?: number;
  dailyChange?: number;
  rsiChange?: number;
  histogramChange?: number;
  code: string;
  name: string;
  sector: string;
  category: string;
  signal: MacdSignalClassification;
  dataQuality: MacdDataQuality;
  dataDate: string | null;
  ageDays: number | null;
  candleCount: number;
  close: number | null;
  macd: number | null;
  macdSignal: number | null;
  histogram: number | null;
  macdDirection: MacdTrendDirection | null;
  histogramDirection: HistogramDirection | null;
  rsi14: number | null;
  ema20: number | null;
  ema50: number | null;
  volume: number | null;
  avgVolume20: number | null;
  volumeRatio: number | null;
  volumeHigh10: number | null;
  cmf20: number | null;
  atr14: number | null;
  confirmations: string[];
  crossedAboveSignal: boolean;
  crossedBelowSignal: boolean;
  priceEstimates: MacdPriceEstimate | null;
  explanation: string;
}

export interface MacdIndicatorScan {
  /** All companies in the scanned DSE universe, ordered GREEN -> RED -> NEUTRAL — WAIT -> INSUFFICIENT VERIFIED DATA. */
  rows: MacdIndicatorRow[];
  /** Only GREEN and RED verified setups. */
  qualifyingRows: MacdIndicatorRow[];
  greenCount: number;
  redCount: number;
  neutralCount: number;
  verifiedCount: number;
  missing: number;
  stale: number;
  insufficient: number;
  total: number;
  latestSessionDate: string | null;
}

export const MAX_DATA_AGE_DAYS = 7;

function diffDays(laterYmd: string, earlierYmd: string): number {
  return (Date.parse(`${laterYmd}T00:00:00Z`) - Date.parse(`${earlierYmd}T00:00:00Z`)) / 86_400_000;
}

function buildInsufficientRow(
  company: DseCompanyData,
  dataQuality: Exclude<MacdDataQuality, 'verified'>,
  candles: OHLCV[],
  today: string,
  reason: string,
): MacdIndicatorRow {
  const latest = candles[candles.length - 1] ?? null;
  const ageDays = latest ? diffDays(today, latest.date) : null;
  return {
    code: company.tradingCode,
    name: company.companyName,
    sector: company.sector,
    category: company.category,
    signal: 'INSUFFICIENT VERIFIED DATA',
    dataQuality,
    dataDate: latest ? latest.date : null,
    ageDays,
    candleCount: candles.length,
    close: latest ? latest.close : null,
    macd: null,
    macdSignal: null,
    histogram: null,
    macdDirection: null,
    histogramDirection: null,
    rsi14: null,
    ema20: null,
    ema50: null,
    volume: latest ? latest.volume : null,
    avgVolume20: null,
    volumeRatio: null,
    volumeHigh10: null,
    cmf20: null,
    atr14: null,
    confirmations: [],
    crossedAboveSignal: false,
    crossedBelowSignal: false,
    priceEstimates: null,
    explanation: reason,
  };
}

function buildGreenEstimate(
  close: number,
  atr: number,
  support1: number,
  resistance1: number,
  resistance2: number,
): GreenPriceEstimate {
  const buyRangeLow = Number(
    Math.max(0.1, Math.min(close * 0.995, Math.max(support1, close - 0.5 * atr))).toFixed(2),
  );
  const buyRangeHigh = Number((close + 0.25 * atr).toFixed(2));
  const stopLoss = Number(
    Math.max(0.1, Math.min(support1 - 0.5 * atr, close - 1.5 * atr, buyRangeLow - 0.25 * atr)).toFixed(2),
  );
  const rawTarget = resistance1 > buyRangeHigh ? resistance1 : Math.max(resistance2, close + 2.0 * atr);
  const target = Number(Math.max(rawTarget, buyRangeHigh + atr).toFixed(2));

  return {
    kind: 'GREEN',
    buyRangeLow,
    buyRangeHigh,
    target,
    stopLoss,
    note: 'Estimated levels only (not guaranteed). Derived from ATR(14), EMA(20), and recent DSE support/resistance.',
  };
}

function buildRedEstimate(
  close: number,
  atr: number,
  ema20: number | null,
  resistance1: number,
): RedPriceEstimate {
  const exitReduceLow = Number(Math.max(0.1, close - 0.5 * atr).toFixed(2));
  const emaCap = ema20 !== null ? Math.min(ema20, close + 0.5 * atr) : close + 0.5 * atr;
  const exitReduceHigh = Number(Math.max(close, emaCap).toFixed(2));
  const invalidationLevel = Number(
    Math.max(resistance1, (ema20 ?? close) + 0.75 * atr, close + atr).toFixed(2),
  );

  return {
    kind: 'RED',
    exitReduceLow,
    exitReduceHigh,
    invalidationLevel,
    note: 'Estimated exit/reduce range for existing holdings only — not a short-selling recommendation or guaranteed outcome.',
  };
}

/**
 * Scan all companies in the verified DSE universe using completed daily OHLCV sessions only.
 * Excludes synthetic candles and today's potentially incomplete bar; deduplicates and sorts oldest-first.
 */
export function scanMacdIndicator(
  companies: DseCompanyData[],
  now: Date = new Date(),
): MacdIndicatorScan {
  const today = dhakaDate(now);
  // Preserve main's after-close behavior; never accept future bars.
  const cutoff = completedSessionCutoff(now);
  const rows: MacdIndicatorRow[] = [];
  let missing = 0;
  let stale = 0;
  let insufficient = 0;
  let verifiedCount = 0;
  let greenCount = 0;
  let redCount = 0;
  let neutralCount = 0;
  let latestSessionDate: string | null = null;

  const dates = new Set<string>();
  const histories = companies.map(company => {
    const candles = company.dataSource === 'SEED_BENCHMARK' ? [] : realCandles(company, { excludeToday: true, today: cutoff });
    for (const bar of candles) dates.add(bar.date);
    return {company, candles};
  });
  const calendar = new Map([...dates].sort().map((date,i) => [date,i]));
  for (const {company, candles} of histories) {
    const rawHistory = company.ohlcvHistory || [];

    if (candles.length === 0) {
      missing++;
      const hadOnlySyntheticOrToday = rawHistory.length > 0;
      const reason = hadOnlySyntheticOrToday
        ? 'No completed real daily DSE candles available (only synthetic or incomplete current-session data present).'
        : 'Verified daily OHLCV history is missing.';
      rows.push(buildInsufficientRow(company, 'missing', candles, today, reason));
      continue;
    }

    const latest = candles[candles.length - 1];
    const ageDays = diffDays(today, latest.date);

    if (candles.length < MIN_REAL_CANDLES) {
      insufficient++;
      rows.push(
        buildInsufficientRow(
          company,
          'insufficient',
          candles,
          today,
          `Insufficient completed daily history (${candles.length}/${MIN_REAL_CANDLES} verified sessions required for MACD 12,26,9).`,
        ),
      );
      continue;
    }

    if (ageDays > MAX_DATA_AGE_DAYS) {
      stale++;
      rows.push(
        buildInsufficientRow(
          company,
          'stale',
          candles,
          today,
          `Verified OHLCV data is stale (latest completed session ${latest.date} is ${Math.floor(ageDays)} days old; max ${MAX_DATA_AGE_DAYS} days).`,
        ),
      );
      continue;
    }

    if (!latestSessionDate || latest.date > latestSessionDate) {
      latestSessionDate = latest.date;
    }

    const index = candles.length - 1;
    const previous = candles[index - 1];
    const closes = candles.map((c) => c.close);

    const { macd, signal, hist } = computeMacd(closes);
    const macdNow = macd[index];
    const macdPrev = macd[index - 1];
    const macdPrev2 = macd[index - 2];
    const signalNow = signal[index];
    const signalPrev = signal[index - 1];
    const histNow = hist[index];
    const histPrev = hist[index - 1];
    const histPrev2 = hist[index - 2];

    if (
      macdNow === null ||
      macdPrev === null ||
      macdPrev2 === null ||
      signalNow === null ||
      signalPrev === null ||
      histNow === null ||
      histPrev === null ||
      histPrev2 === null
    ) {
      insufficient++;
      rows.push(
        buildInsufficientRow(
          company,
          'insufficient',
          candles,
          today,
          'Insufficient completed sessions to compute 2-session MACD(12,26,9) and histogram trend.',
        ),
      );
      continue;
    }

    const ema20Series = ema(closes, 20);
    const ema50Series = ema(closes, 50);
    const rsiSeries = calculateRSI(closes, 14);
    const atrSeries = calculateATR(candles, 14);
    const cmfSeries = calculateCMF(candles, 20);
    const sr = detectSupportResistance(candles, 40);

    const ema20Now = ema20Series[index];
    const ema20Prev = ema20Series[index - 1];
    const ema50Now = ema50Series[index];
    const rsiNow = rsiSeries[index];
    const rsiPrev = rsiSeries[index - 1];
    const atrNow = atrSeries[index];
    const cmfNow = cmfSeries[index];
    const cmfPrev = cmfSeries[index - 1];
    const cmfPrev2 = cmfSeries[index - 2];

    const prior20 = candles.slice(index - 20, index);
    const avgVolume20 =
      prior20.length === 20
        ? prior20.reduce((sum, bar) => sum + bar.volume, 0) / 20
        : null;
    const volumeRatio =
      avgVolume20 !== null && avgVolume20 > 0 ? latest.volume / avgVolume20 : null;

    // MACD direction: strictly 2 consecutive increases for GREEN, 2 consecutive decreases for RED
    // Date the first higher/lower close of the MACD line, independent of signal crossings.
    const sign = Math.sign(macdNow - macdPrev);
    let first = index;
    let run: MacdIndicatorRow['run'];
    while (sign && first >= 2) {
      const previous = macd[first - 1], before = macd[first - 2];
      if (previous == null || before == null) break;
      if ((previous - before) * sign <= 0) {
        // Don't infer an onset across a missing trading session or EMA warm-up.
        if (calendar.get(latest.date)! - calendar.get(candles[first - 2].date)! === index - first + 2) {
          run = { direction: sign > 0 ? 'UP' : 'DOWN', age: index - first,
            start: candles[first].date, priceChange: 100 * (latest.close / closes[first] - 1) };
        }
        break;
      }
      first--;
    }
    const macdRising2 = macdNow > macdPrev && macdPrev > macdPrev2;
    const macdFalling2 = macdNow < macdPrev && macdPrev < macdPrev2;
    const macdDirection: MacdTrendDirection = macdRising2
      ? 'RISING'
      : macdFalling2
        ? 'FALLING'
        : 'MIXED';

    // Histogram direction: increasing = latest strictly greater than both prior sessions
    const histIncreasing = histNow > histPrev && histNow > histPrev2;
    const histDecreasing = histNow < histPrev && histNow < histPrev2;
    const histogramDirection: HistogramDirection = histIncreasing
      ? 'INCREASING'
      : histDecreasing
        ? 'DECREASING'
        : 'MIXED';

    const greenHistConfirmed = histNow > 0 || histIncreasing;
    const redHistConfirmed = histNow < 0 || histDecreasing;

    // Supporting indicators (4 available; >= 2 required)
    const greenConfirmations: string[] = [];
    if (rsiNow !== null && rsiPrev !== null && rsiNow >= 50 && rsiNow <= 68 && rsiNow > rsiPrev) {
      greenConfirmations.push(`RSI(14) ${rsiNow.toFixed(1)} rising in 50–68`);
    }
    if (
      ema20Now !== null &&
      (latest.close > ema20Now ||
        (latest.close >= ema20Now && ema20Prev !== null && previous.close < ema20Prev))
    ) {
      greenConfirmations.push(
        ema20Prev !== null && previous.close < ema20Prev
          ? 'Close reclaiming EMA20'
          : 'Close above EMA20',
      );
    }
    if (avgVolume20 !== null && avgVolume20 > 0 && latest.volume > avgVolume20) {
      greenConfirmations.push(`Volume ${(latest.volume / avgVolume20).toFixed(2)}x 20D avg`);
    }
    if (
      cmfNow !== null &&
      (cmfNow > 0 || (cmfPrev !== null && cmfPrev2 !== null && cmfNow > cmfPrev && cmfPrev > cmfPrev2))
    ) {
      greenConfirmations.push(
        cmfNow > 0 ? `CMF(20) positive (${cmfNow.toFixed(3)})` : `CMF(20) improving (${cmfNow.toFixed(3)})`,
      );
    }

    const redConfirmations: string[] = [];
    if (rsiNow !== null && rsiPrev !== null && rsiNow < 50 && rsiNow < rsiPrev) {
      redConfirmations.push(`RSI(14) ${rsiNow.toFixed(1)} falling below 50`);
    }
    if (
      ema20Now !== null &&
      (latest.close < ema20Now ||
        (latest.close <= ema20Now && ema20Prev !== null && previous.close > ema20Prev))
    ) {
      redConfirmations.push(
        ema20Prev !== null && previous.close > ema20Prev
          ? 'Close losing EMA20'
          : 'Close below EMA20',
      );
    }
    const isNegativeSession = latest.close < latest.open || latest.close < previous.close;
    if (avgVolume20 !== null && avgVolume20 > 0 && isNegativeSession && latest.volume > avgVolume20) {
      redConfirmations.push(`Selling volume ${(latest.volume / avgVolume20).toFixed(2)}x 20D avg`);
    }
    if (
      cmfNow !== null &&
      (cmfNow < 0 || (cmfPrev !== null && cmfPrev2 !== null && cmfNow < cmfPrev && cmfPrev < cmfPrev2))
    ) {
      redConfirmations.push(
        cmfNow < 0 ? `CMF(20) negative (${cmfNow.toFixed(3)})` : `CMF(20) weakening (${cmfNow.toFixed(3)})`,
      );
    }

    const volumeHigh10 = Math.max(...candles.slice(index - 10, index).map(b => b.volume));
    const volumeBreakout = volumeHigh10 > 0 && latest.volume > volumeHigh10;
    if (volumeBreakout) greenConfirmations.push('Volume above prior 10-session high');
    const greenRuleMet = macdRising2 && greenHistConfirmed && volumeBreakout && greenConfirmations.filter(c => c !== 'Volume above prior 10-session high').length >= 2;
    const redRuleMet = macdFalling2 && redHistConfirmed && redConfirmations.length >= 2;

    const hasValidEstimateInputs =
      atrNow !== null &&
      Number.isFinite(atrNow) &&
      atrNow > 0 &&
      Number.isFinite(sr.support1) &&
      Number.isFinite(sr.resistance1) &&
      sr.support1 > 0 &&
      sr.resistance1 > 0;

    let signalLabel: MacdSignalClassification = 'NEUTRAL — WAIT';
    let confirmations: string[] = [];
    let priceEstimates: MacdPriceEstimate | null = null;
    let explanation = '';

    if (greenRuleMet && !redRuleMet) {
      if (!hasValidEstimateInputs) {
        insufficient++;
        rows.push(
          buildInsufficientRow(
            company,
            'insufficient',
            candles,
            today,
            'Insufficient verified ATR(14) or support/resistance structure to validate levels.',
          ),
        );
        continue;
      }
      signalLabel = 'GREEN';
      confirmations = greenConfirmations;
      priceEstimates = buildGreenEstimate(latest.close, atrNow as number, sr.support1, sr.resistance1, sr.resistance2);
      explanation = `Bullish watch: MACD rose for 2+ sessions, histogram ${histNow > 0 ? 'positive' : 'increasing'}, confirmed by ${confirmations.join(' + ')}.`;
      greenCount++;
      verifiedCount++;
    } else if (redRuleMet && !greenRuleMet) {
      if (!hasValidEstimateInputs) {
        insufficient++;
        rows.push(
          buildInsufficientRow(
            company,
            'insufficient',
            candles,
            today,
            'Insufficient verified ATR(14) or support/resistance structure to validate exit/reduce levels.',
          ),
        );
        continue;
      }
      signalLabel = 'RED';
      confirmations = redConfirmations;
      priceEstimates = buildRedEstimate(latest.close, atrNow as number, ema20Now, sr.resistance1);
      explanation = `Bearish watch (existing holdings exit/reduce only): MACD fell for 2+ sessions, histogram ${histNow < 0 ? 'negative' : 'decreasing'}, confirmed by ${confirmations.join(' + ')}.`;
      redCount++;
      verifiedCount++;
    } else {
      verifiedCount++;
      neutralCount++;
      const reasons: string[] = [];
      if (!macdRising2 && !macdFalling2) {
        reasons.push('MACD lacks 2 consecutive directional moves');
      } else if (macdRising2 && !greenHistConfirmed) {
        reasons.push('MACD rising but histogram is neither positive nor increasing');
      } else if (macdFalling2 && !redHistConfirmed) {
        reasons.push('MACD falling but histogram is neither negative nor decreasing');
      } else if (macdRising2 && !volumeBreakout) {
        reasons.push('Volume has not exceeded the prior 10-session high');
      } else {
        const count = macdRising2 ? greenConfirmations.length : redConfirmations.length;
        reasons.push(`only ${count}/4 supporting indicator${count === 1 ? '' : 's'} confirmed (need 2+)`);
      }
      confirmations = macdRising2 ? greenConfirmations : macdFalling2 ? redConfirmations : [];
      explanation = `Wait: ${reasons.join('; ')}.`;
    }

    rows.push({
      code: company.tradingCode,
      name: company.companyName,
      sector: company.sector,
      category: company.category,
      signal: signalLabel,
      dataQuality: 'verified',
      run,
      turn: macdNow > macdPrev && macdPrev <= macdPrev2 ? 'UP'
        : macdNow < macdPrev && macdPrev >= macdPrev2 ? 'DOWN' : undefined,
      sma14: closes.slice(-14).reduce((sum,price) => sum + price, 0) / 14,
      dailyChange: (latest.close / closes[index - 1] - 1) * 100,
      rsiChange: rsiNow != null && rsiPrev != null ? rsiNow - rsiPrev : undefined,
      histogramChange: histNow - histPrev,
      dataDate: latest.date,
      ageDays,
      candleCount: candles.length,
      close: latest.close,
      macd: macdNow,
      macdSignal: signalNow,
      histogram: histNow,
      macdDirection,
      histogramDirection,
      rsi14: rsiNow,
      ema20: ema20Now,
      ema50: ema50Now,
      volume: latest.volume,
      avgVolume20,
      volumeRatio,
      volumeHigh10,
      cmf20: cmfNow,
      atr14: atrNow,
      confirmations,
      crossedAboveSignal: macdPrev <= signalPrev && macdNow > signalNow,
      crossedBelowSignal: macdPrev >= signalPrev && macdNow < signalNow,
      priceEstimates,
      explanation,
    });
  }

  const rank: Record<MacdSignalClassification, number> = {
    GREEN: 0,
    RED: 1,
    'NEUTRAL — WAIT': 2,
    'INSUFFICIENT VERIFIED DATA': 3,
  };

  rows.sort(
    (a, b) =>
      rank[a.signal] - rank[b.signal] ||
      b.confirmations.length - a.confirmations.length ||
      (b.volumeRatio ?? 0) - (a.volumeRatio ?? 0) ||
      a.code.localeCompare(b.code),
  );

  const qualifyingRows = rows.filter((r) => r.signal === 'GREEN' || r.signal === 'RED');

  return {
    rows,
    qualifyingRows,
    greenCount,
    redCount,
    neutralCount,
    verifiedCount,
    missing,
    stale,
    insufficient,
    total: companies.length,
    latestSessionDate,
  };
}
