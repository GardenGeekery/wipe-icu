// Wipe.icu Worker: static assets + two stateless, abuse-guarded APIs.
//   GET /api/health        — liveness
//   GET /api/site-check?u= — header/TLS vital signs for a public URL (SSRF-guarded)
//   GET /api/dns?d=        — DNS records for a domain (via Cloudflare DoH)
// No database, no KV, no secrets. Rate limiting is in-memory per isolate
// (best-effort by design — Cloudflare edge rules are the hard backstop).

import { safeFetch, guardUrl } from "./ssrf.js";
import { analyzeHeaders, quickBodySignals } from "./site.js";

const SECURITY_HEADERS = {
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-frame-options": "DENY",
  "strict-transport-security": "max-age=31536000; includeSubDomains",
  "content-security-policy":
    "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-src 'none'; media-src 'self' blob:; worker-src 'self' blob:; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
};

// --- tiny in-memory rate limiter (per-isolate, best-effort) ---
const buckets = new Map();
function rateLimited(request, key, limit, windowMs) {
  const now = Date.now();
  const id = `${key}:${request.headers.get("cf-connecting-ip") || "unknown"}`;
  let b = buckets.get(id);
  if (!b || now - b.start > windowMs) { b = { start: now, count: 0 }; buckets.set(id, b); }
  b.count++;
  if (buckets.size > 5000) { // opportunistic prune
    for (const [k, v] of buckets) if (now - v.start > windowMs) buckets.delete(k);
  }
  return b.count > limit;
}

function json(data, status = 200) {
  const headers = new Headers(SECURITY_HEADERS);
  headers.set("content-type", "application/json; charset=utf-8");
  return new Response(JSON.stringify(data), { status, headers });
}
function fail(status, message, code) { return json({ error: message, code }, status); }

