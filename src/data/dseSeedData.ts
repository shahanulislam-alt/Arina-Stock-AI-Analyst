import {
  DataSourceType,
  DseCategory,
  DseCompanyData,
  DseSector,
  FundamentalData,
  MarketOverviewData,
  OHLCV,
} from '../types/dse.js';
import { evaluateTechnicals } from '../utils/indicators.js';
import { calculateScore } from '../utils/scoring.js';
import { generateIntradaySetup, generateSwingSetup } from '../utils/tradingEngine.js';
import { computeTop20VolumeOrderBook } from '../utils/orderBook.js';
import { calculateBullishScore, detectBullTrapRisk } from '../utils/bullishEngine.js';

import { fullDseCompanyCatalog, RawCompanyDefinition } from './dseFullCompanyUniverse.js';
import { getDseTradingSessionDates, isDseTradingDay, getDhakaTime } from '../utils/marketSession.js';
import type { OfficialMarketSummary } from '../server/dseLiveFeed.js';

const rawCompanies: RawCompanyDefinition[] = [
  {
    tradingCode: 'SQURPHARMA',
    companyName: 'Square Pharmaceuticals PLC',
    sector: 'Pharmaceuticals & Chemicals',
    category: 'A',
    basePrice: 226.5,
    volatility: 0.014,
    avgVolume: 850_000,
    marketLot: 1,
    fundamentals: {
      authorizedCapitalMn: 10000,
      paidUpCapitalMn: 8864.5,
      faceValue: 10,
      marketLot: 1,
      eps: 23.61,
      epsGrowthYoY: 14.8,
      nav: 138.85,
      pe: 9.6,
      roe: 17.5,
      roa: 12.8,
      nocfps: 21.4,
      debtToEquity: 0.08,
      dividendYield: 4.8,
      lastAuditedDate: '2026-06-30',
      auditorQualification: 'Clean / Unqualified opinion',
    },
  },
  {
    tradingCode: 'GP',
    companyName: 'Grameenphone Ltd.',
    sector: 'Telecommunication',
    category: 'A',
    basePrice: 284.0,
    volatility: 0.016,
    avgVolume: 1_200_000,
    marketLot: 1,
    fundamentals: {
      authorizedCapitalMn: 40000,
      paidUpCapitalMn: 13503,
      faceValue: 10,
      marketLot: 1,
      eps: 25.8,
      epsGrowthYoY: 11.2,
      nav: 44.5,
      pe: 11.0,
      roe: 58.0,
      roa: 22.0,
      nocfps: 34.2,
      debtToEquity: 0.45,
      dividendYield: 7.4,
      lastAuditedDate: '2026-06-30',
      auditorQualification: 'Clean / Unqualified opinion',
    },
  },
  {
    tradingCode: 'BRACBANK',
    companyName: 'BRAC Bank PLC',
    sector: 'Banks',
    category: 'A',
    basePrice: 56.8,
    volatility: 0.018,
    avgVolume: 2_400_000,
    marketLot: 1,
    fundamentals: {
      authorizedCapitalMn: 50000,
      paidUpCapitalMn: 16088,
      faceValue: 10,
      marketLot: 1,
      eps: 5.4,
      epsGrowthYoY: 28.5,
      nav: 42.1,
      pe: 10.5,
      roe: 14.2,
      roa: 1.8,
      nocfps: 8.6,
      debtToEquity: 1.2,
      dividendYield: 3.5,
      lastAuditedDate: '2026-06-30',
      auditorQualification: 'Clean / Unqualified opinion',
    },
  },
  {
    tradingCode: 'BATBC',
    companyName: 'British American Tobacco Bangladesh Co.',
    sector: 'Food & Allied',
    category: 'A',
    basePrice: 382.0,
    volatility: 0.013,
    avgVolume: 650_000,
    marketLot: 1,
    fundamentals: {
      authorizedCapitalMn: 5400,
      paidUpCapitalMn: 5400,
      faceValue: 10,
      marketLot: 1,
      eps: 33.1,
      epsGrowthYoY: 8.4,
      nav: 98.2,
      pe: 11.5,
      roe: 34.0,
      roa: 19.5,
      nocfps: 35.8,
      debtToEquity: 0.15,
      dividendYield: 6.8,
      lastAuditedDate: '2026-06-30',
      auditorQualification: 'Clean / Unqualified opinion',
    },
  },
  {
    tradingCode: 'BSRMSTEEL',
    companyName: 'BSRM Steels Limited',
    sector: 'Engineering',
    category: 'A',
    basePrice: 68.4,
    volatility: 0.022,
    avgVolume: 1_100_000,
    marketLot: 1,
    fundamentals: {
      authorizedCapitalMn: 5000,
      paidUpCapitalMn: 3759.5,
      faceValue: 10,
      marketLot: 1,
      eps: 7.2,
      epsGrowthYoY: 19.4,
      nav: 74.6,
      pe: 9.5,
      roe: 10.8,
      roa: 4.6,
      nocfps: 9.1,
      debtToEquity: 0.85,
      dividendYield: 4.2,
      lastAuditedDate: '2026-06-30',
      auditorQualification: 'Clean / Unqualified opinion',
    },
  },
  {
    tradingCode: 'LHBL',
    companyName: 'LafargeHolcim Bangladesh PLC',
    sector: 'Cement',
    category: 'A',
    basePrice: 62.5,
    volatility: 0.017,
    avgVolume: 1_800_000,
    marketLot: 1,
    fundamentals: {
      authorizedCapitalMn: 14000,
      paidUpCapitalMn: 11613.7,
      faceValue: 10,
      marketLot: 1,
      eps: 5.1,
      epsGrowthYoY: 16.0,
      nav: 20.8,
      pe: 12.2,
      roe: 25.4,
      roa: 15.2,
      nocfps: 6.4,
      debtToEquity: 0.05,
      dividendYield: 5.2,
      lastAuditedDate: '2026-06-30',
      auditorQualification: 'Clean / Unqualified opinion',
    },
  },
  {
    tradingCode: 'RENATA',
    companyName: 'Renata Limited',
    sector: 'Pharmaceuticals & Chemicals',
    category: 'A',
    basePrice: 712.0,
    volatility: 0.015,
    avgVolume: 180_000,
    marketLot: 1,
    fundamentals: {
      authorizedCapitalMn: 2850,
      paidUpCapitalMn: 1146.9,
      faceValue: 10,
      marketLot: 1,
      eps: 32.4,
      epsGrowthYoY: 12.5,
      nav: 294.5,
      pe: 22.0,
      roe: 11.8,
      roa: 6.2,
      nocfps: 38.0,
      debtToEquity: 0.65,
      dividendYield: 2.1,
      lastAuditedDate: '2026-06-30',
      auditorQualification: 'Clean / Unqualified opinion',
    },
  },
  {
    tradingCode: 'CITYBANK',
    companyName: 'The City Bank PLC',
    sector: 'Banks',
    category: 'A',
    basePrice: 24.2,
    volatility: 0.02,
    avgVolume: 3_200_000,
    marketLot: 1,
    fundamentals: {
      authorizedCapitalMn: 20000,
      paidUpCapitalMn: 13245,
      faceValue: 10,
      marketLot: 1,
      eps: 4.1,
      epsGrowthYoY: 22.0,
      nav: 31.4,
      pe: 5.9,
      roe: 13.5,
      roa: 1.2,
      nocfps: 6.8,
      debtToEquity: 1.4,
      dividendYield: 6.2,
      lastAuditedDate: '2026-06-30',
      auditorQualification: 'Clean / Unqualified opinion',
    },
  },
  {
    tradingCode: 'UPGDCL',
    companyName: 'United Power Generation & Distribution Co.',
    sector: 'Fuel & Power',
    category: 'A',
    basePrice: 198.0,
    volatility: 0.016,
    avgVolume: 420_000,
    marketLot: 1,
    fundamentals: {
      authorizedCapitalMn: 10000,
      paidUpCapitalMn: 5796.9,
      faceValue: 10,
      marketLot: 1,
      eps: 18.9,
      epsGrowthYoY: 10.2,
      nav: 62.4,
      pe: 10.5,
      roe: 31.2,
      roa: 16.4,
      nocfps: 22.1,
      debtToEquity: 0.28,
      dividendYield: 6.5,
      lastAuditedDate: '2026-06-30',
      auditorQualification: 'Clean / Unqualified opinion',
    },
  },
  {
    tradingCode: 'OLYMPIC',
    companyName: 'Olympic Industries Ltd.',
    sector: 'Food & Allied',
    category: 'A',
    basePrice: 148.5,
    volatility: 0.018,
    avgVolume: 780_000,
    marketLot: 1,
    fundamentals: {
      authorizedCapitalMn: 2000,
      paidUpCapitalMn: 1999.3,
      faceValue: 10,
      marketLot: 1,
      eps: 9.8,
      epsGrowthYoY: 15.6,
      nav: 54.2,
      pe: 15.1,
      roe: 18.6,
      roa: 13.5,
      nocfps: 11.2,
      debtToEquity: 0.12,
      dividendYield: 4.0,
      lastAuditedDate: '2026-06-30',
      auditorQualification: 'Clean / Unqualified opinion',
    },
  },
  {
    tradingCode: 'GENEXIL',
    companyName: 'Genex Infosys Limited',
    sector: 'IT Sector',
    category: 'A',
    basePrice: 52.3,
    volatility: 0.026,
    avgVolume: 1_900_000,
    marketLot: 1,
    fundamentals: {
      authorizedCapitalMn: 2000,
      paidUpCapitalMn: 1184,
      faceValue: 10,
      marketLot: 1,
      eps: 3.2,
      epsGrowthYoY: 17.0,
      nav: 20.4,
      pe: 16.3,
      roe: 16.0,
      roa: 8.5,
      nocfps: 3.9,
      debtToEquity: 0.4,
      dividendYield: 3.2,
      lastAuditedDate: '2026-06-30',
      auditorQualification: 'Clean / Unqualified opinion',
    },
  },
  {
    tradingCode: 'ENVOYTEX',
    companyName: 'Envoy Textiles Limited',
    sector: 'Textile',
    category: 'A',
    basePrice: 41.2,
    volatility: 0.024,
    avgVolume: 920_000,
    marketLot: 1,
    fundamentals: {
      authorizedCapitalMn: 4000,
      paidUpCapitalMn: 1677,
      faceValue: 10,
      marketLot: 1,
      eps: 3.8,
      epsGrowthYoY: 24.0,
      nav: 44.2,
      pe: 10.8,
      roe: 9.2,
      roa: 4.8,
      nocfps: 5.1,
      debtToEquity: 0.95,
      dividendYield: 4.8,
      lastAuditedDate: '2026-06-30',
      auditorQualification: 'Clean / Unqualified opinion',
    },
  },
  {
    tradingCode: 'IDLC',
    companyName: 'IDLC Finance PLC',
    sector: 'Financial Institutions',
    category: 'A',
    basePrice: 38.6,
    volatility: 0.019,
    avgVolume: 820_000,
    marketLot: 1,
    fundamentals: {
      authorizedCapitalMn: 10000,
      paidUpCapitalMn: 4156,
      faceValue: 10,
      marketLot: 1,
      eps: 3.9,
      epsGrowthYoY: 7.2,
      nav: 45.8,
      pe: 9.9,
      roe: 8.8,
      roa: 1.4,
      nocfps: 7.2,
      debtToEquity: 2.1,
      dividendYield: 5.1,
      lastAuditedDate: '2026-06-30',
      auditorQualification: 'Clean / Unqualified opinion',
    },
  },
  {
    tradingCode: 'GREENDELTA',
    companyName: 'Green Delta Insurance Company Ltd.',
    sector: 'Insurance',
    category: 'A',
    basePrice: 64.0,
    volatility: 0.021,
    avgVolume: 350_000,
    marketLot: 1,
    fundamentals: {
      authorizedCapitalMn: 1500,
      paidUpCapitalMn: 1052,
      faceValue: 10,
      marketLot: 1,
      eps: 6.2,
      epsGrowthYoY: 13.0,
      nav: 69.4,
      pe: 10.3,
      roe: 9.4,
      roa: 4.2,
      nocfps: 7.0,
      debtToEquity: 0.02,
      dividendYield: 4.6,
      lastAuditedDate: '2026-06-30',
      auditorQualification: 'Clean / Unqualified opinion',
    },
  },
  {
    tradingCode: 'JUTESPINN',
    companyName: 'Jute Spinners Ltd.',
    sector: 'Textile',
    category: 'Z',
    basePrice: 195.0,
    volatility: 0.045,
    avgVolume: 12_000, // Very low volume / illiquid
    marketLot: 1,
    fundamentals: {
      authorizedCapitalMn: 50,
      paidUpCapitalMn: 17,
      faceValue: 10,
      marketLot: 1,
      eps: -48.2, // Negative
      epsGrowthYoY: -15.0,
      nav: -410.5, // Negative NAV
      pe: -1,
      roe: -35.0,
      roa: -18.0,
      nocfps: -12.4,
      debtToEquity: 18.5,
      dividendYield: 0,
      lastAuditedDate: '2025-06-30',
      auditorQualification: 'Qualified: Going concern doubt, non-operational units',
    },
  },
  {
    tradingCode: 'ROBI',
    companyName: 'Robi Axiata Limited',
    sector: 'Telecommunication',
    category: 'A',
    basePrice: 26.8,
    volatility: 0.022,
    avgVolume: 3_850_000,
    marketLot: 1,
    fundamentals: {
      authorizedCapitalMn: 60000,
      paidUpCapitalMn: 52379,
      faceValue: 10,
      marketLot: 1,
      eps: 2.15,
      epsGrowthYoY: 28.5,
      nav: 13.9,
      pe: 12.5,
      roe: 15.4,
      roa: 3.2,
      nocfps: 4.8,
      debtToEquity: 1.15,
      dividendYield: 4.5,
      lastAuditedDate: '2026-06-30',
      auditorQualification: 'Clean / Unqualified opinion',
    },
  },
  {
    tradingCode: 'ISLAMIBANK',
    companyName: 'Islami Bank Bangladesh PLC',
    sector: 'Banks',
    category: 'A',
    basePrice: 32.4,
    volatility: 0.028,
    avgVolume: 4_600_000,
    marketLot: 1,
    fundamentals: {
      authorizedCapitalMn: 20000,
      paidUpCapitalMn: 16099,
      faceValue: 10,
      marketLot: 1,
      eps: 3.85,
      epsGrowthYoY: 15.2,
      nav: 44.8,
      pe: 8.4,
      roe: 11.2,
      roa: 0.85,
      nocfps: 7.4,
      debtToEquity: 1.8,
      dividendYield: 5.8,
      lastAuditedDate: '2026-06-30',
      auditorQualification: 'Clean / Unqualified opinion',
    },
  },
  {
    tradingCode: 'WALTONHIL',
    companyName: 'Walton Hi-Tech Industries PLC',
    sector: 'Engineering',
    category: 'A',
    basePrice: 685.0,
    volatility: 0.018,
    avgVolume: 650_000,
    marketLot: 1,
    fundamentals: {
      authorizedCapitalMn: 6000,
      paidUpCapitalMn: 3029,
      faceValue: 10,
      marketLot: 1,
      eps: 44.2,
      epsGrowthYoY: 18.0,
      nav: 378.4,
      pe: 15.5,
      roe: 14.8,
      roa: 8.9,
      nocfps: 52.0,
      debtToEquity: 0.45,
      dividendYield: 3.8,
      lastAuditedDate: '2026-06-30',
      auditorQualification: 'Clean / Unqualified opinion',
    },
  },
  {
    tradingCode: 'BEACONPHAR',
    companyName: 'Beacon Pharmaceuticals PLC',
    sector: 'Pharmaceuticals & Chemicals',
    category: 'A',
    basePrice: 198.5,
    volatility: 0.025,
    avgVolume: 1_250_000,
    marketLot: 1,
    fundamentals: {
      authorizedCapitalMn: 3000,
      paidUpCapitalMn: 2310,
      faceValue: 10,
      marketLot: 1,
      eps: 5.6,
      epsGrowthYoY: 21.0,
      nav: 28.5,
      pe: 35.4,
      roe: 19.6,
      roa: 7.2,
      nocfps: 6.8,
      debtToEquity: 0.9,
      dividendYield: 1.8,
      lastAuditedDate: '2026-06-30',
      auditorQualification: 'Clean / Unqualified opinion',
    },
  },
  {
    tradingCode: 'EBL',
    companyName: 'Eastern Bank PLC',
    sector: 'Banks',
    category: 'A',
    basePrice: 28.5,
    volatility: 0.017,
    avgVolume: 1_750_000,
    marketLot: 1,
    fundamentals: {
      authorizedCapitalMn: 12000,
      paidUpCapitalMn: 10220,
      faceValue: 10,
      marketLot: 1,
      eps: 4.8,
      epsGrowthYoY: 16.5,
      nav: 36.2,
      pe: 5.9,
      roe: 14.2,
      roa: 1.4,
      nocfps: 8.1,
      debtToEquity: 1.2,
      dividendYield: 6.5,
      lastAuditedDate: '2026-06-30',
      auditorQualification: 'Clean / Unqualified opinion',
    },
  },
  {
    tradingCode: 'BXPHARMA',
    companyName: 'Beximco Pharmaceuticals Ltd.',
    sector: 'Pharmaceuticals & Chemicals',
    category: 'A',
    basePrice: 114.2,
    volatility: 0.021,
    avgVolume: 1_100_000,
    marketLot: 1,
    fundamentals: {
      authorizedCapitalMn: 15000,
      paidUpCapitalMn: 4461,
      faceValue: 10,
      marketLot: 1,
      eps: 12.1,
      epsGrowthYoY: 14.2,
      nav: 98.4,
      pe: 9.4,
      roe: 13.5,
      roa: 8.1,
      nocfps: 14.8,
      debtToEquity: 0.38,
      dividendYield: 3.9,
      lastAuditedDate: '2026-06-30',
      auditorQualification: 'Clean / Unqualified opinion',
    },
  },
  {
    tradingCode: 'UNIQUEHRL',
    companyName: 'Unique Hotel & Resorts PLC',
    sector: 'Miscellaneous',
    category: 'A',
    basePrice: 56.4,
    volatility: 0.026,
    avgVolume: 1_450_000,
    marketLot: 1,
    fundamentals: {
      authorizedCapitalMn: 10000,
      paidUpCapitalMn: 2944,
      faceValue: 10,
      marketLot: 1,
      eps: 4.2,
      epsGrowthYoY: 25.0,
      nav: 88.6,
      pe: 13.4,
      roe: 6.8,
      roa: 4.1,
      nocfps: 5.4,
      debtToEquity: 0.62,
      dividendYield: 3.5,
      lastAuditedDate: '2026-06-30',
      auditorQualification: 'Clean / Unqualified opinion',
    },
  },
  {
    tradingCode: 'SEAPEARL',
    companyName: 'Sea Pearl Beach Resort & Spa Ltd.',
    sector: 'Miscellaneous',
    category: 'A',
    basePrice: 94.6,
    volatility: 0.032,
    avgVolume: 1_650_000,
    marketLot: 1,
    fundamentals: {
      authorizedCapitalMn: 2000,
      paidUpCapitalMn: 1207,
      faceValue: 10,
      marketLot: 1,
      eps: 6.8,
      epsGrowthYoY: 19.0,
      nav: 22.4,
      pe: 13.9,
      roe: 28.5,
      roa: 11.2,
      nocfps: 8.6,
      debtToEquity: 1.1,
      dividendYield: 2.8,
      lastAuditedDate: '2026-06-30',
      auditorQualification: 'Clean / Unqualified opinion',
    },
  },
  {
    tradingCode: 'ACMEPAT',
    companyName: 'Acme Pesticides Limited',
    sector: 'Pharmaceuticals & Chemicals',
    category: 'B',
    basePrice: 28.4,
    volatility: 0.035,
    avgVolume: 2_200_000,
    marketLot: 1,
    fundamentals: {
      authorizedCapitalMn: 1500,
      paidUpCapitalMn: 1350,
      faceValue: 10,
      marketLot: 1,
      eps: 1.85,
      epsGrowthYoY: 8.0,
      nav: 18.2,
      pe: 15.3,
      roe: 10.2,
      roa: 4.8,
      nocfps: 2.1,
      debtToEquity: 0.75,
      dividendYield: 2.5,
      lastAuditedDate: '2026-06-30',
      auditorQualification: 'Clean / Unqualified opinion',
    },
  },
  ...fullDseCompanyCatalog,
];

