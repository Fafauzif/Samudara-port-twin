import React, {useEffect,useMemo,useRef,useState} from 'react'
import * as THREE from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import type {Snapshot} from './model'
import {berthGeo,yardGeo,gateGeo,parkingGeo,palette,presetCamera,scenePresets,type ScenePreset,roadNetwork,entryLanes,exitLanes,world} from './portGeometry'
import {positionVessels,positionTrucks,positionTractors,queueLabels,type Placement,type QueueLabel} from './portMotion'
import {TruckFleet} from './portFleet'
import './scene.css'

type Props={snapshot:Snapshot|null; selectedId:string|null;onSelect:(id:string)=>void;focusId?:string|null;focusNonce?:number;className?:string;playbackRunning?:boolean;playbackRate?:number;followRequestNonce?:number}
type V = Snapshot['vessels'][number]
type T = Snapshot['trucks'][number]
type Layers={vessels:boolean;yard:boolean;trucks:boolean;tractors:boolean;cranes:boolean;labels:boolean;depth:boolean;queues:boolean}
type Mode='3D'|'2D'
type Quality='Standard'|'Lite'
const DEFAULT_LAYERS:Layers={vessels:true,yard:true,trucks:true,tractors:true,cranes:true,labels:true,depth:false,queues:true}
const unitBox=new THREE.BoxGeometry(1,1,1)
const categoryColors:Record<string,number>={waiting:palette.hold,inbound:0x73c0bf,berthed:0x2f9b91,outbound:0x73c0bf,open:0x70a594,occupied:0x2f9b91,closed:0xca6957,approach:0xd8a465,staging:0xd8a465,'gate-in':0xe6d3a0,'yard-wait':0xe1a64d,retrieving:0x4dc7b3,'gate-out-wait':0xd8a465,'gate-out':0xa6d6c8,'arrival-approach':0xb6d9c3,'road-to-yard':0x5cb3b1,'road-to-exit':0x6cc5b1,'departure-road':0xb8d4ae,'quay-load':0xc89940,'road-to-quay':0xc89940,'yard-unload':0xc89940,'yard-load':0xc89940,'quay-unload':0xc89940,'return-to-quay':0xc89940,'return-to-yard':0xc89940}
// Landscape V2 framing rotates the long landside approach across the screen rather
// than compressing the entire 3.4km domain into a tiny vertical miniature.
const framedCamera:typeof presetCamera={...presetCamera,
 'Whole Port':{target:[6,0,86],span:360,offset:[260,147,-60],aspectMin:1.4,minHeight:122},
 Gates:{target:[53,0,118],span:104,offset:[125,72,-52],aspectMin:1.25,minHeight:36},
 Yard:{target:[-16,0,55],span:146,offset:[55,116,-102],aspectMin:1.25,minHeight:68}
}
const depthColor=(d:number)=>d>=14?0x265c81:d>=13?0x528d9b:0x92b7ba
const colorHex=(n:number|undefined)=>`#${(n??palette.occupied).toString(16).padStart(6,'0')}`
const safe=(n:number)=>Number.isFinite(n)?n:0
const materialCache=new Map<string,THREE.MeshStandardMaterial>()
function mat(c:number,metal=0,roughness=.8){const k=`${c}-${metal}-${roughness}`;let m=materialCache.get(k);if(!m){m=new THREE.MeshStandardMaterial({color:c,metalness:metal,roughness});materialCache.set(k,m)}return m}
function box(parent:THREE.Object3D,x:number,y:number,z:number,w:number,h:number,d:number,c:number,metal=0){const m=new THREE.Mesh(unitBox,mat(c,metal));m.position.set(x,y,z);m.scale.set(w,h,d);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m}
function line(parent:THREE.Object3D,coords:number[][],color:number,opacity=1){const g=new THREE.BufferGeometry().setFromPoints(coords.map(p=>new THREE.Vector3(p[0],p[1],p[2])));const m=new THREE.Line(g,new THREE.LineBasicMaterial({color,transparent:opacity!==1,opacity}));parent.add(m);return m}
function beam(parent:THREE.Object3D,a:number[],b:number[],width:number,c:number){const from=new THREE.Vector3(...a),to=new THREE.Vector3(...b),v=to.clone().sub(from);const m=box(parent,0,0,0,width,v.length(),width,c);m.position.copy(from.add(to).multiplyScalar(.5));m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());return m}
function compact(group:THREE.Group){ // Bake equivalent box meshes into one colored instance batch per asset.
 const items=group.children.filter(c=>c instanceof THREE.Mesh && c.geometry===unitBox) as THREE.Mesh[]
 if(items.length<2)return
 const batch=new THREE.InstancedMesh(unitBox,mat(0xffffff),items.length);batch.castShadow=true;batch.receiveShadow=true
 items.forEach((m,i)=>{m.updateMatrix();batch.setMatrixAt(i,m.matrix);batch.setColorAt(i,(m.material as THREE.MeshStandardMaterial).color);group.remove(m)})
 batch.instanceMatrix.needsUpdate=true;if(batch.instanceColor)batch.instanceColor.needsUpdate=true;group.add(batch)
}
function makeCrane(mobile:boolean){
 const g=new THREE.Group(),c=mobile?palette.mhc:palette.crane,base=0x647375,dark=0x4e6264
 if(mobile){
  box(g,0,.5,0,3,1,3.8,base);box(g,0,1.6,.2,1.8,1.8,2.2,c);box(g,.8,2.2,0,.6,.8,1.3,palette.white)
  beam(g,[0,2.2,0],[0,11,-8],.65,c);beam(g,[0,2.2,0],[0,8,3],.45,c);beam(g,[0,8,3],[0,11,-8],.3,c)
  const trolley=new THREE.Group();trolley.position.set(0,1.3,-8);box(trolley,0,0,0,2,.3,.8,c);box(trolley,0,.6,0,.18,1.2,.18,dark);g.add(trolley);g.userData.trolley=trolley;g.userData.cable=line(g,[[0,11,-8],[0,1.3,-8]],dark)
 }else{
  const xx=[-2.5,2.5],zz=[1,5.5]
  for(const x of xx)for(const z of zz){box(g,x,5.5,z,.45,11,.55,c);box(g,x,.4,z,1.2,.8,1.6,dark)}
  for(const x of xx){beam(g,[x,10.6,1],[x,10.6,9],.42,c);beam(g,[x,10.6,1],[x,10.6,-11],.5,c);beam(g,[x,1.2,1],[x,7.6,5.5],.28,c);beam(g,[x,1.2,5.5],[x,7.6,1],.28,c)}
  for(const z of [-10,1,5.5,8]){beam(g,[-2.5,10.7,z],[2.5,10.7,z],.45,c)}
  beam(g,[0,10.9,2],[0,14.8,4.5],.6,c);beam(g,[0,14.8,4.5],[0,10.9,-11],.32,c);beam(g,[0,14.8,4.5],[0,10.9,9],.32,c)
  box(g,0,9.9,3.8,3.7,1.6,2.5,c);box(g,1.5,8.8,2.7,.9,.9,1.1,palette.white)
  box(g,-.2,10.5,-5,1.5,.65,1.1,dark);const trolley=new THREE.Group();trolley.position.set(-.2,2.5,-5);box(trolley,0,0,0,2.3,.3,.75,c);box(trolley,0,.5,0,.2,1,.2,dark);g.add(trolley);g.userData.trolley=trolley;g.userData.cable=line(g,[[-.2,10.2,-5],[-.2,2.5,-5]],dark)
 }
 const trolley=g.userData.trolley as THREE.Group;const cargo=box(trolley,0,-.23,0,1.22,.29,.30,0xa67248);cargo.visible=false;g.userData.cargo=cargo;
 compact(g);g.scale.set(.86,.72,1);return g
}
function makeRTG(electric=false){
 const g=new THREE.Group(),c=electric?0x397b75:0xb99758,dark=0x3b4e4e
 for(const x of [-1.65,1.65])for(const z of [-.62,.62]){box(g,x,1.23,z,.16,2.46,.19,c);box(g,x,.18,z,.40,.36,.48,dark);beam(g,[x,.4,z],[x,1.6,-z],.09,c)}
 for(const z of [-.62,.62])box(g,0,2.55,z,3.44,.22,.20,c)
 for(const x of [-1.65,1.65])box(g,x,2.53,0,.24,.24,1.5,c)
 box(g,1.21,2.12,.5,.52,.56,.48,palette.white);box(g,1.23,2.16,.75,.43,.24,.04,0x3b6570)
 const trolley=new THREE.Group();trolley.position.set(0,1.88,0);box(trolley,0,.07,0,1.24,.12,.31,c);const cargo=box(trolley,0,-.12,0,1.22,.29,.31,0x9f654a);cargo.visible=false;g.add(trolley)
 g.userData.trolley=trolley;g.userData.cargo=cargo;g.userData.cable=line(g,[[0,2.5,0],[0,1.9,0]],dark)
 compact(g);return g
}
function hullShape(l:number,w:number){const sh=new THREE.Shape();sh.moveTo(-l/2+w*.25,-w*.46);sh.lineTo(l*.25,-w*.5);sh.quadraticCurveTo(l*.43,-w*.45,l*.5,0);sh.quadraticCurveTo(l*.43,w*.45,l*.25,w*.5);sh.lineTo(-l/2+w*.25,w*.46);sh.lineTo(-l/2,w*.22);sh.lineTo(-l/2,-w*.22);sh.closePath();return sh}
function makeVessel(v:V){const group=new THREE.Group(),l=v.length/10,w=Math.max(2.8,Math.min(4.8,l*.16));
 const hull=new THREE.ExtrudeGeometry(hullShape(l,w),{depth:1.35,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.18,bevelThickness:.12,curveSegments:3});hull.rotateX(-Math.PI/2);const ship=new THREE.Mesh(hull,mat(v.kind==='Ocean-going'?0x324b5b:v.kind==='Feeder'?0x3e6472:0x56717b,.15));ship.position.y=-.12;ship.castShadow=true;group.add(ship)
 const deck=new THREE.ShapeGeometry(hullShape(l*.97,w*.91),5);deck.rotateX(-Math.PI/2);const d=new THREE.Mesh(deck,mat(0xc2c5b7));d.position.y=1.4;group.add(d)
 box(group,-l*.36,2.2,0,l*.13,1.65,w*.78,palette.white);box(group,-l*.37,3.25,0,l*.115,.5,w*.69,0xe4e4d8);box(group,-l*.40,3.35,-w*.36,l*.095,.24,.12,0x2f4d5e);box(group,-l*.40,3.35,w*.36,l*.095,.24,.12,0x2f4d5e);box(group,-l*.42,3.6,.3,l*.032,.65,.48,0xba6748);box(group,-l*.42,3.95,.3,l*.034,.16,.5,0x364c58)
 const rows=Math.max(4,Math.floor(w*.72/.43)),cols=Math.max(5,Math.floor(l*.63/1.34));for(let j=0;j<cols;j++)for(let r=0;r<rows;r++){const x=-l*.25+(j+.5)*l*.62/cols,z=(r-(rows-1)/2)*w*.77/rows;box(group,x,1.57,z,l*.59/cols,.27,w*.71/rows,palette.stackColors[(j*3+r)%palette.stackColors.length]);if((j+r)%3!==0)box(group,x,1.86,z,l*.59/cols,.27,w*.71/rows,palette.stackColors[(j+r+2)%palette.stackColors.length]);if((j*2+r)%4===0)box(group,x,2.15,z,l*.59/cols,.27,w*.71/rows,palette.stackColors[(j+r+3)%palette.stackColors.length])}
 box(group,l*.39,1.55,0,1.05,.4,.75,palette.white);box(group,l*.35,1.95,0,.11,.9,.11,palette.white)
 const wake=new THREE.Group();const wakeMaterial=new THREE.LineBasicMaterial({color:0xc3e3df,transparent:true,opacity:.56});for(const side of [-1,1]){const geo=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-l/2,0,side*.58),new THREE.Vector3(-l*.64,0,side*w*.52),new THREE.Vector3(-l*.83,0,side*w*.83)]);wake.add(new THREE.Line(geo,wakeMaterial))}wake.visible=false;group.add(wake);group.userData.wake=wake;compact(group);group.userData.entityId=v.id;return group
}
function makeMarineBoat(){const g=new THREE.Group();box(g,0,.4,0,2.7,.8,1.25,0x405b64);box(g,-.12,1.12,0,1.2,.8,1.1,0xf1e9d3);box(g,.1,1.45,-.55,.8,.3,.1,0x316b7a);box(g,-.7,1.53,.12,.28,.52,.27,0xd28b5b);box(g,1.25,.7,0,.35,.18,.95,0xd4b16d);compact(g);return g}
// All actors are projected before applying a visual detail cap, so queue ranks remain exact.
const MAX_VESSELS=150,MAX_TRUCKS=1400,MAX_LITE_TRUCKS=650
function getActors(s:Snapshot|null,selectedId:string|null,limit=MAX_TRUCKS){
 if(!s)return {vessels:[] as Placement[],trucks:[] as Placement[],tractors:[] as Placement[],queues:[] as QueueLabel[]};
 const prioritize=(all:Placement[],cap:number)=>{if(all.length<=cap)return all;const selected=all.find(v=>v.id===selectedId);return selected&&!all.slice(0,cap).includes(selected)?[...all.slice(0,cap-1),selected]:all.slice(0,cap)};
 const projectedTrucks=positionTrucks(s),projectedVessels=positionVessels(s),queues=queueLabels(s,{trucks:projectedTrucks,vessels:projectedVessels});const allTrucks=projectedTrucks.filter(t=>!t.overflow);
 const buckets=new Map<string,Placement[]>();for(const t of allTrucks){const key=t.status+':'+(t.queue??'');const bucket=buckets.get(key)??[];bucket.push(t);buckets.set(key,bucket)}
 // Interleave active stages/lanes only if cap is reached; positions and ranks were already resolved.
 let shown=allTrucks;if(allTrucks.length>limit){shown=[];for(let i=0;shown.length<limit;i++){let any=false;for(const bucket of buckets.values()){if(bucket[i]&&shown.length<limit){shown.push(bucket[i]);any=true}}if(!any)break}const selected=allTrucks.find(p=>p.id===selectedId);if(selected&&!shown.includes(selected))shown[shown.length-1]=selected}
 return {vessels:prioritize(projectedVessels.filter(v=>!v.overflow),MAX_VESSELS),trucks:shown,tractors:positionTractors(s).filter(t=>!t.overflow),queues}
}
function roadSegment(group:THREE.Object3D,a:readonly [number,number],b:readonly [number,number],width:number,color:number,y=.38,dashed=true){
 const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(len<.001)return;const theta=Math.atan2(-dz,dx),nx=dz/len,nz=-dx/len;
 const surface=box(group,(a[0]+b[0])/2,y,(a[1]+b[1])/2,len+.25,.10,width,color);surface.rotation.y=theta
 for(const side of [-1,1]){const edge=box(group,(a[0]+b[0])/2+nx*side*(width/2-.12),y+.065,(a[1]+b[1])/2+nz*side*(width/2-.12),len,.025,.035,0xc4cbc3);edge.rotation.y=theta}
 if(dashed&&width>=2.5)for(let i=1.2;i<len-1.2;i+=3.2){const stripe=box(group,a[0]+dx*i/len,y+.071,a[1]+dz*i/len,1.35,.019,.045,0xe1ddc3);stripe.rotation.y=theta}
}
const STACK_COLS=18,STACK_ROWS=18,STACK_LEVELS=3,STACK_CAP=STACK_COLS*STACK_ROWS*STACK_LEVELS
const STACK_SPACING_X=1.48,STACK_SPACING_Z=.98
const stackAt=(i:number)=>{const row=Math.floor((i%(STACK_ROWS*STACK_COLS))/STACK_COLS),col=i%STACK_COLS,level=Math.floor(i/(STACK_ROWS*STACK_COLS));return [(col-(STACK_COLS-1)/2)*STACK_SPACING_X,.44+level*.305,(row-(STACK_ROWS-1)/2)*STACK_SPACING_Z] as const}
function drawInfrastructure(scene:THREE.Scene){
 const staticGeo=new THREE.Group();scene.add(staticGeo)
 // Original fictional schematic site, on the same 10m/unit scale and five case-defined quays.
 const water=new THREE.Mesh(new THREE.PlaneGeometry(2500,2500),mat(0x376b81,.05,.72));water.rotation.x=-Math.PI/2;water.position.y=-.31;water.receiveShadow=true;scene.add(water)
 const landWidth=178,landLength=177
 box(staticGeo,0,-.26,landLength/2,landWidth,.86,landLength,0xd0d1c6)
 box(staticGeo,47,-.27,206.5,103,.86,59,0xc0c8b4)
 box(staticGeo,0,.10,.8,145,.52,2.8,0xa3aaa5);box(staticGeo,0,.19,10.5,145,.3,18,0xb4beb8)
 // Seawall, quay bollards and channel references. Purely illustrative, not surveyed navigation.
 box(staticGeo,0,-.11,0,178,.62,.5,0x627f86)
 for(let x=-72;x<=72;x+=3.9){box(staticGeo,x,.43,.24,.29,.25,.36,0x334e54);box(staticGeo,x,.54,.24,.41,.10,.41,0xf0cb79)}
 for(let i=0;i<16;i++){const x=-71+i*9.5;box(staticGeo,x,.24,-.23,1.45,.35,.21,0x334953)}
 for(let i=0;i<6;i++){const x=-76+i*30;box(staticGeo,x,.15,-23,.23,.76,.23,0x556e6a);box(staticGeo,x,.69,-23,.47,.30,.47,0xe5bb61)}
 for(let i=0;i<70;i++){const x=-160+((i*59)%320),z=-112+((i*41)%100);box(staticGeo,x,-.259,z,4+(i%6)*1.2,.012,.043,0x6695a2)}
 // Connected road layer follows the authoritative route descriptor (no painted unrelated road paths).
 const roadCols:Record<string,number>={main:0x586a71,service:0x77858a,gate:0x68777b,queue:0x626f73,external:0x53656a,yard:0x778487,quay:0x6f8183}
 for(const r of roadNetwork){for(let i=1;i<r.points.length;i++)roadSegment(staticGeo,r.points[i-1],r.points[i],r.width,roadCols[r.kind]??0x607278,.39,r.kind==='main'||r.kind==='external'||r.kind==='service')}
 // Gantry rails and individual loading areas, avoiding service roads.
 for(const z of [1.7,7.4]){box(staticGeo,0,.44,z,145,.045,.12,0x6c7b7b);box(staticGeo,0,.45,z+.25,145,.03,.04,0x95a099)}
 for(let x=-70;x<73;x+=4.5){box(staticGeo,x,.454,14.5,3.4,.025,.065,0xd8c793);box(staticGeo,x+1.7,.455,12.7,.065,.024,3.4,0xd8c793)}
 const pick:THREE.Object3D[]=[];const berthAreas:Record<string,THREE.Mesh>={};const craneGroups:Record<string,THREE.Group[]>={}
 for(const b of berthGeo){const area=new THREE.Mesh(unitBox,mat(palette.idle));area.position.set(b.x,.54,.47);area.scale.set((b.end-b.start)-.2,.09,.56);area.userData.entityId=b.id;scene.add(area);pick.push(area);berthAreas[b.id]=area
  box(staticGeo,b.start,.49,6,.18,.055,12,0xe6e7db)
  const proxy=new THREE.Mesh(unitBox,new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));proxy.position.set(b.x,.5,8);proxy.scale.set(b.end-b.start,.4,15);proxy.userData.entityId=b.id;scene.add(proxy);pick.push(proxy)
  craneGroups[b.id]=[]
  for(let i=0;i<b.cranes;i++){const g=makeCrane(b.id==='B4'||b.id==='B5');g.position.set(b.start+(i+.5)*(b.end-b.start)/b.cranes,.45,2.7);g.userData.entityId=b.id;scene.add(g);pick.push(g);craneGroups[b.id].push(g)}
 }
 const yardBase:Record<string,THREE.Group>={};const stockMeshes:Record<string,THREE.InstancedMesh>={};const rtgs:THREE.Group[]=[]
 const stackGeom=new THREE.BoxGeometry(1.23,.292,.53),stackMat=mat(0xffffff,.03,.73)
 for(const y of yardGeo){const g=new THREE.Group();g.position.set(y.x,.23,y.z);g.userData.entityId=y.id
  box(g,0,.07,0,y.width,.18,y.depth,0xa1aaa1)
  for(const dz of [-y.depth/2+.45,y.depth/2-.45])box(g,0,.20,dz,y.width-.35,.036,.07,0xe5cf85)
  for(let row=0;row<STACK_ROWS;row++)for(let col=0;col<STACK_COLS;col++){
   const xx=(col-(STACK_COLS-1)/2)*STACK_SPACING_X,zz=(row-(STACK_ROWS-1)/2)*STACK_SPACING_Z
   box(g,xx,.20,zz,1.23,.018,.54,0xb4c1b4)
   if(row%3===0)box(g,xx,.22,zz-.34,1.13,.018,.035,0xdfe0ca)
  }
  compact(g);scene.add(g);pick.push(g);yardBase[y.id]=g
  const inst=new THREE.InstancedMesh(stackGeom,stackMat,STACK_CAP);inst.position.copy(g.position);inst.userData.entityId=y.id;inst.castShadow=true;inst.receiveShadow=true;inst.count=0;scene.add(inst);pick.push(inst);stockMeshes[y.id]=inst
  for(let k=0;k<4;k++){const rtg=makeRTG(k===0);rtg.position.set(y.x+(k%2?8:-8),.43,y.z+(k<2?-9.1:9.1));rtg.userData.home={x:rtg.position.x,z:rtg.position.z};rtg.userData.entityId=y.id;scene.add(rtg);pick.push(rtg);rtgs.push(rtg)}
 }
 // Physical holding pocket is fully separated from gate inspection, with queue lanes painted by the same geometry.
 const parking=new THREE.Group();parking.position.set(parkingGeo.x,.28,parkingGeo.z);parking.userData.entityId='PARKING';box(parking,0,0,0,parkingGeo.width,.1,parkingGeo.depth,0x748185)
 for(let i=0;i<18;i++){const x=-parkingGeo.width/2+(i+.5)*parkingGeo.width/18;box(parking,x,.37,0,.045,.02,parkingGeo.depth-.5,0xd1d7c4)}
 for(const z of [-parkingGeo.depth/2+.8,parkingGeo.depth/2-.8]){box(parking,0,.37,z,parkingGeo.width-.4,.02,.11,0xd7bb70)}
 compact(parking);scene.add(parking);pick.push(parking)
 const gate=new THREE.Group();gate.position.set(gateGeo.x,.32,gateGeo.z);gate.userData.entityId='GATES';box(gate,0,0,0,gateGeo.width,.16,gateGeo.depth,0x65767a)
 const laneGroups:Record<string,THREE.Group>={};const laneSignals:{dir:'in'|'out';index:number;light:THREE.Mesh;barrier:THREE.Group}[]=[]
 for(const lane of [...entryLanes,...exitLanes]){
  const laneGroup=new THREE.Group();laneGroup.userData.entityId=lane.id;gate.add(laneGroup);laneGroups[lane.id]=laneGroup
  const x=lane.x-gateGeo.x,z=lane.z-gateGeo.z,dir=lane.dir
  const booth=box(laneGroup,x+.36,.69,z,.48,1.13,.90,0xe7e3d0)
  box(laneGroup,x+.36,.98,z-.46,.4,.3,.04,0x456b78);box(laneGroup,x+.13,.97,z,.04,.29,.65,0x577786)
  box(laneGroup,x+.36,1.30,z,.61,.15,1.04,dir==='in'&&lane.index<2?0x4c9f8d:0x647984)
  box(laneGroup,x-.16,.26,z,.11,.47,.11,0xe0ddc9)
  const barrier=new THREE.Group();barrier.position.set(x-.16,.53,z+(dir==='in'?-1.15:1.15));box(barrier,.37,0,0,.74,.075,.10,0xf2eee1);for(const off of [.16,.48])box(barrier,off,0,0,.13,.08,.12,0xc86e52);compact(barrier);laneGroup.add(barrier)
  const light=new THREE.Mesh(unitBox,new THREE.MeshStandardMaterial({color:0x5cad80,emissive:0x224e38,emissiveIntensity:.75}));light.position.set(x-.15,1.14,z+.45);light.scale.set(.13,.15,.13);laneGroup.add(light);laneSignals.push({dir,index:lane.index,light,barrier})
  // Stop lines, lane separations and a narrow raised inspection island.
  box(laneGroup,x,.18,z+(dir==='in'?1.28:-1.28),.65,.04,.10,0xe1d3ac)
  box(laneGroup,x+.69,.13,z,.08,.035,gateGeo.depth-.5,0xc2cfc4)
  compact(laneGroup);const laneProxy=new THREE.Mesh(unitBox,new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));laneProxy.position.set(x,.13,z);laneProxy.scale.set(lane.width,.07,12);laneProxy.userData.entityId=lane.id;laneGroup.add(laneProxy)
 }
 // Two open-sided gate canopies preserve the view into the individual lanes.
 for(const [lanes,color] of [[entryLanes,0x315d65],[exitLanes,0x607b79]] as const){if(!lanes.length)continue;const first=lanes[0].x-gateGeo.x,last=lanes[lanes.length-1].x-gateGeo.x,mid=(first+last)/2,w=Math.abs(last-first)+1.3;for(const px of [first-.55,last+.55])for(const pz of [-.9,.9])box(gate,px,1.65,pz,.14,3.25,.14,0x748884);box(gate,mid,3.28,0,w,.26,1.95,color);box(gate,mid,3.45,0,w-.1,.08,1.8,0x8ba49c)}
 compact(gate);scene.add(gate);pick.push(gate)
 // Architectural miniature details: utility blocks, warehouses and service yards.
 const warehouses=[[-65,111,28,18,4.7],[-30,111,30,18,4.4],[-65,141,28,20,4.0],[-29,142,31,19,5.2],[12,114,24,22,4.8],[12,146,24,16,3.6],[76,62,17,13,3.0]]
 for(const [x,z,w,d,h] of warehouses){
  box(staticGeo,x,h/2+.25,z,w,h,d,0xd0d4c7);box(staticGeo,x,h+.37,z,w+.55,.34,d+.55,0x738c87)
  box(staticGeo,x,h+.59,z,w-.7,.10,d-.8,0x9aa9a0)
  for(let xx=x-w/2+1.3;xx<x+w/2-1;xx+=2.65){box(staticGeo,xx,h*.72,z-d/2-.025,1.4,.73,.07,0x496c71);box(staticGeo,xx,h*.19,z-d/2-.07,1.6,1.65,.10,0x697f7b);box(staticGeo,xx,h*.19,z-d/2-.135,1.35,.09,.07,0xa8b6a8)}
  for(let xx=x-w/2+1;xx<x+w/2-.5;xx+=1.3)box(staticGeo,xx,h*.49,z+d/2+.02,.075,h*.94,.10,0xb4c1b5)
  for(let zz=z-d/2+2;zz<z+d/2-1;zz+=3)box(staticGeo,x-w/2-.045,h*.65,zz,.065,.68,1.78,0x4e7376)
  for(let k=0;k<3;k++){const xx=x-w*.27+k*w*.26;box(staticGeo,xx,h+.78,z+d*.29,1.5,.44,1.26,0x8f9d93);box(staticGeo,xx,h+1.0,z+d*.29,1.03,.06,.88,0x6d807c)}
 }
 // Static scale references, light towers, fenced landscaped edge and road signs. No decorative vehicle traffic.
 for(const x of [-83,83])for(let z=19;z<174;z+=20){box(staticGeo,x,3.6,z,.14,6.65,.14,0x85948d);box(staticGeo,x,6.95,z,1.25,.19,.63,0xe8e9d6)}
 for(const x of [-88,88]){box(staticGeo,x,.60,88,.19,.9,174,0x91a19a);for(let z=3;z<176;z+=5)box(staticGeo,x,.92,z,.10,1.3,.10,0x86978a)}
 for(let x=-85;x<33;x+=5){box(staticGeo,x,.69,174,.11,1.3,.11,0x84948b)}
 box(staticGeo,-27,.60,174,118,.75,.18,0x91a19a)
 for(const z of [181,194,207,220,233])for(const x of [3,94]){box(staticGeo,x,.28,z,3.3,.18,4.5,0xb1bd9c);box(staticGeo,x,.82,z,.16,1.1,.16,0x6e806b);box(staticGeo,x,1.55,z,1.25,1.45,1.25,0x6f9277)}
 compact(staticGeo)
 return {pick,berthAreas,craneGroups,yardBase,stockMeshes,rtgs,gate,parking,laneSignals,laneGroups}
}
type SpatialLabel={id:string;selectId?:string;label:string;sub?:string;x:number;y:number;z:number;type:string}
function labelObjects(s:Snapshot|null,actors:ReturnType<typeof getActors>,layers:Layers,selectedId:string|null){
 const arr:SpatialLabel[]=[]
 for(const b of berthGeo){const state=s?.berths.find(v=>v.id===b.id);arr.push({id:b.id,label:b.id,sub:`${b.length} m · ${b.depth} m LWS`,x:b.x,y:1,z:13,type:`berth ${state?.status??'open'}`})}
 if(layers.yard)for(const b of yardGeo){const y=s?.yardBlocks.find(v=>v.id===b.id);arr.push({id:b.id,label:b.id,sub:`${y&&y.capacity?Math.round(y.stock/y.capacity*100):0}% stock`,x:b.x,y:1.8,z:b.z+1,type:'yard'})}
 arr.push({id:'GATES',label:'GATE CONTROL',sub:s?`IN ${s.gateResources.entryBusy}/${s.gateResources.entryAvailable} · OUT ${s.gateResources.exitBusy}/${s.gateResources.exitAvailable}`:'10 IN / 8 OUT nominal',x:gateGeo.x,y:4.2,z:gateGeo.z,type:'resource'},{id:'PARKING',label:'STAGING',sub:s?`${s.queueCounters.staging} / 450 truck spaces`:'450 reference',x:parkingGeo.x,y:.8,z:parkingGeo.z,type:'resource'})
 if(s&&s.yardResources.rtgsBusy>0)arr.push({id:'RTG',label:'RTG POOL',sub:`${s.yardResources.rtgsBusy}/${s.yardResources.rtgsAvailable} busy`,x:-74,y:.8,z:44,type:'resource'})
 if(s&&s.marineResources.pilotsBusy>0)arr.push({id:'PILOTS',label:'MARINE POOL',sub:`${s.marineResources.pilotsBusy} pilots · ${s.marineResources.tugsBusy} tugs busy`,x:0,y:0,z:-27,type:'resource'})
 if(layers.queues&&s)for(const q of actors.queues){if(!q.count)continue;const block=q.id.match(/Y[1-6]/)?.[0];arr.push({id:'queue:'+q.id,selectId:block??(q.stage==='vessel-waiting'?'PILOTS':q.stage.includes('gate')?'GATES':'PARKING'),label:`${q.label} · ${q.count}`,sub:q.overflow>0?`${q.overflow} waiting beyond map`:'ordered queue',x:q.x,y:1.5,z:q.z,type:'queue'})}
 if(layers.vessels)for(const a of actors.vessels){const v=s?.vessels.find(v=>v.id===a.id);arr.push({id:a.id,label:a.label,sub:v?.status==='waiting'?'WAITING':undefined,x:a.x,y:4.4,z:a.z,type:`ship ${a.status}`})}
 const selectedArr=[...(layers.trucks?actors.trucks:[]),...(layers.tractors?actors.tractors:[])],p=selectedArr.find(a=>a.id===selectedId)
 if(p)arr.push({id:p.id,label:p.id,sub:`${p.direction?.toUpperCase()??'TERMINAL'} · ${p.status.replaceAll('-',' ')}`,x:p.x,y:1.5,z:p.z,type:'truck selected'})
 return arr
}
type Runtime={renderer:THREE.WebGLRenderer;scene:THREE.Scene;camera:THREE.OrthographicCamera;controls:OrbitControls;infra:ReturnType<typeof drawInfrastructure>;vessels:Map<string,THREE.Group>;fleet:TruckFleet;tractors:TruckFleet;marine:Map<string,THREE.Group>;helper:THREE.BoxHelper;truckOutline:THREE.LineSegments;render:()=>void;resize:()=>void;focus:(id:ScenePreset|string)=>void;follow:(id:string|null)=>void;ground:(id:string)=>void;labelElements:Map<string,HTMLElement>;aspect:number;dispose:()=>void}

