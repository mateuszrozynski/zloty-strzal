/* Płynne przejścia (kierunek D „Złoty środek”, 20.12.2026).
   Warstwa nakładana na apkę: nie zmienia logiki, tylko animuje to, co apka narysowała.
   1) pigułka „guma” pod aktywną zakładką i przełącznikiem Turniej dnia / Tabela ogólna,
   2) wiersze tabeli wpływają po kolei przy zmianie widoku,
   3) liczby OVR i Pkt dobiegają do wyniku (także przy zmianie na żywo). */
(()=>{
 const RM=matchMedia('(prefers-reduced-motion: reduce)');
 const last={},vals={};let lastKey='',busy=false;
 const box=b=>({l:b.offsetLeft,t:b.offsetTop,w:b.offsetWidth,h:b.offsetHeight});
 const css=r=>({left:r.l+'px',top:r.t+'px',width:r.w+'px',height:r.h+'px'});
 function pill(grp,key,btn,anim){
  if(!grp||!btn||!btn.offsetWidth)return;
  grp.classList.add('zr-grp');
  let p=grp.querySelector(':scope>.zr-pill');
  if(!p){p=document.createElement('zr-pill');p.className='zr-pill';grp.prepend(p)}
  const r=box(btn),o=last[key];last[key]=r;
  Object.assign(p.style,css(r));
  if(!anim||!o||RM.matches||(o.l===r.l&&o.t===r.t&&o.w===r.w))return;
  const m={l:Math.min(o.l,r.l),t:Math.min(o.t,r.t)};m.w=Math.max(o.l+o.w,r.l+r.w)-m.l;m.h=Math.max(o.t+o.h,r.t+r.h)-m.t;
  p.animate([css(o),{...css(m),offset:.42},css(r)],{duration:520,easing:'cubic-bezier(.3,.8,.25,1)'});
 }
 function count(el,from,to){
  if(from===to||RM.matches){el.textContent=to;return}
  const t0=performance.now(),d=Math.abs(to-from)>60?1000:700;
  const st=t=>{if(!el.isConnected)return;const k=Math.min(1,(t-t0)/d),e=1-Math.pow(1-k,4);el.textContent=Math.round(from+(to-from)*e);if(k<1)requestAnimationFrame(st)};
  el.textContent=from;requestAnimationFrame(st);
 }
 function scan(){
  busy=false;
  const nav=document.querySelector('nav'),cur=nav&&nav.querySelector('button[aria-current=page]');
  pill(nav,'nav',cur,true);
  const view=cur?cur.dataset.v:'';
  const main=document.getElementById('v-'+view);
  if(!main)return;
  const mults=main.querySelector('.mults [data-tm]')?main.querySelector('.mults [data-tm]').parentNode:null;
  const tm=mults?mults.querySelector('[aria-pressed=true]'):null;
  if(mults)pill(mults,'tm',tm,true);
  if(view!=='tabela'){lastKey=view;return}
  const sel=[...main.querySelectorAll('.filt select')].map(s=>s.value).join(',');
  const key=view+'|'+(tm?tm.dataset.tm:'')+'|'+sel,nk=key!==lastKey;lastKey=key;
  main.querySelectorAll('tr.rw').forEach((tr,i)=>{
   if(tr.dataset.zr)return;tr.dataset.zr=1;
   if(nk&&!RM.matches){tr.style.setProperty('--zd',Math.min(i,12)*45+'ms');tr.classList.add('zr-in')}
   tr.querySelectorAll('.pv').forEach((el,j)=>{
    const s=el.textContent.trim();if(!/^\d+$/.test(s))return;
    const to=+s,k=key+'|'+tr.dataset.nm+'|'+j,old=vals[k];vals[k]=to;
    const from=nk?Math.round(to*.85):(old==null?to:old);
    if(from!==to)count(el,from,to);
   });
  });
 }
 window.__zrPill=pill;
 const mo=new MutationObserver(ms=>{
  if(busy)return;
  for(const m of ms){const t=m.target;if(t.nodeType===1&&(t.classList.contains('pv')||t.classList.contains('zr-grp')&&[...m.addedNodes].every(n=>n.classList&&n.classList.contains('zr-pill'))))continue;if(t.nodeType===3)continue;busy=true;requestAnimationFrame(scan);return}
 });
 const go=()=>{mo.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-current','aria-pressed']});scan()};
 document.readyState==='loading'?addEventListener('DOMContentLoaded',go):go();
 addEventListener('resize',()=>{for(const k in last)delete last[k];scan()});
})();
/* Krok 2: szklane menu ☰. Panel odzwierciedla przyciski <nav> (te widoczne dla danej roli)
   i klika oryginalny przycisk, więc logika apki się nie zmienia. */
(()=>{
 function init(){
  const nav=document.querySelector('header nav');if(!nav||document.querySelector('.zr-mb'))return;
  document.documentElement.classList.add('zr-menu');
  const wrap=nav.parentNode,mb=document.createElement('button');
  mb.className='zr-mb';mb.type='button';mb.setAttribute('aria-label','Menu');mb.setAttribute('aria-expanded','false');mb.textContent='☰';
  wrap.prepend(mb);
  const dim=document.createElement('div');dim.className='zr-dim';
  const mp=document.createElement('div');mp.className='zr-mp';mp.setAttribute('role','menu');
  document.body.append(dim,mp);
  const vis=()=>[...nav.querySelectorAll('button')].filter(b=>getComputedStyle(b).display!=='none');
  let open=false;
  function place(btn,anim){const g=mp.querySelector('.zr-grp');window.__zrPill&&window.__zrPill(g,'menu',btn,anim)}
  function tog(o){
   open=o;mb.setAttribute('aria-expanded',o);mb.textContent=o?'✕':'☰';
   if(o){
    const r=mb.getBoundingClientRect();mp.style.left=r.left+'px';mp.style.top=(r.bottom+8)+'px';
    mp.innerHTML='<div class="zr-grp"></div>';const g=mp.firstChild;
    vis().forEach((b,i)=>{const x=document.createElement('button');x.type='button';x.setAttribute('role','menuitem');x.textContent=b.textContent.trim();x.dataset.v=b.dataset.v;x.style.setProperty('--zd',(40+i*28)+'ms');if(b.getAttribute('aria-current')==='page')x.classList.add('on');g.append(x)});
    const hm=document.getElementById('zshome');
    if(hm){const x=document.createElement('button');x.type='button';x.setAttribute('role','menuitem');x.textContent='⌂ Ekran startowy';x.dataset.home=1;x.style.setProperty('--zd',(40+g.children.length*28)+'ms');g.append(x)}
    requestAnimationFrame(()=>place(g.querySelector('.on'),false));
   }
   mp.classList.toggle('open',o);dim.classList.toggle('on',o);
  }
  mb.addEventListener('click',()=>tog(!open));
  dim.addEventListener('click',()=>tog(false));
  addEventListener('keydown',e=>{if(e.key==='Escape'&&open)tog(false)});
  mp.addEventListener('click',e=>{
   const x=e.target.closest('button');if(!x)return;
   if(x.dataset.home){tog(false);document.getElementById('zshome')?.click();return}
   const b=nav.querySelector(`button[data-v="${x.dataset.v}"]`);
   if(x.classList.contains('on')||!b){tog(false);return}
   mp.querySelectorAll('button').forEach(y=>y.classList.toggle('on',y===x));place(x,true);
   setTimeout(()=>{tog(false);b.click()},320);
  });
 }
 document.readyState==='loading'?addEventListener('DOMContentLoaded',init):init();
})();
/* 21.12 v2: ekran gry liczony od RZECZYWISTEJ wysokości body (fixed, inset:0), nie od dvh.
   iOS w apce z ikony potrafi podać dvh inne niż faktyczny widok – wtedy klawiatura się ucinała
   albo zostawał pas. Teraz cały układ (góra + klawiatura) zawsze mieści się w tym, co widać. */
(()=>{
 const R=document.documentElement;let last=0;
 function fix(){
  const b=document.body;if(!b)return;
  if(!b.classList.contains('lockleg')){last=0;return}
  const h=Math.round(b.getBoundingClientRect().height)||innerHeight;
  if(h>200&&h!==last){last=h;R.style.setProperty('--zs-h',h+'px');R.style.setProperty('--zs-u',(h/100)+'px')}
 }
 function burst(){fix();[50,150,300,600,1000,1600].forEach(t=>setTimeout(fix,t))}
 function go(){
  fix();addEventListener('resize',burst);addEventListener('orientationchange',burst);
  if(window.visualViewport)visualViewport.addEventListener('resize',burst);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)burst()});
  let was=false;
  new MutationObserver(()=>{const on=document.body.classList.contains('lockleg');if(on&&!was){try{const a=document.activeElement;if(a&&a.blur&&/INPUT|TEXTAREA|SELECT/.test(a.tagName))a.blur()}catch(e){}try{scrollTo(0,0)}catch(e){}burst()}was=on;fix()}).observe(document.body,{attributes:true,attributeFilter:['class']});
  document.addEventListener('pointerdown',fix,true);
 }
 document.body?go():addEventListener('DOMContentLoaded',go);
})();
