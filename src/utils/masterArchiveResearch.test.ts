import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {setRealHistory,setBundledUniverseCsv,loadAllDseUniverse} from '../data/dseMasterLoader.js';
import {compareMasterStrategies} from './masterStrategyResearch.js';
test('exploratory strategy research on bundled archive; never a profitability certification',()=>{
 const archive=JSON.parse(fs.readFileSync('public/data/dse-history.json','utf8'));
 assert.ok(archive.asOf&&Object.keys(archive.history).length>0);
 setRealHistory(archive);
 setBundledUniverseCsv(fs.readFileSync('public/assets/aistudio/AmarStock-DataDownload-20261030_acb2c8eb.csv','utf8'),'2026-10-30');
 const companies=loadAllDseUniverse();
 assert.ok(companies.length>0);
 const now=Date.parse(archive.asOf+'T12:00:00Z')+86400000;
 const result=compareMasterStrategies(companies,.4,.2,now);
 assert.ok(result.symbols>0);
 for(const row of result.rows)for(const stat of [row.earlier,row.recent]){
  assert.equal(stat.fills+stat.unfilled,stat.signals);
  assert.ok(stat.hits10<=stat.fills&&stat.hits15<=stat.fills);
  assert.ok(Number.isFinite(stat.sum10)&&Number.isFinite(stat.sum15));
 }
 console.log('MASTER_ARCHIVE_RESEARCH '+JSON.stringify({archiveAsOf:archive.asOf,...result}));
});
