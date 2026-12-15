// Study tier: PLUMBING
//
// Specifies how a row of the star catalogue becomes the figures a portrait is drawn from:
// a missing value (NaN in the file) becomes "unknown", never zero; the identifier is the
// AT-HYG number, so the grain follows the star; an estimated temperature is flagged. Checked
// on the 50 fixture stars against values read from the files by a different route
// (`testing.ts`).
//
// Why the bridge exists: the adapter hands over typed arrays with NaN for "none", and the picture's rule treats
//   a missing figure differently from a small one, so the bridge turns every NaN, zero or
//   negative into `null` once, in one place. It asks for the five columns the portrait
//   needs and no others.
import { describe, expect, it } from "vitest";
import { loadCatalogue } from "../data";
import { fixtureSource, rawFloat32 } from "../data/testing";
import { PORTRAIT_COLUMNS, portraitStar } from "./figures";
import { portrait } from "./portrait";
import { FIXTURE_STARS, starNamed } from "./testing";

const catalogue = await loadCatalogue(fixtureSource(), PORTRAIT_COLUMNS);
const names = (await catalogue.text()).name;
const rowOf = (name: string) => names.indexOf(name);

describe("portraitStar", () => {
  it("asks for the five columns the portrait reads", () => {
    expect([...PORTRAIT_COLUMNS].sort()).toEqual(["athyg_id", "lum_lsun", "radius_rsun", "teff_is_estimate", "teff_k"]);
  });
  it("reads every one of the 50 fixture stars the same way as the independent reader", () => {
    expect(catalogue.rows).toBe(50);
    for (const want of FIXTURE_STARS) {
      expect(portraitStar(catalogue, want.row, names[want.row] ?? "")).toEqual({
        name: want.name, teff: want.teff, radius: want.radius, luminosity: want.luminosity, id: want.id, tempEstimated: want.tempEstimated,
      });
    }
  });
  it("gives Sirius a width and a temperature, and no brightness", () => {
    const s = portraitStar(catalogue, rowOf("Sirius"), "Sirius");
    expect(s.teff).toBeCloseTo(9712, 0);
    expect(s.radius).toBeCloseTo(1.614, 3);
    expect(s.luminosity).toBeNull();
    expect(s.id).toBe(586693);
  });
  it("gives Algol a temperature and nothing else: an outline", () => {
    const s = portraitStar(catalogue, rowOf("Algol"), "Algol");
    expect(s.teff).toBeCloseTo(12445, 0);
    expect(s.radius).toBeNull();
    expect(s.luminosity).toBeNull();
    expect(portrait(s, { cols: 21, rows: 11 }).form).toBe("width unknown");
  });
  it("reads Proxima Centauri's luminosity of exactly 0 in the file as unknown, not as a star that gives out no light", () => {
    // The fixture file holds 0.0 for it (a real star gives out about 0.0017 Suns). A zero is not a luminosity.
    const s = portraitStar(catalogue, rowOf("Proxima Centauri"), "Proxima Centauri");
    expect(rawFloat32("lum_lsun", rowOf("Proxima Centauri"))).toBe(0);
    expect(s.teff).toBeCloseTo(2829, 0);
    expect(s.radius).toBeCloseTo(0.154, 3);
    expect(s.luminosity).toBeNull();
    expect(portrait(s, { cols: 21, rows: 11 }).form).toBe("glow unknown");
  });
  it("gives Barnard's Star all three figures", () => {
    const s = portraitStar(catalogue, rowOf("Barnard's Star"), "Barnard's Star");
    expect(s.teff).toBeCloseTo(3100, 0);
    expect(s.radius).toBeCloseTo(0.194, 3);
    expect(s.luminosity).toBeCloseTo(0.0038, 4);
    expect(portrait(s, { cols: 21, rows: 11 }).form).toBe("full");
  });
  it("flags a temperature that is an estimate from the spectral type (Toliman)", () => {
    expect(portraitStar(catalogue, rowOf("Toliman"), "Toliman").tempEstimated).toBe(true);
    expect(portraitStar(catalogue, rowOf("Sirius"), "Sirius").tempEstimated).toBe(false);
  });
  it("gives a star with no temperature a null, not a zero", () => {
    const s = portraitStar(catalogue, rowOf("Gl 490B"), "Gl 490B");
    expect(s.teff).toBeNull();
    expect(portrait(s, { cols: 21, rows: 11 }).colour).toBe("#a9a59d");
    expect(starNamed("Gl 490B").teff).toBeNull();
  });
  it("draws all 50 fixture stars, and the fixtures hold every form", () => {
    const forms = new Set<string>();
    let grey = 0;
    for (let row = 0; row < catalogue.rows; row++) {
      const p = portrait(portraitStar(catalogue, row, names[row] ?? ""), { cols: 21, rows: 11 });
      forms.add(p.form);
      if (p.colour === "#a9a59d") grey++;
    }
    expect([...forms].sort()).toEqual(["full", "glow unknown", "width unknown"]);
    expect(grey).toBeGreaterThan(0);
  });
  it("refuses a row that is not in the catalogue", () => {
    expect(() => portraitStar(catalogue, 50, "x")).toThrow(RangeError);
    expect(() => portraitStar(catalogue, -1, "x")).toThrow(RangeError);
    expect(() => portraitStar(catalogue, 1.5, "x")).toThrow(RangeError);
  });
  it("reads the same row to the same star twice", () => {
    const row = rowOf("Beid");
    expect(portraitStar(catalogue, row, "Beid")).toEqual(portraitStar(catalogue, row, "Beid"));
  });
});
