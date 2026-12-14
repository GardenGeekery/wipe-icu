import { test } from "node:test";
import assert from "node:assert/strict";
import { guardUrl, isPrivateIpv4, isPrivateIpv6, isIpLiteral } from "../src/ssrf.js";

test("allows public https hosts", () => {
  for (const u of ["https://example.com", "https://sub.example.co.uk/path?q=1", "https://example.com:8443/", "http://example.org"]) {
    assert.equal(guardUrl(u).ok, true, u);
  }
});

test("blocks private/localhost/metadata shapes", () => {
  const blocked = [
    "http://localhost/admin", "http://foo.local/", "http://service.internal/",
    "http://127.0.0.1/", "http://2130706433/", "http://0x7f000001/",
    "http://[::1]/", "http://169.254.169.254/latest/meta-data/",
    "http://metadata.google.internal/", "http://10.0.0.5/", "http://192.168.1.1/",
    "ftp://example.com/file", "https://user:pass@example.com/",
    "https://example.com:22/", "https://example.com:3306/",
  ];
  for (const u of blocked) assert.equal(guardUrl(u).ok, false, u);
});

test("ip literal helpers classify ranges", () => {
  assert.equal(isIpLiteral("127.0.0.1"), true);
  assert.equal(isIpLiteral("example.com"), false);
  assert.equal(isPrivateIpv4("10.1.2.3"), true);
  assert.equal(isPrivateIpv4("172.20.0.1"), true);
  assert.equal(isPrivateIpv4("8.8.8.8"), false);
  assert.equal(isPrivateIpv4("not-an-ip"), null);
  assert.equal(isPrivateIpv6("::1"), true);
  assert.equal(isPrivateIpv6("2606:4700:4700::1111"), false);
});

test("relative redirects re-validated against base", () => {
  const next = guardUrl("/next", { base: "https://example.com/start" });
  assert.equal(next.ok, true);
  assert.equal(guardUrl("http://127.0.0.1/evil", { base: "https://example.com/" }).ok, false);
});
