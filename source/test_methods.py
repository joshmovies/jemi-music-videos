# The A/B test of Song to notes: Method 1 and Method 2 on a voice, on a full song on this device, and through the cloud Space.
# usage: python3 source/test_methods.py song.mp3 [http://localhost:7860/ = cloud/app.py running here]
import subprocess,time,json,sys
sys.path.insert(0,str(__import__('pathlib').Path(__file__).parent))
from drive import *
srv=subprocess.Popen(['node',str(R/'source/serve_test.js'),'8211']); time.sleep(1); U='http://localhost:8211/'; song=sys.argv[1]
try:
  with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader']); c=b.new_context(viewport=dict(width=390,height=844),is_mobile=True,has_touch=True,device_scale_factor=2); g=c.new_page(); g.on('pageerror',lambda e:errs.append(str(e))); g.on('dialog',lambda d:d.accept())
    g.add_init_script("window.MM_API='%sapi';if(!localStorage.getItem('musicmentor.v1'))localStorage.setItem('musicmentor.v1',JSON.stringify(%s))"%(U,json.dumps(dict(name='Ada',face='amaka',time='00:01',lessons={},best={},rub=2,takes=[],pts={},upd=1,range=dict(lo=45,hi=64))))); g.goto(U); g.wait_for_timeout(800)
    go=lambda t:(g.evaluate("t=>go(t)",t),g.wait_for_timeout(250)); txt=lambda:g.inner_text('#view')
    def sh(k): g.wait_for_timeout(300); g.screenshot(path=str(OUT/f'ab_{k}.png')); ok('fits the width: '+k,not g.evaluate("view.scrollWidth>view.clientWidth+1"))
    shape="(()=>{const s=Songs.list()[0];return {eng:s.eng||1,src:s.src,stem:s.stem,doh:Tune.keyName(s.key),n:Object.fromEntries(Object.entries(s.parts).map(([k,l])=>[k,l.length])),first:s.parts.lead.slice(0,14).map(n=>Tune.letter(n.m)).join(' '),fine:Object.values(s.parts).flat().every(n=>Number.isInteger(n.m)&&n.len>0&&n.at>=0)}})()"
    go('tonotes'); ok('singers do not see the switch',g.locator('[data-eng]').count()==0); g.evaluate("disk.set('.own',1);disk.set('.eng',2)"); g.evaluate("disk.set('.own',null)"); ok('and always get Method 1',g.evaluate("SongToNotes.engine()")==1); g.evaluate("disk.set('.own',1);disk.set('.eng',null)")
    go('tonotes'); ok('the switch is there, on Method 1',g.locator('[data-eng="1"][aria-current]').count()==1); sh('1switch')
    g.set_input_files('#fl',str(R/'voice/hymn-grace-1.mp3')); g.wait_for_function("screen==='tune'",timeout=60000); print('   ',g.evaluate(shape)); g.click('[data-tw="2"]'); g.wait_for_function("screen==='tune'&&Songs.list()[0].eng===2",timeout=120000); r=g.evaluate(shape); print('   ',r); ok('Method 2 writes the same recording, in the same format',r['fine'] and r['n']['lead']>20); g.wait_for_timeout(400); sh('2second'); g.click('[data-tw="1"]'); g.wait_for_timeout(300); ok('1 tap goes between them',g.locator('[data-tw="1"][aria-current]').count()==1 and g.evaluate("Songs.list().length")==2)
    go('tonotes'); g.click('[data-eng="2"]'); g.wait_for_timeout(200); go('full'); ok('no Space yet: it says so','not connected yet' in txt()); sh('3notyet')
    if len(sys.argv)>2:
        g.evaluate("u=>disk.set('.space',u)",sys.argv[2])
        for side in ('voice','band'):
            go('full'); g.click('[data-st="%s"]'%side); g.wait_for_timeout(200); t0=time.time(); g.set_input_files('#fl',song); g.wait_for_function('!!Full.job',timeout=10000); seen=set()
            while g.evaluate("!!Full.job") and time.time()-t0<150: seen.add(g.evaluate("document.querySelector('#fw')?.textContent||''")); time.sleep(.3)
            print('    through the cloud: %.0f s'%(time.time()-t0),sorted(seen)); ok('cloud, the '+side,g.evaluate("screen")=='fullout' and g.locator('audio').count()==2,txt()); r=g.evaluate(shape); print('   ',r); ok('same format',r['eng']==2 and r['fine'] and r['stem']==side)
        sh('4cloud'); g.click('text=See the notes'); g.wait_for_timeout(400); sh('5band'); g.evaluate("disk.set('.space',null)")
    else:
        go('full'); g.click('[data-st="voice"]'); g.wait_for_timeout(200); g.click('text=Go on'); g.wait_for_timeout(1500); g.reload(); g.wait_for_timeout(1000); t0=time.time(); g.set_input_files('#fl',song); g.wait_for_selector('text=See the notes',timeout=580000); print('    on this device: %.0f s'%(time.time()-t0)); g.click('text=See the notes'); g.wait_for_timeout(1200); r=g.evaluate(shape); print('   ',r); ok('Demucs on this device, same format',r['eng']==2 and r['fine'])
finally: srv.kill()
ok('no page errors',not errs,errs); print('FAILED' if bad else 'ALL GOOD',bad); sys.exit(bool(bad))
