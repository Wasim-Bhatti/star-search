// Study tier: SUPPORTING
//
// Checks what leads people through the universe on the files the site ships: the next wonder, the
// readings and colours of every wonder, what is coming in the sky, and what is kept between visits.
import { describe, expect, it } from "vitest";
import { auraOf, legible } from "../../components/space/aura";
import { against, readings, spell } from "../../components/space/readings";
import { parseStories } from "../space/stories";
import { bodyNamed, bodyPlace } from "../space/worlds";
import { length, minus } from "../space/frame";
import { coming, ECLIPSES, eclipseWords, sunLongitude, SHOWERS, showerWords, untilWords, whenSunAt } from "./events";
import { sunToMoon } from "./missions";
import { parseNamed } from "../space/farnames";
import { parseQuasars } from "../space/quasarstories";
import { talesOf } from "./tales";
import { NOWHERE, readProgress } from "./progress";
import { readJson, shippedWorld } from "./world.testing";
import { CHAPTERS, nextWonder, outward, wondersOf } from "./wonders";

const w = await shippedWorld();
const stories = parseStories(readJson("space/facts.json"));
const tales = talesOf(parseNamed(readJson("space/far-stars/named.json")), parseQuasars(readJson("space/famous-quasars.json")));
const all = wondersOf(stories, w, tales);
const iso = (d: number): string => new Date((d + 10_957.5) * 86_400_000).toISOString().slice(0, 10);

describe("wonders", () => {
  it("have a place each, in a chapter, and none is alone in its chapter", () => {
    const missing = [...stories.keys()].filter((n) => !all.some((x) => x.name === n));
    expect(missing).toEqual([]);
    for (const c of CHAPTERS) expect(all.filter((x) => x.chapter === c.id).length, c.name).toBeGreaterThan(5);
  });
  it("ask a riddle that does not name the thing", () => {
    for (const x of all) expect(x.riddle.toLowerCase(), x.name).not.toContain(x.name.toLowerCase());
  });
  it("count each thing once, with the stars of other galaxies and the quasars", () => {
    expect(new Set(all.map((x) => x.name)).size).toBe(all.length);
    expect(all.length).toBe(stories.size + tales.length);
    const ly = (name: string) => all.find((x) => x.name === name)!.ly / 1e9;
    expect(ly("3C 273")).toBeCloseTo(2.2, 1); // redshift 0.158, by Planck's cosmology
    expect(ly("TON 618")).toBeCloseTo(18.2, 0);
  });
  it("never ask the same riddle twice", () => {
    const twice = all.filter((x) => all.some((y) => y !== x && y.riddle === x.riddle)).map((x) => x.name);
    expect(twice).toEqual([]);
  });
  it("lead outward from home to the edge, and back", () => {
    const found = new Set<string>();
    const way: string[] = [];
    let here = 0;
    for (let i = 0; i < all.length; i++) {
      const next = nextWonder(all, found, here)!;
      expect(found.has(next.name)).toBe(false);
      found.add(next.name);
      way.push(next.name);
      here = next.ly;
    }
    expect(way[0]).toBe("Moon");
    const round = way.indexOf("MoM-z14") + 1;
    expect(round).toBeGreaterThan(9);
    expect(round).toBeLessThan(26);
    expect(found.size).toBe(all.length);
    expect(nextWonder(all, found, 0)?.name).toBe("Moon"); // all found: once more round
  });
  it("stand on the chart in the order of their distance", () => {
    const at = all.map((x) => outward(x.ly));
    expect(at).toEqual([...at].sort((a, b) => a - b));
    expect(outward(0)).toBe(0);
    expect(outward(1e12)).toBe(1);
  });
});

