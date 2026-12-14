// Study tier: PLUMBING
//
// The app: the frame, with the map inside it. Loads the star files through the data adapter
// (F1) and gives them to the map (F2). A package that replaces its placeholder folder asks F0
// to add it here; no other package edits this file. F2 added the map and the zoom buttons.
import { useEffect, useMemo, useState } from "preact/hooks";
import { Frame, Tag } from "../components/frame";
import { StarMap, ZoomControls, createMapControls } from "../components/map";
import { fetchSource, FIXTURES_BASE, loadCatalogue, plainMessage, type Catalogue } from "../lib/data";

export function App() {
  const [stars, setStars] = useState<Catalogue | null>(null);
  const [error, setError] = useState<string | null>(null);
  const controls = useMemo(createMapControls, []);

  useEffect(() => {
    let live = true;
    loadCatalogue(fetchSource(FIXTURES_BASE)).then(
      (c) => live && setStars(c),
      (e: unknown) => live && setError(plainMessage(e)),
    );
    return () => {
      live = false;
    };
  }, []);

  // The "Illustrative" tag stays on while the files are the 50-star fixtures, and while
  // nothing has loaded yet (the only files today are the fixtures).
  const illustrative = stars === null ? true : stars.illustrative;
  return (
    <Frame
      tag={illustrative ? <Tag>Illustrative</Tag> : null}
      bottomEnd={stars !== null ? <ZoomControls controls={controls} /> : null}
    >
      <StarMap stars={stars} error={error} controls={controls} />
    </Frame>
  );
}
