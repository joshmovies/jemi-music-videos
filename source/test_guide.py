# the "Watch this first" pop-up (once since 5.0, then a card on Today until watched). python3 source/test_guide.py [folder for pictures]
import subprocess, time, sys, os
from pathlib import Path
from playwright.sync_api import sync_playwright
R=Path(__file__).parent.parent; OUT=Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/guideshots'); OUT.mkdir(exist_ok=True,parents=True); bad=[]; errs=[]
def ok(n,c,x=''): print('ok  ' if c else 'FAIL',n,'' if c else str(x)[:300]); (c or bad.append(n))
srv=subprocess.Popen(['node',str(R/'source/serve_test.js'),'8172'],env={**os.environ,'AI':'1','GUIDE':'1'}); time.sleep(1); U='http://localhost:8172/'
IOS='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'
try:
  with sync_playwright() as p:
    b=p.chromium.launch()
    def page(w=390,h=844,ua=IOS,on=False,url='',init=''):
      c=b.new_context(viewport={'width':w,'height':h},device_scale_factor=2,is_mobile=True,has_touch=True,user_agent=ua,service_workers='block'); c.add_init_script(f"window.MM_API='{U}api';"+init); pg=c.new_page(); pg.on('pageerror',lambda e:errs.append(str(e)))
      pg.goto(U+url); pg.wait_for_timeout(700); return pg
    up=lambda q:q.locator('.gd').count()==1
    q=page(url='#guide'); ok('Joshua can open it',up(q)); q.screenshot(path=str(OUT/'1_popup.png'))
    q.evaluate("document.querySelector('.gd video').muted=true"); q.tap('.gd-p'); q.wait_for_timeout(1500); T="(()=>{const v=document.querySelector('.gd video');return [v.paused,v.currentTime]})()"; a=q.evaluate(T); ok('it plays',not a[0] and a[1]>.2,a); q.screenshot(path=str(OUT/'2_playing.png')); q.tap('.gd video'); q.wait_for_timeout(200); ok('a tap stops it',q.evaluate(T)[0]); q.tap('.gd-p'); q.wait_for_timeout(300); ok('and carries on',not q.evaluate(T)[0]); q.evaluate("document.querySelector('.gd video').dispatchEvent(new Event('ended'))"); ok('the button lights up at the end',q.locator('.gd-now').count()==1)
    q.tap('.gd-go'); q.wait_for_timeout(200); ok('iPhone in Safari goes back to the page about the Home Screen',not up(q) and 'On iPhone, do this first' in q.inner_text('#view')); ok('the address is clean','#' not in q.url)
    q=page(); ok('opens by itself for a new singer',up(q)); ok('nothing behind it can be tapped',q.evaluate("document.getElementById('app').inert")); q.tap('.gd-x'); q.reload(); q.wait_for_timeout(500); ok('closed early: it does not pop up again (5.0: once only)',not up(q)); q.evaluate("S.name='Tega';store();go('today')"); q.wait_for_timeout(200); ok('Today keeps a card for it',q.locator('[data-guide]').count()==1); q.tap('[data-guide]'); q.wait_for_timeout(200); ok('the card opens it',up(q))
    q.tap('.gd-p'); q.wait_for_timeout(500); q.evaluate("document.querySelector('.gd video').playbackRate=12"); q.wait_for_timeout(11000); ok('it ends and lights the button',q.locator('.gd-now').count()==1); q.tap('.gd-go'); q.reload(); q.wait_for_timeout(500); ok('watched: it stays away',not up(q))
    q.evaluate("S.name='Tega';store();go('settings')"); q.tap('[data-guide]'); ok('always in Settings',up(q)); q.keyboard.press('Escape'); ok('Escape closes it',not up(q)); q.reload(); q.wait_for_timeout(500); ok('and still stays away',not up(q))
    q=page(on=True,ua='Mozilla/5.0 (Linux; Android 14) Chrome/126 Mobile'); q.tap('.gd-go'); q.wait_for_timeout(300); ok('Android goes straight to the name page','Who is singing?' in q.inner_text('#view'))
    q=page(on=True,init="Object.defineProperty(navigator,'standalone',{value:true});"); q.tap('.gd-go'); q.wait_for_timeout(300); ok('so does the iPhone icon','Who is singing?' in q.inner_text('#view'))
    q=page(); q.evaluate("S.name='Tega';S.takes=[{t:Date.now(),x:'hold',s:60,d:day()}];store();disk.set('.guide1',null)"); q.reload(); q.wait_for_timeout(500); ok('a singer who already uses the app gets it too',up(q)); q.tap('.gd-go'); ok('and carries on from Today, progress kept','Tega' in q.inner_text('#view') and q.evaluate("S.takes.length")==1)
    q.evaluate("disk.set('.pend',{m:'a@b.c',t:Date.now()})"); q.reload(); q.wait_for_timeout(500); ok('it does not cover the sign-in code',not up(q))
    for w,h in ((320,568),(375,667),(414,760),(414,896),(820,1180)):
      q=page(w,h,url='#guide'); f="(()=>{const a=document.querySelector('.gd-in').getBoundingClientRect(),g=document.querySelector('.gd-go').getBoundingClientRect(),v=document.querySelector('.gd video').getBoundingClientRect(),x=document.querySelector('.gd-x').getBoundingClientRect();return a.left>=0&&a.right<=innerWidth&&g.bottom<=innerHeight&&x.top>=0&&v.bottom<=g.top&&v.right<=a.right})()"
      a=q.evaluate(f); q.evaluate("document.querySelector('.gd').classList.add('on')"); q.wait_for_timeout(100); ok(f'fits {w}x{h}',a and q.evaluate(f),(a,q.evaluate(f))); print('     video',q.evaluate("(()=>{const v=document.querySelector('.gd video').getBoundingClientRect();return [Math.round(v.width),Math.round(v.height)]})()"))
    q=page(url='#guide',init='',); q.route('**/guide-2.mp4',lambda r:r.abort()); q.tap('.gd-p'); q.wait_for_timeout(600); ok('no data: it says so',q.locator('.gd-e').is_visible())
    ok('no errors',not errs,errs); b.close()
finally: srv.kill()
print('all passed' if not bad else 'FAILED: '+', '.join(bad)); sys.exit(bool(bad))
