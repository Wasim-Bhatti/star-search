// Study tier: SUPPORTING
//
// Specifies the figures table of the star panel: how each figure is rounded, worded and sourced,
// and what is said when a figure is missing or rough. The cases that matter most are the
// well-known stars whose catalogue rows lack a width or a true brightness (Algol, Betelgeuse,
// Arcturus, Rigel, Sirius, and Proxima Centauri with its stored zero): the panel must say "not yet
// known" for them and never write a guess. Checked on the 50 fixture stars, read through the data
// adapter, with every sentence held against a list of things a visitor must never see.
//
// Approach and trade-offs:
//   Each rule is written as one example worked by hand on a real fixture star (for example Algol
//   is 27.571 parsecs, which is 89.92 light years, which is "about 90"), plus two checks over all
//   fifty stars: every figure row has a source in its own cell, and no sentence anywhere contains
//   a bare NaN, an "undefined", an infinity, a dash for a missing value or a zero where a figure is
//   missing. The trade-off is that the wording is pinned exactly, so improving a sentence means
//   changing its test; that is deliberate, because these sentences are what a visitor reads as
//   fact.
import { describe, expect, it } from "vitest";
import { loadCatalogue, loadLightFeatures, type LightFeatures } from "../../lib/data";
import { fixtureSource, rawFloat32 } from "../../lib/data/testing";
import {
  NOT_YET_KNOWN, PANEL_COLUMNS, describeStar, figureInput, rawData, shortSource, variableWords,
  type FigureInput, type StarSummary,
} from "./figures";

const source = fixtureSource();
const stars = await loadCatalogue(source, "all");
const text = await stars.text();
const features: LightFeatures = await loadLightFeatures(source);
const rowOf = (name: string) => {
  const i = text.proper.indexOf(name);
  return i >= 0 ? i : text.name.indexOf(name);
};
const summaryOf = (name: string, withFeatures = true): StarSummary => describeStar(figureInput(stars, rowOf(name), text, withFeatures ? features : null));
const figure = (s: StarSummary, id: string) => {
  const f = s.rows.find((r) => r.id === id);
  if (f === undefined) throw new Error(`no row ${id}`);
  return f;
};

describe("the columns the panel asks for", () => {
  it("are all columns the adapter knows, and include the ones the figures table reads", () => {
    for (const c of ["dist_pc", "dist_class", "dist_source", "teff_k", "teff_source", "teff_is_estimate", "radius_rsun", "radius_source", "lum_lsun", "lum_source", "abs_mag", "abs_mag_err", "vsx_type", "vsx_period_d", "mag", "mag_band", "has_light_curve", "tic_id", "hip", "hd", "star_id"] as const)
      expect(PANEL_COLUMNS).toContain(c);
    expect(stars.rows).toBe(50);
  });
});

