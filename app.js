// ==============================================================
//  app.js - the student enrollment form (step by step)
// ==============================================================

import { saveEnrollment, isDemo } from "./db.js";

// ----- little helpers so my code is shorter -----
const $ = function (id) { return document.getElementById(id); };

// gets the checked radio value ("" if wala pang pinili)
function radio(name) {
  const picked = document.querySelector('input[name="' + name + '"]:checked');
  return picked ? picked.value : "";
}

function val(id) {
  return $(id).value.trim();
}

const allSteps = Array.from(document.querySelectorAll(".step"));
let current = 0; // index inside the list of ACTIVE steps

// some steps get skipped (ex: SHS step when Non-Graded)
function activeSteps() {
  return allSteps.filter(function (s) {
    if (s.dataset.only === "graded" && radio("gradeType") === "Non-Graded") return false;
    return true;
  });
}

// ===================== showing the steps =====================
function showStep() {
  const steps = activeSteps();
  if (current > steps.length - 1) current = steps.length - 1;

  allSteps.forEach(function (s) { s.hidden = true; });
  const now = steps[current];
  now.hidden = false;

  // progress bar + labels
  $("stepLabel").textContent = "Step " + (current + 1) + " of " + steps.length;
  $("stepTitle").textContent = now.dataset.title;
  $("bar").style.width = ((current + 1) / steps.length * 100) + "%";

  const isFirst = current === 0;
  const isLast = current === steps.length - 1;
  $("backBtn").style.visibility = isFirst ? "hidden" : "visible";
  $("nextBtn").hidden = isLast;
  $("submitBtn").hidden = !isLast;
  $("formError").textContent = "";

  if (isLast) buildReview();

  $("formCard").scrollIntoView({ behavior: "smooth", block: "start" });
}

// ===================== validation =====================
function validateStep(stepEl) {
  const fields = stepEl.querySelectorAll("input, select");

  for (const f of fields) {
    // skip hidden stuff (ex: the 4Ps box when they said No)
    if (f.offsetParent === null && f.type !== "radio") continue;
    if (f.type === "radio" && f.closest("[hidden]")) continue;

    if (!f.checkValidity()) {
      f.scrollIntoView({ behavior: "smooth", block: "center" });
      f.reportValidity(); // browser shows the little message bubble
      fail("Please check: " + fieldName(f));
      return false;
    }
  }

  // extra checks that HTML can't do alone
  if (stepEl.dataset.title === "School Year & Grade") {
    if (Number($("syEnd").value) !== Number($("syStart").value) + 1) {
      fail("School year should be consecutive, like 2026 - 2027.");
      return false;
    }
  }

  if (stepEl.dataset.title === "Parents / Guardian") {
    const hasContact = val("fContact") || val("mContact") || val("gContact");
    if (!hasContact) {
      fail("Please put at least one contact number.");
      return false;
    }
    if (!(val("mLast") && val("mFirst")) && !(val("gLast") && val("gFirst"))) {
      fail("Please fill out the mother's maiden name (or the legal guardian).");
      return false;
    }
  }

  return true;
}

// finds the label text of a field so the error says WHICH one is wrong
function fieldName(f) {
  if (f.type === "radio") {
    const group = f.closest(".choices");
    if (group && group.previousElementSibling) return group.previousElementSibling.textContent.trim();
    return "a required choice";
  }
  const label = f.closest("label");
  if (label && label.querySelector("span")) return label.querySelector("span").textContent.trim();
  return "a required field";
}

function fail(msg) {
  $("formError").textContent = msg;
  $("formCard").classList.remove("shake");
  void $("formCard").offsetWidth; // restart the animation
  $("formCard").classList.add("shake");
}

// ===================== buttons =====================
$("nextBtn").addEventListener("click", function () {
  const steps = activeSteps();
  if (!validateStep(steps[current])) return;
  current++;
  showStep();
});

$("backBtn").addEventListener("click", function () {
  if (current > 0) current--;
  showStep();
});

// ===================== little features =====================

