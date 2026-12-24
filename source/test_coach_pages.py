# the coach's note and the league, on the screen, against the pretend backend
import subprocess, time, json, urllib.request, re, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
H=Path(__file__).parent; OUT=Path('/home/claude/shots'); OUT.mkdir(exist_ok=True); U='http://localhost:8141/'
srv=subprocess.Popen(['node',str(H/'serve_test.js'),'8141']); time.sleep(1)
peek=lambda: json.load(urllib.request.urlopen(U+'peek')); code=lambda: re.search(r'\d{6}',peek()['mail'][-1]['body'])[0]
bad=[]; errs=[]
def ok(n,c,x=''): print('ok  ' if c else 'FAIL',n,'' if c else x); (c or bad.append(n))
INIT="window.MM_API='%sapi';Object.defineProperty(navigator,'standalone',{value:true});window.confirm=()=>true;"%U
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel="chromium")
    def phone(name,pts,w=390):
        c=b.new_context(viewport={'width':w,'height':844},is_mobile=True,has_touch=True,device_scale_factor=2); pg=c.new_page(); pg.add_init_script(INIT+"if(!localStorage.getItem('musicmentor.v1'))localStorage.setItem('musicmentor.v1',JSON.stringify(%s));"%json.dumps(dict(name=name,face='david',time='19:00',lessons={},best={},rub=2,range=dict(lo=45,hi=62))))
        pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m:errs.append(m.text) if m.type=='error' else None); pg.goto(U); pg.evaluate("earn(%d)"%pts); return pg
    def sh(pg,k,full=True):
        pg.wait_for_timeout(500); pg.evaluate("view.scrollWidth>view.clientWidth") and bad.append('wide '+k); h=pg.evaluate("Math.max(844,view.scrollHeight+90)"); pg.set_viewport_size(dict(width=pg.viewport_size['width'],height=min(h,1700))); pg.wait_for_timeout(200); pg.screenshot(path=str(OUT/f'co_{k}.png')); pg.set_viewport_size(dict(width=pg.viewport_size['width'],height=844))
    txt=lambda pg: pg.inner_text('#view')
    def signin(pg,m):
        pg.evaluate("go('league')"); pg.wait_for_selector('#jn'); pg.click('#jn'); pg.wait_for_selector('#em'); pg.fill('#em',m); pg.click('#sd'); pg.wait_for_selector('#cc'); pg.fill('#cc',code()); pg.wait_for_function("acct&&!document.querySelector('#cc')")
    a=phone('Joshua',40)
    a.evaluate("go('today')"); ok('no note before 3 takes',a.locator('.coach').count()==0)
    # real result() with the real shape of a scored take
    sing="""f=>result('five',{ok:true,score:60,parts:{pitch:60,steady:90,breath:85,timing:90},verdict:'v',fix:'f',drill:'d',easier:null,heard:1,notes:[0,2,4,5,7,5,4,2,0].map((s,i)=>({s,c:s===5?f:i===2?null:4.4,level:s===5&&Math.abs(f)>50?2:0,say:'x'}))},new Blob([new Uint8Array(9000)],{type:'audio/mp4'}))"""
    for f in (62,58,8,71): a.evaluate(sing,f); a.wait_for_timeout(250)
    ok('details saved with each take',a.evaluate("S.takes.every(t=>t.c.length===9&&t.p.length===4&&t.c[2]===999)"),a.evaluate("JSON.stringify(S.takes)"))
    sh(a,'result')
    a.evaluate("S.takes.forEach(t=>t.d='2026-01-01');disk.set('.warm',day());go('today')"); a.evaluate("go('progress')"); ok('note shows on Progress','Your fah keeps going sharp.' in txt(a),txt(a)); ok('next exercise follows it',a.evaluate("nextEx().id")=='five'); sh(a,'today')
    a.click('.coach'); a.wait_for_timeout(500); t=txt(a); ok('full note','3 of your last 4' in t and 'Hear it for yourself' in t and 'Doh to soh' in t,t); sh(a,'note')
    a.click('text=Then sing Doh to soh'); ok('button opens the exercise',a.evaluate("screen")=='sing'); a.evaluate("go('progress')"); ok('note on Progress',a.locator('.coach').count()==1); sh(a,'progress')
    a.reload(); ok('note is there after closing the app','fah' in a.evaluate("Coach.note(S).h"))
    a.evaluate("go('league')"); sh(a,'join'); signin(a,'josh@example.com'); a.evaluate("go('league')"); ok('signing in alone does not join',a.locator('#jn').count()==1 and peek()['singers'][1][13]=='')
    a.click('#jn'); a.wait_for_selector('#lv'); ok('waiting for others','2 more to go' in txt(a),txt(a)); sh(a,'waiting')
    for n,q in (('Bola',70),('Chidinma-Oluwadamilola',95)):
        z=phone(n,q); signin(z,n[:4].lower()+'@x.com'); z.evaluate("go('league')"); z.wait_for_selector('#jn'); z.click('#jn'); z.wait_for_selector('#lv')
    a.evaluate("go('league')"); a.wait_for_selector('.lr'); t=txt(a); ok('table shows and says who is next',a.locator('.lr').count()==3 and 'and you catch Bola' in t and 'josh@' not in t,t); sh(a,'table')
    s=phone('Ada',5,320); s.evaluate("go('league')"); sh(s,'small')
    a.click('#lv'); a.wait_for_selector('#jn'); a.wait_for_timeout(600); ok('left',peek()['singers'][1][13]=='')
    a.context.set_offline(True); z.context.set_offline(True); z.evaluate("go('league')"); z.wait_for_timeout(1500); ok('offline says so','did not load' in txt(z),txt(z))
    errs=[e for e in errs if 'ERR_INTERNET' not in e]; ok('no page errors',not errs,errs)
finally: srv.terminate()
print('FAILED: '+str(bad) if bad else 'ALL PASSED'); sys.exit(bool(bad))
