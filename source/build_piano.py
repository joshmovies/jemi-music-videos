"""Makes voice/piano-1.mp3: a real grand piano, 1 note in every 3 semitones from A1 to C7.
Source: Salamander Grand Piano V3 by Alexander Holm, CC BY 3.0 (npm pack @audio-samples/piano-velocity10).
usage: python3 source/build_piano.py FOLDER_WITH_OGG_FILES   (numpy and ffmpeg)
Prints the numbers for NOTES, SLOT and LEAD in piano.js."""
import sys,subprocess,numpy as np
from pathlib import Path
SR=44100; SLOT=3.6; src=Path(sys.argv[1]); out=Path(__file__).parent.parent/'voice/piano-1.mp3'
N=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']; hz=lambda m:440*2**((m-69)/12)
def load(m):
    f=src/f'{N[m%12]}{m//12-1}v10.ogg'
    return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',str(f),'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout,np.float32).astype(float)
def cents(x,m):
    # strongest of the first partials, a real piano's low strings hide their fundamental
    n=1<<19; s=x[int(.15*SR):int(2.6*SR)]; S=np.abs(np.fft.rfft(s*np.hanning(len(s)),n)); o=[]
    for h in ([1] if m>=45 else [1,2]):
        f=hz(m)*h; a,b=int(f*.975*n/SR),int(f*1.025*n/SR); k=a+S[a:b].argmax(); o.append((S[k],1200*np.log2(k*SR/n/f)))
    return max(o)[1]
all_=[]
for m in range(33,97,3):
    x=load(m); i=np.argmax(np.abs(x)>.02*np.abs(x).max()); x=x[max(0,i-88):]; c=cents(x,m); r=2**(-c/1200)
    y=np.interp(np.arange(int(SLOT*SR))*r,np.arange(len(x)),x); L=int((SLOT-.12)*SR); fade=np.ones(len(y)); fade[L-int(.6*SR):L]=np.linspace(1,0,int(.6*SR))**1.5; fade[L:]=0; y*=fade
    y*=.09/np.sqrt((y[:SR]**2).mean()); p=np.abs(y).max(); y*=min(1,.85/p); print(m,'was off by %.1f cents, now %.1f, peak %.2f'%(c,cents(y,m),np.abs(y).max())); all_.append(y)
z=np.concatenate(all_); print('LEAD',np.argmax(np.abs(z)>.02)/SR,'SLOT',SLOT,'notes',len(all_))
subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-b:a','80k',str(out)],input=z.astype(np.float32).tobytes(),check=True); print(out.stat().st_size)
