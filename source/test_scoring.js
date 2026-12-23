const V=require('./app/voice.js');const SR=48000;
let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
// a human-like singer: slides into notes, vibrato, drift, breath noise
function sing(tl,dev,o={}){const len=V.total(tl)+.4,a=new Float32Array(SR*len);let ph=0,dr=0;for(let i=0;i<a.length;i++){const t=i/SR,k=tl.findIndex(n=>t>=n.at+(o.late||0)&&t<n.at+n.len+(o.late||0)-.05);dr+=(rnd()-.5)*.02;dr*=.9999;if(k<0)continue;const n=tl[k],x=t-n.at-(o.late||0);if(o.cut&&k===tl.length-1&&x>n.len-o.cut)continue;const scoop=-(o.scoop||60)*Math.exp(-x/.05),c=(dev[k]||0)+scoop+dr*3+(o.vib||0)*Math.sin(2*Math.PI*5.6*t)*Math.min(1,x/.5);ph+=2*Math.PI*V.hz(n.m+c/100)/SR;a[i]=.1*(Math.sin(ph)+.7*Math.sin(2*ph+.4)+.5*Math.sin(3*ph)+.25*Math.sin(4*ph))*Math.min(1,x/.04)+(rnd()-.5)*.012}return a}
const frames=a=>{const f=[];for(let i=0;i+2048<a.length;i+=800){const p=V.pitch(a.subarray(i,i+2048),SR);f.push({t:(i+2048)/SR,f:p.f,rms:p.rms})}return f};
const lab=v=>v==null?'-':v>=90?'Excellent':v>=75?'Good':v>=55?'Fair':v>=30?'Weak':'Poor';
const T=(id,n,dev,o)=>{const ex=V.EX.find(e=>e.id===id),tl=V.timeline(ex,55);const r=V.scoreExercise(ex,tl,frames(sing(tl,dev,o)));if(!r.ok)return console.log(n,'NOT HEARD');console.log(`\n${id} | ${n} => ${r.score} | pitch ${lab(r.parts.pitch)} (${r.parts.pitch}) steady ${r.parts.steady} breath ${r.parts.breath} timing ${r.parts.timing}\n  ${r.verdict}${r.good?'\n  + '+r.good:''}${r.fix?'\n  ! '+r.fix.when+' '+r.fix.text:''}\n  > ${r.drill} ${r.easier&&'['+r.easier+']'}`)};
T('scale','1 of 8 in tune, rest all over',[5,-140,120,-210,160,-95,180,-260],{vib:20});
T('scale','1 of 8 in tune, rest a semitone flat-ish',[0,-70,-90,-110,-95,-120,-130,-140],{vib:20});
T('scale','half in tune',[5,-10,-60,12,-75,8,-90,-15],{vib:25});
T('scale','6 of 8, two slightly off',[5,-10,12,42,-8,10,-45,6],{vib:25});
T('scale','very good human singer',[5,-10,8,14,-8,12,-16,6],{vib:35});
T('scale','good singer, strong vibrato and slow scoops',[8,-12,10,18,-15,12,-20,6],{vib:55,scoop:120});
T('scale','right tune, a semitone low',[-100,-104,-96,-100,-102,-98,-100,-101],{vib:20});
T('scale','monotone on doh',[0,-200,-400,-500,-700+1200-1200,-900,-1100,-1200],{});
T('scale','perfect but .5s late',[0,0,0,0,0,0,0,0],{late:.5});T('scale','octave below, clean',[-1200,-1200,-1200,-1200,-1200,-1200,-1200,-1200],{});T('scale','all wrong by 1 to 3 semitones',[150,-250,200,-180,300,-120,250,-300],{});T('hold','right note, full',[0],{vib:25});T('hold','right note, stops halfway',[0],{cut:3});T('hold','70c flat held',[-70],{});
T('dms','2 of 5',[5,-120,-90,-80,10],{vib:20});
const mk=d=>[0,2,4,5,7,4,2,0,7,9,7,5,4,2,0].map((s,i)=>({m:50+s,s,at:i*.75,len:.72}));let tl=mk();
for(const [n,f] of [['clean',()=>(rnd()-.5)*16],['random tuning',()=>(rnd()-.5)*100]]){const r=V.scoreFree(frames(sing(tl,tl.map(f),{vib:20,scoop:30})));console.log('\nown song',n,'=>',r.score,JSON.stringify(r.parts),'\n ',r.verdict)}
