import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { TRIAGE_FLOWS, buildPlan } from "../public/triage.js";
import { QUESTIONS, buildCheckupReport } from "../public/checkup-data.js";
import { scrubText, tidyName } from "../public/toolbox.js";

test("every triage flow builds a substantive plan", () => {
  for (const f of TRIAGE_FLOWS) {
    const answers = {};
    for (const q of f.questions) answers[q.key] = q.options[0].v;
    const plan = buildPlan(f.id, answers);
    assert.ok(plan.diagnosis.length > 20, f.id);
    assert.ok(plan.steps.length >= 3, `${f.id}: only ${plan.steps.length} steps`);
    for (const s of plan.steps) {
      assert.ok(s.title && s.detail.length > 40, `${f.id} step: ${s.title}`);
      if (s.href && !/^https?:/.test(s.href)) {
        const pagePath = s.href.split("#")[0];
        const file = fileURLToPath(new URL(`../public${pagePath === "/" ? "/index.html" : pagePath}`, import.meta.url));
        assert.ok(existsSync(file), `${f.id} links to missing page ${s.href} (${file})`);
      }
      if (s.href && /^https?:/.test(s.href)) assert.match(s.href, /^https:\/\//, `${f.id} external must be https`);
    }
  }
});

test("hacked plan branches on email access", () => {
  const a = buildPlan("hacked", { signs: "strange-activity", email: "yes-email" });
  const b = buildPlan("hacked", { signs: "cant-sign-in", email: "no-email" });
  assert.notEqual(a.steps[0].title, b.steps[0].title);
  assert.match(a.diagnosis, /compromise/);
});

test("unknown flow falls back to checkup", () => {
  const p = buildPlan("nope", {});
  assert.equal(p.steps.length, 1);
  assert.equal(p.steps[0].href, "/checkup.html");
});

test("checkup: all-yes has no gaps; all-no prioritises email area first", () => {
  const allYes = Object.fromEntries(QUESTIONS.map((q) => [q.id, "yes"]));
  const r1 = buildCheckupReport(allYes);
  assert.equal(r1.gaps.length, 0);
  assert.equal(r1.healthy, QUESTIONS.length);

  const allNo = Object.fromEntries(QUESTIONS.map((q) => [q.id, "no"]));
  const r2 = buildCheckupReport(allNo);
  assert.equal(r2.gaps.length, QUESTIONS.length);
  assert.equal(r2.gaps[0].area, "Email & accounts");
  assert.match(r2.text, /WIPE\.ICU/);
  assert.match(r2.text, /nothing was sent anywhere/i);
});

test("checkup: partial counts between yes and no", () => {
  const r = buildCheckupReport({ "email-pw": "partial" });
  assert.equal(r.byArea["Email & accounts"].partial, 1);
  assert.equal(r.answered, 1);
});

test("scrubber redacts email/phone/valid card/names, keeps invalid card digits", () => {
  const input = "Mail jane.doe@example.com or call (415) 555-0132. Card 4111 1111 1111 1111. Alt 1234 5678 9012 3456. Ask Priya Nair.";
  const { text, count } = scrubText(input, { names: ["Priya Nair"] });
  assert.ok(!text.includes("jane.doe@example.com"), text);
  assert.ok(!text.includes("555-0132"), text);
  assert.ok(text.includes("[card]"), text);
  assert.ok(text.includes("1234 5678 9012 3456"), `non-Luhn digit string must survive: ${text}`);
  assert.ok(text.includes("[name]"), text);
  assert.ok(count >= 4);
});

test("scrubber redacts sensitive URL params but keeps others", () => {
  const { text } = scrubText("https://x.test/p?token=abc123&page=2", {});
  assert.ok(text.includes("token=[redacted]"), text);
  assert.ok(text.includes("page=2"), text);
});

test("tidyName normalises camera/screenshot names", () => {
  assert.equal(tidyName("IMG_20260101_120000.JPG"), "photo.jpg");
  assert.equal(tidyName("Screenshot 2026-01-01 at 12.00.00.png"), "screenshot.png");
  assert.equal(tidyName("My Doc (final) v2.PDF"), "My-Doc-final-v2.pdf");
  assert.equal(tidyName("   "), "file");
});
