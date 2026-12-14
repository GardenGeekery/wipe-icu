import { renderChrome, $, $$, esc, store, save, banner } from "/shared.js";
import { QUESTIONS, buildCheckupReport } from "/checkup-data.js";

renderChrome("checkup");
let answers = store("checkup", {});

const wrap = $("#questions");
wrap.innerHTML = QUESTIONS.map((q, i) => `
  <fieldset class="q">
    <legend>${i + 1}. ${esc(q.text)} <span class="badge info">${esc(q.area)}</span></legend>
    <div class="opts" role="radiogroup" aria-label="${esc(q.text)}">
      ${[["yes", "Yes"], ["partial", "Partially"], ["no", "No"]].map(([v, l]) => `
        <label><input type="radio" name="q-${q.id}" value="${v}" ${answers[q.id] === v ? "checked" : ""}> ${l}</label>`).join("")}
    </div>
  </fieldset>`).join("");

$$("#questions input[type=radio]").forEach((r) => r.addEventListener("change", () => {
  answers[r.name.slice(2)] = r.value;
  save("checkup", answers);
  banner($("#formError"), "err", "");
}));

function showReport() {
  const missing = QUESTIONS.filter((q) => !answers[q.id]);
  if (missing.length) {
    banner($("#formError"), "err", `${missing.length} question(s) unanswered — “partially” is a perfectly good answer. First unanswered: “${missing[0].text}”`);
    $(`input[name="q-${missing[0].id}"]`)?.focus();
    return;
  }
  banner($("#formError"), "err", "");
  const report = buildCheckupReport(answers);
  $("#reportBox").hidden = false;
  $("#verdictBox").textContent = report.verdict;
  $("#areaTable").innerHTML = `<table><thead><tr><th>Area</th><th>Healthy</th><th>Partial</th><th>Gaps</th></tr></thead><tbody>
    ${Object.entries(report.byArea).map(([a, b]) => `<tr><td>${esc(a)}</td><td>${b.yes}</td><td>${b.partial}</td><td>${b.no}</td></tr>`).join("")}
    </tbody></table>`;
  $("#fixList").innerHTML = report.gaps.length
    ? report.gaps.map((g) => `<li style="margin:10px 0"><strong>${esc(g.text)}</strong> <span class="badge ${g.level === "gap" ? "fail" : "warn"}">${g.level === "gap" ? "gap" : "partial"}</span><br><span class="muted">${esc(g.fix)}</span></li>`).join("")
    : `<li>No gaps found. Re-run in six months — protections decay as services change.</li>`;
  $("#reportText").textContent = report.text;
  $("#reportBox").scrollIntoView({ behavior: "smooth" });
}

$("#reportBtn").addEventListener("click", showReport);
$("#resetBtn").addEventListener("click", () => {
  answers = {};
  save("checkup", answers);
  $$("#questions input[type=radio]").forEach((r) => { r.checked = false; });
  $("#reportBox").hidden = true;
  banner($("#formError"), "err", "");
});
$("#copyReportBtn").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText($("#reportText").textContent);
    $("#copyNote").textContent = "Copied. Paste it somewhere private — reports name your gaps, treat them like medical records.";
  } catch { $("#copyNote").textContent = "Copy unavailable here — use Print instead."; }
});
$("#printReportBtn").addEventListener("click", () => window.print());
