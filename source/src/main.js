
import * as THREE from 'three';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {Pass,FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {Water} from 'three/addons/objects/Water.js';
import * as EZ from '@dgreenheck/ez-tree';

/* ---------- helpers ---------- */
const $=id=>document.getElementById(id), V=(x,y,z)=>new THREE.Vector3(x,y,z), C=c=>new THREE.Color(c);
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)), lerp=(a,b,t)=>a+(b-a)*t, smooth=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
const num=(x,d=0)=>Number.isFinite(+x)?+x:d;
const hash=(x,y)=>{let h=Math.imul(x,374761393)+Math.imul(y,668265263)|0;h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296};
const noise=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),u=smooth(0,1,x-i),v=smooth(0,1,y-j);return lerp(lerp(hash(i,j),hash(i+1,j),u),lerp(hash(i,j+1),hash(i+1,j+1),u),v)};
const fbm=(x,y,o=4)=>{let s=0,a=.5;for(;o--;a/=2,x=x*2.03+7,y=y*2.03+3)s+=a*noise(x,y);return s};
let seed=1;const rnd=()=>{seed=seed*16807%2147483647;return seed/2147483647};
const fmt=t=>{t=Math.max(0,t);return Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')};
const store={get(k,d){try{return JSON.parse(localStorage.getItem('breakaway-'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('breakaway-'+k,JSON.stringify(v))}catch{}}};
@@CAT@@
const cfg=Object.assign({name:'Rider '+(100+Math.floor(Math.random()*900)),kg:75,ftp:200,base:88,col:0,feel:50,steer:true,sprint:true,sound:true,music:60,fx:80,q:'auto'},store.get('cfg',{}));
/* ---------- always landscape: if the app or phone keeps the screen upright, turn the whole game a quarter turn ---------- */
let ROT=false;const VW=()=>ROT?innerHeight:innerWidth,VH=()=>ROT?innerWidth:innerHeight,WIDE=()=>VW()>760||VW()>VH(),TOUCH=matchMedia('(pointer:coarse)').matches,CSS0=[...document.querySelectorAll('style')].map(e=>[e,e.textContent]);
const upright=()=>{const o=screen.orientation?.type;return o?o.startsWith('portrait'):window.orientation!=null?window.orientation%180===0:screen.height>=screen.width};
function orient(){const on=TOUCH&&store.get('wide',true)&&innerHeight>innerWidth*1.05&&upright(),b=document.body.style;if(on!==ROT){ROT=on;document.documentElement.classList.toggle('rot',on);for(const[e,t]of CSS0)e.textContent=on?t.replace(/@media[^{]*/g,m=>m.replace(/width|height|portrait|landscape/g,x=>({width:'height',height:'width',portrait:'landscape',landscape:'portrait'})[x])).replace(/([\d.])vw/g,'$1vh'):t}
 if(on){b.width=innerHeight+'px';b.height=innerWidth+'px';b.transform=`translateX(${innerWidth}px) rotate(90deg)`}else b.width=b.height=b.transform=''}
orient();addEventListener('resize',orient);screen.orientation?.addEventListener?.('change',()=>dispatchEvent(new Event('resize')));
const inClaude=!!window.claude?.use, phone=matchMedia('(pointer:coarse)').matches&&Math.min(screen.width,screen.height)<700;

/* ---------- courses: control points are [x, z, height] in metres ---------- */
@@COURSES@@
@@PACKS@@
@@GFX1@@
/* ---------- power-ups ---------- */
const ITEMS={
 wind:{n:'Tailwind',d:'Cuts drag for 14 s',c:'#35c9ff',t:14,p:'M3 8h11a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 16h8a2.5 2.5 0 1 1-2.5 2.5'},
 feather:{n:'Feather',d:'25% lighter for 18 s. Best uphill',c:'#ffffff',t:18,p:'M20 4C12 4 6 9 6 16l-2 4M6 16h6c5 0 8-5 8-12M9 13l6-5'},
 surge:{n:'Surge',d:'+30% power for 10 s',c:'#ffd23f',t:10,p:'M13 2L5 14h6l-1 8 9-13h-6z'},
 sling:{n:'Slingshot',d:'Double draft for 20 s',c:'#53e08a',t:20,p:'M4 6l6 6-6 6M12 6l6 6-6 6'},
 gust:{n:'Headwind',d:'Hits the rider ahead for 8 s',c:'#ff5a3c',t:8,p:'M21 8H9M21 12H4M21 16H9M8 8l-4 4 4 4'},
 shield:{n:'Shield',d:'Blocks a headwind for 40 s',c:'#a98bff',t:40,p:'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z'}};
const KEYS=Object.keys(ITEMS),svgIcon=(k)=>`<svg viewBox="0 0 24 24" fill="none" stroke="${ITEMS[k].c}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${ITEMS[k].p}"/></svg>`;
const iconTex={};for(const k of KEYS){iconTex[k]=canvasTex(128,128,g=>{g.fillStyle='rgba(16,20,32,.86)';g.beginPath();g.arc(64,64,58,0,7);g.fill();g.strokeStyle=ITEMS[k].c;g.lineWidth=7;g.stroke();g.translate(28,28);g.scale(3,3);g.lineWidth=2.2;g.lineCap=g.lineJoin='round';g.stroke(new Path2D(ITEMS[k].p))});keep.add(iconTex[k])}
const EDGE=3.95,SLOT=[-3.6,-1.8,0,1.8,3.6],GRID=[0,-1.5,1.5,-3,3];
const coinG=(a=32,b=10,c=36)=>{const g=merge([part(new THREE.CylinderGeometry(.2,.2,.04,a),'#fff',0,0,0,Math.PI/2),part(new THREE.TorusGeometry(.215,.035,b,c),'#fff'),part(box(.07,.2,.065),'#fff',.02,.03,0,0,0,-.5),part(box(.07,.2,.065),'#fff',-.02,-.05,0,0,0,-.5)]);g.deleteAttribute('color');return g};
function buildPickups(w,G){const{tr}=w,win=w.c.win,n=Math.max(4,Math.round(tr.L/420)),gap=win?420:tr.L/n;w.gates=[];w.sparks=[];
 const ring=new THREE.TorusGeometry(.78,.05,12,48);
 const i0=win?Math.max(0,Math.ceil(tr.b0/gap)):0,i1=win?Math.floor((tr.b0+tr.L)/gap)-1:n;for(let i_=i0;i_<i1;i_++){const i=win?i_-tr.b0/gap:i_;if(win)seed=(i_*48271+77)%2147483646+1;const s=(i+.55)*gap,ks=[...KEYS].sort(()=>rnd()-.5).slice(0,5);if(tr.at(s).g>.035&&!ks.includes('feather'))ks[2]='feather';
  const g={s,ks:[...new Set(ks)].concat(KEYS).filter((k,i,a)=>a.indexOf(k)===i).slice(0,5),o:[]};g.ks.forEach((k,j)=>{const a=tr.at(s,SLOT[j]),o=new THREE.Group(),sp=new THREE.Sprite(new THREE.SpriteMaterial({map:iconTex[k]}));sp.scale.setScalar(1.12);const r=new THREE.Mesh(ring,new THREE.MeshBasicMaterial({color:C(ITEMS[k].c).multiplyScalar(1.5)}));o.add(sp,r);o.position.copy(a.p);o.position.y+=1.5;G.add(o);g.o.push(o)});w.gates.push(g);
  for(const f of [.05,.3,.78]){const m=(rnd()-.5)*3.2,am=(rnd()<.5?-1:1)*(.9+rnd()*1.4),p0=rnd()*6;for(let j=0;j<10;j++)w.sparks.push({s:(i+f)*gap+j*5,l:clamp(m+am*Math.sin(p0+j*.42),-3.5,3.5),got:-1})}}
 w.sm=new THREE.InstancedMesh(coinG(),new THREE.MeshStandardMaterial({color:'#ffc02e',emissive:'#ff9a00',emissiveIntensity:.55,metalness:1,roughness:.22}),w.sparks.length);w.sm2=new THREE.InstancedMesh(coinG(20,6,20),w.sm.material,w.sparks.length);w.sm3=new THREE.InstancedMesh(part(new THREE.CylinderGeometry(.248,.248,.06,12),'#fff',0,0,0,Math.PI/2),w.sm.material,w.sparks.length);for(const m of[w.sm,w.sm2,w.sm3]){m.frustumCulled=false;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);G.add(m)}
 const o=new THREE.Object3D();w.anim.push(t=>{w.gates.forEach(g=>g.o.forEach((x,i)=>{x.children[1].rotation.y=t*2+i;x.position.y+=Math.sin(t*2+i)*.002;const hit=g.hit&&T()-g.hit<4;x.visible=!!race&&!hit&&x.position.distanceTo(cam.position)>6.2}));const Q=seeCam(),px=gl.height/2/Math.tan(cam.fov*Math.PI/360)*.25,c=[0,0,0],ms=[w.sm,w.sm2,w.sm3];w.sparks.forEach((k,i)=>{if(k.t&&T()-k.t<6)return;const a=k.at??=tr.at(k.x??k.s,k.l).p,d=Math.hypot(a.x-Q.x,a.y-Q.y,a.z-Q.z);if(d>6&&!inSee(Q,a.x,a.y+1,a.z,1)||d>px/.4)return;o.position.copy(a);o.position.y+=.95+Math.sin(t*3+i)*.1;o.rotation.y=t*3+i*.4;o.updateMatrix();const n=d<px/16?0:d<px/4.5?1:2;ms[n].setMatrixAt(c[n]++,o.matrix)});ms.forEach((m,n)=>{m.count=c[n];m.visible=c[n]>0;m.instanceMatrix.clearUpdateRanges();m.instanceMatrix.addUpdateRange(0,c[n]*16);m.instanceMatrix.needsUpdate=true})})}

@@GFX2@@
@@LIFE@@
@@HIGH@@
@@WX@@

/* boost particles */
const PN=160,pGeo=new THREE.BufferGeometry(),pp=new Float32Array(PN*3).fill(-999),pv=[...Array(PN)].map(()=>[0,0,0,0]);pGeo.setAttribute('position',new THREE.BufferAttribute(pp,3));const pMat=new THREE.PointsMaterial({size:.16,map:glow,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}),pts=new THREE.Points(pGeo,pMat);pts.frustumCulled=false;scene.add(pts);let pi=0;
function puff(p,t,col,n=1,sp=2){pMat.color.set(col).multiplyScalar(1.6);while(n--){pi=(pi+1)%PN;pp.set([p.x+(Math.random()-.5)*.7,p.y+Math.random()*1.4,p.z+(Math.random()-.5)*.7],pi*3);pv[pi]=[-t.x*sp+(Math.random()-.5)*2,Math.random()*1.6,-t.z*sp+(Math.random()-.5)*2,.9]}}

@@AUD@@
/* ---------- bike and heart rate over Bluetooth ---------- */
const TACX='6e40fec1-b5a3-f393-e0a9-e50e24dcca9e',TACX_N='6e40fec2-b5a3-f393-e0a9-e50e24dcca9e',TACX_W='6e40fec3-b5a3-f393-e0a9-e50e24dcca9e';
const bike={on:false,w:0,cad:0,hr:0,hrAt:0,last:0,cadAt:0,mode:'',dev:null,ctl:null,cr:null,q:Promise.resolve(),sent:null};
const btOK=()=>{try{return!!navigator.bluetooth&&(!inClaude||!!document.featurePolicy?.allowsFeature?.('bluetooth'))}catch{return false}};
const gotW=w=>{bike.w=clamp(w,0,2500);bike.last=performance.now()},gotC=c=>{bike.cad=clamp(c,0,220);bike.cadAt=performance.now()},gotH=h=>{if(h>30){bike.hr=h;bike.hrAt=performance.now()}};
/* FTMS Indoor Bike Data: optional fields follow in flag order */
function parseFTMS(d){const f=d.getUint16(0,true);let o=2;const r={};if(!(f&1)){r.speed=d.getUint16(o,true)/100;o+=2}if(f&2)o+=2;if(f&4){r.cad=d.getUint16(o,true)/2;o+=2}if(f&8)o+=2;if(f&16)o+=3;if(f&32)o+=2;if(f&64){r.w=d.getInt16(o,true);o+=2}if(f&128)o+=2;if(f&256)o+=5;if(f&512){r.hr=d.getUint8(o);o+=1}return r}
function parseCPS(d,prev){const f=d.getUint16(0,true),r={w:d.getInt16(2,true),cr:prev};let o=4;if(f&1)o+=1;if(f&4)o+=2;if(f&16)o+=6;if(f&32){const n=d.getUint16(o,true),t=d.getUint16(o+2,true);if(prev){const dn=(n-prev[0])&65535,dt=(t-prev[1])&65535;if(dt&&dn<20)r.cad=dn*61440/dt}r.cr=[n,t]}return r}
function parseTacx(d){if(d.byteLength<13||d.getUint8(0)!==0xA4)return{};const pg=d.getUint8(4)&127;if(pg===25){const c=d.getUint8(6);return{cad:c===255?undefined:c,w:d.getUint8(9)|(d.getUint8(10)&15)<<8}}if(pg===16){const h=d.getUint8(10);return h&&h!==255?{hr:h}:{}}return{}}
const feed=r=>{if(r.w!==undefined)gotW(r.w);if(r.cad!==undefined)gotC(r.cad);if(r.hr)gotH(r.hr)};
const wr=(ch,bytes)=>bike.q=bike.q.then(()=>lim(ch.writeValueWithResponse?ch.writeValueWithResponse(new Uint8Array(bytes)):ch.writeValue(new Uint8Array(bytes)),4000,'write')).catch(e=>console.warn('bike write',e));
const s16=n=>{n=Math.round(n)&65535;return[n&255,n>>8]};
function simBytes(g,mode,k=1){if(mode==='ftms')return[0x11,0,0,...s16(g*100),Math.round(40*k),51];const b=[0xA4,9,0x4F,5,0x33,255,255,255,255,...s16((g+200)*100),Math.min(254,Math.round(80*k))];return[...b,b.reduce((a,x)=>a^x,0)]}
function sendGrade(g,k=1){if(!bike.on||!bike.ctl)return;g=clamp(g,-10,20);if(bike.sent!==null&&Math.abs(g-bike.sent)<.1&&bike.sentK===k)return;bike.sent=g;bike.sentK=k;wr(bike.ctl,simBytes(g,bike.mode,k))}
/* Bluefy only understands services written as full lowercase text, and rejects with bare numbers or strings */
const U=u=>{u=typeof u==='number'?u.toString(16).padStart(4,'0'):String(u).toLowerCase();return u.length===4?`0000${u}-0000-1000-8000-00805f9b34fb`:u};
const why=e=>{if(e&&typeof e==='object'){const t=[e.name,e.message||e.code||e.error].filter(Boolean).join(': ');if(t)return t;try{return JSON.stringify(e)}catch{}}return String(e)};
const lim=(p,ms,what)=>{let t;return Promise.race([p,new Promise((_,n)=>t=setTimeout(()=>n(Error('no answer: '+what)),ms))]).finally(()=>clearTimeout(t))};
const nap=ms=>new Promise(r=>setTimeout(r,ms));
async function link(dev){let err;for(let i=0;i<3;i++){try{return await lim(dev.gatt.connect(),12000,'connect')}catch(e){err=e;console.warn('connect',e);await nap(700)}}throw err}
async function finder(s){let all;return async u=>{u=U(u);try{const x=await lim(s.getPrimaryService(u),8000,'service');if(x)return x}catch(e){console.warn('service',u,e)}
 try{all??=await lim(s.getPrimaryServices(),8000,'services');return all.find(x=>U(x.uuid)===u)||null}catch{return null}}}
/* a rejection that comes back at once is the browser refusing the request, not the rider pressing Cancel: ask again more simply */
async function askBT(list){let err;for(const o of list){const t=performance.now();try{return await navigator.bluetooth.requestDevice(o)}catch(e){err=e;console.warn('choose',e);if(e?.name==='NotFoundError'||performance.now()-t>1200)throw e}}throw err}
async function sub(svc,ch,fn){const c=await lim(svc.getCharacteristic(U(ch)),8000,'reading');c.addEventListener('characteristicvaluechanged',e=>{try{fn(e.target.value)}catch(x){console.warn(x)}});await lim(c.startNotifications(),8000,'live data');return c}
async function openBike(){bike.step='connecting';const s=await link(bike.dev);bike.step='finding its services';const svc=await finder(s);bike.ctl=null;bike.mode='';bike.sent=null;bike.cr=null;bike.q=Promise.resolve();
 let mainAt=-1e9,data=false;const main=r=>{if(r.w!==undefined)mainAt=performance.now();feed(r)};
 const ft=await svc(0x1826);
 if(ft){bike.step='reading fitness data';try{await sub(ft,0x2AD2,d=>main(parseFTMS(d)));data=true}catch(e){console.warn(e)}try{const c=await sub(ft,0x2AD9,()=>{});await wr(c,[0]);await wr(c,[7]);bike.ctl=c;bike.mode='ftms'}catch(e){console.warn(e)}}
 const tx=bike.ctl&&data?null:await svc(TACX);
 if(tx){bike.step='reading Tacx data';try{await sub(tx,TACX_N,d=>main(parseTacx(d)));data=true;if(!bike.ctl){bike.ctl=await lim(tx.getCharacteristic(TACX_W),8000,'control');bike.mode='tacx'}}catch(e){console.warn(e)}}
 const cp=await svc(0x1818);if(cp){bike.step='reading power';try{await sub(cp,0x2A63,d=>{const r=parseCPS(d,bike.cr);bike.cr=r.cr;const now=performance.now(),quiet=now-mainAt>2500;if(quiet)gotW(r.w);if(r.cad!==undefined&&(quiet||now-bike.cadAt>2500||bike.cad===0))gotC(r.cad)})}catch(e){if(!data)throw e}}
 if(!data&&!cp)throw Error('no-power');bike.on=true;ui()}
async function pairBike(){if(!btOK())return info('Your bike needs a different browser',inClaude?'Bluetooth is blocked for pages inside Claude. Open the Breakaway file from the chat in Chrome or Edge on your computer, then press Connect bike there. Here you can ride with the on-screen controls or the arrow keys.':/iPad|iPhone/.test(navigator.userAgent)||navigator.maxTouchPoints>1&&/Mac/.test(navigator.platform)?'Safari needs a helper for Bluetooth. Either add the free beacio extension from the App Store and allow it for this page, or open this page in the free Bluefy browser. Then press Connect bike again.':'This browser has no Bluetooth access. Open this file in Chrome or Edge on a Mac, Windows PC or Android device.');
 if(bike.on){bike.leaving=true;bike.dev.gatt.disconnect();return}
 try{$('bikeTxt').textContent='Looking…';bike.leaving=false;bike.step='opening the list';
  const S=[0x1826,0x1818,TACX].map(U),by=S.map(u=>({services:[u]}));
  bike.dev=await askBT([{filters:[...by,{namePrefix:'Tacx'},{namePrefix:'TACX'},{namePrefix:'NEO'}],optionalServices:S},{filters:by,optionalServices:S},{acceptAllDevices:true,optionalServices:S}]);
  if(!bike.dev.brk){bike.dev.brk=true;bike.dev.addEventListener('gattserverdisconnected',async()=>{const was=bike.on;bike.on=false;bike.w=bike.cad=0;ui();if(bike.leaving||!was)return;for(let i=0;i<8&&!bike.on;i++){say('Bike dropped out. Reconnecting…',1800);await nap(2000);try{await openBike()}catch{}}})}
  $('bikeTxt').textContent='Connecting…';await openBike();
  if(!bike.ctl)info('Bike connected','Power is coming through, but this bike did not offer resistance control, so hills will not change the pedalling.')}
 catch(e){ui();try{if(!bike.on){bike.leaving=true;bike.dev?.gatt?.disconnect()}}catch{}if(e?.name!=='NotFoundError')info('Could not connect',e?.message==='no-power'?'That device does not send power data. Pick the bike itself from the list.':'Close Zwift, the Tacx app and any other app using the bike, since it may accept only one Bluetooth connection. Pedal to wake it, then try again. (Stopped while '+bike.step+'. '+why(e)+')')}}
let hrDev;async function pairHR(){if(!btOK())return pairBike();try{hrDev=await askBT([{filters:[{services:[U(0x180D)]}],optionalServices:[U(0x180D)]},{filters:[{services:[0x180D]}]}]);const s=await(await finder(await link(hrDev)))(0x180D);if(!s)throw Error('no heart-rate service');await sub(s,0x2A37,d=>gotH(d.getUint8(0)&1?d.getUint16(1,true):d.getUint8(1)));$('hrDot').classList.add('on');$('hrTxt').textContent='Heart rate on';hrDev.addEventListener('gattserverdisconnected',()=>{$('hrDot').classList.remove('on');$('hrTxt').textContent='Heart rate'})}catch(e){if(e?.name!=='NotFoundError')info('Could not connect','The heart-rate monitor did not answer. ('+why(e)+')')}}
function ui(){$('bikeDot').classList.toggle('on',bike.on);$('bikeTxt').textContent=bike.on?(bike.dev?.name||'Bike connected'):'Connect bike';$('pad').classList.toggle('bk',bike.on)}

/* ---------- multiplayer: everyone shares one small state object ---------- */
const net={kind:'',code:'',host:false,me:'',st:{},peers:()=>[],close(){},last:0};
const ALPH='abcdefghjkmnpqrstuvwxyz';const newCode=()=>[...crypto.getRandomValues(new Uint8Array(5))].map(x=>ALPH[x%23]).join('');
const nerr=t=>$('netErr').textContent=t;
let tries=0;async function openNet(host,code){leaveNet();const my=++tries;nerr('Connecting…');net.host=host;net.code=code;net.st={};
 try{if(inClaude){const room=await Promise.race([claude.use('room'),new Promise(r=>setTimeout(r,15000,null))]);if(!room)throw Error('Live races are not available in this view. Sign in to Claude, or use the downloaded file.');const r=await room.join('ba-'+code);if(my!==tries){r.leave().catch(()=>{});return}net.kind='room';net.peers=()=>r.peers().filter(p=>!p.sameTab&&p.presence?.st).map(p=>({id:p.peer,st:p.presence.st}));net.push=()=>{net.me=r.peers().find(p=>p.sameTab)?.peer||net.me;r.presence({st:net.st}).catch(()=>{})};net.close=()=>r.leave().catch(()=>{})}
 else await openPeer(host,code);
 }catch(e){if(my===tries){leaveNet();nerr(e.message||'Could not connect.')}return}
 if(my!==tries)return;
 nerr('');lastRace=null;$('netStart').hidden=true;$('netLobby').hidden=false;$('code').textContent=code.toUpperCase();$('netGo').hidden=!host;$('netInfo').textContent=host?'Share this code. You choose the course, laps and rivals.':'Waiting for the host to start.';shareState()}
async function openPeer(host,code){if(!window.Peer)await new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';s.onload=ok;s.onerror=()=>no(Error('Could not reach the network. Check your connection.'));document.head.append(s)});
 const base='breakaway-v1-',opt=window.PEER_OPT||{},all=new Map();net.kind='peer';
 await new Promise((ok,no)=>{const p=host?new Peer(base+code,opt):new Peer(opt),to=setTimeout(()=>no(Error('No answer. Check the code and try again.')),15000),done=()=>{clearTimeout(to);ok()};net.close=()=>p.destroy();
  p.on('error',e=>{if(e.type==='peer-unavailable')no(Error('No race with that code. Ask the host to check it.'));else if(e.type==='unavailable-id')no(Error('That code is taken. Host again for a new one.'));else no(Error('Could not connect ('+e.type+').'))});p.on('disconnected',()=>{if(!p.destroyed)p.reconnect()});
  const heard=new Map();let gone=false;net.peers=()=>{const n=performance.now();if(host){for(const k of all.keys())if(n-(heard.get(k)||n)>20000)all.delete(k)}else if(all.size&&n-heard.get('host')>20000){all.clear();if(!gone&&net.kind){gone=true;say('Lost touch with the host',3000)}}return[...all].map(([id,st])=>({id,st}))};
  if(host){const cs=new Map();net.me='host';p.on('open',done);p.on('connection',c=>{if(c.label==='route'){c.on('open',()=>{const q=COURSES[cur];if(q.rid)c.send({id:q.rid,name:q.name,spec:q.spec});setTimeout(()=>c.close(),30000)});return}if(cs.size>=15){c.on('open',()=>c.close());return}c.on('open',()=>cs.set(c.peer,c));c.on('data',d=>{if(d&&typeof d==='object'&&cs.has(c.peer)){all.set(c.peer,d);heard.set(c.peer,performance.now())}});const bye=()=>{cs.delete(c.peer);all.delete(c.peer)};c.on('close',bye);c.on('error',bye)});net.push=()=>{const o={host:net.st};for(const[k,v]of all)o[k]=v;cs.forEach(c=>c.open&&c.send(o))}}
  else p.on('open',id=>{net.me=id;net.route=()=>new Promise((ok,no)=>{const q=p.connect(base+code,{reliable:true,label:'route'}),to=setTimeout(()=>no(Error('route')),25000);q.on('data',d=>{clearTimeout(to);ok(d);q.close()});q.on('error',no)});const c=p.connect(base+code,{reliable:false});c.on('open',done);c.on('data',d=>{if(!d||typeof d!=='object')return;heard.set('host',performance.now());gone=false;all.clear();for(const k of Object.keys(d).slice(0,16))if(k!==id)all.set(k,d[k])});c.on('close',()=>{all.clear();if(net.kind){say('The host left the race',3000);nerr('The host left.')}});net.push=()=>c.open&&c.send(net.st)})})}
function leaveNet(){tries++;const c=net.close;net.close=()=>{};net.kind='';net.peers=()=>[];net.push=null;net.host=false;try{c()}catch{}$('netStart').hidden=false;$('netLobby').hidden=true;$('netGo').hidden=true;nerr('')}
let atk=null,lastRace=null;const seenAtk=new Map();
function shareState(){if(!net.push)return;const now=performance.now();if(now-net.last<100)return;net.last=now;const st={n:cfg.name,c:cfg.col,o:packFit(cfg.fit),y:levelOf(R_.xp).l,a:atk};
 if(net.host)Object.assign(st,{h:1,k:COURSES[cur].custom?0:cur,rid:COURSES[cur].rid||undefined,rn:COURSES[cur].rid?COURSES[cur].name:undefined,lp:+$('laps').value,r:race?.id||0,age:race?T()-race.t0:0,lv:+$('rivals').value,wx:race?race.wx:wxPick});
 if(race&&me)Object.assign(st,{r:race.id,s:+me.s.toFixed(1),v:+me.v.toFixed(2),w:Math.round(me.w),cd:Math.round(me.cad),l:+me.lane.toFixed(2),fx:topFx(me),f:me.fin||0});
 if(net.host&&race)st.b=bots.map(b=>[+b.s.toFixed(1),+b.v.toFixed(2),+b.lane.toFixed(2),topFx(b)||0,b.fin||0,Math.round(b.w)]);net.st=st;net.push()}
function readNet(){if(!net.kind)return;const ps=net.peers(),host=net.host?null:ps.find(p=>p.st.h);
 if(!$('netDlg').hidden){const sig=ps.map(p=>p.id+p.st.n).join()+cfg.name;if(net.sig!==sig){net.sig=sig;$('who').replaceChildren(...[{st:{n:cfg.name+' (you)'}},...ps].map(p=>{const li=document.createElement('li');li.textContent=String(p.st.n||'Rider').slice(0,24)+(p.st.y?`, level ${clamp(num(p.st.y,1)|0,1,MAXL)}`:'')+(p.st.h?' (host)':'');return li}))}
  if(host&&!race){const c=COURSES[clamp(num(host.st.k)|0,0,ZN.length)];$('netInfo').textContent=`${host.st.rid?String(host.st.rn||'A custom route').slice(0,60):c.name}, ${num(host.st.lp,1)} lap${host.st.lp>1?'s':''}. `+(host.st.r&&host.st.r!==lastRace?'A race is under way; you join the next one.':'Waiting for the host to start.')}}
 const rid=host&&/^[0-9a-f-]{36}$/.test(host.st.rid||'')?host.st.rid:null,ri=rid?COURSES.findIndex(c=>c.rid===rid):-1;if(rid&&ri<0&&net.route&&net.asked!==rid){net.asked=rid;net.route().then(d=>{if(d?.id===rid&&d.spec&&typeof d.spec==='object')addCourse(rid,d.spec,d.name)}).catch(()=>{net.asked=null})}
 if(host&&host.st.r&&(!rid||ri>=0)&&host.st.r!==lastRace&&num(host.st.age,99)<(rid?25:10)&&(!race||race.id!==host.st.r)){lastRace=host.st.r;startRace({k:rid?ri:clamp(num(host.st.k)|0,0,ZN.length),laps:clamp(num(host.st.lp,1)|0,1,10),lv:num(host.st.lv),id:num(host.st.r),wx:WX[host.st.wx]?host.st.wx:'auto'})}
 if(!race)return;const seen=new Set();
 const up=(id,s,v,l,fx,f,n,o,w,cd)=>{seen.add(id);let r=remotes.get(id);if(!r){r={id,name:String(n||'Rider').slice(0,16),fit:cleanFit(o),s:num(s),v:0,lane:num(l),fx:{},w:0,cad:85};r.col=r.fit.c1;r.m=makeRider(r.fit,r.name);remotes.set(id,r)}r.ts=num(s);r.v=clamp(num(v),0,40);r.tl=clamp(num(l),-4,4);r.show=ITEMS[fx]?fx:null;r.fin=num(f)||0;r.w=num(w);r.cad=clamp(num(cd,85),0,200)};
 for(const p of ps){const s=p.st;if(s.r===race.id&&s.s!==undefined)up(p.id,s.s,s.v,s.l,s.fx,s.f,s.n,s.o,s.w,s.cd);if(p===host&&Array.isArray(s.b))s.b.slice(0,8).forEach((b,i)=>{if(!Array.isArray(b))return;const p=squad(race.id,Math.min(6,s.b.length))[i]?.p;if(p){up('b'+i,b[0],b[1],b[2],b[3],b[4],p.name,packFit(botFit(i)),b[5]);remotes.get('b'+i).p=p}});
  if(s.a&&typeof s.a==='object'&&seenAtk.get(p.id)!==s.a.i){seenAtk.set(p.id,s.a.i);if(s.a.t===net.me)hitMe(String(s.n||'A rider').slice(0,16));else if(net.host&&/^b\d$/.test(s.a.t))gustOn(bots[+s.a.t[1]])}}
 for(const[id,r]of remotes)if(!seen.has(id)){r.m.drop();remotes.delete(id)}}

@@ACC@@
@@ONL@@
@@TIDY@@
@@ROUTES@@
@@TOUR@@
@@LIB@@
@@EDIT@@
/* ---------- race ---------- */
@@PELOTON@@
let cur=clamp(store.get('course',0),0,COURSES.length-1),race=null,me=null,bots=[],camMode=clamp(store.get('cam',0),0,9),demo={w:Math.round(cfg.ftp*.8),lane:0},log=[],t0=performance.now();const remotes=new Map(),T=()=>(performance.now()-t0)/1000;
const others=()=>[...bots,...remotes.values()],all=()=>[me,...others()];
const has=(r,k)=>r.fx[k]>T();const topFx=r=>KEYS.find(k=>has(r,k))||null;
const newR=(name,fit,i,mine)=>({name,fit,col:fit.c1,s:-i*1.7,v:0,lane:GRID[i%5],tl:GRID[i%5],lv:0,phi:0,pv:0,fx:{},w:0,cad:0,kg:cfg.kg,item:null,fin:0,ord:i,m:makeRider(fit,name,mine)});
function clearRiders(){me?.m.drop();bots.forEach(b=>b.m.drop());remotes.forEach(r=>r.m.drop());remotes.clear();bots=[];me=null}
function startRace(o){audio();$('menu').hidden=true;document.querySelectorAll('.dlg').forEach(d=>d.hidden=true);if(o.k!==cur)choose(o.k);else if(W.zone||W.c.hd&&!W.hdB)W=world(cur);if(COURSES[cur].custom&&!COURSES[cur].tr.loop)o.laps=1;clearRiders();const local=!net.kind||net.host,id=o.id||Date.now();
 me=newR(cfg.name,cleanFit(cfg.fit),net.kind&&!net.host?1:0,true);if(o.lv&&local)for(let i=0;i<(net.kind?4:6);i++){const{p,c}=squad(id,net.kind?4:6)[i],b=newR(p.name,botFit(i),i+(net.kind?4:1));Object.assign(b,{p,c,kg:p.kg,cda:p.cda,dn:p.dn,ph:i*2.1});bots.push(b)}if(bots.length)form(bots,o.lv,W.tr,o.laps*W.tr.L,kitOf);
 demo.lane=0;demo.w=Math.round(cfg.ftp*.8);race={id,k:cur,wx:o.wx||wxPick,laps:o.laps,t0:T()+4,len:o.laps*W.tr.L,cd:4,n:0};if(net.host)race.t0a=T();log=[];me.sparks=0;atk=null;seenAtk.clear();W.sparks.forEach(s=>s.t=0);W.gates.forEach(g=>g.hit=0);$('hud').hidden=false;drawProfile();ui();itemUI();warm(1800);navigator.wakeLock?.request('screen').catch(()=>{})}
function gustOn(r){if(!r)return;if(has(r,'shield')){r.fx.shield=0;return}r.slow=T()+8}
function hitMe(from){if(!me||me.fin)return;if(has(me,'shield')){me.fx.shield=0;say('Shield blocked '+from,1800);beep([500,700]);return}me.slow=T()+8;say('Headwind from '+from,1800);beep([240,180],.25,'sawtooth',.1)}
function use(r){const k=r.item;if(!k)return;r.item=null;if(k==='gust'){const v=all().filter(o=>o!==r&&!o.fin&&o.s>r.s).sort((a,b)=>a.s-b.s)[0];if(!v){if(r===me)say('Nobody ahead to hit',1500);}
  else if(v===me)hitMe(r.name);else if(v.id){atk={i:Date.now(),t:v.id};}else gustOn(v);if(r===me&&v){say('Headwind on '+v.name,1500);beep([300,500,800],.1,'sawtooth',.09)}}
 else{r.fx[k]=T()+ITEMS[k].t;if(r===me){say(ITEMS[k].n,1200);beep([440,660,990])}}
 if(r===me)itemUI()}
const kitOf=r=>({kg:CAT.bike[r.fit?.bike||0][2].kg,cda:CAT.bike[r.fit?.bike||0][2].cda*CAT.wheels[r.fit?.wheels||0][2].cda});
const q1={p:V(),t:V(),r:V()},q2={p:V(),t:V(),r:V()};
function drive(r,P,dt){const a=W.tr.at(r.s,0,q2);let dr=1;for(const o of all()){if(o===r)continue;const d=o.s-r.s;if(d>.8&&d<(has(r,'sling')?16:9)&&Math.abs(o.lane-r.lane)<2.2)dr=Math.min(dr,has(r,'sling')?.42:.7)}r.draft=dr<1;
 const bk=CAT.bike[r.fit?.bike||0][2],wl=CAT.wheels[r.fit?.wheels||0][2],X=W.wx,m=(r.kg+bk.kg)*(has(r,'feather')?.75:1),cda=(r.cda||.31)*(r.dn&&a.g<-.02?r.dn:1)*bk.cda*wl.cda*dr*(has(r,'wind')?.5:1)*(r.slow>T()?1.9:1);if(has(r,'surge'))P*=1.3;if(r.boost>T())P*=1.15;
 const hw=r.hw=X?headwind(r,a.t)*(r.draft?.6:1):0,va=r.v+hw,crr=.0042*(1+(bk.grip?0:X?.22*(W.c.elevated?0:X.wet)+.55*X.snw:0)),sfr=1+(SURF[surfAt(r.s)].r-1)*(bk.grip?.45:1),drag=.6125*cda*va*Math.abs(va);r.air=(drag-.6125*cda*r.v*r.v)/(m*9.81);
 /* low gears: pedals can always push a little harder than the hill pushes back, so a steep ramp is slow but never a standstill */
 const ac=(Math.min(P*.975/Math.max(r.v,.3),125+m*9.81*Math.max(0,a.g+crr*sfr))-m*9.81*(a.g+crr*sfr)-drag)/(m+1.5);r.v=clamp(r.v+ac*dt,0,27);const o=r.s;r.s+=r.v*dt;return o}
function crossGates(r,o){const L=W.tr.L;for(const g of W.gates){const k=Math.floor((r.s-g.s)/L);if(k!==Math.floor((o-g.s)/L)&&r.s>0){const j=clamp(Math.round((r.lane+3.6)/1.8),0,4);if(r===me){g.hit=T();if(!me.item){me.item=g.ks[j];beep([660,880]);puff(W.tr.at(me.s,me.lane,q1).p,q1.t,ITEMS[me.item].c,30,1);itemUI()}}else if(!r.item)r.item=g.ks[j],r.useAt=T()+3+Math.random()*14}}}
/* energy burned: measured work at the pedals, divided by the 24% or so of it that muscles turn into motion */
const KCAL=kj=>kj/4.184/.24;
let spr=0,touchAt=-1e5,held=0,cads=false,cadS=88;
/* steering: hold to carve, let go to straighten up, or drag to a spot on the road */
const steerDir=()=>((keys.ArrowRight?1:0)-(keys.ArrowLeft?1:0))*(shot===3?-1:1);
function steer(){const d=steerDir();if(d){if(!held)held=me.lane;demo.lane=clamp(me.lane+d*2.4,-EDGE,EDGE);touchAt=performance.now();held=held||1e-6}else if(held){const c=me.lane+me.lv*.4,sg=Math.sign(demo.lane-me.lane)||1;demo.lane=clamp(Math.abs(c-held)<.6?held+sg*.6:c,-EDGE,EDGE);held=0}me.tl=demo.lane}
/* a bicycle turns by leaning: the wheel flicks the other way, the bike falls into the turn, then it curves across */
const qh={p:V(),t:V(),r:V()};
function handle(r,dt,q=1,am=3.8){const v=Math.max(r.v,.6),bs=clamp(-v*v*W.tr.at(r.s+v*.12,0,qh).c,-6.6,6.6),vm=Math.min(3.1,.33*v)*q;r.lv??=0;r.phi??=0;r.pv??=0;const want=clamp(((r.tl??0)-r.lane)*1.9,-vm,vm),aL=clamp((want-r.lv)*3.2,-am,am),ph=Math.atan((aL+bs)/9.81),w=11;
 r.pv+=((ph-r.phi)*w*w-2*w*r.pv)*dt;r.phi+=r.pv*dt;r.lv+=(9.81*Math.tan(r.phi)-bs)*dt;r.lane+=r.lv*dt;if(Math.abs(r.lane)>4.15){r.lane=clamp(r.lane,-4.15,4.15);r.lv*=.2}}
function step(dt){const t=T(),el=t-race.t0;
 if(el<0){const c=Math.ceil(-el);if(c!==race.cd&&c<=3){race.cd=c;say(String(c),900);beep([440],.18)}return}
 if(!race.go){race.go=1;say('Go!',900);beep([880],.4)}
 const now=performance.now();
 if(bike.on){me.w=now-bike.last<3500?bike.w:0;me.cad=now-Math.max(bike.cadAt,bike.last)<3500?bike.cad:0;cads=cfg.steer&&me.cad>25&&now-touchAt>8000&&!steerDir();if(cads){cadS+=(me.cad-cadS)*Math.min(1,dt*.45);const e=cadS-cfg.base,q=Math.sign(e)*Math.max(0,Math.abs(e)-4)/12;me.tl+=clamp(clamp(q,-1,1)*3.8-me.tl,-.6*dt,.6*dt);demo.lane=me.lane}else{cadS=me.cad||cfg.base;steer()}}
 else{if(keys.ArrowUp)demo.w=Math.min(1200,demo.w+90*dt);if(keys.ArrowDown)demo.w=Math.max(0,demo.w-90*dt);me.w=Math.max(0,Math.round(demo.w+4*Math.sin(t*1.7)+3*Math.sin(t*4.1)));me.cad=demo.w?clamp(78+demo.w/cfg.ftp*12,60,115):0;steer()}
 if(!me.fin){if(bike.on)me.kj=(me.kj||0)+me.w*dt/1000;let o=drive(me,me.w,dt);crossGates(me,o);if(W.wx&&!/clear|cloud/.test(W.wx.key))race.rough=(race.rough||0)+dt;const L=W.tr.L;for(const k of W.sparks)if((!k.t||t-k.t>6)&&Math.abs(me.lane-k.l)<.95&&Math.floor((me.s-k.s)/L)!==Math.floor((o-k.s)/L)&&me.s>0){k.t=t;me.sparks++;beep([900+(me.sparks%10)*60],.07,'sine',.09);if(me.sparks%10===0){me.boost=t+5;say('Spark boost',900);beep([700,900,1200],.09)}}
  spr=cfg.sprint&&bike.on&&me.w>cfg.ftp*1.5?spr+dt:0;if(spr>1.5&&me.item){spr=-3;use(me)}
  if(Math.floor(el)>=log.length)log.push([Math.round(me.w),Math.round(me.cad),now-bike.hrAt<6000?bike.hr:0,Math.max(0,me.s),W.tr.at(me.s,0,q2).p.y+(W.tr.y0||0)]);
  segment(o,el);if(me.s>=race.len){me.fin=el;finish()}}
 else{me.v=lerp(me.v,4,dt*.4);me.s+=me.v*dt}
 for(const b of bots){if(b.fin){b.v=lerp(b.v,5,dt*.3);b.s+=b.v*dt;b.w=100;continue}const g=W.tr.at(b.s,0,q2).g,pw=legs(b,g,t,el,dt,race.len-b.s);b.w+=(pw-b.w)*Math.min(1,dt*1.5);b.cad=82+8*Math.sin(b.ph+t*.05);
  /* ride like a bunch: hold a line, sit on a wheel, and give way once rather than dithering */
  b.goal??=b.lane;b.next??=t+4+Math.random()*10;const near=all().filter(o=>o!==b),wh=near.filter(o=>o.s-b.s>1.2&&o.s-b.s<9).sort((x,y)=>x.s-y.s)[0];
  if(t>b.next){b.next=t+9+Math.random()*14;b.goal=wh&&Math.random()<.75?wh.lane+(Math.random()-.5)*.3:(Math.random()-.5)*4.4}
  const hit=near.filter(o=>o.s-b.s>-1.2&&o.s-b.s<2.6&&Math.abs(o.lane-b.lane)<.85&&(o.s-b.s>.4||(o.ord??9)<b.ord)).sort((x,y)=>x.s-y.s)[0];
  if(hit&&(b.gw!==hit||t>b.gwT)){b.gw=hit;b.gwT=t+4;let sd=b.lane>=hit.lane?1:-1;if(Math.abs(hit.lane+sd*1.05)>3.6)sd=-sd;b.goal=hit.lane+sd*1.05;b.next=Math.max(b.next,t+5)}
  b.goal=clamp(b.goal,-3.6,3.6);b.tl+=clamp(b.goal-b.tl,-.55*dt,.55*dt);
  if(hit&&hit!==me&&hit.s-b.s>.6&&hit.s-b.s<2.2&&b.v>hit.v)b.v+=(hit.v-b.v)*Math.min(1,dt*2.5);
  const o=drive(b,b.w,dt);crossGates(b,o);if(b.item&&t>b.useAt)use(b);if(b.s>=race.len)b.fin=el}
 handle(me,dt,cads?.4:1,cads?1.2:3.8);for(const r of bots)handle(r,dt,.35,.75);
 for(const r of remotes.values()){r.ts+=r.v*dt;r.s+=r.v*dt+(r.ts-r.s)*Math.min(1,dt*3);if(Math.abs(r.ts-r.s)>25)r.s=r.ts;handle(r,dt,1.1,3)}
}
function segment(o,el){const sg=W.tr.seg;if(!sg)return;const L=W.tr.L,x=a=>me.s>0&&Math.floor((me.s-a)/L)!==Math.floor((o-a)/L);if(x(sg[0])){me.sg=el;say(W.c.seg[0],1600)}
 if(me.sg!==undefined&&x(sg[1])){const t=el-me.sg,b=R_.best[W.c.id]||0;me.sg=undefined;const real=bike.on;say(`${W.c.seg[0]}: ${fmt(t)}${real&&b&&t<b?' (new best)':''}`,2600);if(real&&(!b||t<b)){R_.best[W.c.id]=t;save()}}
 $('seg').hidden=me.sg===undefined;if(me.sg!==undefined)$('seg').textContent=`${W.c.seg[0]}  ${fmt(el-me.sg)}  ${Math.round(((sg[1]-me.s%L+L)%L))} m to go`}
const order=()=>all().sort((a,b)=>(a.fin&&b.fin)?a.fin-b.fin:a.fin?-1:b.fin?1:b.s-a.s);
function finish(){$('endDlg').hidden=true;sendGrade(0);const pl=order().indexOf(me)+1;say(others().length?`Finished ${pl}${['th','st','nd','rd'][pl%100>10&&pl%100<14?0:pl%10]||'th'}`:'Finished',2500);beep([523,659,784,1046],.22);fireworks();const rc=race;setTimeout(()=>race===rc&&showDone(),2600)}
function showDone(){if(!race)return;const w=log.map(x=>x[0]),av=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0,hr=log.map(x=>x[2]).filter(Boolean),el=me.fin||Math.max(0,T()-race.t0),pl=order().indexOf(me)+1;
 $('dTitle').textContent=me.fin?(others().length?`You finished ${pl} of ${all().length}`:'Ride complete'):'Ride ended';$('dSub').textContent=`${COURSES[cur].name}, ${(Math.max(0,Math.min(me.s,race.len))/1000).toFixed(1)} km`+(bike.on?'':' (on-screen controls, no bike)');
 $('stats').replaceChildren(...[[fmt(el),'time'],[Math.round(av(w)),'average watts'],[(av(w)/cfg.kg).toFixed(1),'W/kg'],[Math.max(0,...w),'peak watts'],[race.real?Math.round(KCAL(av(w)*log.length/1000)):'–',race.real?'kcal burned':'kcal (needs a bike)'],[hr.length?Math.round(av(hr)):me.sparks,hr.length?'average bpm':'coins'],[el>1?(Math.max(0,Math.min(me.s,race.len))/el*3.6).toFixed(1):'–','average km/h'],[Math.max(0,...log.slice(5).map((l,i)=>(l[3]-log[i][3])/5*3.6)).toFixed(1),'top km/h'],[Math.round(log.reduce((a,l,i)=>a+(i?Math.max(0,l[4]-log[i-1][4]):0),0)),'metres climbed']].map(([a,b])=>{const d=document.createElement('div'),x=document.createElement('b'),y=document.createElement('span');x.textContent=a;y.textContent=b;d.append(x,y);return d}));
 const mx=Math.max(1,...w);$('pchart').innerHTML=`<path fill="#ff4d2e" d="M0 40 ${w.map((v,i)=>`L${(i/Math.max(1,w.length-1)*100).toFixed(2)} ${(40-v/mx*38).toFixed(2)}`).join(' ')} L100 40Z"/>`;
 $('doneDlg').classList.toggle('test',!!testing);if(testing){$('dSub').textContent+='. Test rides are not saved, earn no XP and do not go to Strava.';$('tcxBtn').hidden=$('stravaBtn').hidden=true;$('stravaMsg').textContent='';race.end=Date.now();$('doneDlg').hidden=false;return}
 if(!race.paid){race.paid=true;let up=0;for(let i=1;i<log.length;i++)up+=Math.max(0,log[i][4]-log[i-1][4]);const g=bank({m:Math.max(0,Math.min(me.s,race.len)),up,kj:av(w)*log.length/1000,sec:el,w:av(w),sparks:me.sparks,done:me.s>=race.len,p:pl,of:all().length,real:!!race.real,c:COURSES[cur].custom?0:cur,n:COURSES[cur].custom?COURSES[cur].name:'',rough:race.rough>el*.3});xpUI(g)}
 stravaDone();$('tcxBtn').hidden=inClaude||!race.real;race.end=Date.now();$('doneDlg').hidden=false}
function tcx(L=log,st=race.start){const iso=i=>new Date(st+i*1000).toISOString();const x=`<?xml version="1.0" encoding="UTF-8"?>\n<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2" xmlns:x="http://www.garmin.com/xmlschemas/ActivityExtension/v2"><Activities><Activity Sport="Biking"><Id>${iso(0)}</Id><Lap StartTime="${iso(0)}"><TotalTimeSeconds>${L.length}</TotalTimeSeconds><DistanceMeters>${(L.at(-1)?.[3]||0).toFixed(1)}</DistanceMeters><Calories>${Math.round(KCAL(L.reduce((a,b)=>a+b[0],0)/1000))}</Calories><Intensity>Active</Intensity><TriggerMethod>Manual</TriggerMethod><Track>${L.map((l,i)=>`<Trackpoint><Time>${iso(i)}</Time><AltitudeMeters>${l[4].toFixed(1)}</AltitudeMeters><DistanceMeters>${l[3].toFixed(1)}</DistanceMeters>${l[2]?`<HeartRateBpm><Value>${l[2]}</Value></HeartRateBpm>`:''}<Cadence>${Math.min(254,l[1])}</Cadence><Extensions><x:TPX><x:Watts>${l[0]}</x:Watts></x:TPX></Extensions></Trackpoint>`).join('')}</Track></Lap></Activity></Activities></TrainingCenterDatabase>`;return x}
function xpUI(g){const pc=v=>v.l>=MAXL?100:v.xp/v.of*100;$('xpT').textContent=`+${g.t} XP`;$('xpL').textContent=g.after.l>g.before.l?`Level up! You are now level ${g.after.l}`:`Level ${g.after.l}`;const b=$('xpB');b.style.transition='none';b.style.width=(g.after.l>g.before.l?0:pc(g.before))+'%';requestAnimationFrame(()=>requestAnimationFrame(()=>{b.style.transition='';b.style.width=pc(g.after)+'%'}));$('xpW').textContent=g.L.map(([a,x])=>`${a} ${x>0?'+':'−'}${Math.abs(x)}`).join('  ·  ');$('xpG').hidden=!g.got.length;$('xpG').textContent=g.got.length?'Unlocked: '+g.got.map(([k,,n])=>`${n} ${SLN[k].toLowerCase()}`).join(', '):'';if(g.after.l>g.before.l)beep([523,659,784,1046,1318],.2)}
/* iPad browsers such as Bluefy ignore downloads, so there the ride goes through the share sheet */
async function saveTcx(){const name=`breakaway-${COURSES[cur].id}-${new Date(race.start).toISOString().slice(0,16).replace(':','')}.tcx`,x=tcx(),ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||navigator.maxTouchPoints>1&&/Mac/.test(navigator.platform);
 if(ios){for(const type of['application/vnd.garmin.tcx+xml','application/xml','text/plain']){const files=[new File([x],name,{type})];let ok=false;try{ok=!!navigator.canShare?.({files})}catch{}if(!ok)continue;
   try{await navigator.share({files});sDone('Ride file shared.')}catch(e){if(e?.name!=='AbortError')sDone('This browser could not share the file. '+(race?.ride?'The ride is still kept in Breakaway.':''))}return}
  if(!/Safari\//.test(navigator.userAgent)||/Bluefy/i.test(navigator.userAgent))return sDone('This browser cannot save files. '+(race.ride?'The ride is still kept in Breakaway.':''))}
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([x],{type:'application/xml'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);sDone('Ride file saved to your downloads.')}
function toMenu(){$('endDlg').hidden=true;sendGrade(0);race=null;$('skipBtn').hidden=true;atk=null;clearRiders();$('hud').hidden=true;$('doneDlg').hidden=true;$('menu').hidden=false;menuRider();if(net.kind)$('netDlg').hidden=false;if(testing)editBack()}

/* ---------- display ---------- */
let sayT;function say(t,ms=1500){const m=$('msg');m.textContent=t;m.style.opacity=1;clearTimeout(sayT);sayT=setTimeout(()=>m.style.opacity=0,ms)}
function info(a,b){$('iTitle').textContent=a;$('iText').textContent=b;$('infoDlg').hidden=false}
function itemUI(){const k=me?.item;$('useBtn').innerHTML=k?svgIcon(k):'';$('useBtn').style.borderColor=k?ITEMS[k].c:'';$('itemTxt').innerHTML=k?`<b>${ITEMS[k].n}</b>${ITEMS[k].d}`:''}
const profPath=(tr,w,h,pad=2)=>{const ys=tr.P.map(p=>p.y),a=Math.min(...ys),b=Math.max(...ys),k=Math.max(b-a,30);let d='';for(let i=0;i<=120;i++)d+=`${i?'L':'M'}${(i/120*w).toFixed(1)} ${(h-pad-(tr.at(i/120*tr.L).p.y-a)/k*(h-pad*2-4)).toFixed(1)}`;return d};
function drawProfile(){const c0=COURSES[cur],tr=c0.tr,sg=tr.seg?tr.seg.map(s=>s/tr.L*1000):[0,0];$('prof').innerHTML=`<svg viewBox="0 0 1000 60" preserveAspectRatio="none"><rect x="${sg[0]}" y="0" width="${Math.max(0,sg[1]-sg[0])}" height="60" fill="#ffd23f" opacity=".22"/><path d="${profPath(tr,1000,60)}L1000 60L0 60Z" fill="rgba(255,248,234,.34)"/><path d="${profPath(tr,1000,60)}" fill="none" stroke="#fff8ea" stroke-width="2" vector-effect="non-scaling-stroke"/>${tr.surf_?.()||''}${c0.tour?tr.off.slice(1).map(x=>`<line x1="${x/tr.L*1000}" x2="${x/tr.L*1000}" y1="0" y2="60" stroke="#ffd23f" stroke-width="2" vector-effect="non-scaling-stroke"/>`).join(''):''}<g id="pm"></g></svg>`}
const ZC=[[.55,'#9aa3b5'],[.75,'#3d8bff'],[.9,'#53c97a'],[1.05,'#ffd23f'],[1.2,'#ff8a2e'],[9,'#ff4d2e']];
let hudAt=0;function hud(){const t=T();if(t-hudAt<.2)return;hudAt=t;const a=W.tr.at(me.s,0,q1),el=Math.max(0,(me.fin||t-race.t0)),z=me.w/cfg.ftp,zc=ZC.find(x=>z<x[0])[1];
 $('watts').textContent=Math.round(me.w);$('watts').style.color=zc;$('wkg').textContent=(me.w/cfg.kg).toFixed(1)+' W/kg'+(me.draft?', drafting':'');const zi=$('zone').firstChild;zi.style.width=clamp(z/1.5*100,0,100)+'%';zi.style.background=zc;$('cad').textContent=Math.round(me.cad);$('kcal').textContent=me.kj?Math.round(KCAL(me.kj)):'–';$('avgW').textContent=log.length?Math.round(log.reduce((a,b)=>a+b[0],0)/log.length):'–';$('hr').textContent=performance.now()-bike.hrAt<6000?bike.hr:'–';$('dist').textContent=(Math.max(0,me.s)/1000).toFixed(1);$('time').textContent=fmt(el);$('spd').textContent=(me.v*3.6).toFixed(1);$('avgS').textContent=el>5?(Math.max(0,Math.min(me.s,race.len))/el*3.6).toFixed(1):'–';$('grade').textContent=(a.g*100).toFixed(1)+'%';{const c=COURSES[cur],lp=clamp(Math.floor(me.s/W.tr.L)+1,1,race.laps),far=c.custom&&!c.tr.loop;$('lap').textContent=c.tour?`${W.zone+1}/${ZN.length}`:far?(Math.max(0,race.len-me.s)/1000).toFixed(1):lp+'/'+race.laps;$('lapL').textContent=c.tour?race.laps>1?`stage, lap ${lp}`:'stage':far?'km to go':'lap';const sf=surfAt(me.s);if(race.sf!==sf){if(race.sf!==undefined)say(SURF[sf].n,1400);race.sf=sf}}
 {const X=W.wx,h=(me.hw||0)*3.6/.55,ang=Math.atan2(X.wind.x*a.r.x+X.wind.z*a.r.z,X.wind.x*a.t.x+X.wind.z*a.t.z);if($('wxI').dataset.k!==X.key){$('wxI').dataset.k=X.key;$('wxI').innerHTML=`<path d="${WXI[X.key]}"/>`}$('wxA').style.transform=`rotate(${ang}rad)`;$('wxS').textContent=Math.round(X.wind.length()*3.6);$('wxN').textContent=h>5?'headwind':h<-5?'tailwind':'crosswind'}
 const od=order(),mi=od.indexOf(me),n=!WIDE()?5:8,f=clamp(mi-(n>>1),0,Math.max(0,od.length-n));$('board').hidden=od.length<2;$('board').replaceChildren(...od.slice(f,f+n).map((r,i)=>{const li=document.createElement('li'),p=document.createElement('span'),d=document.createElement('i'),nm=document.createElement('span'),g=document.createElement('span');if(r===me)li.className='me';p.textContent=f+i+1;d.style.background=COLS[r.col];nm.className='n';nm.textContent=r.name;if(r.p&&!r.fin){const x=document.createElement('small');x.textContent=`${r.p.type}, ${(r.w/r.p.kg).toFixed(1)} W/kg`;nm.append(x)}const gap=r.s-me.s;g.textContent=r.fin?fmt(r.fin):r===me?'':(gap>0?'+':'−')+Math.abs(gap).toFixed(0)+' m';li.append(p,d,nm,g);return li}));
 const mp=$('pm');if(mp)mp.innerHTML=[...others(),me].map(r=>{const x=((r.s%W.tr.L+W.tr.L)%W.tr.L)/W.tr.L*1000;return`<line x1="${x}" x2="${x}" y1="${r===me?-2:22}" y2="60" stroke="${COLS[r.col]}" stroke-width="${r===me?5:3}" vector-effect="non-scaling-stroke"/>`}).join('');
 $('lanes').querySelector('i').style.left=50+me.lane/4.1*46+'%';$('laneTxt').textContent=bike.on?(cfg.steer?`Cadence steers, ${cfg.base} rpm is the middle`:'Hold ◀ ▶ or drag to steer'):(coarse?'Hold ◀ ▶ or drag to steer':'Arrow keys: power and steering. Space: power-up');
 const m=$('map');if(m.offsetParent!==null||WIDE()){const g=m.getContext('2d'),T0=COURSES[cur].tr,mm=T0.win?T0.mm??=(()=>{let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const p of T0.P){x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);z0=Math.min(z0,p.z);z1=Math.max(z1,p.z)}const O=T0.ST[0],x=(x0+x1)/2-O.cx,z=(z0+z1)/2-O.cz,e=Math.max(1,Math.ceil(T0.P.length/2400));return{x,z,k:300/Math.max(x1-x0,z1-z0,60),P:T0.P.filter((_,i)=>i%e===0||i===T0.P.length-1).map(p=>({x:p.x-O.cx,z:p.z-O.cz}))}})():null,P=mm?mm.P:W.tr.P,e6=mm?1:6;g.clearRect(0,0,340,340);const k=mm?mm.k:W.c.custom?150/Math.max(...P.map(p=>Math.max(Math.abs(p.x),Math.abs(p.z)))):.31,px=p=>[170+(p.x-(mm?.x||0))*k,170+(p.z-(mm?.z||0))*k];g.lineJoin='round';for(const[lw,c]of [[13,'rgba(14,18,28,.6)'],[5,'#fff8ea']]){g.lineWidth=lw;g.strokeStyle=c;g.beginPath();for(let i=0;i<P.length;i+=e6)g.lineTo(...px(P[i]));W.tr.open||g.closePath();g.stroke()}for(const r of [...others(),me]){if(!inView(r))continue;const p=px(W.tr.at(r.s,0,q2).p);g.fillStyle=COLS[r.col];g.strokeStyle='#12161f';g.lineWidth=3;g.beginPath();g.arc(...p,r===me?11:7,0,7);g.fill();g.stroke()}}}

/* ---------- loop ---------- */
const keys={};let gradeAt=0,last=performance.now(),camP=V(),camL=V(),fpsN=0,fpsT=0,camInit=true;
/* ---------- cameras ---------- */
const CAMS=['Chase','Shoulder','Rider’s eyes','Front','Side','Wheel','Drone','Helicopter','Roadside','TV director'],TV=[4,7,8,3,0,5,8,6,1];let shot=-1,side=1,post=null;const tv={i:-1,m:0,next:0};
function setCam(i){camMode=(i+CAMS.length)%CAMS.length;store.set('cam',camMode);shot=-1;tv.next=0;[...$('camPick').children].forEach((b,j)=>b.setAttribute('aria-pressed',j===camMode));$('camBtn').textContent=CAMS[camMode]}
/* rider names are real screen text, so they stay sharp whatever the 3D is doing */
const tagV=V();function tags(){const L=[],show=race&&$('doneDlg').hidden,w=VW(),h=VH();cam.updateMatrixWorld();for(const o of others()){const t=o.m.tag,e=t.el;if(!e)continue;let ok=show&&t.visible&&o.m.g.visible;if(ok){tagV.copy(o.m.g.position);tagV.y+=1.92;const d=tagV.distanceTo(cam.position);if(W.hAt&&!W.c.elevated)for(let k=1;k<6&&ok;k++){const u=k/6,x=lerp(cam.position.x,tagV.x,u),z=lerp(cam.position.z,tagV.z,u);if(W.hAt(x,z)>lerp(cam.position.y,tagV.y,u)+.3&&!W.inB?.(loc_(o.s)))ok=false}tagV.project(cam);if(tagV.z>1||Math.abs(tagV.x)>1.05||Math.abs(tagV.y)>1.05)ok=false;else if(ok)L.push([d,e,t,(tagV.x*.5+.5)*w,(.5-tagV.y*.5)*h])}if(!ok)e.hidden=true}
 L.sort((a,b)=>a[0]-b[0]);const put=[];for(const[d,e,t,x,y0]of L){e.hidden=false;const f=d<16?15:d<34?13:12;if(t.f!==f){t.f=f;e.style.fontSize=f+'px';t.w=e.offsetWidth;t.h=e.offsetHeight}let y=y0,n=0;while(n<3&&put.some(p=>Math.abs(p[0]-x)<(p[2]+t.w)/2+4&&Math.abs(p[1]-y)<(p[3]+t.h)/2+2)){y-=t.h+3;n++}if(n===3){e.hidden=true;continue}put.push([x,y,t.w,t.h]);t.o=lerp(t.o??y-y0,y-y0,.14);y=y0+t.o;e.style.opacity=clamp((70-d)/18,0,1).toFixed(2);e.style.transform=`translate(${Math.round(x-t.w/2)}px,${Math.round(y-t.h)}px)`}}
const poseK={};
function place(r,dt){const a=W.tr.at(r.s,r.lane,q1),v=Math.max(r.v,.6),t=T(),psi=Math.atan2(r.lv||0,Math.max(v,2.5)),eff=r.w/(cfg.ftp||200);r.m.g.position.copy(a.p);r.m.g.position.y+=.02;const h=Math.hypot(a.t.x,a.t.z);r.m.g.rotation.set(-Math.atan2(a.t.y,h),Math.atan2(a.t.x,a.t.z)-psi,0,'YXZ');
 r.lean=clamp((r.phi||0)*1.02,-.6,.6);const kap=9.81*Math.tan(r.phi||0)/Math.max(v*v,9);const id=(r.ord??num(r.kick??=Math.random()*20))*1.7;
 const cad=r.w>5||r.cad>0&&r.id?r.cad:0,sprint=eff>1.7&&v>7,climb=a.g>.065&&Math.sin(t*.11+id*2.3)>.93&&eff>.7;r.upT=race&&!r.fin&&cad>0&&(sprint||climb)?(r.upT||0)+dt:0;const on=r.upT>1;
 poseK.lean=r.lean;poseK.steer=clamp(Math.atan(kap)*3-(r.pv||0)*.07+Math.sin(t*1.1+id)*.004*clamp(6/v,.3,2),-.42,.42);poseK.yaw=clamp(psi*1.1-a.c*v*.9+poseK.steer*.5,-.6,.6);poseK.eff=eff;poseK.up=on?1:0;poseK.tuck=v>13.5&&a.g<-.025?1:0;
 r.m.pose(dt,r.v,cad,poseK,r.slow>t?'gust':r.show??topFx(r));return a}
function frame(now){requestAnimationFrame(frame);if(hold){last=now;return}if(cine){if(now<nextF-4)return;nextF=Math.max(nextF+1000/30,now)}const dt=Math.min(.1,(now-last)/1000);last=now;if(!W||E&&!$('edit').hidden)return;const t=T();
 readNet();
 if(race){let left=dt;while(left>1e-6){const d=Math.min(left,.034);step(d);left-=d}if(!race)return;if(bike.on&&!race.real&&race.go){race.real=true;race.start=Date.now()-log.length*1000}}
 else if(me){me.v=9;me.w=200;me.cad=86;me.s+=me.v*dt;if(W.tr.open&&loc_(me.s)>W.tr.zL-150)me.s=(W.tr.base||0)+Math.min(W.tr.V0+40,W.tr.zL*.5);if($('garage').hidden)me.tl=1.5*Math.sin(t*.35);handle(me,dt,.6)}
 shareState();if(!me){return}
 for(const r of all()){r.away=!inView(r);if(!r.away)place(r,dt)}tourStep();const a=W.tr.at(me.s,me.lane,q1);
 if(topFx(me)&&!me.fin&&race)puff(a.p,a.t,ITEMS[topFx(me)].c,1,3);else if(me.boost>t)puff(a.p,a.t,'#ffd23f',1,3);
 for(let i=0;i<PN;i++)if(pv[i][3]>0){const v=pv[i];v[3]-=dt;for(let k=0;k<3;k++)pp[i*3+k]+=v[k]*dt;if(v[3]<=0)pp[i*3+1]=-999}pGeo.attributes.position.needsUpdate=true;
 /* trainer: the hill you see, eased by the hill-feel setting; power-ups are felt too */
 if(race?.go&&!me.fin&&t-gradeAt>.8){gradeAt=t;let g=W.tr.at(me.s+me.v*.6,0,q2).g*100*cfg.feel/100;if(has(me,'feather')&&g>0)g*=.75;if(me.slow>t)g+=1.5;if(has(me,'wind'))g-=.7;g+=clamp((me.air||0)*100*cfg.feel/100,-2,2.5);sendGrade(g,1+(SURF[surfAt(me.s)].r-1)*(CAT.bike[me.fit?.bike||0][2].grip?.45:1))}
 /* camera */
 const p=V(),l=V();let mode=race?camMode:9;const gar=!race&&!$('garage').hidden;if(gar)mode=10;if(me.fin&&race)mode=8;if(!race&&!$('look').hidden)mode=lookUp?12:0;
const near=(s,ln,up)=>{p.copy(W.tr.at(s,ln,q2).p);p.y+=up},look=(s,ln,up)=>{l.copy(W.tr.at(s,ln,q2).p);l.y+=up};
 if(race&&!me.fin){if(camMode===9){/* TV director: cut between shots, come back behind the rider to steer or to sprint */
   const busy=performance.now()-touchAt<3500||race.len-me.s<220||T()-race.t0<6;if(busy)tv.m=0;else if(t>tv.next||tv.m===0){tv.i=(tv.i+1)%TV.length;tv.m=TV[tv.i];tv.next=t+6+Math.random()*4}mode=tv.m}
  if(mode!==shot){shot=mode;camInit=true;side=me.lane>0?-1:1;post=null}if(mode===8){mode=11;if(!post||me.s>post.s+24||me.s<post.s-60){post={s:me.s+36,d:post?-post.d:side};camInit=true}}}
 let fv0=58,k0=9;
 if(mode===12){p.copy(a.p).addScaledVector(a.t,-95);p.y+=120;l.copy(a.p).addScaledVector(a.t,40);fv0=55}
 else if(mode===0){near(me.s-4.5,me.lane*.86,0);p.y=Math.max(p.y,a.p.y-.6)+2.02;look(me.s+9,me.lane*.55,.70)}
 else if(mode===1){near(me.s-2.7,me.lane+.8,1.25);look(me.s+10,me.lane*.7,1.0)}
 else if(mode===2){me.m.dbg.hd.getWorldPosition(p);p.addScaledVector(a.t,-.13);p.y+=.20;look(me.s+3.3,me.lane+(me.lv||0)*.3,.22);fv0=84;k0=30}
 else if(mode===3){near(me.s+3.9,me.lane*.92+.7*side,1.35);l.copy(a.p).addScaledVector(a.t,-1);l.y+=.92;fv0=46}
 else if(mode===4){near(me.s+.5,me.lane+side*4.1,1.05);l.copy(a.p).addScaledVector(a.t,.35);l.y+=.86;fv0=42}
 else if(mode===5){near(me.s-1.75,me.lane+.55*side,.34);look(me.s+5,me.lane-.1*side,.95);fv0=64}
 else if(mode===6){near(me.s-10,me.lane*.4,6.8);look(me.s+8,me.lane*.3,0);fv0=52;k0=4}
 else if(mode===7){const w=Math.PI+.75*Math.sin(t*.12);p.copy(a.p).addScaledVector(a.t,Math.cos(w)*17).addScaledVector(a.r,Math.sin(w)*17);p.y+=13;l.copy(a.p).addScaledVector(a.t,2);l.y+=.4;fv0=34;k0=3}
 else if(mode===11){near(post.s,post.d*4.75,1.35);l.copy(a.p).addScaledVector(a.t,.4);l.y+=.95;fv0=clamp(Math.atan(1.75/p.distanceTo(l))*114.6,9,52);k0=1e3}
 else{const w=mode===10?(({helmet:.62,glasses:.55,cut:.8,hair:.62,tone:.62,body:.95,jersey:.95,c1:.95,socks:1.35})[gSlot]??1.5)+.5*Math.sin(t*.22):mode===8?t*.12+2:.95+.55*Math.sin(t*.13),r=mode===10?(/helmet|glasses|hair|tone|cut/.test(gSlot)?2.5:3.9):!WIDE()?6:5;p.copy(a.p).addScaledVector(a.t,Math.cos(w)*r).addScaledVector(a.r,Math.sin(w)*r*(W.c.elevated?.8:1));p.y+=1.5+.5*Math.sin(t*.2);l.copy(a.p);if(mode===10&&/helmet|glasses|hair|tone|cut/.test(gSlot)){l.addScaledVector(a.t,.36);p.addScaledVector(a.t,.36)}l.y+=mode===10?(/helmet|glasses|hair|tone|cut/.test(gSlot)?1.50:/jersey|c1|body/.test(gSlot)?1.0:.82):!WIDE()?.2:.75}
 if(W.hAt)p.y=Math.max(p.y,W.hAt(p.x,p.z)+.6);const wide=WIDE();if(!race)cam.setViewOffset(VW(),VH(),wide?VW()*(gar?.16:-.2):0,gar?(wide?0:VH()*.21):VH()*(wide?.13:.07),VW(),VH());else if(cam.view)cam.clearViewOffset();const camCut=camInit,e=camInit||mode===2||mode===11?1:1-Math.exp(-dt*(mode>7&&mode<11?6:k0));if(race||camInit){camP.lerp(p,e);camL.lerp(l,e)}else{camP.copy(p);camL.copy(l)}if(race)camP.addScaledVector(a.t,me.v*dt*(1-e)),camL.addScaledVector(a.t,me.v*dt*(1-e));camInit=false;
 cam.position.copy(camP);for(const o of others()){const d=o.m.g.position.distanceTo(camP);o.m.tag.visible=d>6.5&&d<70;o.m.g.visible=d>3&&!o.away}cam.lookAt(camL);if(mode===2)cam.rotateZ((me.lean||0)*-.45);else if(mode<2||mode===5)cam.rotateZ((me.lean||0)*-.16);const fv=(mode===10?/helmet|glasses|hair|tone|cut/.test(gSlot)?26:36:mode>7&&mode<11?48:fv0)+(mode<3||mode===5||mode>7&&mode<11?clamp(me.v-8,0,14)*1.1+(topFx(me)&&race?5:0):0);cam.fov=lerp(cam.fov,fv+(!WIDE()?8:0),camCut||mode===11?1:Math.min(1,dt*2));cam.updateProjectionMatrix();me.m.g.visible=true;me.m.noHead(mode===2);
 tags();sun.target.position.copy(a.p).addScaledVector(a.t,14);sun.position.copy(sun.target.position).addScaledVector(W.sd,150);for(const f of W.anim)f(t);fwStep(dt);
 soundStep(t);
 if(race)hud();if(window.__cam){const[p,l,f]=window.__cam;cam.position.copy(me.m.g.localToWorld(V(...p)));cam.lookAt(me.m.g.localToWorld(V(...l)));cam.fov=f||30;cam.clearViewOffset();cam.updateProjectionMatrix()}if(composer){lens.uniforms.sp.value=lerp(lens.uniforms.sp.value,race&&!me.fin?clamp((me.v-9)/12,0,1)*.045+(topFx(me)?.035:0):0,Math.min(1,dt*3));lens.uniforms.t.value=t%10;{_a.copy(cam.position).addScaledVector(W.sd,1000).project(cam);cam.getWorldDirection(_b);const f=_b.dot(W.sd),x=W.wx?.v,cl=x?(1-x[1])*(1-x[5]*.6)*clamp(x[2]*1.6,0,1):1;lens.uniforms.sunP.value.set(_a.x*.5+.5,_a.y*.5+.5,f>0&&!W.c.elevated?smooth(.25,.75,f)*cl*(W.c.ray||1.5):0);lens.uniforms.sunK.value.copy(sun.color);lens.uniforms.asp.value=cam.aspect;WU.cs.value=W.c.elevated?0:(x?clamp(1-x[1]*1.6,0,1):1)*.62}composer.render()}else R.render(scene,cam);
 fpsN++;if(now<calmT){fpsN=0;fpsT=now}if(now-fpsT>3000){const f=fpsN*1000/(now-fpsT);if(cine){if(document.visibilityState==='visible'&&fpsT)cineStep(f)}else if(cfg.q==='auto'&&document.visibilityState==='visible'&&fpsT&&f<40){if(ratio>1&&tier>0||ratio>.75&&!tier){ratio=Math.max(tier?1:.75,ratio*.8);size()}else if(tier){tier--;applyTier()}}if(!cine&&cfg.q==='auto'&&coarse&&!phone&&!window._up&&f>56&&race?.go&&(window._ok=(window._ok||0)+1)>4){window._up=1;ratio=Math.min(devicePixelRatio,1.6);size()}fpsN=0;fpsT=now}}

/* ---------- menu wiring ---------- */
function menuRider(still){if(!W)return;lockUp();if((W.zone||W.c.hd&&!W.hdB)&&!race)W=world(cur);cineSync();const at=still&&me?me.s:null;clearRiders();me=newR(cfg.name,cleanFit(cfg.fit),0,true);me.s=COURSES[cur].custom?Math.min(60,W.tr.L*.1):W.tr.cs([15,8.4,3.4,2][W.zone??cur]);me.lane=0;if(at===null)camInit=true;else me.s=at}
function choose(i){cur=i;store.set('course',i);const c=COURSES[i];if(c.custom)store.set('course',0);$('cname').textContent=c.name;$('cblurb').textContent=c.blurb;cards();W=world(i);const o=[['auto','Changing'],...[...new Set(c.wx)].map(k=>[k,WX[k].n])];if(!o.some(x=>x[0]===wxPick))wxPick='auto';$('wx').replaceChildren(...o.map(([v,n])=>{const e=document.createElement('option');e.value=v;e.textContent=n;return e}));$('wx').value=wxPick}
libraryWiring();editWiring();
$('rideBtn').onclick=()=>{if(net.kind)leaveNet();startRace({k:cur,laps:+$('laps').value,lv:+$('rivals').value,wx:wxPick})};
$('bikeBtn').onclick=pairBike;$('hrBtn').onclick=pairHR;$('iOk').onclick=()=>$('infoDlg').hidden=true;
$('friendsBtn').onclick=()=>{$('netDlg').hidden=false;net.sig='';netUI()};$('hostBtn').onclick=()=>openNet(true,newCode());$('joinBtn').onclick=()=>{const c=$('joinCode').value.trim().toLowerCase();/^[a-z]{5}$/.test(c)?openNet(false,c):nerr('Codes are five letters.')};$('netClose').onclick=()=>{leaveNet();$('netDlg').hidden=true};$('netGo').onclick=()=>startRace({k:cur,laps:+$('laps').value,lv:+$('rivals').value,wx:wxPick});
$('againBtn').onclick=toMenu;$('tcxBtn').onclick=saveTcx;$('endBtn').onclick=()=>{if(!me||me.fin||!race)return;if(testing)return endRide();const km=x=>(Math.max(0,x)/1000).toFixed(1);$('eTxt').textContent=race.go?`You have done ${km(Math.min(me.s,race.len))} of ${km(race.len)} km. If you end now you keep the distance and XP so far, but miss the finish bonus.`:'The ride has not started yet.';$('endDlg').hidden=false;$('endNo').focus()};
const askOff=()=>{$('endDlg').hidden=true};$('endNo').onclick=askOff;$('endYes').onclick=()=>{askOff();endRide()};
function endRide(){if(me&&!me.fin&&race){sendGrade(0);const r=race;if(!r.go)return toMenu();me.fin=T()-r.t0;const f=me.fin;showDone();$('dTitle').textContent='Ride ended';me.fin=f}}const muteUI=()=>{$('muteBtn').textContent=cfg.sound?'Sound on':'Sound off'};muteUI();$('muteBtn').onclick=()=>{cfg.sound=!cfg.sound;muteUI();audio();setLevels();save(false)};for(const k of['sMus','sFx'])$(k).oninput=()=>{cfg.music=+$('sMus').value;cfg.fx=+$('sFx').value;setLevels()};if(document.fullscreenEnabled||document.webkitFullscreenEnabled){$('fsBtn').hidden=false;$('fsBtn').onclick=()=>{const d=document,e=d.documentElement;(d.fullscreenElement||d.webkitFullscreenElement)?(d.exitFullscreen||d.webkitExitFullscreen).call(d):Promise.resolve((e.requestFullscreen||e.webkitRequestFullscreen).call(e)).then(()=>screen.orientation?.lock?.('landscape')).catch(()=>{})}}$('camPick').replaceChildren(...CAMS.map((n,i)=>{const b=document.createElement('button');b.textContent=n;b.onclick=()=>{setCam(i);$('camPick').hidden=true};return b}));setCam(camMode);$('camBtn').onclick=()=>{$('camPick').hidden=!$('camPick').hidden};$('useBtn').onclick=()=>me&&use(me);
$('wx').onchange=e=>wxPick=e.target.value;accountWiring();chip();linkCloud();setTimeout(stravaStart,0);
$('setBtn').onclick=()=>{$('sName').value=cfg.name;$('sKg').value=cfg.kg;$('sFtp').value=cfg.ftp;$('sBase').value=cfg.base;$('sFeel').value=cfg.feel;$('feelV').textContent=cfg.feel+'%';$('sSteer').checked=cfg.steer;$('sSprint').checked=cfg.sprint;$('sSound').checked=cfg.sound;$('sMus').value=cfg.music;$('sFx').value=cfg.fx;$('sQ').value=cfg.q;$('sWide').checked=store.get('wide',true);stravaUI();sMsg='';$('setDlg').hidden=false};$('sFeel').oninput=e=>$('feelV').textContent=e.target.value+'%';
$('sWide').parentNode.hidden=!TOUCH;$('setOk').onclick=()=>{if($('sWide').checked!==store.get('wide',true)){store.set('wide',$('sWide').checked);dispatchEvent(new Event('resize'))}const q=cfg.q;Object.assign(cfg,{name:$('sName').value.trim().slice(0,16)||cfg.name,kg:clamp(num($('sKg').value,75),35,180),ftp:clamp(num($('sFtp').value,200),60,500),base:clamp(num($('sBase').value,88),60,110),feel:+$('sFeel').value,steer:$('sSteer').checked,sprint:$('sSprint').checked,sound:$('sSound').checked,music:+$('sMus').value,fx:+$('sFx').value,q:$('sQ').value});R_.name=cfg.name;for(const k of SET)R_.set[k]=cfg[k];save();chip();$('setDlg').hidden=true;muteUI();setLevels();if(q!==cfg.q){cineBad=false;cine=wantCine();setQuality();hdGo()}ui();if(!race)menuRider()};
{let id=null,x0=0,l0=0;const PX=e=>ROT?e.clientY:e.clientX;const cv=R.domElement,go=e=>{demo.lane=clamp(l0+(PX(e)-x0)/VW()*13*(shot===3?-1:1),-EDGE,EDGE);touchAt=performance.now()};cv.style.touchAction='none';cv.addEventListener('pointerdown',e=>{$('camPick').hidden=true;if(!race||!me)return;id=e.pointerId;x0=PX(e);l0=me.lane;held=0});addEventListener('pointermove',e=>{if(e.pointerId===id&&Math.abs(PX(e)-x0)>8)go(e)});for(const n of['pointerup','pointercancel'])addEventListener(n,e=>{if(e.pointerId===id)id=null})}
addEventListener('keydown',e=>{if(/INPUT|SELECT/.test(e.target.tagName)||!race)return;if(!$('endDlg').hidden){if(e.key==='Escape')askOff();return}keys[e.key]=true;if(e.key.startsWith('Arrow')||e.key===' ')e.preventDefault();if(e.repeat)return;if(e.key===' ')use(me);if(e.key==='c'){setCam(camMode+1);say(CAMS[camMode],900)}if(/^[0-9]$/.test(e.key)){setCam((+e.key+9)%10);say(CAMS[camMode],900)}});addEventListener('keyup',e=>keys[e.key]=false);addEventListener('blur',()=>{for(const k in keys)keys[k]=false});
document.querySelectorAll('#pad button').forEach(b=>{const k={up:'ArrowUp',dn:'ArrowDown',lt:'ArrowLeft',rt:'ArrowRight'}[b.dataset.k];b.oncontextmenu=e=>e.preventDefault();b.onpointerdown=()=>{keys[k]=true;if(k==='ArrowUp'||k==='ArrowDown')demo.w=clamp(demo.w+(k==='ArrowUp'?10:-10),0,1200)};b.onpointerup=b.onpointerleave=b.onpointercancel=()=>keys[k]=false});
if(LOCAL_TEST)window.__t={squad,PELOTON,cam,TT,mk:makeRider,NXT:()=>NX,chainWork,chainTake,log(n){for(let i=0;i<n;i++)log.push([200,90,140,i*8,5+i*.01])},orient,setCam,CAMS,tv,get shot(){return shot},place,demo,keys,get me(){return me},get race(){return race},get bots(){return bots},get W(){return W},OBJ,line,check,uToS,sToU,makeLand,scene,THREE,buildWorld,lineAt:u=>{const l=line(),i=Math.round(uToI(u)),a=l.q[i],b=l.q[i+1],d=Math.hypot(b.x-a.x,b.z-a.z);return[a.x,a.z,-(b.z-a.z)/d,(b.x-a.x)/d]},COURSES,readTrack,toLine,compile,addCourse,cards,editOpen,stage,surfAt,get E(){return E},get ED(){return ED},set admin(v){isAdmin=v},get RT(){return RT},bike,net,remotes,startRace,choose,menuRider,parseFTMS,parseCPS,parseTacx,simBytes,tcx,use,cfg,step,get R(){return R},SP,get RG(){return RG},testTune,soundStep,get AC(){return AC},audio,get R_(){return R_},get book(){return book},bank,rideXP,levelOf,garage,wxAt,WX,set wx(v){wxPick=v},get step(){return step},get tier(){return tier},set tier(v){tier=v;applyTier()},cam,scene,get camMode(){return camMode},set camMode(v){camMode=v}};
@@LOG@@
await Promise.race([document.fonts.load('800 40px "Saira Condensed"').catch(()=>{}),new Promise(r=>setTimeout(r,2500))]);
const TESTHD=LOCAL_TEST;await frontDoor();async function showHD(){const v=$('veil');$('veilN').textContent='Stormglass Pass';$('veilS').textContent='Getting the snow ready…';v.classList.add('on');await new Promise(r=>setTimeout(r,450));try{if(!race&&cur===1&&$('garage').hidden&&$('edit').hidden){choose(1);menuRider();await warm(9000);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r))))}}finally{v.classList.remove('on')}}
function hdGo(){if(TESTHD||tier>0)loadHD().then(()=>{cards();if(!race&&W&&$('garage').hidden&&$('edit').hidden&&cur===1&&!W.hdB)showHD()}).catch(e=>{console.warn('hd',e.message);if(e.pack)say(packSays(e),9000)})}
try{const pg=setInterval(()=>$('loadT').textContent=`Getting the riders and the roads… ${Math.round(((packGot.world||0)+(packGot.riders||0))*50)}%`,200);try{await loadTex()}finally{clearInterval(pg)}$('loadT').textContent='Growing the trees…';await new Promise(r=>setTimeout(r,30));$('loadT').textContent='Growing the trees and dressing the riders…';await Promise.all([loadPlants(),loadBody(),loadCrowd()]);setQuality();choose(cur);menuRider();ui();hdGo();requestAnimationFrame(frame);$('loadT').textContent='Painting the scene…';await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r))));$('load').style.opacity=0;setTimeout(()=>$('load').remove(),450)}catch(e){console.error(e);$('loadT').textContent=e.pack?packSays(e):'This device could not start the 3D view.'}