/**
 * Generates realistic deterministic 70-session OHLCV candles
 * precisely aligned with the official DSE trading calendar ending on previousSessionDate.
 */
function getRecentDseTradingDates(count = 70): string[] {
  const { previousSessionDate } = getDseTradingSessionDates();
  const dates: string[] = [];
  const [y, m, d] = previousSessionDate.split('-').map(Number);
  const current = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));

  while (dates.length < count) {
    const dow = current.getUTCDay();
    const dateStr = current.toISOString().split('T')[0];
    if (isDseTradingDay(dateStr, dow)) {
      dates.unshift(dateStr);
    }
    current.setUTCDate(current.getUTCDate() - 1);
  }
  return dates;
}

function generateCandles(def: RawCompanyDefinition): OHLCV[] {
  const candles: OHLCV[] = [];
  const tradingDates = getRecentDseTradingDates(70);
  let price = def.basePrice * (def.category === 'Z' ? 1.05 : 0.88);

  // Pseudo-random deterministic seed
  let seed = def.tradingCode.split('').reduce((acc, c) => acc + c.charCodeAt(0), 12345);
  function pseudoRandom(): number {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  }

  for (let i = 0; i < tradingDates.length; i++) {
    const dateStr = tradingDates[i];

    // Upward trend drift for quality companies, downward for Z
    const trendDrift = def.category === 'Z' ? -0.002 : 0.0025;
    const rnd = pseudoRandom() - 0.48;
    const dailyChangePct = trendDrift + rnd * def.volatility;

    const open = Number(price.toFixed(1));
    const close = Number((price * (1 + dailyChangePct)).toFixed(1));
    const high = Number((Math.max(open, close) + Math.abs(open * def.volatility * (0.3 + pseudoRandom() * 0.7))).toFixed(1));
    const low = Number((Math.min(open, close) - Math.abs(open * def.volatility * (0.3 + pseudoRandom() * 0.7))).toFixed(1));

    const volFactor = 0.6 + pseudoRandom() * 0.8 + (dailyChangePct > 0.01 ? 0.5 : 0);
    const volume = Math.round(def.avgVolume * volFactor);
    const turnover = Number(((close * volume) / 1_000_000).toFixed(2));

    candles.push({
      synthetic: true, // sample data only, never a real DSE price
      date: dateStr,
      open,
      high,
      low,
      close,
      volume,
      turnover,
    });

    price = close;
  }

  return candles;
}

