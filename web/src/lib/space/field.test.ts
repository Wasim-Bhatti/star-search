// Study tier: SUPPORTING
//
// Tests for the deep field and for the insides of worlds.
//
// Approach and trade-offs:
//   Seen from the Earth, the galaxies hung in space must fall back on their places in the
//   photograph; that is checked by projecting them with the same camera the page uses. The
//   layers are checked for sense (they grow outwards and end at the surface) and against the
//   list with sources in docs/data/INTERIORS.md, so that the two cannot differ.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { anglesFor, dot, lookOf, project, scaled } from "./camera";
import { FIELD_COLUMNS, fieldPlace, lightTook, parseField, STRETCH, type Field } from "./field";
import { drawnTop, INTERIORS, paintLayers, starInterior } from "./interiors";
import { kindOf, massGuess } from "./starlook";
import { BODIES } from "./worlds";

const base = join(import.meta.dirname, "../../../public/data/space");
const json = JSON.parse(readFileSync(join(base, "field.json"), "utf8")) as Record<string, unknown>;
const info = parseField(json);
const raw = readFileSync(join(base, "field.bin"));
const field: Field = { info, rows: new Uint16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)) };

describe("the deep field", () => {
  it("has the file it says it has", () => {
    expect(field.rows.length).toBe(info.count * FIELD_COLUMNS);
    expect(info.count).toBeGreaterThan(8000);
    // Right, up and ahead are at right angles and make a picture seen from inside, not a mirror image.
    expect(Math.abs(dot(info.right, info.up))).toBeLessThan(1e-3);
    expect(Math.abs(dot(info.right, info.ahead))).toBeLessThan(1e-3);
    const [r, u] = [info.right, info.up];
    expect(dot([r[1] * u[2] - r[2] * u[1], r[2] * u[0] - r[0] * u[2], r[0] * u[1] - r[1] * u[0]], info.ahead)).toBeLessThan(-0.999);
  });
  it("from the Earth, puts every galaxy where it is in the photograph", () => {
    const basis = [info.ahead, scaled(info.right, -1), info.up] as const;
    const look = lookOf({ focus: [0, 0, 0], dist: 0, basis, ...anglesFor(scaled(info.ahead, -1), basis) });
    for (let i = 0; i < info.count; i += 97) {
      const s = project(look, 1 / (info.half * STRETCH), fieldPlace(field, i, STRETCH).at);
      expect(s.x).toBeCloseTo((2 * field.rows[i * FIELD_COLUMNS]) / 65535 - 1, 3);
      expect(s.y).toBeCloseTo(1 - (2 * field.rows[i * FIELD_COLUMNS + 1]) / 65535, 3);
    }
  });
  it("puts the field in the part of the sky it is in: the constellation Fornax", () => {
    // Galactic 223.6, -54.4 for the Hubble Ultra Deep Field.
    expect((Math.atan2(info.ahead[1], info.ahead[0]) * 180) / Math.PI + 360).toBeCloseTo(223.55, 0);
    expect((Math.asin(info.ahead[2]) * 180) / Math.PI).toBeCloseTo(-54.4, 0);
  });
  it("knows how long light took", () => {
    expect(lightTook(0)).toBe(0);
    expect(lightTook(2.5e6) / 2.5e6).toBeCloseTo(1, 3);
    // The table beside the photograph was worked out by Astropy.
    info.tookLy.forEach((ly, i) => expect(Math.abs(lightTook(ly) - info.tookYears[i])).toBeLessThan(2e-3 * info.tookYears[i] + 1e5));
  });
  it("refuses a file that is not one", () => {
    for (const bad of [null, {}, { ...json, version: 2 }, { ...json, ahead: [1, 2] }, { ...json, count: "8" }, { ...json, light_took: {} }]) expect(() => parseField(bad)).toThrow();
  });
});

describe("the insides", () => {
  const listed = readFileSync(join(import.meta.dirname, "../../../../docs/data/INTERIORS.md"), "utf8");
  it("every world has one, and its layers go outwards to the surface", () => {
    for (const b of BODIES) {
      const i = INTERIORS[b.name];
      expect(i, b.name).toBeDefined();
      expect(i.layers.at(-1)!.to, b.name).toBeCloseTo(b.radiusKm, 0);
    }
    for (const [name, i] of Object.entries(INTERIORS)) {
      const tops = i.layers.map((_, k) => drawnTop(i, k));
      expect(tops.every((t, k) => t > (tops[k - 1] ?? 0) && t <= 1), name).toBe(true);
      expect(paintLayers(i).length).toBeLessThanOrEqual(8);
      if (name !== "Sun") for (const l of i.layers) expect(listed, `${name}: ${l.name}`).toContain(`| ${name} | ${l.name} | ${l.to.toLocaleString("en-GB")} |`);
    }
  });
  it("says 'drawn' wherever a layer is not drawn at its true size", () => {
    const all = [...Object.values(INTERIORS), ...(["white dwarf", "supergiant", "giant", "red dwarf", "Sun-like star", "blue star"] as const).map((k) => starInterior(k, k === "red dwarf" ? 0.2 : k === "blue star" ? 9 : 1))];
    for (const i of all) i.layers.forEach((l) => l.drawn !== undefined && expect(l.what).toMatch(/drawn/i));
  });
  it("a star like the Sun gets the Sun's layers", () => {
    const n = { kelvin: 5772, radiusSuns: 1, lightSuns: 1 };
    expect(starInterior(kindOf(n), massGuess(n)).layers.map((l) => l.name)).toEqual(INTERIORS.Sun.layers.map((l) => l.name));
  });
});
