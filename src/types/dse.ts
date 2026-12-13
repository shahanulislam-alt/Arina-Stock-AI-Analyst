export type DseCategory = 'A' | 'B' | 'N' | 'Z' | 'Y' | '-' | string;

export type DseSector =
  | 'Banks'
  | 'Pharmaceuticals & Chemicals'
  | 'Telecommunication'
  | 'Food & Allied'
  | 'Engineering'
  | 'Fuel & Power'
  | 'Textile'
  | 'Cement'
  | 'Financial Institutions'
  | 'Insurance'
  | 'IT Sector'
  | 'Ceramics'
  | 'Tannery'
  | 'Mutual Funds'
  | 'Corporate Bond'
  | 'Miscellaneous'
  | string;

export type SignalType = 'STRONG_BULLISH' | 'BULLISH' | 'WATCHLIST' | 'NEUTRAL' | 'BEARISH' | 'NO_QUALIFIED_TRADE';

export type BullishClassification =
  | 'Early Bullish'
  | 'Confirmed Bullish'
  | 'Strong Breakout'
  | 'Watchlist'
  | 'Avoid';

export type BullTrapRiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export interface BullTrapAssessment {
  riskLevel: BullTrapRiskLevel;
  score: number; // 0 to 100 risk score
  reasons: string[];
  warnings: string[];
  isBullTrapRisk: boolean;
}

export interface BullishScoreBreakdown {
  rsiMomentum: number; // Max 15
  macdHistogram: number; // Max 20
  volumeRvol: number; // Max 20
  obv: number; // Max 10
  emaPriceTrend: number; // Max 10
  supportResistanceBreakout: number; // Max 15
  liquidityDataQuality: number; // Max 5
  bullTrapRisk: number; // Max 5
  totalScore: number; // Max 100
  classification: BullishClassification;
  reasons: string[];
  shortRationale: string;
}

export interface YearlyFinancialRecord {
  year: string;
  revenueMn: number;
  netProfitMn: number;
  grossMarginPct: number;
  operatingMarginPct: number;
  eps: number;
  nav: number;
  dividendPct: number;
}

export type DataSourceType =
  | 'LIVE_DSE'
  | 'DELAYED_FEED'
  | 'END_OF_DAY'
  | 'CSV_XLSX_IMPORT'
  | 'SEED_BENCHMARK'
  | string;

export interface OHLCV {
  /** True when this candle was generated as padding (NOT a real DSE price). */
  synthetic?: boolean;
  /** Validated imported historical candle; quote sync must not overwrite it. */
  archived?: boolean;
  /** Actual quote price/volume with incomplete OHLC; not a verified historical candle. */
  quoteOnly?: boolean;
  date: string; // YYYY-MM-DD
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  turnover?: number; // In BDT Millions or thousands
}

export interface FundamentalData {
  tradingCode: string;
  companyName: string;
  sector: DseSector;
  category: DseCategory;
  listingStatus?: 'Active' | 'Suspended' | 'Delisted';
  authorizedCapitalMn: number;
  paidUpCapitalMn: number;
  faceValue: number;
  marketLot: number;
  totalSharesMn?: number;
  freeFloatSharesMn?: number;
  freeFloatPct?: number;
  marketCapMn?: number;
  revenueMn?: number;
  netProfitMn?: number;
  grossProfitMargin?: number;
  operatingProfitMargin?: number;
  eps: number; // Earnings Per Share (BDT)
  epsGrowthYoY: number; // %
  nav: number; // Net Asset Value per share (BDT)
  navPerShare?: number;
  pe: number; // Price to Earnings
  roe: number; // Return on Equity %
  roa: number; // Return on Assets %
  nocfps: number; // Net Operating Cash Flow Per Share
  debtToEquity: number;
  dividendYield: number; // %
  dividendHistory?: string[];
  fiveYearHistory?: YearlyFinancialRecord[];
  lastAuditedDate: string;
  auditorQualification: string; // e.g. "Clean / Unqualified" or "Qualified"
  dataSource: string;
  reportedPeriod: string;
}

