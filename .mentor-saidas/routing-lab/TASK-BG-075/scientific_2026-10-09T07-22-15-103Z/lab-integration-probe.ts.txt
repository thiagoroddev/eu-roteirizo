import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { LabRegistry } from '/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu/__utilidades-back-office__/routing-lab/core/registry.ts';
import { cloneRecipe } from '/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu/__utilidades-back-office__/routing-lab/core/recipe.ts';
import { executeLabRun } from '/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu/__utilidades-back-office__/routing-lab/core/runner.ts';
import { PRESET_MODELED_TIME } from '/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu/__utilidades-back-office__/routing-lab/formulas/presets.ts';
import { LocalRoadProvider } from '/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu/__utilidades-back-office__/routing-lab/providers/localRoadProvider.ts';
import { LocalWalkingProvider } from '/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu/__utilidades-back-office__/routing-lab/providers/localWalkingProvider.ts';
import { ValhallaClient, ValhallaRoadProvider, ValhallaWalkingProvider } from '/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu/__utilidades-back-office__/routing-lab/providers/valhallaProvider.ts';
import { loadRoadGraphFromJson } from '/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu/__utilidades-back-office__/routing-lab/node/snapshotAdapter.ts';
import { evaluateAttemptEligibility } from '/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu/__utilidades-back-office__/routing-lab/core/eligibility.ts';
import { validateRouteIntegrity } from '/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu/__utilidades-back-office__/routing-lab/core/validation.ts';
import { blockGraph, at } from '/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu/__utilidades-back-office__/routing-lab/core/__fixtures__/blockGraph.ts';
import { haversine } from '/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu/src/utils/routing/geo.ts';
import { aStar } from '/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-ubuntu/src/utils/routing/aStar.ts';

