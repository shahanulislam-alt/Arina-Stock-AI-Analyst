import { DseCategory, DseSector, OHLCV, DseCompanyData, MarketOverviewData } from './dse.js';

export type BullishConfirmationType =
  | 'FRESH_CROSSOVER'       // MACD bullish crossover and RSI crosses above 50 on same session
  | 'CONFIRMED_SETUP'       // MACD bullish crossover within previous 3 sessions and RSI > 50
  | 'BULLISH_CONTINUATION'  // MACD > Signal, RSI > 50, price respects EMA support
  | 'EARLY_MOMENTUM'        // MACD histogram turns positive, RSI approaches/crosses 50
  | 'NO_BULLISH_SIGNAL';

export type FalseBreakoutClassification =
  | 'CONFIRMED_BREAKOUT'       // Closes above resistance with sufficient volume and sustained confirmation
  | 'EARLY_BREAKOUT'           // Closes above resistance but requires further confirmation
  | 'POTENTIAL_FALSE_BREAKOUT' // One or more significant warning conditions present
  | 'FAILED_BREAKOUT'          // Returns below resistance; setup invalidated
  | 'NO_CONFIRMATION';         // Insufficient data or unclear price action

export type FalseBreakoutRiskTier = 'LOW' | 'MODERATE' | 'ELEVATED' | 'HIGH';

export interface FalseBreakoutScoreBreakdown {
  weakVolumeScore: number;          // 0–15 pts: breakout with volume < 10-day avg or low RVOL
  resistanceRejectionScore: number;  // 0–15 pts: closed below resistance or upper candle rejection
  rsiFailureScore: number;           // 0–10 pts: RSI failed to cross/hold 50 or bearish divergence
  macdWeaknessScore: number;         // 0–10 pts: MACD histogram contracting or negative
  obvDivergenceScore: number;        // 0–10 pts: Price rising while OBV falls
  upperWickPressureScore: number;    // 0–10 pts: Upper wick > 40% of candle body
  dsexWeaknessScore: number;         // 0–10 pts: DSEX in downtrend or severe market declines
  sectorWeaknessScore: number;       // 0–5 pts: Sector lagging broader market
  liquidityCircuitRiskScore: number; // 0–10 pts: Near upper circuit or low daily trades
  repeatedFailureScore: number;      // 0–5 pts: Stock repeatedly failed at this resistance
  totalRiskScore: number;            // 0–100 scale
  riskTier: FalseBreakoutRiskTier;
  warningFlags: string[];
  bullTrapDetected: boolean;
}

export interface HistoricalPatternOccurrence {
  date: string;
  entryPrice: number;
  return1d: number;
  return3d: number;
  return5d: number;
  return7d: number;
  return10d: number;
  return15d: number;
  return20d: number;
  maxFavorableExcursionPct: number; // Maximum upside reached
  maxAdverseExcursionPct: number;  // Maximum drawdown before exit
  reached3Pct: boolean;
  reached5Pct: boolean;
  reached7Pct: boolean;
  reached10Pct: boolean;
  daysToTarget5Pct: number | null;
  isFalseBreakout: boolean;
  isFailedSetup: boolean;
}

export interface HistoricalPatternStats {
  totalOccurrences: number;
  sampleSizeSufficientForRanking: boolean; // Minimum 10 observations required
  sampleSizeSufficientForCalibration: boolean; // Minimum 30 observations required
  winRate5dPct: number;
  winRate10dPct: number;
  averageReturn5d: number;
  medianReturn5d: number;
  averageReturn10d: number;
  medianReturn10d: number;
  averageReturn15d: number;
  maxUpsidePct: number;
  maxDownsidePct: number;
  avgDaysTo5Pct: number | null;
  avgDaysTo10Pct: number | null;
  failureRatePct: number;
  falseBreakoutRatePct: number;
  occurrences: HistoricalPatternOccurrence[];
}

export interface TargetProbabilityItem {
  targetPct: number;
  shortTermProbability: number; // 0-100%
  mediumTermProbability: number; // 0-100%
  confidenceInterval: [number, number]; // [min, max]
  historicalHitCount: number;
}

export interface ShortTermPrediction {
  horizonDays: string; // "5–7 DSE trading sessions"
  currentPrice: number;
  recommendedBuyRange: [number, number]; // [min, max]
  preferredBuyPrice: number;
  maxAcceptableBuyPrice: number;
  conservativeTarget: number;  // +3% to +5%
  conservativeTargetPct: number;
  baseCaseTarget: number;       // +5% to +8%
  baseCaseTargetPct: number;
  optimisticTarget: number;     // +8% to +12%
  optimisticTargetPct: number;
  stopLossPrice: number;
  stopLossPct: number;
  expectedProfitPct: number;
  expectedLossPct: number;
  riskRewardRatio: number;
  estimatedSessionsToTarget: number; // 5-7 sessions
  breakoutEntryCondition: string;
  pullbackEntryCondition: string;
  entryInvalidationCondition: string;
}

