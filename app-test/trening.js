/* Trening (ekran startowy → Trening): tryby dla jednej osoby + wejście do meczu ze znajomymi.
   Osobne dane: localStorage „zs_trening”. Nic nie czyta z ligi ani do niej nie zapisuje.
   Z apki bierze tylko dźwięk kliknięcia, komentatora i podpowiedź zejścia (mostek window.zsApp z mkpwa.py).
   Rysuje start.js: zsTrening.draw(root, {home, friends}). */
(function () {
  const KEY = 'zs_trening';
  let D = null; try { D = JSON.parse(localStorage.getItem(KEY) || 'null') } catch (e) {}
  D = Object.assign({ cur: {}, hist: {}, tr: {}, del: [], x: { start: 501, out: 'double' } }, D || {});
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(D)) } catch (e) { if (window.zsMsg) window.zsMsg('Brak miejsca w pamięci telefonu, wynik się nie zapisał.') } };
  let view = 'list', tab = 'graj', mult = 1, ask = false, root = null, nav = {};
  const app = () => window.zsApp || {};
  const lot = n => n + ' ' + (n === 1 ? 'lotka' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'lotki' : 'lotek');
  const f1 = v => (Math.round(v * 10) / 10).toFixed(1).replace('.', ',');
  const LISTA = { od1: [...Array(20)].map((_, i) => i + 1), dbl: [...Array(20)].map((_, i) => i + 1).concat(25) };
  const NAZ = { od1: 'Od 1 do 20', dbl: 'Kończenie doublem' };
  const lab = (m, t) => m === 'dbl' ? (t === 25 ? 'BULL' : 'D' + t) : String(t);
  const xkey = r => 'x' + r.start + r.out, key = (m, c) => m === 'x01' ? xkey(c.r) : m;
  const best = (k, bez) => { const h = (D.hist[k] || []).filter(x => x.id !== bez); return h.length ? Math.min(...h.map(x => x.n)) : null };

  /* ---------- liczenie ---------- */
  function simH(m, ev) { /* ev: 1 = trafione, 0 = pudło */
    const L = LISTA[m], per = []; let i = 0, n = 0;
    for (const e of ev) { if (i >= L.length) break; n++; per[i] = (per[i] || 0) + 1; if (e) i++ }
    return { i, n, per, L, done: i >= L.length };
  }
  function simX(r, ev) { /* te same zasady przerzutu co w lidze */
    let rem = r.start, st = rem, darts = [], n = 0, pts = 0, done = false; const visits = [];
    const end = (bust, fin) => { const score = bust ? 0 : darts.reduce((s, d) => s + d[0] * d[1], 0); visits.push({ p: 0, start: st, darts, score, bust, fin }); pts += score; if (bust) rem = st; st = rem; darts = [] };
    for (const [s, k] of ev) {
      if (done) break; const v = s * k; n++; darts = darts.concat([[s, k]]);
      if (v > rem || (r.out === 'double' && (rem - v === 1 || (rem === v && k !== 2)))) end(true, false);
      else { rem -= v; if (!rem) { done = true; end(false, true) } else if (darts.length === 3) end(false, false) }
    }
    return { rem, darts, visits, n, pts, done, last: visits[visits.length - 1] };
  }
  /* kształt, którego oczekuje komentator apki (announce) */
  const forVoice = (s, r) => ({ visits: s.visits, pov: [], place: s.done ? [0] : [], phase: s.done ? 'done' : 'play', who: s.done ? null : 0, vis: { p: 0, darts: s.darts }, rem: [s.rem], rl: [], dbl: r.out === 'double' });

  const sim = m => m === 'x01' ? simX(D.cur.x01.r, D.cur.x01.ev) : simH(m, D.cur[m].ev);
  function rec(m) { /* skończona próba trafia do historii raz; cofnięcie ostatniej lotki ją wycofuje */
    const c = D.cur[m], s = sim(m), k = key(m, c), H = D.hist[k] = D.hist[k] || [];
    if (s.done && !c.id) { c.id = Date.now(); H.push(m === 'x01' ? { id: c.id, n: s.n, sr: +(s.pts / s.n * 3).toFixed(2) } : { id: c.id, n: s.n, per: s.per }); if (H.length > 2000) { const b = best(k), i = H.findIndex(x => x.n !== b); H.splice(i < 0 ? 0 : i, 1) } }
    else if (!s.done && c.id) { D.del.push(c.id); D.hist[k] = H.filter(x => x.id !== c.id); delete c.id }
    trofea(m, c, s); keep(); window.zsKonto.zmiana(s.done);
  }
  /* ---------- trofea treningowe (osobne od ligowych; rysunki te same, z apki) ----------
     [id, rysunek w apce, poziom, tryb, nazwa, warunek, sprawdzenie próby]; D.tr[id] = [{k: próba, at: data}] */
  const seria = ev => { let a = 0, b = 0; for (const e of ev) { a = e ? a + 1 : 0; if (a > b) b = a } return b };
  const TRO = [
    ['t180', 'v180', 'l', 'x01', 'Maksimum', 'Rzuć 180 w jednej kolejce.', (c, s) => s.visits.some(v => v.score === 180)],
    ['t30', 'perf', 'l', 'od1', 'Ekspres', 'Przejdź od 1 do 20 w najwyżej 30 lotkach.', (c, s) => s.done && s.n <= 30],
    ['t10', 'zel', 'g', 'od1', 'Dziesięć z rzędu', 'Traf 10 liczb pod rząd w „Od 1 do 20”.', c => seria(c.ev) >= 10],
    ['t100', 'z100', 'g', 'x01', 'Wielkie zejście', 'Zejdź ze 100 lub więcej w jednej kolejce.', (c, s) => s.done && s.last.start >= 100],
    ['t12', 'l12', 'g', 'x01', 'Dwanaście lotek', 'Skończ leg 301 w najwyżej 12 lotkach.', (c, s) => s.done && c.r.start === 301 && s.n <= 12],
    ['td80', 'dom', 'g', 'dbl', 'Król doubli', 'Przejdź „Kończenie doublem” w najwyżej 80 lotkach.', (c, s) => s.done && s.n <= 80],
    ['td4', 's4', 'g', 'dbl', 'W gazie', 'Traf 4 double z rzędu.', c => seria(c.ev) >= 4],
    ['tb', 'wb', 's', 'dbl', 'Kropka nad i', 'Traf kończącego bulla pierwszą lotką.', (c, s) => s.done && s.per[20] === 1]
  ].map(([id, a, t, m, nm, ds, f]) => ({ id, a, t, m, nm, ds, f }));
  let nowe = null, noweT = 0;
  function trofea(m, c, s) { /* cofnięcie lotki, która dała trofeum, zabiera je */
    for (const a of TRO) if (a.m === m) {
      const L = D.tr[a.id] = D.tr[a.id] || [], i = L.findIndex(x => x.k === c.k), z = c.ev.length > 0 && a.f(c, s);
      if (z && i < 0) { L.push({ k: c.k, at: Date.now() }); nowe = a; clearTimeout(noweT); noweT = setTimeout(() => { nowe = null; const e = document.querySelector('.trnt'); if (e) e.remove() }, 3500) }
      else if (!z && i >= 0) { D.del.push(L[i].k + '|' + L[i].at); L.splice(i, 1); if (nowe === a) nowe = null }
    }
  }
  const start = m => { D.cur[m] = m === 'x01' ? { r: { ...D.x }, ev: [], k: Date.now() } : { ev: [], k: Date.now() }; mult = 1; ask = false; view = m; keep(); redraw(); root.scrollTop = 0 };
  const open = m => { const c = D.cur[m]; if (c && c.ev.length && !c.id) { view = m; mult = 1; ask = false; redraw() } else if (m === 'x01') { view = 'xset'; redraw() } else start(m) };

  /* ostatnie 5 skończonych prób, najnowsza pierwsza */
  const ost = k => { const h = (D.hist[k] || []).slice(-5).reverse(); return h.length > 1 ? `<p class="mut trrec">Ostatnie wyniki: ${h.map(x => x.n).join(' · ')}</p>` : '' };

  /* ---------- rysunki ---------- */
  const TAR = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
  function tarcza(m, t) {
    const pt = (r, a) => (r * Math.sin(a)).toFixed(1) + ' ' + (-r * Math.cos(a)).toFixed(1), W = Math.PI / 20;
    const pole = (r0, r1, k) => { const a = k * 2 * W; return `M${pt(r1, a - W)}A${r1} ${r1} 0 0 1 ${pt(r1, a + W)}L${pt(r0, a + W)}A${r0} ${r0} 0 0 0 ${pt(r0, a - W)}Z` };
    let h = '';
    TAR.forEach((x, k) => {
      const on = x === t, z = k % 2 ? ' b' : '';
      h += `<path class="p${z}${on && m === 'od1' ? ' on' : ''}" d="${pole(17, 82, k)}"/><path class="r${z}${on ? ' on' : ''}" d="${pole(82, 95, k)}"/>`;
      if (on && m === 'od1') h += `<path class="p on" d="${pole(17, 95, k)}"/>`;
      h += `<text class="${on ? 'on' : ''}" x="${(107 * Math.sin(k * 2 * W)).toFixed(1)}" y="${(-107 * Math.cos(k * 2 * W) + 4.6).toFixed(1)}">${x}</text>`;
    });
    return `<svg class="trt" viewBox="-117 -117 234 234" aria-hidden="true">${h}<circle class="r${t === 25 ? ' on' : ''}" r="${t === 25 ? 15 : 12}"/></svg>`;
  }
  const IC = { x: '<path d="M15 5l-7 7 7 7"/>', un: '<path d="M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3"/>', on: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 010 6M18 6.5a7.8 7.8 0 010 11"/>', off: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5"/>' };
  const ic = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;
  const ICT = {
    od1: '<path d="M4 8l2.5-2v12M12 7.5a3 3 0 016 .3c0 3-6 5.4-6 10.200h6.5"/>',
    dbl: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.8"/><path d="M12 3v3.200M12 17.800V21"/>',
    x01: '<circle cx="12" cy="8" r="3.6"/><path d="M5 20a7 7 0 0114 0"/>',
    fr: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3 19.500a6 6 0 0112 0M15.5 5.600a3.2 3.2 0 010 5.900M17.5 14.200a6 6 0 013.5 5.3"/>'
  };
  const tile = (k, t, s, z) => `<button class="zst-tile" data-tr="${k}"><span class="zst-ic"><svg viewBox="0 0 24 24" aria-hidden="true">${ICT[k]}</svg></span><span><b>${t}</b><small>${s}</small>${z ? `<em class="trz">${z}</em>` : ''}</span></button>`;
  function stan(m) {
    const c = D.cur[m];
    if (c && c.ev.length && !c.id) { const s = sim(m); return m === 'x01' ? `W trakcie ${c.r.start}: zostało ${s.rem}` : `W trakcie: ${s.i} z ${s.L.length}` }
    if (m === 'x01') return '';
    return best(m) ? 'Rekord: ' + lot(best(m)) : '';
  }
  const kaf = (t, v, z) => `<div${z ? ' class="zl"' : ''}><small>${t}</small><b>${v}</b></div>`;
  const pas = (t, extra) => `<div class="trp"><button class="trb" data-a="exit" aria-label="Wróć do trybów">${ic('x')}</button><b>${t}</b>${extra || ''}<button class="trb trn" data-a="new">${ask ? 'Na pewno?' : 'Od nowa'}</button></div>`;

  const art = (a, on) => { try { return app().trofeum({ id: a.a, t: a.t }, on) } catch (e) { return '' } };
  const kiedy = t => new Date(t).toLocaleDateString('pl-PL', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const srd = L => L.reduce((a, b) => a + b, 0) / L.length;
  function kWyn(k, t, m) { /* rekordy jednego trybu */
    const H = D.hist[k] || []; if (!H.length) return ''; let trud = '';
    if (m) { const P = LISTA[m].map((x, i) => [lab(m, x), srd(H.map(h => h.per ? h.per[i] : 1))]).filter(x => x[1] > 1).sort((a, b) => b[1] - a[1]).slice(0, 3); if (P.length) trud = `<p class="trtr">Najtrudniejsze ${P.map(x => `<span><b>${x[0]}</b> śr. ${f1(x[1])}</span>`).join('')}</p>` }
    return `<div class="zst-card trkw"><b>${t}</b><div class="trst">${kaf('Rekord', best(k))}${m ? kaf('Średnio', f1(srd(H.map(h => h.n)))) : kaf('Średnia', f1(srd(H.map(h => h.sr))))}${kaf(m ? 'Próby' : 'Legi', H.length)}</div>${H.length > 1 ? `<p class="mut">Ostatnie: ${H.slice(-6).reverse().map(x => x.n).join(' · ')}</p>` : ''}${trud}</div>`;
  }
  function kMecze() { /* mecze ze znajomymi z tego telefonu: tylko odczyt */
    let S = null; try { S = JSON.parse(localStorage.getItem('zs_localdb') || 'null') } catch (e) {} if (!S) return '';
    const L = Object.values(S.legs || {}), T = Object.entries(S.tournaments || {}).filter(([, t]) => t.status === 'done').map(([id, t]) => { const w = {}; (t.players || []).forEach(p => { w[p] = 0 }); L.filter(l => l.tid === id).forEach(l => { const z = (l.place || [])[0]; if (z != null) w[z] = (w[z] || 0) + 1 }); return { d: t.date, c: t.createdAt || 0, w: Object.entries(w).sort((a, b) => b[1] - a[1]) } }).sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : b.c - a.c);
    return T.length ? `<div class="zst-sec">Ze znajomymi: wygrane legi</div>${T.slice(0, 20).map(t => `<div class="zst-card trme"><small>${t.d.split('-').reverse().join('.')}</small><p>${t.w.map(([n, k], i) => `<span class="${i ? '' : 'w'}">${esc(n)} <b>${k}</b></span>`).join('')}</p></div>`).join('')}` : '';
  }
  function hWyn() {
    const h = kWyn('od1', NAZ.od1, 'od1') + kWyn('dbl', NAZ.dbl, 'dbl') + [[501, 'double'], [501, 'single'], [301, 'double'], [301, 'single']].map(([a, o]) => kWyn(xkey({ start: a, out: o }), `Leg ${a} ${o}`)).join('');
    return (h ? '<p class="mut trrec">Rekord to najmniej lotek.</p>' + h : '<div class="zst-card">Nie masz jeszcze wyników. Pojawią się po pierwszej skończonej próbie.</div>') + window.zsKonto.pasek() + kMecze();
  }
  function hTro() {
    const mam = TRO.filter(a => (D.tr[a.id] || []).length), n = mam.length;
    return `<p class="mut trrec">Zdobyte ${n} z ${TRO.length}. Tylko z treningu, osobno od ligi.</p><div class="trtg">${mam.concat(TRO.filter(a => !mam.includes(a))).map(a => { const L = D.tr[a.id] || [], z = L.length; return `<div class="${z ? 't' + a.t : 'nie'}">${art(a, z ? 1 : 0)}<b>${a.nm}</b><small>${a.ds}</small>${z ? `<em>${kiedy(L[0].at)}${z > 1 ? ` · ×${z}` : ''}</em>` : ''}</div>` }).join('')}</div>`;
  }
  function hList() {
    return `<div class="zst-in"><button class="zst-back" data-a="home">← Wróć</button><div class="trh"><h2>Trening</h2>${window.zsProfil.maly()}</div><div class="trtab" role="tablist">${[['graj', 'Graj'], ['wyniki', 'Wyniki'], ['trofea', 'Trofea']].map(([k, t]) => `<button role="tab" data-tab="${k}" aria-selected="${tab === k}">${t}</button>`).join('')}</div>` + (tab === 'wyniki' ? hWyn() : tab === 'trofea' ? hTro() : hGraj()) + '</div>';
  }
  function hGraj() {
    return `<div class="zst-sec trs">Sam</div>` +
      tile('od1', NAZ.od1, 'Traf po kolei każdą liczbę. Pole dowolne.', stan('od1')) +
      tile('dbl', NAZ.dbl, 'Podwójne od 1 do 20, na koniec bull.', stan('dbl')) +
      tile('x01', '301 / 501', 'Zwykły leg w pojedynkę.', stan('x01')) +
      `<div class="zst-sec">Ze znajomymi</div>` + tile('fr', 'Mecz na jednym telefonie', 'Od dwóch graczy, bez logowania.');
  }
  function hSet() {
    const seg = (a, L) => `<div class="trseg">${L.map(([v, t]) => `<button data-x="${a}" data-v="${v}" aria-pressed="${String(D.x[a]) === String(v)}">${t}</button>`).join('')}</div>`, b = best(xkey(D.x));
    return `<div class="zst-in"><button class="zst-back" data-a="list">← Wróć</button><h2>Leg w pojedynkę</h2>
      <div class="zst-card"><b>Punkty</b>${seg('start', [[301, '301'], [501, '501']])}</div>
      <div class="zst-card"><b>Zakończenie</b>${seg('out', [['single', 'Single'], ['double', 'Double']])}</div>
      <p class="mut trrec">${b ? 'Rekord: ' + lot(b) : 'Jeszcze bez rekordu.'}</p>${ost(xkey(D.x))}<button class="zst-btn" data-a="go">Zacznij</button></div>`;
  }
  function hHit(m) {
    const s = simH(m, D.cur[m].ev), t = s.L[s.i], w = s.n % 3, b = best(m);
    return `<div class="trg">${pas(NAZ[m])}
      <div class="trc"><small>Traf</small><b>${m === 'dbl' && t === 25 ? 'BULL' : lab(m, t)}</b></div>
      <div class="trtw">${tarcza(m, t)}</div>
      <div class="trk" role="img" aria-label="Zaliczone ${s.i} z ${s.L.length}">${s.L.map((_, i) => `<i class="${i < s.i ? 'ok' : i === s.i ? 'te' : ''}"></i>`).join('')}</div>
      <div class="trst">${kaf('Zaliczone', `${s.i}<u>/${s.L.length}</u>`)}${kaf('Lotki', s.n)}${kaf('Rekord', b || '–')}</div>
      <div class="trl"><span>${w + 1}. lotka</span>${[0, 1, 2].map(i => { const e = i < w ? D.cur[m].ev[s.n - w + i] : null; return `<i class="${e === 1 ? 'ok' : e === 0 ? 'no' : ''}"></i>` }).join('')}<button class="trb" data-a="undo" ${s.n ? '' : 'disabled'}>${ic('un')}Cofnij</button></div>
      <div class="trd"><button data-h="0">Pudło</button><button data-h="1" class="ok">Trafione</button></div></div>`;
  }
  const sk = d => !d[0] ? '0' : d[0] === 25 ? (d[1] === 2 ? 'Bull' : '25') : (d[1] === 3 ? 'T' : d[1] === 2 ? 'D' : '') + d[0];
  function hX() {
    const c = D.cur.x01, s = simX(c.r, c.ev), b = best(xkey(c.r)); let co = '';
    try { co = app().coHint ? app().coHint(s.rem, 3 - s.darts.length, c.r.out === 'double').trim() : '' } catch (e) {}
    const L = s.last, v = app().voice;
    return `<div class="trg trx">${pas(`${c.r.start} ${c.r.out}`, v ? `<button class="trb" data-a="voice" aria-label="Komentator">${ic(v === 'off' ? 'off' : 'on')}${v === 'off' ? '' : v.toUpperCase()}</button>` : '')}
      <div class="trr"><b>${s.rem}</b><div class="tr3">${[0, 1, 2].map(i => { const d = s.darts[i]; return `<span class="${d ? 'on k' + (d[0] ? d[1] : 0) : ''}">${d ? sk(d) : '–'}</span>` }).join('')}</div>
        <div class="trco">${co ? `<small>Zejście</small>${co.split(/\s+/).map(x => `<i>${x}</i>`).join('')}` : ''}</div>
        <div class="trla${L && L.bust ? ' bu' : ''}">${L && !s.darts.length ? `Ostatnia kolejka: ${L.darts.map(sk).join(' · ')} = <b>${L.bust ? 'przerzut' : L.score}</b>` : ''}</div></div>
      <div class="trst">${kaf('Lotki', s.n)}${kaf('Średnia', s.visits.length ? f1(s.pts / s.visits.reduce((q, x) => q + x.darts.length, 0) * 3) : '–')}${kaf('Rekord', b || '–')}</div>
      <div class="trkp"><div class="m">${[['Single', 1], ['Double', 2], ['Triple', 3]].map(([t, k]) => `<button data-m="${k}" aria-pressed="${mult === k}">${t}</button>`).join('')}</div>
        <div class="n">${[...Array(20)].map((_, i) => `<button data-s="${i + 1}">${i + 1}</button>`).join('')}</div>
        <div class="m"><button data-s="0">0</button><button data-s="25">${mult === 2 ? 'Bull 50' : '25'}</button><button data-a="undo" ${s.n ? '' : 'disabled'}>Cofnij</button></div></div></div>`;
  }
  function hEnd(m) {
    const c = D.cur[m], s = sim(m), k = key(m, c), b = best(k, c.id), rek = b == null || s.n < b;
    let dol = '';
    if (m === 'x01') { const mx = Math.max(...s.visits.map(v => v.score)); dol = `<div class="trst">${kaf('Średnia', f1(s.pts / s.n * 3))}${kaf('Najlepsza kolejka', mx)}${kaf('Zejście z', s.last.start)}</div>` }
    else {
      const mx = Math.max(...s.per);
      dol = `<div class="zst-card"><b>Lotki na ${m === 'dbl' ? 'każde pole' : 'każdą liczbę'}</b><div class="trsi">${s.L.map((t, i) => `<span class="${s.per[i] === mx && mx > 1 ? 'mx' : ''}"><small>${lab(m, t)}</small><b>${s.per[i]}</b></span>`).join('')}</div>${m === 'dbl' ? `<p class="mut">Trafione ${s.L.length} z ${s.n} lotek (${Math.round(s.L.length / s.n * 100)}%).</p>` : ''}</div>`;
    }
    return `<div class="zst-in tre"><div class="trw"><small>${m === 'x01' ? `Leg ${c.r.start} ${c.r.out}` : NAZ[m]}</small><b>${s.n}</b><span>${lot(s.n).split(' ')[1]}</span>
      <p>${b == null ? 'Pierwszy wynik, jest co poprawiać.' : rek ? `Nowy rekord! Poprzedni: ${b}.` : s.n === b ? 'Rekord wyrównany.' : `Rekord: ${b}. Zabrakło ${s.n - b}.`}</p></div>${TRO.filter(a => (D.tr[a.id] || []).some(x => x.k === c.k)).map(a => `<div class="zst-card trwz">${art(a, 1)}<span><small>Trofeum</small><b>${a.nm}</b></span></div>`).join('')}${dol}${ost(k)}
      <button class="zst-btn" data-a="again">Jeszcze raz</button><div class="zst-row"><button class="zst-btn sec" data-a="undo">Cofnij lotkę</button><button class="zst-btn sec" data-a="exit">Zakończ</button></div></div>`;
  }

  /* ---------- obsługa ---------- */
  const thud = miss => { try { app().thud && app().thud(miss) } catch (e) {} };
  function redraw() {
    const gra = !!D.cur[view] && !sim(view).done;
    root.classList.toggle('trgra', gra);
    root.innerHTML = view === 'list' ? hList() : view === 'xset' ? hSet() : sim(view).done ? hEnd(view) : view === 'x01' ? hX() : hHit(view);
    if (gra && nowe) root.insertAdjacentHTML('beforeend', `<div class="trnt" role="status">${art(nowe, 1)}<span><small>Nowe trofeum</small><b>${nowe.nm}</b></span></div>`);
  }
  function act(b) {
    const a = b.dataset.a, m = view, c = D.cur[m];
    if (b.dataset.tr) { if (b.dataset.tr === 'fr') { window.zsProfil.doMeczu(); nav.friends() } else open(b.dataset.tr); root.scrollTop = 0; return }
    if (b.dataset.prof) { nav.prof(); return }
    if (b.dataset.tab) { tab = b.dataset.tab; redraw(); return }
    if (a !== 'new') ask = false;
    if (b.dataset.x) { const v = b.dataset.v; D.x[b.dataset.x] = b.dataset.x === 'start' ? +v : v; keep() }
    else if (b.dataset.m) { thud(false); mult = +b.dataset.m }
    else if (b.dataset.h) { thud(b.dataset.h === '0'); c.ev.push(+b.dataset.h); rec(m); if (sim(m).done) { root.scrollTop = 0; try { app().win && app().win() } catch (e) {} } }
    else if (b.dataset.s) {
      const s = +b.dataset.s; let k = s ? mult : 1; if (s === 25 && k === 3) k = 1; thud(!s);
      const p = simX(c.r, c.ev); c.ev.push([s, k]); mult = 1; rec(m); const q = simX(c.r, c.ev); if (q.done) root.scrollTop = 0;
      try { app().announce(forVoice(p, c.r), forVoice(q, c.r), ['']) } catch (e) { console.warn(e) }
    }
    else if (a === 'undo') { thud(true); c.ev.pop(); mult = 1; rec(m) }
    else if (a === 'home') { root.classList.remove('trgra'); nav.home(); return }
    else if (a === 'list') view = 'list';
    else if (a === 'exit') { if (!c.ev.length || c.id) { delete D.cur[m]; keep() } view = 'list' }
    else if (a === 'go') { start('x01'); return }
    else if (a === 'again') { if (m === 'x01') D.x = { ...c.r }; start(m); return }
    else if (a === 'new') { if (c.ev.length && !ask) ask = true; else { ask = false; if (m === 'x01') { delete D.cur.x01; view = 'xset'; keep() } else { start(m); return } } }
    else if (a === 'voice') { app().voice = { pl: 'en', en: 'off', off: 'pl' }[app().voice] || 'pl' }
    redraw();
  }
  /* prośba do telefonu, żeby nie czyścił tych danych */
  const trwale = () => { try { navigator.storage && navigator.storage.persist && navigator.storage.persist().catch(() => {}) } catch (e) {} };
  /* konto Google: suma prób i trofeów z telefonu i z konta, bez cofniętych */
  const dane = () => ({ hist: D.hist, tr: D.tr, del: D.del });
  function scal(o) {
    const del = new Set(D.del.concat(o.del || [])); D.del = [...del].slice(-300);
    const suma = (A, B, id, czas) => { const M = new Map(); (A || []).concat(B || []).forEach(x => { if (!del.has(id(x))) M.set(id(x), x) }); return [...M.values()].sort((a, b) => czas(a) - czas(b)) };
    for (const k in o.hist || {}) D.hist[k] = suma(D.hist[k], o.hist[k], x => x.id, x => x.id);
    for (const k in o.tr || {}) D.tr[k] = suma(D.tr[k], o.tr[k], x => x.k + '|' + x.at, x => x.at);
    keep(); if (root && nav.on && nav.on() && view === 'list') redraw();
  }
  const pusty = () => { D.cur = {}; D.hist = {}; D.tr = {}; D.del = []; keep() };
  window.zsTrening = { dane, scal, pusty,
    draw(r, n) { nav = n; if (root !== r) { root = r; r.addEventListener('click', e => { if (!nav.on()) return; const b = e.target.closest('button'); if (b && !b.disabled) act(b) }) } redraw() },
    reset(t) { trwale(); view = 'list'; tab = t || 'graj'; ask = false }, simX, simH
  };
})();

