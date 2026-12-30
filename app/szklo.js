/* Złoty Strzał – wygląd „szkło”. Nakładka: apka rysuje widok po staremu, a ten plik zamienia tabele na kafle i dodaje ruch.
   Liczby pochodzą z apki (tabela, karty, dayOvr) – tu nic się nie liczy od nowa poza układem. Ekran lega nietknięty. */
(()=>{
const TEST=false; // miernik płynności (pasek na dole), zdjęty 23.12 na życzenie Matiego
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const RM=matchMedia('(prefers-reduced-motion:reduce)').matches,B=document.body;
const pl=n=>String(n).replace('.',','),num=s=>parseFloat(String(s).replace('−','-').replace(',','.'));
const U=()=>window.zsUI,esc=s=>U().esc(s),av=n=>U().avatar(n,9),guest=n=>U().players.some(p=>p.name===n&&p.league===false);
const C=(v,d=0)=>`<span data-c="${v}" data-d="${d}">${pl((+v).toFixed(d))}</span>`;
const bar=(p,n)=>`<span class="tr"><b style="--p:${p};--n:${n}"></b></span>`;
const el=(html)=>{const d=document.createElement('div');d.innerHTML=html.trim();return d.firstElementChild};

const bg=document.createElement('div');bg.id='zs-bg';B.prepend(bg);

/* ---- pętla: liczby, wskaźnik, miernik ---- */
const run=new Map();let gan=null,raf=0,meter=null;
function count(e,to,d=0,wait=0,from){if(!e)return;from=from??+(e.dataset.v||0);e.dataset.v=to;if(RM){e.textContent=pl(to.toFixed(d));return}run.set(e,{from,to,d,t:performance.now()+wait});wake()}
function wake(){if(!raf)raf=requestAnimationFrame(tick)}
function tick(t){raf=0;
 for(const[e,o]of run){const k=Math.max(0,Math.min(1,(t-o.t)/1100)),x=pl((o.from+(o.to-o.from)*(1-(1-k)**4)).toFixed(o.d));const n=e.firstChild;if(n&&n===e.lastChild&&n.nodeType===3){if(n.data!==x)n.data=x}else e.textContent=x;if(k===1||!e.isConnected)run.delete(e)}
 if(gan){const k=Math.max(0,Math.min(1,(t-gan.t)/1200));setG(gan.from+(gan.to-gan.from)*(1-(1-k)**4));if(k===1)gan=null}
 if(run.size||gan)wake()}

/* ---- pigułka zakładek ---- */
function glide(p,b){if(!p||!b)return;const L=b.offsetLeft,W=b.offsetWidth,o=p._o;if(!W)return;p._o=[L,W];p.style.left=L+'px';p.style.width=W+'px';if(!o||RM||o[0]===L)return;const m=Math.min(o[0],L);
 p.animate([{left:o[0]+'px',width:o[1]+'px'},{left:m+'px',width:Math.max(o[0]+o[1],L+W)-m+'px',offset:.4},{left:L+'px',width:W+'px'}],{duration:520,easing:'cubic-bezier(.3,.8,.25,1)'})}
const nav=$('nav'),np=document.createElement('zs-pill');nav.prepend(np);
function navPill(sm){const b=$('nav [aria-current=page]');if(!b)return;glide(np,b);nav.scrollTo({left:b.offsetLeft-(nav.clientWidth-b.offsetWidth)/2,behavior:sm&&!RM?'smooth':'auto'})}
let tmO=null;
function tmPill(v){const m=$('.mults:has([data-tm])',v);if(!m)return;const p=document.createElement('zs-pill');m.prepend(p);p._o=tmO;glide(p,$('[aria-pressed=true]',m));tmO=p._o}

/* ---- Turniej dnia ---- */
const R=104,SW=220,LEN=Math.PI*R*SW/180,pt=a=>{const r=(a-180-(SW-180)/2)*Math.PI/180;return[130+R*Math.cos(r),116+R*Math.sin(r)]},ARC=`M${pt(0)} A${R} ${R} 0 1 1 ${pt(SW)}`;
let day=null,who=null,met=0,gcur=40;
function setG(v){const gp=$('#zs-gp');if(!gp)return;gcur=v;const f=Math.max(0,Math.min(1,(v-40)/60)),p=pt(SW*f);gp.style.strokeDashoffset=LEN*(1-f);const d=$('#zs-gd');d.setAttribute('cx',p[0]);d.setAttribute('cy',p[1])}
const MET=[['OVR','ovr','OVR dnia'],['Wynik','W','Wynik'],['Rzuty','R','Rzuty'],['Zejście','Z','Zejście']];
function gauge(first){
 const d=day.find(x=>x.n===who),o=d&&d.o;if(!o)return;let m=MET[met];if(o[m[1]]==null)m=MET[0];const v=o[m[1]];
 $('#zs-gn').textContent=d.n;$('#zs-gs').textContent=`${d.i+1}. miejsce dnia`+(d.df?` · ${d.df} względem OVR sezonu`:'');const ga=$('#zs-ga');if(ga.dataset.n!==d.n){ga.dataset.n=d.n;ga.innerHTML=av(d.n)}
 $('#zs-sw').innerHTML=MET.map((x,i)=>`<button data-m="${i}" aria-pressed="${x===m}" ${o[x[1]]==null?'disabled':''}><b>${o[x[1]]==null?'–':Math.round(o[x[1]])}</b>${x[0]}</button>`).join('');
 $('#zs-gl').textContent=m[2];
 $('#zs-gx').textContent={ovr:o.R==null?'brak zapisanych rzutów, liczy się sam wynik':'\u00a0',W:`${o.beat} z ${o.opp} pokonanych`,R:o.R!=null?`średnia ${pl(o.avg.toFixed(1))} na kolejkę`:'',Z:o.R!=null?o.att?`skuteczność ${Math.round(o.hit/o.att*100)}%`:'brak rzutów na zejście':''}[m[1]];
 if(first){gcur=40}const w=first?280:0;
 count($('#zs-gv'),Math.round(v),0,w,first?40:undefined);
 if(RM)setG(v);else{setG(gcur);gan={from:gcur,to:v,t:performance.now()+w};wake()}
 const sr=$('#zs-sr');if(!sr);else if(o.R!=null)count(sr,+o.avg.toFixed(1),1,w,first?0:undefined);else{run.delete(sr);sr.textContent='–'}
 $$('#zs-dl .li').forEach(b=>b.setAttribute('aria-pressed',b.dataset.n===who));
 const P=d.pl,mx=Math.max(...day.map(x=>Math.max(...x.pl))),plc=U().plc;if(plc)plc(d,mx,first);else{const n=P.length,X=i=>n>1?6+i*128/(n-1):70,Y=p=>8+(p-1)*46/Math.max(1,mx-1),q=P.map((p,i)=>p?[X(i),Y(p)]:null).filter(Boolean);
 $('#zs-sp').innerHTML=`<polyline points="${q.join(' ')}" fill="none" stroke="#86a8f5" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" pathLength="1" stroke-dasharray="1"/>`+P.map((p,i)=>p?`<circle cx="${X(i)}" cy="${Y(p)}" r="${p===1?5:3}" fill="${p===1?'#f5d98f':'#d5dbea'}"/>`:'').join('');
 if(!RM)$('#zs-sp polyline').animate([{strokeDashoffset:1},{strokeDashoffset:0}],{duration:900,delay:first?380:0,fill:'backwards',easing:'ease-out'});}
 let st=0,bs=0;for(const p of P){st=p===1?st+1:0;bs=Math.max(bs,st)}
 $('#zs-st').textContent=`wygrane legi: ${d.w}`+(bs>1?`, seria ${bs}`:'');
}
/* rzuty dnia: trzy liczby na gracza, najlepsza w kolumnie złota; brak = kreska */
function rzuty(O){const A=day.map(d=>({n:d.n,x:O[d.n]})),J=A.filter(a=>a.x&&a.x.d);if(!J.length)return '';
 const K=[x=>x.maxCo,x=>x.maxV,x=>x.att?x.hit/x.att:0],M=K.map(f=>Math.max(...J.map(a=>f(a.x)))),T=[x=>x.maxCo||'–',x=>x.maxV||'–',x=>x.att?`${x.hit} z ${x.att}`:'–'];
 return `<div class="g w" id="zs-rzd"><h2>Najlepsze rzuty dnia</h2><div class="rzd"><div class="rzh"><small></small><small>Najwyższe<br>zejście</small><small>Najlepsza<br>kolejka</small><small>Skończone<br>rzuty</small></div>${A.map(a=>`<div><span class="rzn">${av(a.n)}<span>${esc(a.n)}</span></span>${K.map((f,i)=>{const ok=a.x&&a.x.d,t=ok?T[i](a.x):'–';return `<span><b class="${t==='–'?'nic':f(a.x)===M[i]&&M[i]>0?'top':''}">${t}</b></span>`}).join('')}</div>`).join('')}</div><small style="margin-top:8px">Skończone rzuty: ile lotek zamknęło leg z tych, którymi dało się to zrobić.</small></div>`}
function buildDay(v){
 const sel=$('#tday',v),tb=$('table.dayt',v);if(!sel||!tb)return;const z=U(),t=z.tours.find(x=>x.id===sel.value),tl=z.legs.filter(l=>l.tid===t.id).sort((a,b)=>a.legNo-b.legNo);
 const O=tl.length?z.dayOvr(tl):{};
 day=$$('tr.rw',tb).map((r,i)=>{const n=r.dataset.nm,g=$('.gx-odd',r);return{n,i,p:num($('.pk .pv',r).textContent),w:+$('.wlb',r).textContent.replace(/\D/g,''),o:guest(n)||!O[n]||O[n].ovr==null?null:O[n],df:g&&!/=/.test(g.textContent)?g.textContent:'',pl:tl.map(l=>l.place.indexOf(n)+1)}});
 const w=day[0],im=z.imgOf(w.n),act=t.status==='active',has=day.some(d=>d.o);if(!day.some(d=>d.n===who&&d.o))who=(day.find(d=>d.o)||w).n;
 const max=Math.max(1,w.p),box=el(`<div class="zs">
 <div class="gold w win"><small>${act?'Prowadzi w turnieju':'Wygrywa turniej'} ${esc(z.fmtD(t.date))}</small><div class="an">${esc(w.n)}</div><div class="big">${C(w.p)} <span style="font-size:17px;letter-spacing:0">pkt</span></div><small>${tl.length?`${w.w} z ${tl.length} legów wygranych`:(w.w?`wygrane legi: ${w.w}`:'')}</small>${im?`<img alt="" src="${im}">`:''}</div>
 ${has?`<div class="g w" id="zs-gau"><div class="hd2"><div><h2 id="zs-gn"></h2><small id="zs-gs"></small></div><span id="zs-ga"></span></div>
 <div class="ga"><svg viewBox="0 0 260 158" aria-hidden="true"><defs><linearGradient id="zs-lg"><stop offset="0" stop-color="#5b80e6"/><stop offset=".5" stop-color="#b9b6c9"/><stop offset="1" stop-color="#f5d98f"/></linearGradient></defs><path class="arc" d="${ARC}" stroke="rgba(255,255,255,.13)"/><path class="arc" id="zs-gp" d="${ARC}" stroke="url(#zs-lg)" stroke-dasharray="${LEN}" stroke-dashoffset="${LEN}"/><circle id="zs-gd" r="9" fill="#f5d98f" stroke="#fff" stroke-width="4"/></svg><div class="c"><small id="zs-gl"></small><div class="big" id="zs-gv"></div></div></div><small id="zs-gx" style="text-align:center"></small>
 <div class="sw" id="zs-sw"></div></div>
 ${day.some(d=>d.o&&d.o.R!=null)?'<div class="blue"><small>Średnia lotek</small><div class="big" id="zs-sr"></div><small>pkt na kolejkę</small></div><div class="g">':'<div class="g w">'}<small>Miejsca w legach</small><svg class="sp" id="zs-sp" viewBox="0 0 140 62" style="max-height:86px" aria-hidden="true"></svg><small id="zs-st"></small></div>`:''}
 <div class="g w"><h2 style="margin-bottom:6px!important">Klasyfikacja dnia</h2><div id="zs-dl">${day.map((d,i)=>`<button class="li${i?'':' g1'}" data-n="${esc(d.n)}" ${d.o?'':'disabled'}><i>${i+1}</i>${av(d.n)}<span><span class="nm"><span>${esc(d.n)}</span><small>${guest(d.n)?'gość':d.o?'OVR dnia '+z.r0(d.o.ovr):''}</small></span>${bar(d.p/max*100,i)}</span><span class="pt">${C(d.p)}</span></button>`).join('')}</div>${has?'<small style="margin-top:8px">Stuknij zawodnika, wskaźnik u góry przejdzie na niego.</small>':''}</div>${rzuty(O)}</div>`);
 tb.closest('.scroll').replaceWith(box);
 // stare kafle „Statystyki dnia” są już we wskaźniku; opis liczenia zostaje w zwijanym polu
 const ds=$('.dsg',v),od=$('.gx-odn',v),n1=box.nextElementSibling;if(ds){if(ds.previousElementSibling)ds.previousElementSibling.remove();ds.remove()}
 const mo=el('<details class="zs-more"><summary>Jak to jest liczone</summary><div></div></details>');for(const x of[n1&&n1.matches('p.note')?n1:null,od])if(x)mo.lastElementChild.append(x);v.append(mo);
 if(has){$('#zs-sw').onclick=e=>{const b=e.target.closest('button');if(b&&!b.disabled){met=+b.dataset.m;gauge()}};
  $('#zs-dl').onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled)return;who=b.dataset.n;gauge();$('#zs-gau').scrollIntoView({behavior:RM?'auto':'smooth',block:'center'})};}
 return()=>has&&gauge(true)}

