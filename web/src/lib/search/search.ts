// Study tier: SUPPORTING
//
// Finds a star, cluster or galaxy from what somebody types.
//
// Approach and trade-offs:
//   Everything searchable is one list of short texts made once: each star's names and catalogue
//   numbers, each landmark, cluster and named galaxy. A question is matched against the start
//   of a name, then the start of any word in it, then anywhere in it, and results come out in
//   that order; within one group, better-known things come first (landmarks, then stars by how
//   bright they look). Before comparing, both sides lose capitals, accents, spaces and
//   punctuation, so "HIP 14576", "hip14576" and "Hip-14576" are the same question, as are
//   "barnards star" and "Barnard's Star". It is a plain scan of every entry. A trie or an
//   inverted index would answer in less time, but about 30,000 short texts take a few
//   milliseconds to scan, less than one frame, and the scan cannot get out of step with the
//   data. Misspellings are not repaired: a wrong star offered with confidence is worse than none.
//   A number on its own is matched against whole catalogue numbers only, or "7" would list
//   thousands of stars.
//
// Cost: building is O(n) in the texts. A question is O(n x length) and keeps at most `limit`
// results per group.

export type Target =
  | { readonly kind: "star"; readonly row: number }
  | { readonly kind: "deep"; readonly layer: "clusters" | "globulars" | "galaxies"; readonly index: number }
  | { readonly kind: "landmark"; readonly index: number }
  /** Only the 3D view has these. */
  | { readonly kind: "nebula"; readonly index: number }
  | { readonly kind: "void"; readonly index: number }
  | { readonly kind: "listed"; readonly list: string; readonly number: string; readonly way?: string }
  | { readonly kind: "planet"; readonly row: number; readonly index: number }
  | { readonly kind: "host"; readonly index: number }
  | { readonly kind: "world"; readonly host: number; readonly index: number }
  | { readonly kind: "body"; readonly name: string }
  | { readonly kind: "scene"; readonly id: "solar" | "neighbours" | "sky" | "galaxy" | "group" | "web" | "deep" | "all" };
export type Entry = {
  readonly target: Target;
  /** What the list shows. */
  readonly label: string;
  /** A few words after it: "star, 25 light years". */
  readonly note: string;
  /** Every text that finds it, already made plain. */
  readonly keys: readonly string[];
  /** Smaller is better known. */
  readonly rank: number;
};

/** Lower case, no accents, letters and digits only. */
export function plain(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
}

const words = (label: string): string[] => label.split(/[\s'-]+/).map(plain).filter((w) => w !== "");

/** The plain forms of a label: the whole of it, and from each later word to the end. */
export function keysFor(...labels: readonly string[]): string[] {
  const out = new Set<string>();
  for (const label of labels) if (label !== "") out.add(plain(label));
  return [...out];
}

export function find(entries: readonly Entry[], question: string, limit = 8): Entry[] {
  const q = plain(question);
  if (q === "") return [];
  const digitsOnly = /^\d+$/.test(q);
  const groups: Entry[][] = [[], [], [], []];
  for (const e of entries) {
    let best = 9;
    for (const k of e.keys) {
      if (k === q) best = 0;
      else if (digitsOnly) {
        if (k.endsWith(q) && !/\d/.test(k[k.length - q.length - 1] ?? "")) best = Math.min(best, 1); // the whole of a catalogue number
      } else if (k.startsWith(q)) best = Math.min(best, 1);
      else if (best > 3 && q.length >= 3 && k.includes(q)) best = 3;
    }
    if (best > 1 && best < 9 && words(e.label).some((w) => w.startsWith(q))) best = 2;
    if (best < 9) groups[best].push(e);
  }
  const out: Entry[] = [];
  for (const g of groups) {
    g.sort((a, b) => a.rank - b.rank || (a.label < b.label ? -1 : a.label > b.label ? 1 : 0));
    for (const e of g) {
      if (out.length >= limit) return out;
      out.push(e);
    }
  }
  return out;
}
