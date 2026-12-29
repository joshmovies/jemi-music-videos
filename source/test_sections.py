# the 5 sections on Learn: every lesson has 1 home, each section opens by itself, videos keep their order, nothing passed is lost
import subprocess,time,json,sys
sys.path.insert(0,str(__import__('pathlib').Path(__file__).parent))
from drive import *
srv=subprocess.Popen(['node',str(R/'source/serve_test.js'),'8191']); time.sleep(1); U='http://localhost:8191/'
ms=int(time.time()*1000); D=864e5; LATE=max(0,(ms-1798156800000)/864e5)   # days since 25 December 2026, when the promise to older singers ended
P=lambda ks,d=5:{str(k):dict(passed=int(ms-d*D),score=3) for k in ks}
try:
  with sync_playwright() as p:
    b=p.chromium.launch()
    def phone(les={},w=390,h=844,**x):
        c=b.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,device_scale_factor=2); g=c.new_page(); st={**dict(name='Ada',face='amaka',time='00:01',lessons=les,best=dict(hold=80),rub=2,takes=[],pts={},upd=1,range=dict(lo=45,hi=64)),**x}
        g.add_init_script("window.MM_API='%sapi';if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('musicmentor.v1',JSON.stringify(%s))}"%(U,json.dumps(st))); g.on('pageerror',lambda e:errs.append(str(e))); g.goto(U); g.wait_for_timeout(300); return g
    txt=lambda g:g.inner_text('#view'); go=lambda g,t:(g.evaluate("t=>go(t)",t),g.wait_for_timeout(120))
    def sh(g,k): g.wait_for_timeout(500); g.screenshot(path=str(OUT/f'sec_{k}.png'),full_page=False); ok('fits the width: '+k,not g.evaluate("view.scrollWidth>view.clientWidth+1"))
    g=phone(); ok('every lesson is in 1 section',g.evaluate("(()=>{const a=LEVELS.slice(1).flatMap(v=>v.path).sort(),b=SECTIONS.flatMap(s=>s.les).sort();return a.length===new Set(b).size&&String(a)===String(b)})()"))
    ok('videos sit at their own number',g.evaluate("Object.entries(MORE).filter(([k,l])=>/^L/.test(l.video||'')).every(([k,l])=>no(+k)===+l.video.slice(1))&&no(0)===1&&no(15)===16"))
    go(g,'learn'); t=txt(g); ok('5 sections in order',[t.find(x) for x in ['Singing','Music theory','Ear and harmony','Music psychology','Music spirituality']]==sorted(t.find(x) for x in ['Singing','Music theory','Ear and harmony','Music psychology','Music spirituality']) and t.count('Coming soon')==2,t); ok('the 25 videos stay hidden',g.evaluate('Singing.OPEN')==False and 'Singing lessons' not in t); sh(g,'learn')
    for s,l in (('singing',51),('theory',0),('ear',52)): ok('a new singer can start '+s,g.evaluate('isOpen(%d)'%l)); g.click('[data-go="learn/%s"]'%s); sh(g,s); g.click('.back'); ok('back to the sections',g.locator('#secs').count()==1)
    go(g,'learn/psychology'); ok('an empty section does not open',g.locator('#secs').count()==1)
    go(g,'learn/theory'); g.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); g.wait_for_timeout(100); ok('coming back keeps the section',g.locator('.path').count()==1); g.click('.path .btn'); ok('lesson opens','heory lesson 1' in txt(g),txt(g)); g.click('.back'); ok('back to its section','Music theory' in txt(g) and g.locator('.path').count()==1)
    go(g,'learn/theory/2'); sh(g,'theory2_locked'); ok('level 2 is locked','Opens after Beginner' in txt(g) and not g.evaluate('isOpen(101)'))
    g.evaluate("S.lessons[0]={passed:Date.now(),score:3};S.time='23:59';save()"); ok('the next one in the section waits a day',not g.evaluate('isOpen(1)')); ok('other sections stay open',g.evaluate('isOpen(51)&&isOpen(52)')); g.evaluate("for(const k of [51,53,54])S.lessons[k]={passed:Date.now()-4*864e5,score:3};save()"); go(g,'today'); ok('Today counts 1 lesson as enough',"Today's lesson" in txt(g),txt(g)); sh(g,'today_done'); ok('what comes next is in the same section','heory lesson 2' in g.evaluate('after(0)'),g.evaluate('after(0)'))
    # nobody loses a lesson: walk the old order and compare what was open before with what is open now
    OLD={1:[0,51,1,52,2,53,3,4,54,5,6,7,55,8,9,10,11,12,13,14,15],2:[101,102,103,113,104,109,105,106,114,107,110,108,111,112],3:[201,202,203,209,204,205,211,206,210,207,212,208]}; lost=[]
    for lv,o in OLD.items():
        base={**P(sum([OLD[q] for q in range(1,lv)],[])),**{str(900+q):dict(passed=int(ms-(5+LATE)*D),score=2) for q in range(1,lv)}}
        for i in range(len(o)+1):
            r=g.evaluate("([l,o])=>{S.lessons=l;S.time='00:01';return [level(),o.filter(k=>!isOpen(k)),cur()===undefined||isOpen(cur())]}",[{**base,**P(o[:i],2+LATE)},o[:i+1]])
            if r[0]!=lv or r[1] or not r[2]: lost.append((lv,i,r))
    ok('nothing that was open has closed, at every point of every level',not lost,lost[:6])
    # the levels of 26 December: whatever version 4.1 had open is still open, in every section, however far the singer was
    V41={'singing':{1:[51,53,54,55],2:[109,110,111,112],3:[209,205,211,206,207,212,208]},'theory':{1:list(range(16)),2:[101,204,103,113,104,106,114,102,105],3:[201,202,203]},'ear':{1:[52],2:[107,108],3:[210]}}; gone=[]
    for lv in (1,2,3):
        old=[k for z in V41.values() for q in range(1,lv) for k in z[q]]
        for z,m in V41.items():
            for i in range(len(m[lv])+1):
                want=m[lv][:i+1]+[y[lv][0] for y in V41.values()]
                r=g.evaluate("([l,w])=>{S.lessons=l;S.time='00:01';return [level(),w.filter(k=>!isOpen(k)),cur()===undefined||lvl(cur())===level()]}",[{**P(old),**P(m[lv][:i],2+LATE),**{str(900+q):dict(passed=int(ms-(5+LATE)*D),score=2) for q in range(1,lv)}},want])
                if r[0]!=lv or r[1] or not r[2]: gone.append((lv,z,i,r))
    ok('nothing open in 4.1 has closed',not gone,gone[:8])
    s=phone({**P([0,1,2,51])},w=320,h=568); go(s,'learn'); sh(s,'small_learn'); go(s,'learn/singing'); sh(s,'small_singing')
    k=phone(P([0,51])); k.evaluate("disk.set('.singpre',1)"); k.reload(); k.wait_for_timeout(500); go(k,'learn'); ok('on Joshua\'s phone the count includes the videos','of 40 done' in txt(k),txt(k)); go(k,'learn/singing'); ok('and the videos are at the top of Singing',k.locator('#singing').count()==1); sh(k,'joshua_singing')
finally: srv.kill()
ok('no page errors',not errs,errs); print('FAILED' if bad else 'ALL GOOD',bad); sys.exit(bool(bad))
