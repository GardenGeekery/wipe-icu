# Wipe.icu — Strategy, research & product decisions

**WIPE = Web, Information, Privacy & Erasure · ICU = Intensive Care Unit**
Tagline: *Your digital life needs a checkup.*

Status: v1 built and **deployed** — Worker `wipe-icu` on the `wipe.icu` + `www.wipe.icu` custom domains in `wrangler.jsonc` (deployed since S37; status verified 2026-12-15).

## 1. What exists today (verified 2026-12-14)

| Asset | State | Implication for Wipe.icu |
|---|---|---|
| `wipe.icu` zone (Cloudflare, Free) | Active, **0 DNS records, no Worker** (`ENOTFOUND`) | Greenfield. Attach via Worker custom domain when approved — the exact mechanism the other 32 live zones use. No dummy origin needed. |
| `wipe.gripe` (`repos/wipe-gripe`) | **Live (HTTP 200)**. Ephemeral AES-GCM-256 notes, burn-after-read, D1 `wipe-gripe` bound, rate limits, good security headers | Do not rebuild. Integrate as "seal your findings" — the genuinely relevant referral: share a cleanup note privately. |
| `wipe.stream` | Zone exists, **no DNS, no repo, no content** | Cannot link to tutorials that don't exist. Decision: park until a real video library exists; revisit as owner action #4. |
| SiteSerf (`siteserf.com`, live) | Website diagnostics/monitoring; hardened SSRF guard (`siteserf/src/ssrf.js`), check APIs | Wipe.icu's site check is a **triage-level** first look (headers/TLS/DNS in seconds). Deep scans hand off to SiteSerf; repairs hand off to WebMendr. No duplicated crawler. |
| WebMendr (`webmendr.com`, live) | Website repair/maintenance services | Referral only from site-check results ("fix it properly"), never forced cross-promo. |
| Cloudflare account | Free plan, $0/mo. **D1 at limit: 10/10 databases.** KV: 1/1000 namespaces, 1,000 writes/day free. Workers AI: 10,000 neurons/day account-wide (shared) | **No new D1.** Wipe.icu v1 is stateless: static assets (free/unlimited) + localStorage progress + one stateless Worker API. No KV writes on hot paths. |

Note: the 2026-12-09 audit described `wipe.gripe`/`siteserf.com`/`webmendr.com` as dead; all three now return HTTP 200 — they were routed after that audit. `wipe.icu`/`wipe.stream` remain unrouted.

## 2. Market research (summary)

- **EXIF/metadata removal** is a proven, search-driven category.privacytools.io and 2026 roundups converge on the same finding: *the best tools never upload your photo.* Incumbents split into desktop apps (ExifCleaner, ExifTool — powerful, wrong device for phone users), upload-based web tools (privacy-expensive), and a few browser-local tools (IPVoid, MetaStrip, ToAny) that strip without first *showing* you what was hidden. **Open lane: inspect-first + local-only + plain-English risk flags + verified output.**
- **Account-deletion directories** (JustDeleteMe, ~2,700 entries) prove demand; weaknesses are wall-of-links UX and no progress tracking. **Open lane: smaller verified set, difficulty ratings, download-my-data links, personal checklist with done-state.**
- **Data-broker removal** is dominated by $100+/yr subscriptions (DeleteMe, Incogni, Optery) despite the requests being letters. Free/open entrants (Delistd) prove appetite for DIY. **Open lane: free directory + local letter generator (your details never leave the browser).** We deliberately do **not** submit requests on anyone's behalf in v1 — that needs identity handling we shouldn't touch without demand evidence.
- **Website diagnostics** is crowded (and owned by SiteSerf in this portfolio). Wipe.icu adds only a 10-second "vital signs" check as triage.
- **AI chat triage** was evaluated and rejected for v1: Workers AI free allowance is account-shared and small, chat endpoints invite abuse, and a deterministic decision tree is auditable, honest, and free forever. Revisit if triage completion data shows users stuck.

## 3. Ranked opportunity assessment

