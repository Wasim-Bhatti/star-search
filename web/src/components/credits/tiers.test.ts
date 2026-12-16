// Study tier: PLUMBING
//
// Keeps the study-tier rule of `AGENTS.md` true for F10's files: every file declares exactly
// one tier in its first comment block, a SUPPORTING file carries "Approach and trade-offs:",
// and nothing here claims to be CORE. The two text pages declare it in their first comment.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const here = new URL("./", import.meta.url).pathname;
const e2e = new URL("../../../e2e/F10/", import.meta.url).pathname;
const pages = ["../../../how-it-works/index.html", "../../../about-the-data/index.html"].map((p) => new URL(p, import.meta.url).pathname);
const files = [here, e2e].flatMap((d) => {
  try {
    return readdirSync(d).filter((f) => /\.(tsx?|mjs|css)$/.test(f)).map((f) => join(d, f));
  } catch {
    return [];
  }
});

describe("study tiers in F10's files", () => {
  it("finds the files", () => expect(files.length).toBeGreaterThan(6));
  it.each([...files, ...pages])("%s declares exactly one tier, and a SUPPORTING file explains its trade-offs", (file) => {
    const head = readFileSync(file, "utf8").split("\n").slice(0, 60).join("\n");
    const tiers = [...head.matchAll(/(?:^|\s)(?:\/\/|\/\*|\*|<!--)\s*Study tier: (CORE|SUPPORTING|PLUMBING)\b/gm)].map((m) => m[1]);
    expect(tiers).toHaveLength(1);
    expect(tiers[0]).not.toBe("CORE");
    if (tiers[0] === "SUPPORTING") expect(head).toMatch(/Approach and trade-offs:/);
  });
});
