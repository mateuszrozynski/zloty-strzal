/* Konfiguracja Firebase (jawna z założenia; dostęp chronią reguły bazy). */
window.ZS_FB = {
  apiKey: "AIzaSyCxSVEmYY8WNmKchEo3WReWv6-7qXH_pgs",
  authDomain: "zloty-strzal.firebaseapp.com",
  projectId: "zloty-strzal",
  storageBucket: "zloty-strzal.firebasestorage.app",
  messagingSenderId: "227555506629",
  appId: "1:227555506629:web:2eb4704683d00ee6bab3ac"
};
/* Wybrana liga: z linku (?liga=...&kod=...) albo zapamiętana na tym telefonie.
   Brak ligi = ekran startowy. '_local' = szybki mecz tylko na tym urządzeniu. */
(function () {
  var L = null, q = new URLSearchParams(location.search), ls = window.localStorage;
  /* przeglądarka w aplikacji (Messenger, Instagram, Facebook…): logowanie Google tam nie działa */
  window.ZS_INAPP = /FBAN|FBAV|FB_IAB|FBIOS|Messenger|Instagram|Line\/|MicroMessenger|Snapchat|TikTok|musical_ly|GSA\//i.test(navigator.userAgent || '');
  try { L = ls.getItem('zs_league') } catch (e) {}
  var ql = q.get('liga');
  if (ql && /^[a-z0-9_-]{1,40}$/.test(ql)) {
    L = ql;
    try { ls.setItem('zs_league', ql); if (q.get('kod')) ls.setItem('zs_kod_' + ql, q.get('kod')) } catch (e) {}
    if (!window.ZS_INAPP) { try { history.replaceState(null, '', location.pathname) } catch (e) {} } /* w aplikacji zostawiamy link z kodem do „Otwórz w Safari” */
  }
  if (!L) { /* kto już używał apki Złotego Strzału, zostaje w niej jak dotąd */
    var old = false; try { old = ['zs_admin', 'zs_live', 'zs_testdb'].some(function (k) { return ls.getItem(k) !== null }) } catch (e) {}
    if (old) { L = 'zloty-strzal'; try { ls.setItem('zs_league', L) } catch (e) {} }
  }
  /* Mati 23.12: przy każdym odpaleniu apki najpierw ekran startowy (niezalogowany raz widzi na nim powitanie). Odświeżenie i przejścia między kaflami zostają w miejscu (zs_byl w sessionStorage).
     Bez zmian: link z zaproszeniem, trwający leg, niedokończony mecz ze znajomymi, mecz zdalny używany w ostatnich 30 minutach i prowadzący w lidze. */
  if (window.ZS_FB) {
    try {
      var ss = window.sessionStorage, swieze = !ss.getItem('zs_byl'); ss.setItem('zs_byl', '1');
      var konto = ['zs_witaj', 'zs_konto', 'zs_konto_nie'].some(function (k) { return ls.getItem(k) !== null });
      var trwa = !!ls.getItem('zs_live') || (L === 'zloty-strzal' ? ls.getItem('zs_admin') === '1'
        : L === '_local' ? /"status":"active"/.test(ls.getItem('zs_localdb') || '')
        : Date.now() - (+ls.getItem('zs_ost') || 0) < 18e5);
      if (L && L !== '_start' && !ql && !trwa && (swieze || (L === 'zloty-strzal' && !konto))) { L = '_start'; ls.setItem('zs_league', L) }
      var ost = function () { try { ls.setItem('zs_ost', String(Date.now())) } catch (e) {} };
      if (L && L !== '_start') { addEventListener('pagehide', ost); document.addEventListener('visibilitychange', ost); ost() }
    } catch (e) {}
  }
  if (!L) { try { ls.setItem('zs_league', '_start') } catch (e) {} } /* nowy użytkownik: od teraz bez automatycznego przejścia do ligi */
  if (L === '_start') L = null; /* użytkownik wrócił na ekran startowy */
  window.ZS_START = !L;
  window.ZS_LEAGUE = L || null;
  window.ZS_LOCAL = L === '_local';
  if (/\/app-test\//.test(location.pathname)) window.ZS_SND = '../app/snd/'; /* wersja testowa: nagrania komentatora z produkcji */
  window.ZS_OWNER = 'J1oa6ALJiSSvLtTSQxBtpASYSZ63';
  try { if (location.hostname === 'localhost' && ls.getItem('zs_emu')) window.ZS_EMU = true } catch (e) {}
})();
/* przejścia start ↔ liga ↔ mecz to przeładowanie strony (każda liga ma własną bazę), więc maskujemy je:
   od pierwszej klatki leży to samo tło co w apce, a treść wyłania się, gdy strona jest gotowa;
   przed wyjściem (zsLeave) tło zakrywa stary ekran, więc nie widać czarnego mignięcia. */
(function () {
  try {
    document.documentElement.style.background = '#0e152c linear-gradient(172deg,#161d36 0%,#0e152c 38%,#1a2142 62%,#2c2a38 82%,#3a302c 100%) fixed';
    var css = 'position:fixed;left:0;top:0;width:100vw;height:100lvh;z-index:2147483000;pointer-events:none;background:url(img/tlo2.webp) center/100% 100%,linear-gradient(172deg,#161d36 0%,#0e152c 38%,#1a2142 62%,#2c2a38 82%,#3a302c 100%);transition:opacity .26s ease';
    var c = document.createElement('div'); c.id = 'zs-cur'; c.setAttribute('aria-hidden', 'true'); c.style.cssText = css;
    document.documentElement.appendChild(c);
    var done = false;
    var off = function () { if (done) return; done = true; requestAnimationFrame(function () { requestAnimationFrame(function () { c.style.opacity = '0'; setTimeout(function () { c.remove() }, 320) }) }) };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', off); else off();
    setTimeout(off, 2500);
    window.zsLeave = function (f) {
      var d = document.createElement('div'); d.style.cssText = css + ';opacity:0;transition:opacity .14s ease';
      document.documentElement.appendChild(d); d.getBoundingClientRect(); d.style.opacity = '1';
      setTimeout(f, 150);
    };
  } catch (e) { window.zsLeave = function (f) { f() } }
})();
