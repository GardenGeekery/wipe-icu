import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const env = {
  ASSETS: {
    async fetch(req) {
      const url = new URL(req.url);
      if (url.pathname === "/") return new Response("<html>home</html>", { headers: { "content-type": "text/html" } });
      return new Response("not found", { status: 404 });
    },
  },
};
const call = (path, host = "wipe.icu") => worker.fetch(new Request(`https://${host}${path}`), env);

test("health endpoint", async () => {
  const res = await call("/api/health");
  assert.equal(res.status, 200);
  const j = await res.json();
  assert.equal(j.service, "wipe-icu");
  assert.match(res.headers.get("content-security-policy") || "", /default-src 'self'/);
});

test("unknown api 404s as json", async () => {
  const res = await call("/api/nope");
  assert.equal(res.status, 404);
});

test("dns validates domain before any upstream call", async () => {
  for (const bad of ["", "not a domain", "-evil.com", "a..b", "x".repeat(300) + ".com"]) {
    const res = await call(`/api/dns?d=${encodeURIComponent(bad)}`);
    assert.equal(res.status, 400, bad);
  }
});

test("site-check blocks private/private-shaped targets without fetching", async () => {
  for (const u of ["http://127.0.0.1/", "http://localhost/", "ftp://example.com/", "https://user:pw@example.com/"]) {
    const res = await call(`/api/site-check?u=${encodeURIComponent(u)}`);
    assert.equal(res.status, 400, u);
    const j = await res.json();
    assert.equal(j.code, "BLOCKED_URL");
  }
});

test("site-check missing url 400s", async () => {
  const res = await call("/api/site-check");
  assert.equal(res.status, 400);
});

test("www redirects to apex", async () => {
  const res = await worker.fetch(new Request("https://www.wipe.icu/metadata.html?x=1"), env);
  assert.equal(res.status, 301);
  assert.equal(res.headers.get("location"), "https://wipe.icu/metadata.html?x=1");
});

test("static fallback serves shell for extensionless paths with security headers", async () => {
  const res = await call("/some/deep/link");
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("x-frame-options"), "DENY");
  assert.match(res.headers.get("strict-transport-security") || "", /max-age=/);
});