/* ---- Tabela ogólna ---- */
const T=[['rgba(236,200,116,.42)','#ecc874'],['rgba(190,204,240,.34)','#d5dbea'],['rgba(217,155,104,.36)','#d99b68']],RL=2*Math.PI*35;
function buildSeason(v){
 const sc=$('.scroll',v);if(!sc)return;const z=U(),n=z.seasonData().ts.length;
 const L=$$('tr.rw',sc).map(r=>{const m=$('.mv',r),a=$('td.att',r);return{n:r.dataset.nm,p:num($('.pk .pv',r).textContent),o:num(($('.gx-odv',r)||{}).textContent),f:$$('.who .fm',r).map(x=>x.textContent.trim()),mv:m&&/[▲▼]/.test(m.textContent)?m.textContent:'',det:r.nextElementSibling}});
 if(!L.length)return;const top=L[0].p||1;
 const ring=(s,i)=>`<div class="g m${i+1}" style="--t:${T[i][0]};--m:${T[i][1]}"><div class="ri"><svg viewBox="0 0 78 78" aria-hidden="true"><circle cx="39" cy="39" r="35" fill="none" stroke="rgba(255,255,255,.14)" stroke-width="5"/><circle class="rg" cx="39" cy="39" r="35" fill="none" stroke="${T[i][1]}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${RL}" data-o="${RL*(1-(s.o||0)/100)}" stroke-dashoffset="${RL*(1-(s.o||0)/100)}"/></svg>${av(s.n)}<b class="mn" aria-label="${i+1}. miejsce">${i+1}</b></div><h2>${esc(s.n)}</h2><div class="big">${C(s.p)}</div><small>OVR ${s.o||'–'}</small></div>`;
 const box=el(`<div class="zs"><div class="po" style="--k:${Math.min(3,L.length)}">${[1,0,2].filter(i=>L[i]).map(i=>ring(L[i],i)).join('')}</div>
 ${L[1]?`<div class="gold"><small>Przewaga lidera</small><div class="big">${C(L[0].p-L[1].p)}</div><small>${L[0].p===L[1].p?'remis na szczycie':'pkt nad drugim'}</small></div>`:''}
 <div class="g"><small>Sezon ${esc(z.seasonData().y)}</small><div class="big">${C(n)}</div><small>turniejów</small></div>
 <div class="g w"><div class="hd2" style="margin-bottom:6px"><h2>Tabela ogólna</h2><small>forma: najnowszy po lewej</small></div>${L.map((s,i)=>`<button class="li${i?'':' g1'}" data-n="${esc(s.n)}" aria-expanded="${z.openT.has(s.n)}"><i>${i+1}${s.mv?`<em class="${/▼/.test(s.mv)?'dn':''}">${s.mv}</em>`:''}</i>${av(s.n)}<span><span class="nm"><span>${esc(s.n)}</span><span class="fo">${s.f.map(x=>`<s class="${+x?'p'+x:'x'}">${x}</s>`).join('')}</span></span>${bar(s.p/top*100,i)}</span><span class="pt">${C(s.p)}<small>${i?(top===s.p?'remis':'−'+(top-s.p)):'lider'}</small></span></button><div class="zs-det" ${z.openT.has(s.n)?'':'hidden'}></div>`).join('')}<small style="margin-top:8px">Stuknij zawodnika, żeby rozwinąć jego sezon.</small></div></div>`);
 $$('.zs-det',box).forEach((d,i)=>{const td=L[i].det&&$('td',L[i].det);if(td)d.append(...td.childNodes)});
 $$('.li',box).forEach(b=>b.onclick=()=>{const k=b.dataset.n,on=!z.openT.has(k),d=b.nextElementSibling;on?z.openT.add(k):z.openT.delete(k);b.setAttribute('aria-expanded',on);d.hidden=!on;if(on&&!RM)d.animate([{opacity:0,transform:'translateY(-10px)'},{opacity:1,transform:'none'}],{duration:380,easing:'cubic-bezier(.16,1,.3,1)'})});
 sc.replaceWith(box);
 return()=>{if(!RM)$$('.rg',box).forEach((r,k)=>r.animate([{strokeDashoffset:RL},{strokeDashoffset:r.dataset.o}],{duration:1200,delay:220+k*110,fill:'backwards',easing:'cubic-bezier(.16,1,.3,1)'}))}}