describe("distance", () => {
  it("gives two significant figures, the word sure and the source, for Algol (27.571 pc is 89.9 light years)", () => {
    const s = summaryOf("Algol");
    const d = figure(s, "distance");
    expect(d.value).toBe("90 light years");
    expect(d.note).toBe("Sure. Give or take 4%."); // 26.55 to 28.68 parsecs is 3.9% either way
    expect(d.status).toBe("measured");
    expect(d.source).toBe("Hipparcos");
    expect(d.sourceFull).toBe("Hipparcos (van Leeuwen 2007)");
    expect(s.kind).toBe("Variable star, 90 light years away");
  });
  it("says rough for Betelgeuse (152.672 pc is 497.9 light years), with the range the file holds", () => {
    const s = summaryOf("Betelgeuse");
    const d = figure(s, "distance");
    expect(d.value).toBe("about 500 light years");
    expect(d.status).toBe("rough");
    expect(d.note).toMatch(/^Rough: /);
    expect(d.note).toMatch(/probably between 440 and 570 light years/); // 135.5 and 174.8 parsecs
    expect(s.kind).toBe("Variable star, about 500 light years away (rough)");
  });
  it("does not give a distance to a star whose distance is unknown, and says it is shown by direction only", () => {
    const row = rowOf("TYC 5836-573-2");
    expect(stars.derived.distClass[row]).toBe(2);
    const s = summaryOf("TYC 5836-573-2");
    const d = figure(s, "distance");
    expect(d.value).toBe(NOT_YET_KNOWN);
    expect(d.status).toBe("unknown");
    expect(d.note).toMatch(/direction only/);
    expect(d.value + d.note).not.toMatch(/light year/);
    expect(s.kind).toBe("Star, distance not known");
    expect(JSON.stringify(s)).not.toMatch(/28\.5|93\.|29 light|93 light/); // the file's unreliable 28.57 pc is not shown in any form
  });
  it("writes large and small distances with commas and no false precision", () => {
    expect(figure(summaryOf("HIP 56550"), "distance").value).toBe("7,200 light years"); // 2192.7 pc
    expect(figure(summaryOf("Proxima Centauri"), "distance").value).toBe("4.25 light years"); // 1.302 pc, known to a hundredth of 1%, so three figures
  });
  it("says why a distance deserves extra care, from the catalogue's own note and never from a list here", () => {
    expect(figure(summaryOf("Toliman"), "distance").note).toMatch(/A close companion is the usual reason/);
    expect(figure(summaryOf("Algol"), "distance").note).not.toMatch(/companion/);
    const disagree = describeStar({ ...figureInput(stars, rowOf("Algol"), text, features), distNote: "disagree" });
    expect(figure(disagree, "distance").note).toMatch(/do not agree with each other/);
  });
  it("gives a very well measured distance three figures, and says less than 1%", () => {
    const d = figure(describeStar({ ...figureInput(stars, rowOf("Algol"), text, features), distPc: 1.3462, distLoPc: 1.3438, distHiPc: 1.3485 }), "distance");
    expect(d.value).toBe("4.39 light years");
    expect(d.note).toBe("Sure. Give or take less than 1%.");
  });
});

describe("margins and published times", () => {
  const algol = figureInput(stars, rowOf("Algol"), text, features);
  it("a small margin is a percentage, a big one is times more or less", () => {
    const of = (radiusFactor: number) => figure(describeStar({ ...algol, vsxType: null, radius: 40, radiusSource: "Derived", radiusFactor }), "width").note;
    expect(of(1.08)).toBe("Give or take 8%.");
    expect(of(1.48)).toBe("Uncertain: the truth may be up to 1.5 times more or less.");
    expect(figure(describeStar({ ...algol, vsxType: null, luminosity: 9, luminosityFactor: 1.12, luminositySource: "TIC" }), "brightness").note).toBe("Give or take 12%.");
  });
  it("does not claim a margin for the width of two stars seen as one", () => {
    const of = (vsxType: string | null) => figure(describeStar({ ...algol, vsxType, radius: 4, radiusSource: "TIC", radiusFactor: 1.07 }), "width").note;
    for (const pair of ["EA/SD", "EB", "EW:", "ELL/RS", "RS+EA", "EA/GS+SRA"]) expect(of(pair), pair).toMatch(/close pair/);
    for (const single of [null, "DSCT", "EP", "SRC"]) expect(of(single), String(single)).toBe("Give or take 7%.");
  });
  it("puts the published time beside ours when they differ, and explains a half", () => {
    const at = (ours: number, published: number) =>
      figure(describeStar({ ...algol, hasLightCurve: true, vsxPeriodD: published, lightChange: { amplitude: 0.1, periodD: ours, illustrative: false } }), "repeats").note;
    expect(at(2.867, 2.8673)).toBe("Measured by us from one stretch of about 27 days.");
    expect(at(1.5, 3)).toMatch(/published time is 3 days\. That is twice ours/);
    expect(at(1.5, 4.1)).toMatch(/published time is 4\.1 days\. We do not know which is right/);
  });
});

