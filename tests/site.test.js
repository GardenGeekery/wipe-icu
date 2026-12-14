import { test } from "node:test";
import assert from "node:assert/strict";
import { analyzeHeaders, quickBodySignals } from "../src/site.js";

const strong = {
  "content-security-policy": "default-src 'self'; frame-ancestors 'none'",
  "strict-transport-security": "max-age=31536000; includeSubDomains",
  "x-frame-options": "DENY",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(), microphone=()",
  "content-type": "text/html; charset=utf-8",
  "server": "cloudflare",
};

test("strong headers grade Strong with all pass", () => {
  const r = analyzeHeaders(strong, "https://example.com/");
  assert.equal(r.grade, "Strong");
  assert.ok(r.checks.every((c) => c.status === "pass"), JSON.stringify(r.checks.filter((c) => c.status !== "pass")));
});

test("bare http page fails hsts and warns elsewhere", () => {
  const r = analyzeHeaders({ "content-type": "text/html" }, "http://example.com/");
  const hsts = r.checks.find((c) => c.id === "hsts");
  assert.equal(hsts.status, "fail");
  assert.ok(r.grade === "Weak" || r.grade === "Critical gaps", r.grade);
});

test("permissive CSP warns", () => {
  const r = analyzeHeaders({ ...strong, "content-security-policy": "default-src * 'unsafe-inline' 'unsafe-eval'" }, "https://example.com/");
  assert.equal(r.checks.find((c) => c.id === "csp").status, "warn");
});

test("cookie flags flagged when incomplete", () => {
  const r = analyzeHeaders({ ...strong, "set-cookie": "session=abc; Path=/" }, "https://example.com/");
  const c = r.checks.find((x) => x.id === "cookies");
  assert.equal(c.status, "warn");
  assert.match(c.detail, /Secure/);
});

test("body signals: mixed content + GET password form", () => {
  const html = `<script src="http://cdn.example-x.com/a.js"></script><form method="get"><input type="password"></form>`;
  const sigs = quickBodySignals(html);
  assert.ok(sigs.some((s) => s.kind === "mixed-content"));
  assert.ok(sigs.some((s) => s.kind === "form-get" && s.severity === "fail"));
});

test("body signals: clean page returns only info at most", () => {
  const sigs = quickBodySignals(`<html><body><h1>Hello</h1><script src="/app.js"></script></body></html>`);
  assert.ok(sigs.every((s) => s.severity === "info"));
});
