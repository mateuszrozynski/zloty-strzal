/* Zdjęcie zawodnika: podgląd przed zapisem i wycinanie tła na telefonie (praca.js). Pobierane dopiero po wybraniu zdjęcia.
   zsFotoOkno(plik) → {url, cut} albo null (zamknięte). Gdy wycinanie się nie uda, zostaje zwykłe zdjęcie. */
(()=>{
const BASE=new URL('.',document.currentScript.src).href,WV='1',KEY='zs_wyt',ls={get:()=>{try{return localStorage.getItem(KEY)}catch(e){return null}},set:v=>{try{v?localStorage.setItem(KEY,v):localStorage.removeItem(KEY)}catch(e){}}};
const css=document.createElement('style');css.textContent=`#zsfo{position:fixed;inset:0;z-index:9100;overflow:auto;background:rgba(8,12,28,.9);padding:max(10px,env(safe-area-inset-top)) 12px max(12px,env(safe-area-inset-bottom));overscroll-behavior:contain;font-family:Montserrat,sans-serif;color:#fff}
#zsfo .x{box-sizing:border-box;max-width:440px;margin:0 auto;display:grid;gap:12px;padding:14px;border-radius:26px;background:#1b2443;box-shadow:var(--rim,none)}
#zsfo .h{display:flex;justify-content:space-between;align-items:center}#zsfo h3{margin:0;font:600 18px Montserrat,sans-serif;color:#fff}
#zsfo .z{display:grid;place-items:center;width:44px;height:44px;margin:-6px -6px -6px 0;padding:0;border:0;border-radius:50%;background:rgba(255,255,255,.08)}#zsfo .z svg{width:18px;stroke:#d5daea;stroke-width:2.2;stroke-linecap:round;fill:none}
#zsfo .p{position:relative;justify-self:center;width:min(100%,38dvh);aspect-ratio:520/600;border-radius:20px;overflow:hidden;background:linear-gradient(#3d5296,#1d2850)}#zsfo .p img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:opacity .25s}#zsfo .p.w img{opacity:.45}
#zsfo .b{height:6px;border-radius:3px;background:rgba(255,255,255,.12);overflow:hidden}#zsfo .b i{display:block;height:100%;width:0;background:#ecc874;transition:width .2s}
#zsfo p{margin:0;min-height:20px;text-align:center;font:500 14.5px/1.4 Montserrat,sans-serif;color:#d5daea}
#zsfo .r{display:grid;grid-template-columns:1fr 1fr;gap:8px}#zsfo .r button,#zsfo .r label{box-sizing:border-box;display:grid;place-items:center;width:100%;min-height:48px;margin:0;padding:4px 8px;border:0;border-radius:16px;background:rgba(255,255,255,.1);color:#fff;font:600 15px/1.2 Montserrat,sans-serif;text-align:center}
#zsfo .r .g{grid-column:1/-1;min-height:52px;background:linear-gradient(#f3d58c,#dcae4f);color:#1a1f33;font-size:17px}#zsfo .r .g:disabled{opacity:.4}#zsfo .n[hidden]+label{grid-column:1/-1}#zsfo [hidden]{display:none!important}
#zsfo :focus-visible{outline:2px solid #ecc874;outline-offset:2px}#zsfo label:focus-within{outline:2px solid #ecc874}#zsfo label input{position:absolute;width:1px;height:1px;opacity:0}`;document.head.appendChild(css);

const img=f=>new Promise((ok,no)=>{const u=URL.createObjectURL(f),i=new Image();i.onload=()=>{ok(i);setTimeout(()=>URL.revokeObjectURL(u),0)};i.onerror=()=>{URL.revokeObjectURL(u);no(Error('zdjecie'))};i.src=u});
const cv=(i,M)=>{const w=i.naturalWidth,h=i.naturalHeight,s=Math.min(1,M/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.round(w*s);c.height=Math.round(h*s);c.getContext('2d',{willReadFrequently:true}).drawImage(i,0,0,c.width,c.height);return c};
const plain=i=>{const c=cv(i,320);let u=c.toDataURL('image/webp',.82);if(!u.startsWith('data:image/webp'))u=c.toDataURL('image/jpeg',.82);return u};
const b64=b=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok('data:image/webp;charset=zsk;base64,'+String(r.result).split(',')[1]);r.onerror=no;r.readAsDataURL(new Blob([b]))});
const WHY={twarz:'Nie widzę twarzy na tym zdjęciu. Zrób je z przodu, w dobrym świetle.',mala:'Twarz jest za mała. Podejdź bliżej albo wybierz inne zdjęcie.',postac:'Nie udało się równo oddzielić postaci od tła. Spróbuj na spokojniejszym tle.'};

window.zsFotoOkno=file=>new Promise(done=>{
  let W=null,tm=0,nr=0,zwykle=null,wyc=null;const back=document.activeElement,d=document.createElement('div');d.id='zsfo';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');d.setAttribute('aria-label','Zdjęcie zawodnika');
  d.innerHTML=`<div class="x"><div class="h"><h3>Zdjęcie zawodnika</h3><button class="z" aria-label="Zamknij"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button></div><div class="p w"><img alt="Podgląd zdjęcia" hidden></div><div class="b" hidden><i></i></div><p role="status"></p><div class="r"><button class="g" disabled>Użyj</button><button class="n">Bez wycinania</button><label>Zrób jeszcze raz<input type="file" accept="image/*"></label></div></div>`;
  document.body.appendChild(d);const $=q=>d.querySelector(q),P=$('.p'),I=$('.p img'),B=$('.b'),T=$('p'),G=$('.g'),N=$('.n');
  const stop=()=>{clearTimeout(tm);if(W){W.terminate();W=null}ls.set(null)},end=v=>{stop();document.removeEventListener('keydown',key,true);d.remove();if(back&&back.focus)back.focus({preventScroll:true});done(v)},key=e=>{if(e.key==='Escape'){e.stopPropagation();end(null)}};document.addEventListener('keydown',key,true);
  const show=u=>{I.src=u;I.hidden=false};
  const fail=(m,again)=>{stop();P.classList.remove('w');B.hidden=true;T.textContent=m;G.disabled=!zwykle;G.textContent='Użyj zwykłego zdjęcia';N.hidden=!again;if(again)N.textContent='Wytnij tło'};
  const wait=(s,n)=>{clearTimeout(tm);tm=setTimeout(()=>{if(n===nr)fail('Wycinanie trwa za długo. Zostaje zwykłe zdjęcie.',true)},s*1000)};
  let ost=null;
  const licz=async()=>{const n=nr,i=ost;wyc=null;P.classList.add('w');G.disabled=true;G.textContent='Użyj';N.hidden=false;N.textContent='Bez wycinania';B.hidden=true;T.textContent='Wycinam tło…';
    try{if(typeof Worker==='undefined'||typeof WebAssembly==='undefined')throw 0;
      ls.set('1');const c=cv(i,1600),S=c.getContext('2d').getImageData(0,0,c.width,c.height);c.width=c.height=0;
      W=new Worker(BASE+'praca.js?v='+WV);wait(45,n);
      W.onerror=e=>{e.preventDefault&&e.preventDefault();if(n===nr)fail('Na tym telefonie wycinanie nie działa. Zostaje zwykłe zdjęcie.')};
      W.onmessage=async e=>{if(n!==nr)return;const m=e.data;
        if(m.k==='pobieranie'){wait(45,n);if(m.p<1){B.hidden=false;$('.b i').style.width=Math.round(m.p*100)+'%';T.textContent=`Pobieram wycinanie tła: ${Math.round(m.p*29)} z 29 MB. Tylko za pierwszym razem.`}}
        else if(m.k==='licze'){wait(90,n);B.hidden=true;T.textContent='Wycinam tło…'}
        else if(m.k==='blad'){window.zsFotoBlad=m.m;fail(/^plik|fetch|network|load failed|rozmiar/i.test(m.m)?'Nie udało się pobrać wycinania. Sprawdź internet albo użyj zwykłego zdjęcia.':'Nie udało się wyciąć tła. Zostaje zwykłe zdjęcie.',true)}
        else if(m.k==='gotowe'){if(!m.webp)return fail(WHY[m.brak]||WHY.postac);const u=await b64(m.webp);if(n!==nr)return;stop();wyc=u;show(u);P.classList.remove('w');B.hidden=true;T.textContent='Tak będzie wyglądać w apce.';G.disabled=false}};
      W.postMessage(S,[S.data.buffer])}
    catch(e){if(n===nr)fail('Na tym telefonie wycinanie nie działa. Zostaje zwykłe zdjęcie.')}};
  const start=async f=>{const byl=ls.get();stop();const n=++nr;zwykle=wyc=null;P.classList.add('w');G.disabled=true;T.textContent='Wczytuję zdjęcie…';
    try{const i=await img(f);if(n!==nr)return;ost=i;zwykle=plain(i);show(zwykle)}catch(e){if(n===nr){I.hidden=true;fail('Nie udało się wczytać zdjęcia. Wybierz inne.')}return}
    if(byl)return fail('Poprzednie wycinanie zostało przerwane. Możesz użyć zwykłego zdjęcia albo spróbować jeszcze raz.',true);
    requestAnimationFrame(()=>setTimeout(()=>{if(n===nr)licz()},30))};
  G.onclick=()=>{if(wyc)end({url:wyc,cut:true});else if(zwykle)end({url:zwykle,cut:false})};
  N.onclick=()=>{if(N.textContent==='Wytnij tło'){nr++;licz()}else if(zwykle)end({url:zwykle,cut:false})};
  $('.z').onclick=()=>end(null);$('label input').onchange=e=>{const f=e.target.files&&e.target.files[0];e.target.value='';if(f)start(f)};
  start(file)});
})();
