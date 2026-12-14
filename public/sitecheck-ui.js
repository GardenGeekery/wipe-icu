import { renderChrome, $, esc, banner } from "/shared.js";

renderChrome("site");

function badgeFor(status) {
  return status === "pass" ? '<span class="badge pass">Pass</span>'
    : status === "warn" ? '<span class="badge warn">Warn</span>'
    : '<span class="badge fail">Fail</span>';
}

$("#siteForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const url = $("#siteUrl").value.trim();
  const err = $("#siteError"), out = $("#siteResult"), btn = $("#siteBtn");
  banner(err, "err", "");
  if (!url) { banner(err, "err", "Enter a website address first."); return; }
  btn.disabled = true; btn.textContent = "Checking…";
  out.innerHTML = `<p class="muted">Fetching once from our edge… (public pages only — private/local addresses are refused)</p>`;
  try {
    const res = await fetch(`/api/site-check?u=${encodeURIComponent(url)}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      banner(err, "err", data.error || `Check failed (HTTP ${res.status}).`);
      out.innerHTML = data.redirects?.length
        ? `<p class="muted small">Redirects followed before failing: ${data.redirects.map((r) => `${esc(r.status)} ${esc(r.from)} → ${esc(r.to)}`).join("<br>")}</p>` : "";
      return;
    }
    const checks = data.checks.map((c) => `
      <tr><td>${badgeFor(c.status)}</td><td><strong>${esc(c.label)}</strong><br><span class="muted small">${esc(c.detail)}</span>${c.fix ? `<br><span class="small">Fix: ${esc(c.fix)}</span>` : ""}</td></tr>`).join("");
    const signals = (data.signals || []).map((s) => `<p class="banner ${s.severity === "fail" ? "err" : s.severity === "warn" ? "warn" : "ok"}">${esc(s.label)}</p>`).join("");
    const redirects = data.redirects?.length
      ? `<h3>Redirects (${data.redirects.length})</h3>${data.redirects.map((r) => `<p class="small muted">${r.status} ${esc(r.from)} → ${esc(r.to)}</p>`).join("")}` : "";
    out.innerHTML = `
      <div class="result-head">
        <span class="grade">${esc(data.grade)}</span>
        <span class="muted">${esc(data.url)} · HTTP ${data.status} · ${data.ms} ms · ${(data.bodyBytes / 1024).toFixed(1)} KB ${data.https ? "· HTTPS ✓" : "· <strong style='color:var(--red)'>plain HTTP ✗</strong>"}</span>
      </div>
      <p>${esc(data.summary)}</p>
      ${signals}
      <table><thead><tr><th>Status</th><th>Check</th></tr></thead><tbody>${checks}</tbody></table>
      ${redirects}
      <p class="muted small">Triage only — login-walled pages, content quality and real-user speed need a <a href="https://siteserf.com" rel="noopener">deep SiteSerf scan</a>. Want these fixed? <a href="https://webmendr.com" rel="noopener">WebMendr repairs &amp; maintains sites →</a></p>`;
  } catch {
    banner(err, "err", "Network error reaching the checker. Try again in a moment.");
    out.innerHTML = "";
  } finally {
    btn.disabled = false; btn.textContent = "Run vitals";
  }
});

$("#dnsForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const d = $("#dnsDomain").value.trim();
  const err = $("#dnsError"), out = $("#dnsResult"), btn = $("#dnsBtn");
  banner(err, "err", "");
  if (!d) { banner(err, "err", "Enter a domain first."); return; }
  btn.disabled = true; btn.textContent = "Looking up…";
  out.innerHTML = `<p class="muted">Querying public DNS…</p>`;
  try {
    const res = await fetch(`/api/dns?d=${encodeURIComponent(d)}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) { banner(err, "err", data.error || "Lookup failed."); out.innerHTML = ""; return; }
    const types = ["A", "AAAA", "CNAME", "MX", "NS", "TXT", "CAA"];
    const sections = types.map((t) => {
      const recs = data.records[t];
      if (!recs) return `<tr><td><strong>${t}</strong></td><td class="muted">— none —</td></tr>`;
      return `<tr><td><strong>${t}</strong></td><td>${recs.map((r) => `${esc(r.value)}${r.ttl != null ? ` <span class="muted">(TTL ${r.ttl}s)</span>` : ""}`).join("<br>")}</td></tr>`;
    }).join("");
    const notes = (data.notes || []).map((n) => `<p class="banner warn">${esc(n)}</p>`).join("");
    out.innerHTML = `<h3>${esc(data.domain)}</h3>${notes}<table><thead><tr><th>Type</th><th>Records</th></tr></thead><tbody>${sections}</tbody></table>
      <p class="muted small">MX without SPF/DMARC TXT = forgeable domain mail. No A/AAAA = domain points nowhere. TTLs are cache lifetimes, not expiry dates.</p>`;
  } catch {
    banner(err, "err", "Network error during DNS lookup.");
    out.innerHTML = "";
  } finally {
    btn.disabled = false; btn.textContent = "Look up DNS";
  }
});
