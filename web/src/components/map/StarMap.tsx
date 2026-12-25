// Study tier: PLUMBING
//
// The map as a React component. React draws one box; `controller.ts` fills it and runs it.
// If the data failed to load, the box holds the data adapter's plain sentence and nothing
// is drawn.
import { useEffect, useRef } from "react";
import type { Catalogue } from "../../lib/data";
import type { DeepSky } from "../../lib/deep";
import type { MapControls } from "./controls";
import { startMap } from "./controller";
import "./map.css";

type Props = {
  /** The loaded catalogue, or null while loading or after a failure. */
  stars: Catalogue | null;
  /** The sentence to show a visitor if the data could not be loaded. */
  error: string | null;
  controls: MapControls;
  /** The outer universe, or null until its index arrives (or if it never does). */
  deep?: DeepSky | null;
};

export function StarMap({ stars, error, controls, deep = null }: Props) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = host.current;
    if (stars === null || el === null) return;
    const map = startMap(el, stars);
    controls.attach(map);
    return () => {
      controls.attach(null);
      map.destroy();
    };
  }, [stars, controls]);
  // why: in this component and not its parent, so it always runs after the map above exists,
  // whichever of the two files the network brings first.
  useEffect(() => {
    if (deep !== null && stars !== null) controls.handle?.setDeep(deep);
  }, [deep, stars, controls]);

  if (error !== null) {
    return (
      <div className="map map--failed">
        <p className="map__message" role="alert">
          {error}
        </p>
      </div>
    );
  }
  return <div className="map" ref={host} data-state="loading" />;
}
