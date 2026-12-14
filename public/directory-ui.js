import { renderChrome, $, $$, esc, store, save } from "/shared.js";
import { ACCOUNTS, BROKERS, BROKER_LETTER } from "/directory-data.js";

renderChrome("directories");
let doneAccounts = store("deleted-accounts", {});
let doneBrokers = store("broker-optouts", {});

function setTab(which) {
  const acc = which === "accounts";
  $("#tabAccounts").setAttribute("aria-pressed", String(acc));
  $("#tabBrokers").setAttribute("aria-pressed", String(!acc));
  $("#accountsPanel").hidden = !acc;
  $("#brokersPanel").hidden = acc;
}
$("#tabAccounts").addEventListener("click", () => setTab("accounts"));
$("#tabBrokers").addEventListener("click", () => setTab("brokers"));

// ---- Accounts ----
const cats = [...new Set(ACCOUNTS.map((a) => a.cat))].sort();
$("#acctCat").innerHTML = `<option value="">All categories</option>` + cats.map((c) => `<option>${esc(c)}</option>`).join("");

function renderAccounts() {
  const q = $("#acctSearch").value.trim().toLowerCase();
  const cat = $("#acctCat").value;
  const diff = $("#acctDiff").value;
  const rows = ACCOUNTS.filter((a) => {
    if (q && !`${a.name} ${a.cat}`.toLowerCase().includes(q)) return false;
    if (cat && a.cat !== cat) return false;
    if (diff === "todo" ? doneAccounts[a.id] : diff && a.difficulty !== diff) return false;
    return true;
  });
  $("#acctCount").textContent = `${rows.length} service(s) shown · ${Object.values(doneAccounts).filter(Boolean).length} marked deleted (saved on this device)`;
  $("#acctList").innerHTML = rows.length ? rows.map((a) => `
    <div class="dir-item">
      <div style="flex:1 1 60%">
        <label style="margin:0;font-size:1.05rem"><input type="checkbox" data-done-acct="${a.id}" ${doneAccounts[a.id] ? "checked" : ""} style="width:20px;height:20px;accent-color:var(--teal);vertical-align:-3px"> <strong>${esc(a.name)}</strong></label>
        <div class="meta">${esc(a.cat)} · <span class="diff-${a.difficulty}">${a.difficulty}</span> · verified ${esc(a.verified)}</div>
        <p class="muted small" style="margin:6px 0 0">${esc(a.note)}</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <a class="btn small" href="${esc(a.deleteUrl)}" rel="noopener" target="_blank">Delete account ↗</a>
        ${a.exportUrl ? `<a class="btn ghost small" href="${esc(a.exportUrl)}" rel="noopener" target="_blank">Download my data ↗</a>` : ""}
      </div>
    </div>`).join("") : `<p class="muted">No services match. Try a shorter search.</p>`;
  $$("#acctList [data-done-acct]").forEach((cb) => cb.addEventListener("change", () => {
    doneAccounts[cb.dataset.doneAcct] = cb.checked;
    save("deleted-accounts", doneAccounts);
    renderAccounts();
  }));
}
["input", "change"].forEach((ev) => {
  $("#acctSearch").addEventListener(ev, renderAccounts);
  $("#acctCat").addEventListener(ev, renderAccounts);
  $("#acctDiff").addEventListener(ev, renderAccounts);
});

// ---- Brokers ----
function renderBrokers() {
  const q = $("#brokerSearch").value.trim().toLowerCase();
  const rows = BROKERS.filter((b) => !q || `${b.name} ${b.type}`.toLowerCase().includes(q));
  $("#brokerCount").textContent = `${rows.length} broker(s) · ${Object.values(doneBrokers).filter(Boolean).length} opted out (saved on this device)`;
  $("#brokerList").innerHTML = rows.length ? rows.map((b) => `
    <div class="dir-item">
      <div style="flex:1 1 60%">
        <label style="margin:0;font-size:1.05rem"><input type="checkbox" data-done-broker="${b.id}" ${doneBrokers[b.id] ? "checked" : ""} style="width:20px;height:20px;accent-color:var(--teal);vertical-align:-3px"> <strong>${esc(b.name)}</strong></label>
        <div class="meta">${esc(b.type)} · verified ${esc(b.verified)}</div>
        <p class="muted small" style="margin:6px 0 0">${esc(b.note)}</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <a class="btn small" href="${esc(b.optOutUrl)}" rel="noopener" target="_blank">Official opt-out ↗</a>
        ${b.email ? `<a class="btn ghost small" href="mailto:${esc(b.email)}?subject=${encodeURIComponent("Personal information erasure / opt-out request")}">Email privacy team</a>` : ""}
        <button type="button" class="btn ghost small" data-letter="${b.id}">Draft letter</button>
      </div>
    </div>`).join("") : `<p class="muted">No brokers match.</p>`;
  $$("#brokerList [data-done-broker]").forEach((cb) => cb.addEventListener("change", () => {
    doneBrokers[cb.dataset.doneBroker] = cb.checked;
    save("broker-optouts", doneBrokers);
    renderBrokers();
  }));
  $$("#brokerList [data-letter]").forEach((btn) => btn.addEventListener("click", () => {
    $("#letterBroker").value = btn.dataset.letter;
    updateLetter();
    $("#letterBroker").scrollIntoView({ behavior: "smooth" });
  }));
}
$("#brokerSearch").addEventListener("input", renderBrokers);

$("#letterBroker").innerHTML = BROKERS.map((b) => `<option value="${b.id}">${esc(b.name)}</option>`).join("");
function currentBroker() { return BROKERS.find((b) => b.id === $("#letterBroker").value) || BROKERS[0]; }
function updateLetter() {
  const b = currentBroker();
  const p = {
    name: $("#letterName").value.trim(),
    city: $("#letterCity").value.trim(),
    email: $("#letterEmail").value.trim(),
    region: $("#letterRegion").value,
  };
  const letter = BROKER_LETTER(b, p);
  $("#letterOut").textContent = letter;
  const mailBtn = $("#mailtoBtn");
  if (b.email) {
    mailBtn.hidden = false;
    mailBtn.href = `mailto:${b.email}?subject=${encodeURIComponent("Personal information erasure / opt-out request")}&body=${encodeURIComponent(letter)}`;
  } else mailBtn.hidden = true;
  $("#letterNote").textContent = b.email
    ? `${b.name} publishes a privacy email — the mailto button opens your own email app with the letter prefilled. Nothing is sent by Wipe.icu.`
    : `${b.name} has no published privacy email in our directory — use their opt-out form, or copy this letter into their contact form.`;
}
["letterName", "letterCity", "letterEmail", "letterRegion", "letterBroker"].forEach((id) => {
  $("#" + id).addEventListener("input", updateLetter);
  $("#" + id).addEventListener("change", updateLetter);
});
$("#copyLetterBtn").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText($("#letterOut").textContent);
    $("#letterNote").textContent = "Letter copied. Double-check the broker's official opt-out page before sending — forms beat emails where offered.";
  } catch { $("#letterNote").textContent = "Copy unavailable here — select the letter text and copy manually."; }
});

renderAccounts();
renderBrokers();
updateLetter();
if (location.hash === "#brokers") setTab("brokers");
