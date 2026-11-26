// ==============================================================
//  registrar.js - login + dashboard for the school registrar
// ==============================================================

import * as db from "./db.js";

const $ = function (id) { return document.getElementById(id); };

let records = [];     // all records from the database
let openId = null;    // which record is open in the popup

$("year").textContent = new Date().getFullYear();

if (db.isDemo) {
  $("demoBanner").hidden = false;
  $("demoBanner2").hidden = false;
}

// ===================== login / logout =====================
$("loginForm").addEventListener("submit", async function (e) {
  e.preventDefault();
  $("loginError").textContent = "";
  $("loginBtn").disabled = true;
  $("loginBtn").textContent = "Checking...";

  try {
    await db.login($("email").value.trim(), $("password").value);
    // onAuth below will switch the screen for us
    if (db.isDemo) location.reload();
  } catch (err) {
    console.error(err);
    $("loginError").textContent = loginMessage(err);
    $("password").value = "";
  }
  $("loginBtn").disabled = false;
  $("loginBtn").textContent = "Log in";
});

// turns firebase error codes into normal sentences
function loginMessage(err) {
  const code = err && err.code ? err.code : "";
  if (code === "auth/unauthorized-domain") return "This website's domain isn't allowed yet. Add it in Firebase: Authentication → Settings → Authorized domains.";
  if (code === "auth/operation-not-allowed") return "Email/Password login is not enabled in Firebase (Authentication → Sign-in method).";
  if (code === "auth/network-request-failed") return "No internet connection. Try again.";
  if (code === "auth/too-many-requests") return "Too many tries. Wait a few minutes then try again.";
  if (code === "auth/invalid-api-key" || code === "auth/api-key-not-valid.-please-pass-a-valid-api-key.") return "The Firebase config in firebase-config.js is wrong.";
  if (code) return "Wrong email or password. (" + code + ")";
  return "Wrong email or password.";
}

$("logoutBtn").addEventListener("click", async function () {
  await db.logout();
  location.reload();
});

// this runs when the page opens and whenever login changes
db.onAuth(function (user) {
  if (user) {
    $("loginView").hidden = true;
    $("dashView").hidden = false;
    loadRecords();
  } else {
    $("loginView").hidden = false;
    $("dashView").hidden = true;
  }
}).catch(function (err) {
  console.error(err);
  $("loginError").textContent = "Can't connect to Firebase. Check firebase-config.js and your internet.";
});

// ===================== loading + showing records =====================
async function loadRecords() {
  $("dashError").textContent = "";
  try {
    records = await db.listEnrollments();
    render();
  } catch (err) {
    console.error(err);
    $("dashError").textContent = "Can't load the records. Make sure this account is the registrar account (see firestore.rules).";
  }
}

$("refreshBtn").addEventListener("click", loadRecords);

function gradeText(r) {
  if (r.gradeType !== "Graded") return "Non-Graded";
  const strand = r.shs && r.shs.strand ? " · " + r.shs.strand : "";
  return "Grade " + r.grade + strand;
}

function badgeClass(status) {
  return status === "For Follow-up" ? "Follow" : status;
}

function filtered() {
  const text = $("search").value.trim().toLowerCase();
  const grade = $("filterGrade").value;
  const status = $("filterStatus").value;

  return records.filter(function (r) {
    if (grade && String(r.grade) !== grade) return false;
    if (status && r.status !== status) return false;
    if (text) {
      const haystack = (r.fullName + " " + r.lrn + " " + r.refNo).toLowerCase();
      if (haystack.indexOf(text) === -1) return false;
    }
    return true;
  });
}

function render() {
  // stats
  $("statTotal").textContent = records.length;
  $("statPending").textContent = records.filter(function (r) { return r.status === "Pending"; }).length;
  $("statEnrolled").textContent = records.filter(function (r) { return r.status === "Enrolled"; }).length;
  const g11 = records.filter(function (r) { return String(r.grade) === "11"; }).length;
  const g12 = records.filter(function (r) { return String(r.grade) === "12"; }).length;
  $("statG12").textContent = g12 + " / " + g11;

  // table
  const list = filtered();
  const body = $("rows");
  body.innerHTML = "";
  $("empty").hidden = list.length > 0;

  list.forEach(function (r, i) {
    const tr = document.createElement("tr");
    tr.style.animationDelay = Math.min(i * 0.04, 0.6) + "s";

    function cell(label, text) {
      const td = document.createElement("td");
      td.dataset.label = label;
      td.textContent = text;
      tr.appendChild(td);
      return td;
    }

    cell("Ref No.", r.refNo);
    cell("Learner", r.fullName);
    cell("Grade", gradeText(r));
    cell("Submitted", new Date(r.createdAtMs).toLocaleString());

    const statusTd = cell("Status", "");
    const badge = document.createElement("span");
    badge.className = "badge " + badgeClass(r.status);
    badge.textContent = r.status;
    statusTd.appendChild(badge);

    const actionTd = cell("", "");
    const view = document.createElement("button");
    view.className = "btn small";
    view.type = "button";
    view.textContent = "View";
    view.addEventListener("click", function () { openRecord(r.id); });
    actionTd.appendChild(view);

    body.appendChild(tr);
  });
}

["search", "filterGrade", "filterStatus"].forEach(function (id) {
  $(id).addEventListener("input", render);
});

// ===================== details popup =====================
function addressText(a) {
  if (!a) return "";
  return [a.house, a.street, a.barangay, a.city, a.province, a.country, a.zip]
    .filter(function (x) { return x; }).join(", ");
}

