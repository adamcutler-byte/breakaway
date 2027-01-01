import numpy as np,json,gzip,base64,trimesh
D='art-sources/a/mh/makehuman/data/';T=D+'targets/macrodetails/'
V=[];F=[];FT=[];VT=[];cur=None
for l in open(D+'3dobjs/base.obj'):
    if l.startswith('v '):V.append([float(x) for x in l.split()[1:4]])
    elif l.startswith('vt '):VT.append([float(x) for x in l.split()[1:3]])
    elif l.startswith('g '):cur=l.split()[1]
    elif l.startswith('f ') and cur=='body':F.append([int(x.split('/')[0])-1 for x in l.split()[1:]]);FT.append([int(x.split('/')[1])-1 for x in l.split()[1:]])
V=np.array(V)*.1;VT=np.array(VT)
rig=json.load(open(D+'rigs/default.mhskel'));W=json.load(open(D+'rigs/default_weights.mhw'))['weights'];B=rig['bones'];J=rig['joints']
def target(v,name,w):
    for l in open(T+name+'.target'):
        if l[0] in '#\n':continue
        p=l.split();v[int(p[0])]+=w*.1*np.array([float(x) for x in p[1:4]])
import struct
PA='art-sources/makehuman/'
_b=gzip.decompress(open(PA+'targets.pack','rb').read());_n=struct.unpack('<I',_b[4:8])[0];TJ=json.loads(_b[8:8+_n]);TA={x['name']:np.frombuffer(_b,dict(Uint16Array='<u2',Uint8Array='u1')[x['type']],x['length'],8+_n+x['offset']) for x in TJ['arrays']};TM=TJ['meta']['targets']
def tg(v,name,w):
    # detailed MakeHuman shape controls. a leading * sets left and right together
    if name[0]=='*':
        d,k=name[1:].rsplit('/',1)
        for q in('l-','r-'):tg(v,d+'/'+q+k,w)
        return
    if '$' in name:
        for q in('left','right'):tg(v,name.replace('$',q),w)
        return
    o,c,sc=TM[name];i=np.cumsum(TA['idx'][o:o+c].astype(int));assert i.max()<len(v);D_=np.stack([(TA[a+'lo'][o:o+c].astype(int)|(TA[a+'hi'][o:o+c].astype(int)<<8)) for a in 'xyz'],1);D_=np.where(D_>32767,D_-65536,D_);v[i]+=w*.1*sc*D_
exec(open('art-sources/a/shape.py').read())
n=lambda v:v/np.linalg.norm(v)
def grp(b):
    k=b.split('.')[0];o=0 if b.endswith('.L') else 1
    for p,g in(('upperarm',5),('lowerarm',6),('wrist',7),('metacarpal',7),('finger',7)):
        if k.startswith(p):return g+o*3
    for p,g in(('upperleg',11),('lowerleg',12),('foot',13),('toe',13)):
        if k.startswith(p):return g+o*3
    if k in('root','pelvis','spine05'):return 0
    if k in('spine04','spine03'):return 1
    if k.startswith(('spine02','spine01','breast','clavicle','shoulder')):return 2
    if k.startswith('neck'):return 3
    if k=='head':return 4
    return grp(B[b]['parent']) if B[b]['parent'] else 0
def rx(d):d=np.radians(d);c,s=np.cos(d),np.sin(d);return np.array([[1,0,0],[0,c,-s],[0,s,c]])
def axis(a,d):
    a=n(a);d=np.radians(d);K=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]]);return np.eye(3)+np.sin(d)*K+(1-np.cos(d))*K@K
def align(a,b):
    a,b=n(a),n(b);c=np.cross(a,b);s=np.linalg.norm(c);return np.eye(3) if s<1e-8 else axis(c,np.degrees(np.arctan2(s,a@b)))
order=[];
def visit(b):
    if b in order:return
    if B[b]['parent']:visit(B[b]['parent'])
    order.append(b)
