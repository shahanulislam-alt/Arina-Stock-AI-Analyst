import test from 'node:test';
import assert from 'node:assert/strict';
import type {DseCompanyData,MarketOverviewData,OHLCV} from '../types/dse.js';
import {DS30_MEMBERS,pressure,analyzeDs30} from './ds30Netting.js';
const bar:OHLCV={date:'2026-12-09',open:100,high:110,low:90,close:105,volume:1000};
const market={marketDate:bar.date,freshnessStatus:'END_OF_DAY',marketStatus:'CLOSED',dataSource:'END_OF_DAY'} as MarketOverviewData;
const company={tradingCode:'GP',companyName:'GP',dataSource:'END_OF_DAY',ohlcvHistory:[bar]} as DseCompanyData;
const now=Date.parse('2026-12-10T00:00:00Z');
test('exactly 30 distinct dated roster members',()=>{assert.equal(DS30_MEMBERS.length,30);assert.equal(new Set(DS30_MEMBERS).size,30);});
test('pressure allocation is bounded and conserves volume',()=>{
 const p=pressure([bar])!;
 assert.equal(p.net,500);assert.equal(p.pct,50);assert.equal(p.buyEstimate,750);assert.equal(p.sellEstimate,250);
 assert.equal(pressure([{...bar,close:95}])?.pct,-50);
 assert.equal(pressure([{...bar,high:100,low:100,close:100}])?.pct,0);
 assert.equal(pressure([{...bar,close:111}]),null);
 assert.equal(pressure([{...bar,volume:0}]),null);
});
test('non-members never enter roster, missing data stays unavailable',()=>{
 const r=analyzeDs30([company,{...company,tradingCode:'NOTMEMBER'}],market,now);
 assert.equal(r.rows.length,30);assert.equal(r.matched,1);assert.equal(r.available,1);assert.equal(r.positive,1);
 const gp=r.rows.find(x=>x.code==='GP')!;
 assert.equal(gp.one?.pct,50);assert.equal(gp.five,null);assert.equal(gp.ten,null);
 assert.equal(r.rows.some(x=>String(x.code)==='NOTMEMBER'),false);
});
test('reject live, stale, synthetic, duplicate and expired roster data',()=>{
 for(const freshnessStatus of ['LIVE','STALE'] as const)assert.equal(analyzeDs30([company],{...market,freshnessStatus},now).available,0);
 assert.equal(analyzeDs30([{...company,ohlcvHistory:[{...bar,synthetic:true}]}],market,now).available,0);
 assert.equal(analyzeDs30([company,company],market,now).available,0);
 assert.equal(analyzeDs30([company],market,Date.parse('2027-01-01T00:00:00Z')).membershipValid,false);
});
test('known alias resolves without duplicating constituent rows',()=>{
 const r=analyzeDs30([{...company,tradingCode:'LHB'}],market,now);
 assert.equal(r.rows.find(x=>x.code==='LHBL')?.actualCode,'LHB');assert.equal(r.matched,1);
});

test('current BSCPLC code and legacy BSCCL alias each map to a single constituent',()=>{
 for(const tradingCode of ['BSCPLC','BSCCL']){
 const r=analyzeDs30([{...company,tradingCode}],market,now);
 assert.equal(r.rows.find(x=>x.code==='BSCPLC')?.actualCode,tradingCode);
 assert.equal(r.matched,1);assert.equal(r.available,1);
 }
});
test('LankaBangla record-date suspension does not fabricate pressure and expires after that session',()=>{
 const c={...company,tradingCode:'LANKABAFIN'};
 const r=analyzeDs30([c],market,now).rows.find(x=>x.code==='LANKABAFIN')!;
 assert.equal(r.one,null);assert.match(r.unavailableReason||'',/Record-date suspension/);
 const date='2026-12-10';const later=analyzeDs30([{...c,ohlcvHistory:[{...bar,date}]}],{...market,marketDate:date},Date.parse('2026-12-10T12:00:00Z')).rows.find(x=>x.code==='LANKABAFIN')!;
 assert.ok(later.one);assert.equal(later.unavailableReason,null);
});
