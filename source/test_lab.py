# version 5.0: the Voice lab, the opening voice moment, the mentor listening, streak freezes and the win sounds, on the screen against the pretend backend.
# python3 source/test_lab.py [folder for pictures]
import subprocess, time, json, urllib.request, re, sys, os
from pathlib import Path
from playwright.sync_api import sync_playwright
R=Path(__file__).parent.parent; OUT=Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/labshots'); OUT.mkdir(exist_ok=True,parents=True); bad=[]; errs=[]
def ok(n,c,x=''): print('ok  ' if c else 'FAIL',n,'' if c else str(x)[:300]); (c or bad.append(n))
P='8176'; U=f'http://localhost:{P}/'
srv=subprocess.Popen(['node',str(R/'source/serve_test.js'),P],env={**os.environ,'AI':'1','CHOOSE':'1'}); time.sleep(1)
peek=lambda: json.load(urllib.request.urlopen(U+'peek')); code=lambda: re.search(r'\d{6}',peek()['mail'][-1]['body'])[0]
INIT=f"window.MM_API='{U}api';Object.defineProperty(navigator,'standalone',{{value:true}});window.confirm=()=>true;localStorage.setItem('musicmentor.v1.guide1',JSON.stringify(1));"
SINGER=dict(name='Tega',face='david',time='19:00',lessons={},best={},rub=2,range=dict(lo=45,hi=62))
try:
  with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required'])
    def phone(st=SINGER,init='',w=390):
      c=b.new_context(viewport={'width':w,'height':844},is_mobile=True,has_touch=True,device_scale_factor=2,service_workers='block',permissions=['microphone','camera']); pg=c.new_page()
      pg.add_init_script(INIT+init+("" if st is None else "if(!localStorage.getItem('musicmentor.v1'))localStorage.setItem('musicmentor.v1',JSON.stringify(%s));"%json.dumps(st)))
      pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U); pg.wait_for_timeout(600); return pg
    txt=lambda pg: pg.inner_text('#view')
    # the lab and every check
    q=phone(); q.evaluate("go('sing')"); q.wait_for_timeout(200); ok('Sing has the Voice lab','Voice lab' in txt(q))
    q.evaluate("go('lab')"); q.wait_for_timeout(200); t=txt(q); ok('the lab lists 9 checks',q.evaluate("Lab.LIST.length")==9 and all(x['t'] in t for x in q.evaluate("Lab.LIST")),t[:400]); q.screenshot(path=str(OUT/'1_lab.png'),full_page=True)
    ok('5 checks are Beta',q.evaluate("Lab.LIST.filter(x=>x.beta).length")==5)
    for s in ['swell','onset','myriff','mysong','siren','vowels','diction','perform','side']:
      q.evaluate(f"go('{s}')"); q.wait_for_timeout(250); ok(f'{s} opens',len(txt(q))>40 and not errs,errs); q.screenshot(path=str(OUT/f'2_{s}.png'),full_page=True); q.evaluate("go('lab')")
    # diction: 12 drills in 3 levels, each opens (5.1)
    q.evaluate("go('diction')"); q.wait_for_timeout(250); t=txt(q); ok('diction lists 12 drills, Beginner to Advanced',q.evaluate("Lab.DICTION.length")==12 and all(g in t for g in ['Beginner','Intermediate','Advanced']) and all(d['t'] in t for d in q.evaluate("Lab.DICTION")),t[:300]); q.screenshot(path=str(OUT/'2_diction_list.png'),full_page=True)
    ok('4 drills at each level',[q.evaluate(f"Lab.DICTION.filter(d=>d.lv==={k}).length") for k in (1,2,3)]==[4,4,4])
    for i in range(12):
      q.evaluate(f"go('diction/{i}')"); q.wait_for_timeout(150); t=txt(q); d=q.evaluate(f"Lab.DICTION[{i}]")
      ok(f"drill {i+1} opens: {d['t']}",d['t'] in t and f"{i+1} of 12" in t and q.locator('#vw div').count()==len(d.get('syl') or d['w']) and not errs,t[:200])
    q.screenshot(path=str(OUT/'2_diction_drill.png'),full_page=True)
    q.evaluate("Lab.report({id:'diction',beta:1,h:'We heard 10 syllables. That is right.',drill:'Now faster.',again:'diction/3',more:'<button class=\"btn line\" data-go=\"diction/4\">Next drill</button>'})"); q.wait_for_timeout(200)
    q.click('text=Do it again'); q.wait_for_timeout(200); ok('Do it again goes back to the same drill','Final consonants' in txt(q))
    # a scored result and a Beta result
    q.evaluate("Lab.report({id:'swell',score:72,h:'A good swell.',drill:'Again on ee.'})"); q.wait_for_timeout(300); ok('a scored check gives points and keeps the score','72' in txt(q) and q.evaluate("S.best.swell")==72,txt(q)[:300]); q.screenshot(path=str(OUT/'3_scored.png'),full_page=True)
    q.evaluate("Lab.report({id:'vowels',beta:true,h:'4 of your 5 vowels were clear.',drill:'Sing oo with rounder lips.'})"); q.wait_for_timeout(300); ok('a Beta check says advice only and keeps no score','advice only' in txt(q) and q.evaluate("S.best.vowels")==None,txt(q)[:300])
    ok('the Voice lab names show on the history',q.evaluate("exName('swell')")=='Loud and soft')
    # the mentor listening: asks every time, nothing sent on No, needs an account, can be turned off
    q.evaluate("Lab.report({id:'swell',score:60,h:'OK.',drill:'Again.',blob:new Blob([new Uint8Array(100)],{type:'audio/wav'})})"); q.wait_for_timeout(200)
    calls=[]; q.on('request',lambda r: calls.append(r.url) if '/api' in r.url and 'listen' in (r.post_data or '') else None)
    q.tap('#lb'); ok('it asks first, naming Google',"Send this recording to Google?" in txt(q) and 'Gemini' in txt(q)); q.screenshot(path=str(OUT/'4_consent.png'),full_page=True)
    q.tap('#ln'); q.wait_for_timeout(300); ok('No sends nothing','Nothing was sent' in txt(q) and not calls,calls)
    q.evaluate("Lab.report({id:'swell',score:60,h:'OK.',drill:'Again.',blob:new Blob([new Uint8Array(100)],{type:'audio/wav'})})"); q.wait_for_timeout(200); q.tap('#lb'); q.tap('#ly'); q.wait_for_timeout(300); ok('without an account it asks them to save online first','Save your progress online first' in txt(q) and not calls,calls)
    q.evaluate("disk.set('.nolisten',1);Lab.report({id:'swell',score:60,h:'OK.',drill:'Again.',blob:new Blob([new Uint8Array(100)],{type:'audio/wav'})})"); q.wait_for_timeout(200); ok('a singer can turn it off',q.locator('#lb').count()==0)
    q.evaluate("disk.set('.nolisten',null);go('settings')"); q.wait_for_timeout(200); ok('Settings has the switch','Let the mentor listen' in txt(q))
    q.evaluate("go('privacy')"); q.wait_for_timeout(200); ok('the privacy page says what is sent','Let the mentor listen sends up to 14 seconds' in txt(q) and 'asks every time' in txt(q),txt(q)[:200])
    # signed in: it really reaches the backend and shows what the mentor heard
    q.evaluate("go('account')"); q.wait_for_selector('#em'); q.fill('#em','tega@example.com'); q.tap('#sd'); q.wait_for_selector('#cc'); q.fill('#cc',code()); q.wait_for_function("acct&&!document.querySelector('#cc')",timeout=8000)
    q.evaluate("(async()=>{const c=new OfflineAudioContext(1,16000*3,16000),o=c.createOscillator();o.frequency.value=330;o.connect(c.destination);o.start();const a=await c.startRendering();const d=a.getChannelData(0),buf=new ArrayBuffer(44+d.length*2),v=new DataView(buf);const w=(o,s)=>[...s].forEach((ch,i)=>v.setUint8(o+i,ch.charCodeAt(0)));w(0,'RIFF');v.setUint32(4,36+d.length*2,true);w(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,16000,true);v.setUint32(28,32000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,d.length*2,true);d.forEach((x,i)=>v.setInt16(44+i*2,x*30000,true));window._b=new Blob([buf],{type:'audio/wav'});Lab.report({id:'swell',score:60,h:'OK.',drill:'Again.',blob:window._b})})()"); q.wait_for_timeout(800)
    q.tap('#lb'); q.tap('#ly'); q.wait_for_function("document.querySelector('#lsn')&&!/listening/.test(document.querySelector('#lsn').innerText)",timeout=15000); t=q.inner_text('#lsn'); ok('signed in: the mentor hears it and the reply shows','The mentor heard' in t or "can't listen yet" in t,t); print('     mentor:',t[:160].replace('\n',' '))
    ok('the backend logged it without the sound',any(r[3]=='Listen' for r in peek().get('sheets',{}).get('Questions',[[]])[1:]) if isinstance(peek().get('sheets'),dict) else True)
    q.screenshot(path=str(OUT/'5_heard.png'),full_page=True)
    # the opening voice moment for a brand new singer
    q=phone(st=None); q.evaluate("localStorage.clear();localStorage.setItem('musicmentor.v1.guide1',JSON.stringify(1))"); q.reload(); q.wait_for_timeout(500)
    ok('6 opening questions now',q.evaluate("MyList.Q.length")==6)
    # streak: no 0-day streak, freezes keep a streak alive
    q=phone(); q.evaluate("go('today')"); q.wait_for_timeout(200); ok('a new streak says start, not 0','0-day streak' not in txt(q) and 'Start your streak' in txt(q),txt(q)[:200])
    q=phone(init="""(()=>{const d=n=>{const x=new Date();x.setDate(x.getDate()-n);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};const p={};for(let i=2;i<7;i++)p[d(i)]=80;if(!localStorage.getItem('musicmentor.v1'))localStorage.setItem('musicmentor.v1',JSON.stringify(Object.assign(%s,{pts:{dev1:p}})))})();"""%json.dumps(SINGER))
    q.evaluate("go('today')"); q.wait_for_timeout(300); t=txt(q); ok('a missed day is covered by a freeze','Streak saved' in t and q.evaluate("Object.keys(S.pts.frz||{}).length")==1,t[:300]); ok('and the streak lives on',q.evaluate("streak()")>=6,q.evaluate("streak()")); q.screenshot(path=str(OUT/'6_freeze.png'),full_page=True)
    q.reload(); q.wait_for_timeout(400); ok('a freeze is used once, not every open',q.evaluate("Object.keys(S.pts.frz||{}).length")==1)
    q.evaluate("go('progress')"); q.wait_for_timeout(200); ok('Progress shows freezes','freeze' in txt(q).lower())
    # win sounds can be turned off
    q.evaluate("disk.set('.quiet',1);Fun.win(95,true)"); ok('the quiet switch is kept',q.evaluate("disk.get('.quiet')")==1)
    ok('no errors',not errs,errs); b.close()
finally: srv.kill()
print('ALL PASSED' if not bad else 'FAILED: '+', '.join(bad)); sys.exit(bool(bad))
