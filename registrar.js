import * as db from "./db.js";

const $ = function (id) { return document.getElementById(id); };

let records = [];
let openId = null;

$("year").textContent = new Date().getFullYear();

$("loginForm").addEventListener("submit", async function (e) {
  e.preventDefault();
  $("loginError").textContent = "";
  $("loginBtn").disabled = true;
  $("loginBtn").textContent = "Checking...";

  try {
    await db.login($("email").value.trim(), $("password").value);

  } catch (err) {
    console.error(err);
    $("loginError").textContent = loginMessage(err);
    $("password").value = "";
  }
  $("loginBtn").disabled = false;
  $("loginBtn").textContent = "Log in";
});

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

  $("statTotal").textContent = records.length;
  $("statPending").textContent = records.filter(function (r) { return r.status === "Pending"; }).length;
  $("statEnrolled").textContent = records.filter(function (r) { return r.status === "Enrolled"; }).length;
  const g11 = records.filter(function (r) { return String(r.grade) === "11"; }).length;
  const g12 = records.filter(function (r) { return String(r.grade) === "12"; }).length;
  $("statG12").textContent = g12 + " / " + g11;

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
  if (e.target === $("modal")) closeModal();
});
document.addEventListener("keydown", function (e) {
  if (e.key === "Escape") closeModal();
});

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
    const rec = records.find(function (x) { return x.id === openId; });
    await db.deleteEnrollment(openId, rec ? rec.lrn : "");
    closeModal();
    await loadRecords();
  } catch (err) {
    console.error(err);
    alert("Hindi na-delete. Try again.");
  }
});

function esc(s) {
  return String(s === undefined || s === null ? "" : s).replace(/[&<>"']/g, function (ch) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[ch];
  });
}

function bx(text, n) {
  const chars = Array.from(String(text || "").toUpperCase());
  let h = "";
  for (let i = 0; i < n; i++) h += "<i>" + esc(chars[i] || "") + "</i>";
  return "<span class=\"bx\">" + h + "</span>";
}

function cb(on) {
  return "<i class=\"cb\">" + (on ? "✔" : "") + "</i>";
}

function fc(label, value, width) {
  return "<td" + (width ? " style=\"width:" + width + "\"" : "") + "><small>" + label + "</small><b>" + esc(value) + "</b></td>";
}

function addrTable(a) {
  a = a || {};
  return "<table class=\"g\"><tr>" +
    fc("House No.", a.house, "22%") + fc("Sitio/Street Name", a.street, "38%") + fc("Barangay", a.barangay, "40%") +
    "</tr></table><table class=\"g\"><tr>" +
    fc("Municipality/City", a.city, "30%") + fc("Province", a.province, "25%") + fc("Country", a.country, "30%") + fc("Zip Code", a.zip, "15%") +
    "</tr></table>";
}

function personRows(title, p) {
  p = p || {};
  return "<tr><th colspan=\"4\">" + title + "</th></tr><tr>" +
    fc("Last Name", p.last) + fc("First Name", p.first) + fc("Middle Name", p.middle) + fc("Contact Number", p.contact) + "</tr>";
}

