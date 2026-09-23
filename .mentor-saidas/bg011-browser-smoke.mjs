import puppeteer from 'puppeteer';
import { writeFileSync } from 'node:fs';
const browser = await puppeteer.launch({headless:true});
const report = {at:new Date().toISOString(),kind:'Chromium local, rede simulada; nao comprova disponibilidade Overpass',browser:await browser.version()};
try {
 const page = await browser.newPage();
 let calls=0;
 await page.setRequestInterception(true);
 page.on('request', async req=>{
  if(req.url().includes('overpass-api.de/api/interpreter')){
   calls++;
   await req.respond({status:calls===1?503:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify({elements:[{type:'way',nodes:[1,2,3],geometry:[{lat:-22.984,lon:-43.204},{lat:-22.984,lon:-43.203},{lat:-22.983,lon:-43.203}],tags:{highway:'residential'}}]})});
  } else await req.continue();
 });
 await page.goto('http://127.0.0.1:5173/',{waitUntil:'networkidle0'});
 report.recovery=await page.evaluate(async()=>{
  const cache=await import('/src/services/graphCache.ts');
  const paths=await import('/src/utils/routing/routePath.ts');
  const diagnostics=await import('/src/services/graphDiagnostics.ts');
  const bbox={south:-22.985,west:-43.205,north:-22.982,east:-43.202};
  const result=await cache.loadRoadGraph(bbox,{sleep:async()=>{}});
  window.smoke={cache,paths,diagnostics,bbox};
  return {nodes:result.graph?.coords.size,attempts:result.diagnostics?.attempts.map(a=>({category:a.category,httpStatus:a.httpStatus})),history:diagnostics.readGraphSamples()};
 });
 await page.setOfflineMode(true);
 report.offline=await page.evaluate(async()=>{
  const {cache,paths,diagnostics,bbox}=window.smoke;
  const result=await cache.loadRoadGraph(bbox);
  const path=paths.vehicleRoutePath(result.graph,{lat:-22.984,lng:-43.204},[{lat:-22.983,lng:-43.203}]);
  return {nodes:result.graph?.coords.size,pathPoints:path.path.length,distance:path.distanceMeters,source:diagnostics.readGraphSamples()[0].source};
 });
 report.requests=calls;
 report.passed=report.recovery.nodes===3 && report.recovery.attempts[0].httpStatus===503 && report.recovery.attempts[1].category==='ok' && report.offline.source==='cache' && report.offline.pathPoints>=3 && calls===2;
 console.log(JSON.stringify(report));
 if(!report.passed) process.exitCode=1;
} finally {
 writeFileSync('.mentor-saidas/bg011-browser-smoke.json',JSON.stringify(report,null,2));
 await browser.close();
}
