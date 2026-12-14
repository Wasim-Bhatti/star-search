// Study tier: PLUMBING
//
// The map as a Preact component. Preact draws one box; `controller.ts` fills it and runs it.
// If the data failed to load, the box holds the data adapter's plain sentence and nothing
// is drawn.
import { useEffect, useRef } from "preact/hooks";
import type { Catalogue } from "../../lib/data";
import type { MapControls } from "./controls";
import { startMap } from "./controller";
import "./map.css";

type Props = {
  /** The loaded catalogue, or null while loading or after a failure. */
  stars: Catalogue | null;
  /** The sentence to show a visitor if the data could not be loaded. */
  error: string | null;
  controls: MapControls;
};

export function StarMap({ stars, error, controls }: Props) {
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

  if (error !== null) {
    return (
      <div class="map map--failed">
        <p class="map__message" role="alert">
          {error}
        </p>
      </div>
    );
  }
  return <div class="map" ref={host} data-state="loading" />;
}
