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
        viewports=[tuple(map(int,v.split('x'))) for v in os.environ.get('EXPERIMENTS_VIEWPORTS','1440x900,360x800,390x844,412x915,844x390').split(',')]
        for width,height in viewports:
            ctx=browser.new_context(viewport={'width':width,'height':height},has_touch=width<900,is_mobile=width<900,device_scale_factor=1,accept_downloads=True)
            page=ctx.new_page()
            if width==1440:page.add_init_script("localStorage.setItem('snp.exp.branches.v1','[{\"name\":\"Legacy branch\",\"modelVersion\":\"1.0.0\"}]')")
            page.on('pageerror',lambda e:report['pageErrors'].append(str(e)))
            page.set_default_timeout(90000)
            page.goto(f'http://127.0.0.1:{port}',wait_until='domcontentloaded')
            page.locator('nav:visible').get_by_role('button',name='Experiments',exact=True).click()
            page.get_by_text('Reference vs selected run',exact=True).wait_for()
            page.locator('.exp-metric-value').first.wait_for()
            page.screenshot(path=str(ARTIFACTS/f'v2-experiments-{width}x{height}.png'),animations='disabled')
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
                legacy=json.loads(page.evaluate("localStorage.getItem('snp.exp.branches.v1')"))
                assert legacy==[{'name':'Legacy branch','modelVersion':'1.0.0'}],legacy
                assert page.evaluate("JSON.parse(localStorage.getItem('snp.exp.branches.v2')).length")==1
                record('legacy branch isolation','V1 stored branch untouched, V2 branch stored separately')
                page.get_by_role('button',name='Migration fixture · B',exact=True).click()
                page.get_by_role('button',name='▶ Run comparison',exact=True).click()
                page.get_by_role('button',name='▶ Run comparison',exact=True).wait_for()
                comparison_text=page.locator('.exp-comparison').inner_text()
                assert 'Δ selected − branch' in comparison_text,comparison_text[-1500:]
                assert 'Two-direction cargo flow' in comparison_text,comparison_text[-1500:]
                assert 'Peak entrance queue' in comparison_text and 'Mean road travel' in comparison_text,comparison_text[-1800:]
                record('migration A/B run and branch comparison',page.locator('.exp-branch').first.inner_text())
                page.locator('.exp-comparison').scroll_into_view_if_needed()
                page.screenshot(path=str(ARTIFACTS/'v2-experiments-migration-pair.png'),animations='disabled')
                # JSON downloaded from the live result, inspect matched branch lineage and exact delta.
                with page.expect_download() as download_info:page.get_by_role('button',name='Download JSON',exact=True).click()
                d=download_info.value; downloaded=json.loads(Path(d.path()).read_text())
                assert downloaded['branchComparison']['matched'] is True
                delta=downloaded['branchComparison']['metrics']
                assert downloaded['schema']=='snp-comparison/2'
                for key in ('meanGateInWaitMin','meanYardWaitMin','meanTruckMin','meanRoadMin','peakEntryQueue','peakYardQueue','peakExitQueue','importTruckExited','exportTruckExited'):
                    a,b,dd=(delta[key][k] for k in ('reference','scenario','delta'))
                    assert dd is None if a is None or b is None else abs(dd-(b-a))<1e-8,(key,a,b,dd)
                assert delta['meanGateInWaitMin']['delta'] is not None and delta['meanGateInWaitMin']['delta']<0,delta['meanGateInWaitMin']
                assert delta['meanYardWaitMin']['delta'] is not None and delta['meanYardWaitMin']['delta']>0,delta['meanYardWaitMin']
                selected=next(r for r in downloaded['runs'] if r['label']=='selected')['metrics']
                assert selected['importTruckArrived']+selected['exportTruckArrived']==selected['truckArrived']
                assert selected['importTruckExited']+selected['exportTruckExited']==selected['truckExited']
                assert selected['importTruckOpen']+selected['exportTruckOpen']==selected['truckOpen']
                record('comparison export lineage',{'matched':downloaded['branchComparison']['matched'],'gateDelta':delta['meanGateInWaitMin']['delta'],'yardDelta':delta['meanYardWaitMin']['delta'],'turnDelta':delta['meanTruckMin']['delta']})
                page.get_by_role('combobox',name='Seeds per level',exact=True).select_option('1')
                page.get_by_role('button',name='Run grid',exact=True).click()
                page.get_by_text('Sensitivity completed.',exact=False).wait_for(timeout=90000)
                assert page.get_by_role('region',name='Sensitivity output range',exact=True).count()==1
                record('sensitivity worker completes',page.get_by_role('region',name='Sensitivity output range',exact=True).inner_text())
                page.get_by_role('searchbox',name='Find ID',exact=True).fill('T001-001-E01')
                page.get_by_role('combobox',name='Trace entity',exact=True).select_option('T001-001-E01')
                trace=page.locator('.exp-trace').inner_text().lower()
                assert 'yard' in trace and ('gate' in trace or 'export' in trace),trace
                record('individual export truck trace','Recorded gate, road or yard transitions with related cargo records')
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
    (REPORT/os.environ.get('EXPERIMENTS_REPORT','qa-experiments-browser-v2.json')).write_text(json.dumps(report,indent=2,ensure_ascii=False))
    server.terminate()
