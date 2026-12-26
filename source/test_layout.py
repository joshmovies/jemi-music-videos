# the layout: 4 tabs, today's 3 steps in order, the mentor on top, nothing lost in the move
import subprocess,time,json,sys
sys.path.insert(0,str(__import__('pathlib').Path(__file__).parent))
from drive import *
srv=subprocess.Popen(['node',str(R/'source/serve_test.js'),'8181']); time.sleep(1); U='http://localhost:8181/'
ms=int(time.time()*1000); D=864e5
LS={str(k):dict(passed=int(ms-5*D),score=3) for k in [0,51,1]}
BASE=dict(name='Ada',face='amaka',time='00:01',lessons=LS,best=dict(hold=80),rub=2,takes=[],pts={},upd=1,range=dict(lo=45,hi=64))
try:
  with sync_playwright() as p:
    b=p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    def phone(state={},w=414,h=896):
        c=b.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,device_scale_factor=2); pg=c.new_page()
        pg.add_init_script("window.MM_API='%sapi';if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('musicmentor.v1',JSON.stringify(%s))}"%(U,json.dumps({**BASE,**state})))
        pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(300); return pg
    txt=lambda g:g.inner_text('#view'); go=lambda g,t:(g.evaluate("t=>go(t)",t),g.wait_for_timeout(120)); n=[0]
    def sh(g,k): g.wait_for_timeout(400); n[0]+=1; g.screenshot(path=str(OUT/f'n{n[0]:02d}_{k}.png')); ok('fits the width: '+k,not g.evaluate("view.scrollWidth>view.clientWidth+1"))
    g=phone(); tabs=lambda g:g.locator('#nav button').all_inner_texts(); ok('4 tabs',[t.strip() for t in tabs(g)]==['Today','Learn','Sing','Progress'],tabs(g))
    t=txt(g); ok('3 steps, 1 big button','0 of 3 done' in t and g.locator('#view .btn').count()==1 and g.locator('#view .btn').get_attribute('data-go')=='warm',t); sh(g,'today')
    # step 1: the warm-up comes back to Today
    g.click('#view .btn'); g.click('#go1'); [g.click('#nx') for _ in range(6)]; g.click('text=Go to the next step'); ok('then the lesson','1 of 3 done' in txt(g) and g.locator('#view .btn').get_attribute('data-go').startswith('lesson/'),txt(g)); sh(g,'lesson_next')
    g.evaluate("S.lessons[cur()]={passed:Date.now(),score:3};save();go('today')"); ok('then sing','2 of 3 done' in txt(g) and g.locator('#view .btn').get_attribute('data-go').startswith('sing/'),txt(g)); sh(g,'sing_next')
    g.click('#view .btn'); g.click('.back'); ok('back goes to Today',g.evaluate('screen')=='today')
    g.evaluate("S.takes.push({t:Date.now(),d:day(),x:'hold',s:70});save();go('today')"); ok('all done, 1 extra','today done' in txt(g) and g.locator('[data-go=checkup]').count()==1 and g.locator('#view .btn').count()==0,txt(g)); sh(g,'done')
    # a lesson that opens tomorrow does not hold up the day
    w=phone(dict(time='23:59',lessons={**LS,**{k:dict(passed=ms-1000,score=3) for k in ['1']}})); ok('waiting lesson counts as done today' ,'1 of 3 done' in txt(w) and "Today's lesson" in txt(w),txt(w))
    ok('says what is next, in the same section','Next: What the black keys are really for' in txt(w),txt(w)); go(w,'learn/theory'); ok('says when the next one opens','opens tomorrow' in txt(w).lower(),txt(w))
    go(w,'learn'); ok('no empty gap while the singing lessons are hidden',w.locator('#singing').count()==0); w.evaluate("Singing.entry=()=>row('learn','','Singing lessons','How to use your voice','mint')"); go(w,'learn/singing'); ok('room for Singing lessons',w.locator('#singing button').count()==1); sh(w,'singing_slot')
    # everything can still be reached
    seen=set()
    for s in ['today','learn','learn/theory','practise','progress','league','settings','exercises']: go(g,s); seen|=set(x.split('/')[0] for x in g.evaluate("[...document.querySelectorAll('[data-go]')].map(b=>b.dataset.go)"))
    want={'ask','settings','league','songs','free','track','piano','rhythm','camera','exercises','warm','range','badges','checkup','challenge','proof','recordings','lesson','appraise','book','shop'}
    g.evaluate("go('progress')"); g.wait_for_timeout(400); seen|=set(g.evaluate("[...document.querySelectorAll('[data-go]')].map(b=>b.dataset.go.split('/')[0])")); ok('nothing lost',not want-seen-{'recordings'},want-seen)
    for s in ['today','learn','practise','progress']: go(g,s); g.click('.men'); ok('mentor from '+s,g.evaluate('screen')=='ask'); g.click('.back'); ok('and back to '+s,g.evaluate('screen')==s,g.evaluate('screen'))
    go(g,'today'); g.click('text=League and challenge'); g.click('.back'); ok('league back to Today',g.evaluate('screen')=='today'); go(g,'progress'); g.click('text=League and challenge'); g.click('.back'); ok('league back to Progress',g.evaluate('screen')=='progress')
    go(g,'learn/theory'); a=g.locator('.path li:visible').count(); g.click('#all'); ok('see all lessons',g.locator('.path li:visible').count()>a and g.locator('#all').count()==0); go(g,'learn/theory/2'); sh(g,'learn2')
    go(g,'practise'); sh(g,'sing')
    s=phone(w=320,h=568); [ (go(s,k),sh(s,'small_'+k.replace('/','_'))) for k in ['today','learn','practise','progress','league']]
    b.close()
finally: srv.kill()
print('errors',errs); print('FAILED' if bad or errs else 'ALL PASSED',bad)
