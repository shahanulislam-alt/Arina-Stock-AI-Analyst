import {readFileSync,writeFileSync} from 'node:fs';
import {setRealHistory,parseAmarStockCsvUniverse} from '../src/data/dseMasterLoader.js';
setRealHistory(JSON.parse(readFileSync('public/data/dse-history.json','utf8')));
const universe=parseAmarStockCsvUniverse(readFileSync('public/assets/aistudio/AmarStock-DataDownload-20261030_acb2c8eb.csv','utf8'),'2026-10-30');
if(universe.length<150)throw Error('Incomplete dashboard history');
writeFileSync('dist/dashboard-base.json',JSON.stringify(universe));
