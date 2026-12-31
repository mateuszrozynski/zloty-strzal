/* Zasady 2027: raz po zalogowaniu, dla gracza ligi. „Akceptuję” albo „Nie akceptuję” z uwagą; odpowiedź: leagues/zloty-strzal/zgody/{uid} {gracz, ok, uwagi, wersja, at}, czyta ją tylko administrator.
   Nowa treść, o którą trzeba zapytać jeszcze raz = zmienić WERSJA. Tekst jest też w apce pod Tabelą („Zasady 2027”). */
(function () {
  const WERSJA = '2027-1', ls = window.localStorage, Z = () => window.ZS || {}, KEY = u => 'zs_zas_' + WERSJA + '_' + u, CZEKA = 'zs_zasczeka_';
  const P = [
    ['Zaczynamy od zera', 'Sezon 2026 jest zamknięty, mistrzem został Orzech. W 2027 wszyscy startują z zerem punktów.'],
    ['Liga', 'Planujemy 24 turnieje ligowe, średnio 2 w miesiącu, w terminach znanych wcześniej. Turniej liczy się do ligi, gdy gra co najmniej 6 osób z naszej ósemki. Grają tylko zawodnicy ligi, bez gości.'],
    ['Punkty', 'Za miejsce w turnieju: 10, 8, 6, 5, 4, 3, 2, 1. O miejscu decyduje suma punktów z legów, potem liczba wygranych legów, a potem miejsce w ostatnim legu.'],
    ['Liczy się 18 najlepszych', 'Każdemu liczy się 18 najlepszych turniejów. Przy 24 turniejach 6 można opuścić bez straty. Za nieobecność jest 0 punktów, bez kar.'],
    ['Gdyby 18 było za dużo', 'Jeśli nie wszyscy dadzą radę grać tak często, zmniejszymy tę liczbę do 15 albo 12, każdemu tak samo.'],
    ['Remis w tabeli', 'Wyżej jest ten, kto wygrał więcej turniejów ligowych, potem kto miał więcej drugich i trzecich miejsc.'],
    ['Puchary 2027', 'Turniej w 4 lub 5 osób z ligi to puchar. Każdy puchar ma swoją tabelę i swojego zwycięzcę. Punkty z pucharów zliczamy też łącznie, ale tylko do podglądu: na ligę nie mają wpływu.'],
    ['Towarzysko', 'Granie w 2 lub 3 osoby jest towarzyskie: wpisujemy je w Treningu, w „Ze znajomymi”. Nie liczy się do ligi, pucharów, OVR ani rekordów.'],
    ['OVR', 'Główny OVR liczy się tylko z turniejów ligowych. Puchary mają własny, tylko do podglądu.']
  ];
  const html = () => `<ol class="zas">${P.map(([t, x]) => `<li><b>${t}</b><p>${x}</p></li>`).join('')}</ol>`;
  const gracz = () => { const u = Z().user; if (!u) return null; if (u.uid === window.ZS_OWNER) return 'mati'; const p = window.zsProfil && window.zsProfil.get(); return p && p.gracz || null };
  const ref = u => Z().raw.F.doc(Z().raw.fs, 'leagues', 'zloty-strzal', 'zgody', u);
  const limit = p => Promise.race([p, new Promise((x, no) => setTimeout(() => no(Error('czas')), 12000))]);
  async function wyslij(u, o) { try { await limit(Z().raw.F.setDoc(ref(u), o)); ls.removeItem(CZEKA + u); return true } catch (e) { console.info('zasady', e.code || e.message); return false } }
  /* spokojny moment: ekran startowy z kaflami albo liga poza legiem i bez otwartego okienka */
  const moment = () => { const s = document.getElementById('zs-start'); if (document.getElementById('ovl') || document.getElementById('zsz') || document.body.classList.contains('lockleg')) return false;
    return window.ZS_START ? !!(s && s.querySelector('.zst-tile')) : window.ZS_LEAGUE === 'zloty-strzal' && !(window.zsApp && window.zsApp.cur) };
  function okno(u, g) {
    const d = document.createElement('div'); d.id = 'zsz'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'zszh'); const byl = document.activeElement, over = document.body.style.overflow; document.body.style.overflow = 'hidden';
    const zapisz = async (ok, uwagi) => {
      const o = { gracz: g, ok, uwagi, wersja: WERSJA, at: Date.now() };
      try { ls.setItem(CZEKA + u, JSON.stringify(o)); ls.setItem(KEY(u), '1') } catch (e) {}
      d.querySelectorAll('button').forEach(b => b.disabled = true); wyslij(u, o); /* bez sieci albo przed regułami: czeka w telefonie i pójdzie przy następnym wejściu */
      d.querySelector('.zsi').innerHTML = `<h2 id="zszh" tabindex="-1">${ok ? 'Dzięki, zapisane' : 'Dzięki, uwaga zapisana'}</h2><p class="zsl">${ok ? 'Zasady znajdziesz zawsze pod Tabelą.' : 'Administrator ją przeczyta. Zasady znajdziesz zawsze pod Tabelą.'}</p><div class="zsb"><button class="zg">Zamknij</button></div>`;
      const b = d.querySelector('.zg'); b.onclick = () => { d.remove(); document.body.style.overflow = over; if (byl && byl.isConnected) byl.focus({ preventScroll: true }) }; b.focus({ preventScroll: true });
    };
    let tekst = '';
    const czytaj = () => { d.innerHTML = `<div class="zsi"><h2 id="zszh" tabindex="-1">Zasady ligi 2027</h2>${html()}<div class="zsb"><button class="zg">Przeczytałem i akceptuję</button><button class="zn">Nie akceptuję</button></div></div>`; d.scrollTop = 0;
      d.querySelector('.zg').onclick = () => zapisz(true, ''); d.querySelector('.zn').onclick = uwaga; d.querySelector('h2').focus({ preventScroll: true }) };
    const uwaga = () => { d.innerHTML = '<div class="zsi"><h2 id="zszh">Co Ci nie pasuje?</h2><p class="zsl">Uwagę zobaczy tylko administrator ligi.</p><textarea rows="5" maxlength="1000" aria-labelledby="zszh" placeholder="Np. 18 turniejów to dla mnie za dużo"></textarea><div class="zsb"><button class="zg" disabled>Wyślij</button><button class="zn">Wróć do zasad</button></div></div>'; d.scrollTop = 0;
      const t = d.querySelector('textarea'), b = d.querySelector('.zg'); t.value = tekst; b.disabled = !tekst.trim(); t.oninput = () => { tekst = t.value; b.disabled = !t.value.trim() }; b.onclick = () => zapisz(false, t.value.trim()); d.querySelector('.zn').onclick = czytaj; t.focus() };
    d.onkeydown = e => { if (e.key !== 'Tab') return; const f = [...d.querySelectorAll('button:not(:disabled),textarea')], i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus() } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus() } };
    document.body.appendChild(d); czytaj();
  }
  let trwa = false, tm = 0;
  async function sprawdz() {
    const u = Z().user, g = gracz(); if (trwa || !u || !g || !Z().raw || window.ZS_REMOTE || window.ZS_LOCAL) return; trwa = true;
    try {
      const cz = ls.getItem(CZEKA + u.uid); if (cz) await wyslij(u.uid, JSON.parse(cz));
      if (ls.getItem(KEY(u.uid))) return;
      try { const s = await limit(Z().raw.F.getDocFromServer(ref(u.uid))); if (s.exists() && s.data().wersja === WERSJA) { ls.setItem(KEY(u.uid), '1'); return } }
      catch (e) { if (e.code !== 'permission-denied') return } /* bez sieci: zapytamy następnym razem */
      for (let i = 0; i < 600; i++) { if ((Z().user || {}).uid !== u.uid || ls.getItem(KEY(u.uid))) return; /* odpowiedź mogła paść, gdy to sprawdzenie czekało */ if (moment()) { okno(u.uid, g); return } await new Promise(r => setTimeout(r, 1000)) }
    } finally { trwa = false }
  }
  const start = () => { clearTimeout(tm); tm = setTimeout(sprawdz, 900) };
  document.addEventListener('zs-auth', start); document.addEventListener('zs-profil', start); start();
  window.zsZasady = { html, WERSJA, okno };
})();
