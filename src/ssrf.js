// SSRF / request-forgery guard for the site vital-signs check.
// Adapted from SiteSerf's crawler guard (siteserf/src/ssrf.js, same project,
// same hardening lessons): Workers resolve hostnames outside our control, so
// we defend by shape — scheme/port allowlists, IP-literal rejection, blocked
// host suffixes, manual redirect re-validation, byte/time caps.

export const BLOCKED_HOST_SUFFIXES = [
  ".localhost", ".local", ".internal", ".intranet", ".lan", ".home", ".corp",
  ".private", ".test", ".example", ".invalid", ".onion", ".i2p",
  ".metadata.google.internal", ".compute.internal", ".svc.cluster.local",
];

export const BLOCKED_HOSTS = new Set([
  "localhost", "localhost.localdomain", "ip6-localhost", "ip6-loopback",
  "metadata", "metadata.google.internal", "metadata.goog", "instance-data",
  "kubernetes.default", "kubernetes.default.svc", "kubernetes.default.svc.cluster.local",
  "broadcasthost", "local", "localhost6",
]);

export const BLOCKED_PORTS = new Set([22, 23, 25, 53, 110, 135, 137, 138, 139, 143, 445, 465, 587, 993, 995, 1433, 1521, 2049, 2375, 2376, 3306, 3389, 5432, 5900, 5984, 6379, 6443, 9200, 9300, 11211, 27017]);
export const ALLOWED_PORTS = new Set(["", "80", "443", "8080", "8443", "8000", "8888", "3000", "5000", "4173", "5173"]);

const IPV4_RE = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

export function isIpLiteral(host) {
  const h = host.replace(/^\[|\]$/g, "");
  if (h.includes(":")) return true;
  if (IPV4_RE.test(h)) return true;
  if (/^0x[0-9a-f]+$/i.test(h)) return true;
  if (/^\d+$/.test(h)) return true;
  if (/^0[0-7]+(\.0[0-7]+){0,3}$/.test(h)) return true;
  const parts = h.split(".");
  if (parts.length >= 2 && parts.length <= 4 &&
      parts.every((p) => /^(0x[0-9a-f]+|0[0-7]*|\d+)$/i.test(p))) return true;
  return false;
}

function ipv4Number(host) {
  const m = IPV4_RE.exec(host);
  if (!m) return null;
  const parts = m.slice(1).map(Number);
  if (parts.some((n) => n > 255)) return null;
  return ((parts[0] << 24) >>> 0) + (parts[1] << 16) + (parts[2] << 8) + parts[3];
}

export function isPrivateIpv4(host) {
  const n = ipv4Number(host);
  if (n == null) return null;
  const ranges = [
    [0x00000000, 0xff000000], [0x0a000000, 0xff000000], [0x64400000, 0xffc00000],
    [0x7f000000, 0xff000000], [0xa9fe0000, 0xffff0000], [0xac100000, 0xfff00000],
    [0xc0a80000, 0xffff0000], [0xe0000000, 0xf0000000], [0xf0000000, 0xf0000000],
  ];
  return ranges.some(([base, mask]) => (n & mask) === (base & mask));
}

export function isPrivateIpv6(host) {
  const h = host.replace(/^\[|\]$/g, "").toLowerCase();
  if (h === "::" || h === "::1") return true;
  if (h.startsWith("fe8") || h.startsWith("fe9") || h.startsWith("fea") || h.startsWith("feb")) return true;
  if (h.startsWith("fc") || h.startsWith("fd")) return true;
  if (h.startsWith("::ffff:")) return isPrivateIpv4(h.slice(7)) !== false;
  if (h.startsWith("64:ff9b:")) return true;
  return false;
}

