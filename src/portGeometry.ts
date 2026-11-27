/** Shared schematic coordinates. One scene unit = 10 m. Quay spans its case 1,450 m. */
export type Point3 = readonly [number, number, number]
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
export const yardGeo:YardGeometry[]=Array.from({length:6},(_,i)=>({id:`Y${i+1}`,x:-52+(i%3)*36,z:34+Math.floor(i/3)*24,width:30,depth:18}))
export const gateGeo={x:54,z:76,width:29,depth:12}
export const parkingGeo={x:57,z:48,width:25,depth:27}
export const world={x0:-82,x1:82,z0:-81,z1:90}
export const stageGeo:Record<string,readonly [number,number,number,number]>={
 approach:[75,85,8,3], staging:[57,49,12,12], 'gate-in':[48,76,11,4], 'yard-wait':[-20,20,67,3], retrieving:[-22,43,70,24], 'gate-out-wait':[63,66,8,3], 'gate-out':[65,76,7,4]
}
export const palette={land:0xd4d4ca,apron:0xb9c2bf,water:0x2c6680,waterDeep:0x23536c,road:0x657c82,roadMark:0xd9ddd5,rail:0x687e7d,building:0xe5dfd0,roof:0x54777a,crane:0xd27839,mhc:0xd4a150,white:0xeceee2,selected:0x06d9ba,hold:0xe6a347,occupied:0x008c89,idle:0x94b3aa,closed:0xc56556,stackColors:[0x57908f,0xbd6e4d,0x46687b,0xd5ad6b,0xa3ae98,0x80828a]}
export const scenePresets=['Whole Port','Berths','Yard','Gates','Top Down'] as const
export type ScenePreset=typeof scenePresets[number]
export const presetCamera:Record<ScenePreset,{target:Point3;span:number;offset:Point3;aspectMin:number;minHeight:number}>={
 'Whole Port':{target:[0,0,27],span:208,offset:[68,125,-195],aspectMin:1.4,minHeight:96},
 Berths:{target:[0,0,-9],span:160,offset:[28,95,-165],aspectMin:1.6,minHeight:65},
 Yard:{target:[-16,0,44],span:120,offset:[35,110,-120],aspectMin:1.25,minHeight:66},
 Gates:{target:[53,0,61],span:60,offset:[30,75,-80],aspectMin:1.2,minHeight:48},
 'Top Down':{target:[0,0,3],span:184,offset:[0,220,-.001],aspectMin:1,minHeight:176}
}
