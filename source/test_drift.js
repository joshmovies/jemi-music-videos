// own songs: a moving key is noticed, and scattered notes are not mistaken for one
const V=require('../voice.js');let q=9,bad=0;const rnd=()=>{q=(q*16807)%2147483647;return q/2147483647},g=()=>Math.sqrt(-2*Math.log(rnd()))*Math.cos(6.283*rnd()),ok=(n,c,x)=>{console.log(c?'ok  ':'FAIL',n,x??'');if(!c)bad++};
const song=(dr,e,n=20)=>{const S=[0,2,4,5,7,4,2,0,7,9,7,5,4,2,0,2,4,5,7,0],f=[];for(let i=0;i<n;i++){const s=S[i%20],d=g()*e;for(let t=i*.75;t<i*.75+.7;t+=1/60)f.push({t,f:V.hz(50.3+s+(g()*2+d+i/(n-1)*dr)/100),rms:.1});f.push({t:i*.75+.72,f:0,rms:0})}return f};
for(const [e,n] of [[8,20],[20,20],[30,20],[45,20],[30,60],[45,60]]){let c=0;for(let k=0;k<200;k++)c+=!!V.scoreFree(song(0,e,n),2).drift;ok(`no drift, notes ${e} cents off, ${n} notes: false alarms`,c<=6,c/2+'%')}
for(const d of [-60,-120,90]){let c=0,a=0,b=0;for(let k=0;k<100;k++){const f=song(d,8),x=V.scoreFree(f,1),y=V.scoreFree(f,2);c+=Math.sign(x.drift)===Math.sign(d);a+=x.score;b+=y.score}ok(`drift ${d} noticed`,c>=88,c+'%, Beginner '+a/100+', higher levels '+b/100);ok('  marks lost only above Beginner',a/100>88&&b<a)}
console.log(bad?'FAILED':'ALL PASSED');process.exit(bad)
