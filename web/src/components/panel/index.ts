// Study tier: PLUMBING
//
// What the star panel offers to other packages (F3; the app mounts both parts):
//
//   <PickLayer stars source controls chosen onChoose anchor />   // a child of the map's box
//   <StarPanel stars source row={chosen} onClose returnFocus={anchor} />   // the Frame's `panel`
//
// `figures.ts` holds the words and the rounding of every figure, and is plain functions, so a later
// package (the matches panel, the list view) can reuse `describeStar` for the same sentences.
export { PickLayer, type PickLayerProps } from "./PickLayer";
export { StarPanel, type StarPanelProps } from "./StarPanel";
export { planetsOf } from "./PlanetSection";
export { loadPanelData, type PanelData } from "./data";
export {
  NOT_YET_KNOWN, PANEL_COLUMNS, describeStar, figureInput, rawData, shortSource, variableWords,
  type FigureInput, type FigureRow, type FigureStatus, type RawData, type StarSummary,
} from "./figures";
