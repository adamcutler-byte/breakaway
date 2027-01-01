# builds ../index.html, ../riders.pack and ../world.pack from src/ and art/. run: python3 build.py (needs Python 3 and Node)
import json,base64,glob,os,tempfile
HERE=os.path.dirname(os.path.abspath(__file__))+'/'
R=lambda f:open(HERE+'src/'+f).read()
m=R('main.js').replace('@@PACKS@@',R('packs.js'))
for k,f in(('@@TIDY@@','tidy.js'),('@@PELOTON@@','peloton.js'),('@@COURSES@@','courses.js'),('@@CAT@@','catalog.js'),('@@GFX1@@','gfx1.js'),('@@SKY@@','sky.js'),('@@GFX2@@','gfx2.js'),('@@WX@@','weather.js'),('@@ACC@@','account.js'),('@@ONL@@','online.js'),('@@ROUTES@@','routes.js'),('@@TOUR@@','tour.js'),('@@LIB@@','library.js'),('@@EDIT@@','editor.js'),('@@LOG@@','changelog.js'),('@@LIFE@@','life.js'),('@@HIGH@@','highland.js'),('@@AUD@@','audio.js')):
    if k in m:m=m.replace(k,R(f))
import struct,hashlib
OUT=HERE+'../'
def pack(n,head,files):
    o=0;f={}
    for k,v in files.items():f[k]=[o,len(v)];o+=len(v)
    h=json.dumps({**head,'f':f},separators=(',',':')).encode();d=struct.pack('>I',0x42575932)+struct.pack('<I',len(h))+h+b''.join(files.values())
    open(OUT+n+'.pack','wb').write(d);print(n+'.pack',len(d)//1024,'KB');return d
B=lambda f:open(f,'rb').read()
body=json.load(open(HERE+'art/body3.json'));crowd=json.load(open(HERE+'art/crowd.json'))
tex=sorted(os.path.basename(f)[:-4] for f in glob.glob(HERE+'art/tex/*.jpg'));skin=['skin_'+k for k in('m0','m1','f0','f1')]
pack('world',{'tex':tex,'crowd':{k:v for k,v in crowd.items() if k!='d'}},{**{k:B(HERE+f'art/tex/{k}.jpg') for k in tex},'crowd':base64.b64decode(crowd['d'])})
pack('riders',{'skin':skin,'hair':list(body['t']),'body':{k:v for k,v in body.items() if k not in('d','t')}},{**{k:B(HERE+f'art/skin3_{k[5:]}.jpg') for k in skin},**{'hair_'+k:base64.b64decode(v) for k,v in body['t'].items()},'body':base64.b64decode(body['d'])})
m=m.replace('@@PACKV@@',json.dumps({n:hashlib.sha256(B(OUT+n+'.pack')).hexdigest()[:12] for n in('world','riders','stormglass')}))
ICO='data:image/png;base64,'+base64.b64encode(open(HERE+'art/icon.png','rb').read()).decode()
s=R('shell.html').replace('@@DATA@@','').replace('@@ICON@@','<link rel="icon" type="image/png" href="'+ICO+'"><link rel="apple-touch-icon" href="'+ICO+'"><meta name="apple-mobile-web-app-title" content="Breakaway">').replace('@@MAIN@@',m)
g_=base64.b64encode(open(HERE+'art/gate.jpg','rb').read()).decode();h_=0
for ch in g_:h_=(h_*31+ord(ch))&0xffffffff
s=s.replace('<div class="dlg" id="acctDlg"','<script type="text/plain" id="gateImg" data-sum="%d">%s</script>\n<div class="dlg" id="acctDlg"'%(h_,g_),1)
open(OUT+'index.html','w').write(s);print(len(s)//1024,'KB')

import subprocess
chk=os.path.join(tempfile.gettempdir(),'breakaway-check.mjs');open(chk,'w').write(m)
r=subprocess.run(['node','--check',chk],capture_output=True,text=True);print('syntax ok' if r.returncode==0 else r.stderr[:600]);assert r.returncode==0
