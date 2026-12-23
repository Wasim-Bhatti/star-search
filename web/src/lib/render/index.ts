// Study tier: PLUMBING
//
// What the star renderer offers to other packages (F2). The map component is in
// `components/map`. Other packages that need to know where a star is on the screen (picking,
// F3; the keyboard paths, F8) use `Camera` and `placeOnScreen`; they never recompute it.
export { buildStarBuffers, INFO_CLASS_MASK, INFO_GLOW, INFO_KEPT, type StarBuffers } from "./buffers";
export {
  Camera, clampReach, layoutFor, MAX_REACH_LY, MIN_REACH_LY, OUTER_RING_FACTOR, pxPerLyFor, START_REACH_LY,
  TRAVEL_FACTOR, type Layout, type Viewport,
} from "./camera";
export { StillFrame } from "./fallback2d";
export { DeepRenderer } from "./deepgl";
export { StarRenderer, type FrameState } from "./gl";
export { createPlacement, labelCap, placeLabels, rankLabelRows, rectsOverlap, type Placement, type Rect } from "./labels";
export { DUST_DOT_RADIUS_PX, DUST_OPACITY, DUST_RADIUS_PX, dustCircleVisible, isDust } from "./lod";
export { NO_PLACE_PX } from "./shaders";
export { markFor, markKind, placeOnScreen, type Mark, type MarkKind } from "./marks";
export {
  CATALOGUE_EDGE_LY, formatLy, LADDER_TICKS, ladderFraction, niceBelow, reachLabel, ringsFor, scaleBarFor, viewSentence,
  type Ring, type ScaleBar,
} from "./scale";
