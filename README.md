# Wipe.icu

**Your digital life needs a checkup.** WIPE = Web, Information, Privacy & Erasure · ICU = Intensive Care Unit.

Wipe.icu is a digital cleanup & recovery platform: arrive with a digital problem, get a diagnosis (triage), then fix it with tools that run locally in your browser wherever possible.

- **Triage → repair plans** — symptom picker, 2–3 questions, ordered tick-off plan (localStorage progress)
- **Photo metadata inspector & cleaner** — JPEG/PNG/WebP parsed byte-level in-tab (EXIF/GPS/XMP/IPTC), lossless segment stripping, output re-scanned for verification. Nothing uploads.
- **Digital health checkup** — 16 questions, honest counts, prioritised printable report
- **Directories** — curated account-deletion directory (official links, difficulty, download-data links) + data-broker opt-out directory with a local removal-letter generator
- **Website & domain vitals** — HTTPS/headers/redirects + DNS/MX/SPF hints via a stateless, SSRF-guarded Worker API. Deep scans: SiteSerf. Repairs: WebMendr.
- **Browser privacy check** — live signals (GPC, DNT, storage, WebGL…) explained without theatre
- **Text scrubber & filename tidy** — local regex redaction + batch rename mapping

## Design constraints (deliberate)

- **Zero new D1 databases** — the account is at the free-plan limit (10/10). Progress is localStorage; the Worker is stateless.
- **No accounts, no tracking, no analytics in v1.** No secrets. No file uploads.
- **Honesty over polish:** every tool states its limits; no fake stats/testimonials/"repaired" claims.
- See [`STRATEGY.md`](./STRATEGY.md) for research, ranked opportunities, and owner actions.

## Stack

Cloudflare Worker (`src/`) + static assets (`public/`), mirroring `wipe-gripe`. No build step, no runtime dependencies. Wrangler is **pinned** in `devDependencies` (the portfolio's 2026-09-30 CI failures were caused by unpinned Wrangler auto-upgrading).

## Develop

```bash
npm install   # installs pinned wrangler
npm test      # 36 tests: metadata roundtrips, SSRF guard, site analysis, triage/checkup data, toolbox, asset integrity, worker API
npm run dev   # wrangler dev → http://localhost:8787
```

## Layout

```
public/      pages + browser JS (metadata.js, triage.js, checkup-data.js, directory-data.js, toolbox.js are pure/tested)
src/index.js Worker: assets + /api/health, /api/site-check, /api/dns (stateless, rate-limited)
src/ssrf.js  SSRF guard adapted from SiteSerf's crawler guard
src/site.js  header/body analysis (pure)
tests/       node --test suite
docs/DEPLOY.md  deploy runbook + rollback (requires explicit owner approval)
STRATEGY.md  research & decisions
```

## Security model

- File/text tools never transmit (verifiable in devtools Network tab).
- `/api/site-check` fetches only public http/https URLs: scheme/port allowlists, IP-literal & private-range rejection, blocked host suffixes, manual redirect re-validation, 1.5 MB / 12 s caps (see `src/ssrf.js`).
- Strict CSP + security headers on all responses (mirrors wipe-gripe). Inputs validated/capped; in-memory rate limits (20 site-checks/min, 60 DNS/min per IP per isolate).
- No D1/KV/secrets in v1.

## Related (only linked where genuinely useful)

- [WipeGripe](https://wipe.gripe) — ephemeral encrypted notes; seal & share findings privately
- [SiteSerf](https://siteserf.com) — deep website diagnostics & monitoring
- [WebMendr](https://webmendr.com) — website repair & maintenance
- `wipe.stream` has no live site yet — intentionally not linked (see STRATEGY.md owner actions)
