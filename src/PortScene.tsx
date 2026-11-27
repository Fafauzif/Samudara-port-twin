import React, {useEffect,useMemo,useRef,useState} from 'react'
import * as THREE from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import type {Snapshot} from './model'
import {berthGeo,yardGeo,gateGeo,parkingGeo,palette,presetCamera,scenePresets,type ScenePreset,stageGeo} from './portGeometry'
import './scene.css'

type Props={snapshot:Snapshot|null; selectedId:string|null;onSelect:(id:string)=>void;focusId?:string|null;focusNonce?:number;className?:string}
type V = Snapshot['vessels'][number]
type T = Snapshot['trucks'][number]
type Layers={vessels:boolean;yard:boolean;trucks:boolean;cranes:boolean;labels:boolean;depth:boolean}
type Mode='3D'|'2D'
type Quality='Standard'|'Lite'
type Placement = {id:string;x:number;z:number;angle:number;label:string;status:string}
const DEFAULT_LAYERS:Layers={vessels:true,yard:true,trucks:true,cranes:true,labels:true,depth:false}
const unitBox=new THREE.BoxGeometry(1,1,1)
const categoryColors:Record<string,number>={waiting:palette.hold,inbound:0x73c0bf,berthed:0x2f9b91,outbound:0x73c0bf,open:0x70a594,occupied:0x2f9b91,closed:0xca6957,approach:0xd8a465,staging:0xd8a465,'gate-in':0xe6d3a0,'yard-wait':0xe1a64d,retrieving:0x4dc7b3,'gate-out-wait':0xd8a465,'gate-out':0xa6d6c8}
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
 compact(g);return g
}
function makeRTG(electric=false){const g=new THREE.Group(),c=electric?0x447e7c:0xa6895c;for(const x of [-3.5,3.5])for(const z of [-1.4,1.4]){box(g,x,2.8,z,.35,5.6,.45,c);box(g,x,.3,z,1,.6,1,0x3b4e4e)}for(const z of [-1.4,1.4])box(g,0,5.7,z,7.3,.6,.5,c);box(g,1,5.8,0,2,1,2,c);box(g,3.3,4.7,0,.7,.9,1.1,palette.white);compact(g);return g}
function hullShape(l:number,w:number){const sh=new THREE.Shape();sh.moveTo(-l/2+w*.25,-w*.46);sh.lineTo(l*.25,-w*.5);sh.quadraticCurveTo(l*.43,-w*.45,l*.5,0);sh.quadraticCurveTo(l*.43,w*.45,l*.25,w*.5);sh.lineTo(-l/2+w*.25,w*.46);sh.lineTo(-l/2,w*.22);sh.lineTo(-l/2,-w*.22);sh.closePath();return sh}
function makeVessel(v:V){const group=new THREE.Group(),l=v.length/10,w=Math.max(2.8,Math.min(4.8,l*.16));
 const hull=new THREE.ExtrudeGeometry(hullShape(l,w),{depth:1.35,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.18,bevelThickness:.12,curveSegments:3});hull.rotateX(-Math.PI/2);const ship=new THREE.Mesh(hull,mat(v.kind==='Ocean-going'?0x324b5b:v.kind==='Feeder'?0x3e6472:0x56717b,.15));ship.position.y=-.12;ship.castShadow=true;group.add(ship)
 const deck=new THREE.ShapeGeometry(hullShape(l*.97,w*.91),5);deck.rotateX(-Math.PI/2);const d=new THREE.Mesh(deck,mat(0xc2c5b7));d.position.y=1.4;group.add(d)
 box(group,-l*.36,2.2,0,l*.13,1.65,w*.78,palette.white);box(group,-l*.37,3.25,0,l*.115,.5,w*.69,0xe4e4d8);box(group,-l*.40,3.35,-w*.36,l*.095,.24,.12,0x2f4d5e);box(group,-l*.40,3.35,w*.36,l*.095,.24,.12,0x2f4d5e);box(group,-l*.42,3.6,.3,l*.032,.65,.48,0xba6748);box(group,-l*.42,3.95,.3,l*.034,.16,.5,0x364c58)
 const rows=v.kind==='Ocean-going'?3:2,cols=Math.max(4,Math.floor(l*.66/1.85));for(let j=0;j<cols;j++)for(let r=0;r<rows;r++){const x=-l*.24+j*l*.54/cols,z=(r-(rows-1)/2)*w*.72/rows;box(group,x,1.75,z,l*.51/cols,.7,w*.62/rows,palette.stackColors[(j*3+r)%palette.stackColors.length]);if((j+r)%3!==0)box(group,x,2.42,z,l*.51/cols,.64,w*.62/rows,palette.stackColors[(j+r+2)%palette.stackColors.length])}
 box(group,l*.39,1.55,0,1.05,.4,.75,palette.white);box(group,l*.35,1.95,0,.11,.9,.11,palette.white)
 compact(group);group.userData.entityId=v.id;return group
}
function makeMarineBoat(){const g=new THREE.Group();box(g,0,.4,0,2.7,.8,1.25,0x405b64);box(g,-.12,1.12,0,1.2,.8,1.1,0xf1e9d3);box(g,.1,1.45,-.55,.8,.3,.1,0x316b7a);box(g,-.7,1.53,.12,.28,.52,.27,0xd28b5b);box(g,1.25,.7,0,.35,.18,.95,0xd4b16d);compact(g);return g}
function makeTruck(){const g=new THREE.Group();box(g,-.5,.42,0,1.6,.58,.68,0x526968);box(g,.68,.55,0,.62,.9,.72,0xdde7db);box(g,.98,.68,0,.08,.35,.60,0x335965);box(g,-.5,.95,0,1.65,.76,.67,0xc6814e);for(const x of [-1,.65])for(const z of [-.39,.39])box(g,x,.19,z,.37,.38,.19,0x344b51);compact(g);return g}
function positionVessels(s:Snapshot|null):Placement[]{let wait=0,inbound=0,out=0;return (s?.vessels??[]).map(v=>{
 let x=0,z=-8,angle=0;const b=berthGeo.find(b=>b.id===v.berth);if(v.status==='berthed'&&b){x=b.x;z=-3.8;angle=0}else if(v.status==='inbound'){const p=Math.max(0,Math.min(1,safe(v.progress)));x=b?b.x+(1-p)*15:20;z=-12-(1-p)*28-(inbound++%2)*7}else if(v.status==='outbound'){const p=Math.max(0,Math.min(1,safe(v.progress)));x=b?b.x-p*15:-30;z=-11-p*33-(out++%2)*8;angle=Math.PI}else{const i=wait++;x=-56+(i%4)*37;z=-31-Math.floor(i/4)*13;angle=(i%2)*.1-.045}
 return {id:v.id,x,z,angle,label:v.id,status:v.status}
 })}
