import { renderChrome, $, esc } from "/shared.js";

renderChrome("browser");

const rows = [];
function add(label, value, verdict, advice) {
  rows.push({ label, value: String(value), verdict, advice });
}

async function storageAccessProbe() {
  if (!document.hasStorageAccess) return "API not available in this browser";
  try {
    // NOTE: hasStorageAccess without a user gesture may return false even
    // when third-party cookies are allowed; present it as such.
    return await document.hasStorageAccess() ? "granted (this site may currently access storage)" : "not granted / partitioned";
  } catch { return "blocked or unavailable"; }
}

function webglRenderer() {
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl") || c.getContext("experimental-webgl");
    if (!gl) return "WebGL unavailable";
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "WebGL present (renderer masked)";
  } catch { return "WebGL blocked"; }
}

async function run() {
  rows.length = 0;
  const nav = navigator;
  add("Do Not Track (DNT)", nav.doNotTrack === "1" ? "on (1)" : nav.doNotTrack === "0" ? "off (0)" : "not set / not reported",
    nav.doNotTrack === "1" ? "pass" : "info",
    "Being honest: most trackers ignore DNT. What matters legally is Global Privacy Control (below) — DNT is mostly a legacy preference.");
  add("Global Privacy Control", nav.globalPrivacyControl ? "ON — signaling opt-out of sale/share" : "off / not supported",
    nav.globalPrivacyControl ? "pass" : "warn",
    nav.globalPrivacyControl ? "California/Colorado-class laws require honoring this. Good posture." : "Enable in browser privacy settings where offered (Firefox/Brave/DuckDuckGo).");
  add("Cookies in this browser", nav.cookieEnabled ? "enabled" : "disabled/blocked",
    nav.cookieEnabled ? "info" : "warn",
    nav.cookieEnabled ? "Normal for the modern web — what matters is third-party cookie policy (below) and site-by-site control." : "Disabled cookies confirms a hardened setup (or private-mode restrictions). Expect breakage on logins.");
  add("Third-party storage access", await storageAccessProbe(), "info",
    "Partitioned/not-granted is the modern default and limits cross-site tracking. 'Granted' here only describes this site's current access.");
  add("Language & timezone", `${(nav.languages || []).join(", ") || nav.language || "?"} · ${Intl.DateTimeFormat().resolvedOptions().timeZone}`,
    "info", "Language + timezone + screen size together narrow you to a small anonymity set. VPNs shift timezone/IP but not language — consistency beats perfection.");
  add("Screen (CSS pixels)", `${screen.width}×${screen.height} @${window.devicePixelRatio}x`, "info",
    "Common sizes blend in; exotic resolutions/zooms stand out. Nothing to fix on a standard display.");
  add("CPU cores reported", String(nav.hardwareConcurrency || "?"), "info",
    "A coarse fingerprint input. Masking it breaks little, but few browsers do — don't contort your setup for this alone.");
  add("Device memory (where reported)", nav.deviceMemory ? `~${nav.deviceMemory} GB` : "not reported (Firefox/Safari omit this)", "info",
    "Chrome reports a coarse bucket. Absence is fine — it's a fingerprint input either way.");
  add("WebGL renderer", webglRenderer(), "info",
    "Your GPU model is a strong fingerprint component. Masked/unavailable = better; it also means some graphics-heavy sites degrade.");
  add("Touch support", `maxTouchPoints: ${nav.maxTouchPoints}`, "info",
    "Explains hybrid-laptop/phone form factors to sites — expected on touch devices.");
  add("Referrer sent to this tool from the checkup", document.referrer ? "a referrer was present on arrival" : "no referrer (direct / stripped)", "info",
    "Shows how much arrival context pages receive by default. Wipe.icu sends strict-origin-when-cross-origin, so we never leak your full path outbound.");

  $("#results").innerHTML = `
    <div class="tool">
      <h2 style="margin-top:0">Live signals from this browser</h2>
      <table><thead><tr><th>Signal</th><th>What sites see</th><th>Verdict</th><th>What it means</th></tr></thead>
      <tbody>${rows.map((r) => `<tr><td><strong>${esc(r.label)}</strong></td><td>${esc(r.value)}</td><td><span class="badge ${r.verdict}">${r.verdict}</span></td><td class="muted">${esc(r.advice)}</td></tr>`).join("")}</tbody></table>
      <p class="small muted">Collected ${new Date().toLocaleString()} · nothing left this tab. Canvas/audio fingerprinting probes are deliberately excluded — they're also the noisiest signals to interpret honestly.</p>
    </div>`;
  $("#copyBtn").hidden = false;
}

$("#runBtn").addEventListener("click", run);
$("#copyBtn").addEventListener("click", async () => {
  const text = ["WIPE.ICU BROWSER PRIVACY CHECK", ...rows.map((r) => `${r.label}: ${r.value} [${r.verdict}] — ${r.advice}`)].join("\n");
  try { await navigator.clipboard.writeText(text); $("#copyNote").textContent = "Copied."; }
  catch { $("#copyNote").textContent = "Copy unavailable — select the table text manually."; }
});
