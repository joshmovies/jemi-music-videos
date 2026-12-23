"""The sung notes, cut from VocalSet (CC BY 4.0) and left as they were sung. No vocoder: a note is only played a little faster or slower to land on the exact pitch, as a sampler does.
Run beside vs/ (the takes) and notes.json (start, end, pitch and wobble of each steady note, from voice_notes.py). Usage: build_voice.py list | build"""
import json,sys,subprocess,collections,numpy as np,soundfile as sf,librosa
SR=44100; R=json.load(open('notes.json')); S=collections.defaultdict(list)
for f,ns in R.items():
    if any(k in f for k in ('lip','fry','trill','inhaled','breathy','messa')): continue
    for a,b,m,v in ns:
        if b-a>=.85 and v<.8: S[f.split('/')[1].split('__')[0]].append(dict(f=f,a=a,b=b,m=m,v=v,d=b-a))
def cost(n,m): s=abs(n['m']-m); return s*.55+max(0,s-2)*.8+max(0,n['v']-.3)*2.2+max(0,1.7-n['d'])*2
def best(who,m): return min(S[who],key=lambda n:cost(n,m))
def load(f):
    y,sr=sf.read(f); y=y if y.ndim==1 else y.mean(1); return librosa.resample(y,orig_sr=sr,target_sr=SR) if sr!=SR else y
def trim(y,a,b,m,to):
    """the real start of the note, its middle, and where the middle can repeat"""
    pre=.05; c=y[max(0,int((a-pre)*SR)):int(min(b,a+3.6)*SR)]; r=2**((to-m)/12); n=int(len(c)/r); return np.interp(np.arange(n)*r,np.arange(len(c)),c)
def fine(c):
    f0,v,_=librosa.pyin(c[int(.15*SR):-int(.05*SR)],fmin=70,fmax=1100,sr=SR,frame_length=2048,hop_length=441); return 69+12*np.log2(np.nanmean(f0)/440)
def loop(c):
    """makes the middle repeat without a click: finds the 2 places that sound most alike, then crosses from one to the other"""
    N=len(c); X=int(.1*SR); lo=int(.18*SR)+X; hi=N-int(.04*SR); w=int(.03*SR); bst=(-9,)
    H=int(.01*SR); 
    for e in range(hi,max(lo+int(.35*SR),hi-int(.5*SR)),-H):
        ref=c[e-w:e]; rn=np.linalg.norm(ref); seg=c[lo-w:min(lo+int(.3*SR),e-int(.3*SR))]
        if len(seg)<w*2: continue
        cc=np.correlate(seg,ref,'valid'); en=np.sqrt(np.convolve(seg**2,np.ones(w),'valid'))+1e-9; q=cc/en/rn; k=int(np.argmax(q)); val=q[k]+.25*(e-(lo+k))/SR
        if val>bst[0]: bst=(val,lo-w+k+w,e,q[k])
    _,s,e,q=bst; t=np.linspace(0,1,X); c=c.copy(); c[e-X:e]=c[e-X:e]*np.cos(t*np.pi/2)**2+c[s-X:s]*np.sin(t*np.pi/2)**2; return c[:e+int(.03*SR)],s,e,q
if sys.argv[1]=='list':
    for w in sorted(S):
        rg=range(56,80) if w[0]=='f' else range(44,68); b=[best(w,m) for m in rg]; c=[cost(n,m) for n,m in zip(b,rg)]; print(w,'cost %.2f worst %.2f'%(np.mean(c),max(c)),'shift %.1f max %.1f'%(np.mean([abs(n['m']-m) for n,m in zip(b,rg)]),max(abs(n['m']-m) for n,m in zip(b,rg))),'wobble %.2f'%np.mean([n['v'] for n in b]),'len %.1f min %.1f'%(np.mean([n['d'] for n in b]),min(n['d'] for n in b)))
    sys.exit()
meta={}
for w,who,lo,hi in (('him',sys.argv[2],41,68),('her',sys.argv[3],55,81)):
    z=[];M=[];at=0; C={}
    for m in range(lo,hi+1):
        n=best(who,m); y=C.setdefault(n['f'],None); y=C[n['f']]=load(n['f']) if y is None else y
        c=trim(y,n['a'],n['b'],n['m'],m); c=trim(c,.05,len(c)/SR,fine(c),m); x=c; c,s,e,q=loop(x); f0,_,_=librosa.pyin(c[s:e],fmin=60,fmax=1200,sr=SR,frame_length=2048); c,s,e,q=loop(trim(x,.05,len(x)/SR,69+12*np.log2(np.nanmean(f0)/440),m)); c-=c.mean(); c=c/np.sqrt(np.mean(c[s:e]**2))*.12; k=np.abs(c).max(); c=c/k*.89 if k>.89 else c; f=int(.02*SR); c[:f]*=np.linspace(0,1,f); c[-int(.02*SR):]*=np.linspace(1,0,int(.02*SR))
        M.append([round(at/SR,4),round(s/SR,5),round(e/SR,5)]); print(w,m,'from %.1f'%n['m'],'wobble %.2f'%n['v'],'len %.2f'%(len(c)/SR),'loop %.2f-%.2f match %.2f'%(s/SR,e/SR,q),n['f'][3:]); c=np.concatenate([c,np.zeros(int(.12*SR))]); z.append(c); at+=len(c)
    z=np.concatenate(z); sf.write(w+'-2.wav',z,SR); subprocess.run(['ffmpeg','-y','-loglevel','error','-i',w+'-2.wav','-ac','1','-b:a','80k',w+'-2.mp3'],check=True); meta[w]=dict(lo=lo,hi=hi,lead=round(float(np.argmax(np.abs(z)>=.01)/SR),4),at=M)
json.dump(meta,open('voice2.json','w'),separators=(',',':'))
