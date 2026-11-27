import { simulate, type Scenario } from './model';
const worker=self as unknown as {onmessage:(event:MessageEvent)=>void;postMessage:(message:unknown)=>void};
worker.onmessage=(event:MessageEvent)=>{
  try {
    const {scenario,factor,levels,seedCount}=event.data as {scenario:Scenario;factor:'clustering'|'pilots'|'yardCapacity'|'releaseHours'|'gateSpeed';levels:number[];seedCount:number};
    if(!['clustering','pilots','yardCapacity','releaseHours','gateSpeed'].includes(factor)||levels.length!==3||seedCount<1||seedCount>3)throw Error('Invalid sensitivity scope');
    const start=performance.now();
    const points=[];
    for(const value of levels){
      for(let i=0;i<seedCount;i++){
        const seed=((scenario.seed+i-1)%2147483647)+1;
        const t0=performance.now();
        const run=simulate({...scenario,[factor]:value,seed});
        points.push({factor,value,seed,metrics:run.metrics,configHash:run.configHash,runtimeMs:performance.now()-t0});
        worker.postMessage({kind:'progress',completed:points.length,message:'Completed '+points.length+' of '+(levels.length*seedCount)+' runs…'});
      }
    }
    worker.postMessage({kind:'done',result:{points,levels,seedCount,factor,scenario,elapsedMs:performance.now()-start}});
  }catch(e){worker.postMessage({kind:'error',message:e instanceof Error?e.message:String(e)});}
}