new Image().src='img/orzech_g.webp'; // wersja z dłuższym dołem koszulki, używana w dużych kadrach
/* ---- Karty ---- */
let kn=null,kO=null;const PRE={};
function buildCards(v){
 const F=$$('.flip',v);if(!F.length)return;const z=U();
 const K=F.map(f=>{const n=$('[data-more]',f).dataset.more,b=$$('.bt6>div',f).map(d=>[$('b',d).textContent,($('small',d)||{}).textContent||'']);return{f,n,im:z.imgOf(n),o:num($('.ovr',f).textContent),m:$('.rk',f).textContent,at:$$('.fut:not(.back) .at b',f).map(x=>num(x.textContent)),w:b[3],t:b[1],pod:b[2],avg:(($('.ds',f).textContent.match(/śr\. ([\d,]+)/)||[])[1])||'–'}});
 K.sort((a,b)=>(parseInt(a.m)||99)-(parseInt(b.m)||99));if(!K.some(k=>k.n===kn))kn=K[0].n;
 const box=el(`<div class="zs"><div class="g w pick" style="--k:${Math.min(8,K.length)}"><zs-pill></zs-pill>${K.map(k=>`<button data-n="${esc(k.n)}" aria-label="${esc(k.n)}">${av(k.n)}</button>`).join('')}</div>
 <div class="w fc"></div>
 <div class="blue"><small>Wygrane legi</small><div class="big" data-k="w"></div><small data-k="ws"></small></div>
 <div class="g"><small>Średnia 3 lotek</small><div class="big" data-k="a"></div><small data-k="as"></small></div>
 <div class="g"><small>Wygrane turnieje</small><div class="big" data-k="t"></div><small data-k="ts"></small></div>
 <div class="g"><small>Podia</small><div class="big" data-k="p"></div><small data-k="ps"></small></div>
 <button class="act w" data-k="more">Więcej statystyk</button></div>`);
 K.forEach(k=>{if(k.im&&!PRE[k.im]){const i=PRE[k.im]=new Image();i.src=k.im;i.decode&&i.decode().catch(()=>{})}});
 const q=k=>$(`[data-k=${k}]`,box);
 function card(n,quiet){const k=K.find(x=>x.n===n),same=kn===n;kn=n;$$('.pick button',box).forEach(b=>b.setAttribute('aria-pressed',b.dataset.n===n));const f=quiet?0:undefined,d=quiet?200:0;
  count(q('w'),num(k.w[0])||0,0,d,f);q('ws').textContent=k.w[1];q('a').textContent=k.avg;q('as').textContent=k.avg==='–'?'brak lotek w apce':'z legów w apce';
  count(q('t'),num(k.t[1].replace(/\D+/,''))||0,0,d,f);q('ts').textContent=`z ${k.t[0]} rozegranych`;count(q('p'),num(k.pod[0])||0,0,d,f);q('ps').textContent=(k.pod[1].match(/\d+/g)||[]).map((x,i)=>`${i+1}. miejsce: ${x}`).slice(0,1).join('')+(k.pod[1]?` · 2.: ${k.pod[1].match(/\d+/g)[1]} · 3.: ${k.pod[1].match(/\d+/g)[2]}`:'');
  K.forEach(x=>{x.f.classList.toggle('zs-hid',x!==k);x.f.classList.remove('on')});
  const p=$('.pick zs-pill',box);if(quiet&&!p._o)p._o=kO;glide(p,$$('.pick button',box).find(b=>b.dataset.n===n));kO=p._o;
  if(!quiet&&!same&&!RM){const E='cubic-bezier(.16,1,.3,1)';k.f.animate([{opacity:0,transform:'translateY(18px) scale(.95)'},{opacity:1,transform:'none'}],{duration:520,easing:E})}}
 $('.pick',box).onclick=e=>{const b=e.target.closest('button');if(b)card(b.dataset.n)};
 q('more').onclick=()=>U().openPanel(U().DET[kn]||'');
 // prawdziwa karta FUT jest główną częścią zakładki (Mati 22.12); stuknięcie obraca ją jak dawniej
 const cs=$('.cards',v);cs.before(box);$('.fc',box).append(cs);const h=$('h2',v);if(h)h.classList.add('zs-hid');
 card(kn,true);return()=>card(kn,true)}

