/* ---------- artwork files: riders.pack, world.pack and stormglass.pack sit beside index.html ----------
   each is asked for by the fingerprint this version was built with, kept on the device, and checked before use,
   so an update only fetches what changed and a forgotten upload is named instead of looking broken */
const PACKV=@@PACKV@@,packGot={};
const packErr=(n,why)=>Object.assign(Error(why),{pack:n+'.pack',why});
const packSum=async b=>crypto.subtle?[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].slice(0,6).map(x=>x.toString(16).padStart(2,'0')).join(''):'';
async function packDown(r,n){const all=+r.headers.get('content-length')||0;if(!r.body?.getReader)return r.arrayBuffer();const rd=r.body.getReader(),L=[];let t=0;for(;;){const{done,value}=await rd.read();if(done)break;L.push(value);t+=value.length;packGot[n]=all?Math.min(1,t/all):0}const o=new Uint8Array(t);let k=0;for(const c of L){o.set(c,k);k+=c.length}return o.buffer}
const packs={};function getPack(n){return packs[n]??=(async()=>{const v=PACKV[n],u=n+'.pack?v='+v,good=async b=>{const s=await packSum(b);return !s||s===v};let C=null;
 try{C=await caches.open('breakaway-packs');const h=await C.match(u);if(h){const b=await h.arrayBuffer();if(await good(b)){packGot[n]=1;return b}await C.delete(u)}}catch{}
 let why='offline';for(let i=0;i<3;i++){let r;try{r=await fetch(u,i?{cache:'reload'}:{})}catch{why='offline';await new Promise(f=>setTimeout(f,700*(i+1)));continue}
  if(!r.ok){why=r.status===404?'missing':'offline';if(why==='missing')break;continue}
  let b;try{b=await packDown(r,n)}catch{why='offline';continue}
  if(await good(b)){packGot[n]=1;if(C)(async()=>{try{await C.put(u,new Response(b.slice(0)));for(const k of await C.keys())if(k.url.includes('/'+n+'.pack')&&!k.url.endsWith('v='+v))await C.delete(k)}catch{}})();return b}why='old'}
 throw packErr(n,why)})().catch(e=>{delete packs[n];throw e})}
/* a pack of named files: a short list at the front, then the files themselves */
async function openPack(n){const b=await getPack(n),d=new DataView(b);if(d.getUint32(0)!==0x42575932)throw packErr(n,'old');const l=d.getUint32(4,true),h=JSON.parse(new TextDecoder().decode(new Uint8Array(b,8,l))),at=8+l,f=k=>{const[o,s]=h.f[k];return new Uint8Array(b,at+o,s)};
 return{h,bytes:f,img:async(k,type)=>{const i=new Image();i.src=URL.createObjectURL(new Blob([f(k)],{type}));await i.decode();return i},unzip:k=>new Response(new Blob([f(k)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()}}
const packSays=e=>({old:`${e.pack} is from a different version of the game. Whoever runs the game needs to upload the one that goes with version ${VER}.`,missing:`${e.pack} is missing. Whoever runs the game needs to upload it next to index.html.`,offline:location.protocol==='file:'?'Open the game from its web address, not as a file.':`Could not fetch ${e.pack}. Check the internet, then reload the page.`})[e.why];
const worldP=openPack('world'),ridersP=openPack('riders');worldP.catch(()=>{});ridersP.catch(()=>{});