/* Profil właściciela telefonu: ksywa i zdjęcie, localStorage „zs_profil” {id, name, photo, at}. Nic nie trafia do ligi; na konto tylko po włączeniu zapisu (zsKonto niżej).
   Do meczu ze znajomymi (zs_localdb) wchodzi jako zwykły zawodnik. Zdjęcie przygotowuje to samo okienko co w lidze (zsApp.foto). */
(function () {
  const KEY = 'zs_profil', esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const get = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null') } catch (e) { return null } };
  const IK = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.5" r="4"/><path d="M4.5 20a7.5 7.5 0 0115 0"/></svg>';
  const kolo = p => `<span class="prk">${p && p.photo ? `<img src="${esc(p.photo)}" alt="">` : p && p.name ? `<b>${esc(p.name[0].toUpperCase())}</b>` : IK}</span>`;
  const norm = s => String(s || '').trim().toLowerCase();
  let szkic = null;
  window.zsProfil = {
    get,
    kafel() { const p = get(); return `<button class="prw" data-prof="1">${kolo(p)}<span><b>${p ? esc(p.name) : 'Dodaj swój profil'}</b><small>${p ? window.zsKonto.krotko() : 'Ksywa i zdjęcie, bez logowania'}</small></span><em>${p ? 'Edytuj' : 'Dodaj'}</em></button>` },
    maly() { const p = get(); return `<button class="prm" data-prof="1" aria-label="${p ? 'Twój profil: ' + esc(p.name) : 'Dodaj swój profil'}">${kolo(p)}<span>${p ? esc(p.name) : 'Dodaj profil'}</span></button>` },
    /* dopisuje mnie do listy zawodników na tym telefonie; rozegrane mecze zostają pod ksywą, pod którą były grane */
    doMeczu() {
      const p = get(); if (!p) return;
      try {
        const S = Object.assign({ players: {}, tournaments: {}, legs: {}, adjust: {} }, JSON.parse(localStorage.getItem('zs_localdb') || '{}')), L = Object.entries(S.players);
        let e = L.find(([, x]) => norm(x.name) === norm(p.name));
        if (!e) {
          const stary = S.players[p.id], gral = stary && Object.values(S.tournaments).some(t => (t.players || []).includes(stary.name));
          const id = stary && gral ? 'ja-' + Date.now().toString(36) : p.id; if (id !== p.id) { p.id = id; localStorage.setItem(KEY, JSON.stringify(p)) }
          e = [id, S.players[id] = { ...(S.players[id] || { league: true, order: L.length + 1 }), name: p.name }];
        } else if (e[0] !== p.id) { p.id = e[0]; localStorage.setItem(KEY, JSON.stringify(p)) }
        const x = e[1]; delete x.hidden; if (p.photo) x.photo = p.photo; else delete x.photo;
        localStorage.setItem('zs_localdb', JSON.stringify(S));
      } catch (e) { console.warn(e) }
    },
    reset() { szkic = null },
    /* ekran powitalny: raz, tylko dla kogoś, kto jeszcze nic tu nie robił; podgląd: ?witaj */
    powitanie() {
      try { return /[?&]witaj\b/.test(location.search) || !!window.ZS_FB && !['zs_witaj', KEY, 'zs_konto', 'zs_konto_nie', 'zs_trening', 'zs_localdb', 'zs_admin', 'zs_live', 'zs_testdb'].some(k => localStorage.getItem(k) !== null) } catch (e) { return false }
    },
    witaj(root, nav) {
      const z = window.ZS || {}, laczy = window.zsKonto.laczy();
      const dalej = laczy ? '<p class="wia" role="status">Wczytuję Twoje konto…</p>' : window.ZS_INAPP && !z.user ? `<div class="zst-card">${nav.inapp}</div>` : `<button class="zst-btn wig" data-w="google"${z.login ? '' : ' disabled'}>${z.login ? 'Zaloguj przez Google' : 'Łączenie…'}</button>`;
      root.innerHTML = `<div class="zst-in wit"><div class="zst-brand">Złoty Strzał</div><h2>Graj w darta</h2>
        <p class="wio">Zaloguj się raz i masz spokój. Zagrasz na odległość, a ksywa, zdjęcie, rekordy i trofea z Treningu wrócą po zmianie telefonu albo ponownej instalacji.</p>
        ${dalej}<p class="mut wib">Hasło wpisujesz na stronie Google, apka go nie widzi. Dostaje tylko imię i nazwisko, e-mail i zdjęcie profilowe z konta. Nie ma dostępu do poczty, kontaktów ani galerii.</p>
        <details class="wid"><summary>Co dokładnie się zapisuje?</summary><p>Ksywa, zdjęcie, które sam dodasz, oraz wyniki i trofea z Treningu. Inni gracze ich nie widzą, dostęp ma tylko Twoje konto i administrator bazy.</p><p>W meczu zdalnym przeciwnik widzi Twoje imię w meczu i rzuty. Zapis z Treningu wyłączysz w swoim profilu.</p></details>
        ${laczy ? '' : '<button class="zst-btn sec" data-w="bez">Graj bez logowania</button><p class="mut wib">Wyniki zostaną wtedy tylko na tym telefonie. Zalogować możesz się później w swoim profilu.</p>'}</div>`;
      const g = root.querySelector('[data-w=google]'), b = root.querySelector('[data-w=bez]');
      if (g) g.onclick = () => window.zsKonto.wlacz(() => {}); if (b) b.onclick = nav.dalej; nav.bind(root);
    },
    czysty() { const p = get() || {}; return !szkic || (szkic.name.trim() === (p.name || '') && szkic.photo === (p.photo || null)) },
    draw(root, nav) {
      const p = get() || {}; szkic = szkic || { name: p.name || (nav.nowy && window.ZS && window.ZS.user && String(window.ZS.user.displayName || '').split(' ')[0].slice(0, 20)) || '', photo: p.photo || null };
      root.classList.remove('trgra');
      root.innerHTML = `<div class="zst-in"><button class="zst-back" data-p="back">← Wróć</button><h2>Twój profil</h2><div class="zst-card prf">
        <label class="prz" aria-label="${szkic.photo ? 'Zmień zdjęcie' : 'Dodaj zdjęcie'}">${kolo(szkic.photo ? szkic : null)}<span>${szkic.photo ? 'Zmień zdjęcie' : 'Dodaj zdjęcie'}</span><input type="file" accept="image/*"></label>
        ${szkic.photo ? '<button class="pru" data-p="bez">Usuń zdjęcie</button>' : ''}
        <input id="prn" type="text" placeholder="Ksywa" aria-label="Ksywa" maxlength="20" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" enterkeyhint="done">
        <button class="zst-btn" data-p="ok">Zapisz</button></div>${window.zsKonto.karta()}</div>`;
      const q = s => root.querySelector(s), n = q('#prn'), ok = q('[data-p=ok]'), re = () => this.draw(root, nav), stan = () => { szkic.name = n.value; ok.disabled = !n.value.trim() };
      n.value = szkic.name; stan(); n.oninput = stan;
      const zapisz = () => {
        const name = n.value.trim().replace(/\s+/g, ' '); if (!name) return false;
        const o = { id: p.id || 'ja-' + Date.now().toString(36), name, at: Date.now() }; if (szkic.photo) o.photo = szkic.photo;
        try { localStorage.setItem(KEY, JSON.stringify(o)) } catch (e) { window.zsMsg('Brak miejsca w pamięci telefonu, profil się nie zapisał.'); return false }
        window.zsKonto.zmiana(true); return true;
      }, koniec = () => { if (zapisz()) { szkic = null; nav.back() } };
      ok.onclick = koniec; n.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); koniec() } };
      root.querySelectorAll('[data-kto]').forEach(b => b.onclick = () => { if (b.dataset.kto === 'nie') { window.zsKonto.wylacz(); re(); return } if (n.value.trim() && (szkic.name.trim() !== p.name || szkic.photo !== (p.photo || null)) && !zapisz()) return; window.zsKonto.wlacz(() => { szkic = null; if (n.isConnected || root.querySelector('#prn')) re() }) });
      q('[data-p=back]').onclick = () => { szkic = null; nav.back() };
      const u = q('[data-p=bez]'); if (u) u.onclick = () => { szkic.photo = null; re() };
      q('.prz input').onchange = async e => {
        const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
        const r = await window.zsApp.foto(f); if (!r || !szkic || !n.isConnected) return;
        szkic.photo = r.url; re();
      };
    }
  };
})();

