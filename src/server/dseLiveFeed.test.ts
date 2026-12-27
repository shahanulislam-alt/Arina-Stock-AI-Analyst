import test from 'node:test';
import assert from 'node:assert/strict';
import {
  toNum,
  parsePricesPayload,
  parseLegacyHtml,
  parseRecentMarketInfo,
  extractMarketPayload,
  buildSummary,
  resolveSessionDate,
  isPlausibleSessionDate,
  fetchLiveSnapshot,
  snapshotFromExternalFeed,
  normalizeExternalQuotes,
  MIN_EXPECTED_QUOTES,
} from './dseLiveFeed.js';
import { buildMarketOverview, buildSeedDatabase } from '../data/dseSeedData.js';

// ---- test-only helpers (synthetic payloads shaped like the DSE JSON API) -------------------

const COLS = ['code', 'board', 'ltp', 'high', 'low', 'close', 'ycp', 'percent', 'trades', 'value', 'volume'];

function priceRows(n: number) {
  const rows: unknown[][] = [];
  for (let i = 0; i < n; i++) {
    const ycp = 100 + i;
    const ltp = i % 3 === 0 ? ycp + 1 : i % 3 === 1 ? ycp - 2 : ycp; // up, down, flat
    rows.push([`T${i}`, 'PUBLIC', ltp, ltp + 1, ltp - 1, ltp, ycp, 0, 10, 1.5, 1000]);
  }
  return rows;
}

const pricesPayload = (n: number) => ({ cols: COLS, rows: priceRows(n) });

// ---- toNum ---------------------------------------------------------------------------------

test('toNum parses numbers, comma strings and rejects junk', () => {
  assert.equal(toNum(5), 5);
  assert.equal(toNum('1,234.50'), 1234.5);
  assert.equal(toNum('\u22125.5'), -5.5);
  assert.equal(toNum('--'), null);
  assert.equal(toNum(''), null);
  assert.equal(toNum(undefined), null);
  assert.equal(toNum(NaN), null);
});

// ---- /api/live/prices ----------------------------------------------------------------------

test('parsePricesPayload derives change from YCP and counts breadth from traded rows only', () => {
  const payload = {
    cols: COLS,
    rows: [
      ['UP', 'PUBLIC', 110, 111, 109, 110, 100, 10, 5, 2, 500],
      ['DOWN', 'PUBLIC', 95, 96, 94, 95, 100, -5, 7, 3, 700],
      ['FLAT', 'PUBLIC', 50, 50, 50, 50, 50, 0, 2, 1, 200],
      ['IDLE', 'PUBLIC', 0, 0, 0, 0, 40, null, 0, 0, 0], // not traded today
      ['BLK', 'BLOCK', 60, 60, 60, 60, 60, 0, 1, 4, 300], // other board: totals only
    ],
  };
  const r = parsePricesPayload(payload);
  assert.equal(r.quotes.length, 3);
  const up = r.quotes.find((q) => q.code === 'UP')!;
  assert.equal(up.delta, 10);
  assert.equal(up.changePct, 10);
  const down = r.quotes.find((q) => q.code === 'DOWN')!;
  assert.equal(down.delta, -5);
  assert.deepEqual(r.breadth, { advancing: 1, declining: 1, unchanged: 1 });
  // totals include every board
  assert.equal(r.sums.trades, 5 + 7 + 2 + 0 + 1);
  assert.equal(r.sums.volume, 500 + 700 + 200 + 0 + 300);
  assert.equal(r.sums.valueMn, 10);
});

test('parsePricesPayload returns nothing for garbage instead of inventing data', () => {
  assert.equal(parsePricesPayload(null).quotes.length, 0);
  assert.equal(parsePricesPayload({}).quotes.length, 0);
  assert.equal(parsePricesPayload({ cols: ['x'], rows: 'nope' }).quotes.length, 0);
});

// ---- legacy HTML ---------------------------------------------------------------------------

test('parseLegacyHtml reads the 11-column latest-price table', () => {
  const row = (i: number, code: string, ltp: string, ycp: string, trade: string, val: string, vol: string) =>
    `<tr><td>${i}</td><td><a href="x">${code}</a></td><td>${ltp}</td><td>${ltp}</td><td>${ltp}</td><td>${ltp}</td><td>${ycp}</td><td>-</td><td>${trade}</td><td>${val}</td><td>${vol}</td></tr>`;
  const html = `<table><tr><th>#</th><th>CODE</th></tr>
    ${row(1, 'GP', '300.5', '295.5', '1,200', '45.30', '150,000')}
    ${row(2, 'BATBC', '0', '500', '0', '0', '0')}
  </table>`;
  const r = parseLegacyHtml(html);
  assert.equal(r.quotes.length, 1);
  assert.equal(r.quotes[0].code, 'GP');
  assert.equal(r.quotes[0].delta, 5);
  assert.equal(r.quotes[0].trades, 1200);
  assert.equal(r.quotes[0].volume, 150000);
  assert.equal(r.sums.volume, 150000);
});

