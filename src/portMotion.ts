/** Deterministic replay poses. No wall-clock randomness or hidden simulated
 * vehicles: each placement derives from one model actor at the requested cut.
 * Motion is schematic, not GPS telemetry; travel time comes from the engine.
 */
import type {Snapshot} from './model.ts'
import {
 berthGeo,yardGeo,yardAccess,entryLanes,exitLanes,stagingSlot,approachSlot,exitQueueSlot,
 STAGING_CAPACITY,APPROACH_LANES,APPROACH_ROWS,EXIT_QUEUE_ROWS,VEHICLE_PITCH,
 STAGING_LANES,STAGING_ROWS,stagingLaneX,approachLaneX,METER_LANES,METER_ROWS,meterSlot,meterLaneX,world,type Point2
} from './portGeometry.ts'
export type Placement={id:string;x:number;z:number;angle:number;label:string;status:string;loaded:boolean;direction:'import'|'export'|'marine';count:number;cargoId?:string;kind?:string;queue?:string;rank?:number;overflow?:boolean}
export type QueueLabel={id:string;stage:string;x:number;z:number;label:string;count:number;visible:number;overflow:number;type:'queue'}
export type Pose={x:number;z:number;angle:number}
const clamp=(n:number)=>Number.isFinite(n)?Math.max(0,Math.min(1,n)):0
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t
const mixAngle=(a:number,b:number,t:number)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*clamp(t)
const smooth=(t:number)=>{const p=clamp(t);return p*p*(3-2*p)}
function hashInt(id:string){let v=0;for(const c of id)v=(Math.imul(v,31)+c.charCodeAt(0))>>>0;return v}
function distance(a:Point2,b:Point2){return Math.hypot(b[0]-a[0],b[1]-a[1])}
export function pathLength(points:readonly Point2[]):number{return points.slice(1).reduce((n,p,i)=>n+distance(points[i],p),0)}
/** Uniform distance along the polyline. Angle uses Three.js Y-rotation
 * convention: a model pointing along +X turns +π/2 to face -Z.
 */
