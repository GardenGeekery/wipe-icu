// Triage decision data. Pure + testable: buildPlan(flowId, answers) returns
// { diagnosis, steps[] } with no DOM/network. Advice is deliberately
// conservative: secure the recovery channel first, verify before claiming
// anything is fixed, and link to the matching Wipe.icu tool or guide.

export const TRIAGE_FLOWS = [
  {
    id: "hacked",
    title: "I think I've been hacked",
    blurb: "Strange logins, password changes you didn't make, or messages sent in your name.",
    questions: [
      { key: "signs", text: "What have you noticed?", options: [
        { v: "cant-sign-in", l: "I can't sign in — password rejected" },
        { v: "strange-activity", l: "Logins or activity I don't recognise" },
        { v: "sent-messages", l: "Messages/posts sent in my name" },
        { v: "device-weird", l: "My device is behaving strangely" },
      ]},
      { key: "email", text: "Can you still sign in to the email address tied to the account?", options: [
        { v: "yes-email", l: "Yes, email works" },
        { v: "no-email", l: "No — email is also locked or suspicious" },
        { v: "unsure", l: "Not sure / haven't tried" },
      ]},
    ],
  },
  {
    id: "locked-out",
    title: "I'm locked out of an account",
    blurb: "Forgot a password, lost two-factor access, or lost the phone with your codes.",
    questions: [
      { key: "cause", text: "What kind of lockout is it?", options: [
        { v: "forgot-password", l: "Forgot password (email still reachable)" },
        { v: "lost-2fa", l: "Lost authenticator / 2FA codes" },
        { v: "lost-phone", l: "Lost the phone itself" },
        { v: "disabled", l: "Account disabled by the service" },
      ]},
    ],
  },
  {
    id: "photo-privacy",
    title: "A photo might reveal too much",
    blurb: "About to share, post, or sell with photos — or already did.",
    questions: [
      { key: "stage", text: "Where are you in the process?", options: [
        { v: "about-to-share", l: "About to share/post photos" },
        { v: "already-shared", l: "I already shared them" },
        { v: "selling", l: "Selling a device with photos on it" },
      ]},
    ],
  },
  {
    id: "spam-breach",
    title: "Spam, scams or a breach notice",
    blurb: "Floods of spam, phishing calls, or a 'your data was exposed' letter.",
    questions: [
      { key: "kind", text: "What's happening?", options: [
        { v: "breach-letter", l: "Got a breach notification" },
        { v: "spam-flood", l: "Sudden spam / scam calls & texts" },
        { v: "phish-clicked", l: "I clicked a phishing link / entered details" },
      ]},
    ],
  },
  {
    id: "slow-device",
    title: "My device is slow or full",
    blurb: "Laptop crawling, phone storage full, browser constantly hanging.",
    questions: [
      { key: "device", text: "Which device?", options: [
        { v: "computer", l: "Computer (Windows/Mac/Linux)" },
        { v: "phone", l: "Phone or tablet" },
        { v: "browser", l: "Just the browser" },
      ]},
    ],
  },
  {
    id: "website-down",
    title: "My website or its email is broken",
    blurb: "Site down, hacked-looking, painfully slow, or domain email stopped arriving.",
    questions: [
      { key: "problem", text: "What's broken?", options: [
        { v: "site-down", l: "Website won't load" },
        { v: "site-hacked", l: "Site looks hacked / defaced" },
        { v: "site-slow", l: "Website is very slow" },
        { v: "email-broken", l: "Email at my domain stopped working" },
      ]},
    ],
  },
  {
    id: "account-clutter",
    title: "Too many accounts & subscriptions",
    blurb: "You know there are dozens of old accounts and paid things you forgot.",
    questions: [
      { key: "goal", text: "What do you want first?", options: [
        { v: "inventory", l: "Find out what accounts I even have" },
        { v: "delete-old", l: "Delete the old/unused ones" },
        { v: "cancel-paid", l: "Cancel subscriptions I'm not using" },
      ]},
    ],
  },
  {
    id: "selling-device",
    title: "I'm selling or giving away a device",
    blurb: "Phone, laptop or tablet is changing hands — your data must not go with it.",
    questions: [
      { key: "kind", text: "What are you handing over?", options: [
        { v: "phone", l: "Phone / tablet" },
        { v: "computer", l: "Computer" },
        { v: "drive", l: "Just a drive / SD card" },
      ]},
    ],
  },
];

