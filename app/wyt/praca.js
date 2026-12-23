/* Wycinanie tła w tle (Web Worker), wszystko na telefonie: 1) twarz (YuNet), 2) kadr jak u reszty graczy, 3) postać (MODNet), 4) zapis WebP.
   Wynik: 520×600, środek oczu w (260, 162), wielkość głowy jak na zdjęciach ósemki. */
'use strict';
// Modele leżą jako tekst base64 (.b64.txt), bo strona artefaktu nie serwuje plików .onnx. BIN = rozmiar po rozkodowaniu.
const V='1',CACHE='zs-wyt-'+V,BIN={'yunet.onnx':322906,'ort-wasm-simd.wasm':10595041,'modnet16.onnx':12979476,'webp_enc.wasm':281261};
const OW=520,OH=600,EX=260,EY=162,PAD=60; // PAD = zapas wokół kadru, żeby model widział kontekst
const say=(k,o,t)=>postMessage({k,...o},t||[]);
const buf={};
const plik=n=>n.endsWith('.onnx')?n.replace('.onnx','.b64.txt'):n,waga=n=>n.endsWith('.onnx')?Math.ceil(BIN[n]/3)*4:BIN[n];
function zb64(u,len){const o=new Uint8Array(len),T=new TextDecoder(),K=1<<18;let p=0;for(let i=0;i<u.length;i+=K){const s=atob(T.decode(u.subarray(i,i+K)));for(let j=0;j<s.length;j++)o[p++]=s.charCodeAt(j)}if(p!==len)throw Error('rozmiar b64');return o.buffer}
async function get(name,on){const LEN=waga(name);let c=null;try{c=await caches.open(CACHE);const r=await c.match(name);if(r){const b=await r.arrayBuffer();if(b.byteLength===BIN[name]){on(LEN);return b}}}catch(e){c=null}
  const r=await fetch(plik(name)+'?v='+V);if(!r.ok)throw Error('plik '+name+' '+r.status);let b;
  if(r.body&&r.body.getReader){const rd=r.body.getReader(),out=new Uint8Array(LEN);let n=0;for(;;){const {done,value}=await rd.read();if(done)break;if(n+value.length>out.length)throw Error('rozmiar '+name);out.set(value,n);n+=value.length;on(n)}if(n!==out.length)throw Error('rozmiar '+name);b=out.buffer}
  else{b=await r.arrayBuffer();if(b.byteLength!==LEN)throw Error('rozmiar '+name);on(b.byteLength)}
  if(LEN!==BIN[name])b=zb64(new Uint8Array(b),BIN[name]);
  if(c)try{await c.put(name,new Response(b.slice(0)))}catch(e){}
  return b}
async function load(){const names=Object.keys(BIN),tot=names.reduce((a,n)=>a+waga(n),0),got={};let last=0;
  await Promise.all(names.map(async n=>{buf[n]=await get(n,v=>{got[n]=v;const p=Object.values(got).reduce((a,b)=>a+b,0)/tot;if(p-last>.01||p===1){last=p;say('pobieranie',{p})}})}));
  const f0=self.fetch.bind(self);self.fetch=(u,o)=>String(u&&u.url||u).includes('ort-wasm')?Promise.resolve(new Response(buf['ort-wasm-simd.wasm'],{headers:{'Content-Type':'application/wasm'}})):f0(u,o);
  importScripts('ort.wasm.min.js?v='+V,'webp_enc.js?v='+V);ort.env.wasm.numThreads=1;ort.env.wasm.simd=true;ort.env.wasm.proxy=false}
const sess=n=>ort.InferenceSession.create(new Uint8Array(buf[n]),{executionProviders:['wasm'],enableMemPattern:false,enableCpuMemArena:false});

/* wycinek zdjęcia (x,y,w,h w pikselach źródła, może wystawać) → w×h, uśrednianie przy zmniejszaniu */
function sample(S,x0,y0,k,W,H){const {data:d,width:sw,height:sh}=S,o=new Float32Array(W*H*3),ins=new Uint8Array(W*H),n=Math.max(1,Math.min(6,Math.ceil(k)));
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){let r=0,g=0,b=0;const cx=x0+(x+.5)*k,cy=y0+(y+.5)*k;ins[y*W+x]=cx>=0&&cy>=0&&cx<sw&&cy<sh?1:0;
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){let u=x0+(x+(i+.5)/n)*k-.5,v=y0+(y+(j+.5)/n)*k-.5;u=u<0?0:u>sw-1?sw-1:u;v=v<0?0:v>sh-1?sh-1:v;const a=u|0,c=v|0,fu=u-a,fv=v-c,a1=a+1<sw?a+1:a,c1=c+1<sh?c+1:c,
      p=(c*sw+a)*4,q=(c*sw+a1)*4,s=(c1*sw+a)*4,t=(c1*sw+a1)*4,A=(1-fu)*(1-fv),B=fu*(1-fv),C=(1-fu)*fv,D=fu*fv;r+=d[p]*A+d[q]*B+d[s]*C+d[t]*D;g+=d[p+1]*A+d[q+1]*B+d[s+1]*C+d[t+1]*D;b+=d[p+2]*A+d[q+2]*B+d[s+2]*C+d[t+2]*D}
    const z=(y*W+x)*3,m=n*n;o[z]=r/m;o[z+1]=g/m;o[z+2]=b/m}
  return {rgb:o,ins}}