// ---- recent-market-info + summary ----------------------------------------------------------

const officialPayload = {
  rows: [
    { date: '2026-11-23', trades: 250000, volume: 330_000_000, value: 10000, marketCap: 6.7e12, dsex: 5570.1, dses: 1074.0, ds30: 2110.0 },
    { date: '2026-11-24', trades: 260589, volume: 349_727_086, value: 10760.45, marketCap: 6.75e12, dsex: 5588.02, dses: 1075.78, ds30: 2113.47 },
  ],
};

test('parseRecentMarketInfo sorts newest first and converts market cap to BDT mn', () => {
  const rows = parseRecentMarketInfo(officialPayload);
  assert.equal(rows[0].date, '2026-11-24');
  assert.equal(rows[0].marketCapMn, 6_750_000);
  assert.equal(rows[0].dsex, 5588.02);
});

test('buildSummary uses official totals when they match the live rows, with real index change', () => {
  const parsed = parsePricesPayload({ cols: COLS, rows: [['A', 'PUBLIC', 10, 10, 10, 10, 9, 0, 260589, 10760.45, 349_727_086]] });
  const s = buildSummary(parsed, parseRecentMarketInfo(officialPayload), null, new Date('2026-11-24T10:00:00Z'));
  assert.equal(s.totalsSource, 'DSE_OFFICIAL');
  assert.equal(s.totalTrades, 260589);
  assert.equal(s.totalVolumeShares, 349_727_086);
  assert.equal(s.totalValueMn, 10760.45);
  assert.equal(s.dsex?.value, 5588.02);
  assert.equal(s.dsex?.change, 17.92); // 5588.02 - 5570.10
  assert.equal(s.ds30?.value, 2113.47);
  assert.equal(s.dses?.value, 1075.78);
  assert.equal(s.marketDate, '2026-11-24');
  assert.equal(s.indicesSource, 'DSE_OFFICIAL');
});

test('buildSummary falls back to a labelled sum of rows when official totals describe another day', () => {
  const parsed = parsePricesPayload({ cols: COLS, rows: [['A', 'PUBLIC', 10, 10, 10, 10, 9, 0, 100, 5, 1_000_000]] });
  const s = buildSummary(parsed, parseRecentMarketInfo(officialPayload), null, new Date('2026-11-24T10:00:00Z'));
  assert.equal(s.totalsSource, 'SUM_OF_ROWS');
  assert.equal(s.totalVolumeShares, 1_000_000);
});

test('buildSummary reports UNAVAILABLE instead of guessing when nothing is known', () => {
  const parsed = parsePricesPayload({ cols: COLS, rows: [] });
  const s = buildSummary(parsed, [], null);
  assert.equal(s.indicesSource, 'UNAVAILABLE');
  assert.equal(s.dsex, null);
  assert.equal(s.totalsSource, 'UNAVAILABLE');
  assert.equal(s.totalTrades, null);
});

test('live indices are only trusted when plausible against the official row', () => {
  const parsed = parsePricesPayload(pricesPayload(5));
  const rows = parseRecentMarketInfo(officialPayload);
  const good = extractMarketPayload({ session: { phase: 'open' }, indices: { dsex: { value: 5600, change: 12 }, ds30: 2115, dses: 1076 } });
  assert.equal(good.phase, 'open');
  const ok = buildSummary(parsed, rows, good, new Date('2026-11-24T05:00:00Z'));
  assert.equal(ok.indicesAsOf, 'LIVE');
  assert.equal(ok.dsex?.value, 5600);

  const bad = extractMarketPayload({ dsex: 100, ds30: 100, dses: 100 }); // nonsense values
  const rejected = buildSummary(parsed, rows, bad, new Date('2026-11-24T05:00:00Z'));
  assert.equal(rejected.dsex?.value, 5588.02); // official row wins
  assert.notEqual(rejected.indicesAsOf, 'LIVE');
});

// ---- fetchLiveSnapshot: failure must never produce fake data -------------------------------