export interface TechnicalIndicators {
  currentPrice: number;
  prevClose: number;
  change: number;
  changePercent: number;
  sma20: number | null;
  sma50: number | null;
  sma100: number | null;
  sma200: number | null;
  ema9: number | null;
  ema20: number | null;
  ema50: number | null;
  ema200?: number | null;
  rsi14: number | null;
  macd: {
    macdLine: number | null;
    signalLine: number | null;
    histogram: number | null;
    status: 'BULLISH_CROSSOVER' | 'BEARISH_CROSSOVER' | 'ABOVE_ZERO' | 'BELOW_ZERO' | 'NEUTRAL';
  };
  atr14: number | null;
  bollinger: {
    upper: number | null;
    middle: number | null;
    lower: number | null;
    bandwidth: number | null;
  };
  stochastic: {
    k: number | null;
    d: number | null;
  };
  obv: number;
  relativeVolume: number; // relative to 20-day average volume
  avgVolume20?: number;
  pivotPoint?: number;
  obvSlope?: string;
  support1: number;
  support2: number;
  resistance1: number;
  resistance2: number;
  candlestickPattern: string | null;
  divergence: 'BULLISH_DIVERGENCE' | 'BEARISH_DIVERGENCE' | 'NONE';
  trend: 'STRONG_UPTREND' | 'UPTREND' | 'SIDEWAYS' | 'DOWNTREND' | 'STRONG_DOWNTREND';
  open?: number;
  high?: number;
  low?: number;
  volume?: number;
  turnoverMn?: number;
  rvol?: number;
  obvStatus?: string;
  week52High?: number;
  week52Low?: number;
  macdSignal?: number | null;
  macdHist?: number | null;
  adx14?: number | null;
  mfi14?: number | null;
  vwap?: number | null;
  stochRsi?: { k: number | null; d: number | null };
  bollingerSqueeze?: boolean;
}

export interface ScoreBreakdown {
  trendPriceStructure: number; // Max 25
  momentum: number; // Max 15
  volumeLiquidity: number; // Max 15
  supportResistanceBreakout: number; // Max 10
  fundamentalQuality: number; // Max 20
  valuationDownsideRisk: number; // Max 10
  disclosureDataQuality: number; // Max 5
  totalScore: number; // Max 100
  signal: SignalType;
  reasons: string[];
  riskFlags: string[];
}

export interface SwingSetup {
  tradingCode: string;
  companyName: string;
  currentPrice: number;
  entryZoneMin: number;
  entryZoneMax: number;
  breakoutTrigger: number;
  target1: number; // Typically +5% target or first resistance
  target1ReturnPct: number;
  target2: number; // Typically +10% target or key resistance
  target2ReturnPct: number;
  stopLoss: number;
  stopLossPct: number;
  rewardRiskRatioT1: number;
  rewardRiskRatioT2: number;
  netRewardRiskRatio: number; // After estimated DSE transaction costs (~0.4%)
  holdingPeriodDays: string; // "7–10 trading days"
  support: number;
  resistance: number;
  relativeVolume: number;
  rsi: number | null;
  macdStatus: string;
  score: number;
  invalidationConditions: string[];
  downsideRisks: string[];
  suggestedPositionShares?: number;
  suggestedPositionValue?: number;
  estimatedFees?: number;
  qualified: boolean;
  disqualificationReason?: string;
}

export interface IntradaySetup {
  tradingCode: string;
  companyName: string;
  openingPrice: number;
  currentPrice: number;
  sessionHigh: number;
  sessionLow: number;
  prevClose: number;
  sessionVolume: number;
  relativeVolumeMorning: number;
  vwapEstimate: number | null;
  openingRangeBreakoutTrigger: number;
  intradaySupport: number;
  intradayResistance: number;
  buyTrigger: number;
  intradayTarget: number;
  intradayTargetPct: number;
  intradayStopLoss: number;
  intradayStopLossPct: number;
  rewardRiskRatio: number;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW' | 'AVOID';
  invalidationRules: string[];
  downsideRisks: string[];
  qualified: boolean;
  timeObservedBst: string;
}

