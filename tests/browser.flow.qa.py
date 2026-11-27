#!/usr/bin/env python3
"""Production-browser functional and stress QA; offline loopback only."""
import argparse,json,os,time,hashlib,re,tempfile
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright,expect
root=Path(__file__).resolve().parents[1]
arg=argparse.ArgumentParser();arg.add_argument('--url',default='http://127.0.0.1:4173');arg.add_argument('--chromium',default=os.environ.get('CHROMIUM_BIN','/tmp/chromium'));arg.add_argument('--round',type=int,default=3);args=arg.parse_args()
report={'round':args.round,'checks':[],'errors':[],'requests':[]}
def check(name,run):
 try:
  detail=run();report['checks'].append({'name':name,'ok':True,'detail':detail});print('PASS',name,detail,flush=True);return detail
 except Exception as exc:
  report['checks'].append({'name':name,'ok':False,'detail':str(exc)});print('FAIL',name,str(exc)[:1200],flush=True)

def screenshot(p,name):
 path=root/'docs'/'screenshots'/f'round{args.round}-{name}.png';p.screenshot(path=str(path),animations='disabled',timeout=25000);return str(path.relative_to(root))
def wait_live(p):
 p.locator('.port-scene').wait_for(state='visible',timeout=25000);p.wait_for_function("document.querySelector('.port-scene canvas') || document.querySelector('.ps-plan')",timeout=25000);p.wait_for_timeout(300)
def nav(p,name):
 p.get_by_role('button',name=name,exact=True).filter(visible=True).first.click();p.wait_for_timeout(250)
def no_overflow(p):
 return p.evaluate("""()=>{const w=document.documentElement.scrollWidth;if(w>innerWidth+1)throw Error(`horizontal overflow ${w}>${innerWidth}`);return {viewport:[innerWidth,innerHeight],width:w}}""")
def download(p,button):
 with p.expect_download() as d:button.click()
 return json.loads(d.value.path().read_text())

def page_setup(browser,vp,phone=False,no_webgl=False):
 ctx=browser.new_context(viewport={'width':vp[0],'height':vp[1]},device_scale_factor=1,is_mobile=phone,has_touch=phone,accept_downloads=True,reduced_motion='reduce' if no_webgl else 'no-preference')
 if no_webgl:ctx.add_init_script("const old=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){if(t.startsWith('webgl')||t==='experimental-webgl')return null;return old.call(this,t,...args)}")
 p=ctx.new_page();p.set_default_timeout(10000);p.on('pageerror',lambda e:report['errors'].append(str(e)));p.on('console',lambda m:report['errors'].append('[console] '+m.text) if m.type=='error' else None);p.on('request',lambda r:report['requests'].append(r.url));start=time.perf_counter();p.goto(args.url,wait_until='domcontentloaded');wait_live(p);print('Live after',round((time.perf_counter()-start)*1000),'ms',vp,flush=True);return ctx,p
