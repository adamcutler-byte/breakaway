/* ---------- shared tiling noise ---------- */
const pnoise=(x,y,p,s)=>{const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,m=a=>((a%p)+p)%p,h=(a,b)=>hash(m(a)+s*57,m(b)+s*131),u=f*f*(3-2*f),v=g*g*(3-2*g);return lerp(lerp(h(i,j),h(i+1,j),u),lerp(h(i,j+1),h(i+1,j+1),u),v)};
const NZ=(()=>{const n=256,d=new Uint8Array(n*n*4);for(let j=0;j<n;j++)for(let i=0;i<n;i++){const o=(j*n+i)*4;for(let c=0;c<3;c++){let s=0,a=.5,p=8;for(let k=0;k<5;k++){s+=a*pnoise(i/n*p,j/n*p,p,c*7+k);a*=.5;p*=2}d[o+c]=clamp(s/.97,0,1)*255}d[o+3]=hash(i+9,j+77)*255}const t=new THREE.DataTexture(d,n,n,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;keep.add(t);return t})();
/* billowy 3D noise for clouds */
const N3=(()=>{const n=48,d=new Uint8Array(n*n*n*2),pts=[4,8,14].map((c,s)=>{const a=new Float32Array(c*c*c*3);for(let i=0;i<c*c*c;i++)for(let k=0;k<3;k++)a[i*3+k]=hash(i*3+k,s*97+5);return a}),cs=[4,8,14];
 const wor=(x,y,z,q)=>{const c=cs[q],a=pts[q],X=x*c,Y=y*c,Z=z*c,i=X|0,j=Y|0,k=Z|0;let m=9;for(let w=-1;w<2;w++)for(let v=-1;v<2;v++)for(let u=-1;u<2;u++){const I=i+u,J=j+v,K=k+w,o=(((I+c)%c)+c*(((J+c)%c)+c*((K+c)%c)))*3,dx=I+a[o]-X,dy=J+a[o+1]-Y,dz=K+a[o+2]-Z,D=dx*dx+dy*dy+dz*dz;if(D<m)m=D}return 1-Math.min(1,Math.sqrt(m))};
 for(let k=0;k<n;k++)for(let j=0;j<n;j++)for(let i=0;i<n;i++){const x=i/n,y=j/n,z=k/n,a=wor(x,y,z,0),b=wor(x,y,z,1),c=wor(x,y,z,2),o=(i+n*(j+n*k))*2;d[o]=(a*.6+b*.28+c*.12)*255;d[o+1]=(b*.55+c*.45)*255}
 const t=new THREE.Data3DTexture(d,n,n,n);t.format=THREE.RGFormat;t.minFilter=t.magFilter=THREE.LinearFilter;t.wrapS=t.wrapT=t.wrapR=THREE.RepeatWrapping;t.unpackAlignment=1;t.needsUpdate=true;keep.add(t);return t})();
/* clouds are marched through properly, but only a strip at a time, into a picture of the sky dome */
const CL=(()=>{const mk=()=>{const r=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,depthBuffer:false});r.texture.wrapS=THREE.RepeatWrapping;return r},A=mk(),B=mk(),mat=new THREE.ShaderMaterial({glslVersion:null,depthTest:false,depthWrite:false,uniforms:{n3:{value:N3},nz:{value:NZ},sd:{value:V(0,1,0)},cl:{value:.5},of:{value:new THREE.Vector2()},sx:{value:40}},vertexShader:FSV,
 fragmentShader:`precision highp sampler3D;varying vec2 vUv;uniform sampler3D n3;uniform sampler2D nz;uniform vec3 sd;uniform float cl,sx;uniform vec2 of;
 const float R0=70.,H0=1.,H1=2.25;
 float den(vec2 p,float h,bool fine){float cv=texture2D(nz,p*.040+.13).r*.66+texture2D(nz,p*.011+.4).g*.48;float th=mix(.735,.24,pow(cl,1.75));float c=smoothstep(th-.05,th+.30,cv);if(c<=0.)return 0.;
  float top=mix(.30,1.,smoothstep(.0,.9,c));float g=smoothstep(0.,.10,h)*smoothstep(top,top*.45,h);float b=texture(n3,vec3(p*.23,h*.42)).r;float d=b*g*1.55-(1.-c*.86)*.98;if(d<=0.)return 0.;
  if(fine){float e=texture(n3,vec3(p*.95,h*1.25+.3)).g;d-=(1.-e)*.34*(1.-min(1.,d*1.6));}return clamp(d*3.2,0.,1.);}
 void main(){float y=vUv.y*vUv.y,a=vUv.x*6.28318;vec3 v=vec3(cos(a)*sqrt(1.-y*y),y,sin(a)*sqrt(1.-y*y));float b=R0*y;
  float jit=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))),T=1.,L=0.,A=0.,t0=sqrt(b*b+2.*R0*H0)-b;
  for(float i=0.;i<48.;i++){if(i>=sx||T<.02)break;float h=(i+jit)/sx,hh=mix(H0,H1,h),t=sqrt(b*b+2.*R0*hh)-b,dt=min((sqrt(b*b+2.*R0*(hh+(H1-H0)/sx))-b-t),.22);vec2 p=v.xz*t+of;float d=den(p,h,true);
   if(d>.001){float o=0.;for(float j=1.;j<6.;j++){float s=.035*j*j;o+=den(p+sd.xz*s*1.1,h+max(sd.y,.22)*s/(H1-H0),j<3.)*.07*j;}
    float li=max(exp(-o*7.),.42*exp(-o*1.7));li*=mix(1.,1.-exp(-d*5.),.35);float al=1.-exp(-d*dt*19.);L+=T*al*li;A+=T*al*(.52+.55*h);T*=1.-al;}}
  vec2 q=v.xz/(y+.22);float ci=smoothstep(.50,.92,texture2D(nz,q*vec2(.035,.11)+of*.01+texture2D(nz,q*.05).g*.12).r*.8+texture2D(nz,q*vec2(.12,.35)).b*.28);
  gl_FragColor=vec4(L,A,ci,1.-T);}`}),q=new FullScreenQuad(mat);
 const o={A,B,cl:0,x:{value:0},tA:{value:A.texture},tB:{value:B.texture},row:-1,w:0,h:0,
  fit(){const[w,h]=[[1024,288],[1536,448],[2048,640]][tier];if(w!==o.w){o.w=w;o.h=h;o.A.setSize(w,h);o.B.setSize(w,h);mat.uniforms.sx.value=[24,34,46][tier]}},
  strip(rt,y0,y1){const v=rt.scissor.clone(),pr=R.getRenderTarget(),tm=R.toneMapping,ac=R.autoClear;rt.scissorTest=true;rt.scissor.set(0,y0,o.w,y1-y0);R.toneMapping=THREE.NoToneMapping;R.autoClear=false;R.setRenderTarget(rt);q.render(R);R.setRenderTarget(pr);R.toneMapping=tm;R.autoClear=ac;rt.scissorTest=false},
  start(c,cl){o.fit();mat.uniforms.sd.value.set(...c.sun).normalize();mat.uniforms.cl.value=cl;mat.uniforms.of.value.set(c.name.length*13.7,c.name.charCodeAt(0)*3.1);o.strip(o.A,0,o.h);o.tA.value=o.A.texture;o.tB.value=o.B.texture;o.x.value=0;o.row=-1;o.wait=2;o.cl=cl},
  /* repaint slowly with today's wind and cloud cover, then melt into the new picture */
  step(t,dt,cl,wind){if(o.row<0){if(o.x.value>0){o.x.value=Math.min(1,o.x.value+dt/5);if(o.x.value===1){const s=o.tA.value;o.tA.value=o.tB.value;o.tB.value=s;[o.A,o.B]=[o.B,o.A];o.x.value=0;o.wait=t+3}}else if(t>o.wait){o.row=0;o.cl=mat.uniforms.cl.value=cl;mat.uniforms.of.value.x-=(wind.x||.4)*.035;mat.uniforms.of.value.y-=(wind.z||.2)*.035}return}
   const n=[6,8,16][tier];o.strip(o.B,o.row,Math.min(o.h,o.row+n));o.row+=n;if(o.row>=o.h){o.row=-1;o.x.value=1e-4}}};return o})();
