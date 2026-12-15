// Study tier: PLUMBING
//
// Makes `golden.json`: the exact output of the reference `portrait()` in
// `docs/design/concept/source/build-concept-v2.mjs` for the five textbook stars of the
// design's "portrait rule" board and for each missing-figure form, at the grids the design
// uses. The tests compare our port with this file, so it is the contract. Run it again only
// if Wasim changes the rule in the design (and say so in the change):
//
//   node src/lib/portrait/make-golden.mjs        (from web/)
//
// The ids are the star's AT-HYG id where the star is in the fixtures. The Sun is not in
// them, so its id (0) is this test's own choice.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const { portrait } = await import(new URL("../../../../docs/design/concept/source/build-concept-v2.mjs", import.meta.url));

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
