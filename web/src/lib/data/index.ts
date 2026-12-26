// Study tier: PLUMBING
//
// The data adapter's public face (F1). Other packages import from here:
//
//   import { fetchSource, FIXTURES_BASE, loadCatalogue, plainMessage } from "../../lib/data";
//   const source = fetchSource(FIXTURES_BASE);            // same-origin, fixed base
//   const stars = await loadCatalogue(source);            // first-view columns, checked, derived
//   stars.derived.xLy / yDownLy / colourRgba / dotRadiusPx / distClass   // typed arrays
//   // a DataError (or any failure): show plainMessage(error), not stars.
export { decodeCatalogue, loadCatalogue, type Catalogue, type ColumnChoice } from "./catalogue";
export {
  DOT_MAX_PX, DOT_MIN_PX, GLOW_MAG_LIMIT, LY_PER_PC, NO_TEMPERATURE_RGB, STAR_RAMP, aroundDirection,
  dotRadiusPx, lightYears, writeStarColour, type Derived,
} from "./derive";
export {
  FIRST_VIEW, MAX_ROWS, parseColumnIndex, parseTextFile,
  type CategoryName, type ColumnArrays, type ColumnIndex, type ColumnName, type TextColumns, type TextName,
} from "./schema";
export {
  loadLightCurveIndex, loadLightFeatures, loadMatches, lightCurvePath, parseLightCurveIndex, parseLightFeatures,
  parseMatches, type LightCurveEntry, type LightCurveIndex, type LightFeature, type LightFeatures, type Matches,
} from "./sidefiles";
export { FOLD_STEPS, loadFolds, parseFolds, type Folds } from "./folds";
export { loadPlanets, mark, parsePlanets, widthSeen, type Planet, type Planets } from "./planets";
export { DATA_BASE, FIXTURES_BASE, fetchSource, type Source } from "./source";
export {
  DIST_LABELS, DIST_ROUGH, DIST_SURE, DIST_UNKNOWN, DataError, plainMessage, type DistClassCode,
} from "./types";