function positionTrucks(s:Snapshot|null):Placement[]{const count:Record<string,number>={};return (s?.trucks??[]).map(t=>{
 const key=['yard-wait','retrieving'].includes(t.status)?`${t.status}:${t.blockId}`:t.status;const idx=count[key]??0;count[key]=idx+1;const q=stageGeo[t.status]??stageGeo.approach;let x=q[0]-q[2]/2+(idx%Math.max(1,Math.floor(q[2]/2.8)))*2.8,z=q[1]-q[3]/2+Math.floor(idx/Math.max(1,Math.floor(q[2]/2.8)))*1.6;
 if(t.status==='yard-wait'||t.status==='retrieving'){const block=yardGeo.find(y=>y.id===t.blockId);if(block){x=block.x-block.width/2+(idx%10)*2.8;z=block.z+(t.status==='retrieving'?block.depth/2-1.8:block.depth/2+1.4)+(idx%2)*.9}}
 if(t.status==='gate-in')z+=3*safe(t.progress);if(t.status==='gate-out')z-=3*safe(t.progress);return {id:t.id,x,z:Math.min(z,87),angle: ['gate-in','gate-out','approach'].includes(t.status)?Math.PI/2:0,label:t.id,status:t.status}
 })}
const MAX_VESSELS=24,MAX_TRUCKS=64
function getActors(s:Snapshot|null,selectedId:string|null,limit=MAX_TRUCKS){
 if(!s)return {vessels:[],trucks:[]};
 const prioritize=<A extends {id:string}>(array:A[],cap:number)=>{if(array.length<=cap)return array;const selected=array.find(v=>v.id===selectedId);return selected&&!array.slice(0,cap).includes(selected)?[...array.slice(0,cap-1),selected]:array.slice(0,cap)};
 // Keep all stages represented under a visual cap rather than drawing only oldest groups.
 const stages=new Map<string,T[]>();for(const t of s.trucks){const key=['yard-wait','retrieving'].includes(t.status)?`${t.status}:${t.blockId}`:t.status;const groups=stages.get(key)??[];groups.push(t);stages.set(key,groups)}
 const drawn:T[]=[];for(let i=0;i<8&&drawn.length<limit;i++)for(const groups of stages.values())if(groups[i]&&drawn.length<limit)drawn.push(groups[i]);
 const selectedTruck=s.trucks.find(t=>t.id===selectedId);if(selectedTruck&&!drawn.includes(selectedTruck)){if(drawn.length===limit)drawn.pop();drawn.push(selectedTruck)}
 const projected={...s,vessels:prioritize(s.vessels,MAX_VESSELS),trucks:drawn};
 return {vessels:positionVessels(projected),trucks:positionTrucks(projected)}
}
function drawInfrastructure(scene:THREE.Scene){
 const staticGeo=new THREE.Group();scene.add(staticGeo)
 // Water is deliberately schematic; no invented surveyed bathymetry or coastline.
 const water=new THREE.Mesh(new THREE.PlaneGeometry(2500,2500),mat(palette.water,0,.85));water.rotation.x=-Math.PI/2;water.position.y=-.27;water.receiveShadow=true;scene.add(water)
 box(staticGeo,0,-.26,43,165,.75,86,palette.land);box(staticGeo,0,.02,1,145,.55,3,0x8d9994);box(staticGeo,0,.18,10,145,.3,18,palette.apron)
 // Water approach marks (not navigational instructions), sparse buoy silhouette details.
 for(let i=0;i<7;i++){const x=-70+i*23;box(staticGeo,x,.1,-20,.25,.9,.25,0x5b827f);box(staticGeo,x,.7,-20,.55,.2,.55,0xe5b66b)}
 for(let i=0;i<30;i++){const x=-130+((i*59)%260),z=-90+((i*31)%70);box(staticGeo,x,-.235,z,5+(i%3)*2,.015,.045,0x4d8190)}
 // Quay rails and distinctly colored berth markings; lane centerlines are diagrammatic.
 for(const z of [1.5,7.1]) box(staticGeo,0,.42,z,145,.045,.18,0x6f817e)
 for(let x=-72;x<72;x+=3){box(staticGeo,x,.43,17,.9,.06,.12,palette.white);box(staticGeo,x,.46,.15,.36,.13,.4,0xe6c177)}
 const pick:THREE.Object3D[]=[];const berthAreas:Record<string,THREE.Mesh>={};const craneGroups:Record<string,THREE.Group[]>={}
 for(const b of berthGeo){const area=new THREE.Mesh(unitBox,mat(palette.idle));area.position.set(b.x,.51,.45);area.scale.set((b.end-b.start)-.2,.09,.55);area.userData.entityId=b.id;scene.add(area);pick.push(area);berthAreas[b.id]=area
  box(staticGeo,b.start,.46,4.5,.18,.055,8.5,0xe6e7db)
  const proxy=new THREE.Mesh(unitBox,new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));proxy.position.set(b.x,.49,6);proxy.scale.set(b.end-b.start,.5,12);proxy.userData.entityId=b.id;scene.add(proxy);pick.push(proxy)
  craneGroups[b.id]=[]
  for(let i=0;i<b.cranes;i++){const g=makeCrane(b.id==='B4'||b.id==='B5');g.position.set(b.start+(i+.5)*(b.end-b.start)/b.cranes,.45,2.5);g.userData.entityId=b.id;scene.add(g);pick.push(g);craneGroups[b.id].push(g)}
 }
 // Servicing corridor and yard grid.
 box(staticGeo,0,.25,19,150,.14,4.8,palette.road)
 box(staticGeo,-73,.25,51,5,.14,66,palette.road);box(staticGeo,4,.25,51,5,.14,66,palette.road);box(staticGeo,40,.25,51,5,.14,66,palette.road);box(staticGeo,0,.25,70,146,.14,5,palette.road)
 for(let x=-72;x<73;x+=4){box(staticGeo,x,.35,19,1.6,.018,.09,palette.roadMark);box(staticGeo,x,.35,70,1.6,.018,.09,palette.roadMark)}
 for(const x of [-73,4,40])for(let z=24;z<68;z+=4)box(staticGeo,x,.35,z,.09,.018,1.6,palette.roadMark)
 const yardBase:Record<string,THREE.Group>={};const stockMeshes:Record<string,THREE.InstancedMesh>={};const rtgs:THREE.Group[]=[]
 const stackGeom=new THREE.BoxGeometry(2.25,.82,.93),stackMat=mat(0xffffff,.05)
 for(const y of yardGeo){const g=new THREE.Group();g.position.set(y.x,.16,y.z);g.userData.entityId=y.id
  box(g,0,.1,0,y.width,.18,y.depth,0xa4b2a7);for(let i=-1;i<=1;i++)box(g,0,.215,i*5,y.width-.7,.045,.16,0x6f8c87)
  for(let row=0;row<8;row++)for(let col=0;col<11;col++)box(g,-12.5+col*2.5,.22,-6.3+row*1.8,2.16,.025,.87,0xc5cec0)
  compact(g);scene.add(g);pick.push(g);yardBase[y.id]=g
  const inst=new THREE.InstancedMesh(stackGeom,stackMat,88*3);inst.position.copy(g.position);inst.userData.entityId=y.id;inst.castShadow=true;inst.receiveShadow=true;inst.count=0;scene.add(inst);pick.push(inst);stockMeshes[y.id]=inst
  for(let k=0;k<4;k++){const rtg=makeRTG(k===0);rtg.position.set(y.x+(k%2?7:-7),.36,y.z+(k<2?-3.7:3.7));rtg.userData.entityId=y.id;scene.add(rtg);pick.push(rtg);rtgs.push(rtg)}
 }
 const parking=new THREE.Group();parking.position.set(parkingGeo.x,.3,parkingGeo.z);parking.userData.entityId='PARKING';box(parking,0,0,0,parkingGeo.width,.14,parkingGeo.depth,palette.road);for(let i=0;i<8;i++){box(parking,-11+i*3,.1,0,.1,.025,25,palette.roadMark);box(parking,-9.5+i*3,.1,-6,2.7,.025,.1,palette.roadMark);box(parking,-9.5+i*3,.1,6,2.7,.025,.1,palette.roadMark)}compact(parking);scene.add(parking);pick.push(parking)
 const gate=new THREE.Group();gate.position.set(gateGeo.x,.3,gateGeo.z);gate.userData.entityId='GATES';box(gate,0,0,0,gateGeo.width,.2,gateGeo.depth,palette.road);for(let i=0;i<10;i++){const x=-12.6+i*1.4;box(gate,x,.2,0,.04,.03,10,palette.roadMark);box(gate,x,.68,0,.65,1.3,.75,i<2?0x26a49c:0xc7cdbf)}for(let i=0;i<8;i++){const x=2.3+i*1.4;box(gate,x,.2,0,.04,.03,10,palette.roadMark);box(gate,x,.68,0,.65,1.3,.75,0xc7cdbf)}
 for(let i=0;i<4;i++)box(gate,-13+i*8.65,1.8,0,.35,3.6,3,0x78938c);box(gate,0,3.6,0,28,.55,4,0x315b67);box(gate,0,3.95,0,27,.14,3.6,0x6b9b97);compact(gate);scene.add(gate);pick.push(gate)
 // Utility, operations and warehouse buildings: purely indicative infrastructure (not measured sites).
 for(const [x,z,w,d,h] of [[-61,78,16,10,3.8],[-36,78,20,10,4.7],[-10,78,16,10,3.5],[17,80,19,8,3.9],[61,21,23,6,3.5],[77,22,5,10,2.4]]){box(staticGeo,x,h/2,z,w,h,d,palette.building);box(staticGeo,x,h+.22,z,w+.4,.45,d+.4,palette.roof);for(let p=x-w/2+1.6;p<x+w/2-1;p+=3)box(staticGeo,p,h*.62,z-d/2-.04,1.7,.8,.12,0x456b73)}
 box(staticGeo,72,.45,83,15,.2,10,palette.road)
 // Small light towers and perimeter edge show terrain scale.
 for(let x=-77;x<79;x+=19){box(staticGeo,x,3.5,86,.14,7,.14,0x7c918b);box(staticGeo,x,7,86,1.45,.3,.65,palette.white)}
 box(staticGeo,0,.55,86,158,.7,.18,0x99a89e)
 compact(staticGeo)
 return {pick,berthAreas,craneGroups,yardBase,stockMeshes,rtgs,gate,parking}
}
function labelObjects(s:Snapshot|null,actors:ReturnType<typeof getActors>,layers:Layers){const arr:{id:string;label:string;sub?:string;x:number;y:number;z:number;type:string}[]=[]
 for(const b of berthGeo){const state=s?.berths.find(v=>v.id===b.id);arr.push({id:b.id,label:b.id,sub:`${b.length} m · ${b.depth} m LWS`,x:b.x,y:1,z:12,type:`berth ${state?.status??'open'}`})}
 if(layers.yard)for(const b of yardGeo){const y=s?.yardBlocks.find(v=>v.id===b.id);arr.push({id:b.id,label:b.id,sub:`${y&&y.capacity?Math.round(y.stock/y.capacity*100):0}% stock`,x:b.x,y:3.9,z:b.z+b.depth/2-2,type:'yard'})}
 arr.push({id:'GATES',label:'GATES',sub:s?`IN ${s.gateResources.entryBusy}/${s.gateResources.entryAvailable} · OUT ${s.gateResources.exitBusy}/${s.gateResources.exitAvailable}`:'10 IN / 8 OUT nominal',x:gateGeo.x,y:4.5,z:gateGeo.z,type:'resource'},{id:'PARKING',label:'STAGING',sub:'450 reference',x:parkingGeo.x,y:1,z:parkingGeo.z,type:'resource'});if(s&&s.yardResources.rtgsBusy>0)arr.push({id:'RTG',label:'RTG POOL',sub:`${s.yardResources.rtgsBusy}/${s.yardResources.rtgsAvailable} busy`,x:-75,y:.8,z:36,type:'resource'});if(s&&s.marineResources.pilotsBusy>0)arr.push({id:'PILOTS',label:'MARINE POOL',sub:`${s.marineResources.pilotsBusy} pilots · ${s.marineResources.tugsBusy} tugs busy`,x:6,y:0,z:-26,type:'resource'})
 if(layers.vessels)for(const a of actors.vessels){const v=s?.vessels.find(v=>v.id===a.id);arr.push({id:a.id,label:a.label,sub:v?.status==='waiting'?'WAITING':undefined,x:a.x,y:4.4,z:a.z,type:`ship ${a.status}`})}
 return arr
}

