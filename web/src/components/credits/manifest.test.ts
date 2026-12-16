// Study tier: PLUMBING
//
// Tests for the credits manifest reader, on the real fixture manifest and on damaged copies of it.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DataError } from "../../lib/data";
import { parseManifest, plainDate } from "./manifest";

const raw = JSON.parse(readFileSync(new URL("../../../public/fixtures/map/stars/manifest.json", import.meta.url), "utf8")) as Record<string, unknown>;

describe("parseManifest", () => {
  it("keeps every source of the fixture manifest, with its release and licence where it has them", () => {
    const c = parseManifest(raw);
    expect(c.sources.map((s) => s.name)).toEqual((raw.sources as { name: string }[]).map((s) => s.name));
    expect(c.sources[0]).toEqual({ name: "AT-HYG", release: "4.0", licence: expect.stringContaining("CC BY-SA 4.0") });
    expect(c.sources[2]).toEqual({ name: "Hipparcos new reduction (I/311/hip2)", release: null, licence: null });
    expect(c.builtOn).toBe("2026-12-14");
    expect(c.stars).toBe(11756);
  });
  it.each([
    ["not an object", []],
    ["no sources", { ...raw, sources: [] }],
    ["too many sources", { ...raw, sources: Array.from({ length: 41 }, () => ({ name: "x" })) }],
    ["a source without a name", { ...raw, sources: [{ release: "1" }] }],
    ["a source that is text", { ...raw, sources: ["AT-HYG"] }],
    ["a name that is far too long", { ...raw, sources: [{ name: "x".repeat(401) }] }],
    ["a bad date", { ...raw, built_at: "yesterday" }],
    ["no product", { ...raw, product: undefined }],
  ])("refuses %s", (_label, bad) => {
    expect(() => parseManifest(bad)).toThrow(DataError);
  });
  it("shows no star count when the count is missing or not a number", () => {
    expect(parseManifest({ ...raw, counts: { stars: "many" } }).stars).toBeNull();
    expect(parseManifest({ ...raw, counts: undefined }).stars).toBeNull();
  });
});

describe("plainDate", () => {
  it("writes the day, month name and year", () => expect(plainDate("2026-12-04")).toBe("4 December 2026"));
});
