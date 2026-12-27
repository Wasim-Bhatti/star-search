// Study tier: PLUMBING
//
// The known-planets file: read when good, refused when not.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parsePlanets, widthSeen } from "./planets";

const planet = { name: "Proxima Cen b", year: 2016, method: "Radial Velocity", period_d: 11.18, radius_earth: null, mass_earth: 1.07 };
const file = (stars: unknown) => ({ format: "star-search-planets", version: 1, stars });

describe("planets.json", () => {
  it("keeps what is known and leaves the rest unknown", () => {
    expect(parsePlanets(file({ 70890: [planet] })).get(70890)).toEqual([
      { name: "Proxima Cen b", year: 2016, method: "Radial Velocity", periodD: 11.18, radiusEarth: null, massEarth: 1.07, kelvin: null },
    ]);
    expect(parsePlanets(file({})).size).toBe(0);
  });
  it("keeps the marks of what was worked out, and only where they are true", () => {
    const [p] = parsePlanets(file({ 1: [{ ...planet, radius_earth: 1.02, radius_by_rule: true, mass_at_least: true, mass_by_rule: false }] })).get(1)!;
    expect([p.widthByRule, p.atLeast, p.weightByRule]).toEqual([true, true, undefined]);
    expect([widthSeen(p), widthSeen({ ...p, widthByRule: undefined }), widthSeen({ ...p, widthByRule: undefined, method: "Imaging" }), widthSeen({ ...p, widthByRule: undefined, atMost: true })]).toEqual([false, true, false, false]);
  });
  const bad: [string, unknown][] = [
    ["no format", { stars: {} }], ["a star that is not a number", file({ __proto__x: [planet] })], ["an empty list", file({ 1: [] })],
    ["a planet with no name", file({ 1: [{ ...planet, name: 4 }] })], ["a year that is text", file({ 1: [{ ...planet, year: "2016" }] })],
    ["a negative orbit", file({ 1: [{ ...planet, period_d: -1 }] })], ["nothing", null],
  ];
  for (const [what, json] of bad) it(`refuses ${what}`, () => expect(() => parsePlanets(json)).toThrow());
  it("the site's own file is good and holds TRAPPIST-1's seven", () => {
    const all = parsePlanets(JSON.parse(readFileSync("public/data/map/planets.json", "utf8")));
    expect([...all.values()].filter((l) => l[0].name.startsWith("TRAPPIST-1 ")).map((l) => l.length)).toEqual([7]);
  });
});
