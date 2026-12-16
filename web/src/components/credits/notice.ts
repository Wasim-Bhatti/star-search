// Study tier: PLUMBING
//
// Reads `stars/NOTICE.txt`, the licence and credit text that goes with the star files, and
// cuts it into paragraphs and list items so the page can show it as text. F1's `fetchSource`
// refuses a file name that does not end in .json or .bin, so this file makes the same kind of
// request itself: same site, a fixed folder, no cookies, no redirects, a size cap, and text
// that must be valid UTF-8. Web addresses in the text become links only if they are https.
//
// Plain words, for the change summary: this file fetches the notice text from our own site,
// refuses anything too big or damaged, and splits it into pieces to show.
import { DataError, FIXTURES_BASE } from "../../lib/data";
import { readCapped } from "../../lib/data/source";

const FILE = "stars/NOTICE.txt";
export const MAX_NOTICE_BYTES = 32 * 1024;
const MAX_LINES = 200;
const MAX_LINE = 400;

export type NoticeBlock =
  | { readonly kind: "title"; readonly text: string }
  | { readonly kind: "paragraph"; readonly text: string }
  | { readonly kind: "list"; readonly items: readonly string[] };

/** Cuts the notice into a title, paragraphs and lists. A line starting "- " begins a list item; a line indented under it continues it. */
export function parseNotice(raw: string): NoticeBlock[] {
  const lines = raw.replace(/\r\n?/g, "\n").split("\n");
  if (lines.length > MAX_LINES) throw new DataError(FILE, "length", `more than ${MAX_LINES} lines`);
  if (lines.some((l) => l.length > MAX_LINE)) throw new DataError(FILE, "length", `a line is longer than ${MAX_LINE} characters`);
  const blocks: NoticeBlock[] = [];
  let para: string[] = [];
  let list: string[] | null = null;
  const flush = () => {
    if (para.length > 0) blocks.push({ kind: blocks.length === 0 ? "title" : "paragraph", text: para.join(" ") });
    if (list !== null) blocks.push({ kind: "list", items: list });
    para = [];
    list = null;
  };
  for (const line of lines) {
    const t = line.trim();
    if (t === "") {
      // A blank line ends a paragraph; a list carries on across blank lines until a plain paragraph begins.
      if (para.length > 0) flush();
      continue;
    }
    if (t.startsWith("- ")) {
      if (para.length > 0) flush();
      (list ??= []).push(t.slice(2));
    } else if (list !== null && /^\s/.test(line)) {
      list[list.length - 1] += ` ${t}`;
    } else {
      if (list !== null) flush();
      para.push(t);
    }
  }
  flush();
  if (blocks.length === 0) throw new DataError(FILE, "empty", "the notice has no text");
  return blocks;
}

/** Fetches the notice from this site and cuts it up. `fetchFn` is replaceable for tests. */
export async function loadNotice(base: string = FIXTURES_BASE, fetchFn: typeof fetch = (...a) => fetch(...a)): Promise<NoticeBlock[]> {
  let res: Response;
  try {
    res = await fetchFn(base + FILE, { credentials: "omit", redirect: "error", referrerPolicy: "no-referrer" });
  } catch {
    throw new DataError(FILE, "network", "the request failed or was redirected");
  }
  if (!res.ok) throw new DataError(FILE, "http-status", `the server answered ${res.status}`);
  const bytes = await readCapped(FILE, res, MAX_NOTICE_BYTES);
  try {
    return parseNotice(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch (e) {
    if (e instanceof DataError) throw e;
    throw new DataError(FILE, "not-text", "the file is not valid UTF-8 text");
  }
}

export type Piece = string | { readonly href: string; readonly text: string };
const URL_AT = /https:\/\/[^\s)"]*[^\s).,;:"]/g;

/** Splits text into plain pieces and https links. Anything that is not a well-formed https address stays plain text. */
export function withLinks(text: string): Piece[] {
  const out: Piece[] = [];
  let last = 0;
  for (const m of text.matchAll(URL_AT)) {
    let ok = false;
    try {
      ok = new URL(m[0]).protocol === "https:";
    } catch {
      ok = false;
    }
    if (!ok) continue;
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push({ href: m[0], text: m[0] });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
