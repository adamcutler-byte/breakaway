/* ---------- the rivals: invented riders, each with a body, an engine and a way of riding ----------
   kg, cm: body. vo2: ml/kg/min, how fast they recover and how well they last. mus: kg of muscle, the size of their sprint and reserves.
   tier: 0 faster than you, 1 about level, 2 slower. up: +1 pure climber, -1 pure power rider. dn: drag downhill, lower is braver. */
const PELOTON=[
['Luca Bellandro','Climber',58,172,86,26,0,1,1.07],['Casper Dalgrund','Time trialist',79,188,82,38,0,-.7,.95],['Mateo Arrizaval','All-rounder',66,178,84,32,0,.2,.98],['Bram Hoekveen','Rouleur',77,187,80,39,0,-.6,.94],['Eloi Garrabou','Climber',61,175,85,28,0,.8,1.04],
['Jonas Vestergrun','Puncheur',65,177,80,33,1,.35,.97],['Rory Pennhallow','Time trialist',74,185,79,35,1,-.5,.96],['Kenji Morisaka','Climber',57,169,82,26,1,1,1.08],['Tomas Hradel','All-rounder',70,181,79,34,1,0,.99],['Kofi Asantu','Sprinter',78,183,75,42,1,-.9,.95],
['Dario Moscardo','Sprinter',82,184,73,44,2,-1,.95],['Finn Ostrand','Rouleur',80,190,75,39,2,-.6,.96],['Thibaut Marchen','Puncheur',67,176,76,34,2,.3,.98],['Callum Airdrie','Climber',60,174,79,27,2,.9,1.06],['Nils Overgard','Sprinter',76,182,74,41,2,-.8,.97]
].map(([name,type,kg,cm,vo2,mus,tier,up,dn])=>({name,type,kg,cm,vo2,mus,tier,up,dn,
 cda:.31*Math.pow(cm/180,.725)*Math.pow(kg/75,.425)*(type==='Time trialist'?.95:1),      // drag grows with body size
 tank:mus*210,                                                                           // joules to spend above their steady pace: a few minutes' hard climbing
 snap:clamp((mus-26)/18,0,1)}));
/* who turns up is worked out from the race number, so everyone in a shared race sees the same riders */
const seeded=id=>{let a=(Math.floor(id)%4294967296)>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};
let sqId=null,sqN=0,sq=[];
function squad(id,n){if(sqId===id&&sqN===n)return sq;const r=seeded(id),out=[];for(const t of n>4?[0,1,2,0,1,2]:[0,1,2,1]){const free=PELOTON.filter(p=>p.tier===t&&!out.some(q=>q.p===p)),mate=out.find(q=>q.p.tier===t),far=mate?free.filter(p=>Math.abs(p.up-mate.p.up)>.55):free,L=far.length?far:free;out.push({p:L[Math.floor(r()*L.length)],c:[mate?1.05:1.1,mate?.97:1.01,mate?.87:.93][t]*(.985+r()*.03)})}sqId=id;sqN=n;return sq=out.slice(0,n)}
/* how hard a rider works for the slope: everyone presses on uphill and eases off down it, climbers most of all */
const effort=(up,g)=>1+clamp(g*2,-.4,.1)+up*clamp((g-.015)*1.6,-.05,.08);
/* steady speed and total time for a given power over a course's slopes */
function steady(P,m,cda,g){let lo=.3,hi=27;for(let i=0;i<22;i++){const v=(lo+hi)/2;(m*9.81*(g+.0042)+.6125*cda*v*v)*v>P*.975?hi=v:lo=v}return lo}
const slopes=(tr,N=900)=>{const B=new Map(),q={p:V(),t:V(),r:V()};for(let i=0;i<N;i++){const k=Math.round(tr.at((i+.5)/N*tr.L,0,q).g*200);B.set(k,(B.get(k)||0)+1/N)}return[...B].map(([k,w])=>[k/200,w])};
const rideTime=(P,m,cda,up,dn,S,len)=>S.reduce((t,[g,w])=>t+w*len/steady(P*effort(up,g),m,cda*(g<-.02?dn:1),g),0);
/* the share of FTP that can be held for a ride of this length: more for five minutes, less for three hours */
const holdFor=s=>clamp(1.19-.1*Math.log(Math.max(s,240)/600),.8,1.08);
/* each rival's steady power: what their own body needs to match you riding at c times your own target on this course */
function form(bots,lv,tr,len,kit){const S=slopes(tr),cm=me.kg+kit(me).kg,cd=.31*kit(me).cda;let P0=cfg.ftp*lv*.965;/* attacks, sprints and shelter in the bunch make up the rest */P0*=holdFor(rideTime(P0,cm,cd,0,1,S,len));
 const climb=S.reduce((a,[g,w])=>a+Math.max(0,g)*w*1000,0),hilly=clamp((climb-22)/25,-1,1);
 for(const b of bots){const k=kit(b),m=b.kg+k.kg,cda=b.cda*k.cda,want=rideTime(P0*b.c*(1+(hilly>0?.08:.04)*b.p.up*hilly),cm,cd,0,1,S,len);let lo=40,hi=700;for(let i=0;i<20;i++){const P=(lo+hi)/2;rideTime(P,m,cda,b.p.up,b.p.dn,S,len)>want?lo=P:hi=P}b.pace=lo;b.mass=m;b.drag=cda;
  let T_=0,E_=0;for(const[g,w]of S){const e=effort(b.p.up,g),t=w*len/steady(lo*e,m,cda*(g<-.02?b.p.dn:1),g);T_+=t;E_+=t*e}
  b.cp=E_/T_;b.cap=b.tank=Math.min(b.p.tank,lo*T_*.035)}}   // cp: the average effort they can hold here. cap: short rides leave less to spend

