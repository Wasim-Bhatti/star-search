// Study tier: SUPPORTING
//
// The three rules of the sound: farther is lower, blue is brighter than red, crowded places ring more.
import { describe, expect, it } from "vitest";
import { voiceOf } from "./voice";

const WHITE = [255, 255, 255] as const;
describe("what a place sounds like", () => {
  it("falls with every power of ten away from home and stays within what a small speaker can play", () => {
    const roots = Array.from({ length: 19 }, (_, i) => voiceOf(10 ** (i - 6), WHITE, 1).root);
    for (let i = 1; i < roots.length; i++) expect(roots[i]).toBeLessThanOrEqual(roots[i - 1]);
    expect(roots[0]).toBeLessThan(230);
    expect(roots.at(-1)).toBeCloseTo(55);
  });
  it("is brighter for Rigel's blue than for Betelgeuse's orange", () => {
    expect(voiceOf(500, [170, 190, 255], 1).bright).toBeGreaterThan(voiceOf(500, [255, 190, 130], 1).bright);
  });
  it("rings in a crowd, falls nearly still in a void, and makes no claim where nobody has looked", () => {
    const bells = (ratio: number | null) => voiceOf(1e8, WHITE, ratio).bells;
    expect(bells(100)).toBeGreaterThan(bells(1) * 5);
    expect(bells(0.05)).toBeLessThan(bells(1) / 5);
    expect(bells(0)).toBe(0);
    expect(bells(null)).toBeLessThan(bells(1));
  });
});
