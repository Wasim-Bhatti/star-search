// Study tier: SUPPORTING
//
// Reads the list of clouds that the site ships, refuses broken ones, and checks that a model follows
// what was measured of its cloud.
// Approach and trade-offs: most checks run over the shipped file, so a new list that breaks a rule fails here.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cloudCard } from "../../../components/space/cloudcard";
import { dot, scaled, unit } from "../camera";
import { axisOf, cloudRadius, parseClouds, recipeOf, sizeShare, type Cloud } from "./clouds";

const file = JSON.parse(readFileSync("public/data/space/nebulae.json", "utf8")) as { list: Record<string, unknown>[] };
const { list, famous } = parseClouds(file);
const named = (name: string): Cloud => list.find((c) => c.name === name)!;

describe("the list of clouds", () => {
  it("shows the cloud we fly to while it is a small patch, and others only when they are wide", () => {
    expect([sizeShare(10), sizeShare(40)]).toEqual([0, 1]);
    expect([sizeShare(3, true), sizeShare(10, true)]).toEqual([0, 1]);
  });
  it("holds a thousand, the well-known ones first", () => {
    expect(list.length).toBeGreaterThan(1000);
    expect(list.slice(0, famous).map((c) => c.name)).toEqual(expect.arrayContaining(["Orion Nebula", "Crab Nebula", "Ring Nebula", "Helix Nebula", "Eagle Nebula"]));
  });
  it("is refused when a value is not one that can be", () => {
    const broken = (change: Record<string, unknown>): unknown => ({ ...file, list: [{ ...file.list[0], ...change }] });
    expect(() => parseClouds(broken({}))).toThrow(); // `famous` counts more than there are
    const one = (change: Record<string, unknown>): unknown => ({ ...(broken(change) as object), famous: 1 });
    expect(() => parseClouds(one({}))).not.toThrow();
    for (const change of [{ ly: -1 }, { ly: "near" }, { l: 400 }, { kind: "cloud" }, { long: 1e9 }, { name: "x".repeat(500) }, { from: { ly: 99 } }, { shell: "Q" }, { kelvin: NaN }])
      expect(() => parseClouds(one(change)), JSON.stringify(change)).toThrow();
    for (const all of [null, [], {}, { ...file, version: 2 }]) expect(() => parseClouds(all)).toThrow();
  });
});

describe("the model of a cloud", () => {
  it("is as wide as measured", () => {
    expect(2 * cloudRadius(named("Orion Nebula"))).toBeCloseTo(22.2, 0); // 60 arcminutes at 1,272 light years
    expect(2 * cloudRadius(named("Crab Nebula"))).toBeGreaterThan(11);
    expect(2 * cloudRadius(named("Crab Nebula"))).toBeLessThan(13);
  });
  it("has the build of its kind", () => {
    expect(recipeOf(named("Orion Nebula")).form).toBe(0);
    expect(recipeOf(named("Veil Nebula")).form).toBe(1);
    expect(recipeOf(named("Crab Nebula")).form).toBe(2);
    expect(recipeOf(named("Ring Nebula")).form).toBe(3);
  });
  it("has more green-blue light where the star is hotter", () => {
    const c = named("Orion Nebula");
    const reach = (kelvin: number): number => recipeOf({ ...c, kelvin }).oxygen;
    expect(reach(31_000)).toBeLessThan(reach(37_000));
    expect(reach(37_000)).toBeLessThan(reach(43_000));
  });
  it("shows the Ring Nebula end on, from here", () => {
    const c = named("Ring Nebula");
    expect(dot(axisOf(c, recipeOf(c)), unit(scaled(c.at, -1)))).toBeGreaterThan(0.95);
  });
  it("stays within its limits for every cloud we have", () => {
    for (const c of list) {
      const r = recipeOf(c);
      expect(recipeOf(c)).toEqual(r);
      for (const v of [r.slim, r.shell, r.thick, r.waist]) expect(v > 0 && v <= 1, `${c.name}: ${v}`).toBe(true);
      expect(cloudRadius(c)).toBeGreaterThan(0);
    }
  });
});

describe("the card of a cloud", () => {
  it("gives the year of an explosion that people saw, and never of one they did not", () => {
    expect(cloudCard(named("Crab Nebula")).lines.join(" ")).toContain("in the year 1054");
    expect(cloudCard(named("SN 1006")).lines.join(" ")).toContain("in the year 1006");
    expect(cloudCard(named("Cassiopeia A")).lines.join(" ")).toContain("exploded about 350 years ago");
    expect(cloudCard(named("3C 58")).lines.join(" ")).not.toContain("1181");
  });
  it("says who measured it, what is drawn, and when no width is known", () => {
    expect(cloudCard(named("Orion Nebula")).honest).toMatch(/drawn to fit.*pale grey.*Distance: Shen et al\. 2025/);
    const bare: Cloud = { ...named("Ring Nebula"), long: null, short: null };
    expect(cloudCard(bare).honest).toContain("Nobody we know of has measured its width");
    expect(cloudCard(bare).lines.join(" ")).not.toContain("wide");
    for (const c of list) expect([cloudCard(c).title, ...cloudCard(c).lines, cloudCard(c).honest].join(" ")).not.toMatch(/NaN|undefined|null|Infinity/);
  });
});