export interface MediumTermPrediction {
  horizonDays: string; // "10–15+ DSE trading sessions"
  conservativeTarget: number;
  conservativeTargetPct: number;
  baseCaseTarget: number;
  baseCaseTargetPct: number;
  optimisticTarget: number;
  optimisticTargetPct: number;
  trailingStopLoss: number;
  trailingStopLossPct: number;
  invalidationLevel: number;
  trendReversalProbabilityPct: number;
  estimatedSessionsToTarget: number; // 10-15 sessions
  emaTrendAlignment: 'BULLISH' | 'NEUTRAL' | 'BEARISH';
  obvTrend: 'EXPANDING' | 'FLAT' | 'DIVERGING';
}

export interface PredictiveScoringBreakdown {
  macdStrength: number;          // 0-15 pts
  rsiMomentum: number;           // 0-10 pts
  emaTrendAlignment: number;     // 0-10 pts
  volumeAndRvol: number;         // 0-10 pts
  obvConfirmation: number;       // 0-5 pts
  historicalSignalPerf: number;  // 0-15 pts
  breakoutQuality: number;       // 0-15 pts
  falseBreakoutScore: number;    // 0-10 pts (inverted risk deduction)
  dsexAndSectorStrength: number; // 0-5 pts
  riskToRewardScore: number;     // 0-5 pts
  totalScore: number;            // 0-100 pts
  setupQuality: 'VERY_STRONG' | 'STRONG' | 'MODERATE' | 'WEAK' | 'AVOID';
}

export type FinalAiDecision =
  | 'BUY'
  | 'BUY_ON_CONFIRMATION'
  | 'WATCH'
  | 'WAIT'
  | 'AVOID'
  | 'NO_TRADE';

export interface ComprehensiveTradeRecommendation {
  tradingCode: string;
  companyName: string;
  sector: DseSector;
  category: DseCategory;
  latestPrice: number;
  signalDate: string;
  dataTimestampBst: string;
  
  // Indicator State
  macdStatus: string;
  macdLine: number;
  macdSignal: number;
  macdHistogram: number;
  rsi14: number;
  ema9: number;
  ema21: number;
  ema50: number;
  sma20: number;
  rvol: number;
  volume10dAvg: number;
  volume20dAvg: number;
  obv: number;
  atr14: number;
  dailyTradingRangePct: number;
  historicalVolatilityPct: number;
  
  // Levels
  recentSwingHigh: number;
  recentSwingLow: number;
  breakoutResistance: number;
  consolidationSupport: number;
  retestLevel: number;
  
  // Classifications
  confirmationType: BullishConfirmationType;
  falseBreakoutClassification: FalseBreakoutClassification;
  falseBreakoutRisk: FalseBreakoutScoreBreakdown;
  
  // Predictions
  shortTerm: ShortTermPrediction;
  mediumTerm: MediumTermPrediction;
  targetProbabilities: TargetProbabilityItem[];
  modelConfidenceScore: number; // 0-100%
  dataQualityRating: 'EXCELLENT' | 'GOOD' | 'FAIR' | 'INSUFFICIENT';

  // Historical Pattern Stats
  historicalStats: HistoricalPatternStats;

  // 100-Point Scoring Model
  scoring: PredictiveScoringBreakdown;

  // Final Actionable Assessment
  finalDecision: FinalAiDecision;
  isActionableTopPick: boolean; // Up to 3 per session
  decisionRationale: string[];
  selectionReasons: string[];
  cautionNotes: string[];
}

export interface PositionSizeCalculation {
  totalCapitalBdt: number;
  riskPerTradePct: number; // Default 1%
  maxRiskBdt: number;
  entryPrice: number;
  stopLossPrice: number;
  riskPerShareBdt: number;
  recommendedShares: number;
  totalInvestmentBdt: number;
  brokerageChargesBdt: number; // ~0.4% DSE fees
  maxLossWithFeesBdt: number;
  expectedGrossProfitBdt: number;
  expectedNetProfitBdt: number;
  portfolioExposurePct: number;
  exceedsBudget: boolean;
}

export interface PreviousTradeRecord {
  id: string;
  recommendationDate: string;
  tradingCode: string;
  companyName: string;
  buyPrice: number;
  target1: number;
  target2: number;
  stopLoss: number;
  historicalProbability: number;
  actualExecutionPrice: number;
  actualExitPrice: number;
  highestPriceReached: number;
  lowestPriceReached: number;
  actualReturnPct: number;
  holdingPeriodSessions: number;
  outcome: 'HIT_TARGET_1' | 'HIT_TARGET_2' | 'STOPPED_OUT' | 'ACTIVE_HOLD' | 'TIMEOUT_PROFIT' | 'TIMEOUT_LOSS';
  breakoutVerdict: 'GENUINE_BREAKOUT' | 'FALSE_BREAKOUT' | 'NEUTRAL';
  horizon: '5_7_DAYS' | '10_15_DAYS';
}

export interface BacktestValidationReport {
  strategyName: string;
  periodTested: string;
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  winRatePct: number;
  averageNetProfitPct: number;
  medianNetProfitPct: number;
  profitFactor: number;
  maxDrawdownPct: number;
  avgHoldingPeriodSessions: number;
  targetAchievementPct: number;
  stopLossPct: number;
  falseBreakoutDetectionRatePct: number;
  missedGenuineBreakoutRatePct: number;
  sharpeRatio: number;
  /** Plain-language caveat about how reliable these figures are. */
  note?: string;
}