export interface DseCompanyData {
  tradingCode: string;
  companyName: string;
  sector: DseSector;
  category: DseCategory;
  ohlcvHistory: OHLCV[];
  fundamentals: FundamentalData;
  technicals: TechnicalIndicators;
  score: ScoreBreakdown;
  swingSetup: SwingSetup | null;
  intradaySetup: IntradaySetup | null;
  dataSource: DataSourceType;
  lastUpdated: string; // ISO / BST
  trades?: number;
  buyingTrades?: number;
  sellingTrades?: number;
  buyingQty?: number;
  sellingQty?: number;
  turnoverMn?: number;
  volume?: number;
  marketCapMn?: number;
  freeFloatSharesPct?: number;
  bullishScore?: BullishScoreBreakdown;
  bullTrap?: BullTrapAssessment;
  bullTrapAssessment?: BullTrapAssessment;
}

export interface MarketOverviewData {
  pulse?: ReturnType<typeof import('../server/marketPulse.js').marketPulse>;
  dsex: number;
  dsexChange: number;
  dsexChangePct: number;
  ds30: number;
  ds30Change: number;
  ds30ChangePct: number;
  dses: number;
  dsesChange: number;
  dsesChangePct: number;
  totalTurnoverMn: number;
  totalVolumeMn: number;
  totalVolumeShares?: number;
  marketCapMn?: number;
  totalTrades: number;
  advancing: number;
  declining: number;
  unchanged: number;
  marketDirection: 'BULLISH' | 'BEARISH' | 'NEUTRAL' | 'CONSOLIDATION';
  marketStatus: 'OPEN' | 'CLOSED' | 'PRE_OPEN' | 'POST_CLOSE';
  dataTimestampBst: string;
  dataSource: DataSourceType;
  freshnessStatus: 'LIVE' | 'DELAYED_15MIN' | 'END_OF_DAY' | 'HISTORICAL_IMPORT' | 'SAMPLE_DATA' | 'STALE';
  /** False when DSEX/DS30/DSES are not available from DSE: the UI must show N/A, never 0. */
  indicesAvailable?: boolean;
  /** 'LIVE' or the date (YYYY-MM-DD) of the official daily figures the indices come from. */
  indicesAsOf?: string | null;
  /** Where the totals (turnover, volume, trades) come from. */
  totalsSource?: 'DSE_OFFICIAL' | 'SUM_OF_ROWS' | 'UNAVAILABLE';
  /** Trading date (YYYY-MM-DD) the figures belong to. */
  marketDate?: string | null;
  /** Last time DSE data was fetched successfully, Dhaka time. */
  lastSuccessfulFetchBst?: string | null;
  /** Last fetch error, if the most recent attempt failed. */
  feedError?: string | null;
  /** True while per-stock history still contains generated padding candles. */
  historyHasSyntheticCandles?: boolean;
  bullishCandidatesCount: number;
  bearishCandidatesCount: number;
  neutralCount: number;
  sectorPerformance: {
    sector: DseSector;
    avgChangePct: number;
    turnoverMn: number;
    leadingStock: string;
  }[];
  recentDisclosures: {
    date: string;
    tradingCode: string;
    title: string;
    summary: string;
    type: 'DIVIDEND' | 'EARNINGS' | 'AGM' | 'RIGHTS' | 'REGULATORY' | 'DISCLOSURE';
  }[];
  top20VolumeOrderBook?: TopVolumeOrderBookItem[];
}

