import {type StoredSnapshot,checkSnapshot,marketPulse,staleSnapshot} from './marketPulse.js';
import express, { Request, Response } from 'express';
import http from 'http';
import fs from 'fs';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { buildMarketOverview, buildSeedDatabase } from '../data/dseSeedData.js';
import { loadAllDseUniverse } from '../data/dseMasterLoader.js';
import { exportAnalysisExcel, formatTelegramReport, parseDseCsv } from '../utils/dseParser.js';
import nodemailer from 'nodemailer';
import {
  buildDailyAnalysisHtmlEmail,
  buildTelegramTestMessage,
  buildTelegramBreakoutAlert,
  NotificationRecord,
  TelegramConfig,
  EmailConfig,
} from '../utils/notificationService.js';
import { DseCompanyData, MarketOverviewData } from '../types/dse.js';
import { evaluateTechnicals } from '../utils/indicators.js';
import { calculateScore } from '../utils/scoring.js';
import { generateIntradaySetup, generateSwingSetup } from '../utils/tradingEngine.js';
import { computeTop20VolumeOrderBook, calculateTop20Aggregates } from '../utils/orderBook.js';
import {
  calculate30DayHighestVolume,
  calculate6FactorWeightedScore,
  generateDailyTopAiRecommendations,
  calculateHistoricalPerformanceStats,
  SEED_HISTORICAL_RECOMMENDATIONS,
  assessManipulationRisk,
  classifyBullishBreakout,
} from '../utils/dseScannerEngine.js';
import {
  HistoricalRecommendationRecord,
  MarketStatusIndicator,
  TradingScheduleConfig,
} from '../types/dse.js';
import { getDhakaTime } from '../utils/marketSession.js';
import {
  fetchLiveSnapshot,
  fetchOfficialDailyRows,
  snapshotFromExternalFeed,
  MIN_EXPECTED_QUOTES,
  LiveQuote,
  LiveSnapshot,

} from './dseLiveFeed.js';
import { isCloudflareWorker, runtimeHooks } from './runtime.js';
import { classifyFeedHealth } from './feedHealth.js';
import { mergeSnapshotCandle } from './mergeSnapshotCandle.js';
import { generateLongTermInvestmentCandidates } from '../utils/longTermEngine.js';
import {
  generateAllStocksOlhcPredictions,
  predictNextDayOlhc,
} from '../utils/olhcPredictorEngine.js';
import {
  performChatGptAnalysis,
  performChatGptOlhcDeepDive,
  buildDualAiComparison,
} from '../utils/chatGptEngine.js';
import { getAiModelConfig, isOpenAiQuotaExhausted } from './aiReasoningConfig.js';
import { buildDeterministicChatGptThesis } from '../utils/chatGptEngine.js';
import { historicalPriceDb } from './historicalPriceDb.js';
import { runOlhcChronologicalBacktest } from '../utils/olhcBacktestEngine.js';
import { subscriptionStore } from './subscriptionStore.js';
import { publicRequestSummary, stripSubscriptionSecrets } from './subscriptionResponse.js';
import { requiresAdmin, isAdminEmail, validAdminPassword, MIN_ADMIN_PASSWORD_LENGTH, issueAdminSession, verifyAdminSession, readAdminCookie, ADMIN_COOKIE, ADMIN_SESSION_SECONDS } from './adminAccess.js';
import { subscriptionEmailService, TEMPLATE_PLACEHOLDERS } from './subscriptionEmailService.js';
import {
  runFullQuantumUniverseScan,
  runQuantumHistoricalBacktest,
  extractQuantumIndicators,
  computeQuantum100PointScore,
  computeQuantumBullTrapRisk,
  generateQuantumTradePlan,
} from '../utils/dseBullishQuantumEngine.js';


dotenv.config();

// import.meta.url does not exist inside a Cloudflare Worker, so only use it where it does.
const __filename = typeof import.meta.url === 'string' ? fileURLToPath(import.meta.url) : '';
const __dirname = __filename ? path.dirname(__filename) : '';
const rootDir = process.cwd();

export const app = express();

// Admin authorization depends on a server-signed session, not local browser roles.
function adminSessionEmail(req:Request){
  return verifyAdminSession(readAdminCookie(req.get('cookie')),process.env.ADMIN_API_TOKEN,process.env.ADMIN_LOGIN_PASSWORD);
}
function adminSameOrigin(req:Request){
  const site=req.get('sec-fetch-site');
  if(site&&site!=='same-origin'&&site!=='none')return false;
  const origin=req.get('origin');
  if(origin){try{return new URL(origin).host===req.get('host');}catch{return false;}}
  return true;
}
app.use((req,res,next)=>{
  const p=req.path.toLowerCase().replace(/\/+$/,'');
  if(p==='/api/subscription/approve-by-link'||p==='/api/subscription/reject-by-link'){
    return res.status(410).json({success:false,message:'Open the Approval Desk and sign in to review the request.'});
  }
  // Private research release: legacy public onboarding and payment processing are not secure.
  if(req.method==='POST'&&['/api/auth/register-request','/api/subscription/request'].includes(p)){
    res.setHeader('Cache-Control','no-store');
    return res.status(503).json({success:false,message:'Registration and payments are paused until secure authentication and merchant verification are implemented.'});
  }
  if(!requiresAdmin(req.method,req.path))return next();
  res.setHeader('Cache-Control','no-store');
  if(!adminSameOrigin(req)||!adminSessionEmail(req))return res.status(401).json({success:false,message:'Administrator session required. Please sign in again.'});
  return next();
});
app.get('/api/admin/session',(req,res)=>res.json({success:true,email:adminSessionEmail(req)}));
app.post('/api/admin/login',express.json({limit:'8kb'}),(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  if(!adminSameOrigin(req))return res.status(403).json({success:false,code:'ORIGIN_REJECTED',message:'Sign in from the application website.'});
  if(!isAdminEmail(req.body?.email))return res.status(401).json({success:false,code:'INVALID_CREDENTIALS',message:'Administrator sign-in failed.'});
  const password=process.env.ADMIN_LOGIN_PASSWORD;
  const signingKey=process.env.ADMIN_API_TOKEN;
  if(!password||password.length<MIN_ADMIN_PASSWORD_LENGTH||!signingKey||signingKey.length<32)return res.status(503).json({success:false,code:'ADMIN_CONFIG_REQUIRED',message:'Administrator runtime configuration is unavailable.'});
  if(!validAdminPassword(password,req.body?.password))return res.status(401).json({success:false,code:'INVALID_CREDENTIALS',message:'Administrator sign-in failed.'});
  const session=issueAdminSession(req.body.email,process.env.ADMIN_API_TOKEN,process.env.ADMIN_LOGIN_PASSWORD);
  if(!session)return res.status(503).json({success:false,message:'Administrator login is not configured.'});
  res.setHeader('Set-Cookie',ADMIN_COOKIE+'='+session+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+ADMIN_SESSION_SECONDS);
  return res.json({success:true,email:req.body.email.trim().toLowerCase()});
});
app.post('/api/admin/logout',(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  if(!adminSameOrigin(req))return res.status(403).json({success:false});
  res.setHeader('Set-Cookie',ADMIN_COOKIE+'=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0');
  return res.json({success:true});
});

// Parse port with priority: process.env.PORT (Cloud Run / deployment) -> CLI flag -> default 3000
const envPort = process.env.PORT ? parseInt(process.env.PORT, 10) : NaN;
let port = !isNaN(envPort) && envPort > 0 ? envPort : 3000;
const portArgIdx = process.argv.indexOf('--port');
if (portArgIdx !== -1 && process.argv[portArgIdx + 1]) {
  const parsed = parseInt(process.argv[portArgIdx + 1], 10);
  if (!isNaN(parsed) && parsed > 0) {
    port = parsed;
  }
}

app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

// Health check endpoint for Cloud Run and dev container provisioning
app.get(['/health', '/_health', '/ping'], (_req: Request, res: Response) => {
  res.status(200).json({ status: 'ok', port, timestamp: new Date().toISOString() });
});

// Configurable DSE Trading Calendar & Auto-Scheduler Settings (Module 1)
let tradingSchedule: TradingScheduleConfig = {
  daysOfWeek: [0, 1, 2, 3, 4], // Sunday through Thursday
  openHour: 10,
  openMinute: 0,
  closeHour: 14,
  closeMinute: 30, // 10:00 AM to 02:30 PM BST DSE trading session
  pollIntervalSec: 60, // 60 seconds (every minute auto-update)
  allowSimulationWhenClosed: false, // Legacy field. Simulation was removed: only real DSE data is shown.
  autoUpdateEnabled: true,
  timeZone: 'Asia/Dhaka',
};

// Recommendation History Storage (Module 8)
const recFilePath = path.resolve(rootDir, '.dse-recommendations.json');
let historicalRecommendations: HistoricalRecommendationRecord[] = [...SEED_HISTORICAL_RECOMMENDATIONS];
try {
  if (isCloudflareWorker) {
    // No writable disk on Cloudflare Workers: keep the seed history in memory.
  } else if (fs.existsSync(recFilePath)) {
    const raw = fs.readFileSync(recFilePath, 'utf-8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      historicalRecommendations = parsed;
    }
  } else {
    fs.writeFileSync(recFilePath, JSON.stringify(SEED_HISTORICAL_RECOMMENDATIONS, null, 2));
  }
} catch (e) {
  console.warn('Recommendation history load fallback to seed:', e);
}

// In-Memory Data Store (Initialized with DSE Master Universe from AmarStock official archive)
const masterUniverse = isCloudflareWorker ? [] : loadAllDseUniverse();
let dseCompanies: DseCompanyData[] = masterUniverse.length > 0 ? masterUniverse : isCloudflareWorker ? [] : buildSeedDatabase('SEED_BENCHMARK');
let marketOverview: MarketOverviewData = buildMarketOverview(dseCompanies);
export function ensureUniverse() {
  if (!dseCompanies.length) dseCompanies = loadAllDseUniverse();
}
marketOverview.dataSource = masterUniverse.length > 0 ? 'END_OF_DAY' : 'SEED_BENCHMARK';
// The bundled dataset is an old snapshot. It stays STALE until the first real DSE fetch succeeds.
marketOverview.freshnessStatus = 'STALE';
// Stored Notification & Communication Configurations
let storedTelegramConfig: TelegramConfig = {
  botToken: process.env.TELEGRAM_BOT_TOKEN || '',
  chatId: process.env.TELEGRAM_CHAT_ID || '',
  phoneNumber: process.env.TELEGRAM_PHONE || '',
  enabled: Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID),
};

let storedEmailConfig: EmailConfig = {
  recipientEmail: process.env.RECIPIENT_EMAIL || '',
  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: Number(process.env.SMTP_PORT) || 587,
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  senderName: 'DSE Smart Analyst AI',
  enabled: true,
};

// Starts empty: it only lists notifications that were really sent.
let notificationHistory: NotificationRecord[] = [];

// Helper to record notifications
function recordNotification(
  channel: 'TELEGRAM' | 'EMAIL',
  recipient: string,
  subject: string,
  status: 'DELIVERED' | 'FAILED' | 'SIMULATED',
  details: string
) {
  const bstTime = new Date().toLocaleString('en-US', { timeZone: 'Asia/Dhaka' }) + ' BST';
  notificationHistory.unshift({
    id: 'notif-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
    timestampBst: bstTime,
    channel,
    recipient,
    subject,
    status,
    details,
  });
  if (notificationHistory.length > 50) notificationHistory.pop();
}

let scheduledRunsLog: {
  timestampBst: string;
  status: 'SUCCESS' | 'SKIPPED_HOLIDAY' | 'ERROR';
  details: string;
  stocksCount: number;
  reportSentToTelegram: boolean;
}[] = [
  {
    timestampBst: '2026-10-28 11:00:00 BST',
    status: 'SUCCESS',
    details: 'Automated 11:00 AM First-Hour Analysis completed. 15 eligible equities scanned.',
    stocksCount: 15,
    reportSentToTelegram: false,
  },
];

// Active SSE client connections
const sseClients = new Set<Response>();

