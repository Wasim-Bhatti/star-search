// Study tier: PLUMBING
//
// Checks the contrast arithmetic and the project's required ratios.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { check, contrastRatio } from "./contrast.mjs";

describe("contrastRatio", () => {
  it("is 21 for black on white and 1 for the same colour", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#777777", "#777777")).toBeCloseTo(1, 5);
  });
});

describe("token pairs", () => {
  const css = readFileSync(new URL("../src/styles/tokens.css", import.meta.url), "utf8");
  const results = check(css);
  const ratio = (fg: string, bg: string) => results.find((r) => r.fg === fg && r.bg === bg)!.ratio;

  it("meets the ratios the design records against --sky", () => {
    expect(ratio("--text", "--sky")).toBeCloseTo(16.4, 1);
    expect(ratio("--muted", "--sky")).toBeCloseTo(8.0, 1);
    expect(ratio("--faint", "--sky")).toBeCloseTo(4.7, 1);
  });

  it("passes every pair that must pass", () => {
    expect(results.filter((r) => r.mustPass && !r.passes)).toEqual([]);
  });

  it("reports faint text on a selected row (3.5:1) as not allowed", () => {
    expect(ratio("--faint", "--selected")).toBeCloseTo(3.5, 1);
    expect(results.find((r) => r.bg === "--selected")!.passes).toBe(false);
  });
});
