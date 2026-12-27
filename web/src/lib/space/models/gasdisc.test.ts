// Study tier: SUPPORTING
//
// Approach and trade-offs:
//   The numbers are typed from two papers. The tests check that each has its paper, that its star is on our map, and that a
//   disc drawn round the pole we work out looks on the sky as the paper says: as round, and lying the same way.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { refsFor } from "../../guide/cite";
import { basisFor, dot, plus, scaled, unit } from "../camera";
import type { Vec3 } from "../frame";
import { fromSky } from "../worlds";
import { DISCS, discPole } from "./gasdisc";

const NORTH = fromSky(0, 90);
const names = new Set<string>((JSON.parse(readFileSync("public/data/map/stars/text.json", "utf8")) as { name: string[] }).name);

describe("discs of gas round hot stars", () => {
  it("each have a paper, and a star on our map", () => {
    for (const [name, d] of Object.entries(DISCS)) {
      expect(names, name).toContain(name);
      expect(refsFor(d.by), d.by).toHaveLength(1);
    }
  });

  it("look on the sky as they were measured", () => {
    const home = fromSky(84.41, 21.14), up = unit(plus(NORTH, scaled(home, -dot(NORTH, home)))), east = unit(fromSky(84.41 + 90, 0));
    for (const [name, d] of Object.entries(DISCS)) {
      const [a, b] = basisFor(discPole(d, home, NORTH));
      let longest = { size: 0, way: 0 }, shortest = 1;
      for (let i = 0; i < 3600; i++) {
        const p: Vec3 = plus(scaled(a, Math.cos((i * Math.PI) / 1800)), scaled(b, Math.sin((i * Math.PI) / 1800)));
        const [n, e] = [dot(p, up), dot(p, east)], size = Math.hypot(n, e);
        if (size > longest.size) longest = { size, way: ((Math.atan2(e, n) * 180) / Math.PI + 180) % 180 };
        shortest = Math.min(shortest, size);
      }
      expect(shortest, name).toBeCloseTo(d.round, 2);
      expect(Math.abs(((longest.way - d.along + 270) % 180) - 90), name).toBeLessThan(1.5);
    }
  });
});
