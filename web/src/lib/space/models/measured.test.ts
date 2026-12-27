// Study tier: SUPPORTING
//
// The numbers somebody measured, as the page reads them: the shipped file, a hostile one, where the
// star beside a sleeping black hole is, and how many stars a cluster's weight comes to.
//
// Approach and trade-offs:
//   Whether the numbers are right is checked in Python, against the discovery papers
//   (`tests/test_measured.py`). Here the question is whether the page draws what the file says.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { length, minus, type Vec3 } from "../frame";
import { LY_PER_AU } from "../planets";
import { parseMeasured, pathAt, starBeside, starsIn } from "./measured";

const text = readFileSync("public/data/space/measured.json", "utf8");
const shipped = parseMeasured(JSON.parse(text));
/** The shipped file as loose text, so that a test can break it. */
type Loose = ReturnType<typeof JSON.parse>;
const broken = (change: (x: Loose) => void): unknown => {
  const x: Loose = JSON.parse(text);
  change(x);
  return x;
};

describe("the shipped file", () => {
  it("holds Gaia's 26 black holes, nearest first, each where its distance says", () => {
    expect(shipped.near).toHaveLength(26);
    shipped.near.forEach((s, i) => {
      expect(length(s.at)).toBeCloseTo(s.ly, 3);
      if (i > 0) expect(s.ly).toBeGreaterThanOrEqual(shipped.near[i - 1].ly);
      expect(s.between[0]).toBeLessThanOrEqual(s.suns);
      expect(s.between[1]).toBeGreaterThanOrEqual(s.suns);
    });
  });
  it("credits everybody whose weight it uses", () => {
    expect(shipped.galaxies.size).toBeGreaterThan(100);
    for (const g of shipped.galaxies.values()) expect(g.by).toMatch(/\d{4}$/);
  });
  it("has a heaviest old cluster of about 4 million Suns, which is Omega Centauri", () => {
    const heaviest = Math.max(...shipped.globulars.suns);
    expect(heaviest).toBeGreaterThan(3e6);
    expect(heaviest).toBeLessThan(5e6);
  });
});

describe("the blue stars and the metals of the balls of old stars", () => {
  const names = (JSON.parse(readFileSync("public/data/deep/names.json", "utf8")) as { globulars: string[] }).globulars;
  const of = (name: string): (number | null)[] => [shipped.globulars.blue[names.indexOf(name)], shipped.globulars.metals[names.indexOf(name)]];
  it("has 47 Tucanae all orange and Hercules (Messier 13) full of blue ones", () => {
    expect(of("NGC 104")).toEqual([-0.99, -0.72]);
    expect(of("NGC 6205")).toEqual([0.97, -1.53]);
  });
  it("says null where nobody has counted, and one value for each cluster", () => {
    expect(shipped.globulars.blue).toHaveLength(names.length);
    expect(shipped.globulars.blue.filter((x) => x === null).length).toBeGreaterThan(20);
  });
});

describe("a file that is not what it says", () => {
  it.each<[string, (x: Loose) => void]>([
    ["another version", (x) => (x.version = 2)],
    ["a weight below zero", (x) => (x.near[0].suns = -1)],
    ["an orbit that never closes", (x) => (x.near[0].squash = 1)],
    ["text for a number", (x) => (x.near[0].ly = "650")],
    ["a name as long as a page", (x) => (x.near[0].name = "x".repeat(5000))],
    ["columns that do not match", (x) => x.clusters.age.pop()],
    ["bluer than all blue", (x) => (x.globulars.blue[0] = 1.2)],
    ["metals that do not match", (x) => x.globulars.metals.pop()],
    ["a galaxy with half its numbers", (x) => (x.galaxies[0] = [1, 2])],
    ["a list without end", (x) => (x.near = Array(201).fill(x.near[0]))],
  ])("is refused: %s", (_, change) => {
    expect(() => parseMeasured(broken(change))).toThrow(/measured\.json/);
  });
});

describe("the star beside a black hole", () => {
  const bh3 = shipped.near.find((s) => s.name === "Gaia BH3")!;
  const apart = (v: Vec3): number => length(v) / LY_PER_AU;
  it("comes closest on the day the catalogue gives, and is farthest half a turn later", () => {
    expect(apart(starBeside(bh3, bh3.nearest))).toBeCloseTo(bh3.au * (1 - bh3.squash), 3);
    expect(apart(starBeside(bh3, bh3.nearest + bh3.days / 2))).toBeCloseTo(bh3.au * (1 + bh3.squash), 3);
    expect(apart(minus(starBeside(bh3, bh3.nearest + bh3.days), starBeside(bh3, bh3.nearest)))).toBeCloseTo(0, 3);
  });
  it("sweeps the same area each day, as Kepler found", () => {
    const swept = (day: number): number => {
      const [a, b] = [starBeside(bh3, day), starBeside(bh3, day + 1)];
      return length([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]);
    };
    expect(swept(bh3.nearest + 5) / swept(bh3.nearest + bh3.days / 2)).toBeCloseTo(1, 2);
  });
  it("stays on the line that is drawn", () => {
    const line = Array.from({ length: 2000 }, (_, i) => pathAt(bh3, (i / 2000) * 2 * Math.PI));
    const at = starBeside(bh3, 9490);
    expect(Math.min(...line.map((p) => apart(minus(p, at))))).toBeLessThan(0.05);
  });
});

describe("how many stars a weight comes to", () => {
  it("twice the weight is twice the stars", () => {
    expect(starsIn(20_000, 1e8, 0.1) / starsIn(10_000, 1e8, 0.1)).toBeCloseTo(2, 2);
  });
  it("a young cluster has one or two stars for each Sun of weight, and fewer when only the brighter ones are counted", () => {
    const all = starsIn(1000, 1.2e8, 0.08);
    expect(all).toBeGreaterThan(1000);
    expect(all).toBeLessThan(3000);
    expect(starsIn(1000, 1.2e8, 1)).toBeLessThan(all / 5);
  });
});