test('fetchLiveSnapshot throws when DSE is unreachable (no simulated fallback)', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    throw new Error('network down');
  }) as typeof fetch;
  try {
    await assert.rejects(() => fetchLiveSnapshot(), /DSE feed unavailable/);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('fetchLiveSnapshot rejects a partial feed', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response(JSON.stringify(pricesPayload(10)), { status: 200 })) as typeof fetch;
  try {
    await assert.rejects(() => fetchLiveSnapshot(), /DSE feed unavailable/);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('fetchLiveSnapshot returns a real snapshot from a complete feed', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (url: string | URL | Request) => {
    const u = String(url);
    if (u.includes('/api/live/prices')) return new Response(JSON.stringify(pricesPayload(MIN_EXPECTED_QUOTES + 50)), { status: 200 });
    if (u.includes('recent-market-info')) return new Response(JSON.stringify(officialPayload), { status: 200 });
    if (u.includes('/api/live/market')) return new Response(JSON.stringify({ session: { phase: 'closed', date: '2026-11-24' }, totals: { trades: (MIN_EXPECTED_QUOTES + 50)*10, volume: (MIN_EXPECTED_QUOTES + 50)*1000, turnover: (MIN_EXPECTED_QUOTES + 50)*1.5 } }), { status: 200 });
    return new Response('nope', { status: 404 });
  }) as typeof fetch;
  try {
    const snap = await fetchLiveSnapshot(new Date('2026-11-24T10:00:00Z'));
    assert.equal(snap.source, 'DSE_JSON_API');
    assert.equal(snap.quotes.length, MIN_EXPECTED_QUOTES + 50);
    assert.equal(snap.marketPhase, 'closed');
    assert.equal(snap.summary.dsex?.value, 5588.02);
  } finally {
    globalThis.fetch = realFetch;
  }
});

// ---- external scraper feed -----------------------------------------------------------------

test('normalizeExternalQuotes drops invalid rows and recomputes change from YCP', () => {
  const q = normalizeExternalQuotes([
    { code: 'gp', ltp: 110, ycp: 100, volume: 5 },
    { code: 'BAD', ltp: 0 },
    { ltp: 5 },
    null,
    { code: 'GP', ltp: 1 }, // duplicate
  ]);
  assert.equal(q.length, 1);
  assert.equal(q[0].code, 'GP');
  assert.equal(q[0].delta, 10);
  assert.equal(q[0].changePct, 10);
});

test('snapshotFromExternalFeed honours official summary figures sent by the scraper', () => {
  const snap = snapshotFromExternalFeed({
    quotes: [{ code: 'GP', ltp: 110, ycp: 100, volume: 10, trades: 2, turnoverMn: 1 }],
    summary: {
      dsex: 5588.02, dsexChange: 17.92, dsexChangePct: 0.32, ds30: 2113.47, dses: 1075.78,
      totalTrades: 260589, totalVolumeShares: 349727086, totalValueMn: 10760.45, marketDate: '2026-11-24',
    },
  });
  assert.equal(snap.source, 'EXTERNAL_FEED');
  assert.equal(snap.summary.dsex?.value, 5588.02);
  assert.equal(snap.summary.totalsSource, 'DSE_OFFICIAL');
  assert.equal(snap.summary.totalTrades, 260589);
  assert.equal(snap.summary.marketDate, '2026-11-24');
});

// ---- buildMarketOverview: the original bug (hardcoded constants) must not come back --------

test('buildMarketOverview never returns the old hardcoded market numbers', () => {
  const overview = buildMarketOverview(buildSeedDatabase('SEED_BENCHMARK'));
  for (const bad of [5557.18, 5397.66, 5418.25, 2098.2, 1076.36, 9208.16, 289_886_940, 242_327, 6_752_551.71]) {
    assert.notEqual(overview.dsex, bad);
    assert.notEqual(overview.ds30, bad);
    assert.notEqual(overview.dses, bad);
    assert.notEqual(overview.totalTurnoverMn, bad);
    assert.notEqual(overview.totalVolumeShares, bad);
    assert.notEqual(overview.totalTrades, bad);
    assert.notEqual(overview.marketCapMn, bad);
  }
  // Pure sample data: nothing official is known, so it must say so.
  assert.equal(overview.indicesAvailable, false);
  assert.equal(overview.totalsSource, 'UNAVAILABLE');
  assert.equal(overview.historyHasSyntheticCandles, true);
  assert.deepEqual(overview.recentDisclosures, []);
});

test('buildMarketOverview with an empty universe returns zeros, not fallback numbers', () => {
  const o = buildMarketOverview([]);
  assert.equal(o.advancing, 0);
  assert.equal(o.declining, 0);
  assert.equal(o.unchanged, 0);
  assert.equal(o.totalTrades, 0);
  assert.equal(o.indicesAvailable, false);
});

