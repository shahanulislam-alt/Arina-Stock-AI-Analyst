import { DseCompanyData, OHLCV } from '../types/dse.js';

export interface CircuitLimits {
  upperLimit: number;
  lowerLimit: number;
  circuitPercent: number;
}

export interface MinuteTick {
  timeBst: string; // e.g. "10:24 AM"
  minuteIndex: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  turnover: number; // in BDT
  changeFromPrev: number;
  changePctFromPrev: number;
  cumulativeVolume: number;
  vwap: number;
  paceTag: 'BULLISH_SURGE' | 'BUYING_PRESSURE' | 'BALANCED' | 'SELLING_PRESSURE' | 'BEARISH_DUMP';
}

export interface MinuteAdvisory {
  tradingCode: string;
  currentPrice: number;
  vwap: number;
  vwapDiffPct: number;
  latestMinuteChange: number;
  latestMinuteChangePct: number;
  morningMomentum: 'VERY_STRONG' | 'MILD_BULLISH' | 'CONSOLIDATION' | 'WEAK';
  actionableNote: string;
  keyIntradaySupport: number;
  keyIntradayResistance: number;
  nextTickCountdownSec: number;
}

export interface ClosingDossier {
  tradingCode: string;
  companyName: string;
  sector: string;
  category: string;
  closingPrice: number;
  yesterdayClosePrice: number; // YCP
  netChange: number;
  netChangePercent: number;
  sessionOpen: number;
  sessionHigh: number;
  sessionLow: number;
  daySpread: number; // High - Low
  daySpreadPct: number;
  totalVolume: number;
  totalTurnoverMn: number;
  totalTrades: number;
  averageTradedPrice: number;
  circuitLimits: CircuitLimits;
  week52High: number;
  week52Low: number;
  distanceFrom52wHighPct: number;
  distanceFrom52wLowPct: number;
  closingTone: 'STRONG_CLOSING' | 'NEUTRAL_CLOSING' | 'WEAK_CLOSING';
  sessionCommentary: string;
  closingTimestampBst: string;
  nextSessionAdvisory: string;
}

/**
 * Calculates official DSE circuit breaker upper and lower limit price bands.
 * Standard BSEC / DSE circuit breaker rules:
 * - Up to BDT 200: 10%
 * - BDT 200 to 500: 8.75%
 * - BDT 500 to 1,000: 7.5%
 * - BDT 1,000 to 2,000: 6.25%
 * - BDT 2,000 to 5,000: 5.0%
 * - Above BDT 5,000: 3.75%
 */
export function calculateCircuitLimits(basePrice: number): CircuitLimits {
  let circuitPercent = 10.0;
  if (basePrice > 5000) circuitPercent = 3.75;
  else if (basePrice > 2000) circuitPercent = 5.0;
  else if (basePrice > 1000) circuitPercent = 6.25;
  else if (basePrice > 500) circuitPercent = 7.5;
  else if (basePrice > 200) circuitPercent = 8.75;

  const tickStep = 0.1;
  const maxMove = basePrice * (circuitPercent / 100);
  const upperLimit = Number((Math.floor((basePrice + maxMove) / tickStep) * tickStep).toFixed(1));
  const lowerLimit = Number((Math.ceil((basePrice - maxMove) / tickStep) * tickStep).toFixed(1));

  return {
    upperLimit,
    lowerLimit,
    circuitPercent,
  };
}

/**
 * Authoritative timezone utility for Asia/Dhaka (BST, UTC+6).
 * Extracts exact calendar day, weekday, time, and ISO date string without double-shifting.
 */
