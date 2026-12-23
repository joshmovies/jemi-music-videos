# tilts a real face up and down in 3D, then asks the reader which way it went
import subprocess,time,base64,cv2,numpy as np
from playwright.sync_api import sync_playwright
from skimage import data
im=cv2.cvtColor(data.astronaut(),cv2.COLOR_RGB2BGR)[0:300,90:390]; im=cv2.resize(im,(720,720)); H=W=720
srv=subprocess.Popen(['node','/home/claude/jemi-music-videos/source/serve_test.js','8163']); time.sleep(1)
def uri(a): return 'data:image/png;base64,'+base64.b64encode(cv2.imencode('.png',a)[1]).decode()
JS="""async u=>{const i=new Image();i.src=u;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;c.getContext('2d').drawImage(i,0,0);if(!window.FL){const b=location.href+'lib/vision/',V=await import(b+'vision_bundle.mjs'),F=await V.FilesetResolver.forVisionTasks(b+'wasm');window.FL=await V.FaceLandmarker.createFromOptions(F,{baseOptions:{modelAssetPath:b+'face_landmarker.task'},runningMode:'IMAGE',outputFacialTransformationMatrixes:true})}const r=FL.detect(c);if(!r.faceLandmarks[0])return null;const d=[...r.facialTransformationMatrixes[0].data];return {l:r.faceLandmarks[0].map(p=>[p.x,p.y,p.z]),d}}"""
try:
  with sync_playwright() as p:
    pg=p.chromium.launch().new_page(); pg.goto('http://localhost:8163/'); r=pg.evaluate(JS,uri(im)); L=np.array(r['l'])*[W,H,W]; print('ty',r['d'][13],'tz',r['d'][14])
    chin=lambda d: np.degrees(np.arctan2(d[9],np.hypot(d[8],d[10])))
    got={}
    for deg in (-15,0,15):  # + = chin up. y is down and z is smaller nearer the camera
        t=np.radians(deg); c=L.mean(0); q=L-c; y=q[:,1]*np.cos(t)+q[:,2]*np.sin(t); z=-q[:,1]*np.sin(t)+q[:,2]*np.cos(t); M=np.stack([q[:,0]+c[0],y+c[1]],1)
        edge=[[0,0],[W-1,0],[0,H-1],[W-1,H-1]]; src=np.float32(np.vstack([L[:,:2],edge])); dst=np.float32(np.vstack([M,edge])); sd=cv2.Subdiv2D((0,0,W,H)); idx={}
        for i,v in enumerate(src): sd.insert((float(v[0]),float(v[1]))); idx[(round(float(v[0]),2),round(float(v[1]),2))]=i
        depth=np.append(z,[1e9]*4); T=[]
        for t6 in sd.getTriangleList():
            k=[idx.get((round(float(t6[2*j]),2),round(float(t6[2*j+1]),2))) for j in range(3)]
            if None not in k: T.append(k)
        T.sort(key=lambda k:-depth[k].mean()); out=im.copy()
        for k in T:
            A=cv2.getAffineTransform(src[k],dst[k]); w=cv2.warpAffine(im,A,(W,H),borderMode=cv2.BORDER_REFLECT); m=np.zeros((H,W),np.uint8); cv2.fillConvexPoly(m,np.int32(np.round(dst[k])),255); out[m>0]=w[m>0]
        cv2.imwrite(f'/home/claude/shots/tilt{deg}.png',out); r2=pg.evaluate(JS,uri(out)); got[deg]=float(chin(r2['d']))
  print(got); good=8<got[15]-got[0]<22 and 8<got[0]-got[-15]<22; print('ALL PASSED' if good else 'FAILED')
finally: srv.terminate()
