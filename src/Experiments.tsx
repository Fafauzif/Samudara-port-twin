import { useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT, MONTHS, compare, normalizeScenario, configHash, traceFor, CASE_VERSION, MODEL_VERSION, type Run, type Scenario } from './model';
import {parseUserRate,exposureDelta,csv} from './experimentAnalytics';
import './experiments.css';

type Props = {
  draft: Scenario;
  setDraft: (s: Scenario) => void;
  run: Run | null;
  reference: Run | null;
  onRun: () => void;
  onCancel: () => void;
  busy: boolean;
  onReset: () => void;
  onUndo: () => void;
  onFocus?: (id: string, timeSec: number) => void;
  onSave?: () => void;
};
type NumberKey = { [K in keyof Scenario]: Scenario[K] extends number ? K : never }[keyof Scenario];
type NumberSpec = {key: NumberKey; label: string; min: number; max: number; step: number; unit: string; help: string };
const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const specs: Record<string,NumberSpec[]> = {
  'Workload & arrivals': [
    {key:'calls',label:'Scheduled vessel calls',min:0,max:150,step:1,unit:'calls',help:'Synthetic identities; reference count comes from the selected month.'},
    {key:'teu',label:'Planned workload',min:0,max:350000,step:1,unit:'TEU',help:'Aggregate designed workload, not historical vessel allocations.'},
    {key:'clustering',label:'Vessel arrival clustering',min:0,max:100,step:1,unit:'%',help:'Groups arrival times at fixed call IDs and planned workload.'},
    {key:'oceanShare',label:'Ocean-going share',min:0,max:100,step:.1,unit:'%',help:'Assumed class mix; eligibility and population may change.'},
  ],
  'Berth & marine access': [
    {key:'service',label:'Service duration factor',min:.65,max:1.5,step:.01,unit:'×',help:'Changes modeled service time; does not establish a real cause.'},
    {key:'spread',label:'Service dispersion',min:0,max:.6,step:.01,unit:'',help:'Variation of keyed synthetic service draws.'},
    {key:'pilots',label:'Pilot pool',min:0,max:6,step:1,unit:'pilots',help:'Assumed simultaneous marine service capacity.'},
    {key:'tugs',label:'Tug pool',min:0,max:6,step:1,unit:'tugs',help:'Finite resource pool; zero capacity is a stress case.'},
    {key:'channelHours',label:'Daily channel restriction',min:0,max:12,step:.5,unit:'h',help:'Synthetic recurring restriction, not an observed September closure.'},
  ],
  'Yard & shared resources': [
    {key:'yardCapacity',label:'Available yard slots',min:40,max:100,step:1,unit:'%',help:'Fraction of the case’s 13,500 TEU slots available in this scenario.'},
    {key:'rtgs',label:'RTG pool availability',min:0,max:24,step:1,unit:'RTGs',help:'Available cranes for finite yard work; not inferred from reported downtime.'},
    {key:'headTrucks',label:'Head-truck pool',min:0,max:36,step:1,unit:'units',help:'Assumed active internal transport resources, bounded by fleet count.'},
    {key:'retrieval',label:'Retrieval duration factor',min:.5,max:1.5,step:.01,unit:'×',help:'Scales modeled yard handover duration and contention for shared equipment.'},
  ],
  'Truck gates & release': [
    {key:'truckDemand',label:'Truck delivery / pickup attempt ratio',min:0,max:2,step:.01,unit:'×',help:'0 = no delivery or pickup requests; 1 = one visit per modeled cargo unit; above 1 can create duplicate attempts. Missing export deliveries can hold loading. Synthetic volumes only.'},
    {key:'truckClustering',label:'Truck arrival clustering',min:0,max:100,step:1,unit:'%',help:'Changes timing at fixed truck demand.'},
    {key:'inLanes',label:'Available inbound lanes',min:0,max:10,step:1,unit:'lanes',help:'Maximum 10 entry lanes from the case.'},
    {key:'outLanes',label:'Available outbound lanes',min:0,max:8,step:1,unit:'lanes',help:'Maximum 8 exit lanes from the case.'},
    {key:'ocrLanes',label:'Available OCR entry lanes',min:0,max:2,step:1,unit:'lanes',help:'No more than 2 case OCR lanes or active entry lanes.'},
    {key:'gateSpeed',label:'Gate duration factor',min:.5,max:2,step:.01,unit:'×',help:'Synthetic check processing factor; not an OCR benefit forecast.'},
    {key:'releaseHours',label:'Release latency',min:0,max:48,step:.25,unit:'h',help:'Edits modeled cargo readiness; not a measured CEISA delay.'},
  ],
  'Reproducibility': [
    {key:'seed',label:'Keyed random seed',min:1,max:2147483647,step:1,unit:'',help:'Re-run unchanged to reproduce the ledger; change to explore variability.'},
  ],
};
const labels: Partial<Record<keyof Scenario,string>> = {
  month:'Case month',berths:'Active berths',dispatch:'Dispatch ordering',
  ...Object.fromEntries(Object.values(specs).flat().map(s=>[s.key,s.label]))
};
const valueText = (value: unknown, key?: string): string => Array.isArray(value) ? (value.length ? value.join(', ') : 'None') : key === 'month' && typeof value === 'number' ? months[value-1] : String(value);
const diff = (before:Scenario,after:Scenario) => (Object.keys(before) as (keyof Scenario)[]).filter(key=>JSON.stringify(before[key])!==JSON.stringify(after[key])).map(key=>({key,label:labels[key]||key,from:valueText(before[key],key),to:valueText(after[key],key)}));
const f=(n:unknown, digits=1):string=> typeof n === 'number' && Number.isFinite(n) ? n.toLocaleString('en-US',{minimumFractionDigits:digits,maximumFractionDigits:digits}) : '—';
const delta=(n:number|null|undefined,digits=1):string=>n==null?'—':(n>0?'+':'')+f(n,digits);
const monthTitle=(n:number)=>months[n-1]+' 2025';
const scenarioKey=(s:Scenario)=>JSON.stringify(s);

