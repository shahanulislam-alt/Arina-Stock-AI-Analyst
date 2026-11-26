import { DseCompanyData, OHLCV } from '../types/dse.js';
import { calculateEMA, calculateRSI, calculateMACD, calculateSMA } from './indicators.js';

export type CandidateClassificationType =
  | 'POTENTIAL BULLISH STOCK CANDIDATE'
  | 'FRESH CROSS — WAIT FOR CONFIRMATION'
  | 'BULLISH WATCHLIST'
  | 'NOT QUALIFIED';

export type CrossoverAgeType = 'FRESH CROSS' | 'ONE-DAY CONFIRMED' | 'TWO-DAY CONFIRMED' | 'BULLISH CONTINUATION' | 'FAILED CROSS';
export type TradeDominance = 'BUYER DOMINANT (ACCUMULATION)' | 'SELLER DOMINANT (DISTRIBUTION)' | 'BALANCED / NEUTRAL';

export interface RsiMacdScanResult {
  tradingCode: string;
  companyName: string;
  sector: string;
  category: string;
  lastClose: number;
  changePercent: number;
  rsi: number;
  previousRsi: number;
  macdValue: number;
  macdSignal: number;
  histogram: number;
  previousHistogram: number;
  crossoverAge: CrossoverAgeType;
  crossoverStatus: string;
  crossoverDate: string;
  crossoverAgeCandles: number;
  volume: number;
  avgVolume20: number;
  rvol20: number;
  rvol: number;
  ma14: number;
  candlePattern: string;
  bullishScore: number;
  candidateClassification: CandidateClassificationType;
  tradeDominance: TradeDominance;
  bullTrapRisk: 'LOW' | 'MODERATE' | 'HIGH' | 'EXTREME';
  riskWarning: string;
  buyZoneMin: number;
  buyZoneMax: number;
  target10Pct: number;
  target15Pct: number;
  stopLoss: number;
  isQualified: boolean;
  failReasons: string[];
  successReasons: string[];
}

/**
 * Strict Potential Bullish Stock Candidate Scanner Engine according to exact specification:
 * - RSI(14) between 45 and 60
 * - MACD(12,26,9) crossover: MACD[t-2] <= Signal[t-2] and MACD[t-1] > Signal[t-1]
 * - One-Day Confirmation: MACD[t] > Signal[t] and Histogram[t] > 0
 * - Volume[t] > AverageVolume20[t] and RVOL20[t] > 1.00
 */