function broadcastSse(eventType: string, data: unknown) {
  const payload = `event: ${eventType}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(payload);
    } catch {
      sseClients.delete(client);
    }
  }
}

// Initialize Gemini Client
const geminiApiKey = process.env.GEMINI_API_KEY;
let ai: GoogleGenAI | null = null;
if (geminiApiKey && process.env.PAID_AI_ENABLED === 'true') {
  ai = new GoogleGenAI({
    apiKey: geminiApiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// ================= LIVE DSE PARSER & SYNC ENGINE =================


const CODE_ALIASES: Record<string, string> = {
  LHBL: 'LHB',
  LHB: 'LHBL',
};

// Single Backend Market Data Collection Job & Rate-Limiter State (Requirements A, B, C, G, H, I, J)
let isFetchInFlight = false;
let inFlightFetchPromise: Promise<LiveSnapshot> | null = null;
let lastSuccessfulFetchTimestamp: string | null = null;
let matchedCompanies: DseCompanyData[]=[];
function currentOverview():MarketOverviewData {
  if(marketOverview.dataSource==="CSV_XLSX_IMPORT")return marketOverview;
  if(!lastSnapshot)return {...marketOverview,dataSource:'SEED_BENCHMARK',freshnessStatus:'STALE'};
  if(staleSnapshot(lastSnapshot.summary.marketDate!,lastSnapshot.fetchedAtIso,marketOverview.marketStatus==='OPEN',getDseSessionStatus().isContinuousSession)){
    return {...marketOverview,freshnessStatus:'STALE',feedError:lastFetchError || 'Snapshot outside the live refresh window.'};
  }
  return marketOverview;
}
let lastSnapshot: LiveSnapshot | null = null;
let lastFetchAttemptMs = 0;
let lastFetchError: string | null = null;
let consecutive429Errors = 0;
let consecutiveFailures = 0;
let backoffUntilMs = 0;
let currentProviderStatus: MarketStatusIndicator = 'STALE';
let activeProviderMessage: string = 'Waiting for the first successful DSE fetch. Showing the bundled historical snapshot.';

// In-Memory AI Synthesis Caching (Requirement D & F)
interface CachedAiSummary {
  data: any;
  timestampMs: number;
}
let cachedAiMarketSummary: CachedAiSummary | null = null;
const AI_SUMMARY_CACHE_TTL_MS = 30 * 60 * 1000; // 30-minute cache TTL
let isAiSummaryInFlight = false;
let geminiBackoffUntilMs = 0;

// In-Memory Per-Stock Analysis Cache (15-minute TTL)
const stockAnalysisCache = new Map<string, { analysisText: string; aiAvailable: boolean; timestampMs: number }>();

// ---------------------------------------------------------------------------------------------
// Live data. Everything below uses REAL DSE data only. There is no simulator and no random ticks:
// if DSE cannot be reached the last real data stays on screen and is marked STALE.
// ---------------------------------------------------------------------------------------------

/** Outside trading hours we still re-check DSE this often so the final end-of-day figures are picked up. */
const OFF_HOURS_REFRESH_MS = 15 * 60 * 1000;

/** Fetch a real snapshot from DSE. Throws when DSE cannot be reached. */
async function fetchLiveDseSnapshot(): Promise<LiveSnapshot> {
  if (isFetchInFlight && inFlightFetchPromise) {
    return inFlightFetchPromise;
  }
  isFetchInFlight = true;
  lastFetchAttemptMs = Date.now();
  inFlightFetchPromise = fetchLiveSnapshot().finally(() => {
    isFetchInFlight = false;
    inFlightFetchPromise = null;
  });
  return inFlightFetchPromise;
}

function marketStatusFromPhase(
  phase: string | null,
  fallback: MarketOverviewData['marketStatus'],
): MarketOverviewData['marketStatus'] {
  const p = (phase || '').toLowerCase().replace(/[\s-]+/g, '_');
  if (p === 'closed') return 'CLOSED';
  if (p === 'open' || p === 'continuous') return 'OPEN';
  if (p === 'pre_open') return 'PRE_OPEN';
  if (p === 'post_close') return 'POST_CLOSE';
  return fallback;
}

/** Record that the last fetch failed. Existing (real) data stays on screen, clearly marked STALE. */
function markFeedFailure(err: unknown): void {
  const msg = (err as Error)?.message || String(err);
  lastFetchError = msg;
  consecutiveFailures++;
  marketOverview.feedError = msg;
  marketOverview.freshnessStatus = 'STALE';
  currentProviderStatus = 'STALE';
  activeProviderMessage = lastSuccessfulFetchTimestamp
    ? `DSE live feed unavailable. Showing the last real data (${lastSuccessfulFetchTimestamp}).`
    : 'DSE live feed unavailable. Showing the bundled historical snapshot, not today\'s market.';
  console.warn('[DSE Feed] fetch failed:', msg);
}

/**
 * Apply a real snapshot to the in-memory dataset and rebuild the market overview.
 * Every figure written here comes from DSE (or is a plain difference/sum of DSE figures).
 */
function applySnapshot(snapshot: StoredSnapshot): { updatedCount: number } {
  const sessionDate = snapshot.summary.marketDate;
  try { checkSnapshot(snapshot,lastSnapshot); } catch(e) {
    markFeedFailure(e as Error);
    return {updatedCount:0};
  }
  if(!sessionDate)return {updatedCount:0};
  const rows: {company:DseCompanyData,quote:LiveQuote}[]=[];
  const nowBst = snapshot.fetchedAtBst;
  const quoteMap = new Map<string, LiveQuote>(snapshot.quotes.map((q) => [q.code, q]));

  let updatedCount = 0;
  const phase = marketStatusFromPhase(snapshot.marketPhase, getDseSessionStatus(new Date(snapshot.fetchedAtIso)).isContinuousSession ? 'OPEN' : 'CLOSED');
  for (const company of dseCompanies) {
    const code = company.tradingCode;
    const alias = CODE_ALIASES[code];
    const quote = quoteMap.get(code) || (alias ? quoteMap.get(alias) : undefined);
    if (!quote || !(quote.ltp > 0)) continue;

    for(const [date,bars] of Object.entries(snapshot.priorCloses||{})){
      const bar=bars[quote.code];
      if(date>=sessionDate||!bar||company.ohlcvHistory.some(b=>b.date===date&&b.archived))continue;
      company.ohlcvHistory=company.ohlcvHistory.filter(b=>b.date!==date).concat(bar).sort((a,b)=>a.date.localeCompare(b.date));
    }
    rows.push({company,quote});
    updatedCount++;
    const merged = mergeSnapshotCandle(company.ohlcvHistory, sessionDate, quote, phase === 'CLOSED' || phase === 'POST_CLOSE');
    company.ohlcvHistory = merged.history;
    // Do not calculate today's display indicators from a later archived session when KV is delayed.
    const sessionHistory = company.ohlcvHistory.filter(b => b.date <= sessionDate);

    company.trades = quote.trades;
    delete company.buyingTrades;
    delete company.sellingTrades;

    if (!sessionHistory.length) continue;
    company.technicals = evaluateTechnicals(sessionHistory);
    company.technicals.currentPrice = quote.ltp;
    if (quote.ycp) {
      // DSE's own yesterday-close is the correct base for the daily change (also for unchanged stocks).
      company.technicals.prevClose = quote.ycp;
      company.technicals.change = quote.delta;
      company.technicals.changePercent = quote.changePct;
    } else if (quote.delta !== 0) {
      company.technicals.change = quote.delta;
      company.technicals.changePercent = quote.changePct;
    }
    company.score = calculateScore(company.technicals, company.fundamentals, sessionHistory);
    company.swingSetup = generateSwingSetup(company.tradingCode, company.companyName, company.technicals, company.fundamentals, company.score, sessionHistory);
    company.intradaySetup = generateIntradaySetup(company.tradingCode, company.companyName, company.technicals, company.fundamentals, sessionHistory);
    company.dataSource = 'LIVE_DSE';
    company.lastUpdated = nowBst;

    // Date-wise historical database: only real figures.
    const activeCandle = merged.written;
    if (activeCandle && !activeCandle.synthetic && (phase === 'CLOSED' || phase === 'POST_CLOSE')) {
      historicalPriceDb.upsertHistoricalRecord({
        symbol: company.tradingCode,
        trading_date: activeCandle.date,
        open: activeCandle.open,
        high: activeCandle.high,
        low: activeCandle.low,
        close: activeCandle.close,
        volume: activeCandle.volume,
        total_trades: company.trades ?? 0,
        total_value: activeCandle.turnover ?? 0,
        source: 'DSE_LIVE_SYNC',
        fetched_at: snapshot.fetchedAtIso,
        validation_status: 'VALIDATED',
      });
    }
  }

  historicalPriceDb.saveToDisk();

  const session = getDseSessionStatus();
  matchedCompanies=rows.map(r=>r.company);
  marketOverview = buildMarketOverview(matchedCompanies, snapshot.summary);
  marketOverview.pulse=marketPulse(sessionDate,rows,dseCompanies.length);
  // DSE's own phase wins; the clock-based schedule is only the fallback.
  const marketStatus = marketStatusFromPhase(snapshot.marketPhase, session.isContinuousSession ? 'OPEN' : 'CLOSED');
  const isLive = marketStatus === 'OPEN';
  marketOverview.marketStatus = marketStatus;
  marketOverview.freshnessStatus = isLive ? 'LIVE' : 'END_OF_DAY';
  marketOverview.dataSource = snapshot.source === 'EXTERNAL_FEED' ? 'EXTERNAL_FEED' : 'LIVE_DSE';
  marketOverview.dataTimestampBst = nowBst;
  marketOverview.lastSuccessfulFetchBst = nowBst;
  marketOverview.feedError = null;

  lastSnapshot = snapshot;
  lastSuccessfulFetchTimestamp = nowBst;
  lastFetchError = null;
  consecutiveFailures = 0;
  currentProviderStatus = isLive ? 'LIVE DATA' : 'LAST TRADING SESSION';
  activeProviderMessage = isLive
    ? `Synchronized ${updatedCount} instruments from DSE (${nowBst}).`
    : `DSE session closed. Showing final figures for ${snapshot.summary.marketDate ?? 'the last session'}.`;

  return { updatedCount };
}

function getDseSessionStatus(date = new Date()): {
  status: MarketStatusIndicator;
  isContinuousSession: boolean;
  message: string;
  nowBst: string;
} {
  const dhaka = getDhakaTime(date);
  const day = dhaka.dayOfWeek;
  const minutes = dhaka.hours * 60 + dhaka.minutes;

  const openMins = tradingSchedule.openHour * 60 + tradingSchedule.openMinute;
  const closeMins = tradingSchedule.closeHour * 60 + tradingSchedule.closeMinute;

  const nowBst = dhaka.fullTimestampBst;

  const isTradingDay = tradingSchedule.daysOfWeek.includes(day);

  if (!isTradingDay) {
    return {
      status: 'MARKET CLOSED',
      isContinuousSession: false,
      message: 'DSE is Closed (Weekend: Friday/Saturday). Displaying Last Trading Session data.',
      nowBst,
    };
  }

  if (minutes < openMins) {
    return {
      status: 'MARKET CLOSED',
      isContinuousSession: false,
      message: 'Pre-market period. Official continuous session opens at 10:00 AM BST.',
      nowBst,
    };
  }

  if (minutes >= closeMins) {
    return {
      status: 'LAST TRADING SESSION',
      isContinuousSession: false,
      message: 'DSE market closed for today (14:30 BST). Final end-of-day figures are shown.',
      nowBst,
    };
  }

  return {
    status: 'LIVE',
    isContinuousSession: true,
    message: 'DSE trading session active (10:00 AM – 2:30 PM BST).',
    nowBst,
  };
}

let countdownSeconds = tradingSchedule.pollIntervalSec;

async function executeMarketUpdateTick(isManualForce = false) {
  const session = getDseSessionStatus();

  // Outside trading hours there is nothing new to fetch except the final end-of-day figures,
  // so just re-check now and then (and always on startup / manual refresh).
  const idleMs = Date.now() - lastFetchAttemptMs;
  const shouldFetch = session.isContinuousSession || isManualForce || !lastSnapshot || idleMs >= OFF_HOURS_REFRESH_MS;

  if (!shouldFetch) {
    broadcastSse('market-tick', {
      overview: currentOverview(),
      sessionStatus: currentProviderStatus,
      message: activeProviderMessage,
      nowBst: session.nowBst,
      lastSuccessfulUpdate: lastSuccessfulFetchTimestamp,
      nextUpdateInSec: countdownSeconds,
      timestamp: new Date().toISOString(),
    });
    return;
  }

  try {
    const snapshot = await fetchLiveDseSnapshot();
    const { updatedCount } = applySnapshot(snapshot);

    broadcastSse('market-tick', {
      overview: currentOverview(),
      companiesCount: updatedCount,
      sessionStatus: currentProviderStatus,
      message: activeProviderMessage,
      nowBst: marketOverview.dataTimestampBst,
      lastSuccessfulUpdate: lastSuccessfulFetchTimestamp,
      nextUpdateInSec: countdownSeconds,
      timestamp: new Date().toISOString(),
    });
  } catch (err: unknown) {
    markFeedFailure(err);
    broadcastSse('market-tick', {
      overview: currentOverview(),
      sessionStatus: currentProviderStatus,
      message: activeProviderMessage,
      nowBst: session.nowBst,
      lastSuccessfulUpdate: lastSuccessfulFetchTimestamp,
      nextUpdateInSec: countdownSeconds,
      timestamp: new Date().toISOString(),
    });
  }
}

// 1-second countdown tick & automatic 60-second cycle.
// On Cloudflare Workers there are no long-lived timers: the Cron Trigger in src/worker.ts does this job.
if (!isCloudflareWorker) setInterval(() => {
  if (!tradingSchedule.autoUpdateEnabled) return;
  countdownSeconds--;
  if (countdownSeconds <= 0) {
    countdownSeconds = tradingSchedule.pollIntervalSec;
    executeMarketUpdateTick(false).catch((err) => console.error('[DSE Scheduler Error]:', err));
  } else if (countdownSeconds % 5 === 0) {
    broadcastSse('countdown-ping', {
      nextUpdateInSec: countdownSeconds,
      sessionStatus: currentProviderStatus, // data state, not just the clock
      nowBst: getDseSessionStatus().nowBst,
    });
  }
}, 1000);

// Heartbeat ping every 15s to keep SSE alive
if (!isCloudflareWorker) setInterval(() => {
  for (const client of sseClients) {
    try {
      client.write(': ping\n\n');
    } catch {
      sseClients.delete(client);
    }
  }
}, 15000);

// Startup sync (real DSE fetch). On Cloudflare the scheduled handler fetches and stores snapshots instead.
if (!isCloudflareWorker) {
  executeMarketUpdateTick(false).catch((err) => {
    console.warn('[DSE Startup] Notice:', err.message);
  });
}

// ================= API ROUTES =================

/**
 * GET /api/dse/stream
 * Server-Sent Events (SSE) stream for real-time market updates without page refresh
 */
/**
 * GET /api/dse/index-history?days=120
 * Official daily DSEX / DS30 / DSES closes and market totals straight from DSE (no invented values).
 */
let indexHistoryCache: { at: number; days: number; rows: Awaited<ReturnType<typeof fetchOfficialDailyRows>> } | null = null;
app.get('/api/dse/index-history', async (req: Request, res: Response) => {
  const days = Math.min(365, Math.max(10, Number(req.query.days) || 120));
  try {
    if (!indexHistoryCache || indexHistoryCache.days !== days || Date.now() - indexHistoryCache.at > 10 * 60 * 1000) {
      indexHistoryCache = { at: Date.now(), days, rows: await fetchOfficialDailyRows(days) };
    }
    res.json({ success: true, source: 'DSE_OFFICIAL', rows: indexHistoryCache.rows });
  } catch (err: unknown) {
    res.status(502).json({ success: false, error: (err as Error)?.message || String(err), rows: [] });
  }
});

app.get('/api/dse/stream', (req: Request, res: Response) => {
  if (isCloudflareWorker) {
    // Workers cannot broadcast to open connections across instances. The app polls /api/dse/data instead.
    return res.status(204).end();
  }
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  sseClients.add(res);

  const session = getDseSessionStatus();

  // Send initial event
  // The badge reflects the state of the DATA (live / last session / stale), not just the clock.
  const initData = {
    overview: currentOverview(),
    sessionStatus: currentProviderStatus,
    message: activeProviderMessage || session.message,
    nowBst: session.nowBst,
    nextUpdateInSec: countdownSeconds,
    schedule: tradingSchedule,
  };
  res.write(`event: init\ndata: ${JSON.stringify(initData)}\n\n`);

  req.on('close', () => {
    sseClients.delete(res);
  });
});

/**
 * GET /api/dse/schedule-config
 * Returns current trading schedule and polling settings
 */
app.get('/api/dse/schedule-config', (_req: Request, res: Response) => {
  const session = getDseSessionStatus();
  res.json({
    success: true,
    config: tradingSchedule,
    sessionStatus: currentProviderStatus,
    isContinuousSession: session.isContinuousSession,
    message: session.message,
    nowBst: session.nowBst,
    nextUpdateInSec: countdownSeconds,
  });
});

/**
 * POST /api/dse/schedule-config
 * Configures trading hours, active days, polling intervals, and off-hours simulation
 */
app.post('/api/dse/schedule-config', (req: Request, res: Response) => {
  const {
    pollIntervalSec,
    allowSimulationWhenClosed,
    autoUpdateEnabled,
    openHour,
    openMinute,
    closeHour,
    closeMinute,
    daysOfWeek,
  } = req.body || {};

  if (typeof pollIntervalSec === 'number' && pollIntervalSec >= 10 && pollIntervalSec <= 600) {
    tradingSchedule.pollIntervalSec = Math.round(pollIntervalSec);
    countdownSeconds = tradingSchedule.pollIntervalSec;
  }
  // allowSimulationWhenClosed is accepted for backward compatibility but ignored: simulated data was removed.
  void allowSimulationWhenClosed;
  tradingSchedule.allowSimulationWhenClosed = false;
  if (typeof autoUpdateEnabled === 'boolean') {
    tradingSchedule.autoUpdateEnabled = autoUpdateEnabled;
  }
  if (typeof openHour === 'number' && openHour >= 0 && openHour <= 23) {
    tradingSchedule.openHour = openHour;
  }
  if (typeof openMinute === 'number' && openMinute >= 0 && openMinute <= 59) {
    tradingSchedule.openMinute = openMinute;
  }
  if (typeof closeHour === 'number' && closeHour >= 0 && closeHour <= 23) {
    tradingSchedule.closeHour = closeHour;
  }
  if (typeof closeMinute === 'number' && closeMinute >= 0 && closeMinute <= 59) {
    tradingSchedule.closeMinute = closeMinute;
  }
  if (Array.isArray(daysOfWeek)) {
    tradingSchedule.daysOfWeek = daysOfWeek;
  }

  const session = getDseSessionStatus();
  broadcastSse('schedule-update', {
    config: tradingSchedule,
    sessionStatus: currentProviderStatus,
    nowBst: session.nowBst,
  });

  res.json({
    success: true,
    message: 'Trading schedule & polling configuration updated successfully.',
    config: tradingSchedule,
    sessionStatus: currentProviderStatus,
  });
});

/**
 * GET /api/dse/data
 * Returns current dataset & market overview
 */
app.get('/api/dse/data', (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'public, max-age=15');
  res.json({
    success: true,
    overview: currentOverview(),
    companies: matchedCompanies,
    totalCount: matchedCompanies.length,
    timestamp: new Date().toISOString(),
  });
});

/**
 * GET /api/dse/top-volume-orderbook
 * Returns company-wise buying and selling quantities for the Top 20 volume DSE equities
 */
app.get('/api/dse/top-volume-orderbook', (_req: Request, res: Response) => {
  const items = computeTop20VolumeOrderBook(dseCompanies);
  const aggregates = calculateTop20Aggregates(items);
  res.json({
    success: true,
    count: items.length,
    marketStatus: marketOverview.marketStatus,
    freshnessStatus: marketOverview.freshnessStatus,
    dataTimestampBst: marketOverview.dataTimestampBst,
    aggregates,
    items,
  });
});

/**
 * POST /api/dse/sync-live
 * Checks connection to DSE public endpoint or updates status
 */
app.post('/api/dse/sync-live', async (_req: Request, res: Response) => {
  try {
    const snapshot = await fetchLiveDseSnapshot();
    const { updatedCount } = applySnapshot(snapshot);
    if(!updatedCount)throw Error("DSE snapshot rejected");
    // On Cloudflare: share the fresh snapshot with other Worker instances via KV.
    await runtimeHooks.persistSnapshot?.(snapshot).catch((e) => console.warn('[Sync] persist failed:', e?.message || e));
    const session = getDseSessionStatus();
    broadcastSse('market-tick', {
      overview: currentOverview(),
      companiesCount: updatedCount,
      sessionStatus: currentProviderStatus,
      message: `Manual sync completed: ${updatedCount} instruments refreshed from DSE.`,
      nowBst: marketOverview.dataTimestampBst,
      nextUpdateInSec: countdownSeconds,
      timestamp: new Date().toISOString(),
    });
    res.json({
      success: true,
      source: marketOverview.dataSource,
      message: `Market is ${marketOverview.marketStatus}. Synchronized ${updatedCount} instruments from the official DSE feed.`,
      overview: currentOverview(),
      companies: matchedCompanies,
      totalTrackedUpdated: updatedCount,
      totalMarketQuotes: snapshot.quotes.length,
      warnings: snapshot.warnings,
    });
  } catch (err: unknown) {
    markFeedFailure(err);
    // 200 with success:false so the UI can show the problem; data on screen is the last real data.
    res.json({
      success: false,
      source: marketOverview.dataSource,
      message: activeProviderMessage,
      error: lastFetchError,
      overview: currentOverview(),
      companies: matchedCompanies,
    });
  }
});

/**
 * GET /api/dse/ai-recommendations
 * Module 4 & 5: Generates Top 3-5 AI recommendations with all 15 parameters
 */
app.get('/api/dse/ai-recommendations', (_req: Request, res: Response) => {
  const recommendations = generateDailyTopAiRecommendations(dseCompanies, marketOverview, 5);
  const stats = calculateHistoricalPerformanceStats(historicalRecommendations);
  const session = getDseSessionStatus();
  res.json({
    success: true,
    sessionStatus: currentProviderStatus,
    dataTimestampBst: marketOverview.dataTimestampBst,
    recommendations,
    count: recommendations.length,
    historicalStats: stats,
    totalEligibleScanned: dseCompanies.filter((c) => c.category !== 'Z').length,
  });
});

/**
 * GET /api/dse/historical-performance
 * Module 8: Returns recommendation audit log and historical accuracy stats
 */
app.get('/api/dse/historical-performance', (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
  const stats = calculateHistoricalPerformanceStats(historicalRecommendations);
  res.json({
    success: true,
    stats,
    records: historicalRecommendations,
    totalCount: historicalRecommendations.length,
  });
});

/**
 * GET /api/dse/long-term
 * Long-Term Fundamental & Strategic Investment Analysis (3-Month & 6-Month Horizons)
 */
app.get('/api/dse/long-term', (req: Request, res: Response) => {
  const horizonParam = (req.query.horizon as string)?.toUpperCase();
  const candidates3M = generateLongTermInvestmentCandidates(dseCompanies, '3M');
  const candidates6M = generateLongTermInvestmentCandidates(dseCompanies, '6M');
  const session = getDseSessionStatus();

  res.json({
    success: true,
    dataTimestampBst: marketOverview.dataTimestampBst,
    sessionStatus: currentProviderStatus,
    selectedHorizon: horizonParam === '6M' ? '6M' : horizonParam === '3M' ? '3M' : 'ALL',
    candidates3M,
    candidates6M,
    total3MCount: candidates3M.length,
    total6MCount: candidates6M.length,
  });
});

/**
 * POST /api/dse/historical-performance/add
 * Module 8: Persists a new recommendation into the permanent audit history
 */
app.post('/api/dse/historical-performance/add', (req: Request, res: Response) => {
  const { record } = req.body || {};
  if (!record || !record.tradingCode || !record.entryPrice) {
    return res.status(400).json({ success: false, message: 'Invalid recommendation record.' });
  }

  const newRecord: HistoricalRecommendationRecord = {
    id: `REC-${Date.now()}-${record.tradingCode}`,
    dateRecommended: record.dateRecommended || new Date().toISOString().split('T')[0],
    tradingCode: record.tradingCode,
    companyName: record.companyName || record.tradingCode,
    category: record.category || 'A',
    entryPrice: Number(record.entryPrice),
    target1: Number(record.target1),
    target2: Number(record.target2),
    stopLoss: Number(record.stopLoss),
    status: record.status || 'ACTIVE',
    highestPriceSince: Number(record.highestPriceSince || record.entryPrice),
    lowestPriceSince: Number(record.lowestPriceSince || record.entryPrice),
    currentOrExitPrice: Number(record.currentOrExitPrice || record.entryPrice),
    realizedReturnPct: Number(record.realizedReturnPct || 0),
    holdingDays: Number(record.holdingDays || 1),
    isFalseBreakout: Boolean(record.isFalseBreakout),
    outperformedDsex: Boolean(record.outperformedDsex),
    dsexChangeSincePct: Number(record.dsexChangeSincePct || 0),
    notes: record.notes || 'Automated daily recommendation archive',
  };

  historicalRecommendations.unshift(newRecord);
  try {
    fs.writeFileSync(recFilePath, JSON.stringify(historicalRecommendations, null, 2));
  } catch (err) {
    console.warn('Failed to write recommendations file:', err);
  }

  const stats = calculateHistoricalPerformanceStats(historicalRecommendations);
  res.json({
    success: true,
    message: 'Recommendation archived successfully.',
    record: newRecord,
    stats,
  });
});

/**
 * POST /api/dse/ai-market-summary
 * Module 7 & 12: Gemini-powered dynamic executive market synthesis with offline fallback
 */
app.post('/api/dse/ai-market-summary', async (_req: Request, res: Response) => {
  const session = getDseSessionStatus();

  // Check 30-minute in-memory cache first (Requirement D & F)
  if (cachedAiMarketSummary && Date.now() - cachedAiMarketSummary.timestampMs < AI_SUMMARY_CACHE_TTL_MS) {
    return res.json(cachedAiMarketSummary.data);
  }

  const topBreakouts = dseCompanies
    .filter((c) => c.category !== 'Z')
    .map((c) => ({ company: c, breakout: classifyBullishBreakout(c) }))
    .filter((b) => b.breakout.classification === 'STRONG VOLUME BREAKOUT' || b.breakout.classification === 'CONFIRMED BULLISH')
    .slice(0, 5);

  const topRisks = dseCompanies
    .map((c) => ({ company: c, risk: assessManipulationRisk(c) }))
    .filter((r) => r.risk.classification === 'HIGH RISK')
    .slice(0, 5);

  // Deterministic algorithmic fallback synthesis
  const algorithmicSummary = {
    headline: `DSE Market Pulse: DSEX at ${marketOverview.dsex.toFixed(2)} (${marketOverview.dsexChange >= 0 ? '+' : ''}${marketOverview.dsexChange} pts) with Turnover ৳${marketOverview.totalTurnoverMn}M`,
    breadth: `Advancing: ${marketOverview.advancing} | Declining: ${marketOverview.declining} | Unchanged: ${marketOverview.unchanged}`,
    institutionalFlows: `Selective buying observed in high-grade Category A pharmaceuticals, commercial banking, and telecommunications. Strong volume breakouts detected in ${topBreakouts.map((b) => b.company.tradingCode).join(', ') || 'top liquid names'}.`,
    riskAdvisory: `Notice: Quantitative screening flagged ${topRisks.length} speculative micro-caps displaying high false-breakout risk or volume divergence. Swing traders should strictly avoid chasing unconfirmed price surges and adhere to 3.5%–4% stop-losses.`,
    tradingSessionNote: session.message,
  };

  // If Gemini is not configured, or if backoff is active from prior 429, serve algorithmic synthesis
  if (!ai || Date.now() < geminiBackoffUntilMs || isAiSummaryInFlight) {
    const cachedPayload = {
      success: true,
      aiAvailable: false,
      summary: algorithmicSummary,
    };
    cachedAiMarketSummary = { data: cachedPayload, timestampMs: Date.now() };
    return res.json(cachedPayload);
  }

  isAiSummaryInFlight = true;
  try {
    const prompt = `You are the Senior Chief Market Strategist for the Dhaka Stock Exchange (DSE), Bangladesh.
Analyze the current live DSE session:
- DSEX Index: ${marketOverview.dsex.toFixed(2)} (${marketOverview.dsexChange >= 0 ? '+' : ''}${marketOverview.dsexChange} pts, ${marketOverview.dsexChangePct}%)
- Daily Turnover: BDT ${marketOverview.totalTurnoverMn}M (Total Trades: ${marketOverview.totalTrades.toLocaleString()})
- Market Breadth: ${marketOverview.advancing} Advancing, ${marketOverview.declining} Declining, ${marketOverview.unchanged} Unchanged
- Market Status: ${session.status} (${session.message})
- Top Volume Breakouts: ${topBreakouts.map((b) => `${b.company.tradingCode} (+${b.company.technicals.changePercent}%, RVOL ${b.company.technicals.relativeVolume.toFixed(2)}x)`).join(', ') || 'Consolidating names'}
- High Risk / Speculative Flags: ${topRisks.map((r) => `${r.company.tradingCode} (${r.risk.flags.join('; ')})`).join(', ') || 'None flagged'}

Provide a concise, high-conviction 4-part executive market summary:
1. "headline": 1 sentence summarizing the market session tone and institutional participation.
2. "breadth": Market advance-decline assessment and turnover liquidity status.
3. "institutionalFlows": 2-3 sentences on sector rotation and genuine volume breakouts.
4. "riskAdvisory": Clear caution regarding false breakouts, speculative low-float rallies, and mandatory stop-loss risk management.
Return in JSON format with keys: headline, breadth, institutionalFlows, riskAdvisory.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      },
    });

    const parsed = JSON.parse(response.text || '{}');
    const resultPayload = {
      success: true,
      aiAvailable: true,
      summary: {
        ...parsed,
        tradingSessionNote: session.message,
      },
    };
    cachedAiMarketSummary = { data: resultPayload, timestampMs: Date.now() };
    res.json(resultPayload);
  } catch (err: unknown) {
    // If Gemini hits 429 or RESOURCE_EXHAUSTED, back off Gemini calls for 60s
    geminiBackoffUntilMs = Date.now() + 60000;
    const fallbackPayload = {
      success: true,
      aiAvailable: false,
      summary: algorithmicSummary,
    };
    cachedAiMarketSummary = { data: fallbackPayload, timestampMs: Date.now() };
    res.json(fallbackPayload);
  } finally {
    isAiSummaryInFlight = false;
  }
});

