import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMarketOverview, buildSeedDatabase } from './dseSeedData.js';
import type { DseCompanyData } from '../types/dse.js';
import type { OfficialMarketSummary } from '../server/dseLiveFeed.js';
test('quote-only real volume contributes to market overview, not benchmark padding',()=>{
 const date='2026-12-13';
 const base={...buildSeedDatabase()[0],tradingCode:'GP',sector:'Telecommunication',dataSource:'LIVE_DSE',technicals:{currentPrice:100,changePercent:1},score:{signal:'NEUTRAL'},trades:10,ohlcvHistory:[{date,open:100,high:100,low:100,close:100,volume:1000,turnover:.1,synthetic:true,quoteOnly:true}]} as DseCompanyData;
 const official={marketDate:date,totalsSource:'UNAVAILABLE',totalTrades:null,totalVolumeShares:null,totalValueMn:null,advancing:null,declining:null,unchanged:null,dsex:null,ds30:null,dses:null,indicesSource:'UNAVAILABLE',indicesAsOf:null,marketCapMn:null} as OfficialMarketSummary;
 const result=buildMarketOverview([base],official);
 assert.equal(result.totalVolumeShares,1000);
 assert.equal(result.advancing,1);
 assert.equal(buildMarketOverview([{...base,dataSource:'SEED_BENCHMARK'}],official).totalVolumeShares,0);
});
