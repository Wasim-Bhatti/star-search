// Study tier: SUPPORTING
//
// Far stars with planets: which lists are refused, and that what we work out agrees with known planets.
// Approach and trade-offs: the sums are tried on the Earth and on TRAPPIST-1 with published numbers typed here, because
// the shipped list would only prove that we can read it back.
import { describe, expect, it } from "vitest";
import { length } from "./frame";
import { LY_PER_AU } from "./planets";
import { amidOld, dazzle } from "./starlook";
import { widthOf } from "./worlds";
import { hostNumbers, openingOrbit, orbitOf, parseHosts, systemOfHost, warmthOf } from "./systems";

const planet = { name: "Made-up b", periodD: 365.25, radiusEarth: 1, massEarth: 1, au: null, warmK: null, method: "Transit", year: 2020 };
const host = { name: "Made-up", l: 40, b: 10, ly: 900, M: 4.83, heat: 5772, key: "r07", row: 12, mass: 1, radius: null, planets: [planet] };
const file = (h: object = {}, p: object = {}) => ({ format: "star-search-systems", version: 1, credits: [], hosts: [{ ...host, planets: [{ ...planet, ...p }], ...h }] });

describe("the list of far stars with planets", () => {
  it("is refused when a value is not one that can be", () => {
    expect(parseHosts(file())).toHaveLength(1);
    for (const h of [{ ly: -4 }, { l: 400 }, { M: "bright" }, { heat: NaN }, { row: 9000 }, { planets: [] }, { name: "" }, { name: "x".repeat(200) }]) expect(() => parseHosts(file(h)), JSON.stringify(h)).toThrow();
    for (const h of [{ from: [2] }, { from: [-1] }, { gaia: 12 }]) expect(() => parseHosts({ ...file(h), sources: ["one", "two"] }), JSON.stringify(h)).toThrow();
    expect(parseHosts({ ...file({ from: [1] }, { from: [1, 0] }), sources: ["one", "two"] })[0]).toMatchObject({ from: ["two"], planets: [{ from: ["two", "one"] }] });
    for (const p of [{ name: 3 }, { periodD: -1 }, { radiusEarth: 1e9 }, { method: null }]) expect(() => parseHosts(file({}, p)), JSON.stringify(p)).toThrow();
    for (const all of [null, [], {}, { format: "star-search-systems", version: 2, hosts: [] }]) expect(() => parseHosts(all)).toThrow();
  });
  it("keeps what nobody measured as nothing", () => {
    const [h] = parseHosts(file({ heat: null, mass: null, key: null, row: null }, { radiusEarth: null, periodD: null }));
    expect([h.heat, h.mass, h.tile, h.planets[0].radiusEarth, h.planets[0].periodD]).toEqual([null, null, null, null, null]);
  });
});

describe("what is worked out", () => {
  it("puts the Earth of a second Sun where the Earth is, at the warmth it would have without air", () => {
    const s = systemOfHost(parseHosts(file())[0]);
    // The sum for all of a star's light is good to about a fifth (starlook.ts); the warmth goes with its fourth root.
    expect(Math.abs(hostNumbers(parseHosts(file())[0]).lightSuns - 1)).toBeLessThan(0.2);
    expect(orbitOf(s, 0).orbit / LY_PER_AU).toBeCloseTo(1, 2);
    expect(length(orbitOf(s, 0).from)).toBeCloseTo(orbitOf(s, 0).orbit, 12);
    expect(warmthOf(s, 0)).toBeGreaterThan(270); // 278 K for a black ball
    expect(warmthOf(s, 0)).toBeLessThan(286);
  });
  it("finds TRAPPIST-1 e's distance from the length of its year", () => {
    // Agol and others 2021 (PSJ 2, 1): 0.0898 Suns, 6.101 days, 0.02925 au.
    const s = systemOfHost(parseHosts(file({ mass: 0.0898 }, { periodD: 6.101013 }))[0]);
    expect(orbitOf(s, 0).orbit / LY_PER_AU).toBeCloseTo(0.02925, 4);
  });
  it("takes a measured distance over a worked-out one, and draws the same place each time", () => {
    const s = systemOfHost(parseHosts(file({}, { au: 5.2 }))[0]);
    expect(orbitOf(s, 0).orbit / LY_PER_AU).toBeCloseTo(5.2, 9);
    expect(orbitOf(s, 0)).toEqual(orbitOf(systemOfHost(parseHosts(file({}, { au: 5.2 }))[0]), 0));
  });
});