describe("temperature", () => {
  it("rounds a measured temperature to three figures, with its source", () => {
    const t = figure(summaryOf("Algol"), "temperature");
    expect(t.value).toBe("about 12,400 K");
    expect(t.status).toBe("measured");
    expect(t.source).toBe("TIC");
  });
  it("words an estimated temperature as an estimate from the spectral type, never as a measurement", () => {
    const row = rowOf("Toliman");
    expect(stars.column("teff_is_estimate")[row]).toBe(1);
    const t = figure(summaryOf("Toliman"), "temperature");
    expect(t.value).toBe("about 5,170 K, estimated from its spectral type");
    expect(t.status).toBe("estimate");
    expect(t.source).toBe("Spectral type");
    expect(t.sourceFull).toMatch(/^estimate from spectral type/);
  });
  it("says which clue an estimate came from: 960 stars once said spectral type when it was their colour", () => {
    const t = figure(describeStar({ ...figureInput(stars, rowOf("Toliman"), text, features), teffSource: "estimate from Gaia BP-RP colour (Mamajek dwarf sequence 2022.04.16)" }), "temperature");
    expect(t.value).toBe("about 5,170 K, estimated from its colour");
    expect(t.note).toMatch(/typical value for a star of its colour/);
    expect(t.note).not.toMatch(/no one|nobody/i);
  });
  it("says a temperature worked out from colours was worked out", () => {
    const t = figure(summaryOf("Polaris"), "temperature");
    expect(t.status).toBe("derived");
    expect(t.source).toBe("Derived from colours");
    expect(t.note).toMatch(/worked out from its colours/);
  });
  it("says not yet known when there is no temperature", () => {
    const t = figure(summaryOf("Gl 490B"), "temperature");
    expect(t.value).toBe(NOT_YET_KNOWN);
    expect(t.status).toBe("unknown");
    expect(t.source).toBe("none yet");
  });
});

describe("width and true brightness: never a guess for the stars the catalogue lacks", () => {
  it.each(["Algol", "Betelgeuse", "Rigel", "Arcturus"])("%s: width and true brightness are not yet known", (name) => {
    const s = summaryOf(name);
    for (const id of ["width", "brightness"]) {
      const f = figure(s, id);
      expect(f.value).toBe(NOT_YET_KNOWN);
      expect(f.status).toBe("unknown");
      expect(f.source).toBe("none yet");
    }
  });
  it("Sirius: the TIC's width, and no true brightness", () => {
    const s = summaryOf("Sirius");
    expect(figure(s, "width").value).toBe("about 1.6 times the Sun's width");
    expect(figure(s, "width").source).toBe("TIC");
    expect(figure(s, "brightness").value).toBe(NOT_YET_KNOWN);
  });
  it("Proxima Centauri: a stored zero for true brightness is not a measurement, so it is not yet known", () => {
    const row = rowOf("Proxima Centauri");
    expect(rawFloat32("lum_lsun", row)).toBe(0);
    const s = summaryOf("Proxima Centauri");
    expect(figure(s, "brightness").value).toBe(NOT_YET_KNOWN);
    expect(figure(s, "width").value).toBe("about 0.15 times the Sun's width");
    expect(JSON.stringify(s)).not.toMatch(/\b0 times|0 Suns|zero/i);
  });
  it("a star with every figure shows them all, rounded to two figures: Omega Draconis", () => {
    const s = summaryOf("Ome Dra");
    expect(figure(s, "width")).toMatchObject({ value: "about 1.8 times the Sun's width", status: "measured", source: "TIC" });
    expect(figure(s, "brightness")).toMatchObject({ value: "about 5.4 times the Sun's light", status: "measured", source: "TIC" });
    expect(figure(s, "temperature")).toMatchObject({ value: "about 6,390 K", source: "Gaia DR3" });
    expect(figure(s, "magnitude-at-33").value).toBe("2.94, give or take 0.007");
    expect(figure(s, "magnitude-at-33").source).toBe("Derived");
  });
  it("a width of zero or less is not known, and a very large one is said as it is", () => {
    const base = figureInput(stars, rowOf("Sirius"), text, null);
    expect(figure(describeStar({ ...base, radius: 0 }), "width").value).toBe(NOT_YET_KNOWN);
    expect(figure(describeStar({ ...base, radius: -3 }), "width").value).toBe(NOT_YET_KNOWN);
    expect(figure(describeStar({ ...base, radius: Number.NaN }), "width").value).toBe(NOT_YET_KNOWN);
    expect(figure(describeStar({ ...base, luminosity: -1 }), "brightness").value).toBe(NOT_YET_KNOWN);
    expect(figure(summaryOf("HIP 36773"), "width").value).toBe("about 360 times the Sun's width");
  });
  it("says the brightness at 33 light years is not yet known for a star whose distance is unknown, even though the file holds a number", () => {
    const row = rowOf("TYC 5836-573-2");
    expect(Number.isFinite(stars.column("abs_mag")[row])).toBe(true);
    expect(figure(summaryOf("TYC 5836-573-2"), "magnitude-at-33").value).toBe(NOT_YET_KNOWN);
  });
});

