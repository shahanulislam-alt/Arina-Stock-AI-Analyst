import {
  FundamentalData,
  IntradaySetup,
  OHLCV,
  ScoreBreakdown,
  SwingSetup,
  TechnicalIndicators,
} from '../types/dse.js';

export interface PositionSizingParams {
  totalCapitalBdt: number;
  maxRiskPerTradePct: number; // e.g. 1% or 2%
  brokerageFeeRatePct: number; // e.g. 0.4% round-trip (0.2% buy + 0.2% sell)
  minNetRewardRisk?: number; // e.g. 1.4
}

/**
 * Calculates a 7–10 trading session swing setup
 */
export function generateSwingSetup(
  tradingCode: string,
  companyName: string,
  technicals: TechnicalIndicators,
  fundamentals: FundamentalData,
  score: ScoreBreakdown,
  history: OHLCV[],
  sizingParams: PositionSizingParams = {
    totalCapitalBdt: 100_000,
    maxRiskPerTradePct: 2.0,
    brokerageFeeRatePct: 0.4,
    minNetRewardRisk: 1.4,
  }
): SwingSetup {
  const currentPrice = technicals.currentPrice;
  const atr = technicals.atr14 ?? currentPrice * 0.03;

  // Entry zone: near current price or on slight pullback to support
  const entryMin = Number(Math.max(currentPrice * 0.99, technicals.support1).toFixed(1));
  const entryMax = Number((currentPrice * 1.01).toFixed(1));
  const proposedEntry = Number(((entryMin + entryMax) / 2).toFixed(1));

  // Breakout entry trigger: above resistance1 or recent high
  const breakoutTrigger = Number((technicals.resistance1 * 1.005).toFixed(1));

  // Target 1: 5% upside target scenario
  const target1 = Number((proposedEntry * 1.05).toFixed(1));
  const target1ReturnPct = Number((((target1 - proposedEntry) / proposedEntry) * 100).toFixed(2));

  // Target 2: 10% upside target scenario
  const target2 = Number((proposedEntry * 1.10).toFixed(1));
  const target2ReturnPct = Number((((target2 - proposedEntry) / proposedEntry) * 100).toFixed(2));

  // Stop-Loss: set below recent support or ATR-based buffer
  const atrBuffer = atr * 1.5;
  const structuralSL = technicals.support1 * 0.985;
  const atrSL = proposedEntry - atrBuffer;
  const stopLoss = Number(Math.max(Math.min(structuralSL, atrSL), proposedEntry * 0.93).toFixed(1));
  const stopLossPct = Number((((proposedEntry - stopLoss) / proposedEntry) * 100).toFixed(2));

  const riskPerShare = proposedEntry - stopLoss;
  const grossRewardT1 = target1 - proposedEntry;
  const grossRewardT2 = target2 - proposedEntry;

  const rewardRiskRatioT1 = riskPerShare > 0 ? Number((grossRewardT1 / riskPerShare).toFixed(2)) : 0;
  const rewardRiskRatioT2 = riskPerShare > 0 ? Number((grossRewardT2 / riskPerShare).toFixed(2)) : 0;

  // Net reward/risk accounting for round-trip brokerage fee (e.g. 0.4%)
  const feePerShare = (proposedEntry + target1) * (sizingParams.brokerageFeeRatePct / 100 / 2);
  const netRewardT1 = grossRewardT1 - feePerShare;
  const netRewardRiskRatio = riskPerShare > 0 ? Number((netRewardT1 / riskPerShare).toFixed(2)) : 0;

  // Position Sizing: Risk Budget = Capital * maxRiskPerTradePct%
  const maxRiskBdt = sizingParams.totalCapitalBdt * (sizingParams.maxRiskPerTradePct / 100);
  const maxSharesByRisk = riskPerShare > 0 ? Math.floor(maxRiskBdt / riskPerShare) : 0;
  const marketLot = fundamentals.marketLot > 0 ? fundamentals.marketLot : 1;
  const suggestedPositionShares = Math.max(0, Math.floor(maxSharesByRisk / marketLot) * marketLot);
  const suggestedPositionValue = Number((suggestedPositionShares * proposedEntry).toFixed(1));
  const estimatedFees = Number((suggestedPositionValue * (sizingParams.brokerageFeeRatePct / 100)).toFixed(1));

  const invalidationConditions: string[] = [
    `Daily close below stop-loss of BDT ${stopLoss} invalidates the technical thesis.`,
    `Failure to hold support at BDT ${technicals.support1} with elevated volume.`,
    `Sudden regulatory suspension or margin loan restriction announcement.`,
  ];

  const downsideRisks: string[] = [
    `Market-wide index sell-off (DSEX pressure) impacting high-beta stocks.`,
    `Illiquidity slippage if order volume exceeds 5% of daily traded shares.`,
  ];
  if (technicals.resistance1 < target1 && technicals.resistance1 > proposedEntry) {
    downsideRisks.push(`Immediate resistance at BDT ${technicals.resistance1} lies before Target 1 (+5%).`);
  }
  if (technicals.rsi14 && technicals.rsi14 > 70) {
    downsideRisks.push(`Elevated RSI (${technicals.rsi14.toFixed(1)}) may trigger short-term profit taking.`);
  }

  // Qualification Rules:
  // Must have score >= 60, Net R:R >= minNetRewardRisk, Category not Z, not in downtrend
  const minNetRR = sizingParams.minNetRewardRisk ?? 1.4;
  const qualified =
    score.totalScore >= 60 &&
    netRewardRiskRatio >= minNetRR &&
    fundamentals.category !== 'Z' &&
    technicals.trend !== 'STRONG_DOWNTREND' &&
    score.signal !== 'NO_QUALIFIED_TRADE';

  return {
    tradingCode,
    companyName,
    currentPrice,
    entryZoneMin: entryMin,
    entryZoneMax: entryMax,
    breakoutTrigger,
    target1,
    target1ReturnPct,
    target2,
    target2ReturnPct,
    stopLoss,
    stopLossPct,
    rewardRiskRatioT1,
    rewardRiskRatioT2,
    netRewardRiskRatio,
    holdingPeriodDays: '7–10 trading days',
    support: technicals.support1,
    resistance: technicals.resistance1,
    relativeVolume: technicals.relativeVolume,
    rsi: technicals.rsi14,
    macdStatus: technicals.macd.status,
    score: score.totalScore,
    invalidationConditions,
    downsideRisks,
    suggestedPositionShares,
    suggestedPositionValue,
    estimatedFees,
    qualified,
  };
}

