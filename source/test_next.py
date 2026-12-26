# "next time": what each video promises (source/next.json) must be what the app offers next. Run it before every release
# A new or corrected video: write what it says in next.json. null = it promises nothing. A false promise: cut the line from the app copy (see make_small_videos.sh)
import subprocess,time,json,sys
sys.path.insert(0,str(__import__('pathlib').Path(__file__).parent))
from drive import *
NEXT=json.loads((R/'source/next.json').read_text()); vids={p.stem for p in (R/'video').glob('[LS][0-9][0-9].mp4')}
srv=subprocess.Popen(['node',str(R/'source/serve_test.js'),'8192']); time.sleep(1); U='http://localhost:8192/'
try:
  with sync_playwright() as p:
    b=p.chromium.launch(); g=b.new_context(viewport={'width':390,'height':844}).new_page(); g.on('pageerror',lambda e:errs.append(str(e)))
    st=dict(name='Ada',face='amaka',time='00:01',lessons={},best=dict(hold=80),rub=2,takes=[],pts={},upd=1,range=dict(lo=45,hi=64))
    g.add_init_script("window.MM_API='%sapi';localStorage.setItem('musicmentor.v1',JSON.stringify(%s))"%(U,json.dumps(st))); g.goto(U); g.wait_for_timeout(300)
    ok('every video in the app has a line in next.json',vids==set(NEXT),vids^set(NEXT))
    key=g.evaluate("(()=>{const o={};for(let i=0;i<LESSONS.length;i++)o['L'+String(i+1).padStart(2,'0')]=i;for(const k in MORE)if(/^L/.test(MORE[k].video||''))o[MORE[k].video]=+k;return o})()")
    g.evaluate("disk.set('.singpre',1)"); g.reload(); g.wait_for_timeout(500)
    for v,x in NEXT.items():
        n=x['next']
        if not n: continue
        if v[0]=='S': # the singing videos: the next one in the same level, and at the end of a level the appraisal or a section
            i=int(v[1:]); g.evaluate("disk.set('.singpre',1);S.lessons={}"); nx=g.evaluate("i=>Singing.after(i)||null",i); g.evaluate("i=>go('singles/'+i)",i); html=g.inner_html('#view')
            if n.startswith('section:'): ok(v+' leads to a section with lessons',nx is None and g.evaluate("z=>SECTIONS.some(s=>s.id===z&&s.les.length)",n[8:]) and 'data-go="learn/%s"'%n[8:] in html)
            elif n.startswith('appraisal:'): q=int(n[10:]); ok(v+' ends its level with the appraisal',nx is None and 'appraisal' in x['says'] and g.evaluate("i=>Singing.ORD.findIndex(l=>l&&l.includes(i))",i)==q and 'appraisal' in g.inner_text('#apr'))
            else: ok(v+' is followed by '+n,nx==int(n[1:]) and n in vids and 'data-go="singles/%d"'%nx in html)
            continue
        a,z=key[v],key.get(n)
        ok(v+' is followed by '+n+' in its section',g.evaluate("([a,z])=>{const l=sec(a).les;return l[l.indexOf(a)+1]===z}",[a,z]))
        # a singer who has just passed this video, and has taken nothing else at this level or has taken everything before it in every section
        for how in ('only the videos','a mix'):
            r=g.evaluate("""([a,z,how])=>{const lv=lvl(a),D=864e5,T=Date.now();S.lessons={};for(let q=1;q<lv;q++){LEVELS[q].path.forEach(k=>S.lessons[k]={passed:T-90*D,score:3});S.lessons[900+q]={passed:T-80*D,score:2}}
              const l=how==='a mix'?LEVELS[lv].path.slice(0,LEVELS[lv].path.indexOf(a)):sec(a).les.filter(k=>lvl(k)===lv).slice(0,sec(a).les.filter(k=>lvl(k)===lv).indexOf(a));
              l.forEach((k,i)=>S.lessons[k]={passed:T-60*D+i*D,score:3});sec(a).les.filter(k=>lvl(k)===lv).slice(0,sec(a).les.filter(k=>lvl(k)===lv).indexOf(a)).forEach(k=>S.lessons[k]=S.lessons[k]||{passed:T-61*D,score:3});
              S.lessons[a]={passed:T-D,score:3};return {same:lvl(z)===lv,cur:cur(),open:isOpen(z),after:after(a),title:esc(L(z).title)}}""",[a,z,how])
            if r['same']: ok(f'Today gives {n} after {v} ({how})',r['cur']==z and r['open'] and r['title'] in r['after'],r)
            else: ok(f'{v}: the app says {n} opens after the appraisal ({how})',r['title'] in r['after'] and 'appraisal' in r['after'],r)
finally: srv.kill()
order=[int(k[1:]) for k in NEXT if k[0]=='S']; ok('every singing video is in 1 level',sorted(order)==list(range(1,len(order)+1)) and len(order)>=25)
ok('no page errors',not errs,errs); print('FAILED' if bad else 'ALL GOOD',bad); sys.exit(bool(bad))