export function getDhakaTime(date: Date = new Date()): {
  year: number;
  month: number;
  day: number;
  dayOfWeek: number; // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
  hours: number;
  minutes: number;
  seconds: number;
  dateStr: string; // "YYYY-MM-DD"
  timeBstStr: string; // "hh:mm:ss A BST"
  fullTimestampBst: string; // "YYYY-MM-DD HH:mm:ss BST"
} {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    weekday: 'short',
  }).formatToParts(date);

  let year = 2026, month = 11, day = 2, hours = 14, minutes = 30, seconds = 0, weekday = 'Mon';
  for (const p of parts) {
    if (p.type === 'year') year = parseInt(p.value, 10);
    if (p.type === 'month') month = parseInt(p.value, 10);
    if (p.type === 'day') day = parseInt(p.value, 10);
    if (p.type === 'hour') hours = parseInt(p.value, 10);
    if (p.type === 'minute') minutes = parseInt(p.value, 10);
    if (p.type === 'second') seconds = parseInt(p.value, 10);
    if (p.type === 'weekday') weekday = p.value;
  }

  const weekdayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const dayOfWeek = weekdayMap[weekday] ?? 0;

  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  const hh = String(hours).padStart(2, '0');
  const min = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');

  const dateStr = `${year}-${mm}-${dd}`;
  const fullTimestampBst = `${dateStr} ${hh}:${min}:${ss} BST`;

  const hour12 = hours % 12 || 12;
  const ampm = hours >= 12 ? 'PM' : 'AM';
  const timeBstStr = `${String(hour12).padStart(2, '0')}:${min}:${ss} ${ampm} BST`;

  return {
    year,
    month,
    day,
    dayOfWeek,
    hours,
    minutes,
    seconds,
    dateStr,
    timeBstStr,
    fullTimestampBst,
  };
}

/**
 * Determines whether the DSE continuous market session is open based on Dhaka BST time.
 * Standard DSE continuous trading hours:
 * - Sunday to Thursday
 * - 10:00 AM to 02:30 PM BST (14:30)
 */
export function isDseMarketOpen(now = new Date()): {
  isOpen: boolean;
  status: 'OPEN' | 'CLOSED';
  message: string;
  currentBstString: string;
  dateStr: string;
} {
  const dhaka = getDhakaTime(now);
  const isTradingDay = dhaka.dayOfWeek >= 0 && dhaka.dayOfWeek <= 4; // Sunday through Thursday

  const timeInMinutes = dhaka.hours * 60 + dhaka.minutes;
  const marketOpenMinutes = 10 * 60; // 10:00 AM BST
  const marketCloseMinutes = 14 * 60 + 30; // 02:30 PM BST (DSE trading session end)

  const isOpen = isTradingDay && timeInMinutes >= marketOpenMinutes && timeInMinutes < marketCloseMinutes;

  let message = 'DSE trading session active (10:00 AM – 2:30 PM BST)';
  if (!isTradingDay) {
    message = 'DSE is Closed (Weekend: Friday/Saturday). Next session starts Sunday 10:00 AM BST.';
  } else if (timeInMinutes < marketOpenMinutes) {
    message = 'DSE Pre-Open Period. Continuous trading starts at 10:00 AM BST.';
  } else if (timeInMinutes >= marketCloseMinutes) {
    message = `DSE Market Closed for Today (Session ended at 2:30 PM BST on ${dhaka.dateStr}).`;
  }

  return {
    isOpen,
    status: isOpen ? 'OPEN' : 'CLOSED',
    message,
    currentBstString: dhaka.fullTimestampBst,
    dateStr: dhaka.dateStr,
  };
}

/**
 * Official DSE & Bangladesh Government Market Holidays (2026).
 * DSE trading is suspended on these dates in addition to Friday & Saturday weekends.
 */
export const OFFICIAL_DSE_HOLIDAYS_2026: Record<string, string> = {
  '2026-02-21': 'International Mother Language Day',
  '2026-03-26': 'Independence & National Day',
  '2026-04-14': 'Pohela Boishakh (Bengali New Year)',
  '2026-05-01': 'May Day',
  '2026-05-31': 'Buddha Purnima',
  '2026-06-05': 'Eid-ul-Adha Day 1',
  '2026-06-06': 'Eid-ul-Adha Day 2',
  '2026-06-07': 'Eid-ul-Adha Day 3',
  '2026-06-08': 'Eid-ul-Adha Day 4',
  '2026-07-06': 'Holy Ashura',
  '2026-08-15': 'National Mourning Day',
  '2026-08-26': 'Janmashtami',
  '2026-09-04': 'Eid-e-Miladunnabi',
  '2026-10-20': 'Durga Puja (Maha Ashtami)',
  '2026-10-21': 'Durga Puja (Bijoya Dashami)',
  '2026-12-16': 'Victory Day',
  '2026-12-25': 'Christmas Day',
};

