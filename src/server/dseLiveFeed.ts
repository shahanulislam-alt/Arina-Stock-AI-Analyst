/**
 * DSE live market feed.
 *
 * Single place that talks to the Dhaka Stock Exchange and turns what it returns
 * into a `LiveSnapshot`. Rules:
 *   - Every number here comes from a DSE response (or is a plain sum/difference of
 *     DSE numbers). Nothing is simulated, random or hardcoded.
 *   - If DSE cannot be reached, `fetchLiveSnapshot` THROWS. The caller keeps the last
 *     real data and marks it stale. It never falls back to made-up ticks.
 *   - Parsers are pure functions so they can be unit-tested against saved payloads.
 *
 * Sources (same endpoints the open-source `bdshare` library uses):
 *   1. https://dse.com.bd/api/live/prices              per-instrument LTP/high/low/ycp/trades/value/volume
 *   2. https://dse.com.bd/api/live/market              session phase (+ live indices if present)
 *   3. https://dse.com.bd/api/live/recent-market-info  official daily DSEX/DSES/DS30, trades, volume, value, market cap
 *   4. https://old.dsebd.org/latest_share_price_scroll_l.php   legacy HTML table (fallback for 1)
 */
import { getDhakaTime } from '../utils/marketSession.js';

// ---------------------------------------------------------------- types

export interface LiveQuote {
  code: string;
  ltp: number;
  /** Yesterday's closing price (from DSE). */
  ycp?: number;
  /** ltp - ycp */
  delta: number;
  /** delta / ycp * 100 */
  changePct: number;
  open?: number;
  high?: number;
  low?: number;
  close?: number;
  /** Shares traded today. */
  volume?: number;
  /** Number of trades today. */
  trades?: number;
  /** Value traded today in BDT million. */
  turnoverMn?: number;
}

export interface IndexValue {
  value: number;
  change: number;
  changePct: number;
}

export type SummarySource = 'DSE_OFFICIAL' | 'SUM_OF_ROWS' | 'UNAVAILABLE';

export interface OfficialMarketSummary {
  /** YYYY-MM-DD of the trading session the figures belong to (null if unknown). */
  marketDate: string | null;
  dsex: IndexValue | null;
  ds30: IndexValue | null;
  dses: IndexValue | null;
  indicesSource: SummarySource;
  /** 'LIVE' when taken from the live market endpoint, otherwise the date of the official daily row. */
  indicesAsOf: string | null;
  totalTrades: number | null;
  totalVolumeShares: number | null;
  /** BDT million. */
  totalValueMn: number | null;
  /** BDT million. */
  marketCapMn: number | null;
  totalsSource: SummarySource;
  advancing: number | null;
  declining: number | null;
  unchanged: number | null;
}

export type SnapshotSource = 'DSE_JSON_API' | 'DSE_LEGACY_HTML' | 'EXTERNAL_FEED';

export interface LiveSnapshot {
  quotes: LiveQuote[];
  summary: OfficialMarketSummary;
  /** e.g. 'open' | 'closed' as reported by DSE, if available. */
  marketPhase: string | null;
  fetchedAtIso: string;
  /** Dhaka time, e.g. '2026-11-24 14:31:02 BST'. */
  fetchedAtBst: string;
  source: SnapshotSource;
  warnings: string[];
}

// ---------------------------------------------------------------- small helpers

/** Parse a number from a number or a string such as "1,234.50". Returns null if not numeric. */
export function toNum(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v !== 'string') return null;
  const cleaned = v.replace(/,/g, '').replace(/\u2212/g, '-').trim();
  if (cleaned === '' || cleaned === '-' || cleaned === '--' || /^n\/?a$/i.test(cleaned)) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

type Row = Record<string, unknown>;

/** Accepts `{cols:[...], rows:[[...]]}` or `{rows:[{...}]}` or a bare array of objects. */
export function normalizeRows(payload: unknown): Row[] {
  if (!payload || typeof payload !== 'object') return [];
  const p = payload as { cols?: unknown; rows?: unknown };
  const rows = Array.isArray(payload) ? payload : p.rows;
  if (!Array.isArray(rows)) return [];
  const cols = Array.isArray(p.cols) ? (p.cols as unknown[]).map(String) : null;
  const out: Row[] = [];
  for (const r of rows) {
    if (Array.isArray(r) && cols) {
      const obj: Row = {};
      cols.forEach((c, i) => {
        obj[c] = r[i];
      });
      out.push(obj);
    } else if (r && typeof r === 'object' && !Array.isArray(r)) {
      out.push(r as Row);
    }
  }
  return out;
}

function pick(r: Row, ...keys: string[]): unknown {
  for (const k of keys) {
    if (r[k] !== undefined && r[k] !== null) return r[k];
  }
  return undefined;
}