describe("the other rows", () => {
  it("names the variable type in plain words, keeps the catalogue's code, and gives the period", () => {
    const v = figure(summaryOf("Algol"), "variable");
    expect(v.value).toBe("eclipsing pair of stars, Algol type (EA/SD)");
    expect(v.note).toBe("Repeats about every 2.9 days.");
    expect(v.source).toBe("VSX");
    expect(v.sourceFull).toMatch(/Variable Star Index/);
  });
  it("says a star is not listed as variable, rather than that it does not vary", () => {
    const v = figure(summaryOf("Barnard's Star"), "variable");
    expect(v.value).toBe("not in the variable star list");
    expect(v.source).toBe("VSX");
  });
  it("marks an uncertain type (a colon in the code) as uncertain", () => {
    expect(variableWords("CST:")).toBe("possibly a star that does not vary (CST:)");
    expect(variableWords("SPBe+BE")).toBe("a hot star that swells and shrinks, with a ring of gas, and a fast-spinning hot star with a ring of gas (SPBe+BE)");
    expect(variableWords("BY|RS")).toMatch(/^a spotted star .*, or a close pair .* \(BY\|RS\)$/);
    expect(variableWords("EA/DM")).toBe("eclipsing pair of stars, Algol type (EA/DM)");
    expect(variableWords("EA+XYZ")).toBe("type EA+XYZ in the variable star list");
    expect(variableWords("XYZ")).toBe("type XYZ in the variable star list");
  });
  it("gives how bright it looks, with the band, and says whether the eye could see it", () => {
    const m = figure(summaryOf("Algol"), "looks");
    expect(m.value).toBe("magnitude 2.1");
    expect(m.note).toMatch(/lower number is brighter/);
    expect(m.note).toMatch(/without a telescope/);
    expect(m.source).toBe("AT-HYG");
    expect(figure(summaryOf("Proxima Centauri"), "looks").note).not.toMatch(/without a telescope/);
  });
  it("shows how much the light changes only for a star with a light curve, and tags the fixtures' numbers illustrative", () => {
    const s = summaryOf("Algol");
    const a = figure(s, "dims");
    expect(a.value).toBe("about 23% of its usual light");
    expect(a.illustrative).toBe(true);
    expect(a.source).toBe("Star Search");
    // A star with a light curve but no measured size of change: said so.
    expect(figure(summaryOf("Sirius"), "dims").value).toBe("not yet measured");
    // No light curve: no such row at all.
    expect(summaryOf("Gl 695C").rows.some((r) => r.id === "dims")).toBe(false);
    expect(summaryOf("Algol", false).rows.some((r) => r.id === "dims")).toBe(true);
    expect(figure(summaryOf("Algol", false), "dims").value).toBe("not yet measured");
  });
});

