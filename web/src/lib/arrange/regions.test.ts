// Study tier: PLUMBING
//
// Checks the plain-English names given to groups of variable stars, and where a name is put on
// the "How light changes" chart.
import { describe, expect, it } from "vitest";
import { familyOf, placeRegionLabels, type RegionLabel } from "./regions";

describe("the name of a star's family, from its VSX type", () => {
  it.each([
    ["EA", "Eclipsing pairs"], ["EA/SD", "Eclipsing pairs"], ["EB", "Eclipsing pairs"], ["EW", "Eclipsing pairs"],
    ["ELL", "Stretched pairs"],
    ["DCEPS", "Cepheids"], ["DCEP", "Cepheids"], ["CEP", "Cepheids"],
    ["DSCT", "Delta Scuti stars"], ["DSCTC", "Delta Scuti stars"],
    ["RRAB", "RR Lyrae stars"],
    ["SR", "Slow pulsating giants"], ["SRC", "Slow pulsating giants"], ["M", "Slow pulsating giants"],
    ["L", "Irregular giants"], ["LB", "Irregular giants"], ["LC", "Irregular giants"],
    ["BY", "Spotted stars"], ["ROT", "Spotted stars"],
    ["ACYG", "Hot shimmering stars"], ["SPBe+BE", "Hot shimmering stars"],
  ])("%s is %s", (type, name) => expect(familyOf(type)).toBe(name));

  it("has no name for a type it does not know, or for no type", () => {
    for (const t of ["VAR:", "CST", "CST:", "", "ZZZ", null]) expect(familyOf(t)).toBeNull();
  });
});

describe("where the names go", () => {
  const box = { left: 0, top: 0, width: 400, height: 300 };
  const at = (name: string, count: number, x: number, y: number): RegionLabel => ({ name, count, x, y });

  it("puts a name beside its stars, inside the chart", () => {
    const [p] = placeRegionLabels([at("Cepheids", 5, 0.5, 0.5)], box, 7);
    expect(p.name).toBe("Cepheids");
    expect(p.x).toBeGreaterThan(200 - 1);
    expect(p.y).toBeLessThan(150 + 1);
  });

  it("keeps a name inside the chart even for stars at the very edge", () => {
    for (const [x, y] of [[0, 0], [1, 1], [1, 0], [0, 1]]) {
      const [p] = placeRegionLabels([at("Eclipsing pairs", 3, x, y)], box, 7);
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x + "Eclipsing pairs".length * 7).toBeLessThanOrEqual(400);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(300);
    }
  });

  it("drops the name with fewer stars when two would overlap, and keeps the one with more", () => {
    const placed = placeRegionLabels([at("Spotted stars", 2, 0.5, 0.5), at("Cepheids", 9, 0.5, 0.5)], box, 7);
    expect(placed.map((p) => p.name)).toEqual(["Cepheids"]);
  });

  it("keeps both when they are apart", () => {
    const placed = placeRegionLabels([at("Spotted stars", 2, 0.1, 0.1), at("Cepheids", 9, 0.1, 0.9)], box, 7);
    expect(placed.map((p) => p.name)).toEqual(["Cepheids", "Spotted stars"]);
  });
});
