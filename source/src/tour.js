/* ---------- roads made of stages: the Grand Tour's four worlds, or the sections of a long custom route ---------- */
const ZN=COURSES.filter(c=>!c.tour),TOUR=COURSES.find(c=>c.tour);
{let L=0;const ST=ZN.map((c,k)=>{const o={off:L,b0:L,len:c.tr.L,up:c.tr.gain,max:c.tr.max,k};L+=c.tr.L;return o}),off=ST.map(s=>s.off),zone=u=>{let k=ST.length-1;while(k&&u<off[k])k--;return k},at=(s,l,o)=>{const u=mod(s,L),k=zone(u);return ZN[k].tr.at(u-off[k],l,o)};
 TOUR.tr={L,off,ST,zone,at,loop:true,P:ZN.flatMap(c=>c.tr.P),gain:ZN.reduce((a,c)=>a+c.tr.gain,0),max:Math.max(...ZN.map(c=>c.tr.max)),seg:null,g:s=>at(s).g,spec:k=>ZN[k]}}
/* where a distance falls: which stage, and the distance at which that stage's own zero lies */
function stage(s){const T_=COURSES[cur].tr,ST=T_.ST,laps=race?.len?Math.max(1,Math.round(race.len/T_.L)):1e9;if(s<0)return[0,ST[0].b0];const lap=Math.min(laps-1,Math.floor(s/T_.L))*T_.L,k=s-lap>=T_.L?ST.length-1:T_.zone(s-lap);return[k,lap+ST[k].b0]}
function world(i,s=0){const c=COURSES[i],T_=c.tr;if(!T_.ST)return buildWorld(c);const was=cur;cur=i;const[k,base]=stage(s);cur=was;return wrapW(c,k,base,buildWorld(T_.spec(k)))}
function wrapW(c,k,base,w){const T_=c.tr,z=w.c,zt=z.tr,b0=T_.ST[k].b0;w.zone=k;
 w.tr={...zt,L:T_.L,zL:zt.L,base,seg:c.tour?zt.seg.map(x=>x+b0):z.seg?T_.seg:null,at(d,l,o){const a=zt.at(d-w.tr.base,l,o);if(T_.win){a.g=d<0||d>T_.L?0:T_.g(Math.min(d,T_.L-.01));return a}if(race&&T_.ST.length>1){const[j,b]=stage(d);if(j!==k||b!==w.tr.base){a.g=T_.g(d);a.c=0}}return a}};
 for(const g of[...w.gates,...w.sparks]){g.x=g.s;g.s+=b0}return w}
