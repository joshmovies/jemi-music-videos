# the piano: playing, hearing the singer, finding a range and finding a key
import subprocess,time,json,sys
sys.path.insert(0,str(__import__('pathlib').Path(__file__).parent))
from drive import *
srv=subprocess.Popen(['node',str(R/'source/serve_test.js'),'8177']); time.sleep(1); U='http://localhost:8177/'
BASE=dict(name='Ada',face='amaka',time='00:01',lessons={},best={},rub=2,takes=[],pts={},upd=1,range=dict(lo=45,hi=64))
try:
  with sync_playwright() as p:
    b=p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    def phone(state={},w=414,h=896,none=False):
        c=b.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,device_scale_factor=2); pg=c.new_page(); s={**BASE,**state}
        pg.add_init_script("window.MM_API='%sapi';if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('musicmentor.v1',JSON.stringify(%s))}"%(U,json.dumps(s)))
        pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m:errs.append(m.text) if m.type=='error' and 'net::' not in m.text else None); pg.goto(U); pg.wait_for_timeout(300)
        # a singer who holds window.SING (a note number) for as long as it is set
        pg.evaluate("()=>{Voice.open=async()=>{window.MICON=1};const c=Voice.close;Voice.close=()=>{window.MICON=0;c()};Voice.read=()=>window.SING?{f:Voice.hz(SING+.1),rms:.1}:{f:0,rms:0}}"); return pg
    txt=lambda g:g.inner_text('#view'); n=[0]
    def sh(g,k): g.wait_for_timeout(450); n[0]+=1; g.screenshot(path=str(OUT/f'p{n[0]:02d}_{k}.png')); wide=g.evaluate("view.scrollWidth>view.clientWidth+1"); ok('fits the width: '+k,not wide)
    def tap(g,m):
        g.evaluate("m=>{const k=document.querySelector('.pkeys'),e=document.querySelector(`[data-m=\"${m}\"]`);k.scrollLeft=e.offsetLeft-150}",m); g.wait_for_timeout(60); r=g.locator(f'[data-m="{m}"]').bounding_box(); g.touchscreen.tap(r['x']+r['width']/2,r['y']+r['height']*(.5 if m%12 in(1,3,6,8,10) else .85)); g.wait_for_timeout(60)
    def sing(g,m): g.evaluate("()=>{Piano.hush()}"); g.wait_for_timeout(450); g.evaluate("m=>window.SING=m",m); g.wait_for_timeout(1000); g.evaluate("window.SING=0"); g.wait_for_timeout(250)
    g=phone(); g.evaluate("go('practise')"); sh(g,'practise'); g.click('text=The piano'); g.wait_for_function("Piano.load().then(()=>true)"); sh(g,'play')
    ok('64 keys, all named',g.locator('.pk').count()==64 and g.evaluate("[...document.querySelectorAll('.pk span')].every(s=>s.textContent.trim())"),g.locator('.pk').count())
    lab=g.evaluate("[...document.querySelectorAll('.pk')].map(k=>[+k.dataset.m,k.querySelector('span').textContent])"); ok('names match the notes',all((t==g.evaluate("m=>Voice.noteName(m)",m)) if len(t)==2 else True for m,t in lab))
    tap(g,60); ok('tap C4',g.inner_text('#pn')=='C4'); tap(g,61); ok('tap a black key',g.inner_text('#pn')=='C♯4',g.inner_text('#pn')); ok('it sounds',g.evaluate("Piano.sounding()"))
    # real sound: every note comes out at its own pitch
    off=g.evaluate("""async()=>{const o=[];const real=Voice.audio;for(let m=36;m<=94;m++){const c=new OfflineAudioContext(1,44100,44100);Voice.audio=()=>c;Piano.note(m);const b=await c.startRendering(),d=b.getChannelData(0).slice(13000,17096);const p=Voice.pitch(d,44100);o.push([m,p.f?Math.round((Voice.midi(p.f)-m)*100):null])}Voice.audio=real;return o}""")
    badp=[x for x in off if x[1] is None or abs((x[1]+600)%1200-600)>(12 if 41<=x[0]<=88 else 20)]; ok('every note in tune',not badp,badp)   # Voice.pitch stops at 1200 Hz, so it names notes above D6 an octave low; low piano strings read a little sharp because their overtones do
    g.click('[data-step="1"]'); g.wait_for_timeout(500); a=g.evaluate("document.querySelector('.pkeys').scrollLeft"); g.click('[data-step="-1"]'); g.wait_for_timeout(500); ok('arrows move the keyboard',a>g.evaluate("document.querySelector('.pkeys').scrollLeft"))
    # a whole major scale, from any key, without moving the keyboard; the first screen starts on C
    HIT="h=>[0,2,4,5,7,9,11,12].map(s=>{const r=document.querySelector(`[data-m=\"${h+s}\"]`).getBoundingClientRect(),x=r.x+r.width/2,k=document.elementFromPoint(x,r.y+r.height*(r.height<200&&r.height<document.querySelector('.pk.w').getBoundingClientRect().height*.8?.5:.85));return x>0&&x<innerWidth&&k&&+k.closest('.pk')?.dataset.m===h+s})"
    for W,H in((320,568),(375,667),(414,896)):
        q=phone(w=W,h=H); q.evaluate("go('piano')"); q.wait_for_timeout(200); ok(f'{W}: opens with doh to doh of C',all(q.evaluate(HIT,48)),q.evaluate(HIT,48))
        miss=[]
        for h in range(48,60):
            q.evaluate("go('piano/key')"); tap(q,h); q.click('#use'); q.wait_for_timeout(150); q.evaluate('view.scrollTop=0'); r=q.evaluate(HIT,h); miss+=[] if all(r) else [(h,r)]
        ok(f'{W}: all 12 major scales fit',not miss,miss)
        x0=q.evaluate("document.querySelector('.pkeys').scrollLeft"); q.evaluate("go('piano')"); sx="document.querySelector('.pkeys').scrollLeft"; a0=q.evaluate(sx)
        for d in(1,-1,-1,-1,-1,1,1): q.click(f'[data-step="{d}"]'); q.wait_for_timeout(500)
        ok(f'{W}: arrows land on C again',q.evaluate("[36,48,60].some(m=>Math.abs(document.querySelector(`[data-m='${m}']`).getBoundingClientRect().x)<2)"))
    # hearing the singer
    g.click('#pm'); tap(g,55); sing(g,55); ok('matched',"matched it" in g.inner_text('#ps'),g.inner_text('#ps')); tap(g,55); sing(g,43); ok('octave lower',"1 octave lower" in g.inner_text('#ps') and g.inner_text('#pn')=='G2',g.inner_text('#ps')); tap(g,55); sing(g,53); ok('too low',"go up 2 semitones" in g.inner_text('#ps'),g.inner_text('#ps'))
    tap(g,55); sing(g,48); ok('a wide miss',"go up 7 semitones" in g.inner_text('#ps'),g.inner_text('#ps'))
    g.evaluate("window.SING=48"); g.wait_for_timeout(600); ok('the sung key lights up',g.locator('.pk.sung').get_attribute('data-m')=='48'); sh(g,'hear'); g.evaluate("window.SING=0"); g.click('#pm'); ok('mic off',g.evaluate("window.MICON")==0)
    # range by ear
    g.click('[data-mode=range]'); sh(g,'range1'); ok('nothing to mark yet',g.locator('#use').is_disabled()); tap(g,43); g.click('#use'); tap(g,45); g.click('#use'); ok('too close is refused','Step 2' in txt(g)); tap(g,65); g.click('#use'); ok('range shown','G2 to F4' in txt(g) and '1 octave and 10 semitones' in txt(g) and 'Check the octave' in txt(g),txt(g)); ok('not saved before yes',g.evaluate("S.range.lo")==45); sh(g,'range2'); g.click('#sv'); ok('saved',g.evaluate("[S.range.lo,S.range.hi,JSON.parse(localStorage['musicmentor.v1']).range.hi].join()")=='43,65,65'); sh(g,'range3')
    # key: a song in G, B2 to G4, is 2 too high for F4
    g.click('#nx'); sh(g,'key1'); tap(g,55); g.click('#use'); g.wait_for_timeout(300); ok('G major','G major' in txt(g)); ok('sol-fa on the keys',g.evaluate("[55,57,59,60,62,64,66].map(m=>document.querySelector(`[data-m='${m}'] em`).textContent).join()")=='doh,ray,me,fah,soh,lah,te'); g.wait_for_timeout(1500); sh(g,'key2')
    g.click('[data-mi="1"]'); ok('G minor','G minor' in txt(g) and g.inner_text('[data-m="55"] em')=='lah'); g.click('[data-mi="0"]'); g.click('#fi'); tap(g,47); g.click('#use'); tap(g,67); g.click('#use'); t=txt(g); ok('move down 2 to F','Move the song down 2 semitones, from G major' in t and 'F major' in t and 'A2 to F4' in t,t); ok('others','These keys fit you as well: E♭, E.' in t,t); g.evaluate("view.scrollTop=9999"); sh(g,'key3'); g.click('#hc'); ok('hearing it keeps the answer','from G major' in txt(g)); g.click('#re'); ok('another song','home note' in txt(g))
    # going to another app and back keeps the place
    tap(g,60); g.click('#use'); g.evaluate("Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));Object.defineProperty(document,'hidden',{value:false,configurable:true});document.dispatchEvent(new Event('visibilitychange'))"); ok('place kept','C major' in txt(g))
    # sums
    F=lambda *a:g.evaluate("([a,b,c,d])=>Piano.fit(a,b,{lo:c,hi:d})",list(a)); r=F(50,60,45,64); ok('a key that fits stays',r['move']==0 and 0 in r['keys'],r); r=F(62,72,45,64); ok('a song tapped an octave high stays too',r['move']==0,r); r=F(40,65,45,64); ok('too wide',r['wide']==6 and r['under']+r['over']==6,r)
    # somebody with no range yet, and coming from the check-up
    e=phone(dict(range=None)); e.evaluate("go('range')"); sh(e,'intro'); e.click('text=Use the piano'); ok('straight to range','Step 1 of 2' in txt(e)); e.evaluate("go('checkup')"); e.evaluate("afterRange='songs';go('range')"); e.click('text=Use the piano'); tap(e,57); e.click('#use'); tap(e,74); e.click('#use'); e.click('#sv'); e.click('#nx'); ok('carries on where they were going',e.evaluate('screen')=='songs',e.evaluate('screen'))
    e=phone(dict(range=None)); e.evaluate("go('piano/key')"); tap(e,60); e.click('#use'); e.click('#fi'); tap(e,55); e.click('#use'); tap(e,69); e.click('#use'); ok('asks for a range',"need your range" in txt(e)); e.click('#gr'); tap(e,53); e.click('#use'); tap(e,70); e.click('#use'); e.click('#sv'); e.click('#nx'); ok('back to the same song','This key fits you' in txt(e) and 'C major' in txt(e),txt(e))
    s=phone(w=320,h=568); s.evaluate("go('piano')"); sh(s,'small'); s.click('[data-mode=key]'); tap(s,55); s.click('#use'); sh(s,'small_key')
    b.close()
finally: srv.kill()
print('errors',errs); print('FAILED' if bad or errs else 'ALL PASSED',bad)