async function face(S){const k=Math.max(S.width,S.height)/320,W=Math.ceil(S.width/k/32)*32,H=Math.ceil(S.height/k/32)*32,{rgb,ins}=sample(S,0,0,k,W,H),t=new Float32Array(3*W*H),N=W*H;
  for(let i=0;i<N;i++)if(ins[i]){t[i]=rgb[i*3+2];t[N+i]=rgb[i*3+1];t[2*N+i]=rgb[i*3]}
  const s=await sess('yunet.onnx'),r=await s.run({[s.inputNames[0]]:new ort.Tensor('float32',t,[1,3,H,W])}),L=[];
  for(const q of [8,16,32]){const w=W/q,c=r['cls_'+q].data,o=r['obj_'+q].data,b=r['bbox_'+q].data,p=r['kps_'+q].data;
    for(let i=0;i<c.length;i++){const v=Math.sqrt(c[i]*o[i]);if(!(v>=.6))continue;const cx=i%w,cy=i/w|0,z=q*k,P=j=>[(p[i*10+j*2]+cx)*z,(p[i*10+j*2+1]+cy)*z],fw=Math.exp(b[i*4+2])*z,fh=Math.exp(b[i*4+3])*z;
      L.push({v,w:fw,h:fh,x:(b[i*4]+cx)*z,y:(b[i*4+1]+cy)*z,a:P(0),b:P(1)})}}
  await s.release();
  // największa pewna twarz bliżej środka
  L.forEach(f=>f.r=f.v*f.h*(1-.5*Math.abs(f.x/S.width-.5)));return L.sort((a,b)=>b.r-a.r)[0]||null}

function box(a,W,H,r){const t=new Float32Array(a.length),o=new Float32Array(a.length);
  for(let y=0;y<H;y++){let s=0;for(let x=-r;x<W;x++){if(x+r<W)s+=a[y*W+x+r];if(x-r-1>=0)s-=a[y*W+x-r-1];if(x>=0)t[y*W+x]=s}}
  for(let x=0;x<W;x++){let s=0;for(let y=-r;y<H;y++){if(y+r<H)s+=t[(y+r)*W+x];if(y-r-1>=0)s-=t[(y-r-1)*W+x];if(y>=0)o[y*W+x]=s}}
  return o}

