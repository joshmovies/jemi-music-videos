import subprocess,time,json
from playwright.sync_api import sync_playwright
from PIL import Image
A=str(__import__('pathlib').Path(__file__).parent.parent)
s1=subprocess.Popen(['node',A+'/source/serve_test.js','8131'],stdout=-3,stderr=-3);s2=subprocess.Popen(['node',A+'/source/serve_test.js','8132'],stdout=-3,stderr=-3);time.sleep(1)
UA='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15'
Q="[S.name,S.face,allPts(),cur(),S.takes.length,JSON.stringify(S.best),streak(),JSON.stringify(S.range)].join('|')"
errs=[];ims=[]
try:
  with sync_playwright() as p:
    b=p.chromium.launch();c=b.new_context(viewport={'width':414,'height':896},user_agent=UA);pg=c.new_page();pg.on('pageerror',lambda e:errs.append(str(e)))
    shot=lambda q:(q.wait_for_timeout(450),q.screenshot(path='/home/claude/shots/m.png'),ims.append(Image.open('/home/claude/shots/m.png').convert('RGB').copy()))
    pg.goto('http://localhost:8131/')
    pg.evaluate("S.name='Chidinma Ọlá';S.face='esther';S.range={lo:50,hi:71};LESSONS.slice(0,4).forEach((_,i)=>S.lessons[i]={passed:Date.now()-9e8,score:3});for(let k=0;k<60;k++)S.takes.push({t:+plus(now(),-k%9)+k,d:day(plus(now(),-k%9)),x:'scale',s:60+k%30});for(let k=8;k>=0;k--)(S.pts[DEV]=S.pts[DEV]||{})[day(plus(now(),-k))]=25;S.best={scale:89,hold:74};save();go('today')")
    before=pg.evaluate(Q);shot(pg)
    pg.evaluate("newHome='http://localhost:8132/';go('moved')");shot(pg);href=pg.get_attribute('#mv','href');print('link length',len(href))
    q=c.new_page();q.on('pageerror',lambda e:errs.append(str(e)));q.goto(href);shot(q)
    after=q.evaluate(Q);print('before',before);print('after ',after)
    print('iPhone page keeps link:',q.evaluate("location.hash.startsWith('#move=')"),'| manifest removed:',q.evaluate("!document.querySelector('link[rel=manifest]')"))
    # the new Home Screen icon: a separate, empty store, opened with the saved link
    kept=q.url;c2=b.new_context(viewport={'width':414,'height':896},user_agent=UA);z=c2.new_page();z.add_init_script("Object.defineProperty(navigator,'standalone',{value:true})");z.goto(kept);print('new icon same progress:',z.evaluate(Q)==after,'| link cleaned:',z.evaluate("location.hash==''"))
    z.evaluate("earn(5,'take')");pts=z.evaluate('allPts()');z.goto('about:blank');z.goto(kept);print('second opening keeps newer progress:',z.evaluate('allPts()')==pts,z.evaluate('screen'))
    print('strange addresses refused:',pg.evaluate("[okHome('https://evil.com/'),okHome('http://joshuaediale.com/'),okHome('https://joshuaediale.com.evil.com/')].join('')===''"),'| yours allowed:',pg.evaluate("okHome('https://musicmentor.joshuaediale.com/')"))
    b.close()
finally: s1.terminate();s2.terminate()
print('errors',errs)
S=Image.new('RGB',(3*422,896),'#777');[S.paste(i,(k*422,0)) for k,i in enumerate(ims)];S.save('/home/claude/shots/mm.png')