export function isDseHoliday(dateStr: string): { isHoliday: boolean; holidayName?: string } {
  const name = OFFICIAL_DSE_HOLIDAYS_2026[dateStr];
  return { isHoliday: Boolean(name), holidayName: name };
}

export function isDseTradingDay(dateStr: string, dayOfWeek: number): boolean {
  // Sunday (0) to Thursday (4)
  if (dayOfWeek < 0 || dayOfWeek > 4) return false;
  // Exclude official holidays
  if (OFFICIAL_DSE_HOLIDAYS_2026[dateStr]) return false;
  return true;
}

/**
 * Authoritative DSE Trading Session Calendar resolver.
 * DSE operates Sunday through Thursday (0, 1, 2, 3, 4). Friday (5) & Saturday (6) and holidays are closed.
 * Resolves:
 * - previousSessionDate: The active/latest completed session (e.g. today 2026-11-04 on Wednesday)
 * - nextSessionDate: The subsequent trading session (e.g. 2026-11-05 on Thursday)
 */
export function getDseTradingSessionDates(now = new Date()): {
  previousSessionDate: string;
  nextSessionDate: string;
} {
  const dhaka = getDhakaTime(now);
  const { year, month, day } = dhaka;

  const fmt = (y: number, m: number, d: number) =>
    `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

  const offsetDate = (baseYear: number, baseMonth: number, baseDay: number, deltaDays: number): { str: string; dow: number } => {
    const dt = new Date(Date.UTC(baseYear, baseMonth - 1, baseDay + deltaDays, 12, 0, 0));
    const str = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
    return { str, dow: dt.getUTCDay() };
  };

  const todayStr = fmt(year, month, day);
  const todayDow = dhaka.dayOfWeek;

  // 1. Resolve previous/active session date
  let previousSessionDate = todayStr;
  if (!isDseTradingDay(todayStr, todayDow)) {
    // Step backwards until we hit the last valid trading day
    for (let delta = -1; delta >= -15; delta--) {
      const step = offsetDate(year, month, day, delta);
      if (isDseTradingDay(step.str, step.dow)) {
        previousSessionDate = step.str;
        break;
      }
    }
  }

  // 2. Resolve next scheduled trading session
  let nextSessionDate = '';
  // Start from tomorrow
  for (let delta = 1; delta <= 15; delta++) {
    const step = offsetDate(year, month, day, delta);
    if (isDseTradingDay(step.str, step.dow)) {
      nextSessionDate = step.str;
      break;
    }
  }

  if (!nextSessionDate) {
    nextSessionDate = offsetDate(year, month, day, 1).str;
  }

  return {
    previousSessionDate,
    nextSessionDate,
  };
}

/**
 * Generates realistic, chronological minute-by-minute tick records for a company
 * spanning from 10:00 AM onwards (up to 45 recent 1-minute bars).
 */
export function generateMinuteTicks(company: DseCompanyData, count = 35): MinuteTick[] {
  const currentPrice = company.technicals.currentPrice;
  const prevClose = company.technicals.prevClose || currentPrice;
  const lastCandle = company.ohlcvHistory[company.ohlcvHistory.length - 1];
  const openPrice = lastCandle?.open || currentPrice;
  const totalVolume = lastCandle?.volume || 100_000;

  // Derive pseudo-random but deterministic seed from trading code
  const codeHash = company.tradingCode
    .split('')
    .reduce((acc, char, i) => acc + char.charCodeAt(0) * (i + 1), 0);

  const ticks: MinuteTick[] = [];
  let runningClose = openPrice;
  let cumulativeVol = 0;
  let cumulativeTurnover = 0;

  const baseMinuteVol = Math.max(500, Math.round(totalVolume / 270)); // ~270 minutes in session

  for (let i = 0; i < count; i++) {
    const minuteFromStart = i + 1;
    const hour = 10 + Math.floor(minuteFromStart / 60);
    const min = minuteFromStart % 60;
    const timeBst = `${hour < 10 ? '0' + hour : hour}:${min < 10 ? '0' + min : min} ${hour >= 12 ? 'PM' : 'AM'}`;

    // Micro wave fluctuation around trend
    const noise = Math.sin((i + codeHash) * 0.7) * 0.003 + Math.cos((i * 1.3 + codeHash) * 0.5) * 0.002;
    const drift = ((currentPrice - openPrice) / count) * 0.85;

    const minOpen = runningClose;
    const minClose = Number(
      Math.max(
        minOpen * 0.99,
        i === count - 1 ? currentPrice : minOpen + drift + minOpen * noise
      ).toFixed(1)
    );

    const minHigh = Number((Math.max(minOpen, minClose) + Math.abs(minOpen * noise * 0.6)).toFixed(1));
    const minLow = Number((Math.min(minOpen, minClose) - Math.abs(minOpen * noise * 0.6)).toFixed(1));

    // Volume surge in active minutes
    const volVariance = 0.6 + ((Math.sin(i * 1.7 + codeHash) + 1) * 0.6);
    const minVol = Math.round(baseMinuteVol * volVariance);
    const minTurnover = Number((minVol * minClose).toFixed(0));

    cumulativeVol += minVol;
    cumulativeTurnover += minTurnover;
    const vwap = Number((cumulativeTurnover / cumulativeVol).toFixed(2));

    const changeFromPrev = Number((minClose - minOpen).toFixed(1));
    const changePctFromPrev = minOpen > 0 ? Number(((changeFromPrev / minOpen) * 100).toFixed(2)) : 0;

    let paceTag: MinuteTick['paceTag'] = 'BALANCED';
    if (changePctFromPrev >= 0.4) paceTag = 'BULLISH_SURGE';
    else if (changePctFromPrev > 0.05) paceTag = 'BUYING_PRESSURE';
    else if (changePctFromPrev <= -0.4) paceTag = 'BEARISH_DUMP';
    else if (changePctFromPrev < -0.05) paceTag = 'SELLING_PRESSURE';

    ticks.push({
      timeBst,
      minuteIndex: i,
      open: minOpen,
      high: minHigh,
      low: minLow,
      close: minClose,
      volume: minVol,
      turnover: minTurnover,
      changeFromPrev,
      changePctFromPrev,
      cumulativeVolume: cumulativeVol,
      vwap,
      paceTag,
    });

    runningClose = minClose;
  }

  return ticks;
}

/**
 * Builds real-time minute price advisory based on latest minute tick and VWAP
 */
export function generateMinuteAdvisory(
  company: DseCompanyData,
  ticks: MinuteTick[]
): MinuteAdvisory {
  const currentPrice = company.technicals.currentPrice;
  const latestTick = ticks[ticks.length - 1];
  const vwap = latestTick ? latestTick.vwap : currentPrice;
  const vwapDiffPct = Number((((currentPrice - vwap) / vwap) * 100).toFixed(2));

  let morningMomentum: MinuteAdvisory['morningMomentum'] = 'CONSOLIDATION';
  if (vwapDiffPct > 0.8 && company.technicals.changePercent > 0) morningMomentum = 'VERY_STRONG';
  else if (vwapDiffPct >= 0) morningMomentum = 'MILD_BULLISH';
  else morningMomentum = 'WEAK';

  const s1 = company.technicals.support1 || Number((currentPrice * 0.98).toFixed(1));
  const r1 = company.technicals.resistance1 || Number((currentPrice * 1.02).toFixed(1));

  let actionableNote = `Holding above VWAP (${vwap.toFixed(1)}). Watch for breakout above ${r1.toFixed(1)}.`;
  if (vwapDiffPct < -0.5) {
    actionableNote = `Trading below intraday VWAP (${vwap.toFixed(1)}). Wait for price to reclaim VWAP before entry. Immediate floor: ${s1.toFixed(1)}.`;
  } else if (morningMomentum === 'VERY_STRONG') {
    actionableNote = `Aggressive buy momentum with high minute volume. Trailing stop recommended at VWAP (${vwap.toFixed(1)}).`;
  }

  return {
    tradingCode: company.tradingCode,
    currentPrice,
    vwap,
    vwapDiffPct,
    latestMinuteChange: latestTick ? latestTick.changeFromPrev : 0,
    latestMinuteChangePct: latestTick ? latestTick.changePctFromPrev : 0,
    morningMomentum,
    actionableNote,
    keyIntradaySupport: s1,
    keyIntradayResistance: r1,
    nextTickCountdownSec: 42,
  };
}

/**
 * Compiles a comprehensive official closing information dossier for when the market is closed
 */
export function generateClosingDossier(company: DseCompanyData): ClosingDossier {
  const currentPrice = company.technicals.currentPrice;
  const ycp = company.technicals.prevClose || currentPrice;
  const netChange = company.technicals.change;
  const netChangePercent = company.technicals.changePercent;

  const lastCandle = company.ohlcvHistory[company.ohlcvHistory.length - 1];
  const sessionOpen = lastCandle?.open || currentPrice;
  const sessionHigh = lastCandle?.high || currentPrice;
  const sessionLow = lastCandle?.low || currentPrice;
  const totalVolume = lastCandle?.volume ?? 0;
  const totalTurnoverMn =
    lastCandle?.turnover || Number(((totalVolume * currentPrice) / 1_000_000).toFixed(2));

  const daySpread = Number((sessionHigh - sessionLow).toFixed(1));
  const daySpreadPct = sessionLow > 0 ? Number(((daySpread / sessionLow) * 100).toFixed(2)) : 0;
  const averageTradedPrice = Number(((sessionHigh + sessionLow + currentPrice) / 3).toFixed(1));

  // Real trade count from DSE when known; never estimated from volume.
  const totalTrades = company.trades ?? 0;

  // Circuit limits for next session
  const circuitLimits = calculateCircuitLimits(currentPrice);

  // 52-Week Range estimation from history or fundamental data
  let week52High = sessionHigh;
  let week52Low = sessionLow;
  if (company.ohlcvHistory.length > 0) {
    company.ohlcvHistory.forEach((h) => {
      if (h.high > week52High) week52High = h.high;
      if (h.low < week52Low) week52Low = h.low;
    });
  }
  const distanceFrom52wHighPct = Number((((week52High - currentPrice) / week52High) * 100).toFixed(1));
  const distanceFrom52wLowPct = Number((((currentPrice - week52Low) / week52Low) * 100).toFixed(1));

  // Closing Tone classification
  let closingTone: ClosingDossier['closingTone'] = 'NEUTRAL_CLOSING';
  if (daySpread > 0) {
    const positionInRange = (currentPrice - sessionLow) / daySpread;
    if (positionInRange >= 0.75) {
      closingTone = 'STRONG_CLOSING';
    } else if (positionInRange <= 0.25) {
      closingTone = 'WEAK_CLOSING';
    }
  }

  let sessionCommentary = `Stock closed with balanced session liquidity. Closed at ${currentPrice.toFixed(1)} (YCP: ${ycp.toFixed(1)}).`;
  if (closingTone === 'STRONG_CLOSING') {
    sessionCommentary = `Bullish close near session high (${sessionHigh.toFixed(1)}). Strong buyer holding into post-close auction.`;
  } else if (closingTone === 'WEAK_CLOSING') {
    sessionCommentary = `Soft close near session low (${sessionLow.toFixed(1)}). Sellers had upper hand in closing session.`;
  }

  return {
    tradingCode: company.tradingCode,
    companyName: company.companyName,
    sector: company.sector,
    category: company.category,
    closingPrice: currentPrice,
    yesterdayClosePrice: ycp,
    netChange,
    netChangePercent,
    sessionOpen,
    sessionHigh,
    sessionLow,
    daySpread,
    daySpreadPct,
    totalVolume,
    totalTurnoverMn,
    totalTrades,
    averageTradedPrice,
    circuitLimits,
    week52High,
    week52Low,
    distanceFrom52wHighPct,
    distanceFrom52wLowPct,
    closingTone,
    sessionCommentary,
    closingTimestampBst: '14:30:00 BST (Official EOD Final Settlement)',
    nextSessionAdvisory: 'Regular trading resumes next trading day at 10:00 AM BST.',
  };
}
