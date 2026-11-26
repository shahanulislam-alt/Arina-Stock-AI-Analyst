import { DseCompanyData } from '../types/dse.js';

export type RsiCategory = 'OVERSOLD' | 'BEARISH' | 'NEUTRAL' | 'BULLISH' | 'OVERBOUGHT' | 'UNKNOWN';

export interface RsiZoneInfo {
  category: RsiCategory;
  label: string;
  badgeText: string;
  badgeBg: string;
  badgeTextClass: string;
  badgeBorder: string;
  bgCell: string;
  textColor: string;
  barColor: string;
  description: string;
}

export interface RsiCompanyItem {
  tradingCode: string;
  companyName: string;
  sector: string;
  category: string;
  ltp: number;
  change: number;
  changePercent: number;
  volume: number;
  turnoverMn: number;
  relativeVolume: number;
  rsi: number | null;
  zone: RsiZoneInfo;
  trend: string;
}

export interface RsiSummaryStats {
  totalCompanies: number;
  oversoldCount: number; // RSI < 30
  overboughtCount: number; // RSI > 70
  neutralCount: number; // 30 <= RSI <= 70
  averageRsi: number | null;
  medianRsi: number | null;
  lowestRsiItem: { code: string; rsi: number } | null;
  highestRsiItem: { code: string; rsi: number } | null;
}

export type RsiFilterTab = 'ALL' | 'OVERSOLD' | 'OVERBOUGHT' | 'NEUTRAL';
export type RsiSortField = 'RSI_ASC' | 'RSI_DESC' | 'CHANGE_DESC' | 'VOLUME_DESC' | 'SYMBOL_ASC';

/**
 * Categorizes an RSI(14) value into standardized technical zones with visual styling.
 * Standard thresholds:
 * - < 30: Oversold (Bullish Reversal / Discount Zone)
 * - 30 to < 45: Bearish / Cooling Zone
 * - 45 to 55: Neutral / Consolidation Equilibrium
 * - > 55 to 70: Bullish Momentum
 * - > 70: Overbought (Pullback / Exhaustion Risk)
 */
export function getRsiZone(rsi: number | null): RsiZoneInfo {
  if (rsi === null || isNaN(rsi)) {
    return {
      category: 'UNKNOWN',
      label: 'Unknown',
      badgeText: 'NO DATA',
      badgeBg: 'bg-slate-800',
      badgeTextClass: 'text-slate-400',
      badgeBorder: 'border-slate-700',
      bgCell: 'bg-slate-900/60',
      textColor: 'text-slate-400',
      barColor: 'bg-slate-600',
      description: 'Insufficient historical data for 14-period RSI calculation',
    };
  }

  if (rsi < 30) {
    return {
      category: 'OVERSOLD',
      label: 'Oversold (<30)',
      badgeText: 'OVERSOLD',
      badgeBg: 'bg-emerald-950/80',
      badgeTextClass: 'text-emerald-300 font-bold',
      badgeBorder: 'border-emerald-500/60',
      bgCell: 'bg-emerald-950/30',
      textColor: 'text-emerald-400',
      barColor: 'bg-gradient-to-r from-emerald-500 to-teal-400',
      description: 'Strong potential discount zone. Watch for bullish reversal & divergence.',
    };
  }

  if (rsi < 45) {
    return {
      category: 'BEARISH',
      label: 'Weak / Pullback (30-45)',
      badgeText: 'WEAK',
      badgeBg: 'bg-slate-800',
      badgeTextClass: 'text-cyan-300',
      badgeBorder: 'border-cyan-800/40',
      bgCell: 'bg-slate-900/40',
      textColor: 'text-cyan-400',
      barColor: 'bg-cyan-500/70',
      description: 'Below 50 equilibrium; mild selling pressure or pullback phase.',
    };
  }

  if (rsi <= 55) {
    return {
      category: 'NEUTRAL',
      label: 'Neutral (45-55)',
      badgeText: 'EQUILIBRIUM',
      badgeBg: 'bg-slate-800',
      badgeTextClass: 'text-slate-300',
      badgeBorder: 'border-slate-700',
      bgCell: 'bg-slate-900/20',
      textColor: 'text-slate-200',
      barColor: 'bg-slate-500',
      description: 'Equilibrium zone between buyers and sellers. Sideways consolidation.',
    };
  }

  if (rsi <= 70) {
    return {
      category: 'BULLISH',
      label: 'Bullish Momentum (55-70)',
      badgeText: 'BULLISH',
      badgeBg: 'bg-amber-950/40',
      badgeTextClass: 'text-amber-300',
      badgeBorder: 'border-amber-700/50',
      bgCell: 'bg-amber-950/20',
      textColor: 'text-amber-300',
      barColor: 'bg-amber-400',
      description: 'Healthy upside momentum above centerline without extreme euphoria.',
    };
  }

  // rsi > 70
  return {
    category: 'OVERBOUGHT',
    label: 'Overbought (>70)',
    badgeText: 'OVERBOUGHT',
    badgeBg: 'bg-rose-950/80',
    badgeTextClass: 'text-rose-300 font-bold',
    badgeBorder: 'border-rose-500/60',
    bgCell: 'bg-rose-950/30',
    textColor: 'text-rose-400',
    barColor: 'bg-gradient-to-r from-orange-500 to-rose-500',
    description: 'High momentum zone prone to mean-reversion pullbacks or profit booking.',
  };
}

