"""Needs segs.json: for each VocalSet file, the start, end, pitch and wobble of every steady note.
Makes the app's sung notes from VocalSet (CC BY 4.0). Each note is a real singer's "ah", moved to the exact pitch with the WORLD vocoder, with a middle part that can loop for as long as a note lasts."""
import numpy as np, soundfile as sf, pyworld as pw, json, subprocess, sys, librosa
SR=44100; FP=5.0; segs=json.load(open('segs.json'))
SLOT=2.5; A=.35; LOOP=1.6   # seconds: where the loop starts and how long it is
def load(f):
    y,sr=sf.read(f,dtype='float64'); y=y if y.ndim==1 else y.mean(1); return librosa.resample(y,orig_sr=sr,target_sr=SR) if sr!=SR else y
def bank(files,lo,hi,out):
    notes=[]
    for f in files:
        y=load(f)
        for s,e,m,sd in segs[f]:
            if e-s<.58 or sd>32: continue
            a=max(0,int((s-.06)*SR)); b=min(len(y),int((e+.03)*SR)); c=np.ascontiguousarray(y[a:b]); f0,t=pw.harvest(c,SR,f0_floor=70,f0_ceil=1000,frame_period=FP); f0=pw.stonemask(c,f0,t,SR); sp=pw.cheaptrick(c,f0,t,SR); ap=pw.d4c(c,f0,t,SR)
            v=np.where(f0>0)[0]
            if len(v)<100: continue
            i0,i1=v[0],v[-1]+1; f0,sp,ap=f0[i0:i1],sp[i0:i1],ap[i0:i1]; ok=f0>0; f0=np.interp(np.arange(len(f0)),np.where(ok)[0],f0[ok]); mm=69+12*np.log2(f0/440); mid=np.median(mm[len(mm)//4:-len(mm)//5])
            notes.append(dict(m=mid,len=e-s,sd=sd,sp=sp,ap=ap,dev=mm-mid))
    print(out,'source notes',sorted((round(n['m'],1),round(n['len'],1)) for n in notes))
    slots=[]
    for m in range(lo,hi+1):
        n=min(notes,key=lambda q:abs(q['m']-m)-min(q['len'],2)*.35+q['sd']*.01); K=len(n['sp']); att=int(A*1000/FP); head=min(att,K//3); T=int(LOOP*1000/FP); a0=head; a1=K-max(12,K//7)
        # attack once, then walk forwards and backwards through the middle so it closes on itself
        span=a1-a0; half=T//2; turns=max(1,round(half/span)); path=np.concatenate([np.linspace(a0,a1-1,half//turns) if k%2==0 else np.linspace(a1-1,a0,half//turns) for k in range(2*turns)]); path=np.interp(np.linspace(0,len(path)-1,T),np.arange(len(path)),path)
        pre=np.linspace(0,a0,att,endpoint=False); idx=np.concatenate([pre,path,path[:int((SLOT-A-LOOP)*1000/FP)]]); lo_i=np.floor(idx).astype(int).clip(0,K-1); hi_i=(lo_i+1).clip(0,K-1); w=(idx-lo_i)[:,None]
        sp=np.exp((1-w)*np.log(n['sp'][lo_i])+w*np.log(n['sp'][hi_i])); ap=(1-w)*n['ap'][lo_i]+w*n['ap'][hi_i]; dev=np.interp(idx,np.arange(K),n['dev']); dev=np.clip(dev,-.5,.5)
        dev=np.convolve(np.pad(dev,3,'edge'),np.ones(7)/7,'valid')*.45; dev[att:att+T]-=dev[att:att+T].mean(); dev[att+T:]=dev[att:att+len(dev)-att-T]
        # come onto the note quickly; no scoop, so a learner hears the target straight away
        dev[:att]*=np.linspace(.6,1,att); f0=440*2**((m+dev-69)/12); cyc=f0[att:att+T].sum()*FP/1000; f0*=round(cyc)/cyc
        y=pw.synthesize(np.ascontiguousarray(f0),np.ascontiguousarray(sp),np.ascontiguousarray(ap),SR,FP); y=y[:int(SLOT*SR)]; y=np.pad(y,(0,int(SLOT*SR)-len(y)))
        L0,LN,X=int(A*SR),int(LOOP*SR),int(.03*SR); r=np.linspace(0,1,X); y[L0+LN-X:L0+LN]=y[L0+LN-X:L0+LN]*np.sqrt(1-r)+y[L0-X:L0]*np.sqrt(r) if False else y[L0+LN-X:L0+LN]*(1-r)+y[L0-X:L0]*r
        y[:int(.012*SR)]*=np.linspace(0,1,int(.012*SR)); y/=np.sqrt(np.mean(y[L0:L0+LN]**2))/.12; y=np.tanh(y*1.1)/1.1; y[-int(.05*SR):]*=np.linspace(1,0,int(.05*SR)); slots.append(y)
    z=np.concatenate(slots); sf.write(out+'.wav',z,SR); subprocess.run(['ffmpeg','-y','-loglevel','error','-i',out+'.wav','-ac','1','-ar','32000','-b:a','56k',out+'.mp3'],check=True); return z
M=['vs/male3__m3_scales_straight_a.wav','vs/male3__m3_long_straight_a.wav','vs/male3__m3_scales_f_slow_forte_a.wav']
F=['vs/female7__f7_scales_straight_a.wav','vs/female7__f7_long_straight_a.wav']
bank(M,40,67,'him'); bank(F,53,79,'her')
