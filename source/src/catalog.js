/* ---------- garage catalogue: [name, level it unlocks at, extra] ---------- */
const COLS=['#ff4d2e','#ffd23f','#21c7a8','#3d8bff','#f25fa8','#f4f4f4','#8f5bff','#7ac943','#9be8d0','#1d2a5c','#e0b04a','#b4663c'];
const CAT={
 jersey:[['Club',1],['Twin band',1],['Sash',2],['Fade',3],['Hoops',5],['Polka',6],['Chevron',8],['Harlequin',10],['Halves',12],['Contour',15],['Slipstream',18],['Neon grid',21],['Champion',25]],
 c1:[['Red',1],['Yellow',1],['Teal',1],['Blue',1],['Pink',1],['White',1],['Violet',1],['Green',1],['Mint',3],['Midnight',5],['Gold',10],['Copper',14]],
 bike:[['Classic',1,{kg:8.6,cda:1,d:'Round tubes, honest ride'}],['Col',4,{kg:6.8,cda:1,d:'Featherweight for climbs'}],['Grit',7,{kg:8.4,cda:1.01,grip:1,d:'Fat tyres. Shrugs off rain and snow'}],['Rapier',11,{kg:7.7,cda:.972,d:'Deep aero tubes, quick on the flat'}],['Halcyon',17,{kg:6.9,cda:.978,d:'Light and slippery'}],['Lumen',23,{kg:7,cda:.972,d:'Lit from within'}]],
 paint:[['Red',1],['Yellow',1],['Teal',1],['Blue',1],['Pink',1],['White',1],['Violet',1],['Green',1],['Mint',3],['Midnight',5],['Gold',10],['Copper',14],['Raw carbon',9]],
 wheels:[['Alloy 25',1,{cda:1}],['Carbon 45',2,{cda:.994}],['Aero 65',9,{cda:.988}],['Tri-blade',13,{cda:.985}],['Rear disc',19,{cda:.98}],['Halo',22,{cda:.985}]],
 helmet:[['Vento',1],['Glide',4],['Hairnet',7],['Bullet',16],['None',1]],
 glasses:[['Ridge, smoke',1],['Sprint, ember mirror',2],['Breakline, ice mirror',6],['Summit, violet mirror',12],['Tandem, amber',20],['None',1]],
 socks:[['White',1],['Black',1],['Match jersey',2],['Stripes',5],['Neon',11]],
 body:[['Build A',1],['Build B',1]],tone:[['1',1],['2',1],['3',1],['4',1],['5',1],['6',1]],hair:[['Black',1],['Brown',1],['Blond',1],['Red',1],['Grey',1]],cut:[['Short',1],['Swept',1],['Ponytail',1],['Shaved',1]]};
const SLOTS=['body','tone','hair','jersey','c1','bike','paint','wheels','helmet','glasses','socks','cut'],MAXL=30;
const need=l=>250+150*(l-1),levelOf=xp=>{let l=1;while(l<MAXL&&xp>=need(l)){xp-=need(l);l++}return{l,xp,of:need(l)}};
const cleanFit=(f,l=MAXL)=>Object.fromEntries(SLOTS.map((k,i)=>{const v=clamp(Math.floor(num(Array.isArray(f)?f[i]:f?.[k])),0,CAT[k].length-1);return[k,CAT[k][v][1]<=l?v:0]}));
const packFit=f=>SLOTS.map(k=>f[k]);
const botFit=i=>cleanFit([i%2?1:0,[3,0,2,1,4,0,2][i%7],[0,2,1,0,0,4,1][i%7],[1,2,4,6,3,5,7][i%7],(i+1)%8,[0,3,1,0,4,2,1][i%7],[1,12,3,5,2,9,4][i%7],[1,2,1,0,4,3,1][i%7],[0,1,0,1,3,0,1][i%7],[0,1,2,0,3,1,2][i%7],i%4,[0,2,1,2,3,0,1][i%7]]);