// auto CAPITAL letters
document.querySelectorAll(".caps").forEach(function (input) {
  input.addEventListener("input", function () {
    const pos = input.selectionStart;
    input.value = input.value.toUpperCase();
    try { input.setSelectionRange(pos, pos); } catch (e) { /* ok lang */ }
  });
});

// LRN: numbers only + counter
$("lrn").addEventListener("input", function () {
  this.value = this.value.replace(/\D/g, "");
  if (this.value.length === 0) $("lrnMsg").textContent = "";
  else if (this.value.length < 12) $("lrnMsg").textContent = this.value.length + "/12 digits";
  else $("lrnMsg").textContent = "✔ good!";
});

// zip / school id / numbers only
["cZip", "pZip", "schoolId"].forEach(function (id) {
  $(id).addEventListener("input", function () {
    this.value = this.value.replace(/\D/g, "");
  });
});

// age calculator
$("birthdate").max = new Date().toISOString().split("T")[0]; // no future birthdays
$("birthdate").addEventListener("change", function () {
  if (!this.value) { $("age").value = ""; return; }
  const born = new Date(this.value);
  const today = new Date();
  let age = today.getFullYear() - born.getFullYear();
  const m = today.getMonth() - born.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < born.getDate())) age--; // hindi pa birthday
  $("age").value = age;
});

// show / hide extra boxes depending on the answer
function watch(name, callback) {
  document.getElementsByName(name).forEach(function (r) {
    r.addEventListener("change", callback);
  });
}
watch("gradeType", function () {
  $("gradeBox").hidden = radio("gradeType") === "Non-Graded";
  $("bar").style.width = ((current + 1) / activeSteps().length * 100) + "%";
  $("stepLabel").textContent = "Step " + (current + 1) + " of " + activeSteps().length;
});
watch("ip", function () { $("ipBox").hidden = radio("ip") !== "Yes"; });
watch("fourps", function () { $("fourpsBox").hidden = radio("fourps") !== "Yes"; });
watch("sameAddr", function () { $("permBox").hidden = radio("sameAddr") !== "No"; });
watch("sned", function () { $("snedBox").hidden = radio("sned") !== "Yes"; });

// today's date for the signature date
function todayString() {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return d.getFullYear() + "-" + mm + "-" + dd;
}
$("signDate").value = todayString();
$("year").textContent = new Date().getFullYear();

// ===================== collecting all the data =====================
function address(prefix) {
  return {
    house: val(prefix + "House"),
    street: val(prefix + "Street"),
    barangay: val(prefix + "Brgy"),
    city: val(prefix + "City"),
    province: val(prefix + "Prov"),
    country: val(prefix + "Country"),
    zip: val(prefix + "Zip")
  };
}

function person(prefix) {
  return {
    last: val(prefix + "Last"),
    first: val(prefix + "First"),
    middle: val(prefix + "Mid"),
    contact: val(prefix + "Contact")
  };
}

function addressText(a) {
  return [a.house, a.street, a.barangay, a.city, a.province, a.country, a.zip]
    .filter(function (x) { return x !== ""; }).join(", ");
}

function nameText(p) {
  if (!p.last && !p.first) return "";
  return (p.last + ", " + p.first + " " + p.middle).trim();
}

function collectData() {
  const graded = radio("gradeType") === "Graded";
  const current = address("c");
  const sameAddr = radio("sameAddr") === "Yes";

  return {
    schoolYear: val("syStart") + "-" + val("syEnd"),
    lrn: val("lrn"),
    gradeType: radio("gradeType"),
    grade: graded ? radio("grade") : "Non-Graded",
    fullName: (val("lastName") + ", " + val("firstName") + " " + val("middleName") + " " + val("extName")).trim(),
    learner: {
      last: val("lastName"), first: val("firstName"), middle: val("middleName"), ext: val("extName"),
      psa: val("psa"), birthdate: val("birthdate"), age: val("age"), sex: radio("sex"),
      pob: val("pob"), religion: val("religion"), tongue: val("tongue"),
      ip: radio("ip"), ipSpecify: radio("ip") === "Yes" ? val("ipSpecify") : "",
      fourps: radio("fourps"), fourpsId: radio("fourps") === "Yes" ? val("fourpsId") : ""
    },
    currentAddress: current,
    permanentSame: sameAddr,
    permanentAddress: sameAddr ? current : address("p"),
    father: person("f"),
    mother: person("m"),
    guardian: person("g"),
    sned: radio("sned"),
    diagnosis: radio("sned") === "Yes" ? radio("diag") : "",
    pwdId: radio("sned") === "Yes" ? radio("pwd") : "",
    returning: {
      lastGrade: val("lastGrade"), lastSY: val("lastSY"),
      lastSchool: val("lastSchool"), schoolId: val("schoolId")
    },
    shs: graded ? { semester: radio("sem"), track: val("track"), strand: val("strand") } : null,
    certifiedBy: val("parentSign"),
    signDate: val("signDate")
  };
}

