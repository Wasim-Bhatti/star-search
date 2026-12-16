// Study tier: PLUMBING
//
// What the arrangement code offers to the rest of the app (F6): the two charts' scales and
// positions, the glide's timing, and the list of arrangements. The components are in
// `components/arrange`.
export { ARRANGEMENTS, isChart, nameOf, type Arrangement, type ArrangementId, type ChartId } from "./arrangements";
export { GLIDE_MS, ease, lerpPositions, progress } from "./glide";
export { chartAxes, plotFor, thinTicks, type ChartAxes, type ChartKind, type Placed, type Size } from "./layout";
export {
  NO_POSITION_PX, estimatedMarks, placeColourAndBrightness, placeLightChanges,
  type ColourCounts, type ColourInput, type LightCounts, type LightInput, type Plot, type Point,
} from "./place";
export { familyOf, placeRegionLabels, type PlacedLabel, type RegionLabel } from "./regions";
export {
  ABS_MAG_AXIS, AMPLITUDE_AXIS, PERIOD_AXIS, SLOW_PERIOD_D, TEMPERATURE_AXIS, along, onChart, ticksFor,
  type Axis, type AxisName, type Tick,
} from "./scales";