function Scene3D({snapshot,actors,selectedId,onSelect,focusId,focusNonce,preset,setPreset,layers,quality,onFailure,followId,groundNonce,playbackRunning,playbackRate}:Props&{actors:ReturnType<typeof getActors>;preset:ScenePreset;setPreset:(p:ScenePreset)=>void;layers:Layers;quality:Quality;onFailure:(why:string)=>void;followId:string|null;groundNonce:number}){
 const host=useRef<HTMLDivElement>(null),labelHost=useRef<HTMLDivElement>(null),runtime=useRef<Runtime|null>(null),onSelectRef=useRef(onSelect),failureRef=useRef(onFailure),snapshotRef=useRef(snapshot),selectedRef=useRef(selectedId),presetRef=useRef(preset),actorsRef=useRef(actors),layersRef=useRef(layers),qualityRef=useRef(quality)
 const animationRef=useRef<{raf:number|null;time:number;poses:Placement[];tractors:Placement[];vessels:Placement[]}>({raf:null,time:-Infinity,poses:[],tractors:[],vessels:[]});const stockCounts=useRef<Record<string,number>>({});
 onSelectRef.current=onSelect;failureRef.current=onFailure;snapshotRef.current=snapshot;selectedRef.current=selectedId;presetRef.current=preset;actorsRef.current=actors;layersRef.current=layers;qualityRef.current=quality
 const labels=useMemo(()=>labelObjects(snapshot,actors,layers,selectedId),[snapshot,actors,layers,selectedId]);const labelsRef=useRef(labels);labelsRef.current=labels
 useEffect(()=>{
  const container=host.current;if(!container)return
  let renderer:THREE.WebGLRenderer
  try{renderer=new THREE.WebGLRenderer({antialias:qualityRef.current==='Standard',alpha:false,powerPreference:'high-performance'});}catch{failureRef.current('WebGL is unavailable on this browser. The same active replay is shown in the interactive plan.');return}
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,qualityRef.current==='Lite'?1:1.4));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15
  renderer.shadowMap.enabled=qualityRef.current==='Standard';renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.domElement.setAttribute('aria-label','Interactive schematic 3D port miniature. Drag to orbit, pinch or wheel to zoom. Select visible assets.');renderer.domElement.setAttribute('role','img');renderer.domElement.style.touchAction='none';container.appendChild(renderer.domElement)
  const scene=new THREE.Scene();scene.background=new THREE.Color(0x376b81);scene.add(new THREE.HemisphereLight(0xfffaf0,0x617d83,2.0));const sun=new THREE.DirectionalLight(0xffe8d2,2.5);sun.position.set(-95,155,-50);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-215;sun.shadow.camera.right=215;sun.shadow.camera.top=210;sun.shadow.camera.bottom=-210;sun.shadow.bias=-.0008;sun.shadow.normalBias=.2;scene.add(sun)
  const camera=new THREE.OrthographicCamera(-100,100,60,-60,.1,1200),controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=false;controls.zoomToCursor=true;controls.minZoom=.45;controls.maxZoom=12;controls.maxPolarAngle=Math.PI*.485;controls.minPolarAngle=.001;controls.enablePan=true;controls.screenSpacePanning=true;controls.mouseButtons={LEFT:THREE.MOUSE.ROTATE,MIDDLE:THREE.MOUSE.DOLLY,RIGHT:THREE.MOUSE.PAN};controls.touches={ONE:THREE.TOUCH.ROTATE,TWO:THREE.TOUCH.DOLLY_PAN}
  const infra=drawInfrastructure(scene);const vessels=new Map<string,THREE.Group>(),fleet=new TruckFleet(MAX_TRUCKS),tractors=new TruckFleet(72,true),marine=new Map<string,THREE.Group>(),helper=new THREE.BoxHelper(new THREE.Object3D(),palette.selected);helper.visible=false;scene.add(helper);scene.add(fleet.group,tractors.group)
  const truckOutline=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.82,.78,.64)),new THREE.LineBasicMaterial({color:0x10dcd2,depthTest:false,transparent:true,opacity:.98}));truckOutline.visible=false;truckOutline.renderOrder=15;scene.add(truckOutline)
  const labelElements=new Map<string,HTMLElement>();
  let aspect=1.5,disposed=false;let rt:Runtime
  const scale=(span:number,minAspect:number,minHeight=span*.45)=>{const h=Math.max(span/Math.max(aspect,minAspect),span/aspect*.95,minHeight);camera.left=-h*aspect/2;camera.right=h*aspect/2;camera.top=h/2;camera.bottom=-h/2;camera.updateProjectionMatrix()}
  const updateLabels=()=>{const w=container.clientWidth,h=container.clientHeight;const occupied=new Set<string>();for(const lab of labelsRef.current){const el=labelHost.current?.querySelector<HTMLElement>(`[data-lab="${lab.id}"]`);if(!el)continue;const p=new THREE.Vector3(lab.x,lab.y,lab.z).project(camera);const x=(p.x*.5+.5)*w,y=(-p.y*.5+.5)*h;const halfW=el.offsetWidth/2;const px=Math.max(halfW+3,Math.min(w-halfW-3,x));el.style.transform=`translate(${px.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`;const key=`${Math.round(px/53)}:${Math.round(y/26)}`;const visible=layersRef.current.labels&&p.z<1&&x>12&&x<w-12&&y>38&&y<h-49&&(!occupied.has(key)||lab.id===selectedRef.current);el.style.visibility=visible?'visible':'hidden';if(visible)occupied.add(key)}}
  const render=()=>{if(disposed||document.hidden)return;const detailed=qualityRef.current==='Standard'&&(camera.right-camera.left)/camera.zoom<100;fleet.setDetail(detailed);tractors.setDetail(detailed);renderer.render(scene,camera);updateLabels()}
  const resize=()=>{if(disposed)return;const w=Math.max(1,container.clientWidth),h=Math.max(1,container.clientHeight);aspect=w/h;rt.aspect=aspect;renderer.setSize(w,h,false);scale(framedCamera[presetRef.current].span,framedCamera[presetRef.current].aspectMin,framedCamera[presetRef.current].minHeight);render()}
  const actorPose=(id:string)=>fleet.find(id)??tractors.find(id)??actorsRef.current.vessels.find(a=>a.id===id)
  const focus=(id:string)=>{
   const p=framedCamera[(id==='RTG'?'Yard':id==='PILOTS'?'Berths':id) as ScenePreset]
   if(p){controls.target.set(...p.target);camera.position.copy(controls.target).add(new THREE.Vector3(...p.offset));camera.zoom=1;scale(p.span,p.aspectMin,p.minHeight)}
   else{const moving=actorPose(id),ship=vessels.get(id);let center:THREE.Vector3,span:number
    if(moving&&!ship){center=new THREE.Vector3(moving.x,.3,moving.z);span=19}
    else {const obj=ship??infra.yardBase[id]??infra.berthAreas[id]??infra.laneGroups[id]??(id==='GATES'?infra.gate:id==='PARKING'?infra.parking:null);if(!obj)return;const b=new THREE.Box3().setFromObject(obj),size=b.getSize(new THREE.Vector3());center=b.getCenter(new THREE.Vector3());span=Math.max(24,Math.max(size.x,size.z)*2.1)}
    const dir=camera.position.clone().sub(controls.target).normalize();controls.target.copy(center);camera.position.copy(center).add(dir.multiplyScalar(160));camera.zoom=1;scale(span,1.25,span*.56)
   }
   camera.updateProjectionMatrix();controls.update();render()
  }
  const ground=(id:string)=>{const p=fleet.find(id)??tractors.find(id);if(!p)return;const target=new THREE.Vector3(p.x,.62,p.z);controls.target.copy(target);const forward=new THREE.Vector3(Math.cos(p.angle),0,-Math.sin(p.angle)),side=new THREE.Vector3(-forward.z,0,forward.x);camera.position.copy(target).addScaledVector(forward,-7.5).addScaledVector(side,9);camera.position.y+=3.0;camera.zoom=1;scale(18,1.15,10);camera.updateProjectionMatrix();controls.update();render()}
  let previousFollow:{id:string;x:number;z:number}|null=null
  const follow=(id:string|null)=>{if(!id){previousFollow=null;return}const p=actorPose(id);if(!p)return
   if(previousFollow?.id!==id){previousFollow={id,x:p.x,z:p.z};focus(id);return}
   const delta=new THREE.Vector3(p.x-previousFollow.x,0,p.z-previousFollow.z);controls.target.add(delta);camera.position.add(delta);previousFollow={id,x:p.x,z:p.z};controls.update()
  }
  let point:{x:number;y:number;time:number}|null=null
  const down=(e:PointerEvent)=>{point={x:e.clientX,y:e.clientY,time:performance.now()}}
  const up=(e:PointerEvent)=>{if(!point)return;const delta=Math.hypot(e.clientX-point.x,e.clientY-point.y),short=performance.now()-point.time<500;point=null;if(delta>7||!short)return
   const rect=renderer.domElement.getBoundingClientRect(),ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1),camera)
   const visible=[...fleet.pickObjects,...tractors.pickObjects,...infra.pick,...vessels.values(),...marine.values()].filter(o=>o.visible);const hits=ray.intersectObjects(visible,true)
   for(const hit of hits){const ids=hit.object.userData.fleetIds as string[]|undefined;if(ids&&hit.instanceId!==undefined&&ids[hit.instanceId]){onSelectRef.current(ids[hit.instanceId]);return}
    let node:THREE.Object3D|null=hit.object;while(node){if(node.userData.entityId){onSelectRef.current(node.userData.entityId);return}node=node.parent}
   }
  }
  const lost=(ev:Event)=>{ev.preventDefault();failureRef.current('Graphics context lost. Replay and selection are preserved in the 2D plan.')}
  renderer.domElement.addEventListener('pointerdown',down);renderer.domElement.addEventListener('pointerup',up);renderer.domElement.addEventListener('webglcontextlost',lost);controls.addEventListener('change',render);document.addEventListener('visibilitychange',render)
  const obs=new ResizeObserver(resize);obs.observe(container)
  const dispose=()=>{disposed=true;if(animationRef.current.raf!==null)cancelAnimationFrame(animationRef.current.raf);fleet.dispose();tractors.dispose();obs.disconnect();controls.removeEventListener('change',render);controls.dispose();document.removeEventListener('visibilitychange',render);renderer.domElement.removeEventListener('pointerdown',down);renderer.domElement.removeEventListener('pointerup',up);renderer.domElement.removeEventListener('webglcontextlost',lost);scene.traverse(o=>{if(o.parent===fleet.group||o.parent===tractors.group)return;const mesh=o as THREE.Mesh;if(mesh.geometry&&mesh.geometry!==unitBox)mesh.geometry.dispose();if(o instanceof THREE.InstancedMesh)o.dispose();if(mesh.material&&!Array.isArray(mesh.material)&&!Array.from(materialCache.values()).includes(mesh.material as THREE.MeshStandardMaterial))mesh.material.dispose()});renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();};
  rt={renderer,scene,camera,controls,infra,vessels,fleet,tractors,marine,helper,truckOutline,render,resize,focus,follow,ground,labelElements,aspect,dispose};runtime.current=rt;resize();focus(presetRef.current)
  return()=>{runtime.current=null;dispose()}
 },[])
 useEffect(()=>{const r=runtime.current;if(!r)return;r.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,quality==='Lite'?1:1.4));r.renderer.shadowMap.enabled=quality==='Standard';r.resize()},[quality])
 useEffect(()=>runtime.current?.focus(preset),[preset])
 useEffect(()=>{if(groundNonce>0&&selectedId)runtime.current?.ground(selectedId)},[groundNonce]);
 useEffect(()=>{if(!focusId)return;if(scenePresets.includes(focusId as ScenePreset))setPreset(focusId as ScenePreset);runtime.current?.focus(focusId)},[focusId,focusNonce])
 useEffect(()=>{
  const r=runtime.current;if(!r)return
  const anim=animationRef.current;if(anim.raf!==null){cancelAnimationFrame(anim.raf);anim.raf=null}
  const newTime=snapshot?.timeSec??0,advance=newTime-anim.time
  const animate=!!playbackRunning&&(playbackRate??1)<=120&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches&&advance>0&&advance<=Math.max(4,(playbackRate??1)*.5)&&!document.hidden
  const old=animate?{trucks:new Map(anim.poses.map(p=>[p.id,p])),tractors:new Map(anim.tractors.map(p=>[p.id,p])),vessels:new Map(anim.vessels.map(p=>[p.id,p]))}:null
  const mix=(list:Placement[],before:Map<string,Placement>|undefined,u:number)=>list.map(p=>{const q=before?.get(p.id);if(!q||q.status!==p.status||Math.hypot(p.x-q.x,p.z-q.z)>6)return p;const t=Math.max(0,Math.min(1,u));return {...p,x:q.x+(p.x-q.x)*t,z:q.z+(p.z-q.z)*t,angle:q.angle+Math.atan2(Math.sin(p.angle-q.angle),Math.cos(p.angle-q.angle))*t}})
  const vMap=new Map((snapshot?.vessels??[]).map(v=>[v.id,v]))
  const vesselIds=new Set(actors.vessels.map(p=>p.id));for(const [id,obj]of r.vessels)if(!vesselIds.has(id)){r.scene.remove(obj);obj.traverse(child=>{const m=child as THREE.Mesh;if(m.geometry&&m.geometry!==unitBox)m.geometry.dispose();if(child instanceof THREE.InstancedMesh)child.dispose()});r.vessels.delete(id)}
  for(const p of actors.vessels){if(!r.vessels.has(p.id)){const v=vMap.get(p.id);if(!v)continue;const g=makeVessel(v);r.scene.add(g);r.vessels.set(p.id,g)}}
  // Equipment is animated exclusively when leased by a model step. Crane cycle is representative
  // within the recorded batch interval, not an independent or measured lift schedule.
  const cranes=new Map((snapshot?.cranes??[]).map(c=>[c.id,c]))
  for(const b of berthGeo){const st=snapshot?.berths.find(v=>v.id===b.id);r.infra.berthAreas[b.id].material=mat(layers.depth?depthColor(b.depth):categoryColors[st?.status??'open']??palette.idle)
   const vessel=snapshot?.vessels.find(v=>v.berth===b.id&&v.status==='berthed')
   r.infra.craneGroups[b.id].forEach((g,i)=>{
    g.visible=layers.cranes;const crane=cranes.get(`${b.id==='B4'||b.id==='B5'?'MHC':'QC'}-${b.id}-${i+1}`) as (Snapshot['cranes'][number]&{progress?:number;direction?:'import'|'export'|null})|undefined
    const working=crane?.status==='working'||(vessel?.phase==='quay-working'&&!crane);const exportLift=crane?.direction==='export';const pr=crane?.progress??vessel?.progress??0
    const trolley=g.userData.trolley as THREE.Group|undefined,cargo=g.userData.cargo as THREE.Mesh|undefined,cable=g.userData.cable as THREE.Line|undefined
    if(trolley){const p=working?((pr*6+i*.125)%1+1)%1:0,shipZ=b.id==='B4'||b.id==='B5'?-7.5:-6,landZ=b.id==='B4'||b.id==='B5'?2.4:8.4
     const from=exportLift?landZ:shipZ,to=exportLift?shipZ:landZ;let z=from,h=3.2,carry=false
     if(working){if(p<.14){h=3.8-p/.14*2.4}else if(p<.3){h=1.4+(p-.14)/.16*4;carry=true}else if(p<.57){h=5.4;z=from+(to-from)*(p-.3)/.27;carry=true}else if(p<.73){h=5.4-(p-.57)/.16*4.15;z=to;carry=true}else if(p<.86){h=1.25+(p-.73)/.13*4.15;z=to}else{h=5.4;z=to+(from-to)*(p-.86)/.14}}
     trolley.position.set(trolley.position.x,h,z);if(cargo)cargo.visible=working&&carry&&layers.cranes
     if(cable){const pos=cable.geometry.getAttribute('position') as THREE.BufferAttribute;const top=b.id==='B4'||b.id==='B5'?11:10.3;pos.setXYZ(0,trolley.position.x,top,z);pos.setXYZ(1,trolley.position.x,h,z);pos.needsUpdate=true;cable.geometry.computeBoundingSphere()}
    }
   })
  }
  // Stock geometry changes only on stock events; renderer doesn't synthesize cargo stock.
  const dummy=new THREE.Object3D(),col=new THREE.Color()
  for(const b of yardGeo){const mesh=r.infra.stockMeshes[b.id],data=snapshot?.yardBlocks.find(y=>y.id===b.id),n=Math.round(Math.min(1,Math.max(0,(data?.stock??0)/(data?.capacity||1)))*STACK_CAP);mesh.visible=layers.yard
   if(stockCounts.current[b.id]===n&&mesh.count===n)continue;stockCounts.current[b.id]=n;mesh.count=n
   for(let i=0;i<n;i++){const pos=stackAt(i);dummy.position.set(...pos);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,col.setHex(palette.stackColors[(i*17+Math.floor(i/STACK_COLS))%palette.stackColors.length]))}mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;mesh.computeBoundingSphere()
  }
  const assignments=(snapshot as (Snapshot&{rtgs?:{id:string;blockId:string|null;status:string;task:string|null;progress:number;truckingId?:string}[]})|null)?.rtgs??[]
  const allPos=new Map([...actors.trucks,...actors.tractors].map(p=>[p.id,p]))
  r.infra.rtgs.forEach((g,i)=>{const task=assignments[i],working=task?.status==='working';g.visible=layers.cranes;const home=g.userData.home as {x:number;z:number},y=yardGeo.find(b=>b.id===task?.blockId),truck=task?.truckingId?allPos.get(task.truckingId):null
   if(working&&truck){g.position.set(truck.x,.43,truck.z);g.rotation.y=truck.angle+Math.PI/2}else if(working&&y){g.position.set(y.x-10+(i%6)*4,.43,y.z+10.5);g.rotation.y=Math.PI/2}else {g.position.set(home.x,.43,home.z);g.rotation.y=0}
   const trolley=g.userData.trolley as THREE.Group|undefined,cargo=g.userData.cargo as THREE.Mesh|undefined,cable=g.userData.cable as THREE.Line|undefined
   if(trolley){const p=working?Math.max(0,Math.min(1,task?.progress??0)):0;const pickup=task?.task==='pickup'||task?.task==='internal-dispatch',traverse=pickup?1-p:p;const x=(traverse-.5)*2.2,h=working ? .72+Math.sin(p*Math.PI)*1.1:1.88;trolley.position.set(x,h,0);if(cargo)cargo.visible=!!working&&p>.20&&p<.82
    if(cable){const pos=cable.geometry.getAttribute('position') as THREE.BufferAttribute;pos.setXYZ(0,x,2.5,0);pos.setXYZ(1,x,h,0);pos.needsUpdate=true;cable.geometry.computeBoundingSphere()}
   }
  })
  // Lights/barriers reflect actual open capacity and lane occupancy.
  const busyIn=new Set<number>(),busyOut=new Set<number>();for(const t of snapshot?.trucks??[]){const lane=(t as typeof t&{lane?:number}).lane;if(lane===undefined)continue;if(t.status==='gate-in')busyIn.add(lane);if(t.status==='gate-out')busyOut.add(lane)}
  for(const signal of r.infra.laneSignals){const {dir,index,light,barrier}=signal,available=index<(dir==='in'?(snapshot?.gateResources.entryAvailable??10):(snapshot?.gateResources.exitAvailable??8)),busy=(dir==='in'?busyIn:busyOut).has(index),m=light.material as THREE.MeshStandardMaterial;const c=!available?0xb74145:busy?0xe5af47:0x66d19b;m.color.setHex(c);m.emissive.setHex(c);m.emissiveIntensity=.32;barrier.rotation.z=available&&!busy?Math.PI/2:0}
  const draw=(u:number)=>{
   const vessels=mix(actors.vessels,old?.vessels,u),trucks=mix(actors.trucks,old?.trucks,u),tractors=mix(actors.tractors,old?.tractors,u);anim.poses=trucks;anim.tractors=tractors;anim.vessels=vessels
   for(const p of vessels){const g=r.vessels.get(p.id);if(!g)continue;g.position.set(p.x,0,p.z);g.rotation.y=p.angle;g.visible=layers.vessels;const wake=g.userData.wake as THREE.Group;if(wake)wake.visible=p.status==='inbound'||p.status==='outbound'}
   r.fleet.update(trucks,layers.trucks);r.tractors.update(tractors,layers.tractors)
   // Tug silhouettes correspond one-to-one to currently active transit leases.
   const escorts=new Set<string>();for(const p of vessels.filter(p=>p.status==='inbound'||p.status==='outbound')){const v=vMap.get(p.id);if(!v)continue;const n=v.kind==='Ocean-going'?2:1;for(let i=0;i<n;i++){const key=`${p.id}-escort-${i}`;escorts.add(key);let g=r.marine.get(key);if(!g){g=makeMarineBoat();g.userData.entityId=p.id;r.scene.add(g);r.marine.set(key,g)}const dx=(i-.5)*v.length/15,dz=-(3.7+i*.3);g.position.set(p.x+dx*Math.cos(p.angle)+dz*Math.sin(p.angle),.02,p.z-dx*Math.sin(p.angle)+dz*Math.cos(p.angle));g.rotation.y=p.angle;g.visible=layers.vessels}}
   for(const [key,g]of r.marine)if(!escorts.has(key)){r.scene.remove(g);g.traverse(o=>{if(o instanceof THREE.InstancedMesh)o.dispose()});r.marine.delete(key)}
   const id=selectedId??'',truck=r.fleet.find(id)??r.tractors.find(id),selected=r.vessels.get(id)??r.infra.yardBase[id]??r.infra.berthAreas[id]??r.infra.laneGroups[id]??(id==='GATES'?r.infra.gate:id==='PARKING'?r.infra.parking:null)
   r.helper.visible=!!selected&&selected.visible&&!truck;if(selected&&r.helper.visible){r.helper.setFromObject(selected);r.helper.update()}
   r.truckOutline.visible=!!truck;if(truck){r.truckOutline.position.set(truck.x,.76,truck.z);r.truckOutline.rotation.y=truck.angle}
   r.follow(followId);r.render()
  }
  anim.time=newTime
  if(old){const start=performance.now();const tick=(now:number)=>{if(document.hidden){draw(1);anim.raf=null;return}const u=Math.min(1,(now-start)/95);draw(u);anim.raf=u<1?requestAnimationFrame(tick):null};draw(0);anim.raf=requestAnimationFrame(tick)}
  else draw(1)
  return()=>{if(anim.raf!==null){cancelAnimationFrame(anim.raf);anim.raf=null}}
 },[snapshot,actors,layers,selectedId,followId,playbackRunning,playbackRate])
 return <div className="ps-viewport"><div className="ps-webgl" ref={host}/><div ref={labelHost} className="ps-labels">{labels.map(l=><button type="button" data-lab={l.id} key={l.id} aria-label={`${l.label}${l.sub?`, ${l.sub}`:''}, select`} onClick={()=>onSelect(l.selectId??l.id)} className={`ps-marker ${l.type} ${selectedId===l.id?'selected':''}`}><strong>{l.label}</strong>{l.sub&&<small>{l.sub}</small>}</button>)}</div></div>
}

