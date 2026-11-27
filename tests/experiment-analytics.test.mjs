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
test('Matched V2 gate-speed pair preserves designed work, with independently summed individual queue/travel clocks',()=>{
  const fixture={...DEFAULT,calls:4,teu:20000,rtgs:1,clustering:100,truckClustering:100,releaseHours:0,gateSpeed:1};
  const a=simulate(fixture),b=simulate({...fixture,gateSpeed:.5});
  const pair=compare(a,b);
  assert.equal(pair.matched,true);
  assert.deepEqual(a.vessels.map(v=>[v.id,v.ata,v.teu]),b.vessels.map(v=>[v.id,v.ata,v.teu]));
  const waiting=new Set(['approach','staging','yard-wait','gate-out-wait']);
  const traveling=new Set(['arrival-approach','staging-transit','road-to-yard','road-to-exit','departure-road']);
  // Metered approach has distinct wait and motion clocks within the same recorded
  // stage; sum only actual driving after movementStartAt into road duration.
  const clocks=(r,states)=>r.trucks.filter(t=>t.arrival<r.windowSec&&t.exit!==null&&!t.rejected).reduce((sum,t)=>sum+t.steps.reduce((q,x,i)=>{
    const duration=Math.max(0,(t.steps[i+1]?.t??t.exit)-x.t);
    const metered=x.status==='arrival-approach'&&x.movementStartAt!==undefined?Math.min(duration,Math.max(0,x.movementStartAt-x.t)):0;
    return q+(states.has(x.status)?duration-metered:0)+(states.has('approach')?metered:0);
  },0),0);
  for(const r of [a,b]){
    assert.ok(r.trucks.every(t=>t.count===1),'each visit has one individual vehicle');
    assert.equal(r.metrics.truckArrived,r.metrics.importTruckArrived+r.metrics.exportTruckArrived);
    assert.equal(r.metrics.truckExited,r.metrics.importTruckExited+r.metrics.exportTruckExited);
    assert.equal(r.metrics.truckOpen,r.metrics.importTruckOpen+r.metrics.exportTruckOpen);
    assert.equal(r.metrics.truckArrived,r.metrics.truckExited+r.metrics.truckRejected+r.metrics.truckOpen);
    assert.ok(r.metrics.truckExited>0,'fixture has a successful completed cohort');
    assert.ok(Math.abs(clocks(r,waiting)/3600-r.metrics.truckWaitHours)<1e-7);
    assert.ok(Math.abs(clocks(r,traveling)/60/r.metrics.truckExited-r.metrics.meanRoadMin)<1e-7);
    for(const key of ['peakEntryQueue','peakYardQueue','peakExitQueue'])assert.ok(Number.isInteger(r.metrics[key])&&r.metrics[key]>=0);
  }
  assert.ok(b.metrics.meanGateInWaitMin<a.metrics.meanGateInWaitMin);
  assert.ok(b.metrics.meanYardWaitMin>a.metrics.meanYardWaitMin);
  assert.ok(Math.abs(exposureDelta(a.metrics.truckWaitHours,b.metrics.truckWaitHours,10000)-(clocks(b,waiting)-clocks(a,waiting))/3600*10000)<1e-4);
});
