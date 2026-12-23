# the camera reader on a real photograph, and the judge on made-up movements
import subprocess, time, sys, base64
from pathlib import Path
from playwright.sync_api import sync_playwright
R=Path(__file__).parent.parent; bad=[]
def ok(n,c,x=''): print('ok  ' if c else 'FAIL',n,'' if c else str(x)[:500]); (c or bad.append(n))
srv=subprocess.Popen(['node',str(R/'source/serve_test.js'),'8161']); time.sleep(1)
JUDGE="""()=>{const mk=(o={})=>{const L=[],add=(ph,n,f)=>{for(let i=0;i<n;i++)L.push({k:i%2?'p':'f',ok:o.lost?i%3===0?1:0:1,ph,neck:.6,level:1,chin:2,tilt:1,mouth:.12,v:1,hi:0,...(f?f(i,n):{})})};add('still',20);add('breath',24,(i,n)=>({neck:.6-(o.rise||0)*i/n,chin:2+(o.nod||0)}));add('sing',24,i=>({hi:i>6&&i<14?1:0,chin:2+(i>6&&i<14?o.up||0:0),mouth:o.shut?.03:.12}));return L};
const g=(o,id)=>{const j=Cam.judge(mk(o));return j.ok?(j.notes.find(n=>n.id===id)||{}).bad:'no'};return [g({},'shoulders'),g({rise:.14},'shoulders'),g({rise:.08},'shoulders'),g({rise:.14,nod:12},'shoulders'),g({up:20},'chin'),g({up:-13},'chin'),g({},'chin'),g({shut:1},'mouth'),g({},'mouth'),Cam.judge(mk({up:20})).notes[0].h,g({lost:1},'chin')]}"""
try:
  with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto('http://localhost:8161/')
    j=pg.evaluate(JUDGE); ok('judge',j==[-1,3,2,0,3,2,-1,2,-1,'Your chin went up to reach the high notes.','no'],j)
    def see(f):
        u='data:image/png;base64,'+base64.b64encode(Path('/home/claude/shots/'+f).read_bytes()).decode()
        return pg.evaluate("""async u=>{await Cam.load();const i=new Image();i.src=u;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;c.getContext('2d').drawImage(i,0,0);Object.defineProperty(c,'videoWidth',{value:i.width});Object.defineProperty(c,'videoHeight',{value:i.height});const o=[];for(let k=0;k<24;k++)o.push(Cam.look(c));const t=performance.now();for(let k=0;k<10;k++)Cam.look(c);const F=o.filter(x=>x&&x.k==='f'&&x.ok),P=o.filter(x=>x&&x.k==='p'&&x.ok);return [F.pop()||{k:'f'},P.pop()||{k:'p'},(performance.now()-t)/10]}""",u)
    r=see('cam0.png'); f=[x for x in r[:2] if x and x['k']=='f'][0]; q=[x for x in r[:2] if x and x['k']=='p'][0]; print('   ',f,{k:v for k,v in q.items() if k not in 'ab'},'ms a look',round(r[2]))
    ok('finds the face and shoulders',f.get('ok') and q.get('ok'),r)
    ok('no page errors',not errs,errs)
finally: srv.terminate()
print('FAILED: '+str(bad) if bad else 'ALL PASSED'); sys.exit(bool(bad))
