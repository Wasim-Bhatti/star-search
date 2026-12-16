// Study tier: PLUMBING
//
// What the arrangement switch offers to the app (F6). `useArranger` makes the arranger that joins
// the star files and the running map (`createArranger` is the same without the hook).
// `ArrangeSwitch` is the bar for the bottom bar's left slot; `ArrangeChart` goes inside the map's
// box and draws the charts' words and lines. The app needs four lines to use them (see
// `docs/plans/active/f6-arrangements.md`, "Wiring").
export { createArranger, defaultDeps, type ArrangeState, type Arranger, type ChartView, type Deps } from "./arranger";
export { ArrangeChart } from "./ArrangeChart";
export { ArrangeSwitch } from "./ArrangeSwitch";
export { useArranger } from "./useArranger";