it("gives a planet that was only weighed the usual width for its weight", () => {
  const wide = (massEarth: number | null, radiusEarth: number | null = null) => widthOf({ massEarth, radiusEarth });
  expect(wide(1)).toBeCloseTo(1, 1);
  expect(wide(17.1)).toBeGreaterThan(3); // Neptune: 3.9
  expect(wide(318) / 11).toBeGreaterThan(0.9); // Jupiter: 11
  expect(wide(3000)).toBeLessThan(15); // the heaviest are no wider
  expect(wide(null)).toBe(2);
  expect(wide(318, 5)).toBe(5);
});

describe("how a star blinds the eye", () => {
  const sun = { kelvin: 5772, radiusSuns: 1, lightSuns: 1 };
  const proxima = { kelvin: 2900, radiusSuns: 0.154, lightSuns: 0.00155 };
  it("follows the light that arrives, so four times as bright at half the distance", () => {
    expect(dazzle(sun, 5).light / dazzle(sun, 10).light).toBeCloseTo(4 ** 0.42, 2);
    expect(dazzle(proxima, 1).light).toBeLessThan(dazzle(sun, 1).light / 10);
    // Seen from among its own planets a small star is still a sun: 250 times the full Moon and more.
    expect(dazzle(proxima, 0.1).light).toBeGreaterThan(1);
  });
  it("closes the eye step by step, and never past what we chose", () => {
    let last = 0;
    for (let au = 1e5; au > 0.001; au /= 1.2) {
      const { dim } = dazzle(sun, au);
      expect(dim).toBeGreaterThanOrEqual(last);
      expect(dim - last).toBeLessThan(0.1);
      last = dim;
    }
    expect([dazzle(sun, 1e5).dim, last]).toEqual([0, 3]);
  });
});

describe("the list the site ships", async () => {
  const { readFileSync } = await import("node:fs");
  const hosts = parseHosts(JSON.parse(readFileSync("public/data/space/systems.json", "utf8")));
  it("is read, and every planet is drawn outside its star and inside a light year", () => {
    expect(hosts.length).toBeGreaterThan(1500);
    for (const h of hosts) {
      const s = systemOfHost(h);
      s.planets.forEach((p, i) => {
        const w = orbitOf(s, i);
        expect(w.orbit / (s.numbers.radiusSuns * 7.35e-8), p.name).toBeGreaterThan(1);
        expect(w.orbit, p.name).toBeLessThan(1);
        expect(warmthOf(s, i), p.name).toBeGreaterThan(0); // some go round so far out that hardly any light reaches them
        expect(warmthOf(s, i), p.name).toBeLessThan(10_000); // the hottest go round the bare, burning heart of a star
      });
    }
  });
  it("opens every star wide enough for its innermost world, and for all of them unless one is far outside the rest", () => {
    let whole = 0;
    for (const h of hosts) {
      const s = systemOfHost(h);
      const known = s.planets.flatMap((p, i) => (p.periodD === null && p.au == null ? [] : [orbitOf(s, i).orbit]));
      const shown = openingOrbit(s);
      if (known.length === 0) expect(shown).toBeNull();
      else {
        expect(shown!.orbit, h.name).toBeGreaterThanOrEqual(Math.min(...known));
        expect(shown!.orbit / Math.min(...known), h.name).toBeLessThanOrEqual(40);
        if (shown!.orbit === Math.max(...known)) whole++;
      }
    }
    expect(whole / hosts.length).toBeGreaterThan(0.95);
  });
});

describe("how the eye closes among the old stars round our galaxy's middle", () => {
  it("clears the fog round a cluster there, leaves all else, and never does it in a jump", () => {
    expect(amidOld(2900, 200)).toBeLessThan(0.15); // NGC 6522
    expect(amidOld(26_000, 200)).toBe(1); // round the Sun
    expect(amidOld(2900, 20_000)).toBe(1); // the whole middle in view
    for (let reach = 20_000; reach > 100; reach *= 0.97) expect(Math.abs(amidOld(2900, reach * 0.97) - amidOld(2900, reach))).toBeLessThan(0.02);
  });
});