// ---------------------------------------------------------------- parsers (pure)

export interface ParsedPrices {
  quotes: LiveQuote[];
  /** Sums across every board in the response (market-wide, approximate). */
  sums: { trades: number; volume: number; valueMn: number };
  breadth: { advancing: number; declining: number; unchanged: number };
  rowCount: number;
}

/** Parse the response of `/api/live/prices`. */
export function parsePricesPayload(payload: unknown): ParsedPrices {
  const rows = normalizeRows(payload);
  const quotes: LiveQuote[] = [];
  const seen = new Set<string>();
  const sums = { trades: 0, volume: 0, valueMn: 0 };
  let advancing = 0;
  let declining = 0;
  let unchanged = 0;

  for (const r of rows) {
    const code = String(pick(r, 'code', 'symbol', 'tradingCode') ?? '')
      .toUpperCase()
      .trim();
    if (!code) continue;

    const trades = toNum(pick(r, 'trades', 'trade')) ?? 0;
    const volume = toNum(pick(r, 'volume')) ?? 0;
    const valueMn = toNum(pick(r, 'value', 'turnover')) ?? 0;
    sums.trades += trades;
    sums.volume += volume;
    sums.valueMn += valueMn;

    // Per-company quotes come from the main board only (matches the DSE latest-price page).
    const board = pick(r, 'board');
    if (board !== undefined && String(board).toUpperCase() !== 'PUBLIC') continue;
    if (seen.has(code)) continue;

    const ltp = toNum(pick(r, 'ltp', 'lastPrice'));
    if (ltp === null || ltp <= 0) continue; // not traded today: leave the company untouched

    const ycp = toNum(pick(r, 'ycp'));
    let delta: number;
    let changePct: number;
    if (ycp !== null && ycp > 0) {
      delta = round2(ltp - ycp);
      changePct = round2((delta / ycp) * 100);
    } else {
      delta = toNum(pick(r, 'change')) ?? 0;
      changePct = toNum(pick(r, 'percent', 'changePct')) ?? 0;
    }

    quotes.push({
      code,
      ltp,
      ycp: ycp !== null && ycp > 0 ? ycp : undefined,
      delta,
      changePct,
      open: toNum(pick(r, 'open')) ?? undefined,
      high: toNum(pick(r, 'high')) ?? undefined,
      low: toNum(pick(r, 'low')) ?? undefined,
      close: toNum(pick(r, 'close')) ?? undefined,
      volume,
      trades,
      turnoverMn: valueMn,
    });
    seen.add(code);

    if (trades > 0) {
      if (delta > 0) advancing++;
      else if (delta < 0) declining++;
      else unchanged++;
    }
  }

  return {
    quotes,
    sums: {
      trades: Math.round(sums.trades),
      volume: Math.round(sums.volume),
      valueMn: round2(sums.valueMn),
    },
    breadth: { advancing, declining, unchanged },
    rowCount: rows.length,
  };
}

function decodeEntities(s: string): string {
  return s
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#8722;|&minus;/gi, '-');
}

/**
 * Parse the legacy HTML table (old.dsebd.org/latest_share_price_scroll_l.php).
 * Columns: # | TRADING CODE | LTP | HIGH | LOW | CLOSEP | YCP | CHANGE | TRADE | VALUE (mn) | VOLUME
 */
