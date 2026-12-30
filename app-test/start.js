/* Ekran startowy apki: Trening (trening.js: tryby solo + mecz na tym telefonie) / Mecz zdalny (każdy przy swojej tarczy) / Ligi (Złoty Strzał).
   Wybór zapisuje ligę w localStorage (zs_league) i przeładowuje apkę – reszta apki działa jak dotąd. */
(function () {
  const ls = window.localStorage;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const go = lid => { try { if (window.ZS_LOCAL && lid === '_start') sessionStorage.setItem('zs_tr', '1') } catch (e) {} /* z meczu ze znajomymi wracamy do Treningu */ try { ls.setItem('zs_league', lid) } catch (e) {} (window.zsLeave || (f => f()))(() => location.replace(location.pathname)) };
  const slug = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'mecz';
  const shortCode = (lid, code) => /^z-[a-z0-9]{4}$/.test(lid) && /^[a-z0-9]{4}$/.test(code || '') ? (lid.slice(2) + '-' + code).toUpperCase() : '';
  const rnd = n => { const a = 'abcdefghjkmnpqrstuvwxyz23456789'; let s = ''; const r = crypto.getRandomValues(new Uint32Array(n)); for (const x of r) s += a[x % a.length]; return s };

  /* rysowane ikony i krótki komunikat u góry (zamiast okienka przeglądarki) */
  const IC = { quick: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.8"/><circle cx="12" cy="12" r="1"/>', remote: '<rect x="3" y="7" width="7" height="12" rx="2"/><rect x="14" y="7" width="7" height="12" rx="2"/><path d="M9 3.6a6.5 6.5 0 016 0"/>', zs: '<path d="M7 4h10v5a5 5 0 01-10 0zM7 5.5H4a3.5 3.5 0 003.6 4M17 5.5h3a3.5 3.5 0 01-3.6 4M12 14v5M8.5 20h7"/>' };
  window.zsMsg = t => { const p = document.querySelector('.zs-msg'); if (p) p.remove(); const d = document.createElement('div'); d.className = 'zs-msg'; d.setAttribute('role', 'alert'); d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 6000) };

  /* ---------- nagłówek apki w lidze: ⌂ + nazwa ligi ---------- */
  function header() {
    const h = document.querySelector('header .wrap h1');
    if (h && !document.getElementById('zshome')) {
      const a = document.createElement('a'); a.id = 'zshome'; a.className = 'zs-home'; a.href = '#'; a.textContent = window.ZS_LOCAL ? '← Wróć' : '⌂'; if (window.ZS_LOCAL) a.classList.add('zs-back'); a.setAttribute('aria-label', window.ZS_LOCAL ? 'Wróć do Treningu' : 'Ekran startowy');
      a.onclick = e => { e.preventDefault(); go('_start') };
      h.parentNode.insertBefore(a, h);
    }
    const L = window.ZS && window.ZS.league;
    const hb = document.getElementById('zshome'); if (hb && L && L.remote && !hb.classList.contains('zs-back')) { hb.textContent = '← Wróć'; hb.classList.add('zs-back'); hb.setAttribute('aria-label', 'Wróć do listy meczów') }
    if (L && L.name && window.ZS_LEAGUE !== 'zloty-strzal') {
      const sp = h && (h.querySelector('span') || h); if (sp) sp.textContent = String(L.name).toUpperCase();
      document.title = L.name;
    }
  }
  document.addEventListener('zs-league', header);
  /* powrót na ekran startowy: przesunięcie palcem od lewej krawędzi w prawo (poza trwającym legiem) */
  if (!window.ZS_START) {
    let sx = -1, sy = 0;
    document.addEventListener('touchstart', e => { const t = e.touches[0]; sx = (t && t.clientX < 28 && !document.body.classList.contains('inleg') && !document.body.classList.contains('lockleg')) ? t.clientX : -1; sy = t ? t.clientY : 0 }, { passive: true });
    document.addEventListener('touchend', e => { if (sx < 0) return; const t = e.changedTouches[0]; if (t && t.clientX - sx > 90 && Math.abs(t.clientY - sy) < 60) go('_start'); sx = -1 }, { passive: true });
  }
  if (!window.ZS_START) { if (document.readyState === 'loading') addEventListener('DOMContentLoaded', header); else header(); return }

  /* ---------- ekran startowy ---------- */
  let view = 'home', zTr = null; try { zTr = sessionStorage.getItem('zs_tr'); sessionStorage.removeItem('zs_tr') } catch (e) {}
  if (zTr) view = 'trening';
  let zProf = 'home', zNowy = false; if (!zTr && window.zsProfil.powitanie()) view = 'witaj';
  const poWitaj = () => { try { ls.setItem('zs_witaj', '1') } catch (e) {} };
  let pNav = null, lNav = null, zOd = false, zPom = 'home'; const pomoc = z => { zPom = z; view = 'pomoc'; draw(); root.scrollTop = 0 }; const prof = z => { pNav = null; zProf = z; view = 'profil'; window.zsProfil.reset(); draw(); root.scrollTop = 0 };
  let msg = '', made = null, mine = null, busy = false, del = null;
  const root = document.createElement('div'); root.id = 'zs-start';
  const Z = () => window.ZS || {};
  function draw() {
    if (view === 'pomoc') { if (!root.querySelector('.pmc')) window.zsPomoc.draw(root, { back: () => { view = zPom; draw(); root.scrollTop = 0 } }); return }
    if (view === 'liga') { window.zsLiga.polacz(root, lNav = lNav || { odRazu: zOd, odswiez: () => { if (view === 'liga') draw() }, dalej: () => prof(zProf), gotowe: () => { view = 'home'; draw(); root.scrollTop = 0 } }); return }
    if (view === 'witaj') { window.zsProfil.witaj(root, { pomoc: () => pomoc('witaj'), inapp: inappHtml(), bind: inappBind, dalej: () => { poWitaj(); view = 'home'; draw(); root.scrollTop = 0 } }); return }
    if (view === 'profil') { window.zsProfil.draw(root, pNav = pNav || { nowy: zNowy, liga: l => l === 'zloty-strzal' ? go(l) : (view = 'liga', lNav = null, zOd = true, draw(), root.scrollTop = 0), back: () => { view = zProf; draw(); root.scrollTop = 0 } }); return }
    if (view === 'trening') { window.zsTrening.draw(root, { on: () => view === 'trening', prof: () => prof('trening'), home: () => { view = 'home'; draw() }, friends: () => go('_local') }); return }
    const z = Z(), u = z.user;
    let h = '<div class="zst-in zst-anim">';
    if (view === 'home') {
      h += '<div class="zst-brand">Złoty Strzał</div><h2>Graj w darta</h2>' + window.zsProfil.kafel() +
        tile('trening', IC.quick, 'Trening', 'Sam albo ze znajomymi. Nie liczy się do ligi.') +
        tile('remote', IC.remote, 'Mecz zdalny', 'Każdy przy swojej tarczy. Każdy wpisuje swoje rzuty, drugi widzi je na żywo.') +
        '<div class="zst-sec">Ligi</div>' +
        tile('zs', IC.zs, 'Złoty Strzał', 'Nasza liga: tabela, turnieje, karty zawodników.') + window.zsPomoc.link();
      if (u) h += '<p class="mut">Zalogowany: ' + esc(u.displayName || u.email) + ' · <a href="#" id="zstlo" style="color:#e2c26a">Wyloguj</a></p>';
    } else if (view === 'remote') {
      h += '<button class="zst-back" id="zstback">← Wróć</button><h2>Mecz zdalny</h2>';
      if (!window.ZS_FB) h += '<div class="zst-card">Mecz zdalny działa tylko z bazą w chmurze.</div>';
      else if (!z.login) h += '<div class="zst-card mut">Łączenie…</div>';
      else if ((!(u || z.gosc) || (z.gosc && window.zsNickEd)) && z.loginGosc) {
        let nk = ''; try { nk = localStorage.getItem('zs_nick') || '' } catch (e) {}
        h += '<div class="zst-card"><b>Graj bez logowania</b><form id="zstgo"><input id="zstnick" placeholder="Twój nick, np. Matty" maxlength="16" autocomplete="nickname" autocapitalize="words" required value="' + esc(nk) + '"><button class="zst-btn"' + (busy ? ' disabled' : '') + '>' + (busy ? 'Chwila…' : 'Dalej') + '</button></form><p class="mut">Grasz pod nickiem. Wyniki zostają tylko w tym meczu, nie na koncie.</p></div>' +
          '<div class="zst-card">Chcesz mieć wyniki na swoim koncie? Zaloguj się, wystarczy konto Google.' + (window.ZS_INAPP ? inappHtml() : '<button class="zst-btn sec" id="zstg">Zaloguj przez Google</button>') + '<details class="zst-mail"><summary class="mut">albo e-mailem</summary><form id="zstf"><input id="zste" type="email" autocomplete="username" placeholder="e-mail"><input id="zstp" type="password" autocomplete="current-password" placeholder="hasło"><button class="zst-btn sec">Zaloguj e-mailem</button></form></details></div>';
      }
      else if (!u && window.ZS_INAPP && !z.gosc) h += '<div class="zst-card">' + inappHtml() + '</div>';
      else if (!u && !z.gosc) {
        h += '<div class="zst-card">Zaloguj się, żeby grać na odległość. Wystarczy konto Google.' +
          '<button class="zst-btn" id="zstg">Zaloguj przez Google</button>' +
          '<form id="zstf"><input id="zste" type="email" autocomplete="username" placeholder="albo e-mail"><input id="zstp" type="password" autocomplete="current-password" placeholder="hasło"><button class="zst-btn sec">Zaloguj e-mailem</button></form></div>';
      } else {
        const gs = !u, ja = u || z.gosc, owner = true, mojNick = nick(); /* pokój otwiera każdy (reguły: pwa_app/gosc) */
        h += made ? '' : '<div class="zst-card"><button class="zst-btn" id="zstroom"' + (busy ? ' disabled' : '') + '>' + (busy ? 'Otwieram…' : 'Otwórz pokój') + '</button><p class="mut">Grasz jako <b>' + esc(mojNick) + '</b>. Dostaniesz kod, drugi gracz wpisuje go u siebie i gracie.</p></div>';
        h += '<div class="zst-sec">Dołącz do meczu</div><div class="zst-card"><form id="zstj"><input id="zstjc" placeholder="Kod meczu, np. K7PQ-3MXA" autocapitalize="characters" autocomplete="off" spellcheck="false" maxlength="400"><button class="zst-btn"' + (busy ? ' disabled' : '') + '>' + (busy ? 'Sprawdzam…' : 'Dołącz') + '</button></form><p class="mut">Kod dostajesz od organizatora. Możesz też wkleić cały link-zaproszenie.</p></div>' +
          '<div class="zst-sec">Twoje mecze</div>';
        if (mine === null) h += '<div class="zst-card mut">Wczytuję…</div>';
        else if (!mine.length) h += '<div class="zst-card mut">' + 'Nie masz jeszcze meczu. Otwórz pokój albo wpisz kod od kolegi.' + '</div>';
        else mine.forEach(m => { h += tile('open:' + m.id, IC.remote, m.name, (m.players || []).join(' vs ') || 'Mecz zdalny').replace('</span></button>', '</span><em class="zst-go' + (m.act ? ' on' : '') + '">' + (m.act ? 'Kontynuuj' : 'Zagraj') + '</em></button>'); if (m.own && del === m.id) h += '<div class="zst-card"><b>Usunąć ten mecz?</b><p class="mut">Zniknie u obu graczy razem z wynikami. Tego nie cofniesz.</p><div class="zst-row"><button class="zst-btn sec" data-delno="1">Zostaw</button><button class="zst-btn usun" data-delok="' + esc(m.id) + '">Usuń</button></div></div>'; else if (m.own) h += '<div class="zst-row zst-lnk zst-mini"><button class="zst-btn sec" data-lnk="' + esc(m.id) + '" data-nm="' + esc(m.name) + '">Link-zaproszenie</button><button class="zst-btn sec zst-del" data-del="' + esc(m.id) + '">Usuń</button></div>' });
        if (owner) {
          if (made || !gs) {
          if (made) {
            h += '<div class="zst-card"><b class="ok">Mecz założony ✓</b><p class="mut">Drugi gracz wpisuje kod u siebie albo otwiera link. Może grać bez logowania, pod swoim nickiem. Dopóki nie dołączy, nikt nie wpisuje rzutów za niego.</p>' +
              (made.code ? '<div class="zst-code">Kod meczu: <b>' + esc(made.code) + '</b></div><p class="mut">Gracz wpisuje go w apce: Mecz zdalny → Dołącz do meczu. Albo wyślij link:</p>' : '') + '<div class="zst-link" id="zstlink">' + esc(made.link) + '</div><div class="zst-row"><button class="zst-btn" id="zstshare">Wyślij link</button><button class="zst-btn sec" id="zstcopy">Kopiuj</button></div>' +
              '<button class="zst-btn sec" id="zstopen">Otwórz ten mecz</button></div>';
          } else {
            h += '<div class="zst-sec">Nowy mecz zdalny</div><div class="zst-card"><form id="zstnew">' +
              '<input id="zstn" placeholder="Nazwa, np. Paweł vs Toczek" maxlength="40" required value="' + esc(nform.n) + '">' +
              '<input id="zstp1" placeholder="Gracz 1" maxlength="20" required value="' + esc(nform.p1) + '"><input id="zstp2" placeholder="Gracz 2" maxlength="20" required value="' + esc(nform.p2) + '">' +
              '<div class="zst-q" role="radiogroup" aria-label="Grasz w tym meczu?"><b>Grasz w tym meczu?</b><div class="zst-opts"><button type="button" class="zst-opt" data-me="1" role="radio" aria-checked="' + (nform.me === '1') + '"><i></i><span>Tak<small>jestem Graczem 1</small></span></button><button type="button" class="zst-opt" data-me="0" role="radio" aria-checked="' + (nform.me === '0') + '"><i></i><span>Nie<small>tylko zakładam mecz</small></span></button></div></div>' +
              '<p class="mut">Format (301/501, single/double out, liczbę legów) wybieracie przy starcie gry, jak w Złotym Strzale.</p>' +
              '<button class="zst-btn"' + (busy ? ' disabled' : '') + '>' + (busy ? 'Zakładam…' : 'Załóż mecz i daj link') + '</button></form></div>';
          }
          }
        }
        h += gs ? '<p class="mut">Grasz jako gość: ' + esc(mojNick) + ' · <a href="#" id="zstgout" style="color:#e2c26a">Zmień nick</a> · <a href="#" id="zstg" style="color:#e2c26a">Zaloguj przez Google</a></p>' : '<p class="mut">Zalogowany: ' + esc(u.displayName || u.email) + ' · <a href="#" id="zstlo" style="color:#e2c26a">Wyloguj</a></p>';
      }
    }
    if (msg) h += '<p class="bad">' + esc(msg) + '</p>';
    root.innerHTML = h + '</div>';
    bind();
  }
  const inappLink = () => { let k = null; const lid = window.ZS_LEAGUE; try { k = lid && localStorage.getItem('zs_kod_' + lid) } catch (e) {} return location.origin + location.pathname + (lid ? '?liga=' + lid + (k ? '&kod=' + k : '') : '') };
  const inappHtml = () => 'Logowanie Google nie działa w przeglądarce Messengera/Instagrama. Stuknij <b>⋯</b> w rogu i wybierz <b>Otwórz w Safari</b> (albo w przeglądarce). Możesz też skopiować link i wkleić go w Safari.<button class="zst-btn sec" data-inapp="1">Kopiuj link</button>';
  const inappBind = el => el.querySelectorAll('[data-inapp]').forEach(b => b.onclick = () => { const l = inappLink(); (navigator.clipboard ? navigator.clipboard.writeText(l) : Promise.reject()).then(() => { b.textContent = 'Skopiowane ✓' }, () => { prompt('Skopiuj link:', l) }) });
  const tile = (k, ic, t, s) => '<button class="zst-tile' + (k === 'zs' ? ' zl' : '') + '" data-k="' + esc(k) + '"><span class="zst-ic"><svg viewBox="0 0 24 24" aria-hidden="true">' + ic + '</svg></span><span><b>' + esc(t) + '</b><small>' + esc(s) + '</small></span></button>';
  function bind() {
    const $ = s => root.querySelector(s), z = Z();
    root.querySelectorAll('.zst-tile').forEach(b => b.onclick = () => {
      const k = b.dataset.k;
      if (k === 'trening') { view = 'trening'; msg = ''; window.zsTrening.reset(); draw(); root.scrollTop = 0 }
      else if (k === 'zs') go('zloty-strzal');
      else if (k === 'remote') { view = 'remote'; msg = ''; draw(); loadMine() }
      else if (k.startsWith('open:')) go(k.slice(5));
    });
    root.querySelectorAll('[data-prof]').forEach(b => b.onclick = () => prof('home'));
    root.querySelectorAll('[data-pom]').forEach(b => b.onclick = () => pomoc('home'));
    inappBind(root);
    const bk = $('#zstback'); if (bk) bk.onclick = () => { view = 'home'; msg = ''; made = null; draw() };
    const lo = $('#zstlo'); if (lo) lo.onclick = e => { e.preventDefault(); window.zsKonto.wyloguj() };
    const gf = $('#zstgo'); if (gf) gf.onsubmit = e => { e.preventDefault(); const n = $('#zstnick').value.replace(/\s+/g, ' ').trim().slice(0, 16); if (n.length < 2) { msg = 'Nick musi mieć co najmniej 2 znaki.'; draw(); return } busy = true; msg = ''; draw(); if (z.gosc) { try { localStorage.setItem('zs_nick', n) } catch (e) {} window.zsNickEd = false; busy = false; draw(); return } z.loginGosc(n).then(() => { busy = false }, e => { busy = false; msg = e && e.code === 'auth/admin-restricted-operation' ? 'Gra bez logowania nie jest jeszcze włączona w bazie.' : 'Nie udało się wejść: ' + (e.code || e.message); draw() }) };
    const go2 = $('#zstgout'); if (go2) go2.onclick = e => { e.preventDefault(); window.zsNickEd = true; draw() };
    const rm = $('#zstroom'); if (rm) rm.onclick = () => { const n = nick(); create('Pokój ' + n, [n, 'Gracz 2'], true, true).then(() => { if (made) go(made.lid) }) };
    const g = $('#zstg'); if (g) g.onclick = e => (e && e.preventDefault && e.preventDefault(), z.login()).catch(e => { msg = 'Nie udało się zalogować: ' + (e.code || e.message); draw() });
    const f = $('#zstf'); if (f) f.onsubmit = e => { e.preventDefault(); z.loginEmail($('#zste').value.trim(), $('#zstp').value).catch(e => { msg = 'Nie udało się zalogować: ' + (e.code || e.message); draw() }) };
    const jf = $('#zstj'); if (jf) jf.onsubmit = e => { e.preventDefault(); join($('#zstjc').value) };
    [['zstn', 'n'], ['zstp1', 'p1'], ['zstp2', 'p2']].forEach(([i, k]) => { const e = $('#' + i); if (e) e.oninput = () => { nform[k] = e.value } });
    root.querySelectorAll('.zst-opt').forEach(o => o.onclick = () => { nform.me = o.dataset.me; root.querySelectorAll('.zst-opt').forEach(x => x.setAttribute('aria-checked', String(x === o))); const q = root.querySelector('.zst-q'); if (q) q.classList.remove('bad') });
    const nf = $('#zstnew'); if (nf) nf.onsubmit = e => { e.preventDefault(); { const r = root.querySelector('.zst-opt[aria-checked=true]'); if (!r) { const q = root.querySelector('.zst-q'); if (q) { q.classList.add('bad'); q.scrollIntoView({ block: 'center', behavior: 'smooth' }) } if (window.zsMsg) window.zsMsg('Zaznacz, czy grasz w tym meczu.'); return } create($('#zstn').value.trim(), [$('#zstp1').value.trim(), $('#zstp2').value.trim()], r.dataset.me === '1') } };
    const sh = $('#zstshare'); if (sh) sh.onclick = () => { if (navigator.share) navigator.share({ title: made.name, text: 'Zagrajmy w darta na odległość: ' + made.name + (made.code ? '. Kod meczu: ' + made.code + ' (apka → Mecz zdalny → Dołącz do meczu)' : ''), url: made.link }).catch(() => {}); else copy() };
    const cp = $('#zstcopy'); if (cp) cp.onclick = copy;
    root.querySelectorAll('[data-lnk]').forEach(b => b.onclick = async () => {
      const { F, fs } = z.raw, lid = b.dataset.lnk;
      try { const d = await F.getDoc(F.doc(fs, 'leagues', lid, 'secret', 'invite')); made = { lid, name: b.dataset.nm, code: shortCode(lid, d.data().code), link: location.origin + location.pathname + '?liga=' + lid + '&kod=' + d.data().code }; draw(); scrollTo({ top: document.body.scrollHeight }) }
      catch (e) { msg = 'Nie udało się pobrać linku: ' + (e.code || e.message); draw() }
    });
    root.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { del = b.dataset.del; draw() });
    root.querySelectorAll('[data-delno]').forEach(b => b.onclick = () => { del = null; draw() });
    root.querySelectorAll('[data-delok]').forEach(b => b.onclick = async () => {
      const { F, fs } = z.raw, lid = b.dataset.delok; b.disabled = true; b.textContent = 'Usuwam…';
      try {
        try { await F.deleteDoc(F.doc(fs, 'leagues', lid, 'secret', 'invite')) } catch (e) {}
        for (const c of ['players', 'tournaments', 'legs', 'adjust', 'joins']) {
          const q = await F.getDocs(F.collection(fs, 'leagues', lid, c));
          for (const d of q.docs) await F.deleteDoc(d.ref);
        }
        await F.deleteDoc(F.doc(fs, 'leagues', lid));
        mine = (mine || []).filter(m => m.id !== lid); if (made && made.lid === lid) made = null; del = null; draw();
      } catch (e) { msg = 'Nie udało się usunąć: ' + (e.code || e.message); draw() }
    });
    const op = $('#zstopen'); if (op) op.onclick = () => go(made.lid);
  }
  function copy() { const b = root.querySelector('#zstcopy'); navigator.clipboard.writeText(made.link).then(() => { if (b) b.textContent = 'Skopiowane ✓' }, () => { if (b) b.textContent = 'Zaznacz link ręcznie' }) }
  /* lista meczów: wszystko naraz i z limitem czasu, żeby „Wczytuję…” nigdy nie wisiało */
  let mineBusy = false, nform = { n: '', p1: '', p2: '', me: '' };
  const tmo = (p, ms) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('timeout')), ms))]);
  async function loadMine() {
    const z = Z(), ja = z.user || z.gosc; if (!ja || !z.raw || mineBusy) return;
    mineBusy = true;
    const { F, fs } = z.raw, uid = ja.uid, ids = new Set();
    try {
      await Promise.all([
        tmo(F.getDoc(F.doc(fs, 'users', uid)), 8000).then(u => { if (u.exists()) (u.data().leagues || []).forEach(x => ids.add(x)) }, () => {}),
        uid === window.ZS_OWNER ? tmo(F.getDocs(F.query(F.collection(fs, 'leagues'), F.where('remote', '==', true))), 8000).then(q => q.forEach(d => ids.add(d.id)), () => {}) : null
      ]);
      const out = (await Promise.all([...ids].map(async id => {
        try {
          const d = await tmo(F.getDoc(F.doc(fs, 'leagues', id)), 8000); if (!d.exists()) return null;
          const x = d.data(); if (!x.remote) return null;
          let act = false; try { act = !(await tmo(F.getDocs(F.query(F.collection(fs, 'leagues', id, 'tournaments'), F.where('status', '==', 'active'))), 6000)).empty } catch (e) {}
          return { id, name: x.name || id, players: x.players || [], at: x.createdAt || 0, act, own: x.owner === uid || uid === window.ZS_OWNER };
        } catch (e) { return null }
      }))).filter(Boolean);
      mine = out.sort((a, b) => b.at - a.at);
    } catch (e) { mine = mine || [] }
    mineBusy = false; draw();
  }
  async function join(txt) {
    const z = Z(); if (busy || !z.raw || !(z.user || z.gosc)) return;
    let lid = '', code = '';
    try { const q = new URL(String(txt).trim().match(/https?:\/\/\S+/)[0]).searchParams; lid = q.get('liga') || ''; code = q.get('kod') || '' } catch (e) {}
    if (!lid) { const c = String(txt).toLowerCase().replace(/[^a-z0-9]/g, ''); if (c.length === 8) { lid = 'z-' + c.slice(0, 4); code = c.slice(4) } }
    if (!lid || !code) { msg = 'Kod ma 8 znaków, np. K7PQ-3MXA.'; draw(); return }
    busy = true; msg = ''; draw();
    const { F, fs } = z.raw, u = z.user || z.gosc;
    try {
      const L = await F.getDoc(F.doc(fs, 'leagues', lid));
      if (!L.exists() || !L.data().remote) { msg = 'Nie ma meczu z takim kodem. Sprawdź kod u organizatora.'; busy = false; draw(); return }
      let j = null; try { j = await F.getDoc(F.doc(fs, 'leagues', lid, 'joins', u.uid)) } catch (e) {}
      if (!(j && j.exists()) && (L.data().admins || []).indexOf(u.uid) < 0) await F.setDoc(F.doc(fs, 'leagues', lid, 'joins', u.uid), { code, name: u.displayName || u.email || nick(), at: Date.now() });
      await F.setDoc(F.doc(fs, 'users', u.uid), { leagues: F.arrayUnion(lid) }, { merge: true });
      /* pokój: wolne miejsce od razu pod moim nickiem */
      try { const ps = await F.getDocs(F.collection(fs, 'leagues', lid, 'players')); if (!ps.docs.some(d => d.data().uid === u.uid)) { const w = ps.docs.find(d => d.data().wolne && !d.data().uid); if (w) await F.updateDoc(w.ref, { uid: u.uid, name: nick(), wolne: false }) } } catch (e) {}
      busy = false; go(lid); return;
    } catch (e) { msg = e && e.code === 'permission-denied' ? 'Zły kod. Sprawdź go u organizatora.' : 'Nie udało się dołączyć: ' + (e.code || e.message) }
    busy = false; draw();
  }
  /* nick: gość = wpisany, konto = ksywa z profilu albo imię z Google */
  function nick() { const z = Z(); let n = ''; try { n = z.user ? ((JSON.parse(localStorage.getItem('zs_profil') || '{}').name) || String(z.user.displayName || '').split(' ')[0]) : localStorage.getItem('zs_nick') } catch (e) {} return String(n || 'Gracz').slice(0, 16) }
  async function create(name, pl, meFirst, open) {
    const z = Z(); if (busy || !z.raw || !(z.user || z.gosc)) return;
    if (!name || pl.some(p => !p) || pl[0].toLowerCase() === pl[1].toLowerCase()) { msg = 'Podaj nazwę i dwóch różnych graczy.'; draw(); return }
    busy = true; msg = ''; draw();
    try {
      const { F, fs } = z.raw, uid = (z.user || z.gosc).uid, code = rnd(4); let lid = 'z-' + rnd(4); for (let i = 0; i < 5 && (await F.getDoc(F.doc(fs, 'leagues', lid))).exists(); i++) lid = 'z-' + rnd(4);
      await F.setDoc(F.doc(fs, 'leagues', lid), Object.assign({ name, owner: uid, admins: [uid], remote: true, players: pl, createdAt: Date.now() }, open ? { open: true } : {}));
      await F.setDoc(F.doc(fs, 'leagues', lid, 'secret', 'invite'), { code });
      const b = F.writeBatch(fs);
      pl.forEach((p, i) => b.set(F.doc(fs, 'leagues', lid, 'players', slug(p) + '-' + rnd(3)), Object.assign({ name: p, order: i + 1, league: true }, meFirst && i === 0 ? { uid } : {}, open && i > 0 ? { wolne: true } : {})));
      await b.commit();
      try { await F.setDoc(F.doc(fs, 'users', uid), { leagues: F.arrayUnion(lid) }, { merge: true }) } catch (e) {}
      nform = { n: '', p1: '', p2: '', me: '' };
      made = { lid, name, code: shortCode(lid, code), link: location.origin + location.pathname + '?liga=' + lid + '&kod=' + code };
      (mine = mine || []).unshift({ id: lid, name, players: pl, own: true });
    } catch (e) { msg = 'Nie udało się założyć meczu: ' + (e.code || e.message) }
    busy = false; draw();
  }
  document.addEventListener('zs-konto', () => { if (view !== 'witaj') return; poWitaj(); if (window.zsProfil.get()) { view = 'home'; draw() } else { zNowy = true; if (window.zsLiga.mozna()) { view = 'liga'; lNav = null; draw() } else prof('home') } root.scrollTop = 0 });
  document.addEventListener('zs-profil', () => { if (view === 'profil') { if (!window.zsProfil.czysty() || document.activeElement.id === 'prn') return; window.zsProfil.reset() } if (view !== 'remote' && view !== 'liga') draw() });
  document.addEventListener('zs-auth', () => { if (view === 'remote') { if ((Z().user || Z().gosc) && mine === null) loadMine(); if (!(Z().user || Z().gosc)) mine = null } draw() });
  const mount = () => { const bg = document.createElement('div'); bg.id = 'zst-tlo'; document.body.append(bg, root); document.body.style.overflow = 'hidden'; draw() };
  if (document.body) mount(); else addEventListener('DOMContentLoaded', mount);
})();
