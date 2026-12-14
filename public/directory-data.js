// Curated directories. Every URL points at the service/broker's own official
// pages (never a third-party intermediary). `verified` is when the link was
// last checked by a human against the official site — sites move pages, so
// the UI tells users to verify before signing in. Difficulty:
// easy = self-serve button · medium = buried or multi-step · hard = support ticket / email.

export const ACCOUNTS = [
  { id: "google", name: "Google", cat: "Tech & email", difficulty: "medium", deleteUrl: "https://myaccount.google.com/delete-services-or-account", exportUrl: "https://takeout.google.com", verified: "2026-12", note: "Deleting individual services (Gmail, Drive…) is easier than the whole account. Download data with Takeout first — it can take hours." },
  { id: "apple", name: "Apple (Apple ID)", cat: "Tech & email", difficulty: "easy", deleteUrl: "https://privacy.apple.com", verified: "2026-12", note: "Privacy → 'Delete your account'. Purchases, iCloud photos and iMessage history go with it. There's a waiting period; signing in cancels it." },
  { id: "microsoft", name: "Microsoft", cat: "Tech & email", difficulty: "medium", deleteUrl: "https://account.microsoft.com/services", verified: "2026-12", note: "Account → Privacy/services → close account. Xbox/Game Pass subscriptions must be cancelled first or they keep billing." },
  { id: "amazon", name: "Amazon", cat: "Shopping", difficulty: "hard", deleteUrl: "https://www.amazon.com/gp/help/customer/display.html?nodeId=201721870", verified: "2026-12", note: "Account closure needs support chat/request and proof you control the account. Cancel Prime and Kindle purchases you still need first." },
  { id: "meta", name: "Facebook (Meta)", cat: "Social", difficulty: "easy", deleteUrl: "https://accountscenter.facebook.com/", exportUrl: "https://www.facebook.com/settings?tab=your_facebook_information", verified: "2026-12", note: "Accounts Centre → Personal details → Account ownership → Deactivation or deletion. Choose 'delete'; deactivation is reversible and keeps your data." },
  { id: "instagram", name: "Instagram", cat: "Social", difficulty: "easy", deleteUrl: "https://help.instagram.com/139527649700808", exportUrl: "https://accountscenter.instagram.com/info_and_permissions/dyi/", verified: "2026-12", note: "Same Accounts Centre as Facebook if linked. Download your information first — photos and messages are lost on deletion after the grace period." },
  { id: "x", name: "X (Twitter)", cat: "Social", difficulty: "easy", deleteUrl: "https://help.twitter.com/en/managing-your-account/how-to-delete-your-account", verified: "2026-12", note: "Settings → Your account → Deactivate. Deletion completes after 30 days of not signing in. Download your archive first." },
  { id: "tiktok", name: "TikTok", cat: "Social", difficulty: "easy", deleteUrl: "https://support.tiktok.com/en/account-and-privacy/account-privacy/deleting-your-account", verified: "2026-12", note: "Profile → Settings → Manage account → Delete account. You'll get a download option and a 30-day window where signing in revives it." },
  { id: "reddit", name: "Reddit", cat: "Social", difficulty: "easy", deleteUrl: "https://www.reddit.com/prefs/delete", verified: "2026-12", note: "User settings → Account → 'Delete account'. Posts/comments are disassociated but content may persist in caches and archives." },
  { id: "linkedin", name: "LinkedIn", cat: "Work", difficulty: "easy", deleteUrl: "https://www.linkedin.com/psettings/account", verified: "2026-12", note: "Settings → Account management → Closing your account. Premium must be cancelled first; recruiters' InMail history is lost." },
  { id: "discord", name: "Discord", cat: "Social", difficulty: "medium", deleteUrl: "https://support.discord.com/hc/en-us/articles/360004715772", verified: "2026-12", note: "User settings → My Account → Delete Account. You must transfer/delete your servers first or confirm deletion of them." },
  { id: "snapchat", name: "Snapchat", cat: "Social", difficulty: "medium", deleteUrl: "https://support.snapchat.com/en-GB/a/delete-my-account", verified: "2026-12", note: "accounts.snapchat.com → Delete My Account. Content is deleted after 30 days; friends' saved chats may remain on their side." },
  { id: "pinterest", name: "Pinterest", cat: "Social", difficulty: "easy", deleteUrl: "https://help.pinterest.com/en/article/delete-your-account", verified: "2026-12", note: "Settings → Account management → Delete account. Boards and pins are removed; allow the full processing window." },
  { id: "spotify", name: "Spotify", cat: "Entertainment", difficulty: "medium", deleteUrl: "https://support.spotify.com/us/article/close-your-spotify-account/", verified: "2026-12", note: "Account overview → Close account. Premium/Super and family-plan seats need cancelling first." },
  { id: "netflix", name: "Netflix", cat: "Entertainment", difficulty: "easy", deleteUrl: "https://help.netflix.com/en/node/407", verified: "2026-12", note: "Cancel membership; the account deletes automatically after 10 months inactive. Historically there's no instant-delete button." },
  { id: "twitch", name: "Twitch (Amazon)", cat: "Entertainment", difficulty: "medium", deleteUrl: "https://help.twitch.tv/s/article/how-to-close-your-twitch-account", verified: "2026-12", note: "Account closure page; account deletion completes after 90 days. Unlink from Amazon only if deleting both." },
  { id: "steam", name: "Steam (Valve)", cat: "Gaming", difficulty: "hard", deleteUrl: "https://support.steampowered.com/kb_article.php?ref=3335-QHWT-9187", verified: "2026-12", note: "Support must verify identity. Games, wallet balance and trade history cannot be recovered — export anything needed first." },
  { id: "github", name: "GitHub", cat: "Tech & email", difficulty: "easy", deleteUrl: "https://docs.github.com/en/account-and-profile/how-tos/deleting-your-account", exportUrl: "https://github.com/settings/admin", verified: "2026-12", note: "Settings → Account → Delete account. Public repos vanish for everyone; fork/transfer anything collaborators need first." },
  { id: "dropbox", name: "Dropbox", cat: "Cloud & files", difficulty: "easy", deleteUrl: "https://help.dropbox.com/security/account-access/delete-account", verified: "2026-12", note: "Cancel paid plans first. Shared folders stay with their owners; remove yourself from shared links you own." },
  { id: "zoom", name: "Zoom", cat: "Work", difficulty: "easy", deleteUrl: "https://support.zoom.us/hc/en-us/articles/115005687606", verified: "2026-12", note: "Account Management → Account Profile → Delete Account. Cloud recordings are lost — download them first." },
  { id: "slack", name: "Slack", cat: "Work", difficulty: "medium", deleteUrl: "https://slack.com/help/articles/360044807714", verified: "2026-12", note: "Workspace owners delete/deactivate members; personal workspaces: leave/delete workspace. Message history export depends on plan." },
  { id: "adobe", name: "Adobe", cat: "Work", difficulty: "medium", deleteUrl: "https://helpx.adobe.com/manage-account/using/delete-account.html", verified: "2026-12", note: "Must cancel subscriptions first; early-termination fees may apply mid-contract. Cloud documents are deleted." },
  { id: "canva", name: "Canva", cat: "Work", difficulty: "easy", deleteUrl: "https://www.canva.com/help/delete-account/", verified: "2026-12", note: "Settings → Account → Delete account. Download designs first; shared team content may remain visible to teammates." },
  { id: "notion", name: "Notion", cat: "Work", difficulty: "easy", deleteUrl: "https://www.notion.so/help/delete-your-account", verified: "2026-12", note: "Workspace → Settings & members → Delete workspace/account. Export pages (Markdown/HTML) before deleting." },
  { id: "paypal", name: "PayPal", cat: "Finance", difficulty: "medium", deleteUrl: "https://www.paypal.com/us/smarthelp/article/what-should-i-do-to-close-my-paypal-account-faq2849", verified: "2026-12", note: "Resolve open transactions/disputes and withdraw balance first. Closure can take days and support may need verification." },
  { id: "ebay", name: "eBay", cat: "Shopping", difficulty: "medium", deleteUrl: "https://www.ebay.com/help/account/closing-your-account?id=4824", verified: "2026-12", note: "Close via account settings after resolving orders/returns. Feedback history and saved payment details are removed." },
  { id: "airbnb", name: "Airbnb", cat: "Travel", difficulty: "medium", deleteUrl: "https://www.airbnb.com/help/article/143", verified: "2026-12", note: "Cancel upcoming trips/reservations first. Hosts with active listings need to resolve them before closure." },
  { id: "uber", name: "Uber", cat: "Travel", difficulty: "easy", deleteUrl: "https://www.uber.com/help/account-and-payment/account-settings/troubleshooting/delete-or-deactivate-account", verified: "2026-12", note: "Privacy → Delete account. Uber Eats uses the same account. Deletion finalises after 30 days." },
  { id: "duolingo", name: "Duolingo", cat: "Learning", difficulty: "easy", deleteUrl: "https://support.duolingo.com/hc/en-us/articles/360014305532", verified: "2026-12", note: "Settings → Account → Delete Account. Super subscription must be cancelled in the original store (Apple/Google) too." },
  { id: "strava", name: "Strava", cat: "Health & fitness", difficulty: "easy", deleteUrl: "https://support.strava.com/hc/en-us/articles/360026606992", verified: "2026-12", note: "Settings → My Account → Delete. Export activities (GPX/TCX) if you want your history — GPS routes are sensitive." },
  { id: "wordpress", name: "WordPress.com", cat: "Publishing", difficulty: "medium", deleteUrl: "https://wordpress.com/support/settings/delete-site/", verified: "2026-12", note: "Delete the site(s) first (Settings → Delete site), then close the account. Export content via Tools → Export." },
  { id: "medium", name: "Medium", cat: "Publishing", difficulty: "easy", deleteUrl: "https://help.medium.com/hc/en-us/articles/360005118413", verified: "2026-12", note: "Settings → Security → Delete account. Stories you've published are removed from Medium (copies elsewhere persist)." },
  { id: "quora", name: "Quora", cat: "Social", difficulty: "easy", deleteUrl: "https://help.quora.com/hc/en-us/articles/360000468426-How-do-I-delete-my-Quora-account", verified: "2026-12", note: "Settings → Privacy → Delete account. Your answers may remain attributed to 'Quora User'." },
  { id: "tumblr", name: "Tumblr (Automatic)", cat: "Publishing", difficulty: "medium", deleteUrl: "https://support.tumblr.com/hc/en-us/articles/360011988834", verified: "2026-12", note: "Delete each blog first, then the account. Export blog data (Settings → Blog → Export) if needed." },
  { id: "vimeo", name: "Vimeo", cat: "Entertainment", difficulty: "easy", deleteUrl: "https://help.vimeo.com/hc/en-us/articles/4414477330195", verified: "2026-12", note: "Download videos via your library (bulk download) before closing — deletion is permanent after processing." },
  { id: "soundcloud", name: "SoundCloud", cat: "Entertainment", difficulty: "easy", deleteUrl: "https://help.soundcloud.com/hc/en-us/articles/115003564408", verified: "2026-12", note: "Settings → Account → Delete account. Download tracks/masters first." },
  { id: "patreon", name: "Patreon", cat: "Finance", difficulty: "medium", deleteUrl: "https://support.patreon.com/hc/en-us/articles/360041444212", verified: "2026-12", note: "Cancel memberships/pledges first. Creators must settle payouts and notify patrons before closure." },
  { id: "telegram", name: "Telegram", cat: "Messaging", difficulty: "medium", deleteUrl: "https://telegram.org/faq#q-can-i-delete-my-account", verified: "2026-12", note: "Self-destruct timer: Settings → Privacy → Delete my account after… (1/3/6/12 months). Messages in cloud chats are deleted with the account." },
  { id: "whatsapp", name: "WhatsApp (Meta)", cat: "Messaging", difficulty: "easy", deleteUrl: "https://faq.whatsapp.com/1246979818009281", verified: "2026-12", note: "Settings → Account → Delete account. Groups you admin transfer/delete. Chats on others' phones remain until they delete them." },
];