type Runtime={renderer:THREE.WebGLRenderer;scene:THREE.Scene;camera:THREE.OrthographicCamera;controls:OrbitControls;infra:ReturnType<typeof drawInfrastructure>;vessels:Map<string,THREE.Group>;trucks:Map<string,THREE.Group>;marine:Map<string,THREE.Group>;helper:THREE.BoxHelper;render:()=>void;resize:()=>void;focus:(id:ScenePreset|string)=>void;labelElements:Map<string,HTMLElement>;aspect:number;dispose:()=>void}

function Scene3D({snapshot,actors,selectedId,onSelect,focusId,focusNonce,preset,setPreset,layers,quality,onFailure}:Props&{actors:ReturnType<typeof getActors>;preset:ScenePreset;setPreset:(p:ScenePreset)=>void;layers:Layers;quality:Quality;onFailure:(why:string)=>void}){
 const host=useRef<HTMLDivElement>(null),labelHost=useRef<HTMLDivElement>(null),runtime=useRef<Runtime|null>(null),onSelectRef=useRef(onSelect),failureRef=useRef(onFailure),snapshotRef=useRef(snapshot),selectedRef=useRef(selectedId),presetRef=useRef(preset),actorsRef=useRef(actors),layersRef=useRef(layers),qualityRef=useRef(quality)
 onSelectRef.current=onSelect;failureRef.current=onFailure;snapshotRef.current=snapshot;selectedRef.current=selectedId;presetRef.current=preset;actorsRef.current=actors;layersRef.current=layers;qualityRef.current=quality
 const labels=useMemo(()=>labelObjects(snapshot,actors,layers),[snapshot,actors,layers]);const labelsRef=useRef(labels);labelsRef.current=labels
 useEffect(()=>{
  const container=host.current;if(!container)return
  let renderer:THREE.WebGLRenderer
  try{renderer=new THREE.WebGLRenderer({antialias:qualityRef.current==='Standard',alpha:false,powerPreference:'high-performance'});}catch{failureRef.current('WebGL is unavailable on this browser. The same active replay is shown in the interactive plan.');return}
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,qualityRef.current==='Lite'?1:1.4));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15
  renderer.shadowMap.enabled=qualityRef.current==='Standard';renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.domElement.setAttribute('aria-label','Interactive schematic 3D port miniature. Drag to orbit, pinch or wheel to zoom. Select visible assets.');renderer.domElement.setAttribute('role','img');renderer.domElement.style.touchAction='none';container.appendChild(renderer.domElement)
  const scene=new THREE.Scene();scene.background=new THREE.Color(0x2f657b);scene.add(new THREE.HemisphereLight(0xfffaf0,0x617d83,2.25));const sun=new THREE.DirectionalLight(0xffe2c2,2.6);sun.position.set(-95,155,-50);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-110;sun.shadow.camera.right=110;sun.shadow.camera.top=110;sun.shadow.camera.bottom=-110;sun.shadow.bias=-.0008;sun.shadow.normalBias=.2;scene.add(sun)
  const camera=new THREE.OrthographicCamera(-100,100,60,-60,.1,1200),controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=false;controls.minZoom=.55;controls.maxZoom=5;controls.maxPolarAngle=Math.PI*.485;controls.minPolarAngle=.001;controls.enablePan=true;controls.screenSpacePanning=true;controls.mouseButtons={LEFT:THREE.MOUSE.ROTATE,MIDDLE:THREE.MOUSE.DOLLY,RIGHT:THREE.MOUSE.PAN};controls.touches={ONE:THREE.TOUCH.ROTATE,TWO:THREE.TOUCH.DOLLY_PAN}
  const infra=drawInfrastructure(scene);const vessels=new Map<string,THREE.Group>(),trucks=new Map<string,THREE.Group>(),marine=new Map<string,THREE.Group>(),helper=new THREE.BoxHelper(new THREE.Object3D(),palette.selected);helper.visible=false;scene.add(helper);const labelElements=new Map<string,HTMLElement>();
  let aspect=1.5,disposed=false;let rt:Runtime
  const scale=(span:number,minAspect:number,minHeight=span*.45)=>{const h=Math.max(span/Math.max(aspect,minAspect),span/aspect*.95,minHeight);camera.left=-h*aspect/2;camera.right=h*aspect/2;camera.top=h/2;camera.bottom=-h/2;camera.updateProjectionMatrix()}
  const updateLabels=()=>{const w=container.clientWidth,h=container.clientHeight;const occupied=new Set<string>();for(const lab of labelsRef.current){const el=labelHost.current?.querySelector<HTMLElement>(`[data-lab="${lab.id}"]`);if(!el)continue;const p=new THREE.Vector3(lab.x,lab.y,lab.z).project(camera);const x=(p.x*.5+.5)*w,y=(-p.y*.5+.5)*h;const halfW=el.offsetWidth/2;const px=Math.max(halfW+3,Math.min(w-halfW-3,x));el.style.transform=`translate(${px.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`;const key=`${Math.round(px/53)}:${Math.round(y/26)}`;const visible=layersRef.current.labels&&p.z<1&&x>12&&x<w-12&&y>38&&y<h-49&&(!occupied.has(key)||lab.id===selectedRef.current);el.style.visibility=visible?'visible':'hidden';if(visible)occupied.add(key)}}
  const render=()=>{if(disposed||document.hidden)return;renderer.render(scene,camera);updateLabels()}
  const resize=()=>{if(disposed)return;const w=Math.max(1,container.clientWidth),h=Math.max(1,container.clientHeight);aspect=w/h;rt.aspect=aspect;renderer.setSize(w,h,false);scale(presetCamera[presetRef.current].span,presetCamera[presetRef.current].aspectMin,presetCamera[presetRef.current].minHeight);render()}
  const focus=(id:string)=>{const p=presetCamera[(id==='RTG'?'Yard':id==='PILOTS'?'Berths':id) as ScenePreset];if(p){controls.target.set(...p.target);camera.position.copy(controls.target).add(new THREE.Vector3(...p.offset));camera.zoom=1;scale(p.span,p.aspectMin,p.minHeight)}else{const obj=vessels.get(id)??trucks.get(id)??infra.yardBase[id]??infra.berthAreas[id]??(id==='GATES'?infra.gate:id==='PARKING'?infra.parking:null);if(!obj)return;const b=new THREE.Box3().setFromObject(obj);const center=b.getCenter(new THREE.Vector3()),size=b.getSize(new THREE.Vector3());const dir=camera.position.clone().sub(controls.target).normalize();controls.target.copy(center);camera.position.copy(center).add(dir.multiplyScalar(160));camera.zoom=1;scale(Math.max(24,Math.max(size.x,size.z)*2.3),1.25)}camera.updateProjectionMatrix();controls.update();render()}
  let point:{x:number;y:number;time:number}|null=null;const down=(e:PointerEvent)=>{point={x:e.clientX,y:e.clientY,time:performance.now()}};const up=(e:PointerEvent)=>{if(!point)return;const delta=Math.hypot(e.clientX-point.x,e.clientY-point.y);const short=performance.now()-point.time<500;point=null;if(delta>7||!short)return;const rect=renderer.domElement.getBoundingClientRect();const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1),camera);const visible=[...infra.pick,...vessels.values(),...trucks.values(),...marine.values()].filter(o=>o.visible);const hits=ray.intersectObjects(visible,true);for(const hit of hits){let node:THREE.Object3D|null=hit.object;while(node){if(node.userData.entityId){onSelectRef.current(node.userData.entityId);return}node=node.parent}}};const lost=(ev:Event)=>{ev.preventDefault();failureRef.current('Graphics context lost. Replay and selection are preserved in the 2D plan.')};
  renderer.domElement.addEventListener('pointerdown',down);renderer.domElement.addEventListener('pointerup',up);renderer.domElement.addEventListener('webglcontextlost',lost);controls.addEventListener('change',render);document.addEventListener('visibilitychange',render)
  const obs=new ResizeObserver(resize);obs.observe(container)
  const dispose=()=>{disposed=true;obs.disconnect();controls.removeEventListener('change',render);controls.dispose();document.removeEventListener('visibilitychange',render);renderer.domElement.removeEventListener('pointerdown',down);renderer.domElement.removeEventListener('pointerup',up);renderer.domElement.removeEventListener('webglcontextlost',lost);scene.traverse(o=>{const mesh=o as THREE.Mesh;if(mesh.geometry&&mesh.geometry!==unitBox)mesh.geometry.dispose();if(o instanceof THREE.InstancedMesh)o.dispose();if(mesh.material&&!Array.isArray(mesh.material)&&!Array.from(materialCache.values()).includes(mesh.material as THREE.MeshStandardMaterial))mesh.material.dispose()});renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();};
  rt={renderer,scene,camera,controls,infra,vessels,trucks,marine,helper,render,resize,focus,labelElements,aspect,dispose};runtime.current=rt;resize();focus(presetRef.current)
  return()=>{runtime.current=null;dispose()}
 },[])
 useEffect(()=>{const r=runtime.current;if(!r)return;r.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,quality==='Lite'?1:1.4));r.renderer.shadowMap.enabled=quality==='Standard';r.resize()},[quality])
 useEffect(()=>runtime.current?.focus(preset),[preset])
 useEffect(()=>{if(!focusId)return;if(scenePresets.includes(focusId as ScenePreset))setPreset(focusId as ScenePreset);runtime.current?.focus(focusId)},[focusId,focusNonce])
 useEffect(()=>{
  const r=runtime.current;if(!r)return
  const addActors=<A extends V|T>(map:Map<string,THREE.Group>,placements:Placement[],entities:A[],make:(a:A)=>THREE.Group,show:boolean)=>{const ids=new Set(placements.map(p=>p.id));for(const [id,obj]of map)if(!ids.has(id)){r.scene.remove(obj);obj.traverse(child=>{const m=child as THREE.Mesh;if(m.geometry&&m.geometry!==unitBox)m.geometry.dispose();if(child instanceof THREE.InstancedMesh)child.dispose()});map.delete(id)};for(const p of placements){let g=map.get(p.id);if(!g){const v=entities.find(t=>t.id===p.id);if(!v)continue;g=make(v);g.userData.entityId=p.id;r.scene.add(g);map.set(p.id,g)}g.position.set(p.x,0,p.z);g.rotation.y=p.angle;g.visible=show;}}
  addActors(r.vessels,actors.vessels,snapshot?.vessels??[],makeVessel,layers.vessels);addActors(r.trucks,actors.trucks,snapshot?.trucks??[],makeTruck,layers.trucks)
  // Only maritime actors with an actual transit lease receive tug silhouettes; no ambient traffic.
  const escorts=new Set<string>();for(const p of actors.vessels.filter(p=>p.status==='inbound'||p.status==='outbound')){const v=snapshot?.vessels.find(v=>v.id===p.id);if(!v)continue;const n=v.kind==='Ocean-going'?2:1;for(let i=0;i<n;i++){const key=`${p.id}-escort-${i}`;escorts.add(key);let g=r.marine.get(key);if(!g){g=makeMarineBoat();g.userData.entityId=p.id;r.scene.add(g);r.marine.set(key,g)}g.position.set(p.x+(i-.5)*v.length/15,.02,p.z-(3.5+i*.2));g.rotation.y=p.angle;g.visible=layers.vessels}}for(const [key,g]of r.marine)if(!escorts.has(key)){r.scene.remove(g);g.traverse(o=>{if(o instanceof THREE.InstancedMesh)o.dispose()});r.marine.delete(key)}
  for(const b of berthGeo){const s=snapshot?.berths.find(v=>v.id===b.id);r.infra.berthAreas[b.id].material=mat(layers.depth?depthColor(b.depth):categoryColors[s?.status??'open']??palette.idle);const vessel=snapshot?.vessels.find(v=>v.berth===b.id&&v.status==='berthed');const working=vessel?.phase==='quay-working';r.infra.craneGroups[b.id].forEach((g,i)=>{g.visible=layers.cranes;const trolley=g.userData.trolley as THREE.Group|undefined;if(trolley){trolley.position.y=working?1.3+Math.sin(Math.PI*Math.min(1,Math.max(0,vessel.progress)))*4:2.5;trolley.position.z=b.id==='B4'||b.id==='B5'?-8:-5;trolley.visible=true;const cable=g.userData.cable as THREE.Line|undefined;if(cable){const positions=cable.geometry.getAttribute('position') as THREE.BufferAttribute;positions.setXYZ(1,trolley.position.x,trolley.position.y,trolley.position.z);positions.needsUpdate=true;cable.geometry.computeBoundingSphere()}}})}
  const dummy=new THREE.Object3D(),col=new THREE.Color();for(const b of yardGeo){const mesh=r.infra.stockMeshes[b.id],data=snapshot?.yardBlocks.find(y=>y.id===b.id);const n=Math.round(Math.min(1,Math.max(0,(data?.stock??0)/(data?.capacity||1)))*264);mesh.count=n;mesh.visible=layers.yard;for(let i=0;i<n;i++){const row=Math.floor((i%88)/11),c=i%11,level=Math.floor(i/88);dummy.position.set(-12.5+c*2.5,.65+level*.84,-6.3+row*1.8);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,col.setHex(palette.stackColors[(i*13+row)%palette.stackColors.length]))}mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;mesh.computeBoundingSphere();}r.infra.rtgs.forEach(g=>g.visible=layers.cranes)
  const selected=r.vessels.get(selectedId??'')??r.trucks.get(selectedId??'')??r.infra.yardBase[selectedId??'']??r.infra.berthAreas[selectedId??'']??(selectedId==='GATES'?r.infra.gate:selectedId==='PARKING'?r.infra.parking:null)
  r.helper.visible=!!selected&&!!selected.visible;if(selected){r.helper.setFromObject(selected);r.helper.update()};r.render()
 },[snapshot,actors,layers,selectedId])
 return <div className="ps-viewport"><div className="ps-webgl" ref={host}/><div ref={labelHost} className="ps-labels">{labels.map(l=><button type="button" data-lab={l.id} key={l.id} aria-label={`${l.label}${l.sub?`, ${l.sub}`:''}, select`} onClick={()=>onSelect(l.id)} className={`ps-marker ${l.type} ${selectedId===l.id?'selected':''}`}><strong>{l.label}</strong>{l.sub&&<small>{l.sub}</small>}</button>)}</div></div>
}

