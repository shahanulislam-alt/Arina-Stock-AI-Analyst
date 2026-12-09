import test from 'node:test';
import assert from 'node:assert/strict';
import type {DseCompanyData,MarketOverviewData,OHLCV} from '../types/dse.js';
import {validSessionDate,completedBars,evaluateMasterSetup,scanMasterBullish,simulateMasterExit,backtestMasterUniverse,analyzeMasterUniverse} from './masterBullishScanner.js';
const now=Date.parse('2026-12-09T10:00:00Z');
const candle:OHLCV={date:'2026-12-09',open:100,high:102,low:99,close:101,volume:10000};
const company={dataSource:'END_OF_DAY',category:'A',ohlcvHistory:[candle]} as DseCompanyData;
const market={dataSource:'END_OF_DAY',freshnessStatus:'END_OF_DAY',marketDate:'2026-12-09',marketStatus:'CLOSED'} as MarketOverviewData;
test('reject sample and stale feeds',()=>{assert.deepEqual(completedBars({...company,dataSource:'SEED_BENCHMARK'},market,now),[]);assert.deepEqual(completedBars(company,{...market,freshnessStatus:'STALE'},now),[]);});
test('reject synthetic and incomplete daily bars',()=>{assert.deepEqual(completedBars({...company,ohlcvHistory:[{...candle,synthetic:true}]},market,now),[]);assert.deepEqual(completedBars(company,{...market,marketStatus:'OPEN'},Date.parse('2026-12-09T05:00:00Z')),[]);});
test('reject duplicate dates and invalid OHLC',()=>{assert.deepEqual(completedBars({...company,ohlcvHistory:[candle,candle]},market,now),[]);assert.deepEqual(completedBars({...company,ohlcvHistory:[{...candle,high:90}]},market,now),[]);});
test('accept valid completed candle and reject insufficient history',()=>{assert.deepEqual(completedBars(company,market,now),[candle]);assert.equal(evaluateMasterSetup([candle]),null);assert.deepEqual(scanMasterBullish([company],market,0.4,now),[]);});
test('reject invalid fee input',()=>{assert.equal(evaluateMasterSetup(Array(60).fill(candle),-1),null);});

const trade={entry:100,stop:97,target:111};
const future=()=>Array.from({length:10},(_,i)=>({...candle,date:'2026-11-'+String(i+1).padStart(2,'0'),open:99,high:105,low:98,close:102}));
test('entry must trigger next session; gap above entry is skipped',()=>{const a=future();a[0].open=101;assert.equal(simulateMasterExit(trade,a,0.4),null);const b=future();b[0].high=99;assert.equal(simulateMasterExit(trade,b,0.4),null);});
test('stop wins when target and stop are both reached on same bar',()=>{const a=future();a[0].high=112;a[0].low=96;assert.equal(simulateMasterExit(trade,a,0.4)?.kind,'STOP');});
test('gap down after entry fills at open, not stop price',()=>{const a=future();a[1].open=95;a[1].low=94;assert.equal(simulateMasterExit(trade,a,0.4)?.price,95);});
test('target outcome deducts both fees and time exit uses tenth close',()=>{const a=future();a[2].high=112;const r=simulateMasterExit(trade,a,0.4);assert.equal(r?.kind,'TARGET');assert.ok(r!.netPct>10&&r!.netPct<11);const b=simulateMasterExit(trade,future(),0.4);assert.equal(b?.kind,'TIME');assert.equal(b?.price,102);});
test('universe research does not invent results for insufficient or benchmark histories',()=>{assert.equal(backtestMasterUniverse([company],0.4,now).n,0);assert.equal(backtestMasterUniverse([{...company,dataSource:'SEED_BENCHMARK'}],0.4,now).symbols,0);});

test('screening diagnostics account for every excluded input and never rank stale feeds',()=>{
 const a=analyzeMasterUniverse([company,{...company,tradingCode:'ZTEST',category:'Z'}],{...market,freshnessStatus:'STALE'},0.4,now);
 assert.equal(a.rows.length,0);assert.equal(a.watchlist.length,0);assert.equal(a.eligibleCount,0);assert.equal(a.rejected.length,2);assert.equal(Object.values(a.rejectionCounts).reduce((s,n)=>s+n,0),2);
});

test('calendar validation excludes impossible dates and Friday/Saturday',()=>{
 assert.equal(validSessionDate('2026-02-30'),false);
 assert.equal(validSessionDate('2026-12-11'),false);
 assert.equal(validSessionDate('2026-12-12'),false);
 assert.equal(validSessionDate('2026-12-09'),true);
 assert.deepEqual(completedBars({...company,ohlcvHistory:[{...candle,date:'2026-12-12'}]},{...market,marketDate:'2026-12-12'},Date.parse('2026-12-12T12:00:00Z')),[]);
});
