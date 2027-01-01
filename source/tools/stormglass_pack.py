import cv2,numpy as np,json,struct,io,os
from PIL import Image
P='art-sources/ph/';out=[]
def add(name,data,**k):out.append((name,data,k));print(name.ljust(12),len(data)>>10,'KB',k)
def tex(name,img,q=84):b=io.BytesIO();Image.fromarray(img).save(b,'WEBP',quality=q,method=5);add(name,b.getvalue(),t='webp')
R=lambda f:np.asarray(Image.open(f).convert('RGB'))
rs=lambda a,n:cv2.resize(a,(n,n),interpolation=cv2.INTER_AREA)
G='textures-ground-and-terrain'
def T(d,n,size,q=84):
    r=f'{P}{d}/{n}/2k/{n}_';c=rs(R(r+'diff_2k.jpg'),size);nm=rs(R(r+'nor_gl_2k.jpg'),size);ro=rs(R(r+'rough_2k.jpg')[...,0],size)
    # normal xy + roughness in one picture
    return c,np.dstack([nm[...,0],nm[...,1],ro])
def pair(k,d,n,size,q=84,size2=None):
    c,m=T(d,n,size);tex(k,c,q)
    if size2:m=rs(m,size2)
    b=io.BytesIO();Image.fromarray(m).save(b,'WEBP',quality=88,method=5);add(k+'N',b.getvalue(),t='webp')
pair('hill','textures-stone','aerial_rocks_04',2048,82);pair('crag','textures-stone','aerial_rocks_02',2048,82)
pair('moor',G+'-5','withered_grass',1024,82);pair('verge',G,'brown_mud_rocks_01',1024,84)
pair('road','textures-asphalt-and-bitumen','asphalt_02',2048,84);pair('tarred','textures-asphalt-and-bitumen','tarred_gravel',1024,84);pair('lichen','textures-stone-2','lichen_rock',1024,82);pair('wall','textures-stone-3','rock_wall_08',1024,82)
pair('snow',G+'-5','snow_02',1024,86);pair('patch',G+'-5','snow_03',1024,82)
pair('alp','textures-stone','aerial_grass_rock',2048,82,1024)
def fill(a,m):
    # no black gaps between the pieces of a rock's skin: spread the neighbouring rock into them
    a=a.astype(np.float32);L=[(a*m[...,None],m.astype(np.float32))]
    while L[-1][0].shape[0]>1:
        x,w=L[-1];n=x.shape[0]//2;L.append((x.reshape(n,2,n,2,3).mean((1,3)),w.reshape(n,2,n,2).mean((1,3))))
    o=L[-1][0]/L[-1][1][...,None]
    for x,w in L[-2::-1]:
        u=cv2.resize(o.reshape(o.shape[0],o.shape[0],3),(x.shape[1],x.shape[0]),interpolation=cv2.INTER_LINEAR);k=np.minimum(w*4,1)[...,None];o=u*(1-k)+x/np.maximum(w,1e-4)[...,None]*k
    return np.clip(o,0,255).astype(np.uint8)
for t in(0,1):
    n=f'rock_moss_set_0{t+1}';r=f'{P}models-nature-5/{n}/1k/textures/{n}_';c=R(r+'diff_1k.jpg');nm=R(r+'nor_gl_1k.jpg');ro=R(r+'rough_1k.jpg')[...,0];M=cv2.erode((c.max(2)>14).astype(np.uint8),np.ones((3,3),np.uint8));M=cv2.morphologyEx(M,cv2.MORPH_OPEN,np.ones((5,5),np.uint8));c=fill(c,M);nm=fill(nm,M);ro=fill(np.dstack([ro]*3),M)[...,0];tex(f'rock{t}',c,86);b=io.BytesIO();Image.fromarray(np.dstack([nm[...,0],nm[...,1],ro])).save(b,'WEBP',quality=88);add(f'rock{t}N',b.getvalue(),t='webp')
r=P+'textures-textiles-and-leather-2/stretch_poplin/1k/stretch_poplin_nor_gl_1k.jpg';b=io.BytesIO();Image.fromarray(rs(R(r),512)).save(b,'WEBP',quality=86);add('clothN',b.getvalue(),t='webp')
add('plants',open('plants.webp','rb').read(),t='webp')
# skies: only the part above the horizon, brightness stored on a curve so clouds keep their depth
def sky(k,n,gain):
    h=cv2.imread(f'{P}hdris-pure-skies/{n}/{n}_2k.hdr',cv2.IMREAD_UNCHANGED)[...,::-1][:540].astype(np.float32)*gain
    h=np.clip(h,0,24);m=np.dstack([cv2.medianBlur(h[...,i].copy(),5) for i in range(3)]);h=np.where((h.sum(2)>m.sum(2)*1.05)[...,None],m,h);h=cv2.resize(h,(4096,1080),interpolation=cv2.INTER_CUBIC);h=np.clip(h,0,24)
    bl=cv2.GaussianBlur(h,(0,0),2.2);h=np.clip(h+(h-bl)*1.1,0,24)
    v=np.log2(1+h*8)/np.log2(1+24*8);rng=np.random.default_rng(1);v=v*255+rng.random(v.shape)-.5
    b=io.BytesIO();Image.fromarray(np.clip(v,0,255).astype('uint8')).save(b,'WEBP',quality=97,method=5);add(k,b.getvalue(),t='webp',v=540/1024)
sky('skyA','kloppenheim_07_puresky',1.35);sky('skyB','industrial_sunset_puresky',.75);sky('skyC','kloofendal_48d_partly_cloudy_puresky',1.)
# rocks: positions, normals, uvs, indices
rk=json.load(open('rocks.json'));meta=[];buf=b''
for g in rk:
    e={'t':g['t']}
    for l in'ab':
        q=g[l];p=np.array(q['P'],np.float32);n=(np.array(q['N'])*127).round().astype(np.int8);u=np.array(q['U'],np.float32);i=np.array(q['I'],np.uint16);o=[]
        for a in(p,n,u,i):
            while len(buf)%4:buf+=b'\0'
            o+=[len(buf),a.size];buf+=a.tobytes()
        e[l]=o
    meta.append(e)
add('rocks',buf,t='bin',g=meta)
head=[];body=b''
for n,d,k in out:
    while len(body)%8:body+=b'\0'
    head.append({'n':n,'o':len(body),'l':len(d),**k});body+=d
h=json.dumps(head).encode();h+=b' '*((-len(h)-8)%8)
open('art-sources/game/stormglass.pack','wb').write(b'BWY1'+struct.pack('<I',len(h))+h+body);print('TOTAL',(len(body)+len(h))/1e6,'MB')