const planPresets:Record<ScenePreset,string>={'Whole Port':'-83 -76 166 165',Berths:'-79 -44 158 71',Yard:'-79 13 124 61',Gates:'32 19 51 70','Top Down':'-83 -76 166 165'};
function Plan2D({snapshot,actors,selectedId,onSelect,preset,setPreset,layers,focusId,focusNonce}:Props&{actors:ReturnType<typeof getActors>;preset:ScenePreset;setPreset:(p:ScenePreset)=>void;layers:Layers}){
 const [view,setView]=useState<string|null>(null)
 useEffect(()=>setView(null),[preset])
 useEffect(()=>{if(!focusId)return;if(scenePresets.includes(focusId as ScenePreset)){setPreset(focusId as ScenePreset);setView(planPresets[focusId as ScenePreset]);return}const a=[...actors.vessels,...actors.trucks].find(a=>a.id===focusId);const b=berthGeo.find(b=>b.id===focusId),y=yardGeo.find(y=>y.id===focusId);if(a)setView(`${a.x-30} ${a.z-24} 60 48`);else if(b)setView(`${b.x-26} -21 52 45`);else if(y)setView(`${y.x-22} ${y.z-16} 44 32`);else if(focusId==='GATES')setView('32 56 44 34');else if(focusId==='PARKING')setView('39 24 44 50');else if(focusId==='RTG')setView('-79 13 124 61');else if(focusId==='PILOTS')setView('-79 -44 158 71')},[focusId,focusNonce])
 const bounds=view??planPresets[preset];
 const svgRef=useRef<SVGSVGElement>(null),boundsRef=useRef(bounds);boundsRef.current=bounds;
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
 return <div className="ps-viewport ps-plan"><svg ref={svgRef} viewBox={bounds} role="group" aria-label="Interactive 2D plan of terminal. Drag to pan and pinch or wheel to zoom. Schematic local coordinates, not surveyed geography." preserveAspectRatio="xMidYMid meet">
  <defs><pattern id="waterGrid" width="13" height="7" patternUnits="userSpaceOnUse"><path d="M1 3h5" stroke="#89c3ca" strokeWidth=".16" opacity=".45"/></pattern><pattern id="parkingGrid" width="3" height="7" patternUnits="userSpaceOnUse"><path d="M0 0V7H3" fill="none" stroke="#c2d3ca" strokeWidth=".16"/></pattern><pattern id="yardGrid" width="2.5" height="1.8" patternUnits="userSpaceOnUse"><rect width="2.25" height="1.5" x=".12" y=".15" fill="#c2d0c6"/></pattern></defs>
  <rect x="-250" y="-200" width="500" height="400" fill="#2f657b"/><rect x="-250" y="-200" width="500" height="400" fill="url(#waterGrid)"/>
  <path d="M-82 0h164v86H-82z" fill="#d5d8cc" stroke="#a1b6ae" strokeWidth=".5"/><rect x="-72.5" y="0" width="145" height="17" fill="#bdc9c1"/>
  <path d="M-74 19H73M-73 19V70M4 19V70M40 19V76M-73 70H72" stroke="#637d82" strokeWidth="4" fill="none"/><path d="M-74 19H73M-73 19V70M4 23V70M40 23V76M-73 70H72" fill="none" stroke="#cbd8cf" strokeDasharray="2 2" strokeWidth=".18"/>
  <text x="-78" y="-65" fill="#dcebea" fontSize="2.4" letterSpacing=".45">OFFSHORE / SCHEMATIC APPROACH</text><path d="M-72 -20H72" stroke="#92b7b8" strokeDasharray="1.2 2" strokeWidth=".4"/>
  {berthGeo.map(b=>{const st=snapshot?.berths.find(s=>s.id===b.id);return <g key={b.id} {...interactive(b.id,`${b.id}, ${b.length} m length, ${b.depth} m nominal depth, ${st?.status??'open'}`)} className={`ps-map-target${sel(b.id)}`}><rect x={b.start+.18} y=".5" width={b.end-b.start-.36} height="12" rx=".2" fill={colorHex(layers.depth?depthColor(b.depth):categoryColors[st?.status??'open'])} stroke="#e4ede1" strokeWidth=".3"/><rect x={b.start+.18} y="3" width={b.end-b.start-.36} height="9.5" fill="#c2cfc2" opacity=".8"/><text x={b.x} y="7.5" textAnchor="middle" fill="#1e4e58" fontSize="3.5" fontWeight="800">{b.id}</text><text x={b.x} y="10.2" textAnchor="middle" fill="#365b60" fontSize="1.8">{b.length}m · {b.depth}m</text>{layers.cranes&&Array.from({length:b.cranes},(_,i)=><g key={i} transform={`translate(${b.start+(i+.5)*(b.end-b.start)/b.cranes},2)`}><rect x="-1.8" y="-4" width="3.6" height="6" rx=".5" fill="#c58a52" stroke="#e2c199" strokeWidth=".3"/><path d="M-1 -3h2v4h-2z" stroke="#624f42" strokeWidth=".25" fill="none"/></g>)}</g>})}
  {yardGeo.map(b=>{const y=snapshot?.yardBlocks.find(y=>y.id===b.id),n=Math.min(88,Math.max(0,Math.round((y?.stock??0)/(y?.capacity||1)*88)));return <g key={b.id} {...interactive(b.id,`${b.id}, ${y?.stock??0} TEU stocked of ${y?.capacity??0}`)} className={`ps-map-target${sel(b.id)}`}><rect x={b.x-b.width/2} y={b.z-b.depth/2} width={b.width} height={b.depth} fill="#8caaa1" stroke="#dbe4d9" strokeWidth=".5" rx=".4"/><rect x={b.x-13.8} y={b.z-7.5} width="27.5" height="14.4" fill="url(#yardGrid)"/>{layers.yard&&Array.from({length:n},(_,i)=><rect key={i} x={b.x-13.55+(i%11)*2.5} y={b.z-7.3+Math.floor(i/11)*1.8} width="2.15" height="1.3" rx=".12" fill={colorHex(palette.stackColors[(i*13+Math.floor(i/11))%palette.stackColors.length])}/>)}{layers.labels&&<g><rect x={b.x-5} y={b.z-1.9} width="10" height="4.4" rx=".8" fill="#173f4c"/><text x={b.x} y={b.z+.95} textAnchor="middle" fill="#e9f0e4" fontSize="2.1" fontWeight="700">{b.id} · {Math.round((y?.stock??0)/(y?.capacity||1)*100)}%</text></g>}</g>})}
  <g {...interactive('PARKING','Truck staging and parking, 450 reference capacity')} className={`ps-map-target${sel('PARKING')}`}><rect x={parkingGeo.x-parkingGeo.width/2} y={parkingGeo.z-parkingGeo.depth/2} width={parkingGeo.width} height={parkingGeo.depth} fill="#657c82" stroke="#cbd8c9" strokeWidth=".4"/><rect x={parkingGeo.x-parkingGeo.width/2} y={parkingGeo.z-parkingGeo.depth/2} width={parkingGeo.width} height={parkingGeo.depth} fill="url(#parkingGrid)"/><text x="57" y="48" textAnchor="middle" fill="#f3f5e7" fontSize="2.8" fontWeight="700">STAGING</text></g>
  <g {...interactive('GATES','Gates, 10 inbound including two OCR, 8 outbound')} className={`ps-map-target${sel('GATES')}`}><rect x="39.5" y="70" width="29" height="12" fill="#456773" stroke="#d3e2d6" strokeWidth=".45"/> {Array.from({length:18},(_,i)=><rect key={i} x={40.4+i*1.5} y="71" width=".65" height="8" fill={i<2?'#44c3b0':'#c8d9c7'} rx=".1"/>)}<rect x="41" y="74.75" width="26" height="3" fill="#264b59"/><text x="54" y="76.9" textAnchor="middle" fontSize="2.1" fill="white">GATES · 10 IN / 8 OUT</text></g>
  {[[-61,78,16,10],[-36,78,20,10],[-10,78,16,10],[17,80,19,8],[61,21,23,6]].map(([x,y,w,h],i)=><rect key={i} x={x-w/2} y={y-h/2} width={w} height={h} fill="#6c9491" stroke="#c9dbcf" strokeWidth=".55"/>)}
  {layers.vessels&&actors.vessels.map(a=>{const v=snapshot?.vessels.find(v=>v.id===a.id);const l=(v?.length??200)/10,w=Math.max(3,l*.16);return <g key={a.id} transform={`translate(${a.x} ${a.z}) rotate(${a.angle*180/Math.PI})`} {...interactive(a.id,`${v?.name??a.id}, ${a.status}`)} className={`ps-map-target${sel(a.id)}`}><path d={`M${-l/2} ${-w*.42}L${l*.27} ${-w*.5}Q${l*.44} ${-w*.45} ${l*.5} 0Q${l*.44} ${w*.45} ${l*.27} ${w*.5}L${-l/2} ${w*.42}Z`} fill={colorHex(categoryColors[a.status])} stroke="#e7eeee" strokeWidth=".4"/><rect x={-l*.38} y={-w*.33} width={l*.12} height={w*.66} fill="#e9e9dc"/>{Array.from({length:7},(_,i)=><rect key={i} x={-l*.22+i*l*.08} y={-w*.31} width={l*.065} height={w*.62} fill={colorHex(palette.stackColors[i%6])} stroke="#c8dcd2" strokeWidth=".08"/>)}{layers.labels&&<text x="0" y={-w*.7} textAnchor="middle" fill="#f1f6ed" fontSize="2.3" fontWeight="700">{a.id}</text>}</g>})}
  {layers.trucks&&actors.trucks.map(a=><g key={a.id} transform={`translate(${a.x} ${a.z}) rotate(${a.angle*180/Math.PI})`} {...interactive(a.id,`${a.id}, ${a.status}, grouped truck visits`)} className={`ps-map-target${sel(a.id)}`}><rect x="-1.3" y="-.45" width="2.25" height=".9" rx=".18" fill={colorHex(categoryColors[a.status])} stroke="#1e5860" strokeWidth=".12"/><rect x=".55" y="-.37" width=".4" height=".74" fill="#f1ead5"/></g>)}
  <g transform="translate(-78 81)"><rect width="10" height=".4" fill="#244d54"/><path d="M0 -1v2m10 -2v2" stroke="#244d54" strokeWidth=".2"/><text x="5" y="-1.6" textAnchor="middle" fill="#244d54" fontSize="1.8">100 m</text></g>
 </svg></div>
}

