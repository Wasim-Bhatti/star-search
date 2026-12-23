// Study tier: PLUMBING
//
// What the light curve component offers to other packages (F3 puts it in the star panel):
//
//   import { LightCurveChart } from "../components/lightcurve";
//   <LightCurveChart name="Algol" curve={curve} />          // curve from `loadLightCurve` (lib/lightcurve)
//   <LightCurveChart name="Algol" curve={curve} clock={f9Clock} still={holdStill} />
export { LightCurveChart, type LightCurveChartProps } from "./LightCurveChart";
export { byHowMuch, every } from "./change";
export { Fold, SmallFold, useFolds } from "./Fold";
