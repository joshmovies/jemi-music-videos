# signs in, joins two phones, sets reminders, upgrades old progress: all against the pretend backend
import subprocess, time, json, urllib.request, re, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
H=Path(__file__).parent; OUT=Path('/home/claude/shots'); OUT.mkdir(exist_ok=True); U='http://localhost:8140/'
srv=subprocess.Popen(['node',str(H/'serve_test.js'),'8140']); time.sleep(1)
peek=lambda: json.load(urllib.request.urlopen(U+'peek')); code=lambda: re.search(r'\d{6}',peek()['mail'][-1]['body'])[0]
bad=[]; errs=[]; shots=[]
def ok(n,c,x=''): print('ok  ' if c else 'FAIL',n,'' if c else x); (c or bad.append(n))
UA='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15'
INIT="""window.MM_API='http://localhost:8140/api';Object.defineProperty(navigator,'standalone',{value:true});Notification.requestPermission=async()=>'granted';
Object.defineProperty(Notification,'permission',{get:()=>'granted'});let fs=null;PushManager.prototype.getSubscription=async()=>fs;PushManager.prototype.subscribe=async()=>fs={endpoint:'https://web.push.apple.com/T'+DEV,unsubscribe:async()=>{fs=null;return true}};window.confirm=t=>{window.asked=t;return window.sayNo!==true};"""
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel="chromium")
    def phone(extra='',store=None):
        c=b.new_context(viewport={'width':414,'height':896},user_agent=UA,is_mobile=True,has_touch=True,device_scale_factor=2); pg=c.new_page(); pg.add_init_script(INIT+extra)
        pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m:errs.append(m.text) if m.type=='error' else None); pg.goto(U); return pg
    def sh(pg,k): pg.wait_for_timeout(450); f=OUT/f'on_{k}.png'; pg.screenshot(path=str(f)); shots.append(f); pg.evaluate("view.scrollWidth>view.clientWidth") and bad.append('wide '+k)
    txt=lambda pg: pg.inner_text('#view')
    # old progress from version 1.4
    old=dict(name='Joshua',face='david',time='19:00',range=dict(lo=45,hi=62),lessons={'0':dict(passed=1766400000000,score=3)},takes=[dict(d='2026-12-23',x='hold',s=71)],log=[dict(d='2026-12-22',p=20,why='lesson'),dict(d='2026-12-23',p=5,why='take'),dict(d='2026-12-23',p=15,why='best')],best=dict(hold=71),alarm='19:00',rub=2)
    a=phone("if(!localStorage.getItem('musicmentor.v1'))localStorage.setItem('musicmentor.v1',JSON.stringify(%s));"%json.dumps(old))
    ok('version 1.4 progress carried over',a.evaluate("[allPts(),cur(),S.takes.length,S.best.hold,S.name,S.alarm].join()")=='40,1,1,71,Joshua,19:00',a.evaluate("JSON.stringify(S)"))
    c3=a.evaluate("makeCode()"); ok('progress code round trip',a.evaluate("c=>{const n=readCode(c);return State.stats(n,day()).total+','+n.takes.length+','+n.best.hold}",c3)=='40,1,71')
    a.evaluate("go('settings')"); sh(a,'settings'); a.click('.set:has-text("Save online")'); sh(a,'email'); a.fill('#em','nope'); a.click('#sd'); ok('bad email caught',a.inner_text('#toast').startswith('Check the email'))
    a.fill('#em','Josh@Example.com'); a.click('#sd'); a.wait_for_selector('#cc'); sh(a,'code')
    a.reload(); ok('app restart while reading mail returns to the code box',a.locator('#cc').count()==1)
    good=code(); a.fill('#cc','000000' if good!='000000' else '111111'); a.wait_for_function("document.querySelector('#toast').textContent.includes('not right')"); a.fill('#cc',good); a.wait_for_selector('#now'); a.wait_for_function("document.querySelector('#view').textContent.includes('Last saved today')"); sh(a,'saved')
    r=peek()['singers'][1]; ok('sheet has the singer',r[:7]==['josh@example.com','Joshua','1','40' if r[3]=='40' else r[3],'40',r[5],'71'],r[:9])
    # reminder
    a.evaluate("go('remind')"); sh(a,'remind_off'); a.click('#on'); a.wait_for_selector('#ts'); sh(a,'remind_on'); a.click('#ts'); a.wait_for_function("document.querySelector('#toast').textContent.startsWith('Sent')"); k=peek(); ok('phone registered and test sent',len(k['phones'])==2 and k['pushes']==1,k['phones'])
    a.evaluate("go('settings')"); a.fill('#st','18:30'); a.wait_for_timeout(2200); ok('new time reaches the backend',peek()['singers'][1][8]=='18:30',peek()['singers'][1][8]); sh(a,'settings_on'); a.evaluate("go('alarm')"); sh(a,'alarm')
    # second phone, nothing on it
    z=phone(); sh(z,'welcome'); z.click('text=I already have an account'); sh(z,'back_in'); z.fill('#em','josh@example.com'); z.click('#sd'); z.wait_for_selector('#cc'); z.fill('#cc',code()); z.wait_for_selector('#now'); ok('new phone gets everything',z.evaluate("[allPts(),cur(),S.best.hold,S.name,S.time,S.face].join()")=='40,1,71,Joshua,18:30,david',z.evaluate("JSON.stringify(S)"))
    z.evaluate("earn(5)"); a.evaluate("earn(15)"); z.evaluate("sync()"); z.wait_for_timeout(500); a.evaluate("sync()"); a.wait_for_timeout(500); z.evaluate("sync()"); z.wait_for_timeout(500)
    ok('points from both phones add up on both',a.evaluate("allPts()")==60 and z.evaluate("allPts()")==60,(a.evaluate("allPts()"),z.evaluate("allPts()")))
    # clock gone wrong
    ok('a phone with a wrong clock loses nothing',z.evaluate("()=>{const r=Date.now;Date.now=()=>1e12;const n=State.merge(S,S,ANY);Date.now=r;return State.stats(n,day()).done}")==1)
    # another singer on a shared phone
    y=phone("if(!localStorage.getItem('musicmentor.v1'))localStorage.setItem('musicmentor.v1',JSON.stringify(%s));"%json.dumps({**old,'name':'Ada'})); y.evaluate("window.sayNo=true;go('account')"); y.fill('#em','josh@example.com'); y.click('#sd'); y.wait_for_selector('#cc'); y.fill('#cc',code()); y.wait_for_function("screen==='settings'"); ok('asks before mixing two singers, and No keeps them apart','belongs to Joshua' in y.evaluate('asked') and y.evaluate('acct===null&&S.name')=='Ada' and peek()['singers'][1][1]=='Joshua')
    # offline
    z.context.set_offline(True); z.evaluate("earn(5)"); z.evaluate("sync()"); z.wait_for_timeout(300); ok('offline keeps it on the phone',z.evaluate("allPts()")==65); z.context.set_offline(False); z.evaluate("dispatchEvent(new Event('online'))"); z.wait_for_timeout(1200); ok('and saves it when data is back',peek()['singers'][1][4]=='65',peek()['singers'][1][4])
    # reminder text through the real service worker
    n=b.new_context(viewport={'width':414,'height':896},permissions=['notifications']); q=n.new_page(); q.add_init_script("window.MM_API='http://localhost:8140/api'"); q.goto(U); q.evaluate("async()=>{S.name='Joshua';const y=State.shift(day(),-1);S.pts={x:{[y]:5,[State.shift(y,-1)]:5,[State.shift(y,-2)]:5}};save();await navigator.serviceWorker.register('sw.js');await navigator.serviceWorker.ready}"); q.wait_for_timeout(600)
    d=n.new_cdp_session(q); vers=[]; d.on('ServiceWorker.workerRegistrationUpdated',lambda e:vers.extend(e['registrations'])); d.send('ServiceWorker.enable'); q.wait_for_timeout(300)
    d.send('ServiceWorker.deliverPushMessage',dict(origin=U.rstrip('/'),registrationId=vers[0]['registrationId'],data='')); q.wait_for_timeout(700)
    got=q.evaluate("async()=>(await (await navigator.serviceWorker.ready).getNotifications()).map(n=>n.title+' | '+n.body)"); ok('reminder wording: '+str(got),got==['Keep your 3-day streak, Joshua | What is a note? is waiting. Then sing for 1 minute.'],got)
    # sign out and erase
    z.evaluate("go('account')"); z.click('#so'); z.wait_for_function("screen==='settings'"); ok('sign out keeps progress on the phone',z.evaluate("acct===null&&allPts()")==65)
    a.evaluate("go('delete')"); a.click('#d2'); a.wait_for_function("screen==='settings'"); k=peek(); ok('erase removes the online copy, phone keeps its own',len(k['singers'])==1 and len(k['phones'])==1 and a.evaluate("acct===null&&allPts()")>=60)
    a.evaluate("go('learn')"); sh(a,'learn'); a.evaluate("for(let i=0;i<12;i++)S.lessons[i]={passed:1,score:3};S.time='00:00';go('lesson/12')"); a.wait_for_timeout(500); sh(a,'lesson13')
    ok('backend had no hidden errors',not peek()['errors'],peek()['errors']); b.close()
finally: srv.terminate()
errs=[e for e in errs if 'ERR_INTERNET_DISCONNECTED' not in e]; print('page errors',errs); print(str(len(bad))+' FAILED '+str(bad) if bad or errs else 'ALL PASSED')
W=6; im=[Image.open(f).convert('RGB').resize((414,896)) for f in shots]; S=Image.new('RGB',(W*424,((len(im)+W-1)//W)*906),'#777'); [S.paste(i,((k%W)*424,(k//W)*906)) for k,i in enumerate(im)]; S.save(OUT/'online.png')
