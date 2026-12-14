// Study tier: PLUMBING
//
// A small bridge between the map and the buttons in the frame's bottom bar. The map
// attaches itself when it is ready; the buttons call these functions, which do nothing
// until then. Later packages (keyboard paths, the arrangement switch) use the same handle.
import type { Camera } from "../../lib/render";

/** What a running map offers to the rest of the page. */
export type MapHandle = {
  readonly camera: Camera;
  /** Zoom by a factor: above 1 goes farther out, below 1 comes nearer. */
  zoomBy(factor: number): void;
  travelOutward(): void;
  /** The chosen star's row, or -1 for none (F3 sets this). Chosen stars are always labelled and never dust. */
  setChosen(row: number): void;
  /** Where a star is on the screen now, in CSS pixels from the top left of the map (F3 and F8 use this). */
  screenPosition(row: number, out: { x: number; y: number }): void;
  /** F6's hooks: positions for the next arrangement and how far to blend towards them. */
  setTargetPositions(positions: Float32Array): void;
  setBlend(blend: number): void;
  destroy(): void;
};

export type MapControls = {
  attach(handle: MapHandle | null): void;
  readonly handle: MapHandle | null;
  zoomIn(): void;
  zoomOut(): void;
  travelOutward(): void;
};

/** Each press of the + and - buttons changes the reach by this factor. */
export const BUTTON_ZOOM_FACTOR = 2;

export function createMapControls(): MapControls {
  let current: MapHandle | null = null;
  return {
    attach(handle) {
      current = handle;
    },
    get handle() {
      return current;
    },
    zoomIn: () => current?.zoomBy(1 / BUTTON_ZOOM_FACTOR),
    zoomOut: () => current?.zoomBy(BUTTON_ZOOM_FACTOR),
    travelOutward: () => current?.travelOutward(),
  };
}
