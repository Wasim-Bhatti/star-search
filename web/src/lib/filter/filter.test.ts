// Study tier: PLUMBING
import { beforeAll, describe, expect, it } from "vitest";
import { loadCatalogue, loadLightFeatures, loadPlanets, parsePlanets, type Catalogue, type LightFeatures, type TextColumns } from "../data";
import { fixtureSource } from "../data/testing";
import { ask, isEmpty, toCsv, valueOf, type Limits } from "./filter";
import { fromHash, toHash } from "./link";

let stars: Catalogue;
let text: TextColumns;
let features: LightFeatures;
beforeAll(async () => {
  const source = fixtureSource();
  stars = await loadCatalogue(source, "all");
  text = await stars.text();
  features = await loadLightFeatures(source);
  await loadPlanets(source);
});
const names = (l: Limits) => {
  const a = ask(stars, features, null, l);
  return [...a.fits].flatMap((f, r) => (f === 1 ? [text.proper[r] || text.name[r]] : []));
};

describe("asking", () => {
  it("no limits: every star fits", () => {
    expect(isEmpty({})).toBe(true);
    expect(isEmpty({ distance: {} })).toBe(true);
    expect(ask(stars, features, null, {}).count).toBe(stars.rows);
  });
  it("agrees with checking each star by hand, for one limit and for several", () => {
    const l: Limits = { distance: { to: 100 }, temperature: { from: 6000, to: 12000 }, eye: true };
    const a = ask(stars, features, null, l);
    for (let r = 0; r < stars.rows; r++) {
      const ly = stars.derived.distLy[r];
      const t = stars.column("teff_k")[r];
      expect(a.fits[r] === 1).toBe(ly <= 100 && t >= 6000 && t <= 12000 && stars.column("naked_eye")[r] === 1);
    }
    expect(names(l)).toContain("Vega");
    expect(names(l)).not.toContain("Proxima Centauri");
  });
  it("leaves out, and counts, stars whose number is not known", () => {
    const a = ask(stars, features, null, { width: { from: 0 } });
    const known = [...stars.column("radius_rsun")].filter((x) => x === x).length;
    expect(a.count).toBe(known);
    expect(a.unknown).toBe(stars.rows - known);
    expect(a.unknown).toBeGreaterThan(0);
  });
  it("a star that fails another limit is not also counted as unknown", () => {
    const a = ask(stars, features, null, { distance: { to: 0.001 }, width: { from: 0 } });
    expect(a.count).toBe(0);
    expect(a.unknown).toBe([...stars.derived.distLy].filter((x) => x !== x).length);
  });
  it("periods, changes and planets come from their own files", () => {
    const row = text.proper.indexOf("Algol");
    expect(valueOf(stars, features, "period")(row)).toBeCloseTo(2.867, 2);
    expect(names({ period: { from: 2, to: 3 } })).toEqual(["Algol"]);
    const id = stars.column("star_id")[row];
    const planets = parsePlanets({ format: "star-search-planets", version: 1, stars: { [id]: [{ name: "x b", year: 2000, method: "m", period_d: 1, radius_earth: 1, mass_earth: null }] } });
    expect(ask(stars, features, planets, { planets: true }).count).toBe(1);
    expect(ask(stars, null, null, { planets: true }).count).toBe(0);
  });
});

describe("the download", () => {
  it("has its sources at the top, one row a star, the same number of cells in each, and no NaN", () => {
    const a = ask(stars, features, null, { distance: { to: 30 } });
    const lines = toCsv(stars, text, features, null, a, "within 30 light years", "23 December 2026").trimEnd().split("\r\n");
    const data = lines.filter((l) => !l.startsWith("#"));
    expect(lines[0]).toContain("within 30 light years");
    expect(lines.slice(0, 4).join(" ")).toMatch(/Gaia DR3.*VSX.*non-commercial/);
    expect(data).toHaveLength(a.count + 1);
    const cells = (l: string) => l.match(/("([^"]|"")*"|[^,]*)(,|$)/g)!.length;
    expect(new Set(data.map((l) => l.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).length)).size).toBe(1);
    expect(cells(data[0])).toBeGreaterThan(20);
    expect(data.join()).not.toMatch(/NaN|undefined|null/);
  });
  it("keeps a 19-digit Gaia number whole, and never lets a name start a formula", () => {
    const a = ask(stars, features, null, {});
    expect(toCsv(stars, text, features, null, a, "", "today")).toContain("5853498713190525696");
    const nasty = { ...text, proper: text.proper.map((_, i) => (i === 0 ? '=HYPERLINK("x")' : "")) };
    expect(toCsv(stars, nasty, features, null, a, "", "today")).toContain(`"'=HYPERLINK(""x"")"`);
  });
});

describe("a view as a link", () => {
  it("comes back as it was", () => {
    const v = { star: 1000004, arrangement: "light" as const, limits: { distance: { to: 100 }, temperature: { from: 5000.5, to: 6000 }, planets: true as const } };
    expect(fromHash(toHash(v))).toEqual(v);
    expect(toHash({ star: null, arrangement: "around", limits: {} })).toBe("");
  });
  it("ignores everything it does not know", () => {
    for (const bad of ["", "#", "#star=-1", "#star=1e9", "#star=<script>", "#view=other", "#distance=~", "#distance=a~b", "#planets=yes", "#__proto__=1", `#star=${"9".repeat(2000)}`, "#%E0%A4%A"])
      expect(fromHash(bad)).toEqual({ star: null, arrangement: "around", limits: {} });
    expect(fromHash("#distance=5~x").limits).toEqual({ distance: { from: 5 } });
  });
});