export interface TopVolumeOrderBookItem {
  rank: number;
  tradingCode: string;
  companyName: string;
  sector: DseSector;
  category: DseCategory;
  ltp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  change: number;
  changePercent: number;
  volume: number; // Session traded volume
  turnoverMn: number; // Turnover in BDT Mn
  trades: number;
  buyingTrades: number;
  sellingTrades: number;
  buyingQty: number; // Total queued buy orders (Bid Quantity)
  sellingQty: number; // Total queued sell orders (Ask/Offer Quantity)
  netImbalanceQty: number; // buyingQty - sellingQty
  buyRatioPct: number; // buyingQty / (buyingQty + sellingQty) * 100
  sellRatioPct: number; // sellingQty / (buyingQty + sellingQty) * 100
  orderFlowStatus: 'BUYER_DOMINANT' | 'SELLER_DOMINANT' | 'BALANCED';
  vwap: number;
  tradesCount: number;
  avgTradeSize: number;
  topBidPrice?: number;
  topAskPrice?: number;
}

export interface BacktestTrade {
  tradingCode: string;
  entryDate: string;
  entryPrice: number;
  exitDate: string;
  exitPrice: number;
  holdingDays: number;
  returnPct: number;
  netReturnPct: number;
  hitTarget1: boolean; // +5%
  hitTarget2: boolean; // +10%
  hitStopLoss: boolean;
  exitReason: 'TARGET_1' | 'TARGET_2' | 'STOP_LOSS' | 'TIME_EXPIRY_10D';
}

export interface BacktestResult {
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  winRatePct: number;
  avgWinningReturnPct: number;
  avgLosingReturnPct: number;
  profitFactor: number;
  expectedReturnPerTradePct: number;
  maxDrawdownPct: number;
  drawdownSampleTrades?: number;
  target1HitRatePct: number; // Frequency reaching +5% in 7-10 sessions
  target2HitRatePct: number; // Frequency reaching +10% in 7-10 sessions
  trades: BacktestTrade[];
  sectorBreakdown: {
    sector: DseSector;
    tradesCount: number;
    winRatePct: number;
    avgReturnPct: number;
  }[];
  assumptions: {
    brokerageFeePct: number; // percentage per side
    slippagePct: number; // e.g. 0.2%
    holdingMaxSessions: number; // 10
  };
}

export type MarketStatusIndicator =
  | 'LIVE'
  | 'DELAYED'
  | 'MARKET CLOSED'
  | 'DATA UNAVAILABLE'
  | 'LAST TRADING SESSION'
  | 'LIVE DATA'
  | 'DELAYED DATA'
  | 'LAST SUCCESSFUL UPDATE'
  | 'STALE'
  | 'RATE LIMIT REACHED'
  | 'DATA PROVIDER UNAVAILABLE';

export interface TradingScheduleConfig {
  daysOfWeek: number[]; // 0 = Sun, 1 = Mon, 2 = Tue, 3 = Wed, 4 = Thu
  openHour: number; // 10
  openMinute: number; // 0
  closeHour: number; // 14
  closeMinute: number; // 30
  pollIntervalSec: number; // e.g. 60
  allowSimulationWhenClosed: boolean;
  autoUpdateEnabled: boolean;
  timeZone: string; // "Asia/Dhaka"
}

export type BreakoutClassification =
  | 'EARLY BULLISH'
  | 'CONFIRMED BULLISH'
  | 'STRONG VOLUME BREAKOUT'
  | 'POSSIBLE FALSE BREAKOUT / HIGH RISK'
  | 'NEUTRAL';

export type ManipulationRiskClassification =
  | 'LOW RISK'
  | 'MODERATE RISK'
  | 'HIGH RISK'
  | 'INSUFFICIENT DATA';

export interface ManipulationRiskAssessment {
  classification: ManipulationRiskClassification;
  riskScore: number; // 0-100
  flags: string[];
  reasons: string[];
  disclaimer: string;
}

export interface WeightedScoringBreakdown {
  technicalMomentum: number; // max 25%
  volumeConfirmation: number; // max 25%
  fundamentalQuality: number; // max 20%
  priceBreakoutTrend: number; // max 15%
  liquidityTradingActivity: number; // max 10%
  sectorMarketConditions: number; // max 5%
  totalScore: number; // max 100%
  reasons: string[];
}

