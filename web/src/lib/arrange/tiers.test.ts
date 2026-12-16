// Study tier: PLUMBING
//
// Keeps the study-tier rule of `AGENTS.md` true for F6's files: every file declares exactly one
// tier in its first comment block, a SUPPORTING file carries "Approach and trade-offs:", the two
// files that decide what a visitor sees are SUPPORTING, and nothing here claims to be CORE.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const folders = [
  new URL("./", import.meta.url).pathname,
  new URL("../../components/arrange/", import.meta.url).pathname,
  new URL("../../../e2e/F6/", import.meta.url).pathname,
];
const files = folders.flatMap((d) => {
  try {
    return readdirSync(d).filter((f) => /\.(tsx?|css)$/.test(f)).map((f) => join(d, f));
  } catch {
    return [];
  }
});

const SUPPORTING = ["scales.ts", "scales.test.ts", "place.ts", "place.test.ts"];

describe("study tiers in F6's files", () => {
  it("finds the files", () => expect(files.length).toBeGreaterThan(12));
  it.each(files)("%s declares exactly one tier, and a SUPPORTING file explains its trade-offs", (file) => {
    const head = readFileSync(file, "utf8").split("\n").slice(0, 60).join("\n");
    const tiers = [...head.matchAll(/^(?:\/\/|\/\*|\s\*) Study tier: (CORE|SUPPORTING|PLUMBING)\b/gm)].map((m) => m[1]);
    expect(tiers).toHaveLength(1);
    expect(tiers[0]).not.toBe("CORE");
    if (tiers[0] === "SUPPORTING") expect(head).toMatch(/^(?:\/\/|\s\*) Approach and trade-offs:/m);
  });
  it.each(SUPPORTING)("%s is SUPPORTING, as the brief says (the chart scales change what visitors see)", (name) => {
    const head = readFileSync(join(folders[0], name), "utf8").slice(0, 200);
    expect(head).toMatch(/Study tier: SUPPORTING/);
  });
});