export default function PortScene(props:Props){
 const {snapshot,selectedId,onSelect,focusId,focusNonce,className=''}=props
 const [mode,setMode]=useState<Mode>('3D'),[preset,setPreset]=useState<ScenePreset>(()=>typeof window!=='undefined'&&window.matchMedia('(max-width:650px)').matches?'Berths':'Whole Port'),[layers,setLayers]=useState<Layers>(DEFAULT_LAYERS),[quality,setQuality]=useState<Quality>(()=>typeof window!=='undefined'&&window.matchMedia('(max-width:650px)').matches?'Lite':'Standard'),[reason,setReason]=useState(''),[menu,setMenu]=useState<'layers'|'objects'|null>(null),[resetKey,setResetKey]=useState(0)
 const actors=useMemo(()=>getActors(snapshot,selectedId,quality==='Lite'?32:MAX_TRUCKS),[snapshot,selectedId,quality])
 const vesselCount=snapshot?.vessels.length??0,truckCount=snapshot?.trucks.reduce((n,t)=>n+t.count,0)??0,truckGroups=snapshot?.trucks.length??0
 const options=[...berthGeo.map(b=>({id:b.id,label:`${b.id} · ${snapshot?.berths.find(s=>s.id===b.id)?.status??'Open'}`})),...(snapshot?.vessels??[]).map(v=>({id:v.id,label:`${v.id} · ${v.status}`})),...yardGeo.map(b=>({id:b.id,label:`${b.id} · stock`})),{id:'GATES',label:'Gates'},{id:'PARKING',label:'Staging'},{id:'RTG',label:'RTG pool'},{id:'PILOTS',label:'Marine resource pool'},...(snapshot?.trucks??[]).map(t=>({id:t.id,label:`${t.id} · ${t.status} (${t.count})`}))]
 const onFailure=(why:string)=>{setReason(why);setMode('2D')};const setView=(v:Mode)=>{setReason('');setMode(v)}
 return <section className={`port-scene ${className}`} aria-label="Port spatial workbench">
  {mode==='3D'?<Scene3D key={resetKey} {...props} actors={actors} preset={preset} setPreset={setPreset} layers={layers} quality={quality} onFailure={onFailure}/>:<Plan2D key={resetKey} {...props} actors={actors} preset={preset} setPreset={setPreset} layers={layers}/>}
  <div className="ps-toolbar"><div className="ps-switch" role="group" aria-label="Spatial view"><button type="button" className={mode==='3D'?'active':''} aria-pressed={mode==='3D'} onClick={()=>setView('3D')}>◈ <span>3D</span></button><button type="button" className={mode==='2D'?'active':''} aria-pressed={mode==='2D'} onClick={()=>setView('2D')}>▤ <span>2D</span></button></div><div className="ps-tools"><button type="button" className="ps-pill" onClick={()=>setMenu(menu==='objects'?null:'objects')} aria-expanded={menu==='objects'}>Objects <span className="ps-tool-icon">⌄</span></button><button type="button" className="ps-pill" onClick={()=>setMenu(menu==='layers'?null:'layers')} aria-expanded={menu==='layers'}>Layers <span className="ps-tool-icon">⌄</span></button><button type="button" className="ps-pill ps-quality" aria-label={`Graphics quality ${quality}, toggle`} onClick={()=>setQuality(quality==='Standard'?'Lite':'Standard')}>{quality}</button></div></div>
  {menu&&<aside className="ps-flyout" aria-label={menu==='layers'?'Map layers':'Select object'}><div className="ps-fly-head"><strong>{menu==='layers'?'Visibility layers':'Select an object'}</strong><button aria-label="Close menu" type="button" onClick={()=>setMenu(null)}>×</button></div>{menu==='layers'?<div className="ps-layerlist">{(Object.keys(layers)as(keyof Layers)[]).map(k=><label key={k}><input type="checkbox" checked={layers[k]} onChange={e=>setLayers({...layers,[k]:e.target.checked})}/><span>{k==='depth'?'Nominal berth depth (LWS)':k[0].toUpperCase()+k.slice(1)}</span></label>)}</div>:options.map(o=><button className={`ps-object ${selectedId===o.id?'chosen':''}`} type="button" key={o.id} onClick={()=>{onSelect(o.id);setMenu(null)}}>{o.label}</button>)}</aside>}
  {reason&&<div className="ps-fallback" role="status">{reason}<button type="button" onClick={()=>setView('3D')}>Retry 3D</button></div>}
  <div className="ps-bottom"><div className="ps-presets" aria-label="Camera presets">{scenePresets.map(p=><button type="button" aria-pressed={preset===p} className={p===preset?'active':''} key={p} onClick={()=>setPreset(p)}>{p==='Whole Port'?'Whole':p==='Top Down'?'Top':p}</button>)}<button className="ps-reset" type="button" title="Reset view" aria-label="Reset camera view" onClick={()=>{setPreset('Whole Port');setResetKey(k=>k+1)}}>↺</button></div><div className="ps-legend">{layers.depth?<><span><i className="ps-dot" style={{background:'#265c81'}}/>14 m</span><span><i className="ps-dot" style={{background:'#528d9b'}}/>13 m</span><span><i className="ps-dot" style={{background:'#92b7ba'}}/>10 m LWS</span></>:<><span><i className="ps-dot hold"/>Waiting</span><span><i className="ps-dot occupied"/>Working</span><span><i className="ps-dot closed"/>Closed</span></>}</div></div>
  <div className="ps-caption"><span>SCHEMATIC · 10 M / UNIT · NOMINAL EQUIPMENT</span><span>{layers.vessels?actors.vessels.length:0}/{vesselCount} vessels · {layers.trucks?actors.trucks.length:0}/{truckGroups} truck groups ({truckCount.toLocaleString()} visits)</span></div>
 </section>
}
