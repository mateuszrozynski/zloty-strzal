/* Przycisk „Uwaga” (TYLKO app-test, TYLKO konto właściciela): zamraża ekran, rysujesz palcem, dyktujesz opis,
   uwagi zbierają się na tym telefonie (IndexedDB zs_uwagi) i wychodzą systemowym „Udostępnij” jako ponumerowane obrazki.
   Nic nie idzie do bazy ligi. Zrzut = odtworzenie strony z DOM (uwaga-zrzut.js), bo iOS nie daje stronie zrzutu ekranu. */
(() => {
  if (!/\/app-test\//.test(location.pathname) && location.hostname !== 'localhost') return;
  const ls = { get: k => { try { return localStorage.getItem(k) } catch (e) { return null } }, set: (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v) } catch (e) {} } };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------- pamięć telefonu ---------- */
  let dbP = null;
  const db = () => dbP = dbP || new Promise((ok, no) => {
    const r = indexedDB.open('zs_uwagi', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('u', { keyPath: 'id' });
    r.onsuccess = () => ok(r.result); r.onerror = () => { dbP = null; no(r.error) };
  });
  const tx = async (m, f) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('u', m), q = f(t.objectStore('u')); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error) }) };
  const wszystkie = () => tx('readonly', s => s.getAll()).then(a => a.sort((x, y) => x.id - y.id));
  const zapisz = u => tx('readwrite', s => s.put(u));
  const usun = id => tx('readwrite', s => s.delete(id));

  /* ---------- opis miejsca ---------- */
  let wersja = '?';
  const ekran = () => {
    const t = e => e ? e.textContent.replace(/\s+/g, ' ').trim().slice(0, 40) : '', wid = s => [...document.querySelectorAll(s)].find(e => e.getClientRects().length);
    const okno = t(wid('#zk-pop h2,.pyt h2,.pyt b,#kpadd h2,#gxp h2,#ovl h1,#ovl h2,#ovl h3,.ovl h2,.ovl h3')); let n;
    if (window.ZS_START) { const h = t(wid('#zs-start h1:not(.zst-logo),#zs-start h2')); n = 'Start' + (h ? ' › ' + h : '') }
    else {
      n = window.ZS_LOCAL ? 'Trening ze znajomymi' : window.ZS_LEAGUE === 'zloty-strzal' ? 'Liga' : 'Mecz zdalny';
      n += document.body.classList.contains('lockleg') ? ' › leg w toku' : (x => x ? ' › ' + x : '')(t(document.querySelector('nav button[aria-current=page]')));
    }
    return n + (okno ? ' › okno „' + okno + '”' : '');
  };
  /* co leży pod zaznaczeniem: krótkie napisy, żeby było wiadomo, o który element chodzi */
  const podKreska = kr => {
    const w = new Set(); host.style.display = 'none';
    try {
      kr.forEach(k => {
        const xs = k.map(p => p[0]), ys = k.map(p => p[1]), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...ys), d = Math.max(...ys);
        for (const fy of [.5, .2, .8]) for (const fx of [.5, .2, .8]) {
          const e = document.elementFromPoint(a + (b - a) * fx, c + (d - c) * fy); if (!e || e === document.body || e === document.documentElement) continue;
          const s = (e.getAttribute('aria-label') || e.innerText || e.textContent || '').replace(/\s+/g, ' ').trim(); if (s && s.length < 60) w.add(s);
        }
      });
    } finally { host.style.display = '' }
    return [...w].slice(0, 5);
  };

  /* ---------- zrzut ---------- */
  let libP = null, fontP = null;
  const lib = () => libP = libP || new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'uwaga-zrzut.js?v=1'; s.onload = ok; s.onerror = () => { libP = null; s.remove(); no(new Error('brak pliku zrzutu')) }; document.head.appendChild(s) });
  const b64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b) });
  const fonty = () => fontP = fontP || (async () => {
    const l = document.querySelector('link[href*="fonts.googleapis.com/css"]'); if (!l) return '';
    let css = await (await fetch(l.href)).text(); /* tylko łacina z polskimi znakami */
    css = css.split('/*').filter(x => /^ latin(-ext)? \*\//.test(x)).map(x => x.slice(x.indexOf('*/') + 2)).join('') || css;
    const u = [...new Set([...css.matchAll(/url\((https:[^)]+)\)/g)].map(m => m[1]))];
    const d = await Promise.all(u.map(async x => b64(await (await fetch(x)).blob())));
    u.forEach((x, i) => { css = css.split(x).join(d[i]) }); return css;
  })().catch(() => { fontP = null; return '' });
  const zaDlugo = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('za długo')), ms))]);
  const zrzut = async () => {
    await lib(); const css = await zaDlugo(fonty(), 4000).catch(() => '');
    const w = document.documentElement.clientWidth, h = innerHeight, sc = Math.min(2, 2400 / w);
    /* Przewinięcie: biblioteka przesuwa treść wewnętrznych okien, a całą stronę przesuwamy marginesem, bo transform zabrałby elementy „fixed”.
       Elementy „sticky” w kopii nie przyklejają się, więc zapisujemy, o ile są teraz odsunięte od swojego miejsca. */
    const tag = [], sy = document.documentElement.scrollTop || document.body.scrollTop;
    document.querySelectorAll('body *').forEach(e => {
      if (getComputedStyle(e).position !== 'sticky' || !e.getClientRects().length) return;
      const p = e.style.getPropertyValue('position'), pr = e.style.getPropertyPriority('position'), t = e.style.getPropertyValue('top'), tr = e.style.getPropertyPriority('top'), y = e.getBoundingClientRect().top;
      e.style.setProperty('position', 'static', 'important'); const d = y - e.getBoundingClientRect().top;
      p ? e.style.setProperty('position', p, pr) : e.style.removeProperty('position'); t ? e.style.setProperty('top', t, tr) : e.style.removeProperty('top');
      e.setAttribute('data-uw-d', d); tag.push(e);
    });
    try {
      return await modernScreenshot.domToCanvas(document.documentElement, {
        width: w, height: h, scale: sc, backgroundColor: '#0e152c', timeout: 6000, font: css ? { cssText: css } : false, filter: n => n !== host && n.id !== 'zs-cur', features: { restoreScrollPosition: true },
        onCloneEachNode: n => { if (n.getAttribute && n.getAttribute('data-uw-d') !== null) { n.style.setProperty('position', 'relative', 'important'); n.style.setProperty('top', n.getAttribute('data-uw-d') + 'px', 'important'); n.style.setProperty('bottom', 'auto', 'important') } },
        onCloneNode: r => { const b = sy && [...r.children].find(x => /^body$/i.test(x.localName)); if (b) { b.style.setProperty('transform', 'none', 'important'); b.style.setProperty('margin-top', (parseFloat(getComputedStyle(document.body).marginTop) || 0) - sy + 'px', 'important') } }
      });
    } finally { tag.forEach(e => e.removeAttribute('data-uw-d')) }
  };

  /* ---------- wygląd (shadow DOM, żeby style apki i przycisku nie wchodziły sobie w drogę) ---------- */
  const host = document.createElement('div'); host.id = 'zs-uwaga';
  host.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;z-index:2147482000';
  const R = host.attachShadow({ mode: 'open' });
  R.innerHTML = `<style>
*{box-sizing:border-box;margin:0;-webkit-tap-highlight-color:transparent;font-family:Montserrat,system-ui,sans-serif}
button{border:0;font-size:15px;font-weight:700;color:#f2ead6;background:#2b3557;border-radius:14px;min-height:48px;padding:0 16px;cursor:pointer;touch-action:manipulation}
button:disabled{opacity:.45}button.z{background:#e3bd62;color:#171308}button:focus-visible,textarea:focus-visible{outline:2px solid #f5d88f;outline-offset:2px}
#p{position:fixed;right:0;display:flex;border-radius:14px 0 0 14px;overflow:hidden;box-shadow:0 3px 14px #0008;opacity:.88;touch-action:none;user-select:none;-webkit-user-select:none}
#p button{border-radius:0;min-height:44px;padding:0 12px;font-size:13px;background:#e3bd62;color:#171308;touch-action:none}#p #il{background:#2b3557;color:#f5d88f;min-width:40px}
#o{position:fixed;inset:0;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none}
#o canvas{position:absolute;left:0;top:0;width:100%;height:100%;touch-action:none}#o #tl{pointer-events:none}
#o::after{content:"";position:absolute;inset:0;border:3px solid #e3bd62;pointer-events:none}
#b{position:absolute;left:12px;right:12px;bottom:calc(14px + env(safe-area-inset-bottom));display:flex;gap:8px;justify-content:center;transition:opacity .15s}
#b button{box-shadow:0 3px 14px #000a}#o.r #b{opacity:0;pointer-events:none}
#h{position:absolute;left:0;right:0;top:calc(12px + env(safe-area-inset-top));text-align:center;pointer-events:none;transition:opacity .15s}#h span{display:inline-block;background:#0e152ce6;color:#f2ead6;font-size:14px;font-weight:600;padding:8px 14px;border-radius:12px}#o.r #h,#o.k #h{opacity:0}
#s{position:fixed;inset:0;background:#0e152c;color:#f2ead6;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:calc(14px + env(safe-area-inset-top)) 16px calc(24px + env(safe-area-inset-bottom))}
#s>div{max-width:560px;margin:0 auto}h2{font-size:20px;font-weight:800;margin:0 0 12px}p{font-size:14px;line-height:1.45;color:#b9c0d6;margin:8px 0}
textarea{display:block;width:100%;min-height:104px;font-size:17px;line-height:1.4;color:#f2ead6;background:#1b2443;border:1px solid #46527c;border-radius:14px;padding:12px;resize:none}
.w{display:flex;gap:8px;margin:12px 0}.w button{flex:1}img{display:block;width:100%;border-radius:12px;border:1px solid #37436b}
.u{display:grid;grid-template-columns:96px 1fr;gap:12px;align-items:start;padding:14px 0;border-top:1px solid #2b3557}.u b{font-size:14px;display:block;margin-bottom:6px}.u textarea{min-height:76px;font-size:16px}.u button{min-height:44px;margin-top:8px;background:none;color:#b9c0d6;padding:0 4px;font-size:14px}
[hidden]{display:none!important}</style>
<div id="p" hidden><button id="uw">Uwaga</button><button id="il" aria-label="Lista uwag" hidden></button></div><div id="m"></div>`;
  const $ = s => R.querySelector(s), M = $('#m'), P = $('#p');
  /* gesty i klawisze z naszych ekranów nie mogą dojść do apki (przesunięcie = Menu, klawisze = wpis wyniku) */
  ['touchstart', 'touchmove', 'touchend', 'touchcancel', 'pointerdown', 'pointermove', 'pointerup', 'mousedown', 'mouseup', 'click', 'keydown', 'keyup', 'keypress', 'input', 'focusin', 'focusout', 'wheel'].forEach(t => host.addEventListener(t, e => e.stopPropagation(), { passive: true }));

  /* apka ma na dokumencie „przechwytujące” kliknięcia (okienko „?” zamyka się i zjada stuknięcie), więc nasze przyciski obsługujemy wcześniej, na oknie */
  addEventListener('click', e => { const s = e.composedPath(); if (!s.includes(host)) return; e.stopImmediatePropagation(); const b = s.find(x => x.tagName === 'BUTTON'); if (b && !b.disabled && b.onclick) b.onclick(e) }, true);

  const licznik = async () => { const n = (await wszystkie().catch(() => [])).length; $('#il').textContent = n; $('#il').hidden = !n };
  const zamknij = () => { M.innerHTML = ''; P.hidden = false; licznik() };

  /* ---------- rysowanie ---------- */
  const kresl = (c, kr, sc) => {
    c.lineCap = c.lineJoin = 'round';
    for (const [kol, gr] of [['#ffffffcc', 8], ['#e5202b', 5]]) { c.strokeStyle = c.fillStyle = kol; c.lineWidth = gr * sc;
      kr.forEach(k => { c.beginPath(); if (k.length < 2) { c.arc(k[0][0] * sc, k[0][1] * sc, gr * sc, 0, 7); c.fill(); return } k.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0] * sc, p[1] * sc)); c.stroke() }) }
  };
  function start() {
    P.hidden = true; const W = document.documentElement.clientWidth, H = innerHeight, gdzie = ekran(), kr = []; let akt = null, tlo = null, blad = '', koniec = false;
    M.innerHTML = '<div id="o"><canvas id="tl"></canvas><canvas id="ry"></canvas><div id="h"><span>Zaznacz palcem, co nie pasuje</span></div><div id="b"><button id="x">Anuluj</button><button id="c" disabled>Cofnij</button><button id="d" class="z">Dalej</button></div></div>';
    const o = $('#o'), ry = $('#ry'), D = Math.min(3, devicePixelRatio || 1); ry.width = W * D; ry.height = H * D; o.querySelectorAll('canvas').forEach(x => { x.style.width = W + 'px'; x.style.height = H + 'px' }); const c = ry.getContext('2d');
    const rysuj = () => { c.clearRect(0, 0, ry.width, ry.height); kresl(c, kr, D); $('#c').disabled = !kr.length; o.classList.toggle('k', !!kr.length) };
    const zdj = zaDlugo(zrzut(), 15000).then(k => { tlo = k; const t = $('#tl'); if (!koniec && t) { t.width = k.width; t.height = k.height; t.getContext('2d').drawImage(k, 0, 0) } }).catch(e => { blad = String(e && e.message || e); console.warn('uwaga: zrzut', blad) });
    ry.onpointerdown = e => { if (akt) return; e.preventDefault(); try { ry.setPointerCapture(e.pointerId) } catch (x) {} akt = { id: e.pointerId, k: [[e.clientX, e.clientY]] }; kr.push(akt.k); o.classList.add('r'); rysuj() };
    ry.onpointermove = e => { if (!akt || e.pointerId !== akt.id) return; (e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e]).forEach(q => akt.k.push([Math.round(q.clientX * 10) / 10, Math.round(q.clientY * 10) / 10])); rysuj() };
    ry.onpointerup = ry.onpointercancel = e => { if (akt && e.pointerId === akt.id) { akt = null; o.classList.remove('r') } };
    o.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
    $('#x').onclick = () => { koniec = true; zamknij() };
    $('#c').onclick = () => { kr.pop(); rysuj() };
    $('#d').onclick = () => {
      koniec = true; const pod = podKreska(kr), u = { id: Date.now(), txt: '', gdzie, pod, okno: W + '×' + H, wer: wersja, ikona: !!(navigator.standalone || matchMedia('(display-mode: standalone)').matches) };
      opis(u, zdj.then(() => { /* uwaga jest zapisana od razu, opis dopisuje się w trakcie dyktowania */
        const k = document.createElement('canvas'), sc = tlo ? tlo.width / W : 2; k.width = Math.round(W * sc); k.height = Math.round(H * sc); const x = k.getContext('2d');
        if (tlo) x.drawImage(tlo, 0, 0); else { x.fillStyle = '#0e152c'; x.fillRect(0, 0, k.width, k.height); u.blad = blad }
        kresl(x, kr, sc); u.img = k.toDataURL('image/jpeg', .86);
      }));
    };
  }

  /* ---------- opis ---------- */
  function opis(u, gotowe) {
    M.innerHTML = '<div id="s"><div><h2>Co tu nie pasuje?</h2><textarea id="t" aria-label="Opis uwagi" placeholder="Stuknij mikrofon na klawiaturze i mów"></textarea><div class="w"><button id="x">Usuń</button><button id="g" class="z">Zapisz</button></div><p id="i" role="status">Robię obrazek…</p><img id="f" alt="Podgląd zaznaczonego ekranu" hidden></div></div>';
    const t = $('#t'), i = $('#i'); let skasowana = false, tm; t.focus(); /* w tym samym stuknięciu, inaczej iPhone nie wysunie klawiatury */
    const zapis = async () => { if (skasowana || !u.img) return true; try { await zapisz(u); return true } catch (e) { i.textContent = 'Nie udało się zapisać uwagi na telefonie: ' + (e && e.message || e); return false } };
    const g = gotowe.then(() => { if (skasowana) return; if (R.contains(i)) { i.textContent = u.blad ? 'Obrazek ekranu się nie udał. Zapisze się samo zaznaczenie, opis i nazwa ekranu.' : u.gdzie; $('#f').src = u.img; $('#f').hidden = false } return zapis() });
    t.oninput = () => { u.txt = t.value; clearTimeout(tm); tm = setTimeout(zapis, 400) };
    $('#x').onclick = async () => { skasowana = true; clearTimeout(tm); await usun(u.id).catch(() => {}); zamknij() };
    $('#g').onclick = async () => { $('#g').disabled = true; clearTimeout(tm); u.txt = t.value; await g; if (await zapis()) zamknij(); else $('#g').disabled = false };
  }

  /* ---------- obrazek do wysłania: nagłówek z numerem, ekran z zaznaczeniem, opis, dane techniczne ---------- */
  const wiersze = (c, s, w) => { const o = []; String(s).split('\n').forEach(a => { let l = ''; a.split(/\s+/).forEach(x => { const n = l ? l + ' ' + x : x; if (l && c.measureText(n).width > w) { o.push(l); l = x } else l = n }); o.push(l) }); return o };
  const obraz = s => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('obrazek')); i.src = s });
  const plik = async (u, nr, ile) => {
    const im = await obraz(u.img), W = Math.max(720, im.width), k = document.createElement('canvas'), c = k.getContext('2d'), m = 28, F = (g, r) => `${g} ${r}px Montserrat, system-ui, sans-serif`;
    c.font = F(600, 32); const op = wiersze(c, u.txt.trim() || '(bez opisu)', W - 2 * m);
    const d = new Date(u.id), dane = [`Ekran: ${u.gdzie}`, ...(u.pod.length ? ['W zaznaczeniu: ' + u.pod.join(' | ')] : []), `app-test ${u.wer}, okno ${u.okno}, ${u.ikona ? 'z ikony' : 'w przeglądarce'}, ${d.toLocaleString('pl-PL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}`, ...(u.blad ? ['Zrzut nieudany: ' + u.blad] : [])];
    c.font = F(500, 22); const dw = dane.flatMap(x => wiersze(c, x, W - 2 * m)), g = 84 + op.length * 42 + 22;
    k.width = W; k.height = g + im.height + 24 + dw.length * 32 + 16;
    c.fillStyle = '#0e152c'; c.fillRect(0, 0, k.width, k.height); c.textBaseline = 'top';
    c.fillStyle = '#f5d88f'; c.font = F(800, 38); c.fillText(`Uwaga ${nr} z ${ile}`, m, 26);
    c.fillStyle = '#fff'; c.font = F(600, 32); op.forEach((x, i) => c.fillText(x, m, 84 + i * 42));
    c.drawImage(im, Math.round((W - im.width) / 2), g);
    c.fillStyle = '#b9c0d6'; c.font = F(500, 22); dw.forEach((x, i) => c.fillText(x, m, g + im.height + 24 + i * 32));
    const b = await new Promise(ok => k.toBlob(ok, 'image/jpeg', .88)); if (!b) throw new Error('obrazek');
    return new File([b], `uwaga-${String(nr).padStart(2, '0')}.jpg`, { type: 'image/jpeg' });
  };

  /* ---------- lista i wysyłka ---------- */
  async function lista(info) {
    P.hidden = true; let L; try { L = await wszystkie() } catch (e) { L = []; info = 'Nie mogę odczytać uwag z telefonu: ' + (e && e.message || e) }
    M.innerHTML = `<div id="s"><div><h2>Uwagi (${L.length})</h2><p id="i" role="status">${esc(info || (L.length ? 'Udostępnij, wybierz „Zachowaj obrazy” i wrzuć je razem do czatu projektu.' : 'Nie ma żadnych uwag.'))}</p><div class="w"><button id="x">Wróć</button><button id="g" class="z" ${L.length ? '' : 'hidden'} disabled>Przygotowuję…</button></div><div class="w" id="po" hidden><button id="k">Usuń wysłane</button></div>${L.map((u, i) => `<div class="u"><img src="${u.img}" alt="Uwaga ${i + 1}"><div><b>${i + 1}. ${esc(u.gdzie)}</b><textarea data-i="${i}" aria-label="Opis uwagi ${i + 1}" placeholder="Bez opisu">${esc(u.txt)}</textarea><button data-u="${u.id}">Usuń uwagę ${i + 1}</button></div></div>`).join('')}</div></div>`;
    const g = $('#g'), i = $('#i'); let pliki = null, nr = 0, tm;
    const szykuj = async () => { const n = ++nr; pliki = null; g.disabled = true; g.textContent = 'Przygotowuję…'; try { const o = []; for (let j = 0; j < L.length; j++) { o.push(await plik(L[j], j + 1, L.length)); if (n !== nr) return } pliki = o; g.disabled = false; g.textContent = 'Udostępnij' } catch (e) { if (n === nr) { i.textContent = 'Nie udało się przygotować obrazków: ' + (e && e.message || e); g.textContent = 'Udostępnij' } } };
    $('#x').onclick = () => { nr++; zamknij() };
    R.querySelectorAll('.u textarea').forEach(t => t.oninput = () => { const u = L[+t.dataset.i]; u.txt = t.value; nr++; pliki = null; g.disabled = true; g.textContent = 'Przygotowuję…'; clearTimeout(tm); tm = setTimeout(async () => { try { await zapisz(u) } catch (e) { i.textContent = 'Nie udało się zapisać opisu.' } szykuj() }, 500) });
    R.querySelectorAll('[data-u]').forEach(b => b.onclick = async () => { nr++; await usun(+b.dataset.u); lista() });
    $('#k').onclick = async () => { nr++; for (const u of L) await usun(u.id); zamknij() };
    const pobierz = () => pliki.forEach((f, j) => setTimeout(() => { const a = document.createElement('a'), h = URL.createObjectURL(f); a.href = h; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(h), 6e4) }, j * 350));
    g.onclick = async () => { /* pliki są gotowe wcześniej: Safari pozwala udostępniać tylko bezpośrednio po stuknięciu */
      if (!pliki) return;
      try {
        if (navigator.canShare && navigator.canShare({ files: pliki })) { await navigator.share({ files: pliki }); i.textContent = 'Gotowe. Uwagi są nadal na telefonie, usuń je, gdy wrzucisz obrazki do czatu.' }
        else { pobierz(); i.textContent = 'Obrazki pobierają się na to urządzenie. Wrzuć je razem do czatu projektu.' }
        $('#po').hidden = false;
      } catch (e) { if (e && e.name === 'AbortError') return; i.textContent = 'Udostępnianie się nie udało (' + (e && e.message || e) + '). Uwagi są bezpieczne, spróbuj jeszcze raz.' }
    };
    if (L.length) szykuj();
  }

  /* ---------- przycisk przy prawej krawędzi: stuknięcie = uwaga, przeciągnięcie w górę/dół = przestawienie ---------- */
  const ustaw = y => { const v = Math.max(.08, Math.min(.88, y)); P.style.top = `calc(${(v * 100).toFixed(1)}vh)`; return v };
  let poz = ustaw(+ls.get('zs_uwaga_y') || .4), cg = null, byl = false;
  P.addEventListener('pointerdown', e => { cg = { y: e.clientY, p: poz, id: e.pointerId }; byl = false });
  addEventListener('pointermove', e => { if (!cg || e.pointerId !== cg.id) return; const d = e.clientY - cg.y; if (!byl && Math.abs(d) < 8) return; byl = true; poz = ustaw(cg.p + d / innerHeight) }, true); /* na window: mysz może wyjechać poza przycisk */
  const pusc = () => { if (!cg) return; if (byl) ls.set('zs_uwaga_y', String(poz)); cg = null; setTimeout(() => { byl = false }, 60) };
  addEventListener('pointerup', pusc, true); addEventListener('pointercancel', pusc, true);
  $('#uw').onclick = () => { if (!byl) start() }; $('#il').onclick = () => { if (!byl) lista() };

  /* ---------- tylko konto właściciela ---------- */
  const pokaz = on => { if (!on) { if (host.isConnected) { M.innerHTML = ''; host.remove() } return } if (host.isConnected) return;
    document.documentElement.appendChild(host); zamknij(); setTimeout(() => { lib().catch(() => {}); fonty() }, 2500); /* zapas: pierwsze stuknięcie bez czekania */
    fetch('sw.js').then(r => r.text()).then(s => { const m = s.match(/const V = '([^']+)'/); if (m) wersja = m[1] }).catch(() => {}) };
  /* zs-auth przychodzi dopiero po sprawdzeniu konta; Trening ze znajomymi nie łączy się z kontem, tam działa zapamiętany znacznik */
  document.addEventListener('zs-auth', () => { const u = window.ZS && window.ZS.user, ja = !!(u && u.uid === window.ZS_OWNER); ls.set('zs_uwaga', ja ? '1' : null); pokaz(ja) });
  if (ls.get('zs_uwaga') === '1') pokaz(true);
})();