function NumberControl({spec,value,update}:{spec:NumberSpec;value:number;update:(n:number)=>void}) {
  const valueDisplay=spec.step===1?String(value):String(Number(value.toFixed(4)));
  const [text,setText]=useState(valueDisplay);
  const [invalid,setInvalid]=useState(false);
  const editing=useRef(false);
  useEffect(()=>{if(!editing.current){setText(valueDisplay);setInvalid(false);}},[value,spec.key]);
  function parse(s:string) {
    const n = Number(s);
    return s.trim()!=='' && Number.isFinite(n) && n>=spec.min && n<=spec.max && (spec.step!==1 || Number.isInteger(n)) ? n:null;
  }
  function handle(s:string){setText(s);const n=parse(s);setInvalid(n===null);if(n!==null)update(n);}
  return <div className="exp-control">
    <div className="exp-control-row">
      <label htmlFor={'exp-num-'+spec.key}>{spec.label}</label>
      <span className="exp-num"><input id={'exp-num-'+spec.key} aria-describedby={'exp-help-'+spec.key} aria-invalid={invalid} inputMode={spec.step===1?'numeric':'decimal'} type="number" min={spec.min} max={spec.max} step={spec.step===1?1:'any'} value={text} onFocus={()=>{editing.current=true}} onChange={e=>handle(e.target.value)} onBlur={()=>{editing.current=false;setText(valueDisplay);setInvalid(false);}} /><small>{spec.unit}</small></span>
    </div>
    {spec.key!=='seed' && <input aria-label={spec.label+' slider'} className="exp-range" type="range" min={spec.min} max={spec.max} step={spec.step} value={value} onChange={e=>{editing.current=false;handle(e.target.value);}}/>}
    <small className="exp-help" id={'exp-help-'+spec.key}>{spec.help} ({spec.min}–{spec.max}{spec.unit?' '+spec.unit:''})</small>
    {invalid && <span className="exp-error" role="alert">Enter a valid value in this range. Your last valid draft is retained.</span>}
  </div>;
}