const out='/tmp/lab-scientific-evidence'; mkdirSync(out,{recursive:true});
const save=(name:string,x:any)=>writeFileSync(`${out}/${name}.json`,JSON.stringify(x,(_k,v)=>typeof v==='number'&&!Number.isFinite(v)?{nonFinite:String(v)}:v,2));
const checks:any[]=[];const runs:any[]=[];const exchanges:any[]=[];const events:any[]=[];
const check=(name:string,actual:any,expected:any,classification='invariant')=>checks.push({name,actual,expected,classification,pass:JSON.stringify(actual)===JSON.stringify(expected)});
const recipes=new LabRegistry().listRecipes().map(r=>r.id.startsWith('ortools-')?cloneRecipe(r,r.id,{parameters:{...r.parameters,timeLimitSec:1,localSearchMetaheuristic:'GREEDY_DESCENT'}}):r);
const getScenario=(id:string)=>JSON.parse(readFileSync(`${out}/scenario-${id}.json`,'utf8'));
const fetchRecording:typeof fetch=async(input,init)=>{const at=new Date().toISOString(); const res=await fetch(input,init);exchanges.push({at,url:String(input),request:init?.body?JSON.parse(String(init.body)):null,status:res.status,response:await res.clone().json()});return res;};
const client=new ValhallaClient('http://127.0.0.1:8002',{fetchFn:fetchRecording});
const valhallaStatus=await (await fetchRecording('http://127.0.0.1:8002/status')).json();
const solverStatus=await (await fetch('http://127.0.0.1:5050/health')).json();
for(const id of ['normal-open','fixed-end','closed-return','multi-package','coincident']){
 const scenario=getScenario(id);const road=new ValhallaRoadProvider(client,{autoOptions:{top_speed:50,traffic_signal_penalty:15,maneuver_penalty:5}});const walk=new ValhallaWalkingProvider(client,{walkingSpeedMps:1});
 const points=scenario.deliveries.map((d:any)=>d.coordinate);await road.preparar(points);await walk.preparar(points);
 const runId=`probe-valhalla-${id}`;
 const manifest=await executeLabRun({runId,scenario,roadProvider:road,walkingProvider:walk,roadGraphFingerprint:`valhalla:${JSON.stringify(valhallaStatus)}`,recipes,formula:PRESET_MODELED_TIME,seed:42,assumptions:{routingEngine:'valhalla'},captureDecisionTrace:true,
 onAttemptProgress:p=>{const event={kind:'attempt-start',at:new Date().toISOString(),runId,...p};events.push(event);console.log(JSON.stringify(event));},onAttemptComplete:a=>{const event={kind:'attempt-complete',at:new Date().toISOString(),runId,recipeId:a.recipeId,status:a.status};events.push(event);console.log(JSON.stringify(event));}});
 save(runId,manifest);runs.push({runId,attempts:manifest.attempts.map(a=>({recipeId:a.recipeId,status:a.status,validity:a.validity,error:a.error,eligibility:a.eligibility}))});
 for(const a of manifest.attempts){const visited=a.executionMode==='grouped'?a.routeSequence?.flatMap(stopId=>a.stops?.find(s=>s.id===stopId)?.deliveryIds||[]):a.routeSequence;
 check(`${runId}/${a.recipeId}/coverage`,[...(visited||[])].sort(),scenario.deliveries.map((d:any)=>d.id).sort());
 if(a.metrics){check(`${runId}/${a.recipeId}/packageCount`,a.metrics.packageCount,scenario.deliveries.reduce((sum:number,d:any)=>sum+d.packages.length,0));const m=a.metrics;
 check(`${runId}/${a.recipeId}/costConservation`,Math.abs(m.totalModeledTimeSeconds-m.vehicleTravelSeconds-m.walkingSeconds-m.serviceSeconds-m.stopOverheadSeconds-m.waitSeconds)<1e-8,true);}}
}
// A disconnected graph must never produce a strict operational winner.
const graph=blockGraph();for(const [node,edges] of graph.adj)graph.adj.set(node,edges.filter(e=>!(node==='R100'&&e.to==='R200')&&!(node==='R200'&&e.to==='R100')));
const disconnected=await executeLabRun({runId:'probe-disconnected',scenario:getScenario('normal-open'),roadProvider:new LocalRoadProvider(graph,{fallbackOnUnreachable:false}),walkingProvider:new LocalWalkingProvider(graph,{fallbackOnUnreachable:false}),roadGraphFingerprint:'fixture-disconnected',recipes,formula:PRESET_MODELED_TIME,seed:42});
save('probe-disconnected',disconnected);check('disconnected/strict-eligible-attempts',disconnected.attempts.filter(a=>a.eligibility?.isEligible).length,0);
runs.push({runId:disconnected.runId,attempts:disconnected.attempts.map(a=>({recipeId:a.recipeId,status:a.status,validity:a.validity,error:a.error,eligibility:a.eligibility}))});
// Graph round trip must preserve an explicitly forbidden turn.
const coords=new Map([['A',at(0,0)],['B',at(100,0)],['C',at(200,0)],['D',at(100,100)]]);
const edge=(a:string,b:string,wayId:number)=>({to:b,weight:haversine(coords.get(a)!,coords.get(b)!),wayName:`Test ${wayId}`,wayId});
const restricted:any={coords,adj:new Map([['A',[edge('A','B',10)]],['B',[edge('B','C',20),edge('B','D',30)]],['D',[edge('D','C',40)]],['C',[]]]),turnRestrictions:{byNode:new Map([['B',[{fromWay:10,toWay:20,only:false}]]]),byViaWay:new Map()}};
save('restricted-graph',{coords:[...restricted.coords],adj:[...restricted.adj],turnRestrictions:{byNode:[...restricted.turnRestrictions.byNode],byViaWay:[]}});
const reloaded=loadRoadGraphFromJson(`${out}/restricted-graph.json`);const before=new LocalRoadProvider(restricted,{fallbackOnUnreachable:false}).findRoute(coords.get('A')!,coords.get('C')!);const after=new LocalRoadProvider(reloaded,{fallbackOnUnreachable:false}).findRoute(coords.get('A')!,coords.get('C')!);
const directBefore=aStar(restricted,'A','C');const directAfter=aStar(reloaded,'A','C');
check('graph-roundtrip/turn-rule-preserved',Boolean(reloaded.turnRestrictions?.byNode.size),true);
check('graph-roundtrip/legal-distance-preserved',Math.abs(directBefore.distance-directAfter.distance)<0.02,true);
check('map-matching/exact-goal-node-reachable',before.isConnected,true);
save('restricted-graph-results',{before,after,directBefore,directAfter,expectedLegalPath:['A','B','D','C'],expectedLegalDistanceMeters:haversine(coords.get('A')!,coords.get('B')!)+haversine(coords.get('B')!,coords.get('D')!)+haversine(coords.get('D')!,coords.get('C')!),restrictionsPreserved:Boolean(reloaded.turnRestrictions)});
// Fault injection measures detector sensitivity, not a recipe's actual behavior.
const normal=JSON.parse(readFileSync(`${out}/probe-local-normal-open.json`,'utf8'));const candidate=normal.attempts.find((a:any)=>a.recipeId==='imported-order-individual');
const mutated={...candidate,legs:candidate.legs.filter((_l:any,i:number)=>i!==1)};
const eligibility=evaluateAttemptEligibility(mutated);const integrity=validateRouteIntegrity(getScenario('normal-open'),mutated.routeSequence,undefined,mutated.legs);
check('fault-injection/missing-middle-leg/rejected-by-integrity',integrity.isValid,false,'detector-sensitivity');
check('fault-injection/missing-middle-leg/rejected-by-ranking',eligibility.isEligible,false,'detector-sensitivity');
save('missing-leg-injection',{original:candidate,mutated,integrity,eligibility});
save('integration-http',exchanges);save('integration-events',events);save('integration-checks',checks);save('integration-runs',runs);
save('integration-results',{completedAt:new Date().toISOString(),runCount:runs.length,attemptCount:runs.reduce((n,r)=>n+r.attempts.length,0),checkCount:checks.length,passed:checks.filter(c=>c.pass).length,failed:checks.filter(c=>!c.pass),valhallaStatus,solverStatus,httpExchangeCount:exchanges.length,httpSha256:createHash('sha256').update(JSON.stringify(exchanges)).digest('hex')});
console.log(JSON.stringify({failed:checks.filter(c=>!c.pass),attempts:runs.reduce((n,r)=>n+r.attempts.length,0),httpExchanges:exchanges.length}));