/* whose wheel to sit on: someone just ahead, or about to come past, at a speed this rider can live with */
const WHEEL=3.2;
function findWheel(b,most,slow=0){let best=null,bs=1e9;for(const o of all()){if(o===b||o.fin||o.wheel===b||o.v<Math.max(1.5,slow))continue;const d=o.s-b.s,dv=o.v-b.v;if(bots.some(q=>q!==b&&q.wheel===o&&(q.s-o.s>-9&&(q.s>b.s||o.s-q.s<6))))continue; // that wheel is taken: join the back of the line
  if(d<(b.rest&&b.g<.03?-150:-14)||d>40||d<1.5&&dv<.15&&!b.rest||holdW(b,o.v)>most)continue;
  const sc=(d<1.5?12-d*.3:Math.abs(d-WHEEL))+(o===b.wheel?-8:0);if(sc<bs){bs=sc;best=o}}return best}
/* waiting for a rider behind: the further back they are, the more this one sits up */
const gapAhead=(b,o)=>b.rest?b.g>.03?.9:clamp(.8-(b.s-o.s)*.005,.45,.8):.85;
/* watts to hold a speed here in someone's shelter */
const holdW=(b,v)=>v*(b.mass*9.81*(b.g+.0042+(b.air||0))+.6125*b.drag*.7*v*v)/.975;
/* a rival's legs, moment to moment */
function legs(b,g,t,el,dt,left){const p=b.p,full=b.tank/b.cap;let e=effort(p.up,g);b.g=g;b.flat=(b.flat||0)+(Math.abs(g)<.025?dt:-dt*4);b.flat=clamp(b.flat,0,8);
 if(g>.03&&p.up<0)e+=.15*-p.up/(1+el/1800);                                                         // big riders go too deep on climbs to stay in touch
 const mine=p.up>.25?g>.035:p.up<-.25?Math.abs(g)<.02:g>.01&&g<.05;                     // is this their sort of road?
 if(b.kick>t)e*=1.1+.12*p.snap;else if(mine&&full>.85&&t>(b.kickAt??=t+15+Math.random()*40)){b.kick=t+10+Math.random()*12;b.kickAt=t+70+Math.random()*90}
 if(left<300)e*=1+(.1+.45*p.snap)*full;
 e*=1+.025*Math.sin(t*.13+b.ph)+.02*Math.sin(t*.5+b.ph*3);
 const last=1-Math.max(0,el-2400)/3600*(86-p.vo2)*.006,cp=b.pace*last*b.cp*1.03;
 /* tired: ease right off until the legs come back. climbers also hide on the flat, whatever their legs are like */
 b.up_=(b.up_||0)+(g>.03?dt:0);
 if(g<.012&&b.up_>0){if(b.up_>35&&left>600&&(p.up<.1||full<.5)){b.rest=true;b.tank=Math.min(b.tank,b.cap*clamp(.45+.3*p.up,.12,.5))}b.up_=0} // over the top with heavy legs, the big riders worst of all
 if(full<.1&&left>600)b.rest=true;else if(b.rest&&(full>(b.wheel?.9:.75)||left<300)){b.rest=false;b.fresh=true}
 const was=b.wheel;if(b.rest)b.wheel=findWheel(b,cp*.97);
 else if(b.kick>t||left<600||mine&&full>.5||t<(b.solo||0))b.wheel=null;
 else{/* not their sort of road: sit in with anyone going nearly as fast, for a while */
  const w=findWheel(b,cp*1.05,steady(b.pace*e,b.mass,b.drag,g)*(p.up>.25&&b.flat>4?.84:.88));b.wheel=w&&w.s-b.s>1&&w.s-b.s<30?w:null;
  if(b.wheel){b.sat=(b.sat||0)+dt;if(b.sat>80+b.ph*6){b.sat=0;b.solo=t+25}}else b.sat=Math.max(0,(b.sat||0)-dt)}
 if(was&&!b.wheel&&b.fresh){b.goal=clamp(was.lane+(was.lane>0?-1.3:1.3),-3.4,3.4);b.next=t+8}
 if(b.fresh&&mine&&!b.wheel){b.fresh=false;b.kick=t+12;b.kickAt=t+70+Math.random()*60}   // recovered, and the road suits: go again
 if(!b.rest&&!mine&&left>600&&!b.wheel&&all().some(o=>o!==b&&b.s-o.s>1&&b.s-o.s<40))e*=.93;   // not their road and someone on their wheel: no hurry to pull
 const d=me.fin?0:me.s-b.s;e*=1+clamp((d-Math.sign(d)*Math.min(Math.abs(d),300))/4000,-.04,.04); // far apart only: a nudge, so the race stays a race
 let P=b.pace*last*e;if(b.rest)P=Math.min(P,cp*(g>.03?.95-.05*p.snap:.86-.1*p.snap));
 if(b.wheel){const o=b.wheel,gap=o.s-b.s;if(gap>1){const want=o.v+clamp((gap-WHEEL)*.3,-1.2,1.3);P=clamp(holdW(b,Math.max(1,b.v))+b.mass*(want-b.v)*.7*Math.max(b.v,2),b.pace*.25,cp*(b.rest?.97:1.03))}else P*=gapAhead(b,o)}
 if(b.tank<=0)P=Math.min(P,cp);
 const fit=1+(p.vo2-78)*.02;                                                           // a bigger engine refills sooner
 b.tank=clamp(b.tank+(b.rest?b.cap*fit/(g>.03?210:b.wheel?80:150):P>cp?cp-P:(cp-P)*.45*fit)*dt,0,b.cap);return P}
