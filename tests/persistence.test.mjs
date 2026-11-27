import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DEFAULT} from '../src/model.ts'
import {buildPlan,parsePlan} from '../src/persistence.ts'
const plan=()=>buildPlan(DEFAULT,null,0,null)
test('versioned scenario JSON round-trip preserves normalized inputs',()=>{
 const p=plan(), parsed=parsePlan(JSON.stringify(p))
 assert.deepEqual(parsed.scenario,DEFAULT);assert.equal(parsed.timezone,'Asia/Jakarta')
})
test('reject unknown revision, model version, and invalid scenario without mutating input',()=>{
 const p=plan()
 for(const x of [{...p,schemaVersion:2},{...p,caseRevision:'unknown'},{...p,modelVersion:'999'},{...p,timeSec:99999999},{...p,scenario:{...DEFAULT,pilots:7}},{...p,scenario:{...DEFAULT,foo:1}},{...p,scenario:{...DEFAULT,berths:['not-a-berth']}},{...p,scenario:{...DEFAULT,seed:'123'}}]){
   assert.throws(()=>parsePlan(JSON.stringify(x)))
 }
})
test('bounds import bytes and validates integer replay time',()=>{
 assert.throws(()=>parsePlan('x'.repeat(250001)))
 assert.throws(()=>parsePlan(JSON.stringify({...plan(),timeSec:.1})))
})
test('V1 scenario inputs migrate without treating old grouped selections as V2 actors',()=>{
 const legacy={...plan(),modelVersion:'1.0.0',selectedId:'T001-001'}
 const result=parsePlan(JSON.stringify(legacy))
 assert.deepEqual(result.scenario,DEFAULT);assert.equal(result.selectedId,null);assert.equal(result.migratedFrom,'1.0.0')
})
