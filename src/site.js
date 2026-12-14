// Pure analysis of a fetched page's headers/body sample. No I/O — unit tested.

export function analyzeHeaders(headers, finalUrl) {
  const h = (k) => (k in headers ? String(headers[k]) : null);
  const checks = [];
  const push = (id, label, status, detail, fix) => checks.push({ id, label, status, detail, fix });

  const csp = h("content-security-policy");
  if (!csp) push("csp", "Content-Security-Policy", "missing", "No CSP header — scripts injected via a flaw can run freely.", "Add a CSP header; start with a report-only policy, then enforce.");
  else if (/unsafe-(inline|eval)/.test(csp)) push("csp", "Content-Security-Policy", "warn", "CSP present but permissive (unsafe-inline/unsafe-eval).", "Move inline scripts/styles to files and drop unsafe-* where feasible.");
  else push("csp", "Content-Security-Policy", "pass", "CSP present without unsafe-inline/unsafe-eval.", null);

  const hsts = h("strict-transport-security");
  if (finalUrl.startsWith("https:")) {
    if (!hsts) push("hsts", "HTTPS strict transport (HSTS)", "warn", "HTTPS is live but no HSTS — first-visit downgrade (SSL-strip) is possible.", "Add Strict-Transport-Security once HTTPS is stable everywhere.");
    else if (/max-age=\d+/i.test(hsts)) push("hsts", "HTTPS strict transport (HSTS)", "pass", String(hsts), null);
    else push("hsts", "HTTPS strict transport (HSTS)", "warn", "HSTS value looks malformed.", "Use max-age of at least 31536000.");
  } else {
    push("hsts", "HTTPS strict transport (HSTS)", "fail", "Site served over plain HTTP — traffic and logins can be read or altered in transit.", "Serve HTTPS (Cloudflare Universal SSL is free) and redirect HTTP → HTTPS.");
  }

  const xfo = h("x-frame-options");
  const frameAncestors = csp && /frame-ancestors\s+('none'|'self')/i.test(csp);
  if (xfo || frameAncestors) push("xfo", "Clickjacking protection", "pass", xfo || "CSP frame-ancestors present.", null);
  else push("xfo", "Clickjacking protection", "warn", "No X-Frame-Options or CSP frame-ancestors — the page can be framed by other sites.", "Add X-Frame-Options: DENY (or SAMEORIGIN), or CSP frame-ancestors 'self'.");

  const nosniff = h("x-content-type-options");
  if (nosniff && /nosniff/i.test(nosniff)) push("nosniff", "MIME sniffing protection", "pass", "X-Content-Type-Options: nosniff.", null);
  else push("nosniff", "MIME sniffing protection", "warn", "Missing nosniff — browsers may sniff content types and misrender uploads.", "Add X-Content-Type-Options: nosniff.");

  const rp = h("referrer-policy");
  if (rp) push("referrer", "Referrer policy", "pass", rp, null);
  else push("referrer", "Referrer policy", "warn", "No Referrer-Policy — full URLs (including tokens in paths) leak to third parties.", "Add Referrer-Policy: strict-origin-when-cross-origin.");

  const pp = h("permissions-policy") || h("feature-policy");
  if (pp) push("permissions", "Permissions policy", "pass", "Feature restrictions declared.", null);
  else push("permissions", "Permissions policy", "warn", "No Permissions-Policy — camera/mic/geolocation features are unrestricted by header.", "Add a Permissions-Policy disabling features you don't use.");

  const cookies = h("set-cookie");
  if (cookies) {
    const low = cookies.toLowerCase();
    const flags = [];
    if (!low.includes("secure") && finalUrl.startsWith("https:")) flags.push("missing Secure");
    if (!low.includes("httponly")) flags.push("missing HttpOnly");
    if (!low.includes("samesite")) flags.push("missing SameSite");
    if (flags.length) push("cookies", "Cookie flags", "warn", `Set-Cookie present with ${flags.join(", ")}.`, "Add Secure; HttpOnly; SameSite=Lax (or Strict) to session cookies.");
    else push("cookies", "Cookie flags", "pass", "Session cookie flags look complete (Secure + HttpOnly + SameSite).", null);
  } else {
    push("cookies", "Cookie flags", "pass", "No Set-Cookie on this response.", null);
  }

  const ct = h("content-type") || "(none)";
  if (/^text\/html/i.test(ct)) push("type", "Content type", "pass", ct, null);
  else push("type", "Content type", "warn", `Content-Type is ${ct}, not text/html — this may not be a web page (API, download, or error).`, null);

  const server = h("server");
  if (server && /\d/.test(server) && !/cloudflare/i.test(server)) {
    push("server", "Server banner", "warn", `Server header advertises: ${server}. Version banners help attackers pick exploits.`, "Suppress or genericize the Server/version header.");
  } else {
    push("server", "Server banner", "pass", server ? `Server: ${server}` : "No server banner disclosed.", null);
  }

  const score = checks.reduce((acc, c) => acc + (c.status === "pass" ? 1 : c.status === "warn" ? 0.5 : 0), 0);
  const grade = score >= checks.length - 0.5 ? "Strong" : score >= checks.length * 0.65 ? "Fair" : score >= checks.length * 0.4 ? "Weak" : "Critical gaps";
  return { checks, grade,
    summary: grade === "Strong" ? "Vital signs look healthy at header level. A deep scan can still find content and performance issues."
      : grade === "Fair" ? "Some protections are in place; the warnings below are worth fixing."
      : grade === "Weak" ? "Several basics are missing. Start with the fails, then the warnings at the top."
      : "Important basics are missing. Fix the failures first — many are one header each." };
}

export function quickBodySignals(sample) {
  const signals = [];
  if (!sample) return signals;
  if (/https?:\/\/[^"'\s]+/i.test(sample)) {
    const mixed = /src=["']http:\/\//i.test(sample) || /href=["']http:\/\//i.test(sample);
    if (mixed) signals.push({ kind: "mixed-content", label: "Page references http:// resources — on an HTTPS page these are blocked or downgrade security (mixed content).", severity: "warn" });
  }
  if (/<form[^>]+method=["']?get/i.test(sample) && /password/i.test(sample)) {
    signals.push({ kind: "form-get", label: "A password-looking form uses GET — credentials would land in URLs, logs and history.", severity: "fail" });
  }
  if (/googletagmanager|google-analytics|gtag\(/i.test(sample)) signals.push({ kind: "analytics", label: "Third-party analytics detected (Google). That's a choice, not a flaw — just know data leaves with every visit.", severity: "info" });
  if (/\.php(\?|["'])/i.test(sample)) signals.push({ kind: "php", label: "PHP endpoints referenced — keep WordPress/PHP apps patched; unpatched installs are the #1 website compromise route.", severity: "info" });
  if (/<script[^>]+src=["']https?:\/\/(?!.*(googletagmanager|google-analytics))[^"']+["'][^>]*>(?![\s\S]{0,200}<\/script>)/i.test(sample)) {
    signals.push({ kind: "ext-scripts", label: "External scripts loaded from third parties — each one is trusted with your visitors' browsers. Prefer self-hosted or SRI-pinned scripts.", severity: "info" });
  }
  return signals;
}
