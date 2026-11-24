/**
 * Cloudflare Workers API for ARINA DSE Smart Analyst
 * Fetches official DSE JSON APIs and serves live overview + quotes.
 */

const DSE_PRICES = 'https://www.dse.com.bd/api/live/prices';
const DSE_MARKET = 'https://www.dse.com.bd/api/live/market';
const UA = 'Mozilla/5.0 (compatible; ARINA-DSE-Worker/1.0)';

async function fetchJson(url: string): Promise<any> {
  const res = await fetch(url, {
    headers: { Accept: 'application/json', 'User-Agent': UA },
    cf: { cacheTtl: 30, cacheEverything: true },
  });
  if (!res.ok) throw new Error(`${url} HTTP ${res.status}`);
  return res.json();
}

function parseQuotes(pricesData: any) {
  const cols: string[] = pricesData?.cols || [];
  const rows: any[][] = pricesData?.rows || [];
  const i = Object.fromEntries(cols.map((c: string, idx: number) => [c, idx]));
  const quotes = [];
  for (const row of rows) {
    const code = String(row[i.code] || '').toUpperCase();
    const ltp = Number(row[i.ltp]);
    if (!code || !ltp || ltp <= 0) continue;
    quotes.push({
      code,
      ltp,
      ycp: Number(row[i.ycp] ?? ltp),
      open: Number(row[i.open] ?? ltp),
      high: Number(row[i.high] ?? ltp),
      low: Number(row[i.low] ?? ltp),
      close: Number(row[i.close] ?? ltp),
      volume: Number(row[i.volume] ?? 0),
      value: Number(row[i.value] ?? 0),
      trades: Number(row[i.trades] ?? 0),
      percent: Number(row[i.percent] ?? 0),
      category: row[i.category],
      sector: row[i.sector],
    });
  }
  return quotes;
}

function buildOverview(market: any) {
  const indices = market?.indices || [];
  const get = (key: string) => indices.find((x: any) => x.key === key) || {};
  const dsex = get('DSEX');
  const ds30 = get('DS30');
  const dses = get('DSES');
  const t = market?.totals || {};
  const b = market?.breadth || {};
  const session = market?.session || {};
  return {
    dsex: dsex.value ?? 0,
    dsexChange: dsex.change ?? 0,
    dsexChangePct: dsex.percent ?? 0,
    ds30: ds30.value ?? 0,
    ds30Change: ds30.change ?? 0,
    dses: dses.value ?? 0,
    dsesChange: dses.change ?? 0,
    totalTurnoverMn: t.turnover ?? 0,
    totalVolumeShares: t.volume ?? 0,
    totalTrades: t.trades ?? 0,
    advancing: b.advanced ?? 0,
    declining: b.declined ?? 0,
    unchanged: b.unchanged ?? 0,
    marketStatus: session.isOpen ? 'OPEN' : 'CLOSED',
    dataSource: 'LIVE_DSE',
    dataTimestampBst: t.tradeTime || session.date || '',
  };
}

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;
    const cors = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    try {
      if (path === '/health') return Response.json({ ok: true }, { headers: cors });
      if (path === '/api/dse/data' || path === '/api/dse/market') {
        const [prices, market] = await Promise.all([fetchJson(DSE_PRICES), fetchJson(DSE_MARKET)]);
        return Response.json({
          success: true,
          overview: buildOverview(market),
          companies: parseQuotes(prices),
          timestamp: new Date().toISOString(),
          source: 'official-dse-api',
        }, { headers: cors });
      }
      if (path === '/api/dse/depth') {
        const code = url.searchParams.get('code') || 'GP';
        const depth = await fetchJson(`https://www.dse.com.bd/api/live/depth?code=${encodeURIComponent(code)}`);
        return Response.json({ success: true, depth }, { headers: cors });
      }
      return Response.json({ error: 'Not found' }, { status: 404, headers: cors });
    } catch (err: any) {
      return Response.json({ success: false, error: err?.message || String(err) }, { status: 502, headers: cors });
    }
  },
};
