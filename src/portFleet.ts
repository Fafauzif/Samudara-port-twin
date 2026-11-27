import * as THREE from 'three'

/** Exact active actor placement. No stochastic/dummy vehicle is created by this renderer. */
export interface FleetPose {
 id:string;x:number;z:number;angle:number;status:string;label?:string;loaded?:boolean;direction?:'import'|'export'|'marine';cargoId?:string|null;count?:number;tractor?:boolean;queue?:string
}
type PartName='chassis'|'cab'|'window'|'deck'|'cargo'|'doors'|'wheel'|'beacon'
const BOX=new THREE.BoxGeometry(1,1,1)
const WHEEL=new THREE.CylinderGeometry(.5,.5,1,10);WHEEL.rotateX(Math.PI/2)
const mat=(c:number)=>new THREE.MeshStandardMaterial({color:c,roughness:.83,metalness:.05})
const colors=[0x9a5845,0x385e76,0x59887b,0xbd964d,0x9b9c8a,0x656f7d,0x7c5950]
const col=new THREE.Color()
function stableColor(s:string){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return colors[(h>>>0)%colors.length]}
interface Part { mesh:THREE.InstancedMesh;ids:string[];count:number }

/** Low draw-call instanced truck silhouettes. Dimensions in scene units (10m per unit).
 * All visual instances map back to the exact modeled truck or internal tractor ID.
 */
export class TruckFleet {
 readonly group=new THREE.Group()
 readonly poses=new Map<string,FleetPose>()
 private parts:Record<PartName,Part>
 private dummy=new THREE.Object3D()
 private local=new THREE.Matrix4()
 private world=new THREE.Matrix4()
 private rot=new THREE.Quaternion()
 private detailed=false
 private up=new THREE.Vector3(0,1,0)
 private origin=new THREE.Vector3()
 private scaleOne=new THREE.Vector3(1,1,1)
 constructor(readonly cap:number, readonly internal=false){
  const make=(name:PartName,capacity:number,color:number,geometry:THREE.BufferGeometry=BOX):Part=>{
   const mesh=new THREE.InstancedMesh(geometry,mat(color),capacity)
   mesh.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,1,70),250);mesh.name=`fleet-${internal?'terminal':'road'}-${name}`
   mesh.count=0;mesh.frustumCulled=false;mesh.castShadow=name!=='window'&&name!=='doors'&&name!=='wheel'&&name!=='beacon';mesh.receiveShadow=name==='cargo'||name==='deck';mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
   const ids:string[]=[];mesh.userData.fleetIds=ids
   this.group.add(mesh);return {mesh,ids,count:0}
  }
  this.parts={
    chassis:make('chassis',cap,0x394b52),cab:make('cab',cap,0xffffff),window:make('window',cap,0x1f3e50),
    deck:make('deck',cap,0x637579),cargo:make('cargo',cap,0xffffff),doors:make('doors',cap,0x435057),
    wheel:make('wheel',cap*6,0x1c2c33,WHEEL),beacon:make('beacon',cap,0xffffff)
  }
  this.setDetail(false,true)
 }
 setDetail(detail:boolean,force=false){if(this.detailed===detail&&!force)return;this.detailed=detail;for(const n of ['wheel','window','doors'] as const)this.parts[n].mesh.visible=detail;for(const n of ['chassis','cab','deck','cargo'] as const)this.parts[n].mesh.castShadow=detail;if(!force)this.update([...this.poses.values()],this.group.visible)}
 private put(name:PartName,p:FleetPose,dx:number,y:number,dz:number,w:number,h:number,d:number,color?:number){
  const part=this.parts[name],i=part.count++
  const scale=this.internal ? .94 : 1
  this.dummy.position.set(dx*scale,y,dz);this.dummy.quaternion.identity();this.dummy.scale.set(w*scale,h,d);this.dummy.updateMatrix()
  this.local.multiplyMatrices(this.world,this.dummy.matrix)
  part.mesh.setMatrixAt(i,this.local)
  if(color!==undefined)part.mesh.setColorAt(i,col.setHex(color))
  part.ids[i]=p.id
 }
 update(poses:FleetPose[],show:boolean){
   this.group.visible=show
   this.poses.clear()
   for(const p of Object.values(this.parts)){p.count=0;p.ids.length=0}
   if(show)for(const p of poses.slice(0,this.cap)){
    this.poses.set(p.id,p)
    this.rot.setFromAxisAngle(this.up,p.angle)
    this.origin.set(p.x,.4,p.z);this.world.compose(this.origin,this.rot,this.scaleOne)
    this.put('chassis',p,-.13,.12,0,1.51,.12,.32)
    this.put('deck',p,-.27,.205,0,1.12,.08,.34)
    this.put('cab',p,.58,.29,0,.47,.36,.34,this.internal?0xddad3f:p.direction==='export'?0xcce2de:0xf3f2e6)
    if(this.detailed)this.put('window',p,.80,.37,0,.025,.14,.30)
    if(p.loaded){
     this.put('cargo',p,-.27,.413,0,1.09,.32,.315,stableColor(p.cargoId??p.id))
     if(this.detailed)this.put('doors',p,-.82,.413,0,.022,.28,.26)
    }
    // Dual trailer axle and tractor axle, exact vehicle footprint (not a box marker).
    if(this.detailed)for(const x of [-.66,-.40,.56])for(const z of [-.18,.18])this.put('wheel',p,x,.095,z,.17,.17,.07)
    const waiting=!!p.queue||['approach','staging','yard-wait','gate-out-wait'].includes(p.status)
    this.put('beacon',p,.52,.49,0,.15,.04,.15,waiting?0xf1aa40:this.internal?0xe3c253:p.direction==='export'?0x42b4bd:0xe8edc9)
   }
   for(const p of Object.values(this.parts)){p.mesh.count=p.count;p.mesh.instanceMatrix.needsUpdate=true;if(p.mesh.instanceColor)p.mesh.instanceColor.needsUpdate=true}
 }
 get pickObjects(){return this.group.visible?Object.values(this.parts).map(p=>p.mesh).filter(m=>m.visible):[]}
 find(id:string){return this.poses.get(id)}
 dispose(){for(const p of Object.values(this.parts)){p.mesh.dispose();(p.mesh.material as THREE.Material).dispose()}}
}
