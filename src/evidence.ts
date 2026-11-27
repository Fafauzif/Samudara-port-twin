// Scoped evidence from the embedded IOE 2027 case. No network access or runtime references.
export const CASE_VERSION = 'ioe-2027.case.v1';
export const CASE_URL = 'https://chatgpt.com/library?file_id=libfile_fde3_f-c987f8eeb88881919253431759ea7380_68348f4b136c8191b7bdb58aa1b186df&account_id=personal';
export type EvidenceKind = 'Case observation'|'Derived from case'|'Peer benchmark'|'Assumption'|'Simulated'|'Unavailable';
export interface EvidenceRecord {
  sourceId:string; fieldId:string; kind:EvidenceKind; period:string; geography:string;
  exhibitPage:number|null; scope:string; unit:string; formulaOrMethod:string; dependencies:string[]; note:string; sourceUrl:string;
  label:string; value:string|number|null;
}
export const MONTHLY_CASE = [
 [1,72,154963,55.2,6.9,39.0,2.79,51.7,51],
 [2,57,136183,59.4,4.9,38.9,2.75,49.5,59],
 [3,71,155875,62.2,8.0,40.7,3.01,56.1,61],
 [4,76,159558,66.1,9.1,40.4,2.98,58.7,64],
 [5,62,132376,54.2,4.1,36.2,3.05,48.2,52],
 [6,65,150459,61.2,9.0,42.6,3.11,57.8,63],
 [7,79,181130,67.5,10.1,42.8,3.59,77.7,63],
 [8,86,183581,72.4,10.3,41.9,2.87,62.9,73],
 [9,95,207085,85.4,17.4,49.4,2.62,67.0,79],
 [10,86,182955,78.7,12.6,45.9,3.02,66.0,75],
 [11,84,195077,75.4,15.7,48.5,2.89,69.6,68],
 [12,80,182604,70.9,10.7,44.3,2.89,63.0,68],
].map(([month,calls,teu,bor_pct,waiting_h,trt_h,import_dwell_days,yor_pct,truck_minutes])=>({month,calls,teu,bor_pct,waiting_h,trt_h,import_dwell_days,yor_pct,truck_minutes}));
export const BERTH_CASE = [
 {berth:'B1',length_m:350,nominal_basin_depth_m_lws:14,quay_cranes:3,alternative_equipment:'',designated_use:'Ocean-going/Feeder',avg_bor_pct:63.1,max_monthly_bor_pct:80.5},
 {berth:'B2',length_m:350,nominal_basin_depth_m_lws:14,quay_cranes:3,alternative_equipment:'',designated_use:'Ocean-going/Feeder',avg_bor_pct:61.6,max_monthly_bor_pct:82.7},
 {berth:'B3',length_m:300,nominal_basin_depth_m_lws:13,quay_cranes:2,alternative_equipment:'',designated_use:'Feeder/Domestic',avg_bor_pct:73,max_monthly_bor_pct:91.6},
 {berth:'B4',length_m:250,nominal_basin_depth_m_lws:13,quay_cranes:0,alternative_equipment:'MHC',designated_use:'Feeder/Domestic',avg_bor_pct:74.3,max_monthly_bor_pct:90.3},
 {berth:'B5',length_m:200,nominal_basin_depth_m_lws:10,quay_cranes:0,alternative_equipment:'MHC',designated_use:'Domestic',avg_bor_pct:67.8,max_monthly_bor_pct:91.6},
];
export const FINANCIAL = [
 [2021,1780000,880,2552.3,1354.1,1198.2,310,95,618.7,260],
 [2022,1890000,905,2707.2,1439.7,1267.6,322,90,667.3,420],
 [2023,1960000,925,2806.2,1493.1,1313.1,335,84,697.4,380],
 [2024,1990000,930,2848.3,1516.5,1331.8,350,78,705,300],
 [2025,2021846,913,2890.9,1537.4,1353.4,368,72,712.5,340],
];
export const REVENUE = [['Handling',2122.9,73.4],['Storage',485.2,16.8],['Vessel services',80.3,2.8],['Other',202.4,7],['Printed total',2809.9,100]] as const;
export const COSTS = [['Labor',448.1,15.5],['Maintenance',329.6,11.4],['Energy',103.6,3.6],['Concession/lease',433.6,15],['General',222.6,7.7]] as const;
export const EQUIPMENT = [
 ['Quay crane',8,12.4,94.5,38,4200],['Mobile harbour crane',4,9,91,62,1900],['RTG',24,10.9,99.3,125.7,8084],
 ['Reach stacker',6,7.5,90.2,48,1500],['Internal head truck',36,6.2,89.5,55,6200]
];
export const WORKFORCE=[
 ['Heavy equipment operators',380,14,9,2.6],['Planners & controllers',85,6,18,3.2],['Gate & document',140,11,14,2.1],
 ['Maintenance',120,8,22,2.4],['OHS & security',95,9,16,2.8],['Management & administration',110,7,20,3.4],['IT',28,5,40,4.2],
];
export const INCIDENTS = [
 [2021,2850000,13,5,0,63,1.75,0.70,95],[2022,2950000,15,7,0,77,2.37,0.61,118],[2023,3050000,16,6,0,69,1.97,0.46,134],[2024,3120000,14,2,0,70,0.64,0.38,162],[2025,3200000,17,8,0,75,2.50,0.63,171]
];
export const RISK_REGISTER = [
 {id:'R01',hazard:'Equipment collision in the yard (mixed traffic)',area:'Yard',likelihood:4,impact:4,score:16},
 {id:'R02',hazard:'Night-shift operator fatigue',area:'All areas',likelihood:4,impact:4,score:16},
 {id:'R03',hazard:'Struck by/caught in during lashing',area:'Quay',likelihood:3,impact:4,score:12},
 {id:'R04',hazard:'Reefer/genset fire',area:'Yard',likelihood:2,impact:5,score:10},
 {id:'R05',hazard:'Leakage of B3 goods (class 3/8)',area:'B3 Yard',likelihood:2,impact:5,score:10},
 {id:'R06',hazard:'Working at height (QC)',area:'Quay',likelihood:3,impact:4,score:12},
 {id:'R07',hazard:'TOS disruption',area:'IT',likelihood:3,impact:4,score:12},
 {id:'R08',hazard:'Tidal flooding of access',area:'Access',likelihood:3,impact:4,score:12},
 {id:'R09',hazard:'Truck queues on the access road',area:'Access',likelihood:4,impact:3,score:12},
 {id:'R10',hazard:'Truck/TKBM strike',area:'All areas',likelihood:2,impact:4,score:8},
 {id:'R11',hazard:'Cyberattack',area:'IT',likelihood:2,impact:5,score:10},
 {id:'R12',hazard:'Failure of old RTGs (more than 12 years)',area:'Yard',likelihood:4,impact:3,score:12},
];
export const ELECTRIC = [['Quay cranes',6.61,35.8],['Electric RTG',4.20,22.7],['Reefer',4.45,24.1],['Lighting & buildings',2.22,12],['Others',1,5.4]];
export const DIESEL = [['Diesel RTG',1.11,19.5],['Reach stackers & forklifts',2.65,46.7],['Internal head trucks',1.05,18.5],['Gensets',0.5,8.8],['Others',0.37,6.5]];
export const SHORE = [
 ['Ocean-going',133,5106.9,1400,7149660,1.65,1537.2,4919],
 ['International feeder',351,9071.7,550,4989435,0.65,1072.7,3432.7],
 ['Domestic',433,14854.8,450,6684660,0.53,1437.2,4599]
];
export const HINTERLAND = [
 ['Jabodetabek',52,'Truck',28,1.6,650000],['Bekasi–Karawang–Cikarang',31,'Truck/Rail',55,2.6,900000],
 ['Greater Bandung',7,'Truck/Rail',160,4.5,1850000],['Central Java',6,'Truck/Barge',450,11,4200000],['Others',4,'Truck',300,8,3300000]
];
export const ASSETS = [['Unused land','6.5 ha',0],['CFS warehouse','4 ha',55],['Domestic quay B5 (off-peak)','1 berth',51],['Truck parking land','3 ha',70],['Leased office','0.8 ha',65]];
export const DIGITAL = [
 ['Vessel planning','Semi','Spreadsheet and TOS'],['Berth scheduling','Manual','Daily meetings and spreadsheet'],['Yard planning','Semi','TOS, manual override'],['Gate','Semi','OCR on 2 of 10 lanes'],
 ['Documents','Manual','About 60% printed'],['Payment','Automated','Virtual account'],['Equipment maintenance','Manual','Schedule-based'],['KPI reporting','Semi','TOS export to spreadsheet']
];
export const PROCESS = [
 ['Pre-arrival','Agent/Shipping line',24,'Vessel'],['Berth planning','Operator',8,'Vessel'],['ATA to ATB','OP/KSOP, Pilot, Operator',10.4,'Vessel'],
 ['Loading & unloading at berth','Operator, PBM',30,'Vessel'],['Unberthing & departure','Pilot/tug',1,'Vessel'],['Gate-in export / yard','Truck, Operator',6,'Container'],
 ['Import pre-clearance','Importer/PPJK, INSW',26,'Container'],['Customs clearance','Customs, Quarantine',10,'Container'],['Post-clearance to gate-out','Importer, Truck, Operator',36,'Container']
];
export const CAPEX = [
 ['IoT sensor / QC or RTG','unit',15000,45000,269.8,809.3],['Integrated TOS','package',2000000,8000000,35970,143880],
 ['Gate OCR','lane',150000,400000,2697.8,7194],['Truck appointment system','package',500000,2000000,8992.5,35970],
 ['Predictive maintenance','package',300000,1200000,5395.5,21582],['Onshore power','berth',2000000,6000000,35970,107910],
 ['Solar PV','kWp',600,900,10.79,16.19],['Diesel RTG conversion','unit',500000,1000000,8992.5,17985],
 ['New hybrid / electric RTG','unit',1800000,2800000,32373,50358],['Battery storage','kWh',250,400,4.50,7.19],['Electric head truck','unit',120000,250000,2158.2,4496.3]
];
export const PORT_FLOW = [[2020,905,30.1,1710000,1350000],[2021,880,29.4,1780000,1310000],[2022,905,30.8,1890000,1420000],[2023,925,31.9,1960000,1480000],[2024,930,32.4,1990000,1520000],[2025,917,19.7,2021846,1570000]];
export const PEER = [
 {name:'Tanjung Priok',dailyObservations:365,calls:4559},{name:'Surabaya',dailyObservations:365,calls:3005},{name:'Semarang',dailyObservations:365,calls:965}
];
export const SCOPES = {year:'2025 calendar year',sept:'September 2025 (30 days)',geography:'Samudra Nusantara — fictional Java hub'};
function row(fieldId:string,label:string,value:string|number|null,unit:string,exhibitPage:number|null,opts:Partial<EvidenceRecord>={}):EvidenceRecord{
 return {sourceId:exhibitPage?'IOE27-case-p'+String(exhibitPage).padStart(2,'0'):'scenario-v1',fieldId,label,value,kind:'Case observation',period:SCOPES.year,geography:SCOPES.geography,exhibitPage,scope:'Terminal',unit,formulaOrMethod:'As printed',dependencies:[],note:'',sourceUrl:exhibitPage?CASE_URL:'',...opts};
}
const scalarRows:EvidenceRecord[] = [
 row('port.berths','Berths',5,'berths',3),
 row('port.quay','Quay length',1450,'m',3),row('port.yard.area','CY area',42,'ha',3),row('port.yard.capacity','Yard slots',13500,'TEU slots',3),
 row('port.capacity','Design capacity',2600000,'TEU/year',3),row('port.reefer','Reefer plugs',360,'plugs',3),row('port.inbound','Entry lanes',10,'lanes',4),
 row('port.outbound','Exit lanes',8,'lanes',4),row('fleet.rtg.diesel','Diesel RTG',18,'units',3),row('fleet.rtg.electric','Electric RTG',6,'units',3),
 row('digital.ocr','OCR entry lanes',2,'lanes of 10',4),row('digital.wifi','Yard Wi-Fi coverage',70,'%',4),row('digital.ceisa','CEISA exchange','Daily batch','cadence',4),
 row('digital.tos','TOS','Separate berth and yard modules','architecture',4),row('digital.nle','Inaportnet & INSW','Connected','integration',4),
 row('authority','Channel, basin and pilotage','Authority','responsibility',4),row('operator','Equipment, terminal and yard','Operator','responsibility',4),
 row('risk.audit','SMK3 audit score',78,'%',9),row('risk.iso','ISO 45001','In progress (target 2027)','status',9),row('risk.officers','Certified OHS officers',14,'people',9),
 row('risk.training','OHS training',11,'h/person/year',9),row('risk.ppe','PPE coverage',96,'%',9),row('risk.drills','Emergency drills',3,'drills/year',9),
 row('risk.response','Emergency response',7,'min',9),row('risk.cctv','CCTV critical area coverage',82,'%',9),
 row('risk.isps','ISPS audit minor findings',3,'findings',9),row('risk.cyber','Minor cyber incidents',2,'incidents',9,{period:'2021–2025',note:'Context only; not a basis for security testing.'}),
 row('risk.premium','Asset insurance premium',18.5,'Rp bn',9),row('risk.claims','Insurance claims',2.1,'Rp bn',9),
 row('risk.cost','Illustrative direct LTI unit cost',145,'Rp million',9,{note:'Not an observed marginal or avoidable cost'}),
 row('imdg.3','IMDG class 3',5200,'TEU',10),row('imdg.8','IMDG class 8',3900,'TEU',10),row('imdg.9','IMDG class 9',4400,'TEU',10),
 row('imdg.2','IMDG class 2',1600,'TEU',10),row('imdg.5','IMDG class 5',900,'TEU',10),row('imdg.total','Hazardous goods total',16000,'TEU',10),
 row('supply.disruptions','Disruptions',14,'incidents',10,{period:'2021–2025'}),
 row('supply.demurrage','Estimated demurrage loss',546,'Rp million',10,{period:'2021–2025',note:'Case estimate, payer scope not specified'}),
 row('energy.electricity','Electricity',18475232,'kWh/year',11),row('energy.diesel','Diesel',5686754,'L/year',11),
 row('energy.cost','Energy cost',103.56,'Rp bn',11),row('energy.electric.cost','Electricity cost',26.79,'Rp bn',11),row('energy.diesel.cost','All diesel cost',76.77,'Rp bn',11),
 row('energy.factor.diesel','Diesel factor',2.68,'kg CO₂e/L',11),row('energy.factor.grid','Grid factor',0.87,'kg CO₂e/kWh',11),row('energy.factor.mgo','Marine fuel factor',3.2,'kg CO₂e/kg fuel',11),row('energy.sfoc','Auxiliary specific fuel consumption',0.215,'kg fuel/kWh',11),
 row('energy.scope1','Scope 1: diesel equipment',15240.5,'tCO₂e',11),row('energy.scope2','Scope 2: electricity',16073.5,'tCO₂e',11),
 row('energy.scope3.vessel','Scope 3: berthed vessels (case estimate)',12950.7,'tCO₂e',11),row('energy.scope3.truck','Scope 3: external trucks (rough case estimate)',216720.2,'tCO₂e',11),
 row('energy.ops.total','Shore power technical potential',18823755,'kWh/year',12),row('energy.grid.nameplate','Substation',30,'MVA',12),
 row('energy.grid.peak','Peak load',21,'MVA',12),row('energy.grid.allowance','Planning allowance',5,'MVA',12,{note:'Use stated planning allowance; not 30−21.'}),
 row('energy.solar.radiation','Solar irradiation',4.9,'kWh/m²/day',12),row('energy.wind','Wind speed',4.5,'m/s at 50m',12),row('energy.roof','Available rooftop',85000,'m²',12),
 row('energy.solar.capacity','Rooftop solar potential',8500,'kWp',12),row('energy.solar.generation','Solar annual potential',12161800,'kWh/year',12),
 row('waste.perCall','Waste per vessel',4.14,'t/call',12),row('waste.calls','Waste exhibit denominator',913,'calls/year',12),
 row('waste.garbage','Garbage (Annex V)',94.5,'%',12),row('waste.oil','Oil (Annex I)',4.4,'%',12),row('waste.water','Water/slop',1.1,'%',12),
 row('waste.annual','Estimated waste',3781.5,'t/year',12),row('waste.cost','Waste handling cost',945.4,'Rp million/year',12),
 row('hinterland.truck','Truck modal share',94,'%',13),row('hinterland.rail','Rail modal share',4,'%',13),row('hinterland.barge','Barge modal share',2,'%',13),
 row('hinterland.speed','Peak access speed',18,'km/h',13),row('hinterland.parking','Truck parking pocket',450,'slots',13),row('hinterland.dryport','Connected dry port',1,'dry port',13),
 row('hinterland.rail.capacity','Rail constraint','Single track','context',13),
 row('commercial.thc','Blended THC',1050000,'IDR/TEU',5),row('commercial.storage','Storage revenue parameter',240000,'IDR/TEU',5),
 row('commercial.vessel','Vessel service revenue parameter',88000000,'IDR/call',5),row('commercial.power','Electricity tariff',1450,'IDR/kWh',5),row('commercial.diesel','Diesel price',13500,'IDR/L',5),
 row('commercial.concession','Illustrative remaining concession',12,'years',4,{period:'Illustrative case context'}),
 row('commercial.landrent','Estimated idle land rent','16.98–21.23','Rp bn/year',14,{period:'2026 estimate',note:'Context only; rental realization requires commercial terms.'}),
 row('commercial.fx','Illustrative FX rate',17985,'IDR/USD',15,{period:'Case parameter',note:'Context only; not market quote'}),
 row('commercial.revenue.adopted','Consolidated total revenue (adopted)',2890.9,'Rp bn',4,{note:'Consolidated exhibit adopted; preserve conflict below.'}),
 row('commercial.revenue.printed','Revenue structure printed total',2809.9,'Rp bn',5,{note:'Printed discrepancy, not adopted.'}),
 row('commercial.calls.financial','Financial and monthly denominator',913,'calls',4),
 row('commercial.calls.flow','Annual flow denominator',917,'calls',6),
 row('commercial.calls.shore','Ship-class grouping denominator',917,'calls',12),
];
function monthlyRows():EvidenceRecord[]{
 const fields:[keyof typeof MONTHLY_CASE[number],string,string][]=[['calls','Calls','calls'],['teu','Volume','TEU'],['bor_pct','BOR','%'],['waiting_h','ATA to ATB','hours'],['trt_h','TRT','hours'],['import_dwell_days','Import dwell','days'],['yor_pct','Printed YOR proxy','%'],['truck_minutes','Truck turn','minutes']];
 return MONTHLY_CASE.flatMap(m=>fields.map(([key,label,unit])=>row('monthly.'+m.month+'.'+key,label,m[key],unit,m.month===12?7:6,{period:`2025-${String(m.month).padStart(2,'0')}`,scope:'Month accounting',...(key==='yor_pct'?{kind:'Derived from case',formulaOrMethod:'TEU × 0.5 × (dwell/days in month) / 13,500 × 100; printed proxy',dependencies:['port.yard.capacity','monthly.'+m.month+'.teu','monthly.'+m.month+'.import_dwell_days'],note:'Not historical stock telemetry. Printed value retained.'}:{}),...(key==='waiting_h'?{note:'ATA to ATB includes pilotage / transit, not only anchorage.'}:{})})));
}
function tableRows(id:string,records:readonly (readonly (string|number)[])[],page:number|((rowIndex:number,columnIndex:number)=>number),columns:[string,string][],scope:string,indexPeriod=false):EvidenceRecord[]{
 return records.flatMap((r,i)=>r.slice(1).map((value,j)=>row(id+'.'+i+'.'+j,`${r[0]} · ${columns[j]?.[0]??'value'}`,value,columns[j]?.[1]??'',typeof page==='number'?page:page(i,j),{scope,period:indexPeriod?String(r[0]):SCOPES.year})));
}
const berthRows=BERTH_CASE.flatMap(b=>[
 row('berth.'+b.berth+'.length',b.berth+' length',b.length_m,'m',4),
 row('berth.'+b.berth+'.depth',b.berth+' nominal depth',b.nominal_basin_depth_m_lws,'m LWS',4),
 row('berth.'+b.berth+'.qc',b.berth+' quay cranes',b.quay_cranes,'units',4),
 row('berth.'+b.berth+'.use',b.berth+' designated use',b.designated_use,'use',4),
 row('berth.'+b.berth+'.avg',b.berth+' average BOR',b.avg_bor_pct,'%',7),
 row('berth.'+b.berth+'.max',b.berth+' maximum monthly BOR',b.max_monthly_bor_pct,'%',7),
]);
export function weightedMonthly(key:'waiting_h'|'trt_h',first:number,last:number){
 const selected=MONTHLY_CASE.filter(m=>m.month>=first&&m.month<=last);
 return selected.reduce((s,m)=>s+m[key]*m.calls,0)/selected.reduce((s,m)=>s+m.calls,0);
}
const derived=(id:string,label:string,value:number,unit:string,method:string,deps:string[],note:string='',period=SCOPES.year,page=7)=>row(id,label,value,unit,page,{kind:'Derived from case',formulaOrMethod:method,dependencies:deps,note,period});
export const DERIVED = [
 derived('derived.calls','Monthly exhibit total calls',MONTHLY_CASE.reduce((s,m)=>s+m.calls,0),'calls','Sum of 12 monthly calls',MONTHLY_CASE.map(m=>'monthly.'+m.month+'.calls')),
 derived('derived.teu','Monthly exhibit total TEU',MONTHLY_CASE.reduce((s,m)=>s+m.teu,0),'TEU','Sum of 12 monthly TEU',MONTHLY_CASE.map(m=>'monthly.'+m.month+'.teu')),
 derived('derived.h1wait','H1 call-weighted ATA→ATB',weightedMonthly('waiting_h',1,6),'h','Sum(calls × monthly waiting) / sum(calls)',MONTHLY_CASE.filter(m=>m.month<=6).flatMap(m=>['monthly.'+m.month+'.waiting_h','monthly.'+m.month+'.calls'])),
 derived('derived.h2wait','H2 call-weighted ATA→ATB',weightedMonthly('waiting_h',7,12),'h','Sum(calls × monthly waiting) / sum(calls)',MONTHLY_CASE.filter(m=>m.month>=7).flatMap(m=>['monthly.'+m.month+'.waiting_h','monthly.'+m.month+'.calls'])),
 derived('derived.h1berth','H1 call-weighted ATB→ATD proxy',weightedMonthly('trt_h',1,6)-weightedMonthly('waiting_h',1,6),'h','Call-weighted TRT − call-weighted wait',['derived.h1wait',...MONTHLY_CASE.filter(m=>m.month<=6).flatMap(m=>['monthly.'+m.month+'.trt_h','monthly.'+m.month+'.calls'])]),
 derived('derived.h2berth','H2 call-weighted ATB→ATD proxy',weightedMonthly('trt_h',7,12)-weightedMonthly('waiting_h',7,12),'h','Call-weighted TRT − call-weighted wait',['derived.h2wait',...MONTHLY_CASE.filter(m=>m.month>=7).flatMap(m=>['monthly.'+m.month+'.trt_h','monthly.'+m.month+'.calls'])]),
 derived('derived.sepberth','September ATB→ATD proxy',32,'h','49.4 − 17.4',['monthly.9.trt_h','monthly.9.waiting_h'],'Not a historical berth occupancy clock',SCOPES.sept),
 derived('derived.sepbor','September rough BOR cross-check',95*32/(5*720)*100,'%','95 × 32 / (5 × 720) × 100',['derived.sepberth','monthly.9.calls','port.berths'],'84.44% is a rough approximation; preserve the printed 85.4%.',SCOPES.sept),
 derived('derived.sepYor','September stock proxy',207085*.5*2.62/30,'TEU','207,085 × 0.5 × 2.62 / 30',['monthly.9.teu','monthly.9.import_dwell_days'],'Not a measured yard stock',SCOPES.sept),
 derived('derived.revenueSum','Sum of component revenues',2122.9+485.2+80.3+202.4,'Rp bn','2,122.9 + 485.2 + 80.3 + 202.4',['revenue.0.0','revenue.1.0','revenue.2.0','revenue.3.0','commercial.revenue.adopted','commercial.revenue.printed'],'Rounded components add to 2,890.8; adopted consolidated total 2,890.9; printed total 2,809.9.',SCOPES.year,5),
 derived('derived.aux','Auxiliary benchmark',0.215*3.2,'kg CO₂e/kWh','0.215 × 3.2',['energy.sfoc','energy.factor.mgo'],'',SCOPES.year,11),
 derived('derived.ops','Full technical shore power net carbon change',18823.755*(.87-.688),'tCO₂e','18,823.755 MWh × (0.87 − 0.688)',['energy.ops.total','energy.factor.grid','derived.aux'],'Technical potential and grid factor assumptions; no loss or simultaneous load model.',SCOPES.year,12),
 derived('derived.lti','Illustrative direct LTI exposure',8*145,'Rp million','8 × Rp145m',['incidents.4.2','risk.cost'],'Not measured realized losses or potential savings.',SCOPES.year,9),
];
export const RECONCILIATIONS=[
 {title:'Calls — two denominators',text:'913 refers to monthly/financial accounting and waste. 917 is the annual flow and ship-type shore-power grouping. Do not merge the cohorts.',pages:'pp. 4, 6–7, 12'},
 {title:'Revenue — three values',text:'Adopt Rp2,890.9bn consolidated (p.4). Rounded components total Rp2,890.8bn. The printed p.5 total, Rp2,809.9bn, is retained as a discrepancy.',pages:'pp. 4–5'},
 {title:'Time — separate clocks',text:'September 49.4h TRT − 17.4h ATA→ATB = 32.0h ATB→ATD proxy. The ATA→ATB stage includes marine transit and pilotage, not solely anchorage.',pages:'pp. 6–7, 17'},
 {title:'BOR — do not force fit',text:'Observed 85.4%; 95 × 32 / (5 × 720) = 84.44% rough cross-check. Clipped intervals, spillover and available hours may explain differences.',pages:'pp. 6–7'},
 {title:'YOR — stock proxy',text:'Printed YOR uses TEU × 0.5 × dwell/days ÷ 13,500. It does not represent block sensors or measured historical stock.',pages:'pp. 6–7'},
 {title:'Fleet — unknown denominator',text:'RTG downtime 125.7h/month for the pool and availability 99.3% have different possible denominator scopes; neither becomes an assumed failure probability.',pages:'p. 8'},
 {title:'Safety — no cause attribution',text:'LTI increased from 2 to 8; fatigue and traffic risks both score 16. The case does not tie those incidents to either hazard.',pages:'pp. 9–10'},
 {title:'Grid — planning allowance',text:'30 MVA nameplate; 21 MVA peak; 5 MVA stated allowance. Use 5 MVA rather than subtracting two nameplates. Annual energy is not simultaneous demand.',pages:'p. 12'},
 {title:'Digital — no inferred fault shares',text:'CEISA daily batch, 2/10 OCR lanes, 70% Wi-Fi and separate planning modules are observations. Their causal shares and error rates are unknown.',pages:'pp. 4, 8–9'},
 {title:'GT — inconsistent series',text:'The printed 2025 tonnage is 19.7 million GT vs 29.4–32.4 earlier. Retain the series, avoid a GT trend conclusion.',pages:'p. 6'},
];
export const OPEN_QUESTIONS=[
 'Timestamped ETA, ATA, readiness, pilot/tug grant, ATB and ATD by call; nominal vs usable clearances.',
 'Berth availability calendars, call-specific dimensions and equipment restrictions.',
 'Crane hours, moves per crane, interruption causes and pool/per-asset downtime bases.',
 'Timestamped box custody, release/readiness flags, block capacities, retrieval and rehandles.',
 'Truck visits (not TEU), arrival time, gate service and road queue, separate completed vs open cohorts.',
 'Near-miss, incident, fatigue and exposure details by shift without attribution to unobserved individuals.',
 'System handoff timestamps, outage durations, responsibility and dependency records.',
 'Coincident hourly electricity load, fuel by activity, ship connection load and loss factors.',
 'Customer routing / retained volume, marginal contribution, net realized tariff and chargeability; cost owner.',
 'Hinterland travel-time distribution and actual rail/barge service windows.',
];
// Assumption and unknown entries may be joined to the scenario register without editing observations.
const assumptionRows=[
 row('assumption.synthetic','Individual vessel/truck paths',null,'synthetic entities',null,{kind:'Assumption',formulaOrMethod:'Seeded deterministic generation in selected run',note:'Case has no individual call, truck or box trace. V2 individual visits and cargo units are modeled identities, not measured observations.'}),
 row('assumption.counterfactual','Queue mechanism parameters',null,'scenario inputs',null,{kind:'Assumption',formulaOrMethod:'Editable operating conditions; see scenario configuration',note:'No intervention inference or automatic calibration.'}),
 row('assumption.transport.v2','Schematic road travel and ordered queues',null,'individual visits',null,{kind:'Assumption',sourceId:'scenario-v2',formulaOrMethod:'Finite entry/exit lane resources and timestamped road segments, with separate movement and wait intervals',dependencies:['port.inbound','port.outbound','hinterland.parking','assumption.synthetic'],note:'Road geometry, travel time, queue arrangement and approach paths are a fictional reconstruction, not real-port GPS or surveyed infrastructure.'}),
 row('assumption.custody.v2','Synthetic import and export custody',null,'TEU / cargo units',null,{kind:'Assumption',sourceId:'scenario-v2',formulaOrMethod:'Individual 1/2-TEU cargo units with modeled pickup/delivery attempts; rolling export appointments after confirmed berth grant and five-batch look-ahead; distinct stock, truck and vessel movement boundaries',dependencies:['port.yard.capacity','assumption.synthetic'],note:'The designed import/export split, cargo batching, 70/30 import/export yard envelopes and reserved current-vessel export capacity are synthetic. Unfulfilled export cargo can hold loading. No transshipment, empty-container repositioning or historical box-level fit claimed.'}),
 row('unknown.customerCost','Shipping/truck hourly cost',null,'IDR/h',null,{kind:'Unavailable',formulaOrMethod:'User input required',note:'Owner-specific; cannot label as terminal revenue.'}),
 row('unknown.causal','Historical cause attribution',null,'share %',null,{kind:'Unavailable',formulaOrMethod:'Not supplied',note:'Simulation is not attribution.'}),
 row('unknown.cargo','Historical cargo-level stock and truck trips',null,'TEU/trips',null,{kind:'Unavailable',formulaOrMethod:'Not supplied'}),
];
export const EVIDENCE:EvidenceRecord[]=[...scalarRows,...monthlyRows(),...berthRows,...DERIVED,...assumptionRows,
 ...tableRows('financial',FINANCIAL,(_,j)=>j===8?5:4,[['Volume','TEU'],['Calls','calls'],['Revenue','Rp bn'],['Operating costs','Rp bn'],['EBITDA','Rp bn'],['Depreciation','Rp bn'],['Interest','Rp bn'],['Profit','Rp bn'],['Capex','Rp bn']],'Financial exhibit',true),
 ...tableRows('revenue',REVENUE,5,[['Value','Rp bn'],['Share','%']],'Revenue components'),
 ...tableRows('costs',COSTS,5,[['Value','Rp bn'],['Share of revenue','%']],'Operating costs'),
 ...tableRows('flow',PORT_FLOW,6,[['Calls','calls'],['GT','million GT'],['Volume','TEU'],['Bulk/general cargo','t']],'Annual vessel and cargo flow',true),
 ...tableRows('equipment',EQUIPMENT,8,[['Count','units'],['Average age','years'],['Availability','%'],['Pool downtime','h/month'],['Maintenance cost','Rp million']],'Case equipment table'),
 ...tableRows('workforce',WORKFORCE,(i)=>i>=5?9:8,[['Employees','people'],['Turnover','%'],['Training','h/year'],['Digital readiness','score /5']],'Workforce readiness'),
 ...tableRows('incidents',INCIDENTS,9,[['Working hours','h'],['Incidents','count'],['LTI','count'],['Fatal','count'],['Lost days','days'],['LTIFR','per million hours'],['TRIR','per 200,000h'],['Near misses','count']],'Observed incident series',true),
 ...RISK_REGISTER.flatMap(r=>[['Likelihood',r.likelihood],['Impact',r.impact],['Score',r.score]].map(([label,value])=>row('risk.'+r.id+'.'+label,r.id+' · '+r.hazard+' · '+label,value,'score',r.id==='R01'?9:10,{scope:r.area,note:'Register rating; not predicted injury probability.'}))),
 ...tableRows('electrical',ELECTRIC,11,[['Consumption','million kWh'],['Share','%']],'Electrical energy by category'),
 ...tableRows('diesel',DIESEL,11,[['Consumption','million L'],['Share','%']],'Diesel energy by category'),
 ...tableRows('shore',SHORE,12,[['Calls','calls'],['Berthing','h'],['Hotel load','kW'],['Technical potential','kWh'],['Peak load','MVA/vessel'],['Fuel','t'],['CO₂e','tCO₂e']],'Shore power exhibit'),
 ...tableRows('hinterland',HINTERLAND,13,[['TEU share','%'],['Mode','mode'],['Distance','km'],['Normal travel','h'],['Cost','IDR/TEU']],'Port-to-hinterland flow'),
 ...tableRows('assets',ASSETS,13,[['Quantity','quantity'],['Utilization','%']],'Asset inventory'),
 ...tableRows('digital',DIGITAL,8,[['Level','level'],['Context','text']],'Function capability'),
 ...tableRows('process',PROCESS,7,[['Owner','party'],['Avg time','h'],['Object','type']],'End-to-end process map'),
 ...tableRows('capex',CAPEX,15,[['Unit','unit'],['Low','USD'],['High','USD'],['Low','Rp million'],['High','Rp million']],'Reference cost only'),
 ...PEER.map(p=>row('peer.'+p.name.replace(/ /g,'-'),'2025 daily-call snapshot: '+p.name,p.calls,'calls',null,{kind:'Peer benchmark',sourceId:'IMF-PortWatch-2025',period:'2025, provider-day',geography:p.name,scope:'Real port (not terminal)',formulaOrMethod:'Sum of '+p.dailyObservations+' daily counts in embedded CSV',note:'Optional peer profile context; not Samudra observations.',sourceUrl:'https://portwatch.imf.org/'})),
];
export interface Issue {
 id:string; domain:string; claim:string; observedMetrics:string[]; mechanismHypotheses:string[]; competingHypotheses:string[];
 decisionOwner:string; exposureUnit:string; financialMechanisms:string; dataGaps:string[]; evidenceLevel:'Quantitative'|'Qualitative'|'Context only';
 severity:number; evidence:number; controllability:number; urgency:number; urgencyCriterion:string; mapRefs:string[]; sources:string[];
}
export const ISSUES:Issue[] = [
 {id:'I01',domain:'Marine & berth',claim:'Compatible berth access under peak demand',observedMetrics:['85.4% September BOR','17.4h ATA→ATB; 49.4h TRT','B3/B5 monthly max BOR 91.6%'],mechanismHypotheses:['Arrival bunching and compatibility restrictions may coexist with unused berth-hours.','Terminal holds may prevent a physically free berth from taking a vessel.'],competingHypotheses:['Marine access, vessel readiness or changing call mix could explain waiting.'],decisionOwner:'Operator / port authority / shipping line',exposureUnit:'Vessel-hours and call counts',financialMechanisms:'Carrier time exposure, not lost terminal revenue.',dataGaps:['Call dimensions, ETA/ATA/ATB records and berth availability by hour.','Pilot/tug grants and readiness timestamps.'],evidenceLevel:'Quantitative',severity:4,evidence:4,controllability:2,urgency:4,urgencyCriterion:'Elevated recorded BOR and waiting; mechanism unresolved.',mapRefs:['B1','B3','B5'],sources:['pp. 3–4','pp. 6–7']},
 {id:'I02',domain:'Marine & berth',claim:'Authority and nautical readiness',observedMetrics:['10.4h mean ATA→ATB process step','5 berths across 1,450m','Channel/basin/pilotage under authority'],mechanismHypotheses:['Pilot/tug competition or access restrictions can delay otherwise eligible calls.'],competingHypotheses:['Terminal work, documentation or vessel arrival sequencing.'],decisionOwner:'Authority / pilots / shipping agents',exposureUnit:'Vessel-hours by event reason',financialMechanisms:'Owner-specific delay costs require explicit rates.',dataGaps:['Resource calendars and grant timestamps; actual restrictions.'],evidenceLevel:'Qualitative',severity:3,evidence:2,controllability:1,urgency:3,urgencyCriterion:'Binding constraint may not be within operator authority.',mapRefs:['B1'],sources:['pp. 4, 7, 10']},
 {id:'I03',domain:'Quay & equipment',claim:'Equipment workload and interruptions',observedMetrics:['8 QC, 4 MHC; 24 RTG','RTG 99.3% availability, pool downtime 125.7h/month','Schedule-based maintenance'],mechanismHypotheses:['Workload concentration and limited pools may hold quay or retrieval activity.'],competingHypotheses:['Availability and pool downtime denominators may be different; reported outage does not equal service loss.'],decisionOwner:'Operator / maintenance / stevedores',exposureUnit:'Batch wait, equipment hours',financialMechanisms:'Incremental maintenance or time cost, not aggregate annual spend automatically.',dataGaps:['Per-asset logs, duration, causes and utilization denominator.'],evidenceLevel:'Quantitative',severity:3,evidence:3,controllability:3,urgency:3,urgencyCriterion:'Different denominator scopes must be reconciled before effect attribution.',mapRefs:['B3','yard'],sources:['pp. 3, 8']},
 {id:'I04',domain:'Yard & gates',claim:'Yard receiving and retrieval pressure',observedMetrics:['13,500 TEU slots','September printed YOR proxy 67%','July printed proxy 77.7%'],mechanismHypotheses:['Storage, RTG contention and rehandles can delay both vessel batches and truck retrieval.'],competingHypotheses:['Monthly YOR proxy hides block-level variation and actual inventory.'],decisionOwner:'Operator / terminal planning',exposureUnit:'TEU stock, blocked batches, truck hours',financialMechanisms:'Storage payments and user dwelling costs have separate incidence.',dataGaps:['Block telemetry, cargo release, rehandling and occupancy by hour.'],evidenceLevel:'Quantitative',severity:3,evidence:3,controllability:3,urgency:3,urgencyCriterion:'Pressure may occur in blocks even when aggregated proxy is below capacity.',mapRefs:['yard'],sources:['pp. 3, 6–8']},
 {id:'I05',domain:'Yard & gates',claim:'Truck turnover, gates and road access',observedMetrics:['79 min September truck turn','10 inbound / 8 outbound; 2 OCR inbound','450 parking slots; peak access 18 km/h'],mechanismHypotheses:['Gate check, retrieval and release queues may migrate as one stage changes.'],competingHypotheses:['Truck arrival timing, road congestion and warehouse windows may dominate.'],decisionOwner:'Operator / truck carriers / road authority',exposureUnit:'Distinct visit minutes, staging occupancy',financialMechanisms:'Carrier, driver and cargo owner time costs; do not add overlapping clocks.',dataGaps:['Truck count, lane processing logs and stage-level queue times.'],evidenceLevel:'Quantitative',severity:4,evidence:4,controllability:2,urgency:4,urgencyCriterion:'Measured turn high in peak month; identify wait stage.',mapRefs:['gate','yard'],sources:['pp. 4, 6–7, 13']},
 {id:'I06',domain:'Digital & release',claim:'Separate planning and release handoffs',observedMetrics:['CEISA daily batch','Separate berth/yard TOS modules','70% yard Wi-Fi; about 60% printed documents'],mechanismHypotheses:['Asynchronous readiness data can delay handoffs.'],competingHypotheses:['Documentation readiness may have nothing to do with network or operator faults.'],decisionOwner:'Operator IT / Customs / INSW / importers',exposureUnit:'Message latency and cargo hold minutes',financialMechanisms:'No realized revenue or error share without timestamps.',dataGaps:['Message and acknowledgement logs; release and correction reasons.'],evidenceLevel:'Qualitative',severity:3,evidence:2,controllability:2,urgency:3,urgencyCriterion:'Architecture establishes a possible mechanism, not causal shares.',mapRefs:['gate'],sources:['pp. 4, 8']},
 {id:'I07',domain:'Safety & people',claim:'Mixed traffic and fatigue require attention',observedMetrics:['R01 and R02: 16/25 each','2024 LTI 2 → 2025 LTI 8','Near misses 171 in 2025; 0 fatalities'],mechanismHypotheses:['Exposure may vary by traffic and shift.'],competingHypotheses:['Incident reporting, activity volume and other hazards may explain observed trend.'],decisionOwner:'Operator OHS / all parties',exposureUnit:'Observed incidents, registered scores',financialMechanisms:'Illustrative direct unit cost Rp145m; no injury prediction.',dataGaps:['Incident narratives, shift and exposure hours; no causal linkage in case.'],evidenceLevel:'Quantitative',severity:4,evidence:4,controllability:3,urgency:4,urgencyCriterion:'Recorded high-consequence risks remain visible independent of monetization.',mapRefs:['yard','gate'],sources:['pp. 9–10']},
 {id:'I08',domain:'Safety & people',claim:'Readiness and staffing differences',observedMetrics:['Heavy equipment 2.6/5; gate/documents 2.1/5 readiness','Planners 3.2/5, IT 4.2/5','14% heavy equipment turnover'],mechanismHypotheses:['Staff skills and shift load may alter process variability.'],competingHypotheses:['Readiness survey is not a measured error or adoption probability.'],decisionOwner:'Operator HR / line managers',exposureUnit:'Training hours, attrition, readiness rating',financialMechanisms:'Training and staffing cost requires explicit plan; no default modeled effect.',dataGaps:['Role-by-shift demand, training assessment and adoption records.'],evidenceLevel:'Quantitative',severity:3,evidence:3,controllability:3,urgency:2,urgencyCriterion:'Readiness varies by function; do not infer benefit from adoption.',mapRefs:['gate'],sources:['pp. 8–9']},
 {id:'I09',domain:'Digital & release',claim:'Information-system continuity and cyber risk',observedMetrics:['R07 TOS disruption 12; R11 Cyberattack 10','2 minor cyber incidents 2021–25'],mechanismHypotheses:['Continuity and data integrity affect handoff reliability.'],competingHypotheses:['No case evidence of attack-specific method or current exploitability.'],decisionOwner:'Operator IT / governance / external integrations',exposureUnit:'Recorded interruptions and case ratings',financialMechanisms:'Continuity cost requires actual incidents and responsibility traced.',dataGaps:['Incident inventory, recovery durations, tested continuity procedures.'],evidenceLevel:'Qualitative',severity:3,evidence:2,controllability:2,urgency:4,urgencyCriterion:'Service continuity and high-impact risk can require attention without predictive modeling.',mapRefs:['gate'],sources:['pp. 9–10']},
 {id:'I10',domain:'Energy & environment',claim:'Diesel intensity and equipment scope',observedMetrics:['Diesel Rp76.77bn (all uses)','Reach stacker/forklift 46.7%; RTG 19.5% volume','Scope 1 15,240.5 tCO₂e'],mechanismHypotheses:['Activity mix and engine duty cycle can affect consumption.'],competingHypotheses:['Fleet mix, idle time and units may matter; RTGs do not account for all diesel.'],decisionOwner:'Operator / equipment maintenance',exposureUnit:'L/year, kWh/year, tCO₂e',financialMechanisms:'Fuel expenditure separated by category only when quantities and purchase scope match.',dataGaps:['Activity-specific fuel, duty cycle and metering.'],evidenceLevel:'Quantitative',severity:3,evidence:4,controllability:3,urgency:2,urgencyCriterion:'High annual energy spending, but no activity-level attribution.',mapRefs:['yard'],sources:['pp. 11–12']},
 {id:'I11',domain:'Energy & environment',claim:'Shore power carbon and grid headroom',observedMetrics:['18.824 GWh technical potential','Grid 0.87 vs auxiliary 0.688 kg CO₂e/kWh','5 MVA incremental planning allowance'],mechanismHypotheses:['Grid supplied energy may displace local combustion but increase system carbon at case factor.'],competingHypotheses:['Delivered load, connection hours, losses and simultaneous demand are unknown.'],decisionOwner:'Operator / utility / vessels',exposureUnit:'MWh and tCO₂e, coincident MVA',financialMechanisms:'No measured fuel or electricity savings; tariff incidence and energy boundary needed.',dataGaps:['Grid/load time series, power factor and connection compatibility.'],evidenceLevel:'Quantitative',severity:3,evidence:4,controllability:2,urgency:2,urgencyCriterion:'Local emissions and system CO₂e may move in opposite directions.',mapRefs:['B1','B2'],sources:['pp. 11–12']},
 {id:'I12',domain:'Energy & environment',claim:'Solar generation and waste context',observedMetrics:['Solar potential 12.162 GWh/year; electricity 18.475 GWh/year','Waste ~3,781.5 t/year; Rp945.4m/year estimated handling'],mechanismHypotheses:['Coincident purchases may bound displaced electricity.'],competingHypotheses:['Season, storage and export restrictions can change usable generation; waste flows have separate boundaries.'],decisionOwner:'Operator / utilities / waste handler',exposureUnit:'Coincident kWh and waste tonnes',financialMechanisms:'No annualized avoided spend or subsidy assumption.',dataGaps:['Hourly load/generation and waste custody records.'],evidenceLevel:'Quantitative',severity:2,evidence:3,controllability:3,urgency:2,urgencyCriterion:'Technical potential is not measured utilization.',mapRefs:['yard'],sources:['p. 12']},
 {id:'I13',domain:'Hinterland',claim:'Truck modal concentration and external dependency',observedMetrics:['94% truck, 4% rail, 2% barge','52% Jabodetabek and 31% Bekasi–Karawang','One dry port; single rail track'],mechanismHypotheses:['External queuing and modal constraints may affect arrival concentration.'],competingHypotheses:['No schedules or shipper choice data to infer substitution.'],decisionOwner:'Logistics firms / shippers / road & rail authorities',exposureUnit:'Trips, travel time, mode share',financialMechanisms:'Reported route cost per TEU is context; incremental costs require carrier data.',dataGaps:['Arrival origin/destination, rail schedules and mode elasticity.'],evidenceLevel:'Quantitative',severity:3,evidence:4,controllability:1,urgency:3,urgencyCriterion:'External dependence means limited unilateral control.',mapRefs:['gate'],sources:['p. 13']},
 {id:'I14',domain:'Commercial & land',claim:'Capacity pressure and commercial accounting',observedMetrics:['2,021,846 TEU of 2.6m design capacity','Rp2,890.9bn consolidated revenue','Storage Rp485.2bn; concession 12 years illustrative'],mechanismHypotheses:['Capacity constraints may change throughput and storage chargeability.'],competingHypotheses:['Volume diversion, customer retention and billable days are not observed; shorter dwell may alter storage revenue.'],decisionOwner:'Operator finance / commercial / shipping customers',exposureUnit:'Billable TEU, chargeable days, nominal IDR',financialMechanisms:'Revenue, contribution and user costs shown separately; none inferred from wait alone.',dataGaps:['Marginal unit costs, chargeability, customer routing and net realized tariffs.'],evidenceLevel:'Quantitative',severity:3,evidence:3,controllability:2,urgency:3,urgencyCriterion:'Capacity context and accounting reconciliation constrain diagnosis.',mapRefs:['whole-port'],sources:['pp. 3–6, 14–15']},
 {id:'I15',domain:'Commercial & land',claim:'Land buffer and disruption inventory',observedMetrics:['Unused 6.5ha; CFS 55% utilization','14 disruptions 2021–25; Rp546m estimated demurrage','B5 off-peak utilization 51%'],mechanismHypotheses:['Buffer space and external shocks may alter queue resilience.'],competingHypotheses:['Land access, permits, lease costs or congestion may restrict feasible use.'],decisionOwner:'Operator / port authority / land governance',exposureUnit:'Area, reported incidents and exposure time',financialMechanisms:'Illustrative rent or disruption estimates are not realized gains or losses.',dataGaps:['Usable space, access restrictions and disruption-specific durations.'],evidenceLevel:'Quantitative',severity:2,evidence:3,controllability:2,urgency:3,urgencyCriterion:'Strategic buffer context and external permissions are unresolved.',mapRefs:['B5','yard'],sources:['pp. 10, 13–15']},
];
export function priorityScore(issue:Issue,weights:{severity:number,evidence:number,urgency:number,controllability:number}):number|null{
 const sum=Object.values(weights).reduce((a,b)=>a+b,0);
 if(!sum||Object.values(weights).some(x=>!Number.isFinite(x)||x<0))return null;
 return 25*(issue.severity*weights.severity+issue.evidence*weights.evidence+issue.urgency*weights.urgency+issue.controllability*weights.controllability)/sum;
}
export function timeExposure(deltaHours:number|null,costIdrHour:number|null){return deltaHours===null||costIdrHour===null||!Number.isFinite(deltaHours)||!Number.isFinite(costIdrHour)||costIdrHour<0?null:Math.round(deltaHours*costIdrHour)}
export function unitExposure(quantity:number|null,unitRate:number|null){return quantity===null||unitRate===null||!Number.isFinite(quantity)||!Number.isFinite(unitRate)?null:Math.round(quantity*unitRate)}
export function shorePower(mwh:number,grid:number){if(!Number.isFinite(mwh)||mwh<0||!Number.isFinite(grid)||grid<0)return null;return {local:-mwh*.688,grid:mwh*grid,net:mwh*(grid-.688)}}
export function solarDisplacement(generation:number,coincident:number,annualPurchase:number){if([generation,coincident,annualPurchase].some(x=>!Number.isFinite(x)||x<0)||coincident>1)return null; return Math.min(generation*coincident,annualPurchase)}
export function safeCsvField(value:unknown){const s=String(value??''); const safe=/^[\s]*[=+\-@]/.test(s)&&typeof value!=='number'?"'"+s:s;return '"'+safe.replace(/"/g,'""')+'"';}
export function evidenceCSV(records:EvidenceRecord[]=EVIDENCE){const keys=Object.keys(EVIDENCE[0]) as (keyof EvidenceRecord)[];return [keys.map(safeCsvField).join(','),...records.map(r=>keys.map(k=>safeCsvField(Array.isArray(r[k])?(r[k] as string[]).join('; '):r[k])).join(','))].join('\r\n')}

/** Runtime evidence is a separate generated layer. It never mutates case observations. */
export function runEvidence(run:import('./model').Run):EvidenceRecord[]{
 const scope='Modeled arrival cohort / calendar projection · '+run.configHash;
 const period=`2025-${String(run.scenario.month).padStart(2,'0')} WIB, bounded +14-day continuation`;
 const meta:[keyof import('./model').Metrics,string,string,string][]=[
 ['callsArrived','Calls arrived','calls','Arrival timestamp in selected month'],
 ['callsBerthed','Calls berthed by month end','calls','ATB within selected month'],
 ['callsCompleted','Calls departed by month end','calls','ATD within selected month'],
 ['meanWaitH','Mean ATA→ATB','h','Arrival cohort; berthed by bounded continuation'],
 ['p90WaitH','P90 ATA→ATB','h','Arrival cohort; berthed by bounded continuation'],
 ['meanTrtH','Mean TRT','h','Arrival cohort; departed by bounded continuation'],
 ['borPct','Calendar BOR','%','Clipped occupied hours / (5 × calendar hours)'],
 ['availableBorPct','Availability-adjusted BOR','%','Clipped occupied hours / enabled berth hours'],
 ['meanYorPct','Mean modeled YOR','%','Integrated stock-time / nominal 13,500 TEU capacity × calendar time'],
 ['peakYardTeu','Peak modeled yard stock','TEU','Maximum of stock ledger within calendar month'],
 ['endStock','Month-end yard stock','TEU','Stock ledger before next month start'],
 ['throughputTeu','Calendar throughput','TEU','Import discharges + export loads; count each vessel-handled TEU once, clipped to calendar'],
 ['meanTruckMin','Mean completed truck turnaround','min','Individual successful arrival-cohort visits closed by bounded continuation; modeled arrival to departure'],
 ['truckExitedInMonth','Truck exits by month end','trips','Individual successful exits before next month start'],
 ['truckOpenAtMonthEnd','Truck visits open at month end','trips','Arrival cohort still open at calendar boundary'],
 ['vesselWaitHours','Vessel wait cohort total','vessel-hours','Sum for completed ATB clocks in bounded continuation; censored calls excluded'],
 ['truckWaitHours','Completed truck wait total','truck-hours','Sum of disjoint waiting stages, excluding road travel and service, successful arrival-cohort visits by bounded continuation'],
 ['truckArrived','Truck visits arrived','trips','Individual synthetic truck visits arriving within the selected month'],
 ['truckExited','Truck exits by bounded tail','trips','Arrival cohort with successful terminal exit by bounded continuation'],
 ['truckRejected','Rejected truck visits by bounded tail','trips','Arrival cohort closed without a successful cargo custody transfer by bounded continuation'],
 ['truckRejectedInMonth','Rejected and closed visits by month end','trips','Rejected arrivals with exit before calendar cut'],
 ['truckOpen','Truck visits open after bounded tail','trips','Arrived minus closed and rejected'],
 ['p90TruckMin','P90 completed truck turnaround','min','Successful individual arrival cohort; nearest-rank P90'],
 ['meanApproachMin','Mean completed approach wait','min','Approach queue interval; successful individual arrival cohort, road travel excluded'],
 ['meanGateInWaitMin','Mean completed inbound gate wait','min','Staging wait to inbound service start; successful individual arrival cohort'],
 ['meanYardWaitMin','Mean completed yard wait','min','Yard queue to pickup/dropoff service start; successful individual arrival cohort, road travel excluded'],
 ['meanGateOutWaitMin','Mean completed gate-out wait','min','Exit queue to outbound gate start; successful individual arrival cohort, road travel excluded'],
 ['meanInsideMin','Mean completed in-terminal time','min','Inbound service start to final modeled exit including departure-road segment; successful individual arrival cohort'],
 ['meanRoadMin','Mean modeled road travel','min','Sum of moving intervals per successful individual arrival-cohort visit; excludes queue and service'],
 ['peakEntryQueue','Peak entrance queue','trucks','Calendar peak simultaneous modeled waiting vehicles on the entrance side'],
 ['peakYardQueue','Peak yard queue','trucks','Calendar peak simultaneous modeled vehicles awaiting pickup or delivery'],
 ['peakExitQueue','Peak exit queue','trucks','Calendar peak simultaneous modeled waiting vehicles on the exit side'],
 ['importTruckArrived','Individual import pickup arrivals','trips','Month-arrival cohort of synthetic import pickup attempts'],
 ['exportTruckArrived','Individual export delivery arrivals','trips','Month-arrival cohort of synthetic export delivery attempts'],
 ['importTruckExited','Successful import exits','trips','Import arrival cohort with successful pickup and closed exit by bounded tail'],
 ['exportTruckExited','Successful export exits','trips','Export arrival cohort with successful dropoff and closed exit by bounded tail'],
 ['importTruckOpen','Open import visits','trips','Import arrival cohort without a closed exit by bounded tail'],
 ['exportTruckOpen','Open export visits','trips','Export arrival cohort without a closed exit by bounded tail'],
 ['importDeliveredTeu','Import cargo delivered','TEU','Calendar import cargo handed from yard to external pickup trucks'],
 ['exportReceivedTeu','Export cargo received','TEU','Calendar export cargo handed from external delivery trucks to yard'],
 ['exportLoadedTeu','Export cargo loaded','TEU','Calendar export cargo loaded aboard assigned vessel, counted once at quay'],
 ['exportPendingTeu','Export cargo pending','TEU','Planned export TEU minus export loaded TEU at month end; missing deliveries not imputed'],
 ['openCalls','Calls open at month end','calls','Arrived by month end, not yet departed at calendar cut'],
 ['unservedCalls','Calls unserved after bounded tail','calls','Arrival cohort without ATD at bounded continuation end'],
 ['unallocatedTeu','Unallocated demand','TEU','Scenario total less assigned vessel loads'],
 ['berthOccupiedH','Calendar berth occupancy','berth-hours','Sum of clipped ATB to release intervals'],
 ['berthAvailableH','Enabled berth capacity','berth-hours','Enabled berths × calendar hours'],
 ['rtgBusyHours','RTG occupied time','resource-hours','Clipped occupied RTG-hours in selected month'],
 ['headTruckBusyHours','Internal head-truck occupied time','resource-hours','Clipped occupied head-truck hours in selected month'],
 ['entryLaneBusyHours','Inbound lane occupied time','lane-hours','Clipped occupied inbound lane-hours'],
 ['exitLaneBusyHours','Outbound lane occupied time','lane-hours','Clipped occupied outbound lane-hours'],
 ['pilotBusyHours','Pilot occupied time','resource-hours','Clipped occupied pilot-hours'],
 ['tugBusyHours','Tug occupied time','resource-hours','Clipped occupied tug-hours'],
 ['quayEquipmentBusyHours','Quay equipment occupied time','resource-hours','Clipped quay working intervals × berth equipment counts'],
 ['rtgUtilPct','RTG calendar utilization','%','Clipped occupied RTG-hours / enabled RTGs × calendar hours'],
 ['headTruckUtilPct','Head-truck calendar utilization','%','Clipped occupied head-truck hours / enabled head trucks × calendar hours'],
 ['entryUtilPct','Inbound lane calendar utilization','%','Clipped occupied lane-hours / enabled entry lanes × calendar hours'],
 ['exitUtilPct','Outbound lane calendar utilization','%','Clipped occupied lane-hours / enabled exit lanes × calendar hours'],
 ['pilotUtilPct','Pilot calendar utilization','%','Clipped busy hours / enabled pilot count × calendar hours'],
 ['tugUtilPct','Tug calendar utilization','%','Clipped busy hours / enabled tug count × calendar hours'],
 ['quayEquipmentUtilPct','Quay equipment calendar utilization','%','Clipped quay working equipment-hours / enabled equipment-hours'],
 ['quayHeldHours','Quay wait for import reception / export availability','berth-hours','Clipped await-yard and await-export phases (shared equipment, stock or linked export deliveries)'],
 ['openVesselWaitHoursAtMonthEnd','Unberthed vessel cumulative wait at cut','vessel-hours','Arrived and unberthed at month-end; right-censored'],
 ['openTruckTimeHoursAtMonthEnd','Open truck cumulative time at cut','truck-hours','Arrived without closed exit at month-end; right-censored'],
 
 ];
 return meta.map(([key,label,unit,formulaOrMethod])=>row('run.'+run.configHash+'.'+key,label,run.metrics[key],unit,null,{sourceId:'run-'+run.configHash,kind:'Simulated',scope,period,formulaOrMethod,dependencies:['assumption.synthetic','assumption.counterfactual',...(/truck|road|queue|gate|lane|approach/i.test(key)?['assumption.transport.v2']:[]),...(/import|export|stock|yard|yor|capacity|throughput/i.test(key)?['assumption.custody.v2']:[])],note:`Model ${run.modelVersion}; seed ${run.scenario.seed}; configuration and assumptions exported separately.`}));
}

export const SCENARIO_INPUT_METADATA:Record<keyof import('./model').Scenario,[string,string,string,string[]]>={
 month:['Case month','month of 2025','Observed reference month, editable choice',[]],
 seed:['Seed','integer','Deterministic keyed draw seed',[]],
 calls:['Vessel workload','calls','Synthetic arrival count; case month preset available',['derived.calls']],
 teu:['Throughput workload','TEU','Synthetic load total; case month preset available',['derived.teu']],
 clustering:['Arrival clustering','% intensity','Fixed-workload timestamp perturbation',[]],
 service:['Service time level','multiplier','Assumed base service multiplier',[]],
 spread:['Service time dispersion','fraction','Assumed keyed duration variability',[]],
 pilots:['Pilot pool','resources','Synthetic resource availability; not case-measured count',[]],
 tugs:['Tug pool','resources','Synthetic resource availability; not case-measured count',[]],
 berths:['Enabled berths','IDs','Scenario availability of case berth IDs',['port.berths']],
 yardCapacity:['Usable yard capacity','% of nominal TEU slots','Assumed available yard slot fraction',['port.yard.capacity']],
 rtgs:['Enabled RTGs','assets','Scenario pool size up to observed total',['equipment.2.0']],
 headTrucks:['Enabled head trucks','assets','Scenario pool size up to observed total',['equipment.4.0']],
 truckDemand:['Truck attempt ratio','multiplier','Synthetic individual import pickup and export delivery attempts per cargo unit; 1 = one visit, less than one may omit requests, above one can duplicate attempts; not case-measured volumes',['assumption.custody.v2']],
 truckClustering:['Truck arrival clustering','% intensity','Synthetic truck timing distribution',[]],
 inLanes:['Enabled inbound lanes','lanes','Scenario pool size up to observed count',['port.inbound']],
 outLanes:['Enabled outbound lanes','lanes','Scenario pool size up to observed count',['port.outbound']],
 ocrLanes:['Enabled OCR lanes','lanes','Scenario OCR subset of active inbound lanes',['digital.ocr']],
 gateSpeed:['Gate service level','multiplier','Assumed check service duration/scaling inputs',[]],
 releaseHours:['Information release latency','h','Explicit modeled readiness delay; not an estimated CEISA fault rate',['digital.ceisa']],
 retrieval:['Yard handover service level','multiplier','Assumed pickup and dropoff duration/scaling inputs',['assumption.custody.v2']],
 dispatch:['Dispatch rule','policy','Synthetic eligible-first or strict-order comparison',[]],
 channelHours:['Daily channel restriction','h/day','Explicit schematic operating stress, not navigation forecast',[]],
 oceanShare:['Ocean-going class mix','% of calls','Assumed share; annual service-type exhibit proxy uses 917 calls',['commercial.calls.shore']]
};
export function scenarioInputEvidence(scenario:import('./model').Scenario,hash:string):EvidenceRecord[]{
 return (Object.keys(SCENARIO_INPUT_METADATA) as (keyof import('./model').Scenario)[]).map(key=>{
 const [label,unit,formulaOrMethod,dependencies]=SCENARIO_INPUT_METADATA[key],v=scenario[key];
 return row('input.'+hash+'.'+key,label,Array.isArray(v)?v.join(', '):v,unit,null,{sourceId:'assumptions-'+hash,kind:'Assumption',scope:'Selected scenario input · '+hash,period:`2025-${String(scenario.month).padStart(2,'0')}`,formulaOrMethod,dependencies,note:'Normalized run input; does not replace case evidence.'});
 });
}
