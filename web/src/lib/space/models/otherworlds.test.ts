// Study tier: SUPPORTING
//
// Approach and trade-offs:
//   Nobody can test whether an invented face is right. What can be tested is what it rests on: that the rule for hot and
//   cold sides comes near the planets on which both were measured, that every measured number belongs to a planet we
//   have, and that the sentence on the card says the number the picture is made with.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parsePlanets, type Planet } from "../../data";
import { REFS } from "../../guide/cite";
import papers from "../../../../public/data/guide/papers.json";
import { STORMS } from "../gl/bodies";
import { hostNumbers, parseHosts, systemOfHost, warmthOf } from "../systems";
import { widthOf } from "../worlds";
import { facesItsStar, impression, SEEN } from "./otherworlds";

const read = (path: string): unknown => JSON.parse(readFileSync(`public/data/${path}`, "utf8"));
type One = { readonly p: Planet; readonly warmth: number; readonly star: number };
const near: One[] = [...parsePlanets(read("map/planets.json")).values()].flat().map((p) => ({ p, warmth: p.kelvin ?? 300, star: 5000 }));
const far: One[] = parseHosts(read("space/systems.json")).flatMap((h) => h.planets.map((p, i) => ({ p, warmth: warmthOf(systemOfHost(h), i), star: hostNumbers(h).kelvin })));
const all = [...near, ...far];
const named = (name: string): One => all.find((x) => x.p.name === name)!;
const systemPlanet = (name: string) => parseHosts(read("space/systems.json")).flatMap((h) => h.planets).find((p) => p.name === name)!;
const celsius = (words: string): number[] => [...words.matchAll(/([\d,]+) °C/g)].map((m) => Number(m[1].replace(",", "")));

describe("worlds nobody has seen", () => {
  it("belong to planets of ours where something about them was measured, with papers we can name", () => {
    for (const [name, s] of Object.entries(SEEN)) {
      expect(named(name), name).toBeDefined();
      expect(s.by.length, name).toBeGreaterThan(0);
      for (const id of s.by) expect(papers.papers, `${name}: ${id}`).toHaveProperty(id);
      expect(s.words.length, name).toBeLessThan(230);
    }
    expect(REFS).toBeDefined();
  });

  it("say on the card the heat they are drawn with", () => {
    for (const [name, s] of Object.entries(SEEN)) {
      const said = celsius(s.words), known = [s.own, s.day, s.night].filter((k): k is number => k !== undefined && k > 0).map((k) => k - 273);
      for (const c of said) expect(Math.min(...known.map((k) => Math.abs(k - c))), `${name}: ${c} °C`).toBeLessThanOrEqual(35);
    }
  });

  it("have a day and a night by a rule that comes near what was measured", () => {
    let count = 0;
    for (const [name, s] of Object.entries(SEEN)) {
      const { p, warmth, star } = named(name);
      if (s.night === undefined || s.day === undefined || (p.radiusEarth ?? 0) < 6) continue;
      const [day, night] = impression({ ...p, name: "one like it" }, warmth, star).style.heat;
      expect(Math.abs(day / 1.06 / s.day - 1), `${name} by day`).toBeLessThan(0.2);
      expect(Math.abs(night / s.night - 1), `${name} by night`).toBeLessThan(0.5);
      count++;
    }
    expect(count).toBeGreaterThanOrEqual(10);
  });

  it("keep one side to their star only where they are near it", () => {
    expect([facesItsStar(6.1, 2560), facesItsStar(3.5, 6065), facesItsStar(385, 5900), facesItsStar(null, 3000)]).toEqual([true, true, false, false]);
    expect(impression({ name: "x", radiusEarth: 1, massEarth: 1, periodD: 385 }, 286, 5900).style.shift).toBeNull();
  });

  it("melt, freeze, or shine by themselves as their heat says", () => {
    const rock = (kelvin: number) => impression({ name: "x", radiusEarth: 1.2, massEarth: 2, periodD: 1 }, kelvin, 5000).style;
    expect([1900, 600, 270, 120].map((k) => rock(k).look)).toEqual(["lava", "rock", "sea", "ice"]);
    const giant = (kelvin: number, method?: string) => impression({ name: "x", radiusEarth: 13, massEarth: 900, periodD: 2, method }, kelvin, 6000);
    expect(giant(2600).words).toContain("shines like a small star");
    // Seen by its own glow: its star hardly counts, and no side is hotter than the other.
    expect(giant(1100, "Imaging").style.heat).toEqual([1100, 1100, 0, 1100]);
  });

  it("lose dust along their orbit where telescopes found that", () => {
    const tail = (name: string) => { const { p, warmth, star } = named(name); return impression(p, warmth, star).style.tail; };
    expect(tail("K2-22 b")![0]).toBeGreaterThan(0); // ahead of it
    expect(tail("Kepler-1520 b")![0]).toBeLessThan(0); // behind it
    // How far their stars are, in half widths of the world: from the orbit and the width on our list.
    for (const name of ["K2-22 b", "Kepler-1520 b"]) expect((systemPlanet(name).au! * 23_481) / widthOf(named(name).p) / tail(name)![1]).toBeCloseTo(1, 1);
    expect(all.filter(({ p, warmth, star }) => impression(p, warmth, star).style.tail !== null)).toHaveLength(2);
  });

  it("are no wider than the pull of a pulsar lets them be", () => {
    const { p, warmth, star } = named("PSR J1719-1438 b");
    // The place where the pulsar's pull wins, for this weight, year and 1.4 Suns (Bailes and others 2011): 28,000 km.
    expect(widthOf(p) * 6371).toBeCloseTo(28_000, -3);
    expect(impression(p, warmth, star).words).toContain("crystal");
  });

  it("have air that stands higher over a light, puffed-up world", () => {
    const high = (name: string) => { const { p, warmth, star } = named(name); return impression(p, warmth, star).style.air?.height ?? 0; };
    expect(high("WASP-193 b")).toBeGreaterThan(3 * high("HD 189733 b"));
  });

  it("are drawn from numbers a picture can bear, the same on every visit", () => {
    expect(all.length).toBeGreaterThan(5000);
    for (const { p, warmth, star } of all) {
      const { style, words } = impression(p, warmth, star);
      expect(words.length).toBeGreaterThan(8);
      expect([...style.colourA, ...style.colourB, ...style.colourC, style.stir, style.veil].every((x) => x >= 0 && x < 2), p.name).toBe(true);
      expect(style.heat.every((k) => Number.isFinite(k) && k >= 0) && style.heat[0] >= style.heat[1], p.name).toBe(true);
      const storms = style.storms ?? new Float32Array(0);
      expect(storms.length <= STORMS * 4).toBe(true);
      for (let i = 0; i < storms.length; i += 4) if (storms[i + 3] > 0) expect(Math.hypot(storms[i], storms[i + 1], storms[i + 2])).toBeCloseTo(1, 5);
    }
    const { p, warmth, star } = named("TRAPPIST-1 e");
    expect(impression(p, warmth, star)).toEqual(impression(p, warmth, star));
  });
});
