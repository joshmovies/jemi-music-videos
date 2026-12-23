"""Open Hymnal ABC (public domain) to songs.js data: soprano, alto and tenor as [semitones above doh, beats], one phrase at a time, with the words under the soprano."""
# needs: git clone https://github.com/mzealey/openhymnal, then set R below
import re,json
from fractions import Fraction as Fr
R='/home/claude/dl/hy/Complete/'
KEY={'G':7,'F':5,'D':2,'Db':1}; SH={'G':'F','F':'','D':'FC','Db':''}; FL={'G':'','F':'B','D':'','Db':'BEADG'}
PC={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
def parse(txt,key):
    txt=re.sub(r'\[Q:.*?\]|![^!]*!|"[^"]*"|\|\]|\]','',txt); out=[];acc={};tie=False;slur=0
    i=0
    while i<len(txt):
        c=txt[i]
        if c=='|': acc={}; out.append('|'); i+=1; continue
        if c=='(': slur+=1; out.append('('); i+=1; continue
        if c==')': slur-=1; out.append(')'); i+=1; continue
        m=re.match(r"([\^_=]?)([A-Ga-gzx])([,']*)(\d*)(/*)(\d*)",txt[i:])
        if m and m.group(0):
            a,n,o,num,sl,den=m.groups(); d=Fr(int(num) if num else 1); 
            if sl: d/= int(den) if den else 2**len(sl)
            i+=len(m.group(0)); t=i<len(txt) and txt[i]=='-'
            if t: i+=1
            if n in 'zx': out.append([None,d,0]); continue
            L=n.upper(); p=PC[L]+(72 if n.islower() else 60)+12*o.count("'")-12*o.count(','); k=L+o+('l' if n.islower() else 'u')
            if a: acc[k]={'^':1,'_':-1,'=':0}[a]
            p+=acc[k] if k in acc else 1 if L in SH[key] else -1 if L in FL[key] else 0
            out.append([p,d,1 if t else 0]); continue
        i+=1
    return out
def flat(seq):   # merge ties, keep slur marks as "same syllable"
    r=[];tie=False;sl=False;first=False
    for x in seq:
        if x=='|': continue
        if x=='(': sl=True;first=True;continue
        if x==')': sl=False;continue
        p,d,t=x
        if tie and r and r[-1][0]==p: r[-1][1]+=d
        else: r.append([p,d]); first=False
        tie=bool(t)
    return r
def song(path,key,cuts,unit=1):
    V={'S1V1':[],'S1V2':[],'S2V1':[]}; W=[]
    last=None
    for l in open(R+path,encoding='latin-1').read().split('\n'):
        m=re.match(r'\[V: (\w+)\](.*)',l)
        if m:
            last=m.group(1)
            if last in V: V[last]+=parse(m.group(2),key)
            seen=False
        elif l.startswith('w:') and last=='S1V1' and not seen: W.append(l[2:].strip()); seen=True
    D=60+KEY[key]; res={}
    for k,n in zip(('s','a','t'),('S1V1','S1V2','S2V1')): res[k]=[[None if p is None else p-D,float(d)] for p,d in flat(V[n])]
    return res,W
S=[('grace','Amazing_Grace/Amazing_Grace-New_Britain.abc','G'),('friend','What_A_Friend_We_Have_In_Jesus/What_A_Friend_We_Have_In_Jesus-untitled.abc','F'),('holy','Holy_Holy_Holy/Holy_Holy_Holy-Nicaea.abc','D'),('blessed','Blessed_Assurance/Blessed_Assurance-Blessed_Assurance-Assurance.abc','D'),('hail','All_Hail_The_Power_Of_Jesus_Name/All_Hail_The_Power_Of_Jesus_Name-Coronation.abc','G')]
if __name__=='__main__':
    for id,p,k in S:
        r,W=song(p,k,None); print(id,{x:(sum(d for _,d in r[x]),min(q for q,_ in r[x] if q is not None),max(q for q,_ in r[x] if q is not None)) for x in r}); print(' s',r['s'][:40]); print(' a',r['a'][:20]); print(' t',r['t'][:20]); print(W[:6])
