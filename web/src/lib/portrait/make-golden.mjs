// Study tier: PLUMBING
//
// Makes `golden.json`: the output of the slow second implementation (`slow-reference.mjs`)
// for the five textbook stars of the design's "portrait rule" board and for each
// missing-figure form, at the grids the design uses. The tests compare the fast version with
// this file, so it is the contract. Regenerated on 2026-12-16 from the slow version because
// the grain hash (integer-only) and the disc size rule (fitted to the picture) changed and the
// design's script still has the old ones; before that it was written from the design's script.
// Run it again only if the rule changes on purpose (and say so in the change):
//
//   node src/lib/portrait/make-golden.mjs        (from web/)
//
// The ids are the star's AT-HYG id where the star is in the fixtures. The Sun is not in
// them, so its id (0) is this test's own choice.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
import { slowPortrait as portrait } from "./slow-reference.mjs";

const CASES = [
  ["Proxima Centauri", { teff: 3000, radius: 0.15, luminosity: 0.0017, id: 1440825 }, [[21, 11], [33, 20]]],
  ["The Sun", { teff: 5772, radius: 1, luminosity: 1, id: 0 }, [[21, 11], [33, 20]]],
  ["Algol", { teff: 13000, radius: 2.7, luminosity: 180, id: 234034 }, [[21, 11], [33, 20]]],
  ["Arcturus", { teff: 4300, radius: 25, luminosity: 170, id: 1421102 }, [[21, 11], [33, 20]]],
  ["Betelgeuse", { teff: 3600, radius: 760, luminosity: 90000, id: 464934 }, [[21, 11], [33, 20]]],
  ["Width unknown", { teff: 13000, radius: null, luminosity: null, id: 234034 }, [[21, 11], [19, 11]]],
  ["Glow unknown", { teff: 5000, radius: 0.8, luminosity: null, id: 1455030 }, [[21, 11], [19, 11]]],
  ["Temperature unknown", { teff: null, radius: null, luminosity: null, id: 2547551 }, [[21, 11], [19, 11]]],
  ["Temperature unknown, rest known", { teff: null, radius: 1, luminosity: 1, id: 2547551 }, [[21, 11]]],
];

const golden = [];
for (const [name, figures, grids] of CASES) {
  for (const [cols, rows] of grids) golden.push({ name, figures, cols, rows, expected: portrait(figures, { cols, rows }) });
}
writeFileSync(here + "golden.json", JSON.stringify(golden, null, 1) + "\n");
console.log(`wrote ${golden.length} golden portraits`);
