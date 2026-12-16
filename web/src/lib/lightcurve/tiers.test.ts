// Study tier: PLUMBING
//
// Keeps the study-tier rule of `AGENTS.md` true for F5's files: every file declares exactly
// one tier in its first comment block, a SUPPORTING file carries "Approach and trade-offs:",
// and nothing here claims to be CORE (the light curve display has no CORE code). Style sheets use the
// same line inside their first comment.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const folders = [
  new URL("./", import.meta.url).pathname,
  new URL("../../components/lightcurve/", import.meta.url).pathname,
  new URL("../../../e2e/F5/", import.meta.url).pathname,
];
const files = folders.flatMap((d) => {
  try {
    return readdirSync(d).filter((f) => /\.(tsx?|mjs|css)$/.test(f)).map((f) => join(d, f));
  } catch {
    return [];
  }
});

describe("study tiers in F5's files", () => {
  it("finds the files", () => expect(files.length).toBeGreaterThan(12));
  it.each(files)("%s declares exactly one tier, and a SUPPORTING file explains its trade-offs", (file) => {
    const head = readFileSync(file, "utf8").split("\n").slice(0, 60).join("\n");
    const tiers = [...head.matchAll(/^(?:\/\/|\/\*|\s\*) Study tier: (CORE|SUPPORTING|PLUMBING)\b/gm)].map((m) => m[1]);
    expect(tiers).toHaveLength(1);
    expect(tiers[0]).not.toBe("CORE");
    if (tiers[0] === "SUPPORTING") expect(head).toMatch(/^(?:\/\/|\s\*) Approach and trade-offs:/m);
  });
});
