import test from 'node:test';
import assert from 'node:assert/strict';
import {EVIDENCE,runEvidence,scenarioInputEvidence,evidenceCSV,SCENARIO_INPUT_METADATA} from '../src/evidence.ts';
import {simulate,DEFAULT} from '../src/model.ts';
test('Generated provenance is separate from case and covers all normalized run inputs and projections',()=>{
 const run=simulate({...DEFAULT,calls:1,teu:48});
 const assumption= scenarioInputEvidence(run.scenario,run.configHash), simulation= runEvidence(run);
 assert.equal(assumption.length,Object.keys(run.scenario).length);
 assert.equal(Object.keys(SCENARIO_INPUT_METADATA).length,assumption.length);
 assert.ok(assumption.every(x=>x.kind==='Assumption'&&x.sourceId.includes(run.configHash)));
 assert.ok(simulation.every(x=>x.kind==='Simulated'&&x.sourceId.includes(run.configHash)));
 assert.equal(simulation.length,Object.keys(run.metrics).length);
 assert.ok(simulation.every(r=>r.value===null||Number.isFinite(r.value)));
 const all=[...EVIDENCE,...assumption,...simulation], id=new Set(all.map(x=>x.fieldId));
 assert.equal(id.size,all.length);
 for(const r of all)for(const dep of r.dependencies)assert.ok(id.has(dep),'Dependency '+dep+' from '+r.fieldId+' missing');
 assert.ok(EVIDENCE.every(x=>x.kind!=='Simulated'));
 assert.equal(evidenceCSV(all).split('\r\n').length,all.length+1);
});
