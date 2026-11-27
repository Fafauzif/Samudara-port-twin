/**
 * Shared fictional terminal plan. One scene unit = 10 m. This is an
 * architectural/operational schematic, never a surveyed terminal or chart.
 * All operational pathways are authored against this same geometry so the
 * 3D model, 2D map, actor projection and queue labels agree.
 */
export type Point3 = readonly [number, number, number]
export type Point2 = readonly [number, number] // x,z, not latitude/longitude
export type BerthGeometry = {id:string; start:number; end:number; x:number; length:number; depth:number; cranes:number; use:string}
const source = [
 ['B1',350,14,3,'Ocean-going / Feeder'], ['B2',350,14,3,'Ocean-going / Feeder'],
 ['B3',300,13,2,'Feeder / Domestic'], ['B4',250,13,2,'Feeder / Domestic'], ['B5',200,10,2,'Domestic']
] as const
let cursor=-72.5
export const berthGeo: BerthGeometry[] = source.map(([id,length,depth,cranes,use])=>{
 const start=cursor;cursor+=length/10;return {id,start,end:cursor,x:(start+cursor)/2,length,depth,cranes,use}
})
export type YardGeometry={id:string;x:number;z:number;width:number;depth:number}
export const yardGeo:YardGeometry[]=Array.from({length:6},(_,i)=>({id:`Y${i+1}`,x:-52+(i%3)*36,z:39+Math.floor(i/3)*37,width:30,depth:20}))
export const gateGeo={x:54,z:110,width:29,depth:12}
export const parkingGeo={x:49,z:146,width:24,depth:52}
export const world={x0:-89,x1:89,z0:-108,z1:236}
export const land={x0:-89,x1:89,z0:0,z1:177}
export const VEHICLE_PITCH=1.98 // 19.8 m assumed center spacing, 17 m tractor-trailer geometry.
export const LANE_PITCH=1.28
export const STAGING_LANES=18
export const STAGING_ROWS=25
export const STAGING_CAPACITY=STAGING_LANES*STAGING_ROWS
export const APPROACH_LANES=6
export const APPROACH_ROWS=28
export const METER_LANES=13
export const METER_ROWS=27
export const YARD_QUEUE_LANES=3
export const YARD_QUEUE_ROWS=15
export const YARD_SERVICE_ROWS=15
export const EXIT_QUEUE_ROWS=24
export type RoadKind='main'|'service'|'gate'|'queue'|'external'|'yard'|'quay'
export type RoadSegment={id:string;points:Point2[];width:number;kind:RoadKind;lanes?:number;oneWay?:boolean}
export type GateLane={id:string;index:number;x:number;z:number;width:number;dir:'in'|'out';points:Point2[]}
export const entryLanes:GateLane[]=Array.from({length:10},(_,i)=>{const x=41.3+i*1.4;return {id:`IN-${String(i+1).padStart(2,'0')}`,index:i,x,z:110,width:1.1,dir:'in',points:[[x,116],[x,104]]}})
export const exitLanes:GateLane[]=Array.from({length:8},(_,i)=>{const x=56.5+i*1.4;return {id:`OUT-${String(i+1).padStart(2,'0')}`,index:i,x,z:110,width:1.1,dir:'out',points:[[x,104],[x,116]]}})
export const meterLaneX=(lane:number)=>55.5+lane*LANE_PITCH
export const meterSlot=(rank:number):Point2=>[meterLaneX(rank%METER_LANES),233-Math.floor(rank/METER_LANES)*VEHICLE_PITCH]
export const stagingLaneX=(lane:number)=>parkingGeo.x+(lane-(STAGING_LANES-1)/2)*LANE_PITCH
export const approachLaneX=(lane:number)=>44.5+lane*LANE_PITCH
export const stagingSlot=(rank:number):Point2=>[stagingLaneX(rank%STAGING_LANES),122+Math.floor(rank/STAGING_LANES)*VEHICLE_PITCH]
export const approachSlot=(rank:number):Point2=>[approachLaneX(rank%APPROACH_LANES),179+Math.floor(rank/APPROACH_LANES)*VEHICLE_PITCH]
export const exitQueueSlot=(rank:number):Point2=>[exitLanes[rank%exitLanes.length].x,102-Math.floor(rank/exitLanes.length)*VEHICLE_PITCH]
export type YardAccess={queue:Point2[];service:Point2[];incoming:Point2[];outgoing:Point2[];internal:Point2[];corridorZ:number}
const yardQueueSlot=(x:number,z:number,rank:number):Point2=>[x+13.5-(rank%YARD_QUEUE_ROWS)*VEHICLE_PITCH,z-12.8-Math.floor(rank/YARD_QUEUE_ROWS)*1.2]
export const yardAccess:Record<string,YardAccess>=Object.fromEntries(yardGeo.map(y=>{
 const corridorZ=y.z-19
 const queue=Array.from({length:YARD_QUEUE_LANES*YARD_QUEUE_ROWS},(_,i)=>yardQueueSlot(y.x,y.z,i))
 const service:Point2[]=Array.from({length:YARD_SERVICE_ROWS*2},(_,i)=>[y.x-13.8+(i%YARD_SERVICE_ROWS)*VEHICLE_PITCH,y.z-10.2-Math.floor(i/YARD_SERVICE_ROWS)*1.2])
 const internal:Point2[]=Array.from({length:YARD_SERVICE_ROWS*3},(_,i)=>[y.x-13.8+(i%YARD_SERVICE_ROWS)*VEHICLE_PITCH,y.z+10.8+Math.floor(i/YARD_SERVICE_ROWS)*1.15])
 const incoming:Point2[]=[[41.2,99],[41.2,corridorZ+.95],[y.x-16.2,corridorZ+.95],[y.x-16.2,y.z-12.8],[y.x-14.2,y.z-12.8]]
 const outgoing:Point2[]=[[y.x+16.2,y.z-10.2],[y.x+16.2,corridorZ-.95],[38.2,corridorZ-.95],[38.2,94],[54,94]]
 return [y.id,{queue,service,incoming,outgoing,internal,corridorZ}]
}))
/** Connected painted lane centre lines. Grade-separated road crossings are not
 * inferred; movement across intersections follows modeled travel intervals. */
