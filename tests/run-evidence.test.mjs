import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {EVIDENCE,runEvidence,scenarioInputEvidence,evidenceCSV,SCENARIO_INPUT_METADATA} from '../src/evidence.ts';
import {simulate,DEFAULT,traceFor} from '../src/model.ts';
test('Generated provenance is separate from case and covers all normalized run inputs and projections',()=>{
 const run=simulate({...DEFAULT,calls:1,teu:48});
 const assumption= scenarioInputEvidence(run.scenario,run.configHash), simulation= runEvidence(run);
 assert.equal(assumption.length,Object.keys(run.scenario).length);
 assert.equal(Object.keys(SCENARIO_INPUT_METADATA).length,assumption.length);
 assert.ok(assumption.every(x=>x.kind==='Assumption'&&x.sourceId.includes(run.configHash)));
 assert.ok(simulation.every(x=>x.kind==='Simulated'&&x.sourceId.includes(run.configHash)));
 assert.equal(simulation.length,Object.keys(run.metrics).length);
 for(const k of ['meanRoadMin','peakEntryQueue','peakYardQueue','peakExitQueue','importTruckExited','exportTruckExited','importDeliveredTeu','exportReceivedTeu','exportLoadedTeu','exportPendingTeu']){const record=simulation.find(r=>r.fieldId.endsWith('.'+k));assert.ok(record,k);assert.equal(record.value,run.metrics[k],k);assert.ok(record.dependencies.some(x=>x.endsWith('.v2')),k);}
 assert.ok(EVIDENCE.some(x=>x.fieldId==='assumption.transport.v2'&&x.kind==='Assumption'));
 assert.ok(EVIDENCE.some(x=>x.fieldId==='assumption.custody.v2'&&x.kind==='Assumption'));
 assert.ok(simulation.every(r=>r.value===null||Number.isFinite(r.value)));
 const all=[...EVIDENCE,...assumption,...simulation], id=new Set(all.map(x=>x.fieldId));
 assert.equal(id.size,all.length);
 for(const r of all)for(const dep of r.dependencies)assert.ok(id.has(dep),'Dependency '+dep+' from '+r.fieldId+' missing');
 assert.ok(EVIDENCE.every(x=>x.kind!=='Simulated'));
 assert.equal(evidenceCSV(all).split('\r\n').length,all.length+1);
});

test('V2 changes assumptions only; original case/derived/peer/unavailable records remain byte-identical',()=>{
 // SHA-256 derived once from the original V1 archive's 624 non-assumption evidence
 // records. This guard is independent of model timing changes and scenario results.
 const original=EVIDENCE.filter(r=>r.kind!=='Assumption');
 assert.equal(original.length,624);
 assert.equal(createHash('sha256').update(JSON.stringify(original)).digest('hex'),'11656708bb1fa7e5e459ba83cc0c1591e974dd93f04275c90bfe687fde9b2453');
});

test('Trace lineage includes every recorded step for a nonsampled individual visit in each direction',()=>{
 const run=simulate({...DEFAULT,calls:2,teu:400,truckDemand:1});
 const known=new Set(EVIDENCE.map(x=>x.fieldId));
 for(const direction of ['import','export']){
   const visit=run.trucks.find(t=>t.direction===direction&&t.exit!==null&&!t.rejected&&!run.ledger.some(e=>e.subjectId===t.id));
   assert.ok(visit,'completed nonsampled '+direction+' visit');
   const trace=traceFor(run,visit.id),own=trace.filter(e=>e.subjectId===visit.id);
   assert.deepEqual(own.map(e=>e.timeSec),visit.steps.map(x=>x.t));
   assert.ok(own.some(e=>e.kind==='truck-gate-out'));
   assert.ok(own.some(e=>e.kind=== (direction==='import'?'yard-retrieval-complete':'yard-delivery-complete')));
   assert.ok(trace.every(e=>e.sourceOrAssumptionIds.every(id=>known.has(id))));
   assert.deepEqual(traceFor(run,visit.cargoId).filter(e=>e.subjectId===visit.id).map(e=>e.timeSec),visit.steps.map(x=>x.t));
 }
});
