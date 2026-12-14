// Study tier: PLUMBING
//
// Checks a built HTML page against the site's security policy: no inline script, no
// inline style (element or attribute), no event-handler attributes, no javascript: links,
// and nothing loaded from another site. Used by the unit tests and the browser tests.

const SRC_ATTR = /\s(?:src|srcset|href|poster|action)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/gi;

/** @param {string} html @returns {string[]} one message per problem; empty means clean */
export function findProblems(html) {
  const problems = [];
  // Comments are not parsed by browsers as markup, so leave them out.
  const text = html.replace(/<!--[\s\S]*?-->/g, "");

  for (const m of text.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (!/\ssrc\s*=/i.test(m[1])) problems.push(`inline script: ${m[2].trim().slice(0, 40)}`);
  }
  if (/<style\b/i.test(text)) problems.push("inline <style> element");
  if (/\sstyle\s*=/i.test(text)) problems.push("inline style attribute");
  if (/\son[a-z]+\s*=/i.test(text.replace(/<[^>]*\bdata:[^>]*>/gi, ""))) problems.push("event-handler attribute");
  if (/javascript:/i.test(text)) problems.push("javascript: URL");

  for (const tag of text.matchAll(/<(script|link|img|source|iframe|video|audio|form)\b[^>]*>/gi)) {
    for (const m of tag[0].matchAll(SRC_ATTR)) {
      const url = (m[2] ?? m[3] ?? m[4] ?? "").trim();
      if (/^(https?:)?\/\//i.test(url)) problems.push(`loads from another site: ${url}`);
    }
  }
  return problems;
}