test('buildMarketOverview uses official DSE figures exactly when provided', () => {
  const parsed = parsePricesPayload({ cols: COLS, rows: [['A', 'PUBLIC', 10, 10, 10, 10, 9, 0, 260589, 10760.45, 349_727_086]] });
  const summary = buildSummary(parsed, parseRecentMarketInfo(officialPayload), null, new Date('2026-11-24T10:00:00Z'));
  const o = buildMarketOverview(buildSeedDatabase('SEED_BENCHMARK'), summary);
  assert.equal(o.dsex, 5588.02);
  assert.equal(o.ds30, 2113.47);
  assert.equal(o.dses, 1075.78);
  assert.equal(o.totalTurnoverMn, 10760.45);
  assert.equal(o.totalVolumeShares, 349_727_086);
  assert.equal(o.totalTrades, 260589);
  assert.equal(o.totalsSource, 'DSE_OFFICIAL');
  assert.equal(o.indicesAvailable, true);
  assert.equal(o.marketDate, '2026-11-24');
});


// ---- real /api/live/market layout ------------------------------------------------------------

const realMarket = {
  indices: [
    { key: 'DSEX', value: 5588.02, change: 17.92, percent: 0.32 },
    { key: 'DS30', value: 2113.47, change: 3.4, percent: 0.16 },
    { key: 'DSES', value: 1075.78, change: -1.1, percent: -0.1 },
  ],
  totals: { turnover: 10760.45, volume: 349_727_086, trades: 260589 },
  breadth: { advanced: 212, declined: 130, unchanged: 55 },
  session: { isOpen: false, date: '2026-11-24', phase: 'closed' },
};

test('extractMarketPayload reads the documented indices/totals/breadth/session layout', () => {
  const m = extractMarketPayload(realMarket);
  assert.equal(m.dsex?.value, 5588.02);
  assert.equal(m.dsex?.change, 17.92);
  assert.equal(m.dses?.changePct, -0.1);
  assert.equal(m.totals?.volume, 349_727_086);
  assert.equal(m.breadth?.advanced, 212);
  assert.equal(m.isOpen, false);
  assert.equal(m.sessionDate, '2026-11-24');
});

test('buildSummary trusts live market totals only when they match the price rows', () => {
  const rows = [['A', 'PUBLIC', 10, 10, 10, 10, 9, 0, 260589, 10760.45, 349_727_086]];
  const parsed = parsePricesPayload({ cols: COLS, rows });
  const ok = buildSummary(parsed, [], extractMarketPayload(realMarket), new Date('2026-11-24T10:00:00Z'));
  assert.equal(ok.totalsSource, 'DSE_OFFICIAL');
  assert.equal(ok.totalTrades, 260589);
  assert.equal(ok.advancing, 212);
  assert.equal(ok.marketDate, '2026-11-24');
  assert.equal(ok.dsex?.value, 5588.02);

  // totals in the wrong unit (turnover 1000x off) must be rejected, falling back to the row sums
  const bad = { ...realMarket, totals: { ...realMarket.totals, turnover: 10760450 } };
  const rejected = buildSummary(parsed, [], extractMarketPayload(bad), new Date('2026-11-24T10:00:00Z'));
  assert.equal(rejected.totalsSource, 'SUM_OF_ROWS');
  assert.equal(rejected.totalValueMn, 10760.45);
  assert.notEqual(rejected.advancing, 212); // breadth from the market endpoint is not used either
});

test('after midnight the date must come from matching session data, not fetch time',()=>{
 const now=new Date('2026-12-09T19:32:00Z'); // 01:32 BST Dec 10
 assert.equal(resolveSessionDate('2026-12-09',true,now),'2026-12-09');
 assert.equal(resolveSessionDate(null,false,now),null);
 assert.equal(resolveSessionDate('2026-12-10',true,now),null);
 assert.equal(isPlausibleSessionDate('2026-12-11',new Date('2026-12-11T10:00:00Z')),false);
});

test('retries inconsistent DSE totals and rejects a previous session even after the close', async () => {
  const original = globalThis.fetch;
  let stale = false;
  globalThis.fetch = async input => {
    const url = String(input);
    const n = MIN_EXPECTED_QUOTES + 50;
    if (url.endsWith('/prices')) return Response.json(pricesPayload(n));
    if (url.endsWith('/market')) return Response.json({
      session: {date: stale ? '2026-12-17' : '2026-12-20', phase: 'closed'},
      totals: {volume: url.startsWith('https://www.') ? n*1000 : 1, turnover: n*1.5, trades:n*10}
    });
    return Response.json([]);
  };
  try {
    const now = new Date('2026-12-20T10:00:00Z');
    assert.equal((await fetchLiveSnapshot(now)).summary.marketDate, '2026-12-20');
    stale = true;
    await assert.rejects(fetchLiveSnapshot(now), /Unverified DSE date/);
  } finally { globalThis.fetch = original; }
});

