// Shared chrome + tiny helpers. No network calls.
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function store(key, fallback) {
  try {
    const raw = localStorage.getItem(`wipeicu:${key}`);
    return raw == null ? fallback : JSON.parse(raw);
  } catch { return fallback; }
}
export function save(key, value) {
  try { localStorage.setItem(`wipeicu:${key}`, JSON.stringify(value)); } catch { /* private mode */ }
}

export function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export function banner(el, kind, msg) {
  if (!el) return;
  el.hidden = !msg;
  el.className = `banner ${kind || ""}`;
  el.textContent = msg || "";
}

const NAV = [
  ["Triage", "/", "first aid"],
  ["Metadata", "/metadata.html", "cleanup"],
  ["Checkup", "/checkup.html", "checkup"],
  ["Directories", "/directory.html", "directories"],
  ["Site vitals", "/site-check.html", "site"],
  ["Browser check", "/browser-check.html", "browser"],
  ["Tools", "/tools.html", "tools"],
  ["Guides", "/guides.html", "guides"],
];

export function renderChrome(current) {
  const existing = document.querySelector("header.site-header");
  if (existing) {
    // Static header already in the HTML (home page, for no-JS crawlers): keep
    // it instead of injecting a duplicate, and only sync aria-current by href.
    const match = NAV.find(([, , key]) => key === current);
    if (match) {
      existing.querySelectorAll("nav.mainnav a").forEach((a) => {
        if (a.getAttribute("href") === match[1]) a.setAttribute("aria-current", "page");
        else a.removeAttribute("aria-current");
      });
    }
  } else {
    const header = document.createElement("header");
    header.className = "site-header";
    header.innerHTML = `
    <div class="nav">
      <a class="skip" href="#main">Skip to main content</a>
      <a class="brand" href="/"><span class="brand-mark" aria-hidden="true">✚</span>Wipe<span class="icu">.icu</span></a>
      <nav class="mainnav" aria-label="Main navigation">
        ${NAV.map(([label, href, key]) => `<a href="${href}"${key === current ? ' aria-current="page"' : ""}>${label}</a>`).join("")}
      </nav>
    </div>`;
    document.body.prepend(header);
  }

  const footer = document.createElement("footer");
  footer.innerHTML = `
    <div class="container cols">
      <div>
        <h3>Wipe.icu</h3>
        <p>Web, Information, Privacy &amp; Erasure — the intensive care unit for your digital life. Tools run in your browser wherever possible; nothing here needs an account.</p>
      </div>
      <div>
        <h3>Departments</h3>
        <p><a href="/#triage">Triage (start here)</a><br><a href="/checkup.html">Digital health checkup</a><br><a href="/guides.html">Recovery guides</a></p>
      </div>
      <div>
        <h3>Related, only when useful</h3>
        <p><a href="https://wipe.gripe" rel="noopener">WipeGripe</a> — sealed notes that wipe themselves (share findings privately)<br>
        <a href="https://siteserf.com" rel="noopener">SiteSerf</a> — deep website scans &amp; monitoring<br>
        <a href="https://webmendr.com" rel="noopener">WebMendr</a> — website repair &amp; maintenance</p>
      </div>
      <div>
        <h3>Trust</h3>
        <p><a href="/privacy.html">Privacy &amp; method</a><br>Local-first · No accounts · No tracking in v1</p>
        <p>© <span id="year"></span> Wipe.icu</p>
      </div>
    </div>`;
  document.body.appendChild(footer);
  const y = document.getElementById("year");
  if (y) y.textContent = String(new Date().getFullYear());
}
