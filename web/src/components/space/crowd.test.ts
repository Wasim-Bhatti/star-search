// Study tier: SUPPORTING
//
// The sentence on how crowded it is: a void is called one only where somebody has looked.
import { describe, expect, it } from "vitest";
import type { Around } from "../../lib/space/engine";
import { crowdDots, crowdWords } from "./crowd";

const at = (more: Partial<Around>): Around => ({ scale: "galaxies", name: null, ratio: 1, nearestLy: 2e7, known: true, ...more });
describe("how crowded it is here", () => {
  it("never calls a place empty that nobody has looked at", () => {
    const words = crowdWords(at({ known: false, ratio: null }))!;
    expect(words).toBe("Too few galaxies are measured here to say how crowded it is.");
  });
  it("names a void, a crowd and an ordinary place, each beside the usual number", () => {
    expect(crowdWords(at({ ratio: 0.12 }))).toBe("This is a void: for every 100 galaxies elsewhere, about 12 here. The nearest galaxy on our map is 20 million light years off.");
    expect(crowdWords(at({ ratio: 8.4 }))).toBe("Crowded: about 8 times as many galaxies here as usual.");
    expect(crowdWords(at({}))).toBe("About as many galaxies here as anywhere.");
    expect(crowdWords(at({ scale: "far stars", name: "m31", ratio: null, nearestLy: 12 }))).toBe("In the Andromeda Galaxy. The nearest star on our map is 12 light years off. Most stars here are too faint for us to see.");
  });
  it("measures stars by those round the Sun, and says which part of the galaxy it is", () => {
    expect(crowdWords(at({ scale: "stars", name: "Local Bubble", ratio: 1 }))).toBe("In the Local Bubble. About as many stars here as round the Sun.");
    expect(crowdWords(at({ scale: "stars", ratio: 0.05 }))).toBe("Lonely: about 1 in 20 of the stars there are round the Sun.");
    expect(crowdWords(at({ scale: "stars", ratio: 400 }))).toBe("Crowded: about 400 times as many stars here as round the Sun.");
    expect(crowdWords(at({ scale: "system" }))).toBeNull();
  });
  it("draws more dots for more neighbours, and at least one", () => {
    expect([0, 0.1, 1, 5, 1000].map(crowdDots)).toEqual([1, 2, 5, 10, 20]);
  });
});
