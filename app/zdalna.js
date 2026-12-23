/* Mecz zdalny: dwa telefony, każdy przy swojej tarczy.
   - stan lega (cur) i tak trafia do tournaments/{id}.live (liveSync w apce); tu drugi telefon go przejmuje na żywo,
   - klawiatura działa tylko u gracza, który ma kolejkę (gracz przypięty do konta: players/{id}.uid); gracz bez konta = czekamy, aż dołączy,
   - leg zapisuje tylko zwycięzca, żeby nie było dubli,
   - pasek u góry: logowanie, „Kim jesteś?”.
   Działa tylko w lidze z remote:true (Złoty Strzał i szybki mecz bez zmian). Korzysta z mostka window.zsApp (wstrzykiwany w mkpwa.py do bloku apki). */
(function () {
  const R = window.zsRemote = { on: false, said: '', seen: 0 };
  const Z = () => window.ZS || {};
  const me = () => (Z().user && Z().user.uid) || null;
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
    if (view !== 'gra') return;
    /* meczu nie da się zacząć, dopóki wszyscy gracze nie dołączą przez link */
    const miss = ((a && a.players) || []).filter(p => !p.hidden && !p.uid).map(p => p.name);
    if (miss.length) { b.classList.add('zr-lockstart'); wait('Czekamy, aż dołączy: ' + miss.join(', ') + '. Wyślij link-zaproszenie (ekran startowy → Mecz zdalny).') ; if (!cur) return }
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
  function bar() {
    let el = document.getElementById('zr-bar');
    const z = Z(), u = z.user;
    let h = '';
    if (!u) h = window.ZS_INAPP ? inappHtml() : 'To mecz zdalny. Zaloguj się, żeby wpisywać swoje rzuty.<button id="zrlog">Zaloguj przez Google</button>';
    else if (z.isAdmin === false) h = 'Nie masz dostępu do tego meczu' + (z.joinErr ? ' (' + esc(z.joinErr) + ')' : '') + '. Otwórz link-zaproszenie jeszcze raz.';
    else if (z.isAdmin && A() && A().players.length && !A().players.some(p => p.uid === u.uid)) {
      const players = A().players;
      const free = players.filter(p => !p.uid && !p.hidden);
      let skip = false; try { skip = sessionStorage.getItem('zr_watch_' + window.ZS_LEAGUE) === '1' } catch (e) {}
      if (!skip) h = free.length ? 'Kim jesteś?' + free.map(p => '<button data-zrme="' + esc(p.id) + '"' + (claimBusy ? ' disabled' : '') + '>To ja: ' + esc(p.name) + '</button>').join('') + '<button class="zr-sec" id="zrwatch">Tylko oglądam</button>' : '';
    }
    if (!h) { if (el) el.remove(); return }
    if (!el) { el = document.createElement('div'); el.id = 'zr-bar'; const hd = document.querySelector('header'); (hd ? hd.parentNode : document.body).insertBefore(el, hd ? hd.nextSibling : document.body.firstChild) }
    if (el.dataset.h === h) return;
    el.dataset.h = h; el.innerHTML = h;
    const wb = el.querySelector('#zrwatch'); if (wb) wb.onclick = () => { try { sessionStorage.setItem('zr_watch_' + window.ZS_LEAGUE, '1') } catch (e) {} bar() };
    inappBind(el);
    const lb = el.querySelector('#zrlog'); if (lb) lb.onclick = () => z.login().catch(e => (window.zsMsg || alert)('Logowanie: ' + (e.code || e.message)));
    el.querySelectorAll('[data-zrme]').forEach(b => b.onclick = async () => {
      const p = A().players.find(x => x.id === b.dataset.zrme); if (!p || claimBusy) return;
      claimBusy = true; bar();
      try { await A().db.doc('players/' + p.id).update({ uid: u.uid }) } catch (e) { (window.zsMsg || alert)('Nie udało się: ' + (e.code || e.message)) }
      claimBusy = false;
    });
  }

  document.addEventListener('zs-league', enable);
  document.addEventListener('zs-auth', () => { if (R.on) { try { A().render() } catch (e) {} } });
  if (Z().league) enable();
})();
