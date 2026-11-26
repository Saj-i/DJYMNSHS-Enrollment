// ==============================================================
//  db.js  -  handles saving + loading enrollments and the login
//  Both index.html (student) and registrar.html use this file.
//  It talks to Firebase (the online database).
// ==============================================================

import { firebaseConfig } from "./firebase-config.js";

const COLLECTION = "enrollments";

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

  const f = await loadFirebase();
  await f.fs.addDoc(f.fs.collection(f.db, COLLECTION), data);
  return data.refNo;
}

// ---------- REGISTRAR SIDE: login ----------
export async function login(email, password) {
  const f = await loadFirebase();
  await f.auth.signInWithEmailAndPassword(f.authInst, email, password);
}

export async function logout() {
  const f = await loadFirebase();
  await f.auth.signOut(f.authInst);
}

// calls callback(user) every time login state changes (user = null if logged out)
export async function onAuth(callback) {
  const f = await loadFirebase();
  f.auth.onAuthStateChanged(f.authInst, callback);
}

// ---------- REGISTRAR SIDE: read / update / delete ----------
export async function listEnrollments() {
  const f = await loadFirebase();
  const q = f.fs.query(f.fs.collection(f.db, COLLECTION), f.fs.orderBy("createdAtMs", "desc"));
  const snap = await f.fs.getDocs(q);
  return snap.docs.map(function (d) {
    return Object.assign({ id: d.id }, d.data());
  });
}

export async function updateStatus(id, status) {
  const f = await loadFirebase();
  await f.fs.updateDoc(f.fs.doc(f.db, COLLECTION, id), { status: status });
}

export async function deleteEnrollment(id) {
  const f = await loadFirebase();
  await f.fs.deleteDoc(f.fs.doc(f.db, COLLECTION, id));
}
