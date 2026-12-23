import subprocess, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
R = Path('/home/claude'); OUT = R / 'shots'; OUT.mkdir(exist_ok=True)
# fake microphone: one steady C#4, 60 seconds
subprocess.run(['node', '-e', '''
const V=require("/home/claude/app/voice.js"),fs=require("fs"),SR=48000,len=60,a=new Int16Array(SR*len);let ph=0;
for(let i=0;i<a.length;i++){ph+=2*Math.PI*V.hz(61)/SR;a[i]=5000*(Math.sin(ph)+.6*Math.sin(2*ph)+.4*Math.sin(3*ph))}
const b=Buffer.alloc(44+a.length*2);b.write("RIFF",0);b.writeUInt32LE(36+a.length*2,4);b.write("WAVEfmt ",8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(SR,24);b.writeUInt32LE(SR*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write("data",36);b.writeUInt32LE(a.length*2,40);Buffer.from(a.buffer).copy(b,44);
fs.writeFileSync("/home/claude/mic.wav",b)'''], check=True)
srv = subprocess.Popen(['python3', '-m', 'http.server', '8123', '-d', str(R / 'app')], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
errs, shots = [], []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=/home/claude/mic.wav', '--autoplay-policy=no-user-gesture-required'])
        c = b.new_context(viewport={'width': 414, 'height': 896}, permissions=['microphone'], user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15', is_mobile=True, has_touch=True)
        pg = c.new_page()
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text + str(m.location)) if m.type == 'error' else None)
        pg.goto('http://localhost:8123/')
        def sh(k):
            pg.wait_for_timeout(450); f = OUT / f'{len(shots) + 1:02d}_{k}.png'; pg.screenshot(path=str(f)); shots.append(f)
            print(len(shots), k, 'wide' if pg.evaluate("view.scrollWidth>view.clientWidth") else 'ok')
        go = lambda to: pg.evaluate("t=>go(t)", to)
        sh('welcome'); pg.click("text=Let's sing"); pg.fill('#nm', 'Chioma'); pg.click('[data-f=amaka]'); sh('setup'); pg.click('#ok'); sh('remind')
        pg.click('text=Do this later'); sh('range'); pg.click('#skip'); pg.click('[data-r="1"]'); sh('practise')
        pg.click('nav [data-go=today]'); sh('today'); pg.click('text=Start lesson'); sh('lesson'); pg.click('text=Take the test')
        for q in range(3):
            if q == 0: sh('test')
            right = pg.evaluate("Object.fromEntries(LESSONS[0].test.map(t=>[t.q,t.a[0]]))[document.querySelector('h1').textContent]")
            pg.click(f'.opt:text-is("{right}")')
            if q == 0: sh('answer')
            pg.click('#nx')
        sh('passed'); pg.click('text=Now sing something'); sh('sing')
        pg.evaluate("S.range={lo:61,hi:80};save();go('sing/hold')"); print('doh', pg.evaluate("Voice.doh(S.range,0)"))
        pg.evaluate("S.range={lo:61,hi:61};save();go('sing/hold')"); pg.click('#sg'); pg.wait_for_timeout(6500); sh('singing')
        pg.wait_for_selector('.score', timeout=15000); sh('result'); print('SCORE', pg.inner_text('.score .big'), pg.evaluate("JSON.stringify(S.takes)"))
        pg.evaluate("S.range={lo:61,hi:80}"); go('range'); pg.click('#st'); pg.wait_for_timeout(1500); sh('range_live')
        go('free'); pg.click('#st'); pg.wait_for_timeout(2500); sh('free')
        pg.evaluate("S.takes.push({t:Date.now()+1,d:day(),x:'scale',s:62},{t:Date.now()+2,d:day(),x:'five',s:71},{t:Date.now()+3,d:day(),x:'scale',s:78});go('progress')"); sh('progress')
        pg.click('nav [data-go=league]'); sh('points'); pg.click('nav [data-go=learn]'); sh('learn'); pg.click('nav [data-go=today]'); sh('today_after')
        print('lesson 2 locked today:', not pg.evaluate('isOpen(51)'))
        pg.evaluate("S.lessons[0].passed-=864e5;S.time='00:01';save();go('today')")
        print('lesson 2 open next day:', pg.evaluate('isOpen(51)'), '| points', pg.evaluate('allPts()'), '| streak', pg.evaluate('streak()'))
        old=pg.evaluate('makeCode()'); before=pg.evaluate('[allPts(),cur(),S.takes.length,S.best.hold].join()')
        pg.click('.top button'); sh('settings'); pg.click('.set:has-text("Daily reminder")'); sh('remind_set'); pg.evaluate('go("alarm")'); pg.click('#al'); pg.wait_for_timeout(300); print('reminder shows in settings:', pg.inner_text('.set:has-text("Daily reminder") .val'))
        pg.fill('#st','18:30'); pg.wait_for_timeout(300); print('lesson time saved:', pg.evaluate('S.time'), '| reminder flagged:', pg.inner_text('.set:has-text("Daily reminder") .val')); pg.evaluate("S.time='00:01';save();go('settings')")
        for k in ['setup','range','restore','install','backup']:
            go(k); pg.click('.back'); assert pg.evaluate('screen')=='settings', k
        print('back returns to settings from all 5 pages')
        go('backup'); sh('backup'); pg.evaluate("S=fresh();localStorage.clear();go('restore')"); pg.fill('#cd','MM1.broken'); pg.click('#rs'); print('bad code refused:', pg.evaluate("screen=='restore'")); pg.fill('#cd',old); pg.click('#rs'); sh('restored'); print('code length',len(old),'| same after restore:', before==pg.evaluate('[allPts(),cur(),S.takes.length,S.best.hold].join()'))
        print('no file made by reminder:', 'text/calendar' not in open('/home/claude/app/app.js').read())
        pg.reload(); print('kept after reload:', pg.evaluate('S.name'), pg.evaluate('cur()'))
        pg.set_viewport_size({'width': 375, 'height': 667}); go('today'); sh('today_small'); go('welcome'); sh('welcome_small')
        b.close()
finally:
    srv.terminate()
print('errors', errs)
for k in range(0, len(shots), 8):
    S = Image.new('RGB', (4 * 422, 2 * 904), '#777')
    for i, f in enumerate(shots[k:k + 8]): S.paste(Image.open(f).convert('RGB'), ((i % 4) * 422, (i // 4) * 904))
    S.save(OUT / f'sheet{k // 8}.jpg', quality=85)
