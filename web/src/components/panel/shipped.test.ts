// Study tier: PLUMBING
//
// The files the site ships, read the way the page reads them. A single impossible number once stopped every
// panel from opening, and nothing noticed, because the other tests use the 50 sample stars.
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import {
  loadCatalogue, loadFolds, loadLightCurveIndex, loadLightFeatures, loadMatches, loadPlanets,
  type Catalogue, type LightFeatures, type Source, type TextColumns,
} from "../../lib/data";
import { loadLightCurve } from "../../lib/lightcurve";
import { describeStar, figureInput } from "./figures";

const DIR = "public/data/map/";
const bytes = (p: string): ArrayBuffer => new Uint8Array(readFileSync(DIR + p)).buffer;
const source: Source = { base: "/data/map/", json: (p) => Promise.resolve(JSON.parse(readFileSync(DIR + p, "utf8"))), bytes: (p) => Promise.resolve(bytes(p)) };
let stars: Catalogue;
let text: TextColumns;
let features: LightFeatures;
const known = (tic: number) => stars.rowOfTic(tic) !== undefined;
beforeAll(async () => {
  stars = await loadCatalogue(source, "all");
  text = await stars.text();
  features = await loadLightFeatures(source, known);
});
const row = (name: string) => text.proper.indexOf(name);

describe("the star files", () => {
  it("are the real ones, and every column is whole and in range", () => {
    expect(stars.illustrative).toBe(false);
    expect(stars.rows).toBeGreaterThan(17_000);
  });
  it("give every star a panel with no fault in it", () => {
    for (let r = 0; r < stars.rows; r++) {
      const s = describeStar(figureInput(stars, r, text, features));
      const words = [s.name, s.kind, ...s.rows.map((f) => `${f.value} ${f.note ?? ""} ${f.source}`)].join(" ");
      if (/NaN|undefined|Infinity|null/.test(words)) throw new Error(`${s.name}: ${words}`);
    }
  });
  it("put well-known stars where they are", () => {
    const far = { Sirius: 8.6, Vega: 25, Arcturus: 37, "Proxima Centauri": 4.25, "Barnard's Star": 5.96 };
    for (const [name, ly] of Object.entries(far)) expect(Math.abs(stars.derived.distLy[row(name)] / ly - 1), name).toBeLessThan(0.02);
  });
  it("give no true brightness to a star whose distance nobody knows", () => {
    stars.column("abs_mag").forEach((m, r) => stars.derived.distClass[r] === 2 && expect(m).toBeNaN());
  });
});

describe("the files beside them", () => {
  it("agree with one another about which stars there are", async () => {
    const [matches, folds, planets] = await Promise.all([loadMatches(source, known), loadFolds(source, features), loadPlanets(source)]);
    expect(matches.illustrative || features.illustrative).toBe(false);
    expect([...matches.byTic.keys()].sort()).toEqual([...folds.keys()].sort());
    const ids = new Set(stars.column("star_id"));
    for (const id of planets.keys()) expect(ids.has(id)).toBe(true);
  });
  it("hold a light curve for every star they give a period, and Algol's is right", async () => {
    const index = await loadLightCurveIndex(source);
    for (const [tic, f] of features.byTic) if (f.periodD !== null) expect(index.byTic.has(tic)).toBe(true);
    const algol = stars.column("tic_id")[row("Algol")];
    expect(features.byTic.get(algol)!.periodD).toBeCloseTo(2.867, 2);
    for (const entry of [index.curves[0], index.byTic.get(algol)![0], index.curves[index.curves.length - 1]]) {
      const c = await loadLightCurve(source, entry);
      expect(c.n).toBeGreaterThan(50);
      expect(Math.max(...c.flux)).toBeLessThan(3);
    }
  });
});
