# a 26th, 27th and 28th singing lesson, 1 at the end of each level: numbered in its own level, opens, keeps its mark, and moves nothing in the others
import subprocess,time,json,sys
sys.path.insert(0,str(__import__('pathlib').Path(__file__).parent))
from drive import *
srv=subprocess.Popen(['node',str(R/'source/serve_test.js'),'8194']); time.sleep(1); U='http://localhost:8194/'
js=(R/'singing.js').read_text(); a="ORD = [null, ["; i=js.index(a); j=js.index("]]",i)+2
import re
row=js[i:j]; ls=re.findall(r'\[([\d, ]+)\]',row); new=a[:-1]+', '.join('[%s, %d]'%(l,26+k) for k,l in enumerate(ls))+']'
mark="if (typeof module !== 'undefined') module.exports = Singing;"
js2=js[:i]+new+js[j:]; assert mark in js2; js2=js2.replace(mark,"for (const k of [1, 2, 3]) Singing.L.push({ ...Singing.L[24 + k - 3], t: 'New one ' + k, title: 'New one ' + k });\n"+mark)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':390,'height':844},service_workers='block'); g=c.new_page(); g.on('pageerror',lambda e:errs.append(str(e)))
    c.route('**/singing.js*',lambda r:r.fulfill(body=js2,content_type='text/javascript'))
    st=dict(name='Ada',face='amaka',time='00:01',lessons={},best=dict(hold=80),rub=2,takes=[],pts={},upd=1,range=dict(lo=45,hi=64))
    g.add_init_script("window.MM_API='%sapi';localStorage.setItem('musicmentor.v1',JSON.stringify(%s))"%(U,json.dumps(st))); g.goto(U); g.evaluate("disk.set('.singpre',1)"); g.reload(); g.wait_for_timeout(500)
    for lv,n,name,size in ((1,26,'Beginner',17),(2,27,'Intermediate',6),(3,28,'Advanced',5)):
        g.evaluate("q=>go('singing/'+q)",lv); tx=g.inner_text('#view'); ok(f'{name} now holds {size}',g.locator('.path li').count()==size and f'New one {lv}' in tx and '28 lessons' in tx,tx[:300])
        g.evaluate("n=>go('singles/'+n)",n); tx=g.inner_text('#view'); ok(f'it is {name} lesson {size}',f'{name} lesson {size}' in tx,tx[:200])
        r=g.evaluate("n=>{const id=Singing.id(n);S.best[id]=77;S.lessons[600+n]={passed:Date.now(),score:3};const c=State.clean(JSON.parse(JSON.stringify(S)));return [c.best[id],!!c.lessons[600+n],singName(id)]}",n); ok('its mark is kept and named',r[0]==77 and r[1] and r[2].startswith(f'Singing, {name} {size}'),r)
    g.evaluate("go('singles/10')"); ok('the others keep their numbers','Intermediate lesson 1' in g.inner_text('#view')); g.evaluate("go('singles/24')"); ok('the old last one leads to the new one','New one 1' in g.inner_text('#view'))
finally: srv.kill()
ok('no page errors',not errs,errs); print('FAILED' if bad else 'ALL GOOD',bad); sys.exit(bool(bad))
