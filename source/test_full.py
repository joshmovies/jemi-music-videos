# A full song: split while the singer uses the app, stopped halfway, carried on, and its memory. usage: python3 source/test_full.py song.mp3 [webkit]
import subprocess,time,json,sys
sys.path.insert(0,str(__import__('pathlib').Path(__file__).parent))
from drive import *
srv=subprocess.Popen(['node',str(R/'source/serve_test.js'),'8207']); time.sleep(1); U='http://localhost:8207/'; song=sys.argv[1]
try:
  with sync_playwright() as p:
    kind=sys.argv[2] if len(sys.argv)>2 else 'chromium'; b=getattr(p,kind).launch()
    for name,opt in (('phone',dict(viewport=dict(width=390,height=844),device_scale_factor=2,has_touch=True,**({} if kind=='firefox' else dict(is_mobile=True)))),('desktop',dict(viewport=dict(width=1280,height=800)))):
        c=b.new_context(**opt); g=c.new_page(); g.on('pageerror',lambda e:errs.append(str(e))); g.on('dialog',lambda d:d.accept())
        g.add_init_script("window.MM_API='%sapi';if(!localStorage.getItem('musicmentor.v1')){localStorage.setItem('musicmentor.v1',JSON.stringify(%s));localStorage.setItem('musicmentor.v1.own','1')}"%(U,json.dumps(dict(name='Ada',face='amaka',time='00:01',lessons={},best={},rub=2,takes=[],pts={},upd=1,range=dict(lo=45,hi=64))))); g.goto(U); g.wait_for_timeout(800)
        go=lambda t:(g.evaluate("t=>go(t)",t),g.wait_for_timeout(250)); txt=lambda:g.inner_text('#view')
        def sh(k): g.wait_for_timeout(300); g.screenshot(path=str(OUT/f'fs_{name}_{k}.png'))
        go('tonotes'); g.click('[data-go=full]'); g.wait_for_timeout(300); ok(name+': the page opens','Choose a song' in txt()); sh('1'); t0=time.time(); g.set_input_files('#fl',song); g.wait_for_function("Full.step>.1",timeout=200000); sh('2')
        go('today'); ok(name+': it goes on while she uses the app',g.locator('#fj').count()==1); sh('3'); s=g.evaluate("Full.step"); g.wait_for_function("s=>Full.step>s",arg=s,timeout=60000)
        if name=='phone':
            g.wait_for_function("Full.step>.3",timeout=200000); n=g.evaluate("new Promise(r=>{const q=indexedDB.open('musicmentor-split',1);q.onsuccess=()=>{const k=q.result.transaction('a').objectStore('a').getAllKeys();k.onsuccess=()=>r(k.result.length)}})"); g.reload(); t1=time.time(); g.wait_for_function("Full.job&&Full.step>.25",timeout=60000); print('    pieces kept',n-1,'back to where it was in %.1f s'%(time.time()-t1)); ok('closed halfway, it carries on from there',True)
        g.wait_for_function("!Full.job",timeout=400000); print('    %s: %.0f s from choosing the song to the end'%(name,time.time()-t0)); ok(name+': no error at the end',g.evaluate("!Full.err")); go('tonotes'); g.locator('[data-go^="tune/"]').first.click(); g.wait_for_timeout(400); ok(name+': the notes are there',g.locator('.nt[data-n]').count()>8 and 'Chords' in txt()); sh('4')
        print('   ',g.evaluate("(()=>{const s=Songs.list()[0];return JSON.stringify({doh:Tune.keyName(s.key),sure:s.sure,alt:s.alt.map(Tune.keyName),n:Object.fromEntries(Object.entries(s.parts).map(([k,l])=>[k,l.length])),ch:s.chords.slice(0,12).map(c=>Tune.keyName(c.r)+(c.min?'m':''))})})()")); go('fullout'); g.wait_for_timeout(500); ok(name+': voice and band to play and save',g.locator('audio').count()==2 and g.evaluate("(async()=>{const a=[...document.querySelectorAll('audio')];await new Promise(r=>setTimeout(r,800));return a.every(x=>x.duration>5)})()")); sh('5')
        ok(name+': fits the width',not g.evaluate("view.scrollWidth>view.clientWidth+1")); c.close()
finally: srv.kill()
ok('no page errors',not errs,errs); print('FAILED' if bad else 'ALL GOOD',bad); sys.exit(bool(bad))
