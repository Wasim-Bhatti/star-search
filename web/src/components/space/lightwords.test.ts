// Study tier: PLUMBING
//
// The words on the light strip, made from lives we know the answer to.
import { describe, expect, it } from "vitest";
import { knownCouple, KNOWN_PAIRS, lifeOfOne, lifeOfPair } from "../../lib/space/living";
import { lightWords, shareWords, spanWords } from "./lightwords";

const place = [20, 60, -30] as const;
describe("the words on the light strip", () => {
  it("fit the size of a number", () => {
    expect([spanWords(0.04), spanWords(0.5), spanWords(2.867328), spanWords(104.02)]).toEqual(["58 minutes", "12 hours", "2.87 days", "104 days"]);
    expect([shareWords(0.34), shareWords(0.012), shareWords(0.0031)]).toEqual(["34%", "1.2%", "3.1 parts in a thousand"]);
  });
  it("name who measured Algol, and that the stars hide each other", () => {
    const w = lightWords(lifeOfPair(knownCouple(KNOWN_PAIRS[14576]), place, "s1", 2.867328, "EA/SD", null));
    expect(w.title).toBe("Two stars, once round every 2.87 days");
    expect(w.line).toContain("one hides part of the other");
    expect(w.honest).toContain("Baron et al. 2012");
    expect(w.honest).toContain("worked out, not measured");
  });
  it("tell a measured dip as the least it can be, and Algol's as the eye sees it", () => {
    const measured = (hip: number) => lightWords(lifeOfPair(knownCouple(KNOWN_PAIRS[hip]), place, "s1", 2.867328, "EA/SD", [0.66, 1, 0.95, 1])).line;
    expect(measured(14576)).toContain("at least 34% of the light is gone, as TESS saw it in red light. To the eye it goes from magnitude 2.1 to 3.4, a loss of 70% (AAVSO).");
    expect(lightWords(lifeOfPair(knownCouple(KNOWN_PAIRS[14576]), place, "s1", 2.867328, "EA/SD", null)).line).not.toContain("at least");
  });
  it("do not claim an eclipse for Spica", () => {
    expect(lightWords(lifeOfPair(knownCouple(KNOWN_PAIRS[65474]), place, "s1", 4.0145, "ELL", null)).line).toContain("neither hides the other");
  });
  it("say of our own fits that they are ours, and of every other star what is drawn", () => {
    const known = knownCouple(KNOWN_PAIRS[14576]);
    expect(lightWords(lifeOfPair({ ...known, by: null, off: 0.01 }, place, "s1", 3, "EA", [0.7, 1, 0.9, 1])).honest).toContain("Another pair could give nearly the same curve");
    for (const [manner, word] of [["patches", "Turns once every"], ["breath", "Swells"], ["waves", "Trembles"]] as const) {
      const w = lightWords(lifeOfOne(manner, [0.98, 1, 0.99, 1], 3, "BY", "s1"));
      expect(w.title).toContain(word);
      expect(w.line).toContain("changes by at least 2%");
      expect(w.honest).toMatch(/drawn/);
    }
  });
});
