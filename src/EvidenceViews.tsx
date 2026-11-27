import React,{useState,useMemo} from 'react';
import {ASSETS,BERTH_CASE,CAPEX,CASE_URL,CASE_VERSION,COSTS,DERIVED,DIESEL,DIGITAL,ELECTRIC,EQUIPMENT,EVIDENCE,FINANCIAL,HINTERLAND,INCIDENTS,ISSUES,MONTHLY_CASE,OPEN_QUESTIONS,PEER,PORT_FLOW,PROCESS,RECONCILIATIONS,REVENUE,RISK_REGISTER,SHORE,WORKFORCE,evidenceCSV,runEvidence,scenarioInputEvidence,priorityScore,shorePower,solarDisplacement,timeExposure,unitExposure,type Issue,type EvidenceKind,type EvidenceRecord} from './evidence';
import './evidence.css';
import type {Scenario,Run} from './model';

const nf=(n:number,d=1)=>new Intl.NumberFormat('en-US',{maximumFractionDigits:d}).format(n);
const fmt=(v:unknown):React.ReactNode=>v===null||v===undefined||v===''?'—':typeof v==='number'?nf(v,4):String(v);
const idr=(v:number|null)=>v===null?'Not estimated':(v<0?'−':v>0?'+':'')+'Rp '+nf(Math.abs(v),0);
function download(filename:string,body:string,type:string){
 const blob=new Blob([body],{type}); const url=URL.createObjectURL(blob), a=document.createElement('a'); a.href=url;a.download=filename; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function Badge({children,kind='observation'}:{children:React.ReactNode,kind?:string}){return <span className={'ev-badge ev-badge--'+kind}>{children}</span>}
function Section({title,note,children}:{title:string,note?:string,children:React.ReactNode}){return <section className="ev-section"><div className="ev-section-head"><h3>{title}</h3>{note&&<p>{note}</p>}</div>{children}</section>}
function Table({head,rows,caption}:{head:readonly string[],rows:readonly (readonly unknown[])[],caption?:string}){
 return <div className="ev-table-scroll" tabIndex={0} role="region" aria-label={caption??'Evidence data table'}><table className="ev-table"><thead><tr>{head.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i}>{r.map((v,j)=><td key={j}>{fmt(v)}</td>)}</tr>)}</tbody></table></div>
}
function BarShares({rows,unit}:{rows:readonly (readonly (string|number)[])[],unit:string}){
 return <div className="ev-shares">{rows.map((r,i)=><div className="ev-share" key={i}><div><strong>{r[0]}</strong><span>{nf(Number(r[1]),2)} {unit} · <b>{r[2]}%</b></span></div><div className="ev-share-track"><span style={{width:Number(r[2])+'%',background:['#167c79','#529994','#6799aa','#a5b8aa','#becbc3'][i%5]}}/></div></div>)}</div>
}
function KPI({label,value,detail}:{label:string,value:string,detail?:string}){return <div className="ev-kpi"><span>{label}</span><strong>{value}</strong>{detail&&<small>{detail}</small>}</div>}
function Facet({label,value}:{label:string,value:number}){return <div className="ev-facet"><span>{label}</span><span className="ev-pips" aria-hidden="true">{[1,2,3,4].map(n=><i className={n<=value?'on':''} key={n}/>)}</span><b>{value}/4</b></div>}
const domainList=['All domains',...new Set(ISSUES.map(i=>i.domain))];
function IssueDetail({issue,pinned,togglePin,onFocus}:{issue:Issue,pinned:boolean,togglePin:()=>void,onFocus?:(id:string)=>void}){
 return <div className="ev-issue-detail">
  <div className="ev-overline">{issue.id} / {issue.domain}</div>
  <div className="ev-detail-title"><h2>{issue.claim}</h2><button className="ev-button" onClick={togglePin} aria-pressed={pinned}>{pinned?'★ Pinned':'☆ Pin'}</button></div>
  <div className="ev-tag-row"><Badge>{issue.evidenceLevel} evidence</Badge><Badge kind="assumption">Diagnostic rating</Badge></div>
  <div className="ev-facets"><Facet label="Severity" value={issue.severity}/><Facet label="Evidence" value={issue.evidence}/><Facet label="Urgency" value={issue.urgency}/><Facet label="Control" value={issue.controllability}/></div>
  <h3>Measured / reported</h3><ul>{issue.observedMetrics.map(m=><li key={m}>{m}</li>)}</ul>
  <h3>Mechanism to investigate</h3><ul>{issue.mechanismHypotheses.map(m=><li key={m}>{m}</li>)}</ul>
  <h3>Competing explanations</h3><ul>{issue.competingHypotheses.map(m=><li key={m}>{m}</li>)}</ul>
  <div className="ev-callout"><b>Why attention matters</b><p>{issue.urgencyCriterion}</p></div>
  <dl className="ev-defs"><dt>Decision owner</dt><dd>{issue.decisionOwner}</dd><dt>Exposure unit</dt><dd>{issue.exposureUnit}</dd><dt>Financial boundary</dt><dd>{issue.financialMechanisms}</dd></dl>
  <h3>Data gaps</h3><ul>{issue.dataGaps.map(m=><li key={m}>{m}</li>)}</ul>
  <h3>Inspect related zone</h3><div className="ev-tag-row">{issue.mapRefs.map(id=><button className="ev-button ev-button--primary" key={id} onClick={()=>onFocus?.(id)}>{id} ↗</button>)}</div>
  <div className="ev-source">Case {issue.sources.join(' · ')} · <a href={CASE_URL} target="_blank" rel="noreferrer">Source ↗</a></div>
 </div>
}
export function IssuesView({onFocus}:{onFocus?:(id:string)=>void}){
 const [domain,setDomain]=useState('All domains'),[level,setLevel]=useState('All evidence'),[mode,setMode]=useState<'investigate'|'attention'>('investigate');
 const [selected,setSelected]=useState('I01'),[pins,setPins]=useState<string[]>(()=>{try{const p=JSON.parse(localStorage.getItem('ioe.issuePins.v1')??'[]');return Array.isArray(p)?p.filter((x:unknown)=>typeof x==='string'&&ISSUES.some(i=>i.id===x)):[]}catch{return []}});
 const [onlyPins,setOnlyPins]=useState(false),[weighting,setWeighting]=useState(false),[showGaps,setShowGaps]=useState(false);
 const [weights,setWeights]=useState({severity:1,evidence:1,urgency:1,controllability:1});
 const togglePin=(id:string)=>setPins(p=>{const next=p.includes(id)?p.filter(x=>x!==id):[...p,id];try{localStorage.setItem('ioe.issuePins.v1',JSON.stringify(next))}catch{}return next});
 const result=useMemo(()=>ISSUES.filter(i=>(domain==='All domains'||i.domain===domain)&&(level==='All evidence'||i.evidenceLevel===level)&&(!onlyPins||pins.includes(i.id))).sort((a,b)=>{
  if(weighting)return (priorityScore(b,weights)??-1)-(priorityScore(a,weights)??-1)||a.id.localeCompare(b.id);
  return mode==='attention'?(b.urgency-a.urgency||b.severity-a.severity||b.evidence-a.evidence||a.id.localeCompare(b.id)):(b.severity-a.severity||b.evidence-a.evidence||a.controllability-b.controllability||a.id.localeCompare(b.id));
 }),[domain,level,onlyPins,pins,mode,weighting,weights]);
 const issue=result.find(i=>i.id===selected)??result[0];
 return <section className="ev-page">
  <div className="ev-page-heading"><div><div className="ev-overline">DIAGNOSIS WORKBENCH · 02</div><h1>Issue register</h1><p>Trace observed pressures, competing mechanisms and unresolved evidence. Priorities are diagnostic, not investment recommendations.</p></div><div className="ev-count"><strong>{ISSUES.length}</strong><span>Concern families</span></div></div>
  <div className="ev-mode-row"><div className="ev-segment" aria-label="Priority mode"><button aria-pressed={mode==='investigate'} className={mode==='investigate'?'active':''} onClick={()=>setMode('investigate')}>Investigate first</button><button aria-pressed={mode==='attention'} className={mode==='attention'?'active':''} onClick={()=>setMode('attention')}>Operational attention</button></div><div className="ev-tag-row"><Badge kind="assumption">Authored facets, not audit ratings</Badge><button className="ev-button" onClick={()=>setShowGaps(!showGaps)} aria-expanded={showGaps}>{showGaps?'Hide':'Show'} open questions</button></div></div>
  <div className="ev-callout ev-compact"><b>{mode==='investigate'?'Sort: severity → evidence → lower operator control':'Sort: urgency → severity → evidence'}</b><span>{mode==='investigate'?'Focus on measured pressure and unresolved mechanism ownership.':'Safety and continuity remain relevant without monetization.'}</span></div>
  {showGaps&&<Section title="Unresolved measurement inventory" note="No cause attribution or conversion to failure probabilities is made."><ol className="ev-gaps">{OPEN_QUESTIONS.map(q=><li key={q}>{q}</li>)}</ol></Section>}
  <div className="ev-filter-row"><label>Domain<select aria-label="Domain" value={domain} onChange={e=>setDomain(e.target.value)}>{domainList.map(d=><option key={d}>{d}</option>)}</select></label><label>Evidence<select aria-label="Evidence level" value={level} onChange={e=>setLevel(e.target.value)}>{['All evidence','Quantitative','Qualitative','Context only'].map(d=><option key={d}>{d}</option>)}</select></label><label className="ev-check"><input type="checkbox" checked={onlyPins} onChange={e=>setOnlyPins(e.target.checked)}/> Pinned only ({pins.length})</label><label className="ev-check"><input type="checkbox" checked={weighting} onChange={e=>setWeighting(e.target.checked)}/> Weighted view (optional)</label><span className="ev-muted">{result.length} matching issues</span></div>
  {weighting&&<div className="ev-weight-panel"><p><b>Heuristic formula:</b> 25 × Σ(rating × weight) / Σweights. All ratings are authored diagnostic judgements (0–4); zero total weights → unavailable. Toggle back to raw facets for the alternate ordering.</p><div>{Object.entries(weights).map(([key,val])=><label key={key}>{key}<input type="number" value={val} min={0} max={10} onChange={e=>setWeights(w=>({...w,[key]:Math.max(0,Math.min(10,Number(e.target.value)||0))}))}/></label>)}</div></div>}
  <div className="ev-issue-layout"><div className="ev-issue-list">{result.map(i=><article key={i.id} className={'ev-issue-card '+(i.id===issue?.id?'selected':'')}><button className="ev-issue-main" onClick={()=>{setSelected(i.id);if(window.matchMedia("(max-width: 640px)").matches)requestAnimationFrame(()=>document.querySelector(".ev-issue-detail")?.scrollIntoView({block:"start"}))}} aria-pressed={i.id===issue?.id}><div><span className="ev-overline">{i.id} · {i.domain}</span><Badge kind={i.severity===4?'risk':i.severity===3?'warning':'observation'}>Severity {i.severity}/4</Badge></div><h3>{i.claim}</h3><p>{i.observedMetrics[0]}</p><div className="ev-card-footer">{i.evidenceLevel} · Control {i.controllability}/4 {weighting&&<strong>{priorityScore(i,weights)===null?'Score unavailable':nf(priorityScore(i,weights)!)} /100</strong>}</div></button><button className="ev-pin" title={pins.includes(i.id)?'Unpin':'Pin'} aria-label={(pins.includes(i.id)?'Unpin ':'Pin ')+i.claim} onClick={()=>togglePin(i.id)}>{pins.includes(i.id)?'★':'☆'}</button></article>)}{!result.length&&<p>No issues match these filters.</p>}</div>{issue&&<IssueDetail issue={issue} pinned={pins.includes(issue.id)} togglePin={()=>togglePin(issue.id)} onFocus={onFocus}/>}</div>
 </section>
}
type EvidenceTab='Observations'|'Derived & reconciliation'|'Scenario lenses'|'Source register';
const EXHIBITS=[
 ['Port operations','pp. 3–8','Physical terminal, process and equipment'],
 ['Digital & workforce','pp. 4, 8–9','System integration, readiness and staffing'],
 ['Safety & disruptions','pp. 9–10','Risk register and incident series'],
 ['Energy & emissions','pp. 11–12','Consumption, carbon factors, technical potential'],
 ['Hinterland & commercial','pp. 4–6, 13–15','Modal flow, annual financials and reference costs'],
 ['Peer benchmark','Appendix C','Provider-day 2025 call counts; other real ports']
];
function ObservationPanel(){
 const [section,setSection]=useState('Port operations');
 return <>
  <div className="ev-section-menu">{EXHIBITS.map(([name,pages])=><button key={name} className={section===name?'active':''} onClick={()=>setSection(name)}><strong>{name}</strong><small>{pages}</small></button>)}</div>
  {section==='Port operations'&&<>
  <div className="ev-kpi-row"><KPI label="QUAY" value="1,450 m" detail="5 berth zones · p. 3"/><KPI label="YARD CAPACITY" value="13,500 TEU" detail="42 ha · p. 3"/><KPI label="MONTHLY TOTAL" value="913 calls" detail="2025 · pp. 6–7"/></div>
  <Section title="Monthly case metrics" note="Case observations (waiting includes marine transit). YOR is a printed stock proxy, not measured occupancy."><Table head={['Month','Calls','TEU','BOR %','ATA→ATB h','TRT h','Dwell d','YOR proxy %','Truck min']} rows={MONTHLY_CASE.map(m=>[String(m.month).padStart(2,'0')+'/2025',m.calls,m.teu,m.bor_pct,m.waiting_h,m.trt_h,m.import_dwell_days,m.yor_pct,m.truck_minutes])}/></Section>
  <Section title="Berth geometry and designation" note="Nominal LWS depth is not a clearance claim. Source pp. 4 and 7."><Table head={['Berth','Length m','Depth m LWS','QC','Alt.','Use','Avg. BOR %','Max. BOR %']} rows={BERTH_CASE.map(b=>[b.berth,b.length_m,b.nominal_basin_depth_m_lws,b.quay_cranes,b.alternative_equipment,b.designated_use,b.avg_bor_pct,b.max_monthly_bor_pct])}/></Section>
  <Section title="Cargo handling equipment" note="p. 8 · Availability and monthly downtime may have different denominators."><Table head={['Equipment','Count','Age yr','Avail. %','Pool down h/mo','Maint. Rp m']} rows={EQUIPMENT}/></Section>
  <Section title="Case process map" note="p. 7 · Separate objects/clocks; these means must not be summed into a single observed visit."><Table head={['Stage','Responsible party','Avg. hours','Object']} rows={PROCESS}/></Section>
  <Section title="Annual flows" note="p. 6 · 917 annual-flow calls vs 913 monthly/financial calls; GT inconsistency means no trend inference."><Table head={['Year','Calls','GT m','TEU','Bulk t']} rows={PORT_FLOW}/></Section>
  </>}
  {section==='Digital & workforce'&&<>
  <div className="ev-kpi-row"><KPI label="OCR" value="2/10" detail="Entry lanes · p. 4"/><KPI label="YARD WI-FI" value="70%" detail="Coverage, not failure probability"/><KPI label="CEISA" value="Daily batch" detail="Data exchange cadence"/></div>
  <Section title="Handoff and decision ownership" note="System context only; no error probability or causal delay share inferred."><div className="ev-flow"><div><small>Authority</small><strong>Channel / pilotage</strong><p>Inaportnet / berth readiness</p></div><b>→</b><div><small>Operator</small><strong>Berth + yard TOS</strong><p>Separate planning modules</p></div><b>→</b><div><small>External release</small><strong>INSW / CEISA</strong><p>Customs + importer</p></div><b>→</b><div><small>Operator & carrier</small><strong>Gate / truck</strong><p>Manual and OCR checks</p></div></div></Section>
  <Section title="Function capability" note="p. 8"><Table head={['Function','Level','Case description']} rows={DIGITAL}/></Section>
  <Section title="Workforce readiness" note="pp. 8–9 · Digital score is not a measured readiness-event probability."><Table head={['Function','Employees','Turnover %','Training h/yr','Readiness /5']} rows={WORKFORCE}/></Section>
  </>}
  {section==='Safety & disruptions'&&<>
  <div className="ev-kpi-row"><KPI label="2025 LTI" value="8" detail="2024: 2 · no cause attribution"/><KPI label="HIGHEST HAZARD SCORE" value="16/25" detail="R01 and R02"/><KPI label="NEAR MISSES" value="171" detail="2025 · p. 9"/></div>
  <Section title="Complete case risk register" note="pp. 9–10 · Official risk register (not the Issues page's diagnostic facets). Score = likelihood × impact; not an injury probability."><Table head={['ID','Hazard','Area','Likelihood','Impact','Score']} rows={RISK_REGISTER.map(r=>[r.id,r.hazard,r.area,r.likelihood,r.impact,r.score])}/></Section>
  <Section title="Incident series" note="p. 9 · No actor/event injuries are generated by this twin."><Table head={['Year','Hours','Incidents','LTI','Fatal','Lost days','LTIFR','TRIR','Near misses']} rows={INCIDENTS}/></Section>
  <Section title="Controls, IMDG and disruption context" note="Case observations pp. 9–10."><Table head={['Metric','Value','Scope']} rows={EVIDENCE.filter(r=>(r.fieldId.startsWith('risk.')&&!r.fieldId.startsWith('risk.R'))||r.fieldId.startsWith('imdg.')||r.fieldId.startsWith('supply.')).map(r=>[r.label,r.value,r.unit])}/></Section>
  </>}
  {section==='Energy & emissions'&&<>
  <div className="ev-kpi-row"><KPI label="ELECTRICITY" value="18.475 GWh" detail="2025"/><KPI label="ALL DIESEL" value="Rp76.77bn" detail="All equipment classes"/><KPI label="GRID ALLOWANCE" value="5 MVA" detail="Planning reference · p. 12"/></div>
  <div className="ev-two-col"><Section title="Electricity by category" note="2025 · million kWh and share"><BarShares rows={ELECTRIC} unit="million kWh"/></Section><Section title="Diesel by category" note="2025 · million litres and share"><BarShares rows={DIESEL} unit="million L"/></Section></div>
  <Section title="Shore power technical reference" note="p. 12 · 917-call grouping, not the 913 financial population. Technical potential does not establish simultaneous load or feasible delivery."><Table head={['Class','Calls','Berth h','Hotel kW','kWh potential','MVA/vessel','Fuel t','CO₂e t']} rows={SHORE}/></Section>
  <Section title="Energy, grid and waste source values"><Table head={['Metric','Value','Unit']} rows={EVIDENCE.filter(r=>(r.fieldId.startsWith('energy.')||r.fieldId.startsWith('waste.'))).map(r=>[r.label,r.value,r.unit])}/></Section>
  </>}
  {section==='Hinterland & commercial'&&<>
  <div className="ev-kpi-row"><KPI label="CONSOLIDATED REVENUE" value="Rp2,890.9bn" detail="2025 operator · p. 4"/><KPI label="TRUCK MODAL SHARE" value="94%" detail="Case flow · p. 13"/><KPI label="UNUSED LAND" value="6.5 ha" detail="No assumed use permission"/></div>
  <HinterlandLens/>
  <Section title="Annual accounting series" note="2021–25 · Rp billion (except calls/TEU). Preserve printed figures and reconciliation instead of calculating future margins."><Table head={['Year','TEU','Calls','Revenue','Opex','EBITDA','Deprec.','Interest','Net profit','Capex']} rows={FINANCIAL}/></Section>
  <div className="ev-two-col"><Section title="Revenue components" note="2025 · p. 5"><Table head={['Component','Rp bn','Share %']} rows={REVENUE}/></Section><Section title="Operating cost structure" note="2025 · p. 5"><Table head={['Component','Rp bn','% revenue']} rows={COSTS}/></Section></div>
  <Section title="Land & asset context" note="p. 13 · No permission or benefit implied by unused capacity."><Table head={['Asset','Area/count','Utilization %']} rows={ASSETS}/></Section>
  <Section title="Investment reference costs (context only)" note="p. 15 · Cases' nominal rates, no investment recommendation, payback or NPV calculator."><Table head={['Component','Unit','USD low','USD high','Rp m low','Rp m high']} rows={CAPEX}/></Section>
  </>}
  {section==='Peer benchmark'&&<Section title="Optional real-port context" note="IMF PortWatch provider-day observations, 2025. These are not Samudra calls, categories, waits or historical model calibration."><Badge kind="peer">Peer benchmark</Badge><Table head={['Real port','Daily observations','Sum of daily calls']} rows={PEER.map(p=>[p.name,p.dailyObservations,p.calls])}/><div className="ev-callout">1,095 records · 365 dates per peer. <a href="https://portwatch.imf.org/" target="_blank" rel="noreferrer">IMF PortWatch ↗</a> · Embedded appendix C, no runtime download.</div></Section>}
 </>
}
function HinterlandLens(){
 const [mode,setMode]=useState('All');
 return <Section title="Hinterland flows" note="p. 13 · Mode selections show contextual OD rows only; shared-mode rows are not separate mode allocations.">
  <div className="ev-segment"><button aria-pressed={mode==='All'} className={mode==='All'?'active':''} onClick={()=>setMode('All')}>All</button>{['Truck','Rail','Barge'].map(m=><button aria-pressed={mode===m} className={mode===m?'active':''} key={m} onClick={()=>setMode(m)}>{m}</button>)}</div><div className="ev-mode-share"><span style={{flex:94}}>Truck 94%</span><span style={{flex:4}} title="Rail 4%"/><span style={{flex:2}} title="Barge 2%"/></div><p className="ev-muted">Truck 94% · Rail 4% · Barge 2% | 18 km/h peak road speed · 450 parking slots · single-track rail · 1 dry port</p><Table head={['OD','TEU share %','Dominant mode','km','Normal time h','IDR/TEU']} rows={HINTERLAND.filter(r=>mode==='All'||String(r[2]).includes(mode))}/>
 </Section>
}
function DerivedPanel(){
 return <>
 <div className="ev-kpi-row"><KPI label="H1 WEIGHTED WAIT" value={nf(Number(DERIVED.find(r=>r.fieldId==='derived.h1wait')?.value),2)+' h'} detail="Call-weighted · Jan–Jun"/><KPI label="H2 WEIGHTED WAIT" value={nf(Number(DERIVED.find(r=>r.fieldId==='derived.h2wait')?.value),2)+' h'} detail="Call-weighted · Jul–Dec"/><KPI label="SEPTEMBER ATB→ATD" value="32.0 h" detail="49.4 − 17.4; derived proxy"/></div>
 <Section title="Auditable derived calculations" note="No derived value replaces a printed observation."><div className="ev-calc-grid">{DERIVED.map(r=><article key={r.fieldId} className="ev-calc"><Badge kind="derived">Derived from case</Badge><h4>{r.label}</h4><strong>{fmt(r.value)} <small>{r.unit}</small></strong><p>{r.formulaOrMethod}</p>{r.note&&<small>{r.note}</small>}</article>)}</div></Section>
 <Section title="Reconciliation ledger" note="Preserve incompatible denominators, accounting and definitions."><div className="ev-reconcile-grid">{RECONCILIATIONS.map(r=><article key={r.title}><span className="ev-overline">{r.pages}</span><h4>{r.title}</h4><p>{r.text}</p></article>)}</div></Section>
 </>
}
function NumberField({label,value,onChange,placeholder='Enter value',min,max,step='any'}:{label:string,value:string,onChange:(v:string)=>void,placeholder?:string,min?:number,max?:number,step?:string}){
 return <label className="ev-numfield">{label}<input aria-label={label} type="number" value={value} onChange={e=>{const v=e.target.value;if(v===''||(Number.isFinite(Number(v))&&(min===undefined||Number(v)>=min)&&(max===undefined||Number(v)<=max)))onChange(v)}} placeholder={placeholder} min={min} max={max} step={step}/></label>
}
function nullable(v:string){const n=v.trim()===''?null:Number(v);return n===null||!Number.isFinite(n)?null:n}
function ScenarioLenses({scenario,run}:{scenario?:Scenario,run?:Run|null}){
 const [vh,setVH]=useState(''),[vr,setVR]=useState(''),[th,setTH]=useState(''),[tr,setTR]=useState(''),[qty,setQty]=useState(''),[tariff,setTariff]=useState(''),[contrib,setContrib]=useState('');
 const [mwh,setMwh]=useState('18823.755'),[grid,setGrid]=useState('0.87'),[solar,setSolar]=useState(''),[period,setPeriod]=useState('Selected modeled window');
 const ops=shorePower(nullable(mwh)??-1,nullable(grid)??-1), sol=solarDisplacement(12161800,nullable(solar)===null?-1:Number(solar)/100,18475232);
 const carrier=timeExposure(nullable(vh),nullable(vr)),truck=timeExposure(nullable(th),nullable(tr)),revenue=unitExposure(nullable(qty),nullable(tariff)),contribution=unitExposure(nullable(qty),nullable(contrib));
 const currentConfig = scenario?Object.entries(scenario):[];
 return <>
 <div className="ev-callout"><b>Scenario arithmetic, not a forecast.</b><p>Inputs below are explicit user assumptions. Delta means scenario − reference within one common period and boundary. A positive time cost is higher exposure. A positive billable quantity is higher assumed volume; no causal inference from wait.</p></div>
 <Section title="V2 operational boundaries" note="Reconstruction of simulated operations — not a surveyed port or recorded historical journey."><div className="ev-two-col"><div><Badge kind="assumption">Synthetic transport</Badge><h4>Each individual visit has a scenario identity</h4><p>Import pickups enter empty and leave loaded when successful. Export deliveries enter loaded and leave empty when accepted. The road paths, queue ordering, service durations and cargo assignments are synthetic and editable where exposed in the Scenario Lab.</p></div><div><Badge kind="simulated">Model accounting</Badge><h4>Travel, wait and cargo transfer are distinct</h4><p>Queue peaks are simultaneous modeled waiting vehicles; moving intervals are not queue time. Vessel throughput counts import discharges and export loads once, not the same container at each yard handoff. Unclosed visits and pending exports remain visible.</p></div></div></Section>
 <div className="ev-filter-row"><label>Period label<input value={period} onChange={e=>setPeriod(e.target.value)} maxLength={120}/></label><button className="ev-button" onClick={()=>download('ioe-2027-exposure.json',JSON.stringify({version:CASE_VERSION,period,kind:'Assumption',inputs:{vesselHours:nullable(vh),carrierCost:nullable(vr),truckHours:nullable(th),truckCost:nullable(tr),billableTEU:nullable(qty),netTariff:nullable(tariff),marginalContribution:nullable(contrib),deliveredMWh:nullable(mwh),gridFactor:nullable(grid),coincidentPct:nullable(solar)},outputs:{carrier,truck,revenue,contribution,ops,solarDisplacementKWh:sol},scenario:scenario??null},null,2),'application/json')}>Export assumptions & arithmetic ↓</button></div>
 <div className="ev-two-col">
  <Section title="Carrier time exposure" note="Shipping line / service user · nominal IDR for entered period, not terminal revenue."><Badge kind="assumption">User assumption</Badge><NumberField label="Difference in vessel-hours" value={vh} onChange={setVH}/><NumberField label="Carrier cost (IDR / vessel-hour)" value={vr} onChange={setVR} min={0}/><div className="ev-output"><span>Δ carrier cost</span><strong>{idr(carrier)}</strong><small>Δ vessel hours × rate</small></div></Section>
  <Section title="Truck time exposure" note="Carrier / driver / cargo owner · avoid overlapping visit clocks."><Badge kind="assumption">User assumption</Badge><NumberField label="Difference in distinct truck-hours" value={th} onChange={setTH}/><NumberField label="User cost (IDR / truck-hour)" value={tr} onChange={setTR} min={0}/><div className="ev-output"><span>Δ user cost</span><strong>{idr(truck)}</strong><small>Δ distinct hours × rate</small></div></Section>
  <Section title="Terminal billable revenue and contribution" note="Explicit incremental billable TEU only; enter a matched horizon and justify billing, retained demand and capacity independently."><Badge kind="assumption">User assumption</Badge><NumberField label="Difference in billable TEU (not modeled wait)" value={qty} onChange={setQty}/><NumberField label="Net realized tariff (IDR / TEU)" value={tariff} onChange={setTariff} min={0}/><NumberField label="Marginal contribution (IDR / TEU)" value={contrib} onChange={setContrib}/><div className="ev-output"><span>Terminal revenue</span><strong>{revenue===null?'Revenue impact not estimated':idr(revenue)}</strong><span>Terminal contribution</span><strong>{idr(contribution)}</strong><small>Revenue and contribution are separate, not additive.</small></div></Section>
  <Section title="Storage and safety boundaries" note="Case context only, not modeled credit."><KPI label="2025 STORAGE REVENUE" value="Rp485.2bn" detail="Operator · p. 5"/><p>Earlier pickup could reduce chargeable terminal storage, but free days and payer are unknown. Separate terminal storage from carrier demurrage. No realized storage effect calculated.</p><KPI label="ILLUSTRATIVE DIRECT LTI COST" value="Rp1.16bn" detail="8 × Rp145m · p. 9"/><p>Not observed realized losses or avoidable cost; no incident attribution or prediction.</p></Section>
  <Section title="Shore power carbon boundary" note="Assumed delivered energy at grid factor; no loss or simultaneous load model. Auxiliary factor fixed to case 0.688 kg CO₂e/kWh."><Badge kind="assumption">Scenario arithmetic</Badge><NumberField label="Delivered energy (MWh)" value={mwh} onChange={setMwh} min={0} max={18823.755}/><NumberField label="Grid factor (kg CO₂e / kWh)" value={grid} onChange={setGrid} min={0} max={2}/><div className="ev-output"><span>Local combustion change</span><strong>{ops?nf(ops.local,1)+' tCO₂e':'Unavailable'}</strong><span>Grid combustion change</span><strong>{ops?'+'+nf(ops.grid,1)+' tCO₂e':'Unavailable'}</strong><span>Net operational change (before losses)</span><strong className={ops&&ops.net>0?'ev-positive-risk':''}>{ops?(ops.net>0?'+':'')+nf(ops.net,1)+' tCO₂e':'Unavailable'}</strong><small>MWh × (grid − 0.688). Positive is higher emissions.</small></div></Section>
  <Section title="Solar coincidence boundary" note="2025 electricity: 18,475,232 kWh; annual technical generation: 12,161,800 kWh. 5 MVA is a separate load constraint."><Badge kind="assumption">User assumption</Badge><NumberField label="Assumed coincident usable generation (%)" value={solar} onChange={setSolar} min={0} max={100}/><div className="ev-output"><span>Bounded displacement</span><strong>{sol===null?'Not estimated':nf(sol,0)+' kWh/year'}</strong><small>min(technical generation × coincidence share, purchases). No hourly evidence or claim of actual savings.</small></div></Section>
 </div>
 <Section title="Current draft inputs (assumed)" note="Editable configuration may precede the last successful run; not printed case data.">
 {currentConfig.length?<Table head={['Input','Value']} rows={currentConfig.map(([key,v])=>[key,typeof v==='object'?JSON.stringify(v):v])}/>:<p>No active scenario configuration supplied.</p>}

 <p className="ev-muted">{run?'Last successful result: '+run.configHash+'. Individual truck flows, queue peaks and completed cargo movements are available in the Experiments and Port views.':'No active result supplied to the evidence view.'}</p>
 </Section>
 {run&&<Section title="Last computed run" note={`Simulated · ${run.configHash} · seed ${run.scenario.seed} · version ${run.modelVersion}`}><Table head={['Metric','Value','Unit','Scope / method']} rows={runEvidence(run).map(r=>[r.label,r.value,r.unit,r.formulaOrMethod])}/><h4 className="ev-assumption-heading">Model assumption register</h4><ol className="ev-gaps">{run.assumptions.map((a,i)=><li key={i}>{a}</li>)}</ol></Section>}
 <Section title="What remains unknown"><ol className="ev-gaps">{OPEN_QUESTIONS.map(q=><li key={q}>{q}</li>)}</ol>

 </Section>
 </>
}
function RegisterPanel({records}:{records:EvidenceRecord[]}){
 const [kind,setKind]=useState<EvidenceKind|'All'>('All'),[search,setSearch]=useState(''),[selected,setSelected]=useState<string>(''),[page,setPage]=useState(0);
 const filtered=records.filter(r=>(kind==='All'||r.kind===kind)&&(!search||[r.label,r.fieldId,r.scope,r.note,r.sourceId,r.period].some(s=>s.toLowerCase().includes(search.toLowerCase()))));
 const limits=35,paged=filtered.slice(page*limits,(page+1)*limits),rec=filtered.find(r=>r.fieldId===selected);
 return <>
 <Section title="Primary and peer sources"><div className="ev-register-source"><div><Badge>Case observation</Badge><h3>Case BCC IOE 2027</h3><p>18-page preliminary competition packet · fictional Java hub; embedded exhibits transcribed into the register. The runtime needs no remote fetch.</p><a href={CASE_URL} target="_blank" rel="noreferrer">Original case PDF reference ↗</a></div><div><Badge kind="peer">Peer benchmark</Badge><h3>IMF PortWatch</h3><p>2025 provider-day call count snapshot · 1,095 daily observations across three real ports, scoped as context only.</p><a href="https://portwatch.imf.org/" target="_blank" rel="noreferrer">Public data portal ↗</a></div></div></Section>
 <Section title="Machine-readable field register" note="Click a field for scope, unit, dependencies and evidence method.">
 <div className="ev-filter-row"><label>Evidence kind<select aria-label="Evidence kind" value={kind} onChange={e=>{setKind(e.target.value as EvidenceKind|'All');setPage(0);setSelected('')}}>{['All','Case observation','Derived from case','Peer benchmark','Assumption','Simulated','Unavailable'].map(k=><option key={k}>{k}</option>)}</select></label><label>Search fields<input aria-label="Search fields" type="search" value={search} onChange={e=>{setSearch(e.target.value);setPage(0);setSelected('')}} placeholder="e.g. RTG, September, energy"/></label><span className="ev-muted">{filtered.length} / {records.length} records</span></div>
 <div className="ev-register-grid"><div className="ev-table-scroll" role="region" aria-label="Evidence records" tabIndex={0}><table className="ev-table"><thead><tr><th>Field</th><th>Value</th><th>Kind</th><th>Page</th></tr></thead><tbody>{paged.map(r=><tr key={r.fieldId} className={selected===r.fieldId?'ev-selected-row':''}><td><button className="ev-field-link" onClick={()=>{setSelected(r.fieldId);if(window.matchMedia("(max-width: 900px)").matches)requestAnimationFrame(()=>document.querySelector(".ev-record-detail")?.scrollIntoView({block:"start"}))}}>{r.label}</button></td><td>{fmt(r.value)} {r.unit}</td><td><Badge kind={r.kind==='Derived from case'?'derived':r.kind==='Peer benchmark'?'peer':r.kind==='Assumption'?'assumption':r.kind==='Unavailable'?'warning':r.kind==='Simulated'?'simulated':'observation'}>{r.kind}</Badge></td><td>{r.exhibitPage??'—'}</td></tr>)}</tbody></table>{!paged.length&&<p className="ev-muted">No matching source fields. Simulated values are generated per run rather than case register entries.</p>}</div>{rec&&<aside className="ev-record-detail"><button className="ev-button" onClick={()=>setSelected('')}>Close ×</button><h3>{rec.label}</h3><strong>{fmt(rec.value)} {rec.unit}</strong><dl className="ev-defs">{Object.entries(rec).filter(([key])=>!['label','value','unit'].includes(key)).map(([key,v])=><React.Fragment key={key}><dt>{({sourceId:"Source ID",fieldId:"Field ID",kind:"Evidence kind",period:"Period",geography:"Geography",exhibitPage:"Exhibit page",scope:"Scope",formulaOrMethod:"Method",dependencies:"Dependencies",note:"Note",sourceUrl:"Source"} as Record<string,string>)[key]??key}</dt><dd>{Array.isArray(v)?v.join(', ')||'—':key==='sourceUrl'&&v?<a href={String(v)} target="_blank" rel="noreferrer">Open source ↗</a>:fmt(v)}</dd></React.Fragment>)}</dl></aside>}</div>
 <div className="ev-pagination"><button className="ev-button" disabled={page===0} onClick={()=>setPage(p=>p-1)}>← Previous</button><span>Page {page+1} of {Math.max(1,Math.ceil(filtered.length/limits))}</span><button className="ev-button" disabled={(page+1)*limits>=filtered.length} onClick={()=>setPage(p=>p+1)}>Next →</button></div>
 </Section>
 </>
}
export function EvidenceView({scenario,run}:{scenario?:Scenario;run?:Run|null}){
 const [tab,setTab]=useState<EvidenceTab>('Observations');
 const records=useMemo(()=>run?[...EVIDENCE,...scenarioInputEvidence(run.scenario,run.configHash),...runEvidence(run)]:EVIDENCE,[run]);
 return <section className="ev-page">
 <div className="ev-page-heading"><div><div className="ev-overline">DATA & ASSUMPTIONS · 04</div><h1>Evidence room</h1><p>Inspect what the case prints, what the model assumes, and what the evidence cannot establish.</p></div><div className="ev-tag-row"><button className="ev-button" onClick={()=>download('ioe-2027-evidence.csv',evidenceCSV(records),'text/csv;charset=utf-8')}>CSV ↓</button><button className="ev-button ev-button--primary" onClick={()=>download('ioe-2027-evidence.json',JSON.stringify({version:CASE_VERSION,generatedAt:new Date().toISOString(),register:records,reconciliations:RECONCILIATIONS,questions:OPEN_QUESTIONS,computedRun:run?{configHash:run.configHash,scenario:run.scenario,modelVersion:run.modelVersion,assumptions:run.assumptions}:null},null,2),'application/json')}>Export evidence ↓</button></div></div>
 <div className="ev-provenance"><Badge>Case observation</Badge><Badge kind="derived">Derived from case</Badge><Badge kind="peer">Peer benchmark</Badge><Badge kind="assumption">Assumption</Badge><Badge kind="simulated">Simulated</Badge><Badge kind="warning">Unavailable ≠ zero</Badge><span>Version {CASE_VERSION}</span></div>
 <div className="ev-tabs" aria-label="Evidence categories">{(['Observations','Derived & reconciliation','Scenario lenses','Source register'] as EvidenceTab[]).map(t=><button key={t} aria-pressed={tab===t} className={tab===t?'active':''} onClick={()=>setTab(t)}>{t}</button>)}</div>
 {tab==='Observations'?<ObservationPanel/>:tab==='Derived & reconciliation'?<DerivedPanel/>:tab==='Scenario lenses'?<ScenarioLenses scenario={scenario} run={run}/>:<RegisterPanel records={records}/>}
 <footer className="ev-source">Source: Case BCC IOE 2027 · Embedded exhibits and provider-day benchmark · All calculations local, no external transmission.</footer>
 </section>
}