/* ---- Statystyki: liderzy ---- */
function buildStats(v){
 const sc=$('.scroll',v);if(!sc||$('.wk',v))return;const A=$$('tbody tr',sc).map(r=>[...r.cells].map(c=>c.textContent.trim())).filter(r=>!guest(r[0]));if(!A.length)return;
 const best=(f,ok=()=>true)=>A.filter(ok).reduce((b,r)=>!b||f(r)>f(b)?r:b,null),a=best(r=>num(r[1])||0),n9=best(r=>num(r[2])||0),ck=best(r=>num(r[10])||0),ef=best(r=>num(r[14])||0,r=>+r[12]>=10);
 const tl=(c,t,r,val,d,s)=>r?`<div class="${c} led"><small>${t}</small><div class="big">${C(num(val),d)}${s||''}</div><div class="hd2">${av(r[0])}<h2>${esc(r[0])}</h2></div></div>`:'';
 sc.before(el(`<div class="zs">${tl('gold','Najlepsza średnia',a,a[1],2)}${tl('g','First 9',n9,n9[2],2)}${tl('g','Najwyższe zejście',ck,ck[10],0)}${ef?tl('blue','Skuteczność zejścia',ef,ef[14],0,'%'):''}</div>`))}

/* ---- wejście / wyjście ekranu ---- */
let last=null;
function enter(v){
 if(RM)return;let ks=[];for(const c of v.children){if(c.classList.contains('zs'))ks.push(...c.children);else if(c.classList.contains('cards'))continue;else ks.push(c)}
 ks=ks.filter(k=>!k.matches('.resb,.zs-hid,:empty:not(input)')).slice(0,9);
 ks.forEach((k,i)=>{k.style.setProperty('--i',i);k.classList.add('zs-in')});
 $$('.zs [data-c]',v).forEach((e,n)=>count(e,+e.dataset.c,+e.dataset.d,140+Math.min(n,12)*45,0));
 setTimeout(()=>ks.forEach(k=>k.classList.remove('zs-in')),1700)}