export function guardUrl(raw, { base } = {}) {
  let u;
  try { u = base ? new URL(raw, base) : new URL(raw); }
  catch { return { ok: false, reason: "malformed_url" }; }
  if (u.protocol !== "http:" && u.protocol !== "https:") return { ok: false, reason: `scheme_not_allowed:${u.protocol}` };
  if (u.username || u.password) return { ok: false, reason: "credentials_not_allowed" };
  const host = u.hostname.toLowerCase().replace(/\.$/, "");
  if (!host) return { ok: false, reason: "empty_host" };
  if (BLOCKED_HOSTS.has(host)) return { ok: false, reason: `blocked_host:${host}` };
  for (const suffix of BLOCKED_HOST_SUFFIXES) {
    if (host.endsWith(suffix)) return { ok: false, reason: `blocked_host:${host}` };
  }
  if (isIpLiteral(host)) {
    if (isPrivateIpv4(host) !== false || isPrivateIpv6(host)) return { ok: false, reason: `private_address:${host}` };
    return { ok: true, url: u, warning: "ip_literal" };
  }
  if (u.port && !ALLOWED_PORTS.has(u.port)) return { ok: false, reason: `port_not_allowed:${u.port}` };
  if (u.port && BLOCKED_PORTS.has(Number(u.port))) return { ok: false, reason: `port_blocked:${u.port}` };
  return { ok: true, url: u };
}

export const MAX_REDIRECTS = 5;
export const BUDGET = { maxBytes: 1_500_000, timeoutMs: 12_000 };

export async function safeFetch(rawUrl, { base, fetchImpl = fetch } = {}) {
  const started = Date.now();
  const redirects = [];
  let current = guardUrl(rawUrl, { base });
  if (!current.ok) return { ok: false, error: current.reason, redirects, ms: 0 };
  let url = current.url.toString();
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (Date.now() - started > BUDGET.timeoutMs) return { ok: false, error: "timeout", redirects, ms: Date.now() - started };
    let res;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), Math.max(1000, BUDGET.timeoutMs - (Date.now() - started)));
      res = await fetchImpl(url, {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "user-agent": "WipeICU-Vitals/1.0 (+https://wipe.icu/bot)",
          accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "accept-language": "en",
        },
      });
      clearTimeout(timer);
    } catch (e) {
      return { ok: false, error: `fetch_failed:${e?.name || "Error"}`, redirects, ms: Date.now() - started, url };
    }
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      res.body?.cancel?.().catch(() => {});
      if (!loc) return { ok: false, error: `redirect_without_location:${res.status}`, redirects, ms: Date.now() - started, url };
      const next = guardUrl(loc, { base: url });
      if (!next.ok) return { ok: false, error: `redirect_blocked:${next.reason}`, redirects, ms: Date.now() - started, url };
      redirects.push({ from: url, to: next.url.toString(), status: res.status });
      url = next.url.toString();
      continue;
    }
    const declared = Number(res.headers.get("content-length") || 0);
    if (declared > BUDGET.maxBytes) {
      res.body?.cancel?.().catch(() => {});
      return { ok: false, error: `too_large:${declared}`, redirects, ms: Date.now() - started, url };
    }
    const reader = res.body?.getReader?.();
    let bodyBytes = 0;
    let sample = "";
    if (reader) {
      const chunks = [];
      let total = 0;
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          total += value.byteLength;
          if (total > BUDGET.maxBytes) { await reader.cancel().catch(() => {}); return { ok: false, error: `too_large:${total}`, redirects, ms: Date.now() - started, url }; }
          chunks.push(value);
        }
      } catch { return { ok: false, error: "read_failed", redirects, ms: Date.now() - started, url }; }
      bodyBytes = total;
      const merged = new Uint8Array(total);
      let off = 0;
      for (const c of chunks) { merged.set(c, off); off += c.byteLength; }
      sample = new TextDecoder("utf-8", { fatal: false }).decode(merged.slice(0, 65536));
    }
    const headers = {};
    res.headers.forEach((v, k) => { headers[k.toLowerCase()] = v; });
    return { ok: true, status: res.status, headers, url, finalUrl: url, redirects, ms: Date.now() - started, bodyBytes, sample };
  }
  return { ok: false, error: "too_many_redirects", redirects, ms: Date.now() - started, url };
}