function personText(p) {
  if (!p || (!p.last && !p.first)) return "—";
  return (p.last + ", " + p.first + " " + p.middle).trim() + (p.contact ? "  ·  " + p.contact : "");
}

function openRecord(id) {
  const r = records.find(function (x) { return x.id === id; });
  if (!r) return;
  openId = id;

  const body = $("modalBody");
  body.innerHTML = "";

  function title(text) {
    const h = document.createElement("h3");
    h.textContent = text;
    body.appendChild(h);
  }
  function line(label, value) {
    const p = document.createElement("div");
    p.style.cssText = "display:flex;gap:10px;flex-wrap:wrap;padding:4px 0;border-bottom:1px dashed #d3ddd7";
    const b = document.createElement("b");
    b.style.minWidth = "150px";
    b.textContent = label;
    const s = document.createElement("span");
    s.textContent = value || "—";
    s.style.wordBreak = "break-word";
    p.appendChild(b);
    p.appendChild(s);
    body.appendChild(p);
  }

  const h2 = document.createElement("h2");
  h2.textContent = r.fullName;
  body.appendChild(h2);

  const badge = document.createElement("span");
  badge.className = "badge " + badgeClass(r.status);
  badge.textContent = r.status;
  body.appendChild(badge);

  title("Enrollment");
  line("Reference No.", r.refNo);
  line("Submitted", new Date(r.createdAtMs).toLocaleString());
  line("School Year", r.schoolYear);
  line("LRN", r.lrn);
  line("Grade Level", gradeText(r));
  if (r.shs) line("Semester", r.shs.semester);
  if (r.shs) line("Track", r.shs.track);

  const l = r.learner || {};
  title("Learner");
  line("PSA Birth Cert No.", l.psa);
  line("Birthdate", l.birthdate + " (Age " + l.age + ")");
  line("Sex", l.sex);
  line("Place of Birth", l.pob);
  line("Religion", l.religion);
  line("Mother Tongue", l.tongue);
  line("IP Community", l.ip + (l.ipSpecify ? " (" + l.ipSpecify + ")" : ""));
  line("4Ps", l.fourps + (l.fourpsId ? " (" + l.fourpsId + ")" : ""));

  title("Address");
  line("Current", addressText(r.currentAddress));
  line("Permanent", r.permanentSame ? "Same as current" : addressText(r.permanentAddress));

  title("Parents / Guardian");
  line("Father", personText(r.father));
  line("Mother (maiden)", personText(r.mother));
  line("Legal Guardian", personText(r.guardian));

  title("Special Needs Education");
  line("SNEd Program", r.sned);
  if (r.sned === "Yes") {
    line("Category", r.diagnosis);
    line("PWD ID", r.pwdId);
  }

  const t = r.returning || {};
  if (t.lastGrade || t.lastSchool) {
    title("Previous School");
    line("Last Grade Completed", t.lastGrade);
    line("Last School Year", t.lastSY);
    line("Last School Attended", t.lastSchool);
    line("School ID", t.schoolId);
  }

  title("Certification");
  line("Certified by", r.certifiedBy);
  line("Date", r.signDate);

  $("modal").hidden = false;
}

function closeModal() {
  $("modal").hidden = true;
  openId = null;
}
$("closeModal").addEventListener("click", closeModal);
$("modal").addEventListener("click", function (e) {
  if (e.target === $("modal")) closeModal(); // click the dark part to close
});
document.addEventListener("keydown", function (e) {
  if (e.key === "Escape") closeModal();
});

// change status buttons
document.querySelectorAll("[data-status]").forEach(function (btn) {
  btn.addEventListener("click", async function () {
    if (!openId) return;
    try {
      await db.updateStatus(openId, btn.dataset.status);
      await loadRecords();
      openRecord(openId);
    } catch (err) {
      alert("Hindi na-update. Try again.");
    }
  });
});

$("deleteRecord").addEventListener("click", async function () {
  if (!openId) return;
  if (!confirm("Delete this record forever? This can't be undone.")) return;
  try {
    await db.deleteEnrollment(openId);
    closeModal();
    await loadRecords();
  } catch (err) {
    alert("Hindi na-delete. Try again.");
  }
});

$("printRecord").addEventListener("click", function () { window.print(); });

// ===================== export to CSV (opens in Excel) =====================
$("csvBtn").addEventListener("click", function () {
  const list = filtered();
  if (list.length === 0) { alert("Nothing to export."); return; }

  const header = ["Ref No", "Status", "Submitted", "School Year", "LRN", "Grade", "Strand",
                  "Last Name", "First Name", "Middle Name", "Birthdate", "Sex",
                  "Current Address", "Father", "Mother", "Guardian", "SNEd", "Category"];

  function safe(v) {
    let s = String(v === undefined || v === null ? "" : v);
    // stops Excel from running formulas that start with = + - @
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }

  const lines = [header.map(safe).join(",")];
  list.forEach(function (r) {
    const l = r.learner || {};
    lines.push([
      r.refNo, r.status, new Date(r.createdAtMs).toLocaleString(), r.schoolYear, r.lrn,
      r.grade, r.shs ? r.shs.strand : "", l.last, l.first, l.middle, l.birthdate, l.sex,
      addressText(r.currentAddress), personText(r.father), personText(r.mother), personText(r.guardian),
      r.sned, r.diagnosis
    ].map(safe).join(","));
  });

  const blob = new Blob(["\ufeff" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "enrollments.csv";
  link.click();
  URL.revokeObjectURL(link.href);
});
