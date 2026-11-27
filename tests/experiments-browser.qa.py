#!/usr/bin/env python3
"""Scenario-lab browser interactions using a loopback-only Vite server and Chromium."""
import json, os, subprocess, time
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
REPORT=ROOT/'docs'
ARTIFACTS=REPORT/'screenshots'
ARTIFACTS.mkdir(parents=True,exist_ok=True)
port=4187
server=subprocess.Popen(['node','node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',str(port),'--strictPort'],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.STDOUT)
report={'tests':[],'pageErrors':[],'complete':False}
def record(label,result):report['tests'].append({'test':label,'result':result});print(label,result,flush=True)
try:
    time.sleep(1)
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN','/tmp/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
        report['browser']=browser.version
        for width,height in [(1440,900),(360,800),(390,844),(412,915),(844,390)]:
            ctx=browser.new_context(viewport={'width':width,'height':height},has_touch=width<900,is_mobile=width<900,device_scale_factor=1,accept_downloads=True)
            page=ctx.new_page()
            page.on('pageerror',lambda e:report['pageErrors'].append(str(e)))
            page.set_default_timeout(18000)
            page.goto(f'http://127.0.0.1:{port}',wait_until='domcontentloaded')
            page.locator('nav:visible').get_by_role('button',name='Experiments',exact=True).click()
            page.get_by_text('Reference vs selected run',exact=True).wait_for()
            page.locator('.exp-metric-value').first.wait_for()
            page.screenshot(path=str(ARTIFACTS/f'experiments-{width}x{height}.png'),animations='disabled')
            info=page.evaluate("()=>({viewport:innerWidth,width:document.documentElement.scrollWidth,bodyWidth:document.body.scrollWidth,layout:document.querySelector('.exp-layout').getBoundingClientRect().width,comparison:document.querySelector('.exp-comparison').getBoundingClientRect().width})")
            assert info['width']<=width+1,str(info)
            record(f'layout-{width}x{height}',info)
            if width==1440:
                page.get_by_role('button',name='Migration fixture · A',exact=True).click()
                page.get_by_role('button',name='▶ Run comparison',exact=True).click()
                page.get_by_role('button',name='▶ Run comparison',exact=True).wait_for()
                page.locator('.exp-metric-value').first.wait_for()
                page.get_by_role('textbox',name='Branch name',exact=True).fill('Stress A')
                page.get_by_role('button',name='Capture last result',exact=True).click()
                page.get_by_role('heading',name='Stress A',exact=True).wait_for()
                page.get_by_role('button',name='Migration fixture · B',exact=True).click()
                page.get_by_role('button',name='▶ Run comparison',exact=True).click()
                page.get_by_role('button',name='▶ Run comparison',exact=True).wait_for()
                comparison_text=page.locator('.exp-comparison').inner_text()
                assert 'Δ selected − branch' in comparison_text,comparison_text[-1500:]
                assert '20.9' in comparison_text,comparison_text[-1500:]
                assert '1,081.4' in comparison_text,comparison_text[-1500:]
                record('migration A/B run and branch comparison',page.locator('.exp-branch').first.inner_text())
                page.locator('.exp-comparison').scroll_into_view_if_needed()
                page.screenshot(path=str(ARTIFACTS/'experiments-migration-pair.png'),animations='disabled')
                # JSON downloaded from the live result, inspect matched branch lineage and exact delta.
                with page.expect_download() as download_info:page.get_by_role('button',name='Download JSON',exact=True).click()
                d=download_info.value; downloaded=json.loads(Path(d.path()).read_text())
                assert downloaded['branchComparison']['matched'] is True
                delta=downloaded['branchComparison']['metrics']
                assert delta['meanGateInWaitMin']['delta']<0 and delta['meanYardWaitMin']['delta']>0 and delta['meanTruckMin']['delta']>0
                record('comparison export lineage',{'matched':downloaded['branchComparison']['matched'],'gateDelta':delta['meanGateInWaitMin']['delta'],'yardDelta':delta['meanYardWaitMin']['delta'],'turnDelta':delta['meanTruckMin']['delta']})
                page.get_by_role('combobox',name='Seeds per level',exact=True).select_option('1')
                page.get_by_role('button',name='Run grid',exact=True).click()
                page.get_by_text('Sensitivity completed.',exact=False).wait_for(timeout=30000)
                assert page.get_by_role('region',name='Sensitivity output range',exact=True).count()==1
                record('sensitivity worker completes',page.get_by_role('region',name='Sensitivity output range',exact=True).inner_text())
                page.get_by_role('searchbox',name='Find ID',exact=True).fill('L001-001')
                page.get_by_role('combobox',name='Trace entity',exact=True).select_option('L001-001')
                trace=page.locator('.exp-trace').inner_text().lower()
                assert 'yard receipt' in trace and 'quay batch' in trace and 'truck gate out' in trace,trace
                record('linked lot trace','Quay discharge → yard receipt → truck gate-out')
                # Invalid integer cannot modify state or crash.
                calls=page.get_by_role('spinbutton',name='Scheduled vessel calls',exact=True)
                calls.fill('999')
                assert calls.get_attribute('aria-invalid')=='true'
                calls.blur()
                assert calls.input_value()=='4'
                record('invalid numeric range retained last valid draft',calls.input_value())
                # Reset draft only, then cancel a longer sweep. Incomplete grids must not report ranges.
                page.get_by_role('button',name='Reset reference',exact=True).click()
                page.get_by_role('combobox',name='Seeds per level',exact=True).select_option('3')
                page.get_by_role('button',name='Run grid',exact=True).click()
                page.get_by_role('button',name='Cancel grid',exact=True).click()
                page.get_by_text('Sensitivity stopped.',exact=False).wait_for()
                assert page.get_by_role('region',name='Sensitivity output range',exact=True).count()==0
                record('sensitivity cancellation','Incomplete range not published')
                ctx.close()
            else:
                page.get_by_role('button',name='Concentrated calls',exact=True).tap()
                assert 'unrun change' in page.locator('.exp-header-meta').inner_text()
                page.get_by_role('slider',name='Vessel arrival clustering slider',exact=True).focus()
                page.keyboard.press('ArrowLeft')
                assert page.get_by_role('spinbutton',name='Vessel arrival clustering',exact=True).input_value()=='99'
                record(f'controls-{width}x{height}','touch preset + keyboard slider passed')
                ctx.close()
        browser.close()
    report['complete']=not report['pageErrors']
finally:
    (REPORT/'qa-experiments-browser.json').write_text(json.dumps(report,indent=2,ensure_ascii=False))
    server.terminate()
