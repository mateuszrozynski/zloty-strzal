/* Warstwa bazy dla apki: to samo API co baza artefaktu (collection().onSnapshot, doc().set/delete).
   Firestore nie przyjmuje tablic w tablicach, więc kodujemy je jako {__arr:[...]}. */
/* Firebase JS SDK 13.5.1, zbudowany lokalnie (narzedzia/firebase_entry.js + esbuild), bez zależności od CDN. */
const cfg = window.ZS_FB, LID = window.ZS_LEAGUE || 'zloty-strzal';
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
window.ZS = { mode: cfg ? 'firebase' : 'test', login: null, logout: null, user: null };

async function localDb() {
  /* tryb testowy: kopia danych z data.json, zapisy w localStorage tego urządzenia */
  const KEY = 'zs_testdb';
  let st = null;
  try { st = JSON.parse(localStorage.getItem(KEY) || 'null') } catch (e) {}
  if (!st) { try { st = await (await fetch('data.json', { cache: 'no-store' })).json() } catch (e) { st = {} } }
  ['tournaments', 'players', 'legs', 'adjust'].forEach(c => st[c] = st[c] || {});
  const subs = {};
  const snap = c => ({ docs: Object.entries(st[c]).map(([id, d]) => ({ id, data: () => JSON.parse(JSON.stringify(d)) })) });
  const persist = c => { try { localStorage.setItem(KEY, JSON.stringify(st)) } catch (e) {} (subs[c] || []).forEach(f => f(snap(c))) };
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
  const M = await import('./firebase.bundle.js?v=10');
  const F = M, A = M, { initializeApp } = M;
  const app = initializeApp(cfg);
  let fs;
  try { fs = F.initializeFirestore(app, { ignoreUndefinedProperties: true, localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) }) }
  catch (e) { fs = F.getFirestore(app) }
  const auth = A.getAuth(app);
  const prov = new A.GoogleAuthProvider();
  ZS.login = async () => { try { await A.signInWithPopup(auth, prov) } catch (e) { if (e && e.code === 'auth/popup-blocked') await A.signInWithRedirect(auth, prov); else throw e } };
  ZS.loginEmail = (e, pw) => A.signInWithEmailAndPassword(auth, e, pw);
  ZS.logout = () => A.signOut(auth).then(() => setAdmin(false));
  const check = async () => {
    const u = ZS.user;
    if (!u) { ZS.isAdmin = false; document.dispatchEvent(new CustomEvent('zs-auth')); setAdmin(false); return }
    let ok;
    try { const d = await F.getDocFromServer(F.doc(fs, 'leagues', LID)); const x = d.exists() ? d.data() : {}; ok = (x.admins || []).includes(u.uid) || x.owner === u.uid }
    catch (e) {
      try { const d = await F.getDoc(F.doc(fs, 'leagues', LID)); const x = d.exists() ? d.data() : {}; ok = (x.admins || []).includes(u.uid) || x.owner === u.uid }
      catch (e2) { ZS.isAdmin = undefined; ZS.adminErr = e2.code || String(e2); document.dispatchEvent(new CustomEvent('zs-auth')); return } /* bez sieci: nie zmieniamy trybu */
    }
    ZS.isAdmin = ok; ZS.adminErr = null;
    document.dispatchEvent(new CustomEvent('zs-auth'));
    setAdmin(ok);
  };
  ZS.checkAdmin = check;
  A.onAuthStateChanged(auth, u => { ZS.user = u; ZS.isAdmin = undefined; document.dispatchEvent(new CustomEvent('zs-auth')); check() });
  const col = c => F.collection(fs, 'leagues', LID, c);
  const ref = p => { const i = p.indexOf('/'); return F.doc(fs, 'leagues', LID, p.slice(0, i), p.slice(i + 1)) };
  const wrap = s => ({ docs: s.docs.map(d => ({ id: d.id, data: () => dec(d.data()) })) });
  ZS.raw = { F, fs, LID, enc };
  return {
    collection: c => ({ onSnapshot: (f, err) => F.onSnapshot(col(c), s => f(wrap(s)), e => { console.error(e); err && err(e) }) }),
    doc: p => ({
      set: o => F.setDoc(ref(p), enc(o)),
      update: o => F.updateDoc(ref(p), enc(o)),
      delete: () => F.deleteDoc(ref(p))
    })
  };
}

(cfg ? fireDb() : localDb()).then(db => window.__zsDbR(db), e => { console.error(e); window.__zsDbR(null) });
