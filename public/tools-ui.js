import { renderChrome, $, $$ } from "/shared.js";
import { scrubText, tidyName } from "/toolbox.js";

renderChrome("tools");

// ---------- Text scrubber ----------
const scrubToggles = { email: true, phone: true, card: true, token: true, urlquery: true };
$$("[data-scrub-toggle]").forEach((b) => b.addEventListener("click", () => {
  const k = b.dataset.scrubToggle;
  scrubToggles[k] = !scrubToggles[k];
  b.setAttribute("aria-pressed", String(scrubToggles[k]));
}));

// scrubText/tidyName live in /toolbox.js (pure, unit-tested).

$("#scrubBtn").addEventListener("click", () => {
  const input = $("#scrubInput").value;
  const names = $("#scrubNames").value.split("\n");
  if (!input.trim()) { $("#scrubWarn").hidden = false; $("#scrubWarn").textContent = "Paste some text first."; return; }
  const { text, count } = scrubText(input, { names, types: scrubToggles });
  $("#scrubOutput").value = text;
  const warn = $("#scrubWarn");
  warn.hidden = count === 0;
  warn.textContent = count === 0
    ? "Nothing matched the enabled patterns. That does NOT prove the text is safe — narrative details (places, relationships, rare combinations) aren't patterns. Read it end-to-end before sharing."
    : `Redacted ${count} item(s). Patterns only — read the output; stories can identify people without any email or phone present.`;
  $("#scrubNote").textContent = "Scrubbing ran locally. Nothing was sent anywhere.";
});
$("#copyScrubBtn").addEventListener("click", async () => {
  const v = $("#scrubOutput").value;
  if (!v) { $("#scrubNote").textContent = "Scrub something first."; return; }
  try { await navigator.clipboard.writeText(v); $("#scrubNote").textContent = "Copied scrubbed text."; }
  catch { $("#scrubNote").textContent = "Copy unavailable — select the output text manually."; }
});

// ---------- Filename tidy ----------
// tidyName lives in /toolbox.js (pure, unit-tested).

let pendingNames = [];
const nameDrop = $("#nameDrop");
["dragover", "dragenter"].forEach((ev) => nameDrop.addEventListener(ev, (e) => { e.preventDefault(); nameDrop.classList.add("drag"); }));
["dragleave", "drop"].forEach((ev) => nameDrop.addEventListener(ev, (e) => { e.preventDefault(); nameDrop.classList.remove("drag"); }));
nameDrop.addEventListener("drop", (e) => { e.preventDefault(); pendingNames = [...e.dataTransfer.files].map((f) => f.name); renderNames(); });
$("#nameInput").addEventListener("change", (e) => { pendingNames = [...e.target.files].map((f) => f.name); renderNames(); });

function allNames() {
  const pasted = $("#nameList").value.split("\n").map((s) => s.trim()).filter(Boolean);
  return [...pendingNames, ...pasted];
}
function renderNames() {
  const names = allNames();
  const seen = new Map();
  const out = names.map((n) => {
    let t = tidyName(n);
    // De-duplicate: photo.jpg, photo-2.jpg…
    const key = t.toLowerCase();
    const count = (seen.get(key) || 0) + 1;
    seen.set(key, count);
    if (count > 1) t = t.replace(/(\.[^.]+)$/, `-${count}$1`);
    return `${n}  →  ${t}`;
  });
  $("#nameOut").textContent = out.join("\n") || "(no names yet — drop files or paste a list)";
  $("#nameNote").textContent = names.length ? `${names.length} name(s). Renaming guide: apply in Finder/Explorer (select all → Rename), or use the list as a checklist.` : "";
}
$("#nameList").addEventListener("input", renderNames);
$("#tidyBtn").addEventListener("click", renderNames);
$("#copyNamesBtn").addEventListener("click", async () => {
  const v = $("#nameOut").textContent;
  if (v.startsWith("(no names")) { $("#nameNote").textContent = "Add some names first."; return; }
  try { await navigator.clipboard.writeText(v); $("#nameNote").textContent = "Copied mapping."; }
  catch { $("#nameNote").textContent = "Copy unavailable — select manually."; }
});
renderNames();
