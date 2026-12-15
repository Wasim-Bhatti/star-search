// Study tier: SUPPORTING
//
// Reads the figures a portrait is drawn from out of one row of the star catalogue (F1's
// adapter): temperature, radius, luminosity, the catalogue number that seeds the grain, and
// whether the temperature is an estimate.
//
// Approach and trade-offs:
//   The files mark "none" as NaN, and the picture's rule treats a missing figure differently
//   from a small one, so this is the one place where NaN, zero and negative become `null`.
//   Nothing is filled in: a star the TIC has no radius for stays without one, and so is drawn
//   as an outline, which is most stars in the first release. It asks for five columns only,
//   and `teff_k` is already in the first view, so the portrait adds four small files
//   (about 0.15 MB for 12,000 stars) to the download, and only when a panel is opened. The
//   identifier is the AT-HYG number (`athyg_id`), which the file gives for every star; a
//   value of 0 would mean "none", and the grain would then be the same for every such star,
//   which is harmless because the grain is decoration.
import type { Catalogue, ColumnName } from "../data";
import type { PortraitStar } from "./words";

/** The columns to load (`catalogue.loadColumns`) before calling `portraitStar`. */
export const PORTRAIT_COLUMNS = ["athyg_id", "teff_k", "radius_rsun", "lum_lsun", "teff_is_estimate"] as const satisfies readonly ColumnName[];

const positive = (x: number | undefined): number | null => (x !== undefined && Number.isFinite(x) && x > 0 ? x : null);

/**
 * The figures of catalogue row `row`, with the star's `name` (from `text()`), ready for the
 * portrait and its words. Needs `PORTRAIT_COLUMNS` loaded.
 * @throws RangeError if `row` is not a row of the catalogue.
 */
export function portraitStar(stars: Catalogue, row: number, name: string): PortraitStar {
  if (!Number.isInteger(row) || row < 0 || row >= stars.rows) throw new RangeError(`row ${String(row)} is not in the catalogue`);
  return {
    name,
    teff: positive(stars.column("teff_k")[row]),
    radius: positive(stars.column("radius_rsun")[row]),
    luminosity: positive(stars.column("lum_lsun")[row]),
    id: stars.column("athyg_id")[row] ?? 0,
    tempEstimated: stars.column("teff_is_estimate")[row] === 1,
  };
}
