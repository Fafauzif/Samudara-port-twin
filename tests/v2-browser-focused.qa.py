#!/usr/bin/env python3
"""Focused second-pass browser retest of 2D click, follow, slow clock and migration."""
import argparse,hashlib,json,os,re,time
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];ap=argparse.ArgumentParser();ap.add_argument('--url',default='http://127.0.0.1:4177/');ap.add_argument('--chromium',default=os.getenv('CHROMIUM_BIN','/tmp/chromium'));args=ap.parse_args();fixture=json.loads((root/'docs/v2-model-independent.json').read_text());f=fixture['fixture']['import'];id=f['id']
report={'checks':[],'requests':[],'pageErrors':[]}
def check(n,fn):
 try:
  x=fn();report['checks'].append(dict(name=n,ok=True,detail=x));print('PASS',n,x,flush=True)
 except Exception as e:
  report['checks'].append(dict(name=n,ok=False,detail=str(e)));print('FAIL',n,str(e),flush=True)
def shot(p,name):
 dest=root/'docs'/'screenshots'/f'v2-{name}.png';p.screenshot(path=str(dest),timeout=30000,animations='disabled');return str(dest.relative_to(root))
def data(p):return p.locator('.port-scene').evaluate("el=>Object.fromEntries([...el.attributes].filter(a=>a.name.startsWith('data-')).map(a=>[a.name,a.value]))")
def select(p,id): 
 s=p.get_by_label('Select entity');search=p.get_by_label('Find truck by ID, block or status')
 if not s.locator(f'option[value="{id}"]').count():search.fill(id);p.wait_for_timeout(120)
 s.select_option(id)
def seek(p,t):
 l=p.get_by_label('Simulation timeline scrubber')
 if t<int(l.get_attribute('min') or 0) or t>int(l.get_attribute('max') or 0):p.get_by_role('button',name='Month',exact=True).click()
 l.evaluate("(el,t)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,String(t));el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));}",t);p.wait_for_timeout(100);assert int(l.input_value())==t,(l.input_value(),t)
def mode(p,name):
 p.get_by_role('button',name=re.compile(name)).filter(visible=True).first.click();p.wait_for_timeout(150)
def live(p):p.wait_for_function("document.querySelector('.port-scene canvas') || document.querySelector('.ps-plan')",timeout=90000)
with sync_playwright() as w:
 browser=w.chromium.launch(headless=True,executable_path=args.chromium,args=['--no-sandbox','--no-zygote','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 ctx=browser.new_context(viewport={'width':1440,'height':900},accept_downloads=True);p=ctx.new_page();p.set_default_timeout(15000);p.on('pageerror',lambda e:report['pageErrors'].append(str(e)));p.on('request',lambda x:report['requests'].append(x.url));start=time.perf_counter();p.goto(args.url,wait_until='domcontentloaded');live(p);report['loadMs']=round((time.perf_counter()-start)*1000)
 def follow():
  mode(p,'2D');seek(p,f['times'][0]);select(p,id);p.get_by_role('button',name='Focus in scene').click();p.wait_for_timeout(200);sel=p.get_by_label('Select entity');sel.select_option('');assert sel.input_value()==''
  el=p.locator(f'[data-actor-id="{id}"] rect').first;el.click(timeout=15000);assert sel.input_value()==id,sel.input_value();mode(p,'3D');btn=p.get_by_label('Follow selected vehicle');btn.click();p.wait_for_timeout(200);assert data(p).get('data-follow-id')==id,data(p);a=hashlib.sha256(p.locator('canvas').screenshot()).hexdigest();seek(p,f['times'][1]);p.wait_for_timeout(200);b=hashlib.sha256(p.locator('canvas').screenshot()).hexdigest();assert b!=a;assert data(p).get('data-follow-id')==id;return {'actor':id,'followId':data(p).get('data-follow-id'),'screenshot':shot(p,'vehicle-follow')}
 check('Focused physical 2D actor click selects actual individual; following camera moves with it',follow)
 def ops():
  mode(p,'2D');seek(p,f['times'][0]);select(p,id);slider=p.get_by_label('Simulation timeline scrubber');p.get_by_role('button',name='Operations · 30 min',exact=True).click();mn,mx=int(slider.get_attribute('min')),int(slider.get_attribute('max'));assert mx-mn==1800,(mn,mx);p.get_by_label('Playback speed').select_option('1');a=int(slider.input_value());wall=time.perf_counter();p.get_by_label('Play replay').click();p.wait_for_timeout(2600);p.get_by_label('Pause replay').click();b=int(slider.input_value());real=time.perf_counter()-wall;assert 1<=b-a<=real+1,(a,b,real);p.get_by_label('Forward one minute').click();assert int(slider.input_value())==b+60,(slider.input_value(),b);p.get_by_role('button',name='Overview',exact=True).first.click();p.get_by_role('button',name='Watch journey from arrival').click();p.wait_for_function(f"document.querySelector('.port-scene')?.dataset.followId === '{id}'",timeout=10000);p.get_by_label('Pause replay').click();watched=int(slider.input_value());assert f['arrival']<=watched<=min(f['arrival']+300,f['exit']),(watched,f['arrival'],f['exit']);assert int(slider.get_attribute('max'))-int(slider.get_attribute('min'))==1800;return {'scopeSec':1800,'clockDeltaAt1x':b-a,'wallSeconds':round(real,2),'nudge':60,'watchTime':watched,'arrival':f['arrival'],'followId':data(p).get('data-follow-id'),'screenshot':shot(p,'operations-window')}
 check('30-minute replay, 1× clock, minute nudge and Watch journey from arrival follow',ops)
 def migrate():
  with p.expect_download() as d:p.get_by_label('Export scenario').click()
  old=json.loads(d.value.path().read_text());old['modelVersion']='1.0.0';old['selectedId']='T001-001';old['timeSec']=0
  p.locator('input[type=file]').set_input_files({'name':'legacy-v1.json','mimeType':'application/json','buffer':json.dumps(old).encode()});p.get_by_role('dialog',name='Preview scenario import').wait_for(state='visible')
  p.get_by_role('button',name='Apply and run').click();p.wait_for_function("!document.querySelector('.run-chip').innerText.includes('Computing')",timeout=90000);live(p)
  with p.expect_download() as d:p.get_by_label('Export scenario').click()
  replay=json.loads(d.value.path().read_text());assert replay['scenario']==old['scenario'];assert replay['modelVersion']=='2.0.0';assert replay['selectedId']!='T001-001';return {'modelVersion':replay['modelVersion'],'sameScenario':True,'retiredGroupedId':True}
 check('Valid V1 scenario JSON migration preserves inputs, recomputes V2, retires grouped selection',migrate)
 ctx.close();browser.close()
 report['status']=f"{sum(x['ok'] for x in report['checks'])}/{len(report['checks'])}";(root/'docs'/'v2-browser-focused-qa.json').write_text(json.dumps(report,indent=2));print('Focused QA',report['status'],flush=True)
 if any(not x['ok'] for x in report['checks']):raise SystemExit(1)
