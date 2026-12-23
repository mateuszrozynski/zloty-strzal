/* 22.12: pigułka, dobieganie liczb i menu ☰ usunięte (nowy wygląd = szklo.js). Zostaje pomiar wysokości ekranu gry. */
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
