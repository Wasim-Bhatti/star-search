// Study tier: PLUMBING
//
// Test helper for the portrait: the 50 fixture stars' figures, read straight from the
// fixture files with a `DataView` and `text.json`, without the data adapter and without
// `figures.ts`, so that a test of `figures.ts` is checking against something else. Used by
// the tests only; never imported by `index.ts`, so it is not shipped.
import { fixtureBytes, fixtureJson } from "../data/testing";
import type { Figures } from "./portrait";

export type FixtureStar = Required<Pick<Figures, "id">> & {
  name: string;
  row: number;
  teff: number | null;
  radius: number | null;
  luminosity: number | null;
  tempEstimated: boolean;
};

const floats = (column: string) => {
  const b = fixtureBytes(`stars/${column}.bin`);
  const v = new DataView(b);
  return Array.from({ length: b.byteLength / 4 }, (_, i) => v.getFloat32(i * 4, true));
};
const positive = (x: number) => (Number.isFinite(x) && x > 0 ? x : null);

const ids = (() => {
  const b = fixtureBytes("stars/athyg_id.bin");
  const v = new DataView(b);
  return Array.from({ length: b.byteLength / 4 }, (_, i) => v.getUint32(i * 4, true));
})();
const estimate = new Uint8Array(fixtureBytes("stars/teff_is_estimate.bin"));
const names = (fixtureJson("stars/text.json") as { name: string[] }).name;
const teff = floats("teff_k");
const radius = floats("radius_rsun");
const lum = floats("lum_lsun");

export const FIXTURE_STARS: readonly FixtureStar[] = ids.map((id, row) => ({
  name: names[row] ?? "",
  row,
  id,
  teff: positive(teff[row] ?? NaN),
  radius: positive(radius[row] ?? NaN),
  luminosity: positive(lum[row] ?? NaN),
  tempEstimated: estimate[row] === 1,
}));

export const FIXTURE_FIGURES: readonly Figures[] = FIXTURE_STARS.map(({ teff, radius, luminosity, id }) => ({ teff, radius, luminosity, id }));

export const starNamed = (name: string): FixtureStar => {
  const s = FIXTURE_STARS.find((x) => x.name === name);
  if (s === undefined) throw new Error(`no fixture star named ${name}`);
  return s;
};
