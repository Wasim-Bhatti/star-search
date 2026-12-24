// Study tier: PLUMBING
//
// Finds the strong sentences in what the site says in public: those with a number, or a word such
// as "every", "nobody", "never" or "farthest". One of them ("directions nobody has surveyed yet")
// was false for a day on this site, and no test could have known. Now each must be listed in
// `docs/quality/claims.json` with what it rests on, so a new one cannot slip in unexamined.
// Used by `claims.test.ts`; not part of the site.

const STRONG = /\b(every|everything|everyone|all|none|no one|nobody|never|always|only|nearest|farthest|biggest|brightest|closest|oldest|best|most|first|empty|cannot|nothing|half|twice|thousands?|millions?|billions?)\b|\d/i;

/** The sentences of a page's main part, tags taken out. */
export function sentencesOf(html: string): string[] {
  const main = html.replace(/<!--[\s\S]*?-->/g, "").split("<main>")[1]?.split("</main>")[0] ?? "";
  return main.split(/<\/?(?:p|li|h1|h2|h3|ul|div)\b[^>]*>/).flatMap((block) => split(block.replace(/<[^>]+>/g, "")));
}
/** Splits plain text after a full stop, question mark or exclamation mark that ends a sentence. */
export function split(text: string): string[] {
  return text.replace(/\s+/g, " ").trim().split(/(?<=[.?!])\s+(?=[A-Z"])/).filter((s) => s !== "");
}
export const isStrong = (sentence: string): boolean => STRONG.test(sentence);
