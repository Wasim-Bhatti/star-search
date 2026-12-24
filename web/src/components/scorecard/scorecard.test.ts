// Study tier: PLUMBING
//
// The scorecard file: a good one is read, a damaged one is refused, and the one we ship is whole.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseScorecard } from "./scorecard";

const shipped = (): Record<string, unknown> => JSON.parse(readFileSync("public/data/scorecard.json", "utf8")) as Record<string, unknown>;

describe("the scorecard", () => {
  it("we ship is whole, dated, and shows its weakest result too", () => {
    const card = parseScorecard(shipped());
    expect(card.built).toMatch(/^\d{4}-\d\d-\d\d$/);
    expect(card.checks.length).toBeGreaterThanOrEqual(11);
    expect(card.checks.find((c) => c.id === "periods")!.good, "the times of eclipsing pairs are not good yet, and the page must say so").toBe(false);
    expect(card.checks.some((c) => c.independent)).toBe(true);
  });
  it("is refused when it is damaged", () => {
    expect(() => parseScorecard({ ...shipped(), version: 2 })).toThrow(/format/);
    expect(() => parseScorecard({ ...shipped(), checks: [] })).toThrow(/length/);
    expect(() => parseScorecard({ ...shipped(), checks: [{ id: "x" }] })).toThrow(/question/);
    expect(() => parseScorecard(null)).toThrow(/format/);
  });
});
