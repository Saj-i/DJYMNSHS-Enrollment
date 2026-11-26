// ==============================================================
//  FIREBASE CONFIG  (this is where the form and the registrar
//  page connect to the same database)
//
//  1. Go to https://console.firebase.google.com and make a project
//  2. Project settings -> "Your apps" -> Web app (</>) -> copy the config
//  3. Paste your values below, replacing the PASTE_HERE parts
//
//  Check README.md for the full step-by-step setup!
//
//  Don't worry, it's normal for this config to be public. What
//  protects the data is firestore.rules, not hiding this file.
// ==============================================================

export const firebaseConfig = {
  apiKey: "PASTE_HERE",
  authDomain: "PASTE_HERE",
  projectId: "PASTE_HERE",
  storageBucket: "PASTE_HERE",
  messagingSenderId: "PASTE_HERE",
  appId: "PASTE_HERE"
};

// if the apiKey is still "PASTE_HERE" the site runs in DEMO MODE
// (data only saved in your own browser, good for testing only)
export const USE_FIREBASE = firebaseConfig.apiKey !== "PASTE_HERE";