function sheetHtml(r) {
  const l = r.learner || {};
  const t = r.returning || {};
  const s = r.shs || {};
  const dg = r.diagnosis || "";
  const graded = r.gradeType === "Graded";
  const sy = String(r.schoolYear || "").split("-");
  const bd = String(l.birthdate || "").split("-");
  const o = function (label, v) { return "<div>" + cb(dg === v) + " " + label + "</div>"; };

  const page1 =
    "<div class=\"pg\">" +
    "<div class=\"sh-top\"><span>(Enclosure No. 1 to DepEd Memorandum No. <u>&nbsp;032&nbsp;</u>, s. 2024)</span>" +
    "<span class=\"sh-rev\">Revised as of 02/12/2024<br><b>ANNEX 1</b></span></div>" +
    "<div class=\"sh-head\"><img src=\"deped-seal.png\" alt=\"\" onerror=\"this.remove()\">" +
    "<div><div class=\"sh-title\">BASIC EDUCATION ENROLLMENT FORM</div><div class=\"sh-sub\">THIS FORM IS NOT FOR SALE</div></div></div>" +
    "<p><b>Instructions:</b> <em>Print legibly all information required in CAPITAL letters and check all appropriate boxes. " +
    "Submit accomplished form to the Person-in-Charge/Registrar/Class Adviser. Use black or blue pen only.</em></p>" +
    "<div class=\"row\"><div><b>1. School Year</b> " + bx(sy[0], 4) + " – " + bx(sy[1], 4) + "</div>" +
    "<div><b>Learner Reference No. (LRN)? If applicable:</b><br>" + bx(r.lrn, 12) + "</div></div>" +
    "<p><b>2. Grade Level to Enroll:</b></p>" +
    "<p>" + cb(graded) + " Graded, specify Grade Level " + bx(graded ? r.grade : "", 2) + "<br>" +
    cb(!graded) + " Non-Graded <em>(For Special Needs Education (SNEd) Only)</em></p>" +
    "<p><b>3. Learner's Personal Information</b></p>" +
    "<div class=\"frame\"><p>PSA Birth Certificate No. (If available upon registration) <span class=\"ln\">" + esc(l.psa) + "</span></p>" +
    "<div class=\"cols\"><div class=\"c1\">" +
    "Last Name<br>" + bx(l.last, 20) + "<br>First Name<br>" + bx(l.first, 20) + "<br>Middle Name<br>" + bx(l.middle, 20) +
    "<br>Extension Name e.g. Jr., III (If applicable)<br>" + bx(l.ext, 8) +
    "</div><div class=\"c2\">Birthdate (mm/dd/yyyy)<br>" + bx(bd[1], 2) + "/" + bx(bd[2], 2) + "/" + bx(bd[0], 4) +
    "<div class=\"row2\"><div>Age<br>" + bx(l.age, 2) + "</div><div>Sex<br>" + cb(l.sex === "Male") + " Male &nbsp;" + cb(l.sex === "Female") + " Female</div></div>" +
    "Place of Birth (Municipality/City)<div class=\"fb\">" + esc(l.pob) + "</div>" +
    "Religion<div class=\"fb\">" + esc(l.religion) + "</div>" +
    "Mother Tongue<div class=\"fb\">" + esc(l.tongue) + "</div></div></div>" +
    "<p>Belonging to any Indigenous Peoples (IP) Community/Indigenous Cultural Community?<br>" +
    cb(l.ip === "Yes") + " Yes " + cb(l.ip === "No") + " No &nbsp; If Yes, please specify: <span class=\"ln\">" + esc(l.ipSpecify) + "</span></p>" +
    "<p>Is your family a beneficiary of 4Ps? " + cb(l.fourps === "Yes") + " Yes " + cb(l.fourps === "No") + " No<br>" +
    "If Yes, please write the 4Ps Household ID Number<br>" + bx(l.fourpsId, 20) + "</p>" +
    "<p class=\"cap\">Current Address</p>" + addrTable(r.currentAddress) +
    "<p class=\"cap\">Permanent Address &nbsp; Same with your Current Address? " + cb(r.permanentSame) + " Yes " + cb(!r.permanentSame) +
    " No &nbsp; If Yes, proceed to item 4</p>" + addrTable(r.permanentSame ? null : r.permanentAddress) + "</div>" +
    "<p><b>4. Parent's/Guardian's Information</b></p>" +
    "<table class=\"g\">" + personRows("Father's Name", r.father) + personRows("Mother's Maiden Name", r.mother) +
    personRows("Legal Guardian's Name", r.guardian) + "</table></div>";

  const page2 =
    "<div class=\"pg\">" +
    "<p><b>5. Is the Learner under the Special Needs Education Program?</b> " + cb(r.sned === "Yes") + " Yes " + cb(r.sned === "No") + " No<br>" +
    "<em>If Yes, check only 1, either from a1 or a2</em></p>" +
    "<p><b><em>a1. With Diagnosis from Licensed Medical Specialist:</em></b></p>" +
    "<div class=\"frame three\">" +
    "<div>" + o("Attention Deficit Hyperactivity Disorder", "ADHD") + o("Autism Spectrum Disorder", "Autism Spectrum Disorder") +
    o("Cerebral Palsy", "Cerebral Palsy") + o("Emotional-Behavior Disorder", "Emotional-Behavior Disorder") + o("Hearing Impairment", "Hearing Impairment") + "</div>" +
    "<div>" + o("Intellectual Disability", "Intellectual Disability") + o("Learning Disability", "Learning Disability") +
    o("Multiple Disabilities", "Multiple Disabilities") + o("Orthopedic/Physical Handicap", "Orthopedic/Physical Handicap") +
    o("Speech/Language Disorder", "Speech/Language Disorder") + "</div>" +
    "<div><div>" + cb(dg.indexOf("Special Health") === 0) + " Special Health Problem/Chronic Disease</div>" +
    "<div class=\"in\">" + o("Cancer", "Special Health Problem - Cancer") + o("Non-Cancer", "Special Health Problem - Non-Cancer") + "</div>" +
    "<div>" + cb(dg.indexOf("Visual") === 0) + " Visual Impairment</div>" +
    "<div class=\"in\">" + o("Blind", "Visual Impairment - Blind") + o("Low Vision", "Visual Impairment - Low Vision") + "</div></div></div>" +
    "<p><b><em>a2. With Manifestations</em></b></p>" +
    "<div class=\"frame three\">" +
    "<div>" + o("Difficulty in Applying Knowledge", "Difficulty in Applying Knowledge") + o("Difficulty in Communicating", "Difficulty in Communicating") +
    o("Difficulty in Displaying Interpersonal Behavior (Emotional and Behavioral)", "Difficulty in Displaying Interpersonal Behavior") +
    o("Difficulty in Hearing", "Difficulty in Hearing") + "</div>" +
    "<div>" + o("Difficulty in Mobility (Walking, Climbing and Grasping)", "Difficulty in Mobility") +
    o("Difficulty in Performing Adaptive Skills (Self-Care)", "Difficulty in Performing Adaptive Skills") +
    o("Difficulty in Remembering, Concentrating, Paying Attention and Understanding", "Difficulty in Remembering/Concentrating") +
    o("Difficulty in Seeing", "Difficulty in Seeing") + "</div></div>" +
    "<p><b>b. Does the Learner have a PWD ID?</b> " + cb(r.pwdId === "Yes") + " Yes " + cb(r.pwdId === "No") + " No</p>" +
    "<p><b>6. For Returning Learner (Balik-Aral) and those who will Transfer/Move In</b></p>" +
    "<table class=\"g\"><tr>" + fc("Last Grade Level Completed", t.lastGrade, "50%") + fc("Last School Year Completed", t.lastSY, "50%") + "</tr><tr>" +
    fc("Last School Attended", t.lastSchool, "50%") + "<td><small>School ID</small>" + bx(t.schoolId, 6) + "</td></tr></table>" +
    "<p><b>7. For Learner in Senior High School</b></p>" +
    "<table class=\"g\"><tr><td><small>Semester</small>" + cb(s.semester === "1st") + " 1st &nbsp;" + cb(s.semester === "2nd") + " 2nd</td></tr>" +
    "<tr>" + fc("Track:", s.track) + "</tr><tr>" + fc("Strand:", s.strand) + "</tr></table>" +
    "<p class=\"cert\">I hereby certify that the above information given are true and correct to the best of my knowledge and I allow the " +
    "Department of Education to use my child's details to create and/or update his/her learner profile in the Learner Information System.</p>" +
    "<p class=\"cert\">The information herein shall be treated as confidential in compliance with the Data Privacy Act of 2012.</p>" +
    "<div class=\"sign\"><div><b>" + esc(r.certifiedBy) + "</b><span>Signature Over Printed Name of Parent/Guardian</span></div>" +
    "<div><b>" + esc(r.signDate) + "</b><span>Date</span></div></div>" +
    "<p class=\"refl\">Ref. No.: " + esc(r.refNo) + "</p></div>";

  return page1 + page2;
}

$("printRecord").addEventListener("click", function () {
  const r = records.find(function (x) { return x.id === openId; });
  if (!r) return;
  $("printSheet").innerHTML = sheetHtml(r);
  document.body.classList.add("print-form");
  window.print();
});

window.addEventListener("afterprint", function () {
  document.body.classList.remove("print-form");
});

$("csvBtn").addEventListener("click", function () {
  const list = filtered();
  if (list.length === 0) { alert("Nothing to export."); return; }

  const header = ["Ref No", "Status", "Submitted", "School Year", "LRN", "Grade", "Strand",
                  "Last Name", "First Name", "Middle Name", "Birthdate", "Sex",
                  "Current Address", "Father", "Mother", "Guardian", "SNEd", "Category"];

  function safe(v) {
    let s = String(v === undefined || v === null ? "" : v);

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
