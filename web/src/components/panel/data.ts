// Study tier: PLUMBING
//
// What the star panel loads, and when. At start-up the panel asks the catalogue for the extra
// columns its table reads and for the names, and fetches the two small side files (the
// light-change figures and the index of light curves). Each is fetched once per catalogue and
// kept. A side file that fails or is refused is simply missing: the panel then says what it
// cannot show, and the figures that do not depend on it still appear. A star's light curve
// file is fetched only when that star is chosen.
//
// Plain words, for the change summary: this file fetches the extra data the panel needs and
// remembers it so that choosing a second star does not ask again.
import {
  loadLightCurveIndex, loadLightFeatures, type Catalogue, type LightCurveEntry, type LightCurveIndex, type LightFeatures, type Source, type TextColumns,
} from "../../lib/data";
import { loadLightCurve, type LightCurve } from "../../lib/lightcurve";
import { PANEL_COLUMNS } from "./figures";

export type PanelData = {
  text: TextColumns;
  /** `light_features.json`, or null when it is missing or was refused. */
  features: LightFeatures | null;
  /** `lightcurves/index.json`, or null when it is missing or was refused. */
  curves: LightCurveIndex | null;
};

const loaded = new WeakMap<Catalogue, Promise<PanelData>>();

/** Loads what the panel needs, once per catalogue. Rejects only if the columns or the names cannot be had. */
export function loadPanelData(stars: Catalogue, source: Source): Promise<PanelData> {
  let p = loaded.get(stars);
  if (p === undefined) {
    p = (async () => {
      await stars.loadColumns(PANEL_COLUMNS);
      const [text, features, curves] = await Promise.all([
        stars.text(),
        loadLightFeatures(source, (tic) => stars.rowOfTic(tic) !== undefined).catch(() => null),
        loadLightCurveIndex(source).catch(() => null),
      ]);
      return { text, features, curves };
    })();
    loaded.set(stars, p);
  }
  return p;
}

const curveCache = new WeakMap<Source, Map<string, Promise<LightCurve>>>();

/** One star's light curve file, fetched once. */
export function loadCurveOnce(source: Source, entry: LightCurveEntry): Promise<LightCurve> {
  let byEntry = curveCache.get(source);
  if (byEntry === undefined) {
    byEntry = new Map();
    curveCache.set(source, byEntry);
  }
  const key = `${entry.file}@${String(entry.offset)}`;
  let p = byEntry.get(key);
  if (p === undefined) {
    p = loadLightCurve(source, entry);
    byEntry.set(key, p);
    // A failed fetch may be tried again the next time the star is chosen.
    p.catch(() => byEntry.delete(key));
  }
  return p;
}
