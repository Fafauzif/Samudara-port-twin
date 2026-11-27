import {useCallback,useEffect,useMemo,useRef,useState} from 'react'
import {create} from 'zustand'
import {DEFAULT,MONTHS,BERTHS,normalizeScenario,snapshotAt,berthReasons,traceFor} from './model'
import type {Scenario,Run,Snapshot} from './model'
import {buildPlan,parsePlan,readSaved,savePlan,downloadJSON} from './persistence'
import PortScene from './PortScene'
import Experiments from './Experiments'
import {IssuesView,EvidenceView} from './EvidenceViews'

const fmt=(n:number|null|undefined,d=1)=>n==null||!Number.isFinite(n)?'—':n.toLocaleString('en-US',{maximumFractionDigits:d,minimumFractionDigits:d})
const int=(n:number|null|undefined)=>fmt(n,0)
const dateFmt=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Jakarta',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',hour12:false})
const monthFmt=new Intl.DateTimeFormat('en',{month:'long',timeZone:'UTC'})
const dateAt=(t:number,month=9)=>dateFmt.format(Date.UTC(2025,month-1,1,-7)+t*1000)
const useStore=create<{time:number;selected:string|null;setTime:(t:number)=>void;select:(id:string|null)=>void}>(set=>({time:0,selected:null,setTime:time=>set({time}),select:selected=>set({selected})}))
type View='port'|'issues'|'experiments'|'evidence'
const views:{id:View;label:string;icon:string;sub:string}[]=[
 {id:'port',label:'Port',icon:'map',sub:'Operational replay'},{id:'issues',label:'Issues',icon:'alert',sub:'Investigation register'},{id:'experiments',label:'Experiments',icon:'sliders',sub:'Scenario lab'},{id:'evidence',label:'Evidence',icon:'book',sub:'Sources & methods'}]
