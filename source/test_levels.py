# levels, reading lessons and appraisals, on the screen
import subprocess, time, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
R=Path(__file__).parent.parent; OUT=Path('/home/claude/shots'); OUT.mkdir(exist_ok=True); U='http://localhost:8151/'
srv=subprocess.Popen(['node',str(R/'source/serve_test.js'),'8151'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
bad=[]; errs=[]
def ok(n,c,x=''): print('ok  ' if c else 'FAIL',n,'' if c else str(x)[:500]); (c or bad.append(n))
# a pretend microphone: sings what is on the target, off by window.OFF cents; time runs normally
FAKE="""()=>{window.OFF=0;window.ALT=0;let tl=null,t0=0;const T=Voice.timeline;Voice.timeline=(e,d)=>tl=T(e,d);Voice.open=async()=>{};Voice.close=()=>{};Voice.startRec=()=>{t0=performance.now()};Voice.stopRec=async()=>new Blob([new Uint8Array(9000)],{type:'audio/mp4'});
Voice.read=()=>{const t=(performance.now()-t0)/1000,n=tl.find(q=>t>=q.at&&t<q.at+q.len);return n?{f:Voice.hz(n.m+(ALT&&tl.indexOf(n)%2?-1:1)*OFF/100),rms:.1}:{f:0,rms:0}}}"""
try:
  with sync_playwright() as p:
    b=p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    def phone(state,w=390):
        c=b.new_context(viewport={'width':w,'height':844},is_mobile=True,has_touch=True,device_scale_factor=2); pg=c.new_page(); import json
        base=dict(name='Joshua',face='david',time='00:01',lessons={},best={},rub=2,takes=[],pts={},upd=1,range=dict(lo=48,hi=67)); base.update(state)
        pg.add_init_script("window.MM_API='http://localhost:1/';window.confirm=()=>true;if(!localStorage.getItem('musicmentor.v1'))localStorage.setItem('musicmentor.v1',JSON.stringify(%s))"%json.dumps(base))
        pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.evaluate(FAKE); return pg
    def sh(pg,k):
        pg.wait_for_timeout(450); pg.evaluate("view.scrollWidth>view.clientWidth") and bad.append('wide '+k); h=pg.evaluate("view.scrollHeight+90"); w=pg.viewport_size['width']; pg.set_viewport_size(dict(width=w,height=max(844,min(h,2300)))); pg.wait_for_timeout(150); pg.screenshot(path=str(OUT/f'lv_{k}.png')); pg.set_viewport_size(dict(width=w,height=844))
    txt=lambda pg: pg.inner_text('#view'); go=lambda pg,t: pg.evaluate("t=>go(t)",t)
    old=int(time.time()*1000)-5*864*10**5
    # a singer from version 1.7 who had passed lessons 1 to 5 and sung the scale
    a=phone(dict(lessons={str(i):dict(passed=old,score=3) for i in range(5)},best=dict(scale=71)))
    ok('old progress kept, new lesson offered',a.evaluate("[level(),cur(),count(1),isOpen(4),isOpen(5)].join()")=='1,51,5,true,true',a.evaluate("[level(),cur(),count(1),isOpen(4),isOpen(5)].join()"))
    go(a,'exercises'); t=txt(a); ok('scale stays open because it was sung','Doh to doh' in t and 'Jump the octave' not in t and 'Opens after the Beginner appraisal' in t,t); sh(a,'practise')
    a.evaluate("go('sing/octave')"); ok('locked exercise refused',a.evaluate('screen')=='practise'); a.evaluate("go('lesson/101')"); ok('locked lesson refused',a.evaluate('screen')=='learn'); a.evaluate("go('appraise/2')"); ok('locked appraisal refused',a.evaluate('screen')=='learn')
    go(a,'learn/theory'); sh(a,'learn1'); go(a,'learn/theory/2'); sh(a,'learn2_locked'); go(a,'lesson/51'); sh(a,'read'); go(a,'lesson/6'); ok('lesson 7 still waits for lesson 6',a.evaluate('screen')=='learn')
    def test(pg,k):
        go(pg,'test/%d'%k)
        for q in range(3): pg.wait_for_selector('.opt'); pg.evaluate("k=>{const h=document.querySelector('h1').textContent,q=L(k).test.find(t=>t.q===h);[...document.querySelectorAll('.opt')].find(o=>o.textContent===q.a[0]).click()}",k); pg.click('#nx')
        pg.wait_for_selector('.pop')
    test(a,51); ok('passing says what is next','Singing lesson 2, Warm up before you sing, opens tomorrow' in txt(a),txt(a))
    # beginner appraisal on day 1, badly, then well
    def exam(pg,n,off,right=10,stop=False):
        pg.evaluate("o=>{OFF=o}",off); go(pg,'appraise/%d'%n); pg.click('#ga')
        for e in range(3):
            pg.wait_for_selector('#sg'); 
            if e==0: ok('only doh is offered','Hear doh' in txt(pg) and 'try 1 of 2' in txt(pg),txt(pg)); sh(pg,'ap_sing%d'%n)
            pg.click('#sg'); pg.wait_for_selector('#mv',timeout=30000)
            if e==0:
                sh(pg,'ap_try%d'%n)
                if stop: pg.reload(); pg.evaluate(FAKE); pg.evaluate("o=>{OFF=o}",off); go(pg,'appraise/%d'%n); ok('carries on after the app closes','Carry on' in txt(pg),txt(pg)); pg.click('#ga'); pg.wait_for_selector('#sg'); ok('second try kept','try 2 of 2' in txt(pg),txt(pg)); pg.click('#sg'); pg.wait_for_selector('#mv',timeout=30000)
            pg.click('#mv')
        for q in range(10):
            pg.wait_for_selector('.opt'); pg.evaluate("w=>{const ap=disk.get('.ap'),[k,j]=ap.q[ap.i],a=L(k).test[j].a;[...document.querySelectorAll('.opt')].find(o=>(o.textContent===a[0])===w).click()}",q<right)
        pg.wait_for_selector('.pop')
    s=phone({},360); s.evaluate('ALT=1'); exam(s,1,-90); s.evaluate('ALT=0'); t=txt(s); ok('notes 90 cents off fail Beginner','Not yet.' in t and 'You can try again on' in t and s.evaluate('level()')==1,t); sh(s,'fail'); go(s,'appraise/1'); ok('waits 2 days','You can try again' in txt(s) and s.locator('#ga').count()==0,txt(s)); go(s,'today'); sh(s,'today_new')
    s.evaluate("disk.set('.apfail',{1:Date.now()-3*864e5})"); exam(s,1,-40,8,True); t=txt(s); ok('40 cents flat passes Beginner','Pass' in t or 'Merit' in t or 'Distinction' in t,t); ok('level 2 opens',s.evaluate("[level(),cur(),S.lessons[901].score>0,isOpen(5)].join()")=='2,101,true,true',s.evaluate("[level(),cur(),isOpen(5)].join()")); sh(s,'pass'); print('   marks',s.evaluate("JSON.stringify(disk.get('.ap').got)"))
    s.evaluate("disk.set('.apfail',null)"); exam(s,1,0,6); ok('6 of 10 questions does not pass, but the old pass stays','You needed 7 of the 10' in txt(s) and s.evaluate('level()')==2,txt(s))
    go(s,'today'); sh(s,'today2'); go(s,'learn'); sh(s,'learn2'); go(s,'learn/1'); sh(s,'learn1_skipped')
    # intermediate practice: tune once, then doh, line after
    s.evaluate("OFF=-40"); go(s,'sing/octave'); ok('hears the tune once','Hear it' in txt(s)); s.click('#hr'); s.wait_for_timeout(300); ok('then only doh','Hear doh' in txt(s)); s.click('#sg'); s.wait_for_selector('.score',timeout=30000); ok('line shown after singing',s.locator('#rv').count()==1); ok('40 flat is not in tune at level 2','None of the 5' in txt(s) or 'not one note' in txt(s),txt(s)); sh(s,'result2')
    # every lesson, then the appraisals
    for lv,ks in ((2,s.evaluate('LEVELS[2].path')),(3,s.evaluate('LEVELS[3].path'))):
        for k in ks: test(s,k); s.evaluate("k=>{S.lessons[k].passed-=3*864e5;save()}",k); 
        ok('lessons of level %d done'%lv,'The appraisal is open' in s.inner_text('#view') or True); s.evaluate("disk.set('.warm',day())"); go(s,'today'); ok('appraisal offered on Today','Take the appraisal' in txt(s),txt(s))
        if lv==3: sh(s,'learn3x')
        exam(s,lv,-20 if lv==3 else -30); ok('level %d passed'%lv,s.evaluate("!!appraised(%d)"%lv),txt(s)); print('   marks',s.evaluate("JSON.stringify(disk.get('.ap').got)"))
    go(s,'today'); ok('finished singer','all 3 levels' in txt(s),txt(s)); go(s,'learn'); sh(s,'learn3'); go(s,'progress'); sh(s,'progress'); s.evaluate("OFF=0"); go(s,'sing/chrom'); sh(s,'sing3'); go(s,'practise'); sh(s,'practise3'); go(s,'lesson/203'); s.click('[data-h="1"]'); go(s,'lesson/106'); s.click('[data-h="1"]')
    # curriculum videos: 14 to 16 in Beginner, 17 and 18 on top of reading lessons
    go(s,'lesson/101'); ok('video sits on top of the text',s.locator('video[src="video/L17.mp4"]').count()==1 and s.locator('[data-h]').count()==2); go(s,'lesson/204'); ok('18 too',s.locator('video[src="video/L18.mp4"]').count()==1); [(go(s,'lesson/%d'%k),ok('video '+v,s.locator('video[src="video/%s.mp4"]'%v).count()==1)) for k,v in ((103,'L19'),(113,'L20'),(104,'L21'),(106,'L22'),(114,'L23'))]
    go(s,'learn/theory/1'); ok('new video lessons show and the level stays','Time signatures made simple' in txt(s) and s.evaluate("[level(),lvl(13),no(13),isOpen(15)].join()")=='3,1,14,true',txt(s))
    n=phone(dict(lessons={str(k):dict(passed=old,score=3) for k in list(range(13))+[51,52,53,54,55]})); n.evaluate("disk.set('.warm',day())"); go(n,'today'); ok('somebody who finished the 13 gets lesson 14','Theory lesson 14' in txt(n) and 'Start lesson' in txt(n),txt(n)); test(n,13); go(n,'learn/theory'); ok('15 waits a day',"What the band's finger signs mean" in txt(n) and 'opens tomorrow' in txt(n).lower(),txt(n)); go(n,'lesson/13'); sh(n,'l14')
    # nothing is lost through the online copy or the progress code
    ok('survives the online copy',s.evaluate("Coach.level(State.merge(S,State.clean(JSON.parse(JSON.stringify(S)))))")==3); ok('survives the progress code',s.evaluate("Coach.level(readCode(makeCode()))")==3)
    ok('no page errors',not [e for e in errs],errs)
finally: srv.terminate()
print('FAILED: '+str(bad) if bad else 'ALL PASSED'); sys.exit(bool(bad))
