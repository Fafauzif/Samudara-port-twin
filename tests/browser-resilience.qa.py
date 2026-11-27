#!/usr/bin/env python3
"""Skeptical release checks: actual runtime resilience and ledger-linked UI outputs."""
import argparse,json,os,hashlib,re,time
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
root=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser();parser.add_argument('--url',default='http://127.0.0.1:4173/port-twin/');parser.add_argument('--chromium',default=os.getenv('CHROMIUM_BIN','/tmp/chromium'));args=parser.parse_args()
report={'checks':[],'console':[],'uncaught':[],'requests':[]}
def check(name,fn):
 try:
  detail=fn();print('PASS',name,detail,flush=True);report['checks'].append({'name':name,'ok':True,'detail':detail})
 except Exception as e:
  print('FAIL',name,str(e)[:500],flush=True);report['checks'].append({'name':name,'ok':False,'detail':str(e)})
def live(p):
 p.wait_for_function("document.querySelector('.port-scene canvas') || document.querySelector('.ps-plan')",timeout=25000);p.wait_for_timeout(200)
def savepic(p,name):
 path=root/'docs'/'screenshots'/f'round4-{name}.png';p.screenshot(path=str(path),animations='disabled',timeout=25000);return str(path.relative_to(root))
def nav(p,name):p.get_by_role('button',name=name,exact=True).filter(visible=True).first.click();p.wait_for_timeout(200)
def export(p,name):
 with p.expect_download() as d:p.get_by_role('button',name=name,exact=True).first.click()
 return json.loads(d.value.path().read_text())
def new(browser,phone=False):
 ctx=browser.new_context(viewport={'width':390 if phone else 1440,'height':844 if phone else 900},has_touch=phone,is_mobile=phone,accept_downloads=True,device_scale_factor=1)
 p=ctx.new_page();p.set_default_timeout(10000);p.on('pageerror',lambda e:report['uncaught'].append(str(e)));p.on('console',lambda e:report['console'].append(e.text) if e.type=='error' else None);p.on('request',lambda r:report['requests'].append(r.url));t=time.perf_counter();p.goto(args.url,wait_until='domcontentloaded');live(p);return ctx,p,round((time.perf_counter()-t)*1000)
