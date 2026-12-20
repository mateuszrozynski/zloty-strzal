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
 const mo=new MutationObserver(ms=>{
  if(busy)return;
  for(const m of ms){const t=m.target;if(t.nodeType===1&&(t.classList.contains('pv')||t.classList.contains('zr-grp')&&[...m.addedNodes].every(n=>n.classList&&n.classList.contains('zr-pill'))))continue;if(t.nodeType===3)continue;busy=true;requestAnimationFrame(scan);return}
 });
 const go=()=>{mo.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-current','aria-pressed']});scan()};
 document.readyState==='loading'?addEventListener('DOMContentLoaded',go):go();
 addEventListener('resize',()=>{for(const k in last)delete last[k];scan()});
})();
