// Study tier: PLUMBING
import { describe, expect, it } from "vitest";
import { FOLD_STEPS, parseFolds } from "./folds";
import { parseLightFeatures } from "./sidefiles";

const star = (period_d: number | null) => ({ period_d, amplitude: period_d === null ? null : 0.1, sector: 1 });
const features = parseLightFeatures({ method_version: "m", period_source: "p", amplitude_definition: "a", stars: { 30: star(2), 4: star(1), 200: star(null) } });

describe("folds.bin", () => {
  it("gives each star with a period its own 50 steps, in the order of their numbers", () => {
    const bytes = Uint8Array.from({ length: 2 * FOLD_STEPS }, (_, i) => (i < FOLD_STEPS ? 1 : 2));
    const f = parseFolds(bytes.buffer, features);
    expect([...f.keys()]).toEqual([4, 30]);
    expect([f.get(4)![49], f.get(30)![0], f.get(200)]).toEqual([1, 2, undefined]);
  });
  it("refuses a file that does not fit the features it goes with", () => expect(() => parseFolds(new ArrayBuffer(99), features)).toThrow(/folds/));
});