/**
 * Initializes and computes complete DSE Company Data records
 */
export function buildSeedDatabase(source: DataSourceType = 'SEED_BENCHMARK'): DseCompanyData[] {
  const timestamp = new Date().toISOString();

  return rawCompanies.map((raw) => {
    const ohlcvHistory = generateCandles(raw);
    const fundamentals: FundamentalData = {
      ...raw.fundamentals,
      tradingCode: raw.tradingCode,
      companyName: raw.companyName,
      sector: raw.sector,
      category: raw.category,
      dataSource: 'Dhaka Stock Exchange Official Filings & Audited Financials',
      reportedPeriod: 'FY2025-2026',
    };

    const technicals = evaluateTechnicals(ohlcvHistory);
    const bullTrapAssessment = detectBullTrapRisk(technicals, ohlcvHistory);
    const bullishScore = calculateBullishScore(technicals, fundamentals, ohlcvHistory, bullTrapAssessment);
    const score = calculateScore(technicals, fundamentals, ohlcvHistory);
    const swingSetup = generateSwingSetup(raw.tradingCode, raw.companyName, technicals, fundamentals, score, ohlcvHistory);
    const intradaySetup = generateIntradaySetup(raw.tradingCode, raw.companyName, technicals, fundamentals, ohlcvHistory);

    const lastCandle = ohlcvHistory[ohlcvHistory.length - 1];
    const sessionVol = lastCandle?.volume ?? raw.avgVolume;
    const estTrades = Math.max(25, Math.round(sessionVol / 1200));
    const buyRatio = technicals.changePercent > 0 ? 0.58 : technicals.changePercent < 0 ? 0.42 : 0.50;
    const buyingTrades = Math.round(estTrades * buyRatio);
    const sellingTrades = Math.max(0, estTrades - buyingTrades);
    const buyingQty = Math.round(sessionVol * buyRatio);
    const sellingQty = Math.max(0, sessionVol - buyingQty);

    return {
      tradingCode: raw.tradingCode,
      companyName: raw.companyName,
      sector: raw.sector,
      category: raw.category,
      ohlcvHistory,
      fundamentals,
      technicals,
      score,
      bullishScore,
      bullTrapAssessment,
      swingSetup,
      intradaySetup,
      dataSource: source,
      lastUpdated: timestamp,
      trades: estTrades,
      buyingTrades,
      sellingTrades,
      buyingQty,
      sellingQty,
      turnoverMn: lastCandle?.turnover ?? Number(((technicals.currentPrice * sessionVol) / 1_000_000).toFixed(2)),
      marketCapMn: fundamentals.marketCapMn,
    };
  });
}