export function parseLegacyHtml(html: string): ParsedPrices {
  const rowRe = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
  const cellRe = /<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi;
  const quotes: LiveQuote[] = [];
  const seen = new Set<string>();
  const sums = { trades: 0, volume: 0, valueMn: 0 };
  let advancing = 0;
  let declining = 0;
  let unchanged = 0;
  let rowCount = 0;

  let m: RegExpExecArray | null;
  while ((m = rowRe.exec(html)) !== null) {
    const cells: string[] = [];
    let c: RegExpExecArray | null;
    cellRe.lastIndex = 0;
    while ((c = cellRe.exec(m[1])) !== null) {
      cells.push(decodeEntities(c[1].replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim());
    }
    if (cells.length < 11 || !/^\d+$/.test(cells[0])) continue;
    const code = cells[1].toUpperCase();
    if (!/^[A-Z0-9_-]{2,20}$/.test(code)) continue;
    rowCount++;

    const trades = toNum(cells[8]) ?? 0;
    const valueMn = toNum(cells[9]) ?? 0;
    const volume = toNum(cells[10]) ?? 0;
    sums.trades += trades;
    sums.volume += volume;
    sums.valueMn += valueMn;

    const ltp = toNum(cells[2]);
    if (ltp === null || ltp <= 0 || seen.has(code)) continue;
    const ycp = toNum(cells[6]);
    let delta: number;
    let changePct: number;
    if (ycp !== null && ycp > 0) {
      delta = round2(ltp - ycp);
      changePct = round2((delta / ycp) * 100);
    } else {
      delta = toNum(cells[7]) ?? 0;
      changePct = 0;
    }
    quotes.push({
      code,
      ltp,
      ycp: ycp !== null && ycp > 0 ? ycp : undefined,
      delta,
      changePct,
      high: toNum(cells[3]) ?? undefined,
      low: toNum(cells[4]) ?? undefined,
      close: toNum(cells[5]) ?? undefined,
      volume,
      trades,
      turnoverMn: valueMn,
    });
    seen.add(code);
    if (trades > 0) {
      if (delta > 0) advancing++;
      else if (delta < 0) declining++;
      else unchanged++;
    }
  }

  return {
    quotes,
    sums: { trades: Math.round(sums.trades), volume: Math.round(sums.volume), valueMn: round2(sums.valueMn) },
    breadth: { advancing, declining, unchanged },
    rowCount,
  };
}

export interface OfficialDailyRow {
  date: string; // YYYY-MM-DD
  trades: number | null;
  volume: number | null;
  valueMn: number | null;
  marketCapMn: number | null;
  dsex: number | null;
  dses: number | null;
  ds30: number | null;
}

/** Parse `/api/live/recent-market-info` into daily rows, newest first. */
export function parseRecentMarketInfo(payload: unknown): OfficialDailyRow[] {
  const rows: OfficialDailyRow[] = [];
  for (const r of normalizeRows(payload)) {
    const date = String(pick(r, 'date') ?? '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const cap = toNum(pick(r, 'marketCap'));
    rows.push({
      date,
      trades: toNum(pick(r, 'trades')),
      volume: toNum(pick(r, 'volume')),
      valueMn: toNum(pick(r, 'value')),
      // DSE reports market cap in BDT; the dashboard shows BDT million.
      marketCapMn: cap === null ? null : round2(cap / 1_000_000),
      dsex: toNum(pick(r, 'dsex')),
      dses: toNum(pick(r, 'dses')),
      ds30: toNum(pick(r, 'ds30')),
    });
  }
  return rows.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

function indexWithChange(latest: number | null, prev: number | null): IndexValue | null {
  if (latest === null || latest <= 0) return null;
  if (prev === null || prev <= 0) return { value: latest, change: 0, changePct: 0 };
  const change = round2(latest - prev);
  return { value: latest, change, changePct: round2((change / prev) * 100) };
}

export interface MarketPayloadInfo {
  phase: string | null;
  /** From session.isOpen when DSE provides it. */
  isOpen: boolean | null;
  /** Trading date (YYYY-MM-DD) from session.date. */
  sessionDate: string | null;
  dsex: IndexValue | null;
  ds30: IndexValue | null;
  dses: IndexValue | null;
  /** Market-wide totals as published by DSE (turnover in BDT million). */
  totals: { turnoverMn: number | null; volume: number | null; trades: number | null } | null;
  breadth: { advanced: number; declined: number; unchanged: number } | null;
}

const VALUE_KEYS = ['value', 'ltp', 'index', 'current', 'close', 'price'];
const CHANGE_KEYS = ['change', 'chg', 'diff'];
const PCT_KEYS = ['changePct', 'changePercent', 'percent', 'pct', 'percentChange'];

function readIndex(node: unknown): IndexValue | null {
  if (typeof node === 'number') return node > 0 ? { value: node, change: 0, changePct: 0 } : null;
  if (!node || typeof node !== 'object') return null;
  const o = node as Row;
  let value: number | null = null;
  for (const k of VALUE_KEYS) {
    const n = toNum(o[k]);
    if (n !== null && n > 0) {
      value = n;
      break;
    }
  }
  if (value === null) return null;
  let change = 0;
  for (const k of CHANGE_KEYS) {
    const n = toNum(o[k]);
    if (n !== null) {
      change = n;
      break;
    }
  }
  let pct = 0;
  for (const k of PCT_KEYS) {
    const n = toNum(o[k]);
    if (n !== null) {
      pct = n;
      break;
    }
  }
  return { value, change: round2(change), changePct: round2(pct) };
}

/**
 * Read `/api/live/market`. Layout (as served by dse.com.bd):
 *   { indices: [{ key: 'DSEX', value, change, percent }, ...],
 *     totals:  { turnover, volume, trades },
 *     breadth: { advanced, declined, unchanged },
 *     session: { isOpen, date, phase } }
 * A looser key search is kept as a fallback in case the layout changes. Callers only trust the
 * result after plausibility checks against the live price rows / official daily row.
 */
export function extractMarketPayload(payload: unknown): MarketPayloadInfo {
  const info: MarketPayloadInfo = {
    phase: null, isOpen: null, sessionDate: null, dsex: null, ds30: null, dses: null, totals: null, breadth: null,
  };
  if (!payload || typeof payload !== 'object') return info;
  const root = payload as Row;

  const session = root.session;
  if (session && typeof session === 'object') {
    const sess = session as Row;
    if (typeof sess.phase === 'string' && sess.phase) info.phase = sess.phase;
    if (typeof sess.isOpen === 'boolean') info.isOpen = sess.isOpen;
    const d = typeof sess.date === 'string' ? sess.date.slice(0, 10) : '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) info.sessionDate = d;
  }

  // Documented layout: indices array
  if (Array.isArray(root.indices)) {
    for (const item of root.indices) {
      if (!item || typeof item !== 'object') continue;
      const it = item as Row;
      const key = String(it.key ?? it.name ?? '').toUpperCase();
      const iv = readIndex(it);
      if (!iv) continue;
      if (key === 'DSEX') info.dsex ??= iv;
      else if (key === 'DS30') info.ds30 ??= iv;
      else if (key === 'DSES') info.dses ??= iv;
    }
  }

  if (root.totals && typeof root.totals === 'object') {
    const t = root.totals as Row;
    const totals = { turnoverMn: toNum(t.turnover), volume: toNum(t.volume), trades: toNum(t.trades) };
    if (totals.turnoverMn !== null || totals.volume !== null || totals.trades !== null) info.totals = totals;
  }
  if (root.breadth && typeof root.breadth === 'object') {
    const b = root.breadth as Row;
    const adv = toNum(b.advanced);
    const dec = toNum(b.declined);
    const unch = toNum(b.unchanged);
    if (adv !== null && dec !== null && unch !== null) info.breadth = { advanced: adv, declined: dec, unchanged: unch };
  }

  // Fallback: loose key search for indices stored as { dsex: ... } anywhere in the first few levels.
  if (!info.dsex || !info.ds30 || !info.dses) {
    const walk = (node: unknown, depth: number) => {
      if (!node || typeof node !== 'object' || depth > 4) return;
      for (const [k, v] of Object.entries(node as Row)) {
        const key = k.toLowerCase();
        if (key === 'dsex' || key === 'dsexindex') info.dsex ??= readIndex(v);
        else if (key === 'ds30' || key === 'ds30index') info.ds30 ??= readIndex(v);
        else if (key === 'dses' || key === 'dsesindex') info.dses ??= readIndex(v);
        if (v && typeof v === 'object') walk(v, depth + 1);
      }
    };
    walk(payload, 0);
  }
  return info;
}

// ---------------------------------------------------------------- summary assembly (pure)

const within = (a: number, b: number, pct: number) => b !== 0 && Math.abs(a - b) / Math.abs(b) <= pct / 100;

export function isPlausibleSessionDate(date:string,now:Date=new Date()):boolean{
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return false;
  const parsed=new Date(date+'T00:00:00Z');
  if(!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==date||parsed.getUTCDay()>4)return false;
  const dhaka=getDhakaTime(now);
  return date<dhaka.dateStr||(date===dhaka.dateStr&&dhaka.hours*60+dhaka.minutes>=600);
}
export function resolveSessionDate(
  officialDate: string | null,
  officialMatchesPrices: boolean,
  now: Date = new Date(),
): string | null {
  if (officialDate && officialMatchesPrices && isPlausibleSessionDate(officialDate, now)) return officialDate;
  // A wall-clock date is not evidence that the price rows belong to that session.
  return null;
}

export function buildSummary(
  parsed: ParsedPrices,
  officialRows: OfficialDailyRow[],
  market: MarketPayloadInfo | null,
  now: Date = new Date(),
): OfficialMarketSummary {
  const latest = officialRows[0] ?? null;
  const prev = officialRows[1] ?? null;

  // Do the official daily figures describe the same session as the price rows? Compare volume.
  const matches =
    !!latest &&
    latest.volume !== null &&
    parsed.sums.volume > 0 &&
    within(parsed.sums.volume, latest.volume, 5);

  // Live market totals (from /api/live/market) are trusted only when they agree with the price rows
  // (volume AND value within 5%), which also confirms the units.
  const mt = market?.totals ?? null;
  const marketTotalsOk =
    !!mt &&
    mt.volume !== null &&
    mt.turnoverMn !== null &&
    mt.trades !== null &&
    parsed.sums.volume > 0 &&
    within(parsed.sums.volume, mt.volume, 5) &&
    within(parsed.sums.valueMn, mt.turnoverMn, 5);

  // Indices: live endpoint if plausible vs the official row, otherwise the official row.
  let dsex = latest ? indexWithChange(latest.dsex, prev?.dsex ?? null) : null;
  let ds30 = latest ? indexWithChange(latest.ds30, prev?.ds30 ?? null) : null;
  let dses = latest ? indexWithChange(latest.dses, prev?.dses ?? null) : null;
  let indicesAsOf: string | null = latest?.date ?? null;
  let indicesSource: SummarySource = dsex && ds30 && dses ? 'DSE_OFFICIAL' : 'UNAVAILABLE';

  if (market?.dsex && market.ds30 && market.dses) {
    const plausible =
      !latest ||
      ((latest.dsex === null || within(market.dsex.value, latest.dsex, 8)) &&
        (latest.ds30 === null || within(market.ds30.value, latest.ds30, 8)) &&
        (latest.dses === null || within(market.dses.value, latest.dses, 8)));
    if (plausible) {
      // Fill missing change values from the previous official close.
      const prevDsex = matches ? prev?.dsex : latest?.dsex;
      const prevDs30 = matches ? prev?.ds30 : latest?.ds30;
      const prevDses = matches ? prev?.dses : latest?.dses;
      const fix = (iv: IndexValue, p: number | null | undefined): IndexValue =>
        iv.change !== 0 || !p || p <= 0 ? iv : indexWithChange(iv.value, p) ?? iv;
      dsex = fix(market.dsex, prevDsex);
      ds30 = fix(market.ds30, prevDs30);
      dses = fix(market.dses, prevDses);
      indicesAsOf = 'LIVE';
      indicesSource = 'DSE_OFFICIAL';
    }
  }

  const marketDate =
    market?.sessionDate && isPlausibleSessionDate(market.sessionDate,now) && marketTotalsOk
      ? market.sessionDate
      : resolveSessionDate(latest?.date ?? null, matches, now);

  let totalTrades: number | null;
  let totalVolumeShares: number | null;
  let totalValueMn: number | null;
  let marketCapMn: number | null = latest?.marketCapMn ?? null;
  let totalsSource: SummarySource;
  if (marketTotalsOk && mt) {
    totalTrades = mt.trades;
    totalVolumeShares = mt.volume;
    totalValueMn = mt.turnoverMn;
    totalsSource = 'DSE_OFFICIAL';
  } else if (matches && latest) {
    totalTrades = latest.trades;
    totalVolumeShares = latest.volume;
    totalValueMn = latest.valueMn;
    totalsSource = 'DSE_OFFICIAL';
  } else if (parsed.sums.volume > 0 || parsed.sums.trades > 0) {
    totalTrades = parsed.sums.trades;
    totalVolumeShares = parsed.sums.volume;
    totalValueMn = parsed.sums.valueMn;
    totalsSource = 'SUM_OF_ROWS';
  } else {
    totalTrades = null;
    totalVolumeShares = null;
    totalValueMn = null;
    totalsSource = 'UNAVAILABLE';
  }

  return {
    marketDate,
    dsex,
    ds30,
    dses,
    indicesSource,
    indicesAsOf,
    totalTrades,
    totalVolumeShares,
    totalValueMn,
    marketCapMn,
    totalsSource,
    // DSE's own breadth when published and consistent with the rows, otherwise computed from the rows.
    advancing: marketTotalsOk && market?.breadth ? market.breadth.advanced : parsed.breadth.advancing,
    declining: marketTotalsOk && market?.breadth ? market.breadth.declined : parsed.breadth.declining,
    unchanged: marketTotalsOk && market?.breadth ? market.breadth.unchanged : parsed.breadth.unchanged,
  };
}

// ---------------------------------------------------------------- network

/** DSE lists roughly 390-400 instruments. Far fewer than this means a partial or broken response. */
export const MIN_EXPECTED_QUOTES = 150;

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

/**
 * DSE API hosts. Override with the DSE_API_BASES env var (comma separated) to route through a proxy
 * if DSE blocks your hosting provider, or to point tests at a mock server.
 */
const envBases = typeof process !== 'undefined' ? process.env?.DSE_API_BASES : undefined;
const DSE_API_BASES = envBases
  ? envBases.split(',').map((b) => b.trim().replace(/\/+$/, '')).filter(Boolean)
  : ['https://dse.com.bd', 'https://www.dse.com.bd'];
const DSE_LEGACY_PRICE_URL = 'https://old.dsebd.org/latest_share_price_scroll_l.php';

async function fetchText(url: string, accept: string, timeoutMs: number, retries: number): Promise<string> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { 'User-Agent': BROWSER_UA, Accept: accept, 'Accept-Language': 'en-US,en;q=0.9' },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (err) {
      lastErr = err;
      if (attempt < retries) await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error(`${url}: ${(lastErr as Error)?.message || lastErr}`);
}

async function fetchJson(url: string, timeoutMs = 10_000, retries = 2): Promise<unknown> {
  const text = await fetchText(url, 'application/json,text/plain,*/*', timeoutMs, retries);
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`${url}: response was not JSON`);
  }
}

const isoDay = (d: Date) => d.toISOString().slice(0, 10);

/** Official daily market rows (indices, totals) for the last `days` calendar days, oldest first. */
export async function fetchOfficialDailyRows(days = 120, now: Date = new Date()): Promise<OfficialDailyRow[]> {
  const from = new Date(now.getTime() - days * 86_400_000);
  let lastErr: unknown;
  for (const base of DSE_API_BASES) {
    try {
      const payload = await fetchJson(`${base}/api/live/recent-market-info?from=${isoDay(from)}&to=${isoDay(now)}`, 12_000, 1);
      const rows = parseRecentMarketInfo(payload);
      if (rows.length > 0) return rows.sort((a, b) => (a.date < b.date ? -1 : 1));
      lastErr = new Error('no rows returned');
    } catch (err) {
      lastErr = err;
    }
  }
  throw new Error(`DSE daily index history unavailable: ${(lastErr as Error)?.message || lastErr}`);
}

/**
 * Fetch a complete, real snapshot from DSE. Throws if no usable per-instrument data can be obtained.
 */
export async function fetchLiveSnapshot(now: Date = new Date()): Promise<LiveSnapshot> {
  const errors: string[] = [];
  // Fetch the price table and its date evidence together. A reachable host
  // can still serve mismatched caches, so validate before choosing a host.
  for (const base of DSE_API_BASES) {
    try {
      return await readSession(base, now, false);
    } catch (error) {
      errors.push(String(error));
    }
  }
  try {
    return await readSession(DSE_API_BASES[0], now, true);
  } catch (error) {
    throw new Error('DSE feed unavailable: '+[...errors, String(error)].join(' | '));
  }
}

async function readSession(base: string, now: Date, legacy: boolean): Promise<LiveSnapshot> {
  const warnings: string[] = [];
  const source: SnapshotSource = legacy ? 'DSE_LEGACY_HTML' : 'DSE_JSON_API';
  const from = new Date(now.getTime() - 14 * 86_400_000);
  let priceSession: MarketPayloadInfo | null = null;
  const [prices, officialRes, marketRes] = await Promise.allSettled([
    legacy ? fetchText(DSE_LEGACY_PRICE_URL, 'text/html,*/*', 7500, 0).then(parseLegacyHtml)
           : fetchJson(`${base}/api/live/prices`, 7500, 0).then(raw => {
              const root = (raw || {}) as Row;
              priceSession = extractMarketPayload({session:root.session});
              return parsePricesPayload(raw);
           }),
    fetchJson(`${base}/api/live/recent-market-info?from=${isoDay(from)}&to=${isoDay(now)}`, 7500, 0),
    fetchJson(`${base}/api/live/market`, 7500, 0),
  ]);
  if (prices.status === 'rejected') throw prices.reason;
  const parsed = prices.value;
  if (parsed.quotes.length < MIN_EXPECTED_QUOTES) throw Error('Incomplete DSE price table');
  let officialRows: OfficialDailyRow[] = [];
  if (officialRes.status === 'fulfilled') officialRows = parseRecentMarketInfo(officialRes.value);
  else warnings.push(`official market summary unavailable: ${officialRes.reason?.message || officialRes.reason}`);

  let market: MarketPayloadInfo | null = null;
  if (marketRes.status === 'fulfilled') market = extractMarketPayload(marketRes.value);
  else warnings.push(`live market endpoint unavailable: ${marketRes.reason?.message || marketRes.reason}`);

  const stamp = priceSession as MarketPayloadInfo | null;
  const summary = buildSummary(parsed, officialRows, market, now);
  const local = getDhakaTime(now);
  const minutes = local.hours * 60 + local.minutes;
  const today = local.dateStr;
  const daily = officialRows[0], totals = market?.totals;
  const phase = market?.phase?.toLowerCase();
  const closed = phase === 'closed' && market?.isOpen !== true;
  const live = phase === 'open' || phase === 'continuous';
  const sameSession = stamp?.sessionDate === today && market?.sessionDate === today;
  if (stamp?.sessionDate && (stamp.sessionDate !== (market?.sessionDate || summary.marketDate)
      || !isPlausibleSessionDate(stamp.sessionDate,now))) throw Error('Conflicting DSE price session date');
  if (stamp?.phase && phase && stamp.phase.toLowerCase() !== phase) throw Error('DSE session phases disagree');
  // The quote table and exchange-wide totals can have different board coverage.
  // Establish the session and price freshness independently of aggregate totals:
  // a dated, complete quote table and market feed must agree on date/phase and
  // trade count. A moderate coverage difference is not a stale-price signal.
  // Still reject gross discrepancies (including wrong units) and keep the
  // independently confirmed daily-record requirement for closing data.
  const finalConfirmed = closed && daily?.date === today && totals && totals.volume === daily.volume &&
    totals.trades === daily.trades && totals.turnoverMn === daily.valueMn;
  const matchingTrades = totals?.trades && parsed.sums.trades > 0 &&
    within(parsed.sums.trades,totals.trades,closed ? 0.25 : 1);
  const coveragePlausible = !!totals && totals.volume !== null && totals.volume > 0 &&
    totals.turnoverMn !== null && totals.turnoverMn > 0 &&
    parsed.sums.volume > 0 && parsed.sums.valueMn > 0 &&
    within(parsed.sums.volume,totals.volume,30) && within(parsed.sums.valueMn,totals.turnoverMn,30);
  const aggregateMatch = coveragePlausible && totals &&
    within(parsed.sums.volume,totals.volume!,15) && within(parsed.sums.valueMn,totals.turnoverMn!,15);
  const verifiedLive = live && sameSession && market?.isOpen !== false && stamp?.isOpen !== false && minutes >= 600 && minutes < 870;
  const verifiedClose = finalConfirmed && minutes >= 870 &&
    (sameSession || (!stamp?.sessionDate && within(parsed.sums.trades,totals!.trades!,0.1)));
  if (!legacy && live && sameSession && !matchingTrades) {
    throw Error('DSE live price and market trade counts disagree');
  }
  if (!legacy && market?.sessionDate === today && isPlausibleSessionDate(today,now) &&
      matchingTrades && coveragePlausible && totals && (verifiedLive || verifiedClose)) {
    summary.marketDate = today;
    if (aggregateMatch || verifiedClose) {
      if (summary.totalsSource !== 'DSE_OFFICIAL' || !aggregateMatch) {
        warnings.push('Verified by DSE session and trade count. Exchange-wide totals differ from instrument sums.');
      }
      summary.totalTrades = totals.trades;
      summary.totalVolumeShares = totals.volume;
      summary.totalValueMn = totals.turnoverMn;
      summary.totalsSource = 'DSE_OFFICIAL';
      if (market.breadth) {
        summary.advancing = market.breadth.advanced;
        summary.declining = market.breadth.declined;
        summary.unchanged = market.breadth.unchanged;
      }
    } else {
      // Quotes are verified; do not misrepresent unmatched totals or breadth
      // as exchange-wide official numbers. Display the labelled row sums.
      summary.totalTrades = parsed.sums.trades;
      summary.totalVolumeShares = parsed.sums.volume;
      summary.totalValueMn = parsed.sums.valueMn;
      summary.totalsSource = 'SUM_OF_ROWS';
      summary.advancing = parsed.breadth.advancing;
      summary.declining = parsed.breadth.declining;
      summary.unchanged = parsed.breadth.unchanged;
      warnings.push('DSE live quotes verified by session and trade count; aggregate totals differ beyond 15%. Showing sums of received rows.');
    }
  }
  if (!summary.marketDate || (minutes >= 600 && isPlausibleSessionDate(local.dateStr, now)
      && summary.marketDate !== local.dateStr)) {
    const t = market?.totals;
    const detail = [legacy ? 'legacy' : 'host'+(DSE_API_BASES.indexOf(base)+1),
      'quotes='+parsed.quotes.length, 'volume/valueMn/trades='+[parsed.sums.volume,round2(parsed.sums.valueMn),parsed.sums.trades].join('/'),
      'market='+[market?.sessionDate,market?.phase,t?.volume,t?.turnoverMn,t?.trades].join('/'),
      'daily='+[daily?.date,daily?.volume,daily?.valueMn,daily?.trades].join('/'),
      'responses='+marketRes.status+'/'+officialRes.status].join(' ');
    throw Error('Unverified DSE date: '+detail+' priceDate='+(stamp?.sessionDate || 'absent'));
  }
  if (summary.indicesSource === 'UNAVAILABLE') warnings.push('DSEX/DS30/DSES not available from DSE');
  if (summary.totalsSource === 'SUM_OF_ROWS') {
    warnings.push('Official daily totals did not match the live rows; totals are the sum of live rows');
  }

  const dhaka = getDhakaTime(now);
  return {
    quotes: parsed.quotes,
    summary,
    marketPhase: market?.phase ?? (market?.isOpen === true ? 'open' : market?.isOpen === false ? 'closed' : null),
    fetchedAtIso: now.toISOString(),
    fetchedAtBst: dhaka.fullTimestampBst,
    source,
    warnings,
  };
}

// ---------------------------------------------------------------- external feed (scraper POST)

/** Validate quotes posted by an external scraper. Invalid rows are dropped, never repaired with guesses. */
export function normalizeExternalQuotes(raw: unknown): LiveQuote[] {
  if (!Array.isArray(raw)) return [];
  const out: LiveQuote[] = [];
  const seen = new Set<string>();
  for (const q of raw) {
    if (!q || typeof q !== 'object') continue;
    const o = q as Row;
    const code = String(o.code ?? '').toUpperCase().trim();
    const ltp = toNum(o.ltp);
    if (!code || ltp === null || ltp <= 0 || seen.has(code)) continue;
    const ycp = toNum(o.ycp);
    let delta = toNum(o.delta) ?? 0;
    let changePct = toNum(o.changePct) ?? 0;
    if (ycp !== null && ycp > 0) {
      delta = round2(ltp - ycp);
      changePct = round2((delta / ycp) * 100);
    }
    out.push({
      code,
      ltp,
      ycp: ycp !== null && ycp > 0 ? ycp : undefined,
      delta,
      changePct,
      open: toNum(o.open) ?? undefined,
      high: toNum(o.high) ?? undefined,
      low: toNum(o.low) ?? undefined,
      close: toNum(o.close) ?? undefined,
      volume: toNum(o.volume) ?? undefined,
      trades: toNum(o.trades) ?? undefined,
      turnoverMn: toNum(o.turnoverMn) ?? undefined,
    });
    seen.add(code);
  }
  return out;
}

/** Build a snapshot from an external scraper payload (quotes plus optional official summary figures). */
export function snapshotFromExternalFeed(body: Row, now: Date = new Date()): LiveSnapshot {
  const quotes = normalizeExternalQuotes(body.quotes);
  const sums = { trades: 0, volume: 0, valueMn: 0 };
  let advancing = 0;
  let declining = 0;
  let unchanged = 0;
  for (const q of quotes) {
    sums.trades += q.trades ?? 0;
    sums.volume += q.volume ?? 0;
    sums.valueMn += q.turnoverMn ?? 0;
    if ((q.trades ?? 0) > 0) {
      if (q.delta > 0) advancing++;
      else if (q.delta < 0) declining++;
      else unchanged++;
    }
  }
  const parsed: ParsedPrices = {
    quotes,
    sums: { trades: Math.round(sums.trades), volume: Math.round(sums.volume), valueMn: round2(sums.valueMn) },
    breadth: { advancing, declining, unchanged },
    rowCount: quotes.length,
  };

  const s = (body.summary && typeof body.summary === 'object' ? body.summary : {}) as Row;
  const idx = (k: string): IndexValue | null => {
    const v = toNum(s[k]);
    if (v === null || v <= 0) return null;
    return { value: v, change: toNum(s[`${k}Change`]) ?? 0, changePct: toNum(s[`${k}ChangePct`]) ?? 0 };
  };
  const summary = buildSummary(parsed, [], null, now);
  const dsex = idx('dsex');
  const ds30 = idx('ds30');
  const dses = idx('dses');
  if (dsex && ds30 && dses) {
    summary.dsex = dsex;
    summary.ds30 = ds30;
    summary.dses = dses;
    summary.indicesSource = 'DSE_OFFICIAL';
    summary.indicesAsOf = 'LIVE';
  }
  const tTrades = toNum(s.totalTrades);
  const tVol = toNum(s.totalVolumeShares);
  const tVal = toNum(s.totalValueMn);
  if (tTrades !== null && tVol !== null && tVal !== null) {
    summary.totalTrades = tTrades;
    summary.totalVolumeShares = tVol;
    summary.totalValueMn = tVal;
    summary.totalsSource = 'DSE_OFFICIAL';
  }
  const cap = toNum(s.marketCapMn);
  if (cap !== null) summary.marketCapMn = cap;
  const date = typeof s.marketDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.marketDate) ? s.marketDate : null;
  if (date && isPlausibleSessionDate(date,now)) summary.marketDate = date;

  const dhaka = getDhakaTime(now);
  return {
    quotes,
    summary,
    marketPhase: typeof body.marketStatus === 'string' ? body.marketStatus : null,
    fetchedAtIso: now.toISOString(),
    fetchedAtBst: typeof body.timestamp === 'string' && body.timestamp ? body.timestamp : dhaka.fullTimestampBst,
    source: 'EXTERNAL_FEED',
    warnings: [],
  };
}