const planPresets:Record<ScenePreset,string>={'Whole Port':'-103 -110 206 350',Berths:'-90 -100 180 126',Yard:'-90 15 140 85',Gates:'26 77 65 160','Top Down':'-103 -110 206 350'};
function Plan2D({snapshot,actors,selectedId,onSelect,preset,setPreset,layers,focusId,focusNonce,followId}:Props&{actors:ReturnType<typeof getActors>;preset:ScenePreset;setPreset:(p:ScenePreset)=>void;layers:Layers;followId:string|null}){
 const [view,setView]=useState<string|null>(null)
 useEffect(()=>setView(null),[preset])
 useEffect(()=>{if(!focusId)return;if(scenePresets.includes(focusId as ScenePreset)){setPreset(focusId as ScenePreset);setView(planPresets[focusId as ScenePreset]);return}const a=[...actors.vessels,...actors.trucks,...actors.tractors].find(a=>a.id===focusId);const b=berthGeo.find(b=>b.id===focusId),y=yardGeo.find(y=>y.id===focusId);if(a)setView(`${a.x-30} ${a.z-24} 60 48`);else if(b)setView(`${b.x-26} -21 52 45`);else if(y)setView(`${y.x-22} ${y.z-16} 44 32`);else if(focusId==='GATES')setView('26 87 65 85');else if(focusId==='PARKING')setView('30 115 40 65');else if(focusId==='RTG')setView(planPresets.Yard);else if(focusId==='PILOTS')setView(planPresets.Berths);else {const lane=[...entryLanes,...exitLanes].find(l=>l.id===focusId);if(lane)setView(`${lane.x-8} ${lane.z-12} 16 24`)}},[focusId,focusNonce])
 const bounds=view??planPresets[preset];
 const svgRef=useRef<SVGSVGElement>(null),boundsRef=useRef(bounds);boundsRef.current=bounds;
 const previousFollow=useRef<string|null>(null)
 useEffect(()=>{if(!followId){previousFollow.current=null;return}const p=[...actors.vessels,...actors.trucks,...actors.tractors].find(a=>a.id===followId);if(!p)return;const first=previousFollow.current!==followId;previousFollow.current=followId;const base=boundsRef.current.split(' ').map(Number),w=first?48:base[2],h=first?38:base[3];setView(`${p.x-w/2} ${p.z-h/2} ${w} ${h}`)},[followId,actors])

 useEffect(()=>{const svg=svgRef.current;if(!svg)return;type Pt={x:number;y:number};const pointers=new Map<number,Pt>();let origin:Pt[]=[];let base=[0,0,166,165];let dragged=false;let suppress=false;
 const begin=()=>{origin=[...pointers.values()];base=boundsRef.current.split(' ').map(Number)};
 const scale=()=>Math.min(svg.clientWidth/base[2],svg.clientHeight/base[3]);
 const write=(b:number[])=>setView(b.map(n=>n.toFixed(3)).join(' '));
 const down=(e:PointerEvent)=>{if(e.button!==0)return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});begin();if(pointers.size===1){dragged=false;suppress=false}};
 const move=(e:PointerEvent)=>{if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});const to=[...pointers.values()];if(!origin.length)return;const a=origin[0],b=to[0],dist=Math.hypot(b.x-a.x,b.y-a.y);if(dist>5||to.length>1){dragged=true;suppress=true;if(!svg.hasPointerCapture(e.pointerId))try{svg.setPointerCapture(e.pointerId)}catch{};e.preventDefault();if(to.length>1&&origin.length>1){const d0=Math.hypot(origin[1].x-a.x,origin[1].y-a.y),d1=Math.hypot(to[1].x-b.x,to[1].y-b.y),f=Math.max(20/base[2],Math.min(310/base[2],d0/Math.max(1,d1))),cx=(b.x+to[1].x-a.x-origin[1].x)/2/scale(),cy=(b.y+to[1].y-a.y-origin[1].y)/2/scale();write([base[0]+base[2]*(1-f)/2-cx,base[1]+base[3]*(1-f)/2-cy,base[2]*f,base[3]*f])}else write([base[0]-(b.x-a.x)/scale(),base[1]-(b.y-a.y)/scale(),base[2],base[3]])}};
 const up=(e:PointerEvent)=>{pointers.delete(e.pointerId);if(svg.hasPointerCapture(e.pointerId))try{svg.releasePointerCapture(e.pointerId)}catch{};if(pointers.size)begin();if(dragged)suppress=true;};
 const click=(e:MouseEvent)=>{if(suppress){e.preventDefault();e.stopPropagation();suppress=false}};
 const wheel=(e:WheelEvent)=>{e.preventDefault();const b=boundsRef.current.split(' ').map(Number),f=Math.max(20/b[2],Math.min(310/b[2],Math.exp(e.deltaY*.0014)));write([b[0]+b[2]*(1-f)/2,b[1]+b[3]*(1-f)/2,b[2]*f,b[3]*f])};
 svg.addEventListener('pointerdown',down);svg.addEventListener('pointermove',move,{passive:false});svg.addEventListener('pointerup',up);svg.addEventListener('pointercancel',up);svg.addEventListener('click',click,true);svg.addEventListener('wheel',wheel,{passive:false});return()=>{svg.removeEventListener('pointerdown',down);svg.removeEventListener('pointermove',move);svg.removeEventListener('pointerup',up);svg.removeEventListener('pointercancel',up);svg.removeEventListener('click',click,true);svg.removeEventListener('wheel',wheel)}
 },[]);
 const interactive=(id:string,label:string)=>({role:'button',tabIndex:0,'aria-label':label,onClick:()=>onSelect(id),onKeyDown:(e:React.KeyboardEvent)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelect(id)}}});const sel=(id:string)=>selectedId===id?' ps-map-selected':''
 const qLabels=layers.queues?actors.queues:[]
 const laneOccupancy=new Map<string,number>();for(const t of snapshot?.trucks??[]){const lane=(t as typeof t&{lane?:number}).lane;if(lane===undefined)continue;if(t.status==='gate-in'||t.status==='gate-out')laneOccupancy.set(`${t.status==='gate-in'?'IN':'OUT'}-${String(lane+1).padStart(2,'0')}`,1)}
 const drawVehicle=(a:Placement,internal=false)=><g key={a.id} data-actor-id={a.id} data-x={a.x.toFixed(3)} data-z={a.z.toFixed(3)} data-status={a.status} data-loaded={a.loaded?'true':'false'} data-queue={a.queue??''} data-rank={a.rank??''} transform={`translate(${a.x} ${a.z}) rotate(${-a.angle*180/Math.PI})`} {...interactive(a.id,`${a.id}, ${a.status}, ${a.direction}, ${a.loaded?'loaded':'empty'}`)} className={`ps-map-target ps-map-vehicle${sel(a.id)}`}>
  <rect x="-0.87" y="-.22" width="1.68" height=".44" rx=".08" fill="#334f55" stroke={a.id===selectedId?'#00e0c3':'#bdc8b8'} strokeWidth={a.id===selectedId ? .16 : .035}/>
  <rect x="-.82" y="-.19" width="1.11" height=".38" fill={a.loaded?(a.direction==='export'?'#599a94':'#bc7651'):'#819392'}/>
  <rect x=".33" y="-.19" width=".48" height=".38" fill={internal?'#d5ac55':'#f0eee1'}/>
  <rect x=".73" y="-.135" width=".04" height=".27" fill="#32505c"/>
  <circle cx="-.60" cy="-.23" r=".07" fill="#243e46"/><circle cx=".54" cy="-.23" r=".07" fill="#243e46"/>
 </g>
 return <div className="ps-viewport ps-plan"><svg ref={svgRef} viewBox={bounds} role="group" aria-label="Interactive 2D port operations map. Drag to pan and pinch or wheel to zoom. Fictional schematic local coordinates." preserveAspectRatio="xMidYMid meet">
  <defs><pattern id="waterGrid" width="16" height="11" patternUnits="userSpaceOnUse"><path d="M2 4h5m3 4h2" stroke="#89b6bf" strokeWidth=".14" opacity=".36"/></pattern></defs>
  <rect x="-500" y="-500" width="1000" height="1000" fill="#376b81"/><rect x="-500" y="-500" width="1000" height="1000" fill="url(#waterGrid)"/>
  <path d="M-89 0h178v177H-89zM-4 177h103v59H-4z" fill="#cdd0c3" stroke="#a1b6ae" strokeWidth=".5"/><rect x="-72.5" y="0" width="145" height="19" fill="#b5c2b8"/>
  {roadNetwork.map(r=>{const d=r.points.map((p,i)=>`${i?'L':'M'}${p[0]} ${p[1]}`).join(' ');return <g key={r.id}><path d={d} fill="none" stroke={r.kind==='main'||r.kind==='external'?'#53686e':'#738487'} strokeLinecap="square" strokeLinejoin="round" strokeWidth={r.width}/>{r.width>3&&<path d={d} fill="none" stroke="#e1ddc5" strokeDasharray="1.5 2.4" strokeWidth=".09"/>}</g>})}
  <text x="-85" y="-94" fill="#e1f0ee" fontSize="2.5" letterSpacing=".55">ROADSTEAD / SCHEMATIC APPROACH</text><path d="M-76 -23H76" stroke="#92b7b8" strokeDasharray="1.2 2" strokeWidth=".36"/>
  {berthGeo.map(b=>{const st=snapshot?.berths.find(s=>s.id===b.id);return <g key={b.id} {...interactive(b.id,`${b.id}, ${b.length} m length, ${b.depth} m nominal depth, ${st?.status??'open'}`)} className={`ps-map-target${sel(b.id)}`}><rect x={b.start+.18} y=".5" width={b.end-b.start-.36} height="12" rx=".2" fill={colorHex(layers.depth?depthColor(b.depth):categoryColors[st?.status??'open'])} stroke="#e2e9dc" strokeWidth=".3"/><rect x={b.start+.18} y="3" width={b.end-b.start-.36} height="9.5" fill="#b7c6bc" opacity=".8"/><text x={b.x} y="7.5" textAnchor="middle" fill="#1e4e58" fontSize="3.5" fontWeight="800">{b.id}</text><text x={b.x} y="10.2" textAnchor="middle" fill="#365b60" fontSize="1.8">{b.length}m · {b.depth}m</text>{layers.cranes&&Array.from({length:b.cranes},(_,i)=><g key={i} transform={`translate(${b.start+(i+.5)*(b.end-b.start)/b.cranes},2)`}><rect x="-1.6" y="-4" width="3.2" height="6" rx=".4" fill="#c58a52" stroke="#e2c199" strokeWidth=".3"/><path d="M-1 -3h2v4h-2z" stroke="#624f42" strokeWidth=".25" fill="none"/></g>)}</g>})}
  {yardGeo.map(b=>{const y=snapshot?.yardBlocks.find(y=>y.id===b.id),n=Math.min(STACK_ROWS*STACK_COLS,Math.max(0,Math.round((y?.stock??0)/(y?.capacity||1)*STACK_ROWS*STACK_COLS)));return <g key={b.id} {...interactive(b.id,`${b.id}, ${y?.stock??0} TEU stocked of ${y?.capacity??0}`)} className={`ps-map-target${sel(b.id)}`}><rect x={b.x-b.width/2} y={b.z-b.depth/2} width={b.width} height={b.depth} fill="#a1aaa1" stroke="#dbe4d9" strokeWidth=".4" rx=".25"/>
   {layers.yard&&Array.from({length:n},(_,i)=>{const [x,_height,z]=stackAt(i);return <rect key={i} x={b.x+x-.61} y={b.z+z-.26} width="1.23" height=".53" rx=".06" fill={colorHex(palette.stackColors[(i*17+Math.floor(i/STACK_COLS))%palette.stackColors.length])}/>})}
   {layers.labels&&<g><rect x={b.x-6} y={b.z-2.05} width="12" height="4.3" rx=".8" fill="#173f4c"/><text x={b.x} y={b.z+.75} textAnchor="middle" fill="#e9f0e4" fontSize="2.1" fontWeight="700">{b.id} · {Math.round((y?.stock??0)/(y?.capacity||1)*100)}%</text></g>}</g>})}
  <g {...interactive('PARKING','Truck staging and parking, 450 reference capacity')} className={`ps-map-target${sel('PARKING')}`}><rect x={parkingGeo.x-parkingGeo.width/2} y={parkingGeo.z-parkingGeo.depth/2} width={parkingGeo.width} height={parkingGeo.depth} fill="transparent" stroke="#d8e0cc" strokeWidth=".45"/><text x={parkingGeo.x} y={parkingGeo.z-22.5} textAnchor="middle" fill="#f5eed6" fontSize="2.3" fontWeight="800">STAGING · 450</text></g>
  <g {...interactive('GATES','Gates, 10 inbound including two OCR, 8 outbound')} className={`ps-map-target${sel('GATES')}`}><rect x={gateGeo.x-gateGeo.width/2} y={gateGeo.z-gateGeo.depth/2} width={gateGeo.width} height={gateGeo.depth} fill="#66797d" stroke="#d5e2ca" strokeWidth=".48"/><text x={gateGeo.x} y={gateGeo.z+8.5} textAnchor="middle" fontSize="2.3" fill="#31525d" fontWeight="700">GATE CONTROL</text></g>
  {[...entryLanes,...exitLanes].map(l=>{const open=l.index<(l.dir==='in'?(snapshot?.gateResources.entryAvailable??10):(snapshot?.gateResources.exitAvailable??8)),busy=laneOccupancy.has(l.id);return <g key={l.id} data-gate-lane={l.id} {...interactive(l.id,`${l.id}, ${!open?'closed':busy?'occupied':'available'}`)} className={`ps-map-target${sel(l.id)}`}><rect x={l.x-l.width/2} y={l.z-5.9} width={l.width} height="11.8" rx=".12" fill={!open?'#9f574f':busy?'#ab8752':'#82978d'} stroke="#d7dcc8" strokeWidth=".12"/><rect x={l.x+.13} y={l.z-.45} width=".45" height=".9" fill="#e4dbca"/><circle cx={l.x-.29} cy={l.z-.41} r=".15" fill={!open?'#f7816d':busy?'#ffe18b':'#77f3af'}/><path d={`M${l.x-.5} ${l.z+1.15}h1`} stroke="#ece3d5" strokeWidth=".13"/><text x={l.x} y={l.z-4.5} textAnchor="middle" fill="#f2ead9" fontSize=".74">{l.index+1}</text></g>})}
  {[[-65,111,28,18],[-30,111,30,18],[-65,141,28,20],[-29,142,31,19],[12,114,24,22],[12,146,24,16],[76,62,17,13]].map(([x,y,w,h],i)=><rect key={i} x={x-w/2} y={y-h/2} width={w} height={h} fill="#849b92" stroke="#c9dbcf" strokeWidth=".55"/>)}
  {layers.vessels&&actors.vessels.map(a=>{const v=snapshot?.vessels.find(v=>v.id===a.id),l=(v?.length??200)/10,w=Math.max(2.8,l*.16);return <g key={a.id} data-actor-id={a.id} data-x={a.x.toFixed(3)} data-z={a.z.toFixed(3)} data-status={a.status} transform={`translate(${a.x} ${a.z}) rotate(${-a.angle*180/Math.PI})`} {...interactive(a.id,`${v?.name??a.id}, ${a.status}`)} className={`ps-map-target${sel(a.id)}`}><path d={`M${-l/2} ${-w*.42}L${l*.27} ${-w*.5}Q${l*.44} ${-w*.45} ${l*.5} 0Q${l*.44} ${w*.45} ${l*.27} ${w*.5}L${-l/2} ${w*.42}Z`} fill={colorHex(categoryColors[a.status])} stroke="#e7eeee" strokeWidth=".4"/><rect x={-l*.38} y={-w*.33} width={l*.12} height={w*.66} fill="#e9e9dc"/>{Array.from({length:Math.max(6,Math.floor(l/2))},(_,i)=><rect key={i} x={-l*.22+i*l*.59/Math.max(6,Math.floor(l/2))} y={-w*.31} width={l*.55/Math.max(6,Math.floor(l/2))} height={w*.62} fill={colorHex(palette.stackColors[i%6])} stroke="#c8dcd2" strokeWidth=".08"/>)}{layers.labels&&<text x="0" y={-w*.7} textAnchor="middle" fill="#f1f6ed" fontSize="2.3" fontWeight="700">{a.id}</text>}</g>})}
  {layers.trucks&&actors.trucks.map(a=>drawVehicle(a))}{layers.tractors&&actors.tractors.map(a=>drawVehicle(a,true))}
  {qLabels.filter(q=>q.count>0).map(q=><g key={q.id} transform={`translate(${q.x} ${q.z})`} data-queue-count={q.count} data-queue-stage={q.stage}><rect x="-4" y="-1.9" width="8" height="3.7" rx=".7" fill="#4e402d" stroke="#ffd292" strokeWidth=".24"/><text x="0" y=".86" fontWeight="800" textAnchor="middle" fontSize="2.25" fill="#fff0d0">{q.count}{q.overflow>0?'+':''}</text></g>)}
  {layers.labels&&selectedId&&[...actors.trucks,...actors.tractors].filter(a=>a.id===selectedId).map(a=><g key={a.id} transform={`translate(${a.x} ${a.z-1.15})`}><rect x="-7.5" y="-1.7" width="15" height="3.0" rx=".5" fill="#133b47"/><text textAnchor="middle" fontSize="1.4" y=".5" fill="#ffffff">{a.id} {a.loaded?'• loaded':''}</text></g>)}
  <g transform="translate(-82 169)"><rect width="10" height=".5" fill="#244d54"/><path d="M0 -1v2m10 -2v2" stroke="#244d54" strokeWidth=".2"/><text x="5" y="-1.6" textAnchor="middle" fill="#244d54" fontSize="1.8">100 m</text></g>
 </svg></div>

}

