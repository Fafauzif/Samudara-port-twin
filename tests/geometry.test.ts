import test from 'node:test';import assert from 'node:assert/strict';import {berthGeo,yardGeo,presetCamera} from '../src/portGeometry.ts';import {BERTHS} from '../src/model.ts';
test('shared berth descriptors exactly match lengths/depth and assigned nominal crane totals',()=>{
 assert.equal(berthGeo.reduce((sum,b)=>sum+b.length,0),1450);assert.equal(berthGeo[0].start,-72.5);assert.equal(berthGeo.at(-1)?.end,72.5);
 berthGeo.forEach((b,i)=>{assert.equal(b.id,BERTHS[i].id);assert.equal(b.length,BERTHS[i].length);assert.equal(b.depth,BERTHS[i].depth);assert.equal(b.cranes,BERTHS[i].cranes+BERTHS[i].mhc);if(i)assert.equal(b.start,berthGeo[i-1].end)});
});
test('yard descriptors are non-overlapping and shared IDs cover all six blocks',()=>{
 assert.deepEqual(yardGeo.map(b=>b.id),['Y1','Y2','Y3','Y4','Y5','Y6']);for(let i=0;i<yardGeo.length;i++)for(let j=i+1;j<yardGeo.length;j++){const a=yardGeo[i],b=yardGeo[j];assert.ok(Math.abs(a.x-b.x)>=(a.width+b.width)/2||Math.abs(a.z-b.z)>=(a.depth+b.depth)/2)}
 assert.deepEqual(Object.keys(presetCamera),['Whole Port','Berths','Yard','Gates','Top Down']);
});
