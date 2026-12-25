// Study tier: PLUMBING
//
// The page the F6 browser tests run. It is the app as `src/app/App.tsx` composes it, plus the
// three lines that put the arrangement switch in (the plan's "Wiring"), because the app itself
// does not mount F6 until F0 adds those lines. The real frame, map, picking layer, star panel and
// arrangement switch run here against the real fixture files (or a 12,000-star file the test
// serves). The test bundles this file with Vite's own API and serves it from memory on the
// site's own origin, so the security policy applies. `window.F6` lets a test read the arranger.
// Not shipped.
import { createRoot } from "react-dom/client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrangeChart, ArrangeSwitch, useArranger, type ArrangeState, type Arranger, type Deps } from "../../src/components/arrange";
import { Frame, Tag } from "../../src/components/frame";
import { StarMap, ZoomControls, createMapControls } from "../../src/components/map";
import { PickLayer, StarPanel } from "../../src/components/panel";
import { fetchSource, FIXTURES_BASE, loadCatalogue, plainMessage, type Catalogue } from "../../src/lib/data";

export type F6Api = {
  arranger: Arranger | null;
  /** Every state the arranger has been in, with the time it got there (performance.now). */
  log: { at: number; selected: string; shown: string; phase: string }[];
  state(): ArrangeState | null;
  /** Milliseconds the arranger's own frame callbacks took, when the page was opened with `?timed`. */
  mineMs: number[];
};
declare global {
  interface Window {
    F6: F6Api;
  }
}
window.F6 = { arranger: null, log: [], mineMs: [], state: () => window.F6.arranger?.state() ?? null };

/** With `?timed`, every frame callback the arranger asks for is timed on its own. */
const timed = (d: Deps): Deps => ({
  ...d,
  frame: (cb) =>
    d.frame((t) => {
      const t0 = performance.now();
      cb(t);
      window.F6.mineMs.push(performance.now() - t0);
    }),
});
const adjust = new URLSearchParams(location.search).has("timed") ? timed : undefined;

function Harness() {
  const [stars, setStars] = useState<Catalogue | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [chosen, setChosen] = useState(-1);
  const controls = useMemo(createMapControls, []);
  const source = useMemo(() => fetchSource(FIXTURES_BASE), []);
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

  const arranger = useArranger(stars, source, controls, adjust);
  useEffect(() => {
    window.F6.arranger = arranger;
    window.F6.log.length = 0;
    return arranger?.subscribe(() => {
      const s = arranger.state();
      window.F6.log.push({ at: performance.now(), selected: s.selected, shown: s.shown, phase: s.phase });
    });
  }, [arranger]);

  const illustrative = stars === null ? true : stars.illustrative;
  return (
    <Frame
      tag={illustrative ? <Tag>Illustrative</Tag> : null}
      bottomStart={arranger !== null ? <ArrangeSwitch arranger={arranger} /> : null}
      bottomEnd={stars !== null ? <ZoomControls controls={controls} /> : null}
      panel={stars !== null ? <StarPanel stars={stars} source={source} row={chosen} alike={null} onAlike={() => undefined} onChoose={() => undefined} onCompare={() => undefined} onClose={() => setChosen(-1)} returnFocus={mapBox} /> : null}
      panelOpen={chosen >= 0}
    >
      <StarMap stars={stars} error={error} controls={controls} />
      {arranger !== null ? <ArrangeChart arranger={arranger} /> : null}
      {stars !== null ? <PickLayer stars={stars} source={source} controls={controls} chosen={chosen} onChoose={setChosen} onChooseDeep={() => undefined} anchor={mapBox} /> : null}
    </Frame>
  );
}

createRoot(document.getElementById("app") as HTMLElement).render(<Harness />);
