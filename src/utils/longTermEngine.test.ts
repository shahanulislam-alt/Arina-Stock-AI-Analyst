import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeStockLongTerm,generateLongTermInvestmentCandidates} from './longTermEngine.js';
import {buildSeedDatabase} from '../data/dseSeedData.js';
import type {DseCompanyData} from '../types/dse.js';

// Synthetic fixture only: the source tag exercises the valuation gate, not real issuer verification.
function fixture():DseCompanyData {
 const c=buildSeedDatabase('SEED_BENCHMARK')[0];
 return {...c,category:'A',technicals:{...c.technicals,currentPrice:100},fundamentals:{...c.fundamentals,dataSource:'VERIFIED_ISSUER_FILINGS',pe:10,eps:10,epsGrowthYoY:20,nav:120,roe:20,debtToEquity:0.3,dividendYield:5,nocfps:12}};
}
test('unverified seed and legacy data cannot produce either long-term valuation',()=>{
 const companies=buildSeedDatabase('SEED_BENCHMARK');
 assert.ok(companies.length>0);
 for(const horizon of ['3M','6M'] as const){
   assert.deepEqual(generateLongTermInvestmentCandidates(companies,horizon,5),[]);
   assert.equal(analyzeStockLongTerm({...fixture(),fundamentals:{...fixture().fundamentals,dataSource:'UNVERIFIED LEGACY ESTIMATES'}},horizon),null);
 }
});
test('category Z excluded even with verified-source tag',()=>{
 const c={...fixture(),category:'Z' as const};
 for(const h of ['3M','6M'] as const)assert.equal(analyzeStockLongTerm(c,h),null);
});
test('3M model still calculates on a controlled eligible test fixture',()=>{
 const c=fixture(),res=analyzeStockLongTerm(c,'3M');
 assert.ok(res,'eligible fixture must generate a model result');
 assert.equal(res.horizon,'3M');
 assert.equal(res.milestones.length,3);
 assert.ok(res.projectedTargetMin>res.currentPrice);
 assert.ok(res.invalidationStopLoss<res.currentPrice);
 assert.ok(res.safetyMarginPct>0);
 const ranked=generateLongTermInvestmentCandidates([c],'3M',5);
 assert.equal(ranked.length,1);
});
