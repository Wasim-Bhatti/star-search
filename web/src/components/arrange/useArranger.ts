// Study tier: PLUMBING
//
// Hooks for the arranger: one that makes it for the app, one that gives a component its state and
// draws it again when the state changes.
import { useEffect, useMemo, useState } from "preact/hooks";
import { loadLightFeatures, type Catalogue, type Source } from "../../lib/data";
import type { MapControls } from "../map";
import { createArranger, defaultDeps, type ArrangeState, type Arranger, type Deps } from "./arranger";

export function useArrangeState(arranger: Arranger): ArrangeState {
  const [state, setState] = useState(arranger.state());
  useEffect(() => {
    setState(arranger.state()); // it may have changed between the first draw and now
    return arranger.subscribe(() => setState(arranger.state()));
  }, [arranger]);
  return state;
}

/**
 * The app's one line: makes the arranger when the stars have loaded and stops it when they change
 * or the page closes. Returns null until the stars are there.
 */
export function useArranger(
  stars: Catalogue | null, source: Source, controls: MapControls,
  /** For tests: wraps the clock and frame loop (to time the frames, say). Leave out in the app. */
  adjust: (deps: Deps) => Deps = (d) => d,
): Arranger | null {
  const arranger = useMemo(
    () =>
      stars === null
        ? null
        : createArranger(stars, controls, adjust(defaultDeps(() => loadLightFeatures(source, (tic) => stars.rowOfTic(tic) !== undefined)))),
    // `adjust` is a test seam and does not change while the page runs.
    [stars, source, controls],
  );
  useEffect(() => () => arranger?.destroy(), [arranger]);
  return arranger;
}