test('verified price session survives different board coverage without mislabelling official totals', async () => {
  const original = globalThis.fetch;
  const now = new Date('2026-12-20T10:40:00Z');
  const session = {date:'2026-12-20',phase:'closed'};
  const prices = {...pricesPayload(200),session:{...session}};
  const totals = {volume:213000,turnover:324,trades:2001};
  let dailyTrades = totals.trades;
  globalThis.fetch = async input => {
    const url=String(input);
    if (url.endsWith('/prices')) return Response.json(prices);
    if (url.endsWith('/market')) return Response.json({session,totals});
    if (url.includes('recent-market-info')) return Response.json([{date:session.date,volume:totals.volume,value:totals.turnover,trades:dailyTrades}]);
    return new Response('');
  };
  try {
    const snap=await fetchLiveSnapshot(now);
    assert.equal(snap.summary.totalVolumeShares,213000);
    assert.equal(snap.summary.totalValueMn,324);
    assert.equal(snap.summary.totalTrades,2001);
    assert.equal(snap.quotes[0].volume,1000);
    assert.equal(snap.marketPhase,'closed');
    dailyTrades=1999;
    await assert.rejects(fetchLiveSnapshot(now));
    dailyTrades=2001;
    prices.session.date='2026-12-17';
    await assert.rejects(fetchLiveSnapshot(now));
    prices.session.date=session.date;
    session.phase=prices.session.phase='open';
    const liveTime=new Date('2026-12-20T06:30:00Z');
    assert.equal((await fetchLiveSnapshot(liveTime)).marketPhase,'open');
    totals.trades=2500;
    await assert.rejects(fetchLiveSnapshot(liveTime));
  } finally { globalThis.fetch=original; }
});


// Regression: production DSE session on 2026-12-27 (aggregate counts from feed diagnostics).
// The instrument table is complete and current, but turnover differs by 15.10%.
test('same-session live quotes survive the recorded turnover mismatch; unmatched totals remain labelled', async () => {
  const original = globalThis.fetch;
  const now = new Date('2026-12-27T07:17:21Z');
  const quoteSession = { date: '2026-12-27', phase: 'open', isOpen: true };
  const marketSession = { ...quoteSession };
  const n = 380;
  const split = (total: number, i: number) => Math.floor(total/n) + (i < total % n ? 1 : 0);
  const rows = priceRows(n).map((row,i) => {
    row[8] = split(116456,i);
    row[9] = split(355730,i)/100;
    row[10] = split(96016392,i);
    return row;
  });
  const totals = { volume:107710374, turnover:4189.823, trades:116535 };
  globalThis.fetch = async input => {
    const url = String(input);
    if (url.endsWith('/prices')) return Response.json({cols:COLS,rows,session:quoteSession});
    if (url.endsWith('/market')) return Response.json({session:marketSession,totals});
    if (url.includes('recent-market-info')) return Response.json([{date:'2026-12-24',volume:225848768,value:8814.471,trades:227743}]);
    return new Response('',{status:404});
  };
  try {
    const snap = await fetchLiveSnapshot(now);
    assert.equal(snap.source,'DSE_JSON_API');
    assert.equal(snap.quotes.length,380);
    assert.equal(snap.marketPhase,'open');
    assert.equal(snap.summary.marketDate,'2026-12-27');
    assert.equal(snap.summary.totalsSource,'SUM_OF_ROWS');
    assert.equal(snap.summary.totalTrades,116456);
    assert.equal(snap.summary.totalVolumeShares,96016392);
    assert.equal(snap.summary.totalValueMn,3557.30);
    assert.ok(snap.warnings.some(w=>w.includes('aggregate totals differ beyond 15%')));

    // A prior-session price table, a mismatched trade count or a gross
    // units/coverage error must still be rejected, not shown as live.
    quoteSession.date='2026-12-24';
    await assert.rejects(fetchLiveSnapshot(now),/Conflicting DSE price session date/);
    quoteSession.date=marketSession.date;
    totals.trades=135000;
    await assert.rejects(fetchLiveSnapshot(now),/trade counts disagree/);
    totals.trades=116535;
    totals.turnover=4189823;
    await assert.rejects(fetchLiveSnapshot(now),/Unverified DSE date/);
  } finally { globalThis.fetch=original; }
});
