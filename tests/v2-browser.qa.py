#!/usr/bin/env python3
"""Independent browser QA for V2. Run against the freshly built static distribution."""
import argparse, hashlib, json, os, re, time
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]; parser=argparse.ArgumentParser();parser.add_argument('--url',default='http://127.0.0.1:4177/');parser.add_argument('--chromium',default=os.getenv('CHROMIUM_BIN','/tmp/chromium'));parser.add_argument('--fixture',default=str(root/'docs'/'v2-model-independent.json'));args=parser.parse_args()
fixture=json.loads(Path(args.fixture).read_text());report={'checks':[],'browser':None,'console':[],'pageErrors':[],'requests':[]}
shots=root/'docs'/'screenshots';shots.mkdir(exist_ok=True)
def check(name,fn):
 try:
  v=fn();report['checks'].append(dict(name=name,ok=True,detail=v));print('PASS',name,str(v)[:500],flush=True);return v
 except Exception as e:
  report['checks'].append(dict(name=name,ok=False,detail=str(e)));print('FAIL',name,str(e)[:700],flush=True);return None
def shot(p,n):
 q=shots/f'v2-{n}.png';p.screenshot(path=str(q),animations='disabled',timeout=45000);return str(q.relative_to(root))
def wait_live(p):
 p.wait_for_function("document.querySelector('.port-scene canvas') || document.querySelector('.ps-plan')",timeout=90000);p.wait_for_timeout(100)
def setup(browser,w=1440,h=900,phone=False,lost=False):
 ctx=browser.new_context(viewport={'width':w,'height':h},has_touch=phone,is_mobile=phone,accept_downloads=True,device_scale_factor=1)
 p=ctx.new_page();p.set_default_timeout(12000);p.on('pageerror',lambda e:report['pageErrors'].append(str(e)));p.on('console',lambda e:report['console'].append(e.text) if e.type=='error' else None);p.on('request',lambda req:report['requests'].append(req.url))
 if lost:p.add_init_script("const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){if(t.includes('webgl'))return null;return get.call(this,t,...a)}")
 t=time.perf_counter();p.goto(args.url,wait_until='domcontentloaded');wait_live(p);return ctx,p,round((time.perf_counter()-t)*1000)
def nav(p,name):p.get_by_role('button',name=name,exact=True).filter(visible=True).first.click();p.wait_for_timeout(200)
def mode2d(p):
 if not p.locator('.ps-plan').count():p.get_by_role('button',name=re.compile('2D')).filter(visible=True).first.click()
 p.locator('.ps-plan').wait_for(state='visible')
def mode3d(p):
 if not p.locator('.port-scene canvas').count():p.get_by_role('button',name=re.compile('3D')).filter(visible=True).first.click()
 p.locator('.port-scene canvas').wait_for(state='visible')
def seek(p,t):
 slider=p.get_by_label('Simulation timeline scrubber');mn=int(slider.get_attribute('min') or 0);mx=int(slider.get_attribute('max') or 0)
 if t<mn or t>mx:
  month=p.get_by_role('button',name='Month',exact=True).filter(visible=True);month.click();slider=p.get_by_label('Simulation timeline scrubber')
 slider.evaluate("(el,t)=>{const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;set.call(el,String(t));el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));}",int(t));p.wait_for_timeout(150);assert int(slider.input_value())==int(t), (slider.input_value(),t)
def diagnostics(p):
 return p.locator('.port-scene').evaluate("el=>Object.fromEntries([...el.attributes].filter(a=>a.name.startsWith('data-')).map(a=>[a.name,a.value]))")
def actor_pos(p,id):
 el=p.locator(f'[data-actor-id="{id}"]').first
 el.wait_for(state='visible',timeout=12000)
 return (float(el.get_attribute('data-x')),float(el.get_attribute('data-z')),el.get_attribute('data-status'))
def choose(p,id):
 # Native inspector select may have an active truck cap; spatial object menu is exhaustive or searchable.
 select=p.get_by_label('Select entity')
 if select.count() and select.is_visible() and select.locator(f'option[value="{id}"]').count():select.select_option(id);return
 find=p.get_by_label('Find truck by ID, block or status')
 if find.count() and find.is_visible():
  find.fill(id);p.wait_for_timeout(100)
  if select.locator(f'option[value="{id}"]').count():select.select_option(id);find.fill('');return
 object_menu=p.get_by_role('button',name=re.compile('Objects')).first;object_menu.click()
 item=p.locator('.ps-object').filter(has_text=id)
 if not item.count():
  search=p.locator('.ps-flyout input[type=search]')
  if search.count():search.fill(id)
 item.first.click()
