import { DEFAULT, normalizeScenario, CASE_VERSION, MODEL_VERSION, windowFor, configHash } from './model.ts'
import type { Scenario, Run } from './model.ts'
export const KEY='samudra-twin:v2'
export const LEGACY_KEY='samudra-twin:v1'
export const CASE_REVISION=CASE_VERSION
export type Plan={schemaVersion:1;name:string;notes:string;scenario:Scenario;timeSec:number;selectedId:string|null;timezone:'Asia/Jakarta';caseRevision:string;modelVersion:string;configHash:string;exportedAt:string;migratedFrom?:string}
export function buildPlan(scenario:Scenario,run:Run|null,timeSec:number,selectedId:string|null,name='Local scenario',notes=''):Plan{
 const normalized=normalizeScenario(scenario);return {schemaVersion:1,name:name.slice(0,80),notes:notes.slice(0,2000),scenario:normalized,timeSec:Math.max(0,Math.min(windowFor(normalized.month)+14*86400,Math.round(timeSec))),selectedId,timezone:'Asia/Jakarta',caseRevision:CASE_REVISION,modelVersion:run?.modelVersion??MODEL_VERSION,configHash:configHash(normalized),exportedAt:new Date().toISOString()}
}
export function parsePlan(text:string):Plan{
 if(text.length>250000)throw new Error('Scenario file exceeds the 250 KB limit.')
 const raw=JSON.parse(text)
 if(!raw||raw.schemaVersion!==1||raw.caseRevision!==CASE_REVISION||raw.timezone!=='Asia/Jakarta'||![MODEL_VERSION,'1.0.0'].includes(raw.modelVersion))throw new Error('Unsupported scenario schema, case revision or timezone.')
 if(typeof raw.name!=='string'||typeof raw.notes!=='string'||!raw.scenario||typeof raw.scenario!=='object'||!Number.isFinite(raw.timeSec)||raw.timeSec<0||!(raw.selectedId===null||typeof raw.selectedId==='string'))throw new Error('Scenario metadata is invalid.')
 if(Array.isArray(raw.scenario)||Object.keys(raw.scenario).some(k=>!Object.hasOwn(DEFAULT,k)))throw new Error('Unknown scenario input field.')
 for(const key of Object.keys(DEFAULT)){
  const e=(DEFAULT as unknown as Record<string,unknown>)[key],got=raw.scenario[key]
  if(typeof e==='number'&&(typeof got!=='number'||!Number.isFinite(got)))throw new Error('Missing or invalid input: '+key)
  if(typeof e==='string'&&typeof got!=='string')throw new Error('Missing or invalid input: '+key)
  if(Array.isArray(e)&&(!Array.isArray(got)||got.some((v:unknown)=>!e.includes(v))))throw new Error('Unknown berth identifier.')
 }
 const legacy=raw.modelVersion==='1.0.0'
 const normalized=normalizeScenario(raw.scenario)
 for(const key of Object.keys(DEFAULT)){
  const orig=raw.scenario[key],next=(normalized as unknown as Record<string,unknown>)[key]
  if(JSON.stringify(orig)!==JSON.stringify(next))throw new Error('Input exceeds supported bounds: '+key)
 }
 if(raw.configHash!==undefined&&raw.configHash!==configHash(normalized))throw new Error('Scenario fingerprint does not match input fields.')
 if(!Number.isInteger(raw.timeSec)||raw.timeSec>windowFor(normalized.month)+14*86400)throw new Error('Replay time exceeds the supported horizon.')
 return {schemaVersion:1,scenario:normalized,name:raw.name.slice(0,80),notes:raw.notes.slice(0,2000),timeSec:raw.timeSec,selectedId:legacy&&raw.selectedId&&!/^(?:V[0-9]+|B[1-5]|Y[1-6]|GATES|PILOTS|RTG|PARKING)$/.test(raw.selectedId)?null:raw.selectedId?.slice(0,80)??null,timezone:'Asia/Jakarta',caseRevision:CASE_REVISION,modelVersion:MODEL_VERSION,configHash:configHash(normalized),exportedAt:typeof raw.exportedAt==='string'?raw.exportedAt.slice(0,40):'',...(legacy?{migratedFrom:'1.0.0'}:{})}
}
export function readSaved():Plan|null{try{const value=localStorage.getItem(KEY)??localStorage.getItem(LEGACY_KEY);return value?parsePlan(value):null}catch{return null}}
export function savePlan(plan:Plan){localStorage.setItem(KEY,JSON.stringify(plan))}
export function downloadJSON(data:unknown,filename:string){
 const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'})
 const href=URL.createObjectURL(blob),a=document.createElement('a');a.href=href;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(href),1000)
}
