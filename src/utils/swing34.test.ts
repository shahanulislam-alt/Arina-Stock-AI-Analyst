import test from 'node:test';
import assert from 'node:assert/strict';
import {session,setup,replay} from './swing34.js';
const bars=Array.from({length:100},(_,i)=>({open:100,high:101,low:99,close:100,volume:50000,date:new Date(Date.UTC(2026,0,1+i)).toISOString().slice(0,10)}));
test('rejects incomplete, generated, malformed and duplicate bars',()=>{
 for(const b of [{synthetic:true},{volume:0},{low:101},{date:bars[98].date}]){
 assert.equal(setup([...bars.slice(0,99),{...bars[99],...b}],0,true),null);
 }
 assert.equal(setup(bars.slice(1),0,true),null);
});
test('costs reduce reward and flat prices never trigger',()=>{
 assert.equal(setup(bars,0,true)?.rr,2.5);
 assert.ok(setup(bars,.004,true)!.rr<2);
 assert.equal(setup(bars,0,true)?.qualified,false);
 assert.deepEqual(replay(bars,0),[]);
});
test('requires current completed Dhaka session',()=>{
 const m:any={dataSource:'LIVE_DSE',freshnessStatus:'END_OF_DAY',marketDate:'2026-12-24'};
 const time=Date.parse('2026-12-24T10:00Z');
 assert.equal(session(m,time),m.marketDate);
 assert.equal(session(m,time-7200000),'');
 assert.equal(session({...m,feedError:'offline'},time),'');
 assert.equal(session(m,time+3*86400000),'');
});
test('breakout needs supportive market and replay charges gap loss',()=>{
 const sample=bars.map((b,i)=>{
 const close=i===99?101.2:i===98?100.5:i===97?99.7:i===96?99:100+Math.sin(i*2)*.55;
 return {...b,open:close,close,high:close+.1,low:close-.5,volume:i===99?110000:50000};
 });
 const s=setup(sample,0,true)!;
 assert.ok(s.qualified,JSON.stringify(s));
 assert.equal(setup(sample,0,false)?.qualified,false);
 const future=Array.from({length:4},(_,i)=>({...sample[99],date:'2026-05-0'+(i+1),...(i===1?{open:96,low:95,high:110}:{})}));
 assert.ok(replay([...sample,...future],0)[0]<-5);
});

import {watchFeed} from './swing34.js';
test('open market shows observed quotes even when confirmation is blocked',()=>{
 const now=Date.parse('2026-12-24T07:30:00Z');
 const q={code:'TEST',ltp:102,ycp:100,volume:50000,high:103,low:99,turnoverMn:5};
 const x={marketPhase:'open',fetchedAtIso:new Date(now).toISOString(),summary:{marketDate:'2026-12-24',dsex:{changePct:-.2}},quotes:[q,{...q,code:'DOWN',ltp:98},{...q,ycp:0}]};
 const view=watchFeed(x,now)!;
 assert.equal(view.rows.length,2);
 assert.equal(view.leaders,1);
 assert.equal(view.rows[0].code,'TEST');
 assert.equal(watchFeed(x,now+301000),null);
 assert.equal(watchFeed({...x,marketPhase:'closed'},now)?.open,false);
 assert.equal(session({marketStatus:'OPEN',freshnessStatus:'LIVE'} as any,now),'');
});

import {momentumScan} from './swing34.js';
test('live momentum retains flagged turns without fees and ignores duplicate current archive bar',()=>{
 const csv='TEST'+','.repeat(12)+'A';
 const history=bars.map((b,i)=>{
   const close=i===99?101.2:i===98?100.5:i===97?99.7:i===96?99:100+Math.sin(i*2)*.55;
   return [b.date,close,close+.1,close-.5,close,50000] as [string,number,number,number,number,number];
 });
 const date=bars[99].date, fetchedAtIso=date+'T06:00:00Z',now=Date.parse(fetchedAtIso);
 const archive={asOf:date,history:{TEST:history}};
 const q={code:'TEST',ltp:101.2,open:101.2,low:100.7,high:101.3,ycp:100.5,volume:110000,turnoverMn:11};
 const feed={marketPhase:'open',summary:{marketDate:date},fetchedAtIso,quotes:[q]};
 assert.equal(momentumScan(feed,now,archive,csv)?.clear,1);
 q.volume=1000;
 assert.ok(momentumScan(feed,now,archive,csv)?.rows[0].flags.includes('Thin turnover'));
 assert.equal(momentumScan(feed,now+301000,archive,csv),null);
 q.ycp=90;
 assert.equal(momentumScan(feed,now,archive,csv)?.evaluated,0);
});
