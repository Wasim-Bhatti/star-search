// Study tier: SUPPORTING
//
// Black holes that feed on a star: the shipped file, a broken one, and the shape that is drawn from it.
//
// Approach and trade-offs:
//   Whether the numbers are right is checked in Python, against Newton's law (`tests/test_feeding.py`).
//   Here the question is whether the page reads them as they are, and whether the picture that follows
//   can be: a star that fits in its own share of space, and gas that truly lands on the disc.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sleeperCard } from "../../components/space/facts";
import { mealOf } from "./feeding";
import { length } from "./frame";
import { stream } from "./gl/pair";
import { parseFeeding } from "./models/measured";
import { lobe } from "./models/pair";
import { bentShare, dazzle } from "./models/recipe";

const text = readFileSync("public/data/space/feeding.json", "utf8");
const all = parseFeeding(JSON.parse(text));
type Loose = ReturnType<typeof JSON.parse>;

describe("the shipped file", () => {
  it("holds 21 black holes, Cygnus X-1 first, each where its distance says", () => {
    expect(all).toHaveLength(21);
    expect(all[0].name).toBe("Cygnus X-1");
    for (const s of all) expect(length(s.at) / s.ly).toBeCloseTo(1, 6);
  });
  it("gives a wind to the three heavy hot stars, and a stream to the rest", () => {
    expect(all.filter((s) => s.feeds!.wind).map((s) => s.name)).toEqual(["Cygnus X-1", "LMC X-1", "M33 X-7"]);
  });
  it.each<[string, (x: Loose) => void]>([
    ["another version", (x) => (x.version = 2)],
    ["a source that is not listed", (x) => (x.list[0].from.suns = 99)],
    ["a source between two others", (x) => (x.list[0].from.suns = 0.5)],
    ["a tilt past the edge", (x) => (x.list[3].tilt = 91)],
    ["a second name as long as a page", (x) => (x.list[0].also = "x".repeat(5000))],
  ])("is refused with %s", (_, change) => {
    const x: Loose = JSON.parse(text);
    change(x);
    expect(() => parseFeeding(x)).toThrow(/feeding\.json/);
  });
});

describe("what is drawn from it", () => {
  it.each(all.map((s) => [s.name, s] as const))("%s: the star and the disc fit beside each other", (_, s) => {
    const { wide, weights, meal } = mealOf(s);
    expect(wide[1]).toBeLessThanOrEqual(lobe(weights));
    expect(wide[1]).toBeGreaterThan(0.85 * lobe(weights)); // each of them nearly fills its share
    expect(meal!.rim).toBeLessThan(lobe(1 / weights));
    expect(meal!.rim + wide[1]).toBeLessThan(1);
    expect(meal!.hole).toBeLessThan(meal!.rim / 1000);
  });
  it.each(all.filter((s) => !s.feeds!.wind).map((s) => [s.name, s] as const))("%s: the falling gas lands on the rim of the disc", (_, s) => {
    const { weights, meal } = mealOf(s);
    const way = stream(weights, meal!.rim);
    expect(length(way[way.length - 1]) / meal!.rim).toBeCloseTo(0.97, 1);
  });
  it("shows the hottest place as it is from near, and never blinds from afar", () => {
    expect(dazzle(10)).toBe(dazzle(59));
    expect(dazzle(1e5) / 1e5).toBeCloseTo(dazzle(1e6) / 1e6, 9);
    expect([bentShare(2), bentShare(40)]).toEqual([0, 1]);
  });
});

describe("the card", () => {
  it("names who weighed it and who placed it, and says what nobody knows", () => {
    const { honest } = sleeperCard(all[1], false);
    expect(honest).toContain("(Rocha and others 2026)");
    expect(honest).toContain("(Nagarajan and El-Badry 2024)");
    expect(honest).toContain("Not known: which way the orbit is turned on the sky");
    expect(sleeperCard(all[0], false).honest).toContain("(Miller-Jones and others 2021)");
  });
  it("never calls one asleep", () => {
    for (const s of all) for (const near of [true, false]) expect(JSON.stringify(sleeperCard(s, near))).not.toMatch(/asleep|sleeping/);
  });
});