const roads:RoadSegment[]=[
 {id:'quay-tractor-corridor',points:[[-76,13.0],[76,13.0]],width:4.6,kind:'quay',lanes:2},
 {id:'front-distributor',points:[[-74,20],[44,20]],width:5.2,kind:'main',lanes:2},
 {id:'middle-distributor',points:[[-74,57],[44,57]],width:5.2,kind:'main',lanes:2},
 {id:'back-distributor',points:[[-74,94],[69,94]],width:5.2,kind:'main',lanes:2},
 {id:'east-collector',points:[[39.7,13],[39.7,100]],width:5.8,kind:'main',lanes:2},
 {id:'west-connector',points:[[-73,13],[-73,94]],width:3.8,kind:'service',lanes:2},
 {id:'yard-connector-a',points:[[-34,13],[-34,94]],width:3.8,kind:'service',lanes:2},
 {id:'yard-connector-b',points:[[2,13],[2,94]],width:3.8,kind:'service',lanes:2},
 {id:'gate-entry-merge',points:[[41.3,104],[41.3,99],[53.9,99],[53.9,104]],width:3.4,kind:'gate'},
 {id:'gate-exit-feeder',points:[[38.2,94],[67,94],[67,104]],width:4.2,kind:'gate',lanes:2},
 {id:'staging-front-aisle',points:[[37,119],[61,119]],width:3.6,kind:'queue'},
 {id:'staging-rear-aisle',points:[[37,173],[61,173]],width:3.6,kind:'queue'},
 {id:'external-inbound',points:[[47.7,236],[47.7,175],[49,173]],width:8.6,kind:'external',lanes:6,oneWay:true},
 {id:'external-metering-merge',points:[[44.5,235],[71,235]],width:2.4,kind:'external',lanes:1,oneWay:true},
 {id:'external-outbound',points:[[66,119],[78,119],[78,176],[78,236]],width:4.0,kind:'external',lanes:2,oneWay:true},
 {id:'outbound-holding-aisle',points:[[38.2,54],[67.8,54]],width:3.4,kind:'queue'},
 {id:'outbound-holding-merge',points:[[54.7,103.9],[67.8,103.9]],width:2.0,kind:'queue'},
]
for(const lane of [...entryLanes,...exitLanes])roads.push({id:lane.id,points:lane.points,width:lane.width,kind:'gate',lanes:1,oneWay:true})
for(const lane of entryLanes)roads.push({id:lane.id+'-merge',points:[[lane.x,104],[lane.x,99]],width:1.12,kind:'gate',lanes:1})
for(let i=0;i<STAGING_LANES;i++)roads.push({id:`STAGE-${i+1}`,points:[[stagingLaneX(i),120],[stagingLaneX(i),172]],width:1.12,kind:'queue',lanes:1,oneWay:true})
for(let i=0;i<METER_LANES;i++)roads.push({id:`METER-${i+1}`,points:[[meterLaneX(i),179],[meterLaneX(i),235]],width:1.12,kind:'queue',lanes:1,oneWay:true})
for(let i=0;i<APPROACH_LANES;i++)roads.push({id:`APPROACH-${i+1}`,points:[[approachLaneX(i),176],[approachLaneX(i),235]],width:1.12,kind:'queue',lanes:1,oneWay:true})
for(const lane of exitLanes)roads.push({id:`EXIT-QUEUE-${lane.index+1}`,points:[[lane.x,53],[lane.x,104]],width:1.12,kind:'queue',lanes:1,oneWay:true})
for(const y of yardGeo){
 const z=y.z-19;const x0=y.x-16.2,x1=y.x+16.2;
 roads.push({id:`${y.id}-ingress`,points:[[x0,z],[x0,y.z-10.2]],width:1.8,kind:'yard',lanes:1})
 roads.push({id:`${y.id}-egress`,points:[[x1,z],[x1,y.z-10.2]],width:1.8,kind:'yard',lanes:1})
 for(let r=0;r<3;r++)roads.push({id:`${y.id}-queue-${r+1}`,points:[[x0,y.z-12.8-r*1.2],[x1,y.z-12.8-r*1.2]],width:1.05,kind:'queue',lanes:1})
 for(let r=0;r<2;r++)roads.push({id:`${y.id}-service-${r+1}`,points:[[x0,y.z-10.2-r*1.2],[x1,y.z-10.2-r*1.2]],width:1.05,kind:'yard',lanes:1})
 for(let r=0;r<3;r++)roads.push({id:`${y.id}-tractor-service-${r+1}`,points:[[x0,y.z+10.8+r*1.15],[x1,y.z+10.8+r*1.15]],width:1.05,kind:'yard',lanes:1})
}
export const roadNetwork:readonly RoadSegment[]=roads
// Compatibility coordinates for components that still query broad facility footprints,
// not used as V2 actor positions.
export const stageGeo:Record<string,readonly [number,number,number,number]>={approach:[48,207,10,55],staging:[49,146,24,52],'gate-in':[48,110,13,12],'yard-wait':[-16,26,103,5],retrieving:[-16,28,103,3],'gate-out-wait':[62,78,12,50],'gate-out':[62,110,12,12]}
export const palette={land:0xd4d4ca,apron:0xb9c2bf,water:0x2c6680,waterDeep:0x23536c,road:0x566c71,roadMark:0xe6e2c9,rail:0x687e7d,building:0xe5dfd0,roof:0x54777a,crane:0xd27839,mhc:0xd4a150,white:0xeceee2,selected:0x06d9ba,hold:0xe6a347,occupied:0x008c89,idle:0x94b3aa,closed:0xc56556,stackColors:[0x57908f,0xbd6e4d,0x46687b,0xd5ad6b,0xa3ae98,0x80828a]}
export const scenePresets=['Whole Port','Berths','Yard','Gates','Top Down'] as const
export type ScenePreset=typeof scenePresets[number]
export const presetCamera:Record<ScenePreset,{target:Point3;span:number;offset:Point3;aspectMin:number;minHeight:number}>={
 'Whole Port':{target:[0,0,65],span:285,offset:[83,192,-210],aspectMin:1.5,minHeight:179},
 Berths:{target:[0,0,-7],span:170,offset:[24,100,-170],aspectMin:1.6,minHeight:86},
 Yard:{target:[-15,0,53],span:146,offset:[35,116,-105],aspectMin:1.25,minHeight:87},
 Gates:{target:[53,0,145],span:94,offset:[29,97,-75],aspectMin:1.2,minHeight:105},
 'Top Down':{target:[0,0,64],span:210,offset:[0,250,-.001],aspectMin:1,minHeight:344}
}