for b in B:visit(b)
NV=13380
def atlas(ui):
    par=np.arange(len(VT))
    def f(x):
        while par[x]!=x:par[x]=par[par[x]];x=par[x]
        return x
    for t in FT:
        for q in t[1:]:par[f(q)]=f(t[0])
    r=np.array([f(x) for x in ui]);uv=VT[ui].copy();cnt={k:(uv[r==k,0].max(),(r==k).sum()) for k in np.unique(r)}
    hk=max((k for k in cnt if cnt[k][0]>.9),key=lambda k:cnt[k][1]);h=r==hk;print('head island',h.sum(),uv[h].min(0),uv[h].max(0),{k:v for k,v in cnt.items() if v[1]>50})
    o=uv.copy();o[:,0]=uv[:,0]/.78*640/1344;hh=uv[h];o[h,0]=(640+(hh[:,0]-.635)/.365*704)/1344;o[h,1]=(hh[:,1]-.14)/.70;return o
def smooth_normals(P,tri):
    N=np.zeros_like(P);a,b,c=P[tri[:,0]],P[tri[:,1]],P[tri[:,2]];f=np.cross(b-a,c-a)
    for k in range(3):np.add.at(N,tri[:,k],f)
    return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12)
out={};shared=None;HA={}
for sex in('male','female'):
    v=V.copy()
    for r in('caucasian','african','asian'):target(v,f'{r}-{sex}-young',.25 if r!='caucasian' else .5)
    mix={'male':[('averagemuscle-averageweight',.12),('averagemuscle-minweight',.33),('maxmuscle-minweight',.45),('maxmuscle-averageweight',.10)],'female':[('averagemuscle-averageweight',.2),('averagemuscle-minweight',.4),('maxmuscle-minweight',.4)]}[sex]
    for m,w in mix:target(v,f'universal-{sex}-young-{m}',w);
    target(v,f'proportions/{sex}-young-averagemuscle-averageweight-idealproportions',.5)
    for k_,w_ in SHAPE[sex].items():tg(v,k_,w_)
    body=v[:NV];y0=body[:,1].min();H=body[:,1].max()-y0;S={'male':1.77,'female':1.70}[sex]/H;v=(v-[0,y0,0])*S
    # a road rider's narrower shoulder girdle: the arms come in whole, the upper chest and back follow
    aw=np.zeros(len(v));PR=('upperarm','lowerarm','wrist','metacarpal','finger')
    for bn in W:
        if bn.startswith(PR):
            for i,w in W[bn]:aw[int(i)]+=w
    for bn in B:
        if bn.startswith(PR):
            for e_ in('head','tail'):aw[J[B[bn][e_]]]=1
    ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
    y0_=v[J[B['spine03']['head']]].mean(0)[1];y1_=v[J[B['upperarm01.L']['head']]].mean(0)[1];aw=np.clip(aw,0,1)
    k_=np.maximum(aw,ss(y0_-.06,y1_-.05,v[:,1])*ss(.015,.17,np.abs(v[:,0])));v[:,0]-=np.sign(v[:,0])*NARROW[sex]*k_
    j=lambda name:v[J[name]].mean(0)
    hd={b:j(B[b]['head']) for b in B};tl={b:j(B[b]['tail']) for b in B}
    # stretch fabric bridges the seat rather than following it
    hh_=hd['upperleg01.L'][1]
    for lo in np.arange(hh_-.135,hh_+.10,.012):
        k=(v[:NV,1]>=lo)&(v[:NV,1]<lo+.012)&(v[:NV,2]<.0)
        i=np.where(k)[0]
        if len(i)<4:continue
        ax=np.abs(v[i,0]);far=i[(ax>.045)&(ax<.085)]
        if not len(far):continue
        env=v[far,2].min()+.010;t=np.clip((.062-ax)/.05,0,1);t=t*t*(3-2*t);fade=np.clip((lo-hh_+.135)/.03,0,1)*np.clip((hh_+.10-lo)/.05,0,1);new=np.minimum(v[i,2],env);v[i,2]=v[i,2]*(1-t*fade)+new*t*fade
    hipL,kneeL,ankL=hd['upperleg01.L'],hd['lowerleg01.L'],hd['foot.L']
    a,b=np.linalg.norm(kneeL-hipL),np.linalg.norm(ankL-kneeL)
    ext=np.sqrt(a*a+b*b-2*a*b*np.cos(np.radians(148)))
    foot=np.array([.105,.11+.10,-.085]);hz=-.205;hx=hipL[0]
    hy=foot[1]+np.sqrt(ext**2-(hz-foot[2])**2-(hx-foot[0])**2)
    hipT=np.array([0,hy,hz]);grip=np.array([.186,.965,.655])
    def pose(extra):
        A={'root':36,'pelvis':0,'spine05':42,'spine04':50,'spine03':57,'spine02':61,'spine01':61,'neck01':47,'neck02':30,'neck03':15,'head':7}
        G={};P={}
        for bn in order:
            pr=B[bn]['parent'];key=bn.split('.')[0]
            if pr is None:R=rx(A['root']+extra);P[bn]=np.zeros(3)
            else:
                P[bn]=P[pr]+G[pr]@(hd[bn]-hd[pr]);R=G[pr]
                if key in A and key!='pelvis':R=rx(A[key]+extra*(1 if key.startswith('spine') else .35 if key!='head' else .1))
                sd=1 if bn.endswith('.L') else -1
                if key=='clavicle':R=axis([0,1,0],-sd*PROTRACT)@G[pr]
                if key=='upperarm01':
                    s=P[bn]+off;La=np.linalg.norm(hd['lowerarm01'+bn[-2:]]-hd[bn]);Lb=np.linalg.norm(hd['wrist'+bn[-2:]]-hd['lowerarm01'+bn[-2:]])
                    w=grip*[sd,1,1]-hand_off*[sd,1,1];d=w-s;D_=min(np.linalg.norm(d),(La+Lb)*.998);dn=n(d);x=(D_**2+La**2-Lb**2)/(2*D_);h=np.sqrt(max(0,La**2-x**2))
                    pole=np.array([sd*.34,-1,-.25]);pole=n(pole-dn*(pole@dn));el=s+dn*x+pole*h;wr=s+dn*D_
                    dirs[bn[-1]]=(el-s,wr-el);reach[bn[-1]]=D_/(La+Lb)
                    rd=hd['lowerarm01'+bn[-2:]]-hd[bn];R=align(G[pr]@rd,el-s)@G[pr]
                if key=='upperarm02':R=G[pr]
                if key=='lowerarm01':
                    rd=hd['wrist'+bn[-2:]]-hd[bn];R=align(G[pr]@rd,dirs[bn[-1]][1])@G[pr]
                if key in('lowerarm02','wrist'):
                    L=bn[-2:];f0=n(hd['finger3-1'+L]-hd['wrist'+L]);k0=hd['finger5-1'+L]-hd['finger2-1'+L];p0=-n(np.cross(f0,k0)*sd)
                    # palm normal: from back of hand to palm
                    f1=n(np.array([-sd*.10,-.30,.95]));p1=np.array([-sd*.80,-.60,-.1]);p1=n(p1-f1*(p1@f1))
                    M0=np.stack([f0,p0,np.cross(f0,p0)],1);M1=np.stack([f1,p1,np.cross(f1,p1)],1);Rh=M1@M0.T
                    if key=='wrist':R=Rh
                    else:
                        ax=n(dirs[bn[-1]][1]);rel=Rh@G[pr].T
                        q=np.array([rel[2,1]-rel[1,2],rel[0,2]-rel[2,0],rel[1,0]-rel[0,1]]);w_=1+np.trace(rel);tw=np.degrees(2*np.arctan2(q@ax,w_));tw=(tw+180)%360-180;twist[bn[-1]]=tw;R=axis(ax,tw*.6)@G[pr]
                if key.startswith('finger'):
                    L=bn[-2:];k,s_=key[6:].split('-');k0=n(hd['finger5-1'+L]-hd['finger2-1'+L]);f0=n(hd['finger3-1'+L]-hd['wrist'+L]);p0=-n(np.cross(f0,k0)*sd)
                    c=np.cross(f0,p0);ang={'1':[8,14,18],'2':[26,38,22],'3':[42,58,32],'4':[46,62,34],'5':[46,60,34]}[k][int(s_)-1]
                    if k=='1':c=np.cross(f0,n(p0*.5+k0*.6))
                    R=G[pr]@axis(c,ang)
            G[bn]=R
        return G,P
    TR=.925;hand_off=np.array([-.012,-.012,.085]);best=None
    for extra in np.arange(-8,14,1.):
        dirs={};reach={};twist={};mid=(hd['upperleg01.L']+hd['upperleg01.R'])/2
        off=np.zeros(3);G,P=pose(extra);off=hipT-(P['upperleg01.L']+P['upperleg01.R'])/2;G,P=pose(extra)
        e=abs(reach['L']-TR)
        if best is None or e<best[0]:best=(e,extra,G,{k:p+off for k,p in P.items()},dict(reach),dict(twist))
    e,extra,G,P,reach,twist=best;print(sex,'lean',extra,'reach',reach,'twist',twist,'thigh',round(a,3),'shin',round(b,3),'hipY',round(hy,3),'shoulder',P['upperarm01.L'].round(3),'head',P['head'].round(3),'wrist',P['wrist.L'].round(3))
    up=np.zeros((len(v),3));wu=np.zeros(len(v));wt=np.zeros((len(v),17))
    for bn,ws in W.items():
        ix=np.array([int(x[0]) for x in ws]);w=np.array([x[1] for x in ws]);k=bn.split('.')[0]
        g=grp(bn)
        np.add.at(wt[:,g],ix,w)
        if g<11:up[ix]+=w[:,None]*((v[ix]-hd[bn])@G[bn].T+P[bn]);wu[ix]+=w
    # vertices with no upper weight ride rigidly with the pelvis
    rig0=(v-hd['root'])@G['root'].T+P['root'];up=np.where(wu[:,None]>1e-6,up/np.maximum(wu,1e-6)[:,None],rig0);wt/=np.maximum(wt.sum(1,keepdims=True),1e-9)
    tri=[];tt=[]
    for f,t in zip(F,FT):
        for q in((0,1,2),(0,2,3)) if len(f)==4 else ((0,1,2),):tri.append([f[x] for x in q]);tt.append([t[x] for x in q])
    tri=np.array(tri);tt=np.array(tt)
    if shared is None:
        keepv=~((wt[:,[13,16]].sum(1)>.5)&(v[:,1]<.085));mouth=set()
        k_=keepv[tri].all(1);T0=tri[k_];T1=tt[k_];pr=T0.astype(np.int64)*100000+T1;uq,inv=np.unique(pr,return_inverse=True);used=(uq//100000).astype(int);uvi=(uq%100000).astype(int);kt=inv.reshape(-1,3)
        # four strongest groups per vertex
        o4=np.argsort(-wt,1)[:,:4];w4=np.take_along_axis(wt,o4,1);w4/=w4.sum(1,keepdims=True);q4=np.round(w4*255);q4[:,0]+=255-q4.sum(1);print('weight rounding was up to',abs(np.round(w4*255).sum(1)-255).max());w4=q4/255;shared=(used,kt,uvi,o4,w4)
    used,kt,uvi,o4,w4=shared
    # cloth doesn't follow every fold of the skin: even out the trunk, sleeves and the base of the neck
    import scipy.sparse as sp
    bt_=tri[(tri<NV).all(1)];e_=np.concatenate([bt_[:,[0,1]],bt_[:,[1,2]],bt_[:,[2,0]]]);e_=np.concatenate([e_,e_[:,::-1]]);A_=sp.coo_matrix((np.ones(len(e_)),(e_[:,0],e_[:,1])),shape=(len(v),len(v))).tocsr();A_.data[:]=1;dg=np.maximum(np.asarray(A_.sum(1)).ravel(),1)
    ms=np.clip(wt[:,1]+wt[:,2]+wt[:,3]+wt[:,5]+wt[:,8]+wt[:,0]*ss(.02,.10,v[:,1]-hipL[1]),0,1)*(1-ss(.12,.55,wt[:,4]));ms*=1-ss(.05,.5,wt[:,6]+wt[:,9]);ms[NV:]=0;ms=ms[:,None]
    u0_=up.copy()
    for it in range(14):
        for k in(.55,-.50):up=up+ms*k*((A_@up)/dg[:,None]-up)
    print('cloth moved mm',round(np.abs(up-u0_).max()*1000,1),round(np.abs(up-u0_)[ms[:,0]>.5].mean()*1000,2))
    nR=smooth_normals(v,tri);nU=smooth_normals(np.where((wt[:,:11].sum(1)>.02)[:,None],up,rig0),tri)
    # limb coordinates: arm 0 shoulder,1 elbow,2 wrist,3 fingertips; leg 0 hip,1 knee,2 ankle
    arm=np.full(len(v),-1.);wa=np.zeros(len(v))
    for bn in W:
        k=bn.split('.')[0]
        if k.startswith(('upperarm','lowerarm','wrist','metacarpal','finger')):
            for i,w in W[bn]:wa[int(i)]+=w
    for sd,L in((1,'.L'),(-1,'.R')):
        s_,e_,w_,f_=hd['upperarm01'+L],hd['lowerarm01'+L],hd['wrist'+L],tl['finger3-3'+L];m=(v[:,0]*sd>=0)
        def proj(p,q):d=q-p;return ((v-p)@d)/(d@d)
        t1,t2,t3=proj(s_,e_),proj(e_,w_),proj(w_,f_);t=np.where(t1<1,t1,np.where(t2<1,1+np.clip(t2,0,1),2+np.clip(t3,0,1)));t=np.where((t1>=.93)&(t1<1.05),.93+.07*np.clip((t1-.93)/.07,0,1)+np.clip(t2,0,1)*(t1>=1),t);arm=np.where(m,t,arm)
    k_=np.clip((wa-.03)/.55,0,1);k_=k_*k_*(3-2*k_);arm=-.5+k_*(np.clip(arm,.02,3)+.5);
    leg=np.zeros(len(v))
    for sd,L in((1,'.L'),(-1,'.R')):
        h_,k_,a_=hd['upperleg01'+L],hd['lowerleg01'+L],hd['foot'+L];m=v[:,0]*sd>=0;leg=np.where(m,np.where(v[:,1]>k_[1],(h_[1]-v[:,1])/(h_[1]-k_[1]),1+(k_[1]-v[:,1])/(k_[1]-a_[1])),leg)
    leg=np.clip(leg,-1,2.4)
    # shadowing in the folds, averaged over a turn of the pedals
    lA,lB=a,b;ph=P['upperleg01.L'];ao=np.zeros(len(v));tk=[t for t in tri]
    def fr(A_,B_):
        y=n(B_-A_);x=n(np.cross(y,[0,0,1.]) if abs(y[2])<.99 else np.array([1.,0,0]));x=n(np.array([1.,0,0])-y*y[0]);return np.stack([x,y,np.cross(x,y)],1)
    rng=np.random.default_rng(1);U=rng.normal(size=(72,3));U/=np.linalg.norm(U,axis=1,keepdims=True)
    for c0 in np.arange(4)*np.pi/2:
        X=np.zeros_like(up);ps=np.where((wu>1e-6)[:,None],up,rig0);X+=wt[:,:11].sum(1)[:,None]*ps
        for sd,L,g0 in((1,'.L',11),(-1,'.R',14)):
            an=c0+(np.pi if sd>0 else 0);tl_=.06+.17*np.sin(an+.7);H=ph*[sd,1,1];Rf=rx(np.degrees(tl_));off_=Rf@np.array([0,.099,-.088]);ped=np.array([sd*.108,.28+.17*np.cos(an)+off_[1],.17*np.sin(an)+off_[2]])
            d_=ped-H;D=min(np.linalg.norm(d_),(lA+lB)*.998);u_=n(d_);xx=(D*D+lA*lA-lB*lB)/(2*D);hh=np.sqrt(max(0,lA*lA-xx*xx));p_=n(np.cross([1,0,0],u_));p_=p_ if p_[2]>0 else -p_;K=H+u_*xx+p_*hh
            h_,k_,a_=hd['upperleg01'+L],hd['lowerleg01'+L],hd['foot'+L]
            R1=fr(H,K)@fr(h_,k_).T;R2=fr(K,ped)@fr(k_,a_).T
            X+=wt[:,[g0]]*((v-h_)@R1.T+H)+wt[:,[g0+1]]*((v-k_)@R2.T+K)+wt[:,[g0+2]]*((v-a_)@Rf.T+ped)
        bt=tri[(tri<NV).all(1)];bm=trimesh.Trimesh(X,bt,process=False);N=smooth_normals(X,bt);vs=np.unique(kt.reshape(-1));vs=np.unique(used)
        RI=trimesh.ray.ray_pyembree.RayMeshIntersector(bm);d0=np.repeat(U[None],len(vs),0);cs=(d0*N[vs][:,None]).sum(2);d0=np.where(cs[...,None]<0,-d0,d0);cs=np.abs(cs);o0=X[vs][:,None]+N[vs][:,None]*.004
        hit=RI.intersects_location if 0 else None;loc=RI.intersects_first(np.broadcast_to(o0,d0.shape).reshape(-1,3),d0.reshape(-1,3)).reshape(len(vs),-1)
        ao[vs]+=((loc<0)*cs).sum(1)/cs.sum(1)/4
    print('ao',ao[used].min(),ao[used].mean())
    q=lambda p:np.clip(np.round(p*16000),-32767,32767).astype('<i2')
    c8=lambda x:np.round(x*127).astype('i1')
    out[sex]=dict(ao=np.round(ao[used]*255).astype('u1'),pu=q(up[used]),pr=q(v[used]),nu=c8(nU[used]),nr=c8(nR[used]))
    if sex=='male':sh=dict(ix=kt.astype('<u2'),uv=np.round(np.clip(atlas(uvi),0,1)*65535).astype('<u2'),wi=o4[used].astype('u1'),wt=np.round(w4[used]*255).astype('u1'),lb=np.stack([np.round((arm[used]+1)/4*255),np.round((leg[used]+1)/3.5*255)],1).astype('u1'),lf=np.stack([arm[used],leg[used]],1).astype('<f4'))
    m={k:[round(float(x),4) for x in p] for k,p in dict(psh=P['upperarm01.L'],pel=P['lowerarm01.L'],pwr=P['wrist.L'],pmid=P['spine04'],pchest=P['spine02'],hip=hipL,knee=kneeL,ank=ankL,phip=P['upperleg01.L'],neck=hd['neck01'],pneck=P['neck01'],head=hd['head'],phead=P['head'],spine1=hd['spine01'],waist=hd['spine04'],mouth=hd['oris01'],eye=hd['eye.L'],wrist=P['wrist.L'],shoulder=hd['upperarm01.L'],top=v[:NV][v[:NV][:,1].argmax()]).items()}
    m['rhead']=[round(float(x),5) for x in G['head'].flatten()];out[sex]['meta']=m
    def fit(f):
        import struct
        b=gzip.decompress(open(PA+'proxies/'+f+'.pack','rb').read());n=struct.unpack('<I',b[4:8])[0];J_=json.loads(b[8:8+n]);o0=8+n
        g_={x['name']:np.frombuffer(b,dict(Uint32Array='<u4',Float32Array='<f4',Uint8Array='u1')[x['type']],x['length'],o0+x['offset']) for x in J_['arrays']}
        sc=np.array([abs(v[p_,k]-v[q_,k])/d for k,(p_,q_,d) in enumerate(J_['meta']['scale'])]);rf=g_['refs'].reshape(-1,3);P_=(v[rf]*g_['weights'].reshape(-1,3)[...,None]).sum(1)+g_['offsets'].reshape(-1,3)*sc
        fv=g_['faceVerts'].reshape(-1,4) if (g_['faceSizes']==4).all() else None
        ti=[];p_=0
        for z in g_['faceSizes']:
            q_=list(zip(g_['faceVerts'][p_:p_+4],g_['faceUVs'][p_:p_+4]))[:z];p_+=4 if len(g_['faceVerts'])==4*len(g_['faceSizes']) else z
            ti+=[q_[0],q_[1],q_[2]]+([q_[0],q_[2],q_[3]] if z==4 and q_[2]!=q_[3] else [])
        key={};ix_=[key.setdefault(t,len(key)) for t in ti];kk=list(key);return P_[[k[0] for k in kk]]-hd['head'],g_['uvs'].reshape(-1,2)[[k[1] for k in kk]],np.array(ix_)
    for hn,f in HAIRS:
        P_,U_,I_=fit(f);
        if hn=='swept':
            # loose tufts standing off the crown read as specks: leave them out (same ones for both bodies)
            if 'SW_' not in globals():
                from scipy.sparse.csgraph import connected_components as cc
                T_=I_.reshape(-1,3);_,wl=np.unique(np.round(P_,5),axis=0,return_inverse=True);wl=wl.ravel();g_=sp.coo_matrix((np.ones(len(T_)*2),(np.r_[wl[T_[:,0]],wl[T_[:,1]]],np.r_[wl[T_[:,1]],wl[T_[:,2]]])),shape=(wl.max()+1,)*2);_,lb_=cc(g_,directed=False);lb_=lb_[wl];big=np.bincount(lb_).argmax()
                SW_=(lb_[T_[:,0]]==big)|np.array([P_[lb_==lb_[t[0]]][:,2].mean()>.055 and P_[lb_==lb_[t[0]]][:,1].mean()<.15 for t in T_]);print('hair kept',SW_.sum(),'of',len(SW_))
            I_=I_.reshape(-1,3)[SW_].ravel()
        print(sex,hn,len(P_),len(I_)//3,P_.min(0).round(3),P_.max(0).round(3));HA.setdefault(hn,dict(uv=np.round(np.clip(U_,0,1)*65535).astype('<u2'),ix=I_.astype('<u2')))[sex]=np.round(P_*50000).clip(-32767,32767).astype('<i2')
    P_,_,_=fit('eyes_high-poly');P_=P_+hd['head'];L_=P_[P_[:,0]>0];ec=(L_.min(0)+L_.max(0))/2;m['ball']=[round(float(x),4) for x in ec]+[dict(male=.0128,female=.0126)[sex]];print('ball',m['ball'],'eye',m['eye'])
    # posed head box, for fitting the helmet
    hh=[int(i) for i,w in W['head'] if w>.6 and int(i)<NV];print('headbox',up[hh].min(0).round(3),up[hh].max(0).round(3),'verts',len(used),'tris',len(kt))
blob=b'';idx={}
HA_=HA
def putb(k,a):
    global blob
    while len(blob)%4:blob+=b'\0'
    idx[k]=[len(blob),a.size,a.dtype.str];blob+=a.tobytes()
for k in('ix','uv','wi','wt','lf'):putb(k,sh[k])
for s in('male','female'):
    for k in('pu','pr','nu','nr','ao'):putb(s+k,out[s][k])
for hn,h in HA.items():
    for k in h:putb('h_'+hn+'_'+k,h[k])
from PIL import Image
import io
def tex(f,sz):
    im=Image.open(PA+'textures/'+f+'.png').convert('RGBA')
    if f.startswith('hair'):
        a=np.array(im)
        # the maker's web address sits in a corner of some sheets
        h_,w_=a.shape[:2]
        for y0,y1,x0,x1 in WIPE.get(f,[]):a[int(y0*h_):int(y1*h_),int(x0*w_):int(x1*w_),3]=0
        im=Image.fromarray(a)
    if f.startswith('hair'):
        # carry the strands' own shade out under the soft edges so they don't darken
        a=np.array(im).astype(np.float32);al=a[...,3:]/255;c=a[...,:3]*al;w=al.copy();import cv2
        for k in(4,16,64):
            c2=cv2.GaussianBlur(c,(0,0),k);w2=cv2.GaussianBlur(w[...,0],(0,0),k)[...,None];c=c+c2*(w<.5)*.999/np.maximum(w2,1e-4)*(1-np.minimum(w,1));w=np.minimum(1,np.where(w2>1e-3,1,w))
        a[...,:3]=np.clip(c/np.maximum(w,1e-3),0,255);im=Image.fromarray(a.astype('u1'))
    im=im.resize((sz,sz) if isinstance(sz,int) else sz,3);o=io.BytesIO();im.save(o,'WEBP',quality=78,method=6,exact=True);print(f,len(o.getvalue())//1024,'KB');return base64.b64encode(o.getvalue()).decode()
HT={hn:tex(TEXN.get(f,f),SZ_.get(hn,1024)) for hn,f in HAIRS}
g=gzip.compress(blob,9);json.dump(dict(t=HT,i=idx,m={s:out[s]['meta'] for s in('male','female')},d=base64.b64encode(g).decode()),open('art-sources/a/body3.json','w'));print(len(blob)//1024,len(g)//1024,'KB')