// przy odświeżeniu tego samego widoku (np. zmiana w bazie) wczytane zdjęcia przechodzą do nowego układu, więc nic nie miga
let pool=null;
window.zsPre=view=>{pool=null;if(!B.classList.contains('zsk'))return;const v=$('#v-'+view);if(!v)return;pool=new Map();for(const i of $$('img:not(.ph)',v)){const s=i.getAttribute('src');if(s&&i.complete&&i.naturalWidth)(pool.get(s)||pool.set(s,[]).get(s)).push(i)}};
function reuse(v){const p=pool;pool=null;if(!p)return;for(const n of $$('img:not(.ph)',v)){const a=p.get(n.getAttribute('src'));if(!a||!a.length||a.includes(n))continue;const o=a.pop();for(const x of[...o.attributes])if(!n.hasAttribute(x.name))o.removeAttribute(x.name);for(const x of[...n.attributes])if(o.getAttribute(x.name)!==x.value)o.setAttribute(x.name,x.value);n.replaceWith(o)}}
window.zsSzklo=view=>{
 $$('main.zs-out,main.zs-blur,.wrap.zs-out').forEach(m=>m.classList.remove('zs-out','zs-blur')); // także przed powrotem do lega, inaczej ekran gry zostaje niewidoczny
 const leg=B.classList.contains('lockleg');B.classList.toggle('zsk',!leg);B.classList.toggle('zs-gra',view==='gra');B.classList.toggle('zs-wyn',B.classList.contains('inleg')&&!leg);if(leg){last=null;return}
 const v=$('#v-'+view),z=U();if(!v)return;v.classList.remove('zs-out','zs-blur');
 const key=view+(view==='tabela'?z.tabMode:'')+(B.classList.contains('inleg')?'wynik':''),fresh=key!==last;let go;
 try{if(view==='tabela')go=(z.tabMode==='dzien'?buildDay:buildSeason)(v);else if(view==='karty')go=buildCards(v);else if(view==='staty')buildStats(v)}catch(e){console.warn('szklo',e)}
 reuse(v);
 tmPill(v);if(!np._o||fresh)navPill(last!==null);last=key;
 if(fresh)enter(v);if(go)go()};