export const BROKERS = [
  { id: "spokeo", name: "Spokeo", type: "People search", optOutUrl: "https://www.spokeo.com/optout", verified: "2026-12", note: "Search your listing, open it, then use the opt-out link on the profile page. Re-check in a few weeks — listings regenerate." },
  { id: "beenverified", name: "BeenVerified", type: "People search", optOutUrl: "https://www.beenverified.com/app/optout/search", verified: "2026-12", note: "Opt-out form asks for the listing URL. Note: they may ask for email confirmation." },
  { id: "whitepages", name: "Whitepages", type: "People search", optOutUrl: "https://www.whitepages.com/suppression", verified: "2026-12", note: "Suppression form removes your numbers/listings. Check each phone number separately." },
  { id: "truepeople", name: "TruePeopleSearch", type: "People search", optOutUrl: "https://www.truepeoplesearch.com/remove", verified: "2026-12", note: "Find your listing, open the removal page, submit. May require re-submitting if a duplicate listing appears." },
  { id: "fastpeople", name: "FastPeopleSearch", type: "People search", optOutUrl: "https://www.fastpeoplesearch.com/removal", verified: "2026-12", note: "Removal form by listing. Confirm via the email link they send." },
  { id: "thatsthem", name: "ThatsThem", type: "People search", optOutUrl: "https://thatsthem.com/optout", verified: "2026-12", note: "Opt-out page per listing. Also check their mirror domains if your listing reappears under a variant." },
  { id: "peoplefinders", name: "PeopleFinders", type: "People search", optOutUrl: "https://www.peoplefinders.com/optout", verified: "2026-12", note: "Use the opt-out/opt-in centre form. One submission per person." },
  { id: "intelius", name: "Intelius / PeopleConnect", type: "People search (resists)", optOutUrl: "https://www.intelius.com/optout", email: "privacy@peopleconnectus.com", verified: "2026-12", note: "Notorious: historically refuses to act on third-party (agent) requests and demands direct contact. Use the letter generator and send it yourself." },
  { id: "truthfinder", name: "TruthFinder", type: "People search", optOutUrl: "https://www.truthfinder.com/optout/", verified: "2026-12", note: "Opt-out form tied to the specific report/listing URL." },
  { id: "instantcheckmate", name: "Instant Checkmate", type: "People search", optOutUrl: "https://www.instantcheckmate.com/optout/", verified: "2026-12", note: "Same corporate family as TruthFinder — submit to both." },
  { id: "lexisnexis", name: "LexisNexis (auto/insurance risk)", type: "Data broker", optOutUrl: "https://optout.lexisnexis.com/", verified: "2026-12", note: "They hold auto-insurance claim history (C.L.U.E.). Opt out of prescreened offers; request your report under FCRA/GDPR separately." },
  { id: "acxiom", name: "Acxiom (InfoBase)", type: "Marketing data", optOutUrl: "https://isapps.acxiom.com/optout/optout.aspx", verified: "2026-12", note: "Marketing-profile opt-out. Do one per household member/address." },
  { id: "epsilon", name: "Epsilon CORE", type: "Marketing data", optOutUrl: "https://www.epsilon.com/us/about-us/privacy-policy/opt-out", verified: "2026-12", note: "Follow the consumer opt-out instructions on their privacy page." },
  { id: "transunion-mkt", name: "TransUnion Marketing Solutions", type: "Marketing data", optOutUrl: "https://www.transunion.com/credit-help/opt-out", verified: "2026-12", note: "Suppression for prescreened credit offers. Note this is marketing suppression, separate from a credit report freeze." },
  { id: "oracle-data", name: "Oracle Data Cloud (addendum)", type: "Adtech", optOutUrl: "https://www.oracle.com/legal/privacy/", verified: "2026-12", note: "Oracle mostly exited direct ad targeting; use the privacy-request channel on their page for access/deletion requests." },
  { id: "liveramp", name: "LiveRamp", type: "Adtech", optOutUrl: "https://liveramp.com/opt_out/", verified: "2026-12", note: "Opt-out sets a browser/device cookie — redo per device/browser. It limits cross-site identity linking, it isn't a full deletion." },
  { id: "dmachoice", name: "DMAchoice (mail)", type: "Direct mail", optOutUrl: "https://www.dmachoice.org/", verified: "2026-12", note: "US postal-mail suppression (paid registration). Reduces catalogue/junk mail — the postal analogue of email opt-outs." },
  { id: "archives", name: "Archives.com", type: "Records publishing", optOutUrl: "https://www.archives.com/", email: "support@archives.com", verified: "2026-12", note: "Publishes census/vital records. Use support contact for removal requests per their privacy page." },
  { id: "familysearch-note", name: "FamilySearch / genealogy mirrors", type: "Records publishing", optOutUrl: "https://www.familysearch.org/", verified: "2026-12", note: "Public records are legitimately public — living-person suppression varies by jurisdiction. EU/UK residents: GDPR right to object applies." },
];

export const BROKER_LETTER = (b, p) => {
  const lines = [
    `To: ${b.name} (Privacy / Data Protection)`,
    `From: ${p.name || "[Your full name]"}`,
    p.city ? `Address (for verification only): ${p.city}` : "",
    p.email ? `Contact email: ${p.email}` : "",
    "",
    "Subject: Request for erasure / opt-out of sale or sharing of personal information",
    "",
    `Dear Privacy Team,`,
    "",
    `I am writing to request that you delete/erasure-process and stop selling or sharing any personal information you hold about me${p.region === "eu"
      ? " (GDPR Article 17; objection under Article 21 to direct-marketing processing)"
      : p.region === "ca"
        ? " (California Consumer Privacy Act / CPRA right to know, delete, and opt out of sale/sharing)"
      : ""}.`,
    "",
    "Please confirm once my records have been suppressed and advise which categories of personal information you held. If verification is required, tell me exactly what is needed — please do not publish any new information about me in the process.",
    "",
    "This request applies to listings, profiles and marketing records under my name and the contact details above.",
    "",
    `Thank you,`,
    p.name || "[Your full name]",
  ].filter((l) => l !== null && l !== undefined);
  return lines.join("\n");
};