// ===================== review page =====================
function buildReview() {
  const d = collectData();
  const list = $("reviewList");
  list.innerHTML = "";

  function row(label, value) {
    if (!value) return;
    const wrap = document.createElement("div");
    const dt = document.createElement("dt");
    const dd = document.createElement("dd");
    dt.textContent = label;
    dd.textContent = value;
    wrap.appendChild(dt);
    wrap.appendChild(dd);
    list.appendChild(wrap);
  }

  row("School Year", d.schoolYear);
  row("LRN", d.lrn || "(none yet)");
  row("Grade Level", d.gradeType === "Graded" ? "Grade " + d.grade : "Non-Graded (SNEd)");
  if (d.shs) row("Track / Strand", d.shs.semester + " Sem · " + d.shs.track + " · " + d.shs.strand);
  row("Learner", d.fullName);
  row("Birthdate", d.learner.birthdate + " (Age " + d.learner.age + ")");
  row("Sex", d.learner.sex);
  row("Current Address", addressText(d.currentAddress));
  row("Father", nameText(d.father) + (d.father.contact ? " · " + d.father.contact : ""));
  row("Mother (maiden)", nameText(d.mother) + (d.mother.contact ? " · " + d.mother.contact : ""));
  row("Legal Guardian", nameText(d.guardian) + (d.guardian.contact ? " · " + d.guardian.contact : ""));
  row("SNEd", d.sned === "Yes" ? "Yes — " + d.diagnosis : "No");
}

// ===================== submit =====================
$("enrollForm").addEventListener("submit", async function (e) {
  e.preventDefault();

  const steps = activeSteps();
  if (!validateStep(steps[current])) return;

  const btn = $("submitBtn");
  btn.disabled = true;
  btn.textContent = "Sending...";

  try {
    const refNo = await saveEnrollment(collectData());
    showSuccess(refNo);
  } catch (err) {
    console.error(err);
    fail("Hindi na-send. Check your internet and try again.");
    btn.disabled = false;
    btn.textContent = "Submit Enrollment ✔";
  }
});

function showSuccess(refNo) {
  $("formCard").hidden = true;
  $("successCard").hidden = false;
  $("refNo").textContent = refNo;
  window.scrollTo({ top: 0, behavior: "smooth" });
  confetti();
  if (isDemo) {
    console.log("DEMO MODE: saved only in this browser.");
  }
}

// little confetti burst (green + gold, of course)
function confetti() {
  const colors = ["#d4a017", "#f5cf5a", "#138a4d", "#0b5d34", "#ffffff"];
  for (let i = 0; i < 60; i++) {
    const piece = document.createElement("div");
    piece.className = "confetti";
    piece.style.left = Math.random() * 100 + "vw";
    piece.style.background = colors[Math.floor(Math.random() * colors.length)];
    piece.style.animationDuration = 2 + Math.random() * 2.5 + "s";
    piece.style.animationDelay = Math.random() * 0.8 + "s";
    document.body.appendChild(piece);
    setTimeout(function () { piece.remove(); }, 6000);
  }
}

$("printBtn").addEventListener("click", function () { window.print(); });
$("againBtn").addEventListener("click", function () { location.reload(); });

// start!
showStep();
