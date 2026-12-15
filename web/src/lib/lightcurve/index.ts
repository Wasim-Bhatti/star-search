// Study tier: PLUMBING
//
// The light curve display's public face (F5). Other packages import from here:
//
//   import { loadLightCurve, type Clock } from "../../lib/lightcurve";
//   const entry = (await loadLightCurveIndex(source)).byTic.get(tic)?.[0];   // F1
//   const curve = entry && (await loadLightCurve(source, entry));            // F5
//
// The chart itself is `LightCurveChart` in `components/lightcurve/`.
export { decodeLightCurve, isUsable, loadLightCurve, MAX_FILE_BYTES, type LightCurve } from "./read";
export { localClock, playheadFraction, type Clock } from "./clock";
export { DOT_INSET, MARGIN, dayTicks, makeScales, niceStep, percentTicks, type Scales, type Tick } from "./scales";
export { DOT_PX, drawDots, type DotContext } from "./draw";
export { GAP_FACTOR, describeCurve, extentOf, shortLabel, sourceLine, summarise, type Extent, type Gap, type Summary } from "./summary";
