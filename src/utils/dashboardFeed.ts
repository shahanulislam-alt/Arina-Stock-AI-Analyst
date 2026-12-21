import type {DseCompanyData} from '../types/dse.js';
import {buildMarketOverview} from '../data/dseSeedData.js';
import {evaluateTechnicals} from './indicators.js';
import {calculateScore} from './scoring.js';
import {generateSwingSetup,generateIntradaySetup} from './tradingEngine.js';
import {mergeSnapshotCandle} from '../server/mergeSnapshotCandle.js';
import {marketPulse,checkSnapshot,staleSnapshot,type StoredSnapshot} from '../server/marketPulse.js';
import type {LiveQuote} from '../server/dseLiveFeed.js';
import {getDhakaTime} from './marketSession.js';
const CODE_ALIASES:Record<string,string>={LHBL:'LHB',LHB:'LHBL'};
let universe:DseCompanyData[]|undefined;
export async function dashboardFeed(snapshot:StoredSnapshot, error:string|null, serverTime:number) {
  checkSnapshot(snapshot,null);
  const sessionDate=snapshot.summary.marketDate!;
  const t=getDhakaTime(new Date(serverTime)), m=t.hours*60+t.minutes;
  const scheduled=t.dayOfWeek<=4 && m>=600 && m<870;
  const p=snapshot.marketPhase?.toLowerCase();
  const phase=p==='post_close'?'POST_CLOSE':p==='closed'||p==='pre_open'?'CLOSED':p==='open'||p==='continuous'||scheduled?'OPEN':'CLOSED';
  const stale=!!error || staleSnapshot(sessionDate,snapshot.fetchedAtIso,phase==='OPEN',scheduled,serverTime);
  universe ??= await fetch('/dashboard-base.json',{cache:'no-cache'}).then(async r=>{
    if(!r.ok) throw Error('Dashboard history unavailable');
    return await r.json() as DseCompanyData[];
  });
  const dseCompanies=universe!;
  const rows: {company:DseCompanyData,quote:LiveQuote}[]=[];
  const nowBst = snapshot.fetchedAtBst;
  const quoteMap = new Map<string, LiveQuote>(snapshot.quotes.map((q) => [q.code, q]));

  

  for (const base of dseCompanies) {
    const company = {...base, ohlcvHistory:base.ohlcvHistory.slice()};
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


  }
  if(!rows.length)throw Error('No matching DSE quotes');
  const companies=rows.map(r=>r.company);
  const overview=buildMarketOverview(companies,snapshot.summary);
  overview.pulse=marketPulse(sessionDate,rows,dseCompanies.length);
  overview.marketStatus=phase;
  overview.dataSource='LIVE_DSE';
  overview.freshnessStatus=stale?'STALE':phase==='OPEN'?'LIVE':'END_OF_DAY';
  overview.lastSuccessfulFetchBst=overview.dataTimestampBst=nowBst;
  overview.feedError=error;
  return {success:true,companies,overview};
}
