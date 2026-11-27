#!/usr/bin/env python3
"""Independent browser QA. Requires Python Playwright and a local Chromium executable.

Works offline when the app is already running on a loopback URL. Use CHROMIUM_BIN
or a system browser; do not use a remote browser to run this test.
"""
import argparse, json, os, time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
ARTIFACTS=ROOT/'docs'/'screenshots'
ARTIFACTS.mkdir(parents=True, exist_ok=True)
parser=argparse.ArgumentParser()
parser.add_argument('--url',default='http://127.0.0.1:4173')
parser.add_argument('--chromium',default=os.getenv('CHROMIUM_BIN','/tmp/chromium'))
parser.add_argument('--round',type=int,default=2)
args=parser.parse_args()

class QA:
    def __init__(self,browser):
        self.browser=browser
        self.report={'browser':browser.version,'round':args.round,'results':[],'errors':[],'requests':[]}
    def result(self,name,ok,details=''):
        self.report['results'].append({'name':name,'ok':ok,'details':details})
        print(('PASS' if ok else 'FAIL'),name,details,flush=True)
    def check(self,name,fn):
        try:
            result=fn()
            self.result(name,True,result)
            return result
        except Exception as exc:
            self.result(name,False,str(exc))
            return None
    def context(self,width,height,*,phone=False,webgl=True,reduced_motion='no-preference'):
        c=self.browser.new_context(viewport={'width':width,'height':height},device_scale_factor=1,has_touch=phone,is_mobile=phone,reduced_motion=reduced_motion)
        if not webgl: c.add_init_script("const orig=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(contextType,...args){if(contextType.startsWith('webgl')||contextType==='experimental-webgl')return null;return orig.call(this,contextType,...args)}")
        p=c.new_page(); p.set_default_timeout(7000)
        p.on('pageerror',lambda e:self.report['errors'].append({'kind':'pageerror','value':str(e)}))
        p.on('console',lambda m:self.report['errors'].append({'kind':m.type,'value':m.text}) if m.type=='error' else None)
        p.on('request',lambda req:self.report['requests'].append({'url':req.url,'type':req.resource_type}))
        return c,p
    def open(self,p):
        t=time.perf_counter(); p.goto(args.url,wait_until='domcontentloaded'); p.wait_for_timeout(700)
        p.locator(".port-scene").wait_for(state="visible",timeout=20000); p.wait_for_function("document.querySelector('.port-scene canvas') || document.querySelector('.ps-plan')",timeout=20000); p.wait_for_timeout(350)
        return round((time.perf_counter()-t)*1000)
    def screenshot(self,p,name):
        path=ARTIFACTS/f'round{args.round}-{name}.png'
        p.screenshot(path=str(path),animations='disabled',timeout=20000)
        return str(path.relative_to(ROOT))
    def layout(self,p):
        data=p.evaluate('''()=>({viewport:innerWidth,height:innerHeight,documentWidth:document.documentElement.scrollWidth,bodyWidth:document.body.scrollWidth,canvas:document.querySelectorAll('canvas').length,svg:document.querySelectorAll('svg').length,buttons:[...document.querySelectorAll('button')].filter(e=>e.offsetWidth>0&&e.offsetHeight>0).map(e=>({text:(e.innerText||'').trim(),name:e.getAttribute('aria-label'),title:e.title,disabled:e.disabled})), text:document.body.innerText.slice(0,3500)})''')
        assert data['documentWidth']<=data['viewport']+1,f"horizontal overflow {data['documentWidth']} > {data['viewport']}"
        return data
    def capture(self,p,name):
        d=self.layout(p)
        (ARTIFACTS/f'round{args.round}-{name}.json').write_text(json.dumps(d,ensure_ascii=False,indent=2));
        return self.screenshot(p,name)

flags=['--no-sandbox','--disable-dev-shm-usage','--no-zygote','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
with sync_playwright() as playwright:
    browser=playwright.chromium.launch(headless=True,executable_path=args.chromium,args=flags)
    qa=QA(browser)
    ctx,p=qa.context(1440,900)
    qa.check('Desktop cold load',lambda:qa.open(p))
    qa.check('Desktop layout',lambda:qa.capture(p,'desktop'))
    qa.check('WebGL2 hardware probe',lambda:p.evaluate("""()=>{const c=document.createElement('canvas'); const gl=c.getContext('webgl2'); const ext=gl?.getExtension('WEBGL_debug_renderer_info');return {webgl2:!!gl, renderer:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)}}"""))
    # Top-level navigation must remain available with scene removed.
    for view in ['Issues','Experiments','Evidence','Port']:
        def nav(view=view):
            target=p.get_by_role('button',name=view,exact=True)
            if not target.count(): target=p.get_by_role('link',name=view,exact=True)
            if not target.count(): target=p.get_by_text(view,exact=True).first
            target.first.click(timeout=5000);p.wait_for_timeout(350)
            return qa.capture(p,view.lower())
        qa.check('Navigate '+view,nav)
    ctx.close()
    for w,h in [(360,800),(390,844),(412,915),(844,390)]:
        ctx,p=qa.context(w,h,phone=True)
        qa.check(f'Mobile emulated {w}x{h}',lambda: (qa.open(p),qa.capture(p,f'mobile-{w}x{h}')))
        ctx.close()
    ctx,p=qa.context(390,844,phone=True,webgl=False,reduced_motion='reduce')
    qa.check('Explicit WebGL unavailable + reduced motion',lambda:(qa.open(p),qa.capture(p,'webgl-disabled')))
    ctx.close()
    bad=[r for r in qa.report['requests'] if not r['url'].startswith((args.url,'blob:','data:'))]
    qa.result('No unexpected remote requests',not bad,bad)
    qa.result('No uncaught page errors',not [x for x in qa.report['errors'] if x['kind']=='pageerror'],qa.report['errors'])
    (ROOT/'docs'/f'qa-round{args.round}-browser.json').write_text(json.dumps(qa.report,ensure_ascii=False,indent=2))
    browser.close()