const loc_=s=>{const t=W.tr,L=t.zL||t.L;return t.open?s-(t.base||0):mod(s-(t.base||0),L)};
/* riders on another stage are out of sight */
const inView=r=>W.zone===undefined||!race||r===me||COURSES[cur].tr.ST.length===1||(COURSES[cur].tr.win?Math.abs(r.s-me.s)<1000:Math.abs(r.s-me.s)<110||stage(r.s)[1]===W.tr.base);
const surfAt=s=>COURSES[cur].tr.surfAt?.(s)||'tarmac';
let swapping=false;const veil=(on,k)=>{const v=$('veil');if(on){const c=COURSES[cur],s=c.tr.ST[k],info=`${(s.len/1000).toFixed(1)} km, ${Math.round(s.up)} m up, ${Math.max(0,s.max*100).toFixed(0)}% at the steepest`;$('veilN').textContent=c.tour?ZN[k].name:`${(Math.max(0,race.len-me.s)/1000).toFixed(1)} km to go`;$('veilS').textContent=c.tour?`Stage ${k+1} of ${ZN.length}, ${info}`:`Next: ${info}`}v.classList.toggle('on',on)};
/* ---- long recorded rides: the next stretch is made in spare moments while you ride, then takes over without a flicker ---- */
let NX=null;const trash=[];
function chainDrop(){if(!NX)return;scene.remove(NX.G);trash.push({l:[...NX.G.children],f:NX.w?.free||[]});NX=null}
function chainWork(ms){if(NX.w)return;const t0=performance.now(),keep_=seed;seed=NX.seed;let r;do r=NX.gen.next();while(!r.done&&performance.now()-t0<ms);NX.seed=seed;seed=keep_;NX.most=Math.max(NX.most||0,performance.now()-t0);if(r.done){const w=NX.w=r.value;NX.up=w.G.children.filter(o=>o.isMesh||o.isPoints||o.isGroup);NX.vis=new Map(w.G.children.map(o=>[o,o.visible]));for(const o of w.G.children)o.visible=false;scene.add(w.G);NX.tx=[w.field,w.shade]}}
/* hand its shapes and pictures to the graphics chip a few at a time: drawn with nothing in them, so none of this shows */
function chainLoad(){for(const o of NX.now||[]){o.visible=false;o.frustumCulled=o.userData.fc;const g=o.geometry;if(g)g.setDrawRange(0,Infinity)}NX.now=null;if(NX.tx.length){R.initTexture(NX.tx.pop());return}const b=[];let v=0;while(NX.up.length&&b.length<40&&v<24000){const o=NX.up.pop();if(!o.geometry||o.geometry.userData.shared)continue;v+=o.geometry.attributes.position?.count||0;o.userData.fc=o.frustumCulled;o.frustumCulled=false;o.geometry.setDrawRange(0,0);o.visible=true;b.push(o)}if(b.length)NX.now=b;else NX.ready=true}
function chainTake(){const old=W,c=COURSES[cur];while(!NX.w)chainWork(1e9);while(!NX.ready){NX.tx.length=0;NX.up.length=0;chainLoad()}const n=NX;NX=null;for(const[o,v]of n.vis)o.visible=v;scene.remove(G);trash.push({l:[...G.children],f:old.free||[]});G=n.w.G;n.w.take?.(old);W=wrapW(c,n.k,c.tr.ST[n.k].b0,n.w);W.tier?.();W.took=n.most}
function chainStep(){if(trash.length){const q=trash[0];for(let i=0;i<14&&q.l.length;i++){const o=q.l.pop(),g=new THREE.Group();g.add(o);dropWorld(g)}if(!q.l.length){q.f.forEach(f=>f.dispose());trash.shift()}}
 const ST=COURSES[cur].tr.ST,k=W.zone+1;if(k>=ST.length||me.fin)return;const left=ST[k].off-me.s;if(!NX){if(!race.go||T()-race.t0<8||trash.length)return;NX={k,G:new THREE.Group(),seed:4242};NX.gen=buildGen(COURSES[cur].tr.spec(k),NX.G,W)}
 if(!NX.w)chainWork(left<me.v*45?12:cine?7:4);else if(!NX.ready)chainLoad();if(NX.ready?left<=0:left<-820)chainTake()}
function tourStep(){if(race&&me&&COURSES[cur].tr.win&&W.zone!==undefined){if(COURSES[cur].tr.ST.length>1)chainStep();return}if(W.zone===undefined||!race||!me||swapping)return;const c=COURSES[cur],one=c.tr.ST.length===1;if(one){W.tr.base=stage(me.s)[1];return}if(me.fin)return;const next=stage(me.s+Math.max(6,me.v*1.1));if(next[1]!==W.tr.base&&me.s<race.len){veil(true,next[0]);swapping=true;const rc=race,stop=()=>{swapping=false;veil(false)};
  /* wait for the road to reach the join and the veil to close, then build; time and riders carry on, and the lost seconds are ridden straight after */
  const go=()=>{if(race!==rc||!me||me.fin)return stop();if(stage(me.s)[1]===W.tr.base)return setTimeout(go,60);
   requestAnimationFrame(()=>setTimeout(()=>{if(race!==rc||!me)return stop();const t0_=T();try{W=world(cur,me.s)}catch(e){console.error(e)}camInit=true;tv.next=0;post=null;if(c.tour)me.sg=undefined;
    if(bike.on)bike.last=bike.cadAt=performance.now();for(let left=Math.min(25,T()-t0_);left>0&&race===rc;left-=.034)step(.034);last=performance.now();
    requestAnimationFrame(()=>requestAnimationFrame(()=>{last=performance.now();stop();if(race===rc&&c.tour)say(ZN[W.zone].name,2200)}))},40))};setTimeout(go,420)}}