/**
 * Calculates Intraday First-Hour trading opportunities (10:00 - 11:00 AM BST)
 */
export function generateIntradaySetup(
  tradingCode: string,
  companyName: string,
  technicals: TechnicalIndicators,
  fundamentals: FundamentalData,
  history: OHLCV[],
  intradayTick?: {
    open: number;
    high: number;
    low: number;
    latestPrice: number;
    sessionVolume: number;
    timeBst: string;
  }
): IntradaySetup {
  const currentPrice = intradayTick?.latestPrice ?? technicals.currentPrice;
  const openingPrice = intradayTick?.open ?? (history.length > 0 ? history[history.length - 1].open : currentPrice);
  const sessionHigh = intradayTick?.high ?? Math.max(openingPrice, currentPrice * 1.01);
  const sessionLow = intradayTick?.low ?? Math.min(openingPrice, currentPrice * 0.99);
  const prevClose = technicals.prevClose;
  const sessionVolume = intradayTick?.sessionVolume ?? (history.length > 0 ? Math.round(history[history.length - 1].volume * 0.4) : 50_000);
  const timeObserved = intradayTick?.timeBst ?? '11:00 AM BST';

  // Opening Range Breakout (ORB) Trigger: slight buffer above session high
  const orbTrigger = Number((sessionHigh * 1.003).toFixed(1));
  const intradaySupport = Number(sessionLow.toFixed(1));
  const intradayResistance = Number((sessionHigh * 1.02).toFixed(1));

  // Morning Relative Volume: First hour volume compared to average full-day volume
  // In DSE, continuous trading is 10:00 AM to 2:30 PM (4.5 hrs). First hour usually represents ~25-30% of total volume.
  const last20Vol = history.slice(-20).map((h) => h.volume);
  const avgDayVol = last20Vol.length > 0 ? last20Vol.reduce((a, b) => a + b, 0) / last20Vol.length : sessionVolume;
  const expectedMorningVol = avgDayVol * 0.28;
  const relativeVolumeMorning = expectedMorningVol > 0 ? Number((sessionVolume / expectedMorningVol).toFixed(2)) : 1.0;

  // Approximate Intraday VWAP: (High + Low + Close) / 3 weighted
  const vwapEstimate = Number(((sessionHigh + sessionLow + currentPrice) / 3).toFixed(1));

  // Intraday Target: 1.5% - 2.5% intraday gain
  const intradayTarget = Number((currentPrice * 1.022).toFixed(1));
  const intradayTargetPct = Number((((intradayTarget - currentPrice) / currentPrice) * 100).toFixed(2));

  // Intraday Stop Loss: Just below session low or 1.2% max
  const intradayStopLoss = Number(Math.max(sessionLow * 0.995, currentPrice * 0.988).toFixed(1));
  const intradayStopLossPct = Number((((currentPrice - intradayStopLoss) / currentPrice) * 100).toFixed(2));

  const risk = currentPrice - intradayStopLoss;
  const reward = intradayTarget - currentPrice;
  const rewardRiskRatio = risk > 0 ? Number((reward / risk).toFixed(2)) : 0;

  let confidence: IntradaySetup['confidence'] = 'MEDIUM';
  if (relativeVolumeMorning >= 1.5 && currentPrice > vwapEstimate && currentPrice > prevClose) {
    confidence = 'HIGH';
  } else if (relativeVolumeMorning < 0.7 || currentPrice < vwapEstimate) {
    confidence = 'LOW';
  }

  const invalidationRules: string[] = [
    `Breach below morning session low (BDT ${sessionLow}) on heavy volume.`,
    `Failure to sustain above VWAP estimate (BDT ${vwapEstimate}) within 15 minutes.`,
  ];

  const downsideRisks: string[] = [
    `DSE circuit breaker ceiling limit preventing further price expansion.`,
    `Mid-day liquidity contraction typical after 11:30 AM BST.`,
  ];

  const qualified =
    confidence !== 'LOW' &&
    rewardRiskRatio >= 1.5 &&
    fundamentals.category === 'A' &&
    sessionVolume > 20_000;

  return {
    tradingCode,
    companyName,
    openingPrice,
    currentPrice,
    sessionHigh,
    sessionLow,
    prevClose,
    sessionVolume,
    relativeVolumeMorning,
    vwapEstimate,
    openingRangeBreakoutTrigger: orbTrigger,
    intradaySupport,
    intradayResistance,
    buyTrigger: orbTrigger,
    intradayTarget,
    intradayTargetPct,
    intradayStopLoss,
    intradayStopLossPct,
    rewardRiskRatio,
    confidence: qualified ? confidence : 'AVOID',
    invalidationRules,
    downsideRisks,
    qualified,
    timeObservedBst: timeObserved,
  };
}
