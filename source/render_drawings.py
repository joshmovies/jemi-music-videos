import sys,pathlib
from playwright.sync_api import sync_playwright
import re
root=pathlib.Path('/home/claude/mm')
html=f'''<style>@font-face{{font-family:"Gochi Hand";src:url("file://{root}/node_modules/@fontsource/gochi-hand/files/gochi-hand-latin-400-normal.woff2")}}body{{margin:0;background:transparent;font-family:"Gochi Hand"}}svg{{display:block}}</style><body>.<script src="file://{root}/art/art.js"></script><script>
window.go=async()=>{{await document.fonts.load('20px "Gochi Hand"');document.body.innerHTML=Object.entries(A).map(([k,[w,h,s]])=>`<svg id="${{k}}" width="${{w}}" height="${{h}}" viewBox="0 0 ${{w}} ${{h}}" xmlns="http://www.w3.org/2000/svg"><defs><filter id="r${{k}}" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="3" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="${{w<=100?1.8:3.2}}" xChannelSelector="R" yChannelSelector="G" result="d"/><feTurbulence type="fractalNoise" baseFrequency=".5 .9" numOctaves="2" seed="9" result="g"/><feColorMatrix in="g" type="matrix" values="0 0 0 0 1  0 0 0 0 .95  0 0 0 0 .85  0 0 0 2.6 -1.45" result="gr"/><feComposite in="gr" in2="d" operator="in" result="gg"/><feComponentTransfer in="gg" result="gt"><feFuncA type="linear" slope=".17"/></feComponentTransfer><feMerge><feMergeNode in="d"/><feMergeNode in="gt"/></feMerge></filter></defs><g filter="url(#r${{k}})">${{s}}</g></svg>`).join('');return Object.keys(A)}}</script>'''
(root/'art/a.html').write_text(html)
from PIL import Image
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':500,'height':900},device_scale_factor=3)
    pg.goto(f'file://{root}/art/a.html');ks=pg.evaluate('go()')
    out=root/'art/out';out.mkdir(exist_ok=True)
    for k in ks:
        pg.locator('#'+k).screenshot(path=str(out/f'{k}.png'),omit_background=True)
        Image.open(out/f'{k}.png').save(out/f'{k}.webp',quality=90)
    b.close()
ims=[Image.open(out/f'{k}.png').convert('RGBA') for k in ks]
S=Image.new('RGB',(2100,2300),'#FAF1E2');x=y=r=0
for k,i in zip(ks,ims):
    s=.75 if i.width>400 else 1; i=i.resize((int(i.width*s),int(i.height*s)))
    if x+i.width>2100:x=0;y+=r+15;r=0
    if k=='night':
        bg=Image.new('RGBA',i.size,'#143F3B');bg.alpha_composite(i);i=bg
    S.paste(i,(x,y),i);x+=i.width+15;r=max(r,i.height)
S.save(root/'art/sheet.png')
