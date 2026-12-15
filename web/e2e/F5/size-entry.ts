// Study tier: PLUMBING
//
// What F3 will import from F5, and nothing more: the component, the loader and the clock.
// `lightcurve.spec.ts` bundles this file to measure what the chart adds to the JavaScript
// budget. Not shipped.
export { LightCurveChart } from "../../src/components/lightcurve";
export { loadLightCurve, localClock } from "../../src/lib/lightcurve";