const S = (title, detail, href, hrefLabel) => ({ title, detail, ...(href ? { href, hrefLabel: hrefLabel || "Open tool" } : {}) });

export function buildPlan(flowId, answers = {}) {
  switch (flowId) {
    case "hacked": {
      const emailOk = answers.email === "yes-email";
      const steps = [];
      steps.push(S(
        emailOk ? "1 · Secure your email first — it's the master key" : "1 · Reclaim your email before anything else",
        emailOk
          ? "Whoever controls your email can reset every other password. From a device you trust (not a shared/library machine): change the email password to a long, unique one, turn on two-factor authentication, and review 'recent security activity' and forwarding rules/filters — attackers often add a silent forwarding rule here."
          : "Account recovery resets flow through email, and yours appears compromised or locked. Use the provider's official recovery/sign-in help page from a trusted device, verify your identity, then immediately change the password and enable two-factor. Do not pay any 'recovery service' that contacts you first — those are usually scams.",
        "/guides.html#hacked", "Read the hacked-account guide"));
      steps.push(S("2 · Kick out unknown sessions & change the affected passwords",
        "In the affected service's security settings, sign out all other sessions/devices, then change the password. If you reused that password anywhere, change it there too — credential stuffing reuses leaked pairs automatically. A password manager makes unique passwords painless.",
        "/guides.html#passwords", "Password & 2FA basics"));
      steps.push(S("3 · Check what the attacker touched",
        "Look at recent activity/login history, sent mail, and posted content. Remove anything you didn't write, and warn contacts if messages went out in your name ('my account was compromised, ignore that link'). Changing your recovery email/phone happens after steps 1–2, not before."));
      steps.push(S("4 · Scan this device if it behaves strangely",
        answers.signs === "device-weird"
          ? "Because the device itself seems affected: disconnect from the internet only if malware is actively spreading, run your OS's built-in malware scan (Windows Security / XProtect via updates on macOS), update everything, and remove software you don't recognise. A browser 'you are infected' pop-up with a phone number is itself a scam — close the tab, don't call."
          : "If you saw strange behaviour *on* the device (pop-ups, redirects, new apps), treat it as step 4: run a built-in malware scan and update the OS and browser. Account compromise alone usually means a server-side problem, not a sick device — don't factory-reset reflexively and lose evidence/settings.",
        "/guides.html#hacked", "Guide: device checks"));
      steps.push(S("5 · Watch for fallout for a few weeks",
        "Turn on login alerts, and check the accounts-clutter plan below for anything sharing the old password. If financial accounts were involved, contact the bank directly via the number on your card — not links in messages."));
      return { diagnosis: answers.signs === "cant-sign-in"
        ? "Likely credential compromise: someone changed (or is using) your password. The recovery path depends on securing email first."
        : "Likely account compromise. Secure the recovery channel, evict unknown sessions, then audit damage — in that order.",
        steps };
    }
    case "locked-out": {
      return { diagnosis: "Account lockout. The safe route is always the service's official recovery flow — anyone promising a shortcut is selling something.", steps: [
        S("1 · Use the official recovery flow (only)",
          "Go directly to the service (type the address yourself). 'Forgot password' emails a reset link to the account email — which is why email security matters so much. Never use a recovery link sent by a stranger or an ad.",
          "/guides.html#hacked", "Recovery order of operations"),
        S("2 · Check for backup codes & trusted devices",
          answers.cause === "lost-2fa" || answers.cause === "lost-phone"
            ? "Authenticator apps offer backup/recovery codes and device transfer — look for the printed or saved backup codes you were given at setup. A still-signed-in browser/device session may let you re-enrol 2FA or export codes. If the phone is lost, sign out that session and revoke it."
            : "A still-signed-in device can usually turn off 2FA or reveal saved passwords — but only do this on a device you control. Download your data (takeout/export) before deleting anything.",
          "/checkup.html", "Run the checkup to fix this permanently"),
        S("3 · If the account was disabled, appeal through the official channel",
          answers.cause === "disabled"
            ? "Disabled-by-service accounts appeal via the in-product appeal flow or the provider's support centre. Keep it factual and brief; repeated automated appeals hurt your case. If it's a work/school account, your IT admin is the route — support won't override them."
            : "If recovery fails, check the account-deletion directory: sometimes the sane move is creating a fresh account with a strong password + 2FA, after exporting anything you need.",
            "/directory.html", "Account directory"),
        S("4 · Prevent the next lockout",
          "Put the account in a password manager, save 2FA backup codes somewhere offline (printed, in a drawer), and add a recovery email you actually monitor. Then run the digital checkup — this exact scenario is scored there."),
      ]};
    }
    case "photo-privacy": {
      return { diagnosis: "Photo metadata leak risk. Photos carry GPS, device and time data invisibly — the picture you see isn't the whole file.", steps: [
        S("1 · Inspect before you share anything",
          "Drop the photos into the metadata tool. It reads the file locally in your browser (nothing uploads) and shows exactly what's embedded — GPS coordinates included, with a map link so you can see what a stranger would see.",
          "/metadata.html", "Inspect a photo now"),
        S("2 · Clean a copy — keep originals untouched",
          answers.stage === "already-shared"
            ? "For posts already live: the metadata is already out there. Delete/replace the post with a cleaned copy if the platform allows; assume anyone who downloaded it kept the original. Cleaning still matters for every future share."
            : "Download cleaned copies (originals stay on your device). If a photo says 'orientation needs fixing', use the tool's re-encode fix — plain segment stripping can leave some photos sideways.",
          "/metadata.html", "Clean copies here"),
        S("3 · Remember what pixels reveal",
          "Metadata removal can't hide what's *in* the picture: street signs, house numbers, documents, reflections, distinctive landmarks. Crop or choose a different shot when the scene itself gives you away."),
        S("4 · Turn off location tagging at the source",
          answers.stage === "selling"
            ? "Before handing over the device, see the selling-device plan. For shared albums: check cloud-photo sharing settings (Google Photos/Apple Shared Albums have 'remove location' options) as a second line of defence."
            : "Phone cameras: disable Location for the Camera app (Settings → Privacy → Location Services on iOS; App permissions on Android). Screenshots rarely carry GPS, but check anyway before sharing a sensitive one."),
      ]};
    }
    case "spam-breach": {
      const clicked = answers.kind === "phish-clicked";
      return { diagnosis: clicked ? "Possible credential/phishing exposure. Assume anything typed into that page is compromised." : "Exposure or data-broker problem. Breaches explain spikes; brokers explain the drip.", steps: [
        ...(clicked ? [S("1 · Treat entered credentials as stolen — change them now",
          "From a trusted device, change the password on the real service (navigate there yourself) and anywhere you reused it. Enable 2FA. If you entered card details, call the bank via the number on the card and dispute/watch transactions.",
          "/guides.html#hacked", "Hacked-account guide")] : []),
        S(clicked ? "2 · Confirm whether you were breached" : "1 · Confirm whether you were actually breached",
          "Check haveibeenpwned.com (run by security researcher Troy Hunt) with your email — it indexes known breach corpora. A hit confirms exposure; no hit doesn't prove safety (brokers are a separate leak).",
          "https://haveibeenpwned.com", "Open haveibeenpwned.com"),
        S("3 · Freeze, don't just monitor (US)",
          "For credit-relevant breaches, a credit freeze at Equifax/Experian/TransUnion blocks new-account fraud and is free. Fraud alerts are weaker. (Outside the US: check your national credit agencies' protective measures.)"),
        S("4 · Reduce the broker drip",
          "People-search sites republishing your address/phone feed the spam ecosystem. The directory + letter generator lets you opt out yourself, free, without handing your ID to a subscription service.",
          "/directory.html", "Broker directory & letters"),
        S("5 · Make the next breach boring",
          "Unique passwords (manager) + 2FA mean a leaked password unlocks exactly one account. Run the checkup to see where you stand.",
          "/checkup.html", "Start the checkup"),
      ]};
    }
    case "slow-device": {
      const device = answers.device || "computer";
      const steps = [
        S("1 · Find what's actually consuming resources",
          device === "phone"
            ? "Settings → Battery shows recent drain; Settings → Storage shows what's filling space. 'Other/System' bloat is usually app caches and messaging attachments — clear them app-by-app rather than with a 'cleaner' app (many are adware)."
            : device === "browser"
              ? "Open the browser task manager (Shift+Esc in Chrome/Edge) to see which tab/extension is eating CPU/RAM. One forgotten tab with a mining script or a runaway extension is the usual culprit."
              : "Task Manager (Windows: Ctrl+Shift+Esc) / Activity Monitor (Mac): sort by CPU and Memory. The top offender, every time, is the diagnosis — fix that one thing first.",
          "/guides.html#slow", "Slow-device guide"),
        S("2 · Update, restart, then re-measure",
          "Pending OS/browser updates deliberately throttle or destabilise. Update, restart fully (not sleep), and re-check step 1 before removing anything. Many 'slow' reports vanish here."),
        S("3 · Trim background load",
          device === "phone"
            ? "Disable background refresh/location for apps that don't need it; delete unused apps (they wake, sync and collect data). Cloud photo backup with on-demand storage frees the most space safely."
            : "Disable startup apps you don't need (Task Manager → Startup). On the browser: remove extensions you can't name a purpose for — each one can read every page you visit.",
          "/browser-check.html", "Check what your browser exposes"),
        S("4 · Storage pressure check",
          device === "browser"
            ? "Clear site data for the few heaviest sites (typically video/social). While you're there, the browser check shows permissions and tracking signals worth tightening."
            : "Aim to keep ≥15% free or performance tanks. Archive to external/cloud storage rather than deleting memories — then verify the backup opens before wiping the original.",
          "/checkup.html", "Full device checkup"),
      ];
      return { diagnosis: device === "browser" ? "Browser performance problem. Extensions and tab hoarding explain most cases." : "Device performance problem. Measure first (step 1) — guessing wastes an afternoon.", steps };
    }
    case "website-down": {
      return { diagnosis: "Website emergency. Triage in 60 seconds here, then deep-scan or get it repaired — those are different jobs.", steps: [
        S("1 · Get the vital signs",
          "Run the domain through Site Vitals: is it DNS, TLS, redirects, or headers? The down-vs-slow-vs-hacked pattern tells you which fix applies. If DNS returns nothing, the domain may be parked/expired — check registration dates before touching servers.",
          "/site-check.html", "Run site vitals now"),
        S("2 · If hacked: contain before cleaning",
          answers.problem === "site-hacked"
            ? "Take the site offline or into maintenance mode (hosting control panel), change FTP/hosting passwords from a clean device, and snapshot files for evidence. Cleaning without closing the entry point just re-infects. Then update the CMS, theme and plugins — unpatched software is how they got in."
            : "If it's down/slow: check hosting status first (their problem), then DNS propagation (vitals step), then recent changes. A sudden SSL error after renewal is the #1 false alarm — certificates must be installed, not just bought.",
          "/guides.html#website", "Website recovery guide"),
        S("3 · Email-specific checks",
          answers.problem === "email-broken"
            ? "Domain email needs MX records pointing at your mail host, plus SPF/DKIM/DMARC so mail isn't rejected as forgery. Site Vitals shows your MX/TXT records; missing SPF after a host migration is the classic silent failure."
            : "Confirm backups exist before any repair. Restoring from a clean backup beats disinfecting a compromised install in almost every case."),
        S("4 · Deep scan or professional repair",
          "Site Vitals is triage, not a full audit. For a crawl-level diagnostic use SiteSerf; for hands-on repair and maintenance, WebMendr quotes the fix before work starts. Either way, verify with a re-scan afterwards.",
          "https://siteserf.com", "Deep-scan with SiteSerf"),
      ]};
    }
    case "account-clutter": {
      return { diagnosis: "Account sprawl. You can't secure or delete what you can't list — inventory first, delete second.", steps: [
        S("1 · Build the inventory from your inbox",
          answers.goal === "inventory" || true
            ? "Search your email for 'welcome', 'verify your', 'confirm your subscription', 'receipt' and 'account created'. Every hit is an account. Add bank/card statements for paid subscriptions you forgot. This is tedious but it's the only complete method that doesn't require giving a third party your inbox."
            : "",
          "/checkup.html", "Score your current state"),
        S("2 · Sort: keep / downgrade / delete",
          "Keep (use this week), downgrade (free tier, keep account), delete (never use, or duplicate). Export your data first where the directory offers a download link — deletion is usually irreversible and takes effect after a waiting period.",
          "/directory.html", "Deletion directory"),
        S("3 · Delete in batches, starting with the risky ones",
          "Prioritise accounts holding payment methods, address books, or your real name + birthdate. Difficulty badges in the directory tell you which will fight back (email-to-support) vs one-click.",
          "/directory.html", "Start deleting"),
        S("4 · Cancel paid things at the store layer too",
          "App Store / Google Play subscriptions cancel in their subscription screens, not in the app. Card statements catch the rest. Set a calendar check every 6 months — clutter regrows.",
          "/guides.html#cleanup", "Cleanup guide"),
      ]};
    }
    case "selling-device": {
      return { diagnosis: "Data-sanitisation task. 'Deleted' files are recoverable until overwritten or encrypted-then-reset — do the full sequence.", steps: [
        S("1 · Back up what you need — then verify it opens",
          "Photos, documents, messages, authenticator codes. Open a few restored files on the new device before wiping. A backup you haven't tested is a hope, not a backup."),
        S("2 · Sign out & de-authorise everywhere",
          answers.kind === "phone"
            ? "iMessage deregistration matters (Apple's self-deregister page) or texts keep routing to the old phone. Unlink the device from email/app authenticators and move 2FA to the new device first — in that order, before the reset in step 3."
            : "Licences, chat clients, cloud drives: sign out. For drives leaving your possession entirely, encryption-then-key-destruction (e.g. LUKS/BitLocker with a wiped key) or physical destruction beats file deletion; a plain reset is fine for a trusted buyer like family.",
          "/checkup.html", "Checkup: account security"),
        S("3 · Factory reset the proper way",
          answers.kind === "phone"
            ? "Modern phones encrypt by default, so Settings → General → Transfer/Reset → Erase All Content and Settings securely crypto-shreds your data. Remove the SIM/SD card first. If the phone is old/pre-encryption, fill remaining space with junk files, delete them, then reset."
            : answers.kind === "drive"
              ? "For a bare drive: full-disk overwrite (one pass is enough for modern drives; SSDs prefer the manufacturer's secure-erase / ATA Sanitize, since overwriting wears and misses remapped blocks). 'Quick format' is not sanitisation."
              : "Use the OS reset with 'remove everything' + drive cleaning option where offered. Apple Silicon/Win11 SSDs encrypt by default making reset equivalent to key destruction; older HDDs need a wipe pass.",
          "/guides.html#cleanup", "Cleanup guide"),
        S("4 · Confirm clean handover",
          "Boot the device fresh: no accounts, no photos, no autofill. Remove it from your account-device lists (Google/Apple/Microsoft 'devices' pages) so activation locks don't bite the buyer — or you."),
      ]};
    }
    default:
      return { diagnosis: "Unknown symptom. Start with the checkup — it asks the right questions in the right order.", steps: [S("Run the digital health checkup", "Five minutes, saved locally, produces a prioritised fix list.", "/checkup.html", "Start checkup")] };
  }
}
