# every steady sung note in the natural takes: where it is, its pitch, its length and its vibrato
import soundfile as sf,numpy as np,pyworld as pw,json,glob,librosa
from multiprocessing import Pool
def one(f):
    y,sr=sf.read(f); y=y if y.ndim==1 else y.mean(1); z=librosa.resample(y,orig_sr=sr,target_sr=16000); f0,t=pw.harvest(z.astype('float64'),16000,f0_floor=65,f0_ceil=1100,frame_period=10); m=np.where(f0>0,69+12*np.log2(np.maximum(f0,1)/440),np.nan)
    from scipy.ndimage import median_filter,uniform_filter1d
    out=[];i=0;N=len(m)
    ok=~np.isnan(m); mm=np.interp(np.arange(N),np.where(ok)[0],m[ok]) if ok.any() else m; s=uniform_filter1d(median_filter(mm,5),19)
    while i<N:
        if not ok[i]: i+=1; continue
        j=i+1; c=s[i]
        while j<N and ok[j] and abs(s[j]-np.median(s[i:j]))<.45: j+=1
        if (j-i)>=40:
            seg=mm[i:j]; mid=np.median(s[i+5:j-5]); dev=seg-s[i:j]; out.append([round(i*.01,2),round(j*.01,2),round(float(mid),2),round(float(np.std(dev)*1.414),2)])
        i=j
    return f,out
if __name__=='__main__':
    fs=sorted(glob.glob('vs/*_a.wav')); r=dict(Pool(2).map(one,fs,chunksize=4)); json.dump(r,open('notes.json','w'))
    import collections; S=collections.defaultdict(list)
    for f,ns in r.items():
        if 'lip' in f: continue
        for a,b,m,v in ns: S[f.split('/')[1].split('__')[0]].append((round(m),b-a,v,f))
    for s,l in sorted(S.items()):
        ps=sorted({p for p,d,*_ in l if d>.8}); print(s,'notes',len(l),'pitches>.8s',ps[0] if ps else '',ps[-1] if ps else '',len(ps),'| >1.8s',sorted({p for p,d,*_ in l if d>1.8}),'| median len %.2f'%np.median([d for _,d,*_ in l]))
