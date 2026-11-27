import {test} from 'node:test';import assert from 'node:assert/strict';
import {EVIDENCE,REVENUE,RISK_REGISTER,MONTHLY_CASE,SHORE,INCIDENTS,DERIVED,PEER,RECONCILIATIONS,timeExposure,unitExposure,shorePower,solarDisplacement,priorityScore,ISSUES,safeCsvField,evidenceCSV} from '../src/evidence.ts';
const close=(a,b,precision=1e-6)=>assert.ok(Math.abs(a-b)<precision,`${a} != ${b}`);
test('Source catalog IDs, scopes, labels, and discrepancies',()=>{
 assert.equal(new Set(EVIDENCE.map(x=>x.fieldId)).size,EVIDENCE.length);assert.ok(EVIDENCE.every(x=>x.sourceId&&x.kind&&x.period&&x.geography&&x.scope&&x.label&&x.formulaOrMethod));
 assert.equal(EVIDENCE.find(x=>x.fieldId==='commercial.revenue.adopted').value,2890.9);assert.equal(EVIDENCE.find(x=>x.fieldId==='commercial.revenue.printed').value,2809.9);
 close(REVENUE.slice(0,4).reduce((a,x)=>a+x[1],0),2890.8);assert.equal(MONTHLY_CASE.reduce((a,b)=>a+b.calls,0),913);assert.equal(SHORE.reduce((a,b)=>a+b[1],0),917);
 assert.equal(EVIDENCE.find(x=>x.fieldId==='energy.grid.allowance').value,5);assert.equal(EVIDENCE.find(x=>x.fieldId==='unknown.customerCost').value,null);assert.ok(RECONCILIATIONS.length>=9);
});
test('Annual risk register explicitly observed, not injury forecasts',()=>{
 assert.equal(RISK_REGISTER.length,12);assert.equal(RISK_REGISTER.find(x=>x.id==='R01').score,16);assert.equal(RISK_REGISTER.find(x=>x.id==='R02').score,16);
 for(const r of RISK_REGISTER)assert.equal(r.likelihood*r.impact,r.score); assert.equal(INCIDENTS.find(x=>x[0]===2024)[3],2);assert.equal(INCIDENTS.find(x=>x[0]===2025)[3],8);assert.equal(DERIVED.find(x=>x.fieldId==='derived.lti').value,1160);
});
test('Carrier time/exposure respects missing rates, zero and signs',()=>{
 assert.equal(timeExposure(null,300000),null);assert.equal(timeExposure(1,null),null); assert.equal(timeExposure(3,-100),null);assert.equal(timeExposure(0,300000),0);assert.equal(timeExposure(5,300000),1500000);assert.equal(timeExposure(-5,300000),-1500000);
 assert.equal(unitExposure(null,100),null);assert.equal(unitExposure(10,null),null);assert.equal(unitExposure(-5,100),-500);assert.equal(unitExposure(5,-100),-500);
});
test('Shore power net emission units and signs, before losses',()=>{
 assert.equal(shorePower(0,.87).net,0);assert.equal(shorePower(100,.688).net,0);close(shorePower(100,.87).net,18.2);close(shorePower(100,.5).net,-18.8);close(shorePower(18823.755,.87).net,3425.92341);assert.equal(shorePower(-1,.87),null);assert.equal(shorePower(1,-.1),null);
 assert.equal(solarDisplacement(12161800,0,18475232),0);assert.equal(solarDisplacement(12161800,1,100),100);assert.equal(solarDisplacement(1,1.01,10),null);
});
test('Priority formula handles missing/invalid weights and cannot exceed 100',()=>{
 const weights={severity:1,evidence:1,urgency:1,controllability:1};for(const i of ISSUES){close(priorityScore(i,weights),(i.severity+i.evidence+i.urgency+i.controllability)/4*25);assert.ok(priorityScore(i,weights)<=100)};assert.equal(priorityScore(ISSUES[0],{severity:0,evidence:0,urgency:0,controllability:0}),null);
});
test('CSV text formula prefixes neutralized while numeric signs preserved',()=>{
 assert.equal(safeCsvField('=1+1'),'"\'=1+1"');assert.equal(safeCsvField('  +cmd'),'"\'  +cmd"');assert.equal(safeCsvField(-1),'"-1"');assert.equal(safeCsvField('a"b'),'"a""b"');assert.equal(safeCsvField(null),'""');assert.equal(evidenceCSV().split('\r\n').length,EVIDENCE.length+1);
});