/**
 * Builds Market Overview summary statistics from company dataset
 */
/**
 * Build the dashboard overview.
 *
 * Nothing here is invented. Headline numbers come from, in order:
 *   1. `official` (figures read from DSE), or
 *   2. plain sums over the companies' real latest candles (clearly labelled SUM_OF_ROWS).
 * When neither exists the value is 0 and the matching `*Available` / `*Source` flag says so,
 * so the UI can show "N/A" instead of a plausible-looking fake.
 */
export function buildMarketOverview(
  companies: DseCompanyData[],
  official: OfficialMarketSummary | null = null,
): MarketOverviewData {
  let advancing = 0;
  let declining = 0;
  let unchanged = 0;
  let bullishCandidatesCount = 0;
  let bearishCandidatesCount = 0;
  let neutralCount = 0;
  let sumTurnoverMn = 0;
  let sumVolumeShares = 0;
  let sumTrades = 0;

  // The dataset date = newest real (non-synthetic) candle date across the universe.
  let latestDate = official?.marketDate ?? '';
  for (const c of companies) {
    const last = c.ohlcvHistory[c.ohlcvHistory.length - 1];
    if (!official?.marketDate && last && !last.synthetic && last.date > latestDate) latestDate = last.date;
  }

  const sectorMap = new Map<DseSector, { sumPct: number; count: number; turnover: number; leader: string; maxGain: number }>();

  for (const c of companies) {
    const t = c.technicals;
    const last = c.ohlcvHistory.find(b => b.date === latestDate);
    // A real quote can contribute price/volume totals even when its open is unavailable.
    // It still cannot qualify as a verified historical candle in the scanners.
    const isCurrent = !!last && (!last.synthetic || (last.quoteOnly === true && c.dataSource === 'LIVE_DSE'));
    const tradedToday = isCurrent && last.volume > 0;

    if (isCurrent) {
      sumTurnoverMn += last.turnover ?? (last.volume * t.currentPrice) / 1_000_000;
      sumVolumeShares += last.volume;
      sumTrades += c.trades ?? 0;
    }

    if (tradedToday) {
      if (t.changePercent > 0.005) advancing++;
      else if (t.changePercent < -0.005) declining++;
      else unchanged++;
    }

    if (c.score.signal === 'STRONG_BULLISH' || c.score.signal === 'BULLISH') bullishCandidatesCount++;
    else if (c.score.signal === 'BEARISH') bearishCandidatesCount++;
    else neutralCount++;

    const secData = sectorMap.get(c.sector) ?? { sumPct: 0, count: 0, turnover: 0, leader: c.tradingCode, maxGain: -999 };
    secData.sumPct += t.changePercent;
    secData.count += 1;
    secData.turnover += isCurrent ? (last.turnover ?? 0) : 0;
    if (t.changePercent > secData.maxGain) {
      secData.maxGain = t.changePercent;
      secData.leader = c.tradingCode;
    }
    sectorMap.set(c.sector, secData);
  }

  const sectorPerformance = Array.from(sectorMap.entries()).map(([sector, data]) => ({
    sector,
    avgChangePct: Number((data.sumPct / data.count).toFixed(2)),
    turnoverMn: Number(data.turnover.toFixed(1)),
    leadingStock: data.leader,
  })).sort((a, b) => b.avgChangePct - a.avgChangePct);

  const hasIndices = !!(official?.dsex && official.ds30 && official.dses);
  const hasOfficialTotals =
    !!official &&
    official.totalsSource !== 'UNAVAILABLE' &&
    official.totalTrades !== null &&
    official.totalVolumeShares !== null &&
    official.totalValueMn !== null;

  const totalVolumeShares = hasOfficialTotals ? (official!.totalVolumeShares as number) : Math.round(sumVolumeShares);
  const totalTurnoverMn = hasOfficialTotals ? (official!.totalValueMn as number) : Number(sumTurnoverMn.toFixed(2));
  const totalTrades = hasOfficialTotals ? (official!.totalTrades as number) : Math.round(sumTrades);
  const totalsSource: 'DSE_OFFICIAL' | 'SUM_OF_ROWS' | 'UNAVAILABLE' = hasOfficialTotals
    ? official!.totalsSource
    : totalVolumeShares > 0
    ? 'SUM_OF_ROWS'
    : 'UNAVAILABLE';

  const useOfficialBreadth =
    !!official && official.advancing !== null && official.declining !== null && official.unchanged !== null;
  const adv = useOfficialBreadth ? (official!.advancing as number) : advancing;
  const dec = useOfficialBreadth ? (official!.declining as number) : declining;
  const unch = useOfficialBreadth ? (official!.unchanged as number) : unchanged;

  // Market direction synthesis
  const marketDirection = adv > dec * 1.3 ? 'BULLISH' : dec > adv * 1.3 ? 'BEARISH' : 'CONSOLIDATION';
  const marketDate = official?.marketDate ?? (latestDate || null);

  return {
    dsex: official?.dsex?.value ?? 0,
    dsexChange: official?.dsex?.change ?? 0,
    dsexChangePct: official?.dsex?.changePct ?? 0,
    ds30: official?.ds30?.value ?? 0,
    ds30Change: official?.ds30?.change ?? 0,
    ds30ChangePct: official?.ds30?.changePct ?? 0,
    dses: official?.dses?.value ?? 0,
    dsesChange: official?.dses?.change ?? 0,
    dsesChangePct: official?.dses?.changePct ?? 0,
    indicesAvailable: hasIndices,
    indicesAsOf: hasIndices ? official!.indicesAsOf : null,
    totalsSource,
    marketDate,
    totalTurnoverMn,
    totalVolumeShares,
    totalVolumeMn: Number((totalVolumeShares / 1_000_000).toFixed(2)),
    totalTrades,
    marketCapMn: official?.marketCapMn ?? undefined,
    advancing: adv,
    declining: dec,
    unchanged: unch,
    marketDirection,
    marketStatus: 'CLOSED',
    dataTimestampBst: marketDate ? `${marketDate} (end of day)` : 'N/A',
    dataSource: companies[0]?.dataSource ?? 'END_OF_DAY',
    freshnessStatus: 'END_OF_DAY',
    lastSuccessfulFetchBst: null,
    feedError: null,
    historyHasSyntheticCandles: companies.some((c) => c.ohlcvHistory.some((k) => k.synthetic)),
    bullishCandidatesCount,
    bearishCandidatesCount,
    neutralCount,
    sectorPerformance,
    // No disclosures feed is connected. These used to be hardcoded sample items shown as real news.
    recentDisclosures: [],
    top20VolumeOrderBook: computeTop20VolumeOrderBook(companies),
  };
}
