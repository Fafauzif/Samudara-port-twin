/** Deterministic, browser-independent replay engine. Case values remain separate from scenario inputs. */
import { MONTHLY_CASE, BERTH_CASE, CASE_VERSION as EVIDENCE_VERSION } from './evidence.ts';
export const MODEL_VERSION='2.0.0';
export const CASE_VERSION=EVIDENCE_VERSION;
export const HOUR=3600, DAY=86400;
export const MONTHS=MONTHLY_CASE;
export const BERTHS=BERTH_CASE.map(b=>({id:b.berth,length:b.length_m,depth:b.nominal_basin_depth_m_lws,cranes:b.quay_cranes,mhc:b.alternative_equipment==='MHC'?2:0,use:b.designated_use,avgBor:b.avg_bor_pct,maxBor:b.max_monthly_bor_pct}));
export interface Scenario {month:number;seed:number;calls:number;teu:number;clustering:number;service:number;spread:number;pilots:number;tugs:number;berths:string[];yardCapacity:number;rtgs:number;headTrucks:number;truckDemand:number;truckClustering:number;inLanes:number;outLanes:number;ocrLanes:number;gateSpeed:number;releaseHours:number;retrieval:number;dispatch:'eligible'|'strict';channelHours:number;oceanShare:number;}
export const DEFAULT:Scenario={month:9,seed:2027,calls:95,teu:207085,clustering:48,service:1,spread:.22,pilots:3,tugs:4,berths:BERTHS.map(b=>b.id),yardCapacity:100,rtgs:24,headTrucks:36,truckDemand:1,truckClustering:35,inLanes:10,outLanes:8,ocrLanes:2,gateSpeed:1,releaseHours:30,retrieval:1,dispatch:'eligible',channelHours:0,oceanShare:100*133/917};
const ranges:Partial<Record<keyof Scenario,[number,number,boolean?]>>={month:[1,12,true],seed:[1,2147483647,true],calls:[0,150,true],teu:[0,350000,true],clustering:[0,100],service:[.65,1.5],spread:[0,.6],pilots:[0,6,true],tugs:[0,6,true],yardCapacity:[40,100],rtgs:[0,24,true],headTrucks:[0,36,true],truckDemand:[0,2],truckClustering:[0,100],inLanes:[0,10,true],outLanes:[0,8,true],ocrLanes:[0,2,true],gateSpeed:[.5,2],releaseHours:[0,48],retrieval:[.5,1.5],channelHours:[0,12],oceanShare:[0,100]};
export function normalizeScenario(input:Partial<Scenario>={}):Scenario {
 const result={...DEFAULT,berths:[...DEFAULT.berths]} as Scenario;
 for(const [key,range] of Object.entries(ranges) as [keyof Scenario,[number,number,boolean?]][]){const v=Number(input[key]??DEFAULT[key]); if(!Number.isFinite(v))throw new Error(`Invalid ${key}: finite number required`); const [lo,hi,integ]=range;const value=Math.max(lo,Math.min(hi,v));(result as any)[key]=integ?Math.round(value):value;}
 if(input.berths!==undefined){if(!Array.isArray(input.berths)||input.berths.some(id=>!BERTHS.some(b=>b.id===id)))throw new Error('Unknown berth identifier');result.berths=BERTHS.map(b=>b.id).filter(id=>input.berths!.includes(id));}
 if(input.dispatch!==undefined&&!['eligible','strict'].includes(input.dispatch))throw new Error('Unsupported dispatch rule');
 result.dispatch=input.dispatch??DEFAULT.dispatch;
 result.ocrLanes=Math.min(result.ocrLanes,result.inLanes);return result;
}
// Keyed FNV-1a + avalanche mix, each draw independent of scheduling or display order.
function hash(key:string):number {let h=2166136261;for(let i=0;i<key.length;i++){h^=key.charCodeAt(i);h=Math.imul(h,16777619);}h^=h>>>16;h=Math.imul(h,0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);return (h^(h>>>16))>>>0;}
const rand=(seed:number,key:string)=>hash(`${seed}|${key}`)/4294967296;
const sec=(n:number)=>Math.max(1,Math.round(n));
const pad=(n:number,width=3)=>String(n).padStart(width,'0');
export const windowFor=(month:number)=>new Date(Date.UTC(2025,month,0)).getUTCDate()*DAY;
export const configHash=(s:Scenario)=>hash(JSON.stringify(s)).toString(16).padStart(8,'0');
export type VesselKind='Ocean-going'|'Feeder'|'Domestic';
export type VesselStatus='waiting'|'inbound'|'berthed'|'outbound'|'departed';
export type TruckStatus='arrival-approach'|'approach'|'staging-transit'|'staging'|'gate-in'|'road-to-yard'|'yard-wait'|'retrieving'|'road-to-exit'|'gate-out-wait'|'gate-out'|'departure-road'|'exited'|'rejected';
export type CargoDirection='import'|'export';
interface VesselStep {t:number;status:VesselStatus;phase:string;berth:string|null;reasons:string[];end?:number;handled:number;rtgs?:number;heads?:number;rtgIds?:number[];tractorIds?:number[];direction?:CargoDirection;lotId?:string;blockId?:string;cargoIds?:string[]}
interface TruckStep {t:number;status:TruckStatus;end?:number;reasons?:string[];lanes?:number[];rtgs?:number;rtgIds?:number[];loaded:boolean;queueEnteredAt?:number;lane?:number;serviceSlot?:number;queueRankAtEntry?:number;movementStartAt?:number}
export interface Vessel {id:string;name:string;kind:VesselKind;length:number;draft:number;teu:number;eta:number;ata:number;ready:number;assigned:number|null;atb:number|null;released:number|null;atd:number|null;berth:string|null;steps:VesselStep[];eligible:string[];eligibility:Record<string,string[]>;serviceDraw:number;handled:number;anchorSlot?:number;}
export interface Truck {id:string;vesselId:string;lotId:string;cargoId:string;blockId:string;direction:CargoDirection;count:1;teu:number;arrival:number;exit:number|null;steps:TruckStep[];rejected:boolean;attempt:number;approachMovementAt?:number;approachReadyAt?:number;stagingAt?:number;stagingReadyAt?:number;gateInStart?:number;gateInEnd?:number;yardArrivedAt?:number;yardStart?:number;yardEnd?:number;exitArrivedAt?:number;gateOutStart?:number;gateOutEnd?:number;inLane?:number;outLane?:number;serviceSlot?:number;}
export interface Event {id:string;timeSec:number;order:number;kind:string;subjectId:string;resourceId?:string;traceId?:string;quantity?:number;unit?:string;waitReasons?:string[];sourceOrAssumptionIds:string[];detail:string;}
export interface StockPoint {timeSec:number;stock:number}
export interface Metrics {callsArrived:number;callsBerthed:number;callsCompleted:number;meanWaitH:number|null;meanTrtH:number|null;p90WaitH:number|null;borPct:number;meanTruckMin:number|null;p90TruckMin:number|null;truckArrived:number;truckExited:number;truckOpen:number;peakYardTeu:number;meanYorPct:number;throughputTeu:number;endStock:number;openCalls:number;vesselWaitHours:number;truckWaitHours:number;meanApproachMin:number|null;meanGateInWaitMin:number|null;meanYardWaitMin:number|null;meanGateOutWaitMin:number|null;meanInsideMin:number|null;berthOccupiedH:number;berthAvailableH:number;availableBorPct:number|null;truckRejected:number;unservedCalls:number;truckOpenAtMonthEnd:number;truckExitedInMonth:number;truckRejectedInMonth:number;unallocatedTeu:number;rtgBusyHours:number;headTruckBusyHours:number;entryLaneBusyHours:number;exitLaneBusyHours:number;pilotBusyHours:number;tugBusyHours:number;quayEquipmentBusyHours:number;rtgUtilPct:number|null;headTruckUtilPct:number|null;entryUtilPct:number|null;exitUtilPct:number|null;pilotUtilPct:number|null;tugUtilPct:number|null;quayEquipmentUtilPct:number|null;quayHeldHours:number;openVesselWaitHoursAtMonthEnd:number;openTruckTimeHoursAtMonthEnd:number;importTruckArrived:number;exportTruckArrived:number;importTruckExited:number;exportTruckExited:number;importTruckOpen:number;exportTruckOpen:number;importDeliveredTeu:number;exportReceivedTeu:number;exportLoadedTeu:number;exportPendingTeu:number;meanRoadMin:number|null;peakEntryQueue:number;peakYardQueue:number;peakExitQueue:number;}
export interface Bookmark {id:string;label:string;timeSec:number;subjectId?:string;detail:string}
export interface Run {scenario:Scenario;modelVersion:string;eventSchemaVersion:string;rngAlgorithm:string;caseVersion:string;configHash:string;windowSec:number;horizonSec:number;ledger:Event[];vessels:Vessel[];trucks:Truck[];stock:Record<string,StockPoint[]>;capacities:Record<string,number>;throughput:StockPoint[];metrics:Metrics;bookmarks:Bookmark[];assumptions:string[];invariants:Record<string,number|boolean|string>;peakQueues:{entry:number;yard:number;exit:number};traceMode:string;}
export interface SnapshotVessel {id:string;name:string;kind:VesselKind;length:number;draft:number;teu:number;ata:number;atb:number|null;atd:number|null;berth:string|null;status:VesselStatus;phase:string;reasons:string[];progress:number;handled:number;eligible:string[];anchorSlot:number;stepStartedAt:number;stepEndsAt:number|null;direction:CargoDirection|null;lotId?:string;blockId?:string;cargoId?:string;}
export interface SnapshotTruck {id:string;vesselId:string;blockId:string;lotId:string;cargoId:string;direction:CargoDirection;loaded:boolean;status:TruckStatus;count:1;teu:number;progress:number;arrival:number;exit:number|null;reasons:string[];stepStartedAt:number;stepEndsAt:number|null;lane?:number;queueRank?:number;queueEnteredAt?:number;serviceSlot?:number;nextLane?:number;nextServiceSlot?:number;nextStatus?:TruckStatus;routeEndRank?:number;movementStartAt?:number;routeStartRank?:number;}
export interface SnapshotTractor {id:string;berthId:string;blockId:string;phase:'quay-load'|'road-to-yard'|'yard-unload'|'road-to-quay'|'yard-load'|'quay-unload'|'return-to-quay'|'return-to-yard';progress:number;loaded:boolean;cargoId?:string;direction:CargoDirection;cycle:number;slot:number;lotId:string;stepStartedAt:number;stepEndsAt:number;}
export interface SnapshotRTG {id:string;slot:number;blockId:string|null;status:'working'|'idle'|'unavailable';task:'pickup'|'dropoff'|'internal-receipt'|'internal-dispatch'|null;progress:number;truckingId?:string;cargoId?:string;}
export interface Snapshot {timeSec:number;vessels:SnapshotVessel[];berths:{id:string;vesselId:string|null;status:'open'|'occupied'|'closed'}[];trucks:SnapshotTruck[];internalTractors:SnapshotTractor[];rtgs:SnapshotRTG[];yardBlocks:{id:string;capacity:number;stock:number}[];queueCounters:{vessels:number;trucks:number;staging:number;gateIn:number;yard:number;gateOut:number;approach:number;stagingWait:number;gateInBusy:number;yardWait:number;retrievalBusy:number;gateOutWait:number;gateOutBusy:number;arrivalRoad:number;meteringWait:number;stagingTransit:number;roadToYard:number;roadToExit:number;departureRoad:number};yardResources:{rtgsBusy:number;rtgsAvailable:number;headTrucksBusy:number;headTrucksAvailable:number};gateResources:{entryBusy:number;entryAvailable:number;exitBusy:number;exitAvailable:number;ocrBusy:number};activeRestrictions:string[];marineResources:{pilotsBusy:number;tugsBusy:number};cranes:{id:string;berthId:string;status:'working'|'held'|'idle'|'unavailable';progress:number;direction:CargoDirection|null;cargoId?:string}[];throughput:number;}
export const ASSUMPTIONS=[
 'Synthetic vessels, timed vehicle routes, and container identities; fictional site layout and no historical GPS/container movement records. Empty start, months 2025 WIB, 14-day bounded continuation.',
 'Physical designations from case p.4; vessel dimensions, 10 m mooring clearance and 0.75 m under-keel allowance are schematic assumptions, not navigational guidance.',
 'Class share uses 133/917 ocean-going and 351:433 feeder/domestic proxy (case p.12). Keyed FNV-1a+avalanche draws preserve planned identity per seed.',
 'Synthetic work allocation fixes total TEU; batches up to 96 TEU, nominal half import and half export. Each direction is partitioned into distinct 2-TEU units with a possible 1-TEU residual. Every external truck visit has an individual keyed identity, clock, lane and cargo reference.',
 'Import units are discharged, internally transferred, placed in yard, released, individually collected and exported from gate. Export appointments are released on confirmed inbound berth grant for the next five work batches, then rolling look-ahead per batch; start times are keyed from actual grant/release to avoid months of speculative pre-staging. Valid deliveries occupy yard slots until internal transfer and ship loading. Missing export deliveries hold their assigned call. No phantom export or transshipment loading.',
 'Six schematic yard blocks each one sixth of nominal 13,500 TEU; deterministic lot assignment. Assumed separate import/export envelopes 70/30% avoid circular staging deadlock; non-current export receipts limited to 22%, reserving work-in-process slots for current-vessel batches. Slots reserved at receipt/dropoff start; current-vessel delivery eligibility may bypass unrelated held arrivals. Export stock frees at internal dispatch; import stock frees at individual collection. All cargo is accounted for as planned, yard, in-process, delivered or loaded.',
 'Import and export demand = synthetic attempts per unit, default one. Below one may omit appointments, above one creates redundant visits; duplicate attempts are rejected without moving cargo twice. Import pickups occur around 34–62 h after receipt. Release latency is separate.',
 '450 individual staging slots, 10/8 case entry/exit lanes (2 entry OCR), and keyed service times 5/2.2/3.5 minutes. Road approach, staging transit, gate-to-yard, yard-to-gate, and departure are explicit synthetic travel intervals; shared directional merge headways are assumed 6 seconds where streams combine.',
 'Crane work .54 min/TEU times berth factor and keyed variation; internal transfer batches lease finite actual head truck and RTG IDs, each tractor cycles its assigned cargo units. Transfer service duration includes loading, travel, unloading and return proxies, not surveyed travel time. External dropoff/pickup leases one shared RTG. Case mobile crane groups are modeled as two units per B4/B5.',
 'Pilot/tug counts and durations are assumptions; ocean-going uses two tugs, other classes one. Daily closure affects starting transit only; marine grants atomic. Inbound berth reservation blocks dispatch but calendar BOR uses actual ATB→release.',
 'Exact individual route and service transitions live in truck step records. The bounded audit ledger logs all vessel/cargo batch events plus the first appointment of each batch/direction as a real representative trace; all individual truck event traces can be independently reconstructed exactly from recorded steps. No statistical sampling of operational counts. Hard limit: 180,000 planned individual truck visits per run; excess configurations return a clear error instead of truncated results.',
 'Calendar KPIs use [month start,next month start); nominal 13,500 TEU denominator. Call/truck means use arrivals in month with completions by bounded tail; road travel separated from queue waiting; no forced calibration to case observations. Export availability, equipment motion and timings are synthetic.'
];
interface Pending {time:number;priority:number;seq:number;fn:()=>void}
class Heap {
 private data:Pending[]=[];get length(){return this.data.length;}peek(){return this.data[0];}
 private less(a:Pending,b:Pending){return a.time<b.time||(a.time===b.time&&(a.priority<b.priority||(a.priority===b.priority&&a.seq<b.seq)));}
 push(x:Pending){const a=this.data;a.push(x);let i=a.length-1;while(i){const p=(i-1)>>1;if(!this.less(a[i],a[p]))break;[a[i],a[p]]=[a[p],a[i]];i=p;}}
 pop():Pending|undefined{const a=this.data;if(!a.length)return;const v=a[0],last=a.pop()!;if(a.length){a[0]=last;let i=0;while(true){let j=i*2+1;if(j>=a.length)break;if(j+1<a.length&&this.less(a[j+1],a[j]))j++;if(!this.less(a[j],a[i]))break;[a[i],a[j]]=[a[j],a[i]];i=j;}}return v;}
}
export function berthReasons(v:Pick<Vessel,'kind'|'length'|'draft'>,b:typeof BERTHS[number]):string[]{const out:string[]=[];if(v.length+10>b.length)out.push(`Length ${v.length}+10 m exceeds ${b.length} m`);if(v.draft+.75>b.depth)out.push(`Draft ${v.draft}+0.75 m exceeds ${b.depth} m LWS`);if(!b.use.split('/').includes(v.kind))out.push(`${v.kind} not in ${b.use} service designation`);if(v.kind==='Ocean-going'&&b.cranes===0)out.push('Assumed QC requirement');return out;}
function lastAt<T>(list:T[],t:number,get:(x:T)=>number):T|undefined{let lo=0,hi=list.length;while(lo<hi){const mid=(lo+hi)>>>1;if(get(list[mid])<=t)lo=mid+1;else hi=mid;}return lo?list[lo-1]:undefined;}
interface Unit {id:string;direction:CargoDirection;teu:number;state:'planned'|'yard'|'yard-reserved'|'transit'|'done';released:boolean;waiters?:QueuedTruck[];primary?:QueuedTruck;}
interface Lot {id:string;v:Vessel;idx:number;total:number;teu:number;exportTeu:number;blockId:string;state:'planned'|'discharged'|'receiving'|'stock'|'delivered';expState:'planned'|'transit'|'quay'|'done';imports:Unit[];exports:Unit[];importReceived:number;exportReceived:number;urgent?:boolean;exportScheduled?:boolean;}
interface MutableVessel {record:Vessel;phase:string;status:VesselStatus;batch:number;lots:Lot[];waitSince:number; }
interface QueuedTruck {record:Truck;lot:Lot;unit:Unit;status:TruckStatus|null;loaded:boolean;sample:boolean;}
class Fifo<T>{private a:T[]=[];private start=0;get length(){return this.a.length-this.start;}peek(){return this.a[this.start];}push(x:T){this.a.push(x);}shift(){if(!this.length)return undefined;const x=this.a[this.start++];if(this.start>1024&&this.start*2>this.a.length){this.a=this.a.slice(this.start);this.start=0;}return x;}}
const cap=240000,operationCap=5000000,visitCap=180000;
export function simulate(input:Partial<Scenario>=DEFAULT):Run{
 const s=normalizeScenario(input),windowSec=windowFor(s.month),horizonSec=windowSec+14*DAY;
 const heap=new Heap();let seq=0,t=0,eventId=0,operations=0;
 const ledger:Event[]=[],vessels:Vessel[]=[],trucks:Truck[]=[],mv:MutableVessel[]=[],allLots:Lot[]=[];
 const activeMv=new Set<MutableVessel>(),anchorSlots=new Set<number>();let vesselDirty=true,marineDirty=true;
 const berthOccupants:Record<string,MutableVessel|undefined>={};let pilotsBusy=0,tugsBusy=0,rtgBusy=0,headBusy=0,staging=0;
 const inBusy=new Set<number>(),outBusy=new Set<number>(),rtgPool=new Set<number>(),headPool=new Set<number>();
 const stock:Record<string,StockPoint[]>={},capacities:Record<string,number>={},stockNow:Record<string,number>={},reserved:Record<string,number>={};
 const totalSlots=Math.floor(13500*s.yardCapacity/100);
 const blocks=Array.from({length:6},(_,i)=>'Y'+(i+1));
 const readyImport:Record<string,Fifo<QueuedTruck>>={},readyExport:Record<string,Fifo<QueuedTruck>>={},urgentExport:Record<string,Fifo<QueuedTruck>>={};
 const importStockNow:Record<string,number>={},exportStockNow:Record<string,number>={},importReserved:Record<string,number>={},exportReserved:Record<string,number>={},exportQuota:Record<string,number>={},exportGeneralQuota:Record<string,number>={};
 for(let i=1;i<=6;i++){const id='Y'+i;capacities[id]=Math.floor(totalSlots/6)+(i<=totalSlots%6?1:0);stock[id]=[{timeSec:0,stock:0}];stockNow[id]=reserved[id]=0;readyImport[id]=new Fifo();readyExport[id]=new Fifo();urgentExport[id]=new Fifo();importStockNow[id]=exportStockNow[id]=importReserved[id]=exportReserved[id]=0;exportQuota[id]=Math.floor(capacities[id]*.30);exportGeneralQuota[id]=Math.floor(capacities[id]*.22);}
 let totalStock=0,throughputCount=0,dischargedImport=0,deliveredImport=0,receivedImport=0,exportReceived=0,exportHandled=0,exportInTransit=0,stagingPeak=0,resourceViolation=false;
 const throughput:StockPoint[]=[{timeSec:0,stock:0}];
 const approach=new Fifo<QueuedTruck>(),gateIn=new Fifo<QueuedTruck>(),gateOut=new Fifo<QueuedTruck>();
 const physicalRanks:Record<string,number>={};const queueNow={entry:0,yard:0,exit:0},peakQueues={entry:0,yard:0,exit:0},peakQueueAt={entry:0,yard:0,exit:0};
 const roadsNext:Record<string,number>={};
 const roadStart=(group:string)=>{const start=Math.max(t,roadsNext[group]??t);roadsNext[group]=start+6;return start;};
 const schedule=(time:number,priority:number,fn:()=>void)=>{time=Math.round(time);if(time<t)throw Error('Non-monotone event');if(time<=horizonSec)heap.push({time,priority,seq:seq++,fn});};
 const eventSources=(kind:string,resourceId?:string)=>['assumption.synthetic','assumption.counterfactual',...(/^(truck-|gate-|road-|yard-|pickup-|export-)/.test(kind)?['assumption.transport.v2','assumption.custody.v2']:[]),...(resourceId?.startsWith('B')?[`berth.${resourceId}.length`,`berth.${resourceId}.depth`,`berth.${resourceId}.use`]:[]),...(/^(gate-|truck-gate-out)/.test(kind)?['port.inbound','port.outbound','digital.ocr']:[]),...(/^(yard-|internal-transfer|quay-held)/.test(kind)?['port.yard.capacity','fleet.rtg.diesel','fleet.rtg.electric']:[]),...(kind==='truck-staging'?['hinterland.parking']:[])];
 const log=(kind:string,subjectId:string,detail:string,extra:Partial<Event>={})=>{if(ledger.length>=cap)throw new Error('Run exceeds audit ledger budget; reduce calls or TEU. No partial results returned.');ledger.push({id:'E'+(++eventId),timeSec:t,order:eventId,kind,subjectId,detail,sourceOrAssumptionIds:eventSources(kind,extra.resourceId),...extra});};
 const sampled=(q:QueuedTruck,kind:string,detail:string,extra:Partial<Event>={})=>{if(q.sample)log(kind,q.record.id,detail,{traceId:q.lot.id,...extra});};
 function vesselStep(v:MutableVessel,status:VesselStatus,phase:string,reasons:string[]=[],end?:number,extra:Partial<VesselStep>={}){v.status=status;v.phase=phase;v.record.steps.push({t,status,phase,reasons,berth:v.record.berth,end,handled:v.record.handled,...extra});}
 const queueKind=(status:TruckStatus|null):keyof typeof queueNow|null=>status==='approach'||status==='staging'?'entry':status==='yard-wait'?'yard':status==='gate-out-wait'?'exit':null;
 function truckStep(q:QueuedTruck,status:TruckStatus,end?:number,extra:Partial<TruckStep>={}){
  const rankKey=(st:TruckStatus|null)=>st==='yard-wait'?'yard-'+q.record.blockId:st==='staging'||st==='approach'||st==='gate-out-wait'?st:null;
  const prior=queueKind(q.status),next=queueKind(status),oldKey=rankKey(q.status),newKey=rankKey(status),prev=q.record.steps.at(-1);
  if(prior)queueNow[prior]--;if(oldKey)physicalRanks[oldKey]--;
  const entryRank=newKey?(prev?.status===status?prev.queueRankAtEntry:physicalRanks[newKey]??0):undefined;
  if(next)queueNow[next]++;if(newKey)physicalRanks[newKey]=(physicalRanks[newKey]??0)+1;q.status=status;
  const step:TruckStep={t,status,loaded:q.loaded};
  if(end!==undefined)step.end=end;if(next){step.queueEnteredAt=prev?.status===status?prev.queueEnteredAt??prev.t:t;step.queueRankAtEntry=entryRank;}if(status==='road-to-yard'&&q.record.inLane!==undefined)step.lane=q.record.inLane;if(status==='departure-road'&&q.record.outLane!==undefined)step.lane=q.record.outLane;if(q.record.serviceSlot!==undefined)step.serviceSlot=q.record.serviceSlot;
  Object.assign(step,extra);q.record.steps.push(step);
 }
 function setTruckHold(q:QueuedTruck,reasons:string[]){const prev=q.record.steps.at(-1);if(prev?.reasons?.join('|')===reasons.join('|'))return;truckStep(q,q.status!,undefined,{reasons});sampled(q,'truck-hold',reasons.join('; ')||'Hold cleared',{waitReasons:reasons});}
 function updateStock(id:string,delta:number,direction:CargoDirection){(direction==='import'?importStockNow:exportStockNow)[id]+=delta;stockNow[id]+=delta;totalStock+=delta;if(stockNow[id]<0||stockNow[id]>capacities[id]||importStockNow[id]<0||exportStockNow[id]<0||importStockNow[id]>capacities[id]-exportQuota[id]||exportStockNow[id]>exportQuota[id])throw Error(`Yard ${id} stock invariant failed`);stock[id].push({timeSec:t,stock:stockNow[id]});vesselDirty=true;}
 function lease(pool:Set<number>,limit:number,n:number){const ids:number[]=[];for(let i=0;i<limit&&ids.length<n;i++)if(!pool.has(i)){pool.add(i);ids.push(i);}if(ids.length!==n)throw Error('Resource lease invariant failed');return ids;}
 function freeLease(pool:Set<number>,ids:number[]){for(const id of ids)if(!pool.delete(id))throw Error('Resource released twice');vesselDirty=true;}
 const tugNeed=(v:Vessel)=>v.kind==='Ocean-going'?2:1;
 const channelClosed=()=>t%DAY<s.channelHours*HOUR;
 function marineReasons(v:Vessel){const r:string[]=[];if(channelClosed())r.push('Modeled channel closure');if(pilotsBusy>=s.pilots)r.push('No pilot available');if(tugsBusy+tugNeed(v)>s.tugs)r.push(`Requires ${tugNeed(v)} tug(s); insufficient free tugs`);return r;}
 function acquire(v:Vessel){pilotsBusy++;tugsBusy+=tugNeed(v);if(pilotsBusy>s.pilots||tugsBusy>s.tugs)resourceViolation=true;}
 function release(v:Vessel){pilotsBusy--;tugsBusy-=tugNeed(v);if(pilotsBusy<0||tugsBusy<0)resourceViolation=true;}
 const r=(key:string)=>rand(s.seed,key);
 // Quantities assigned independent of timing. Integer residuals follow fixed largest remainders.
 const weights:number[]=[],kinds:VesselKind[]=[];
 for(let i=0;i<s.calls;i++){const id='V'+pad(i+1),u=r(id+':class');const kind:VesselKind=u<s.oceanShare/100?'Ocean-going':(u-s.oceanShare/100)/(1-s.oceanShare/100||1)<351/(351+433)?'Feeder':'Domestic';kinds.push(kind);weights.push((kind==='Ocean-going'?1.5:kind==='Feeder'?1:.75)*(.8+.4*r(id+':load')));}
 const weightSum=weights.reduce((a,b)=>a+b,0),raws=weights.map(w=>s.teu*w/(weightSum||1)),loads=raws.map(Math.floor);let remainder=s.teu-loads.reduce((a,b)=>a+b,0);
 for(const i of raws.map((x,i)=>i).sort((a,b)=>(raws[b]-loads[b])-(raws[a]-loads[a])||a-b)){if(remainder-->0)loads[i]++;else break;}
 function makeUnits(lotId:string,direction:CargoDirection,count:number){const out:Unit[]=[];for(let i=0;i<count;i+=2)out.push({id:lotId+'-'+(direction==='import'?'I':'E')+pad(1+Math.floor(i/2),2),direction,teu:Math.min(2,count-i),state:'planned',released:direction==='export'});return out;}
 for(let i=0;i<s.calls;i++){
  const id='V'+pad(i+1),kind=kinds[i],slot=windowSec/Math.max(1,s.calls),eta=Math.round((i+.5)*slot),group=Math.floor(i/4)*4,gsize=Math.min(4,s.calls-group),anchor=(group+gsize/2)*slot,cluster=anchor+(i-group-(gsize-1)/2)*slot*.07+(r(id+':arrivalJitter')-.5)*slot*.1,ata=Math.min(windowSec-1,Math.max(0,Math.round(eta+(cluster-eta)*s.clustering/100)));
  const length=Math.round(kind==='Ocean-going'?270+60*r(id+':length'):kind==='Feeder'?165+65*r(id+':length'):110+65*r(id+':length'));
  const draft=Math.round((kind==='Ocean-going'?11.2+1.7*r(id+':draft'):kind==='Feeder'?8.5+3*r(id+':draft'):6.5+2.4*r(id+':draft'))*10)/10;
  const eligibility=Object.fromEntries(BERTHS.map(b=>[b.id,berthReasons({kind,length,draft},b)])),ready=ata+sec((.1+1.8*r(id+':ready'))*HOUR);
  const record:Vessel={id,name:'SN '+(kind==='Ocean-going'?'Ocean':kind==='Feeder'?'Feeder':'Nusa')+' '+pad(i+1),kind,length,draft,teu:loads[i]||0,eta,ata,ready,assigned:null,atb:null,released:null,atd:null,berth:null,steps:[],eligible:BERTHS.filter(b=>!eligibility[b.id].length).map(b=>b.id),eligibility,serviceDraw:1+s.spread*(2*r(id+':work')-1),handled:0};
  const lots:Lot[]=[];for(let start=0,j=0;start<record.teu;start+=96,j++){
   const total=Math.min(96,record.teu-start),teu=Math.floor((start+total)/2)-Math.floor(start/2),blockId='Y'+(1+Math.floor(r(id+':lot:'+j+':block')*6)),lotId='L'+pad(i+1)+'-'+pad(j+1);
   const lot:Lot={id:lotId,v:record,idx:j,total,teu,exportTeu:total-teu,blockId,state:'planned',expState:'planned',imports:makeUnits(lotId,'import',teu),exports:makeUnits(lotId,'export',total-teu),importReceived:0,exportReceived:0};lots.push(lot);allLots.push(lot);
  }
  const state:MutableVessel={record,status:'waiting',phase:'not-arrived',batch:0,lots,waitSince:ata};mv.push(state);vessels.push(record);
  schedule(ata,1,()=>{activeMv.add(state);marineDirty=true;let as=0;while(anchorSlots.has(as))as++;anchorSlots.add(as);record.anchorSlot=as;vesselDirty=true;vesselStep(state,'waiting','arrival-readiness',['Vessel readiness checks']);log('vessel-arrival',id,'Synthetic ATA; readiness pending',{quantity:record.teu,unit:'TEU'});});
  schedule(ready,1,()=>{vesselDirty=true;marineDirty=true;log('vessel-ready',id,'Assumed marine documents/readiness checks complete');});

 }
 // Bound exact individual scenarios before scheduling a single road/gate service. Count actual keyed appointment attempts, not an optimistic realized subset.
 const plannedVisits=allLots.reduce((count,lot)=>count+[...lot.imports,...lot.exports].reduce((n,u)=>n+Math.floor(s.truckDemand)+(r(u.id+':demand')<s.truckDemand%1?1:0),0),0);
 if(plannedVisits>visitCap)throw Error('Scenario requires '+plannedVisits.toLocaleString('en-US')+' individual truck visits; the exact browser model supports up to '+visitCap.toLocaleString('en-US')+'. Reduce monthly TEU or appointment attempt ratio. No partial results returned.');
 for(let d=0;d*DAY<=horizonSec;d++)if(s.channelHours>0){schedule(d*DAY,1,()=>{vesselDirty=true;marineDirty=true;log('channel-closed','channel','Assumed repeating closure begins');});schedule(d*DAY+s.channelHours*HOUR,1,()=>{vesselDirty=true;marineDirty=true;log('channel-open','channel','Daily closure ends');});}
 function releaseExportAppointments(lot:Lot|undefined,leadOffset=0){if(!lot||lot.exportScheduled)return;lot.exportScheduled=true;for(let j=0;j<lot.exports.length;j++)createTruckRequests(lot,lot.exports[j],j===0,leadOffset);}
 function startInbound(v:MutableVessel,b:string){const rec=v.record;berthOccupants[b]=v;rec.berth=b;rec.assigned=t;acquire(rec);for(let i=0;i<Math.min(5,v.lots.length);i++)releaseExportAppointments(v.lots[i],i*1400);const duration=sec((.7+.5*r(rec.id+':inbound'))*HOUR);vesselStep(v,'inbound','marine-transit',[],t+duration);log('marine-grant',rec.id,'Pilot + '+tugNeed(rec)+' tug(s); '+b+' reserved atomically',{resourceId:b});schedule(t+duration,0,()=>{release(rec);anchorSlots.delete(rec.anchorSlot!);vesselDirty=true;marineDirty=true;rec.atb=t;vesselStep(v,'berthed','mobilization',[],t+900);log('atb',rec.id,'ATB: alongside berth',{resourceId:b});schedule(t+900,0,()=>{vesselStep(v,'berthed','ready-work');vesselDirty=true;});});}
 function afterImport(v:MutableVessel,lot:Lot){if(lot.exportTeu){vesselStep(v,'berthed','await-export',[],undefined,{direction:'export',lotId:lot.id,blockId:lot.blockId});}else{v.batch++;vesselStep(v,'berthed','ready-work');}vesselDirty=true;}
 function startWork(v:MutableVessel){
  if(v.batch>=v.lots.length){vesselStep(v,'berthed','await-departure');log('vessel-work-complete',v.record.id,'All import and export batches handled; ready for outward nautical grant',{resourceId:v.record.berth!});return;}
  const lot=v.lots[v.batch];releaseExportAppointments(v.lots[v.batch+4],1200);if(!lot.urgent){lot.urgent=true;for(const u of lot.exports){const q=u.primary;if(q?.status==='yard-wait')urgentExport[lot.blockId].push(q);}}if(!lot.teu){afterImport(v,lot);return;}
  startQuay(v,lot,'import');
 }
 function startQuay(v:MutableVessel,lot:Lot,direction:CargoDirection){
  const rec=v.record,quantity=direction==='import'?lot.teu:lot.exportTeu,berth=BERTHS.find(b=>b.id===rec.berth)!;const factor=berth.cranes===3?1:berth.cranes===2?1.12:1.22;const duration=sec(quantity*.54*60*factor*s.service*rec.serviceDraw*(.9+.2*r(lot.id+':quay:'+direction)));
  const units=direction==='import'?lot.imports:lot.exports;
  vesselStep(v,'berthed','quay-working',[],t+duration,{direction,lotId:lot.id,blockId:lot.blockId,cargoIds:units.map(u=>u.id)});
  log('quay-work-start',rec.id,(direction==='import'?'Discharging import':'Loading export')+' batch '+lot.id,{resourceId:rec.berth!,traceId:lot.id,quantity,unit:'TEU'});
  schedule(t+duration,0,()=>{rec.handled+=quantity;throughputCount+=quantity;throughput.push({timeSec:t,stock:throughputCount});if(direction==='import'){dischargedImport+=quantity;lot.state='discharged';log('quay-batch',rec.id,quantity+' import TEU discharged from vessel',{resourceId:rec.berth!,traceId:lot.id,quantity,unit:'TEU'});vesselStep(v,'berthed','await-yard',[],undefined,{direction:'import',lotId:lot.id,blockId:lot.blockId});}else{exportHandled+=quantity;exportInTransit-=quantity;lot.expState='done';lot.exports.forEach(u=>u.state='done');log('quay-batch',rec.id,quantity+' export TEU loaded to vessel from linked delivered cargo',{resourceId:rec.berth!,traceId:lot.id,quantity,unit:'TEU'});v.batch++;vesselStep(v,'berthed','ready-work');}vesselDirty=true;});
 }
 function transfer(v:MutableVessel,direction:CargoDirection){
  const lot=v.lots[v.batch];if(!lot)return false;const b=lot.blockId,units=direction==='import'?lot.imports:lot.exports,quantity=direction==='import'?lot.teu:lot.exportTeu;
  if(direction==='import'&&lot.state!=='discharged')return false;
  if(direction==='export'&&lot.expState!=='planned')return false;
  const reasons:string[]=[];
  if(direction==='import'&&importStockNow[b]+importReserved[b]+quantity>capacities[b]-exportQuota[b])reasons.push(b+' insufficient unreserved TEU slots');
  if(direction==='export'&&lot.exportReceived<quantity)reasons.push('Await linked export truck deliveries');
  if(rtgBusy>=s.rtgs)reasons.push('No RTG available for internal '+(direction==='import'?'reception':'dispatch'));
  if(headBusy>=s.headTrucks)reasons.push('No internal head truck available');
  if(reasons.length){const prev=v.record.steps.at(-1);if(prev?.reasons.join('|')!==reasons.join('|')){vesselStep(v,'berthed',direction==='import'?'await-yard':'await-export',reasons,undefined,{direction,lotId:lot.id,blockId:b});log(direction==='import'?'quay-held':'export-held',v.record.id,reasons.join('; '),{traceId:lot.id,resourceId:b,waitReasons:reasons});}return false;}
  const nR=Math.min(3,s.rtgs-rtgBusy,units.length),nH=Math.min(6,s.headTrucks-headBusy,units.length);if(!nR||!nH)return false;
  const rtgIds=lease(rtgPool,s.rtgs,nR),tractorIds=lease(headPool,s.headTrucks,nH);rtgBusy+=nR;headBusy+=nH;
  if(direction==='import'){reserved[b]+=quantity;importReserved[b]+=quantity;lot.state='receiving';}else{lot.expState='transit';exportInTransit+=quantity;updateStock(b,-quantity,'export');for(const u of units){if(u.state!=='yard')throw Error('Export loading before actual yard deposit');u.state='transit';}}
  const duration=sec((3+Math.max(Math.ceil(units.length/nH)*3.2,Math.ceil(units.length/nR)*1.6))*60);
  vesselStep(v,'berthed','internal-transfer',[],t+duration,{direction,lotId:lot.id,blockId:b,cargoIds:units.map(u=>u.id),rtgs:nR,heads:nH,rtgIds,tractorIds});
  log('internal-transfer-start',v.record.id,(direction==='import'?'Quay → yard ':'Yard → quay ')+nH+' head truck(s), '+nR+' RTG(s), '+quantity+' TEU',{resourceId:b,traceId:lot.id,quantity,unit:'TEU'});
  schedule(t+duration,0,()=>{rtgBusy-=nR;headBusy-=nH;freeLease(rtgPool,rtgIds);freeLease(headPool,tractorIds);
   if(direction==='import'){reserved[b]-=quantity;importReserved[b]-=quantity;lot.state='stock';receivedImport+=quantity;lot.importReceived=quantity;updateStock(b,quantity,'import');for(const u of units)u.state='yard';log('yard-receipt',lot.id,'Import batch received into '+b,{resourceId:b,traceId:lot.id,quantity,unit:'TEU'});
    schedule(t+Math.round(s.releaseHours*HOUR),1,()=>{for(const u of units){u.released=true;releaseWaiters(u);}log('cargo-release-ready',lot.id,'Synthetic document/release latency elapsed',{resourceId:b,traceId:lot.id});});for(let j=0;j<units.length;j++)createTruckRequests(lot,units[j],j===0);afterImport(v,lot);
   }else{lot.expState='quay';log('export-quay-receipt',lot.id,'Export batch reached quay for assigned vessel',{resourceId:v.record.berth!,traceId:lot.id,quantity,unit:'TEU'});startQuay(v,lot,'export');}
   vesselDirty=true;
  });return true;
 }
 function startOutbound(v:MutableVessel){const rec=v.record;acquire(rec);rec.released=t;delete berthOccupants[rec.berth!];marineDirty=true;const duration=sec((.6+.4*r(rec.id+':outbound'))*HOUR);vesselStep(v,'outbound','outward-transit',[],t+duration);log('berth-release',rec.id,'Outward grant; berth released at unberthing',{resourceId:rec.berth!});schedule(t+duration,0,()=>{release(rec);vesselDirty=true;marineDirty=true;activeMv.delete(v);rec.atd=t;vesselStep(v,'departed','ATD');log('atd',rec.id,'Synthetic ATD; call complete');});}
 function createTruckRequests(lot:Lot,unit:Unit,sample:boolean,leadOffset=0){
  const attempts=Math.floor(s.truckDemand)+(r(unit.id+':demand')<s.truckDemand%1?1:0);
  for(let attempt=0;attempt<attempts;attempt++){
   const id='T'+unit.id.slice(1)+(attempt?'-R2':''),isExport=unit.direction==='export';
   const base=isExport?t+leadOffset+Math.round(45+r(unit.id+':arrival')*2200):t+(34+28*r(unit.id+':arrival'))*HOUR;
   const peak=isExport?base+(r(unit.id+':peakJitter')-.5)*600:Math.floor(base/DAY)*DAY+9*HOUR+r(unit.id+':peakJitter')*2*HOUR;
   const arrival=Math.max(t+1,Math.round(base+(peak-base)*s.truckClustering/100)+attempt*300);
   if(trucks.length>=visitCap)throw Error('Individual visit budget exceeded; reduce monthly TEU or appointment attempt ratio. No partial results returned.');
   const tr:Truck={id,vesselId:lot.v.id,lotId:lot.id,cargoId:unit.id,blockId:lot.blockId,direction:unit.direction,count:1,teu:unit.teu,arrival,exit:null,steps:[],rejected:false,attempt};trucks.push(tr);
   const q:QueuedTruck={record:tr,lot,unit,status:null,loaded:isExport&&!attempt,sample:sample&&!attempt};if(isExport&&!attempt)unit.primary=q;
   schedule(arrival,1,()=>{const duration=sec(50+40*r(id+':approach-road'));const start=roadStart('external-arrival'),end=start+duration;tr.approachMovementAt=start;if(start>t){queueNow.entry++;schedule(start,0,()=>{queueNow.entry--;});}truckStep(q,'arrival-approach',end,{movementStartAt:start});sampled(q,'truck-arrival','Individual '+unit.direction+' truck arrived on external approach',{quantity:1,unit:'truck visits'});schedule(end,0,()=>{tr.approachReadyAt=t;truckStep(q,'approach');approach.push(q);});});
  }
 }
 function stage(q:QueuedTruck){const x=q.record;staging++;stagingPeak=Math.max(stagingPeak,staging);x.stagingAt=t;const duration=sec(30+35*r(x.id+':staging-road'));truckStep(q,'staging-transit',t+duration);sampled(q,'truck-staging','Admitted to individual bounded staging slot',{quantity:1,unit:'truck visits'});schedule(t+duration,0,()=>{x.stagingReadyAt=t;truckStep(q,'staging');gateIn.push(q);});}
 function startGate(q:QueuedTruck,direction:'in'|'out'){
  const x=q.record,busy=direction==='in'?inBusy:outBusy,max=direction==='in'?s.inLanes:s.outLanes;let lane=-1;for(let i=0;i<max;i++)if(!busy.has(i)){lane=i;break;}if(lane<0)return false;
  busy.add(lane);const rate=direction==='out'?3.5:lane>=s.ocrLanes?5:2.2,duration=sec(rate*60*s.gateSpeed*(.8+.4*r(x.id+':gate-'+direction)));
  if(direction==='in'){x.gateInStart=t;x.inLane=lane;}else{x.gateOutStart=t;x.outLane=lane;}
  truckStep(q,direction==='in'?'gate-in':'gate-out',t+duration,{lanes:[lane],lane});
  sampled(q,'gate-'+direction+'-start','Individual '+(direction==='in'?'entry':'exit')+' lane '+(lane+1)+' leased',{resourceId:direction==='in'?'G-IN':'G-OUT'});
  schedule(t+duration,0,()=>{const start=roadStart(direction==='in'?'gate-to-yard':'external-departure');const finish=()=>{
   busy.delete(lane);
   if(direction==='in'){staging--;x.gateInEnd=t;let travel=sec(100+45*Number(x.blockId.slice(1))+50*r(x.id+':road-yard'));truckStep(q,'road-to-yard',t+travel,{lane});sampled(q,'gate-in-complete','Inbound check complete; traveling to assigned '+x.blockId,{resourceId:'G-IN'});schedule(t+travel,0,()=>{x.yardArrivedAt=t;truckStep(q,'yard-wait');enqueueYard(q);});}
   else{x.gateOutEnd=t;const travel=sec(45+45*r(x.id+':departure-road'));truckStep(q,'departure-road',t+travel,{lane});sampled(q,'gate-out-complete','Exit inspection complete, departing on road',{resourceId:'G-OUT'});schedule(t+travel,0,()=>{x.exit=t;truckStep(q,x.rejected?'rejected':'exited');sampled(q,x.rejected?'truck-rejected-closed':'truck-gate-out',x.rejected?'Redundant appointment closed without handling cargo':'Individual '+x.direction+' journey complete',{quantity:1,unit:'truck visits'});});}
  };if(start>t){truckStep(q,direction==='in'?'gate-in':'gate-out',start,{lanes:[lane],lane,reasons:['Await shared road merge headway']});schedule(start,0,finish);}else finish();});
  return true;
 }
 function toExit(q:QueuedTruck){const x=q.record,start=roadStart('yard-to-gate');const begin=()=>{x.yardEnd=t;const travel=sec(95+45*Number(x.blockId.slice(1))+50*r(x.id+':road-exit'));truckStep(q,'road-to-exit',t+travel);schedule(t+travel,0,()=>{x.exitArrivedAt=t;truckStep(q,'gate-out-wait');gateOut.push(q);});};if(start>t)schedule(start,0,begin);else begin();}
 function reject(q:QueuedTruck,reason:string){const x=q.record;x.rejected=true;x.yardStart=t;sampled(q,'pickup-rejected',reason);toExit(q);}
 function enqueueYard(q:QueuedTruck){const u=q.unit,x=q.record;
  if(x.direction==='export'&&x.attempt){reject(q,'Redundant export appointment, no additional modeled cargo');return;}
  if(u.state==='done'||(x.direction==='export'&&u.state!=='planned')){reject(q,'Cargo unit already served; duplicate trip cannot move cargo twice');return;}
  if(x.direction==='import'&&(!u.released||u.state!=='yard')){setTruckHold(q,[!u.released?'Synthetic release/check pending':'Cargo reserved by another pickup']);(u.waiters??=[]).push(q);return;}
  (x.direction==='import'?readyImport:q.lot.urgent?urgentExport:readyExport)[x.blockId].push(q);
 }
 function releaseWaiters(u:Unit){const pending=u.waiters;u.waiters=undefined;if(pending)for(const q of pending)enqueueYard(q);}
 function serviceYard(q:QueuedTruck):boolean{
  const x=q.record,lot=q.lot,u=q.unit,b=x.blockId,isImport=x.direction==='import';
  if(u.state==='done'||(!isImport&&u.state!=='planned')){reject(q,'Cargo already served');return true;}
  if(isImport&&(!u.released||u.state!=='yard')){enqueueYard(q);return true;}
  if(rtgBusy>=s.rtgs)return false;
  if(!isImport&&exportStockNow[b]+exportReserved[b]+u.teu>(lot.urgent?exportQuota[b]:exportGeneralQuota[b])){setTruckHold(q,[b+' insufficient unreserved TEU slots']);return false;}
  const rtgIds=lease(rtgPool,s.rtgs,1);rtgBusy++;x.serviceSlot=rtgIds[0];if(!isImport){reserved[b]+=u.teu;exportReserved[b]+=u.teu;}u.state='yard-reserved';x.yardStart=t;
  const duration=sec((isImport?4.8:4.0)*60*s.retrieval*(.8+.4*r(x.id+':yard-service')));
  truckStep(q,'retrieving',t+duration,{rtgs:1,rtgIds,serviceSlot:x.serviceSlot});
  sampled(q,isImport?'yard-retrieval-start':'yard-delivery-start',(isImport?'Collecting':'Depositing')+' cargo '+u.id+' with RTG '+(rtgIds[0]+1),{resourceId:b});
  schedule(t+duration,0,()=>{const start=roadStart('yard-to-gate');const complete=()=>{
   rtgBusy--;freeLease(rtgPool,rtgIds);
   if(isImport){u.state='done';deliveredImport+=u.teu;updateStock(b,-u.teu,'import');q.loaded=true;sampled(q,'yard-retrieval-complete','Import unit removed from yard exactly once',{resourceId:b,quantity:u.teu,unit:'TEU'});}
   else{u.state='yard';reserved[b]-=u.teu;exportReserved[b]-=u.teu;lot.exportReceived+=u.teu;exportReceived+=u.teu;updateStock(b,u.teu,'export');q.loaded=false;sampled(q,'yard-delivery-complete','Export unit deposited into yard for assigned vessel',{resourceId:b,quantity:u.teu,unit:'TEU'});if(lot.exportReceived===lot.exportTeu)log('export-batch-ready',lot.id,'All linked export TEU received in yard',{resourceId:b,traceId:lot.id,quantity:lot.exportReceived,unit:'TEU'});}
   releaseWaiters(u);x.yardEnd=t;const travel=sec(95+45*Number(b.slice(1))+50*r(x.id+':road-exit'));truckStep(q,'road-to-exit',t+travel);schedule(t+travel,0,()=>{x.exitArrivedAt=t;truckStep(q,'gate-out-wait');gateOut.push(q);});vesselDirty=true;
  };if(start>t){truckStep(q,'retrieving',start,{rtgs:1,rtgIds,serviceSlot:x.serviceSlot,reasons:['Await shared road merge headway']});schedule(start,0,complete);}else complete();});return true;
 }
 function dispatch(){
  // Complete releases first. Quay transfer leases are considered before new external services, preserving finite shared RTG access.
  if(vesselDirty){vesselDirty=false;
   for(const v of activeMv)if(v.phase==='ready-work')startWork(v);
   for(const v of activeMv)if(v.phase==='await-departure'){const reasons=marineReasons(v.record);if(!reasons.length)startOutbound(v);else if(v.record.steps.at(-1)?.reasons.join('|')!==reasons.join('|')){vesselStep(v,'berthed','await-departure',reasons);log('departure-held',v.record.id,reasons.join('; '),{waitReasons:reasons});}}
   for(const v of activeMv){if(v.phase==='await-yard')transfer(v,'import');else if(v.phase==='await-export')transfer(v,'export');}
  }
  if(marineDirty){marineDirty=false;
   const waiting=[...activeMv].filter(v=>v.status==='waiting').sort((a,b)=>a.record.ata-b.record.ata||a.record.id.localeCompare(b.record.id));
   for(const v of waiting){const rec=v.record;if(rec.ready>t)continue;const reasons=marineReasons(rec);const available=rec.eligible.filter(id=>s.berths.includes(id)&&!berthOccupants[id]);if(!available.length||reasons.length){if(s.dispatch==='strict')break;continue;}available.sort((a,b)=>BERTHS.find(x=>x.id===a)!.length-BERTHS.find(x=>x.id===b)!.length||a.localeCompare(b));startInbound(v,available[0]);}
   const strictHead=s.dispatch==='strict'?waiting.find(v=>v.status==='waiting'&&v.record.ready<=t):undefined;
   for(const v of waiting){if(v.status!=='waiting')continue;const rec=v.record,reasons:string[]=[];if(rec.ready>t)reasons.push('Vessel readiness pending');if(!rec.eligible.length)reasons.push('No physical eligible berth');else if(!rec.eligible.some(id=>s.berths.includes(id)))reasons.push('All eligible berths unavailable by scenario');else if(!rec.eligible.some(id=>s.berths.includes(id)&&!berthOccupants[id]))reasons.push('All eligible berths occupied or reserved');reasons.push(...marineReasons(rec));if(strictHead&&strictHead!==v&&rec.ready<=t)reasons.push('Strict ordered dispatch behind '+strictHead.record.id);if(!reasons.length)reasons.push('Dispatch pending');const prev=v.record.steps.at(-1);if(prev?.reasons.join('|')!==reasons.join('|')){vesselStep(v,'waiting','await-berth',reasons);log('vessel-held',rec.id,reasons.join('; '),{waitReasons:reasons});}}
  }
  while(rtgBusy<s.rtgs){let best:QueuedTruck|undefined,bestQueue:Fifo<QueuedTruck>|undefined;
   // Current-vessel exports may use a dedicated working reserve. General exports cannot starve import or current-vessel export cargo.
   for(const b of blocks){for(const queue of [urgentExport[b],readyImport[b],readyExport[b]]){
    while(queue.peek()&&queue.peek()!.status!=='yard-wait')queue.shift();const q=queue.peek();if(!q)continue;
    if(q.record.direction==='export'&&exportStockNow[b]+exportReserved[b]+q.unit.teu>(q.lot.urgent?exportQuota[b]:exportGeneralQuota[b])){setTruckHold(q,[b+' export storage envelope reserved for current work']);continue;}
    const urgent=q.record.direction==='export'&&!!q.lot.urgent,bestUrgent=best?.record.direction==='export'&&!!best.lot.urgent;
    if(!best||(urgent&&!bestUrgent)||(urgent===!!bestUrgent&&(q.record.yardArrivedAt!<best.record.yardArrivedAt!||(q.record.yardArrivedAt===best.record.yardArrivedAt&&q.record.id<best.record.id)))){best=q;bestQueue=queue;}
   }}
   if(!best||!bestQueue)break;bestQueue.shift();if(!serviceYard(best))throw Error('Yard dispatch selected ineligible resource');}
  while(approach.length&&staging<450)stage(approach.shift()!);
  if(approach.length)setTruckHold(approach.peek()!,['Staging capacity exhausted']);
  while(gateIn.length&&startGate(gateIn.peek()!,'in'))gateIn.shift();
  while(gateOut.length&&startGate(gateOut.peek()!,'out'))gateOut.shift();
  if(staging<0||staging>450||rtgBusy<0||rtgBusy>s.rtgs||headBusy<0||headBusy>s.headTrucks||rtgPool.size!==rtgBusy||headPool.size!==headBusy)resourceViolation=true;
 }
 while(heap.length){t=heap.peek()!.time;if(t>horizonSec)break;do{while(heap.length&&heap.peek()!.time===t){if(++operations>operationCap)throw Error('Run event budget exhausted; reduce workload');heap.pop()!.fn();}dispatch();}while(heap.length&&heap.peek()!.time===t);if(t<windowSec){for(const k of ['entry','yard','exit'] as const)if(queueNow[k]>peakQueues[k]){peakQueues[k]=queueNow[k];peakQueueAt[k]=t;}}}
 // Final waits after the bounded continuation are retained in record trajectories.
 const metrics=project({scenario:s,windowSec,horizonSec,vessels,trucks,stock,capacities,throughput,ledger,peakQueues} as Run);
 const actualPlanned=loads.reduce((a,b)=>a+b,0),activeStock=Object.values(stockNow).reduce((a,b)=>a+b,0),importInProcess=dischargedImport-receivedImport,unprocessed=actualPlanned-throughputCount;
 const importStock=receivedImport-deliveredImport,exportStock=exportReceived-exportHandled-exportInTransit;
 const arrived=trucks.filter(x=>x.arrival<=horizonSec).length,exited=trucks.filter(x=>x.exit!=null&&!x.rejected).length,rejected=trucks.filter(x=>x.exit!=null&&x.rejected).length,open=trucks.filter(x=>x.arrival<=horizonSec&&x.exit==null).length;
 const plannedImport=allLots.reduce((a,l)=>a+l.teu,0),plannedExport=actualPlanned-plannedImport;
 const invariantSummary={cargoConserved:dischargedImport===deliveredImport+importStock+importInProcess&&exportReceived===exportHandled+exportStock+exportInTransit&&activeStock===importStock+exportStock,workloadConserved:actualPlanned===dischargedImport+exportHandled+unprocessed,truckConserved:arrived===exited+rejected+open,resourcesWithinBounds:!resourceViolation,plannedTeu:actualPlanned,plannedImport,plannedExport,unallocatedTeu:s.teu-actualPlanned,dischargedImport,receivedImport,deliveredImport,importStock,exportReceived,exportHandled,exportStock,exportInTransit,exportPending:plannedExport-exportHandled,activeStock,inProcess:importInProcess+exportInTransit,unprocessed,arrived,exited,rejected,open,stagingPeak,operations,events:ledger.length,plannedTruckVisits:plannedVisits,individualTruckVisits:trucks.length,totalTruckSteps:trucks.reduce((a,x)=>a+x.steps.length,0)};
 if(!invariantSummary.cargoConserved||!invariantSummary.workloadConserved||!invariantSummary.truckConserved||!invariantSummary.resourcesWithinBounds||exportStock<0||importStock<0||exportHandled>exportReceived)throw Error('Simulation conservation invariant failed');
 const run:Run={scenario:s,modelVersion:MODEL_VERSION,eventSchemaVersion:'event.v2',rngAlgorithm:'keyed fnv1a32 + avalanche',caseVersion:CASE_VERSION,configHash:configHash(s),windowSec,horizonSec,ledger,vessels,trucks,stock,capacities,throughput,metrics,bookmarks:[],assumptions:ASSUMPTIONS,invariants:invariantSummary,peakQueues,traceMode:'Complete per-truck trajectories; compact audit ledger logs vessel/cargo batch events plus first visit per batch/direction.'};
 // Bookmark finds an actual waiting call with an idle incompatible berth, not a hard-coded time.
 const candidates=ledger.filter(e=>e.kind==='vessel-held'&&e.timeSec<windowSec);
 for(const e of candidates){const v=vessels.find(v=>v.id===e.subjectId)!;if(!v.eligible.length)continue;const compatibleBusy=v.eligible.every(id=>!s.berths.includes(id)||vessels.some(x=>x.berth===id&&x.assigned!=null&&x.assigned<=e.timeSec&&(x.released==null||x.released>e.timeSec)));const idleIncompatible=BERTHS.some(b=>s.berths.includes(b.id)&&!v.eligible.includes(b.id)&&!vessels.some(x=>x.berth===b.id&&x.assigned!=null&&x.assigned<=e.timeSec&&(x.released==null||x.released>e.timeSec)));if(compatibleBusy&&idleIncompatible){run.bookmarks.push({id:'incompatible',label:'Open berth, waiting ship',timeSec:e.timeSec,subjectId:v.id,detail:'Compatible berths occupied; an open berth is physically or operationally incompatible.'});break;}}
 if(!run.bookmarks.length&&candidates.length){const e=candidates.find(e=>e.waitReasons?.some(r=>r.includes('occupied')))||candidates[0];run.bookmarks.push({id:'vessel-wait',label:'Inspect modeled vessel wait',timeSec:e.timeSec,subjectId:e.subjectId,detail:e.detail});}
 const linked=ledger.find(e=>e.kind==='yard-retrieval-start'&&e.timeSec<windowSec);if(linked)run.bookmarks.push({id:'linked-truck',label:'Follow a cargo pickup',timeSec:linked.timeSec,subjectId:linked.subjectId,detail:'Trace from quay batch through yard receipt and release to linked pickup.'});
 const exp=ledger.find(e=>e.kind==='yard-delivery-start'&&e.timeSec<windowSec);if(exp)run.bookmarks.push({id:'export-truck',label:'Follow an export delivery',timeSec:exp.timeSec,subjectId:exp.subjectId,detail:'Trace export truck arrival, actual yard deposit, internal tractor movement and assigned vessel loading.'});
 for(const direction of ['import','export'] as const){const moving=trucks.find(x=>x.direction===direction&&x.steps.some(a=>a.status==='road-to-yard'&&a.end!<windowSec));const step=moving?.steps.find(a=>a.status==='road-to-yard');if(moving&&step?.end)run.bookmarks.push({id:direction+'-motion',label:direction==='import'?'Watch an import truck travel':'Watch a loaded export truck travel',subjectId:moving.id,timeSec:Math.floor((step.t+step.end)/2),detail:'Actual timed road-to-yard leg, follow the truck camera to its assigned yard block.'});}
 for(const k of ['entry','yard','exit'] as const)if(peakQueues[k]){run.bookmarks.push({id:k==='entry'?'gate-queue':k==='yard'?'yard-queue':'exit-queue',label:k==='entry'?'Inspect the entry queue peak':k==='yard'?'Inspect the yard queue peak':'Inspect the exit queue peak',timeSec:peakQueueAt[k],detail:'Actual modeled queue peak: '+peakQueues[k]+' waiting individual trucks.'});}
 const held=ledger.find(e=>e.kind==='quay-held'&&e.timeSec<windowSec);if(held)run.bookmarks.push({id:'yard-pressure',label:'Quay blocked by yard',timeSec:held.timeSec,subjectId:held.subjectId,detail:held.detail});
 const truckHold=ledger.find(e=>e.kind==='truck-hold'&&e.timeSec<windowSec);if(truckHold)run.bookmarks.push({id:'truck-pressure',label:'Truck queue pressure',timeSec:truckHold.timeSec,subjectId:truckHold.subjectId,detail:truckHold.detail});
 // Sample at most 120 cuts for a scene showing multiple genuinely active domains.
 let overview: {score:number;timeSec:number;subjectId?:string;detail:string}|undefined;
 if(vessels.length){const stride=Math.max(HOUR,Math.ceil(windowSec/120));for(let q=stride;q<windowSec;q+=stride){const ss=snapshotAt(run,q),waiting=ss.vessels.filter(v=>v.status==='waiting'),open=ss.berths.filter(b=>b.status==='open'),focus=waiting.find(v=>open.some(b=>!v.eligible.includes(b.id)))??waiting[0],teu=ss.yardBlocks.reduce((a,b)=>a+b.stock,0),groups=ss.queueCounters.trucks;
  const score=(focus?100:0)+(open.length?30:0)+(focus&&open.some(b=>!focus.eligible.includes(b.id))?60:0)+(teu>0?15:0)+(groups>0?25:0)+Math.min(20,teu/400)+Math.min(20,groups/12)+Math.min(12,ss.vessels.length*2);
  if(!overview||score>overview.score)overview={score,timeSec:q,subjectId:focus?.id,detail:`Computed cut: ${waiting.length} waiting vessel(s), ${open.length} open berth(s), ${groups} active individual truck visits, ${teu.toLocaleString('en-US')} TEU stock.`};
 }}
 if(overview)run.bookmarks.push({id:'overview',label:'Active port overview',timeSec:overview.timeSec,subjectId:overview.subjectId,detail:overview.detail});
 run.bookmarks.push({id:'month-end',label:'End of accounting month',timeSec:windowSec-1,detail:'Half-open calendar boundary; unfinished work remains visible.'});
 ledger.forEach(e=>{Object.freeze(e.sourceOrAssumptionIds);if(e.waitReasons)Object.freeze(e.waitReasons);Object.freeze(e);});Object.freeze(ledger);
 return run;
}
const mean=(a:number[])=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
const percentile=(a:number[],p:number)=>a.length?[...a].sort((x,y)=>x-y)[Math.max(0,Math.ceil(a.length*p)-1)]:null;
function weightedMean(a:{value:number;count:number}[]){const n=a.reduce((x,y)=>x+y.count,0);return n?a.reduce((x,y)=>x+y.count*y.value,0)/n:null;}
function weightedP90(a:{value:number;count:number}[]){const n=a.reduce((x,y)=>x+y.count,0);if(!n)return null;let c=0;for(const x of [...a].sort((x,y)=>x.value-y.value)){c+=x.count;if(c>=Math.ceil(.9*n))return x.value;}return null;}
function valueAt(a:StockPoint[],t:number){return lastAt(a,t,x=>x.timeSec)?.stock??0;}
function stockArea(a:StockPoint[],end:number){let area=0,prev=0,value=0;for(const p of a){if(p.timeSec>=end)break;area+=(p.timeSec-prev)*value;prev=p.timeSec;value=p.stock;}return area+(end-prev)*value;}
export function project(run:Run):Metrics {
 const w=run.windowSec,h=run.horizonSec,v=run.vessels.filter(x=>x.ata<w),tx=run.trucks.filter(x=>x.arrival<w),done=tx.filter(x=>x.exit!==null&&!x.rejected),rejected=tx.filter(x=>x.exit!==null&&x.rejected);
 const wait=v.filter(x=>x.atb!==null).map(x=>(x.atb!-x.ata)/HOUR),trt=v.filter(x=>x.atd!==null).map(x=>(x.atd!-x.ata)/HOUR);
 const weighted=(fn:(x:Truck)=>number)=>done.map(x=>({value:fn(x)/60,count:x.count}));const tt=weighted(x=>x.exit!-x.arrival);
 const occupied=v.reduce((a,x)=>a+(x.atb==null||x.atb>=w?0:Math.max(0,Math.min(w,x.released??h)-x.atb)),0)/HOUR,available=w/HOUR*run.scenario.berths.length;
 const stockEvents=Object.entries(run.stock).flatMap(([id,a])=>a.slice(1).map((x,i)=>({t:x.timeSec,d:x.stock-a[i].stock,id}))).sort((a,b)=>a.t-b.t);let peak=0,cur=0;for(let i=0;i<stockEvents.length;){const time=stockEvents[i].t;if(time>=w)break;while(i<stockEvents.length&&stockEvents[i].t===time)cur+=stockEvents[i++].d;peak=Math.max(peak,cur);}
 let rtgSec=0,headSec=0,entrySec=0,exitSec=0,pilotSec=0,tugSec=0,quaySec=0,quayHeldSec=0;
 for(const x of v){for(let i=0;i<x.steps.length;i++){const a=x.steps[i],duration=Math.max(0,Math.min(w,x.steps[i+1]?.t??h)-a.t);if(!duration)continue;rtgSec+=duration*(a.rtgs??0);headSec+=duration*(a.heads??0);if(a.status==='inbound'||a.status==='outbound'){pilotSec+=duration;tugSec+=duration*(x.kind==='Ocean-going'?2:1);}if(a.phase==='quay-working'){const b=BERTHS.find(b=>b.id===a.berth);quaySec+=duration*((b?.cranes??0)+(b?.mhc??0));}if(a.phase==='await-yard'||a.phase==='await-export')quayHeldSec+=duration;}}
 for(const x of tx){for(let i=0;i<x.steps.length;i++){const a=x.steps[i],duration=Math.max(0,Math.min(w,x.steps[i+1]?.t??h)-a.t);if(!duration)continue;rtgSec+=duration*(a.rtgs??0);if(a.status==='gate-in')entrySec+=duration*(a.lanes?.length??0);if(a.status==='gate-out')exitSec+=duration*(a.lanes?.length??0);}}
 const util=(seconds:number,n:number)=>n?100*seconds/(n*w):null;const quayN=BERTHS.filter(b=>run.scenario.berths.includes(b.id)).reduce((a,b)=>a+b.cranes+b.mhc,0);
 const total=(arr:Truck[])=>arr.length,area=Object.values(run.stock).reduce((a,x)=>a+stockArea(x,w),0),truckOpen=total(tx)-total(done)-total(rejected);
 const settled=(direction:CargoDirection)=>tx.filter(x=>x.direction===direction&&x.yardEnd!==undefined&&x.yardEnd<w&&!x.rejected).reduce((a,x)=>a+x.teu,0);
 const exportLoaded=run.ledger.filter(e=>e.kind==='quay-batch'&&e.timeSec<w&&e.detail.includes(' export TEU loaded')).reduce((a,e)=>a+(e.quantity??0),0);
 const plannedExport=run.vessels.reduce((a,x)=>a+Math.ceil(x.teu/2),0),directional=(dir:CargoDirection,rows:Truck[])=>rows.filter(x=>x.direction===dir).length;
 const road=(x:Truck)=>(x.approachReadyAt!-x.approachMovementAt!)+(x.stagingReadyAt!-x.stagingAt!)+(x.yardArrivedAt!-x.gateInEnd!)+(x.exitArrivedAt!-x.yardEnd!)+(x.exit!-x.gateOutEnd!);
 const waitApproach=(x:Truck)=>(x.approachMovementAt!-x.arrival)+(x.stagingAt!-x.approachReadyAt!),waitEntry=(x:Truck)=>x.gateInStart!-x.stagingReadyAt!,waitYard=(x:Truck)=>x.yardStart!-x.yardArrivedAt!,waitExit=(x:Truck)=>x.gateOutStart!-x.exitArrivedAt!;
 return {callsArrived:v.length,callsBerthed:v.filter(x=>x.atb!=null&&x.atb<w).length,callsCompleted:v.filter(x=>x.atd!=null&&x.atd<w).length,meanWaitH:mean(wait),meanTrtH:mean(trt),p90WaitH:percentile(wait,.9),borPct:occupied/(5*w/HOUR)*100,meanTruckMin:weightedMean(tt),p90TruckMin:weightedP90(tt),truckArrived:total(tx),truckExited:total(done),truckOpen,peakYardTeu:peak,meanYorPct:area/(13500*w)*100,throughputTeu:valueAt(run.throughput,w-1),endStock:Object.values(run.stock).reduce((a,x)=>a+valueAt(x,w-1),0),openCalls:v.filter(x=>x.atd==null||x.atd>=w).length,vesselWaitHours:wait.reduce((a,b)=>a+b,0),truckWaitHours:done.reduce((a,x)=>a+(waitApproach(x)+waitEntry(x)+waitYard(x)+waitExit(x))/HOUR,0),meanApproachMin:weightedMean(weighted(waitApproach)),meanGateInWaitMin:weightedMean(weighted(waitEntry)),meanYardWaitMin:weightedMean(weighted(waitYard)),meanGateOutWaitMin:weightedMean(weighted(waitExit)),meanInsideMin:weightedMean(weighted(x=>x.exit!-x.gateInStart!)),berthOccupiedH:occupied,berthAvailableH:available,availableBorPct:available?occupied/available*100:null,truckRejected:total(rejected),unservedCalls:v.filter(x=>x.atd==null).length,truckOpenAtMonthEnd:total(tx.filter(x=>x.exit==null||x.exit>=w)),truckExitedInMonth:total(done.filter(x=>x.exit!<w)),truckRejectedInMonth:total(rejected.filter(x=>x.exit!<w)),unallocatedTeu:run.scenario.teu-run.vessels.reduce((a,x)=>a+x.teu,0),rtgBusyHours:rtgSec/HOUR,headTruckBusyHours:headSec/HOUR,entryLaneBusyHours:entrySec/HOUR,exitLaneBusyHours:exitSec/HOUR,pilotBusyHours:pilotSec/HOUR,tugBusyHours:tugSec/HOUR,quayEquipmentBusyHours:quaySec/HOUR,rtgUtilPct:util(rtgSec,run.scenario.rtgs),headTruckUtilPct:util(headSec,run.scenario.headTrucks),entryUtilPct:util(entrySec,run.scenario.inLanes),exitUtilPct:util(exitSec,run.scenario.outLanes),pilotUtilPct:util(pilotSec,run.scenario.pilots),tugUtilPct:util(tugSec,run.scenario.tugs),quayEquipmentUtilPct:util(quaySec,quayN),quayHeldHours:quayHeldSec/HOUR,openVesselWaitHoursAtMonthEnd:v.filter(x=>x.atb==null||x.atb>=w).reduce((a,x)=>a+(w-x.ata)/HOUR,0),openTruckTimeHoursAtMonthEnd:tx.filter(x=>x.exit==null||x.exit>=w).reduce((a,x)=>a+x.count*(w-x.arrival)/HOUR,0),importTruckArrived:directional('import',tx),exportTruckArrived:directional('export',tx),importTruckExited:directional('import',done),exportTruckExited:directional('export',done),importTruckOpen:directional('import',tx.filter(x=>x.exit===null)),exportTruckOpen:directional('export',tx.filter(x=>x.exit===null)),importDeliveredTeu:settled('import'),exportReceivedTeu:settled('export'),exportLoadedTeu:exportLoaded,exportPendingTeu:plannedExport-exportLoaded,meanRoadMin:weightedMean(weighted(road)),peakEntryQueue:run.peakQueues?.entry??0,peakYardQueue:run.peakQueues?.yard??0,peakExitQueue:run.peakQueues?.exit??0};
}
const progress=(t:number,start:number,end?:number)=>end!==undefined&&end>start?Math.max(0,Math.min(1,(t-start)/(end-start))):0;
export function snapshotAt(run:Run,timeSec:number):Snapshot{
 const t=Math.max(0,Math.min(run.horizonSec,Math.round(timeSec))),vessels:SnapshotVessel[]=[],trucks:SnapshotTruck[]=[],internalTractors:SnapshotTractor[]=[];
 const rtgs:SnapshotRTG[]=Array.from({length:24},(_,slot)=>({id:'RTG-'+pad(slot+1,2),slot,blockId:null,status:slot<run.scenario.rtgs?'idle':'unavailable',task:null,progress:0}));
 let pilotsBusy=0,tugsBusy=0,rtgsBusy=0,headTrucksBusy=0,entryBusy=0,exitBusy=0,ocrBusy=0;const counters={vessels:0,trucks:0,staging:0,gateIn:0,yard:0,gateOut:0,approach:0,stagingWait:0,gateInBusy:0,yardWait:0,retrievalBusy:0,gateOutWait:0,gateOutBusy:0,arrivalRoad:0,meteringWait:0,stagingTransit:0,roadToYard:0,roadToExit:0,departureRoad:0};
 for(const v of run.vessels){const a=lastAt(v.steps,t,x=>x.t);if(!a||a.status==='departed')continue;if(a.status==='waiting')counters.vessels++;if(a.status==='inbound'||a.status==='outbound'){pilotsBusy++;tugsBusy+=v.kind==='Ocean-going'?2:1;}
  rtgsBusy+=a.rtgs??0;headTrucksBusy+=a.heads??0;const p=progress(t,a.t,a.end);
  vessels.push({id:v.id,name:v.name,kind:v.kind,length:v.length,draft:v.draft,teu:v.teu,ata:v.ata,atb:v.atb,atd:v.atd,berth:a.berth,status:a.status,phase:a.phase,reasons:a.reasons,progress:p,handled:a.handled,eligible:v.eligible,anchorSlot:v.anchorSlot??0,stepStartedAt:a.t,stepEndsAt:a.end??null,direction:a.direction??null,lotId:a.lotId,blockId:a.blockId,cargoId:a.cargoIds?.[Math.min((a.cargoIds?.length??1)-1,Math.floor(p*(a.cargoIds?.length??1)))]});
  if(a.phase==='internal-transfer'&&a.tractorIds&&a.cargoIds&&a.blockId&&a.berth&&a.direction&&a.end){
   const n=a.tractorIds.length;for(let i=0;i<n;i++){const slot=a.tractorIds[i],ids=a.cargoIds.filter((_,j)=>j%n===i);if(!ids.length)continue;const c=Math.min(ids.length-1,Math.floor(p*ids.length)),q=p*ids.length-c,phases=(a.direction==='import'?['quay-load','road-to-yard','yard-unload','return-to-quay']:['yard-load','road-to-quay','quay-unload','return-to-yard']) as SnapshotTractor['phase'][];
    const segments=[0,.14,.45,.68,1],k=q<segments[1]?0:q<segments[2]?1:q<segments[3]?2:3;
    internalTractors.push({id:'HT-'+pad(slot+1,2),slot,berthId:a.berth,blockId:a.blockId,phase:phases[k],progress:Math.max(0,Math.min(1,(q-segments[k])/(segments[k+1]-segments[k]))),loaded:k===1||k===2,cargoId:ids[c],direction:a.direction,cycle:c,lotId:a.lotId!,stepStartedAt:a.t,stepEndsAt:a.end});
   }
   a.rtgIds?.forEach((slot,i)=>{if(rtgs[slot])rtgs[slot]={...rtgs[slot],blockId:a.blockId!,status:'working',task:a.direction==='import'?'internal-receipt':'internal-dispatch',progress:p,truckingId:internalTractors.find(x=>x.slot===a.tractorIds![i%a.tractorIds!.length])?.id,cargoId:a.cargoIds![Math.min(a.cargoIds!.length-1,Math.floor(p*a.cargoIds!.length))]};});
  }
 }
 for(const x of run.trucks){if(x.arrival>t||x.exit!==null&&x.exit<=t)continue;const a=lastAt(x.steps,t,v=>v.t);if(!a||a.status==='exited'||a.status==='rejected')continue;const j=x.steps.indexOf(a),immediate=x.steps[j+1],next=immediate?lastAt(x.steps,immediate.t,v=>v.t):undefined;
  counters.trucks++;if(a.status==='staging-transit'||a.status==='staging'||a.status==='gate-in')counters.staging++;if(a.status==='gate-in'||a.status==='staging')counters.gateIn++;if(a.status==='yard-wait'||a.status==='retrieving')counters.yard++;if(a.status==='gate-out'||a.status==='gate-out-wait')counters.gateOut++;
  const stageKey=({'arrival-approach':'arrivalRoad','approach':'approach','staging-transit':'stagingTransit','staging':'stagingWait','gate-in':'gateInBusy','road-to-yard':'roadToYard','yard-wait':'yardWait','retrieving':'retrievalBusy','road-to-exit':'roadToExit','gate-out-wait':'gateOutWait','gate-out':'gateOutBusy','departure-road':'departureRoad'} as const)[a.status];if(a.status==='arrival-approach'&&a.movementStartAt!==undefined&&a.movementStartAt>t)counters.meteringWait++;else counters[stageKey]++;
  rtgsBusy+=a.rtgs??0;if(a.status==='gate-in'){entryBusy+=a.lanes?.length??0;ocrBusy+=a.lanes?.filter(i=>i<run.scenario.ocrLanes).length??0;}if(a.status==='gate-out')exitBusy+=a.lanes?.length??0;
  const p=progress(t,a.movementStartAt??a.t,a.end);
  a.rtgIds?.forEach(slot=>{if(rtgs[slot])rtgs[slot]={...rtgs[slot],blockId:x.blockId,status:'working',task:x.direction==='import'?'pickup':'dropoff',progress:p,truckingId:x.id,cargoId:x.cargoId};});
  trucks.push({id:x.id,vesselId:x.vesselId,blockId:x.blockId,lotId:x.lotId,cargoId:x.cargoId,direction:x.direction,loaded:a.loaded,status:a.status,count:1,teu:x.teu,progress:p,arrival:x.arrival,exit:x.exit,reasons:a.reasons??(a.status==='approach'?['Await staging slot']:a.status==='staging'?['Await inbound gate lane']:a.status==='yard-wait'?['Await eligible '+(x.direction==='import'?'retrieval':'delivery')+' and RTG dispatch']:a.status==='gate-out-wait'?['Await exit gate lane']:[]),stepStartedAt:a.t,stepEndsAt:a.end??null,lane:a.lane,serviceSlot:a.serviceSlot,queueEnteredAt:a.queueEnteredAt,routeEndRank:next?.queueRankAtEntry,nextStatus:next?.status,routeStartRank:a.status==='staging-transit'?0:x.steps[j-1]?.queueRankAtEntry,nextLane:next?.lane,nextServiceSlot:next?.serviceSlot,movementStartAt:a.movementStartAt});
 }
 // Live physical ranks are reconstructed from recorded waiting-stage entry clocks; current-holder priority can bypass a held non-eligible yard appointment.
 const groups=new Map<string,SnapshotTruck[]>();for(const x of trucks){const key=x.status==='arrival-approach'&&x.movementStartAt!==undefined&&x.movementStartAt>t?'metering':x.status==='yard-wait'?'yard-'+x.blockId:x.status==='approach'||x.status==='staging'||x.status==='gate-out-wait'?x.status:null;if(key){const rows=groups.get(key)??[];rows.push(x);groups.set(key,rows);}}
 for(const rows of groups.values()){rows.sort((a,b)=>(a.queueEnteredAt??a.stepStartedAt)-(b.queueEnteredAt??b.stepStartedAt)||a.id.localeCompare(b.id));rows.forEach((x,i)=>x.queueRank=i);}
 const berths=BERTHS.map(b=>{const v=vessels.find(x=>x.berth===b.id&&(x.status==='inbound'||x.status==='berthed'));return {id:b.id,vesselId:v?.id??null,status:(!run.scenario.berths.includes(b.id)?'closed':v?'occupied':'open') as 'open'|'occupied'|'closed'};});
 const cranes:Snapshot['cranes']=[];for(const b of BERTHS){const v=vessels.find(x=>x.berth===b.id&&x.status==='berthed');for(let i=0;i<b.cranes+b.mhc;i++)cranes.push({id:(b.cranes?'QC':'MHC')+'-'+b.id+'-'+(i+1),berthId:b.id,status:!run.scenario.berths.includes(b.id)?'unavailable':!v?'idle':v.phase==='quay-working'?'working':'held',progress:v?.phase==='quay-working'?v.progress:0,direction:v?.phase==='quay-working'?v.direction:null,cargoId:v?.phase==='quay-working'?v.cargoId:undefined});}
 return {timeSec:t,vessels,berths,trucks,internalTractors,rtgs,yardBlocks:Object.entries(run.stock).map(([id,a])=>({id,capacity:run.capacities[id],stock:valueAt(a,t)})),queueCounters:counters,yardResources:{rtgsBusy,rtgsAvailable:run.scenario.rtgs,headTrucksBusy,headTrucksAvailable:run.scenario.headTrucks},gateResources:{entryBusy,entryAvailable:run.scenario.inLanes,exitBusy,exitAvailable:run.scenario.outLanes,ocrBusy},activeRestrictions:t%DAY<run.scenario.channelHours*HOUR?['Assumed daily channel restriction']:[],marineResources:{pilotsBusy,tugsBusy},cranes,throughput:valueAt(run.throughput,t)};
}
function truckTrace(x:Truck):Event[]{
 const pickup=x.direction==='import';const stages:Record<TruckStatus,[string,string,string?]>={
  'arrival-approach':['truck-arrival','Individual modeled '+x.direction+' truck arrived; traversing external approach'],
  approach:['road-approach-complete','External approach complete; waiting to enter staging'],
  'staging-transit':['truck-staging','Staging slot reserved; traveling into terminal approach area','PARKING'],
  staging:['road-staging-complete','At staging; awaiting inbound gate lane','PARKING'],
  'gate-in':['gate-in-start','Inbound gate service started','G-IN'],
  'road-to-yard':['gate-in-complete','Inbound service complete; traveling to '+x.blockId,'G-IN'],
  'yard-wait':['road-yard-arrival','Arrived at '+x.blockId+'; awaiting service eligibility and RTG',x.blockId],
  retrieving:[pickup?'yard-retrieval-start':'yard-delivery-start',(pickup?'Import pickup':'Export deposit')+' service started for '+x.cargoId,x.blockId],
  'road-to-exit':[x.rejected?'pickup-rejected':pickup?'yard-retrieval-complete':'yard-delivery-complete',x.rejected?'Rejected repeat visit; cargo not moved':pickup?'Import unit collected; driving loaded to exit':'Export unit deposited; driving empty to exit',x.blockId],
  'gate-out-wait':['road-exit-arrival','Arrived at outbound queue','G-OUT'],
  'gate-out':['gate-out-start','Outbound gate service started','G-OUT'],
  'departure-road':['gate-out-complete','Outbound check completed; leaving terminal by road','G-OUT'],
  exited:['truck-gate-out','Individual journey completed','G-OUT'],rejected:['truck-rejected-closed','Redundant appointment closed without moving cargo','G-OUT']};
 return x.steps.map((a,i)=>{let [kind,detail,resourceId]=stages[a.status];const sameStage=i>0&&x.steps[i-1].status===a.status;if(sameStage){kind='truck-hold';detail=a.reasons?.join('; ')??'Service state updated';}if(a.lane!==undefined)detail+=' · lane '+(a.lane+1);if(a.serviceSlot!==undefined&&a.status==='retrieving')detail+=' · RTG '+(a.serviceSlot+1);return {id:x.id+'-step-'+i,timeSec:a.t,order:i,kind,subjectId:x.id,resourceId,traceId:x.lotId,detail,quantity:a.status==='road-to-exit'&&!x.rejected?x.teu:undefined,unit:a.status==='road-to-exit'&&!x.rejected?'TEU':undefined,waitReasons:a.reasons,sourceOrAssumptionIds:['assumption.synthetic','assumption.counterfactual','assumption.transport.v2','assumption.custody.v2']};});
}
export function traceFor(run:Run,id:string):Event[]{
 const tr=run.trucks.find(x=>x.id===id),crane=/^(?:QC|MHC)-(B[1-5])-/.exec(id);
 if(tr){const context=run.ledger.filter(e=>(e.subjectId===tr.lotId||e.traceId===tr.lotId)&&!e.subjectId.startsWith('T'));return [...context,...truckTrace(tr)].sort((a,b)=>a.timeSec-b.timeSec||a.order-b.order);}
 if(id.startsWith('L')&&/-(I|E)\d+$/.test(id)){const truck=run.trucks.find(x=>x.cargoId===id);if(truck)return traceFor(run,truck.id);}
 const resource=/^(IN|OUT|HT|RTG)-(\d+)$/.exec(id);
 if(resource){const kind=resource[1],slot=Number(resource[2])-1,rows:Event[]=[];
  const add=(time:number,subjectId:string,eventKind:string,detail:string,traceId?:string)=>rows.push({id:id+'-'+subjectId+'-'+time+'-'+eventKind,timeSec:time,order:rows.length,kind:eventKind,subjectId,resourceId:id,traceId,detail,sourceOrAssumptionIds:['assumption.synthetic','assumption.transport.v2','assumption.custody.v2']});
  if(kind==='IN'||kind==='OUT')for(const x of run.trucks){if((kind==='IN'?x.inLane:x.outLane)!==slot)continue;const start=kind==='IN'?x.gateInStart:x.gateOutStart,end=kind==='IN'?x.gateInEnd:x.gateOutEnd;if(start!==undefined)add(start,x.id,'resource-lease-start','Lane assigned to individual '+x.direction+' truck',x.lotId);if(end!==undefined&&end<=run.horizonSec)add(end,x.id,'resource-lease-end','Lane released at road departure',x.lotId);}
  else{for(const v of run.vessels)for(let i=0;i<v.steps.length;i++){const a=v.steps[i];if(a.phase!=='internal-transfer'||!(kind==='HT'?a.tractorIds:a.rtgIds)?.includes(slot))continue;add(a.t,v.id,'resource-lease-start','Internal '+a.direction+' transfer: '+a.lotId+' at '+a.blockId,a.lotId);if(v.steps[i+1]&&a.end!==undefined&&a.end<=run.horizonSec)add(a.end,v.id,'resource-lease-end','Internal transfer completed',a.lotId);}
   if(kind==='RTG')for(const x of run.trucks){if(x.serviceSlot!==slot||x.rejected)continue;if(x.yardStart!==undefined)add(x.yardStart,x.id,'resource-lease-start','Individual '+(x.direction==='import'?'pickup':'delivery')+' operation at '+x.blockId,x.lotId);if(x.yardEnd!==undefined&&x.yardEnd<=run.horizonSec)add(x.yardEnd,x.id,'resource-lease-end','Individual yard service completed',x.lotId);}}
  return rows.sort((a,b)=>a.timeSec-b.timeSec||(a.kind===b.kind?0:a.kind==='resource-lease-end'?-1:1)||a.order-b.order);
 }
 return run.ledger.filter(e=>e.subjectId===id||e.resourceId===id||e.traceId===id||(id==='GATES'&&(/^(gate-|truck-gate-out|truck-rejected-closed)/).test(e.kind))||(id==='PARKING'&&(e.kind==='truck-staging'||e.kind==='gate-in-complete'||e.waitReasons?.some(x=>x.includes('Staging capacity'))))||(id==='PILOTS'&&((/^(marine-grant|atb|atd|berth-release|departure-held|channel-)/).test(e.kind)||(e.kind==='vessel-held'&&e.waitReasons?.some(r=>/pilot|tug|channel/i.test(r)))))||(id==='RTG'&&(/^(yard-|internal-transfer|quay-held|export-held)/).test(e.kind))||(crane&&e.resourceId===crane[1]&&(/^(quay-|vessel-work-complete)/).test(e.kind)));
}
export function compare(reference:Run,scenario:Run){const a=reference.scenario,b=scenario.scenario;const changed=['month','seed','calls','teu','oceanShare','truckDemand'].filter(k=>a[k as keyof Scenario]!==b[k as keyof Scenario]);const matched=changed.length===0;const metrics=Object.fromEntries(Object.keys(reference.metrics).map(key=>{const x=reference.metrics[key as keyof Metrics],y=scenario.metrics[key as keyof Metrics];return [key,{reference:x,scenario:y,delta:x==null||y==null?null:y-x}];}));return {matched,reason:matched?'Same planned keyed vessel identities, seed, workload and pickup rules; realized visits and completion subsets may differ.':`Unmatched population or seed: ${changed.join(', ')}`,metrics};}
