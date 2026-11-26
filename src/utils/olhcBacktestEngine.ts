import { DseCompanyData, OHLCV } from '../types/dse.js';
import { predictNextDayOlhc } from './olhcPredictorEngine.js';

export interface OlhcMetricDetail {
  mae: number;   // Mean Absolute Error (BDT)
  rmse: number;  // Root Mean Square Error (BDT)
  mape: number;  // Mean Absolute Percentage Error (%)
}

export interface StockBacktestResult {
  tradingCode: string;
  companyName: string;
  category: string;
  sessionsTested: number;
  openMetrics: OlhcMetricDetail;
  lowMetrics: OlhcMetricDetail;
  highMetrics: OlhcMetricDetail;
  closeMetrics: OlhcMetricDetail;
  overallMape: number;
  // Baseline comparison (Naive Previous-Close Model)
  baselineMape: number;
  aiImprovementPct: number;
  rangeAccuracyScore: number; // % of time predicted Low <= actual Low and actual High <= predicted High
  directionAccuracyPct: number; // % of time predicted direction (+/-) matched actual close change
}

export interface UniverseOlhcBacktestSummary {
  totalStocksEvaluated: number;
  totalPredictionsTested: number;
  testPeriodSessions: number;
  startDate: string;
  endDate: string;
  overallOpenMetrics: OlhcMetricDetail;
  overallLowMetrics: OlhcMetricDetail;
  overallHighMetrics: OlhcMetricDetail;
  overallCloseMetrics: OlhcMetricDetail;
  overallMape: number;
  baselineMape: number;
  aiErrorReductionPct: number;
  averageDirectionalHitRate: number;
  keyStockHighlights: StockBacktestResult[];
  stockResults: StockBacktestResult[];
}

/**
 * Runs chronological out-of-sample backtesting of the Next-Day OLHC Engine.
 * At each time step T in the historical candle sequence:
 * - Train/Input: candles up to index T-1 (Strictly no look-ahead bias)
 * - Predict: Next day T (Open, Low, High, Close)
 * - Actual: Day T actual (Open, Low, High, Close)
 * - Compare: AI prediction vs Actual vs Naive Previous-Close Baseline
 */
