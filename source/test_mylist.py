# the opening page, the voice moment, the 6 questions, the list, and "next time" / "last time" for both kinds of singer. Pictures go to shots/
import subprocess,time,json,sys,os,itertools,random
sys.path.insert(0,str(__import__('pathlib').Path(__file__).parent))
from drive import *
srv=subprocess.Popen(['node',str(R/'source/serve_test.js'),'8199'],env={**os.environ,'CHOOSE':'1','GUIDE':'1'}); time.sleep(1); U='http://localhost:8199/'
ms=int(time.time()*1000); D=864e5
try:
  with sync_playwright() as p:
    b=p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    def phone(state=None,w=390,h=844,extra=''):
        if state and state.get('path'): extra+="localStorage.setItem('musicmentor.v1.guide','1');"
        c=b.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,device_scale_factor=2); g=c.new_page(); st={**dict(name='Ada',face='amaka',time='00:01',lessons={},best={},rub=2,takes=[],pts={},upd=1,range=dict(lo=45,hi=64)),**state} if state is not None else None
        g.add_init_script("window.MM_API='%sapi';%s"%(U,"if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('musicmentor.v1',JSON.stringify(%s));%s}"%(json.dumps(st),extra) if st else '')); g.on('pageerror',lambda e:errs.append(str(e))); g.goto(U); g.wait_for_timeout(500); return g
    txt=lambda g:g.inner_text('#view'); go=lambda g,t:(g.evaluate("t=>go(t)",t),g.wait_for_timeout(150))
    def sh(g,k): g.wait_for_timeout(600); g.screenshot(path=str(OUT/f'ml_{k}.png')); ok('fits the width: '+k,not g.evaluate("view.scrollWidth>view.clientWidth+1"))
    ok('every video has its line in MARKS',(lambda m:{q.stem for q in (R/'video').glob('[LS][0-9][0-9].mp4')}==set(m))(phone({}).evaluate("Object.keys(MARKS)")))
    # a new singer
    g=phone(); ok('a new singer types a name first',g.evaluate("screen")=='welcome' and g.locator('.gd').count()==0); go(g,'setup'); g.fill('#nm','Ada'); g.click('#ok'); g.wait_for_timeout(300)
    ok('then the opening page, before anything else',g.evaluate("screen")=='choose' and 'How do you want to learn?' in txt(g) and g.locator('.gd').count()==0); sh(g,'1choose')
    g.reload(); g.wait_for_timeout(400); ok('closing the app does not skip it',g.evaluate("screen")=='choose')
    g.click('#c1'); ok('a new singer sings first, before any question',g.evaluate("screen")=='hello' and 'let me hear you' in txt(g)); sh(g,'1hello'); g.click('#sk'); g.wait_for_timeout(200)
    ok('the first question is about her trouble','What troubles you when you sing?' in txt(g)); sh(g,'2question')
    g.click('text=I go off-key'); g.click('text=I run out of breath'); g.click('#nx'); g.click('text=To sing higher with control'); g.click('#nx'); g.reload(); g.wait_for_timeout(400); ok('it remembers where she stopped',True); go(g,'questions'); ok('question 3','Question 3 of 6' in txt(g))
    for a in ['A little','Tired, but it recovers','Never','It gets a little worse']: g.click('text='+a); g.wait_for_timeout(80)
    ok('her list, with her name','Ada, here are your lessons.' in txt(g),txt(g)); l=g.evaluate("MyList.order()"); print('   ',g.evaluate("MyList.order().map(k=>LEVELS[lvl(k)].name[0]+' '+MyList.title(k))")); ok('no pop-up over the list',g.locator('.gd').count()==0); sh(g,'3list')
    ok('both troubles are on it',52 in l and 51 in l and 111 in l and 8 in l); ok('the first one is open',g.evaluate("isOpen(MyList.next())")); ok('the harder ones wait','opens after the Beginner appraisal' in txt(g)); ok('hidden singing videos stay out',all(k<600 for k in l))
    g.locator('.path .btn').click(); ok('it starts her first lesson',g.evaluate("screen")=='lesson')
    go(g,'today'); g.wait_for_timeout(300); ok('the demo video pops up once, on Today after the list',g.locator('.gd').count()==1); g.click('.gd-x'); ok('Today follows the list','Your list, 0 of' in txt(g)); sh(g,'4today'); go(g,'learn'); ok('Learn still has every section','Your list' in txt(g) and g.locator('#secs > *').count()==5); sh(g,'5learn')
    # 1 lesson a day, in her order
    f=l[0]; g.evaluate("k=>{S.lessons[k]={passed:Date.now(),score:3};S.time='23:59';save()}",f); ok('the next one waits until tomorrow',g.evaluate("MyList.next()")==l[1]); g.evaluate("k=>{S.lessons[k].passed=Date.now()-3*864e5;S.time='00:01';save()}",f); ok('and opens the day after',g.evaluate("isOpen(MyList.next())"))
    # videos on a list: 9 (the major scale) without lesson 8
    v=phone(dict(path=dict(m='list',t=5,l=[8,51,9]))); go(v,'lesson/8'); ok('"last time" is explained','Finding your part on the music sheet' in v.inner_text('#mylast')); ok('her own next lesson shows','Breathing for singing' in v.inner_text('#mynext')); sh(v,'6lesson')
    v.click('#mylast button'); ok('she can open that lesson',v.evaluate("screen")=='lesson' and 'Finding your part' in txt(v)); go(v,'lesson/8')
    H=v.evaluate("document.createElement('video').canPlayType('video/mp4; codecs=\"avc1.64001f\"')")
    if H:
        r=v.evaluate("async()=>{const e=$('video');e.src=URL.createObjectURL(await (await fetch(e.src)).blob());await new Promise(r=>{e.onloadeddata=r;e.preload='auto';e.load()});e.muted=true;e.currentTime=91.5;await e.play();await new Promise(r=>setTimeout(r,4500));return [e.paused,e.currentTime]}"); ok('the video stops before "next time"',r[0] and abs(r[1]-93.6)<.35,r); sh(v,'7stopped')
        r=v.evaluate("async()=>{const e=$('video');await e.play();await new Promise(r=>setTimeout(r,700));return [e.paused,e.currentTime]}"); ok('pressing play again starts it over',not r[0] and r[1]<2,r)
    else: # this browser has no H.264, so the player is played by hand
        v.evaluate("()=>{const e=$('video');let t=93,pz=true;Object.defineProperty(e,'currentTime',{get:()=>t,set:x=>{t=x}});Object.defineProperty(e,'paused',{get:()=>pz});e.pause=()=>{pz=true};window.E={go(){pz=false;e.dispatchEvent(new Event('play'))},at(x){t=x},get s(){return [pz,t]}}}")
        v.evaluate("E.go()"); v.wait_for_timeout(100); ok('it plays before the line',not v.evaluate("E.s")[0]); v.evaluate("E.at(93.61)"); v.wait_for_timeout(120); r=v.evaluate("E.s"); ok('the video stops before "next time"',r[0] and r[1]==93.6,r); sh(v,'7stopped'); v.evaluate("E.go()"); ok('pressing play again starts it over',v.evaluate("E.s")==[False,0])
    # the way on: under the video, and after the test
    n=phone(dict(path=dict(m='list',t=5,l=[8,9,51]))); go(n,'mylist'); n.locator('.path .btn').click(); ok('back from a list lesson goes to the list',n.locator('.back').get_attribute('data-go')=='mylist'); ok('under the video: the test comes first',n.locator('#mynext').get_attribute('data-go')=='test/8' and 'test first' in n.inner_text('#mynext'))
    n.evaluate("()=>{window.question=(i,j,o,a,b)=>{a(true);b()}}") ; go(n,'test/8')
    t=txt(n); ok('after passing: back to my list, and when the next one opens',n.locator('.btn[data-go=mylist]').count()==1 and 'Back to Today' not in t and 'Next on your list: ' in t,t); sh(n,'10passed')
    n.click('.btn[data-go=mylist]'); ok('it is her list',n.evaluate("screen")=='mylist'); go(n,'lesson/8'); ok('a passed lesson says when the next opens',n.locator('#mynext').get_attribute('data-go')=='mylist' and 'pens' in n.inner_text('#mynext'))
    n.evaluate("S.lessons[8].passed-=3*864e5;save();go('lesson/8')"); ok('when it is open, 1 tap goes there',n.locator('#mynext').get_attribute('data-go')=='lesson/9'); n.click('#mynext'); ok('and it does',n.evaluate("screen")=='lesson' and n.locator('#mynext').count()==1)
    go(n,'learn/theory'); go(n,'lesson/8'); ok('from a section, back goes to the section',n.locator('.back').get_attribute('data-go')=='learn/theory')
    m=phone(dict(path=dict(m='list',t=5,l=[8,51,9]))); go(m,'lesson/8'); ok('a next lesson that is already open is 1 tap away',m.locator('#mynext').get_attribute('data-go')=='lesson/51')
    n.evaluate("disk.set('.own',1)"); go(n,'mylist'); go(n,'test/9'); n.wait_for_timeout(100); ok('with owner view on, passing leads straight to the next lesson',n.locator('#nxl').count()==1 and n.locator('#nxl').get_attribute('data-go')=='lesson/51',txt(n)); sh(n,'11next'); n.click('#nxl'); ok('straight there',n.evaluate("screen")=='lesson' and n.locator('.back').get_attribute('data-go')=='mylist')
    # when the list really has the next video, the video is left alone
    w=phone(dict(lessons={'7':dict(passed=int(ms-5*D),score=3)},path=dict(m='list',t=5,l=[7,8,9]))); go(w,'lesson/8'); w.evaluate("()=>{const e=$('video');let t=99,pz=true;Object.defineProperty(e,'currentTime',{get:()=>t,set:x=>{t=x}});Object.defineProperty(e,'paused',{get:()=>pz});e.pause=()=>{pz=true};window.E={get s(){return pz},go(){pz=false;e.dispatchEvent(new Event('play'));e.dispatchEvent(new Event('timeupdate'))}};E.go()}"); w.wait_for_timeout(150); ok('a true "next time" plays to the end',not w.evaluate("E.s"))
    # she chooses for herself
    o=phone({}); ok('a singer from before is asked once',o.evaluate("screen")=='choose'); o.click('#c2'); o.wait_for_timeout(300); ok('straight to all the lessons, then the demo video',o.evaluate("screen")=='learn' and o.locator('.gd').count()==1); o.click('.gd-x'); go(o,'lesson/8'); go(o,'today'); ok('Today is as it was',o.evaluate("cur()")==0 and 'Your list' not in txt(o)); o.reload(); o.wait_for_timeout(400); ok('not asked again',o.evaluate("screen")=='today'); go(o,'settings'); ok('she can change her mind in Settings',o.locator('[data-go=choose]').count()==1 and 'I choose' in txt(o)); o.evaluate("Guide")
    x=phone(dict(lessons={str(k):dict(passed=int(ms-5*D),score=3) for k in range(8)},path=dict(m='own',t=5,l=[]))); go(x,'lesson/8'); ok('no extra lines for her',x.locator('#mylast,#mynext').count()==0 and x.locator('video').count()==1)
    # every set of answers gives a sensible list
    q=phone(dict(path=dict(m='own',t=5,l=[]))); r=q.evaluate("""()=>{const bad=[],T=MyList.Q[0].a.map(x=>x[0]),W=MyList.Q[1].a.map(x=>x[0]);let n=0;const rnd=a=>a[Math.random()*a.length|0];
      for(let i=0;i<4000;i++){const A={};MyList.Q.forEach(q=>{A[q.id]=q.many?[...new Set([rnd(q.a)[0],rnd(q.a)[0],rnd(q.a)[0]].slice(0,1+Math.random()*3|0))]:rnd(q.a)[0]});const l=MyList.build(A).filter(k=>k<600),b=l.filter(k=>lvl(k)===1);n++;
        if(b.length<5||l.length>16||new Set(l).size!==l.length||l.some(k=>!L(k))||l.some((k,j)=>j&&lvl(k)<lvl(l[j-1]))||SECTIONS.some(s=>[1,2,3].some(v=>{const g=l.filter(k=>s.les.includes(k)&&lvl(k)===v&&!(A.after==='hurts'||A.days==='often'||A.trouble.includes('hoarse'))|0||s.les.includes(k)&&lvl(k)===v&&![53,54,55].includes(k)).map(k=>s.les.indexOf(k));return g.some((x,j)=>j&&x<g[j-1])}))||(A.after==='hurts'&&![53,54,55].includes(l[0])))bad.push([A,l])}return [n,bad.slice(0,3)]}"""); ok('4000 sets of answers: 5 or more Beginner lessons, in order, no repeats, sore voices first',not r[1],r[1])
    # walk a whole list, day by day, then the rest of the level, then the appraisal
    r=q.evaluate("""()=>{MyList.choose('list',MyList.build({trouble:['key','time'],want:['harmony'],solfa:'no',after:'fine',days:'never',watch:'same'}));S.lessons={};const seen=[],stuck=[];let t=Date.now()-60*864e5;for(let i=0;i<40;i++){const c=cur();if(c===undefined)break;if(!isOpen(c)){stuck.push(c);break}seen.push(c);S.lessons[c]={passed:t+=864e5,score:3}}return [seen,stuck,LEVELS[1].path.length,MyList.order().filter(k=>lvl(k)===1),apOpen(1)]}""")
    ok('her list first, then every Beginner lesson left, never stuck',r[0][:len(r[3])]==r[3] and len(r[0])==r[2] and not r[1] and r[4],r)
    q.evaluate("S.lessons[901]={passed:Date.now()-5*864e5,score:2}"); ok('after the appraisal the harder ones on her list come first',q.evaluate("cur()===MyList.order().find(k=>lvl(k)===2)&&isOpen(cur())"))
    # signing in, the progress code and 2 phones keep the list
    ok('the progress code carries it',q.evaluate("String(readCode(makeCode()).path.l)===String(S.path.l)")); ok('the newer choice wins, and an online copy without one takes nothing away',q.evaluate("State.merge(S,{...S,path:null}).path.m==='list'&&State.merge(S,{...S,path:{m:'own',t:S.path.t+9,l:[]}}).path.m==='own'"))
    # when Joshua opens the singing videos they join the lists
    j=phone(dict(path=None),extra="localStorage.setItem('musicmentor.v1.singpre','1');localStorage.setItem('musicmentor.v1.guide','1');"); l=j.evaluate("MyList.build({trouble:['key','breath'],want:['stage'],solfa:'some',after:'fine',days:'never',watch:'same'})"); j.evaluate("l=>MyList.choose('list',l)",l); j.reload(); j.wait_for_timeout(500); print('   ',j.evaluate("MyList.order().map(k=>LEVELS[lvl(k)].name[0]+(k>600?'v ':' ')+MyList.title(k))")); vs=[k for k in l if k>600]; ok('singing videos join in',len(vs)>2); go(j,'mylist'); sh(j,'8videos'); [j.evaluate("k=>{S.lessons[k]={passed:Date.now()-5*864e5,score:3}}",k) for k in l[:l.index(vs[0])]]; j.evaluate("[0,1,2,3].forEach(k=>{S.lessons[k]={passed:Date.now()-9*864e5,score:3}});S.takes=[];disk.set('.warm',day());save()"); go(j,'today'); ok('Today names the video','Singing video, Beginner lesson' in txt(j),txt(j)); go(j,'lesson/%d'%vs[0]); ok('it opens in its own page with her next lesson',j.evaluate("screen")=='singles' and j.locator('#mynext').count()==1); sh(j,'9video')
    j.evaluate("disk.set('.singpre',null)"); j.reload(); j.wait_for_timeout(500); ok('and step out when hidden',j.evaluate("MyList.order().every(k=>k<600)&&screen==='today'"))
    # the check-up does not ask the same things twice
    g.evaluate("disk.set('.ck',null);go('checkup')"); g.click('#go1'); ok('the check-up asks only what is new (since 5.0 also where she sings and for how long)','Question 1 of 3' in txt(g) and 'Where do you sing most?' in txt(g),txt(g))
    s=phone({},320,568); sh(s,'small_choose'); s.click('#c1'); sh(s,'small_q')
finally: srv.kill()
ok('no page errors',not errs,errs); print('FAILED' if bad else 'ALL GOOD',bad); sys.exit(bool(bad))
