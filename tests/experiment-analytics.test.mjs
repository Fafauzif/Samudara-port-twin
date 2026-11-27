import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseUserRate,exposureDelta,csvCell,csv} from '../src/experimentAnalytics.ts';
import {simulate,DEFAULT,compare} from '../src/model.ts';
test('Missing and invalid rates remain unavailable; signed owner deltas',()=>{
  assert.equal(parseUserRate(''),null);
  assert.equal(parseUserRate('NaN'),null);
  assert.equal(parseUserRate('-1'),null);
  assert.equal(parseUserRate('0'),0);
  assert.equal(exposureDelta(10,20,null),null);
  assert.equal(exposureDelta(null,20,500),null);
  assert.equal(exposureDelta(10,20,500),5000);
  assert.equal(exposureDelta(10,5,500),-2500);
  assert.equal(exposureDelta(10,10,500),0);
  assert.equal(exposureDelta(10,5,0),0);
});
test('Comparison CSV does not turn textual formula prefixes into spreadsheet formulas',()=>{
  assert.equal(csvCell('=1+1'),'"\'=1+1"');
  assert.equal(csvCell('  +SUM(1,2)'),'"\'  +SUM(1,2)"');
  assert.equal(csvCell('";"'),'""";"""');
  assert.equal(csvCell(-5),'-5');
  assert.equal(csvCell(null),'');
  assert.equal(csv([['a','b'],[1,null]]),'"a","b"\r\n1,');
});
test('Queue migration fixture keeps workload and keyed dates but changes gate/yard queues',()=>{
  const fixture={...DEFAULT,calls:2,teu:5000,rtgs:2,truckClustering:100,releaseHours:0,gateSpeed:1};
  const a=simulate(fixture),b=simulate({...fixture,gateSpeed:.5});
  const pair=compare(a,b);
  assert.equal(pair.matched,true);
  assert.deepEqual(a.vessels.map(v=>[v.id,v.ata,v.teu]),b.vessels.map(v=>[v.id,v.ata,v.teu]));
  assert.ok(b.metrics.meanGateInWaitMin<a.metrics.meanGateInWaitMin);
  assert.ok(b.metrics.meanYardWaitMin>a.metrics.meanYardWaitMin);
  assert.ok(b.metrics.meanTruckMin<a.metrics.meanTruckMin);
  const total=(r)=>r.trucks.filter(t=>t.arrival<r.windowSec&&t.exit!==null&&!t.rejected).reduce((s,t)=>s+t.count*((t.stagingAt-t.arrival)+(t.gateInStart-t.stagingAt)+(t.yardStart-t.gateInEnd)+(t.gateOutStart-t.yardEnd))/3600,0);
  assert.ok(Math.abs(total(a)-a.metrics.truckWaitHours)<1e-7);
  assert.ok(Math.abs(total(b)-b.metrics.truckWaitHours)<1e-7);
  assert.ok(Math.abs(exposureDelta(a.metrics.truckWaitHours,b.metrics.truckWaitHours,10000)-(total(b)-total(a))*10000)<1e-4);
});