const metricRows = [
  {key:'meanWaitH',label:'Mean vessel wait',unit:'h',digits:1,scope:'Month arrivals berthed by bounded tail; ATA → ATB',card:true},
  {key:'p90WaitH',label:'P90 vessel wait',unit:'h',digits:1,scope:'Month arrivals berthed by bounded tail; 90th percentile'},
  {key:'meanTrtH',label:'Mean turnaround',unit:'h',digits:1,scope:'Month arrivals completed by bounded tail; ATA → ATD'},
  {key:'borPct',label:'Calendar berth occupancy',unit:'%',digits:1,scope:'Occupied / all berth calendar hours'},
  {key:'availableBorPct',label:'Available-hour BOR',unit:'%',digits:1,scope:'Occupied / available berth hours'},
  {key:'meanTruckMin',label:'Mean truck turn',unit:'min',digits:1,scope:'Successful individual month-arrival visits closed by bounded tail; arrival → departure',card:true},
  {key:'p90TruckMin',label:'P90 truck turn',unit:'min',digits:1,scope:'Successful individual month-arrival visits closed by bounded tail; 90th percentile'},
  {key:'meanApproachMin',label:'Approach / staging queue',unit:'min',digits:1,scope:'Completed nonrejected month-arrival cohorts through bounded tail'},
  {key:'meanGateInWaitMin',label:'Inbound gate wait',unit:'min',digits:1,scope:'Completed nonrejected month-arrival cohorts through bounded tail'},
  {key:'meanYardWaitMin',label:'Yard / release queue',unit:'min',digits:1,scope:'Completed nonrejected month-arrival cohorts through bounded tail'},
  {key:'meanGateOutWaitMin',label:'Outbound gate wait',unit:'min',digits:1,scope:'Completed nonrejected month-arrival cohorts through bounded tail'},
  {key:'meanRoadMin',label:'Mean road travel',unit:'min',digits:1,scope:'Individual successful month-arrival visits; modeled moving intervals, not queue wait'},
  {key:'peakEntryQueue',label:'Peak entrance queue',unit:'trucks',digits:0,scope:'Calendar peak simultaneous modeled entry-side waiting vehicles'},
  {key:'peakYardQueue',label:'Peak yard queue',unit:'trucks',digits:0,scope:'Calendar peak simultaneous modeled yard-wait vehicles'},
  {key:'peakExitQueue',label:'Peak exit queue',unit:'trucks',digits:0,scope:'Calendar peak simultaneous modeled exit-wait vehicles'},
  {key:'meanInsideMin',label:'Inside-terminal turn',unit:'min',digits:1,scope:'Inbound check start → final modeled exit, including departure-road segment'},
  {key:'peakYardTeu',label:'Peak modeled yard stock',unit:'TEU',digits:0,scope:'Simulated stock, not case YOR proxy',card:true},
  {key:'meanYorPct',label:'Mean modeled YOR',unit:'%',digits:1,scope:'Time-weighted modeled stock / nominal 13,500 TEU slots'},
  {key:'endStock',label:'Closing yard stock',unit:'TEU',digits:0,scope:'At reference window end'},
  {key:'throughputTeu',label:'Handled throughput',unit:'TEU',digits:0,scope:'Import discharges + export loads; no second count for yard transfers'},
  {key:'callsArrived',label:'Vessel arrivals',unit:'calls',digits:0,scope:'Selected window'},
  {key:'callsBerthed',label:'Berthed calls',unit:'calls',digits:0,scope:'Selected window'},
  {key:'callsCompleted',label:'Completed vessel calls',unit:'calls',digits:0,scope:'Selected window'},
  {key:'openCalls',label:'Open vessel calls',unit:'calls',digits:0,scope:'Not closed by cutoff'},
  {key:'unservedCalls',label:'Unserved vessel calls',unit:'calls',digits:0,scope:'Unserved at bounded continuation'},
  {key:'truckArrived',label:'Truck arrivals',unit:'visits',digits:0,scope:'Individual synthetic visits in month-arrival cohort'},
  {key:'importTruckArrived',label:'Import pickup arrivals',unit:'visits',digits:0,scope:'Individual pickup visits arriving during the month'},
  {key:'exportTruckArrived',label:'Export delivery arrivals',unit:'visits',digits:0,scope:'Individual delivery visits arriving during the month'},
  {key:'importTruckExited',label:'Successful import exits',unit:'visits',digits:0,scope:'Month arrivals with successful pickup and exit by bounded tail'},
  {key:'exportTruckExited',label:'Successful export exits',unit:'visits',digits:0,scope:'Month arrivals with successful delivery and exit by bounded tail'},
  {key:'importTruckOpen',label:'Open import visits',unit:'visits',digits:0,scope:'Pickup arrivals not closed by bounded tail'},
  {key:'exportTruckOpen',label:'Open export visits',unit:'visits',digits:0,scope:'Delivery arrivals not closed by bounded tail'},
  {key:'importDeliveredTeu',label:'Import cargo delivered',unit:'TEU',digits:0,scope:'Calendar import cargo transferred from yard to external trucks'},
  {key:'exportReceivedTeu',label:'Export cargo received',unit:'TEU',digits:0,scope:'Calendar export cargo transferred from external trucks into the yard'},
  {key:'exportLoadedTeu',label:'Export cargo loaded aboard',unit:'TEU',digits:0,scope:'Calendar export cargo successfully loaded onto assigned vessels'},
  {key:'exportPendingTeu',label:'Export cargo pending',unit:'TEU',digits:0,scope:'Planned export TEU minus loaded TEU at month end; missing deliveries remain explicit'},
  {key:'truckExited',label:'Truck exits',unit:'visits',digits:0,scope:'Month-arrival cohort, nonrejected exits through bounded tail'},
  {key:'truckOpen',label:'Unclosed truck visits',unit:'visits',digits:0,scope:'Month-arrival cohort not closed by bounded tail'},
  {key:'truckRejected',label:'Closed rejected truck visits',unit:'visits',digits:0,scope:'Month-arrival cohort closed without a successful custody transfer through bounded tail'},
  {key:'truckOpenAtMonthEnd',label:'Open truck visits at month end',unit:'visits',digits:0,scope:'Calendar cutoff, not bounded tail'},
  {key:'truckExitedInMonth',label:'Truck exits within month',unit:'visits',digits:0,scope:'Calendar cutoff; nonrejected exits'},
  {key:'truckRejectedInMonth',label:'Rejected truck visits within month',unit:'visits',digits:0,scope:'Calendar cutoff; closed without a successful custody transfer'},
  {key:'unallocatedTeu',label:'Unallocated planned workload',unit:'TEU',digits:0,scope:'Planned aggregate not assigned to synthetic calls'},
  {key:'vesselWaitHours',label:'Vessel waiting exposure',unit:'vessel·h',digits:1,scope:'ATA → ATB sum for month arrivals berthed by bounded tail'},
  {key:'truckWaitHours',label:'Truck queue-time exposure',unit:'truck·h',digits:1,scope:'Sum of disjoint queue intervals (travel excluded), successful month-arrival visits closed by tail'},
  {key:'berthOccupiedH',label:'Occupied hours',unit:'berth·h',digits:1,scope:'Clipped to calendar window'},
  {key:'berthAvailableH',label:'Available hours',unit:'berth·h',digits:1,scope:'Clipped to calendar window'}
] as const;
const readMetric=(metrics:Run['metrics']|null|undefined,key:string):number|null=>{const v=metrics?(metrics as unknown as Record<string,unknown>)[key]:null;return typeof v==='number'&&Number.isFinite(v)?v:null;};
type Branch = {id:string;name:string;scenario:Scenario;metrics:Run['metrics'];configHash:string;modelVersion:string;caseVersion:string;windowSec:number;horizonSec:number;created:string;assumptions:string[]};
type SweepPoint={factor:string;value:number;seed:number;metrics:Run['metrics'];configHash:string;runtimeMs:number};
type SweepResult={points:SweepPoint[];levels:number[];seedCount:number;factor:string;scenario:Scenario;elapsedMs:number};
const BRANCH_KEY='snp.exp.branches.v2';
function hasLegacyBranches(){try{return (JSON.parse(localStorage.getItem('snp.exp.branches.v1')||'[]') as unknown[])?.length>0;}catch{return false;}}
function loadBranches():Branch[]{
  try {
    const raw=JSON.parse(localStorage.getItem(BRANCH_KEY)||'[]');if(!Array.isArray(raw))return [];
    const valid:Branch[]=[];
    for(const b of raw.slice(0,3)){
      if(!b||typeof b.name!=='string'||!b.scenario||!b.metrics||!Array.isArray(b.assumptions)||b.caseVersion!==CASE_VERSION||b.modelVersion!==MODEL_VERSION)continue;
      try{const scenario=normalizeScenario(b.scenario); if(configHash(scenario)!==b.configHash)continue;valid.push({...b,name:b.name.slice(0,64),scenario});}catch{/* invalid or unsupported branch ignored */}
    }
    return valid;
  }
  catch{return [];}
}
function download(name:string,body:string,mime:string){
  const url=URL.createObjectURL(new Blob([body],{type:mime}));
  const anchor=document.createElement('a');anchor.href=url;anchor.download=name;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function clock(month:number,sec:number){return new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Jakarta',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(Date.UTC(2025,month-1,1)-7*3600000+sec*1000))+' WIB';}
const presetDefinitions:{name:string;change:(s:Scenario)=>Partial<Scenario>;hint:string}[]=[
  {name:'Even vessel arrivals',change:()=>({clustering:0}),hint:'Hold demand and keyed draws fixed; remove time clustering.'},
  {name:'Concentrated calls',change:()=>({clustering:100}),hint:'Hold planned workload fixed; concentrate arrival timestamps.'},
  {name:'B2 unavailable',change:s=>({berths:s.berths.filter(b=>b!=='B2')}),hint:'Remove one existing berth from the available set.'},
  {name:'Marine capacity hold',change:()=>({pilots:1,tugs:1}),hint:'Limit marine resources to one each.'},
  {name:'Yard contention',change:()=>({yardCapacity:55,rtgs:8}),hint:'Constrain yard reception and shared crane capacity; changes two assumptions.'},
  {name:'Release latency',change:()=>({releaseHours:24}),hint:'Set modeled cargo release latency to one day.'},
  {name:'Migration fixture · A',change:()=>({...DEFAULT,calls:4,teu:20000,rtgs:1,clustering:100,truckClustering:100,releaseHours:0,gateSpeed:1}),hint:'Extreme synthetic yard stress: four large calls and one RTG. Capture the result, then apply B.'},
  {name:'Migration fixture · B',change:()=>({...DEFAULT,calls:4,teu:20000,rtgs:1,clustering:100,truckClustering:100,releaseHours:0,gateSpeed:.5}),hint:'Same stress fixture with faster gate checks; inspect queue migration and completed cohorts within the matched branch.'},
];
const sensitivitySpec:Record<string,{label:string;levels:number[]}>={
  clustering:{label:'Vessel clustering (%)',levels:[0,50,100]},
  pilots:{label:'Pilot availability',levels:[1,2,4]},
  yardCapacity:{label:'Yard slots available (%)',levels:[40,70,100]},
  releaseHours:{label:'Release latency (h)',levels:[0,24,48]},
  gateSpeed:{label:'Gate duration factor',levels:[.5,1,2]}
};
function branchFromRun(run:Run,name:string):Branch{
  return {id:run.configHash+'-'+Date.now(),name,scenario:{...run.scenario,berths:[...run.scenario.berths]},metrics:run.metrics,configHash:run.configHash,caseVersion:run.caseVersion,modelVersion:run.modelVersion,windowSec:run.windowSec,horizonSec:run.horizonSec,created:new Date().toISOString(),assumptions:[...run.assumptions]};
}
function BarPanel({row,series}:{row:typeof metricRows[number];series:{label:string;metrics:Run['metrics'];kind:string}[]}){
  const values=series.map(item=>({...item,value:readMetric(item.metrics,row.key)}));
  const max=Math.max(1,...values.map(v=>v.value||0));
  return <div className="exp-bars"><h3>{row.label} · {row.unit}</h3>{values.map((item,i)=><div className="exp-bar-row" key={i}><span title={item.label}>{item.label.length>11?item.label.slice(0,10)+'…':item.label}</span><div className="exp-bar-track" aria-hidden="true"><div className={'exp-bar-fill '+item.kind} style={{width:(item.value===null?0:item.value/max*100)+'%'}} /></div><b>{f(item.value,row.digits)}</b></div>)}</div>;
}

export default function Experiments({draft,setDraft,run,reference,onRun,onCancel,busy,onReset,onUndo,onFocus,onSave}:Props){
  const [branches,setBranches]=useState<Branch[]>(loadBranches);
  const [branchName,setBranchName]=useState('');
  const [selectedBranch,setSelectedBranch]=useState<string>('');
  const [branchNotice,setBranchNotice]=useState(()=>hasLegacyBranches()?'V1 comparison branches remain archived in this browser and are excluded from V2 comparisons. Re-run their inputs to make a V2 branch.':'');
  const [traceId,setTraceId]=useState('');
  const [traceSearch,setTraceSearch]=useState('');
  const [tracePage,setTracePage]=useState(0);
  const [traceFilter,setTraceFilter]=useState<'all'|'waiting'>('all');
  const [sweepFactor,setSweepFactor]=useState('clustering');
  const [seedCount,setSeedCount]=useState(2);
  const [sweepBusy,setSweepBusy]=useState(false);
  const [sweepStatus,setSweepStatus]=useState('');
  const [sweepCompleted,setSweepCompleted]=useState(0);
  const [sweepResult,setSweepResult]=useState<SweepResult|null>(null);
  const sweepWorker=useRef<Worker|null>(null);
  const sweepToken=useRef(0);
  const [costShip,setCostShip]=useState('');
  const [costTruck,setCostTruck]=useState('');
  useEffect(()=>{try{localStorage.setItem(BRANCH_KEY,JSON.stringify(branches))}catch{setBranchNotice('Local storage unavailable; branches are kept in this tab only.')}},[branches]);
  useEffect(()=>()=>{sweepToken.current++;sweepWorker.current?.terminate()},[]);
  const lastDiff=useMemo(()=>diff(run?.scenario||DEFAULT,draft),[run,draft]);
  const referenceDiff=useMemo(()=>diff(reference?.scenario||DEFAULT,run?.scenario||draft),[reference,run,draft]);
  const matched=useMemo(()=>run&&reference?compare(reference,run):null,[reference,run]);
  const branch=branches.find(b=>b.id===selectedBranch);
  const branchMatched=branch&&run?['month','seed','calls','teu','oceanShare','truckDemand'].every(k=>branch.scenario[k as keyof Scenario]===run.scenario[k as keyof Scenario])&&branch.modelVersion===run.modelVersion&&branch.caseVersion===run.caseVersion:false;
  const series=useMemo(()=>[
    ...(reference?[{label:'Reference',metrics:reference.metrics,kind:'reference'}]:[]),
    ...(run?[{label:'Selected',metrics:run.metrics,kind:'selected'}]:[]),
    ...(branch?[{label:branch.name,metrics:branch.metrics,kind:'branch'}]:[])
  ],[reference,run,branch]);
  // Keep the full collection of visits in the run only; materialize at most 100
  // matching options. A full-month run may contain >100,000 individual visits.
  const contextEntities=useMemo(()=>{
    const known=new Map<string,{id:string;kind:string}>();
    if(!run)return known;
    for(const v of run.vessels)known.set(v.id,{id:v.id,kind:'Vessel call'});
    for(const t of run.trucks)if(!known.has(t.lotId))known.set(t.lotId,{id:t.lotId,kind:'Cargo batch'});
    // Truck IDs and cargo units are indexed directly from their complete journeys.
    for(const event of run.ledger){for(const id of [event.subjectId,event.traceId])if(id&&!id.startsWith('T')&&!/-(I|E)\d+$/.test(id)&&!known.has(id))known.set(id,{id,kind:event.kind});}
    return known;
  },[run]);
  const activeTrace=useMemo(()=>traceId&&(contextEntities.has(traceId)||run?.trucks.some(t=>t.id===traceId||t.cargoId===traceId))?traceId:(run?.ledger.find(e=>e.waitReasons&&e.waitReasons.length)?.subjectId||contextEntities.keys().next().value||run?.trucks[0]?.id||''),[traceId,run,contextEntities]);
  const entitySearch=useMemo(()=>{
    const options:{id:string;kind:string}[]=[],term=traceSearch.trim().toLowerCase();
    let total=0,matchedCount=0;
    const consider=(id:string,kind:string)=>{total++;if(!term||id.toLowerCase().includes(term)){matchedCount++;if(options.length<100)options.push({id,kind})}};
    for(const e of contextEntities.values())consider(e.id,e.kind);
    for(const t of run?.trucks??[]){consider(t.id,'Truck visit');if(t.attempt===0)consider(t.cargoId,'Cargo unit');}
    return {options,total,matchedCount};
  },[run,contextEntities,traceSearch]);
  const traceOptions=useMemo(()=>{const list=entitySearch.options;if(activeTrace&&!list.some(e=>e.id===activeTrace)){return [{id:activeTrace,kind:'Selected'},...list.slice(0,99)];}return list;},[activeTrace,entitySearch]);
  const trace=useMemo(()=>run&&activeTrace?traceFor(run,activeTrace).filter(e=>traceFilter==='all'||(e.waitReasons?.length??0)>0):[],[run,activeTrace,traceFilter]);
  useEffect(()=>setTracePage(0),[run,activeTrace,traceFilter]);
  function updateNum(spec:NumberSpec,value:number) {
    let next={...draft,[spec.key]:value};
    if(spec.key==='calls'&&value===0)next.teu=0;
    if(spec.key==='teu'&&draft.calls===0&&value>0)next.calls=1;
    if(spec.key==='inLanes')next.ocrLanes=Math.min(next.ocrLanes,value);
    setDraft(next);
  }
  function changeMonth(n:number){
    const observed=MONTHS.find(m=>m.month===n);
    if(observed)setDraft({...draft,month:n,calls:observed.calls,teu:observed.teu});
  }
  function captureBranch(){
    if(!run)return;
    const name=branchName.trim().slice(0,64)||'Run '+(branches.length+1);
    const newBranch=branchFromRun(run,name);
    const next=[newBranch,...branches.filter(b=>b.name!==name)].slice(0,3);
    setBranches(next);setBranchName('');setSelectedBranch(newBranch.id);setBranchNotice('Captured last computed run, including exact inputs and metrics.');
  }
  function stopSweep(message='Sensitivity stopped. No incomplete range reported.'){
    sweepToken.current++;sweepWorker.current?.terminate();sweepWorker.current=null;setSweepBusy(false);setSweepStatus(message);
  }
  function startSweep(){
    if(sweepBusy||busy)return;
    const config={...draft,berths:[...draft.berths]};
    const token=++sweepToken.current;
    setSweepResult(null);setSweepCompleted(0);setSweepStatus('Scheduling local simulations…');setSweepBusy(true);
    try{
      const worker=new Worker(new URL('./sensitivity.worker.ts',import.meta.url),{type:'module'});
      sweepWorker.current=worker;
      worker.onmessage=(e:MessageEvent)=>{
        if(token!==sweepToken.current)return;
        if(e.data.kind==='progress'){setSweepCompleted(e.data.completed);setSweepStatus(e.data.message);}
        else if(e.data.kind==='done'){setSweepResult(e.data.result);stopSweep('Sensitivity completed. Each cell contains the range of simulated results.');}
        else if(e.data.kind==='error')stopSweep('Sensitivity failed: '+e.data.message);
      };
      worker.onerror=e=>{if(token===sweepToken.current)stopSweep('Sensitivity worker unavailable: '+(e.message||'worker error'));};
      worker.postMessage({scenario:config,factor:sweepFactor,levels:sensitivitySpec[sweepFactor].levels,seedCount});
    }catch(e){stopSweep('Sensitivity worker unavailable. '+String(e));}
  }
  function exportComparison(){
    const runs=[...(reference?[{label:'reference',run:reference}]:[]),...(run?[{label:'selected',run}]:[]),...(branch?[{label:branch.name,run:branch}]:[])];
    const branchComparison=branch&&run?{matched:branchMatched,referenceBranchId:branch.id,metrics:Object.fromEntries(metricRows.map(row=>{const a=readMetric(branch.metrics,row.key),b=readMetric(run.metrics,row.key);return [row.key,{reference:a,scenario:b,delta:a!==null&&b!==null?b-a:null}]}))}:null;
    const payload={schema:'snp-comparison/2',created:new Date().toISOString(),timezone:'Asia/Jakarta',kind:'Simulated comparison',comparison:matched,branchComparison,runs:runs.map(({label,run:r})=>({label,scenario:r.scenario,caseVersion:r.caseVersion,modelVersion:r.modelVersion,configHash:r.configHash,windowSec:r.windowSec,horizonSec:r.horizonSec,metrics:r.metrics,assumptions:r.assumptions})),metricDefinitions:metricRows.map(r=>({key:r.key,label:r.label,scope:r.scope,unit:r.unit})),sensitivity:sweepResult,customerTimeExposure:{period:run?monthTitle(run.scenario.month):null,comparisonPeriod:reference?monthTitle(reference.scenario.month):null,carrier:{costPerVesselHourIDR:costValid(costShip)?Number(costShip):null,deltaIDR:monetaryDelta('vesselWaitHours',costShip),denominator:'Modeled vessel waiting hours'},truckUser:{costPerTruckHourIDR:costValid(costTruck)?Number(costTruck):null,deltaIDR:monetaryDelta('truckWaitHours',costTruck),denominator:'Modeled completed-visit truck queue-hours'},terminalRevenueImpact:null,note:'Customer exposures, not terminal revenue or annualized amounts'}};
    download('snp-comparison-'+(run?.configHash||'draft')+'.json',JSON.stringify(payload,null,2),'application/json');
  }
  function exportMetrics(){
    const rows:unknown[][]=[['metric','unit','cohort_or_scope','reference','selected','delta_selected_minus_reference',...(branch?[branch.name,'delta_selected_minus_branch']:[])]];
    for(const row of metricRows){const a=readMetric(reference?.metrics,row.key),b=readMetric(run?.metrics,row.key);rows.push([row.label,row.unit,row.scope,a,b,a!==null&&b!==null?b-a:null,...(branch?[readMetric(branch.metrics,row.key),b!==null&&readMetric(branch.metrics,row.key)!==null?b-readMetric(branch.metrics,row.key)!:null]:[])]);}
    rows.push(['Run hash','','',reference?.configHash,run?.configHash,'',...(branch?[branch.configHash]:[])]);
    rows.push(['Data and clock scope','','simulated; month-arrival cohorts and bounded tail; Asia/Jakarta','','','','']);
    rows.push(['Carrier cost per vessel-hour','IDR/hour','User assumption',null,costValid(costShip)?Number(costShip):null,null]);
    rows.push(['Carrier time exposure delta','IDR','Selected minus reference vessel-hours × assumed rate',null,null,monetaryDelta('vesselWaitHours',costShip)]);
    rows.push(['Truck-user cost per hour','IDR/hour','User assumption',null,costValid(costTruck)?Number(costTruck):null,null]);
    rows.push(['Truck-user time exposure delta','IDR','Selected minus reference truck-hours × assumed rate',null,null,monetaryDelta('truckWaitHours',costTruck)]);
    download('snp-comparison.csv','\uFEFF'+csv(rows),'text/csv;charset=utf-8');
  }
  const refObserved=MONTHS.find(m=>m.month===draft.month);
  const costValid=(s:string)=>parseUserRate(s)!==null;
  const monetaryDelta=(key:string,s:string)=>exposureDelta(readMetric(reference?.metrics,key),readMetric(run?.metrics,key),parseUserRate(s));
  const sweepRows=sweepResult?.levels.map(level=>{
    const pts=sweepResult.points.filter(p=>p.value===level);
    const range=(key:string)=>{const nums=pts.map(p=>readMetric(p.metrics,key));const digits=key==='callsCompleted'||key==='peakYardTeu'?0:1;return nums.every(n=>n!==null)&&nums.length?f(Math.min(...nums as number[]),digits)+' – '+f(Math.max(...nums as number[]),digits):'Unavailable';};
    return {level,waiting:range('meanWaitH'),trucks:range('meanTruckMin'),stock:range('peakYardTeu'),completed:range('callsCompleted')};
  });

  return <section className="exp-page" aria-label="Scenario lab">
    <header className="exp-intro"><div><span className="exp-eyebrow">Scenario lab / replay analysis</span><h1>Test the operating conditions.</h1><p>Isolate assumptions, run the same synthetic workload and trace how queues change. No investment ranking or causal forecast.</p></div><div className="exp-header-meta"><span className="exp-badge neutral">Local compute only</span><span className={'exp-badge '+(lastDiff.length?'warn':'')}>{lastDiff.length?lastDiff.length+' unrun change'+(lastDiff.length===1?'':'s'):'Inputs aligned'}</span></div></header>
    <nav className="exp-jump" aria-label="Scenario lab sections">{[["exp-draft-top","Assumptions"],["exp-results","Results"],["exp-branch-library","Branches"],["exp-entity-trace","Trace"],["exp-sensitivity","Sensitivity"],["exp-exposure","Time exposure"]].map(([id,label])=><button type="button" className="exp-jump-link" key={id} onClick={()=>document.getElementById(id)?.scrollIntoView({block:"start",behavior:"instant"})}>{label}</button>)}</nav><div className="exp-layout">
      <aside className="exp-card exp-draft">
        <div className="exp-draft-top" id="exp-draft-top"><span className="exp-label">01 / draft conditions</span><h2>Operating assumptions</h2><p>Changes take effect only after a new run. All adjustable inputs are assumptions, including quantities seeded from case observations.</p>
          <label className="exp-month" style={{marginTop:12}}>Case reference month<select aria-label="Case reference month" className="exp-select" value={draft.month} onChange={e=>changeMonth(Number(e.target.value))}>{months.map((m,i)=><option key={m} value={i+1}>{m} 2025</option>)}</select></label>
          <p>Case reference: <strong>{f(refObserved?.calls,0)} calls · {f(refObserved?.teu,0)} TEU</strong></p>
          <button type="button" className="exp-button primary exp-action-full" style={{marginTop:12}} onClick={onRun} disabled={busy||sweepBusy}>{busy?'Computing…':'▶ Run comparison'}</button>
          {busy&&<button type="button" className="exp-button exp-action-full" onClick={onCancel}>Cancel pending run</button>}
          <div className="exp-preset-grid">{presetDefinitions.map(p=><button key={p.name} type="button" className="exp-preset" title={p.hint} onClick={()=>setDraft({...draft,...p.change(draft)})}>{p.name}</button>)}</div><p style={{marginTop:10}}>Queue migration demo: run fixture A (extreme yard stress), capture the result below, then run B to compare faster gate checks while holding all other inputs fixed. Compare queue peaks, wait and open work together: faster gates do not guarantee lower total delay.</p>
        </div>
        {Object.entries(specs).map(([group,fields],i)=><details key={group} className="exp-control-group" open={i===0?true:undefined}>
          <summary>{group}</summary><div className="exp-group-body">
            {group==='Berth & marine access'&&<><div className="exp-control"><span className="exp-label">Berths available</span><div className="exp-berths">{['B1','B2','B3','B4','B5'].map(b=><label key={b}><input type="checkbox" checked={draft.berths.includes(b)} onChange={()=>setDraft({...draft,berths:draft.berths.includes(b)?draft.berths.filter(x=>x!==b):['B1','B2','B3','B4','B5'].filter(x=>draft.berths.includes(x)||x===b)})}/>{b}</label>)}</div><small className="exp-help">Disabling a berth changes availability, not geometry.</small></div><label className="exp-month">Dispatch ordering<select className="exp-select" value={draft.dispatch} onChange={e=>setDraft({...draft,dispatch:e.target.value as Scenario['dispatch']})}><option value="eligible">Eligible-first</option><option value="strict">Strict arrival order</option></select></label></>}
            {fields.map(spec=><NumberControl key={spec.key} spec={spec.key==='ocrLanes'?{...spec,max:Math.min(2,draft.inLanes)}:spec} value={draft[spec.key]} update={value=>updateNum(spec,value)}/>)}
          </div>
        </details>)}
        <div className="exp-draft-footer"><div className="exp-section-header" style={{marginBottom:4}}><h3>Changed inputs</h3><span className="exp-badge neutral">{lastDiff.length}</span></div>
          {lastDiff.length?<div className="exp-diff">{lastDiff.map(d=><div key={d.key} className="exp-diff-row"><span>{d.label}</span><span>{d.from} → {d.to}</span></div>)}</div>:<p>No edits since the last completed run.</p>}

          <div className="exp-actions"><button type="button" className="exp-button" onClick={onReset}>Reset reference</button><button type="button" className="exp-button" onClick={onUndo}>Undo edit</button></div>
          <div className="exp-actions" style={{marginTop:8}}><button type="button" className="exp-button" onClick={()=>setDraft({...draft,seed:draft.seed===2147483647?1:draft.seed+1})}>New seed</button>{onSave&&<button type="button" className="exp-button" onClick={onSave}>Save draft</button>}</div>
        </div>
      </aside>
      <div className="exp-results" id="exp-results">
        {(busy||lastDiff.length>0)&&<div className="exp-status warn" role="status">{busy?'A new result is being computed.':'Draft differs from the last computed inputs.'} {run?'The figures below still belong to the last successful run ('+run.configHash+').':'Run the scenario to compute a ledger.'}</div>}
        <section className="exp-card exp-comparison" aria-label="Computed comparison">
          <div className="exp-section-header"><div><span className="exp-label">02 / computed outcome</span><h2>Reference vs selected run</h2></div><span className={'exp-badge '+(matched&&!matched.matched?'warn':'')}>{matched?(matched.matched?'Matched workload':'Unpaired comparison'):'Awaiting run'}</span></div>
          {matched&&<div className={'exp-status '+(!matched.matched?'warn':'')}>{matched.reason} {matched.matched?'Differences describe the modeled condition, not proven real-world causes.':'Counts, horizons or populations may differ; inspect denominators before interpreting a difference.'}</div>}
          {run?<><p>{monthTitle(run.scenario.month)} · {run.scenario.calls} designed calls · {f(run.scenario.teu,0)} designed TEU · seed {run.scenario.seed} · <strong>Simulated</strong> — calendar quantities clip to the month; completed-arrival waiting and truck-turn metrics can include bounded continuation. Road motion is separated from waiting.</p>
            <div className="exp-metrics">{metricRows.filter(r=>'card' in r&&r.card).map((row)=>{const a=readMetric(reference?.metrics,row.key),b=readMetric(run.metrics,row.key),d=a!==null&&b!==null?b-a:null;return <article className="exp-metric" key={row.key}><span className="exp-label">{row.label}</span><div className="exp-metric-value">{f(b,row.digits)}<span className="exp-metric-unit">{row.unit}</span></div><div className="exp-metric-delta"><span>{delta(d,row.digits)} vs reference</span></div><small>{row.scope}</small></article>})}</div>
            <div className="exp-ops-summary" aria-label="Individual truck flow and queue comparison">
              <div className="exp-ops-heading"><span className="exp-label">Operational anatomy / individual modeled visits</span><h3>Two-direction cargo flow</h3><p>Successful import and export journeys are counted separately. A pending visit is not a completion; cargo movements and successful truck exits are different boundaries.</p></div>
              <div className="exp-ops-grid">{(['import','export'] as const).map(direction=>{const a=readMetric(run.metrics,direction+'TruckArrived'),complete=readMetric(run.metrics,direction+'TruckExited'),open=readMetric(run.metrics,direction+'TruckOpen');const closedUnsuccessful=a!==null&&complete!==null&&open!==null?a-complete-open:null;return <article key={direction} className={'exp-flow-card '+direction}><span className="exp-label">{direction==='import'?'Import · empty in, loaded out':'Export · loaded in, empty out'}</span><strong>{f(complete,0)} <small>successful exits</small></strong>{a!==null&&a>0&&complete!==null&&<div className="exp-flow-track" aria-hidden="true"><span style={{width:Math.min(100,100*complete/a)+'%'}}/></div>}<dl><div><dt>Arrived</dt><dd>{f(a,0)}</dd></div><div><dt>Open at tail</dt><dd>{f(open,0)}</dd></div><div><dt>Other closed</dt><dd>{f(closedUnsuccessful,0)}</dd></div></dl></article>})}</div>
              <div className="exp-cargo-grid">{metricRows.filter(r=>['importDeliveredTeu','exportReceivedTeu','exportLoadedTeu','exportPendingTeu'].includes(r.key)).map(row=><div key={row.key}><strong>{f(readMetric(run.metrics,row.key),0)} <small>TEU</small></strong><span>{row.label}</span><small title={row.scope}>{row.scope}</small></div>)}</div>
              <div className="exp-bars-grid">{metricRows.filter(r=>['peakEntryQueue','peakYardQueue','peakExitQueue','meanRoadMin'].includes(r.key)).map(row=><BarPanel row={row} series={series} key={row.key}/>)}</div>
              <p className="exp-footnote">Queue peaks count concurrent modeled waiting vehicles within the calendar month, not historical GPS observations. The queues shown in the port replay use the same run states. Peak values at different stages need not occur at the same timestamp.</p>
            </div>
            <div className="exp-compare-key">{series.map(item=><span className={'exp-key-dot '+item.kind} key={item.kind}>{item.label}</span>)}</div>
            {branch&&<p style={{marginBottom:10}}><span className={'exp-badge '+(branchMatched?'':'warn')}>{branchMatched?'Matched branch pair':'Unpaired branch'}</span> {branch.name} → selected; branch delta excludes the reference.</p>}
            <div className="exp-bar-chart">{metricRows.filter(r=>['meanWaitH','meanTruckMin','meanYardWaitMin','meanYorPct'].includes(r.key)).map(row=><BarPanel row={row} series={series} key={row.key}/>)}</div>
            <details className="exp-control-group exp-metric-details" open><summary>All metrics & cohort definitions</summary><div className="exp-table-scroll" tabIndex={0} role="region" aria-label="Detailed scenario comparison"><table className="exp-table"><thead><tr><th>Metric / population</th><th>Reference</th><th>Selected</th><th>Δ selected − ref.</th>{branch&&<><th>{branch.name}</th><th>Δ selected − branch</th></>}</tr></thead><tbody>{metricRows.map(row=>{const a=readMetric(reference?.metrics,row.key),b=readMetric(run.metrics,row.key);return <tr key={row.key}><td><strong>{row.label} ({row.unit})</strong><small>{row.scope}</small></td><td>{f(a,row.digits)}</td><td>{f(b,row.digits)}</td><td className="exp-delta">{delta(a!==null&&b!==null?b-a:null,row.digits)}</td>{branch&&<><td>{f(readMetric(branch.metrics,row.key),row.digits)}</td><td className="exp-delta">{delta(b!==null&&readMetric(branch.metrics,row.key)!==null?b-readMetric(branch.metrics,row.key)!:null,row.digits)}</td></>}</tr>})}</tbody></table></div></details>
            <p className="exp-footnote" style={{marginTop:10}}>A dash means unavailable, not zero. Lower wait can reflect fewer eligible jobs or unfinished cohorts, so read the completion and backlog counts beside each mean. Positive deltas are arithmetic signs, not recommendations. Run: {run.configHash} · {run.modelVersion} · data {run.caseVersion}. Tail allowance: {f((run.horizonSec-run.windowSec)/86400,0)} days.</p>
            <details className="exp-control-group" style={{marginTop:8,borderBottom:'none'}}><summary>Reference input differences ({referenceDiff.length})</summary><div className="exp-diff">{referenceDiff.length?referenceDiff.map(d=><div className="exp-diff-row" key={d.key}><span>{d.label}</span><span>{d.from} → {d.to}</span></div>):<p>Selected result uses reference values.</p>}</div></details>
          </>:<div className="exp-status">No result yet. Run the draft scenario from the assumptions panel.</div>}
        </section>

        <section className="exp-card" id="exp-branch-library">
          <div className="exp-section-header"><div><span className="exp-label">03 / branch library</span><h2>Preserve a comparison</h2></div><span className="exp-badge neutral">{branches.length}/3 local slots</span></div>
          <p>Capture a computed run, load its assumptions as a new draft, or show a third branch beside the reference and current result.</p>
          <div className="exp-actions" style={{marginTop:12}}><input className="exp-branch-name" value={branchName} maxLength={64} aria-label="Branch name" placeholder="e.g. Clustered arrival" onChange={e=>setBranchName(e.target.value)}/><button type="button" className="exp-button" disabled={!run} onClick={captureBranch}>Capture last result</button></div>
          {branchNotice&&<p style={{marginTop:7}} role="status">{branchNotice}</p>}
          {branches.length>0?<div className="exp-branch-grid">{branches.map(b=><article className={'exp-branch '+(selectedBranch===b.id?'is-active':'')} key={b.id}><h3>{b.name}</h3><p>{monthTitle(b.scenario.month)} · {b.scenario.calls} calls · seed {b.scenario.seed}<br/>{b.configHash} · wait {f(readMetric(b.metrics,'meanWaitH'))}h</p><div className="exp-actions"><button type="button" className="exp-button" aria-pressed={selectedBranch===b.id} onClick={()=>setSelectedBranch(selectedBranch===b.id?'':b.id)}>{selectedBranch===b.id?'Hide comparison':'Compare'}</button><button type="button" className="exp-button" onClick={()=>setDraft({...b.scenario,berths:[...b.scenario.berths]})}>Load draft</button><button type="button" className="exp-button" onClick={()=>{setBranches(branches.filter(x=>x.id!==b.id));if(selectedBranch===b.id)setSelectedBranch('')}}>Remove</button></div></article>)}</div>:<p style={{marginTop:10}}>No captured branches yet. Capture one run, vary a condition and run again.</p>}
          {branch&&<p className="exp-footnote" style={{marginTop:10}}>Displayed branch: {branch.name}. {branchMatched?'Matched to selected run: same month, workload, seed, designed class mix and model/data versions; realized completion populations may differ.':'Unpaired to selected run: compare populations, seeds and versions before interpreting values.'}</p>}
        </section>

        <section className="exp-card" id="exp-entity-trace">
          <div className="exp-section-header"><div><span className="exp-label">04 / event lineage</span><h2>Trace a modeled entity</h2></div><span className="exp-badge neutral">Recorded transitions</span></div>
          <p>Inspect recorded model transitions, including individual truck journeys reconstructed from stored timestamps. Every transition is in Asia/Jakarta time; the simulation may continue beyond the selected month. Search vessel, cargo unit, lot or truck IDs for linked cargo and resource events. At most 100 matches appear in the selector at a time.</p>
          <div className="exp-step-controls"><label>Find ID<input type="search" className="exp-select" value={traceSearch} placeholder="e.g. T001-001-I01" onChange={e=>setTraceSearch(e.target.value)} /></label><label>Entity<select className="exp-select" aria-label="Trace entity" value={activeTrace} onChange={e=>setTraceId(e.target.value)} disabled={!entitySearch.total}>{traceOptions.length?traceOptions.map(e=><option value={e.id} key={e.id}>{e.id}</option>):<option value="">No events</option>}</select></label><label>Event filter<select className="exp-select" value={traceFilter} onChange={e=>setTraceFilter(e.target.value as typeof traceFilter)}><option value="all">All transitions</option><option value="waiting">Waiting constraints</option></select></label></div>
          <p>{f(entitySearch.matchedCount,0)} matching IDs of {f(entitySearch.total,0)} in the run.</p>
          {trace.length&&run?<ol className="exp-trace">{trace.slice(tracePage*40,tracePage*40+40).map(e=><li key={e.id}><time>{clock(run.scenario.month,e.timeSec)}</time><span className="exp-trace-point"/><div><strong>{e.kind.replace(/[_-]/g,' ')}</strong><small>{e.detail}</small>{e.resourceId&&<small>Resource: {e.resourceId}</small>}{e.waitReasons?.length?<small>Constraint(s): {e.waitReasons.join(' · ')}</small>:null}<small>Lineage: {e.sourceOrAssumptionIds.join(', ')||'Modeled transition'}</small></div>{onFocus&&<button type="button" onClick={()=>onFocus(e.subjectId,e.timeSec)}>View event ↗</button>}</li>)}</ol>:<div className="exp-status">No matching transitions for the selected entity and filter.</div>}
          {trace.length>40&&<div className="exp-actions" style={{marginTop:10}}><button type="button" className="exp-button" disabled={tracePage===0} onClick={()=>setTracePage(n=>n-1)}>Previous 40</button><span className="exp-footnote" style={{marginTop:0}}>Events {tracePage*40+1}–{Math.min((tracePage+1)*40,trace.length)} of {f(trace.length,0)}</span><button type="button" className="exp-button" disabled={(tracePage+1)*40>=trace.length} onClick={()=>setTracePage(n=>n+1)}>Next 40</button></div>}
          <button type="button" className="exp-button" style={{marginTop:12}} disabled={!trace.length} onClick={()=>download('snp-trace-'+activeTrace+'.csv','\uFEFF'+csv([['time_sec','event','subject','resource','quantity','unit','wait_reasons','lineage','detail'],...trace.map(e=>[e.timeSec,e.kind,e.subjectId,e.resourceId,e.quantity,e.unit,e.waitReasons?.join('; '),e.sourceOrAssumptionIds.join('; '),e.detail])]),'text/csv;charset=utf-8')}>Export entity trace CSV</button>
        </section>

        <section className="exp-card" id="exp-sensitivity">
          <div className="exp-section-header"><div><span className="exp-label">05 / variability</span><h2>One-factor sensitivity</h2></div><span className="exp-badge neutral">Draft-based</span></div>
          <p>Run three explicitly chosen levels with the same seed set at each level. Other draft assumptions are fixed. The ranges are simulation variability, not confidence intervals about real-port outcomes.</p>
          <div className="exp-step-controls"><label>Factor<select className="exp-select" value={sweepFactor} disabled={sweepBusy} onChange={e=>setSweepFactor(e.target.value)}>{Object.entries(sensitivitySpec).map(([k,s])=><option value={k} key={k}>{s.label}</option>)}</select></label><label>Seeds per level<select className="exp-select" value={seedCount} disabled={sweepBusy} onChange={e=>setSeedCount(Number(e.target.value))}><option value={1}>1 (deterministic)</option><option value={2}>2 (quick check)</option><option value={3}>3 (variability)</option></select></label><button type="button" className="exp-button primary" disabled={sweepBusy||busy} onClick={startSweep}>Run grid</button>{sweepBusy&&<button type="button" className="exp-button" onClick={()=>stopSweep()}>Cancel grid</button>}</div>
          <p>Levels: {sensitivitySpec[sweepFactor].levels.join(' / ')} · {3*seedCount} runs · starts with seed {draft.seed}</p>
          {sweepBusy&&<div className="exp-progress" aria-live="polite"><progress value={sweepCompleted} max={3*seedCount}/><span>{sweepCompleted}/{3*seedCount} complete</span></div>}
          {sweepStatus&&<div role="status" style={{marginTop:10}} className="exp-status">{sweepStatus}</div>}
          {sweepResult&&<><div className="exp-table-scroll" tabIndex={0} role="region" aria-label="Sensitivity output range"><table className="exp-table"><thead><tr><th>{sensitivitySpec[sweepResult.factor]?.label}</th><th>Mean wait (h)</th><th>Truck turn (min)</th><th>Peak yard (TEU)</th><th>Completed calls</th></tr></thead><tbody>{sweepRows?.map(r=><tr key={r.level}><td>{r.level}</td><td>{r.waiting}</td><td>{r.trucks}</td><td>{r.stock}</td><td>{r.completed}</td></tr>)}</tbody></table></div><p className="exp-footnote" style={{marginTop:8}}>{sweepResult.seedCount} seeds per level · {f(sweepResult.elapsedMs/1000,2)} s compute · inputs and each per-seed result travel with JSON export. Result frozen to the draft at start.</p></>}
        </section>

        <section className="exp-card" id="exp-exposure">
          <div className="exp-section-header"><div><span className="exp-label">06 / customer time exposure</span><h2>Keep money in the right boundary</h2></div><span className="exp-badge neutral">Explicit rates only</span></div>
          <p>Optional rates multiply the difference in modeled time exposure. Neither result is terminal revenue or an investment return. Completion counts and queue censoring still matter. {run&&reference?'Selected period: '+monthTitle(run.scenario.month)+'; reference: '+monthTitle(reference.scenario.month)+'.':''}</p>
          <div className="exp-step-controls"><label>Carrier cost per vessel-hour (IDR)<input inputMode="decimal" type="number" min={0} max={1e12} className="exp-select" value={costShip} placeholder="Not supplied" onChange={e=>setCostShip(e.target.value)}/></label><label>Truck-user cost per hour (IDR)<input inputMode="decimal" type="number" min={0} max={1e12} className="exp-select" value={costTruck} placeholder="Not supplied" onChange={e=>setCostTruck(e.target.value)}/></label></div>
          <div className="exp-table-scroll" role="region" tabIndex={0} aria-label="Customer cost exposure"><table className="exp-table" style={{minWidth:300}}><thead><tr><th>Beneficiary / modeled period</th><th>Selected − reference</th></tr></thead><tbody><tr><td>Carrier time exposure<small>Vessel-hour Δ × assumed IDR rate</small></td><td>{costValid(costShip)&&monetaryDelta('vesselWaitHours',costShip)!==null?'IDR '+delta(monetaryDelta('vesselWaitHours',costShip),0):'Unavailable'}</td></tr><tr><td>Truck-user time exposure<small>Truck queue-hour Δ × assumed IDR rate</small></td><td>{costValid(costTruck)&&monetaryDelta('truckWaitHours',costTruck)!==null?'IDR '+delta(monetaryDelta('truckWaitHours',costTruck),0):'Unavailable'}</td></tr><tr><td>Terminal revenue impact<small>Billable and retained TEU, tariff and market response missing</small></td><td>Not estimated</td></tr></tbody></table></div>
          <p className="exp-footnote" style={{marginTop:8}}>No sums across actors, no annualization, and no inference that every modeled hour is avoidable.</p>
        </section>

        <section className="exp-card exp-export-block"><div><span className="exp-label">07 / analyst handoff</span><h2>Export comparison data</h2><p>Keep the actual run inputs, model versions, scope and metric lineage in the local export.</p></div><div className="exp-actions"><button type="button" className="exp-button primary" disabled={!run&&!reference} onClick={exportComparison}>Download JSON</button><button type="button" className="exp-button" disabled={!run&&!reference} onClick={exportMetrics}>Download CSV</button></div></section>
      </div>
    </div>
  </section>;
}