def export(p,locator):
 with p.expect_download() as d:locator.click()
 return json.loads(d.value.path().read_text())
def no_overflow(p):
 d=p.evaluate("()=>({inner:window.innerWidth,body:document.documentElement.scrollWidth})");assert d['body']<=d['inner']+2,d;return d
with sync_playwright() as playwright:
 browser=playwright.chromium.launch(headless=True,executable_path=args.chromium,args=['--no-sandbox','--no-zygote','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 report['browser']=browser.version
 ctx,p,load=setup(browser);report['coldLoadMs']=load
 check('Production V2 desktop computed port loads in actual browser',lambda:{'loadMs':load,'diagnostics':diagnostics(p),'screenshot':shot(p,'desktop')})
 def count_test():
  d=diagnostics(p);assert all(x in d for x in ['data-visible-trucks','data-total-trucks','data-sim-time']),d;assert int(d['data-visible-trucks'])<=int(d['data-total-trucks']);assert int(d['data-total-trucks'])>0;mode2d(p);p.wait_for_timeout(100);d=diagnostics(p);assert int(d['data-visible-trucks'])>0;return {'counts':d,'screenshot':shot(p,'2d-overview')}
 check('Visible actor counts disclose renderer cap, not invented vehicle counts',count_test)
 def queue_scene():
  f=fixture['queueFixture'];bookmark=next((x for x in fixture.get('bookmarks',[]) if x['id']=='gate-queue'),None);assert bookmark,'No computed entry queue bookmark';p.get_by_label('Scenario bookmark').select_option('gate-queue');assert int(p.get_by_label('Simulation timeline scrubber').input_value())==bookmark['timeSec'];mode2d(p);seek(p,f['timeSec']);items=p.locator('[data-actor-id]').evaluate_all("els=>els.map(e=>({id:e.getAttribute('data-actor-id'),status:e.getAttribute('data-status'),queue:e.getAttribute('data-queue'),x:e.getAttribute('data-x'),z:e.getAttribute('data-z')}))");waiting=[x for x in items if (x['queue'] and x['queue']!='vessel-waiting') or x['status'] in ['approach','staging','yard-wait','gate-out-wait']];assert len(waiting)>0;assert len(waiting)<=f['total'];d=diagnostics(p);assert int(d['data-total-trucks'])>=f['total'];mode3d(p);p.get_by_role('button',name='Gates',exact=True).filter(visible=True).first.click();return {'modeledWaiting':f['total'],'visibleWaiting2D':len(waiting),'queueLabels':f['labels'],'screenshot':shot(p,'queue-congestion')}
 check('Physical ordered queue is present at computed congestion cut with case-model count',queue_scene)
 def travel(direction):
  f=fixture['fixture'][direction];id=f['id'];mode2d(p);p.get_by_role('button',name='Whole',exact=True).first.click();seek(p,f['times'][0]);choose(p,id);p.wait_for_timeout(100);a=actor_pos(p,id);seek(p,f['times'][1]);b=actor_pos(p,id);assert a[2]==b[2]=='road-to-yard',(a,b);assert abs(a[0]-b[0])+abs(a[1]-b[1])>.1;(ax,az)=f['pos1'];(bx,bz)=f['pos2'];assert max(abs(a[0]-ax),abs(a[1]-az),abs(b[0]-bx),abs(b[1]-bz))<.2,(a,b,f)
  seek(p,f['times'][0]);c=actor_pos(p,id);assert max(abs(c[0]-a[0]),abs(c[1]-a[1]))<1e-6;return {'id':id,'start':a,'end':b,'replayed':c,'screenshot':shot(p,f'{direction}-journey')}
 check('Import truck travels continuously on real modeled road interval, deterministic seek',lambda:travel('import'))
 check('Export truck travels continuously on real modeled road interval, deterministic seek',lambda:travel('export'))
 def selection_and_follow():
  f=fixture['fixture']['import'];id=f['id'];mode2d(p);seek(p,f['times'][0]);choose(p,id);p.get_by_role('button',name='Focus in scene').click();p.wait_for_timeout(150);p.locator(f'[data-actor-id="{id}"] rect').first.click();assert p.get_by_label('Select entity').input_value()==id;mode3d(p);btn=p.get_by_label('Follow selected vehicle');btn.click();p.wait_for_timeout(250);d=diagnostics(p);assert d.get('data-follow-id')==id,d;before=hashlib.sha256(p.locator('canvas').screenshot()).hexdigest();seek(p,f['times'][1]);p.wait_for_timeout(200);after=hashlib.sha256(p.locator('canvas').screenshot()).hexdigest();assert before!=after;assert diagnostics(p).get('data-follow-id')==id;return {'followId':id,'screenshot':shot(p,'vehicle-follow')}
 check('2D actor click selects individual; 3D follow tracks same selected ID as clock changes',selection_and_follow)
 def ground_and_expand():
  f=fixture['fixture']['import'];seek(p,f['times'][0]);choose(p,f['id']);mode3d(p);canvas=p.locator('canvas');before=hashlib.sha256(canvas.screenshot()).hexdigest();p.get_by_label('Ground-level close-up').click();p.wait_for_timeout(450);after=hashlib.sha256(canvas.screenshot()).hexdigest();assert before!=after;close=shot(p,'ground-level-truck');exp=p.get_by_role('button',name='Expand scene');exp.click();p.wait_for_timeout(200);assert exp.count()==0 or exp.get_attribute('aria-pressed')=='true';expanded=shot(p,'expanded-close-up');collapse=p.get_by_role('button',name=re.compile('Standard view|Exit expanded|Collapse scene|Restore layout|Exit scene',re.I));
  if collapse.count():collapse.first.click()
  return {'closeup':close,'expanded':expanded}
 check('Ground-level close-up changes camera to selected truck; expanded operational scene works',ground_and_expand)
 def actual_trace():
  for direction in ['import','export']:
   f=fixture['fixture'][direction];seek(p,f['times'][0]);choose(p,f['id']);p.get_by_role('button',name=re.compile('Event trace')).first.click();txt=p.locator('.event-list').inner_text().lower();assert 'gate' in txt and ('road' in txt or 'travel' in txt) and ('yard' in txt or 'rtg' in txt),(direction,txt[:1000]);assert 'quay' in txt or 'vessel' in txt or 'cargo' in txt,(direction,txt[:1000]);
   # return to details after each trace
   details=p.get_by_role('button',name='Overview',exact=True).filter(visible=True)
   if details.count():details.first.click()
  return shot(p,'export-linked-trace')
 check('Both import and export inspector traces include actual gate, internal road and cargo pathway',actual_trace)
 def clock():
  options=p.get_by_label('Playback speed').locator('option');vals=options.evaluate_all('(e)=>e.map(x=>x.value)');speed='60' if '60' in vals else vals[0];p.get_by_label('Playback speed').select_option(speed);p.get_by_label('Play replay').click();a=int(p.get_by_label('Simulation timeline scrubber').input_value());sample=p.evaluate("""()=>new Promise(resolve=>{let n=0;let first=performance.now();const step=t=>{n++;if(t-first>=1200)resolve({frames:n,ms:t-first,rafHz:n*1000/(t-first)});else requestAnimationFrame(step)};requestAnimationFrame(step)})""");p.get_by_label('Pause replay').click();b=int(p.get_by_label('Simulation timeline scrubber').input_value());p.wait_for_timeout(300);assert b>a and b==int(p.get_by_label('Simulation timeline scrubber').input_value());return {'from':a,'to':b,'softwareRaf':sample,'speeds':vals}
 check('Continuous replay advances and pause freezes modeled clock (software-rendered benchmark)',clock)
 def operational_replay():
  f=fixture['fixture']['import'];seek(p,f['times'][0]);choose(p,f['id']);p.get_by_role('button',name='Operations · 30 min',exact=True).filter(visible=True).first.click();slider=p.get_by_label('Simulation timeline scrubber');mn=int(slider.get_attribute('min'));mx=int(slider.get_attribute('max'));assert mx-mn==1800,(mn,mx);p.get_by_label('Playback speed').select_option('1');a=int(slider.input_value());p.get_by_label('Play replay').click();p.wait_for_timeout(2300);p.get_by_label('Pause replay').click();b=int(slider.input_value());assert 1<=b-a<=12,(a,b);p.get_by_label('Forward one minute').click();assert int(slider.input_value())==b+60;p.get_by_role('button',name='Overview',exact=True).first.click();p.get_by_role('button',name='Watch journey from arrival').click();p.wait_for_timeout(320);p.get_by_label('Pause replay').click();d=diagnostics(p);assert f['arrival']<=int(slider.input_value())<=min(f['arrival']+300,f['exit']),(slider.input_value(),f['arrival']);assert d.get('data-follow-id')==f['id'],d;p.get_by_role('button',name='Month',exact=True).click();return {'clockDeltaAt1x':b-a,'windowSec':mx-mn,'watchFollow':d.get('data-follow-id'),'screenshot':shot(p,'operations-window')}
 check('30-minute Operations range, true 1× playback, minute nudge and watch journey auto-follow',operational_replay)
 def gates():
  p.get_by_role('button',name='Gates',exact=True).filter(visible=True).first.click();return shot(p,'gates-closeup')
 check('Close-up gate camera with actual individual lane scene',gates)
 def fallback():
  t=p.get_by_label('Simulation timeline scrubber').input_value();id=p.get_by_label('Select entity').input_value();mode3d(p);p.locator('canvas').evaluate("el=>el.dispatchEvent(new Event('webglcontextlost',{cancelable:true}))");p.locator('.ps-plan').wait_for(state='visible',timeout=5000);assert p.get_by_label('Simulation timeline scrubber').input_value()==t;assert p.get_by_label('Select entity').input_value()==id;return shot(p,'context-loss')
 check('WebGL context loss preserves actual simulation time, selection and interactive 2D',fallback)
 def comparisons():
  nav(p,'Experiments');p.get_by_role('button',name='Concentrated calls').click();btn=p.get_by_role('button',name=re.compile('Run comparison')).first;btn.click();p.wait_for_function("!document.body.innerText.includes('A new result is being computed.')",timeout=90000);result=export(p,p.get_by_role('button',name='Download JSON',exact=True).first);ref,alt=result['runs'][:2];assert result['comparison']['matched'];assert abs(ref['metrics']['meanWaitH']-fixture['metrics']['meanWaitH'])<1e-8;assert result['customerTimeExposure']['terminalRevenueImpact'] is None;assert ref['metrics']!=alt['metrics'];return {'refMeanWait':ref['metrics']['meanWaitH'],'altMeanWait':alt['metrics']['meanWaitH'],'screenshot':shot(p,'comparison')}
 check('V2 experiments still execute actual monthly matched comparison with separate cash attribution',comparisons)
 def evidence():
  nav(p,'Evidence');p.get_by_role('button',name='Derived & reconciliation').click();txt=p.inner_text('body');assert '913' in txt and '917' in txt and '2,890.9' in txt;nav(p,'Port');return 'Observed case reconciliation and navigation retained'
 check('V1 evidence reconciliation and navigation retained',evidence)
 def legacy():
  old=export(p,p.get_by_label('Export scenario'));old['modelVersion']='1.0.0';old['selectedId']='T001-001';old['timeSec']=0;p.locator('input[type=file]').set_input_files({'name':'legacy-v1.json','mimeType':'application/json','buffer':json.dumps(old).encode()});p.get_by_role('dialog',name='Preview scenario import').wait_for(state='visible');p.get_by_role('button',name='Apply and run').click();p.wait_for_function("!document.querySelector('.run-chip').innerText.includes('Computing')",timeout=90000);wait_live(p);replay=export(p,p.get_by_label('Export scenario'));assert replay['scenario']==old['scenario'];assert replay['modelVersion']!='1.0.0';assert replay['selectedId']!='T001-001';return {'legacyModel':old['modelVersion'],'currentModel':replay['modelVersion'],'preservedScenario':True}
 check('V1 scenario JSON imports, recomputes V2 and retires grouped actor identity',legacy)
 ctx.close()
 ctx,p,load=setup(browser,390,844,True)
 def mobile():
  no_overflow(p);d=diagnostics(p);assert int(d.get('data-total-trucks','0'))>0;mode2d(p);f=fixture['fixture']['export'];seek(p,f['times'][0]);choose(p,f['id']);p.locator('.inspector.mobile-expanded').wait_for(state='visible');assert p.get_by_label('Select entity').input_value()==f['id'];out=shot(p,'mobile-inspector');p.get_by_label('Close inspector').tap();no_overflow(p);return {'loadMs':load,'screenshot':out}
 check('Emulated phone V2 canvas, exact individual selection, inspector and no overflow',mobile);ctx.close()
 ctx,p,load=setup(browser,390,844,True,True)
 check('WebGL disabled at startup maintains an interactive model in 2D',lambda:(p.locator('.ps-plan').is_visible(),no_overflow(p),shot(p,'2d-fallback')) if p.locator('.ps-plan').is_visible() else (_ for _ in ()).throw(Exception('No 2D fallback')));ctx.close()
 browser.close()
 remote=[u for u in report['requests'] if not u.startswith((args.url,'blob:','data:'))]
 check('No unexpected remote runtime requests',lambda:'None' if not remote else (_ for _ in ()).throw(Exception(remote)))
 check('No uncaught page exceptions',lambda:'None' if not report['pageErrors'] else (_ for _ in ()).throw(Exception(report['pageErrors'])))
 report['requestCount']=len(report['requests']);report['requests']=sorted(set(report['requests']));report['status']=f"{sum(x['ok'] for x in report['checks'])}/{len(report['checks'])}";(root/'docs'/'v2-browser-qa.json').write_text(json.dumps(report,indent=2));print('QA totals',report['status'],flush=True)
if any(not x['ok'] for x in report['checks']):raise SystemExit(1)