const skyMat=c=>new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{t:{value:0},top:{value:C(c.top)},mid:{value:C(c.mid)},hor:{value:C(c.hor)},sd:{value:V(...c.sun).normalize()},sc:{value:C(c.sunC)},cl:{value:c.cloud},st:{value:c.stars||0},gl:{value:0},fl:{value:0},du:{value:0},cA:CL.tA,cB:CL.tB,cX:CL.x},
 vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}',
 fragmentShader:`varying vec3 d;uniform float t,cl,st,gl,fl,du,cX;uniform vec3 top,mid,hor,sd,sc;uniform sampler2D cA,cB;${NOISE}
 void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,mid,1.-exp(-y*7.5));c=mix(c,top,smoothstep(.10,.78,y));
 float s=max(dot(v,sd),0.),day=(1.-st)*(1.-gl);vec3 warm=sc*vec3(1.,.93,.82);c+=sc*(1.-gl)*pow(s,2600.)*(st>0.?2.:46.)+warm*day*(pow(s,260.)*1.3+pow(s,28.)*.34+pow(s,6.)*.15*exp(-y*2.2));
 vec2 u=vec2(atan(v.z,v.x)/6.28318,sqrt(y));u.y=max(u.y,.012);vec4 k=mix(texture2D(cA,u),texture2D(cB,u),cX);
 float hz=exp(-y*8.5);vec3 sunC=sc*mix(1.,.30,gl),amb=mix(mix(top,mid,.7),vec3(dot(mid,vec3(.33))),.30+.5*gl)*mix(1.,.62,gl);
 c=mix(c,mix(vec3(1.),warm,.4)*1.04,k.b*.42*day*smoothstep(.06,.4,y)*(1.-k.a));
 if(st>0.){vec2 g=v.xz/(y+.4)*150.;float r=h2(floor(g));c+=step(.988,r)*(.3+.9*fract(r*517.))*smoothstep(.36,0.,length(fract(g)-.5))*smoothstep(.1,.5,y)*(1.-k.a);}
 vec3 cc=sunC*k.r*(1.18+1.5*pow(s,7.)*(1.-k.a*.75))*(1.-.35*gl)+amb*k.g*.86;if(st>0.)cc=mix(mid,hor,.6)*(k.g*.75+k.r*.28);
 cc=mix(cc,mix(c,hor,.5)*k.a,clamp(hz*.92,0.,1.));c=c*(1.-k.a*(1.-hz*.35))+cc*(1.-hz*.35);
 float ov=1.-st;c=mix(c,vec3(dot(c,vec3(.33)))*vec3(.74,.81,.90)*mix(1.,.78,ov),gl*.72);c=mix(c,vec3(.80,.52,.32)*(.55+.45*y),du*.85);c+=fl*vec3(.75,.85,1.1)*(.35+.9*smoothstep(.2,.9,k.a));gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
