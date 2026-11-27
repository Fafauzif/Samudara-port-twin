// Independent verification against public model contract. Run with Node >=22.6.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {DEFAULT,MONTHS,BERTHS,simulate,snapshotAt,compare} from '../src/model.ts';
const checks=[];
function check(name,fn){try {const detail=fn();checks.push({name,ok:true,detail});console.log('PASS',name,detail??'')}catch(e){checks.push({name,ok:false,detail:String(e)});console.log('FAIL',name,e.stack)}}
const hash=(x)=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const ms=t=>Math.round(performance.now()-t); const start=performance.now();
const reference=simulate({...DEFAULT}); console.log('Reference run:',ms(start),'ms;',reference.ledger.length,'events');
check('Case data source and September preserved',()=>{
 assert.equal(MONTHS.length,12);assert.equal(MONTHS.reduce((a,v)=>a+v.calls,0),913);assert.equal(MONTHS.reduce((a,v)=>a+v.teu,0),2021846);
 const sep=MONTHS.find(m=>m.month===9);assert.equal(sep.calls,95);assert.equal(sep.teu,207085);assert.equal(sep.bor_pct,85.4);assert.equal(sep.waiting_h,17.4);assert.equal(sep.trt_h,49.4);assert.equal(sep.truck_minutes,79);assert.equal(BERTHS.reduce((a,b)=>a+b.length,0),1450);
 return {calls:sep.calls,teu:sep.teu};
});
check('Stable ledger and metrics for same seed & config',()=>{
 const rerun=simulate({...DEFAULT}); assert.equal(hash(reference.ledger),hash(rerun.ledger));assert.deepEqual(reference.metrics,rerun.metrics);return hash(reference.ledger);
});
check('Ledger chronological, integer seconds and unique IDs',()=>{
 let prev=-Infinity; const ids=new Set();for(const event of reference.ledger){assert.ok(Number.isInteger(event.timeSec));assert.ok(event.timeSec>=prev,`out-of-order ${event.id}`);assert.ok(!ids.has(event.id),`duplicate ${event.id}`);ids.add(event.id);prev=event.timeSec;}return ids.size;
});
check('Vessel IDs unique, clipped call count, exact aggregate workload',()=>{
 const v=reference.vessels;assert.equal(v.length,DEFAULT.calls);assert.equal(new Set(v.map(v=>v.id)).size,v.length);assert.equal(v.reduce((s,v)=>s+v.teu,0),DEFAULT.teu);
 assert.ok(v.every(v=>v.atb==null||v.atb>=v.ata)); assert.ok(v.every(v=>v.atd==null||v.atd>=v.atb));return v.length;
});
check('Berth service intervals never overlap',()=>{
 for(const berth of BERTHS){const jobs=reference.vessels.filter(v=>v.berth===berth.id&&v.assigned!=null&&v.released!=null).sort((a,b)=>a.assigned-b.assigned); for(let i=1;i<jobs.length;i++)assert.ok(jobs[i].assigned>=jobs[i-1].released,`${berth.id}: ${jobs[i-1].id} overlaps ${jobs[i].id}`);}return 'all 5 berth sequences';
});
check('Manual per-vessel waiting arithmetic',()=>{
 const windows=reference.vessels.filter(v=>v.ata>=0&&v.ata<reference.windowSec&&v.atb!=null&&v.atb<=reference.horizonSec);
 assert.ok(windows.length>0); const sumHours=windows.reduce((s,v)=>s+(v.atb-v.ata)/3600,0);const avg=sumHours/windows.length;assert.ok(Math.abs(avg-reference.metrics.meanWaitH)<0.02,`manual ${avg}, model ${reference.metrics.meanWaitH}; check cohort`); return {count:windows.length,sumHours,mean:avg};
});
check('Snapshot invariants at 101 monotonically spaced seeks',()=>{
 let peak=0;const started=performance.now();for(let i=0;i<=100;i++){
  const t=Math.floor(reference.windowSec*i/100);const s=snapshotAt(reference,t);assert.equal(s.timeSec,t);
  assert.ok(s.yardBlocks.every(b=>b.stock>=0&&b.stock<=b.capacity),`stock bounds at ${t}`); const occupied=s.berths.map(b=>b.vesselId).filter(Boolean);assert.equal(new Set(occupied).size,occupied.length);
  assert.ok(s.marineResources.pilotsBusy<=DEFAULT.pilots);assert.ok(s.marineResources.tugsBusy<=DEFAULT.tugs);assert.ok(Object.values(s.queueCounters).every(v=>Number.isFinite(v)&&v>=0));peak=Math.max(peak,s.yardBlocks.reduce((a,b)=>a+b.stock,0));
 }return {peakSampledYard:peak,totalMs:ms(started)};
});
check('Matched clustering changes event timings, preserves IDs & workloads',()=>{
 const alt=simulate({...DEFAULT,clustering:DEFAULT.clustering===100?0:100});const signature=r=>r.vessels.map(v=>[v.id,v.teu,v.kind].join(':')).sort();assert.deepEqual(signature(reference),signature(alt));assert.notEqual(hash(reference.ledger),hash(alt.ledger));return {reference:reference.metrics.meanWaitH,clustered:alt.metrics.meanWaitH};
});
check('Zero demand: no phantom vessel/cargo activity',()=>{
 const r=simulate({...DEFAULT,calls:0,teu:0});assert.equal(r.vessels.length,0);assert.equal(r.metrics.callsArrived,0);assert.equal(r.metrics.throughputTeu,0);return r.metrics;
});
check('Zero pilot capacity prevents berth starts',()=>{
 const r=simulate({...DEFAULT,pilots:0});assert.equal(r.metrics.callsBerthed,0);assert.equal(r.metrics.callsCompleted,0);assert.equal(r.metrics.callsArrived,DEFAULT.calls);return r.metrics.openCalls;
});
check('No available berths prevents berth starts',()=>{
 const r=simulate({...DEFAULT,berths:[]});assert.equal(r.metrics.callsBerthed,0);assert.equal(r.metrics.callsCompleted,0);return r.metrics.openCalls;
});
check('No inbound lanes prevents modeled truck exit',()=>{
 const r=simulate({...DEFAULT,inLanes:0,ocrLanes:0});assert.equal(r.metrics.truckExited,0);assert.ok(r.metrics.truckArrived>=r.metrics.truckOpen);return {arrived:r.metrics.truckArrived,open:r.metrics.truckOpen};
});
check('September calendar duration',()=>{assert.equal(reference.windowSec,30*86400);const feb=simulate({...DEFAULT,month:2,calls:0,teu:0});assert.equal(feb.windowSec,28*86400);return {september:reference.windowSec,february:feb.windowSec}});
check('Peak reported yard is within physical capacity',()=>{assert.ok(reference.metrics.peakYardTeu<=13500);assert.ok(reference.metrics.endStock>=0);return {peak:reference.metrics.peakYardTeu,end:reference.metrics.endStock}});
check('Manual one-vessel and truck fixture with independent keyed RNG arithmetic',()=>{
 const f={...DEFAULT,calls:1,teu:2,month:9,clustering:0,spread:0,truckClustering:0,releaseHours:0};
 const r=simulate(f),v=r.vessels[0],truck=r.trucks[0];
 // Independent FNV-1a and final avalanche with BigInt modular operations.
 const rng=key=>{let n=2166136261n;for(const code of `${f.seed}|${key}`)n=((n^BigInt(code.charCodeAt(0)))*16777619n)&0xffffffffn;n^=n>>16n;n=(n*0x85ebca6bn)&0xffffffffn;n^=n>>13n;n=(n*0xc2b2ae35n)&0xffffffffn;n^=n>>16n;return Number(n)/4294967296;};
 const eta=15*86400, ready=eta+Math.round((.1+1.8*rng('V001:ready'))*3600),atb=ready+Math.round((.7+.5*rng('V001:inbound'))*3600);
 const work=Math.round(2*.54*60*1.22*(.9+.2*rng('L001-001:quay'))),receipt=atb+900+work+Math.round(6.1*60),departure=receipt+Math.round((.6+.4*rng('V001:outbound'))*3600);
 const arrival=receipt+Math.round((34+28*rng('L001-001:pickupArrival'))*3600),gate1=Math.round(2.2*60*(.8+.4*rng('T001-001:gate-in'))),yard=Math.round(4.8*60*(.8+.4*rng('T001-001:retrieve'))),gate2=Math.round(3.5*60*(.8+.4*rng('T001-001:gate-out')));
 assert.equal(v.berth,'B4');assert.deepEqual([v.ata,v.atb,v.released,v.atd],[eta,atb,receipt,departure]);assert.deepEqual([truck.arrival,truck.gateInEnd,truck.yardEnd,truck.exit],[arrival,arrival+gate1,arrival+gate1+yard,arrival+gate1+yard+gate2]);assert.equal(r.metrics.meanWaitH,(atb-eta)/3600);assert.equal(r.metrics.meanTruckMin,(gate1+yard+gate2)/60);assert.equal(r.metrics.throughputTeu,2);assert.equal(r.metrics.endStock,0);assert.equal(r.metrics.peakYardTeu,1);
 return {vesselWaitSec:atb-eta,berthHours:(receipt-atb)/3600,truckStageSec:{inbound:gate1,retrieval:yard,outbound:gate2},truckTurnSec:gate1+yard+gate2};
});
check('Duplicate pickup cannot remove same import lot twice',()=>{
 const r=simulate({...DEFAULT,calls:1,teu:2,month:9,clustering:0,spread:0,truckClustering:0,releaseHours:0,truckDemand:2});assert.equal(r.trucks.length,2);assert.equal(r.ledger.filter(x=>x.kind==='yard-retrieval-complete').length,1);assert.equal(r.metrics.truckRejected,1);assert.equal(r.metrics.truckExited,1);assert.equal(r.metrics.endStock,0);return r.invariants;
});
check('Cargo release hold actually prevents retrieval',()=>{
 const r=simulate({...DEFAULT,calls:1,teu:2,month:9,clustering:0,spread:0,truckClustering:100,releaseHours:48,seed:5});const ready=r.ledger.find(x=>x.kind==='cargo-release-ready');const retrieve=r.ledger.find(x=>x.kind==='yard-retrieval-start');assert.ok(retrieve.timeSec>=ready.timeSec);assert.ok(r.ledger.some(e=>e.kind==='truck-hold'&&e.waitReasons?.some(x=>x.includes('release'))));return {ready:ready.timeSec,retrieve:retrieve.timeSec};
});
check('Closed shared handling pool holds berth work',()=>{
 const r=simulate({...DEFAULT,calls:1,teu:2,month:9,clustering:0,spread:0,rtgs:0});assert.ok(r.ledger.some(x=>x.kind==='quay-held'));assert.equal(r.metrics.callsCompleted,0);assert.equal(r.metrics.truckExited,0);assert.ok(r.invariants.cargoConserved);return r.invariants;
});
check('Actual waiting/incompatible berth bookmark',()=>{
 const b=reference.bookmarks.find(x=>x.id==='incompatible');assert.ok(b);const s=snapshotAt(reference,b.timeSec);const v=s.vessels.find(x=>x.id===b.subjectId);assert.equal(v.status,'waiting');assert.ok(s.berths.some(x=>x.status==='open'&&!v.eligible.includes(x.id)));assert.ok(s.berths.filter(x=>v.eligible.includes(x.id)).every(x=>x.status!=='open'));return b;
});
check('Matched queue migration can worsen total after faster inbound service',()=>{
 const base={...DEFAULT,calls:4,teu:20000,rtgs:1,clustering:100,truckClustering:100,releaseHours:0};const a=simulate(base),b=simulate({...base,gateSpeed:.5}); assert.equal(a.invariants.exited,b.invariants.exited);assert.equal(a.metrics.unservedCalls,0);assert.equal(b.metrics.unservedCalls,0);assert.ok(b.metrics.meanGateInWaitMin<a.metrics.meanGateInWaitMin);assert.ok(b.metrics.meanYardWaitMin>a.metrics.meanYardWaitMin);assert.ok(b.metrics.meanTruckMin>a.metrics.meanTruckMin);return {visits:a.invariants.exited,gate:[a.metrics.meanGateInWaitMin,b.metrics.meanGateInWaitMin],yard:[a.metrics.meanYardWaitMin,b.metrics.meanYardWaitMin],turn:[a.metrics.meanTruckMin,b.metrics.meanTruckMin]};
});
console.log(JSON.stringify({checks,referenceMetrics:reference.metrics,runSuiteMs:ms(start)},null,2));
if(checks.some(c=>!c.ok))process.exitCode=1;
