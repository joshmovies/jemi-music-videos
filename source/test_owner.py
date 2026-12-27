# the owner view opens everything on Joshua's phone and nothing on a singer's. usage: OWNER=<the code, in the handoff note> python3 source/test_owner.py
import subprocess,time,json,os,sys
sys.path.insert(0,str(__import__('pathlib').Path(__file__).parent))
from drive import *
CODE=os.environ['OWNER']; srv=subprocess.Popen(['node',str(R/'source/serve_test.js'),'8197']); time.sleep(1); U='http://localhost:8197/'
OPEN="""()=>{const bad=[],see=(to,re)=>{go(to);if(!re.test(view.innerHTML)||/data-go="account\\//.test(view.innerHTML)&&!/^ask/.test(to))bad.push(to)};
 SECTIONS.forEach(s=>s.les.forEach(k=>{see('lesson/'+k,/Take the test/);see('test/'+k,/opt/)}));for(let n=1;n<=25;n++)see('singles/'+n,/<video/);[1,2,3].forEach(n=>{see('appraise/'+n,/id="ga"/);see('singing/'+n,/class="path"/)});
 SECTIONS.filter(s=>s.les.length).forEach(s=>[1,2,3].forEach(q=>{go('learn/'+s.id+'/'+q);if(/M12 17h12v9H12z/.test(view.innerHTML))bad.push('lock '+s.id+q)}));
 Rhythm.R.forEach(r=>see('beat/'+r.id,/id="pad"/));Voice.EX.forEach(e=>see('sing/'+e.id,/<canvas/));return bad}"""
try:
  with sync_playwright() as p:
    b=p.chromium.launch(); phone=lambda:b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    def page(c):
        g=c.new_page(); g.on('pageerror',lambda e:errs.append(str(e))); g.add_init_script("window.MM_API='%sapi'"%U); return g
    # a singer
    g=page(phone()); g.goto(U); g.evaluate("S.name='Ada';S.range={lo:57,hi:74};mine();go('today')")
    n=len(g.evaluate(OPEN)); ok('a singer still has locks',n>60,n); ok('and no owner line in Settings',g.evaluate("go('settings'),!/Owner/.test(view.innerText)"))
    before=g.evaluate("JSON.stringify(S)")
    v=g.locator('p:has-text("MusicMentor by JEMI. Version")'); v.scroll_into_view_if_needed(); [v.tap() for _ in range(5)]; g.wait_for_timeout(800)
    g.fill('#oc','WRONGCODE1'); g.click('#og'); g.wait_for_timeout(1500); ok('a wrong code opens nothing',not g.evaluate("own()"))
    g.fill('#oc',CODE.lower()); g.click('#og'); g.wait_for_timeout(1500); ok('the right code does, in small letters too',g.evaluate("own()") and 'Everything is open' in g.inner_text('#view'))
    g.screenshot(path=str(OUT/'owner.png')); x=g.evaluate(OPEN); ok('every lesson, test, video, appraisal, rhythm and exercise opens',x==[],x)
    ok('progress is untouched',g.evaluate("JSON.stringify(S)")==before)
    g.evaluate("SH={...shop(),gate:true}"); x=g.evaluate(OPEN); ok('and still opens when paid access is on',x==[],x); g.reload(); g.wait_for_timeout(500); ok('it stays on',g.evaluate("own()"))
    g.evaluate("go('learn/theory/2')"); g.screenshot(path=str(OUT/'owner_theory.png'))
    g.evaluate("go('owner')"); g.click('#of'); g.wait_for_timeout(700); ok('off again, the locks are back',not g.evaluate("own()") and len(g.evaluate(OPEN))>60)
    ok('and the hidden videos are hidden',g.evaluate("Singing.entry()")==''); g.evaluate("go('settings')"); g.locator('#osw').scroll_into_view_if_needed(); g.screenshot(path=str(OUT/'sw_off.png')); g.click('#osw'); g.wait_for_timeout(500); ok('1 tap in Settings turns it on again, with no code',g.evaluate("own()&&screen==='owner'"))
    g.evaluate("go('settings')"); g.locator('#osw').scroll_into_view_if_needed(); g.wait_for_timeout(600); g.screenshot(path=str(OUT/'sw_on.png')); g.click('#osw'); g.wait_for_timeout(700); ok('and off again',not g.evaluate("own()")); ok('progress is the same after all that',g.evaluate("JSON.stringify(S)")==before)
    # the link, on a phone that has never opened the app
    g=page(phone()); g.goto(U+'#owner='+CODE); g.wait_for_timeout(1800); ok('the link opens it with no name, range or sign-in asked',g.evaluate("own()&&screen==='owner'&&!acct&&!location.hash"),g.evaluate("screen")); x=g.evaluate(OPEN); ok('everything is open there too',x==[],x)
    g=page(phone()); g.goto(U+'#owner=WRONGCODE1'); g.wait_for_timeout(1800); ok('a wrong link leaves the first page',g.evaluate("!own()&&screen==='welcome'"))
    v=g.locator('p.hand',has_text='Music').first; [v.tap() for _ in range(5)]; g.wait_for_timeout(700); ok('5 taps on the first page ask for the code',g.evaluate("screen")=='owner')
finally: srv.kill()
ok('no page errors',not errs,errs); print('FAILED' if bad else 'ALL GOOD',bad); sys.exit(bool(bad))