with sync_playwright() as playwright:
 browser=playwright.chromium.launch(headless=True,executable_path=args.chromium,args=['--no-sandbox','--no-zygote','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 report['browser']=browser.version
 ctx,p,load=new(browser);initial=p.locator('.run-chip').inner_text();report['coldLoadMs']=load
 check('Production static nested-subpath cold load with computed bookmark',lambda:{'loadMs':load,'run':initial,'screenshot':savepic(p,'desktop')})
 def raf():
  p.get_by_label('Playback speed').select_option('3600');p.get_by_label('Play replay').click();sample=p.evaluate("""()=>new Promise(resolve=>{let count=0;const start=performance.now();const tick=t=>{count++;if(t-start>=1500)resolve({frames:count,milliseconds:t-start,rafHz:count*1000/(t-start)});else requestAnimationFrame(tick)};requestAnimationFrame(tick)})""");p.get_by_label('Pause replay').click();return sample
 check('Software Chromium rAF sample during active replay (not hardware FPS)',raf)
 def trace():
  p.get_by_label('Scenario bookmark').select_option('linked-truck');p.get_by_role('button',name=re.compile('Event trace')).click();txt=p.locator('.event-list').inner_text().lower();required=['quay','yard receipt','cargo release ready','gate in','yard retrieval'];assert all(x in txt for x in required),txt[:1200];return savepic(p,'linked-truck')
 check('Round 3 linked trace retest with actual event labels',trace)
 def actual_loss():
  t=p.get_by_label('Simulation timeline scrubber').input_value();entity=p.get_by_label('Select entity').input_value();p.locator('canvas').evaluate("el=>el.dispatchEvent(new Event('webglcontextlost',{cancelable:true}))");p.locator('.ps-plan').wait_for(state='visible',timeout=5000);assert p.get_by_label('Simulation timeline scrubber').input_value()==t;assert p.get_by_label('Select entity').input_value()==entity;return savepic(p,'context-loss')
 check('Actual WebGL context-loss event switches to 2D and preserves time/selection',actual_loss)
 def worker_failure():
  nav(p,'Experiments');p.get_by_role('button',name='Concentrated calls').click();p.evaluate("()=>{window.Worker=class {constructor(){throw Error('simulated worker failure')}}}");p.get_by_role('button',name=re.compile('Run comparison')).first.click();p.get_by_text(re.compile('Cannot start local simulation worker')).wait_for(state='visible');assert p.get_by_role('button',name=re.compile('Run comparison')).first.is_enabled();assert 'Reference vs selected run' in p.inner_text('body');return 'Recoverable local worker failure, prior result visible'
 check('Worker failure does not wipe last successful result',worker_failure)
 def storage():
  p.evaluate("()=>{Storage.prototype.setItem=function(){throw new Error('quota test')}}" );p.get_by_label('Save scenario').click();p.get_by_text(re.compile('Local storage unavailable')).wait_for(state='visible');return 'Save reports quota failure and points to JSON export'
 check('Storage quota exception gracefully handled',storage);ctx.close()
 ctx,p,load=new(browser)
 def matched():
  nav(p,'Experiments');p.get_by_role('button',name='Concentrated calls').click();btn=p.get_by_role('button',name=re.compile('Run comparison')).first;btn.click();p.wait_for_function("!document.body.innerText.includes('A new result is being computed.')",timeout=25000);result=export(p,'Download JSON');r,s=result['runs'][:2];expected=(5.278707602339181,5.844315789473682);actual=(r['metrics']['meanWaitH'],s['metrics']['meanWaitH']);assert all(abs(a-b)<1e-8 for a,b in zip(expected,actual)),actual;assert result['comparison']['matched'];assert result['customerTimeExposure']['terminalRevenueImpact'] is None;assert result['customerTimeExposure']['carrier']['deltaIDR'] is None;return {'expected':expected,'actual':actual,'delta':actual[1]-actual[0],'revenue':None,'screenshot':savepic(p,'comparison')}
 check('Independent model vs browser export exact match; no invented operator cash',matched)
 def subpath():
  nav(p,'Evidence');p.reload(wait_until='domcontentloaded');p.get_by_role('heading',name='Evidence room').wait_for(state='visible');assert p.url.endswith('#evidence');return p.url
 check('Reload on nested static subpath preserves hash route',subpath)
 ctx.close()
 ctx,p,load=new(browser,True)
 def mobile():
  # Bookmark first ensures active selection even if default overview changes in a later model revision.
  p.get_by_label('Scenario bookmark').select_option('incompatible');p.wait_for_timeout(200);p.get_by_label('Close inspector').tap();canvas=p.locator('canvas');canvas.scroll_into_view_if_needed();box=canvas.bounding_box();xc=box['x']+box['width']/2;yc=box['y']+box['height']/2;before=hashlib.sha256(canvas.screenshot()).hexdigest();cdp=ctx.new_cdp_session(p)
  cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':xc-22,'y':yc},{'x':xc+22,'y':yc}]});cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':xc-52,'y':yc},{'x':xc+52,'y':yc}]});cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});p.wait_for_timeout(250);after=hashlib.sha256(canvas.screenshot()).hexdigest();assert before!=after
  p.get_by_role('button',name=re.compile('Objects')).tap();p.locator('.ps-object').filter(has_text='V005').first.tap();p.locator('.inspector.mobile-expanded').wait_for(state='visible');assert p.get_by_label('Select entity').input_value()=='V005';shot=savepic(p,'mobile-inspector');p.get_by_label('Close inspector').tap();p.get_by_role('button',name=re.compile('2D')).tap();p.locator('.ps-plan').wait_for(state='visible');p.get_by_role('button',name=re.compile('B2, 350')).first.tap();assert p.get_by_label('Select entity').input_value()=='B2';return shot
 check('Round3 touch retest: pinch camera, active waiting call, dismiss sheet, and 2D berth tap',mobile)
 ctx.close();browser.close()
 remote=[x for x in report['requests'] if not x.startswith((args.url,'blob:','data:'))];check('Static subpath has no unexpected outbound requests',lambda: 'No external requests' if not remote else (_ for _ in ()).throw(Exception(remote)))
 check('No uncaught browser exceptions',lambda: 'No page errors' if not report['uncaught'] else (_ for _ in ()).throw(Exception(report['uncaught'])))
 (root/'docs'/'qa-round4-resilience.json').write_text(json.dumps(report,indent=2));print('Total',sum(x['ok'] for x in report['checks']),'/',len(report['checks']),flush=True)