async function cut(S,f,z=1){
  f=f||await face(S);if(!f)return {brak:'twarz'};
  const ex=(f.a[0]+f.b[0])/2,ey=(f.a[1]+f.b[1])/2,ed=Math.hypot(f.b[0]-f.a[0],f.b[1]-f.a[1]);
  // skala jak u ósemki: rozstaw oczu 85 px, wysokość twarzy 236 px przy 520 px szerokości
  const k=z/Math.sqrt(85/Math.max(ed,f.h*.25)*(236/f.h));
  if(f.h<60)return {brak:'mala'};
  const W=Math.round((OW+2*PAD)/32)*32,H=Math.round((OH+PAD)/32)*32+32,px=(W-OW)/2|0,py=PAD; // kadr + zapas
  const {rgb,ins}=sample(S,ex-(EX+px)*k,ey-(EY+py)*k,k,W,H),N=W*H,t=new Float32Array(3*N);
  // poza zdjęciem: tak jak brzeg (powtórzony piksel), potem i tak wycinane
  for(let i=0;i<N;i++){t[i]=rgb[i*3]/127.5-1;t[N+i]=rgb[i*3+1]/127.5-1;t[2*N+i]=rgb[i*3+2]/127.5-1}
  say('licze',{});
  const s=await sess('modnet16.onnx'),r=await s.run({[s.inputNames[0]]:new ort.Tensor('float32',t,[1,3,H,W])}),m=r[s.outputNames[0]].data,a=new Float32Array(N);await s.release();
  for(let i=0;i<N;i++){const v=(m[i]-.06)/.88;a[i]=ins[i]?(v<0?0:v>1?1:v):0}
  // zostaje tylko postać z tą twarzą
  const keep=new Uint8Array(N),st=[];const fx=px+EX,fy=py+EY;for(let y=fy-10;y<fy+60;y++)for(let x=fx-30;x<fx+30;x++){const i=y*W+x;if(a[i]>.5&&!keep[i]){keep[i]=1;st.push(i)}}
  let ok=0,al=0;for(let y=fy-50;y<fy+110;y++)for(let x=fx-50;x<fx+50;x++){al++;if(a[y*W+x]>.8)ok++}
  if(ok/al<.85)return {brak:'postac'};
  while(st.length){const i=st.pop(),x=i%W;for(const j of [x?i-1:-1,x<W-1?i+1:-1,i-W,i+W])if(j>=0&&j<N&&!keep[j]&&a[j]>.35){keep[j]=1;st.push(j)}}
  const kf=box(Float32Array.from(keep),W,H,4);for(let i=0;i<N;i++)if(!keep[i]&&kf[i]<1)a[i]=0;
  // wysoka fryzura albo czapka wystaje ponad kadr: postać trochę mniejsza, oczy zostają na tej samej wysokości
  if(z===1){let t0=H;for(let y=0;y<fy&&t0===H;y++){let c=0;for(let x=fx-90;x<fx+90;x++)if(a[y*W+x]>.5)c++;if(c>12)t0=y}const over=py+8-t0;if(over>4)return cut(S,f,Math.min(1.22,EY/(EY-over)))}
  // kolory brzegu bez poświaty starego tła
  const R=7,A=box(a,W,H,R),cnt=box(new Float32Array(N).fill(1),W,H,R);
  for(let c=0;c<3;c++){const I=new Float32Array(N),J=new Float32Array(N);for(let i=0;i<N;i++){const v=rgb[i*3+c];I[i]=a[i]*v;J[i]=(1-a[i])*v}const F=box(I,W,H,R),B=box(J,W,H,R);
    for(let i=0;i<N;i++){const q=a[i];if(q<=0||q>=1)continue;const fb=F[i]/(A[i]+1e-3),bb=B[i]/(cnt[i]-A[i]+1e-3),v=fb+q*(rgb[i*3+c]-q*fb-(1-q)*bb);rgb[i*3+c]=v<0?0:v>255?255:v}}
  // jasność: twarz lekko w stronę średniej ósemki, bez zmiany kolorów
  let L=0,nl=0;for(let y=fy-20;y<fy+90;y++)for(let x=fx-55;x<fx+55;x++){const i=y*W+x;if(a[i]>.95){L+=.299*rgb[i*3]+.587*rgb[i*3+1]+.114*rgb[i*3+2];nl++}}L/=nl||1;
  const T=TON,g=Math.max(.72,Math.min(1.3,1+.7*(Math.log(T/255)/Math.log(Math.max(20,Math.min(235,L))/255)-1))),lut=new Uint8ClampedArray(256);for(let i=0;i<256;i++)lut[i]=Math.round(255*Math.pow(i/255,g));
  // gdzie zdjęcie kończy się w środku kadru, postać łagodnie znika zamiast ostrego cięcia
  const sx0=(0-(ex-EX*k))/k,sx1=(S.width-(ex-EX*k))/k,sy1=(S.height-(ey-EY*k))/k,sm=v=>v<=0?0:v>=1?1:v*v*(3-2*v),out=new Uint8ClampedArray(OW*OH*4);
  for(let y=0;y<OH;y++)for(let x=0;x<OW;x++){const i=(y+py)*W+x+px,o=(y*OW+x)*4;let q=a[i];
    if(sx0>0)q*=sm((x-sx0)/46);if(sx1<OW)q*=sm((sx1-x)/46);if(sy1<OH)q*=sm((sy1-y)/80);
    out[o+3]=q*255;if(out[o+3]){out[o]=lut[rgb[i*3]|0];out[o+1]=lut[rgb[i*3+1]|0];out[o+2]=lut[rgb[i*3+2]|0]}}
  const E=await WEBP_ENC({noInitialRun:true,wasmBinary:buf['webp_enc.wasm']}),opt={quality:80,target_size:0,target_PSNR:0,method:4,sns_strength:50,filter_strength:60,filter_sharpness:0,filter_type:1,partitions:0,segments:4,pass:1,show_compressed:0,preprocessing:0,autofilter:0,partition_limit:0,alpha_compression:1,alpha_filtering:1,alpha_quality:80,lossless:0,exact:0,image_hint:0,emulate_jpeg_size:0,thread_level:0,low_memory:0,near_lossless:100,use_delta_palette:0,use_sharp_yuv:0};
  let w=E.encode(out,OW,OH,opt);if(w&&w.length>70000)w=E.encode(out,OW,OH,{...opt,quality:62});if(!w)throw Error('zapis');
  return {webp:w.slice().buffer,gora:sy1,jasnosc:L,gamma:g}}
const TON=123; // średnia jasność twarzy na zdjęciach ósemki
onmessage=async e=>{try{await load();say('licze',{});const r=await cut(e.data);say('gotowe',r,r.webp?[r.webp]:[])}catch(x){say('blad',{m:String(x&&x.message||x)})}};