export interface AiStockRecommendation {
  tradingSymbol: string;
  companyName: string;
  category: DseCategory;
  sector: DseSector;
  latestPrice: number;
  dailyChangePct: number;
  rsi: number | null;
  macdStatus: string;
  rvol: number;
  currentVolume: number;
  highVolume30d: number;
  volume30dBreakout: boolean;
  buyRangeMin: number;
  buyRangeMax: number;
  idealEntryPrice: number;
  stopLossPrice: number;
  stopLossPct: number;
  target1Price: number;
  target1ReturnPct: number;
  target2Price: number;
  target2ReturnPct: number;
  target3Price?: number;
  target3ReturnPct?: number;
  expectedReturnPct: number;
  rewardRiskRatio: number;
  supportLevel: number;
  resistanceLevel: number;
  maxHoldingPeriod: string; // "5–10 trading days"
  breakoutConfirmationPrice: number;
  invalidationConditions: string[];
  entryStatus: 'IDEAL_BUY' | 'IN_BUY_ZONE' | 'WAIT_FOR_PULLBACK' | 'INVALIDATED';
  riskLevel: ManipulationRiskClassification;
  aiScore: number; // 0–100
  scoreBreakdown: WeightedScoringBreakdown;
  selectionRationale: string;
  cautionaryNotice: string;
}

export interface HistoricalRecommendationRecord {
  id: string;
  dateRecommended: string;
  tradingCode: string;
  companyName: string;
  category: string;
  entryPrice: number;
  target1: number;
  target2: number;
  stopLoss: number;
  status: 'ACTIVE' | 'TARGET_1_HIT' | 'TARGET_2_HIT' | 'STOP_LOSS_HIT' | 'CLOSED_PROFIT' | 'CLOSED_LOSS';
  highestPriceSince: number;
  lowestPriceSince: number;
  currentOrExitPrice: number;
  realizedReturnPct: number;
  holdingDays: number;
  isFalseBreakout: boolean;
  outperformedDsex: boolean;
  dsexChangeSincePct: number;
  notes: string;
}

export interface HistoricalPerformanceStats {
  totalRecommendations: number;
  targetAchievementRatePct: number;
  stopLossHitRatePct: number;
  averageReturnPct: number;
  averageHoldingDays: number;
  falseBreakoutRatePct: number;
  alphaOverDsexPct: number;
  winRatePct: number;
}

export type LongTermHorizon = '3M' | '6M';

export interface LongTermMilestone {
  month: number;
  label: string;
  targetPrice: number;
  projectedReturnPct: number;
  keyCatalyst: string;
}

export interface LongTermStockAnalysis {
  tradingCode: string;
  companyName: string;
  sector: DseSector;
  category: DseCategory;
  currentPrice: number;
  horizon: LongTermHorizon;
  fundamentalGrade: 'AAA' | 'AA' | 'A' | 'BBB';
  investmentThesis: string;
  safetyMarginPct: number;
  fairValueEstimate: number;
  projectedTargetMin: number;
  projectedTargetMax: number;
  projectedReturnPct: number;
  accumulationZoneLow: number;
  accumulationZoneHigh: number;
  invalidationStopLoss: number;
  invalidationStopLossPct: number;
  milestones: LongTermMilestone[];
  valuationMetrics: {
    pe: number;
    sectorPe: number;
    pegRatio: number;
    pb: number;
    nav: number;
    dividendYield: number;
    epsGrowthYoY: number;
    roe: number;
    debtToEquity: number;
    nocfps: number;
  };
  institutionalFloatPct: number;
  riskRating: 'CONSERVATIVE_BLUE_CHIP' | 'MODERATE_GROWTH' | 'HIGH_CONVICTION_TURNAROUND';
  catalysts: string[];
  risks: string[];
}

export type { RSIAlertRule, StockRSIStatus } from './rsiAlert.js';

