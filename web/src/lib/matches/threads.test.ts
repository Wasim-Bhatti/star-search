// Study tier: PLUMBING
import { describe, expect, it } from "vitest";
import { threadTo } from "./threads";

const box = { left: 0, top: 0, right: 100, bottom: 50 };
const from = { x: 50, y: 25 };

describe("a thread", () => {
  it("ends on a match that can be seen", () => expect(threadTo(from, { x: 90, y: 10 }, box)).toEqual({ end: { x: 90, y: 10 }, inside: true }));
  it.each([
    [{ x: 250, y: 25 }, { x: 100, y: 25 }], [{ x: 50, y: -75 }, { x: 50, y: 0 }], [{ x: -50, y: 125 }, { x: 25, y: 50 }], [{ x: 150, y: 125 }, { x: 75, y: 50 }],
  ])("to %o stops at the edge on the way", (to, end) => expect(threadTo(from, to, box)).toEqual({ end, inside: false }));
  it("always ends on the edge, in the match's direction, wherever the match is", () => {
    for (let a = 0; a < 360; a += 7) {
      const to = { x: 50 + 1e4 * Math.cos(a), y: 25 + 1e4 * Math.sin(a) };
      const t = threadTo(from, to, box)!;
      expect(Math.min(t.end.x, 100 - t.end.x, t.end.y, 50 - t.end.y)).toBeCloseTo(0);
      expect(Math.atan2(t.end.y - 25, t.end.x - 50)).toBeCloseTo(Math.atan2(to.y - 25, to.x - 50));
    }
  });
  it("is not drawn from a star that is off the screen", () => expect(threadTo({ x: -5, y: 10 }, from, box)).toBeNull());
});
