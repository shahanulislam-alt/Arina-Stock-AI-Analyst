import test from 'node:test';
import assert from 'node:assert/strict';
import type {DseCompanyData,OHLCV} from '../types/dse.js';
import {compareMasterStrategies,researchTargets,researchOutcome,validResearchBar,strategySetup,STRATEGIES} from './masterStrategyResearch.js';
const base:OHLCV={date:'2026-12-06',open:99,high:105,low:98,close:102,volume:10000};
function dates(n:number){const result:string[]=[];let d=new Date('2026-01-01T00:00:00Z');while(result.length<n){if(d.getUTCDay()<=4)result.push(d.toISOString().slice(0,10));d=new Date(d.getTime()+86400000);}return result;}
const future=()=>dates(10).map(date=>({...base,date}));
test('cost-adjusted targets include both fees and both slippage legs',()=>{
 const t=researchTargets(100,.4,.2);
 assert.ok(t.t10>111&&t.t15>116);
 const bars=future();bars[0].high=t.t15+1;
 const out=researchOutcome({entry:100,stop:97,...t},bars,.4,.2);
 assert.equal(out?.a.kind,'TARGET');assert.equal(out?.b.kind,'TARGET');
 assert.ok(out!.net10>=10&&out!.net15>=15);
});
test('gap entries skipped and ambiguous bars stop before target',()=>{
 const t=researchTargets(100,.4,.2),s={entry:100,stop:97,...t};
 const a=future();a[0].open=101;assert.equal(researchOutcome(s,a,.4,.2),null);
 const b=future();b[0].high=t.t15+1;b[0].low=96;
 const out=researchOutcome(s,b,.4,.2);
 assert.equal(out?.a.kind,'STOP');assert.ok(out!.net10 < -3);
});
test('reject weekend, impossible date and synthetic bars',()=>{
 assert.equal(validResearchBar(base),true);
 for(const x of [{...base,date:'2026-12-04'},{...base,date:'2026-02-30'},{...base,synthetic:true},{...base,low:106}])assert.equal(validResearchBar(x),false);
});
test('no invented fills on flat data, invalid fees or benchmark sources',()=>{
 const history=dates(90).map(date=>({...base,date,open:100,high:101,low:99,close:100,volume:20000}));
 const c={tradingCode:'X',category:'A',dataSource:'END_OF_DAY',ohlcvHistory:history} as DseCompanyData;
 const now=Date.parse('2026-12-10T00:00:00Z');
 const a=compareMasterStrategies([c,c],.4,.2,now);
 assert.equal(a.symbols,1);assert.equal(a.rows.length,3);
 for(const r of a.rows){assert.equal(r.earlier.fills,0);assert.equal(r.recent.fills,0);}
 assert.equal(compareMasterStrategies([{...c,dataSource:'SEED_BENCHMARK'}],.4,.2,now).symbols,0);
 assert.equal(compareMasterStrategies([c],-1,.2,now).symbols,0);
 for(const s of STRATEGIES)assert.equal(strategySetup(history.slice(0,59),s),null);
});
