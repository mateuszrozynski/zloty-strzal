/* Warstwa bazy dla apki: to samo API co baza artefaktu (collection().onSnapshot, doc().set/delete).
   Firestore nie przyjmuje tablic w tablicach, więc kodujemy je jako {__arr:[...]}. */
/* Firebase JS SDK 13.5.1, zbudowany lokalnie (narzedzia/firebase_entry.js + esbuild), bez zależności od CDN. */
const cfg = window.ZS_FB, LID = window.ZS_LEAGUE, LOCAL = !!window.ZS_LOCAL;
const enc = v => Array.isArray(v) ? v.map(x => Array.isArray(x) ? { __arr: enc(x) } : enc(x))
  : (v && typeof v === 'object') ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, enc(x)])) : v;
const dec = v => Array.isArray(v) ? v.map(dec)
  : (v && typeof v === 'object') ? (Object.keys(v).length === 1 && Array.isArray(v.__arr) ? dec(v.__arr) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, dec(x)]))) : v;
const setAdmin = on => {
  try { localStorage.setItem('zs_admin', on ? '1' : '0') } catch (e) {}
  const cl = document.documentElement.classList;
  if (!cl.contains('zs-admin') && !cl.contains('zs-ro')) return; /* strona bez trybów (admin.html) */
  if (cl.contains('zs-admin') !== !!on) location.reload();
};
window.ZS = { mode: LOCAL ? 'local' : cfg ? 'firebase' : 'test', lid: LID, login: null, logout: null, user: null };

async function localDb() {
  /* tryb testowy: kopia danych z data.json; szybki mecz: pusta baza; zapisy w localStorage tego urządzenia */
  const KEY = LOCAL ? 'zs_localdb' : 'zs_testdb';
  let st = null;
  try { st = JSON.parse(localStorage.getItem(KEY) || 'null') } catch (e) {}
  if (!st && !LOCAL) { try { st = await (await fetch('data.json', { cache: 'no-store' })).json() } catch (e) { st = {} } }
  st = st || {};
  ['tournaments', 'players', 'legs', 'adjust'].forEach(c => st[c] = st[c] || {});
  if (LOCAL) { /* jedna lista zawodników: dawni „goście” też (nic nie jest usuwane) */
    Object.values(st.players).forEach(p => { p.league = true });
    try { navigator.storage && navigator.storage.persist && navigator.storage.persist().catch(() => {}) } catch (e) {}
  }
  const subs = {};
  const snap = c => ({ docs: Object.entries(st[c]).map(([id, d]) => ({ id, data: () => JSON.parse(JSON.stringify(d)) })) });
  const persist = c => { try { localStorage.setItem(KEY, JSON.stringify(st)) } catch (e) { if (LOCAL && window.zsMsg) window.zsMsg('Brak miejsca w pamięci telefonu, ostatni wynik się nie zapisał.') } (subs[c] || []).forEach(f => f(snap(c))) };
  const split = p => { const i = p.indexOf('/'); return [p.slice(0, i), p.slice(i + 1)] };
  return {
    collection: c => ({ onSnapshot: f => { (subs[c] = subs[c] || []).push(f); setTimeout(() => f(snap(c)), 0); return () => {} } }),
    doc: p => {
      const [c, id] = split(p);
      return {
        set: async o => { st[c] = st[c] || {}; st[c][id] = JSON.parse(JSON.stringify(o)); persist(c) },
        update: async o => { st[c][id] = { ...(st[c][id] || {}), ...JSON.parse(JSON.stringify(o)) }; persist(c) },
        delete: async () => { if (st[c]) delete st[c][id]; persist(c) }
      };
    }
  };
}

