import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { OHLCV, MarketOverviewData } from '../types/dse.js';
import { mergeSnapshotCandle } from './mergeSnapshotCandle.js';
import { setRealHistory, setBundledUniverseCsv, loadAllDseUniverse } from '../data/dseMasterLoader.js';
import { completedBars } from '../utils/masterBullishScanner.js';
import { analyzeDs30 } from '../utils/ds30Netting.js';

const archived: OHLCV = {date:'2026-12-10',open:100,high:110,low:95,close:105,volume:1000,archived:true};
const quote = {code:'GP',ltp:106,delta:1,changePct:1,open:100,high:110,low:95,volume:2000};
test('older KV replay and same-session quote cannot corrupt the archive',()=>{
  const original=[archived];
  const old=mergeSnapshotCandle(original,'2026-12-09',quote,true);
  const same=mergeSnapshotCandle(old.history,'2026-12-10',{...quote,high:90,volume:0},true);
  assert.deepEqual(same.history,[archived]); assert.equal(same.written,null);
});
test('new session is inserted once; repeated sync replaces only its own date',()=>{
  const first=mergeSnapshotCandle([archived],'2026-12-13',quote,false);
  const second=mergeSnapshotCandle(first.history,'2026-12-13',{...quote,ltp:107,close:108},true);
  assert.equal(second.history.length,2); assert.equal(second.history[0],archived);
  assert.equal(second.history[1].close,108);
  assert.equal(mergeSnapshotCandle(second.history,'2026-12-13',{...quote,high:90},true).written,null);
});
test('missing true open remains display-only until complete data arrives',()=>{
  const first=mergeSnapshotCandle([archived],'2026-12-13',{...quote,open:undefined},true);
  assert.equal(first.written?.synthetic,true);
  const second=mergeSnapshotCandle(first.history,'2026-12-13',quote,true);
  assert.equal(second.history.length,2); assert.equal(second.written?.synthetic,undefined);
});
test('bundled archive scanner and DS30 coverage survive stale and invalid snapshot replay',()=>{
  const archive=JSON.parse(fs.readFileSync('public/data/dse-history.json','utf8'));
  setRealHistory(archive);
  setBundledUniverseCsv(fs.readFileSync('public/assets/aistudio/AmarStock-DataDownload-20261030_acb2c8eb.csv','utf8'),'2026-10-30');
  const companies=loadAllDseUniverse();
  const date=archive.asOf as string, now=Date.parse(date+'T12:00:00Z');
  const market={marketDate:date,dataSource:'LIVE_DSE',freshnessStatus:'END_OF_DAY',marketStatus:'CLOSED'} as MarketOverviewData;
  const eligible=(cs:typeof companies)=>cs.filter(c=>['A','B'].includes(c.category)&&!['Suspended','Delisted'].includes(c.fundamentals?.listingStatus||'')&&completedBars(c,market,now).length>=60).length;
  const baseline=eligible(companies);
  assert.ok(baseline>0);
  const replay=companies.map(c=>{
    if(!c.ohlcvHistory.some(b=>b.date===date&&b.archived))return c;
    const earlier=new Date(now-86400000).toISOString().slice(0,10);
    const old=mergeSnapshotCandle(c.ohlcvHistory,earlier,quote,true);
    const same=mergeSnapshotCandle(old.history,date,{...quote,high:1,volume:0},true);
    return {...c,ohlcvHistory:same.history};
  });
  assert.equal(eligible(replay),baseline);
  assert.equal(analyzeDs30(replay,market,now).available,analyzeDs30(companies,market,now).available);
  console.log('ARCHIVE_COVERAGE '+JSON.stringify({date,eligible:baseline,ds30:analyzeDs30(replay,market,now).available}));
});
