import { mkdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import * as XLSX from '/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu/node_modules/xlsx/xlsx.js';
import { createSyntheticScenario } from '/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu/__utilidades-back-office__/routing-lab/node/corpusAdapter.ts';
import { runLabCli, parseCliArgs } from '/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu/__utilidades-back-office__/routing-lab/node/run.ts';
import { createIndividualScenario } from '/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu/__utilidades-back-office__/routing-lab/core/scenario.ts';
import { LabRegistry } from '/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu/__utilidades-back-office__/routing-lab/core/registry.ts';
import { cloneRecipe } from '/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu/__utilidades-back-office__/routing-lab/core/recipe.ts';
import { executeLabRun } from '/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu/__utilidades-back-office__/routing-lab/core/runner.ts';
import { PRESET_MODELED_TIME } from '/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu/__utilidades-back-office__/routing-lab/formulas/presets.ts';
import { LocalRoadProvider } from '/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu/__utilidades-back-office__/routing-lab/providers/localRoadProvider.ts';
import { LocalWalkingProvider } from '/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu/__utilidades-back-office__/routing-lab/providers/localWalkingProvider.ts';
import { TimeAwareRoadProvider } from '/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu/__utilidades-back-office__/routing-lab/providers/timeAwareRoadProvider.ts';
import { buildDirectedDistanceMatrix } from '/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu/__utilidades-back-office__/routing-lab/providers/matrix.ts';
import { exportScenarioToRawSpreadsheet } from '/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu/__utilidades-back-office__/routing-lab/browser/exportSpreadsheet.ts';
import { blockGraph, at } from '/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu/__utilidades-back-office__/routing-lab/core/__fixtures__/blockGraph.ts';

const out='/tmp/lab-scientific-evidence'; mkdirSync(out,{recursive:true});
const startedAt=new Date().toISOString();
const checks:any[]=[]; const runs:any[]=[]; const events:any[]=[];
const save=(name:string,value:unknown)=>writeFileSync(`${out}/${name}.json`,JSON.stringify(value,(_k,v)=>typeof v==='number'&&!Number.isFinite(v)?{nonFinite:String(v)}:v,2));
const check=(name:string,actual:unknown,expected:unknown)=>checks.push({name,actual,expected,pass:JSON.stringify(actual)===JSON.stringify(expected)});
const registry=new LabRegistry();
const recipes=registry.listRecipes().map(r=>r.id.startsWith('ortools-')?cloneRecipe(r,r.id,{parameters:{...r.parameters,timeLimitSec:1,localSearchMetaheuristic:'GREEDY_DESCENT'}}):r);
const makeScenario=(name:string,xs:number[],endKind='free',multi=false)=>{
 const source=createSyntheticScenario(xs.length,{id:name,title:name});
 return createIndividualScenario({id:name,title:name,importedAt:'2026-10-09T00:00:00.000Z',importOrigin:'synthetic',
   deliveries:source.deliveries.map((d,i)=>({pointId:d.pointId,coordinate:at(xs[i],0),packages:Array.from({length:multi&&i===0?3:1},(_,j)=>({id:`fake-${name}-${i}-${j}`,trackingNumber:`TEST-${i}-${j}`,deliveryUnitKey:`unit-${i}`,addressRaw:`Rua de Teste, ${xs[i]+1}, Apto ${i+1}`})),importedSequence:i+1})),
   endpoints:{start:{kind:'fixedDelivery',deliveryId:source.deliveries[0].id},end:endKind==='fixedDelivery'?{kind:'fixedDelivery',deliveryId:source.deliveries.at(-1)!.id}:endKind==='returnToOrigin'?{kind:'returnToOrigin'}:{kind:'free'}}});
};
const fixtures=[makeScenario('normal-open',[0,100,200,400]),makeScenario('fixed-end',[0,100,200,400],'fixedDelivery'),makeScenario('closed-return',[0,100,200,400],'returnToOrigin'),makeScenario('multi-package',[0,100,200],'free',true),makeScenario('coincident',[0,0,200])];
for(const s of fixtures) save(`scenario-${s.id}`,s);

// Independent graph oracle: Dijkstra with no heuristic or production search calls.
function shortest(graph:any,start:string,end:string){
 const distances=new Map([...graph.coords.keys()].map(k=>[k,Infinity]));distances.set(start,0);const remaining=new Set(graph.coords.keys());
 while(remaining.size){let u:any;let best=Infinity;for(const k of remaining){const d=distances.get(k)!;if(d<best){u=k;best=d;}}if(u===undefined)break;remaining.delete(u);if(u===end)return best;
  for(const e of graph.adj.get(u)||[])if(best+e.weight<distances.get(e.to)! )distances.set(e.to,best+e.weight);
 }return distances.get(end)!;
}
// Independent permutation oracle for sequencing on the actual submitted matrix.
function exactVehicle(s:any,provider:any){
 const ids=s.deliveries.map((d:any)=>d.id);const coord=new Map(s.deliveries.map((d:any)=>[d.id,d.roadProjection.position]));
 const from=s.endpoints.start.deliveryId;const end=s.endpoints.end.kind==='fixedDelivery'?s.endpoints.end.deliveryId:null;let best=Infinity;let bestOrder:string[]=[];
 const middle=ids.filter((id:string)=>id!==from&&id!==end);
 function visit(order:string[],left:string[]){if(!left.length){const full=[from,...order,...(end?[end]:[])];let cost=0;for(let i=1;i<full.length;i++)cost+=provider.findRoute(coord.get(full[i-1]),coord.get(full[i])).durationSeconds;
  if(s.endpoints.end.kind==='returnToOrigin')cost+=provider.findRoute(coord.get(full.at(-1)),coord.get(from)).durationSeconds;
  if(cost<best){best=cost;bestOrder=full;}return;}
  for(const id of left)visit([...order,id],left.filter(v=>v!==id));
 } visit([],middle);return {cost:best,order:bestOrder};
}
const graph=blockGraph();
for(const engine of ['local','local-time']){
 for(const s of fixtures){
  const road=engine==='local'?new LocalRoadProvider(graph,{fallbackOnUnreachable:false}):new TimeAwareRoadProvider(graph,{fallbackOnUnreachable:false,signals:new Set()});
  if(engine==='local-time')road.preparar(s.deliveries.map(d=>d.coordinate));
  const points=s.deliveries.map(d=>({id:d.id,coordinate:d.coordinate}));const matrix=buildDirectedDistanceMatrix(points,road);
  const entries=[...matrix.getAllEntries().values()];save(`matrix-${engine}-${s.id}`,entries);
  const oracle=exactVehicle(s,road);
  const runId=`probe-${engine}-${s.id}`;
  const manifest=await executeLabRun({runId,scenario:s,roadProvider:road,walkingProvider:new LocalWalkingProvider(graph,{fallbackOnUnreachable:false}),roadGraphFingerprint:`fixture-block-${engine}`,recipes,formula:PRESET_MODELED_TIME,seed:42,
    onAttemptProgress:p=>{const e={at:new Date().toISOString(),kind:'attempt-start',runId,...p};events.push(e);console.log(JSON.stringify(e));},
    onAttemptComplete:a=>{const e={at:new Date().toISOString(),kind:'attempt-complete',runId,recipeId:a.recipeId,status:a.status,validity:a.validity,eligible:a.eligibility?.isEligible};events.push(e);console.log(JSON.stringify(e));}});
  save(runId,manifest);
  for(const a of manifest.attempts){
   const grouped=a.executionMode==='grouped';const ids=grouped?a.routeSequence?.flatMap(id=>a.stops?.find(st=>st.id===id)?.deliveryIds||[]):a.routeSequence;
   check(`${runId}/${a.recipeId}/coverage`,[...(ids||[])].sort(),s.deliveries.map(d=>d.id).sort());
   if(a.metrics){check(`${runId}/${a.recipeId}/packageCount`,a.metrics.packageCount,s.deliveries.reduce((n,d)=>n+d.packages.length,0));
    const sum=a.metrics.vehicleTravelSeconds+a.metrics.walkingSeconds+a.metrics.serviceSeconds+a.metrics.stopOverheadSeconds+a.metrics.waitSeconds;
    check(`${runId}/${a.recipeId}/totalConservation`,Math.abs(sum-a.metrics.totalModeledTimeSeconds)<1e-8,true);}
   if(!grouped&&a.validity==='valid'&&a.metrics){check(`${runId}/${a.recipeId}/oracleLowerBound`,a.metrics.vehicleTravelSeconds+1e-8>=oracle.cost,true);}
  }
  runs.push({runId,engine,scenario:s.id,oracle,attempts:manifest.attempts.map(a=>({recipeId:a.recipeId,status:a.status,validity:a.validity,errors:a.validityErrors,error:a.error,vehicleSeconds:a.metrics?.vehicleTravelSeconds,optimalityGapSeconds:a.executionMode==='individual'&&a.metrics&&a.validity==='valid'?a.metrics.vehicleTravelSeconds-oracle.cost:null}))});
 }
}
const local=new LocalRoadProvider(graph,{fallbackOnUnreachable:false});
for(const x of [0,100,200,400,800])for(const y of [0,100,200,400,800]){
 const actual=local.findRoute(at(x,0),at(y,0));const expected=shortest(graph,`R${x}`,`R${y}`);
 check(`graph-oracle/${x}->${y}`,Math.abs(actual.distanceMeters-expected)<0.02,true);
}
const directed=blockGraph();for(const [u,edges] of directed.adj)directed.adj.set(u,edges.filter(e=>String(e.to)>String(u)&&!String(e.to).startsWith('S')));
const oneWay=new LocalRoadProvider(directed,{fallbackOnUnreachable:false});
const backward=oneWay.findRoute(at(200,0),at(100,0));check('one-way/reverse-unavailable',backward.isConnected,false);
const multi=fixtures.find(s=>s.id==='multi-package')!;const bytes=exportScenarioToRawSpreadsheet(multi);writeFileSync(`${out}/multi-package.xlsx`,bytes);
const wb=XLSX.read(bytes,{type:'array'});const rows=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);
check('xlsx-roundtrip/package-conservation',rows.length,multi.deliveries.reduce((n,d)=>n+d.packages.length,0));
const cli=await runLabCli({runId:'probe-cli-normal',scenario:fixtures[0],roadGraph:graph,recipeIds:recipes.filter(r=>!r.id.startsWith('ortools')).map(r=>r.id),outputDir:`${out}/cli-normal`,seed:42});
const core=JSON.parse(requireRead(`${out}/probe-local-normal-open.json`));
function requireRead(path:string){return (awaitRead as any)(path,'utf8');}
import { readFileSync as awaitRead } from 'node:fs';
for(const a of cli.attempts){const b=core.attempts.find((b:any)=>b.recipeId===a.recipeId);if(b)check(`cli-core-parity/${a.recipeId}`,{sequence:a.routeSequence,metrics:a.metrics},{sequence:b.routeSequence,metrics:b.metrics});}
check('cli/configuration-options-recipes',Object.hasOwn(parseCliArgs(['--recipes','nearest-neighbor-road-v1']),'recipeIds'),true);
save('events',events);save('runs',runs);save('checks',checks);
const results={startedAt,completedAt:new Date().toISOString(),sourceSha:'63fcf58',recipes:recipes.map(r=>r.id),runCount:runs.length+1,attemptCount:runs.reduce((n,r)=>n+r.attempts.length,0)+cli.attempts.length,checkCount:checks.length,passed:checks.filter(c=>c.pass).length,failed:checks.filter(c=>!c.pass),hashes:Object.fromEntries(fixtures.map(s=>[s.id,createHash('sha256').update(JSON.stringify(s)).digest('hex')]))};
save('results',results);console.log('RESULTS',JSON.stringify(results));
