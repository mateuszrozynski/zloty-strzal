/* Trening (ekran startowy → Trening): tryby dla jednej osoby + wejście do meczu ze znajomymi.
   Osobne dane: localStorage „zs_trening”. Nic nie czyta z ligi ani do niej nie zapisuje.
   Z apki bierze tylko dźwięk kliknięcia, komentatora i podpowiedź zejścia (mostek window.zsApp z mkpwa.py).
   Rysuje start.js: zsTrening.draw(root, {home, friends}). */
(function () {
  const KEY = 'zs_trening';
  let D = null; try { D = JSON.parse(localStorage.getItem(KEY) || 'null') } catch (e) {}
  D = Object.assign({ cur: {}, hist: {}, tr: {}, del: [], x: { start: 501, out: 'double' } }, D || {});
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(D)) } catch (e) { if (window.zsMsg) window.zsMsg('Brak miejsca w pamięci telefonu, wynik się nie zapisał.') } };
  let view = 'list', tab = 'graj', mult = 1, ask = false, usun = '', root = null, nav = {};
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
  function rec(m, zapis) { /* skończona próba trafia do historii dopiero po „Zapisz wynik”; cofnięcie ostatniej lotki ją wycofuje */
    const c = D.cur[m], s = sim(m), k = key(m, c), H = D.hist[k] = D.hist[k] || [];
    if (s.done && !c.id && zapis) { c.id = Date.now(); H.push(m === 'x01' ? { id: c.id, k: c.k, n: s.n, sr: +(s.pts / s.n * 3).toFixed(2) } : { id: c.id, k: c.k, n: s.n, per: s.per }); if (H.length > 2000) { const b = best(k), i = H.findIndex(x => x.n !== b); H.splice(i < 0 ? 0 : i, 1) } }
    else if (!s.done && c.id) { D.del.push(c.id); D.hist[k] = H.filter(x => x.id !== c.id); delete c.id }
    trofea(m, c, s); keep(); window.zsKonto.zmiana(!!zapis);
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
  /* próba na niby: nie zostaje po niej wynik ani trofeum */
  const bezTro = f => TRO.forEach(a => { D.tr[a.id] = (D.tr[a.id] || []).filter(x => { if (!f(a, x)) return true; D.del.push(x.k + '|' + x.at); return false }) });
  const zdob = c => TRO.filter(a => (D.tr[a.id] || []).some(x => x.k === c.k));
  function odrzuc(m) { const c = D.cur[m]; bezTro((a, x) => a.m === m && x.k === c.k); nowe = null; delete D.cur[m]; keep(); window.zsKonto.zmiana(true) }
  function usunOst(k) { /* ostatni zapisany wynik trybu razem z trofeami z tej próby */
    const H = D.hist[k] || [], x = H[H.length - 1], m = k[0] === 'x' ? 'x01' : k; if (!x) return;
    const przed = Math.max(0, ...Object.keys(D.hist).filter(q => (q[0] === 'x' ? 'x01' : q) === m).flatMap(q => D.hist[q]).map(q => q.id).filter(q => q < x.id));
    H.pop(); D.del.push(x.id); bezTro((a, t) => a.m === m && (x.k ? t.k === x.k : t.at > przed && t.at <= x.id + 1000));
    if (D.cur[m] && D.cur[m].id === x.id) delete D.cur[m]; keep(); window.zsKonto.zmiana(true);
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
    if (c && c.ev.length && !c.id) { const s = sim(m); if (s.done) return 'Wynik czeka na zapis'; return m === 'x01' ? `W trakcie ${c.r.start}: zostało ${s.rem}` : `W trakcie: ${s.i} z ${s.L.length}` }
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
    return `<div class="zst-card trkw"><b>${t}</b><div class="trst">${kaf('Rekord', best(k))}${m ? kaf('Średnio', f1(srd(H.map(h => h.n)))) : kaf('Średnia', f1(srd(H.map(h => h.sr))))}${kaf(m ? 'Próby' : 'Legi', H.length)}</div>${H.length > 1 ? `<p class="mut">Ostatnie: ${H.slice(-6).reverse().map(x => x.n).join(' · ')}</p>` : ''}${trud}<button class="pru trus" data-us="${k}">${usun === k ? 'Na pewno usunąć ' + H[H.length - 1].n + '?' : 'Usuń ostatni wynik'}</button></div>`;
  }
  function kMecze() { /* mecze ze znajomymi z tego telefonu: tylko odczyt */
    let S = null; try { S = JSON.parse(localStorage.getItem('zs_localdb') || 'null') } catch (e) {} if (!S) return '';
    const L = Object.values(S.legs || {}), T = Object.entries(S.tournaments || {}).filter(([, t]) => t.status === 'done').map(([id, t]) => { const w = {}; (t.players || []).forEach(p => { w[p] = 0 }); const q = {}; L.filter(l => l.tid === id).forEach(l => { const P = l.place || [], z = P[0]; if (z != null) w[z] = (w[z] || 0) + 1; P.forEach((n, i) => { q[n] = (q[n] || 0) + P.length - i }) }); const r = Object.entries(q).map(([n, p]) => [n, p, w[n] || 0]).sort((a, b) => b[1] - a[1] || b[2] - a[2]); return { d: t.date, c: t.createdAt || 0, r, w: r.map(x => [x[0], x[2]]) } }).filter(t => t.r.length).sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : b.c - a.c);
    const M = {}; T.forEach(t => t.r.forEach(([n, p, w], i) => { const o = M[n] = M[n] || { n, w: 0, m: 0 }; o.m++; if (!i && !(t.r[1] && t.r[1][1] === p && t.r[1][2] === w)) o.w++ })); /* wygrywa suma punktów z legów, potem wygrane legi; pełny remis = nikt */
    const wm = Object.values(M).sort((a, b) => b.w - a.w || a.m - b.m || a.n.localeCompare(b.n, 'pl'));
    return T.length ? `<div class="zst-sec">Ze znajomymi: wygrane mecze</div><div class="zst-card trme"><p>${wm.map(o => `<span>${esc(o.n)} <b>${o.w}</b> <small>z ${o.m}</small></span>`).join('')}</p></div><div class="zst-sec">Ze znajomymi: wygrane legi</div>${T.slice(0, 20).map(t => `<div class="zst-card trme"><small>${t.d.split('-').reverse().join('.')}</small><p>${t.w.map(([n, k], i) => `<span class="${i ? '' : 'w'}">${esc(n)} <b>${k}</b></span>`).join('')}</p></div>`).join('')}` : '';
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
      <p>${b == null ? 'Pierwszy wynik, jest co poprawiać.' : rek ? `Nowy rekord! Poprzedni: ${b}.` : s.n === b ? 'Rekord wyrównany.' : `Rekord: ${b}. Zabrakło ${s.n - b}.`}</p></div>${c.id ? '' : `<p class="mut trzp">Zapisać ten wynik? Próba na niby nie zostawi śladu w rekordach i trofeach.</p><button class="zst-btn" data-a="zapisz">Zapisz wynik</button><div class="zst-row"><button class="zst-btn sec" data-a="undo">Cofnij lotkę</button><button class="zst-btn sec" data-a="odrzuc">Nie zapisuj</button></div>`}${zdob(c).map(a => `<div class="zst-card trwz">${art(a, 1)}<span><small>Trofeum</small><b>${a.nm}</b></span></div>`).join('')}${dol}${ost(k)}${c.id ? `<p class="mut trzp" role="status">Wynik zapisany.</p><button class="zst-btn" data-a="again">Jeszcze raz</button><div class="zst-row"><button class="zst-btn sec" data-a="undo">Cofnij lotkę</button><button class="zst-btn sec" data-a="exit">Zakończ</button></div>` : ''}</div>`;
  }

  /* ---------- obsługa ---------- */
  /* w „Od 1 do 20” i „Kończeniu doublem” trafienie i pudło słychać inaczej (zsApp.traf); w legu zwykłe stuknięcie */
  const thud = (miss, tryb) => { try { const A = app(); if (tryb && A.traf) A.traf(!miss); else if (A.thud) A.thud(miss) } catch (e) {} };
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
    if (b.dataset.tab) { tab = b.dataset.tab; usun = ''; redraw(); return }
    if (b.dataset.us) { const k = b.dataset.us; if (usun === k) { usun = ''; usunOst(k) } else usun = k; redraw(); return }
    usun = ''; if (a !== 'new') ask = false;
    if (b.dataset.x) { const v = b.dataset.v; D.x[b.dataset.x] = b.dataset.x === 'start' ? +v : v; keep() }
    else if (b.dataset.m) { thud(false); mult = +b.dataset.m }
    else if (b.dataset.h) { thud(b.dataset.h === '0', true); c.ev.push(+b.dataset.h); rec(m); if (sim(m).done) { root.scrollTop = 0; try { app().win && app().win() } catch (e) {} } }
    else if (b.dataset.s) {
      const s = +b.dataset.s; let k = s ? mult : 1; if (s === 25 && k === 3) k = 1; thud(!s);
      const p = simX(c.r, c.ev); c.ev.push([s, k]); mult = 1; rec(m); const q = simX(c.r, c.ev); if (q.done) root.scrollTop = 0;
      try { app().announce(forVoice(p, c.r), forVoice(q, c.r), ['']) } catch (e) { console.warn(e) }
    }
    else if (a === 'undo') { thud(true); c.ev.pop(); mult = 1; rec(m) }
    else if (a === 'home') { root.classList.remove('trgra'); nav.home(); return }
    else if (a === 'list') view = 'list';
    else if (a === 'exit') { if (!c.ev.length || c.id) { delete D.cur[m]; keep() } view = 'list' }
    else if (a === 'zapisz') rec(m, true);
    else if (a === 'odrzuc') { odrzuc(m); view = 'list'; root.scrollTop = 0 }
    else if (a === 'go') { start('x01'); return }
    else if (a === 'again') { if (m === 'x01') D.x = { ...c.r }; start(m); return }
    else if (a === 'new') { if (c.ev.length && !ask) ask = true; else { ask = false; if (c.ev.length && !c.id) bezTro((a, x) => a.m === m && x.k === c.k); if (m === 'x01') { delete D.cur.x01; view = 'xset'; keep() } else { start(m); return } } }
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
  const pusty = () => { view = 'list'; ask = false; D.cur = {}; D.hist = {}; D.tr = {}; D.del = []; keep() };
  window.zsTrening = { dane, scal, pusty,
    draw(r, n) { nav = n; if (root !== r) { root = r; r.addEventListener('click', e => { if (!nav.on()) return; const b = e.target.closest('button'); if (b && !b.disabled) act(b) }) } redraw() },
    reset(t) { trwale(); view = 'list'; tab = t || 'graj'; ask = false; usun = '' }, simX, simH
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
    kolo,
    kafel() { const p = get(); return `<button class="prw" data-prof="1">${kolo(p)}<span><b>${p ? esc(p.name) : 'Dodaj swój profil'}</b><small>${p ? (p.gracz ? 'Gracz ligi Złoty Strzał' : window.zsKonto.krotko()) : 'Ksywa i zdjęcie, bez logowania'}</small></span><em>${p ? p.gracz ? 'Zobacz' : 'Edytuj' : 'Dodaj'}</em></button>` },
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
    /* ekran powitalny: raz, dla każdego bez konta (config.js kieruje tu też z ligi); podgląd: ?witaj */
    powitanie() {
      try { return /[?&]witaj\b/.test(location.search) || !!window.ZS_FB && localStorage.getItem('zs_admin') !== '1' && !['zs_witaj', 'zs_konto', 'zs_konto_nie'].some(k => localStorage.getItem(k) !== null) } catch (e) { return false }
    },
    witaj(root, nav) {
      const z = window.ZS || {}, laczy = window.zsKonto.laczy();
      const dalej = laczy ? '<p class="wia" role="status">Wczytuję Twoje konto…</p>' : window.ZS_INAPP && !z.user ? `<div class="zst-card">${nav.inapp}</div>` : `<button class="zst-btn wig" data-w="google"${z.login ? '' : ' disabled'}>${z.login ? 'Zaloguj przez Google' : 'Łączenie…'}</button>`;
      root.innerHTML = `<div class="zst-in wit"><div class="zst-brand">Złoty Strzał</div><h2>Graj w darta</h2>
        <p class="wio">Zaloguj się raz i masz spokój. Zagrasz na odległość, a ksywa, zdjęcie, rekordy i trofea z Treningu wrócą po zmianie telefonu albo ponownej instalacji.</p>
        ${dalej}<p class="mut wib">Hasło wpisujesz na stronie Google, apka go nie widzi. Dostaje tylko imię i nazwisko, e-mail i zdjęcie profilowe z konta. Nie ma dostępu do poczty, kontaktów ani galerii.</p>
        ${laczy ? '' : '<button class="zst-btn sec" data-w="bez">Graj bez logowania</button><p class="mut wib">Bez logowania rekordy i trofea z Treningu są <b>tylko na tym telefonie</b>. Znikną, gdy usuniesz apkę albo zmienisz telefon. Zalogować możesz się też później.</p>'}<button class="pru pom" data-pom="1">Jak to działa?</button></div>`;
      const g = root.querySelector('[data-w=google]'), b = root.querySelector('[data-w=bez]');
      if (g) g.onclick = () => window.zsKonto.wlacz(Object.assign(() => {}, { cicho: 1 })); if (b) b.onclick = nav.dalej; root.querySelector('[data-pom]').onclick = nav.pomoc; nav.bind(root);
    },
    czysty() { const p = get() || {}; return !szkic || (szkic.name.trim() === (p.name || '') && szkic.photo === (p.photo || null)) },
    draw(root, nav) {
      if ((get() || {}).gracz) { window.zsLiga.karta(root, nav); return }
      const p = get() || {}; szkic = szkic || { name: p.name || (nav.nowy && window.ZS && window.ZS.user && String(window.ZS.user.displayName || '').split(' ')[0].slice(0, 20)) || '', photo: p.photo || null };
      root.classList.remove('trgra');
      root.innerHTML = `<div class="zst-in"><button class="zst-back" data-p="back">← Wróć</button><h2>Twój profil</h2><div class="zst-card prf">
        <label class="prz" aria-label="${szkic.photo ? 'Zmień zdjęcie' : 'Dodaj zdjęcie'}">${kolo(szkic.photo ? szkic : null)}<span>${szkic.photo ? 'Zmień zdjęcie' : 'Dodaj zdjęcie'}</span><input type="file" accept="image/*"></label>
        ${szkic.photo ? '<button class="pru" data-p="bez">Usuń zdjęcie</button>' : ''}
        <input id="prn" type="text" placeholder="Ksywa" aria-label="Ksywa" maxlength="20" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" enterkeyhint="done">
        <button class="zst-btn" data-p="ok">Zapisz</button></div>${window.zsLiga.zacheta()}${window.zsKonto.karta()}</div>`;
      const q = s => root.querySelector(s), n = q('#prn'), ok = q('[data-p=ok]'), re = () => this.draw(root, nav), stan = () => { szkic.name = n.value; ok.disabled = !n.value.trim() };
      n.value = szkic.name; stan(); n.oninput = stan;
      const zapisz = () => {
        const name = n.value.trim().replace(/\s+/g, ' '); if (!name) return false;
        const o = { id: p.id || 'ja-' + Date.now().toString(36), name, at: Date.now() }; if (szkic.photo) o.photo = szkic.photo;
        try { localStorage.setItem(KEY, JSON.stringify(o)) } catch (e) { window.zsMsg('Brak miejsca w pamięci telefonu, profil się nie zapisał.'); return false }
        window.zsKonto.zmiana(true); return true;
      }, koniec = () => { if (zapisz()) { szkic = null; nav.back() } };
      ok.onclick = koniec; n.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); koniec() } };
      root.querySelectorAll('[data-kto]').forEach(b => b.onclick = () => { if (b.dataset.kto === 'nie') { window.zsKonto.wylacz(); re(); return } if (n.value.trim() && (szkic.name.trim() !== p.name || szkic.photo !== (p.photo || null)) && !zapisz()) return; window.zsKonto.wlacz(() => { if ((get() || {}).gracz) { re(); return } szkic = null; if (n.isConnected || root.querySelector('#prn')) re() }) });
      const lg = q('[data-lg]'); if (lg) lg.onclick = nav.liga;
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
  let lacze = false, bieg = null, pier = false, jeszcze = false, stan = '', czas = 0, tm = 0, czeka = null;
  const user = () => Z().user, wlasciwy = () => !!(user() && uid() === user().uid);
  const profil = () => window.zsProfil.get(), json = s => { try { return JSON.parse(s || 'null') } catch (e) { return null } };
  const limit = p => Promise.race([p, new Promise((ok, no) => setTimeout(() => no(Error('czas')), 15000))]);
  const status = t => { stan = t; const e = document.querySelector('#kst'); if (e) e.textContent = opis() };
  const opis = () => !wlasciwy() ? '' : stan === 'zle' ? 'Brak połączenia. Dopiszę na konto, gdy wróci internet.' : stan === 'odmowa' ? 'Konto odrzuciło zapis. Wyniki są na razie tylko na tym telefonie.' : czas ? 'Zapisane na koncie ' + new Date(czas).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' }) + '.' : 'Zapisuję…';
  const sync = pierwszy => { pier = pier || pierwszy === true; if (bieg) { jeszcze = true; return bieg } return bieg = wyslij().finally(() => { bieg = null }) };
  async function wyslij() {
    if (!wlasciwy() || !Z().raw) return;
    try {
      do {
        jeszcze = false; const pierwszy = pier; pier = false; const { F, fs } = Z().raw, id = uid(), ref = F.doc(fs, 'users', id), s = await limit(F.getDocFromServer(ref)), x = s.exists() ? s.data() : {};
        if (!wlasciwy() || uid() !== id) return;
        const cp = json(x.profil), lp = profil(); window.zsTrening.scal(json(x.trening) || {});
        if (cp && cp.name && (!lp || pierwszy || (cp.at || 0) > (lp.at || 0))) { ls.setItem('zs_profil', JSON.stringify(cp)); if (!lp || lp.at !== cp.at) document.dispatchEvent(new CustomEvent('zs-profil')) }
        const o = { trening: JSON.stringify(window.zsTrening.dane()), profil: JSON.stringify(profil()) };
        if (o.trening !== x.trening || o.profil !== x.profil) await limit(F.setDoc(ref, o, { merge: true }));
        czas = Date.now(); status('ok');
      } while (jeszcze);
    } catch (e) { console.info('konto', e && (e.code || e.message)); status(e && e.code === 'permission-denied' ? 'odmowa' : 'zle') }
  }
  /* czyje są dane na tym telefonie (także z wyłączonym zapisem) */
  const czyje = () => { try { return ls.getItem(KEY) || ls.getItem('zs_konto_nie') } catch (e) { return null } };
  const naBok = k => ls.setItem('zs_kopia_' + k, JSON.stringify({ trening: window.zsTrening.dane(), profil: profil() }));
  const wyczysc = () => { window.zsTrening.pusty(); ls.removeItem('zs_profil'); ls.removeItem(KEY); window.zsProfil.reset(); czas = 0; stan = '' };
  const zBoku = id => { const k = json(ls.getItem('zs_kopia_' + id)); if (!k) return; window.zsTrening.scal(k.trening || {}); const p = profil(); if (k.profil && (!p || (k.profil.at || 0) > (p.at || 0))) ls.setItem('zs_profil', JSON.stringify(k.profil)) };
  const cos = () => { const d = window.zsTrening.dane(); return !!profil() || Object.values(d.hist).some(h => h.length) || Object.values(d.tr).some(h => h.length) };
  const pytaj = (t, p, tak, nie) => new Promise(ok => {
    const d = document.createElement('div'); d.className = 'pyt'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
    d.innerHTML = `<div><b>${t}</b><p>${p}</p><button data-o="1">${tak}</button><button data-o="">${nie}</button></div>`; document.body.appendChild(d);
    d.querySelectorAll('button').forEach(b => b.onclick = () => { d.remove(); ok(!!b.dataset.o) }); d.querySelector('button').focus({ preventScroll: true });
  });
  async function polacz(gotowe, sam) {
    const u = user(), byl = czyje(); if (!u || lacze) return; lacze = true; const inny = byl && byl !== u.uid;
    try {
      if (inny) { naBok(byl); wyczysc() }
      else if (!byl && ls.getItem('zs_po') && cos() && !await pytaj('Czyje są wyniki na tym telefonie?', `Ktoś grał tu bez logowania. Dodać te wyniki do konta ${esc(u.email || u.displayName || 'Google')}?`, 'Moje, dodaj', 'Nie moje, pomiń')) { naBok('gosc'); wyczysc() }
      zBoku(u.uid); ls.setItem(KEY, u.uid); ls.removeItem('zs_konto_nie'); ls.removeItem('zs_po');
    } catch (e) { lacze = false; window.zsMsg('Brak miejsca w pamięci telefonu, nie udało się włączyć zapisu.'); return }
    czas = 0; stan = ''; gotowe(); document.dispatchEvent(new CustomEvent('zs-profil'));
    try { await sync(true); if (stan === 'ok') ls.removeItem('zs_kopia_' + u.uid); await window.zsLiga.sprawdz() } catch (e) { console.info('konto', e) } finally { lacze = false }
    gotowe(); document.dispatchEvent(new CustomEvent('zs-konto'));
    if (stan === 'ok' && !gotowe.cicho) window.zsMsg(sam ? `Zapisane na koncie ${u.email || u.displayName || 'Google'}. Profil i wyniki z Treningu wrócą po ponownej instalacji.` : 'Gotowe. Profil i wyniki z Treningu są na Twoim koncie Google.');
  }
  /* wylogowany: dane konta schodzą z telefonu. Gdy nie wszystko trafiło na konto, czekają odłożone na to samo konto. */
  let czyste = false;
  function poWylogowaniu() {
    const id = czyje(); if (!id) return;
    try { if (!czyste) naBok(id); const nie = ls.getItem('zs_konto_nie'); wyczysc(); if (nie) ls.removeItem('zs_konto_nie'); if (nie) ls.setItem('zs_nie_' + id, '1'); ls.setItem('zs_po', '1') } catch (e) { window.zsMsg('Brak miejsca w pamięci telefonu, wyniki poprzedniej osoby nadal tu są.') }
    czyste = false; document.dispatchEvent(new CustomEvent('zs-profil'));
  }
  const G = 'Ksywa, zdjęcie, rekordy i trofea z Treningu';
  window.zsKonto = {
    laczy: () => lacze,
    async wyloguj() {
      const wl = wlasciwy(); if (wl) { window.zsMsg('Zapisuję i wylogowuję…'); await sync() }
      czyste = wl && stan === 'ok';
      if (wl && !czyste && !await pytaj('Nie wszystko jest na koncie', 'Nie mam teraz połączenia z kontem. Jeśli się wylogujesz, niezapisane wyniki poczekają na tym telefonie i dopiszą się po zalogowaniu tym samym kontem.', 'Wyloguj', 'Zostań')) return;
      try { await Z().logout(); window.zsMsg(czyste ? 'Wylogowano. Twoje wyniki są na koncie Google.' : 'Wylogowano. Wyniki wrócą po zalogowaniu tym samym kontem na tym telefonie.') } catch (e) { czyste = false; window.zsMsg('Nie udało się wylogować: ' + (e.code || e.message)) }
    },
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
  document.addEventListener('zs-auth', () => {
    const u = user(); if (!u) { poWylogowaniu(); return }
    if (czeka) { const g = czeka; czeka = null; polacz(g); return }
    if (lacze) return;
    if (!czyje() && ls.getItem('zs_nie_' + u.uid)) { zBoku(u.uid); ls.setItem('zs_konto_nie', u.uid); ls.removeItem('zs_nie_' + u.uid); ls.removeItem('zs_kopia_' + u.uid); document.dispatchEvent(new CustomEvent('zs-profil')); return } /* zapis miał wyłączony */
    if (czyje() !== u.uid) { polacz(() => document.dispatchEvent(new CustomEvent('zs-profil')), true); return }
    if (!czas && wlasciwy()) { sync(); window.zsLiga.sprawdz() }
  });
  addEventListener('online', () => sync());
  document.addEventListener('visibilitychange', () => { sync() });
})();

/* Gracz ligi Złoty Strzał: konto Google ↔ gracz z ósemki, w leagues/zloty-strzal (reguły: reguly_bazy_ostateczne.txt):
   weryfikacja/liga {pytanie}, secret/liga {code: id gracza, który jest odpowiedzią} – ustawia właściciel w swoim profilu; odpowiedź sprawdza baza, nie ma jej w kodzie.
   proby/{uid} {n, odp, email, at} najwyżej 3, potem czlonek/{uid} {email, at}, a na końcu razem kto/{uid} {gracz, at} i konta/{gracz} {uid, at}.
   Daje tylko rozpoznanie, bez prawa prowadzenia. Liczby z ligi liczy ta sama apka (zsApp.liga) z danych pobranych teraz; nic nie jest kopiowane. */
(function () {
  const L = 'leagues/zloty-strzal/', Z = () => window.ZS || {}, esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const user = () => Z().user, wlasc = () => !!(user() && user().uid === window.ZS_OWNER), KEY = 'zs_profil';
  const get = () => window.zsProfil.get(), put = p => localStorage.setItem(KEY, JSON.stringify(p));
  const ref = (p) => Z().raw.F.doc(Z().raw.fs, ...(L + p).split('/')), col = async c => (await Z().raw.F.getDocs(Z().raw.F.collection(Z().raw.fs, 'leagues', 'zloty-strzal', c))).docs;
  let dane = null, wToku = null, wybor = '', krok = 'start', blad = '', zajete = null, pytanie = null, admin = null;
  /* dane ligi prosto z bazy, przeliczone funkcjami apki; świeże przy każdym wejściu w profil */
  const wczytaj = () => wToku = wToku || (async () => {
    const [p, t, a, l] = await Promise.all(['players', 'tournaments', 'adjust', 'legs'].map(col)), d = q => q.map(x => ({ id: x.id, ...Z().raw.dec(x.data()) }));
    if (!p.length) throw Error('pusta liga'); return dane = window.zsApp.liga(d(p), d(t), d(a), d(l));
  })().finally(() => { wToku = null });
  const odswiez = () => document.dispatchEvent(new CustomEvent('zs-profil'));
  function wpisz(id) { /* ksywa i zdjęcie zawsze z ligi */
    const g = dane && dane.find(x => x.id === id), p = get() || {}; if (!g) return;
    if (p.gracz === id && p.name === g.name && (p.photo || null) === (g.photo || null)) return;
    const o = { id: p.id || 'ja-' + Date.now().toString(36), name: g.name, gracz: id, at: Date.now() }; if (g.photo) o.photo = g.photo; put(o); window.zsKonto.zmiana(true);
  }
  async function sprawdz() { /* po zalogowaniu: kim jest to konto w lidze */
    const u = user(), z = Z(); if (!u || !z.raw || !window.ZS_START) return;
    try {
      let id = null;
      if (wlasc()) id = 'mati'; else { const s = await z.raw.F.getDocFromServer(ref('kto/' + u.uid)); id = s.exists() ? s.data().gracz : null }
      if (user() !== u) return;
      if (id) { await wczytaj(); if (user() === u) wpisz(id) } else { const p = get(); if (p && p.gracz) { delete p.gracz; p.at = Date.now(); put(p); window.zsKonto.zmiana(true) } }
      odswiez();
    } catch (e) { console.info('liga', e && (e.code || e.message)) }
  }
  const kaf = (t, v) => `<div><small>${t}</small><b>${v}</b></div>`;
  const wroc = nav => { wybor = blad = ''; nav.back() };
  const kom = u => ({ email: u.email || '', at: Date.now() }), mow = e => e.code || e.message, limit = p => Promise.race([p, new Promise((x, no) => setTimeout(() => no(Error('czas')), 15000))]);
  function karta(root, nav) {
    const p = get(), g = dane && dane.find(x => x.id === p.gracz); if (!nav.swieze) { nav.swieze = 1; wczytaj().then(odswiez, () => { blad = 'x'; odswiez() }); if (wlasc() && !admin) konta() }
    root.classList.remove('trgra');
    root.innerHTML = `<div class="zst-in"><button class="zst-back" data-p="back">← Wróć</button><div class="zst-card lgk"><div class="lgh">${window.zsProfil.kolo(p)}<span><h2>${esc(p.name)}</h2><small>Gracz ligi Złoty Strzał</small></span></div>
      ${g && g.ovr != null ? `<div class="trst">${kaf('OVR', g.ovr)}${kaf('Miejsce', g.miejsce + '.')}${kaf('Punkty', g.pkt)}</div><div class="trst">${kaf('1. miejsca', g.p[0])}${kaf('2. miejsca', g.p[1])}${kaf('3. miejsca', g.p[2])}</div><p class="mut">Sezon ${esc(g.sezon)}, turnieje: ${g.tur}, wygrane legi: ${g.legi}.</p>` : `<p class="mut">${g ? 'W tym sezonie nie ma jeszcze wyników.' : blad ? 'Nie udało się wczytać ligi. Sprawdź internet.' : 'Wczytuję ligę…'}</p>`}
      <button class="zst-btn" data-lk="moj">Moja karta i statystyki</button></div>
      ${window.zsKonto.karta()}${wlasc() ? kartaAdmin() : '<button class="pru" data-lk="nie">To nie ja, odłącz gracza</button>'}</div>`;
    const re = () => karta(root, nav);
    root.querySelector('[data-p=back]').onclick = () => wroc(nav);
    root.querySelectorAll('[data-kto]').forEach(b => b.onclick = () => { if (b.dataset.kto === 'nie') { window.zsKonto.wylacz(); re() } else window.zsKonto.wlacz(odswiez) });
    root.querySelector('[data-lk=moj]').onclick = () => { try { sessionStorage.setItem('zs_moj', p.name) } catch (e) {} nav.liga('zloty-strzal') };
    const n = root.querySelector('[data-lk=nie]'); if (n) n.onclick = async () => {
      if (n.textContent !== 'Na pewno odłączyć?') { n.textContent = 'Na pewno odłączyć?'; return }
      try { const { F, fs } = Z().raw, b = F.writeBatch(fs); b.delete(ref('kto/' + user().uid)); b.delete(ref('konta/' + p.gracz)); await b.commit(); delete p.gracz; p.at = Date.now(); put(p); window.zsKonto.zmiana(true); odswiez() } catch (e) { window.zsMsg('Nie udało się odłączyć: ' + (e.code || e.message)) }
    };
    bindAdmin(root, re);
  }
  /* „Jestem członkiem ligi” → pytanie → „To ja”; kto nie przejdzie, gra jako gość */
  const zacheta = () => user() && !wlasc() && window.ZS_FB ? '<button class="zst-card kpa" data-lg="1"><span><b>Grasz w lidze Złoty Strzał?</b><small>Potwierdź to, a zobaczysz tu swoje zdjęcie, OVR i miejsce.</small></span><em>Potwierdź</em></button>' : '';
  const kafle = zaj => `<div class="lgo">${dane.filter(x => x.liga).map(x => `<button data-g="${esc(x.id)}" aria-pressed="${wybor === x.id}">${window.zsProfil.kolo(x)}<b>${esc(x.name)}</b>${zaj && zaj(x.id) ? '<small>zajęty</small>' : ''}</button>`).join('')}</div>`;
  const jest = async p => { const d = await limit(Z().raw.F.getDocFromServer(ref(p))); return d.exists() ? d.data() : null };
  async function przygotuj() {
    const u = user(); zajete = {}; if (!dane) await limit(wczytaj());
    (await limit(col('konta'))).forEach(d => { zajete[d.id] = d.data().uid });
    if (await jest('czlonek/' + u.uid)) { krok = 'ja'; return }
    pytanie = (await jest('weryfikacja/liga') || {}).pytanie || ''; const p = await jest('proby/' + u.uid); if (p && p.n >= 3) krok = 'stop';
  }
  function polacz(root, nav) {
    if (!nav.swieze) { nav.swieze = 1; nav.gotowe0 = false; krok = nav.odRazu ? 'pytanie' : 'start'; wybor = blad = ''; przygotuj().then(() => { nav.gotowe0 = true; nav.odswiez() }, e => { console.info('liga', mow(e)); blad = 'Nie udało się wczytać ligi. Sprawdź internet.'; nav.odswiez() }) }
    const got = nav.gotowe0, zaj = id => id === 'mati' || !!(zajete[id] && zajete[id] !== user().uid), T = (h, p, t) => `<h2>${h}</h2>${p ? `<p class="mut trrec">${p}</p>` : ''}${t || ''}`;
    const czekaj = `<div class="zst-card mut">${blad || 'Wczytuję ligę…'}</div>`, B = (k, t, sec) => `<button class="zst-btn${sec ? ' sec' : ''}" data-l="${k}">${t}</button>`, gosc = B('nie', 'Graj jako gość', 1);
    root.classList.remove('trgra');
    root.innerHTML = '<div class="zst-in"><button class="zst-back" data-l="wroc">← Wróć</button>' + (
      krok === 'start' ? T('Grasz w lidze Złoty Strzał?', 'Członkowie ligi mają tu od razu swoje zdjęcie i statystyki.', B('tak', 'Jestem członkiem ligi') + B('nie', 'Nie gram w tej lidze', 1))
      : !got ? T('Liga Złoty Strzał', '', czekaj + gosc)
      : krok === 'stop' ? T('Nie udało się potwierdzić', 'Trzy złe odpowiedzi. Zapytaj administratora, odblokuje Twoje konto. Na razie grasz jako gość.', gosc)
      : krok === 'zajety' ? T('Ten gracz jest już zajęty', 'To konto jest już powiązane z innym kontem Google. Zapytaj administratora. Na razie grasz jako gość.', gosc + B('inny', 'Wybierz innego gracza', 1))
      : krok === 'ja' ? T('Która postać to Ty?', nav.brawo ? 'Dziękujemy, konto zostało poprawnie zweryfikowane.' : '', kafle(zaj) + `<p class="bad" role="alert">${blad}</p>` + B('ok', 'To ja') + gosc + '<p class="mut trrec">Administrator ligi widzi e-mail konta połączonego z graczem.</p>')
      : !pytanie ? T('Jeszcze chwila', 'Administrator nie ustawił pytania dla członków ligi. Na razie grasz jako gość.', gosc)
      : T(esc(pytanie), 'Pytanie dla członków ligi. Zaznacz jedną osobę.', kafle() + `<p class="bad" role="alert">${blad}</p>` + B('spr', 'Sprawdź') + gosc)) + '</div>';
    const q = k => root.querySelector(`[data-l=${k}]`), na = (k, f) => { const b = q(k); if (b) b.onclick = f }, dalej = () => { wybor = blad = ''; nav.dalej() }, idz = k => { krok = k; wybor = blad = ''; nav.odswiez(); root.scrollTop = 0 };
    const st = () => ['ok', 'spr'].forEach(k => { const b = q(k); if (b) b.disabled = !wybor }); st();
    root.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { if (krok === 'ja' && zaj(b.dataset.g)) { idz('zajety'); return } wybor = b.dataset.g; root.querySelectorAll('[data-g]').forEach(x => x.setAttribute('aria-pressed', x === b)); st() });
    na('wroc', dalej); na('nie', dalej); na('tak', () => { if (krok === 'start') idz('pytanie') }); na('inny', () => idz('ja'));
    na('spr', async () => {
      const b = q('spr'), u = user(), odp = wybor; b.disabled = true; b.textContent = 'Sprawdzam…';
      try {
        const { F } = Z().raw, p = await jest('proby/' + u.uid), n = p ? p.n + 1 : 1; if (n > 3) { idz('stop'); return }
        await limit(F.setDoc(ref('proby/' + u.uid), { n, odp, ...kom(u) }));
        try { await limit(F.setDoc(ref('czlonek/' + u.uid), kom(u))); nav.brawo = true; idz('ja') }
        catch (e) { if (e.code !== 'permission-denied') throw e; if (n >= 3) idz('stop'); else { wybor = ''; blad = n === 1 ? 'Zła odpowiedź. Zostały 2 próby.' : 'Zła odpowiedź. Została 1 próba.'; nav.odswiez() } }
      } catch (e) { console.info('liga', mow(e)); blad = e.code === 'permission-denied' ? 'Sprawdzanie jeszcze nie działa. Napisz do administratora.' : 'Brak połączenia. Spróbuj jeszcze raz.'; nav.odswiez() }
    });
    na('ok', async () => {
      const b = q('ok'), u = user(), id = wybor; b.disabled = true; b.textContent = 'Zapisuję…';
      try {
        const { F, fs } = Z().raw, w = F.writeBatch(fs), at = Date.now(); w.set(ref('kto/' + u.uid), { gracz: id, at }); w.set(ref('konta/' + id), { uid: u.uid, at }); await limit(w.commit());
        wpisz(id); wybor = blad = ''; window.zsMsg(`Cześć, ${get().name}! Konto połączone z ligą.`); nav.gotowe();
      } catch (e) {
        if (e.code === 'permission-denied') { const k = await jest('konta/' + id).catch(() => null); if (k) { zajete[id] = k.uid; idz('zajety'); return } }
        blad = e.code === 'permission-denied' ? 'Nie udało się połączyć. Napisz do administratora.' : 'Brak połączenia. Spróbuj jeszcze raz.'; nav.odswiez();
      }
    });
  }
  /* panel właściciela: pytanie i odpowiedź, kto z jakiego konta, zwalnianie, odblokowanie */
  async function konta() {
    try {
      const F = Z().raw.F, mapa = async c => Object.fromEntries((await col(c)).map(d => [d.id, d.data()])), [p, o, k, cz, pr] = await Promise.all([F.getDoc(ref('weryfikacja/liga')), F.getDoc(ref('secret/liga')), mapa('konta'), mapa('czlonek'), mapa('proby')]);
      admin = { pyt: p.exists() ? p.data().pytanie || '' : '', odp: o.exists() ? o.data().code || '' : '', k, cz, pr, edycja: false }; try { admin.zg = await mapa('zgody') } catch (e) { admin.zg = null } odswiez();
    } catch (e) { console.info('konta', mow(e)) }
  }
  const wiersz = (t, m, akcja) => `<div class="lgz"><span>${esc(t)}<small>${esc(m)}</small></span>${akcja || ''}</div>`;
  function kartaAdmin() {
    if (!admin) return ''; const A = admin, L = (dane || []).filter(x => x.liga && x.id !== 'mati'), zUid = new Set(Object.values(A.k).map(x => x.uid)), mail = u => ((A.cz[u] || A.pr[u] || {}).email) || 'konto bez e-maila';
    const nowe = !A.pyt || !L.some(x => x.id === A.odp) && A.odp !== 'mati';
    const form = `<p class="mut">Na to pytanie odpowiada każdy, kto zaznaczy, że jest członkiem ligi.</p><textarea id="lgp" rows="3" maxlength="200" placeholder="Pytanie, na które odpowiedzią jest ktoś z ósemki" aria-label="Pytanie">${esc(A.pytN != null ? A.pytN : A.pyt)}</textarea><p class="mut">Zaznacz dobrą odpowiedź:</p><div class="lgr">${(dane || []).filter(x => x.liga).map(x => `<button data-odp="${esc(x.id)}" aria-pressed="${(A.odpN != null ? A.odpN : A.odp) === x.id}">${esc(x.name)}</button>`).join('')}</div><button class="zst-btn" data-ad="zapisz">Zapisz pytanie</button>`;
    const bez = Object.keys(A.cz).filter(u => !zUid.has(u)), blok = Object.keys(A.pr).filter(u => A.pr[u].n >= 3 && !A.cz[u]);
    const zgod = () => { if (!A.zg) return '<p class="mut">Odpowiedzi pokażą się po opublikowaniu nowych reguł bazy.</p>'; const W = (window.zsZasady || {}).WERSJA, Q = Object.values(A.zg).filter(x => x.wersja === W); return (dane || []).filter(x => x.liga).map(x => { const o = Q.find(q => q.gracz === x.id); return wiersz(x.name, !o ? 'jeszcze nie odpowiedział' : o.ok ? 'akceptuje' : 'nie akceptuje: ' + o.uwagi) }).join('') };
    return `<div class="zst-card kto"><b>Zasady 2027</b>${zgod()}</div><div class="zst-card kto"><b>Konta graczy</b>${L.map(x => A.k[x.id] ? wiersz(x.name, mail(A.k[x.id].uid), `<button data-zw="${esc(x.id)}">Zwolnij</button>`) : wiersz(x.name, 'wolny')).join('')}
      ${bez.map(u => wiersz(mail(u), 'zweryfikowany, bez gracza', `<button data-us="${esc(u)}">Usuń</button>`)).join('')}${blok.map(u => wiersz(mail(u), 'zablokowany po 3 złych odpowiedziach', `<button data-us="${esc(u)}">Odblokuj</button>`)).join('')}</div>
      <div class="zst-card kto"><b>Pytanie dla członków ligi</b>${nowe || A.edycja ? form : `<p>${esc(A.pyt)}</p><button class="pru" data-ad="edytuj">Zmień pytanie lub odpowiedź</button>`}</div>`;
  }
  function bindAdmin(root, re) {
    const A = admin, na = (s, f) => root.querySelectorAll(s).forEach(b => b.onclick = () => f(b)), pewne = b => { if (b.textContent === 'Na pewno?') return true; b.textContent = 'Na pewno?'; return false };
    const usun = async (P, t) => { try { const { F, fs } = Z().raw, w = F.writeBatch(fs); P.forEach(p => w.delete(ref(p))); await limit(w.commit()); admin = null; await konta() } catch (e) { window.zsMsg(t + mow(e)) } };
    const p = root.querySelector('#lgp'); if (p) p.oninput = () => { A.pytN = p.value };
    na('[data-odp]', b => { A.odpN = b.dataset.odp; root.querySelectorAll('[data-odp]').forEach(x => x.setAttribute('aria-pressed', x === b)) });
    na('[data-ad=edytuj]', () => { A.edycja = true; re() });
    na('[data-ad=zapisz]', async b => {
      const pyt = p.value.trim().replace(/\s+/g, ' '), odp = A.odpN != null ? A.odpN : A.odp; if (!pyt || !(dane || []).some(x => x.id === odp)) { window.zsMsg('Wpisz pytanie i zaznacz odpowiedź.'); return }
      b.disabled = true; try { const { F, fs } = Z().raw, w = F.writeBatch(fs); w.set(ref('weryfikacja/liga'), { pytanie: pyt }); w.set(ref('secret/liga'), { code: odp }); await limit(w.commit()); Object.assign(A, { pyt, odp, pytN: null, odpN: null, edycja: false }); window.zsMsg('Pytanie zapisane.'); re() } catch (e) { b.disabled = false; window.zsMsg('Nie udało się zapisać pytania: ' + mow(e)) }
    });
    na('[data-zw]', b => { if (!pewne(b)) return; const g = b.dataset.zw, u = A.k[g].uid; usun(['konta/' + g, 'kto/' + u, 'czlonek/' + u, 'proby/' + u], 'Nie udało się zwolnić: ') });
    na('[data-us]', b => { if (pewne(b)) usun(['czlonek/' + b.dataset.us, 'proby/' + b.dataset.us], 'Nie udało się usunąć: ') });
  }
  window.zsLiga = { sprawdz, karta, zacheta, polacz, mozna: () => !!user() && !wlasc() && !(get() || {}).gracz };
  /* w lidze: „Moja karta i statystyki” otwiera od razu profil gracza, gdy dane się wczytają */
  if (window.ZS_START) { try { sessionStorage.removeItem('zs_moj') } catch (e) {} } else { let n = null; try { n = sessionStorage.getItem('zs_moj') } catch (e) {} /* kasowane dopiero po otwarciu: prowadzącemu apka przeładowuje się raz po rozpoznaniu */ if (n && window.ZS_LEAGUE === 'zloty-strzal') { let i = 0; const t = setInterval(() => { const a = window.zsApp; i++; if (a && a.players.length && a.legs.length && a.tours.length && (Z().isAdmin !== undefined || i > 40)) { clearInterval(t); setTimeout(() => { sessionStorage.removeItem('zs_moj'); a.karta(n) }, 60) } else if (i > 150) clearInterval(t) }, 100) } }
})();

/* „Jak to działa?”: krótka instrukcja w zwijanych punktach, z ekranu powitalnego i startowego */
(function () {
  const P = [
    ['Co to za apka?', '<p>Licznik do darta. Wpisujesz rzuty, a apka liczy punkty, podpowiada zejścia i czyta wyniki na głos.</p><p>Możesz ćwiczyć sam, grać ze znajomymi przy jednej tarczy albo na odległość.</p>'],
    ['Trening', '<p><b>Od 1 do 20</b>: trafiasz po kolei każdą liczbę.</p><p><b>Kończenie doublem</b>: podwójne od 1 do 20, na koniec bull.</p><p><b>301 / 501</b>: zwykły leg w pojedynkę.</p><p>Na końcu wybierasz, czy zapisać wynik. Im mniej lotek, tym lepiej.</p><p><b>Mecz na jednym telefonie</b>: dodajesz graczy i podajecie sobie telefon. Nic z Treningu nie liczy się do ligi.</p>'],
    ['Mecz zdalny', '<p>Każdy gra przy swojej tarczy i wpisuje tylko swoje rzuty. Drugi widzi je na żywo.</p><ol><li>Organizator zakłada mecz i wysyła Ci kod albo link.</li><li>Logujesz się przez Google.</li><li>Wchodzisz w „Mecz zdalny”, wpisujesz kod i stukasz swoje imię.</li></ol><p>Gra rusza, gdy dołączą wszyscy.</p>'],
    ['Złoty Strzał', '<p>Liga ośmiu znajomych. Tabelę, karty zawodników i trofea może oglądać każdy. Wyniki wpisuje tylko prowadzący.</p><p>Grasz w lidze? Zaloguj się, odpowiedz na pytanie dla członków ligi i wskaż siebie. W profilu zobaczysz swoje zdjęcie, OVR i miejsce.</p>'],
    ['Jak dodać apkę do telefonu?', '<p><b>iPhone</b>: otwórz tę stronę w Safari, stuknij Udostępnij, a potem „Do ekranu głównego” i „Dodaj”.</p><p><b>Android</b>: otwórz ją w Chrome, stuknij ⋮ i „Dodaj do ekranu głównego”.</p><p>Link z Messengera otwórz najpierw w Safari albo w Chrome. Logowanie w Messengerze nie działa.</p>'],
    ['Gdzie są moje wyniki?', '<p><b>Z logowaniem</b>: ksywa, zdjęcie, rekordy i trofea z Treningu są na Twoim koncie. Wrócą po ponownej instalacji i na nowym telefonie.</p><p><b>Bez logowania</b>: są tylko na tym telefonie i znikną razem z apką.</p><p>Mecze ze znajomymi na jednym telefonie zawsze zostają tylko na nim.</p>'],
    ['Czy logowanie jest bezpieczne?', '<p>Hasło wpisujesz na stronie Google, apka go nie widzi. Dostaje imię i nazwisko, e-mail i zdjęcie profilowe z konta. Nie ma dostępu do poczty, kontaktów ani galerii.</p><p>Inni gracze nie widzą Twojego Treningu. Dostęp ma Twoje konto i administrator bazy. Gdy połączysz się z graczem ligi, administrator widzi e-mail tego konta. W meczu zdalnym przeciwnik widzi Twoje imię w meczu i rzuty.</p><p>Na cudzym telefonie wyloguj się po grze. Twoje dane znikną z niego, a zostaną na koncie.</p>']
  ];
  window.zsPomoc = {
    link: () => '<button class="pru pom" data-pom="1">Jak to działa?</button>',
    draw(root, nav) {
      root.classList.remove('trgra');
      root.innerHTML = `<div class="zst-in"><button class="zst-back">← Wróć</button><h2>Jak to działa?</h2>${P.map(([t, h]) => `<details class="zst-card pmc"><summary>${t}</summary>${h}</details>`).join('')}</div>`;
      root.querySelector('.zst-back').onclick = nav.back;
    }
  };
})();

/* Mecz zdalny i mecz ze znajomymi: złote „← Wróć” z nagłówka zostaje u góry po lewej także po przewinięciu (Mati 23.12: „w każdym miejscu ma jechać ze scrollem”).
   Nie w trakcie lega i nie wtedy, gdy na ekranie jest już inne „Wróć” (Turniej dnia, karta). W samej lidze ⌂ zostaje jak był. */
(function () {
  if (window.ZS_START) return;
  let b = null;
  const stan = () => {
    const h = document.querySelector('#zshome.zs-back'), k = document.body.classList; if (!h && !b) return;
    const inne = ['#backb', '#pfb'].some(q => { const e = document.querySelector(q); return e && e.offsetParent }), on = !!h && !inne && !k.contains('inleg') && !k.contains('lockleg') && h.getBoundingClientRect().bottom < 0;
    if (!b) { if (!on) return; b = document.createElement('button'); b.id = 'zsjedz'; b.textContent = '← Wróć'; b.onclick = () => document.querySelector('#zshome').click(); document.body.appendChild(b) }
    b.hidden = !on;
  };
  addEventListener('scroll', stan, { passive: true }); document.addEventListener('click', () => setTimeout(stan, 60));
})();
