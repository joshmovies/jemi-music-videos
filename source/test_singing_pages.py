# the singing lessons on a phone screen, end to end. python3 source/test_singing_pages.py [folder for pictures]
import subprocess, time, sys, os, json
from pathlib import Path
from playwright.sync_api import sync_playwright
R=Path(__file__).parent.parent; OUT=Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/singshots'); OUT.mkdir(exist_ok=True,parents=True); bad=[]; errs=[]
def ok(n,c,x=''): print('ok  ' if c else 'FAIL',n,'' if c else str(x)[:400]); (c or bad.append(n))
srv=subprocess.Popen(['node',str(R/'source/serve_test.js'),'8171'],env={**os.environ,'AI':'1'}); time.sleep(1); U='http://localhost:8171/'
# a pretend microphone: TUNE = [[midi or 0, seconds], ...], played from the moment recording starts
FAKE="""()=>{window.TUNE=[[60,3]];window.HISS=0;let t0=0;Voice.open=async()=>{t0=performance.now()};Voice.close=()=>{};Voice.startRec=()=>{t0=performance.now()};Voice.stopRec=async()=>window.WAV?new Blob([await(await fetch(window.WAV)).arrayBuffer()],{type:'audio/mpeg'}):new Blob([new Uint8Array(900)],{type:'audio/wav'});
Voice.read=()=>{let t=(performance.now()-t0)/1000;if(HISS)return{f:0,rms:t<1.2?.001:t<1.2+HISS?.05:.001};for(const[m,l]of TUNE){if(t<l)return m?{f:Voice.hz(m),rms:.1}:{f:0,rms:.001};t-=l}return{f:0,rms:.001}}}"""
VERSE=[[0,.2],[60,.5],[62,.5],[64,.8],[0,.5],[62,.5],[60,.5],[57,.8],[0,.3]]; SEC=lambda t:sum(x[1] for x in t)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required']); c=b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True,user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15'); c.add_init_script(f"window.MM_API='{U}api'")
    pg=c.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m:errs.append(m.text) if m.type=='error' and 'Failed to load' not in m.text else None); pg.on('dialog',lambda d:d.accept())
    pg.goto(U); pg.evaluate("S.name='Tega';S.face='david';S.range={lo:46,hi:67};mine();go('today')"); go=lambda t:pg.evaluate("t=>go(t)",t); txt=lambda:pg.inner_text('#view')
    def shot(n,full=False):
      pg.wait_for_timeout(450)
      if full: h=pg.evaluate("view.scrollHeight"); pg.set_viewport_size({'width':390,'height':min(h+20,5200)}); pg.wait_for_timeout(200)
      pg.screenshot(path=str(OUT/(n+'.png')))
      if full: pg.set_viewport_size({'width':390,'height':844})
    wide=lambda:pg.evaluate("view.scrollWidth>view.clientWidth")
    # hidden
    go('learn'); ok('hidden from singers',pg.evaluate("Singing.entry()")=='' and 'Singing lessons' not in txt()); go('singles/1'); ok('hidden even by address',pg.evaluate("!view.innerText.includes('Beginner lesson 1')")); ok('hidden from the mentor',pg.evaluate("MORE[601]===undefined"))
    go('settings'); v=pg.locator('p:has-text("MusicMentor by JEMI. Version")'); v.scroll_into_view_if_needed()
    for _ in range(5): v.tap()
    pg.wait_for_timeout(900); ok('5 taps on the version line ask for the owner code','Owner code' in txt()); pg.evaluate("disk.set('.singpre',1)"); pg.reload(); pg.wait_for_timeout(500); go('singing'); ok('the hidden section opens on a phone that may see it','25 lessons for your voice' in txt()); shot('list')
    ok('the entry card',"singing" in pg.evaluate("Singing.entry()")); ok('his place in the theory lessons is untouched',pg.evaluate("cur()")==pg.evaluate("LEVELS[1].path[0]"))
    go('learn/singing'); ok('the card is at the top of the Singing section, above the levels',pg.evaluate("!!(document.querySelector('#singing [data-go=singing]').compareDocumentPosition(document.querySelector('.lv'))&4)")); shot('learn')
    # the 3 levels
    go('singing/2'); ok('Intermediate holds its 5 lessons',pg.locator('.path li').count()==5 and 'Be heard without shouting' in txt(),txt()); shot('list2'); go('singing/3'); ok('Advanced holds its 4',pg.locator('.path li').count()==4); go('singles/24'); ok('the last Beginner lesson leads to the appraisal','Next: the Beginner appraisal' in txt() and 'Beginner lesson 16' in txt()); go('singles/10'); ok('numbered as on the video','Intermediate lesson 1' in txt())
    pg.evaluate("Singing.OPEN=true"); go('singing/2'); ok('locked until the appraisal once the videos open','Opens after the Beginner appraisal' in txt() and pg.locator('.path button').count()==0,txt()); go('singles/10'); ok('and not by address','Intermediate lesson 1' not in txt()); go('singles/9'); ok('Beginner stays open','Beginner lesson 9' in txt())
    pg.evaluate("S.lessons[901]={passed:Date.now(),score:2}"); go('singing'); ok('the list opens at the singer\'s level','Be heard without shouting' in txt()); go('singles/10'); ok('open after the appraisal','Intermediate lesson 1' in txt()); go('singles/24'); ok('then the last Beginner lesson leads to Intermediate','Next: Intermediate level' in txt()); pg.evaluate("delete S.lessons[901];Singing.OPEN=false")
    # every page of every lesson
    for n in range(1,26):
      for q in ['singles','singtest','singap']+(['singdo'] if pg.evaluate(f"!!Singing.L[{n}].ex.plan") else []):
        go(f'{q}/{n}'); pg.wait_for_timeout(20)
        if wide(): ok(f'{q}/{n} fits the screen',False)
      go(f'singles/{n}'); 
      if 'undefined' in txt() or 'NaN' in txt(): ok(f'lesson {n} words',False)
    ok('all 25 lessons open and fit',True)
    # lesson 1 from start to finish
    pg.evaluate(FAKE); go('singles/1'); shot('L01_page'); shot('L01_whole',True)
    with pg.expect_response(lambda r:'sl-' in r.url) as ri: pg.click('[data-clip=ee]')
    ok('a low voice hears the man','sl-m-ee' in ri.value.url)
    go('singtest/1'); shot('L01_test')
    for q in range(3): pg.click('.opt:text-is(%s)'%json.dumps(pg.evaluate(f"Singing.L[1].test[{q}].a[0]"))); pg.click('#nx')
    ok('test passed and kept',pg.evaluate("S.lessons[601].score")==3)
    def rec(path,tune,wait=None):
      pg.evaluate("t=>{TUNE=t}",tune); go(path); pg.click('#st'); pg.wait_for_timeout(int((wait or SEC(tune))*1000)); pg.click('#x'); pg.wait_for_timeout(700)
    def say(a):
      for i,j in enumerate(a): pg.click(f'[data-q="{i}"][data-a="{j}"]')
      pg.click('#ok'); pg.wait_for_timeout(400)
    go('singap/1'); shot('L01_record'); rec('singrec/1/a',VERSE); ok('questions after singing','Only you can answer' in txt()); shot('L01_questions'); say([1,0,0]); ok('1 thing to work on','Lessons 4, 5 and 6' in txt() or 'At 0:' in txt(),txt()); shot('L01_result'); shot('L01_result_whole',True); ok('nothing undefined','undefined' not in txt() and 'NaN' not in txt())
    ok('mark kept with progress',pg.evaluate("State.clean(S).best.slaa!==undefined")); go('progress'); ok('named in the takes','Singing, Beginner 1' in txt()); go('singing'); ok('ticked off','1 down, 15 to go' in txt())
    # too little singing
    rec('singrec/2/a',[[0,1]]); ok('silence is not marked','could not hear enough' in txt())
    # day 1 and day 7
    S1=[[48+i*.35,.05] for i in range(30)]+[[59,.05]]+[[68+i*.2,.05] for i in range(8)]+[[69-i*.4,.05] for i in range(50)]; S2=[[48+i*.35,.05] for i in range(60)]+[[69-i*.35,.05] for i in range(58)]
    rec('singrec/15/a',S1); say([2,2,0]); ok('day 1 has its own appraisal','Day 7 is' in txt() and 'jump' in txt(),txt()); shot('L15_day1',True)
    rec('singrec/15/b',S2); say([0,0,0]); ok('day 7 is compared','flip is gone' in txt() or 'smaller' in txt(),txt()); shot('L15_day7',True)
    # before and after, with the timer between
    rec('singrec/3/a',VERSE); ok('the warm-up comes next','Start the 3 minutes' in txt()); pg.click('text=Start the 3 minutes'); pg.wait_for_timeout(200); pg.click('#pz'); pg.wait_for_timeout(1300); shot('L03_timer'); ok('the timer runs',pg.inner_text('#ck') in('0:59','0:58'),pg.inner_text('#ck'))
    for _ in range(3): pg.click('#nx')
    pg.click('text=Record the second line'); ok('straight to the second take',pg.evaluate("screen")=='singrec'); rec('singrec/3/b',VERSE); say([0,0,0]); ok('before and after side by side','Before the warm-up' in txt() and 'Clean notes' in txt()); shot('L03_result',True)
    # twang, from the sound itself
    pg.evaluate("WAV='voice/sl-f-ah.mp3'"); rec('singrec/10/a',VERSE); pg.evaluate("WAV='voice/sl-f-ah_bright.mp3'"); rec('singrec/10/b',VERSE); say([0,0,0]); ok('hears more ring','more ring' in txt(),txt()); pg.evaluate("WAV=''")
    # hoarse
    go('singap/12'); ok('asks about the voice first','How is your voice today' in txt()); pg.click('#w0'); ok('a hoarse voice does not sing','See a doctor' in txt() and '3 weeks' in txt()); shot('L12_hoarse'); go('singap/12'); pg.click('#w1'); ok('a well voice does','Record' in txt()); rec('singrec/12/a',[[0,.3],[55,4.2],[0,.3]]); say([0,1,0]); ok('pain comes first','Rest first' in txt() and 'see a doctor' in txt())
    # hiss
    go('singhiss/5'); pg.evaluate("HISS=3"); pg.click('#st'); pg.wait_for_selector('text=Written down',timeout=9000); t=float(pg.inner_text('.big')); ok('the hiss is timed',2.6<t<3.3,t); pg.evaluate("HISS=0"); go('singles/5'); ok('and written in the notebook','3.' in pg.inner_text('#ll') or '2.' in pg.inner_text('#ll')); pg.fill('#lg','19 seconds'); pg.click('#ls'); ok('notebook','19 seconds' in pg.inner_text('#ll'))
    # the run
    go('singclick/23'); pg.click('#up'); pg.click('#go2'); pg.wait_for_timeout(5000); shot('L23_clicks'); ok('the notes light up',pg.evaluate("[...document.querySelectorAll('.rn')].some(e=>e.style.background)")); pg.click('#go2'); go('singap/23'); shot('L23_record'); ok('speed remembered',pg.inner_text('#bp')=='65')
    doh=pg.evaluate("Voice.doh(S.range,9,0)"); st=60/65; pg.evaluate("t=>{TUNE=t}",[[doh+9,st],[doh+7,st],[doh+4,st],[doh+2,st],[doh,st*3]]); go('singrec/23/a'); pg.click('#sg'); pg.wait_for_selector('[data-q]',timeout=20000); say([0,0,0]); ok('every note of the run is marked',pg.locator('.nb').count()==5 and '5 of 5' in txt(),txt()); shot('L23_result',True)
    # tools elsewhere, and the way back
    go('singles/11'); pg.click('[data-tool="piano"]'); ok('a way back from the piano','Back to Beginner lesson 10' in txt()); pg.click('text=Back to Beginner lesson 10'); ok('and it works','Beginner lesson 10' in txt())
    # the mentor
    pg.evaluate("acct={m:'t@x.com',key:'k',at:0};SENT=null;api=async(a,o)=>{SENT=o;return{ok:true,text:'Hello.'}};shop=()=>({ai:1,items:[]})") if False else None
    go('ask/601'); ok('mentor opens on the lesson','Where your voice actually comes from' in txt()); pg.fill('#qq','why is my chin important'); pg.click('#sd'); pg.wait_for_timeout(500); shot('mentor'); pg.click('.back'); ok('and goes back to it',pg.evaluate("view.innerText.includes('Beginner lesson 1')"))
    # carried to a new phone
    code=pg.evaluate("makeCode()"); ok('marks travel in the progress code',pg.evaluate("c=>{const o=readCode(c);return !!o.lessons[601]&&o.best.slaa!==undefined&&o.best.slob!==undefined}",code))
    go('singing'); pg.click('#hide'); ok('hide it again',pg.evaluate("Singing.entry()")=='' and pg.evaluate("MORE[601]===undefined")); go('progress'); ok('progress still fine after hiding','undefined' not in txt())
    pg.goto(U+'#singing'); pg.reload(); pg.wait_for_timeout(500); ok('the private link works in Safari','Only this phone can see' in txt())
    pg.set_viewport_size({'width':320,'height':568})
    for n in range(1,26):
      for q in ['singles','singap']:
        go(f'{q}/{n}')
        if wide(): ok(f'{q}/{n} fits a small phone',False)
    b.close()
finally: srv.terminate()
ok('no errors',not errs,errs); print(str(len(bad))+' FAILED' if bad else 'all passed'); sys.exit(bool(bad))