export function pathPose(points:readonly Point2[],progress:number):Pose{
 if(!points.length)return {x:0,z:0,angle:0}
 const parts:{a:Point2;b:Point2;length:number;angle:number}[]=[]
 for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],length=distance(a,b);if(length>1e-9)parts.push({a,b,length,angle:Math.atan2(a[1]-b[1],b[0]-a[0])})}
 if(!parts.length)return {x:points[0][0],z:points[0][1],angle:0}
 let remain=clamp(progress)*parts.reduce((n,s)=>n+s.length,0)
 for(let i=0;i<parts.length;i++){
  const s=parts[i];if(remain<=s.length||i===parts.length-1){
   const t=clamp(remain/s.length),x=lerp(s.a[0],s.b[0],t),z=lerp(s.a[1],s.b[1],t)
   // Ease yaw near turns without cutting the painted centerline.
   let angle=s.angle
   const turn=Math.min(.8,s.length*.25)
   if(i>0&&remain<turn)angle=mixAngle(parts[i-1].angle,s.angle,.5+.5*smooth(remain/turn))
   else if(i+1<parts.length&&s.length-remain<turn)angle=mixAngle(s.angle,parts[i+1].angle,smooth(1-(s.length-remain)/turn)*.5)
   return {x,z,angle}
  }
  remain-=s.length
 }
 const s=parts.at(-1)!;return {x:s.b[0],z:s.b[1],angle:s.angle}
}
export function pointPose(p:Point2,angle=0):Pose{return {x:p[0],z:p[1],angle}}
type TruckExt=Snapshot['trucks'][number]&{stepStartedAt?:number;stepEndsAt?:number|null;queueRank?:number;queueEnteredAt?:number;lane?:number;serviceSlot?:number;nextLane?:number;nextServiceSlot?:number;nextStatus?:string;routeEndRank?:number;routeStartRank?:number;movementStartAt?:number;direction?:'import'|'export';loaded?:boolean;lotId?:string;cargoId?:string}
type VesselExt=Snapshot['vessels'][number]&{anchorSlot?:number}
type TractorExt={id:string;berthId:string;blockId:string;phase:string;progress:number;loaded:boolean;cargoId?:string;direction:'import'|'export';cycle:number;slot:number}
const stageKey=(s:string,block:string)=>s==='yard-wait'||s==='retrieving'?`${s}:${block}`:s
function groupedRanks<T>(items:readonly T[],group:(x:T)=>string,order:(a:T,b:T)=>number):Map<T,number>{const groups=new Map<string,T[]>();for(const item of items){const g=group(item),a=groups.get(g)??[];a.push(item);groups.set(g,a)}const out=new Map<T,number>();for(const a of groups.values())a.sort(order).forEach((item,i)=>out.set(item,i));return out}
function extendedYardQueue(blockId:string,rank:number):Point2{
 const a=yardAccess[blockId],y=yardGeo.find(b=>b.id===blockId)!
 if(a?.queue[rank])return a.queue[rank]
 // Overflow slots remain distinct and finite for analysis, but do not draw
 // invented storage roads that would intersect another terminal facility.
 const j=Math.max(0,rank-(a?.queue.length??0));return [world.x0-4-Math.floor(j/12)*2.5,(y?.z??0)+(j%12)*VEHICLE_PITCH]
}
function queuePoint(queue:string,rank:number,blockId:string):{pose:Pose;overflow:boolean}{
 if(queue==='arrival-metering')return {pose:pointPose(meterSlot(rank),-Math.PI/2),overflow:rank>=METER_LANES*METER_ROWS}
 if(queue==='staging')return {pose:pointPose(stagingSlot(rank),Math.PI/2),overflow:rank>=STAGING_CAPACITY}
 if(queue==='approach')return {pose:pointPose(approachSlot(rank),Math.PI/2),overflow:rank>=APPROACH_LANES*APPROACH_ROWS}
 if(queue==='gate-out-wait')return {pose:pointPose(exitQueueSlot(rank),-Math.PI/2),overflow:rank>=EXIT_QUEUE_ROWS*exitLanes.length}
 if(queue==='yard-wait')return {pose:pointPose(extendedYardQueue(blockId,rank),0),overflow:rank>=(yardAccess[blockId]?.queue.length??0)}
 return {pose:{x:0,z:0,angle:0},overflow:false}
}
function gatePath(laneIndex:number,direction:'in'|'out'):Point2[]{
 const list=direction==='in'?entryLanes:exitLanes,lane=list[((laneIndex%list.length)+list.length)%list.length]
 if(direction==='in'){
  const stageX=stagingLaneX(Math.max(0,Math.min(STAGING_LANES-1,Math.round((lane.x-49)/1.28+(STAGING_LANES-1)/2))))
  return [[stageX,119.7],[lane.x,119.7],...lane.points]
 }
 return lane.points
}
function gatePose(laneIndex:number,direction:'in'|'out',p:number):Pose{
 const path=gatePath(laneIndex,direction),q=clamp(p)
 const list=direction==='in'?entryLanes:exitLanes,lane=list[laneModulo(laneIndex,list.length)]
 const booth:Point2=[lane.x,110],arrival=[...path.slice(0,-1),booth] as Point2[]
 if(q<.18)return pathPose(arrival,q/.18)
 if(q<=.88)return pointPose(booth,direction==='in'?Math.PI/2:-Math.PI/2)
 return pathPose([booth,path.at(-1)!],(q-.88)/.12)
}
function truckServicePoint(blockId:string,slot:number):Point2{
 const a=yardAccess[blockId]??yardAccess.Y1
 return a.service[((slot%a.service.length)+a.service.length)%a.service.length]
}
function laneModulo(n:number,length:number){return ((n%length)+length)%length}
/** Pure route construction supplied to the timing projection. The route
 * begins and ends on actual lane/service geometry, not facility centroids.
 */
