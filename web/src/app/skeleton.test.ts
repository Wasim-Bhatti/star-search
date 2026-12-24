// Study tier: PLUMBING
//
// Checks that every package folder named in docs/architecture/front-end.md exists, and that
// every source file declares its study tier (AGENTS.md).
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const web = new URL("../../", import.meta.url).pathname;

const FOLDERS = [
  "lib/data", "lib/render", "components/map", "lib/pick", "components/panel", "lib/portrait",
  "components/portrait", "lib/lightcurve", "components/lightcurve", "lib/arrange",
  "components/arrange", "lib/matches", "components/matches", "lib/a11y", "components/list",
  "lib/motion", "components/credits", "components/frame",
];

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

describe("skeleton", () => {
  it.each(FOLDERS)("src/%s has an index file", (folder) => {
    const dir = join(web, "src", folder);
    expect(existsSync(join(dir, "index.ts")) || existsSync(join(dir, "index.tsx"))).toBe(true);
  });

  it("puts a study tier line in every source file", () => {
    const files = [
      ...walk(join(web, "src")).filter((f) => /\.(ts|tsx|css)$/.test(f)),
      ...walk(join(web, "scripts")),
      ...walk(join(web, "e2e")).filter((f) => /\.(ts)$/.test(f)),
      ...["vite.config.ts", "vitest.config.ts", "playwright.config.ts", "index.html",
        "index.html", "map/index.html", "how-it-works/index.html", "about-the-data/index.html", "how-accurate/index.html"].map((f) => join(web, f)),
    ];
    const missing = files.filter((f) => {
      const head = readFileSync(f, "utf8").slice(0, 400);
      return !/Study tier: (CORE|SUPPORTING|PLUMBING)/.test(head);
    });
    expect(missing.map((f) => relative(web, f))).toEqual([]);
  });
});