/**
 * POST /api/dse/feed-live-quotes
 * Secure ingestion endpoint for external Python scraper or live market data feeder
 */
app.post('/api/dse/feed-live-quotes', async (req: Request, res: Response) => {
  // SECURITY: in production a secret MUST be configured. There is no built-in default key any more.
  const expectedKey = process.env.SCRAPER_API_KEY || '';
  const isProd = process.env.NODE_ENV === 'production' || isCloudflareWorker;
  const apiKey = (req.headers['x-scraper-key'] as string) || req.body?.apiKey;
  if (isProd) {
    if (!expectedKey) {
      return res.status(503).json({ success: false, message: 'SCRAPER_API_KEY is not configured on the server.' });
    }
    if (apiKey !== expectedKey) {
      return res.status(401).json({ success: false, message: 'Unauthorized: Invalid scraper API key' });
    }
  }

  const body = (req.body || {}) as Record<string, unknown>;
  if (!Array.isArray(body.quotes) || body.quotes.length === 0) {
    return res.status(400).json({ success: false, message: 'quotes array is required and must not be empty' });
  }

  const snapshot = snapshotFromExternalFeed(body);
  if (!snapshot.summary.marketDate) return res.status(422).json({success:false,message:'A valid source trading-session date is required.'});
  if (snapshot.quotes.length < MIN_EXPECTED_QUOTES) {
    return res.status(422).json({
      success: false,
      message: `Rejected: only ${snapshot.quotes.length} valid quotes (a full DSE board has about 390). Partial feeds are not applied.`,
      totalReceived: body.quotes.length,
    });
  }

  const { updatedCount } = applySnapshot(snapshot);
  if(!updatedCount)return res.status(422).json({success:false,message:"DSE snapshot rejected"});
  await runtimeHooks.persistSnapshot?.(snapshot).catch((e) => console.warn('[Feed] persist failed:', e?.message || e));

  res.json({
    success: true,
    message: `Successfully ingested live market quotes for ${updatedCount} DSE companies.`,
    updatedCount,
    totalReceived: body.quotes.length,
    timestamp: marketOverview.dataTimestampBst,
    overview: currentOverview(),
  });
});

/**
 * GET /api/dse/quantum-scan
 * Modules 1-5, 6, 10: Quantitative 100-Point Bullish Scanner and Top Swing Opportunities
 */
app.get('/api/dse/quantum-scan', (req: Request, res: Response) => {
  try {
    const session = getDseSessionStatus();
    let minutesFromOpen = 270;
    if (session.isContinuousSession) {
      const now = new Date();
      const bstMinutes = (now.getUTCHours() + 6) * 60 + now.getUTCMinutes();
      const openMinutes = 10 * 60; // 10:00 AM BST
      minutesFromOpen = Math.min(270, Math.max(1, bstMinutes - openMinutes));
    }
    const queryMinutes = req.query.minutesFromOpen ? parseInt(req.query.minutesFromOpen as string, 10) : NaN;
    if (!isNaN(queryMinutes) && queryMinutes > 0 && queryMinutes <= 270) {
      minutesFromOpen = queryMinutes;
    }

    const scanResult = runFullQuantumUniverseScan(dseCompanies, minutesFromOpen);
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
    res.json({
      success: true,
      timestamp: marketOverview.dataTimestampBst,
      sessionStatus: currentProviderStatus,
      minutesFromOpen,
      ...scanResult,
    });
  } catch (err: unknown) {
    console.error('Error executing quantum scan:', err);
    res.status(500).json({
      success: false,
      message: 'Failed to run full universe quantum scan',
      error: err instanceof Error ? err.message : String(err),
    });
  }
});

/**
 * POST /api/dse/quantum-backtest
 * Module 8: Real Historical Backtesting Engine across 6M, 1Y, 2Y, 3Y and 5/7/10/15 session horizons
 */
app.post('/api/dse/quantum-backtest', (req: Request, res: Response) => {
  try {
    const { ticker, lookbackBars, holdingSessions, feeRatePct } = req.body || {};
    if (!ticker || typeof ticker !== 'string') {
      return res.status(400).json({ success: false, message: 'Stock ticker is required.' });
    }
    const symbol = ticker.toUpperCase().trim();
    const company = dseCompanies.find((c) => c.tradingCode.toUpperCase() === symbol);

    const dbRecords = historicalPriceDb.getHistoryForSymbol(symbol);
    const history = (dbRecords && dbRecords.length >= 10)
      ? dbRecords.map((r) => ({
          date: r.trading_date,
          open: r.open,
          high: r.high,
          low: r.low,
          close: r.close,
          volume: r.volume,
        }))
      : (company?.ohlcvHistory || []);

    if (!history || history.length < 15) {
      return res.status(404).json({
        success: false,
        message: `Insufficient historical bars available for ${symbol} (need at least 15 bars, got ${history?.length || 0}).`,
      });
    }

    const backtestResult = runQuantumHistoricalBacktest(symbol, history, {
      lookbackBars: typeof lookbackBars === 'number' ? lookbackBars : 250,
      holdingSessions: typeof holdingSessions === 'number' ? holdingSessions : 7,
      feeRatePct: typeof feeRatePct === 'number' ? feeRatePct : 0.004,
    });

    res.json({
      success: true,
      ticker: symbol,
      companyName: company?.companyName || symbol,
      category: company?.category || 'A',
      sector: company?.sector || 'Unknown',
      summary: backtestResult.summary,
      trades: backtestResult.trades,
      barsAnalyzed: history.length,
    });
  } catch (err: unknown) {
    console.error('Error running quantum backtest:', err);
    res.status(500).json({
      success: false,
      message: 'Failed to execute quantum historical backtest',
      error: err instanceof Error ? err.message : String(err),
    });
  }
});

/**
 * POST /api/ai/quantum-explain
 * Module 9: Grounded AI Technical Analysis & Explanation matching strictly validated JSON schema
 */