export function runOlhcChronologicalBacktest(
  companies: DseCompanyData[],
  testWindowSessions = 15
): UniverseOlhcBacktestSummary {
  const stockResults: StockBacktestResult[] = [];

  let aggregateOpenErrors: { diff: number; diffSq: number; pctErr: number }[] = [];
  let aggregateLowErrors: { diff: number; diffSq: number; pctErr: number }[] = [];
  let aggregateHighErrors: { diff: number; diffSq: number; pctErr: number }[] = [];
  let aggregateCloseErrors: { diff: number; diffSq: number; pctErr: number }[] = [];
  let aggregateBaselineErrors: number[] = [];
  let aggregateDirectionHits = 0;
  let totalComparisons = 0;

  let earliestTestedDate = '9999-99-99';
  let latestTestedDate = '0000-00-00';

  for (const company of companies) {
    const candles = company.ohlcvHistory || [];
    if (candles.length < 25) continue; // Require minimum history for indicators

    const startIndex = Math.max(20, candles.length - testWindowSessions);
    let stockOpenDiff = 0, stockOpenDiffSq = 0, stockOpenPct = 0;
    let stockLowDiff = 0, stockLowDiffSq = 0, stockLowPct = 0;
    let stockHighDiff = 0, stockHighDiffSq = 0, stockHighPct = 0;
    let stockCloseDiff = 0, stockCloseDiffSq = 0, stockClosePct = 0;
    let stockBaselinePct = 0;
    let directionHits = 0;
    let rangeHits = 0;
    let count = 0;

    for (let t = startIndex; t < candles.length; t++) {
      const trainingHistory = candles.slice(0, t);
      const actualDay = candles[t];
      const prevDay = candles[t - 1];
      if (!actualDay || !prevDay) continue;

      if (actualDay.date < earliestTestedDate) earliestTestedDate = actualDay.date;
      if (actualDay.date > latestTestedDate) latestTestedDate = actualDay.date;

      // Construct isolated mock company state using strictly past history up to T-1
      const mockCompany: DseCompanyData = {
        ...company,
        ohlcvHistory: trainingHistory,
        technicals: {
          ...company.technicals,
          currentPrice: prevDay.close,
          prevClose: trainingHistory.length > 1 ? trainingHistory[trainingHistory.length - 2].close : prevDay.close,
        },
      };

      // Generate out-of-sample prediction
      const prediction = predictNextDayOlhc(mockCompany);
      const pred = prediction.predictedNextDay;

      // Calculate errors for Open, Low, High, Close
      const openErr = Math.abs(pred.open - actualDay.open);
      const openErrSq = Math.pow(pred.open - actualDay.open, 2);
      const openPct = actualDay.open > 0 ? (openErr / actualDay.open) * 100 : 0;

      const lowErr = Math.abs(pred.low - actualDay.low);
      const lowErrSq = Math.pow(pred.low - actualDay.low, 2);
      const lowPct = actualDay.low > 0 ? (lowErr / actualDay.low) * 100 : 0;

      const highErr = Math.abs(pred.high - actualDay.high);
      const highErrSq = Math.pow(pred.high - actualDay.high, 2);
      const highPct = actualDay.high > 0 ? (highErr / actualDay.high) * 100 : 0;

      const closeErr = Math.abs(pred.close - actualDay.close);
      const closeErrSq = Math.pow(pred.close - actualDay.close, 2);
      const closePct = actualDay.close > 0 ? (closeErr / actualDay.close) * 100 : 0;

      // Naive Baseline: Predict tomorrow's price is simply yesterday's close
      const baselineCloseErr = Math.abs(prevDay.close - actualDay.close);
      const baselinePct = actualDay.close > 0 ? (baselineCloseErr / actualDay.close) * 100 : 0;

      // Directional accuracy
      const actualDirection = actualDay.close >= prevDay.close;
      const predictedDirection = pred.close >= prevDay.close;
      if (actualDirection === predictedDirection) {
        directionHits++;
        aggregateDirectionHits++;
      }

      // Range coverage (Low within 1% and High within 1%)
      if (pred.low <= actualDay.low * 1.01 && pred.high >= actualDay.high * 0.99) {
        rangeHits++;
      }

      stockOpenDiff += openErr;
      stockOpenDiffSq += openErrSq;
      stockOpenPct += openPct;

      stockLowDiff += lowErr;
      stockLowDiffSq += lowErrSq;
      stockLowPct += lowPct;

      stockHighDiff += highErr;
      stockHighDiffSq += highErrSq;
      stockHighPct += highPct;

      stockCloseDiff += closeErr;
      stockCloseDiffSq += closeErrSq;
      stockClosePct += closePct;

      stockBaselinePct += baselinePct;

      aggregateOpenErrors.push({ diff: openErr, diffSq: openErrSq, pctErr: openPct });
      aggregateLowErrors.push({ diff: lowErr, diffSq: lowErrSq, pctErr: lowPct });
      aggregateHighErrors.push({ diff: highErr, diffSq: highErrSq, pctErr: highPct });
      aggregateCloseErrors.push({ diff: closeErr, diffSq: closeErrSq, pctErr: closePct });
      aggregateBaselineErrors.push(baselinePct);

      count++;
      totalComparisons++;
    }

    if (count > 0) {
      const openMetrics: OlhcMetricDetail = {
        mae: Number((stockOpenDiff / count).toFixed(2)),
        rmse: Number(Math.sqrt(stockOpenDiffSq / count).toFixed(2)),
        mape: Number((stockOpenPct / count).toFixed(2)),
      };
      const lowMetrics: OlhcMetricDetail = {
        mae: Number((stockLowDiff / count).toFixed(2)),
        rmse: Number(Math.sqrt(stockLowDiffSq / count).toFixed(2)),
        mape: Number((stockLowPct / count).toFixed(2)),
      };
      const highMetrics: OlhcMetricDetail = {
        mae: Number((stockHighDiff / count).toFixed(2)),
        rmse: Number(Math.sqrt(stockHighDiffSq / count).toFixed(2)),
        mape: Number((stockHighPct / count).toFixed(2)),
      };
      const closeMetrics: OlhcMetricDetail = {
        mae: Number((stockCloseDiff / count).toFixed(2)),
        rmse: Number(Math.sqrt(stockCloseDiffSq / count).toFixed(2)),
        mape: Number((stockClosePct / count).toFixed(2)),
      };

      const overallMape = Number(
        ((openMetrics.mape + lowMetrics.mape + highMetrics.mape + closeMetrics.mape) / 4).toFixed(2)
      );
      const baselineMape = Number((stockBaselinePct / count).toFixed(2));
      const aiImprovementPct = baselineMape > 0
        ? Number((((baselineMape - closeMetrics.mape) / baselineMape) * 100).toFixed(1))
        : 0;

      stockResults.push({
        tradingCode: company.tradingCode,
        companyName: company.companyName,
        category: company.category,
        sessionsTested: count,
        openMetrics,
        lowMetrics,
        highMetrics,
        closeMetrics,
        overallMape,
        baselineMape,
        aiImprovementPct,
        rangeAccuracyScore: Number(((rangeHits / count) * 100).toFixed(1)),
        directionAccuracyPct: Number(((directionHits / count) * 100).toFixed(1)),
      });
    }
  }

  // Aggregate universe metrics
  const computeAgg = (arr: { diff: number; diffSq: number; pctErr: number }[]): OlhcMetricDetail => {
    if (arr.length === 0) return { mae: 0, rmse: 0, mape: 0 };
    const mae = arr.reduce((s, x) => s + x.diff, 0) / arr.length;
    const rmse = Math.sqrt(arr.reduce((s, x) => s + x.diffSq, 0) / arr.length);
    const mape = arr.reduce((s, x) => s + x.pctErr, 0) / arr.length;
    return {
      mae: Number(mae.toFixed(2)),
      rmse: Number(rmse.toFixed(2)),
      mape: Number(mape.toFixed(2)),
    };
  };

  const overallOpenMetrics = computeAgg(aggregateOpenErrors);
  const overallLowMetrics = computeAgg(aggregateLowErrors);
  const overallHighMetrics = computeAgg(aggregateHighErrors);
  const overallCloseMetrics = computeAgg(aggregateCloseErrors);

  const overallMape = Number(
    ((overallOpenMetrics.mape + overallLowMetrics.mape + overallHighMetrics.mape + overallCloseMetrics.mape) / 4).toFixed(2)
  );
  const baselineMape = aggregateBaselineErrors.length > 0
    ? Number((aggregateBaselineErrors.reduce((a, b) => a + b, 0) / aggregateBaselineErrors.length).toFixed(2))
    : 0;
  const aiErrorReductionPct = baselineMape > 0
    ? Number((((baselineMape - overallCloseMetrics.mape) / baselineMape) * 100).toFixed(1))
    : 0;
  const averageDirectionalHitRate = totalComparisons > 0
    ? Number(((aggregateDirectionHits / totalComparisons) * 100).toFixed(1))
    : 0;

  // Key stock highlights specifically requested: ORIONINFU, EXIMBANK, ABB1STMF, IFIC1STMF
  const priorityCodes = new Set(['ORIONINFU', 'EXIMBANK', 'ABB1STMF', 'IFIC1STMF']);
  const keyStockHighlights = stockResults.filter((s) => priorityCodes.has(s.tradingCode));

  return {
    totalStocksEvaluated: stockResults.length,
    totalPredictionsTested: totalComparisons,
    testPeriodSessions: testWindowSessions,
    startDate: earliestTestedDate,
    endDate: latestTestedDate,
    overallOpenMetrics,
    overallLowMetrics,
    overallHighMetrics,
    overallCloseMetrics,
    overallMape,
    baselineMape,
    aiErrorReductionPct,
    averageDirectionalHitRate,
    keyStockHighlights,
    stockResults,
  };
}
