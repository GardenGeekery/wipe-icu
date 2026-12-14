import { renderChrome, $, $$, esc, store, save } from "/shared.js";
import { TRIAGE_FLOWS, buildPlan } from "/triage.js";

renderChrome("firstaid");

let state = { flowId: null, step: 0, answers: {}, done: {} };
try { const s = store("triage", null); if (s && s.flowId) state = { ...state, ...s }; } catch {}

const grid = $("#symptomGrid");
grid.innerHTML = TRIAGE_FLOWS.map((f) => `
  <button type="button" class="vital" style="text-align:left;cursor:pointer;font:inherit;color:inherit" data-flow="${f.id}" role="listitem" aria-pressed="false">
    <div class="vlabel">Symptom</div>
    <div class="vvalue" style="font-size:1.15rem">${esc(f.title)}</div>
    <p>${esc(f.blurb)}</p>
  </button>`).join("");

function persist() { save("triage", state); }

function showWizard() {
  const flow = TRIAGE_FLOWS.find((f) => f.id === state.flowId);
  const wz = $("#wizard");
  wz.hidden = !flow;
  if (!flow) { $("#planBox").hidden = true; return; }
  $$("#symptomGrid [data-flow]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.flow === flow.id)));
  $("#wzTitle").textContent = flow.title;
  const total = flow.questions.length;
  const q = flow.questions[state.step];
  $("#wzProgress").textContent = total ? `Question ${state.step + 1} of ${total}` : "";
  $("#wzBar").style.width = `${total ? ((state.step + 1) / total) * 100 : 100}%`;
  $("#wzBack").disabled = state.step === 0;
  $("#wzNext").textContent = state.step >= total - 1 ? "See my repair plan" : "Continue";
  if (!q) { renderPlan(flow); return; }
  $("#planBox").hidden = true;
  $("#wzBody").innerHTML = `
    <p style="font-weight:700;font-size:1.1rem">${esc(q.text)}</p>
    <div role="radiogroup" aria-label="${esc(q.text)}">
      ${q.options.map((o) => `
        <label style="display:flex;gap:10px;align-items:flex-start;margin:10px 0;font-weight:500;cursor:pointer">
          <input type="radio" name="wz-${q.key}" value="${esc(o.v)}" ${state.answers[q.key] === o.v ? "checked" : ""} style="width:20px;height:20px;margin-top:2px;accent-color:var(--teal)">
          <span>${esc(o.l)}</span>
        </label>`).join("")}
    </div>`;
  $$("#wzBody input[type=radio]").forEach((r) => r.addEventListener("change", () => {
    state.answers[q.key] = r.value; persist();
  }));
}

function renderPlan(flow) {
  const plan = buildPlan(flow.id, state.answers);
  const box = $("#planBox");
  box.hidden = false;
  $("#planDiagnosis").textContent = plan.diagnosis;
  const doneKey = `plan:${flow.id}`;
  const done = state.done[doneKey] || {};
  const renderList = () => {
    $("#planSteps").innerHTML = plan.steps.map((s, i) => `
      <li class="${done[i] ? "done" : ""}">
        <input type="checkbox" data-step="${i}" ${done[i] ? "checked" : ""} aria-label="Mark step ${i + 1} complete: ${esc(s.title)}">
        <div>
          <div class="step-title">${esc(s.title)}</div>
          <div class="step-detail">${esc(s.detail)}</div>
          ${s.href ? `<p style="margin:6px 0 0"><a href="${esc(s.href)}" ${/^https?:/.test(s.href) ? 'rel="noopener"' : ""}>${esc(s.hrefLabel || "Open")} →</a></p>` : ""}
        </div>
      </li>`).join("");
    const n = Object.values(done).filter(Boolean).length;
    $("#planBar").style.width = `${plan.steps.length ? (n / plan.steps.length) * 100 : 0}%`;
    $("#planCount").textContent = `${n} of ${plan.steps.length} steps done`;
    $$("#planSteps input[type=checkbox]").forEach((cb) => cb.addEventListener("change", () => {
      done[cb.dataset.step] = cb.checked;
      state.done[doneKey] = done; persist(); renderList();
    }));
  };
  renderList();
  $("#copyPlanBtn").onclick = async () => {
    const text = [`WIPE.ICU REPAIR PLAN — ${flow.title}`, plan.diagnosis, "",
      ...plan.steps.map((s, i) => `${done[i] ? "[x]" : "[ ]"} ${s.title}\n    ${s.detail}`)].join("\n");
    try { await navigator.clipboard.writeText(text); $("#copyNote").textContent = "Copied — paste it anywhere private (or seal it with WipeGripe)."; }
    catch { $("#copyNote").textContent = "Copy failed in this browser — use Print instead."; }
  };
  $("#printPlanBtn").onclick = () => window.print();
  box.scrollIntoView({ behavior: "smooth", block: "start" });
}

grid.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-flow]");
  if (!btn) return;
  state = { flowId: btn.dataset.flow, step: 0, answers: {}, done: state.done };
  persist(); showWizard();
  $("#wizard").scrollIntoView({ behavior: "smooth" });
});

$("#wzBack").addEventListener("click", () => { state.step = Math.max(0, state.step - 1); persist(); showWizard(); });
$("#wzNext").addEventListener("click", () => {
  const flow = TRIAGE_FLOWS.find((f) => f.id === state.flowId);
  if (!flow) return;
  const q = flow.questions[state.step];
  if (q && !state.answers[q.key]) {
    $("#wzBody").insertAdjacentHTML("afterbegin", `<div class="banner warn" role="alert">Pick an answer to continue.</div>`);
    return;
  }
  if (state.step >= flow.questions.length - 1) { state.step = flow.questions.length; }
  else state.step++;
  persist(); showWizard();
});
$("#wzRestart").addEventListener("click", () => {
  state = { flowId: null, step: 0, answers: {}, done: state.done };
  persist(); showWizard();
  $$("#symptomGrid [data-flow]").forEach((b) => b.setAttribute("aria-pressed", "false"));
});

if (state.flowId) showWizard();
