import test from 'node:test';
import assert from 'node:assert/strict';
import {runHistoricalBacktest,singleSlotDrawdown} from './backtest.js';
import type {DseCompanyData,OHLCV} from '../types/dse.js';

test('single-slot realized drawdown is chronological, order invariant and excludes overlap',()=>{
 const t=[
  {tradingCode:'B',entryDate:'2026-01-04',exitDate:'2026-01-07',netReturnPct:-30},
  {tradingCode:'A',entryDate:'2026-01-01',exitDate:'2026-01-05',netReturnPct:10},
  {tradingCode:'C',entryDate:'2026-01-06',exitDate:'2026-01-08',netReturnPct:-10},
 ];
 const a=singleSlotDrawdown(t);
 assert.equal(a.drawdownSampleTrades,2);
 assert.ok(Math.abs(a.maxDrawdownPct-10)<1e-8);
 assert.deepEqual(a,singleSlotDrawdown([...t].reverse()));
});
test('empty history, synthetic and unknown-source series cannot invent trades',()=>{
 const history:OHLCV[]=Array.from({length:90},(_,i)=>({date:new Date(Date.UTC(2025,0,1+i)).toISOString().slice(0,10),open:100+i,high:102+i,low:99+i,close:101+i,volume:10000,synthetic:true}));
 const c={tradingCode:'TEST',dataSource:'END_OF_DAY',ohlcvHistory:history} as DseCompanyData;
 assert.equal(runHistoricalBacktest([c]).totalTrades,0);
 assert.equal(runHistoricalBacktest([{...c,dataSource:'SEED_BENCHMARK',ohlcvHistory:history.map(b=>({...b,synthetic:false}))}]).totalTrades,0);
 assert.equal(runHistoricalBacktest([]).drawdownSampleTrades,0);
});