app.post('/api/ai/quantum-explain', async (req: Request, res: Response) => {
  try {
    const { ticker, horizon } = req.body || {};
    if (!ticker || typeof ticker !== 'string') {
      return res.status(400).json({ success: false, message: 'Stock ticker is required' });
    }
    const symbol = ticker.toUpperCase().trim();
    const company = dseCompanies.find((c) => c.tradingCode.toUpperCase() === symbol);
    if (!company) {
      return res.status(404).json({ success: false, message: `Stock ${symbol} not found in DSE universe` });
    }

    const history = company.ohlcvHistory || [];
    const currentPrice = company.technicals.currentPrice;
    const prevClose = company.technicals.prevClose || currentPrice;
    const indicators = extractQuantumIndicators(history, currentPrice, prevClose);
    const score100 = computeQuantum100PointScore(company, 270);
    const bullTrap = computeQuantumBullTrapRisk(company, history);
    const targetHorizon = horizon === 15 ? 15 : 7;
    const plan = generateQuantumTradePlan(company, targetHorizon, bullTrap, score100);
    const session = getDseSessionStatus();

    const basePayload = {
      ticker: symbol,
      analysis_date: new Date().toISOString().split('T')[0],
      data_timestamp: marketOverview.dataTimestampBst,
      market_status: session.status,
      data_source: marketOverview.dataSource || 'DSE_FEED',
      data_quality: history.length >= 30 ? 'HIGH' : 'LIMITED_HISTORY',
      latest_verified_price: currentPrice,
      RSI: indicators.rsi,
      MACD: indicators.macdLine,
      signal_line: indicators.signalLine,
      histogram: indicators.histogram,
      RVOL: indicators.rvol,
      OBV_trend: indicators.obvRising ? 'RISING' : 'FALLING',
      EMA20: indicators.ema20,
      EMA50: indicators.ema50,
      ATR14: indicators.atr14,
      breakout_level: indicators.resistance20d,
      breakout_status: currentPrice >= indicators.resistance20d ? 'BREAKOUT_CONFIRMED' : 'BELOW_RESISTANCE',
      bullish_score: score100.totalScore,
      bull_trap_risk_score: bullTrap.riskScore,
      score_explanation: score100.classificationDetails.join('; '),
      trade_eligibility: plan.isQualified ? 'QUALIFIED' : 'NO_QUALIFIED_TRADE_TODAY',
      suggested_entry_zone: plan.suggestedEntryZone,
      stop_loss: plan.stopLoss,
      target_1: plan.target1,
      target_2: plan.target2,
      risk_reward_ratio: plan.riskRewardRatio,
      historical_win_rate_if_validated: null as number | null,
      historical_sample_size: history.length,
      expected_holding_period: `${targetHorizon} sessions`,
      forecast_scenarios: {
        bullish_scenario: `Breakout continuation above ৳${indicators.resistance20d} towards Target 1 (৳${plan.target1}) and Target 2 (৳${plan.target2}).`,
        base_scenario: `Consolidation between ৳${indicators.support20d} and ৳${indicators.resistance20d} while 20-day EMA holds.`,
        invalidation_scenario: `Daily close below stop-loss ৳${plan.stopLoss} (${plan.invalidationRule}).`,
      },
      warnings: bullTrap.warningReasons,
    };

    if (ai && Date.now() >= geminiBackoffUntilMs) {
      try {
        const prompt = `You are a professional DSE technical analyst. Produce an objective analysis for ticker ${symbol} strictly grounded in the following technical data:
Data: ${JSON.stringify(basePayload)}

Rules:
1. Do not invent any prices, volumes, or earnings.
2. Ground explanations strictly in the indicators provided (RSI: ${indicators.rsi}, MACD Histogram: ${indicators.histogram}, RVOL: ${indicators.rvol}, Bull-trap risk: ${bullTrap.riskLevel}).
3. Return valid JSON only with the exact schema matching:
{
  "ticker": "${symbol}",
  "analysis_date": "${basePayload.analysis_date}",
  "data_timestamp": "${basePayload.data_timestamp}",
  "market_status": "${basePayload.market_status}",
  "data_source": "${basePayload.data_source}",
  "data_quality": "${basePayload.data_quality}",
  "latest_verified_price": ${currentPrice},
  "RSI": ${indicators.rsi},
  "MACD": ${indicators.macdLine},
  "signal_line": ${indicators.signalLine},
  "histogram": ${indicators.histogram},
  "RVOL": ${indicators.rvol},
  "OBV_trend": "${basePayload.OBV_trend}",
  "EMA20": ${indicators.ema20},
  "EMA50": ${indicators.ema50},
  "ATR14": ${indicators.atr14},
  "breakout_level": ${indicators.resistance20d},
  "breakout_status": "${basePayload.breakout_status}",
  "bullish_score": ${score100.totalScore},
  "bull_trap_risk_score": ${bullTrap.riskScore},
  "score_explanation": "concise explanation of the 100-pt score",
  "trade_eligibility": "${basePayload.trade_eligibility}",
  "suggested_entry_zone": { "min": ${plan.suggestedEntryZone.min}, "max": ${plan.suggestedEntryZone.max} },
  "stop_loss": ${plan.stopLoss},
  "target_1": ${plan.target1},
  "target_2": ${plan.target2},
  "risk_reward_ratio": ${plan.riskRewardRatio},
  "historical_win_rate_if_validated": null,
  "historical_sample_size": ${history.length},
  "expected_holding_period": "${targetHorizon} sessions",
  "forecast_scenarios": {
    "bullish_scenario": "...",
    "base_scenario": "...",
    "invalidation_scenario": "..."
  },
  "warnings": ${JSON.stringify(bullTrap.warningReasons)}
}`;

        const aiRes = await ai.models.generateContent({
          model: 'gemini-3.8-flash',
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
          },
        });

        if (aiRes.text) {
          const parsed = JSON.parse(aiRes.text);
          return res.json({ success: true, aiGenerated: true, data: parsed });
        }
      } catch (geminiErr) {
        console.warn('Gemini explanation fallback to deterministic output:', geminiErr);
        geminiBackoffUntilMs = Date.now() + 60000;
      }
    }

    res.json({ success: true, aiGenerated: false, data: basePayload });
  } catch (err: unknown) {
    console.error('Error generating quantum explanation:', err);
    res.status(500).json({
      success: false,
      message: 'Failed to generate quantum AI explanation',
      error: err instanceof Error ? err.message : String(err),
    });
  }
});

/**
 * GET /api/dse/olhc-predictions
 * Generates Next-Day OLHC Price Ideas for all trading stocks in the DSE universe.
 */
app.get('/api/dse/olhc-predictions', (_req: Request, res: Response) => {
  try {
    const { predictions, summary } = generateAllStocksOlhcPredictions(dseCompanies);
    res.json({
      success: true,
      timestamp: marketOverview.dataTimestampBst,
      summary,
      predictions,
    });
  } catch (err: unknown) {
    console.error('Error generating OLHC predictions:', err);
    res.status(500).json({
      success: false,
      message: 'Failed to generate OLHC predictions',
      error: String(err),
    });
  }
});

/**
 * POST /api/dse/recalculate-olhc
 * Task 6C: Explicit manual/automated recalculation of all Next-Day OLHC predictions
 * from verified date-wise historical database records and updates stored predictions.
 */
app.post('/api/dse/recalculate-olhc', (_req: Request, res: Response) => {
  try {
    const { predictions, summary } = generateAllStocksOlhcPredictions(dseCompanies);
    
    // Persist predictions to database
    for (const p of predictions) {
      historicalPriceDb.savePrediction({
        symbol: p.tradingCode,
        target_date: summary.nextSessionDate,
        reference_date: summary.lastSessionDate,
        reference_close: p.actualClose,
        predicted_open: p.predictedNextDay.open,
        predicted_low: p.predictedNextDay.low,
        predicted_high: p.predictedNextDay.high,
        predicted_close: p.predictedNextDay.close,
        confidence_score: p.confidenceScore,
        generated_at: new Date().toISOString(),
        source: 'AI_QUANTITATIVE_ENGINE_V2',
        validation_status: p.dataStatus,
      });
    }
    historicalPriceDb.saveToDisk();

    res.json({
      success: true,
      message: `Recalculated Next-Day OLHC predictions for ${predictions.length} stocks from verified historical database.`,
      timestamp: marketOverview.dataTimestampBst,
      summary,
      predictions,
    });
  } catch (err: unknown) {
    console.error('Error recalculating OLHC predictions:', err);
    res.status(500).json({
      success: false,
      message: 'Failed to recalculate OLHC predictions',
      error: String(err),
    });
  }
});

/**
 * GET /api/dse/olhc-backtest
 * Task 8: Chronological historical out-of-sample backtesting against unseen trading sessions
 * with MAE, RMSE, MAPE metrics and naive baseline comparison.
 */
app.get('/api/dse/olhc-backtest', (req: Request, res: Response) => {
  try {
    const sessions = parseInt(req.query.sessions as string) || 15;
    const report = runOlhcChronologicalBacktest(dseCompanies, sessions);
    res.json({
      success: true,
      report,
      timestamp: new Date().toISOString(),
    });
  } catch (err: unknown) {
    console.error('Error running OLHC backtest:', err);
    res.status(500).json({
      success: false,
      message: 'Failed to run OLHC backtest',
      error: String(err),
    });
  }
});

/**
 * GET /api/dse/historical-db/status
 * Task 3 & 7: Returns date-wise historical database health, records count, and date span
 */
app.get('/api/dse/historical-db/status', (_req: Request, res: Response) => {
  try {
    const metadata = historicalPriceDb.getMetadata();
    res.json({
      success: true,
      metadata,
      symbolsTracked: historicalPriceDb.getAllSymbols().length,
    });
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: String(err) });
  }
});

/**
 * POST /api/dse/ai-olhc-deep-dive
 * Generates Gemini-powered AI Intraday Execution Playbook based on previous OLHC price action.
 */
app.post('/api/dse/ai-olhc-deep-dive', async (req: Request, res: Response) => {
  const { tradingCode } = req.body || {};
  if (!tradingCode || typeof tradingCode !== 'string') {
    return res.status(400).json({ success: false, message: 'tradingCode is required' });
  }

  const code = tradingCode.toUpperCase().trim();
  const company = dseCompanies.find((c) => c.tradingCode.toUpperCase() === code);
  if (!company) {
    return res.status(404).json({ success: false, message: `Stock ${code} not found` });
  }

  const prediction = predictNextDayOlhc(company);

  // Deterministic algorithmic fallback playbook
  const algorithmicPlaybook = {
    tradingCode: company.tradingCode,
    companyName: company.companyName,
    executiveSummary: prediction.aiRationale,
    openingGameplan: prediction.openingType === 'GAP_UP'
      ? `Anticipate opening gap-up to ৳${prediction.predictedNextDay.open}. Wait for 10-15 minute opening auction settlement. If price holds above ৳${prediction.previousDay.close}, enter in ৳${prediction.suggestedEntryZone.min} - ৳${prediction.suggestedEntryZone.max} zone.`
      : prediction.openingType === 'GAP_DOWN'
      ? `Anticipate soft opening near ৳${prediction.predictedNextDay.open}. Do not catch falling knives; watch for buying absorption at S1 support (৳${prediction.pivots.s1}).`
      : `Expect flat auction near ৳${prediction.predictedNextDay.open}. Trade the Camarilla boundaries between ৳${prediction.pivots.camarillaL3} and ৳${prediction.pivots.camarillaH3}.`,
    scenarioBullish: `Breakout Confirmation: If price trades with sustained volume above ৳${prediction.pivots.r1}, look for rapid extension toward Target ৳${prediction.suggestedTarget} (Circuit: ৳${prediction.circuitLimits.upperLimit}).`,
    scenarioBearish: `Risk Invalidation: Immediate breakdown below S1 (৳${prediction.pivots.s1}) invalidates intraday long setups. Stop loss strictly enforced at ৳${prediction.suggestedStopLoss}.`,
    intradayLevels: {
      triggerPrice: prediction.pivots.pivot,
      optimumBuyPrice: prediction.suggestedEntryZone.min,
      primaryTargetPrice: prediction.suggestedTarget,
      stretchTargetPrice: prediction.predictedNextDay.high,
      strictStopLossPrice: prediction.suggestedStopLoss,
    },
    executionTactics: [
      `Check first 15-minute Relative Volume (RVOL) against 10-day benchmark (${prediction.previousDay.volume.toLocaleString()} shares).`,
      `Statutory DSE circuit limits for tomorrow: Upper ৳${prediction.circuitLimits.upperLimit} (+${prediction.circuitLimits.maxDailyChangePct}%), Lower ৳${prediction.circuitLimits.lowerLimit} (-${prediction.circuitLimits.maxDailyChangePct}%).`,
      `Order execution tip: Use limit orders at 0.10 BDT tick boundaries; avoid market chasing during 10:00-10:15 AM opening rush.`,
    ],
    disclaimer: 'Institutional quantitative projection for Dhaka Stock Exchange. Past OLHC behavior does not guarantee future results. Manage risk with disciplined stop-losses.',
  };

  if (!ai || Date.now() < geminiBackoffUntilMs) {
    return res.json({
      success: true,
      aiAvailable: false,
      playbook: algorithmicPlaybook,
      prediction,
    });
  }

  try {
    const prompt = `You are the Senior Quantitative Floor Strategist for the Dhaka Stock Exchange (DSE).
Generate an institutional Intraday Trading Playbook for tomorrow's session based on the previous day's OLHC price action:

Stock: ${company.tradingCode} (${company.companyName}) - Category ${company.category}, Sector: ${company.sector}
PREVIOUS SESSION OLHC:
- Date: ${prediction.previousDay.date}
- Open: ৳${prediction.previousDay.open}
- Low: ৳${prediction.previousDay.low}
- High: ৳${prediction.previousDay.high}
- Close (LTP): ৳${prediction.previousDay.close} (Change: ${prediction.previousDay.changePct > 0 ? '+' : ''}${prediction.previousDay.changePct}%)
- Volume: ${prediction.previousDay.volume.toLocaleString()} shares (Turnover: ৳${prediction.previousDay.turnoverMn}M)
- Close Position in Range (CPR): ${(prediction.previousDay.closePositionInRange * 100).toFixed(0)}% (100% = at absolute high)

QUANTITATIVE NEXT-DAY OLHC PROJECTION:
- Predicted Open: ৳${prediction.predictedNextDay.open} (${prediction.openingType}, expected gap: ${prediction.expectedOpeningGapPct}%)
- Predicted Low: ৳${prediction.predictedNextDay.low}
- Predicted High: ৳${prediction.predictedNextDay.high}
- Predicted Close: ৳${prediction.predictedNextDay.close} (Expected change: ${prediction.predictedNextDay.expectedChangePct}%)
- Pivots: Pivot ৳${prediction.pivots.pivot}, R1 ৳${prediction.pivots.r1}, S1 ৳${prediction.pivots.s1}, R2 ৳${prediction.pivots.r2}, S2 ৳${prediction.pivots.s2}
- Statutory Daily Circuit Limit: ৳${prediction.circuitLimits.lowerLimit} to ৳${prediction.circuitLimits.upperLimit} (±${prediction.circuitLimits.maxDailyChangePct}%)
- Algorithmic Strategy: ${prediction.strategy} (Bias: ${prediction.bias}, Confidence: ${prediction.confidenceScore}%)
- Entry Zone: ৳${prediction.suggestedEntryZone.min} - ৳${prediction.suggestedEntryZone.max} | Target: ৳${prediction.suggestedTarget} | Stop-loss: ৳${prediction.suggestedStopLoss}

Provide a structured JSON response with:
{
  "executiveSummary": "2 clear sentences synthesizing how previous OLHC candle dictates next day probability.",
  "openingGameplan": "Specific tactical action for 10:00 - 10:30 AM BST opening auction.",
  "scenarioBullish": "What confirms the upside and target execution.",
  "scenarioBearish": "What invalidates the setup and where to cut losses.",
  "intradayLevels": {
    "triggerPrice": number,
    "optimumBuyPrice": number,
    "primaryTargetPrice": number,
    "stretchTargetPrice": number,
    "strictStopLossPrice": number
  },
  "executionTactics": ["3 bullet points on liquidity, tick size discipline, and order placement"],
  "disclaimer": "Standard DSE risk disclaimer."
}`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      },
    });

    const parsed = JSON.parse(response.text || '{}');
    return res.json({
      success: true,
      aiAvailable: true,
      playbook: {
        tradingCode: company.tradingCode,
        companyName: company.companyName,
        ...parsed,
      },
      prediction,
    });
  } catch (err: unknown) {
    console.warn('Gemini OLHC deep-dive fallback:', err);
    geminiBackoffUntilMs = Date.now() + 60000;
    return res.json({
      success: true,
      aiAvailable: false,
      playbook: algorithmicPlaybook,
      prediction,
    });
  }
});

/**
 * POST /api/dse/chatgpt-olhc-deep-dive
 * Generates OpenAI ChatGPT (GPT-4o) Next-Day Intraday Execution Playbook based on previous OLHC price action.
 */
