// ==============================================================
//  db.js  -  handles saving + loading enrollments and the login
//  Both index.html (student) and registrar.html use this file.
//  Two modes:
//    - Firebase mode: real database online (use this for the real site)
//    - Demo mode: localStorage only (for testing, NOT secure)
// ==============================================================

import { firebaseConfig, USE_FIREBASE } from "./firebase-config.js";

export const isDemo = !USE_FIREBASE;

const COLLECTION = "enrollments";
const DEMO_KEY = "djy_demo_enrollments";
const DEMO_SESSION = "djy_demo_session";

// demo login (ONLY works in demo mode)
export const DEMO_EMAIL = "registrar@demo.com";
export const DEMO_PASSWORD = "demo1234";

// ---------- load firebase only when we need it ----------
let fb = null;
async function loadFirebase() {
  if (fb) return fb;
  const base = "https://www.gstatic.com/firebasejs/10.12.2/";
  const appMod = await import(base + "firebase-app.js");
  const fsMod = await import(base + "firebase-firestore.js");
  const authMod = await import(base + "firebase-auth.js");
  const app = appMod.initializeApp(firebaseConfig);
  fb = {
    fs: fsMod,
    auth: authMod,
    db: fsMod.getFirestore(app),
    authInst: authMod.getAuth(app)
  };
  return fb;
}

// ---------- make a reference number like DJY-2026-K7P4Q ----------
function makeRefNo() {
  // no confusing letters like O, 0, I, 1
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 5; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return "DJY-" + new Date().getFullYear() + "-" + code;
}

// ---------- STUDENT SIDE: save the form ----------
export async function saveEnrollment(data) {
  data.refNo = makeRefNo();
  data.status = "Pending";
  data.createdAtMs = Date.now();

  if (isDemo) {
    const list = JSON.parse(localStorage.getItem(DEMO_KEY) || "[]");
    data.id = data.refNo;
    list.push(data);
    localStorage.setItem(DEMO_KEY, JSON.stringify(list));
    return data.refNo;
  }

  const f = await loadFirebase();
  await f.fs.addDoc(f.fs.collection(f.db, COLLECTION), data);
  return data.refNo;
}

// ---------- REGISTRAR SIDE: login ----------
export async function login(email, password) {
  if (isDemo) {
    if (email === DEMO_EMAIL && password === DEMO_PASSWORD) {
      sessionStorage.setItem(DEMO_SESSION, email);
      return;
    }
    throw new Error("Wrong email or password.");
  }
  const f = await loadFirebase();
  await f.auth.signInWithEmailAndPassword(f.authInst, email, password);
}

export async function logout() {
  if (isDemo) {
    sessionStorage.removeItem(DEMO_SESSION);
    return;
  }
  const f = await loadFirebase();
  await f.auth.signOut(f.authInst);
}

// calls callback(user) every time login state changes (user = null if logged out)
export async function onAuth(callback) {
  if (isDemo) {
    const email = sessionStorage.getItem(DEMO_SESSION);
    callback(email ? { email: email } : null);
    return;
  }
  const f = await loadFirebase();
  f.auth.onAuthStateChanged(f.authInst, callback);
}

// ---------- REGISTRAR SIDE: read / update / delete ----------
export async function listEnrollments() {
  if (isDemo) {
    const list = JSON.parse(localStorage.getItem(DEMO_KEY) || "[]");
    return list.sort((a, b) => b.createdAtMs - a.createdAtMs);
  }
  const f = await loadFirebase();
  const q = f.fs.query(f.fs.collection(f.db, COLLECTION), f.fs.orderBy("createdAtMs", "desc"));
  const snap = await f.fs.getDocs(q);
  return snap.docs.map(function (d) {
    return Object.assign({ id: d.id }, d.data());
  });
}

export async function updateStatus(id, status) {
  if (isDemo) {
    const list = JSON.parse(localStorage.getItem(DEMO_KEY) || "[]");
    list.forEach(function (item) { if (item.id === id) item.status = status; });
    localStorage.setItem(DEMO_KEY, JSON.stringify(list));
    return;
  }
  const f = await loadFirebase();
  await f.fs.updateDoc(f.fs.doc(f.db, COLLECTION, id), { status: status });
}

export async function deleteEnrollment(id) {
  if (isDemo) {
    let list = JSON.parse(localStorage.getItem(DEMO_KEY) || "[]");
    list = list.filter(function (item) { return item.id !== id; });
    localStorage.setItem(DEMO_KEY, JSON.stringify(list));
    return;
  }
  const f = await loadFirebase();
  await f.fs.deleteDoc(f.fs.doc(f.db, COLLECTION, id));
}
