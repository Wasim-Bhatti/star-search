// Study tier: PLUMBING
//
// Keeps the study-tier rule of `AGENTS.md` true for F2's files: one tier per file, in the
// first comment block; a SUPPORTING file carries "Approach and trade-offs:"; no CORE code.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const folders = [
  new URL("./", import.meta.url).pathname,
  new URL("../../components/map/", import.meta.url).pathname,
  new URL("../../../e2e/F2/", import.meta.url).pathname,
];
const files = folders.flatMap((d) => {
  try {
    return readdirSync(d).filter((f) => /\.(tsx?|css)$/.test(f)).map((f) => join(d, f));
  } catch {
    return [];
  }
});

const SUPPORTING = ["lod.ts", "marks.ts", "labels.ts", "scale.ts"];

describe("study tiers in F2's files", () => {
  it("finds the files", () => expect(files.length).toBeGreaterThan(12));
  it.each(files)("%s declares exactly one tier, and a SUPPORTING file explains its trade-offs", (file) => {
    const head = readFileSync(file, "utf8").split("\n").slice(0, 80).join("\n");
    const tiers = [...head.matchAll(/^(?:\/\/|\/\*|\s*\*) ?Study tier: (CORE|SUPPORTING|PLUMBING)/gm)].map((m) => m[1]);
    expect(tiers).toHaveLength(1);
    expect(tiers[0]).not.toBe("CORE");
    if (tiers[0] === "SUPPORTING") expect(head).toMatch(/Approach and trade-offs:/);
  });
  it.each(SUPPORTING)("%s is SUPPORTING, as the brief and the rules say", (name) => {
    const head = readFileSync(join(folders[0], name), "utf8").slice(0, 200);
    expect(head).toMatch(/Study tier: SUPPORTING/);
  });
});