| # | Opportunity | Demand evidence | Free-infra fit | Trust risk | Verdict |
|---|---|---|---|---|---|
| 1 | Metadata inspector + remover (JPEG/PNG/WebP, local) | Strong (multiple 2026 roundups, entrenched search intent) | Perfect — pure browser bytes | Must verify output, disclose orientation/holes | **Build v1 (hero tool)** |
| 2 | Guided triage → repair plan | Universal ("my account is hacked / site is down") | Perfect — static decision tree | Must not fabricate fixes; link to tools/guides | **Build v1** |
| 3 | Digital health checkup + report | Bundles 1+2 into a shareable artifact | Perfect — localStorage | Score must be honest counts, not fake precision | **Build v1** |
| 4 | Account-deletion directory + planner | Strong (JDM longevity) | Perfect — static data | Stale links cause harm; date-stamp + verify warning | **Build v1 (curated set)** |
| 5 | Data-broker opt-out directory + letter generator | Strong, monetizable later | Perfect — local mailto | Never collect personal details server-side | **Build v1** |
| 6 | Website/DNS vital-signs check | Constant for site owners | Good — one guarded Worker fetch | SSRF is the risk; reuse SiteSerf-hardened guard | **Build v1 (triage only)** |
| 7 | Browser privacy check | Steady | Perfect — client signals | Must show real signals, not theater | **Build v1** |
| 8 | Text scrubber / filename cleanup | Adjacent, quick wins | Perfect — local | Regex false-negatives must be disclosed | **Build v1** |
| 9 | AI chat assistant | Hyped, unproven here | Poor on free tier | Hallucination + abuse | **Defer** (documented trigger below) |
| 10 | Accounts/monitoring/subscriptions | Would need D1 (at limit) + auth | Blocked | Credential handling | **Defer until D1 headroom or demand** |

## 4. Product decisions

1. **Local-first is the brand promise, enforced by architecture.** File/text tools never transmit. The site-check API is the *only* server call, and the UI says so.
2. **Stateless Worker, zero new databases.** Progress lives in `localStorage`. No accounts, no tracking, no analytics in v1 (add privacy-conscious analytics only after traffic justifies it).
3. **Honesty over polish:** every tool states limits (e.g. metadata removal can't hide what's visible in the photo; orientation warning; "verify before you sign in"). No fake stats, testimonials, or "repaired!" claims — verification is re-parse/re-scan or it isn't claimed.
4. **Portfolio fit without duplication:** WipeGripe = share findings privately. SiteSerf = deep website scan. WebMendr = paid repair. `wipe.stream` = future tutorials (parked, not linked until real).
5. **Monetization:** none in v1, no payment infra. Future levers (in order): optional bulk-processing, printable/provider reports, affiliate data-broker services *disclosed*, B2B website triage. Never sell data.
6. **Pin Wrangler** (`devDependencies`, exact version) — the account's 2026-09-30 CI failures were caused by unpinned Wrangler. Do not repeat that here.

## 5. Owner actions (nothing here is done without approval)

1. **Approve deploy**: `wrangler deploy` + custom-domain attach for `wipe.icu` (+ `www` → apex redirect in Worker). Rollback = delete custom domain.
2. **Create GitHub repo** `GardenGeekery/wipe-icu` and push this folder (local git is initialized; no remote yet).
3. **Decide `wipe.stream`**: build a real tutorial hub, or park the domain. Wipe.icu links *nowhere* on it.
4. **Confirm contact email** for privacy page (currently a placeholder-free generic "via wipe.gripe" — supply a real monitored address before public launch).
5. **Post-launch metrics review** (30 days): which tools get used → decide AI triage, bulk ZIP, accounts/D1 reallocation (e.g. retiring a dead DB to free a slot is your call, never automated).

## 6. v1 scope checklist

- Departments: Privacy & Security · Digital Cleanup · Digital First Aid (homepage + triage routes into all three)
- Tools: metadata inspector/remover · health checkup + report · triage repair plans · account-deletion directory · data-broker directory + letter generator · website/DNS vital signs · browser privacy check · text scrubber + filename tidy
- Guides: hacked/locked-out account recovery, footprint cleanup, password & 2FA basics
- Security: strict CSP + headers (mirrors wipe-gripe), SSRF-guarded fetches, input caps, in-memory rate limit, no secrets, no uploads
- Tests: `npm test` — metadata roundtrips, SSRF guard, site analysis, triage data integrity, asset/link integrity
