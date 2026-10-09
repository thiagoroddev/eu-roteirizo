import { readFileSync, writeFileSync } from 'node:fs';
import * as XLSX from '/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu/node_modules/xlsx/xlsx.js';
import { parseRawSpreadsheet } from '/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu/__utilidades-back-office__/routing-lab/browser/scenarioImport.ts';
const base=readFileSync('/tmp/lab-evidence-path.txt','utf8').trim();
const source=JSON.parse(readFileSync(`${base}/scenario-multi-package.json`,'utf8'));
const bytes=new Uint8Array(readFileSync(`${base}/multi-package.xlsx`));
const book=XLSX.read(bytes,{type:'array'});
const rows:any[]=XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]]);
const exported=parseRawSpreadsheet(bytes,'multi-package.xlsx').scenario;
const expectedTracking=source.deliveries.flatMap((d:any)=>d.packages.map((p:any)=>p.trackingNumber)).sort();
const actualTracking=exported.deliveries.flatMap(d=>d.packages.map(p=>p.trackingNumber)).sort();
// Control: each package gets a row; repeated addresses keep the same Stop and coordinate.
const controlRows=source.deliveries.flatMap((delivery:any,i:number)=>delivery.packages.map((pkg:any)=>({...rows[i],Sequence:0,'SPX TN':pkg.trackingNumber,'Destination Address':pkg.addressRaw})));
controlRows.forEach((row:any,i:number)=>row.Sequence=i+1);
const controlBook=XLSX.utils.book_new();XLSX.utils.book_append_sheet(controlBook,XLSX.utils.json_to_sheet(controlRows),'Sheet1');
const controlBytes=new Uint8Array(XLSX.write(controlBook,{type:'array',bookType:'xlsx'}));
const control=parseRawSpreadsheet(controlBytes,'control-multi-package.xlsx').scenario;
const controlTracking=control.deliveries.flatMap(d=>d.packages.map(p=>p.trackingNumber)).sort();
const checks=[
 {name:'export-import/preserve-address-point-count',expected:3,actual:exported.deliveries.length,pass:exported.deliveries.length===3},
 {name:'export-import/preserve-package-identities',expected:expectedTracking,actual:actualTracking,pass:JSON.stringify(expectedTracking)===JSON.stringify(actualTracking)},
 {name:'control/import-groups-same-address-as-one-point',expected:3,actual:control.deliveries.length,pass:control.deliveries.length===3},
 {name:'control/import-preserves-five-package-identities',expected:expectedTracking,actual:controlTracking,pass:JSON.stringify(expectedTracking)===JSON.stringify(controlTracking)}];
const result={source:{pointCount:source.deliveries.length,packageCount:expectedTracking.length,tracking:expectedTracking},exported:{rowCount:rows.length,pointCount:exported.deliveries.length,packageCount:actualTracking.length,tracking:actualTracking,missing:expectedTracking.filter((id:string)=>!actualTracking.includes(id)),rows},control:{rowCount:controlRows.length,pointCount:control.deliveries.length,packageCount:controlTracking.length,tracking:controlTracking,rows:controlRows},checks};
writeFileSync('/tmp/lab-package-roundtrip-results.json',JSON.stringify(result,null,2));
writeFileSync('/tmp/lab-control-multi-package.xlsx',controlBytes);
console.log(JSON.stringify(result));
