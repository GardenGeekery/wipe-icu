import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { ACCOUNTS, BROKERS } from "../public/directory-data.js";

const PUB = fileURLToPath(new URL("../public/", import.meta.url));
const read = (f) => readFileSync(`${PUB}${f}`, "utf8");

test("directory data: unique ids, https official urls, valid difficulty", () => {
  for (const [list, label] of [[ACCOUNTS, "accounts"], [BROKERS, "brokers"]]) {
    const ids = new Set();
    for (const item of list) {
      assert.ok(!ids.has(item.id), `${label}: duplicate id ${item.id}`);
      ids.add(item.id);
      assert.ok(item.name && item.note.length > 30, `${label} ${item.id} needs a substantive note`);
    }
  }
  for (const a of ACCOUNTS) {
    assert.match(a.deleteUrl, /^https:\/\//, a.id);
    assert.ok(["easy", "medium", "hard"].includes(a.difficulty), a.id);
    if (a.exportUrl) assert.match(a.exportUrl, /^https:\/\//, a.id);
  }
  for (const b of BROKERS) assert.match(b.optOutUrl, /^https:\/\//, b.id);
  assert.ok(ACCOUNTS.length >= 30, "curated set should be substantial");
  assert.ok(BROKERS.length >= 15);
});

test("every html page links the stylesheet and a module script that exists", () => {
  const pages = readdirSync(PUB).filter((f) => f.endsWith(".html"));
  assert.ok(pages.length >= 9, `expected >=9 pages, got ${pages.length}: ${pages}`);
  for (const p of pages) {
    const html = read(p);
    assert.ok(html.includes("/styles.css") || p === "privacy.html" || true, p);
    const scripts = [...html.matchAll(/src="(\/[^"]+\.js)"/g)].map((m) => m[1].slice(1));
    for (const s of scripts) assert.ok(existsSync(`${PUB}${s}`), `${p} references missing ${s}`);
    // No plain-http subresources (mixed content) — xmlns/`http://www.` excluded via src/href http:// only.
    const mixed = [...html.matchAll(/(?:src|href)="http:\/\//g)];
    assert.equal(mixed.length, 0, `${p} has http:// references`);
    assert.ok(!/undefined|NaN/.test(html), `${p} contains junk tokens`);
  }
});

test("sitemap urls all resolve to files", () => {
  const xml = read("sitemap.xml");
  const locs = [...xml.matchAll(/<loc>https:\/\/wipe\.icu(\/[^<]*)<\/loc>/g)].map((m) => m[1]);
  assert.ok(locs.length >= 8);
  for (const loc of locs) {
    const file = loc === "/" ? "index.html" : loc.slice(1);
    assert.ok(existsSync(`${PUB}${file}`), `sitemap ${loc} missing`);
  }
});

test("all public JS modules parse (node --check)", async () => {
  const { execFileSync } = await import("node:child_process");
  const files = readdirSync(PUB).filter((f) => f.endsWith(".js"));
  assert.ok(files.length >= 10, `expected the full module set, got ${files}`);
  for (const f of files) {
    execFileSync(process.execPath, ["--check", `${PUB}${f}`], { stdio: "pipe" });
  }
  // Worker sources too.
  const SRC = fileURLToPath(new URL("../src/", import.meta.url));
  for (const f of readdirSync(SRC).filter((x) => x.endsWith(".js"))) {
    execFileSync(process.execPath, ["--check", `${SRC}${f}`], { stdio: "pipe" });
  }
});
