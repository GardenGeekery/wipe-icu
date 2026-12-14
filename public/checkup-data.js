// Digital health checkup — honest counts, not fake precision.
// Each question: yes = healthy, partial = some protection, no = gap.
// Report groups gaps by area and lists them as an ordered fix list.

export const AREAS = ["Email & accounts", "Passwords & sign-in security", "Devices & browsers", "Sharing & footprint"];

export const QUESTIONS = [
  { id: "email-pw", area: "Email & accounts", text: "Your main email password is unique (not reused elsewhere) and long", fix: "Change your main email password first — it's the recovery key for everything. Make it unique and long (a passphrase works)." },
  { id: "email-2fa", area: "Email & accounts", text: "Your main email has two-factor authentication turned on", fix: "Turn on 2FA for your main email today (security settings → two-step verification). Use an authenticator app, and save the backup codes." },
  { id: "recovery", area: "Email & accounts", text: "You know how you'd recover access if your main email got locked", fix: "Add a recovery email/phone you control, and save backup codes somewhere offline. Test that the recovery address is one you still read." },
  { id: "old-accounts", area: "Email & accounts", text: "You've deleted accounts you no longer use (old forums, trials, ex-services)", fix: "Run an inbox inventory ('welcome/verify your account'), then delete the dead ones from the directory. Each forgotten account is a forgotten breach waiting to happen." },
  { id: "pw-manager", area: "Passwords & sign-in security", text: "You use a password manager (or equally good unique-password system)", fix: "Install a reputable password manager and migrate your most important passwords first: email, banking, Apple/Google/Microsoft IDs." },
  { id: "pw-reuse", area: "Passwords & sign-in security", text: "No two important accounts share the same password", fix: "Find reused passwords (your manager flags these) and change them — starting with email, banking and cloud IDs. One breach then can't cascade." },
  { id: "2fa-critical", area: "Passwords & sign-in security", text: "Banking, email and cloud accounts all have 2FA enabled", fix: "Enable 2FA (authenticator app preferred over SMS) on banking, email and cloud storage before anything social." },
  { id: "2fa-backup", area: "Passwords & sign-in security", text: "You have 2FA backup/recovery codes saved somewhere safe (not only on the phone)", fix: "Print or securely store 2FA backup codes. Losing a phone shouldn't mean losing your accounts." },
  { id: "os-updates", area: "Devices & browsers", text: "Your OS and browser update automatically (or you update weekly)", fix: "Turn on automatic updates for OS + browser. Most 'hacks' exploit known, patched bugs on unpatched devices." },
  { id: "device-lock", area: "Devices & browsers", text: "Phone/computer lock quickly (PIN/password/biometric) and find-my-device is on", fix: "Set auto-lock under a minute and enable Find My / Find Hub. A lost unlocked phone is a lost identity." },
  { id: "browser-ext", area: "Devices & browsers", text: "Your browser has few extensions, and you could explain why each one is there", fix: "Audit extensions: remove anything you can't justify. Extensions can read every page you visit — the browser check shows what yours exposes." },
  { id: "photo-loc", area: "Sharing & footprint", text: "Camera location tagging is off (or you clean metadata before sharing)", fix: "Turn off Location for your camera app, and run photos through the metadata tool before posting. GPS in a photo maps your home." },
  { id: "broker-optout", area: "Sharing & footprint", text: "You've opted out of at least the major people-search sites listing you", fix: "Work the broker directory's top entries (Spokeo, Whitepages, BeenVerified…) with the letter generator. It's free and your details never leave this page." },
  { id: "subscriptions", area: "Sharing & footprint", text: "You know every subscription you're paying for (including app stores)", fix: "Check bank statements + App Store/Google Play subscription screens. Cancel what you don't use this month." },
  { id: "backups", area: "Devices & browsers", text: "Important photos/documents exist in two places (device + backup/cloud)", fix: "Set up one automated backup and verify a file restores. Ransomware and dead drives don't negotiate." },
  { id: "public-wifi", area: "Devices & browsers", text: "On public Wi-Fi you avoid banking/logins — or use a VPN you trust", fix: "Prefer mobile data for banking on public networks. If you must use café Wi-Fi, a reputable VPN helps; a free random one may just move the risk." },
];

export function buildCheckupReport(answers) {
  // answers: { [questionId]: "yes" | "partial" | "no" }
  const byArea = {};
  for (const a of AREAS) byArea[a] = { yes: 0, partial: 0, no: 0, total: 0 };
  const gaps = [];
  for (const q of QUESTIONS) {
    const v = answers[q.id];
    const bucket = byArea[q.area];
    bucket.total++;
    if (v === "yes") bucket.yes++;
    else if (v === "partial") { bucket.partial++; gaps.push({ ...q, level: "partial" }); }
    else { bucket.no++; gaps.push({ ...q, level: "gap" }); }
  }
  // Gaps first, then partials; email/account area leads (recovery-key logic).
  const areaRank = { "Email & accounts": 0, "Passwords & sign-in security": 1, "Devices & browsers": 2, "Sharing & footprint": 3 };
  gaps.sort((x, y) => (x.level === y.level ? areaRank[x.area] - areaRank[y.area] : x.level === "gap" ? -1 : 1));
  const answered = QUESTIONS.filter((q) => answers[q.id]).length;
  const healthy = QUESTIONS.filter((q) => answers[q.id] === "yes").length;
  const verdict = answered === 0 ? "Not started"
    : gaps.length === 0 ? "Strong — no gaps found in these questions."
    : gaps.some((g) => g.level === "gap" && g.area === "Email & accounts") ? "Priority: secure your email and recovery path first — everything else depends on it."
    : gaps.length <= 3 ? "Close. A short fix list below gets you to strong."
    : "Workable. Chip away at the list top-down; the ordering is deliberate.";
  const lines = [
    "WIPE.ICU — DIGITAL HEALTH CHECKUP",
    `Generated: ${new Date().toISOString().slice(0, 10)} · Answered ${answered}/${QUESTIONS.length} · Healthy: ${healthy}`,
    "",
    `Verdict: ${verdict}`,
    "",
    "By area (healthy / partial / gap):",
    ...AREAS.map((a) => { const b = byArea[a]; return `  ${a}: ${b.yes} / ${b.partial} / ${b.no}`; }),
    "",
    gaps.length ? "Fix list (in priority order):" : "Nothing on the fix list — re-run in 6 months.",
    ...gaps.map((g, i) => `${i + 1}. [${g.area}] ${g.text}\n   → ${g.fix}`),
    "",
    "This report was generated locally in your browser. Nothing was sent anywhere.",
  ];
  return { byArea, gaps, answered, healthy, verdict, text: lines.join("\n") };
}
