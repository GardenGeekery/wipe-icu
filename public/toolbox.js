// Pure text-scrubbing and filename helpers (no DOM) — shared by the tools
// page and the test suite. Patterns only: known false-negative limits are
// disclosed in the UI copy, never hidden.

export const SCRUB_TYPES = { email: true, phone: true, card: true, token: true, urlquery: true };

export function scrubText(input, { names = [], types = SCRUB_TYPES } = {}) {
  let out = String(input || "");
  let count = 0;
  const swap = (re, transform) => {
    out = out.replace(re, (...args) => {
      const replacement = typeof transform === "function" ? transform(...args) : transform;
      if (replacement !== args[0]) count++;
      return replacement;
    });
  };
  if (types.email) swap(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[email]");
  if (types.card) swap(/\b(?:\d[ -]?){13,19}\b/g, (m) => {
    const d = m.replace(/\D/g, "");
    let s = 0, alt = false;
    for (let i = d.length - 1; i >= 0; i--) { let n = +d[i]; if (alt) { n *= 2; if (n > 9) n -= 9; } s += n; alt = !alt; }
    return s % 10 === 0 ? "[card]" : m;
  });
  if (types.phone) swap(/(?:\+?1[\s.-]?)?(?:\(\d{3}\)\s?|\d{3}[\s.-])\d{3}[\s.-]\d{4}\b/g, "[phone]");
  if (types.urlquery) swap(/([?&](?:token|key|secret|password|auth|session|code|sig|signature)=)[^&\s"']+/gi, (_m, p1) => `${p1}[redacted]`);
  if (types.token) swap(/\b[A-Za-z0-9_\-]{32,}\b/g, "[token]");
  for (const n of names.map((s) => s.trim()).filter(Boolean)) {
    const re = new RegExp(n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
    swap(re, "[name]");
  }
  return { text: out, count };
}

export function tidyName(name) {
  let base = String(name || "").trim();
  const m = base.match(/^(.+?)(\.[A-Za-z0-9]{1,10})$/);
  let ext = "";
  if (m) { base = m[1]; ext = m[2].toLowerCase(); }
  base = base
    .replace(/^IMG[_-]\d{8}[_-]\d{6}/i, "photo")
    .replace(/^DSC[_-]?\d+/i, "photo")
    .replace(/^Screenshot[\s_-]*\d{4}-\d{2}-\d{2}.*$/i, "screenshot")
    .replace(/^image\d+/i, "image")
    .replace(/[^A-Za-z0-9-_]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  if (!base) base = "file";
  return base + ext;
}
