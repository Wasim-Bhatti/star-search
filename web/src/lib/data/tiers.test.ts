// Study tier: PLUMBING
//
// Keeps the study-tier rule of `CLAUDE.md` true for the data adapter: every file declares
// one tier in its first comment block, a SUPPORTING file carries "Approach and trade-offs:",
// and nothing here claims to be CORE (the adapter has no CORE code).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const folders = [new URL("./", import.meta.url).pathname, new URL("../../../e2e/F1/", import.meta.url).pathname];
const files = folders.flatMap((d) => {
  try {
    return readdirSync(d).filter((f) => /\.tsx?$/.test(f)).map((f) => join(d, f));
  } catch {
    return [];
  }
});

describe("study tiers in F1's files", () => {
  it("finds the files", () => expect(files.length).toBeGreaterThan(8));
  it.each(files)("%s declares exactly one tier, and a SUPPORTING file explains its trade-offs", (file) => {
    const head = readFileSync(file, "utf8").split("\n").slice(0, 60).join("\n");
    const tiers = [...head.matchAll(/^\/\/ Study tier: (CORE|SUPPORTING|PLUMBING)$/gm)].map((m) => m[1]);
    expect(tiers).toHaveLength(1);
    expect(tiers[0]).not.toBe("CORE");
    if (tiers[0] === "SUPPORTING") expect(head).toMatch(/^\/\/ Approach and trade-offs:/m);
  });
});