export default function PortScene(props:Props){
 const {snapshot,selectedId,onSelect,focusId,focusNonce,followRequestNonce,className=''}=props
 const [mode,setMode]=useState<Mode>('3D'),[preset,setPreset]=useState<ScenePreset>(()=>typeof window!=='undefined'&&window.matchMedia('(max-width:650px)').matches?'Berths':'Whole Port'),[layers,setLayers]=useState<Layers>(DEFAULT_LAYERS),[quality,setQuality]=useState<Quality>(()=>typeof window!=='undefined'&&window.matchMedia('(max-width:650px)').matches?'Lite':'Standard'),[reason,setReason]=useState(''),[menu,setMenu]=useState<'layers'|'objects'|null>(null),[resetKey,setResetKey]=useState(0),[followId,setFollowId]=useState<string|null>(null),[groundNonce,setGroundNonce]=useState(0),[query,setQuery]=useState('')
 const actors=useMemo(()=>getActors(snapshot,selectedId,quality==='Lite'?MAX_LITE_TRUCKS:MAX_TRUCKS),[snapshot,selectedId,quality])
 const vesselCount=snapshot?.vessels.length??0,truckCount=snapshot?.trucks.reduce((n,t)=>n+t.count,0)??0,truckActors=snapshot?.trucks.length??0,tractorCount=(snapshot as (Snapshot&{internalTractors?:unknown[]})|null)?.internalTractors?.length??0
 const activeFollow=!!selectedId&&[...actors.vessels,...actors.trucks,...actors.tractors].some(p=>p.id===selectedId)
 useEffect(()=>{if(followId&&selectedId!==followId)setFollowId(null)},[selectedId])
 const followNonceRef=useRef<number|undefined>(undefined)
 useEffect(()=>{if(followRequestNonce!==undefined&&followRequestNonce!==followNonceRef.current&&followRequestNonce>0&&selectedId)setFollowId(selectedId);followNonceRef.current=followRequestNonce},[followRequestNonce,selectedId])
 // Changing scene preset exits follow mode; toggling 2D/3D preserves time/selection.
 const choosePreset=(p:ScenePreset)=>{setPreset(p);setFollowId(null)}
 const queueInfo=actors.queues
 const overflow=queueInfo.reduce((n,q)=>n+q.overflow,0)
 const allOptions=menu==='objects'?[
  ...berthGeo.map(b=>({id:b.id,label:`${b.id} · ${snapshot?.berths.find(s=>s.id===b.id)?.status??'Open'}`})),
  ...(snapshot?.vessels??[]).map(v=>({id:v.id,label:`${v.id} · ${v.status}`})),
  ...yardGeo.map(b=>({id:b.id,label:`${b.id} · stock`})),
  {id:'GATES',label:'Gate control'},{id:'PARKING',label:'Staging'},{id:'RTG',label:'RTG pool'},{id:'PILOTS',label:'Marine resource pool'},
  ...[...entryLanes,...exitLanes].map(l=>({id:l.id,label:`${l.id} · ${l.dir==='in'?'inbound':'outbound'} lane`})),
  ...(snapshot?.trucks??[]).map(t=>({id:t.id,label:`${t.id} · ${String((t as typeof t&{direction?:string}).direction??'import').toUpperCase()} · ${t.status.replaceAll('-',' ')}`})),
  ...actors.tractors.map(t=>({id:t.id,label:`${t.id} · terminal tractor · ${t.status.replaceAll('-',' ')}`}))
 ]:[]
 const options=allOptions.filter(o=>o.label.toLowerCase().includes(query.trim().toLowerCase()))
 const onFailure=(why:string)=>{setReason(why);setMode('2D')};const setView=(v:Mode)=>{setReason('');setMode(v)}
 return <section className={`port-scene ${className}`} aria-label="Port spatial workbench" data-visible-trucks={layers.trucks?actors.trucks.length:0} data-total-trucks={truckActors} data-visible-tractors={layers.tractors?actors.tractors.length:0} data-total-tractors={tractorCount} data-sim-time={snapshot?.timeSec??0} data-follow-id={followId??''} data-queue-count={queueInfo.reduce((n,q)=>n+q.count,0)} data-view-mode={mode}>
  {mode==='3D'?<Scene3D key={resetKey} {...props} actors={actors} preset={preset} setPreset={choosePreset} layers={layers} quality={quality} onFailure={onFailure} followId={followId} groundNonce={groundNonce}/>:<Plan2D key={resetKey} {...props} actors={actors} preset={preset} setPreset={choosePreset} layers={layers} followId={followId}/>}
  <div className="ps-toolbar"><div className="ps-switch" role="group" aria-label="Spatial view"><button type="button" className={mode==='3D'?'active':''} aria-pressed={mode==='3D'} onClick={()=>setView('3D')}>◈ <span>3D</span></button><button type="button" className={mode==='2D'?'active':''} aria-pressed={mode==='2D'} onClick={()=>setView('2D')}>▤ <span>2D</span></button></div><div className="ps-tools"><button type="button" className="ps-pill" onClick={()=>{setMenu(menu==='objects'?null:'objects');setQuery('')}} aria-expanded={menu==='objects'}>Objects <span className="ps-tool-icon">⌄</span></button><button type="button" className="ps-pill" onClick={()=>setMenu(menu==='layers'?null:'layers')} aria-expanded={menu==='layers'}>Layers <span className="ps-tool-icon">⌄</span></button><button type="button" className="ps-pill ps-quality" aria-label={`Graphics quality ${quality}, toggle`} onClick={()=>setQuality(quality==='Standard'?'Lite':'Standard')}>{quality}</button></div></div>
  {menu&&<aside className="ps-flyout" aria-label={menu==='layers'?'Map layers':'Select object'}><div className="ps-fly-head"><strong>{menu==='layers'?'Visibility layers':'Select an object'}</strong><button aria-label="Close menu" type="button" onClick={()=>setMenu(null)}>×</button></div>{menu==='layers'?<div className="ps-layerlist">{(Object.keys(layers)as(keyof Layers)[]).map(k=><label key={k}><input type="checkbox" checked={layers[k]} onChange={e=>setLayers({...layers,[k]:e.target.checked})}/><span>{k==='depth'?'Nominal berth depth (LWS)':k==='tractors'?'Terminal tractors':k==='queues'?'Physical queue markers':k[0].toUpperCase()+k.slice(1)}</span></label>)}</div>:<><input className="ps-object-search" aria-label="Find active object" placeholder="Search ID, lane, status…" value={query} onChange={e=>setQuery(e.target.value)}/><small className="ps-object-count">{options.length.toLocaleString()} active or fixed objects{options.length>180?' · showing first 180':''}</small>{options.slice(0,180).map(o=><button className={`ps-object ${selectedId===o.id?'chosen':''}`} type="button" key={o.id} onClick={()=>{onSelect(o.id);setMenu(null)}}>{o.label}</button>)}</>}</aside>}
  {reason&&<div className="ps-fallback" role="status">{reason}<button type="button" onClick={()=>setView('3D')}>Retry 3D</button></div>}
  {(activeFollow||followId)&&<div className="ps-follow"><button type="button" className={`ps-pill ${followId?'ps-follow-active':''}`} aria-label="Follow selected vehicle" aria-pressed={!!followId} onClick={()=>setFollowId(followId?null:selectedId)}><span aria-hidden="true">◎</span> {followId?'Following '+followId:'Follow selected'}</button>{mode==='3D'&&selectedId&&[...actors.trucks,...actors.tractors].some(p=>p.id===selectedId)&&<button type="button" className="ps-pill ps-ground" aria-label="Ground-level close-up" onClick={()=>setGroundNonce(n=>n+1)}>Close-up</button>}{followId&&!activeFollow&&<span>Vehicle not active at this time</span>}</div>}
  <div className="ps-bottom"><div className="ps-presets" aria-label="Camera presets">{scenePresets.map(p=><button type="button" aria-pressed={preset===p} className={p===preset?'active':''} key={p} onClick={()=>choosePreset(p)}>{p==='Whole Port'?'Whole':p==='Top Down'?'Top':p}</button>)}<button className="ps-reset" type="button" title="Reset view" aria-label="Reset camera view" onClick={()=>{choosePreset('Whole Port');setResetKey(k=>k+1)}}>↺</button></div><div className="ps-legend">{layers.depth?<><span><i className="ps-dot" style={{background:'#265c81'}}/>14 m</span><span><i className="ps-dot" style={{background:'#528d9b'}}/>13 m</span><span><i className="ps-dot" style={{background:'#92b7ba'}}/>10 m LWS</span></>:<><span><i className="ps-dot hold"/>Queue</span><span><i className="ps-dot occupied"/>Working</span><span><i className="ps-dot" style={{background:'#d5ac55'}}/>Internal</span><span><i className="ps-dot closed"/>Closed</span></>}</div></div>
  <div className="ps-caption"><span>FICTIONAL SCHEMATIC · 10 M / UNIT · STACK GLYPHS REPRESENTATIVE</span><span>{layers.vessels?actors.vessels.length:0}/{vesselCount} vessels · {layers.trucks?actors.trucks.length:0}/{truckActors} trucks · {layers.tractors?actors.tractors.length:0}/{tractorCount} tractors · {truckCount.toLocaleString()} visits{overflow>0?` · ${overflow.toLocaleString()} waiting beyond drawn slots`:''}</span></div>
 </section>
}