// wyjście: krótki zanik, potem apka rysuje nowy ekran
let skip=false,busy=0;
document.addEventListener('click',e=>{if(skip||RM||!B.classList.contains('zsk'))return;const b=e.target.closest&&e.target.closest('nav [data-v],[data-tm]');if(!b||b.getAttribute('aria-current')==='page'||b.getAttribute('aria-pressed')==='true')return;
 e.stopPropagation();e.preventDefault();clearTimeout(busy);const v=$('#v-'+U().view);if(v){if(v.offsetHeight<2600)v.classList.add('zs-blur');v.classList.add('zs-out')}
 busy=setTimeout(()=>{skip=true;try{b.click()}finally{skip=false}scrollTo(0,0)},150)},true);
addEventListener('resize',()=>{if(B.classList.contains('zsk')){np._o=null;navPill();const m=$('.mults:has([data-tm]) zs-pill');if(m&&m.offsetParent){m._o=null;glide(m,$('.mults [data-tm][aria-pressed=true]'));tmO=m._o}const p=$('.pick zs-pill');if(p&&p.offsetParent){p._o=null;glide(p,$('.pick [aria-pressed=true]'));kO=p._o}}});

/* ---- miernik płynności (wersja testowa): klatka dłuższa niż 1,8 normalnej = przycięcie ---- */
if(TEST){
 const f=el('<div id="zs-fps"><span role="status">Wersja testowa</span><button>Sprawdź płynność</button></div>');B.append(f);const tx=f.firstChild,bt=f.lastChild;
 bt.onclick=async()=>{if(meter)return;const D=[];let l=0;meter=true;const go=t=>{if(l&&!document.hidden)D.push(t-l);l=t;if(meter)requestAnimationFrame(go)};requestAnimationFrame(go);
  tx.textContent='Sprawdzam, nie dotykaj ekranu…';const w=ms=>new Promise(r=>setTimeout(r,ms)),nv=x=>{const b=$(`nav [data-v=${x}]`);b&&b.click()},tm=x=>{const b=$(`#v-tabela [data-tm=${x}]`);b&&b.click()};
  for(const s of[()=>nv('staty'),()=>nv('tabela'),()=>tm(U().tabMode==='dzien'?'sezon':'dzien'),()=>tm(U().tabMode==='dzien'?'sezon':'dzien'),()=>nv('karty'),()=>nv('historia'),()=>nv('tabela')]){s();await w(1500)}
  meter=null;const s=[...D].sort((a,b)=>a-b),n=s[s.length>>1],j=D.filter(x=>x>n*1.8).length,avg=Math.round(D.length*1000/D.reduce((a,b)=>a+b,0));
  tx.innerHTML=`<b>${avg} kl./s</b>, przycięte ${j} z ${D.length}${n>28?'<br>Limit 30: wyłącz oszczędzanie baterii':''}`;bt.textContent='Jeszcze raz'}}
document.fonts&&document.fonts.ready.then(()=>{if(B.classList.contains('zsk')){np._o=null;navPill()}});
if(window.zsUI)zsSzklo(zsUI.view);
})();
