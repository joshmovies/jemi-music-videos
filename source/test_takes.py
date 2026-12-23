# recordings: saved by themselves, thinned out, played, deleted, still there after a restart. Needs mic.wav from test_app.py
import subprocess,time
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
srv=subprocess.Popen(['node',str(Path(__file__).parent/'serve_test.js'),'8142']);time.sleep(1);bad=[];errs=[];O='/home/claude/shots/'
def ok(n,c,x=''): print('ok  ' if c else 'FAIL',n,'' if c else x); (c or bad.append(n))
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chromium',args=['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture=/home/claude/mic.wav','--autoplay-policy=no-user-gesture-required'])
    c=b.new_context(viewport={'width':414,'height':896},permissions=['microphone'],device_scale_factor=2);g=c.new_page();g.on('pageerror',lambda e:errs.append(str(e)));g.on('dialog',lambda d:d.accept());g.add_init_script("window.MM_API='http://localhost:8142/api'");g.goto('http://localhost:8142/')
    g.evaluate("S.name='Joshua';S.range={lo:61,hi:61};save();go('sing/hold')");g.click('#sg');g.wait_for_selector('.score',timeout=25000);g.wait_for_function("document.querySelector('#kept').textContent.startsWith('Saved')");ok('a real take is saved by itself',g.evaluate("Takes.all().then(k=>k.length===1&&k[0].buf.byteLength>5000&&k[0].t===S.takes[0].t)"));print('    size of a',g.evaluate("Voice.total(Voice.timeline(Voice.EX.find(e=>e.id==='hold'),61))"),'s take:',g.evaluate("Takes.all().then(k=>k[0].buf.byteLength)"))
    g.evaluate("go('today')");g.reload();ok('still there after closing the app',g.evaluate("Takes.all().then(k=>k.length)")==1)
    g.evaluate("""async()=>{const k=(await Takes.all())[0],bl=new Blob([k.buf],{type:k.type}),t0=Date.now()-9*864e5;S.takes=[];await Takes.clear();const sc=[22,40,91,35,50,61,70];for(let i=0;i<sc.length;i++){const t=t0+i*864e5,d=day(new Date(t));S.takes.push({t,d,x:'hold',s:sc[i]});await Takes.add({t,d,x:'hold',s:sc[i]},bl)}for(const [i,s] of [48,66].entries()){const t=t0+(7+i)*864e5,d=day(new Date(t));S.takes.push({t,d,x:'free',s});await Takes.add({t,d,x:'free',s},bl)}save()}""")
    ok('keeps first, best and last 3',g.evaluate("Takes.all().then(k=>k.filter(o=>o.x==='hold').map(o=>o.s).join())")=='22,91,50,61,70',g.evaluate("Takes.all().then(k=>k.map(o=>o.s).join())"))
    g.evaluate("go('progress')");g.wait_for_selector('#allrec button');ok('last 5 takes have play buttons',g.locator('[data-p]').count()==5);g.locator('#allrec').scroll_into_view_if_needed();g.wait_for_timeout(400);g.screenshot(path=O+'t1.png')
    g.click('#allrec button');g.wait_for_selector('.bin');g.locator('.play').first.click();g.wait_for_timeout(900);ok('plays',g.evaluate("playing!==null")and g.locator('.play[aria-pressed=true]').count()==1);g.screenshot(path=O+'t2.png');g.locator('.play').nth(1).click();g.wait_for_timeout(200);ok('second one stops the first',g.locator('.play[aria-pressed=true]').count()==1)
    n=g.locator('.bin').count();g.locator('.bin').nth(2).click();g.wait_for_function(f"document.querySelectorAll('.bin').length==={n-1}");ok('delete removes the recording, score stays',g.evaluate("S.takes.length")==9)
    g.evaluate("Takes.add=()=>Promise.reject();result('hold',{ok:true,score:50,parts:{pitch:60,steady:60,breath:60,timing:null},notes:[],total:1,hits:1,avg:10,verdict:'v',drill:'d'},new Blob(['x'],{type:'audio/mp4'}))");g.wait_for_timeout(200);ok('says so when the phone cannot keep it','listen before' in g.inner_text('#kept'))
    g.evaluate("go('settings')");g.click('#wipe');g.wait_for_timeout(400);ok('delete everything clears recordings too',g.evaluate("Takes.all().then(k=>k.length)")==0);b.close()
finally: srv.terminate()
print('page errors',errs,'ALL PASSED' if not bad and not errs else 'FAILED '+str(bad))
a,b_=[Image.open(O+f).convert('RGB') for f in('t1.png','t2.png')];S=Image.new('RGB',(a.width*2+20,a.height),'#777');S.paste(a,(0,0));S.paste(b_,(a.width+20,0));S.save(O+'takes.png')