const DOMAIN_RE = /^(?=.{1,253}$)(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/i;

async function doh(name, type) {
  const url = `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=${type}`;
  const res = await fetch(url, { headers: { accept: "application/dns-json" } });
  if (!res.ok) throw new Error(`doh_${res.status}`);
  const data = await res.json();
  return (data.Answer || []).map((a) => ({ type: a.type, ttl: a.TTL ?? a.ttl ?? null, value: String(a.data).slice(0, 500) }));
}

const TYPE_NAMES = { 1: "A", 28: "AAAA", 5: "CNAME", 15: "MX", 2: "NS", 16: "TXT", 33: "SRV", 257: "CAA" };

async function handleDns(request, url) {
  if (!rateLimited(request, "dns", 60, 60_000)) {} else return fail(429, "Slow down a moment — too many lookups.", "RATE_LIMITED");
  const d = String(url.searchParams.get("d") || "").trim().toLowerCase().replace(/\.$/, "");
  if (!DOMAIN_RE.test(d) || d.length > 253) return fail(400, "Enter a valid domain like example.com.", "INVALID_DOMAIN");
  try {
    const types = [1, 28, 15, 2, 16, 257];
    const results = await Promise.allSettled(types.map((t) => doh(d, t)));
    const records = {};
    const notes = [];
    types.forEach((t, idx) => {
      const name = TYPE_NAMES[t];
      const r = results[idx];
      if (r.status === "fulfilled" && r.value.length) records[name] = r.value;
    });
    if (records.MX) {
      const mx = records.MX.map((r) => r.value).join(" ");
      if (!/SPF|v=spf/i.test(JSON.stringify(records.TXT || []))) notes.push("Mail records (MX) exist but no SPF TXT record found — anyone can forge mail as this domain. Add an SPF record.");
      notes.push("Check DMARC too: a TXT record at _dmarc." + d + " tells receivers what to do with forged mail. Absence means no protection instruction.");
    }
    if (!records.A && !records.AAAA && !records.CNAME) notes.push("No A/AAAA/CNAME answers — the domain currently points nowhere (parked, or DNS not yet propagated).");
    if (!records.NS) notes.push("No NS answers returned right now — nameservers may be mid-change.");
    return json({ ok: true, domain: d, records, notes });
  } catch {
    return fail(502, "DNS lookup failed upstream. Try again in a moment.", "UPSTREAM");
  }
}

async function handleSiteCheck(request, url) {
  if (rateLimited(request, "site", 20, 60_000)) return fail(429, "Slow down a moment — too many checks.", "RATE_LIMITED");
  let raw = String(url.searchParams.get("u") || "").trim();
  if (!raw) return fail(400, "Enter a website address to check.", "MISSING_URL");
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) && !/^https?:\/\//i.test(raw)) {
    return fail(400, "Only http:// and https:// addresses can be checked.", "BLOCKED_URL");
  }
  if (!/^https?:\/\//i.test(raw)) raw = "https://" + raw;
  if (raw.length > 2048) return fail(400, "That address is too long.", "INVALID_URL");
  const guarded = guardUrl(raw);
  if (!guarded.ok) return fail(400, `That address can't be checked (${guarded.reason}). Try a public website like https://example.com.`, "BLOCKED_URL");
  const result = await safeFetch(raw, {});
  if (!result.ok) {
    const friendly = result.error?.startsWith("fetch_failed") ? "Couldn't reach that site (DNS, TLS or connection refused). Check the spelling, or the site may be down."
      : result.error?.startsWith("too_large") ? "That page is unusually large — we stopped reading it for safety."
      : result.error === "timeout" ? "The site took too long to respond."
      : `Check failed (${result.error}).`;
    return json({ ok: false, error: friendly, code: "CHECK_FAILED", redirects: result.redirects, ms: result.ms }, 502);
  }
  const analysis = analyzeHeaders(result.headers, result.finalUrl);
  const signals = quickBodySignals(result.sample);
  return json({
    ok: true,
    url: result.finalUrl,
    status: result.status,
    ms: result.ms,
    bodyBytes: result.bodyBytes,
    redirects: result.redirects,
    https: result.finalUrl.startsWith("https:"),
    grade: analysis.grade,
    summary: analysis.summary,
    checks: analysis.checks,
    signals,
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      // www -> apex (only on the production hostnames)
      if (url.hostname === "www.wipe.icu") {
        const dest = new URL(url.pathname + url.search, "https://wipe.icu");
        return Response.redirect(dest.toString(), 301);
      }
      if (url.pathname === "/api/health" && request.method === "GET") return json({ ok: true, service: "wipe-icu" });
      if (url.pathname === "/api/site-check" && request.method === "GET") return await handleSiteCheck(request, url);
      if (url.pathname === "/api/dns" && request.method === "GET") return await handleDns(request, url);

      if (!url.pathname.startsWith("/api/")) {
        if (!env.ASSETS) return json({ error: "Not found", code: "NOT_FOUND" }, 404);
        let assetRes = await env.ASSETS.fetch(request);
        // Extensionless page routes (/metadata, /checkup...) miss in assets;
        // fall back to the SPA-style shell. Our pages are real files, so this
        // mainly covers /guide/slug style deep links if added later.
        if ((assetRes.status === 404 || assetRes.status === 307 || assetRes.status === 308) && request.method === "GET" && !url.pathname.includes(".")) {
          assetRes = await env.ASSETS.fetch(new Request(new URL("/", url.origin), request));
        }
        const headers = new Headers(assetRes.headers);
        for (const [k, v] of Object.entries(SECURITY_HEADERS)) headers.set(k, v);
        // Static assets are immutable-ish content; allow short edge caching
        // (wipe-gripe sets no-store globally — we keep no-store for HTML via
        // assets defaults, overridable per-file with _headers if ever needed).
        return new Response(assetRes.body, { status: assetRes.status, statusText: assetRes.statusText, headers });
      }
      return fail(404, "Not found.", "NOT_FOUND");
    } catch (e) {
      console.error("wipe-icu error", e);
      return fail(500, "Internal server error.", "INTERNAL");
    }
  },
};