/**
 * Computes an enriched RSI item for each company in the dataset
 */
export function buildRsiCompanyItems(companies: DseCompanyData[]): RsiCompanyItem[] {
  return companies.map((c) => {
    const rsi = c.technicals?.rsi14 ?? null;
    const lastCandle = c.ohlcvHistory[c.ohlcvHistory.length - 1];
    const volume = lastCandle?.volume ?? 0;
    const ltp = c.technicals?.currentPrice ?? lastCandle?.close ?? 0;
    const change = c.technicals?.change ?? 0;
    const changePercent = c.technicals?.changePercent ?? 0;
    const turnoverMn = lastCandle?.turnover ?? Number(((volume * ltp) / 1_000_000).toFixed(2));

    return {
      tradingCode: c.tradingCode,
      companyName: c.companyName,
      sector: c.sector,
      category: c.category,
      ltp,
      change,
      changePercent,
      volume,
      turnoverMn,
      relativeVolume: c.technicals?.relativeVolume ?? 1.0,
      rsi,
      zone: getRsiZone(rsi),
      trend: c.technicals?.trend ?? 'SIDEWAYS',
    };
  });
}

/**
 * Calculates aggregate summary metrics across all companies for the RSI overview
 */
export function calculateRsiSummary(items: RsiCompanyItem[]): RsiSummaryStats {
  const validRsiItems = items.filter((i) => i.rsi !== null && !isNaN(i.rsi as number)) as (RsiCompanyItem & { rsi: number })[];
  
  const oversold = validRsiItems.filter((i) => i.rsi < 30);
  const overbought = validRsiItems.filter((i) => i.rsi > 70);
  const neutral = validRsiItems.filter((i) => i.rsi >= 30 && i.rsi <= 70);

  let averageRsi: number | null = null;
  let medianRsi: number | null = null;
  let lowestRsiItem: { code: string; rsi: number } | null = null;
  let highestRsiItem: { code: string; rsi: number } | null = null;

  if (validRsiItems.length > 0) {
    const sum = validRsiItems.reduce((acc, curr) => acc + curr.rsi, 0);
    averageRsi = Number((sum / validRsiItems.length).toFixed(1));

    const sortedByRsi = [...validRsiItems].sort((a, b) => a.rsi - b.rsi);
    lowestRsiItem = { code: sortedByRsi[0].tradingCode, rsi: sortedByRsi[0].rsi };
    highestRsiItem = { code: sortedByRsi[sortedByRsi.length - 1].tradingCode, rsi: sortedByRsi[sortedByRsi.length - 1].rsi };

    const mid = Math.floor(sortedByRsi.length / 2);
    if (sortedByRsi.length % 2 === 0) {
      medianRsi = Number(((sortedByRsi[mid - 1].rsi + sortedByRsi[mid].rsi) / 2).toFixed(1));
    } else {
      medianRsi = Number(sortedByRsi[mid].rsi.toFixed(1));
    }
  }

  return {
    totalCompanies: items.length,
    oversoldCount: oversold.length,
    overboughtCount: overbought.length,
    neutralCount: neutral.length,
    averageRsi,
    medianRsi,
    lowestRsiItem,
    highestRsiItem,
  };
}

/**
 * Filters and sorts RSI items by active tab, search term, and selected sort field
 */
export function filterAndSortRsiItems(
  items: RsiCompanyItem[],
  filterTab: RsiFilterTab,
  searchQuery: string,
  sortField: RsiSortField
): RsiCompanyItem[] {
  let result = [...items];

  // Tab filter
  if (filterTab === 'OVERSOLD') {
    result = result.filter((i) => i.rsi !== null && i.rsi < 30);
  } else if (filterTab === 'OVERBOUGHT') {
    result = result.filter((i) => i.rsi !== null && i.rsi > 70);
  } else if (filterTab === 'NEUTRAL') {
    result = result.filter((i) => i.rsi !== null && i.rsi >= 30 && i.rsi <= 70);
  }

  // Text search filter
  const query = searchQuery.trim().toLowerCase();
  if (query) {
    result = result.filter(
      (i) =>
        i.tradingCode.toLowerCase().includes(query) ||
        i.companyName.toLowerCase().includes(query) ||
        i.sector.toLowerCase().includes(query)
    );
  }

  // Sorting
  result.sort((a, b) => {
    switch (sortField) {
      case 'RSI_ASC': {
        const rsiA = a.rsi ?? 999;
        const rsiB = b.rsi ?? 999;
        return rsiA - rsiB;
      }
      case 'RSI_DESC': {
        const rsiA = a.rsi ?? -1;
        const rsiB = b.rsi ?? -1;
        return rsiB - rsiA;
      }
      case 'CHANGE_DESC':
        return b.changePercent - a.changePercent;
      case 'VOLUME_DESC':
        return b.volume - a.volume;
      case 'SYMBOL_ASC':
      default:
        return a.tradingCode.localeCompare(b.tradingCode);
    }
  });

  return result;
}
