// Study tier: PLUMBING
//
// The app: the frame, with the map inside it. Loads the star files through the data adapter
// (F1) and gives them to the map (F2). A package that replaces its placeholder folder asks F0
// to add it here; no other package edits this file. F2 added the map and the zoom buttons.
// F3 added picking and the star panel: a click, a tap or a key on the map chooses a star, and
// the panel opens beside the map (a bottom sheet on a narrow screen) and describes it.
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { Frame, Tag } from "../components/frame";
import { StarMap, ZoomControls, createMapControls } from "../components/map";
import { PickLayer, StarPanel } from "../components/panel";
import { fetchSource, FIXTURES_BASE, loadCatalogue, plainMessage, type Catalogue } from "../lib/data";

export function App() {
  const [stars, setStars] = useState<Catalogue | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [chosen, setChosen] = useState(-1);
  const controls = useMemo(createMapControls, []);
  const source = useMemo(() => fetchSource(FIXTURES_BASE), []);
  /** The map's box: where focus goes when the panel closes and nothing else had it. */
  const mapBox = useRef<HTMLElement | null>(null);

  useEffect(() => {
    let live = true;
    loadCatalogue(source).then(
      (c) => live && setStars(c),
      (e: unknown) => live && setError(plainMessage(e)),
    );
    return () => {
      live = false;
    };
  }, [source]);

  // The "Illustrative" tag stays on while the files are the 50-star fixtures, and while
  // nothing has loaded yet (the only files today are the fixtures).
  const illustrative = stars === null ? true : stars.illustrative;
  return (
    <Frame
      tag={illustrative ? <Tag>Illustrative</Tag> : null}
      bottomEnd={stars !== null ? <ZoomControls controls={controls} /> : null}
      panel={
        stars !== null ? <StarPanel stars={stars} source={source} row={chosen} onClose={() => setChosen(-1)} returnFocus={mapBox} /> : null
      }
      panelOpen={chosen >= 0}
    >
      <StarMap stars={stars} error={error} controls={controls} />
      {stars !== null ? <PickLayer stars={stars} source={source} controls={controls} chosen={chosen} onChoose={setChosen} anchor={mapBox} /> : null}
    </Frame>
  );
}
