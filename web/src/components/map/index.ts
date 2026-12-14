// Study tier: PLUMBING
//
// What the map offers to the app and to later packages (F2). `StarMap` draws the map,
// `ZoomControls` fills the bottom bar's right slot, `createMapControls` joins them, and a
// running map's `MapHandle` is what picking (F3), arrangements (F6) and keyboard paths (F8)
// build on.
export { createMapControls, BUTTON_ZOOM_FACTOR, type MapControls, type MapHandle } from "./controls";
export { StarMap } from "./StarMap";
export { ZoomControls } from "./ZoomControls";
