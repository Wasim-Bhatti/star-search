// Study tier: SUPPORTING
//
// Every world against NASA JPL's own positions (`benchmarks/horizons.csv`), on 21 days from 1901
// to 2049.
//
// Approach and trade-offs:
//   The angle between where we put a world and where JPL does is what a visitor could notice, so
//   that is what is tested, with the distance beside it. The marks are what each method can do,
//   rounded up a little, and a check at the end puts a mistake in to see that it would be caught.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dot, plus, scaled, unit } from "./camera";
import { length, minus, type Vec3 } from "./frame";
import { daysSince2000, planetPlace, toGalaxy, type PlanetName } from "./planets";
import { evenTime } from "./moons";
import { axesNow, BODIES, bodyNamed, bodyPlace, KM_PER_LY } from "./worlds";

const rows = readFileSync("../benchmarks/horizons.csv", "utf8").split("\n").slice(2).filter(Boolean).map((l) => l.split(","));
const degrees = (a: Vec3, b: Vec3): number => (Math.acos(Math.min(1, dot(unit(a), unit(b)))) * 180) / Math.PI;
/** Where we put a world: from the Sun, or a moon from its planet, in kilometres. */
function ours(name: string, days: number): Vec3 {
  const b = bodyNamed(name)!;
  const at = bodyPlace(b, days);
  const from = b.orbit === undefined ? ([0, 0, 0] as Vec3) : planetPlace(b.orbit.of as PlanetName, days);
  return minus(at, from).map((x) => x * KM_PER_LY) as unknown as Vec3;
}
/** Most degrees off, and most of the distance off, that each may be. */
const MARKS: Record<string, readonly [number, number]> = {
  Mercury: [0.01, 0.001], Venus: [0.01, 0.001], Earth: [0.01, 0.001], Mars: [0.03, 0.001], Jupiter: [0.12, 0.002], Saturn: [0.22, 0.005], Uranus: [0.035, 0.002],
  Neptune: [0.02, 0.001], Pluto: [0.02, 0.002], Moon: [0.025, 0.0005], Io: [0.2, 0.002], Europa: [0.2, 0.002], Ganymede: [0.3, 0.002], Callisto: [0.2, 0.002],
  Enceladus: [0.6, 0.004], Titan: [0.2, 0.002], Triton: [0.02, 0.001], Charon: [0.02, 0.001],
};

describe("the worlds stand where JPL says", () => {
  it("covers every world we draw", () => {
    expect([...new Set(rows.map((r) => r[0]))].sort()).toEqual(BODIES.map((b) => b.name).sort());
    expect(rows.length).toBeGreaterThanOrEqual(BODIES.length * 20);
  });
  for (const name of Object.keys(MARKS))
    it(name, () => {
      let [turn, far] = [0, 0];
      for (const [, days, x, y, z] of rows.filter((r) => r[0] === name)) {
        const [a, b] = [ours(name, Number(days)), toGalaxy(Number(x), Number(y), Number(z))];
        turn = Math.max(turn, degrees(a, b));
        far = Math.max(far, Math.abs(length(a) / length(b) - 1));
      }
      expect(turn, "degrees off").toBeLessThan(MARKS[name][0]);
      expect(far, "share of the distance off").toBeLessThan(MARKS[name][1]);
    });
  // Where the middle of the Moon's shadow falls, against NASA's list of eclipses (F. Espenak).
  for (const [day, lat, lon] of [["2027-08-02T10:06:50Z", 25.5, 33.2], ["2024-04-08T18:17:21Z", 25.3, -104.1], ["2017-08-21T18:25:32Z", 37, -87.7], ["1999-08-11T11:03:07Z", 45.1, 24.3]] as const)
    it(`the eclipse of ${day.slice(0, 10)} falls where it did or will`, () => {
      const t = evenTime(daysSince2000(new Date(day)));
      const earth = bodyNamed("Earth")!;
      const at = bodyPlace(earth, t);
      const moon = bodyPlace(bodyNamed("Moon")!, t);
      const from = minus(moon, at).map((x) => (x * KM_PER_LY) / 6371) as unknown as Vec3;
      const way = unit(moon);
      const b = dot(from, way);
      const inside = b * b - dot(from, from) + 1;
      expect(inside, "the shadow meets the Earth").toBeGreaterThan(0);
      const spot = plus(from, scaled(way, -b - Math.sqrt(inside)));
      const [x, y, z] = axesNow(earth, t, at).map((a) => dot(a, spot));
      const [p, l] = [(lat * Math.PI) / 180, (lon * Math.PI) / 180];
      const km = 6371 * Math.acos(Math.min(1, unit([x, y, z])[0] * Math.cos(p) * Math.cos(l) + y * Math.cos(p) * Math.sin(l) + z * Math.sin(p)));
      expect(km).toBeLessThan(90);
    });
  it("would notice a clock an hour wrong", () => {
    const r = rows.find((x) => x[0] === "Io")!;
    expect(degrees(ours("Io", Number(r[1]) + 1 / 24), toGalaxy(Number(r[2]), Number(r[3]), Number(r[4])))).toBeGreaterThan(MARKS.Io[0]);
  });
});