async function fireDb() {
  const M = await import('./firebase.bundle.js?v=16');
  const F = M, A = M, { initializeApp } = M;
  const app = initializeApp(cfg);
  let fs;
  try { fs = F.initializeFirestore(app, { ignoreUndefinedProperties: true, localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) }) }
  catch (e) { fs = F.getFirestore(app) }
  const auth = A.getAuth(app);
  if (window.ZS_EMU) { try { F.connectFirestoreEmulator(fs, '127.0.0.1', 8089); A.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }) } catch (e) { console.warn(e) } }
  const prov = new A.GoogleAuthProvider();
  ZS.login = async () => { try { await A.signInWithPopup(auth, prov) } catch (e) { if (e && e.code === 'auth/popup-blocked') await A.signInWithRedirect(auth, prov); else throw e } };
  ZS.loginEmail = (e, pw) => A.signInWithEmailAndPassword(auth, e, pw);
  /* gość: sam nick, konto anonimowe (mecz zdalny bez logowania) */
  ZS.loginGosc = nick => { try { localStorage.setItem('zs_nick', nick) } catch (e) {} return A.signInAnonymously(auth) };
  const zLogin = ZS.login; ZS.login = async () => { const cu = auth.currentUser;
    if (cu && cu.isAnonymous) { try { await A.linkWithPopup(cu, prov); await cu.reload().catch(() => {}); onU(auth.currentUser); return } catch (e) {
      if (e && e.code === 'auth/popup-blocked') { await A.linkWithRedirect(cu, prov); return }
      if (!(e && /credential-already-in-use|email-already-in-use|provider-already-linked/.test(e.code || ''))) throw e } }
    return zLogin() };
  ZS.logout = () => A.signOut(auth).then(() => setAdmin(false));
  const check = async () => {
    const u = ZS.user || ZS.gosc;
    if (!u) { ZS.isAdmin = false; document.dispatchEvent(new CustomEvent('zs-auth')); setAdmin(false); return }
    if (!LID) { ZS.isAdmin = false; document.dispatchEvent(new CustomEvent('zs-auth')); return }
    let ok;
    const isMem = async get => {
      const d = await get(F.doc(fs, 'leagues', LID)); const x = d.exists() ? d.data() : {};
      if ((x.admins || []).includes(u.uid) || x.owner === u.uid || u.uid === window.ZS_OWNER) return true;
      if (!x.remote) return false;
      let j = null; try { j = await get(F.doc(fs, 'leagues', LID, 'joins', u.uid)) } catch (e) {}
      if (j && j.exists()) return true;
      /* zaproszenie z linku: dołącz kodem (reguły sprawdzają kod) */
      let kod = null; try { kod = localStorage.getItem('zs_kod_' + LID) } catch (e) {}
      if (!kod) return false;
      try {
        await F.setDoc(F.doc(fs, 'leagues', LID, 'joins', u.uid), { code: kod, name: (u.displayName || u.email || (() => { try { return localStorage.getItem('zs_nick') || '' } catch (e) { return '' } })()), at: Date.now() });
        await F.setDoc(F.doc(fs, 'users', u.uid), { leagues: F.arrayUnion(LID) }, { merge: true });
        try { localStorage.removeItem('zs_kod_' + LID) } catch (e) {}
        return true;
      } catch (e) { ZS.joinErr = e.code || String(e); return false }
    };
    try { ok = await isMem(F.getDocFromServer) }
    catch (e) {
      try { ok = await isMem(F.getDoc) }
      catch (e2) { ZS.isAdmin = undefined; ZS.adminErr = e2.code || String(e2); document.dispatchEvent(new CustomEvent('zs-auth')); return } /* bez sieci: nie zmieniamy trybu */
    }
    ZS.isAdmin = ok; ZS.adminErr = null;
    document.dispatchEvent(new CustomEvent('zs-auth'));
    setAdmin(ok);
  };
  ZS.checkAdmin = check;
  function onU(u) { const g = !!(u && u.isAnonymous); ZS.user = g ? null : u; ZS.gosc = g ? u : null; ZS.isAdmin = undefined; document.dispatchEvent(new CustomEvent('zs-auth')); check() }
  A.onAuthStateChanged(auth, onU);
  const col = c => F.collection(fs, 'leagues', LID, c);
  const ref = p => { const i = p.indexOf('/'); return F.doc(fs, 'leagues', LID, p.slice(0, i), p.slice(i + 1)) };
  const wrap = s => ({ docs: s.docs.map(d => ({ id: d.id, data: () => dec(d.data()) })) });
  ZS.raw = { F, fs, LID, enc, dec, auth };
  if (LID) F.getDoc(F.doc(fs, 'leagues', LID)).then(d => { ZS.league = d.exists() ? d.data() : null; document.dispatchEvent(new CustomEvent('zs-league')) }).catch(() => {});
  if (!LID) return null; /* ekran startowy: tylko logowanie, bez danych ligi */
  return {
    collection: c => ({ onSnapshot: (f, err) => F.onSnapshot(col(c), s => f(wrap(s)), e => { console.error(e); err && err(e) }) }),
    doc: p => ({
      set: o => F.setDoc(ref(p), enc(o)),
      update: o => F.updateDoc(ref(p), enc(o)),
      delete: () => F.deleteDoc(ref(p))
    })
  };
}

if (LOCAL) { ZS.league = { name: 'Ze znajomymi' }; setTimeout(() => document.dispatchEvent(new CustomEvent('zs-league')), 0) }
(cfg && !LOCAL ? fireDb() : localDb()).then(db => window.__zsDbR(db), e => { console.error(e); window.__zsDbR(null) });