describe("every one of the 50 stars", () => {
  const all = Array.from({ length: stars.rows }, (_, row) => ({ row, s: describeStar(figureInput(stars, row, text, features)) }));
  it("has a source in its own cell on every figure row, even when the figure is missing", () => {
    for (const { s } of all) {
      expect(s.rows.length).toBeGreaterThanOrEqual(7);
      for (const r of s.rows) {
        expect(r.source.trim(), `${s.name} ${r.id}`).not.toBe("");
        expect(r.label.trim()).not.toBe("");
        expect(r.value.trim()).not.toBe("");
      }
    }
  });
  it("never shows a value that looks like a fault, an invented zero, or a dash", () => {
    for (const { s } of all) {
      const all = [s.kind, s.name, ...s.rows.flatMap((r) => [r.label, r.value, r.note ?? "", r.source])].join("\n");
      expect(all).not.toMatch(/NaN|undefined|Infinity|null|\[object|e\+\d|—|–/);
      expect(all).not.toMatch(/\b0 light years|\b0 K\b|\b0 times/);
    }
  });
  it("uses a missing-figure phrase only where the file has no figure", () => {
    for (const { row, s } of all) {
      const has = (name: "radius_rsun" | "lum_lsun" | "teff_k") => {
        const v = stars.column(name)[row];
        return Number.isFinite(v) && v > 0;
      };
      expect(figure(s, "width").value === NOT_YET_KNOWN, `${s.name} width`).toBe(!has("radius_rsun"));
      expect(figure(s, "brightness").value === NOT_YET_KNOWN, `${s.name} brightness`).toBe(!has("lum_lsun"));
      expect(figure(s, "temperature").value === NOT_YET_KNOWN, `${s.name} temperature`).toBe(!has("teff_k"));
    }
  });
});

describe("short sources", () => {
  it("shortens the catalogue's labels and never invents a source", () => {
    expect(shortSource("Hipparcos (van Leeuwen 2007)")).toBe("Hipparcos");
    expect(shortSource("Gaia DR3 GSP-Phot")).toBe("Gaia DR3");
    expect(shortSource("TIC (version 20190415)")).toBe("TIC");
    expect(shortSource("AT-HYG (G_R3), no parallax error")).toBe("AT-HYG");
    expect(shortSource("derived from Tycho BT-VT x 0.850 (Ballesteros 2012)")).toBe("Derived from colours");
    expect(shortSource("estimate from spectral type (Mamajek dwarf sequence)")).toBe("Spectral type");
    expect(shortSource("Some Other Survey 2030")).toBe("Some Other Survey 2030");
    expect(shortSource(null)).toBe("none yet");
    expect(shortSource("unknown")).toBe("none yet");
  });
});

describe("the raw data and the copy", () => {
  it("lists every figure as the file holds it, unrounded, with the name of its column", () => {
    const input: FigureInput = figureInput(stars, rowOf("Sirius"), text, features);
    const raw = rawData(input, describeStar(input));
    expect(raw.star).toBe("Sirius");
    expect(raw.catalogue.dist_pc).toBeCloseTo(2.637, 3);
    expect(raw.catalogue.radius_rsun).toBeCloseTo(1.61393, 4);
    expect(raw.catalogue.lum_lsun).toBeNull(); // missing is null in the copy, never 0 and never NaN
    expect(raw.figures.find((f) => f.figure === "True brightness")).toMatchObject({ value: NOT_YET_KNOWN, source: "none yet" });
    expect(JSON.stringify(raw)).not.toMatch(/NaN|undefined/);
    expect(raw.note).toMatch(/Illustrative|illustrative|preview/);
  });
});
