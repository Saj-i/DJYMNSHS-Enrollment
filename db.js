import { firebaseConfig } from "./firebase-config.js";

const COLLECTION = "enrollments";
const LRN_COLLECTION = "lrns";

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

function makeRefNo() {

  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 5; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return "DJY-" + new Date().getFullYear() + "-" + code;
}

function lrnUsedError() {
  const e = new Error("LRN already used");
  e.code = "lrn-used";
  return e;
}

async function lrnTaken(f, lrn) {
  try {
    const snap = await f.fs.getDoc(f.fs.doc(f.db, LRN_COLLECTION, lrn));
    return snap.exists();
  } catch (err) {
    console.error(err);
    return false;
  }
}

export async function saveEnrollment(data) {
  data.refNo = makeRefNo();
  data.status = "Pending";
  data.createdAtMs = Date.now();

  const f = await loadFirebase();
  if (data.lrn && (await lrnTaken(f, data.lrn))) throw lrnUsedError();

  const batch = f.fs.writeBatch(f.db);
  batch.set(f.fs.doc(f.fs.collection(f.db, COLLECTION)), data);
  if (data.lrn) {
    batch.set(f.fs.doc(f.db, LRN_COLLECTION, data.lrn), { createdAtMs: data.createdAtMs });
  }

  try {
    await batch.commit();
  } catch (err) {
    if (data.lrn && (await lrnTaken(f, data.lrn))) throw lrnUsedError();
    if (data.lrn && err.code === "permission-denied") {
      console.warn("LRN lock was rejected, saving the enrollment without it", err);
      await f.fs.addDoc(f.fs.collection(f.db, COLLECTION), data);
      return data.refNo;
    }
    throw err;
  }
  return data.refNo;
}

export async function login(email, password) {
  const f = await loadFirebase();
  await f.auth.signInWithEmailAndPassword(f.authInst, email, password);
}

export async function logout() {
  const f = await loadFirebase();
  await f.auth.signOut(f.authInst);
}

export async function onAuth(callback) {
  const f = await loadFirebase();
  f.auth.onAuthStateChanged(f.authInst, callback);
}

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

export async function deleteEnrollment(id, lrn) {
  const f = await loadFirebase();
  await f.fs.deleteDoc(f.fs.doc(f.db, COLLECTION, id));
  if (lrn) {
    try {
      await f.fs.deleteDoc(f.fs.doc(f.db, LRN_COLLECTION, lrn));
    } catch (err) {
      console.error(err);
    }
  }
}