function Icon({name,size=19}:{name:string;size?:number}){
 const paths:Record<string,React.ReactNode>={
 map:<><path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15M15 6v15"/></>,
 alert:<><circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 3h.01"/></>,
 sliders:<><path d="M4 7h16M4 12h16M4 17h16"/><circle cx="8" cy="7" r="2" fill="currentColor"/><circle cx="15" cy="12" r="2" fill="currentColor"/><circle cx="10" cy="17" r="2" fill="currentColor"/></>,
 book:<><path d="M4 5h14a2 2 0 0 1 2 2v13H6a2 2 0 0 1-2-2V5zM8 5v15M11 9h6m-6 4h6"/></>,
 anchor:<><circle cx="12" cy="4.5" r="2.5"/><path d="M12 7v13M5 11h14M3 15c0 5 5 6 9 6s9-1 9-6M3 15l3 2m15-2-3 2"/></>,
 play:<path d="M8 5l12 7-12 7z" fill="currentColor"/>,pause:<><path d="M8 5v14M16 5v14" strokeWidth="4"/></>,
 next:<><path d="M5 6l10 6-10 6z" fill="currentColor"/><path d="M18 5v14"/></>,
 prev:<><path d="M19 6L9 12l10 6z" fill="currentColor"/><path d="M6 5v14"/></>,
 download:<><path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/></>,
 upload:<><path d="M12 16V4m-5 5 5-5 5 5M4 17v4h16v-4"/></>,
 target:<><circle cx="12" cy="12" r="6"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/></>,
 close:<path d="M6 6l12 12M18 6 6 18"/>,chevron:<path d="M9 18l6-6-6-6"/>,save:<><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 4v6h8V4M8 20v-6h8v6"/></>,reset:<><path d="M5 10a8 8 0 1 1 1 8M5 10V4m0 6h6"/></> }
 return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]||paths.alert}</svg>
}
function getView():View {const h=location.hash.replace('#','');return views.some(x=>x.id===h)?h as View:'port'}
function badge(text:string,kind='model'){return <span className={'scope '+kind}>{text}</span>}
function App(){
 const saved=useRef(readSaved())
 const [view,setView]=useState<View>(getView)
 const [draft,setDraft]=useState<Scenario>(saved.current?.scenario||DEFAULT)
 const [run,setRun]=useState<Run|null>(null)
 const [reference,setReference]=useState<Run|null>(null)
 const [busy,setBusy]=useState(true)
 const [error,setError]=useState('')
 const [elapsed,setElapsed]=useState<number|null>(null)
 const [notice,setNotice]=useState('')
 const [undo,setUndo]=useState<Scenario|null>(null)
 const [importPreview,setImportPreview]=useState<ReturnType<typeof parsePlan>|null>(null)
 const [playing,setPlaying]=useState(false)
 const [tail,setTail]=useState(false)
 const [speed,setSpeed]=useState(120)
 const [sideOpen,setSideOpen]=useState(true)
 const [mobileSheet,setMobileSheet]=useState(false)
 const [focusId,setFocusId]=useState<string|null>(null)
 const [focusNonce,setFocusNonce]=useState(0)
 const [selectionTab,setSelectionTab]=useState<'details'|'events'>('details')
 const [booted,setBooted]=useState(false)
 const [help,setHelp]=useState(false)
 const fileRef=useRef<HTMLInputElement>(null)
 const worker=useRef<Worker|null>(null),serial=useRef(0)
 const desiredTime=useRef<number|null>(saved.current?.timeSec??null)
 const desiredSelection=useRef<string|null>(saved.current?.selectedId??null)
 const time=useStore(s=>s.time),selected=useStore(s=>s.selected),setTime=useStore(s=>s.setTime),select=useStore(s=>s.select)
 const workingDraft=useRef(draft);workingDraft.current=draft
 const activeRun=useRef(run);activeRun.current=run
 const initDone=useRef(false)
 const applyRun=useCallback((r:Run,ms:number)=>{
  setRun(r);setElapsed(ms);setBusy(false);setError('');setPlaying(false);setTail(!!desiredTime.current&&desiredTime.current>r.windowSec);
  const interesting=r.bookmarks?.find(b=>b.id==='overview')||r.bookmarks?.find(b=>b.subjectId)||r.bookmarks?.[0]
  setTime(Math.min(r.horizonSec,desiredTime.current??interesting?.timeSec??Math.min(r.windowSec,36*3600)))
  select(desiredSelection.current??interesting?.subjectId??null)
  desiredTime.current=null;desiredSelection.current=null
  setReference(old=>old??r);setBooted(true)
 },[select,setTime])
 const execute=useCallback((scenario:Scenario,asReference=false,then?:()=>void)=>{
  const id=++serial.current;worker.current?.terminate();worker.current=null;setBusy(true);setError('');setPlaying(false)
  let normalized:Scenario
  try{normalized=normalizeScenario(scenario)}catch(e){setBusy(false);setError(String(e));return}
  const accept=(r:Run,ms:number)=>{if(id!==serial.current)return;if(asReference){setReference(r);if(then){then();return}}applyRun(r,ms)}
  const fail=(message:string)=>{if(id!==serial.current)return;setBusy(false);setError(message);setBooted(true)}
  try{
   const w=new Worker(new URL('./worker.ts',import.meta.url),{type:'module'});worker.current=w
   w.onmessage=(e:MessageEvent<{id:number;run?:Run;elapsed?:number;error?:string}>)=>{
     if(id!==serial.current||e.data.id!==id)return;w.terminate();worker.current=null
     if(e.data.run)accept(e.data.run,e.data.elapsed??0);else fail(e.data.error??'Simulation failed.')
   }
   w.onerror=()=>{w.terminate();worker.current=null;fail('Simulation worker unavailable. Your scenario is retained; try Run again or reload.')}
   w.postMessage({id,scenario:normalized})
  }catch(e){fail('Cannot start local simulation worker: '+String(e))}
 },[applyRun])
 useEffect(()=>{if(initDone.current)return;initDone.current=true
   if(saved.current&&JSON.stringify(saved.current.scenario)!==JSON.stringify(DEFAULT)){execute(DEFAULT,true,()=>execute(saved.current!.scenario))}else execute(DEFAULT,true)
 },[execute])
 useEffect(()=>{const cb=()=>setView(getView());window.addEventListener('hashchange',cb);return()=>window.removeEventListener('hashchange',cb)},[])
 const navigate=(v:View)=>{setView(v);location.hash=v;setPlaying(false);window.scrollTo({top:0})}
 useEffect(()=>{if(!playing||!run)return;let last=performance.now();const id=window.setInterval(()=>{if(document.hidden){last=performance.now();return}
  const now=performance.now(),delta=Math.min(now-last,300);last=now;const limit=tail?run.horizonSec:run.windowSec;const next=Math.min(limit,useStore.getState().time+delta/1000*speed);setTime(Math.floor(next));if(next>=limit)setPlaying(false)
 },100);return()=>clearInterval(id)},[playing,speed,run,setTime,tail])
 useEffect(()=>{const pause=()=>{if(document.hidden)setPlaying(false)};document.addEventListener('visibilitychange',pause);return()=>document.removeEventListener('visibilitychange',pause)},[])
 useEffect(()=>{if(!notice)return;const t=setTimeout(()=>setNotice(''),4000);return()=>clearTimeout(t)},[notice])
 const snapshot=useMemo(()=>run?snapshotAt(run,time):null,[run,time])
 const caseMonth=MONTHS[(run?.scenario.month??draft.month)-1]??MONTHS[8]
 const dirty=run&&JSON.stringify(normalizeScenario(draft))!==JSON.stringify(run.scenario)
 const modelMetrics=run?.metrics
 const monthName=monthFmt.format(new Date(Date.UTC(2025,caseMonth.month-1,1)))
 function choose(id:string|null){select(id);setSideOpen(true);setMobileSheet(!!id);setSelectionTab('details')}
 function focus(id:string,t?:number){if(t!=null){setTime(t);if(run&&t>run.windowSec)setTail(true)};const selectedId=id==='gate'?'GATES':id==='yard'?'RTG':id==='whole-port'?null:id;choose(selectedId);setFocusId(id==='gate'?'GATES':id==='yard'?'Yard':id==='whole-port'?'Whole Port':id==='RTG'?'Yard':id==='PILOTS'?'Berths':id);setFocusNonce(n=>n+1);navigate('port')}
 function step(dir:number){if(!run)return;setPlaying(false);let next:number|undefined
   if(dir>0)next=run.ledger.find(e=>e.timeSec>time&&e.timeSec<=(tail?run.horizonSec:run.windowSec))?.timeSec
   else for(let i=run.ledger.length-1;i>=0;i--){if(run.ledger[i].timeSec<time){next=run.ledger[i].timeSec;break}}
   if(next!=null)setTime(next)
 }
 function save(){try{const p=buildPlan(draft,run,time,selected,dirty?'Unapplied scenario draft':'Local scenario',dirty?'Scenario inputs differ from the displayed run; replay will compute this draft.':'Computed run inputs and replay selection.');savePlan(p);setNotice('Scenario saved on this browser.')}catch(e){setNotice('Local storage unavailable. Export a JSON copy instead.')}}
 function exportPlan(){downloadJSON(buildPlan(draft,run,time,selected,dirty?'Unapplied scenario draft':'Local scenario',dirty?'Scenario inputs differ from the displayed run; replay will compute this draft.':'Computed run inputs and replay selection.'),'samudra-scenario.json');setNotice('Scenario exported.')}
 async function importFile(file?:File){if(!file)return;try{if(file.size>250000)throw Error('Scenario file exceeds 250 KB.');setImportPreview(parsePlan(await file.text()));setError('')}catch(e){setNotice('Import rejected: '+(e instanceof Error?e.message:String(e)))}finally{if(fileRef.current)fileRef.current.value=''}}
 const scenarioLabel=dirty?'Unapplied changes':run?.configHash?('Run '+run.configHash.slice(0,8)):'Initializing'
 const currentEvent=useMemo(()=>{if(!run)return null;let lo=0,hi=run.ledger.length;while(lo<hi){const m=(lo+hi)>>>1;if(run.ledger[m].timeSec<=time)lo=m+1;else hi=m}return run.ledger[lo-1]??null},[run,time])
 return <div className="app-shell">
  <header className="app-header"><button className="brand" onClick={()=>navigate('port')}><span className="brand-mark"><Icon name="anchor" size={25}/></span><span><strong>SAMUDRA<span className="brand-accent">/</span>NUSANTARA</strong><small>PORT INTELLIGENCE WORKBENCH</small></span></button>
   <nav className="desktop-nav" aria-label="Main navigation">{views.map(v=><button key={v.id} className={view===v.id?'active':''} onClick={()=>navigate(v.id)} aria-current={view===v.id?'page':undefined}><Icon name={v.icon}/>{v.label}</button>)}</nav>
   <div className="header-actions"><span className="local-badge"><i/>LOCAL SESSION</span><button className="icon-btn" title="Save scenario" aria-label="Save scenario" onClick={save}><Icon name="save"/></button><button className="icon-btn" title="Import scenario" aria-label="Import scenario" onClick={()=>fileRef.current?.click()}><Icon name="upload"/></button><button className="icon-btn" title="Export scenario" aria-label="Export scenario" onClick={exportPlan}><Icon name="download"/></button></div>
  </header>
  <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={e=>void importFile(e.target.files?.[0])}/>
  <main className={`main-content ${view==='port'?'port-main':'page-main'}`}>
   {error&&<div className="error-banner" role="alert"><strong>Run error:</strong> {error}<button onClick={()=>execute(draft)}>Retry</button><button onClick={()=>setError('')}>Dismiss</button></div>}
   {view==='port'&&<>
     <section className="port-title"><div><div className="eyebrow">IOE 2027 <span>/</span> DIGITAL TWIN <span>/</span> OPERATIONS</div><h1>Container terminal<span className="accent-dot">.</span></h1><p>{monthName} 2025 · fictional case · modeled replay <span className="meta-divider">|</span> WIB (UTC+7)</p></div><div className="title-actions"><span className={'run-chip '+(dirty?'changed':'')}><i/>{busy?'Computing…':scenarioLabel}</span><button className="outline-btn" onClick={()=>setHelp(!help)}>How to use</button><button className="primary-btn" onClick={()=>navigate('experiments')}><Icon name="sliders"/> Scenario lab</button></div></section>
     {help&&<div className="help-strip"><strong>Start with a bookmark.</strong> Select a ship or berth, inspect its model constraints, then change a scenario assumption and compare. The scene is schematic; case observations stay separate from modeled activity.<button onClick={()=>setHelp(false)} aria-label="Close guide"><Icon name="close"/></button></div>}
     <section className="kpi-strip" aria-label="Observed case and simulated run metrics">{[
      ['Vessel calls',int(caseMonth.calls),'calls',int(modelMetrics?.callsArrived),'arrived'],
      ['Berth occupancy',fmt(caseMonth.bor_pct),'%',fmt(modelMetrics?.borPct),'% modeled'],
      ['Arrival → berth',fmt(caseMonth.waiting_h),'h',fmt(modelMetrics?.meanWaitH),'h modeled'],
      ['Truck turn',int(caseMonth.truck_minutes),'min',fmt(modelMetrics?.meanTruckMin),'min modeled'],
      ['Monthly volume',int(caseMonth.teu),'TEU',int(modelMetrics?.throughputTeu),'TEU processed']
     ].map(([label,value,unit,model,modelUnit])=><article className="kpi" key={label}><div className="kpi-label">{label}<span>CASE OBS.</span></div><div className="kpi-val">{value}<small>{unit}</small></div><div className="kpi-modeled"><span className="model-dot"/><b>{model}</b> {modelUnit}</div></article>)}</section>
     <section className={'workbench '+(!sideOpen?'workbench-wide':'')}>
       <div className="scene-panel">
        {snapshot?<PortScene snapshot={snapshot} selectedId={selected} onSelect={choose} focusId={focusId} focusNonce={focusNonce}/>:<div className="loading-scene"><div className="loading-indicator"/><h2>{busy?'Building the modeled terminal…':'No run available'}</h2><p>Local deterministic vessel and yard/gate simulation.</p>{busy&&<button className="outline-btn" onClick={()=>{++serial.current;worker.current?.terminate();setBusy(false)}}>Cancel computation</button>}</div>}
        <div className="scene-status"><span><i className="status-live"/> {busy?'Computing next run':'MODELED SNAPSHOT'}</span><span>{snapshot?int(snapshot.queueCounters.vessels):'—'} vessels waiting</span><span>{snapshot?int(snapshot.queueCounters.trucks):'—'} trucks in queue/system</span><span>{snapshot?int(snapshot.throughput):'—'} TEU processed to time</span><button className={sideOpen?'mobile-inspector-trigger':''} onClick={()=>{setSideOpen(true);setMobileSheet(true)}}>Inspector <Icon name="chevron" size={12}/></button></div>
       </div>
       {sideOpen&&<aside className={'inspector '+(mobileSheet?'mobile-expanded':'')} aria-label="Entity inspector">
        <div className="panel-head"><div><div className="eyebrow">LIVE ANALYSIS</div><h2>Inspector</h2></div><button className="icon-btn" aria-label="Close inspector" title="Close inspector" onClick={()=>{setSideOpen(false);setMobileSheet(false)}}><Icon name="close"/></button></div>
        {snapshot&&run?<Inspector run={run} snapshot={snapshot} selected={selected} choose={choose} focus={()=>{if(selected){setFocusId(selected==='RTG'?'Yard':selected==='PILOTS'?'Berths':selected);setFocusNonce(n=>n+1)}}} tab={selectionTab} setTab={setSelectionTab} setTime={t=>{setTime(t);setPlaying(false);if(t>run.windowSec)setTail(true)}}/>:<p className="muted">Waiting for model output.</p>}
       </aside>}
     </section>
     <section className="timeline" aria-label="Replay timeline">
      <div className="timeline-top"><div className="time-block"><span className="eyebrow">REPLAY CLOCK · WIB</span><strong>{dateAt(time,caseMonth.month)}</strong><small>+{fmt(time/3600,2)} h from month start</small></div><div className="play-controls"><button className="icon-btn" title="Previous event" aria-label="Previous event" onClick={()=>step(-1)} disabled={!run}><Icon name="prev"/></button><button className="play-btn" title={playing?'Pause replay':'Play replay'} aria-label={playing?'Pause replay':'Play replay'} onClick={()=>setPlaying(v=>!v)} disabled={!run}><Icon name={playing?'pause':'play'} size={23}/></button><button className="icon-btn" title="Next event" aria-label="Next event" onClick={()=>step(1)} disabled={!run}><Icon name="next"/></button><select aria-label="Playback speed" value={speed} onChange={e=>setSpeed(+e.target.value)}><option value={60}>60×</option><option value={120}>120×</option><option value={600}>600×</option><option value={3600}>3600×</option></select><button className="icon-btn" title="Reset timeline" aria-label="Reset timeline" onClick={()=>{setTime(0);setPlaying(false)}}><Icon name="reset"/></button></div>
      <label className="bookmark-label">JUMP TO EVENT <select aria-label="Scenario bookmark" value="" onChange={e=>{const b=run?.bookmarks.find(v=>v.id===e.target.value);if(b){setTime(b.timeSec);setPlaying(false);if(b.subjectId)choose(b.subjectId)}}}><option value="">Scenario bookmarks</option>{run?.bookmarks.map(b=><option key={b.id} value={b.id}>{b.label}</option>)}</select></label></div>
      <input className="scrubber" type="range" min={0} max={(tail?run?.horizonSec:run?.windowSec)??2592000} value={time} step={1} aria-label="Simulation timeline scrubber" onChange={e=>{setPlaying(false);setTime(+e.target.value)}} style={{'--pct':(time/((tail?run?.horizonSec:run?.windowSec)||2592000)*100)+'%'} as React.CSSProperties}/>
      <div className="timeline-bottom"><span>01 {monthName.slice(0,3)}</span><span className="latest-event">{currentEvent? <><b>{currentEvent.kind.replace(/[-_]/g,' ')}</b> · {currentEvent.subjectId} · {currentEvent.detail}</>:'Start of window · empty-start assumption'}</span><span>{tail?'Tail end':'Month end'}</span></div><div className="timeline-options"><label><input type="checkbox" checked={tail} onChange={e=>{setTail(e.target.checked);if(!e.target.checked&&run&&time>run.windowSec)setTime(run.windowSec)}}/> Include bounded +14-day continuation</label>{tail&&time> (run?.windowSec??0)&&<span>Outside accounting window · modeled continuation</span>}</div>
     </section>
     <footer className="port-footer"><span>Model: {run?.modelVersion??'—'} · Case revision: {run?.caseVersion??'2025'} · {run?int(run.ledger.length):'—'} events · {elapsed===null?'—':elapsed+' ms compute'}</span><span>Calendar BOR/TEU; completed-arrival means may include tail · Case ≠ model · local computation</span></footer>
   </>}
   {view==='issues'&&<IssuesView onFocus={id=>focus(id)}/>}
   {view==='experiments'&&<Experiments draft={draft} setDraft={s=>{setUndo(workingDraft.current);setDraft(s)}} run={run} reference={reference} onRun={()=>execute(draft)} onCancel={()=>{++serial.current;worker.current?.terminate();worker.current=null;setBusy(false);setNotice('Run cancelled; last completed result retained.')}} busy={busy} onReset={()=>{setUndo(draft);setDraft({...DEFAULT});setNotice('Reference settings restored. Run to apply.')}} onUndo={()=>{if(undo){setDraft(undo);setUndo(draft)}}} onFocus={(id,t)=>focus(id,t)} onSave={save}/>}
   {view==='evidence'&&<EvidenceView scenario={draft} run={run}/>}
  </main>
  <nav className="mobile-nav" aria-label="Mobile navigation">{views.map(v=><button key={v.id} onClick={()=>navigate(v.id)} className={view===v.id?'active':''} aria-current={view===v.id?'page':undefined}><Icon name={v.icon}/><span>{v.label}</span></button>)}</nav>
  {notice&&<div className="toast" role="status">{notice}<button onClick={()=>setNotice('')} aria-label="Dismiss message"><Icon name="close" size={16}/></button></div>}
  {importPreview&&<div className="modal-overlay" onClick={()=>setImportPreview(null)}><section className="modal" role="dialog" aria-modal="true" aria-label="Preview scenario import" onClick={e=>e.stopPropagation()}><div className="eyebrow">LOCAL SCENARIO IMPORT</div><h2>{importPreview.name}</h2><p>Validated schema · {importPreview.timezone}. Applying replaces draft settings, not case observations.</p><dl><dt>Month</dt><dd>{importPreview.scenario.month}/2025</dd><dt>Calls</dt><dd>{importPreview.scenario.calls}</dd><dt>Seed</dt><dd>{importPreview.scenario.seed}</dd><dt>Workload</dt><dd>{int(importPreview.scenario.teu)} TEU</dd></dl><div className="modal-actions"><button className="outline-btn" onClick={()=>setImportPreview(null)}>Cancel</button><button className="primary-btn" onClick={()=>{setUndo(draft);setDraft(importPreview.scenario);desiredTime.current=importPreview.timeSec;desiredSelection.current=importPreview.selectedId;execute(importPreview.scenario);setImportPreview(null);navigate('port')}}>Apply and run</button></div></section></div>}
 </div>
}
function Inspector({run,snapshot,selected,choose,focus,tab,setTab,setTime}:{run:Run;snapshot:Snapshot;selected:string|null;choose:(id:string|null)=>void;focus:()=>void;tab:'details'|'events';setTab:(t:'details'|'events')=>void;setTime:(n:number)=>void}){
 const vessel=snapshot.vessels.find(v=>v.id===selected)||run.vessels.find(v=>v.id===selected)
 const truck=snapshot.trucks.find(t=>t.id===selected)||run.trucks.find(t=>t.id===selected)
 const berth=BERTHS.find(b=>b.id===selected)
 const bs=snapshot.berths.find(b=>b.id===selected)
 const block=snapshot.yardBlocks.find(b=>b.id===selected)
 const crane=snapshot.cranes.find(c=>c.id===selected)
 const selectedEvents=useMemo(()=>selected?traceFor(run,selected):null,[run,selected])
 const events=selectedEvents??run.ledger.filter(e=>e.timeSec<=snapshot.timeSec).slice(-12)
 let cutLo=0,cutHi=events.length;while(cutLo<cutHi){const m=(cutLo+cutHi)>>>1;if(events[m].timeSec<=snapshot.timeSec)cutLo=m+1;else cutHi=m};const current=events[cutLo-1]
 const selectedV=snapshot.vessels.find(v=>v.id===selected)
 const selectedT=snapshot.trucks.find(v=>v.id===selected)
 const [tracePage,setTracePage]=useState(0)
 useEffect(()=>setTracePage(0),[selected])
 return <div className="inspector-body"><div className="entity-pick"><label>SELECT AN ENTITY<select aria-label="Select entity" value={selected||''} onChange={e=>choose(e.target.value||null)}><option value="">Terminal overview</option><optgroup label="Active vessel calls">{snapshot.vessels.map(v=><option value={v.id} key={v.id}>{v.id} · {v.status}</option>)}</optgroup><optgroup label="Berths">{BERTHS.map(b=><option value={b.id} key={b.id}>{b.id} · {b.use}</option>)}</optgroup><optgroup label="Yard blocks">{snapshot.yardBlocks.map(b=><option value={b.id} key={b.id}>{b.id}</option>)}</optgroup><optgroup label="Active modeled truck groups">{snapshot.trucks.slice(0,80).map(t=><option value={t.id} key={t.id}>{t.id} · {t.status}</option>)}</optgroup><optgroup label="Resources">{['GATES','PILOTS','RTG','PARKING'].map(id=><option key={id}>{id}</option>)}</optgroup>{selected&&!snapshot.vessels.some(v=>v.id===selected)&&!snapshot.trucks.some(t=>t.id===selected)&&!BERTHS.some(b=>b.id===selected)&&!snapshot.yardBlocks.some(b=>b.id===selected)&&!['GATES','PILOTS','RTG','PARKING'].includes(selected)&&<option value={selected}>{selected}</option>}</select></label>{selected&&<button className="focus-button" onClick={focus}><Icon name="target" size={16}/> Focus in scene</button>}</div>
 <div className="inspector-tabs"><button className={tab==='details'?'active':''} onClick={()=>setTab('details')}>Overview</button><button className={tab==='events'?'active':''} onClick={()=>setTab('events')}>Event trace <small>{events.length}</small></button></div>
 {tab==='events'?<div className="event-list">{events.length===0?<p className="muted">No matching events for this resource.</p>:events.slice(tracePage*120,(tracePage+1)*120).map(e=><button key={e.id} onClick={()=>setTime(e.timeSec)} className={e.timeSec<=snapshot.timeSec?'past':'future'}><span className="event-marker"/><div><small>{dateAt(e.timeSec,run.scenario.month)} · {e.resourceId??e.subjectId}</small><strong>{e.kind.replace(/[-_]/g,' ')}</strong><p>{e.detail}</p></div></button>)}{events.length>120&&<div className="trace-pages"><button onClick={()=>setTracePage(n=>Math.max(0,n-1))} disabled={tracePage===0}>Previous</button><span>{tracePage+1} / {Math.ceil(events.length/120)}</span><button onClick={()=>setTracePage(n=>Math.min(Math.ceil(events.length/120)-1,n+1))} disabled={(tracePage+1)*120>=events.length}>Next</button></div>}</div>:<>
 {vessel?<><div className="entity-title">{badge('SIMULATED CALL')}<h3>{vessel.name??vessel.id}</h3><span className="entity-status">{selectedV?.status??(vessel.atd!=null&&vessel.atd<=snapshot.timeSec?'Departed':'Outside current snapshot')}</span></div><h4>Binding conditions at replay time</h4>{selectedV?.reasons?.length?<div className="warning-box">{selectedV.reasons.map(r=><p key={r}>{r}</p>)}</div>:<p className="muted">No recorded active wait reason at this cut.</p>}<dl className="facts"><dt>Vessel ID / class</dt><dd>{vessel.id} / {vessel.kind}</dd><dt>Length / draft</dt><dd>{vessel.length} m / {fmt(vessel.draft)} m</dd><dt>Assigned workload</dt><dd>{int(vessel.teu)} TEU</dd><dt>ATA</dt><dd>{dateAt(vessel.ata,run.scenario.month)}</dd><dt>Berth</dt><dd>{selectedV?.berth??(vessel.atb!==null&&vessel.atb<=snapshot.timeSec?vessel.berth:'Unassigned at cut')??'Unassigned'}</dd><dt>ATB</dt><dd>{vessel.atb==null||vessel.atb>snapshot.timeSec?'Pending at cut':dateAt(vessel.atb,run.scenario.month)}</dd><dt>ATD</dt><dd>{vessel.atd==null||vessel.atd>snapshot.timeSec?'Pending at cut':dateAt(vessel.atd,run.scenario.month)}</dd></dl><h4>Berth compatibility · physical / operational</h4><div className="berth-mini">{BERTHS.map(b=>{const reasons=berthReasons(vessel,b);return <button key={b.id} onClick={()=>choose(b.id)}><b>{b.id}</b><span>{b.length}m · {b.depth}m LWS</span><small>{reasons.length?reasons.join('; '):'Eligible by physical/designation assumptions'}</small></button>})}</div><p className="fineprint">Dimensions and clearance are scenario assumptions; berth lengths and nominal depths are case observations. Engine trace controls actual assignment.</p></>:
 berth?<><div className="entity-title">{badge('CASE + MODEL','derived')}<h3>{berth.id} · {berth.use}</h3><span className="entity-status">{bs?.status??'Unavailable'}</span></div><dl className="facts"><dt>Quay length</dt><dd>{berth.length} m</dd><dt>Nominal depth LWS</dt><dd>{berth.depth} m</dd><dt>Quay cranes</dt><dd>{berth.cranes||'MHC pool'}</dd><dt>Average case BOR</dt><dd>{fmt(berth.avgBor)}%</dd><dt>Max monthly case BOR</dt><dd>{fmt(berth.maxBor)}%</dd><dt>Occupant</dt><dd>{bs?.vesselId??'None'}</dd></dl>{bs?.vesselId&&<button className="outline-btn full" onClick={()=>choose(bs.vesselId!)}>Inspect vessel <Icon name="chevron"/></button>}<div className="warning-box"><strong>Idle ≠ eligible</strong><p>A free berth can be incompatible with a vessel's dimensions, service designation or nautical readiness. Select a waiting call for reasons.</p></div></>:
 truck?<><div className="entity-title">{badge('SIMULATED TRUCK GROUP')}<h3>{truck.id}</h3><span className="entity-status">{snapshot.trucks.find(t=>t.id===truck.id)?.status??'Outside current cut'}</span></div><dl className="facts"><dt>Linked vessel</dt><dd>{truck.vesselId}</dd><dt>Yard block</dt><dd>{truck.blockId}</dd><dt>Represented visits</dt><dd>{truck.count}</dd><dt>Linked volume</dt><dd>{truck.teu} TEU</dd><dt>Arrival</dt><dd>{dateAt(truck.arrival,run.scenario.month)}</dd><dt>Exit</dt><dd>{truck.exit==null||truck.exit>snapshot.timeSec?'Open at cut':dateAt(truck.exit,run.scenario.month)}</dd></dl>{selectedT?.reasons?.length?<div className="warning-box"><strong>Binding conditions at replay time</strong>{selectedT.reasons.map(r=><p key={r}>{r}</p>)}</div>:null}<button className="outline-btn full" onClick={()=>choose(truck.vesselId)}>Follow linked vessel</button><p className="fineprint">Groups share a bounded representative clock. The case supplies no observed truck-count trace.</p></>:
 block?<><div className="entity-title">{badge('SIMULATED STOCK')}<h3>{block.id} · Yard block</h3></div><dl className="facts"><dt>Available modeled slots</dt><dd>{int(block.capacity)} TEU</dd><dt>Stock at current cut</dt><dd>{int(block.stock)} TEU</dd><dt>Occupancy</dt><dd>{block.capacity?fmt(block.stock/block.capacity*100)+'%':'Unavailable'}</dd></dl><div className="bar-track"><span style={{width:Math.min(100,block.capacity?block.stock/block.capacity*100:0)+'%'}}/></div><p className="fineprint">Block capacity is apportioned from 13,500 case TEU slots using model assumptions.</p></>:
 crane?<><div className="entity-title">{badge('MODELED RESOURCE')}<h3>{crane.id}</h3><span className="entity-status">{crane.status}</span></div><p>Quay assignment: {crane.berthId}</p></>:
 <><div className="entity-title">{badge('SIMULATED SNAPSHOT')}<h3>{selected||'Terminal overview'}</h3><p>Select a call, berth, truck or yard block to inspect its linked events.</p></div><div className="live-grid"><div><small>Vessel queue</small><strong>{snapshot.queueCounters.vessels}</strong></div><div><small>Truck queue / system</small><strong>{snapshot.queueCounters.trucks}</strong></div><div><small>Yard stock (TEU)</small><strong>{int(snapshot.yardBlocks.reduce((s,b)=>s+b.stock,0))}</strong></div><div><small>Pilots busy</small><strong>{snapshot.marineResources.pilotsBusy}/{run.scenario.pilots}</strong></div></div>{selected==='GATES'&&<><h4>Gate lane utilization · current cut</h4><dl className="facts"><dt>Entry lanes</dt><dd>{snapshot.gateResources.entryBusy}/{snapshot.gateResources.entryAvailable}</dd><dt>Exit lanes</dt><dd>{snapshot.gateResources.exitBusy}/{snapshot.gateResources.exitAvailable}</dd><dt>OCR entry lanes busy</dt><dd>{snapshot.gateResources.ocrBusy}/{run.scenario.ocrLanes}</dd></dl></>}{selected==='RTG'&&<><h4>Shared equipment leases</h4><dl className="facts"><dt>RTGs busy</dt><dd>{snapshot.yardResources.rtgsBusy}/{snapshot.yardResources.rtgsAvailable}</dd><dt>Head trucks busy</dt><dd>{snapshot.yardResources.headTrucksBusy}/{snapshot.yardResources.headTrucksAvailable}</dd></dl><p className="fineprint">Reception and retrieval compete for the same modeled RTGs.</p></>}{selected==='PILOTS'&&<><h4>Marine resources · assumptions</h4><dl className="facts"><dt>Pilots busy</dt><dd>{snapshot.marineResources.pilotsBusy}/{run.scenario.pilots}</dd><dt>Tugs busy</dt><dd>{snapshot.marineResources.tugsBusy}/{run.scenario.tugs}</dd></dl>{snapshot.activeRestrictions.map(r=><div className="warning-box" key={r}>{r}</div>)}</>}{selected==='PARKING'&&<><h4>Staging · represented visits</h4><dl className="facts"><dt>External approach</dt><dd>{snapshot.queueCounters.approach}</dd><dt>Staging occupancy</dt><dd>{snapshot.queueCounters.staging}/450</dd></dl></>}<h4>Waiting calls</h4><div className="entity-list">{snapshot.vessels.filter(v=>v.reasons?.length).slice(0,12).map(v=><button key={v.id} onClick={()=>choose(v.id)}><span className="warning-dot"/><div><b>{v.name??v.id}</b><small>{v.reasons[0]}</small></div><Icon name="chevron" size={16}/></button>)}{!snapshot.vessels.some(v=>v.reasons?.length)&&<span className="muted">No active recorded waits at this cut. Use a bookmark or scrub.</span>}</div><h4>Truck process counters</h4><dl className="facts"><dt>External approach</dt><dd>{snapshot.queueCounters.approach}</dd><dt>Staging waiting</dt><dd>{snapshot.queueCounters.stagingWait}</dd><dt>Inbound processing</dt><dd>{snapshot.queueCounters.gateInBusy}</dd><dt>Yard waiting</dt><dd>{snapshot.queueCounters.yardWait}</dd><dt>Retrieval processing</dt><dd>{snapshot.queueCounters.retrievalBusy}</dd><dt>Outbound waiting</dt><dd>{snapshot.queueCounters.gateOutWait}</dd><dt>Outbound processing</dt><dd>{snapshot.queueCounters.gateOutBusy}</dd></dl></>}
 {current&&<div className="trace-callout"><small>LAST EVENT AT THIS CUT</small><strong>{current.kind.replace(/[-_]/g,' ')}</strong><p>{current.detail}</p><button onClick={()=>setTab('events')}>Open event trace →</button></div>}
 </>}
 </div>
}
export default App
