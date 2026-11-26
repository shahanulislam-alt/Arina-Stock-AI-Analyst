/**
 * Types for DSE Next-Day OLHC (Open, Low, High, Close) AI Predictive System
 */

export interface PreviousDayOlhc {
  date: string;
  open: number;
  low: number;
  high: number;
  close: number;
  volume: number;
  turnoverMn: number;
  change: number;
  changePct: number;
  range: number;
  rangePct: number;
  closePositionInRange: number; // 0 (closed at low) to 1.0 (closed at high)
}

export interface NextDayPredictedOlhc {
  open: number;
  low: number;
  high: number;
  close: number;
  expectedChange: number;
  expectedChangePct: number;
  expectedRange: number;
  expectedRangePct: number;
}

export interface PivotPoints {
  pivot: number;
  r1: number;
  r2: number;
  r3: number;
  s1: number;
  s2: number;
  s3: number;
  camarillaH3: number;
  camarillaH4: number;
  camarillaL3: number;
  camarillaL4: number;
}

export type MarketBias =
  | 'STRONG_BULLISH'
  | 'BULLISH'
  | 'NEUTRAL'
  | 'BEARISH'
  | 'STRONG_BEARISH';

export type OpeningType = 'GAP_UP' | 'FLAT_OPEN' | 'GAP_DOWN';

export type IntradayStrategy =
  | 'BUY_THE_DIP'
  | 'BREAKOUT_BUY'
  | 'RANGE_TRADE'
  | 'SELL_ON_STRENGTH'
  | 'AVOID';

export interface CircuitLimits {
  upperLimit: number;
  lowerLimit: number;
  maxDailyChangePct: number;
}

export interface StockOlhcPrediction {
  tradingCode: string;
  companyName: string;
  sector: string;
  category: string;
  previousDay: PreviousDayOlhc;
  predictedNextDay: NextDayPredictedOlhc;
  pivots: PivotPoints;
  circuitLimits: CircuitLimits;
  bias: MarketBias;
  openingType: OpeningType;
  expectedOpeningGapPct: number;
  strategy: IntradayStrategy;
  confidenceScore: number; // 0 - 100%
  aiRationale: string;
  suggestedEntryZone: {
    min: number;
    max: number;
  };
  suggestedTarget: number;
  suggestedStopLoss: number;
  riskRewardRatio: number;
  relativeVolume: number;
  atr14: number;
  rsi14: number;
  ema9: number;
  ema21: number;
  // Dashboard & Audit Required Fields
  actualDate: string;
  actualClose: number;
  predictedDate: string;
  dataStatus: 'VALIDATED' | 'CORRECTED' | 'PROVISIONAL' | 'DATA_UNAVAILABLE';
}

export interface OlhcMarketSummary {
  totalAnalyzed: number;
  bullishCount: number;
  neutralCount: number;
  bearishCount: number;
  expectedGapUpCount: number;
  expectedFlatCount: number;
  expectedGapDownCount: number;
  avgExpectedVolatilityPct: number;
  topGapUpCandidates: StockOlhcPrediction[];
  topDipBuyCandidates: StockOlhcPrediction[];
  topRangePlays: StockOlhcPrediction[];
  lastSessionDate: string;
  nextSessionDate: string;
  lastSyncTimestampBst: string;
  totalStocksRetrieved: number;
  totalStocksValidated: number;
  missingStockRecords: number;
  dataSourceStatus: string;
  predictionTimestamp: string;
}

export interface OlhcAiDeepDiveResult {
  tradingCode: string;
  executiveSummary: string;
  openingGameplan: string;
  scenarioBullish: string;
  scenarioBearish: string;
  intradayLevels: {
    triggerPrice: number;
    optimumBuyPrice: number;
    primaryTargetPrice: number;
    stretchTargetPrice: number;
    strictStopLossPrice: number;
  };
  executionTactics: string[];
  disclaimer: string;
}
