/* Mecz zdalny: dwa telefony, każdy przy swojej tarczy.
   - stan lega (cur) i tak trafia do tournaments/{id}.live (liveSync w apce); tu drugi telefon go przejmuje na żywo,
   - klawiatura działa tylko u gracza, który ma kolejkę (gracz przypięty do konta: players/{id}.uid); gracz bez konta = czekamy, aż dołączy,
   - leg zapisuje tylko zwycięzca, żeby nie było dubli,
   - pasek u góry: logowanie, „Kim jesteś?”.
   Działa tylko w lidze z remote:true (Złoty Strzał i szybki mecz bez zmian). Korzysta z mostka window.zsApp (wstrzykiwany w mkpwa.py do bloku apki). */
(function () {
  const R = window.zsRemote = { on: false, said: '', seen: 0 };
  const Z = () => window.ZS || {};
  const me = () => { const u = Z().user || Z().gosc; return (u && u.uid) || null };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const A = () => window.zsApp;
  const pl = nm => ((A() && A().players) || []).find(p => p.name === nm);
  const ownerOf = nm => { const p = pl(nm); return p && p.uid ? p.uid : null };
  const inappLink = () => { let k = null; const lid = window.ZS_LEAGUE; try { k = lid && localStorage.getItem('zs_kod_' + lid) } catch (e) {} return location.origin + location.pathname + (lid ? '?liga=' + lid + (k ? '&kod=' + k : '') : '') };
  const inappHtml = () => 'Logowanie Google nie działa w przeglądarce Messengera/Instagrama. Stuknij <b>⋯</b> w rogu i wybierz <b>Otwórz w Safari</b> (albo w przeglądarce). Możesz też skopiować link i wkleić go w Safari.<button class="zr-sec" data-inapp="1">Kopiuj link</button>';
  const inappBind = el => el.querySelectorAll('[data-inapp]').forEach(b => b.onclick = () => { const l = inappLink(); (navigator.clipboard ? navigator.clipboard.writeText(l) : Promise.reject()).then(() => { b.textContent = 'Skopiowane ✓' }, () => { prompt('Skopiuj link:', l) }) });
  const clone = L => { const c = { ...L, ev: L.ev.slice(), order: L.order.slice() }; delete c.by; return c };

  function enable() {
    if (R.on || !(Z().league && Z().league.remote)) return;
    R.on = window.ZS_REMOTE = true;
    document.documentElement.classList.add('zr-remote');
    /* dźwięk na telefonie, który głównie ogląda: iOS odblokowuje audio dopiero po dotknięciu ekranu */
    const un = () => { try { A().audioOn() } catch (e) {} };
    ['touchend', 'click'].forEach(t => document.addEventListener(t, un, { passive: true }));
    trimTF();
    R.seen = Date.now();
    adopt(); try { A().render() } catch (e) {}
  }

  /* przejęcie stanu lega z bazy (wołane z onSnapshot turniejów) */
  /* „Popraw wynik gracza”: tylko własny wynik */
  R.obcy = nm => { const o = ownerOf(nm); return R.on && o !== me() };
  R.adopt = adopt;
  function adopt() {
    const a = A(); if (!R.on || !a) return;
    const tours = a.tours, cur = a.cur;
    const t = tours.find(x => x.status === 'active' && x.live && x.live.order && x.live.ev);
    if (!t) {
      if (cur) {
        const tt = tours.find(x => x.id === cur.tid); let done = false;
        try { done = a.sim(cur.order, cur.ev, cur).phase === 'done' } catch (e) {}
        /* turniej zamknięty albo drugi telefon zapisał skończony leg: czyścimy nieaktualny stan */
        if (!tt || tt.status !== 'active' || (done && !tt.live)) { a.cur = null; store(null) }
      }
      return;
    }
    const L = t.live;
    if (L.by && L.by === me()) { R.seen = Date.now(); return } /* echo własnego zapisu */
    if (cur && cur.tid === L.tid && cur.legNo === L.legNo && JSON.stringify(cur.ev) === JSON.stringify(L.ev)) return;
    const same = cur && cur.tid === L.tid && cur.legNo === L.legNo, old = same ? cur.ev.slice() : null;
    const nc = clone(L); a.cur = nc; a.mult = 1; a.legHold = false; a.legMsg = ''; store(nc);
    /* komentator po stronie widza: tylko świeży przyrost (max 1 kolejka = 3 lotki), każdy stan raz.
       Po wybudzeniu telefonu / pierwszym wczytaniu albo większym skoku – cisza, żeby nie czytał zaległych wyników. */
    const key = L.tid + '|' + L.legNo + '|' + L.ev.length;
    if (same && L.ev.length > old.length && L.ev.length - old.length <= 6 && R.said !== key && R.seen > 0 && !R.slept &&
        JSON.stringify(L.ev.slice(0, old.length)) === JSON.stringify(old)) {
      R.said = key;
      try { a.announce(a.sim(nc.order, old, nc), a.sim(nc.order, L.ev, nc), nc.order) } catch (e) { console.warn(e) }
    }
    R.seen = Date.now(); R.slept = document.hidden;
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) R.slept = true });
  function store(cur) { try { if (cur) localStorage.setItem('zs_live', JSON.stringify(cur)); else localStorage.removeItem('zs_live') } catch (e) {} }

  /* po każdym renderze: blokada klawiatury / zapisu lega + pasek */
  R.after = after;
  function after() {
    if (!R.on) return;
    const a = A(), cur = a && a.cur, view = a && a.view, sim = a && a.sim;
    bar();
    const b = document.body; b.classList.remove('zr-lock', 'zr-lockend', 'zr-lockstart', 'zr-inleg');
    const old = document.getElementById('zr-wait'); if (old) old.remove();
    duelUI(view);
    if (view !== 'gra') return;
    /* meczu nie da się zacząć, dopóki wszyscy gracze nie dołączą przez link */
    const miss = ((a && a.players) || []).filter(p => !p.hidden && !p.uid).map(p => p.name);
    markMiss(miss);
    if (!cur) autoSel();
    if (!cur && !miss.length && isOrg()) seatsCard();
    if (miss.length) { b.classList.add('zr-lockstart'); waitStart(miss); if (!cur) return }
    if (!cur) return;
    let s; try { s = sim(cur.order, cur.ev, cur) } catch (e) { return }
    const u = me();
    if (s.phase === 'done') {
      const w = cur.order[s.place[0]], wu = ownerOf(w);
      if (wu && wu !== u) { b.classList.add('zr-lockend'); wait('Leg wygrał ' + w + '. Zapisze go jego telefon…') }
      return;
    }
    if (cur.ev.length) b.classList.add('zr-inleg'); /* rozpoczętego lega nie kończy się drugiej osobie */
    if (s.who == null) return;
    const nm = cur.order[s.who], ou = ownerOf(nm);
    if (!ou) { b.classList.add('zr-lock'); if (!miss.length) wait(nm + ' jeszcze nie dołączył. Wyślij mu link-zaproszenie.') }
    else if (ou !== u) { b.classList.add('zr-lock'); wait('Rzuca ' + nm + '…', nm) }
  }
  /* ---------- menu meczu 1 na 1: Gra, Pojedynek, Trofea ---------- */
  /* trofea: tylko wyczyny z rzutów, nazwy jak w lidze (TF w trofea.py) */
  const TF_RZ = new Set('v180 fish l9 bul3 v140 z100 l12 shan t3 wb'.split(' '));
  function trimTF() { try { const a = A(); for (const T of [a.TF, a.TFB]) if (T) for (let i = T.length - 1; i >= 0; i--) if (!TF_RZ.has(T[i].id)) T.splice(i, 1) } catch (e) {} }
  function duelUI(view) {
    const nb = document.querySelector('nav [data-v="h2h"]'); if (nb && nb.textContent !== 'Pojedynek') { nb.textContent = 'Pojedynek'; [0, 300].forEach(t => setTimeout(() => dispatchEvent(new Event('resize')), t)) }
    if (view === 'tabela' || view === 'karty') { const g = document.querySelector('nav [data-v="gra"]'); if (g) setTimeout(() => g.click()); return }
    if (view === 'h2h') duel();
    if (view === 'osiag') { const h = document.querySelector('#v-osiag h2'); if (h && !h.dataset.zr) { h.dataset.zr = 1; const p = document.createElement('p'); p.className = 'zr-dnote'; p.textContent = 'Wyczyny z rzutów w tym meczu. Osobno od trofeów ligi.'; h.after(p) } }
  }
  const fD = d => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(d || ''); return m ? +m[3] + '.' + m[2] + '.' + m[1] : '' };
  function duelData() {
    const a = A(), legs = (a.legs || []).filter(l => l && l.place), tours = a.tours || [];
    const N = ((a.players || []).filter(p => !p.hidden && p.league !== false).sort((p, q) => (p.order || 0) - (q.order || 0)).map(p => p.name)).slice(0, 2);
    const S = {}; N.forEach(n => S[n] = { m: 0, l: 0, darts: 0, pts: 0, hi: 0, co: 0, n180: 0, best: 0, bs: 0 });
    const M = [];
    for (const t of tours.slice().sort((x, y) => x.date < y.date ? 1 : x.date > y.date ? -1 : (y.createdAt || 0) - (x.createdAt || 0))) {
      const tl = legs.filter(l => l.tid === t.id); if (!tl.length) continue;
      const w = {}; N.forEach(n => w[n] = tl.filter(l => l.place[0] === n).length);
      const end = t.status !== 'active'; let win = null;
      if (end && N.length === 2 && w[N[0]] !== w[N[1]]) { win = w[N[0]] > w[N[1]] ? N[0] : N[1]; S[win].m++ }
      N.forEach(n => S[n].l += w[n]);
      M.push({ d: t.date, w, end, win, n: tl.length });
    }
    for (const l of legs) {
      if (!l.ev || !l.ev.length) continue;
      let s; try { s = a.sim(l.order, l.ev, l) } catch (e) { continue }
      l.order.forEach((n, i) => {
        const o = S[n]; if (!o || (l.noStats || []).includes(n) || (s.cp && s.cp.has && s.cp.has(i))) return;
        const v = s.visits.filter(q => q.p === i); let k = 0;
        for (const q of v) { k += q.darts.length; o.darts += q.darts.length; if (q.bust) continue; o.pts += q.score; o.hi = Math.max(o.hi, q.score); if (q.score === 180) o.n180++; if (q.fin) o.co = Math.max(o.co, q.start) }
        if (v.some(q => q.fin) && (!o.best || k < o.best)) { o.best = k; o.bs = s.start }
      });
    }
    return { N, S, M };
  }
  function duel() {
    const el = document.getElementById('v-h2h'); if (!el) return;
    const { N, S, M } = duelData();
    if (N.length < 2) { el.innerHTML = '<h2>Pojedynek</h2><div class="zr-dcard"><p class="zr-dnote">W tym meczu jest jeden gracz.</p></div>'; return }
    const [x, y] = N, X = S[x], Y = S[y];
    if (!M.length) { el.innerHTML = '<h2>Pojedynek</h2><div class="zr-dcard zr-dhead"><span>' + esc(x) + '</span><b>vs</b><span>' + esc(y) + '</span></div><p class="zr-dnote">Pierwszy mecz przed Wami. Po pierwszym legu zobaczycie tu bilans i porównanie.</p>'; return }
    const avg = o => o.darts ? Math.round(o.pts / o.darts * 300) / 100 : 0;
    const row = (lab, a, b, hiWin, fmt) => { const f = fmt || (v => v ? String(v).replace('.', ',') : '–'), wa = a && (!b || (hiWin ? a > b : a < b)), wb = b && (!a || (hiWin ? b > a : b < a)); return '<div class="zr-drow"><b class="' + (wa ? 'w' : '') + '">' + f(a) + '</b><span>' + lab + '</span><b class="' + (wb ? 'w' : '') + '">' + f(b) + '</b></div>' };
    const ended = M.filter(m => m.end).length;
    let h = '<h2>Pojedynek</h2><div class="zr-dcard zr-dhead"><span>' + esc(x) + '</span><b>' + X.m + ' : ' + Y.m + '</b><span>' + esc(y) + '</span><small>' + (ended ? 'wygrane mecze' : 'pierwszy mecz trwa') + '</small></div>';
    h += '<div class="zr-dcard">' + row('Wygrane legi', X.l, Y.l, 1, v => String(v)) + row('Średnia (3 lotki)', avg(X), avg(Y), 1) + row('Najlepszy leg', X.best, Y.best, 0, v => v ? v + ' lotek' : '–') +
      row('Najwyższa kolejka', X.hi, Y.hi, 1) + row('Najwyższe zejście', X.co, Y.co, 1) + row('Maksimum (180)', X.n180, Y.n180, 1, v => String(v)) + '</div>';
    h += '<h3 class="zr-dh3">Mecze</h3><div class="zr-dcard zr-dlist">' + M.slice(0, 12).map(m => '<div class="zr-dm"><span>' + fD(m.d) + '</span><b class="' + (m.win === x ? 'w' : '') + '">' + m.w[x] + '</b><i>:</i><b class="' + (m.win === y ? 'w' : '') + '">' + m.w[y] + '</b><small>' + (m.end ? (m.win ? esc(m.win) : 'remis') : 'w toku') + '</small></div>').join('') + '</div>';
    el.innerHTML = h;
  }

  /* mecz zdalny jest dla dwóch: obaj zaznaczeni od razu, kolejność zmienia Losuj */
  let selT = 0;
  function autoSel() {
    const g = document.getElementById('v-gra'); if (!g || Date.now() - selT < 600) return;
    const t = [...g.querySelectorAll('#pick .kz[data-id]')]; if (t.length !== 2) return;
    const off = t.filter(x => !x.classList.contains('on')); if (!off.length) return;
    selT = Date.now(); off[0].click(); setTimeout(autoSel, 650);
  }
  /* organizator: kto zajął które miejsce + zwolnienie miejsca bez kasowania meczu */
  function seatsHtml() {
    const pl = ((A() && A().players) || []).filter(p => !p.hidden && p.uid), u = me();
    if (!pl.length) return '';
    return '<span class="zr-seats">' + pl.map(p => '<span><b>' + esc(p.name) + '</b> zajęte' + (p.uid === u ? ' przez Ciebie' : '') + ' <button class="zr-free" data-free="' + esc(p.id) + '">Zwolnij</button></span>').join('') + '</span>';
  }
  function bindSeats(el) {
    el.querySelectorAll('[data-free]').forEach(b => b.onclick = async () => {
      if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Na pewno?'; return }
      const Z = window.ZS; if (!Z || !Z.raw) return; const { F, fs } = Z.raw; b.disabled = true;
      try { await F.setDoc(F.doc(fs, 'leagues', window.ZS_LEAGUE, 'players', b.dataset.free), { uid: null }, { merge: true }) } catch (e) { b.textContent = 'Nie udało się'; b.disabled = false }
    });
  }
  function seatsCard() {
    const g = document.getElementById('v-gra'); if (!g) return;
    const h = seatsHtml(); if (!h) return;
    const d = document.createElement('div'); d.id = 'zr-wait'; d.className = 'zr-start zr-quiet';
    const op = seatsCard.open ? ' open' : '';
    d.innerHTML = '<details class="zr-sd"' + op + '><summary><span class="zr-dot"></span>Wszyscy dołączyli <i>Miejsca</i></summary>' + h + '</details>'; g.prepend(d); bindSeats(d);
    d.querySelector('details').ontoggle = e => { seatsCard.open = e.target.open };
  }

  /* kafle w Składzie: kto jeszcze nie dołączył */
  function markMiss(miss) {
    const g = document.getElementById('v-gra'); if (!g) return;
    const pl = (A() && A().players) || [];
    g.querySelectorAll('#pick .kz[data-id]').forEach(t => {
      const p = pl.find(x => x.id === t.dataset.id), m = !!(p && miss.indexOf(p.name) >= 0);
      t.classList.toggle('zr-miss', m);
      let s = t.querySelector('.zr-st');
      if (m && !s) { s = document.createElement('span'); s.className = 'zr-st'; s.textContent = 'Czeka na dołączenie'; t.appendChild(s) }
      if (!m && s) s.remove();
    });
  }
  /* karta „Czekamy, aż dołączy…”: organizator ma od razu kod i „Wyślij link” */
  const inv = { lid: null, code: null, busy: false };
  const shortCode = (lid, code) => /^z-[a-z0-9]{4}$/.test(lid) && /^[a-z0-9]{4}$/.test(code || '') ? (lid.slice(2) + '-' + code).toUpperCase() : '';
  function isOrg() { const Z = window.ZS, L = Z && Z.league, u = me(); return !!(u && (u === window.ZS_OWNER || (L && (L.owner === u || (L.admins || []).indexOf(u) >= 0)))) }
  function loadInv() {
    const Z = window.ZS, lid = window.ZS_LEAGUE; if (inv.busy || inv.lid === lid || !Z || !Z.raw) return;
    inv.busy = true; const { F, fs } = Z.raw;
    F.getDoc(F.doc(fs, 'leagues', lid, 'secret', 'invite')).then(d => { inv.lid = lid; inv.code = d.exists() ? d.data().code : null }, () => { inv.lid = lid; inv.code = null }).finally(() => { inv.busy = false; after() });
  }
  function waitStart(miss) {
    const g = document.getElementById('v-gra'); if (!g) return;
    const d = document.createElement('div'); d.id = 'zr-wait'; d.className = 'zr-start';
    const lid = window.ZS_LEAGUE, org = isOrg();
    let h = '<span class="zr-dot"></span><div><b>' + (miss.length === 1 && miss[0] === 'Gracz 2' ? 'Czekamy na drugiego gracza' : 'Czekamy, aż dołączy: ' + esc(miss.join(', '))) + '</b>';
    if (org) {
      if (inv.lid !== lid) { loadInv(); h += '<small>Wczytuję kod…</small>' }
      else if (inv.code) {
        const sc = shortCode(lid, inv.code), link = location.origin + location.pathname + '?liga=' + lid + '&kod=' + inv.code;
        h += (sc ? '<small>Kod meczu</small><span class="zr-code">' + esc(sc) + '</span>' : '<small>Wyślij mu link-zaproszenie.</small>') +
          '<span class="zr-row"><button class="zr-btn" id="zrsend">Wyślij link</button><button class="zr-btn sec" id="zrcopy">Kopiuj</button></span>';
        setTimeout(() => {
          const txt = 'Zagrajmy w darta na odległość: ' + ((window.ZS.league && window.ZS.league.name) || '') + (sc ? '. Kod meczu: ' + sc + ' (apka → Mecz zdalny → Dołącz do meczu)' : '');
          const s = document.getElementById('zrsend'), c = document.getElementById('zrcopy');
          const cp = () => (navigator.clipboard ? navigator.clipboard.writeText(txt + '\n' + link) : Promise.reject()).then(() => { if (c) c.textContent = 'Skopiowane ✓' }, () => { if (c) c.textContent = 'Nie udało się' });
          if (s) s.onclick = () => { if (navigator.share) navigator.share({ title: 'Mecz zdalny', text: txt, url: link }).catch(() => {}); else cp() };
          if (c) c.onclick = cp;
        });
      } else h += '<small>Kod znajdziesz w Mecz zdalny → 🔗 Link-zaproszenie.</small>';
    } else h += '<small>Gra ruszy, gdy wszyscy dołączą. Kod ma organizator.</small>';
    if (org) h += seatsHtml();
    d.innerHTML = h + '</div>'; g.prepend(d); bindSeats(d);
  }
  function wait(t, who) {
    const g = document.getElementById('v-gra'); if (!g) return;
    const d = document.createElement('div'); d.id = 'zr-wait';
    /* w trakcie lega: spokojna karta na środku przyciemnionej klawiatury; poza legiem: pasek na górze */
    const m = g.querySelector('.mults'), u = g.querySelector('#undo');
    let box = null;
    if (m && u) { box = m.parentElement; while (box && box !== g && !box.contains(u)) box = box.parentElement }
    if (who && box && box !== g) {
      d.className = 'zr-kb';
      d.innerHTML = '<div class="zr-card"><small>Czekamy na swoją kolejkę</small><b>Rzuca ' + esc(who) + '</b><span class="zr-dots"><i></i><i></i><i></i></span></div>';
      if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
      box.appendChild(d);
    } else { d.innerHTML = '<span class="zr-dot"></span>' + esc(t); g.prepend(d) }
  }

  /* pasek: logowanie / brak dostępu / kim jesteś */
  let claimBusy = false;
  function gNick(u) { let n = ''; try { n = u && !u.isAnonymous ? ((JSON.parse(localStorage.getItem('zs_profil') || '{}').name) || String(u.displayName || '').split(' ')[0]) : localStorage.getItem('zs_nick') } catch (e) {} return String(n || 'Gracz 2').slice(0, 16) }
  function bar() {
    let el = document.getElementById('zr-bar');
    const z = Z(), u = z.user || z.gosc;
    let h = '';
    let nk = ''; try { nk = localStorage.getItem('zs_nick') || '' } catch (e) {}
    if (!u) h = z.loginGosc ? 'To mecz zdalny. Wpisz nick, żeby grać:<form id="zrgo"><input id="zrnick" placeholder="Twój nick" maxlength="16" required value="' + esc(nk) + '"><button>Graj</button></form>' + (window.ZS_INAPP ? '' : '<button class="zr-sec" id="zrlog">Albo zaloguj przez Google</button>') : window.ZS_INAPP ? inappHtml() : 'To mecz zdalny. Zaloguj się, żeby wpisywać swoje rzuty.<button id="zrlog">Zaloguj przez Google</button>';
    else if (z.isAdmin === false) h = 'Nie masz dostępu do tego meczu' + (z.joinErr ? ' (' + esc(z.joinErr) + ')' : '') + '. Otwórz link-zaproszenie jeszcze raz.';
    else if (z.isAdmin && A() && A().players.length && !A().players.some(p => p.uid === u.uid)) {
      const players = A().players;
      const free = players.filter(p => !p.uid && !p.hidden);
      let skip = false; try { skip = sessionStorage.getItem('zr_watch_' + window.ZS_LEAGUE) === '1' } catch (e) {}
      if (!skip) h = free.length ? 'Kim jesteś?' + free.map(p => '<button data-zrme="' + esc(p.id) + '"' + (claimBusy ? ' disabled' : '') + '>' + (p.wolne ? 'Zagraj jako ' + esc(gNick(u)) : 'To ja: ' + esc(p.name)) + '</button>').join('') + '<button class="zr-sec" id="zrwatch">Tylko oglądam</button>' : '';
    }
    if (!h) { if (el) el.remove(); return }
    if (!el) { el = document.createElement('div'); el.id = 'zr-bar'; const hd = document.querySelector('header'); (hd ? hd.parentNode : document.body).insertBefore(el, hd ? hd.nextSibling : document.body.firstChild) }
    if (el.dataset.h === h) return;
    el.dataset.h = h; el.innerHTML = h;
    const wb = el.querySelector('#zrwatch'); if (wb) wb.onclick = () => { try { sessionStorage.setItem('zr_watch_' + window.ZS_LEAGUE, '1') } catch (e) {} bar() };
    inappBind(el);
    const gf = el.querySelector('#zrgo'); if (gf) gf.onsubmit = e => { e.preventDefault(); const n = el.querySelector('#zrnick').value.replace(/\s+/g, ' ').trim().slice(0, 16); if (n.length < 2) return; z.loginGosc(n).catch(e => (window.zsMsg || alert)(e && e.code === 'auth/admin-restricted-operation' ? 'Gra bez logowania nie jest jeszcze włączona w bazie.' : 'Nie udało się: ' + (e.code || e.message))) };
    const lb = el.querySelector('#zrlog'); if (lb) lb.onclick = () => z.login().catch(e => (window.zsMsg || alert)('Logowanie: ' + (e.code || e.message)));
    el.querySelectorAll('[data-zrme]').forEach(b => b.onclick = async () => {
      const p = A().players.find(x => x.id === b.dataset.zrme); if (!p || claimBusy) return;
      claimBusy = true; bar();
      try { await A().db.doc('players/' + p.id).update(p.wolne ? { uid: u.uid, name: gNick(u), wolne: false } : { uid: u.uid }) } catch (e) { (window.zsMsg || alert)('Nie udało się: ' + (e.code || e.message)) }
      claimBusy = false;
    });
  }

  document.addEventListener('zs-league', enable);
  document.addEventListener('zs-auth', () => { if (R.on) { try { A().render() } catch (e) {} } });
  if (Z().league) enable();
})();
