// Study tier: PLUMBING
//
// Checks the text colours against the page grounds, from the values in
// src/styles/tokens.css. Exits with an error if a pair that must pass does not.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

/** @param {string} css @returns {Record<string, string>} custom property name to value */
export function parseTokens(css) {
  const out = {};
  css = css.replace(/\/\*[\s\S]*?\*\//g, "");
  for (const m of css.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/gi)) out[m[1]] = m[2].trim();
  return out;
}

/** @param {string} hex like "#edebe6" */
function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  const lin = (c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
}

/** WCAG contrast ratio between two #rrggbb colours. */
export function contrastRatio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Pairs to check: [text token, ground token, minimum ratio, must it pass]. */
export const PAIRS = [
  ["--text", "--sky", 16.4, true],
  ["--muted", "--sky", 8.0, true],
  ["--faint", "--sky", 4.5, true],
  ["--text", "--ground", 15.0, true],
  ["--muted", "--ground", 7.0, true],
  ["--faint", "--ground", 4.5, true],
  ["--accent", "--sky", 3.0, true],
  ["--faint", "--selected", 4.5, false], // fails (about 3.5): never put faint text on a selected row
];

export function check(css) {
  const t = parseTokens(css);
  return PAIRS.map(([fg, bg, min, mustPass]) => {
    const ratio = contrastRatio(t[fg], t[bg]);
    return { fg, bg, ratio, min, mustPass, passes: ratio >= min - 0.05 };
  });
}

function main() {
  const css = readFileSync(join(here, "../src/styles/tokens.css"), "utf8");
  let bad = false;
  for (const r of check(css)) {
    const ok = r.mustPass ? r.passes : !r.passes;
    const note = r.mustPass ? (r.passes ? "ok" : "FAIL") : r.passes ? "UNEXPECTEDLY PASSES" : "not allowed (as expected)";
    console.log(`${r.fg.padEnd(9)} on ${r.bg.padEnd(10)} ${r.ratio.toFixed(2).padStart(6)}:1  needs ${r.min}  ${note}`);
    if (!ok) bad = true;
  }
  if (bad) process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