flags=['--no-sandbox','--disable-dev-shm-usage','--no-zygote','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
with sync_playwright() as playwright:
 browser=playwright.chromium.launch(headless=True,executable_path=args.chromium,args=flags)
 report['browser']=browser.version
 ctx,p=page_setup(browser,(1440,900));baseline=p.locator('.run-chip').inner_text()
 def port_bookmark():
  p.get_by_label('Scenario bookmark').select_option('incompatible');p.wait_for_timeout(250)
  inspector=p.get_by_role('complementary',name='Entity inspector');text=inspector.inner_text()
  assert 'waiting' in text.lower() and 'Unassigned at cut' in text and 'All eligible berths occupied or reserved' in text
  assert p.get_by_label('Select entity').input_value()=='V005'
  p.get_by_label('Select entity').select_option('B2');assert 'Idle ≠ eligible' in inspector.inner_text();assert 'open' in inspector.inner_text().lower()
  p.get_by_label('Select entity').select_option('V005');p.get_by_role('button',name='Focus in scene').click();return screenshot(p,'selected-vessel')
 check('Bookmark waiting V005 and actual open B2, explicit focus',port_bookmark)
 def clock():
  slider=p.get_by_label('Simulation timeline scrubber');a=int(slider.input_value());p.get_by_label('Next event').click();b=int(slider.input_value());assert b>a;p.get_by_label('Previous event').click();assert int(slider.input_value())==a;p.get_by_label('Playback speed').select_option('3600');p.get_by_label('Play replay').click();p.wait_for_timeout(450);p.get_by_label('Pause replay').click();c=int(slider.input_value());p.wait_for_timeout(500);assert c>a and int(slider.input_value())==c;return {'before':a,'next':b,'paused':c}
 check('Timeline next/previous/play/pause preserve clock semantics',clock)
 def trace():
  p.get_by_label('Scenario bookmark').select_option('linked-truck');p.wait_for_timeout(200);p.get_by_role('button',name=re.compile('Event trace')).click();txt=p.locator('.event-list').inner_text().lower();assert 'quay' in txt and 'yard receipt' in txt and 'cargo release ready' in txt;assert 'yard retrieval' in txt and 'gate in' in txt;return screenshot(p,'linked-truck')
 check('Linked cargo pickup inspector includes quay through release, gate and retrieval',trace)
 def planar():
  p.get_by_role('button',name=re.compile('2D')).click();p.locator('.ps-plan').wait_for(state='visible');p.get_by_role('button',name=re.compile('B2, 350')).first.press('Enter');assert p.get_by_label('Select entity').input_value()=='B2';return screenshot(p,'interactive-2d')
 check('Interactive 2D supports keyboard selection',planar)
 baseline_export=check('Replayable scenario download',lambda:download(p,p.get_by_label('Export scenario')))
 def scenarios():
  nav(p,'Experiments');p.get_by_role('button',name='Concentrated calls').click();assert 'Draft differs' in p.inner_text('body');p.get_by_role('button',name=re.compile('Run comparison')).click();p.get_by_role('button',name=re.compile('Run comparison')).wait_for(state='visible',timeout=25000);p.wait_for_function("!document.body.innerText.includes('A new result is being computed.')",timeout=25000)
  result=download(p,p.get_by_role('button',name='Download JSON',exact=True));print('Comparison export keys',list(result.keys()),flush=True)
  assert result['comparison']['matched'] and result['runs'][0]['scenario']['calls']==result['runs'][1]['scenario']['calls']==95; assert abs(result['runs'][0]['metrics']['meanWaitH']-5.278707602339181)<1e-8; assert abs(result['runs'][1]['metrics']['meanWaitH']-5.844315789473682)<1e-8; assert result['customerTimeExposure']['terminalRevenueImpact'] is None; assert 'Matched workload' in p.inner_text('body');assert 'Not estimated' in p.inner_text('body');p.get_by_label('Branch name').fill('Clustered QA');p.get_by_role('button',name='Capture last result').click();assert 'Clustered QA' in p.inner_text('body');
  return {'exportSections':list(result.keys()),'screenshot':screenshot(p,'comparison')}
 check('Run counterfactual, inspect matched result, branch, export comparison',scenarios)
 def cancel():
  p.locator('#exp-num-calls').fill('150');p.locator('#exp-num-calls').blur();p.locator('#exp-num-teu').fill('350000');p.locator('#exp-num-teu').blur();p.get_by_role('button',name=re.compile('Run comparison')).click();p.get_by_role('button',name='Cancel pending run').click(timeout=3000);p.wait_for_timeout(350);assert p.get_by_role('button',name=re.compile('Run comparison')).is_enabled();assert 'Draft differs' in p.inner_text('body');return 'Retained last successful result'
 check('Cancellation and last result retain draft',cancel)
 def issues():
  nav(p,'Issues');p.get_by_role('button',name='Operational attention').click();assert p.get_by_role('button',name='Operational attention').get_attribute('aria-pressed')=='true';p.locator('.ev-pin').first.click();p.get_by_text(re.compile('Pinned only')).first.click();assert '1 matching issue' in p.inner_text('body');return screenshot(p,'issue-filter')
 check('Issue mode, pin and pinned-only filter',issues)
 def evidence():
  nav(p,'Evidence');p.get_by_role('button',name='Derived & reconciliation').click();text=p.inner_text('body');assert '913' in text and '917' in text and '2,890.9' in text;p.get_by_role('button',name='Scenario lenses').click();assert 'Unavailable' in p.inner_text('body');p.get_by_role('button',name='Source register').click();assert 'Source register' in p.inner_text('body');data=download(p,p.get_by_role('button',name=re.compile('Export evidence')));assert len(data['register'])>100;return {'records':len(data['register']),'version':data['version']}
 check('Evidence reconciliation, unavailable cost, source register and export',evidence)
 def import_export():
  assert baseline_export
  nav(p,'Port');inp=p.locator('input[type=file]');bad={**baseline_export,'schemaVersion':999};inp.set_input_files({'name':'bad.json','mimeType':'application/json','buffer':json.dumps(bad).encode()});p.get_by_text(re.compile('Import rejected')).wait_for(state='visible');p.get_by_label('Dismiss message').click();inp.set_input_files({'name':'good.json','mimeType':'application/json','buffer':json.dumps(baseline_export).encode()});p.get_by_role('dialog',name='Preview scenario import').wait_for(state='visible');p.get_by_role('button',name='Apply and run').click();p.wait_for_function("!document.querySelector('.run-chip').innerText.includes('Computing')",timeout=25000);assert p.locator('.run-chip').inner_text()==baseline
  p.get_by_label('Save scenario').click();p.reload(wait_until='domcontentloaded');wait_live(p);assert p.locator('.run-chip').inner_text()==baseline;reexport=download(p,p.get_by_label('Export scenario'));assert reexport['scenario']==baseline_export['scenario'];return {'scenario':reexport['scenario'],'version':reexport['caseRevision']}
 check('Invalid import rejected, valid scenario round-trip/reload preserves normalized configuration',import_export)
 check('Desktop no unnamed clickable button',lambda:p.evaluate("""()=>{const bad=[...document.querySelectorAll('button')].filter(b=>b.offsetWidth>0&&!b.innerText.trim()&&!b.getAttribute('aria-label')&&!b.title);if(bad.length)throw Error(bad.map(x=>x.outerHTML).join(' '));return 'All visible buttons have a name or title'}"""));ctx.close()
 for width,height in [(360,800),(390,844),(412,915),(844,390)]:
  ctx,p=page_setup(browser,(width,height),phone=True)
  check(f'Mobile {width}x{height} actual model + WebGL ready',lambda:(no_overflow(p),screenshot(p,f'mobile-{width}x{height}')))
  if width==390:
   def touch_and_sheet():
    canvas=p.locator('canvas');box=canvas.bounding_box();assert box and box['width']>250;before=hashlib.sha256(canvas.screenshot()).hexdigest();cdp=ctx.new_cdp_session(p);cx=box['x']+box['width']/2;cy=box['y']+box['height']/2
    cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':cx-25,'y':cy},{'x':cx+25,'y':cy}]})
    cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':cx-55,'y':cy},{'x':cx+55,'y':cy}]});cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});p.wait_for_timeout(300);after=hashlib.sha256(canvas.screenshot()).hexdigest();assert before!=after
    p.get_by_role('button',name=re.compile('Objects')).tap();item=p.locator('.ps-object').filter(has_text='V061').first;item.tap();p.locator('.inspector.mobile-expanded').wait_for(state='visible');assert p.get_by_label('Select entity').input_value()=='V061';out=screenshot(p,'mobile-inspector');p.get_by_label('Close inspector').tap();assert not p.locator('.inspector.mobile-expanded').count();p.get_by_role('button',name=re.compile('2D')).tap();p.locator('.ps-plan').wait_for(state='visible');return out
   check('Touch pinch changes 3D camera; actor menu opens and dismisses mobile sheet; 2D toggles',touch_and_sheet)
  for name in ['Issues','Experiments','Evidence']:
   check(f'Mobile {width}x{height} {name} layout',lambda name=name:(nav(p,name),no_overflow(p)))
  ctx.close()
 ctx,p=page_setup(browser,(390,844),phone=True,no_webgl=True)
 check('WebGL disabled automatically retains real model via interactive 2D',lambda:(expect(p.locator('.ps-plan')).to_be_visible(),expect(p.get_by_role('button',name='Retry 3D')).to_be_visible(),screenshot(p,'automatic-2d-fallback')))
 ctx.close();browser.close()
 remote=[u for u in report['requests'] if not u.startswith((args.url,'blob:','data:'))]
 check('No external runtime requests',lambda: (_ for _ in ()).throw(Exception(remote)) if remote else 'Offline runtime confirmed');report['unexpectedRemote']=remote
 report['pageErrors']=report['errors'];(root/'docs'/f'qa-round{args.round}-flows.json').write_text(json.dumps(report,indent=2));print('Total',sum(x['ok'] for x in report['checks']),'/',len(report['checks']), 'page errors',report['errors'],flush=True)
