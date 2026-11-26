import * as XLSX from 'xlsx';
import {
  DseCompanyData,
  MarketOverviewData,
  OHLCV,
} from '../types/dse.js';
import { evaluateTechnicals } from './indicators.js';
import { calculateScore } from './scoring.js';
import { generateIntradaySetup, generateSwingSetup } from './tradingEngine.js';
import { computeTop20VolumeOrderBook } from './orderBook.js';

export interface ParseResult {
  success: boolean;
  importedCompanies: DseCompanyData[];
  errors: string[];
  totalParsed: number;
}

/**
 * Parses user-uploaded CSV text into OHLCV records and updates company data
 */
export function parseDseCsv(csvContent: string): ParseResult {
  const lines = csvContent.trim().split(/\r?\n/);
  if (lines.length < 2) {
    return {
      success: false,
      importedCompanies: [],
      errors: ['File contains insufficient rows. Expected header + data.'],
      totalParsed: 0,
    };
  }

  const header = lines[0].toUpperCase().split(',').map((h) => h.trim().replace(/['"]/g, ''));
  const codeIdx = header.findIndex((h) => h.includes('CODE') || h.includes('TICKER') || h.includes('SYMBOL'));
  const dateIdx = header.findIndex((h) => h.includes('DATE'));
  const openIdx = header.findIndex((h) => h === 'OPEN');
  const highIdx = header.findIndex((h) => h === 'HIGH');
  const lowIdx = header.findIndex((h) => h === 'LOW');
  const closeIdx = header.findIndex((h) => h.includes('CLOSE') || h.includes('LTP') || h === 'PRICE');
  const volIdx = header.findIndex((h) => h.includes('VOL') || h.includes('VOLUME'));

  if (codeIdx === -1 || closeIdx === -1) {
    return {
      success: false,
      importedCompanies: [],
      errors: [
        `Missing required columns in CSV header. Found: [${header.join(', ')}]. Required at minimum: TRADING_CODE, CLOSE/LTP.`,
      ],
      totalParsed: 0,
    };
  }

  const companyMap = new Map<string, OHLCV[]>();
  const errors: string[] = [];
  let parsedRowCount = 0;

  for (let i = 1; i < lines.length; i++) {
    const row = lines[i].split(',').map((c) => c.trim().replace(/['"]/g, ''));
    if (row.length < 2 || !row[codeIdx]) continue;

    const code = row[codeIdx].toUpperCase();
    const dateStr = dateIdx !== -1 && row[dateIdx] ? row[dateIdx] : new Date().toISOString().split('T')[0];
    const close = parseFloat(row[closeIdx]);
    if (isNaN(close) || close <= 0) {
      errors.push(`Row ${i + 1}: Invalid close price for ${code}`);
      continue;
    }

    const open = openIdx !== -1 && !isNaN(parseFloat(row[openIdx])) ? parseFloat(row[openIdx]) : close;
    const high = highIdx !== -1 && !isNaN(parseFloat(row[highIdx])) ? parseFloat(row[highIdx]) : Math.max(open, close);
    const low = lowIdx !== -1 && !isNaN(parseFloat(row[lowIdx])) ? parseFloat(row[lowIdx]) : Math.min(open, close);
    const volume = volIdx !== -1 && !isNaN(parseFloat(row[volIdx])) ? parseFloat(row[volIdx]) : 50_000;
    const turnover = Number(((close * volume) / 1_000_000).toFixed(2));

    const history = companyMap.get(code) ?? [];
    history.push({
      date: dateStr,
      open,
      high,
      low,
      close,
      volume,
      turnover,
    });
    companyMap.set(code, history);
    parsedRowCount++;
  }

  const importedCompanies: DseCompanyData[] = [];
  const timestamp = new Date().toISOString();

  for (const [code, history] of companyMap.entries()) {
    // Sort by date
    history.sort((a, b) => (a.date > b.date ? 1 : -1));

    try {
      const technicals = evaluateTechnicals(history);
      const mockFundamentals = {
        tradingCode: code,
        companyName: `${code} Listed Equity`,
        sector: 'Miscellaneous' as const,
        category: 'A' as const,
        authorizedCapitalMn: 1000,
        paidUpCapitalMn: 500,
        faceValue: 10,
        marketLot: 1,
        eps: 4.5,
        epsGrowthYoY: 10.0,
        nav: 35.0,
        pe: Number((technicals.currentPrice / 4.5).toFixed(1)),
        roe: 12.0,
        roa: 5.0,
        nocfps: 5.2,
        debtToEquity: 0.5,
        dividendYield: 4.0,
        lastAuditedDate: '2026-06-30',
        auditorQualification: 'Clean / Unqualified opinion',
        dataSource: 'User CSV Manual Import',
        reportedPeriod: 'Imported Period',
      };

      const score = calculateScore(technicals, mockFundamentals, history);
      const swingSetup = generateSwingSetup(code, `${code} Listed Equity`, technicals, mockFundamentals, score, history);
      const intradaySetup = generateIntradaySetup(code, `${code} Listed Equity`, technicals, mockFundamentals, history);

      importedCompanies.push({
        tradingCode: code,
        companyName: `${code} Listed Equity`,
        sector: 'Miscellaneous',
        category: 'A',
        ohlcvHistory: history,
        fundamentals: mockFundamentals,
        technicals,
        score,
        swingSetup,
        intradaySetup,
        dataSource: 'CSV_XLSX_IMPORT',
        lastUpdated: timestamp,
      });
    } catch (err: unknown) {
      errors.push(`Error evaluating indicators for ${code}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  return {
    success: importedCompanies.length > 0,
    importedCompanies,
    errors,
    totalParsed: parsedRowCount,
  };
}

/**
 * Generates sample CSV template content for download
 */
export function getSampleCsvTemplate(): string {
  return `TRADING_CODE,DATE,OPEN,HIGH,LOW,CLOSE,VOLUME,TURNOVER_MN
SQURPHARMA,2026-10-22,224.0,227.0,223.5,226.5,850000,192.5
SQURPHARMA,2026-10-23,226.5,229.0,225.0,228.0,920000,209.7
SQURPHARMA,2026-10-26,228.0,231.5,227.0,230.2,1150000,264.7
GP,2026-10-22,280.0,285.0,279.0,283.5,1200000,340.2
GP,2026-10-23,283.5,286.0,282.0,285.0,1350000,384.7
GP,2026-10-26,285.0,289.5,284.0,288.0,1650000,475.2
BRACBANK,2026-10-22,55.0,56.5,54.8,56.0,2100000,117.6
BRACBANK,2026-10-23,56.0,57.2,55.5,56.8,2450000,139.1
BRACBANK,2026-10-26,56.8,58.0,56.5,57.5,2800000,161.0`;
}

/**
 * Builds Multi-Sheet Excel Workbook (XLSX) from analysis data
 */
export function exportAnalysisExcel(
  companies: DseCompanyData[],
  overview: MarketOverviewData
): Uint8Array {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Market Overview
  const overviewData = [
    ['DSE SMART ANALYST AI - DAILY MARKET REPORT'],
    ['Generated At (BST)', new Date().toLocaleString('en-US', { timeZone: 'Asia/Dhaka' }) + ' (Asia/Dhaka)'],
    ['Official Data Source', overview.dataSource],
    ['Freshness Status', overview.freshnessStatus],
    ['Data For (trading date)', overview.marketDate ?? 'N/A'],
    ['DSEX Index', overview.indicesAvailable === false ? 'N/A' : overview.dsex, overview.indicesAvailable === false ? '' : `${overview.dsexChange > 0 ? '+' : ''}${overview.dsexChange} (${overview.dsexChangePct}%)`],
    ['DS30 Index', overview.indicesAvailable === false ? 'N/A' : overview.ds30, overview.indicesAvailable === false ? '' : `${overview.ds30Change > 0 ? '+' : ''}${overview.ds30Change} (${overview.ds30ChangePct}%)`],
    ['DSES Shariah Index', overview.indicesAvailable === false ? 'N/A' : overview.dses, overview.indicesAvailable === false ? '' : `${overview.dsesChange > 0 ? '+' : ''}${overview.dsesChange} (${overview.dsesChangePct}%)`],
    ['Total Turnover (BDT Mn)', overview.totalsSource === 'UNAVAILABLE' ? 'N/A' : overview.totalTurnoverMn],
    ['Total Volume (Shares)', overview.totalsSource === 'UNAVAILABLE' ? 'N/A' : (overview.totalVolumeShares ?? 'N/A')],
    ['Total Trades', overview.totalsSource === 'UNAVAILABLE' ? 'N/A' : overview.totalTrades],
    ['Totals Source', overview.totalsSource ?? 'N/A'],
    ['Advancing Stocks', overview.advancing],
    ['Declining Stocks', overview.declining],
    ['Unchanged Stocks', overview.unchanged],
    ['Market Direction', overview.marketDirection],
    ['Bullish Candidates', overview.bullishCandidatesCount],
    ['Bearish Candidates', overview.bearishCandidatesCount],
  ];
  const wsOverview = XLSX.utils.aoa_to_sheet(overviewData);
  XLSX.utils.book_append_sheet(wb, wsOverview, 'Market Overview');

  // Sheet 2: All Company Price List (Complete official universe)
  const priceListRows = companies.map((c, idx) => {
    const lastCandle = c.ohlcvHistory[c.ohlcvHistory.length - 1];
    return {
      'No.': idx + 1,
      'Trading Code': c.tradingCode,
      'Company Name': c.companyName,
      'Sector': c.sector,
      'Category': c.category,
      'Latest Price (BDT)': c.technicals.currentPrice,
      'Previous Close (YCP)': c.technicals.prevClose,
      'Change (BDT)': c.technicals.change,
      'Change %': c.technicals.changePercent,
      'Open Price (BDT)': lastCandle?.open ?? c.technicals.currentPrice,
      'High Price (BDT)': lastCandle?.high ?? c.technicals.currentPrice,
      'Low Price (BDT)': lastCandle?.low ?? c.technicals.currentPrice,
      'Close Price (BDT)': lastCandle?.close ?? c.technicals.currentPrice,
      'Volume (Shares)': lastCandle?.volume ?? 0,
      'Total Trades': c.trades ?? 0,
      'Buying Trades': c.buyingTrades ?? 0,
      'Selling Trades': c.sellingTrades ?? 0,
      'Buying Qty': c.buyingQty ?? 0,
      'Selling Qty': c.sellingQty ?? 0,
      'Turnover (BDT Mn)': lastCandle?.turnover ?? 0,
      'Market Cap (BDT Mn)': c.fundamentals.marketCapMn ?? 'N/A',
      'Audited P/E': c.fundamentals.pe,
      'EPS (BDT)': c.fundamentals.eps,
      'NAV per Share': c.fundamentals.nav,
      'RSI (14)': c.technicals.rsi14 ?? 'N/A',
      'MACD Status': c.technicals.macd.status,
      'RVOL (20D)': c.technicals.relativeVolume,
      'Bullish Score': c.bullishScore?.totalScore ?? c.score.totalScore,
      'Classification': c.bullishScore?.classification ?? c.score.signal,
      'Bull-Trap Risk': c.bullTrapAssessment?.riskLevel ?? 'LOW',
    };
  });
  const wsPriceList = XLSX.utils.json_to_sheet(priceListRows);
  XLSX.utils.book_append_sheet(wb, wsPriceList, 'All Company Price List');

  // Sheet 3: All Company Historical Data Sheet (Complete 70-session OHLCV for all companies)
  const historicalRows: Array<{
    'Trading Code': string;
    'Company Name': string;
    'Sector': string;
    'Date': string;
    'Open (BDT)': number;
    'High (BDT)': number;
    'Low (BDT)': number;
    'Close (BDT)': number;
    'Volume (Shares)': number;
    'Turnover (BDT Mn)': number;
  }> = [];

  companies.forEach((c) => {
    c.ohlcvHistory.forEach((bar) => {
      historicalRows.push({
        'Trading Code': c.tradingCode,
        'Company Name': c.companyName,
        'Sector': c.sector,
        'Date': bar.date,
        'Open (BDT)': bar.open,
        'High (BDT)': bar.high,
        'Low (BDT)': bar.low,
        'Close (BDT)': bar.close,
        'Volume (Shares)': bar.volume,
        'Turnover (BDT Mn)': bar.turnover ?? Number(((bar.close * bar.volume) / 1_000_000).toFixed(2)),
      });
    });
  });
  const wsHistory = XLSX.utils.json_to_sheet(historicalRows);
  XLSX.utils.book_append_sheet(wb, wsHistory, 'All Company Historical Data');

  // Sheet 4: Bullish Stock Scanner (100-Point Scoring Model & Bull-Trap Risk)
  const bullishRows = companies
    .filter((c) => c.category !== 'Z') // Filter out high risk Z category
    .map((c) => {
      const b = c.bullishScore;
      const bt = c.bullTrapAssessment;
      return {
        'Trading Code': c.tradingCode,
        'Company Name': c.companyName,
        'Sector': c.sector,
        'Category': c.category,
        'Latest Price (BDT)': c.technicals.currentPrice,
        'Change %': c.technicals.changePercent,
        'Bullish Score (100)': b?.totalScore ?? c.score.totalScore,
        'Classification': b?.classification ?? 'Watchlist',
        'Bull-Trap Risk': bt?.riskLevel ?? 'LOW',
        'RSI (14)': c.technicals.rsi14 ?? 'N/A',
        'MACD Histogram': c.technicals.macd.histogram ?? 0,
        'MACD Status': c.technicals.macd.status,
        'RVOL (20D)': c.technicals.relativeVolume,
        'OBV Trend': c.technicals.obvSlope ?? 'Neutral',
        'Resistance Breakout': c.technicals.currentPrice >= c.technicals.resistance1 ? 'YES' : 'NO',
        'Bull Trap Warnings': bt?.warnings?.join('; ') ?? 'None',
      };
    })
    .sort((a, b) => b['Bullish Score (100)'] - a['Bullish Score (100)']);
  const wsBullish = XLSX.utils.json_to_sheet(bullishRows);
  XLSX.utils.book_append_sheet(wb, wsBullish, 'Bullish Stock Scanner');

  // Sheet 5: Swing Trading (7-10 Days)
  const swingRows = companies
    .filter((c) => c.swingSetup)
    .map((c) => {
      const s = c.swingSetup!;
      return {
        'Trading Code': s.tradingCode,
        'Qualified': s.qualified ? 'YES - QUALIFIED' : 'NO QUALIFIED TRADE',
        'Current Price': s.currentPrice,
        'Entry Zone': `${s.entryZoneMin} - ${s.entryZoneMax}`,
        'Breakout Trigger': s.breakoutTrigger,
        'Target 1 (+5%)': s.target1,
        'Target 1 Return %': `+${s.target1ReturnPct}%`,
        'Target 2 (+10%)': s.target2,
        'Target 2 Return %': `+${s.target2ReturnPct}%`,
        'Stop-Loss (BDT)': s.stopLoss,
        'Stop-Loss %': `-${s.stopLossPct}%`,
        'Reward/Risk (T1)': s.rewardRiskRatioT1,
        'Net R:R (after 0.4% fee)': s.netRewardRiskRatio,
        'Holding Period': s.holdingPeriodDays,
        'Suggested Shares': s.suggestedPositionShares ?? 0,
        'Suggested Value (BDT)': s.suggestedPositionValue ?? 0,
        'Estimated Fees (BDT)': s.estimatedFees ?? 0,
      };
    });
  const wsSwing = XLSX.utils.json_to_sheet(swingRows);
  XLSX.utils.book_append_sheet(wb, wsSwing, 'Swing Setups (7-10D)');

  // Sheet 4: Intraday (First Hour 10-11 AM BST)
  const intradayRows = companies
    .filter((c) => c.intradaySetup)
    .map((c) => {
      const it = c.intradaySetup!;
      return {
        'Trading Code': it.tradingCode,
        'Qualified': it.qualified ? 'YES - QUALIFIED' : 'NO QUALIFIED TRADE',
        'Confidence': it.confidence,
        'Open (BDT)': it.openingPrice,
        'Latest (BDT)': it.currentPrice,
        'Session High': it.sessionHigh,
        'Session Low': it.sessionLow,
        'ORB Trigger': it.openingRangeBreakoutTrigger,
        'Target Price': it.intradayTarget,
        'Target %': `+${it.intradayTargetPct}%`,
        'Stop Loss': it.intradayStopLoss,
        'Stop Loss %': `-${it.intradayStopLossPct}%`,
        'Intraday R:R': it.rewardRiskRatio,
        'Morning Rel Vol': it.relativeVolumeMorning,
      };
    });
  const wsIntraday = XLSX.utils.json_to_sheet(intradayRows);
  XLSX.utils.book_append_sheet(wb, wsIntraday, 'Intraday (First Hour)');

  // Sheet 5: Top 20 Volume & Order Depth (Buy & Sell Qty)
  const top20Items = overview.top20VolumeOrderBook && overview.top20VolumeOrderBook.length > 0
    ? overview.top20VolumeOrderBook
    : computeTop20VolumeOrderBook(companies);

  const top20Rows = top20Items.map((item) => ({
    'Rank': item.rank,
    'Trading Code': item.tradingCode,
    'Company Name': item.companyName,
    'Sector': item.sector,
    'Category': item.category,
    'LTP (BDT)': item.ltp,
    'Change %': `${item.changePercent >= 0 ? '+' : ''}${item.changePercent}%`,
    'Open (BDT)': item.open,
    'High (BDT)': item.high,
    'Low (BDT)': item.low,
    'Close (BDT)': item.close,
    'Volume': item.volume,
    'Total Trades': item.trades,
    'Buying Trades': item.buyingTrades,
    'Selling Trades': item.sellingTrades,
    'Turnover (BDT Mn)': item.turnoverMn,
    'Buying Qty (Bid Queue)': item.buyingQty,
    'Selling Qty (Ask Queue)': item.sellingQty,
    'Net Imbalance Qty': item.netImbalanceQty,
    'Buy Ratio %': `${item.buyRatioPct}%`,
    'Sell Ratio %': `${item.sellRatioPct}%`,
    'Order Flow Status': item.orderFlowStatus,
    'VWAP (BDT)': item.vwap,
  }));
  const wsTop20 = XLSX.utils.json_to_sheet(top20Rows);
  XLSX.utils.book_append_sheet(wb, wsTop20, 'Top 20 Volume (Buy-Sell)');

  // Sheet 6: Data Quality and Risk Warnings
  const notesData = [
    ['DSE SMART ANALYST AI - RISK DISCLAIMER & METHODOLOGY'],
    ['1. Targets (+5% and +10%) are mathematical scenarios based on technical structure, NOT guaranteed profits.'],
    ['2. The application marks setups as NO QUALIFIED TRADE whenever R:R < 1.4 or Category Z risk is flagged.'],
    ['3. Transaction costs assume standard DSE brokerage round-trip rate of 0.4%.'],
    ['4. Intraday setups reflect continuous session first-hour observations (10:00 AM - 11:00 AM BST).'],
    ['5. Top 20 Volume Buy & Sell Qty depicts accumulated market depth (Bid vs Ask queue) on Dhaka Stock Exchange.'],
    ['6. Never risk more than 1-2% of total capital on any single equity.'],
  ];
  const wsNotes = XLSX.utils.aoa_to_sheet(notesData);
  XLSX.utils.book_append_sheet(wb, wsNotes, 'Disclaimers & Notes');

  const excelBuf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Uint8Array(excelBuf);
}

/**
 * Builds formatted Telegram notification report
 */
export function formatTelegramReport(
  companies: DseCompanyData[],
  overview: MarketOverviewData
): string {
  const bstTime = new Date().toLocaleString('en-US', {
    timeZone: 'Asia/Dhaka',
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const topBullish = companies
    .filter((c) => c.swingSetup?.qualified)
    .sort((a, b) => b.score.totalScore - a.score.totalScore)
    .slice(0, 5);

  const topIntraday = companies
    .filter((c) => c.intradaySetup?.qualified)
    .slice(0, 3);

  let msg = `📊 *DSE Smart Analyst AI — Daily Report*\n`;
  msg += `🕒 *Time:* ${bstTime} (BST)\n`;
  msg += `🏛 *Source:* ${overview.dataSource} (${overview.freshnessStatus})\n\n`;

  msg += `📈 *Market Summary:*\n`;
  msg += `• Data for: *${overview.marketDate ?? 'N/A'}*\n`;
  msg += overview.indicesAvailable === false
    ? `• DSEX: *N/A*\n`
    : `• DSEX: *${overview.dsex}* (${overview.dsexChange > 0 ? '+' : ''}${overview.dsexChangePct}%)\n`;
  msg += overview.totalsSource === 'UNAVAILABLE'
    ? `• Turnover: *N/A*\n`
    : `• Turnover: *BDT ${overview.totalTurnoverMn} mn*\n`;
  msg += `• Breadth: 🟢 ${overview.advancing} Up | 🔴 ${overview.declining} Down | ⚪ ${overview.unchanged} Flat\n\n`;

  msg += `🎯 *Top Swing Setups (7–10 Days Holding)*:\n`;
  if (topBullish.length === 0) {
    msg += `_NO QUALIFIED TRADE found (insufficient R:R or high market risk)_\n\n`;
  } else {
    for (const stock of topBullish) {
      const s = stock.swingSetup!;
      msg += `🔹 *${s.tradingCode}* (Score: ${s.score}/100)\n`;
      msg += `   • Entry: BDT ${s.entryZoneMin} - ${s.entryZoneMax}\n`;
      msg += `   • Target 1 (+5%): *BDT ${s.target1}* | Target 2: *BDT ${s.target2}*\n`;
      msg += `   • Stop-Loss: *BDT ${s.stopLoss}* (-${s.stopLossPct}%)\n`;
      msg += `   • Net R:R: *${s.netRewardRiskRatio}:1*\n\n`;
    }
  }

  msg += `⚡ *First-Hour Intraday Setups*:\n`;
  if (topIntraday.length === 0) {
    msg += `_NO QUALIFIED INTRADAY TRADE_\n\n`;
  } else {
    for (const stock of topIntraday) {
      const it = stock.intradaySetup!;
      msg += `⚡ *${it.tradingCode}* (Confidence: ${it.confidence})\n`;
      msg += `   • Buy Trigger: BDT ${it.buyTrigger}\n`;
      msg += `   • Intraday Target: BDT ${it.intradayTarget} (+${it.intradayTargetPct}%)\n`;
      msg += `   • Intraday SL: BDT ${it.intradayStopLoss} (-${it.intradayStopLossPct}%)\n\n`;
    }
  }

  // Top Volume Order Book Leaders
  const top20 = overview.top20VolumeOrderBook && overview.top20VolumeOrderBook.length > 0
    ? overview.top20VolumeOrderBook
    : computeTop20VolumeOrderBook(companies);

  const top3Volume = top20.slice(0, 3);
  if (top3Volume.length > 0) {
    msg += `🔥 *Top Volume Order Depth Leaders*:\n`;
    for (const v of top3Volume) {
      const statusIcon = v.orderFlowStatus === 'BUYER_DOMINANT' ? '🟢' : v.orderFlowStatus === 'SELLER_DOMINANT' ? '🔴' : '⚪';
      msg += `• *${v.tradingCode}* (${(v.volume / 1000).toFixed(0)}K Vol) — Buy: ${(v.buyingQty / 1000).toFixed(0)}K | Sell: ${(v.sellingQty / 1000).toFixed(0)}K (${statusIcon} ${v.buyRatioPct}% Buy)\n`;
    }
    msg += `\n`;
  }

  msg += `⚠️ *Risk Warning*: Strictly for research/decision support. Capital at risk. No guaranteed profits.`;
  return msg;
}
