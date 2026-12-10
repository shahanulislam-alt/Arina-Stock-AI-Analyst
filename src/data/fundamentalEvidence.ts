// Only source-backed reported fields. This registry is deliberately separate from legacy estimates.
export type FundamentalEvidence = {symbol:string;periodEnd:string;basis:'ANNUAL';sourceUrl:string;sourceLabel:string;eps:number;priorEps:number;nav:number;nocfps:number;revenueMn:number;profitMn:number;roe:number;debtEquity:number};
export const fundamentalEvidence:readonly FundamentalEvidence[]=[
 {symbol:'GP',periodEnd:'2025-12-31',basis:'ANNUAL',sourceUrl:'https://cdn01da.grameenphone.com/sites/default/files/2026-03/Directors%E2%80%99%20Report_2.pdf#page=23',sourceLabel:'Grameenphone Annual Report 2025, printed p. 98, reported numbers',eps:21.90,priorEps:26.89,nav:41.49,nocfps:45.60,revenueMn:158057,profitMn:29577,roe:49,debtEquity:1.21}
];
export function findAnnualEvidence(symbol:string){
 return fundamentalEvidence.find(x=>x.symbol===symbol.toUpperCase())??null;
}