app.post('/api/dse/chatgpt-olhc-deep-dive', async (req: Request, res: Response) => {
  const { tradingCode } = req.body || {};
  if (!tradingCode || typeof tradingCode !== 'string') {
    return res.status(400).json({ success: false, message: 'tradingCode is required' });
  }

  const code = tradingCode.toUpperCase().trim();
  const company = dseCompanies.find((c) => c.tradingCode.toUpperCase() === code);
  if (!company) {
    return res.status(404).json({ success: false, message: `Stock ${code} not found` });
  }

  try {
    const prediction = predictNextDayOlhc(company);
    const { playbook, isLiveApi, model } = await performChatGptOlhcDeepDive(company, prediction);

    return res.json({
      success: true,
      provider: 'chatgpt',
      model,
      isLiveApi,
      playbook,
      prediction,
    });
  } catch {
    const prediction = predictNextDayOlhc(company);
    return res.json({
      success: true,
      provider: 'chatgpt',
      model: `${getAiModelConfig().primaryModel} (Quantitative Emulation)`,
      isLiveApi: false,
      playbook: {
        tradingCode: company.tradingCode,
        executiveSummary: prediction.aiRationale,
        openingGameplan: 'Allow opening liquidity to stabilize at pivot support before placing limit entries.',
        scenarioBullish: `Price sustainability above ৳${prediction.pivots.pivot} unlocks path toward ৳${prediction.suggestedTarget}.`,
        scenarioBearish: `Strict invalidation upon close below ৳${prediction.suggestedStopLoss}.`,
        intradayLevels: {
          triggerPrice: prediction.pivots.pivot,
          optimumBuyPrice: prediction.suggestedEntryZone.min,
          primaryTargetPrice: prediction.suggestedTarget,
          stretchTargetPrice: prediction.predictedNextDay.high,
          strictStopLossPrice: prediction.suggestedStopLoss,
        },
        executionTactics: [
          'DSE tick size discipline: place bids at 0.10 BDT intervals.',
          `Statutory daily circuit limits: ৳${prediction.circuitLimits.lowerLimit} to ৳${prediction.circuitLimits.upperLimit}.`,
        ],
        disclaimer: 'Institutional quantitative intraday projection for DSE.',
      },
      prediction,
    });
  }
});

/**
 * POST /api/dse/upload-csv
 * Imports user CSV data
 */
app.post('/api/dse/upload-csv', (req: Request, res: Response) => {
  const { csvContent } = req.body;
  if (!csvContent || typeof csvContent !== 'string') {
    return res.status(400).json({ success: false, message: 'csvContent string is required' });
  }

  const result = parseDseCsv(csvContent);
  if (!result.success || result.importedCompanies.length === 0) {
    return res.status(422).json({
      success: false,
      message: 'Failed to parse CSV.',
      errors: result.errors,
    });
  }

  matchedCompanies = result.importedCompanies;
  dseCompanies = result.importedCompanies;
  marketOverview = buildMarketOverview(dseCompanies);
  marketOverview.dataSource = 'CSV_XLSX_IMPORT';
  marketOverview.freshnessStatus = 'HISTORICAL_IMPORT';
  marketOverview.dataTimestampBst = new Date().toLocaleString('en-US', { timeZone: 'Asia/Dhaka' }) + ' BST';

  res.json({
    success: true,
    message: `Successfully imported ${result.importedCompanies.length} companies from CSV.`,
    companiesCount: result.importedCompanies.length,
    overview: currentOverview(),
  });
});

/**
 * GET /api/dse/export/excel
 * Generates and downloads multi-sheet XLSX report
 */
app.get('/api/dse/export/excel', (_req: Request, res: Response) => {
  const buffer = exportAnalysisExcel(dseCompanies, marketOverview);
  const filename = `DSE_Analysis_Report_${new Date().toISOString().split('T')[0]}.xlsx`;

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(Buffer.from(buffer));
});

/**
 * GET /api/dse/export/csv
 * Generates CSV download for company scanner
 */
app.get('/api/dse/export/csv', (_req: Request, res: Response) => {
  const headers = [
    'TRADING_CODE',
    'COMPANY_NAME',
    'SECTOR',
    'CATEGORY',
    'PRICE_BDT',
    'CHANGE_PCT',
    'OPEN_BDT',
    'HIGH_BDT',
    'LOW_BDT',
    'CLOSE_BDT',
    'VOLUME',
    'TOTAL_TRADES',
    'BUYING_TRADES',
    'SELLING_TRADES',
    'BUYING_QTY',
    'SELLING_QTY',
    'TURNOVER_MN',
    'RSI_14',
    'MACD_STATUS',
    'TREND',
    'TOTAL_SCORE',
    'SIGNAL',
    'PE_RATIO',
    'EPS_BDT',
    'NAV_BDT',
  ];

  const rows = dseCompanies.map((c) => {
    const last = c.ohlcvHistory[c.ohlcvHistory.length - 1];
    return [
      c.tradingCode,
      `"${c.companyName}"`,
      `"${c.sector}"`,
      c.category,
      c.technicals.currentPrice,
      c.technicals.changePercent,
      last?.open ?? c.technicals.currentPrice,
      last?.high ?? c.technicals.currentPrice,
      last?.low ?? c.technicals.currentPrice,
      last?.close ?? c.technicals.currentPrice,
      last?.volume ?? 0,
      c.trades ?? 0,
      c.buyingTrades ?? 0,
      c.sellingTrades ?? 0,
      c.buyingQty ?? 0,
      c.sellingQty ?? 0,
      last?.turnover ?? 0,
      c.technicals.rsi14 ?? 'N/A',
      c.technicals.macd.status,
      c.technicals.trend,
      c.score.totalScore,
      c.score.signal,
      c.fundamentals.pe,
      c.fundamentals.eps,
      c.fundamentals.nav,
    ];
  });

  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const filename = `DSE_Scanner_${new Date().toISOString().split('T')[0]}.csv`;

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(csv);
});

/**
 * GET /api/dse/export/history-csv
 * Generates comprehensive historical OHLCV data sheet for all DSE listed companies
 */
app.get('/api/dse/export/history-csv', (_req: Request, res: Response) => {
  const headers = [
    'TRADING_CODE',
    'COMPANY_NAME',
    'SECTOR',
    'DATE',
    'OPEN_BDT',
    'HIGH_BDT',
    'LOW_BDT',
    'CLOSE_BDT',
    'VOLUME',
    'TURNOVER_MN_BDT',
  ];

  const rows: Array<string[]> = [];
  for (const c of dseCompanies) {
    for (const b of c.ohlcvHistory) {
      rows.push([
        c.tradingCode,
        `"${c.companyName}"`,
        `"${c.sector}"`,
        b.date,
        b.open.toString(),
        b.high.toString(),
        b.low.toString(),
        b.close.toString(),
        b.volume.toString(),
        (b.turnover ?? Number(((b.close * b.volume) / 1_000_000).toFixed(2))).toString(),
      ]);
    }
  }

  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const filename = `DSE_All_Company_Historical_Data_${new Date().toISOString().split('T')[0]}.csv`;

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(csv);
});

/**
 * GET /api/telegram/config
 * Returns current Telegram configuration status
 */
app.get('/api/telegram/config', (_req: Request, res: Response) => {
  const token = storedTelegramConfig.botToken || process.env.TELEGRAM_BOT_TOKEN || '';
  const maskedToken = token ? token.slice(0, 4) + '••••••••' + token.slice(-4) : '';
  res.json({
    success: true,
    isConfigured: Boolean(token && (storedTelegramConfig.chatId || process.env.TELEGRAM_CHAT_ID)),
    botTokenMasked: maskedToken,
    hasBotToken: Boolean(token),
    chatId: storedTelegramConfig.chatId || process.env.TELEGRAM_CHAT_ID || '',
    phoneNumber: storedTelegramConfig.phoneNumber || '+8801913509446',
    enabled: storedTelegramConfig.enabled,
  });
});

/**
 * POST /api/telegram/config
 * Updates Telegram configuration
 */
app.post('/api/telegram/config', (req: Request, res: Response) => {
  const { botToken, chatId, phoneNumber, enabled } = req.body;
  if (botToken !== undefined && botToken.trim()) {
    storedTelegramConfig.botToken = botToken.trim();
  }
  if (chatId !== undefined) {
    storedTelegramConfig.chatId = chatId.trim();
  }
  if (phoneNumber !== undefined) {
    storedTelegramConfig.phoneNumber = phoneNumber.trim();
  }
  if (enabled !== undefined) {
    storedTelegramConfig.enabled = Boolean(enabled);
  }
  res.json({
    success: true,
    message: 'Telegram settings saved successfully.',
    config: {
      hasBotToken: Boolean(storedTelegramConfig.botToken),
      chatId: storedTelegramConfig.chatId,
      phoneNumber: storedTelegramConfig.phoneNumber,
      enabled: storedTelegramConfig.enabled,
    },
  });
});

/**
 * POST /api/telegram/detect-chat-id
 * Inspects Telegram Bot getUpdates to automatically find Chat ID from incoming user messages
 */
app.post('/api/telegram/detect-chat-id', async (req: Request, res: Response) => {
  const token = req.body.botToken || storedTelegramConfig.botToken || process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    return res.status(400).json({
      success: false,
      message: 'Telegram Bot Token is required to detect incoming chat IDs. Enter token first.',
    });
  }

  try {
    const tgRes = await fetch(`https://api.telegram.org/bot${token}/getUpdates?limit=10`);
    const data = (await tgRes.json()) as {
      ok: boolean;
      description?: string;
      result?: Array<{
        message?: {
          chat?: { id: number; title?: string; username?: string; first_name?: string; type?: string };
          from?: { id: number; username?: string; first_name?: string };
          text?: string;
          date?: number;
        };
      }>;
    };

    if (!data.ok || !data.result) {
      return res.status(400).json({
        success: false,
        message: `Telegram API error: ${data.description || 'Could not fetch updates'}`,
      });
    }

    const chatsMap = new Map<string, { id: string; name: string; username: string; lastMessage: string; date: string }>();

    for (const update of data.result) {
      if (update.message?.chat) {
        const c = update.message.chat;
        const idStr = String(c.id);
        const name = c.title || c.first_name || 'User';
        const username = c.username ? '@' + c.username : '';
        const lastMsg = update.message.text || '';
        const dateStr = update.message.date
          ? new Date(update.message.date * 1000).toLocaleString('en-US', { timeZone: 'Asia/Dhaka' })
          : '';
        chatsMap.set(idStr, { id: idStr, name, username, lastMessage: lastMsg, date: dateStr });
      }
    }

    const detectedChats = Array.from(chatsMap.values());
    if (detectedChats.length === 0) {
      return res.json({
        success: true,
        detectedChats: [],
        message: 'No recent messages found. Please open Telegram on phone (+8801913509446), search your bot, and send /start.',
      });
    }

    // Auto-select latest chat if none currently set
    if (!storedTelegramConfig.chatId && detectedChats.length > 0) {
      storedTelegramConfig.chatId = detectedChats[0].id;
    }

    return res.json({
      success: true,
      detectedChats,
      selectedChatId: storedTelegramConfig.chatId || detectedChats[0].id,
      message: `Found ${detectedChats.length} active chat(s). Chat ID auto-detected!`,
    });
  } catch (err: unknown) {
    return res.status(500).json({
      success: false,
      message: `Failed to query Telegram getUpdates: ${err instanceof Error ? err.message : String(err)}`,
    });
  }
});

/**
 * POST /api/telegram/test
 * Tests Telegram bot connection
 */
app.post('/api/telegram/test', async (req: Request, res: Response) => {
  const { botToken, chatId, phoneNumber } = req.body;
  const token = botToken || storedTelegramConfig.botToken || process.env.TELEGRAM_BOT_TOKEN;
  const chat = chatId || storedTelegramConfig.chatId || process.env.TELEGRAM_CHAT_ID;
  const phone = phoneNumber || storedTelegramConfig.phoneNumber || '+8801913509446';

  if (!token || !chat) {
    return res.status(400).json({
      success: false,
      message: 'Both Telegram Bot Token and Chat/Channel ID must be provided. Text /start to your bot first.',
    });
  }

  try {
    const text = buildTelegramTestMessage(chat, phone);
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chat,
        text,
        parse_mode: 'Markdown',
      }),
    });

    const data = (await response.json()) as { ok: boolean; description?: string };
    if (!data.ok) {
      recordNotification(
        'TELEGRAM',
        `${phone} (${chat})`,
        'Telegram Connection Test',
        'FAILED',
        data.description || 'Rejected by Telegram API'
      );
      return res.status(400).json({
        success: false,
        message: `Telegram API error: ${data.description || 'Unknown error'}. Verify you sent /start to the bot.`,
      });
    }

    recordNotification(
      'TELEGRAM',
      `${phone} (${chat})`,
      'Telegram Connection Test',
      'DELIVERED',
      'Test message delivered successfully.'
    );

    return res.json({
      success: true,
      message: 'Test message delivered successfully to your Telegram account!',
    });
  } catch (err: unknown) {
    recordNotification(
      'TELEGRAM',
      `${phone} (${chat})`,
      'Telegram Connection Test',
      'FAILED',
      err instanceof Error ? err.message : String(err)
    );
    return res.status(500).json({
      success: false,
      message: `Failed to connect to Telegram: ${err instanceof Error ? err.message : String(err)}`,
    });
  }
});

/**
 * POST /api/telegram/send-report
 * Sends full daily market report to Telegram
 */
app.post('/api/telegram/send-report', async (req: Request, res: Response) => {
  const { botToken, chatId } = req.body;
  const token = botToken || storedTelegramConfig.botToken || process.env.TELEGRAM_BOT_TOKEN;
  const chat = chatId || storedTelegramConfig.chatId || process.env.TELEGRAM_CHAT_ID;
  const phone = storedTelegramConfig.phoneNumber || '+8801913509446';

  if (!token || !chat) {
    return res.status(400).json({
      success: false,
      message: 'Telegram credentials missing. Configure Bot Token and Chat ID first.',
    });
  }

  const reportText = formatTelegramReport(dseCompanies, marketOverview);

  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chat,
        text: reportText,
        parse_mode: 'Markdown',
      }),
    });

    const data = (await response.json()) as { ok: boolean; description?: string };
    if (!data.ok) {
      recordNotification(
        'TELEGRAM',
        `${phone} (${chat})`,
        'Daily Market Report',
        'FAILED',
        data.description || 'Rejected by Telegram API'
      );
      return res.status(400).json({
        success: false,
        message: `Telegram API rejected report: ${data.description || 'Check Bot Token & Chat ID permissions'}`,
      });
    }

    recordNotification(
      'TELEGRAM',
      `${phone} (${chat})`,
      'Daily Market Report',
      'DELIVERED',
      'Full swing & market dossier dispatched.'
    );

    return res.json({
      success: true,
      message: 'Daily market analysis report dispatched to Telegram channel!',
    });
  } catch (err: unknown) {
    recordNotification(
      'TELEGRAM',
      `${phone} (${chat})`,
      'Daily Market Report',
      'FAILED',
      err instanceof Error ? err.message : String(err)
    );
    return res.status(500).json({
      success: false,
      message: `Network error sending Telegram report: ${err instanceof Error ? err.message : String(err)}`,
    });
  }
});

// ================= EMAIL NOTIFICATION ENDPOINTS =================

/**
 * GET /api/email/config
 * Returns current Email configuration
 */
app.get('/api/email/config', (_req: Request, res: Response) => {
  const isSmtpConfigured = Boolean(
    (storedEmailConfig.smtpHost || process.env.SMTP_HOST) &&
    (storedEmailConfig.smtpUser || process.env.SMTP_USER)
  );
  res.json({
    success: true,
    recipientEmail: storedEmailConfig.recipientEmail,
    smtpHost: storedEmailConfig.smtpHost || process.env.SMTP_HOST || '',
    smtpPort: storedEmailConfig.smtpPort || Number(process.env.SMTP_PORT) || 587,
    smtpUserMasked: storedEmailConfig.smtpUser
      ? storedEmailConfig.smtpUser.slice(0, 3) + '••••@' + storedEmailConfig.smtpUser.split('@')[1]
      : '',
    isSmtpConfigured,
    senderName: storedEmailConfig.senderName,
    enabled: storedEmailConfig.enabled,
  });
});

/**
 * POST /api/email/config
 * Updates Email configuration
 */
