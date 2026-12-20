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
  if (!L) { try { ls.setItem('zs_league', '_start') } catch (e) {} } /* nowy użytkownik: od teraz bez automatycznego przejścia do ligi */
  if (L === '_start') L = null; /* użytkownik wrócił na ekran startowy */
  window.ZS_START = !L;
  window.ZS_LEAGUE = L || null;
  window.ZS_LOCAL = L === '_local';
  if (/\/app-test\//.test(location.pathname)) window.ZS_SND = '../app/snd/'; /* wersja testowa: nagrania komentatora z produkcji */
  window.ZS_OWNER = 'J1oa6ALJiSSvLtTSQxBtpASYSZ63';
  try { if (location.hostname === 'localhost' && ls.getItem('zs_emu')) window.ZS_EMU = true } catch (e) {}
})();
