# Deploy runbook — Wipe.icu (requires explicit owner approval)

Production DNS/deploy changes are **not** automated. Do not run these steps without owner authorization.

## Preconditions

- [ ] `npm test` green (36 tests)
- [ ] `npm install` completed (pinned Wrangler 4.166.0 — do not unpin)
- [ ] GitHub repo `GardenGeekery/wipe-icu` created and this folder pushed (owner action)
- [ ] `wrangler.jsonc` reviewed: name `wipe-icu`, routes `wipe.icu` + `www.wipe.icu` (custom_domain), assets → `public`
- [ ] Contact email placeholder in `public/privacy.html` replaced with a monitored address

## Deploy

```bash
npm run deploy   # wrangler deploy — creates Worker + attaches custom domains
```

Attaching a Worker custom domain auto-creates the proxied `AAAA 100::` record (same mechanism as the account's other live zones). No manual DNS records, no dummy origin, no nameserver change. `www.wipe.icu` 301-redirects to apex in the Worker.

## Post-deploy verification

1. `https://wipe.icu/` → 200, title “Wipe.icu — Your digital life needs a checkup”, pulse animation, no console errors
2. `https://www.wipe.icu/foo` → 301 → `https://wipe.icu/foo`
3. `GET /api/health` → `{"ok":true,"service":"wipe-icu"}`
4. `/metadata.html` — inspect a known photo with GPS; clean copy downloads; verification line confirms re-scan
5. `/site-check.html` — check `example.com` (Strong/Fair) and a nonsense domain (graceful error); confirm `http://127.0.0.1` is refused
6. `/api/dns?d=example.com` → records render
7. Mobile viewport pass on `/`, `/checkup.html`, `/directory.html`; keyboard-only pass (skip link, focus rings, wizard radios)

## Rollback

Delete the two custom-domain attachments (dashboard → Workers → wipe-icu → Settings → Domains & Routes, or remove routes + redeploy). The auto-created DNS records go with them, returning the zone to its prior empty state. No data exists server-side to lose (stateless).

## CI note

If connecting GitHub Actions auto-deploys, pin Wrangler there too (`npm ci` with the lockfile). The 2026-09-30 portfolio-wide failures came from `npx wrangler deploy` resolving latest Wrangler mid-flight.

## After launch (30 days)

Review which tools get used (privacy-conscious aggregate counts only, if added at all) before considering: AI triage (Workers AI is account-shared, 10k neurons/day free), bulk processing upsells, or any database (would require freeing a D1 slot — owner decision, account is at 10/10 free limit).