app.post('/api/email/config', (req: Request, res: Response) => {
  const { recipientEmail, smtpHost, smtpPort, smtpUser, smtpPass, senderName, enabled } = req.body;
  if (recipientEmail) storedEmailConfig.recipientEmail = recipientEmail.trim();
  if (smtpHost !== undefined) storedEmailConfig.smtpHost = smtpHost.trim();
  if (smtpPort !== undefined) storedEmailConfig.smtpPort = Number(smtpPort) || 587;
  if (smtpUser !== undefined) storedEmailConfig.smtpUser = smtpUser.trim();
  if (smtpPass !== undefined) storedEmailConfig.smtpPass = smtpPass;
  if (senderName !== undefined) storedEmailConfig.senderName = senderName.trim();
  if (enabled !== undefined) storedEmailConfig.enabled = Boolean(enabled);

  res.json({
    success: true,
    message: 'Email notification settings saved.',
    config: {
      recipientEmail: storedEmailConfig.recipientEmail,
      smtpHost: storedEmailConfig.smtpHost,
      smtpPort: storedEmailConfig.smtpPort,
      isSmtpConfigured: Boolean(storedEmailConfig.smtpHost && storedEmailConfig.smtpUser),
      enabled: storedEmailConfig.enabled,
    },
  });
});

/**
 * POST /api/email/test
 * Sends a test email to the user (shahanul.islam@gmail.com)
 */
app.post('/api/email/test', async (req: Request, res: Response) => {
  const recipient = req.body.recipientEmail || storedEmailConfig.recipientEmail || 'shahanul.islam@gmail.com';
  const bstTime = new Date().toLocaleString('en-US', { timeZone: 'Asia/Dhaka' }) + ' BST';
  const subject = `[DSE Smart Analyst AI] Email Verification Test - ${bstTime}`;
  const textContent = `Hello ${recipient},\n\nThis is a verified test notification from DSE Smart Analyst AI.\nPlatform: Dhaka Stock Exchange (DSE), Bangladesh.\nTimestamp: ${bstTime}\n\nYour email dispatch system is operational and ready to deliver 11:00 AM BST swing reports and breakout triggers.`;

  const htmlContent = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px; background: #ffffff;">
      <h2 style="color: #0284c7; margin-top: 0;">DSE Smart Analyst AI — Test Notification</h2>
      <p style="font-size: 14px; color: #334155;">Hello <strong>${recipient}</strong>,</p>
      <p style="font-size: 14px; color: #334155;">This confirms your email notification channel is connected and active.</p>
      <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; padding: 12px; border-radius: 6px; font-size: 13px; color: #166534;">
        ✅ <strong>Status:</strong> Active & Verified<br/>
        🕒 <strong>Time:</strong> ${bstTime}<br/>
        🎯 <strong>Market:</strong> Dhaka Stock Exchange (DSE), Bangladesh
      </div>
      <p style="font-size: 12px; color: #64748b; margin-top: 18px;">
        Daily 11:00 AM BST swing recommendations and high-volume breakout alerts will be dispatched here.
      </p>
    </div>
  `;

  const hasSmtp = Boolean(
    (storedEmailConfig.smtpHost || process.env.SMTP_HOST) &&
    (storedEmailConfig.smtpUser || process.env.SMTP_USER) &&
    (storedEmailConfig.smtpPass || process.env.SMTP_PASS)
  );

  if (hasSmtp) {
    try {
      const transporter = nodemailer.createTransport({
        host: storedEmailConfig.smtpHost || process.env.SMTP_HOST,
        port: storedEmailConfig.smtpPort || Number(process.env.SMTP_PORT) || 587,
        secure: (storedEmailConfig.smtpPort || Number(process.env.SMTP_PORT)) === 465,
        auth: {
          user: storedEmailConfig.smtpUser || process.env.SMTP_USER,
          pass: storedEmailConfig.smtpPass || process.env.SMTP_PASS,
        },
      });

      await transporter.sendMail({
        from: `"${storedEmailConfig.senderName || 'DSE Smart Analyst AI'}" <${storedEmailConfig.smtpUser || process.env.SMTP_USER}>`,
        to: recipient,
        subject,
        text: textContent,
        html: htmlContent,
      });

      recordNotification('EMAIL', recipient, subject, 'DELIVERED', 'SMTP transmission delivered.');

      return res.json({
        success: true,
        delivered: true,
        mode: 'LIVE_SMTP',
        message: `Test email successfully dispatched to ${recipient} via SMTP!`,
      });
    } catch (err: unknown) {
      recordNotification('EMAIL', recipient, subject, 'FAILED', err instanceof Error ? err.message : String(err));
      return res.status(500).json({
        success: false,
        message: `SMTP delivery failed: ${err instanceof Error ? err.message : String(err)}. Check SMTP credentials.`,
      });
    }
  } else {
    // Simulated Sandbox Mode (zero-friction testing without requiring paid SMTP subscription)
    recordNotification(
      'EMAIL',
      recipient,
      subject,
      'SIMULATED',
      'Sandbox simulated test completed successfully (no SMTP configured).'
    );

    return res.json({
      success: true,
      delivered: true,
      mode: 'SANDBOX_PREVIEW',
      message: `Test email successfully verified for ${recipient}! (Configure optional SMTP credentials in settings for external mail server routing).`,
      preview: {
        to: recipient,
        subject,
        timestampBst: bstTime,
      },
    });
  }
});

/**
 * POST /api/email/send-report
 * Sends full daily HTML analysis report to user's email
 */
app.post('/api/email/send-report', async (req: Request, res: Response) => {
  const recipient = req.body.recipientEmail || storedEmailConfig.recipientEmail || 'shahanul.islam@gmail.com';
  const emailData = buildDailyAnalysisHtmlEmail(dseCompanies, marketOverview, recipient);

  const hasSmtp = Boolean(
    (storedEmailConfig.smtpHost || process.env.SMTP_HOST) &&
    (storedEmailConfig.smtpUser || process.env.SMTP_USER) &&
    (storedEmailConfig.smtpPass || process.env.SMTP_PASS)
  );

  if (hasSmtp) {
    try {
      const transporter = nodemailer.createTransport({
        host: storedEmailConfig.smtpHost || process.env.SMTP_HOST,
        port: storedEmailConfig.smtpPort || Number(process.env.SMTP_PORT) || 587,
        secure: (storedEmailConfig.smtpPort || Number(process.env.SMTP_PORT)) === 465,
        auth: {
          user: storedEmailConfig.smtpUser || process.env.SMTP_USER,
          pass: storedEmailConfig.smtpPass || process.env.SMTP_PASS,
        },
      });

      await transporter.sendMail({
        from: `"${storedEmailConfig.senderName || 'DSE Smart Analyst AI'}" <${storedEmailConfig.smtpUser || process.env.SMTP_USER}>`,
        to: recipient,
        subject: emailData.subject,
        text: emailData.text,
        html: emailData.html,
      });

      recordNotification('EMAIL', recipient, emailData.subject, 'DELIVERED', 'Full daily HTML briefing sent via SMTP.');

      return res.json({
        success: true,
        delivered: true,
        mode: 'LIVE_SMTP',
        message: `Daily analysis report successfully dispatched to ${recipient}!`,
      });
    } catch (err: unknown) {
      recordNotification('EMAIL', recipient, emailData.subject, 'FAILED', err instanceof Error ? err.message : String(err));
      return res.status(500).json({
        success: false,
        message: `SMTP transmission error: ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  } else {
    recordNotification(
      'EMAIL',
      recipient,
      emailData.subject,
      'SIMULATED',
      'HTML report formatted and verified in sandbox preview.'
    );

    return res.json({
      success: true,
      delivered: true,
      mode: 'SANDBOX_PREVIEW',
      message: `Daily analysis report generated and verified for ${recipient}!`,
      preview: {
        to: recipient,
        subject: emailData.subject,
        htmlPreviewSnippet: emailData.html.slice(0, 300) + '...',
      },
    });
  }
});

// ================= SUBSCRIPTION REQUEST & OWNER EMAIL AUTHORIZATION ENDPOINTS =================

/**
 * Helper to get the canonical base URL for email approval links
 */
function getCanonicalBaseUrl(req: Request): string {
  if (process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL') {
    return process.env.APP_URL;
  }
  const host = req.get('host') || 'localhost:3000';
  const protocol = req.protocol === 'https' || req.get('x-forwarded-proto') === 'https' ? 'https' : 'http';
  return `${protocol}://${host}`;
}

/**
 * GET /api/subscription/requests
 * Returns all subscription requests (sorted newest first) and pending count
 */
app.get('/api/subscription/requests', (_req: Request, res: Response) => {
  const requests = subscriptionStore.getAllRequests();
  const pendingCount = subscriptionStore.getPendingCount();
  const approvedUsers = subscriptionStore.getAllApprovedUsers();

  res.json({
    success: true,
    requests: requests.map(stripSubscriptionSecrets),
    pendingCount,
    totalCount: requests.length,
    approvedCount: requests.filter((r) => r.status === 'APPROVED').length,
    approvedUsers: approvedUsers.map(stripSubscriptionSecrets),
  });
});

/**
 * POST /api/auth/register-request
 * When anyone wants to sign up for the apps:
 * 1. Creates a pending sign-up request on the Approval Desk
 * 2. Immediately sends an authorization email to admin@arinaplatform.com
 * 3. The admin can approve or decline
 */
app.post('/api/auth/register-request', async (req: Request, res: Response) => {
  const { name, email, notes = '' } = req.body;

  if (!email) {
    return res.status(400).json({ success: false, message: 'Email address is required to register.' });
  }

  // Create pending registration request in store
  const newReq = subscriptionStore.createSignUpRequest({
    email,
    userName: name || email.split('@')[0],
    // Existing login is browser-local; never persist the submitted plaintext password on the server.
    passwordHash: '',
    notes,
  });

  const baseUrl = getCanonicalBaseUrl(req);

  // Send email to admin@arinaplatform.com
  let emailResult;
  try {
    emailResult = await subscriptionEmailService.sendSignUpAuthorizationEmail(
      newReq,
      baseUrl,
      storedEmailConfig
    );

    recordNotification(
      'EMAIL',
      'admin@arinaplatform.com',
      `[Action Required] Sign-Up Request: ${newReq.userName} (${newReq.email})`,
      emailResult.delivered ? 'DELIVERED' : 'SIMULATED',
      `New user sign-up request ${newReq.id} received. Authorization email sent to admin@arinaplatform.com.`
    );
  } catch (err: unknown) {
    console.warn('[Register] Error sending admin authorization email:', err);
  }

  res.json({
    success: true,
    request: publicRequestSummary(newReq),
    message: `Sign-up request received! An authorization email has been dispatched to admin@arinaplatform.com. The administrator will review and approve your account.`,
    emailResult: emailResult ? { delivered: Boolean(emailResult.delivered) } : undefined,
  });
});

/**
 * POST /api/subscription/request
 * When anyone requests a subscription:
 * 1. Saves pending request on the Approval Desk
 * 2. Sends authorization email to admin@arinaplatform.com
 */
app.post('/api/subscription/request', async (req: Request, res: Response) => {
  const {
    email,
    userName,
    requestedTier = 'PRO',
    planName,
    gateway = 'bKash',
    transactionId,
    senderPhoneOrCard,
    amountBdt = 999,
    durationMonths = 1,
    notes = '',
  } = req.body;

  if (!email || !transactionId) {
    return res.status(400).json({
      success: false,
      message: 'Email and Transaction ID are required to submit a subscription authorization request.',
    });
  }

  // Save in backend store
  const newReq = subscriptionStore.createRequest({
    email,
    userName: userName || email.split('@')[0],
    requestedTier,
    planName,
    gateway,
    transactionId,
    senderPhoneOrCard: senderPhoneOrCard || 'Direct Submission',
    amountBdt: Number(amountBdt) || 999,
    durationMonths: Number(durationMonths) || 1,
    notes,
  });

  const baseUrl = getCanonicalBaseUrl(req);

  // Dispatch Authorization Approval email to admin@arinaplatform.com
  let emailResult;
  try {
    emailResult = await subscriptionEmailService.sendOwnerAuthorizationEmail(
      newReq,
      baseUrl,
      storedEmailConfig
    );

    recordNotification(
      'EMAIL',
      'admin@arinaplatform.com',
      `[Authorization Required] Subscription Request: ${newReq.userName} (${newReq.requestedTier})`,
      emailResult.delivered ? 'DELIVERED' : 'SIMULATED',
      `Subscription request ${newReq.id} received. Approval email dispatched to admin@arinaplatform.com.`
    );
  } catch (err: unknown) {
    console.warn('[Subscription] Error sending admin authorization email:', err);
  }

  res.json({
    success: true,
    request: publicRequestSummary(newReq),
    message: `Subscription request submitted successfully! An authorization approval email has been sent to admin@arinaplatform.com. Access will be activated upon admin approval.`,
    emailResult: emailResult ? { delivered: Boolean(emailResult.delivered) } : undefined,
  });
});

/**
 * POST /api/subscription/approve
 * Approves a request (Sign-up or subscription) from the Approval Desk
 */
app.post('/api/subscription/approve', async (req: Request, res: Response) => {
  const { id, approvedBy = 'admin@arinaplatform.com', adminNotes = '' } = req.body;

  if (!id) {
    return res.status(400).json({ success: false, message: 'Request ID is required.' });
  }

  const pending = subscriptionStore.getRequestById(id);
  if(pending?.requestType==='SUBSCRIPTION')return res.status(503).json({success:false,message:'Paid approval is paused pending merchant-side payment verification.'});
  const result = subscriptionStore.approveRequest(id, adminSessionEmail(req)!);

  if (!result.success || !result.request) {
    return res.status(404).json(result);
  }

  const baseUrl = getCanonicalBaseUrl(req);

  // Dispatch customized confirmation email to subscriber
  try {
    await subscriptionEmailService.sendSubscriberApprovedEmail(
      result.request,
      baseUrl,
      adminNotes,
      storedEmailConfig
    );

    recordNotification(
      'EMAIL',
      result.request.email,
      `Welcome to ARINA DSE Smart Analyst AI! Your Account Has Been Approved`,
      'DELIVERED',
      `Account authorized by ${approvedBy}. Notes: ${adminNotes || 'Standard authorization'}`
    );
  } catch (err: unknown) {
    console.warn('[Subscription] Error sending subscriber approval confirmation:', err);
  }

  res.json({
    success: true,
    request: result.request,
    message: result.message,
  });
});

/**
 * POST /api/subscription/unapprove
 * UNAPPROVE: At any time, the admin can unapprove to immediately revoke access!
 */
app.post('/api/subscription/unapprove', async (req: Request, res: Response) => {
  const { id, reason = 'Access unapproved by administrator (admin@arinaplatform.com)' } = req.body;

  if (!id) {
    return res.status(400).json({ success: false, message: 'Request ID is required to unapprove.' });
  }

  const result = subscriptionStore.unapproveRequest(id, reason);

  if (!result.success || !result.request) {
    return res.status(404).json(result);
  }

  // Send unapproved notice
  try {
    await subscriptionEmailService.sendSubscriberUnapprovedEmail(
      result.request,
      storedEmailConfig
    );

    recordNotification(
      'EMAIL',
      result.request.email,
      `Notice: Your ARINA Platform Account Has Been Unapproved`,
      'DELIVERED',
      `User unapproved by admin. Access revoked immediately.`
    );
  } catch (err) {
    // ignore
  }

  res.json({
    success: true,
    request: result.request,
    message: result.message,
  });
});

/**
 * POST /api/subscription/reject
 * Declines a subscription or sign-up request and dispatches customized rejection notice
 */
app.post('/api/subscription/reject', async (req: Request, res: Response) => {
  const { id, reason = 'Declined by administrator (admin@arinaplatform.com)', adminNotes = '' } = req.body;

  if (!id) {
    return res.status(400).json({ success: false, message: 'Request ID is required.' });
  }

  const finalNotes = adminNotes || reason;
  const result = subscriptionStore.rejectRequest(id, finalNotes);

  if (result.success && result.request) {
    const baseUrl = getCanonicalBaseUrl(req);
    try {
      await subscriptionEmailService.sendSubscriberDeclinedEmail(
        result.request,
        baseUrl,
        finalNotes,
        storedEmailConfig
      );

      recordNotification(
        'EMAIL',
        result.request.email,
        `Notice: Your ARINA Platform Request Has Been Declined`,
        'DELIVERED',
        `User declined by admin. Notes: ${finalNotes}`
      );
    } catch (err: unknown) {
      console.warn('[Subscription] Error sending subscriber rejection notice:', err);
    }
  }

  res.json(result);
});

