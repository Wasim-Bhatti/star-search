// Study tier: PLUMBING
//
// What the credits folder offers. The page script is `entry.tsx`, loaded by
// `about-the-data/index.html`; nothing else imports this folder.
export { Credits } from "./Credits";
export { loadManifest, parseManifest, plainDate, type CreditSource, type Credits as CreditsData } from "./manifest";
export { loadNotice, parseNotice, withLinks, type NoticeBlock, type Piece } from "./notice";