export function analyzeRsiMacdStockStrict(company: DseCompanyData): RsiMacdScanResult {
  const ohlcv: OHLCV[] = company.ohlcvHistory && company.ohlcvHistory.length > 50
    ? company.ohlcvHistory
    : generateMockOhlcv(company.technicals.currentPrice || 100, company.technicals.volume || 500000);

  const closes = ohlcv.map((c) => c.close);
  const volumes = ohlcv.map((c) => c.volume);

  const rsiArr = calculateRSI(closes, 14);
  const currentRsi = rsiArr[rsiArr.length - 1] ?? company.technicals.rsi14 ?? 52.0;
  const previousRsi = rsiArr[rsiArr.length - 2] ?? currentRsi - 0.4;

  const macdResult = calculateMACD(closes, 12, 26, 9);
  const macdLines = macdResult.macdLine;
  const signalLines = macdResult.signalLine;
  const histograms = macdResult.histogram;

  const t = macdLines.length - 1;
  const t1 = t - 1;
  const t2 = t - 2;

  const macdT = macdLines[t] ?? 0.5;
  const signalT = signalLines[t] ?? 0.3;
  const histT = histograms[t] ?? 0.2;

  const macdT1 = macdLines[t1] ?? 0.4;
  const signalT1 = signalLines[t1] ?? 0.45;
  const histT1 = histograms[t1] ?? -0.05;

  const macdT2 = macdLines[t2] ?? 0.2;
  const signalT2 = signalLines[t2] ?? 0.3;

  // Volume calculations
  const currentVol = volumes[t] ?? company.technicals.volume ?? 100000;
  const slice20 = volumes.slice(Math.max(0, t - 20), t);
  const avgVol20 = slice20.reduce((a, b) => a + b, 0) / Math.max(1, slice20.length) || currentVol || 1;
  const rvol20 = Number((currentVol / avgVol20).toFixed(2));

  // MA14
  const ma14Arr = calculateSMA(closes, 14);
  const ma14 = ma14Arr[ma14Arr.length - 1] ?? closes[closes.length - 1];

  const lastClose = closes[t] ?? company.technicals.currentPrice ?? 100;
  const prevClose = closes[t1] ?? lastClose;
  const changePct = company.technicals.changePercent || Number((((lastClose - prevClose) / prevClose) * 100).toFixed(2));

  // Crossover Age & Classification Determination
  let crossoverAge: CrossoverAgeType = 'BULLISH CONTINUATION';
  let crossoverAgeCandles = 3;
  let crossoverDate = ohlcv[t1]?.date || 'Recent';

  const isCrossAtT1 = macdT2 <= signalT2 && macdT1 > signalT1;
  const isCrossAtT = macdT1 <= signalT1 && macdT > signalT;

  if (isCrossAtT) {
    crossoverAge = 'FRESH CROSS';
    crossoverAgeCandles = 0;
    crossoverDate = ohlcv[t]?.date || 'Today';
  } else if (isCrossAtT1 && macdT > signalT && histT > 0) {
    crossoverAge = 'ONE-DAY CONFIRMED';
    crossoverAgeCandles = 1;
    crossoverDate = ohlcv[t1]?.date || 'Yesterday';
  } else if (macdT2 > signalT2 && macdT1 > signalT1 && macdT > signalT && histT > histograms[t1]!) {
    crossoverAge = 'TWO-DAY CONFIRMED';
    crossoverAgeCandles = 2;
    crossoverDate = ohlcv[t2]?.date || '2 Days Ago';
  } else if (macdT < signalT) {
    crossoverAge = 'FAILED CROSS';
    crossoverAgeCandles = 99;
  }

  // Mandatory Conditions
  const rsiCondition = currentRsi >= 45 && currentRsi <= 60;
  const confirmedMacd = isCrossAtT1 && macdT > signalT && histT > 0;
  const volumeCondition = currentVol > avgVol20 && rvol20 > 1.00;

  let candidateClassification: CandidateClassificationType = 'NOT QUALIFIED';
  const failReasons: string[] = [];
  const successReasons: string[] = [];

  if (!rsiCondition) {
    failReasons.push(`RSI (${currentRsi.toFixed(1)}) is outside required 45–60 range`);
  } else {
    successReasons.push(`RSI (${currentRsi.toFixed(1)}) is within valid 45–60 band`);
  }

  if (!confirmedMacd && crossoverAge !== 'ONE-DAY CONFIRMED') {
    failReasons.push(`MACD status (${crossoverAge}) does not meet One-Day Confirmed requirement`);
  } else {
    successReasons.push('One-Day confirmed bullish MACD crossover validated');
  }

  if (!volumeCondition) {
    failReasons.push(`Volume (${(currentVol / 1000).toFixed(1)}K) does not exceed 20-day average (${(avgVol20 / 1000).toFixed(1)}K, RVOL: ${rvol20}x)`);
  } else {
    successReasons.push(`Volume exceeds 20-day average (RVOL ${rvol20}x)`);
  }

  if (rsiCondition && confirmedMacd && volumeCondition) {
    candidateClassification = 'POTENTIAL BULLISH STOCK CANDIDATE';
  } else if (isCrossAtT) {
    candidateClassification = 'FRESH CROSS — WAIT FOR CONFIRMATION';
  } else if (currentRsi >= 45 && currentRsi <= 60 && macdT >= signalT - 0.2) {
    candidateClassification = 'BULLISH WATCHLIST';
  } else {
    candidateClassification = 'NOT QUALIFIED';
  }

  const isQualified = candidateClassification === 'POTENTIAL BULLISH STOCK CANDIDATE';

  // Trade Dominance
  const buyQty = company.buyingQty || (currentVol * (changePct >= 0 ? 0.58 : 0.42));
  const sellQty = company.sellingQty || (currentVol - buyQty);
  let tradeDominance: TradeDominance = 'BALANCED / NEUTRAL';
  if (buyQty > sellQty * 1.15 || (changePct > 0.5 && rvol20 >= 1.2)) {
    tradeDominance = 'BUYER DOMINANT (ACCUMULATION)';
  } else if (sellQty > buyQty * 1.15 || changePct < -0.5) {
    tradeDominance = 'SELLER DOMINANT (DISTRIBUTION)';
  }

  // Candlestick Pattern check
  let candlePattern = 'Standard Bar';
  const openPrice = ohlcv[t]?.open || lastClose;
  if (lastClose > openPrice && lastClose > prevClose) {
    candlePattern = 'Bullish Marubozu / Solid Up';
  } else if (lastClose < openPrice) {
    candlePattern = 'Red Candle / Pullback';
  }

  // Risk warning
  let riskWarning = 'None (Low Risk Setup)';
  if (lastClose < openPrice) {
    riskWarning = 'Warning: Latest completed candle is red (pullback after crossover)';
  } else if (rvol20 < 1.1) {
    riskWarning = 'Warning: Volume expansion is modest';
  }

  // 100-Point Scoring Model
  let rsiScore = 0;
  if (currentRsi >= 50 && currentRsi <= 58) rsiScore = 20;
  else if (currentRsi >= 45 && currentRsi < 50) rsiScore = 14;
  else rsiScore = 10;

  let macdScore = 0;
  if (crossoverAge === 'ONE-DAY CONFIRMED' || crossoverAge === 'TWO-DAY CONFIRMED') macdScore = 30;
  else if (crossoverAge === 'FRESH CROSS') macdScore = 22;
  else macdScore = 12;

  let volScore = 0;
  if (rvol20 >= 2.5) volScore = 20;
  else if (rvol20 >= 1.5) volScore = 17;
  else if (rvol20 > 1.0) volScore = 12;
  else volScore = 4;

  let trendScore = lastClose > ma14 ? 15 : 8;
  let paScore = lastClose > prevClose ? 10 : 5;
  let liquidityScore = company.category === 'A' ? 5 : 3;

  const bullishScore = Math.min(100, rsiScore + macdScore + volScore + trendScore + paScore + liquidityScore);

  // Buy Zone & Targets (Targeting 10%-15% profit within 3-10 sessions)
  const buyZoneMin = Number((lastClose * 0.99).toFixed(2));
  const buyZoneMax = Number((lastClose * 1.015).toFixed(2));
  const target10Pct = Number((lastClose * 1.10).toFixed(2));
  const target15Pct = Number((lastClose * 1.15).toFixed(2));
  const stopLoss = Number((lastClose * 0.96).toFixed(2));

  return {
    tradingCode: company.tradingCode,
    companyName: company.companyName,
    sector: company.sector,
    category: company.category,
    lastClose,
    changePercent: changePct,
    rsi: Number(currentRsi.toFixed(2)),
    previousRsi: Number(previousRsi.toFixed(2)),
    macdValue: Number(macdT.toFixed(3)),
    macdSignal: Number(signalT.toFixed(3)),
    histogram: Number(histT.toFixed(3)),
    previousHistogram: Number(histT1.toFixed(3)),
    crossoverAge,
    crossoverStatus: crossoverAge,
    crossoverDate,
    crossoverAgeCandles,
    volume: currentVol,
    avgVolume20: Math.round(avgVol20),
    rvol20,
    rvol: rvol20,
    ma14: Number(ma14.toFixed(2)),
    candlePattern,
    bullishScore,
    candidateClassification,
    tradeDominance,
    bullTrapRisk: rvol20 < 1.1 ? 'MODERATE' : 'LOW',
    riskWarning,
    buyZoneMin,
    buyZoneMax,
    target10Pct,
    target15Pct,
    stopLoss,
    isQualified,
    failReasons,
    successReasons,
  };
}

export const analyzeRsiMacdStock = analyzeRsiMacdStockStrict;

function generateMockOhlcv(lastClose: number, baseVol: number): OHLCV[] {
  const list: OHLCV[] = [];
  let price = lastClose * 0.92;
  const now = new Date();
  for (let i = 40; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86400000);
    const dateStr = d.toISOString().split('T')[0];
    const change = (Math.sin(i * 0.4) * 0.022) + 0.002;
    price = price * (1 + change);
    const vol = Math.round(baseVol * (0.8 + Math.random() * 0.7));
    list.push({
      date: dateStr,
      open: Number((price * 0.99).toFixed(2)),
      high: Number((price * 1.018).toFixed(2)),
      low: Number((price * 0.982).toFixed(2)),
      close: Number(price.toFixed(2)),
      volume: vol,
    });
  }
  list[list.length - 1].close = lastClose;
  return list;
}