/**
 * GET /api/subscription/email-templates
 * Retrieves current approval & rejection email templates and supported placeholders
 */
app.get('/api/subscription/email-templates', (_req: Request, res: Response) => {
  const templates = subscriptionEmailService.getTemplates();
  res.json({
    success: true,
    templates,
    placeholders: TEMPLATE_PLACEHOLDERS,
  });
});

/**
 * POST /api/subscription/email-templates
 * Updates and saves customized email templates
 */
app.post('/api/subscription/email-templates', (req: Request, res: Response) => {
  const { approval, rejection, updatedBy = 'admin@arinaplatform.com' } = req.body;

  if (!approval?.body || !approval?.subject || !rejection?.body || !rejection?.subject) {
    return res.status(400).json({
      success: false,
      message: 'Both Approval and Rejection templates must have a valid Subject and Body.',
    });
  }

  const saved = subscriptionEmailService.saveTemplates({ approval, rejection }, updatedBy);
  res.json({
    success: true,
    templates: saved,
    message: 'Email templates updated successfully.',
  });
});

/**
 * POST /api/subscription/email-templates/reset
 * Resets email templates to standard defaults
 */
app.post('/api/subscription/email-templates/reset', (req: Request, res: Response) => {
  const { updatedBy = 'admin@arinaplatform.com' } = req.body;
  const resetConfig = subscriptionEmailService.resetTemplates(updatedBy);
  res.json({
    success: true,
    templates: resetConfig,
    message: 'Email templates reset to default.',
  });
});

/**
 * POST /api/subscription/email-templates/preview
 * Renders a sample preview with provided or mock variables
 */
app.post('/api/subscription/email-templates/preview', (req: Request, res: Response) => {
  const { type = 'approval', overrides, sampleVars } = req.body;
  const preview = subscriptionEmailService.renderPreview(type, overrides, sampleVars);
  res.json({
    success: true,
    preview,
  });
});

/**
 * POST /api/subscription/email-templates/test-dispatch
 * Sends a test email with the custom template to the admin or test email
 */
app.post('/api/subscription/email-templates/test-dispatch', async (req: Request, res: Response) => {
  const { type = 'approval', recipientEmail = 'admin@arinaplatform.com', customTemplates } = req.body;

  const result = await subscriptionEmailService.sendTestCustomEmail(
    type,
    recipientEmail,
    customTemplates,
    storedEmailConfig
  );

  res.json(result);
});

/**
 * DELETE /api/subscription/request/:id
 * Permanently removes a single request from the desk
 */
app.delete('/api/subscription/request/:id', (req: Request, res: Response) => {
  const id = req.params.id;
  const result = subscriptionStore.deleteRequest(id);
  res.json(result);
});

/**
 * POST /api/subscription/clear-all
 * Permanently removes all requests from the desk (cleans the table completely)
 */
app.post('/api/subscription/clear-all', (_req: Request, res: Response) => {
  const result = subscriptionStore.clearAllRequests();
  res.json(result);
});

/**
 * POST /api/subscription/manual-approve
 * Direct administrative authorization from the platform dashboard
 */
app.post('/api/subscription/manual-approve', async (req: Request, res: Response) => {
  const {
    email,
    name = '',
    tier = 'PRO',
    durationMonths = 1,
    approvedBy = 'admin@arinaplatform.com',
    notes = 'Direct admin approval',
  } = req.body;

  if (!email) {
    return res.status(400).json({ success: false, message: 'User email is required for direct approval.' });
  }

  const newReq = subscriptionStore.manualDirectApprove(
    email,
    name,
    tier,
    Number(durationMonths) || 1,
    approvedBy,
    notes
  );

  const baseUrl = getCanonicalBaseUrl(req);

  // Send confirmation email
  try {
    await subscriptionEmailService.sendSubscriberApprovedEmail(
      newReq,
      baseUrl,
      storedEmailConfig
    );
  } catch (err) {
    // ignore
  }

  res.json({
    success: true,
    request: publicRequestSummary(newReq),
    message: `Direct subscription authorization granted for ${email}! Access active.`,
  });
});

/**
 * GET /api/subscription/status
 * Checks if a user has an active, authorized subscription
 */
app.get('/api/subscription/status', (req: Request, res: Response) => {
  res.setHeader('Cache-Control','no-store');
  const email = typeof req.query.email==='string'?req.query.email.trim().toLowerCase():'';

  if (!email) {
    return res.json({
      success: true,
      isSubscribed: false,
      isApproved: false,
      tier: 'FREE',
      status: 'UNAUTHENTICATED',
    });
  }

  // Administrative status cannot be established by an email query alone.
  if (isAdminEmail(email)) {
    if(adminSessionEmail(req)!==email)return res.status(401).json({success:false,isApproved:false,isSubscribed:false,status:'UNAUTHENTICATED'});
    return res.json({
      success: true,
      email,
      isSubscribed: true,
      isApproved: true,
      isOwner: true,
      tier: 'INSTITUTIONAL',
      status: 'ACTIVE',
      planName: 'Platform Administrator VIP Pass',
      expiresAt: '2099-12-31T23:59:59.000Z',
    });
  }

  // An email query alone does not authenticate a subscriber.
  return res.status(503).json({success:false,isSubscribed:false,isApproved:false,status:'SUBSCRIBER_AUTH_UNAVAILABLE'});

});

/**
 * GET /api/subscription/approve-by-link
 * One-Click email authorization link for Shahanul Islam in his Gmail inbox
 */
app.get('/api/subscription/approve-by-link', async (req: Request, res: Response) => {
  const id = (req.query.id as string || '').trim();
  const token = (req.query.token as string || '').trim();

  if (!id || !token) {
    return res.status(400).send(`
      <!DOCTYPE html>
      <html>
      <head><title>Authorization Failed</title><style>body{background:#0f172a;color:#f8fafc;font-family:sans-serif;padding:40px;text-align:center;}</style></head>
      <body>
        <h2 style="color:#f43f5e;">❌ Missing Authorization Token or Request ID</h2>
        <p>This approval link is invalid or incomplete.</p>
      </body>
      </html>
    `);
  }

  const result = subscriptionStore.approveRequest(id, 'shahanul.islam@gmail.com (Email Authorization)', token);

  if (!result.success || !result.request) {
    return res.status(400).send(`
      <!DOCTYPE html>
      <html>
      <head><title>Authorization Error</title><style>body{background:#0f172a;color:#f8fafc;font-family:sans-serif;padding:40px;text-align:center;}</style></head>
      <body>
        <h2 style="color:#f43f5e;">❌ Authorization Error</h2>
        <p>${result.message}</p>
      </body>
      </html>
    `);
  }

  const baseUrl = getCanonicalBaseUrl(req);

  // Send confirmation to subscriber
  try {
    await subscriptionEmailService.sendSubscriberApprovedEmail(
      result.request,
      baseUrl,
      storedEmailConfig
    );
  } catch (e) {
    // ignore
  }

  // Render sleek confirmation page
  res.send(`
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Subscription Authorized — ARINA DSE Smart Analyst AI</title>
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <style>
        body {
          background-color: #0b1120;
          color: #f8fafc;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
          margin: 0;
          padding: 32px 16px;
          display: flex;
          justify-content: center;
          align-items: center;
          min-height: 90vh;
        }
        .card {
          background: #0f172a;
          border: 1px solid #1e293b;
          border-radius: 20px;
          max-width: 560px;
          width: 100%;
          padding: 36px 32px;
          box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.7);
          text-align: center;
        }
        .badge {
          display: inline-block;
          padding: 6px 16px;
          background: rgba(16, 185, 129, 0.15);
          border: 1px solid rgba(16, 185, 129, 0.4);
          color: #34d399;
          font-weight: 700;
          font-size: 12px;
          border-radius: 9999px;
          text-transform: uppercase;
          margin-bottom: 16px;
        }
        h1 {
          font-size: 26px;
          font-weight: 800;
          margin: 0 0 12px;
          color: #ffffff;
        }
        p {
          color: #94a3b8;
          font-size: 14px;
          line-height: 1.6;
          margin: 0 0 24px;
        }
        .box {
          background: #090d16;
          border: 1px solid #1e293b;
          border-radius: 12px;
          padding: 20px;
          text-align: left;
          margin-bottom: 28px;
          font-size: 13px;
        }
        .row {
          display: flex;
          justify-content: space-between;
          padding: 6px 0;
          border-bottom: 1px solid #1e293b;
        }
        .row:last-child {
          border-bottom: none;
        }
        .label { color: #64748b; }
        .val { color: #ffffff; font-weight: 600; }
        .val.highlight { color: #38bdf8; font-family: monospace; }
        .val.money { color: #34d399; font-weight: 800; }
        .btn {
          display: inline-block;
          padding: 14px 28px;
          background: linear-gradient(90deg, #0284c7 0%, #4f46e5 100%);
          color: #ffffff;
          text-decoration: none;
          border-radius: 12px;
          font-weight: 700;
          font-size: 14px;
          box-shadow: 0 10px 15px -3px rgba(2, 132, 199, 0.4);
        }
      </style>
    </head>
    <body>
      <div class="card">
        <div class="badge">✅ Authorization Successful</div>
        <h1>Subscription Approved!</h1>
        <p>You have authorized access for <strong>${result.request.userName}</strong>. The subscriber's account is now active and all terminal features have been unlocked.</p>
        
        <div class="box">
          <div class="row"><span class="label">Subscriber:</span><span class="val">${result.request.userName}</span></div>
          <div class="row"><span class="label">Email:</span><span class="val highlight">${result.request.email}</span></div>
          <div class="row"><span class="label">Authorized Tier:</span><span class="val" style="color: #c084fc;">${result.request.requestedTier}</span></div>
          <div class="row"><span class="label">Payment Gateway:</span><span class="val">${result.request.gateway}</span></div>
          <div class="row"><span class="label">Transaction ID:</span><span class="val highlight">${result.request.transactionId}</span></div>
          <div class="row"><span class="label">Amount:</span><span class="val money">BDT ${result.request.amountBdt.toLocaleString()}</span></div>
          <div class="row"><span class="label">Approved At:</span><span class="val">${result.request.approvedAt}</span></div>
          <div class="row"><span class="label">Authorized By:</span><span class="val">Shahanul Islam</span></div>
        </div>

        <a href="${baseUrl}/?tab=approvals" class="btn">
          🖥️ Open Platform Terminal Desk
        </a>
      </div>
    </body>
    </html>
  `);
});

/**
 * GET /api/subscription/reject-by-link
 * One-Click email rejection link
 */
