import test from 'node:test'
import assert from 'node:assert/strict'
import {entryLanes,exitLanes,roadNetwork,stagingSlot,STAGING_CAPACITY,VEHICLE_PITCH,parkingGeo,yardAccess,yardGeo,world,berthGeo,APPROACH_ROWS,APPROACH_LANES} from '../src/portGeometry.ts'
import {pathPose,pathLength,positionTrucks,positionVessels,positionTractors,queueLabels,truckPath,anchorPoint,projectActors} from '../src/portMotion.ts'
import type {Snapshot} from '../src/model.ts'
const truck=(id:string,extra:Record<string,unknown>={})=>({id,vesselId:'V1',blockId:'Y1',lotId:'LOT1',cargoId:'C1',status:'staging',count:1,teu:2,arrival:10,exit:null,reasons:[],progress:0,direction:'import',loaded:false,...extra})
const vessel=(id:string,extra:Record<string,unknown>={})=>({id,name:id,kind:'Feeder',length:220,draft:9,teu:100,ata:10,atb:null,atd:null,berth:'B2',status:'waiting',phase:'await-berth',reasons:[],progress:0,handled:0,eligible:['B2'],...extra})
const snap=(trucks:unknown[]=[],vessels:unknown[]=[],internalTractors:unknown[]=[])=>({timeSec:100,trucks,vessels,internalTractors}) as Snapshot
const near=(a:number,b:number,eps=1e-9)=>assert.ok(Math.abs(a-b)<eps,`${a} != ${b}`)
const samePoint=(a:{x:number;z:number},b:{x:number;z:number})=>{near(a.x,b.x);near(a.z,b.z)}
test('terminal lane geometry matches 10 inbound, 8 outbound and 450 staging slots',()=>{
 assert.deepEqual(entryLanes.map(x=>x.id),Array.from({length:10},(_,i)=>`IN-${String(i+1).padStart(2,'0')}`));assert.equal(exitLanes.length,8)
 assert.ok(entryLanes.at(-1)!.x<exitLanes[0].x)
 const seen=new Set<string>()
 for(let rank=0;rank<STAGING_CAPACITY;rank++){
  const [x,z]=stagingSlot(rank);assert.ok(x>parkingGeo.x-parkingGeo.width/2&&x<parkingGeo.x+parkingGeo.width/2);assert.ok(z>parkingGeo.z-parkingGeo.depth/2&&z<parkingGeo.z+parkingGeo.depth/2);seen.add(`${x.toFixed(5)},${z.toFixed(5)}`)
 }
 assert.equal(STAGING_CAPACITY,450);assert.equal(seen.size,450);assert.ok(roadNetwork.length>70)
 for(const r of roadNetwork){assert.ok(r.points.length>=2&&r.width>0);for(const p of r.points)assert.ok(p[0]>=world.x0&&p[0]<=world.x1&&p[1]>=0&&p[1]<=world.z1)}
})
test('distance-proportional continuous pose and direction conventions',()=>{
 const points=[[0,0],[6,0],[6,-8]] as const
 near(pathLength(points),14);samePoint(pathPose(points,0),{x:0,z:0});samePoint(pathPose(points,1),{x:6,z:-8});samePoint(pathPose(points,.5),{x:6,z:-1})
 near(pathPose([[0,0],[0,-8]],.5).angle,Math.PI/2);near(pathPose([[0,0],[0,8]],.5).angle,-Math.PI/2)
 const before=pathPose(points,(6-1e-7)/14),after=pathPose(points,(6+1e-7)/14)
 assert.ok(Math.hypot(before.x-after.x,before.z-after.z)<1e-4);assert.ok(Math.abs(before.angle-after.angle)<1e-4)
})
test('actual ranks, not array order, map to disjoint queue positions',()=>{
 const ts=Array.from({length:450},(_,i)=>truck(`T${i}`,{queueRank:i})).reverse()
 const poses=positionTrucks(snap(ts));assert.equal(poses.length,450)
 for(const p of poses){assert.equal(p.queue,'staging');assert.ok(!p.overflow);const slot=stagingSlot(p.rank!);near(p.x,slot[0]);near(p.z,slot[1])}
 const xy=new Set(poses.map(p=>`${p.x.toFixed(4)},${p.z.toFixed(4)}`));assert.equal(xy.size,450)
 near(stagingSlot(18)[1]-stagingSlot(0)[1],VEHICLE_PITCH)
 const q=queueLabels(snap(ts))[0];assert.equal(q.count,450);assert.equal(q.visible,450);assert.equal(q.overflow,0)
})
test('finite overflow slots are explicitly disclosed, never piled into visible geometry',()=>{
 const n=APPROACH_ROWS*APPROACH_LANES+9
 const ts=Array.from({length:n},(_,i)=>truck(`T${i}`,{status:'approach',queueRank:i}))
 const poses=positionTrucks(snap(ts)),labels=queueLabels(snap(ts)),overflow=poses.filter(p=>p.overflow)
 assert.equal(overflow.length,9);assert.equal(new Set(poses.map(p=>`${p.x},${p.z}`)).size,n);assert.equal(labels[0].count,n);assert.equal(labels[0].overflow,9)
 const yard=yardAccess.Y1.queue.length
 const yardTs=Array.from({length:yard+3},(_,i)=>truck(`Y${i}`,{status:'yard-wait',queueRank:i}))
 const y=positionTrucks(snap(yardTs));assert.equal(y.filter(p=>p.overflow).length,3);assert.equal(new Set(y.map(p=>`${p.x},${p.z}`)).size,yard+3)
})
test('gate service exit equals next road start; recorded destination rank and bay produce exact endpoints',()=>{
 const lane=5,slot=8,id='T';
 const gate=positionTrucks(snap([truck(id,{status:'gate-in',lane,progress:1})]))[0]
 const road0=positionTrucks(snap([truck(id,{status:'road-to-yard',lane,progress:0,routeEndRank:18})]))[0];samePoint(gate,road0)
 const road1=positionTrucks(snap([truck(id,{status:'road-to-yard',lane,progress:1,routeEndRank:18})]))[0]
 const wait=positionTrucks(snap([truck(id,{status:'yard-wait',queueRank:18})]))[0];samePoint(road1,wait)
 const direct=positionTrucks(snap([truck(id,{status:'road-to-yard',lane,progress:1,nextServiceSlot:slot})]))[0]
 const service=positionTrucks(snap([truck(id,{status:'retrieving',serviceSlot:slot})]))[0];samePoint(direct,service)
 const outbound0=positionTrucks(snap([truck(id,{status:'road-to-exit',serviceSlot:slot,progress:0})]))[0];samePoint(service,outbound0)
 const outGate=positionTrucks(snap([truck(id,{status:'gate-out',lane:2,progress:1})]))[0]
 const depart=positionTrucks(snap([truck(id,{status:'departure-road',lane:2,progress:0})]))[0];samePoint(outGate,depart)
})
test('anchorage lease persists through inbound and berth departure starts moored',()=>{
 const a=positionVessels(snap([], [vessel('V',{anchorSlot:5})]))[0],b=positionVessels(snap([], [vessel('V',{status:'inbound',anchorSlot:5,progress:0})]))[0];samePoint(a,b)
 const moored=positionVessels(snap([], [vessel('V',{status:'berthed'})]))[0],inbound=positionVessels(snap([], [vessel('V',{status:'inbound',anchorSlot:5,progress:1})]))[0],outbound=positionVessels(snap([], [vessel('V',{status:'outbound',progress:0})]))[0]
 samePoint(moored,inbound);samePoint(moored,outbound);near(inbound.angle,0)
 assert.equal(moored.x,berthGeo[1].x)
 assert.deepEqual(anchorPoint(0),[-54,-43]);assert.notDeepEqual(anchorPoint(4),anchorPoint(0))
})
test('leased internal tractors have stable bay, continuous transfer and cargo state',()=>{
 const t={id:'H03',berthId:'B5',blockId:'Y5',slot:27,direction:'import',loaded:true,cargoId:'C1',cycle:0,progress:0,phase:'quay-load'}
 const q=positionTractors(snap([],[],[t]))[0],road0=positionTractors(snap([],[],[{...t,phase:'road-to-yard'}]))[0];samePoint(q,road0)
 const end=positionTractors(snap([],[],[{...t,phase:'road-to-yard',progress:1}]))[0],unload=positionTractors(snap([],[],[{...t,phase:'yard-unload'}]))[0];samePoint(end,unload)
 const return0=positionTractors(snap([],[],[{...t,loaded:false,phase:'return-to-quay'}]))[0];samePoint(unload,return0);assert.equal(return0.loaded,false)
 const other={...t,id:'H01',slot:0};const paired=positionTractors(snap([],[],[other,t])).find(x=>x.id===t.id)!;samePoint(q,paired)
 assert.equal(unload.cargoId,'C1')
})
test('actor projection is deterministic and respects snapshot identities',()=>{
 const s=snap([truck('T',{status:'road-to-yard',lane:2,progress:.45,direction:'export',loaded:true})],[vessel('V',{anchorSlot:2})])
 const a=projectActors(s);assert.equal(a.trucks[0].direction,'export');assert.equal(a.trucks[0].loaded,true);assert.deepEqual(a,projectActors(s));assert.deepEqual(projectActors(null),{vessels:[],trucks:[],tractors:[],queues:[]})
})
test('queued arrivals waiting for a modeled road merge lease form meter rows, not piled moving meshes',()=>{
 const n=500,ts=Array.from({length:n},(_,i)=>truck(`M${i}`,{status:'arrival-approach',stepStartedAt:10,stepEndsAt:1000+i*6,movementStartAt:130+i*6,progress:.1}))
 const ss=snap(ts),poses=positionTrucks(ss),label=queueLabels(ss).find(q=>q.stage==='arrival-metering')!
 assert.equal(label.count,n);assert.equal(label.visible,351);assert.equal(label.overflow,149)
 assert.equal(new Set(poses.map(p=>`${p.x},${p.z}`)).size,n)
 const moving=positionTrucks({...ss,timeSec:1600,trucks:[truck('MOVE',{status:'arrival-approach',stepEndsAt:1650,movementStartAt:1550,progress:.1})]} as Snapshot)[0]
 assert.equal(moving.queue,undefined)
})
test('gate merge-hold keeps the acquired lane stationary at the downstream clearance point',()=>{
 const lane=3,held=positionTrucks(snap([truck('T',{status:'gate-in',lane,progress:0,reasons:['Await shared road merge headway']})]))[0],moved=positionTrucks(snap([truck('T',{status:'road-to-yard',lane,progress:0})]))[0]
 samePoint(held,moved)
})
test('actual V2 import/export journeys preserve moving identity and connect timed stages',async()=>{
 const {simulate,DEFAULT,snapshotAt}=await import('../src/model.ts')
 const run=simulate({...DEFAULT,calls:3,teu:1200})
 const sample=['import','export'].map(dir=>run.trucks.find(t=>t.direction===dir&&t.exit!=null&&!t.rejected)!)
 assert.ok(sample.every(Boolean),'both cargo directions have completed individual visits')
 let transitions=0
 const pairs=new Set(['arrival-approach|staging-transit','staging-transit|gate-in','gate-in|road-to-yard','road-to-yard|retrieving','retrieving|road-to-exit','road-to-exit|gate-out','gate-out|departure-road'])
 for(const t of sample){
  assert.equal(t.count,1)
  const road=t.steps.find(s=>s.status==='road-to-yard')!;assert.ok(road.end&&road.end>road.t)
  const a=positionTrucks(snapshotAt(run,road.t+(road.end!-road.t)*.25)).find(a=>a.id===t.id)!
  const b=positionTrucks(snapshotAt(run,road.t+(road.end!-road.t)*.75)).find(a=>a.id===t.id)!
  assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>2)
  assert.equal(a.loaded,t.direction==='export');assert.equal(a.cargoId,t.cargoId)
  for(const st of t.steps){if(!st.end)continue;const before=positionTrucks(snapshotAt(run,st.end-1)).find(a=>a.id===t.id),after=positionTrucks(snapshotAt(run,st.end)).find(a=>a.id===t.id);if(!before||!after||!pairs.has(before.status+'|'+after.status)||before.overflow||after.overflow)continue;transitions++;const dist=Math.hypot(before.x-after.x,before.z-after.z);assert.ok(dist<3,`${before.status} → ${after.status}: ${dist.toFixed(2)} scene units between adjacent seconds`)}
 }
 assert.ok(transitions>=10)
})