export function truckPath(t:TruckExt,status=String(t.status),localRank=0):readonly Point2[]{
 const a=yardAccess[t.blockId]??yardAccess.Y1
 const y=yardGeo.find(y=>y.id===t.blockId)??yardGeo[0]
 const slot=t.serviceSlot??localRank
 const inLane=entryLanes[laneModulo(t.lane??hashInt(t.id),entryLanes.length)]
 const outLane=exitLanes[laneModulo(t.nextLane??t.lane??hashInt(t.id),exitLanes.length)]
 const pickup=truckServicePoint(t.blockId,slot)
 const targetRank=t.routeEndRank
 if(status==='arrival-approach'){
  const end=t.nextStatus==='staging-transit'||targetRank===undefined?[47.7,176] as Point2:approachSlot(Math.min(targetRank,APPROACH_LANES*APPROACH_ROWS-1))
  const x=end[0],meterX=meterLaneX(hashInt(t.id)%METER_LANES)
  return [[meterX,235],[x,235],[x,Math.max(end[1],219)],end]
 }
 if(status==='staging-transit'){
  const start:[number,number]=[47.7,176]
  const end=t.nextLane!==undefined?gatePath(t.nextLane,'in')[0]:stagingSlot(Math.min(targetRank??0,STAGING_CAPACITY-1))
  return [start,[start[0],176],[49,173.2],[end[0],173.2],end]
 }
 if(status==='road-to-yard'){
  const end=t.nextServiceSlot!==undefined?truckServicePoint(t.blockId,t.nextServiceSlot):a.queue[Math.min(targetRank??0,a.queue.length-1)]
  return [[inLane.x,104],[inLane.x,99],...a.incoming.slice(0,3),[y.x-16.2,end[1]],end]
 }
 if(status==='road-to-exit'){
  const end=t.nextLane!==undefined||targetRank===undefined?[outLane.x,104] as Point2:exitQueueSlot(Math.min(targetRank,exitLanes.length*EXIT_QUEUE_ROWS-1))
  return [pickup,[y.x+16.2,pickup[1]],a.outgoing[0],a.outgoing[1],a.outgoing[2],[38.2,54],[end[0],54],end]
 }
 if(status==='departure-road'){
  // Departure keeps the actual assigned outgoing lane; nextLane irrelevant.
  const lane=exitLanes[laneModulo(t.lane??hashInt(t.id),exitLanes.length)]
  return [[lane.x,116],[lane.x,119],[78,119],[78,176],[78,236]]
 }
 return []
}
/** Position between road segment endpoints by actual model phase progress. */
export function positionTrucks(snapshot:Snapshot|null):Placement[]{
 if(!snapshot)return []
 const trucks=snapshot.trucks as TruckExt[]
 const ranks=groupedRanks(trucks,t=>stageKey(String(t.status),t.blockId),(a,b)=>(a.queueEnteredAt??a.stepStartedAt??a.arrival)-(b.queueEnteredAt??b.stepStartedAt??b.arrival)||a.id.localeCompare(b.id))
 const metered=trucks.filter(t=>String(t.status)==='arrival-approach'&&t.movementStartAt!==undefined&&snapshot.timeSec<t.movementStartAt)
 const meterRanks=groupedRanks(metered,()=>'',(a,b)=>(a.movementStartAt??0)-(b.movementStartAt??0)||a.id.localeCompare(b.id))
 const out:Placement[]=[]
 for(const t of trucks){
  const status=String(t.status),rank=Math.max(0,Math.floor(meterRanks.get(t)??t.queueRank??ranks.get(t)??0)),p=t.movementStartAt!==undefined&&t.stepEndsAt!=null&&t.stepEndsAt>t.movementStartAt?clamp((snapshot.timeSec-t.movementStartAt)/(t.stepEndsAt-t.movementStartAt)):clamp(t.progress),a=yardAccess[t.blockId]??yardAccess.Y1
  let pose:Pose,overflow=false,queue:string|undefined
  if(meterRanks.has(t)){const q=queuePoint('arrival-metering',rank,t.blockId);pose=q.pose;overflow=q.overflow;queue='arrival-metering'}
  else if(status==='approach'||status==='staging'||status==='yard-wait'||status==='gate-out-wait'){
   const q=queuePoint(status,rank,t.blockId);pose=q.pose;overflow=q.overflow;queue=stageKey(status,t.blockId)
  }else if(status==='gate-in'||status==='gate-out'){
   const dir=status==='gate-in'?'in':'out';pose=gatePose(t.lane??rank,dir,t.reasons.some(x=>/road merge headway/i.test(x))?1:p)
  }else if(status==='retrieving'){
   const slot=t.serviceSlot??rank
   pose=pointPose(truckServicePoint(t.blockId,slot),0);overflow=slot>=a.service.length
  }else{
   const path=truckPath(t,status,rank)
   pose=path.length?pathPose(path,p):pointPose(a.queue[0],0)
  }
  out.push({id:t.id,...pose,label:t.id,status,loaded:t.loaded??(status==='gate-out'||status==='gate-out-wait'),direction:t.direction??'import',count:t.count,cargoId:t.cargoId??t.lotId,queue,rank:queue?rank:undefined,overflow})
 }
 return out
}
export function anchorPoint(slot:number):Point2{return [-54+(slot%4)*36,-43-Math.floor(slot/4)*15]}
export const MAX_VISIBLE_ANCHOR_SLOTS=20
export function vesselPath(v:VesselExt,status=String(v.status),fallbackIndex=0):readonly Point2[]{
 const b=berthGeo.find(x=>x.id===v.berth),x=b?.x??0,start=anchorPoint(v.anchorSlot??fallbackIndex)
 if(status==='inbound')return [start,[start[0],Math.min(-27,start[1]+13)],[x-7,-16],[x,-3.8]]
 if(status==='outbound')return [[x,-3.8],[x+7,-14],[x+12,-29],[x+20,-55],[x+20,-103]]
 return []
}
export function positionVessels(snapshot:Snapshot|null):Placement[]{
 if(!snapshot)return []
 const vessels=snapshot.vessels as VesselExt[],waiters=vessels.filter(v=>v.status==='waiting'),waitRank=groupedRanks(waiters,()=>'',(a,b)=>a.ata-b.ata||a.id.localeCompare(b.id))
 return vessels.map((v):Placement=>{
  const status=String(v.status),slot=Math.max(0,Math.floor(v.anchorSlot??waitRank.get(v)??0)),b=berthGeo.find(x=>x.id===v.berth)
  let pose:Pose,queue:string|undefined,overflow=false
  if(status==='berthed')pose={x:b?.x??0,z:-3.8,angle:0}
  else if(status==='waiting'){pose=pointPose(anchorPoint(slot));queue='vessel-waiting';overflow=slot>=MAX_VISIBLE_ANCHOR_SLOTS}
  else{const p=clamp(v.progress),path=vesselPath(v,status,slot);pose=pathPose(path,p);pose.angle=mixAngle(0,pose.angle,smooth(p*8));if(status==='inbound')pose.angle=mixAngle(pose.angle,0,smooth((p-.85)/.15))}
  return {id:v.id,...pose,label:v.id,status,loaded:true,direction:'marine',count:1,kind:v.kind,queue,rank:queue?slot:undefined,overflow}
 })
}
function quayBay(berthId:string,rank:number):Point2{
 const b=berthGeo.find(b=>b.id===berthId)??berthGeo[0],length=b.end-b.start,pitches=Math.max(1,Math.floor((length-4)/VEHICLE_PITCH))
 return [b.start+2+(rank%pitches)*VEHICLE_PITCH,10.8+Math.floor(rank/pitches)*1.1]
}
function tractorRoad(q:Point2,y:Point2,blockId:string,reverse=false):Point2[]{
 const block=yardGeo.find(b=>b.id===blockId)??yardGeo[0]
 const options=[-73,-34,2,39.7].filter(x=>Math.abs(x-block.x)<24);const connector=(options.length?options:[39.7]).reduce((x,c)=>Math.abs(q[0]-c)<Math.abs(q[0]-x)?c:x)
 const laneZ=reverse?14.3:12.5
 // Internal equipment uses the separate quay apron lane and back face of
 // yard blocks. Main distributor intersections remain schematic crossings.
 const path:Point2[]=[q,[q[0],laneZ],[connector,laneZ],[connector,y[1]],[y[0],y[1]],y]
 return reverse?path.reverse():path
}
export function positionTractors(snapshot:Snapshot|null):Placement[]{
 if(!snapshot)return []
 const tractors=((snapshot as Snapshot&{internalTractors?:TractorExt[]}).internalTractors??[]) as TractorExt[]
 return tractors.map(t=>{
  const a=yardAccess[t.blockId]??yardAccess.Y1,q=quayBay(t.berthId,t.slot),rank=t.slot,y=a.internal[rank%a.internal.length],phase=String(t.phase),p=clamp(t.progress)
  let pose:Pose
  if(phase==='quay-load'||phase==='quay-unload')pose=pointPose(q,0)
  else if(phase==='yard-load'||phase==='yard-unload')pose=pointPose(y,Math.PI)
  else pose=pathPose(tractorRoad(q,y,t.blockId,phase==='road-to-quay'||phase==='return-to-quay'),p)
  return {id:t.id,...pose,label:t.id,status:phase,loaded:t.loaded,direction:t.direction,count:1,cargoId:t.cargoId,kind:'tractor',overflow:rank>=a.internal.length}
 })
}
export function queueLabels(snapshot:Snapshot|null,preprojected?:{trucks:Placement[];vessels:Placement[]}):QueueLabel[]{
 if(!snapshot)return []
 const actors=preprojected?[...preprojected.trucks,...preprojected.vessels]:[...positionTrucks(snapshot),...positionVessels(snapshot)]
 const coords:Record<string,Point2>={'arrival-metering':[72,202],approach:[48,229],staging:[35,145],'gate-out-wait':[71,78],'vessel-waiting':[-80,-43]}
 for(const y of yardGeo)coords[`yard-wait:${y.id}`]=[y.x,y.z-17]
 const labels:Record<string,string>={'arrival-metering':'Road merge waiting',approach:'Approach queue',staging:'Staging / entry queue','gate-out-wait':'Exit queue','vessel-waiting':'Roadstead waiting'}
 const groups=new Map<string,Placement[]>();for(const a of actors)if(a.queue){const g=groups.get(a.queue)??[];g.push(a);groups.set(a.queue,g)}
 return Array.from(groups,([stage,items])=>{
  const count=items.reduce((n,x)=>n+x.count,0),visible=items.reduce((n,x)=>n+(x.overflow?0:x.count),0),p=coords[stage]??[0,0]
  return {id:`queue-${stage}`,stage,x:p[0],z:p[1],label:labels[stage]??`${stage.split(':')[1]??'Yard'} queue`,count,visible,overflow:count-visible,type:'queue'}
 })
}
export function projectActors(snapshot:Snapshot|null){const vessels=positionVessels(snapshot),trucks=positionTrucks(snapshot),tractors=positionTractors(snapshot);return {vessels,trucks,tractors,queues:queueLabels(snapshot,{vessels,trucks})}}