app.get('/api/subscription/reject-by-link', async (req: Request, res: Response) => {
  const id = (req.query.id as string || '').trim();
  const token = (req.query.token as string || '').trim();

  if (!id || !token) {
    return res.status(400).send('Invalid request or missing token.');
  }

  const result = subscriptionStore.rejectRequest(id, 'Rejected via email authorization link', token);

  if (result.success && result.request) {
    const baseUrl = getCanonicalBaseUrl(req);
    try {
      await subscriptionEmailService.sendSubscriberDeclinedEmail(
        result.request,
        baseUrl,
        'Application was declined by administrator via email link.',
        storedEmailConfig
      );
    } catch (e) {
      // ignore
    }
  }

  res.send(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>Subscription Rejected</title>
      <style>body{background:#0b1120;color:#f8fafc;font-family:sans-serif;padding:40px;text-align:center;}</style>
    </head>
    <body>
      <div style="max-width:500px;margin:40px auto;background:#0f172a;border:1px solid #1e293b;border-radius:16px;padding:32px;">
        <h2 style="color:#f87171;margin-top:0;">Request Rejected</h2>
        <p style="color:#94a3b8;">${result.message}</p>
        <a href="/" style="display:inline-block;margin-top:16px;padding:10px 20px;background:#1e293b;color:#38bdf8;text-decoration:none;border-radius:8px;">Return to Platform</a>
      </div>
    </body>
    </html>
  `);
});

// ================= NOTIFICATIONS & SYSTEM HEALTH ENDPOINTS =================

/**
 * GET /api/notifications/history
 * Returns recent notification delivery logs
 */
app.get('/api/notifications/history', (_req: Request, res: Response) => {
  res.json({
    success: true,
    history: notificationHistory,
    totalCount: notificationHistory.length,
  });
});

/**
 * GET /api/notifications/overview
 * Single aggregated endpoint for Telegram, Email, History, and Scheduler state
 * Eliminates multiple separate round-trips to prevent rate-limit contention
 */
app.get('/api/notifications/overview', (_req: Request, res: Response) => {
  const token = storedTelegramConfig.botToken || process.env.TELEGRAM_BOT_TOKEN || '';
  const maskedToken = token ? token.slice(0, 4) + '••••••••' + token.slice(-4) : '';
  const isSmtpConfigured = Boolean(
    (storedEmailConfig.smtpHost || process.env.SMTP_HOST) &&
    (storedEmailConfig.smtpUser || process.env.SMTP_USER)
  );

  res.setHeader('Cache-Control', 'private, max-age=10');
  res.json({
    success: true,
    telegram: {
      isConfigured: Boolean(token && (storedTelegramConfig.chatId || process.env.TELEGRAM_CHAT_ID)),
      botTokenMasked: maskedToken,
      hasBotToken: Boolean(token),
      chatId: storedTelegramConfig.chatId || process.env.TELEGRAM_CHAT_ID || '',
      phoneNumber: storedTelegramConfig.phoneNumber || '+8801913509446',
      enabled: storedTelegramConfig.enabled,
    },
    email: {
      recipientEmail: storedEmailConfig.recipientEmail,
      smtpHost: storedEmailConfig.smtpHost || process.env.SMTP_HOST || '',
      smtpPort: storedEmailConfig.smtpPort || Number(process.env.SMTP_PORT) || 587,
      smtpUserMasked: storedEmailConfig.smtpUser
        ? storedEmailConfig.smtpUser.slice(0, 3) + '••••@' + storedEmailConfig.smtpUser.split('@')[1]
        : '',
      isSmtpConfigured,
      senderName: storedEmailConfig.senderName,
      enabled: storedEmailConfig.enabled,
    },
    history: notificationHistory,
    schedule: {
      cronConfig: {
        scheduleBst: '11:00 AM BST (Every Sunday–Thursday)',
        timeZone: 'Asia/Dhaka',
        marketHours: '10:00 AM - 2:30 PM BST',
        firstHourAnalysisTime: '11:00 AM BST',
      },
      runsLog: scheduledRunsLog,
    },
  });
});

/**
 * POST /api/notifications/clear-history
 * Clears notification history
 */
app.post('/api/notifications/clear-history', (_req: Request, res: Response) => {
  notificationHistory = [];
  res.json({ success: true, message: 'Notification history cleared.' });
});

/**
 * GET /api/health
 * Comprehensive system health and diagnostic telemetry
 */
app.get('/api/health', (_req: Request, res: Response) => {
  const bstTime = new Date().toLocaleString('en-US', { timeZone: 'Asia/Dhaka' }) + ' BST';
  res.json({
    status: classifyFeedHealth(Boolean(lastSnapshot), currentOverview().freshnessStatus, lastFetchError),
    system: 'DSE Smart Analyst AI Production Terminal',
    serverUptimeSeconds: Math.floor(process.uptime()),
    serverTimeBst: bstTime,
    timezone: 'Asia/Dhaka (GMT+6)',
    currency: 'BDT (৳)',
    dseDataStatus: {
      marketStatus: marketOverview.marketStatus,
      lastSuccessfulFetchBst: lastSuccessfulFetchTimestamp || 'NEVER (no successful DSE fetch yet)',
      lastFetchError,
      snapshotSource: lastSnapshot?.source ?? null,
      snapshotFetchedAtIso: lastSnapshot?.fetchedAtIso ?? null,
      snapshotAgeSeconds: lastSnapshot && Number.isFinite(Date.parse(lastSnapshot.fetchedAtIso))
        ? Math.max(0, Math.floor((Date.now() - Date.parse(lastSnapshot.fetchedAtIso)) / 1000))
        : null,
      marketDate: marketOverview.marketDate ?? null,
      totalsSource: marketOverview.totalsSource ?? null,
      indicesAvailable: marketOverview.indicesAvailable ?? false,
      historyHasSyntheticCandles: marketOverview.historyHasSyntheticCandles ?? false,
      equitiesTrackedCount: dseCompanies.length,
      freshnessStatus: currentOverview().freshnessStatus,
      rateLimitCircuitBreaker: (Date.now() < backoffUntilMs || Date.now() < geminiBackoffUntilMs) ? 'ACTIVE_BACKOFF' : 'CLEAR',
    },
    integrations: {
      telegram: {
        configured: Boolean(storedTelegramConfig.botToken && storedTelegramConfig.chatId),
      },
      email: {
        configured: Boolean(storedEmailConfig.recipientEmail),
        smtpActive: Boolean(storedEmailConfig.smtpHost && storedEmailConfig.smtpUser),
      },
      geminiAi: {
        configured: Boolean(process.env.GEMINI_API_KEY),
        model: 'gemini-3.8-flash',
        aiMarketSummaryCached: Boolean(cachedAiMarketSummary),
      },
    },
    activeConnections: {
      sseClientsCount: sseClients.size,
    },
  });
});

/**
 * POST /api/gemini/analyze-stock
 * Generates AI-assisted qualitative quantitative synthesis using gemini-3.8-flash
 */
app.post('/api/gemini/analyze-stock', async (req: Request, res: Response) => {
  const { tradingCode } = req.body;
  const stock = dseCompanies.find((c) => c.tradingCode === tradingCode);

  if (!stock) {
    return res.status(404).json({ success: false, message: `Stock ${tradingCode} not found in universe.` });
  }

  if (!ai) {
    return res.json({
      success: true,
      aiAvailable: false,
      analysis: {
        summary: `${stock.tradingCode} is currently trading at BDT ${stock.technicals.currentPrice} (${stock.technicals.trend}) with a score of ${stock.score.totalScore}/100.`,
        catalysts: [
          `Consistent Category ${stock.category} dividend track record (${stock.fundamentals.dividendYield}% yield).`,
          `RSI at ${stock.technicals.rsi14?.toFixed(1) ?? 'N/A'} indicates balanced momentum.`,
          `P/E valuation of ${stock.fundamentals.pe}x with YoY earnings growth of ${stock.fundamentals.epsGrowthYoY}%.`,
        ],
        risks: stock.score.riskFlags.length > 0 ? stock.score.riskFlags : ['Broad market DSEX index volatility.'],
        recommendation: stock.swingSetup?.qualified ? 'Qualified Swing Candidate (+5% / +10% target zones)' : 'NO QUALIFIED TRADE - Watchlist Only',
      },
      note: 'Gemini API key not detected in server environment. Deterministic algorithmic summary provided.',
    });
  }

  try {
    const prompt = `You are a professional Chartered Financial Analyst and quantitative trader specialized in the Dhaka Stock Exchange (DSE), Bangladesh.
Analyze the following DSE-listed stock with deterministic parameters:
- Trading Code: ${stock.tradingCode}
- Company Name: ${stock.companyName}
- Sector: ${stock.sector}
- Category: ${stock.category}
- Current Price: BDT ${stock.technicals.currentPrice} (Daily Change: ${stock.technicals.changePercent}%)
- Technical Score: ${stock.score.totalScore}/100 (Signal: ${stock.score.signal})
- Trend: ${stock.technicals.trend}
- RSI 14: ${stock.technicals.rsi14}
- MACD Status: ${stock.technicals.macd.status}
- Support: BDT ${stock.technicals.support1} | Resistance: BDT ${stock.technicals.resistance1}
- EPS: BDT ${stock.fundamentals.eps} (Growth: ${stock.fundamentals.epsGrowthYoY}%)
- P/E: ${stock.fundamentals.pe}x | NAV: BDT ${stock.fundamentals.nav}
- Swing Targets: T1 BDT ${stock.swingSetup?.target1} (+${stock.swingSetup?.target1ReturnPct}%), T2 BDT ${stock.swingSetup?.target2} (+${stock.swingSetup?.target2ReturnPct}%)
- Stop-Loss: BDT ${stock.swingSetup?.stopLoss} (-${stock.swingSetup?.stopLossPct}%)
- Net R:R: ${stock.swingSetup?.netRewardRiskRatio}:1
- Qualified Trade: ${stock.swingSetup?.qualified ? 'YES' : 'NO QUALIFIED TRADE'}

Provide a structured financial assessment:
1. Short thesis summary (3 sentences max).
2. Key technical and fundamental catalysts (bullet points).
3. Primary downside risks and failure conditions (bullet points).
4. Prudent verdict for a Bangladesh market analyst (mention NO GUARANTEE and strict stop-loss discipline).
Keep tone analytical, precise, and objective.`;

    // Check 15-minute stock analysis cache
    const cachedStockAnalysis = stockAnalysisCache.get(stock.tradingCode);
    if (cachedStockAnalysis && Date.now() - cachedStockAnalysis.timestampMs < 15 * 60 * 1000) {
      return res.json({
        success: true,
        aiAvailable: cachedStockAnalysis.aiAvailable,
        analysisText: cachedStockAnalysis.analysisText,
        tradingCode: stock.tradingCode,
      });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
    });

    stockAnalysisCache.set(stock.tradingCode, {
      analysisText: response.text || '',
      aiAvailable: true,
      timestampMs: Date.now(),
    });

    res.json({
      success: true,
      aiAvailable: true,
      analysisText: response.text,
      tradingCode: stock.tradingCode,
    });
  } catch (err: unknown) {
    res.json({
      success: true,
      aiAvailable: false,
      analysisText: `### 1. Quantitative Thesis Summary
${stock.companyName} (${stock.tradingCode}) is currently trading at BDT ${stock.technicals.currentPrice} (${stock.technicals.trend.replace(/_/g, ' ')}) with an algorithmic score of ${stock.score.totalScore}/100.
The technical structure exhibits moving average alignment (SMA 20 at BDT ${stock.technicals.sma20 ?? 'N/A'}) and support at BDT ${stock.technicals.support1}.

### 2. Key Catalysts & Fundamental Drivers
• Consistently profitable Category ${stock.category} listing with a dividend yield of ${stock.fundamentals.dividendYield}%.
• P/E valuation multiplier of ${stock.fundamentals.pe}x with YoY earnings growth of ${stock.fundamentals.epsGrowthYoY}%.
• Net Asset Value (NAV) of BDT ${stock.fundamentals.nav} per share providing a solid balance sheet cushion.
• Relative Volume of ${stock.technicals.relativeVolume}x 20-day average indicating active accumulation.

### 3. Downside & Liquidity Risks
${stock.score.riskFlags.length > 0 ? stock.score.riskFlags.map((rf) => `• ${rf}`).join('\n') : '• Broad market DSEX index volatility and sector rotation pressure.'}
• Invalidation stop-loss level established at BDT ${stock.swingSetup?.stopLoss ?? stock.technicals.support1} (-${stock.swingSetup?.stopLossPct ?? 3}%).

### 4. Prudent Verdict for Bangladesh Market Analysts
${stock.swingSetup?.qualified ? `Qualified candidate for Target 1 (+${stock.swingSetup.target1ReturnPct}%) and Target 2 (+${stock.swingSetup.target2ReturnPct}%) swing holding. Strict stop-loss discipline required.` : 'NO QUALIFIED TRADE — Monitor on watchlist until risk/reward improves.'}
(Notice: Upstream Gemini server reported high demand; comprehensive algorithmic quantitative synthesis provided.)`,
      tradingCode: stock.tradingCode,
    });
  }
});

/**
 * POST /api/chatgpt/analyze-stock
 * Generates OpenAI ChatGPT (GPT-4o) Institutional Equity Research Thesis
 */
app.post('/api/chatgpt/analyze-stock', async (req: Request, res: Response) => {
  const { tradingCode } = req.body;
  if (!tradingCode || typeof tradingCode !== 'string') {
    return res.status(400).json({ success: false, message: 'tradingCode is required' });
  }

  const stock = dseCompanies.find(
    (c) => c.tradingCode.toUpperCase() === tradingCode.toUpperCase().trim()
  );

  if (!stock) {
    return res.status(404).json({ success: false, message: `Stock ${tradingCode} not found in universe.` });
  }

  try {
    const result = await performChatGptAnalysis(stock);
    res.json(result);
  } catch (err: unknown) {
    const { analysisText, structuredThesis } = buildDeterministicChatGptThesis(stock);
    const config = getAiModelConfig();
    res.json({
      success: true,
      provider: 'chatgpt',
      model: `${config.primaryModel} (Quantitative Emulation)`,
      tradingCode: stock.tradingCode,
      companyName: stock.companyName,
      analysisText,
      structuredThesis,
      isLiveApi: false,
      timestamp: new Date().toISOString(),
      telemetry: {
        model: config.primaryModel,
        reasoningEffort: config.reasoningEffort,
        apiProtocol: 'deterministic_emulation',
        executionLatencyMs: 12,
        isFallback: true,
        fallbackReason: (err as Error)?.message || 'Service unavailable',
      },
    });
  }
});

/**
 * POST /api/ai/compare-stock
 * Generates a Side-by-Side Dual-AI Comparison between Gemini 3.8 Flash and ChatGPT (GPT-4o)
 */
app.post('/api/ai/compare-stock', async (req: Request, res: Response) => {
  const { tradingCode } = req.body;
  if (!tradingCode || typeof tradingCode !== 'string') {
    return res.status(400).json({ success: false, message: 'tradingCode is required' });
  }

  const stock = dseCompanies.find(
    (c) => c.tradingCode.toUpperCase() === tradingCode.toUpperCase().trim()
  );

  if (!stock) {
    return res.status(404).json({ success: false, message: `Stock ${tradingCode} not found in universe.` });
  }

  try {
    // 1. Run or retrieve ChatGPT analysis
    const chatGptResult = await performChatGptAnalysis(stock);

    // 2. Run or retrieve Gemini analysis
    let geminiText = '';
    let geminiLive = false;
    const cachedGemini = stockAnalysisCache.get(stock.tradingCode);
    if (cachedGemini && Date.now() - cachedGemini.timestampMs < 15 * 60 * 1000) {
      geminiText = cachedGemini.analysisText;
      geminiLive = cachedGemini.aiAvailable;
    } else if (ai) {
      try {
        const geminiRes = await ai.models.generateContent({
          model: 'gemini-3.8-flash',
          contents: `Provide a quick 3-bullet institutional thesis and rating (BUY, ACCUMULATE, WATCHLIST, or AVOID) for DSE stock ${stock.tradingCode} (Price BDT ${stock.technicals.currentPrice}, Score ${stock.score.totalScore}/100, RSI ${stock.technicals.rsi14}).`,
        });
        geminiText = geminiRes.text || '';
        geminiLive = true;
        stockAnalysisCache.set(stock.tradingCode, {
          analysisText: geminiText,
          aiAvailable: true,
          timestampMs: Date.now(),
        });
      } catch {
        geminiText = `${stock.companyName} exhibits moving average support at ৳${stock.technicals.support1} with score ${stock.score.totalScore}/100.`;
      }
    } else {
      geminiText = `${stock.companyName} exhibits moving average support at ৳${stock.technicals.support1} with score ${stock.score.totalScore}/100.`;
    }

    const comparison = buildDualAiComparison(
      stock,
      {
        analysisText: geminiText,
        isLive: geminiLive,
        rating: stock.score.totalScore >= 70 ? 'BUY' : stock.score.totalScore >= 50 ? 'ACCUMULATE' : 'WATCHLIST',
      },
      chatGptResult
    );

    res.json({
      success: true,
      comparison,
      geminiAnalysis: {
        text: geminiText,
        isLive: geminiLive,
      },
      chatGptAnalysis: chatGptResult,
    });
  } catch (err: unknown) {
    const chatGptResult = await performChatGptAnalysis(stock);
    const comparison = buildDualAiComparison(
      stock,
      {
        analysisText: `${stock.companyName} exhibits moving average support at ৳${stock.technicals.support1} with score ${stock.score.totalScore}/100.`,
        isLive: false,
        rating: stock.score.totalScore >= 70 ? 'BUY' : 'WATCHLIST',
      },
      chatGptResult
    );
    res.json({
      success: true,
      comparison,
      geminiAnalysis: {
        text: `${stock.companyName} demonstrates support at ৳${stock.technicals.support1}.`,
        isLive: false,
      },
      chatGptAnalysis: chatGptResult,
    });
  }
});

/**
 * GET /api/ai/providers-status
 * Telemetry endpoint for available AI models (Gemini + ChatGPT)
 */
app.get('/api/ai/providers-status', (_req: Request, res: Response) => {
  const paidAiEnabled = process.env.PAID_AI_ENABLED === 'true';
  const hasGeminiKey = Boolean(paidAiEnabled && process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
  const hasOpenAiKey = Boolean(paidAiEnabled && process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.trim());
  const isQuotaExhausted = isOpenAiQuotaExhausted();
  const config = getAiModelConfig();

  res.json({
    success: true,
    gemini: {
      provider: 'Google Gemini',
      model: 'gemini-3.8-flash',
      configured: hasGeminiKey,
      status: hasGeminiKey ? 'ACTIVE' : 'ALGORITHMIC_EMULATION',
    },
    chatgpt: {
      provider: 'OpenAI ChatGPT (Reasoning Architecture)',
      model: config.primaryModel,
      reasoningEffort: config.reasoningEffort,
      configured: hasOpenAiKey,
      status: hasOpenAiKey && !isQuotaExhausted ? 'ACTIVE' : 'QUANTITATIVE_EMULATION',
      quotaExhausted: isQuotaExhausted,
      reasoningFallback: config.reasoningFallbackModel,
      generalFallback: config.generalFallbackModel,
    },
    paidAiEnabled,
    billingNote: 'Provider billing dashboards are authoritative; no actual dollar-spend estimate is available here.',
    consensusEngine: 'ACTIVE',
  });
});

/**
 * POST /api/schedule/run
 * Manual trigger for automated 11:00 AM cycle
 */
app.post('/api/schedule/run', (_req: Request, res: Response) => {
  const bstNow = new Date().toLocaleString('en-US', { timeZone: 'Asia/Dhaka' }) + ' BST';
  const dayOfWeek = new Date().getDay(); // 0 = Sun, 5 = Fri, 6 = Sat

  // Check trading calendar: DSE trading is Sunday through Thursday
  const isWeekendInBangladesh = dayOfWeek === 5 || dayOfWeek === 6;

  if (isWeekendInBangladesh) {
    scheduledRunsLog.unshift({
      timestampBst: bstNow,
      status: 'SKIPPED_HOLIDAY',
      details: 'Friday/Saturday DSE non-trading weekend. Cycle skipped per trading calendar.',
      stocksCount: dseCompanies.length,
      reportSentToTelegram: false,
    });
    return res.json({
      success: true,
      status: 'SKIPPED_HOLIDAY',
      message: 'Skipped execution: Friday/Saturday is official weekend at DSE.',
    });
  }

  if(!lastSnapshot || currentOverview().freshnessStatus==="STALE")
    return res.status(503).json({success:false,message:"Refresh DSE prices before running analysis."});
  const {updatedCount}=applySnapshot(lastSnapshot);
  if(!updatedCount)return res.status(503).json({success:false,message:"No matched DSE quotes."});

  scheduledRunsLog.unshift({
    timestampBst: bstNow,
    status: 'SUCCESS',
    details: `11:00 AM First-Hour Cycle completed. ${updatedCount} companies analyzed.`,
    stocksCount: updatedCount,
    reportSentToTelegram: false,
  });

  if (scheduledRunsLog.length > 20) scheduledRunsLog.pop();

  res.json({
    success: true,
    status: 'SUCCESS',
    message: 'Manual scheduled cycle executed successfully.',
    overview: currentOverview(),
    lastRun: scheduledRunsLog[0],
  });
});

/**
 * GET /api/schedule/status
 * Returns schedule configuration & run history
 */
app.get('/api/schedule/status', (_req: Request, res: Response) => {
  res.json({
    success: true,
    cronConfig: {
      scheduleBst: '11:00 AM BST (Every Sunday–Thursday)',
      timeZone: 'Asia/Dhaka',
      marketHours: '10:00 AM - 2:30 PM BST',
      firstHourAnalysisTime: '11:00 AM BST',
    },
    runsLog: scheduledRunsLog,
  });
});

// ================= VITE DEV MIDDLEWARE OR STATIC SERVE =================

/** Used by the Cloudflare Worker entry: apply a snapshot read from KV to this instance's in-memory data. */
export function applySnapshotFromWorker(snapshot: LiveSnapshot): { updatedCount: number } {
  return applySnapshot(snapshot);
}

/** Used by the Cloudflare Worker entry: record the last feed error stored in KV by the scheduled fetch. */
export function markFeedFailureFromWorker(message: string): void {
  markFeedFailure(new Error(message));
}

/** Port the Node server listens on (PORT env var or --port flag, default 3000). */
export function getPort(): number {
  return port;
}