/* „Zachowaj na koncie Google”: profil i wyniki solo w users/{uid} {trening: tekst JSON, profil: tekst JSON} (czyta i pisze tylko właściciel konta).
   Zalogowany (np. przez mecz zdalny) ma zapis od razu, niezalogowany po stuknięciu przycisku. localStorage: „zs_konto” = uid, do którego należą dane
   na tym telefonie; „zs_konto_nie” = uid, który wyłączył zapis. */
(function () {
  const KEY = 'zs_konto', ls = localStorage, Z = () => window.ZS || {}, uid = () => { try { return ls.getItem(KEY) } catch (e) { return null } };
  let lacze = false, trwa = false, jeszcze = false, stan = '', czas = 0, tm = 0, czeka = null;
  const user = () => Z().user, wlasciwy = () => !!(user() && uid() === user().uid);
  const profil = () => window.zsProfil.get(), json = s => { try { return JSON.parse(s || 'null') } catch (e) { return null } };
  const limit = p => Promise.race([p, new Promise((ok, no) => setTimeout(() => no(Error('czas')), 15000))]);
  const status = t => { stan = t; const e = document.querySelector('#kst'); if (e) e.textContent = opis() };
  const opis = () => !wlasciwy() ? '' : stan === 'zle' ? 'Brak połączenia. Dopiszę na konto, gdy wróci internet.' : stan === 'odmowa' ? 'Konto odrzuciło zapis. Wyniki są na razie tylko na tym telefonie.' : czas ? 'Zapisane na koncie ' + new Date(czas).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' }) + '.' : 'Zapisuję…';
  async function sync(pierwszy) {
    if (!wlasciwy() || !Z().raw) return; if (trwa) { jeszcze = true; return }
    trwa = true;
    try {
      do {
        jeszcze = false; const { F, fs } = Z().raw, id = uid(), ref = F.doc(fs, 'users', id), s = await limit(F.getDocFromServer(ref)), x = s.exists() ? s.data() : {};
        if (!wlasciwy() || uid() !== id) return;
        const cp = json(x.profil), lp = profil(); window.zsTrening.scal(json(x.trening) || {});
        if (cp && cp.name && (!lp || pierwszy || (cp.at || 0) > (lp.at || 0))) { ls.setItem('zs_profil', JSON.stringify(cp)); if (!lp || lp.at !== cp.at) document.dispatchEvent(new CustomEvent('zs-profil')) }
        pierwszy = false; const o = { trening: JSON.stringify(window.zsTrening.dane()), profil: JSON.stringify(profil()) };
        if (o.trening !== x.trening || o.profil !== x.profil) await limit(F.setDoc(ref, o, { merge: true }));
        czas = Date.now(); status('ok');
      } while (jeszcze);
    } catch (e) { console.info('konto', e && (e.code || e.message)); status(e && e.code === 'permission-denied' ? 'odmowa' : 'zle') }
    finally { trwa = false }
  }
  async function polacz(gotowe, sam) {
    const u = user(), byl = uid(); if (!u) return;
    try {
      if (byl && byl !== u.uid) { /* inne konto niż dotąd: poprzednie dane idą na bok, żeby nie zmieszać dwóch osób */
        ls.setItem('zs_kopia_' + byl, JSON.stringify({ trening: window.zsTrening.dane(), profil: profil() })); window.zsTrening.pusty(); ls.removeItem('zs_profil');
      }
      ls.setItem(KEY, u.uid); ls.removeItem('zs_konto_nie');
    } catch (e) { window.zsMsg('Brak miejsca w pamięci telefonu, nie udało się włączyć zapisu.'); return }
    czas = 0; stan = ''; lacze = true; gotowe(); document.dispatchEvent(new CustomEvent('zs-profil')); try { await sync(true) } finally { lacze = false } gotowe(); document.dispatchEvent(new CustomEvent('zs-konto'));
    if (stan === 'ok') window.zsMsg(sam ? `Zapisane na koncie ${u.email || u.displayName || 'Google'}. Profil i wyniki z Treningu wrócą po ponownej instalacji.` : 'Gotowe. Profil i wyniki z Treningu są na Twoim koncie Google.');
  }
  const G = 'Ksywa, zdjęcie, rekordy i trofea z Treningu';
  window.zsKonto = {
    laczy: () => lacze,
    zmiana(zaraz) { clearTimeout(tm); tm = setTimeout(sync, zaraz ? 300 : 4000) },
    krotko: () => wlasciwy() ? 'Zapisany na koncie Google' : 'Tylko na tym telefonie',
    karta() {
      const u = user(), z = Z();
      if (wlasciwy()) return `<div class="zst-card kto"><b>Zapis na koncie Google włączony</b><p class="mut">${esc(u.email || u.displayName || '')}</p><p class="mut">${G} zapisują się same. Po nowej instalacji albo na nowym telefonie wejdź tutaj i zaloguj się tym samym kontem, a wszystko wróci.</p><p class="mut" id="kst" role="status">${opis()}</p><button class="pru" data-kto="nie">Wyłącz zapis</button></div>`;
      if (!window.ZS_FB) return '';
      const wraca = uid(), inne = u && wraca, blok = !z.login || (!u && window.ZS_INAPP);
      return `<div class="zst-card kto"><b>${wraca && !u ? 'Zaloguj się, żeby dalej zapisywać' : 'Nie strać wyników'}</b>
        <p class="mut">Teraz wszystko jest tylko na tym telefonie. Jeśli skasujesz apkę albo zmienisz telefon, wyniki znikną.</p>
        <p class="mut">Zachowaj je na swoim koncie Google. ${G} będą zapisywać się same i wrócą po ponownej instalacji. Zapisujesz raz, potem grasz jak zwykle.</p>
        ${inne ? '<p class="mut">To inne konto niż poprzednio. Zobaczysz tu wyniki tego konta.</p>' : ''}
        ${!u && window.ZS_INAPP ? '<p class="mut">Logowanie Google nie działa w tej przeglądarce. Otwórz apkę w Safari albo w Chrome.</p>' : ''}
        <button class="zst-btn" data-kto="1"${blok ? ' disabled' : ''}>${z.login ? 'Zachowaj na koncie Google' : 'Łączenie…'}</button>
        ${u ? `<p class="mut">Konto: ${esc(u.email || u.displayName || '')}</p>` : ''}
        <p class="mut">Grałeś już wcześniej? Ten sam przycisk przywróci Twój profil. Nie musisz się logować, żeby grać. Apka nie widzi Twojego hasła, a mecze ze znajomymi zostają na telefonie.</p></div>`;
    },
    pasek: () => wlasciwy() ? '<p class="mut trrec">Rekordy zapisują się na Twoim koncie Google.</p>' : window.ZS_FB ? '<button class="zst-card kpa" data-prof="1"><span><b>Wyniki są tylko na tym telefonie</b><small>Zachowaj je na koncie Google, żeby nie zniknęły razem z apką.</small></span><em>Zachowaj</em></button>' : '',
    wylacz() { try { ls.setItem('zs_konto_nie', uid()); ls.removeItem(KEY) } catch (e) {} window.zsMsg('Zapis wyłączony. To, co już jest na koncie, tam zostaje.') },
    wlacz(gotowe) {
      if (user()) { polacz(gotowe); return }
      czeka = gotowe; Z().login().catch(e => { czeka = null; if (!/popup-closed|cancelled/.test(e && e.code || '')) window.zsMsg('Nie udało się zalogować: ' + (e.code || e.message)) });
    }
  };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  document.addEventListener('zs-auth', () => { if (!user()) return; if (czeka) { const g = czeka; czeka = null; polacz(g) } else if (!uid() && ls.getItem('zs_konto_nie') !== user().uid) polacz(() => document.dispatchEvent(new CustomEvent('zs-profil')), true); else if (!czas) sync() });
  addEventListener('online', () => sync());
  document.addEventListener('visibilitychange', () => { sync() });
})();
