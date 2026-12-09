import type {DseCompanyData,MarketOverviewData,OHLCV} from '../types/dse.js';
import {completedBars} from './masterBullishScanner.js';
import {calculateRSI,calculateCMF} from './indicators.js';
import {computeMacd} from './macdSignals.js';

// DSE Monthly Review July 2026, printed page 17: Performance of DS30, July 2026.
// Effective July 19, 2026. Review on next rebalancing; never substitute highest-volume stocks.
export const DS30_SOURCE='https://dse-web-storage.s3.ap-southeast-1.amazonaws.com/pdf/legacy/assets/pdf/Monthly%20Review_July_2026.pdf#page=18';
export const DS30_EFFECTIVE='2026-07-19';
export const DS30_REVIEW_BY='2027-01-01';
export const DS30_MEMBERS=[
 'BSC','BSRMLTD','BSCPLC','BEACONPHAR','BXPHARMA','BRACBANK','BATBC','BSRMSTEEL','DELTALIFE','EBL',
 'FINEFOODS','GP','IDLC','JAMUNAOIL','LHBL','LANKABAFIN','MPETROLEUM','MJLBD','OLYMPIC','PADMAOIL',
 'POWERGRID','PRIMEBANK','PUBALIBANK','RENATA','ROBI','SQURPHARMA','LOVELLO','ACMELAB','CITYBANK','WALTONHIL'
] as const;
const aliases:Record<string,string>={LHBL:'LHB',EBL:'EASTERNBANK',BSCPLC:'BSCCL'};
export function pressure(bars:OHLCV[]){
 if(!bars.length)return null;
 let volume=0,net=0;
 for(const b of bars){
  if(![b.high,b.low,b.close,b.volume].every(Number.isFinite)||b.low<=0||b.high<b.low||b.close<b.low||b.close>b.high||b.volume<=0)return null;
  // Close-location volume proxy, NOT executed buyer/seller quantities or order book.
  const clv=b.high===b.low?0:(2*b.close-b.high-b.low)/(b.high-b.low);
  volume+=b.volume;net+=clv*b.volume;
 }
 return {volume,net,pct:100*net/volume,buyEstimate:(volume+net)/2,sellEstimate:(volume-net)/2};
}
export function analyzeDs30(companies:DseCompanyData[],market:MarketOverviewData,now=Date.now()){
 const today=new Date(now+6*3600000).toISOString().slice(0,10);
 const membershipValid=today>=DS30_EFFECTIVE&&today<DS30_REVIEW_BY;
 const rows=DS30_MEMBERS.map(code=>{
  const matches=companies.filter(c=>c.tradingCode===code);
  const alternate=companies.filter(c=>c.tradingCode===aliases[code]);
  const c=matches.length===1?matches[0]:matches.length===0&&alternate.length===1?alternate[0]:undefined;
  const bars=c&&membershipValid?completedBars(c,market,now):[];
  // Use completed sessions only; avoid silently labeling an older stock observation as the market date.
  const last=bars[bars.length-1];
  const ready=Boolean(last&&market.freshnessStatus==='END_OF_DAY'&&last.date===market.marketDate);
  const one=ready?pressure(bars.slice(-1)):null;
  const five=ready&&bars.length>=5?pressure(bars.slice(-5)):null;
  const ten=ready&&bars.length>=10?pressure(bars.slice(-10)):null;
  const closes=bars.map(b=>b.close);
  const rsi=ready&&bars.length>=15?calculateRSI(closes)[bars.length-1]??null:null;
  const cmf=ready&&bars.length>=20?calculateCMF(bars)[bars.length-1]??null:null;
  const m=ready&&bars.length>=35?computeMacd(closes):null;
  const h=m?.hist[bars.length-1],prev=m?.hist[bars.length-2];
  const macd=typeof h==='number'&&typeof prev==='number'&&Number.isFinite(h)&&Number.isFinite(prev)?h>prev?'Rising':h<prev?'Falling':'Flat':'N/A';
  const prior=bars.slice(-21,-1),avg=prior.length===20?prior.reduce((s,b)=>s+b.volume,0)/20:0;
  const rvol=one&&avg>0?one.volume/avg:null;
  // DSE record-date notice, 9 Dec 2026 only; never carry this status to another session.
  const recordDateSuspended=code==='LANKABAFIN'&&market.marketDate==='2026-12-09';
  const unavailableReason=!membershipValid?'Roster requires review':recordDateSuspended?'Record-date suspension (9 Dec 2026)':!c?'Symbol not found or ambiguous':market.freshnessStatus!=='END_OF_DAY'?'Completed EOD feed required':!ready?'Missing valid candle for market session':!one?'Invalid or zero-volume candle':null;
  const status=!one?'Unavailable':one.pct>=20?'Positive pressure':one.pct<=-20?'Negative pressure':'Balanced';
  return {code,actualCode:c?.tradingCode??null,name:c?.companyName??code,sector:c?.sector??null,date:ready?last.date:null,close:ready?last.close:null,one,five,ten,rsi,cmf,macd,rvol,status,unavailableReason};
 });
 return {rows,membershipValid,matched:rows.filter(r=>r.actualCode).length,available:rows.filter(r=>r.one).length,positive:rows.filter(r=>r.status==='Positive pressure').length,negative:rows.filter(r=>r.status==='Negative pressure').length,balanced:rows.filter(r=>r.status==='Balanced').length};
}
