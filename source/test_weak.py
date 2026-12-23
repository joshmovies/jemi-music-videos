# weak topics coming back: the rules, then the screens
import subprocess, time, sys, json
from pathlib import Path
from playwright.sync_api import sync_playwright
R=Path(__file__).parent.parent; OUT=Path('/home/claude/shots'); OUT.mkdir(exist_ok=True)
srv=subprocess.Popen(['python3','-m','http.server','8152','-d',str(R)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
bad=[]; errs=[]
def ok(n,c,x=''): print('ok  ' if c else 'FAIL',n,'' if c else str(x)[:400]); (c or bad.append(n))
RULES="""()=>{const s=State.fresh(),o=[],T='2026-12-23';const d=t=>State.due(s,t).join();
State.answered(s,'0.1',true,T,1e12);o.push(Object.keys(s.miss).length===0);
State.answered(s,'0.1',false,T,1e12);o.push(d(T)===''&&d('2026-12-24')==='0.1');
State.answered(s,'0.1',true,T,1e12);o.push(s.miss['0.1'].n===0);
State.answered(s,'0.1',true,'2026-12-24',1e12);o.push(d('2026-12-26')===''&&d('2026-12-27')==='0.1');
State.answered(s,'0.1',true,'2026-12-27',1e12);o.push(d('2027-01-02')===''&&d('2027-01-03')==='0.1');
const older=JSON.parse(JSON.stringify(s));State.answered(s,'0.1',true,'2027-01-03',1e12);o.push(s.miss['0.1'].n===3&&d('2030-01-01')==='');
s.name=older.name='A';o.push(State.merge(s,older,9e15).miss['0.1'].n===3&&State.merge(older,s,9e15).miss['0.1'].n===3);
State.answered(s,'0.1',false,'2027-02-01',1e12);o.push(s.miss['0.1'].n===0&&d('2027-02-02')==='0.1');
o.push(Object.keys(State.clean({miss:{'0.1':{n:9,d:'2026-01-01',u:1},'<b>':{n:0,d:'2026-01-01',u:1},'1.7':{n:0,d:'2026-01-01',u:1},'2.0':{n:0,d:'x',u:1},'3.0':null}},9e15).miss).length===0);
const old=State.clean({name:'A'},9e15);delete old.miss;o.push(State.merge(s,old,9e15).miss['0.1'].n===0);return o}"""
try:
  with sync_playwright() as p:
    b=p.chromium.launch()
    def phone(state,w=390):
        c=b.new_context(viewport={'width':w,'height':844},is_mobile=True,has_touch=True,device_scale_factor=2); pg=c.new_page()
        base=dict(name='Joshua',face='david',time='00:01',lessons={},best={},rub=2,takes=[],pts={},upd=1,range=dict(lo=48,hi=67)); base.update(state)
        pg.add_init_script("window.MM_API='http://localhost:1/';if(!localStorage.getItem('musicmentor.v1'))localStorage.setItem('musicmentor.v1',JSON.stringify(%s))"%json.dumps(base))
        pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto('http://localhost:8152/'); return pg
    txt=lambda pg: pg.inner_text('#view'); go=lambda pg,t: pg.evaluate("t=>go(t)",t)
    def sh(pg,k): pg.wait_for_timeout(500); ok('fits '+k,not pg.evaluate("view.scrollWidth>view.clientWidth")); pg.screenshot(path=str(OUT/f'wk_{k}.png'))
    def ans(pg,right=True):
        pg.wait_for_selector('.opt:not([disabled])'); pg.evaluate("r=>{const h=document.querySelector('h1').textContent,q=Object.values({...LESSONS,...MORE}).flatMap(l=>l.test).find(t=>t.q===h);[...document.querySelectorAll('.opt')].find(o=>(o.textContent===q.a[0])===r).click()}",right)
    now=int(time.time()*1000); old=now-5*864*10**5; ds=lambda n: time.strftime('%Y-%m-%d',time.localtime(time.time()+n*86400))
    a=phone(dict(lessons={'0':dict(passed=old,score=3)}))
    for i,r in enumerate(a.evaluate(RULES)): ok('rule %d'%(i+1),r)
    # a wrong answer in a lesson test is remembered, and the old version 1.9 progress had no list
    go(a,'test/51'); ans(a,False); ok('says it returns','again on another day' in txt(a),txt(a)); a.click('#nx'); ans(a); a.click('#nx'); ans(a); a.click('#nx'); a.wait_for_selector('.pop')
    ok('one kept, due tomorrow',a.evaluate("Object.entries(S.miss).map(([k,m])=>k[0]+k[1]+m.n+m.d).join()")=='510'+ds(1),a.evaluate("JSON.stringify(S.miss)")); go(a,'today'); ok('no card today','Back again' not in txt(a))
    a.reload(); ok('kept after closing',a.evaluate("Object.keys(S.miss).length")==1); ok('kept in the progress code',a.evaluate("Object.keys(readCode(makeCode()).miss).length")==1)
    ok('an online copy without the list does not wipe it',a.evaluate("(()=>{const o=JSON.parse(JSON.stringify(S));delete o.miss;return Object.keys(State.merge(S,o,ANY).miss).length})()")==1)
    # the next day: the next lesson is open, so its test starts with the question
    a.evaluate("d=>{Object.values(S.miss)[0].d=d;S.lessons[51].passed-=2*864e5;save()}",ds(0)); go(a,'today'); ok('open lesson, no card','Start lesson' in txt(a) and 'Back again' not in txt(a),txt(a))
    go(a,'test/1'); ok('comes first in the next test','From an earlier lesson' in txt(a) and 'does not count' in txt(a),txt(a)); sh(a,'before'); ans(a); ok('3 days','comes back in 3 days' in txt(a),txt(a)); sh(a,'before_right'); a.click('#nx')
    ok('then the test','Question 1 of 3' in txt(a),txt(a))
    for r in (True,True,False): ans(a,r); a.click('#nx')
    a.wait_for_selector('.pop'); ok('old question not counted','2/3' in txt(a) and 'You passed' in txt(a),txt(a))
    # nothing open: the card on Today
    m={'%d.%d'%(k,j):dict(n=n,d=ds(-1),u=now) for k,j,n in ((0,0,0),(0,1,1),(1,2,2),(51,0,0),(51,1,0),(2,0,0))}
    c=phone(dict(time='23:59',lessons={str(k):dict(passed=now,score=2) for k in (0,51,1)},miss={**m,'204.0':dict(n=0,d=ds(-1),u=now)}),360)
    # lesson 2.0 and 204.0 are not taught yet, so 5 are due
    go(c,'today'); ok('card with 5',"5 questions you missed" in txt(c),txt(c)); c.evaluate("document.querySelector('[data-go=again]').scrollIntoView({block:'center'})"); sh(c,'card'); c.click('[data-go=again]')
    ans(c,False); ok('way back to the lesson','Go back to' in txt(c),txt(c)); sh(c,'again_wrong'); c.click('#nx')
    for i in range(4): ans(c); c.click('#nx')
    c.wait_for_selector('.pop'); ok('result','4/5' in txt(c),txt(c)); sh(c,'again_done'); ok('one was learnt',c.evaluate("S.miss['1.2'].n")==3 or c.evaluate("S.miss['1.2'].n")==0); go(c,'today'); ok('card gone','Back again' not in txt(c)); ok('counts for the streak',c.evaluate("streak()")==1); go(c,'again'); ok('nothing left opens Today',c.evaluate('screen')in('today','again') and 'Evening' in txt(c) or 'Morning' in txt(c) or 'Afternoon' in txt(c))
    # appraisal misses come back too, even for lessons skipped by moving up
    e=phone(dict(lessons={'901':dict(passed=old,score=1)},miss={'9.1':dict(n=0,d=ds(-1),u=now)})); ok('skipped lesson comes back after moving up',e.evaluate("due().length")==1)
    # exercises
    tk=lambda x,s,ago: dict(t=now-ago*864*10**5,d=ds(-ago),x=x,s=s)
    f=phone(dict(takes=[tk('dms',50,3),tk('dms',48,3),tk('five',40,2),tk('five',72,2)],best=dict(dms=80,five=72,hold=90))); ok('weak exercise returns first',f.evaluate("weakEx().id+nextEx().id")=='dmsdms'); go(f,'practise'); ok('says why','Last time you got 48' in txt(f),txt(f)); sh(f,'practise')
    g=phone(dict(takes=[tk('dms',50,1),tk('dms',48,0)],best=dict(dms=80))); ok('not twice in one day',g.evaluate("weakEx()===undefined"))
    ok('no page errors',not errs,errs)
finally: srv.terminate()
print('FAILED: '+str(bad) if bad else 'ALL PASSED'); sys.exit(bool(bad))
