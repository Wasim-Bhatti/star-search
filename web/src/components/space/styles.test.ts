// Study tier: PLUMBING
//
// Every class name that the 3D page's parts use has a rule in the style sheet. The box for a
// visitor's own table once shipped to the preview with none, and every other test passed.
import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("no part of the 3D page is without its styles", () => {
  const here = "src/components/space/";
  const css = readFileSync(`${here}space.css`, "utf8");
  const used = readdirSync(here).filter((f) => f.endsWith(".tsx")).flatMap((f) =>
    [...readFileSync(here + f, "utf8").matchAll(/className="([^"]+)"/g)].flatMap((m) => m[1].split(/\s+/)));
  const ours = [...new Set(used)].filter((c) => /^(space|own)(__|$)/.test(c));
  expect(ours.length).toBeGreaterThan(10);
  expect(ours.filter((c) => !new RegExp(`\\.${c}(?![\\w-])`).test(css))).toEqual([]);
});
