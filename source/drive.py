# opens the app with a pretend singer and takes pictures. usage: from drive import *
import subprocess,time,json,os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
R=Path(__file__).parent.parent; OUT=Path('/home/claude/shots'); OUT.mkdir(exist_ok=True)
# Joshua's phone sings: every note of whatever exercise is on the screen, OFF cents away
FAKE="""()=>{window.OFF=window.OFF||0;let tl=null,t0=0;const T=Voice.timeline;Voice.timeline=(e,d)=>tl=T(e,d);const real=Voice.open;Voice.open=async s=>s?real(s):undefined;Voice.startRec=()=>{t0=performance.now()};
const wav=()=>{const r=8000,n=r*2,b=new DataView(new ArrayBuffer(44+n*2)),w=(p,s)=>[...s].forEach((c,i)=>b.setUint8(p+i,c.charCodeAt(0)));w(0,'RIFF');b.setUint32(4,36+n*2,true);w(8,'WAVEfmt ');b.setUint32(16,16,true);b.setUint16(20,1,true);b.setUint16(22,1,true);b.setUint32(24,r,true);b.setUint32(28,r*2,true);b.setUint16(32,2,true);b.setUint16(34,16,true);w(36,'data');b.setUint32(40,n*2,true);for(let i=0;i<n;i++)b.setInt16(44+i*2,6000*Math.sin(i*.3),true);return b.buffer};
Voice.stopRec=async()=>new Blob([wav()],{type:'audio/wav'});Voice.read=()=>{const t=(performance.now()-t0)/1000,n=tl&&tl.find(q=>t>=q.at&&t<q.at+q.len);return n&&(t-n.at)/n.len<(window.CUT||1)?{f:Voice.hz(n.m+OFF/100+(n.s>=7?(window.HI||0)/100:0)),rms:.1}:{f:0,rms:0}}}"""
bad=[];errs=[]
def ok(n,c,x=''): print('ok  ' if c else 'FAIL',n,'' if c else str(x)[:600]); (c or bad.append(n))
