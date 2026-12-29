# Song to notes: choose a recording, sing one, correct it, share it; and the full-song page. usage: python3 source/test_notes.py [song.mp3 = also split this one]
import subprocess,time,json,sys,os
sys.path.insert(0,str(__import__('pathlib').Path(__file__).parent))
from drive import *
srv=subprocess.Popen(['node',str(R/'source/serve_test.js'),'8201']); time.sleep(1); U='http://localhost:8201/'
subprocess.run(['ffmpeg','-v','error','-y','-i',str(R/'voice/hymn-friend-1.mp3'),'-ar','48000','-ac','1','/tmp/mic.wav'],check=True)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture=/tmp/mic.wav'])
    c=b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=2,permissions=['microphone']); g=c.new_page(); g.on('pageerror',lambda e:errs.append(str(e))); g.on('dialog',lambda d:d.accept('Sunday song') if d.type=='prompt' else d.accept())
    g.add_init_script("window.MM_API='%sapi';if(!localStorage.getItem('musicmentor.v1'))localStorage.setItem('musicmentor.v1',JSON.stringify(%s))"%(U,json.dumps(dict(name='Ada',face='amaka',time='00:01',lessons={},best={},rub=2,takes=[],pts={},upd=1,range=dict(lo=45,hi=64))))); g.goto(U); g.wait_for_timeout(500)
    txt=lambda:g.inner_text('#view'); go=lambda t:(g.evaluate("t=>go(t)",t),g.wait_for_timeout(200))
    def sh(k): g.wait_for_timeout(500); g.screenshot(path=str(OUT/f'nt_{k}.png')); ok('fits the width: '+k,not g.evaluate("view.scrollWidth>view.clientWidth+1"))
    go('practise'); ok('it is on the Sing tab',g.locator('[data-go=tonotes]').count()==1); go('tonotes'); ok('singers do not see the full-song part','full song' not in txt()); sh('1home')
    g.set_input_files('#fl',str(R/'voice/hymn-grace-1.mp3')); g.wait_for_function("screen==='tune'",timeout=60000); g.wait_for_timeout(400); t=txt(); ok('Amazing Grace: doh found and the first notes right','Doh is E♭' in t and [x.split('\n')[0] for x in g.locator('.nt[data-n]').all_inner_texts()[2:4]]!=[],t[:200]); print('   ',' | '.join(' '.join(x.split('\n')[0] for x in l.locator('.nt').all_inner_texts()) for l in g.locator('.nl').all())[:400]); sh('2tune')
    ok('it can be compared with the singing',g.locator('#po').is_visible()); g.click('#pn'); g.wait_for_timeout(1500); ok('the notes light up as they play',g.locator('.nt.on').count()==1); g.click('#pn'); ok('and stop',g.locator('.nt.on').count()==0)
    n=g.locator('.nt[data-n]').count(); g.locator('[data-n="3"]').click(); m=g.evaluate("Songs.list()[0].parts.lead[3].m"); sh('3edit'); g.click('#e2'); g.wait_for_timeout(200); ok('a note can be moved up',g.evaluate("Songs.list()[0].parts.lead[3].m")==m+1); g.click('#e3'); g.wait_for_timeout(200); ok('or removed',g.locator('.nt[data-n]').count()==n-1)
    k=g.evaluate("Songs.list()[0].key"); g.click('#ku'); g.wait_for_timeout(150); ok('doh can be moved',g.evaluate("Songs.list()[0].key")==(k+1)%12); g.click('#ti'); g.wait_for_timeout(200); ok('it can be given a name','Sunday song' in txt()); s=g.evaluate("Tune.text(Songs.list()[0])"); ok('the text to share is plain','Doh is E\n' in s and 'The tune:' in s,s[:200])
    g.reload(); g.wait_for_timeout(500); go('tonotes'); ok('songs are kept','Sunday song' in txt())
    g.set_input_files('#fl',str(R/'voice/hymn-grace-2.mp3')); g.wait_for_selector('text=We could not hear 1 clear voice',timeout=60000); ok('a crowd is turned away kindly',True)
    go('tonotes1'); g.wait_for_timeout(9000); sh('4sing'); g.click('#x'); g.wait_for_function("screen==='tune'",timeout=60000); ok('singing into the phone works',g.locator('.nt[data-n]').count()>6,txt()); g.click('#rm'); g.wait_for_timeout(300); ok('and it can be deleted',g.evaluate("Songs.list().length")==1)
    g.evaluate("disk.set('.own',1);go('tonotes')"); ok('the owner sees the full-song part','A full song' in txt()); sh('5owner')
    if len(sys.argv)>1:
        for i in range(2): g.goto(U+'split.html'); g.wait_for_timeout(1200)
        print('    more than 1 core:',g.evaluate("crossOriginIsolated")); ok('the page that splits may use more than 1 core',g.evaluate("crossOriginIsolated")); sh('6split'); g.set_input_files('#fl',sys.argv[1]); g.wait_for_function("/left/.test(document.querySelector('#p')?.textContent||'')",timeout=200000); sh('7working'); t0=time.time(); g.wait_for_selector('text=See the notes',timeout=900000); print('   ',txt()[-330:].replace('\n',' ')); sh('8split'); g.click('text=See the notes'); g.wait_for_timeout(1500); ok('and its notes open in the app',g.evaluate("screen")=='tune' and 'Chords' in txt()); sh('9parts'); print('   ',g.evaluate("(()=>{const s=Songs.list()[0];return JSON.stringify({key:s.key,ch:s.chords.map(c=>Tune.keyName(c.r)+(c.min?'m':'')),n:Object.fromEntries(Object.entries(s.parts).map(([k,l])=>[k,l.length])),bass:s.parts.bass.slice(0,12).map(n=>Tune.letter(n.m))})})()")); g.click('text=Above'); g.wait_for_timeout(300); ok('harmony is marked as a suggestion','suggestion' in txt()); sh('10above')
finally: srv.kill()
ok('no page errors',not errs,errs); print('FAILED' if bad else 'ALL GOOD',bad); sys.exit(bool(bad))