describe("readings and colours", () => {
  it("give every wonder numbers that can be read, and a colour words can wear", () => {
    for (const { name, target } of all) {
      if (target.kind === "listed") continue; // its numbers come when somebody goes there, and then it is a star or a galaxy of the map
      const list = readings(target, w.universe, w.stars, 9855, false);
      expect(list.length, name).toBeGreaterThan(0);
      expect(list.length, name).toBeLessThan(4);
      for (const r of list) {
        expect(r.value, `${name}: ${r.name}`).not.toMatch(/NaN|Infinity|undefined/);
        expect(r.value.length, `${name}: ${r.value}`).toBeLessThan(28);
        if (r.draw.kind === "line") expect(r.draw.at >= 0 && r.draw.at <= 1, name).toBe(true);
        else expect(r.draw.it > 0 && r.draw.than > 0, name).toBe(true);
      }
      const c = auraOf(target, w.universe, false);
      expect(legible(c), name).toEqual(c);
    }
  });
  it("say how long light needs, in the unit one would use", () => {
    expect([spell(1.3 / 31_557_600), spell(499 / 31_557_600), spell(4.2e-4 * 4), spell(4.24), spell(2.5e6), spell(1.353e10), spell(1.2e10)]).toEqual(["1.3 seconds", "8.3 minutes", "15 hours", "4.2 years", "2.5 million years", "13.5 billion years", "12 billion years"]);
    expect([against(1, "Sun", "Suns"), against(1.7, "Sun", "Suns"), against(0.15, "Sun", "Suns"), against(0.0084, "Sun", "Suns")]).toEqual(["1 Sun", "1.7 Suns", "15% of the Sun", "1/120 of the Sun"]);
  });
  it("never call a guess measured", () => {
    const row = [...w.stars.column("radius_rsun")].findIndex((r, i) => !(r > 0) && w.stars.derived.distLy[i] > 0);
    expect(readings({ kind: "star", row }, w.universe, w.stars, 0, false)[0].sure).toBe("guessed");
  });
  it("say of a star's heat how its source knows it", () => {
    const of = (name: string) => readings(all.find((x) => x.name === name)!.target, w.universe, w.stars, 0, false).at(-1)!.sure;
    expect(of("Mira")).toBe("measured"); // from a paper on this star alone
    const byType = [...w.stars.column("teff_source")].findIndex((_, i) => /^estimate from spectral type/.test(w.stars.label("teff_source", i) ?? "") && w.stars.derived.distLy[i] > 0);
    expect(readings({ kind: "star", row: byType }, w.universe, w.stars, 0, false).at(-1)!.sure).toBe("guessed");
  });
});

describe("what is coming", () => {
  it("has each eclipse where our own Sun, Moon and Earth stand in a line", () => {
    for (const e of ECLIPSES) {
      const apart = e.of === "Sun" ? sunToMoon(e.at) : 180 - angle(e.at);
      // The Moon's shadow can touch the Earth up to 1.6 degrees off, and the Earth's the Moon up to 1.1.
      expect(apart, `${e.of} ${iso(e.at)}`).toBeLessThan(e.how === "part" ? 1.6 : e.of === "Sun" ? 1.0 : 0.6);
      expect(eclipseWords(e).say).not.toBe("");
    }
  });
  it("puts the showers on the days the International Meteor Organization gives for 2026", () => {
    const from = Date.UTC(2026, 0, 1) / 86_400_000 - 10_957.5;
    const days = SHOWERS.map((s) => iso(whenSunAt(s.sun, from)).slice(5));
    expect(days).toEqual(["01-03", "04-22", "05-06", "07-31", "08-13", "10-21", "11-17", "12-14", "12-22"].map((d, i) => (Math.abs(Date.parse(`2026-${d}`) - Date.parse(`2026-${days[i]}`)) <= 86_400_000 ? days[i] : d)));
    expect(sunLongitude(Date.UTC(2026, 2, 20, 14, 46) / 86_400_000 - 10_957.5)).toBeGreaterThan(359); // the March equinox, counted from the spring point of 2000
  });
  it("lists the soonest first and says when", () => {
    const now = Date.UTC(2026, 11, 26) / 86_400_000 - 10_957.5;
    const list = coming(now);
    expect(list[0].what).toMatchObject({ name: "Quadrantids" });
    expect(list.map((c) => c.at)).toEqual([...list.map((c) => c.at)].sort((a, b) => a - b));
    expect(untilWords(list[0].at - now)).toBe("in 9 days");
    expect(showerWords(SHOWERS[0], list[0].at, { lat: -60, lon: 0 })).toContain("hardly see any");
    expect(showerWords(SHOWERS[0], list[0].at, { lat: 51, lon: 0 })).toContain("a good one");
  });
});
function angle(days: number): number {
  const at = (n: string) => bodyPlace(bodyNamed(n)!, days);
  const [e, m] = [at("Earth"), at("Moon")];
  const [a, b] = [minus([0, 0, 0], e), minus(m, e)];
  return (Math.acos((a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / length(a) / length(b)) * 180) / Math.PI;
}

describe("what is kept", () => {
  it("comes back, and an altered list does no harm", () => {
    expect(readProgress('["Sirius","Sirius","Vega"]', '{"trips":{"out":3},"farLy":12.5}')).toEqual({ found: ["Sirius", "Vega"], trips: { out: 3 }, farLy: 12.5 });
    for (const bad of [null, "", "{", "3", '{"trips":3}', '{"trips":{"<b>":2,"out":-1,"lives":1.5},"farLy":"x"}']) expect(readProgress(bad, bad)).toEqual(NOWHERE);
  });
});
