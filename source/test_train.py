# version 3.0, end to end: check-up, free plan, 14 days, re-test, then and now, warm-up, rhythm, hymns, privacy, delete
import subprocess,time,json,os,sys
sys.path.insert(0,str(__import__('pathlib').Path(__file__).parent))
from drive import *
srv=subprocess.Popen(['node',str(R/'source/serve_test.js'),'8171']); time.sleep(1); U='http://localhost:8171/'
BASE=dict(name='Ọlá',face='amaka',time='00:01',lessons={},best={},rub=2,takes=[],pts={},upd=1,range=dict(lo=48,hi=67))
try:
  with sync_playwright() as p:
    b=p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    def phone(state={},w=390,h=844,none=False):
        c=b.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,device_scale_factor=2,accept_downloads=True); pg=c.new_page(); s={**BASE,**state}
        pg.add_init_script("window.MM_API='%sapi';window.confirm=()=>true;if(!sessionStorage.x){sessionStorage.x=1;%s}"%(U,'' if none else "localStorage.setItem('musicmentor.v1',JSON.stringify(%s))"%json.dumps(s)))
        # the clock can be moved on by whole days
        pg.add_init_script("(()=>{const D=Date;let o=+(sessionStorage.off||0);window.skip=n=>{o+=n*864e5;sessionStorage.off=o};const N=function(...a){return a.length?new D(...a):new D(D.now()+o)};N.now=()=>D.now()+o;N.parse=D.parse;N.UTC=D.UTC;N.prototype=D.prototype;window.Date=N})()")
        pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m:errs.append(m.text) if m.type=='error' and 'net::' not in m.text else None); pg.goto(U); pg.wait_for_timeout(300); pg.evaluate(FAKE); return pg
    go=lambda pg,t:(pg.evaluate("t=>go(t)",t),pg.wait_for_timeout(120)); txt=lambda pg:pg.inner_text('#view'); n=[0]
    def sh(pg,k,full=True):
        pg.wait_for_timeout(420); n[0]+=1
        if full: pg.evaluate("()=>{const v=document.querySelector('#view'),a=document.querySelector('#app');a.dataset.h=a.style.height;a.style.height='auto';a.style.overflow='visible';v.style.overflow='visible';document.documentElement.style.height='auto';document.body.style.height='auto'}")
        wide=pg.evaluate("view.scrollWidth>view.clientWidth+1"); pg.screenshot(path=str(OUT/f't{n[0]:02d}_{k}.png'),full_page=full)
        if full: pg.evaluate("()=>{const v=document.querySelector('#view'),a=document.querySelector('#app');a.style.height='';a.style.overflow='';v.style.overflow='';document.documentElement.style.height='';document.body.style.height=''}")
        if wide: bad.append('wide '+k); print('FAIL wide',k)
    s=phone(); s.wait_for_function("Voice.singer([{m:50}])==='him'&&Voice.singer([{m:76}])==='her'",timeout=15000); ok('a low voice hears the man, a high note the woman',s.evaluate("Voice.singer([{m:50}])+Voice.singer([{m:76}])")=='himher'); sh(s,'today'); go(s,'practise'); sh(s,'practise')
    # the first 5 minutes of somebody new
    f=phone(none=True); f.click("text=Let's sing"); f.fill('#nm','Ada'); f.click('#ok'); ok('name, then range',f.evaluate('screen')=='range'); f.click('#skip'); f.click('[data-r="0"]'); ok('then straight to a first note',f.evaluate('screen')=='sing'); go(f,'today'); t=txt(f); ok('1 clear thing to do next','Start here, 1 of 3 done' in t and f.locator('#view .btn').count()==1 and 'challenge' not in t.lower(),t); sh(f,'first_today'); f.evaluate("S.takes.push({t:Date.now(),d:day(),x:'hold',s:60});save();go('today')"); ok('it moves on','2 of 3' in txt(f) and f.locator('#view .box.sun .btn').get_attribute('data-go')=='lesson/0'); f.evaluate("for(const k of [0,51,1])S.lessons[k]={passed:Date.now(),score:3};save();go('today')"); ok('gone after 3 lessons','Start here, ' not in txt(f)); go(f,'exercises'); ok('all exercises on their own page',f.locator('[data-go="sing/leap"]').count()==1); sh(f,'exercises')
    for k in [109,110,111,112,113,114,209,210,211,212]: f.evaluate("k=>{S.lessons[901]={passed:1,score:1};S.lessons[902]={passed:1,score:1};S.lessons[prev(k)]={passed:1,score:3};save();go('lesson/'+k)}",k); f.wait_for_timeout(80); ok(f'lesson {k} opens',f.locator('.li').count()==3,txt(f)[:200]); (sh(f,f'lesson{k}') if k in (109,211) else 0)
    # check-up with breath that stops early
    go(s,'checkup'); sh(s,'checkup'); s.click('#go1')
    for a in ['choir','some',['breath'],'tired','never','same','some','higher']:
        if isinstance(a,list): [s.click(f'[data-a={x}]') for x in a]; s.click('#nx')
        else: s.click(f'[data-a={a}]')
        s.wait_for_timeout(60)
    s.evaluate("CUT=.35")
    def singit(pg,sel='.back,#cm,#x'):
        pg.wait_for_selector('#sg'); pg.click('#sg'); pg.wait_for_function("!document.querySelector('#x')&&!document.querySelector('#cv')||document.querySelector('.score')",timeout=40000) if False else pg.wait_for_timeout(300)
    for i in range(3):
        s.wait_for_selector('#sg'); s.click('#sg'); s.wait_for_selector('#x',timeout=9000); s.evaluate("i=>{window.CUT=i?1:.35}",i); s.wait_for_function("!document.querySelector('#x')",timeout=30000); s.wait_for_timeout(200)
    s.wait_for_selector('#cm'); ok('camera is marked beta','Beta' in txt(s)); sh(s,'camera_beta'); s.click('#sk'); s.wait_for_selector('#pdf'); t=txt(s); ok('main fault is breath','breath runs out' in t.lower(),t); ok('free plan comes before the offer',t.index('Your free 14-day plan')<t.index('If you want help with it')<t.index('50,000'),t); sh(s,'report')
    with s.expect_download() as d: s.click('#pdf')
    d.value.save_as('/home/claude/shots/plan.pdf')
    s.click('text=Start day 1'); s.wait_for_selector('#dd'); ok('day 1','Day 1 of 14' in txt(s)); sh(s,'plan_day1'); s.evaluate("disk.set('.warm',day())"); s.click('#dd'); s.wait_for_timeout(100)
    s.evaluate("()=>{for(let i=0;i<3;i++)S.takes.push({t:Date.now()+i,d:day(),x:S.plan&&planNow().stage.ex,s:50+i});save();go('plan')}"); s.wait_for_timeout(150); ok('day 1 done','That is day 1 done' in txt(s),txt(s)); sh(s,'plan_done'); go(s,'today'); ok('card on Today','Done for today' in txt(s)); sh(s,'today_plan')
    for i in range(2,14):
        s.evaluate("skip(1)"); go(s,'plan'); w=s.evaluate("planNow().n"); ok(f'day {i} opens',w==i,w)
        if i==7: sh(s,'plan_day7')
        s.evaluate("()=>{const w=planNow();S.plan.d[day()]=w.need;S.takes.push({t:Date.now(),d:day(),x:'hold',s:50+w.n*2});save()}")
    s.evaluate("skip(1)"); go(s,'today'); ok('re-test is on Today','re-test' in txt(s)); go(s,'plan'); ok('plan opens the re-test',s.evaluate('screen')=='retest'); sh(s,'retest'); s.click('#g')
    for a in ['fine','never','same']: s.click(f'[data-a={a}]'); s.wait_for_timeout(60)
    s.evaluate("CUT=1"); dohs=s.evaluate("Object.values(CK().sung).map(x=>x.doh).join()")
    for i in range(3): s.wait_for_selector('#sg'); s.click('#sg'); s.wait_for_selector('#x',timeout=9000); s.wait_for_function("!document.querySelector('#x')",timeout=30000); s.wait_for_timeout(200)
    s.wait_for_selector('.cmp'); t=txt(s); ok('same key as before',s.evaluate("Object.values(CK().sung).map(x=>x.doh).join()")==dohs,dohs); ok('it worked','It worked.' in t and 'Breath' in t,t); s.wait_for_selector('.tn',timeout=5000); ok('both recordings side by side',s.locator('.tn').count()>=2); sh(s,'proof'); ok('2 checks kept',s.evaluate("S.checks.length")==2); ok('recordings from the check-up were pinned',s.evaluate("Takes.all().then(k=>k.filter(o=>o.pin).length)")==6)
    s.click('.tn [data-p]'); s.wait_for_timeout(200); ok('it plays',s.evaluate('!!playing')); go(s,'report'); ok('a new plan is offered after','Start day 1' in txt(s) ,txt(s)); s.click('text=Start day 1'); s.wait_for_selector('#dd'); ok('second plan starts at day 1','Day 1 of 14' in txt(s)); go(s,'progress'); sh(s,'progress')
    ok('the progress code carries the plan and both checks',s.evaluate("(()=>{const n=readCode(makeCode());return n.checks.length===2&&n.plan.id===S.plan.id&&n.plan.c===S.plan.c})()"))
    # the check-up of a sore voice
    q=phone(); q.evaluate("disk.set('.ck',{done:Date.now(),step:99,ans:{trouble:['hoarse'],after:'hurts',days:'often',watch:'same',solfa:'yes',goal:'higher'},sung:{hold:{score:60,parts:{breath:80,steady:80,timing:null,pitch:80},hits:1,total:1,notes:[{s:0,c:3}]}},cam:null,range:S.range})"); go(q,'report'); t=txt(q); ok('sore voice: get-checked line and Joshua','get your throat checked as well' in t and 'Joshua' in t,t); sh(q,'report_strain'); q.click('text=Start day 1'); q.wait_for_selector('#dd'); ok('rest first, nothing to sing','Rest it' in txt(q) and 'Sing' not in txt(q).split("Today's drill")[0],txt(q)); sh(q,'plan_strain')
    # warm-up
    go(q,'practise'); go(s,'warm'); sh(s,'warm'); s.click('#go1'); s.wait_for_timeout(500); sh(s,'warm_1',False); s.click('#nx'); s.wait_for_timeout(1500); sh(s,'warm_2',False); s.click('#nx'); s.wait_for_timeout(1200); sh(s,'warm_3',False); top=s.evaluate("Math.max(...WARMUP.filter(w=>w.sound).flatMap(w=>warmTune(w).notes.map(n=>n.m)))"); ok('warm-up stays inside the range',top<=65,top); ok('about 4 minutes',200<s.evaluate("WARMUP.reduce((n,w)=>n+(w.sound?warmTune(w).len:w.s),0)")<300,s.evaluate("WARMUP.reduce((n,w)=>n+(w.sound?warmTune(w).len:w.s),0)")); s.click('#pz'); s.click('#pz'); [ (s.click('#nx'),s.wait_for_timeout(150)) for _ in range(4)]; ok('warm','You are warm' in txt(s)); sh(s,'warm_done')
    # rhythm, tapped by a steady hand 60 ms late
    go(s,'rhythm'); sh(s,'rhythm'); go(s,'beat/rhalf'); sh(s,'beat'); s.click('#hr'); s.wait_for_timeout(900); s.click('#st'); s.evaluate("""()=>{const r=rhythmOf('rhalf'),z=+document.querySelector('#pad').dataset.z;for(const m of Rhythm.marks(r))setTimeout(()=>document.querySelector('#pad')&&document.querySelector('#pad').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true})),z-performance.now()+m.t*1000+60)}"""); s.wait_for_timeout(5000); sh(s,'beat_live',False); s.wait_for_function("document.querySelector('.big')&&/^\\d+$/.test(document.querySelector('.big').textContent)&&!document.querySelector('#pad')",timeout=30000); sc=int(s.inner_text('.big')); ok('a steady hand scores high',sc>=90,sc); sh(s,'beat_result'); ok('kept',s.evaluate("S.best.rhalf")==sc)
    # hymns
    go(s,'songs'); sh(s,'songs'); go(s,'hymn/grace'); ok('low voice gets the tenor',s.locator('.lv [aria-current]').inner_text()=='Tenor'); sh(s,'hymn'); s.click('#al'); s.wait_for_timeout(300); s.click('[data-su="0"]'); s.wait_for_timeout(500); ok('real singer plays and can be stopped',s.locator('#sp').is_visible()); s.click('#sp'); ok('credit shows','Shirley Mason' in txt(s) and 'CC BY' in txt(s)); go(s,'hymn/holy'); ok('no button where there is no recording',s.locator('[data-su]').count()==0); go(s,'hymn/friend'); ok('no Stop until something plays',not s.locator('#sp').is_visible()); ok('friend has one',s.locator('[data-su]').count()==1); sh(s,'hymn_real'); go(s,'hymn/grace')
    for part in 'sat':
        for h in ['grace','friend','holy','blessed','hail']:
            r=s.evaluate("([h,p])=>{const y=HYMNS.find(x=>x.id===h),k=hymnShift(y,p),n=partNotes(y,p,null,y.key+k,1).map(x=>x.m);return [Math.min(...n),Math.max(...n)]}",[h,part]); ok(f'{h} {part} fits',r[0]>=46 and r[1]<=69,r)
    s.evaluate("CUT=1;OFF=0"); go(s,'song/grace/t/0'); s.wait_for_timeout(200); sh(s,'song'); s.click('#ev'); s.wait_for_timeout(300); s.click('#wa'); s.click('#sg'); s.wait_for_selector('.score',timeout=40000); t=txt(s); ok('hymn line marked','out of 100' in t and s.evaluate("S.best.gracet")>=80,s.evaluate("S.best.gracet")); sh(s,'song_result'); s.click('text=Next line'); s.wait_for_timeout(200); ok('next line','saved a wretch' in txt(s)); go(s,'recordings'); ok('named in recordings','Amazing Grace, tenor' in txt(s),txt(s)); go(s,'progress')
    # privacy, voice, league demo, delete
    go(s,'privacy'); sh(s,'privacy'); go(s,'voice'); sh(s,'voice'); s.click('[data-v=tone]'); s.wait_for_timeout(200); ok('plain tones',s.evaluate("Voice.singer([{m:50}])")==''); s.click('[data-v=auto]'); go(s,'settings'); sh(s,'settings'); s.evaluate("disk.set('.demo',null)"); go(s,'league'); ok('demo is labelled','Not real singers' in txt(s)); s.wait_for_timeout(7600); sh(s,'league_demo'); s.wait_for_timeout(5000); ok('demo ends as Singer of the Week','Singer of the Week' in txt(s))
    for k in [53,54,55]: s.evaluate("k=>{S.lessons[901]={passed:1,score:1};save();go('lesson/'+k)}",k); s.wait_for_timeout(100); ok(f'lesson {k}',s.locator('.li').count()>=3); sh(s,f'lesson{k}')
    s.evaluate("disk.set('.me',{email:'x@y.z'})"); go(s,'delete'); sh(s,'delete'); s.click('#d3'); s.wait_for_timeout(400); ok('phone is empty',s.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('musicmentor')).join()")=='musicmentor.v1.dev' and s.evaluate('screen')=='welcome',s.evaluate("Object.keys(localStorage).join()")); ok('no recordings left',s.evaluate("Takes.all().then(k=>k.length)")==0); sh(s,'welcome')
    # smallest phone
    z=phone(w=320,h=568); [ (go(z,k),sh(z,'small_'+k.replace('/','_'))) for k in ['today','practise','privacy','songs','hymn/friend','song/friend/s/0','beat/rfour','league','warm']]
    ok('no page errors',not errs,errs)
finally: srv.terminate()
print('FAILED: '+str(bad) if bad else 'ALL PASSED'); sys.exit(bool(bad))
